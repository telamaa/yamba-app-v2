"use client";

import { messageDuRefus } from "@/lib/api/refus-de-l-api";
// R62 lot 5 / D341 — l'activation Stripe INTÉGRÉE. Chargée à la demande : le script de Connect ne
// doit pas peser sur un écran que la plupart des visiteurs traversent sans s'activer.
import dynamic from "next/dynamic";
import { USAGE_DE_L_ACTIVATION } from "@/lib/stripe/activation-integree";
import { peutMonterUnComposantConnect } from "@/lib/stripe/connect-integre";
const ActivationIntegree = dynamic(() => import("@/components/carrier/ActivationIntegree"), { ssr: false });
// D274 — les règles du profil Voyageur vivent dans un module PUR, dupliqué
// octet pour octet avec le mobile et comparé par une fiche. Elles étaient en
// ligne ici, et le téléphone n'avait pas d'écran : la première chose qu'un
// second front fait d'une règle écrite dans un composant, c'est la recopier.
// *Une source de vérité que l'on n'importe pas est un commentaire* (D110).
import {
  BIO_LONGUEUR_MAXIMALE,
  BIO_LONGUEUR_MINIMALE,
  NOM_LONGUEUR_MINIMALE,
  fautesDuProfil,
  type FauteDeProfil,
} from "@/lib/profil-voyageur";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useUiPreferences } from "@/components/providers/UiPreferencesProvider";
import { usePersistedFormState } from "@/hooks/usePersistedFormState";
import useUser from "@/hooks/useUser";
import apiClient from "@/lib/api-client";
import CityAutocomplete, { type PlaceDetails } from "@/components/search/CityAutocomplete";
import PhoneInput from "@/components/ui/PhoneInput";
import { REPLIS } from "@/lib/revenir";
import { useRevenir } from "@/hooks/useRevenir";
import {
  User as UserIcon,
  CreditCard,
  Check,
  ArrowRight,
  ArrowLeft,
  Loader2,
  ExternalLink,
  AlertCircle,
} from "lucide-react";

type OnboardingStepKey = "profile" | "stripe";

/** Le champ WEB de chaque faute. Le module rend des codes, pas des noms de champs. */
const CHAMP_WEB_DE_LA_FAUTE: Record<FauteDeProfil, keyof FieldErrors> = {
  nomManquant: "name",
  nomTropCourt: "name",
  bioManquante: "bio",
  bioTropCourte: "bio",
  bioTropLongue: "bio",
  adresseManquante: "address",
  adresseSansVille: "address",
  telephoneManquant: "phone",
  telephoneInvalide: "phone",
};

type FieldErrors = {
  name?: string;
  bio?: string;
  address?: string;
  phone?: string;
};

type ProfileDraft = {
  name: string;
  bio: string;
  addressText: string;
  addressDetails: PlaceDetails | null;
  phone: string;
};

const initialProfileDraft: ProfileDraft = {
  name: "",
  bio: "",
  addressText: "",
  addressDetails: null,
  phone: "",
};

// Bump si la structure de ProfileDraft change
const ONBOARDING_VERSION = 1;


function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div className="mt-1.5 flex items-center gap-1.5 text-xs text-mango-on-tint dark:text-mango-on-dark">
      <AlertCircle size={12} className="flex-shrink-0" />
      <span>{message}</span>
    </div>
  );
}

export default function CarrierOnboardingWizard() {
  const router = useRouter();
  const revenir = useRevenir(REPLIS.embarquementVoyageur);

  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { lang } = useUiPreferences();
  const { user, isLoading: userLoading } = useUser();
  // R68 — les libellés viennent de `messages/{fr,en}/carrier.json`, comme le
  // reste du site. `isFr` ne survit QUE pour `messageDuRefus`, dont la
  // signature booléenne sert dix autres fichiers : *une signature partagée ne
  // se change pas depuis un appelant.*
  const isFr = lang === "fr";
  const t = useTranslations("carrier.onboarding");

  const requestedStep = searchParams.get("step");
  const isStripeOnlyMode = requestedStep === "stripe";

  const initialStep: OnboardingStepKey = isStripeOnlyMode ? "stripe" : "profile";
  const [currentStep, setCurrentStep] = useState<OnboardingStepKey>(initialStep);
  const [isComplete, setIsComplete] = useState(false);

  // ── Persistance automatique du formulaire profil ──
  const [profile, setProfile, clearProfile] = usePersistedFormState<ProfileDraft>(
    "carrier-onboarding",
    initialProfileDraft,
    { version: ONBOARDING_VERSION }
  );

  const [errors, setErrors] = useState<FieldErrors>({});
  const [showErrors, setShowErrors] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [isStripeLoading, setIsStripeLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ── Pré-remplissage depuis l'API utilisateur (uniquement si le form est vide) ──
  useEffect(() => {
    if (!user) return;
    const cp = (user as any).carrierPage;

    if (cp) {
      // Si on a déjà des données en sessionStorage, on ne les écrase pas
      // (sauf si les champs sont vides)
      setProfile((prev) => {
        const shouldPrefillName = !prev.name;
        const shouldPrefillBio = !prev.bio;
        const shouldPrefillPhone = !prev.phone;
        const shouldPrefillAddress = !prev.addressDetails;

        let nextAddressText = prev.addressText;
        let nextAddressDetails = prev.addressDetails;

        if (shouldPrefillAddress && cp.primaryAddress) {
          const pa = cp.primaryAddress;
          const display = pa.formattedAddress || [pa.city, pa.country].filter(Boolean).join(", ") || "";
          nextAddressText = display;
          nextAddressDetails = {
            formattedAddress: pa.formattedAddress ?? display,
            placeId: pa.placeId ?? "",
            lat: pa.lat ?? null, lng: pa.lng ?? null,
            streetLine1: pa.streetLine1 ?? null, city: pa.city ?? null,
            // ⭐ fix baseline : PlaceDetails exige cityCode/regionCode (champs ✨ ISO)
            cityCode: pa.cityCode ?? null,
            region: pa.region ?? null, regionCode: pa.regionCode ?? null,
            postalCode: pa.postalCode ?? null,
            country: pa.country ?? null, countryCode: pa.countryCode ?? null,
          };
        }

        return {
          name: shouldPrefillName ? (cp.name ?? prev.name) : prev.name,
          bio: shouldPrefillBio ? (cp.bio ?? prev.bio) : prev.bio,
          phone: shouldPrefillPhone ? (cp.phoneE164 ?? (user as any).phoneE164 ?? prev.phone) : prev.phone,
          addressText: nextAddressText,
          addressDetails: nextAddressDetails,
        };
      });

      const stripeReady = cp.stripeOnboardingComplete && cp.stripeChargesEnabled;
      if (isStripeOnlyMode) {
        setCurrentStep("stripe");
        if (stripeReady) setIsComplete(true);
      } else {
        if (cp.onboardingStep === "STRIPE" || cp.onboardingStep === "COMPLETE") setCurrentStep("stripe");
        if (cp.onboardingStep === "COMPLETE" && stripeReady) setIsComplete(true);
      }
    } else {
      // Pré-remplir nom/phone uniquement si vides
      setProfile((prev) => ({
        ...prev,
        name: prev.name || `${user.firstName} ${user.lastName?.charAt(0) ?? ""}.`.trim(),
        phone: prev.phone || ((user as any).phoneE164 ?? ""),
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, isStripeOnlyMode]);

  useEffect(() => {
    if (!userLoading && !user) router.push("/login?redirect=/carrier/onboarding");
  }, [user, userLoading, router]);

  useEffect(() => {
    if (isStripeOnlyMode) return;
    if (!user) return;
    const cp = (user as any).carrierPage;
    const stripeReady = cp?.stripeOnboardingComplete && cp?.stripeChargesEnabled;
    if ((user as any).carrierStatus === "ACTIVE" && stripeReady) setIsComplete(true);
  }, [user, isStripeOnlyMode]);

  // ── Field validation ──
  /**
   * D274 — **LES COMPARAISONS NE SONT PLUS ICI.** Elles vivaient en ligne (`< 2`,
   * `< BIO_LONGUEUR_MINIMALE`, `.startsWith("+")`, `.length < 8`) et le mobile n'avait
   * aucun écran : écrire le second front aurait recopié ces quatre lignes.
   *
   * Ce composant ne garde que la TRADUCTION des fautes — le module n'en porte
   * aucune, parce qu'une règle qui porte son libellé force sa traduction à vivre
   * avec elle.
   */
  const MESSAGE_DE_LA_FAUTE: Record<FauteDeProfil, () => string> = {
    nomManquant: () => t("nameRequired"),
    nomTropCourt: () => t("nameTooShort", { min: NOM_LONGUEUR_MINIMALE }),
    bioManquante: () => t("bioRequired"),
    bioTropCourte: () => t("bioTooShort", { min: BIO_LONGUEUR_MINIMALE }),
    bioTropLongue: () => t("bioTooLong", { max: BIO_LONGUEUR_MAXIMALE }),
    adresseManquante: () => t("addressRequired"),
    adresseSansVille: () => t("addressRequired"),
    telephoneManquant: () => t("phoneRequired"),
    telephoneInvalide: () => t("phoneInvalid"),
  };

  const validateFields = (): FieldErrors => {
    const errs: FieldErrors = {};
    for (const faute of fautesDuProfil({
      nom: profile.name,
      bio: profile.bio,
      adresse: profile.addressDetails,
      telephone: profile.phone,
    })) {
      const champ = CHAMP_WEB_DE_LA_FAUTE[faute];
      // La PREMIÈRE faute d'un champ gagne : l'ordre du module est celui des
      // champs à l'écran, donc « la première » veut dire « la plus haute ».
      if (errs[champ] === undefined) errs[champ] = MESSAGE_DE_LA_FAUTE[faute]();
    }
    return errs;
  };

  useEffect(() => {
    if (showErrors) setErrors(validateFields());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, showErrors]);

  const handleSaveProfile = async () => {
    const validationErrors = validateFields();
    setErrors(validationErrors);
    setShowErrors(true);

    if (Object.keys(validationErrors).length > 0) {
      setTimeout(() => {
        const firstError = document.querySelector("[data-field-error='true']");
        firstError?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 50);
      return;
    }

    setError(null);
    setIsSaving(true);

    try {
      await apiClient.post("/carrier/onboarding/profile", {
        name: profile.name.trim(),
        bio: profile.bio.trim(),
        address: {
          formattedAddress: profile.addressDetails!.formattedAddress,
          placeId: profile.addressDetails!.placeId || undefined,
          lat: profile.addressDetails!.lat ?? undefined,
          lng: profile.addressDetails!.lng ?? undefined,
          streetLine1: profile.addressDetails!.streetLine1 || undefined,
          city: profile.addressDetails!.city || undefined,
          region: profile.addressDetails!.region || undefined,
          postalCode: profile.addressDetails!.postalCode || undefined,
          country: profile.addressDetails!.country || undefined,
          countryCode: profile.addressDetails!.countryCode || undefined,
        },
        phoneE164: profile.phone.trim(),
      }, { requireAuth: true });

      await queryClient.invalidateQueries({ queryKey: ["user"] });
      // Ne pas clear le formulaire, l'utilisateur peut vouloir revenir en arrière
      setCurrentStep("stripe");
      setShowErrors(false);
    } catch (err: any) {
      setError(messageDuRefus(isFr, err, t("genericError")));
    } finally {
      setIsSaving(false);
    }
  };

  /**
   * **R62 LOT 5 — L'ACTIVATION SE FAIT ICI, SANS QUITTER YAMBA.**
   *
   * `montrerLActivation` n'est vrai qu'APRÈS un premier secret obtenu : *un cadre qu'on affiche
   * avant de savoir s'il peut se remplir est une boîte vide* — le défaut que `StepPayment` porte en
   * commentaire depuis le premier jour. Tant qu'il est faux, **le parcours hébergé reste la
   * porte** : *on ne retire une sortie que lorsque la nouvelle a été VUE fonctionner.*
   */
  const [montrerLActivation, setMontrerLActivation] = useState(false);
  const [echecDeLActivation, setEchecDeLActivation] = useState(false);

  /**
   * ⚠️ **Stripe RAPPELLE cette fonction quand la session expire** — elle doit rester appelable.
   * Cet usage n'exige pas la fenêtre sudo (c'est l'inscription), donc le renouvellement est muet.
   */
  const demanderLeSecret = async (): Promise<string> => {
    const res = await apiClient.post<{ success: boolean; clientSecret: string }>(
      "/carrier/account-session",
      { usage: USAGE_DE_L_ACTIVATION },
      { requireAuth: true },
    );
    return res.data.clientSecret;
  };

  const ouvrirLActivation = async () => {
    if (isStripeLoading) return;
    setError(null);
    setIsStripeLoading(true);
    try {
      /**
       * ⚠️ **LE COMPTE STRIPE DOIT EXISTER AVANT LA SESSION.** `POST /carrier/account-session`
       * refuse par un 409 `STRIPE_ACCOUNT_MISSING` tant qu'aucun compte n'est créé, et c'est
       * `POST /carrier/onboarding/stripe` qui le crée **au premier appel**. On l'appelle donc
       * d'abord, **sans suivre son URL** : *un lot qui remplace une redirection ne remplace pas ce
       * que la redirection CRÉAIT en chemin.*
       */
      await apiClient.post("/carrier/onboarding/stripe", {}, { requireAuth: true });
      await demanderLeSecret();
      setEchecDeLActivation(false);
      setMontrerLActivation(true);
    } catch (err: any) {
      // Le repli hébergé reste disponible — on ne crie pas, on le propose.
      setEchecDeLActivation(true);
      setError(messageDuRefus(isFr, err, t("genericError")));
    } finally {
      setIsStripeLoading(false);
    }
  };

  const handleStripeConnect = async () => {
    setError(null);
    setIsStripeLoading(true);
    try {
      const response = await apiClient.post("/carrier/onboarding/stripe", {}, { requireAuth: true });
      const { url } = response.data;
      if (url) window.location.href = url;
      else setError(t("genericError"));
    } catch (err: any) {
      setError(messageDuRefus(isFr, err, t("genericError")));
    } finally {
      setIsStripeLoading(false);
    }
  };

  const handleSkipStripe = async () => {
    if (isStripeOnlyMode) {
      router.push("/dashboard/yamber");
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      await apiClient.post("/carrier/onboarding/complete", {}, { requireAuth: true });
      await queryClient.invalidateQueries({ queryKey: ["user"] });
      clearProfile();
      setIsComplete(true);
    } catch (err: any) {
      setError(messageDuRefus(isFr, err, t("genericError")));
    } finally {
      setIsSaving(false);
    }
  };

  if (userLoading) return <main className="flex min-h-screen items-center justify-center"><Loader2 size={32} className="animate-spin text-mango-deep" /></main>;
  if (!user) return null;

  if (isComplete) {
    return (
      <main className="px-4">
        <div className="mx-auto flex min-h-[85vh] max-w-lg items-center justify-center py-10">
          <div className="w-full text-center">
            <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-green-100 dark:bg-green-900/30">
              <Check size={40} className="text-green-600 dark:text-green-400" />
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">{t("successTitle")}</h1>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{t("successSubtitle")}</p>
            <div className="mt-8 flex flex-col gap-3">
              <button type="button" onClick={() => router.push("/trips/create")} className="w-full rounded-lg bg-mango px-4 py-3 text-sm font-semibold text-slate-900 shadow-sm transition-colors hover:bg-mango-hover">{t("publishTrip")}</button>
              <button type="button" onClick={() => router.push(isStripeOnlyMode ? "/dashboard/yamber" : "/")} className="w-full rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-900">{isStripeOnlyMode ? t("goDashboard") : t("goHome")}</button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const steps = [
    { key: "profile" as const, label: t("stepProfile"), icon: UserIcon },
    { key: "stripe" as const, label: t("stepStripe"), icon: CreditCard },
  ];
  const currentIndex = steps.findIndex((s) => s.key === currentStep);

  const fieldCls = (hasError: boolean) =>
    `mt-2 w-full rounded-lg border px-4 py-2.5 text-sm text-slate-900 outline-none transition-colors focus:ring-4 dark:bg-slate-950 dark:text-white ${
      hasError
        ? "border-mango focus:border-mango focus:ring-mango/25"
        : "border-slate-200 focus:border-mango/80 focus:ring-mango/25 dark:border-slate-800 dark:focus:border-mango-focus-dark/70"
    }`;

  return (
    <main className="px-4">
      <div className="mx-auto max-w-lg py-10 pt-[100px]">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          {isStripeOnlyMode ? t("stripeOnlyTitle") : t("title")}
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {isStripeOnlyMode ? t("stripeOnlySubtitle") : t("subtitle")}
        </p>

        {!isStripeOnlyMode && (
          <div className="mt-8 flex items-center gap-3">
            {steps.map((step, i) => {
              const Icon = step.icon;
              const isActive = step.key === currentStep;
              const isDone = i < currentIndex;
              return (
                <div key={step.key} className="flex flex-1 items-center gap-2">
                  <div className={["flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-sm font-bold transition-colors", isDone ? "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400" : isActive ? "bg-mango text-slate-900" : "bg-slate-100 text-slate-500 dark:bg-slate-900 dark:text-slate-400"].join(" ")}>
                    {isDone ? <Check size={16} /> : <Icon size={16} />}
                  </div>
                  <span className={["text-sm font-medium", isActive ? "text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"].join(" ")}>{step.label}</span>
                  {i < steps.length - 1 && <div className="mx-2 h-px flex-1 bg-slate-200 dark:bg-slate-800" />}
                </div>
              );
            })}
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-200">
            {error}
          </div>
        )}

        {/* ── Step 1: Profile ── */}
        {currentStep === "profile" && (
          <div className="mt-8 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t("profileTitle")}</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t("profileSubtitle")}</p>
            </div>

            {/* Name */}
            <div data-field-error={!!errors.name}>
              <label htmlFor="carrier-name" className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t("nameLabel")} <span className="text-mango-on-tint dark:text-mango-on-dark">*</span>
              </label>
              <input
                id="carrier-name" type="text" value={profile.name}
                onChange={(e) => setProfile((p) => ({ ...p, name: e.target.value }))}
                placeholder={t("namePlaceholder")}
                className={fieldCls(!!errors.name)}
              />
              {errors.name
                ? <FieldError message={errors.name} />
                : <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t("nameHint")}</p>}
            </div>

            {/* Bio */}
            <div data-field-error={!!errors.bio}>
              <label htmlFor="carrier-bio" className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t("bioLabel")} <span className="text-mango-on-tint dark:text-mango-on-dark">*</span>
              </label>
              <div className="relative mt-2">
                <textarea
                  id="carrier-bio" value={profile.bio}
                  onChange={(e) => { if (e.target.value.length <= BIO_LONGUEUR_MAXIMALE) setProfile((p) => ({ ...p, bio: e.target.value })); }}
                  placeholder={t("bioPlaceholder")}
                  rows={4}
                  maxLength={BIO_LONGUEUR_MAXIMALE}
                  className={`w-full resize-none rounded-lg border px-4 py-2.5 pb-8 text-sm text-slate-900 outline-none transition-colors focus:ring-4 dark:bg-slate-950 dark:text-white ${
                    errors.bio
                      ? "border-mango focus:border-mango focus:ring-mango/25"
                      : "border-slate-200 focus:border-mango/80 focus:ring-mango/25 dark:border-slate-800 dark:focus:border-mango-focus-dark/70"
                  }`}
                />
                <span className={["absolute bottom-2.5 right-3 text-xs", profile.bio.length > BIO_LONGUEUR_MAXIMALE * 0.9 ? "text-red-500 dark:text-red-400" : profile.bio.length > BIO_LONGUEUR_MAXIMALE * 0.75 ? "text-amber-700 dark:text-amber-400" : "text-slate-500 dark:text-slate-400"].join(" ")}>
                  {profile.bio.length}/{BIO_LONGUEUR_MAXIMALE}
                </span>
              </div>
              <FieldError message={errors.bio} />
            </div>

            {/* Address */}
            <div data-field-error={!!errors.address}>
              <label className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                {t("addressLabel")} <span className="text-mango-on-tint dark:text-mango-on-dark">*</span>
              </label>
              <div className={`relative z-[50] mt-2 rounded-lg border px-4 py-2.5 dark:bg-slate-950 ${
                errors.address ? "border-mango" : "border-slate-200 dark:border-slate-800 bg-white"
              }`}>
                <CityAutocomplete
                  value={profile.addressText}
                  action={(v) => {
                    setProfile((p) => ({
                      ...p,
                      addressText: v,
                      addressDetails: v.trim() ? p.addressDetails : null,
                    }));
                  }}
                  onPlaceSelect={(details) => {
                    setProfile((p) => ({
                      ...p,
                      addressText: details.formattedAddress,
                      addressDetails: details,
                    }));
                  }}
                  placeholder={t("addressPlaceholder")}
                  language={lang}
                  inputClassName="text-sm"
                  dropdownInline
                />
              </div>
              {errors.address
                ? <FieldError message={errors.address} />
                : <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t("addressHint")}</p>}
            </div>

            {/* Phone */}
            <div data-field-error={!!errors.phone}>
              <PhoneInput
                value={profile.phone}
                action={(v) => setProfile((p) => ({ ...p, phone: v }))}
                defaultCountry={profile.addressDetails?.countryCode ?? "FR"}
                label={`${t("phoneLabel")} *`}
                hint={errors.phone ? undefined : t("phoneHint")}
              />
              <FieldError message={errors.phone} />
            </div>

            <div className="flex items-center justify-between gap-3 pt-4">
              <button type="button" onClick={revenir} className="inline-flex h-12 items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                <ArrowLeft size={16} className="mr-2" />{t("back")}
              </button>
              <button type="button" onClick={handleSaveProfile} disabled={isSaving} className="inline-flex h-12 items-center justify-center rounded-2xl bg-mango px-6 text-sm font-semibold text-slate-900 disabled:cursor-not-allowed disabled:opacity-50">
                {isSaving ? <><Loader2 size={16} className="mr-2 animate-spin" />{t("saving")}</> : <>{t("continue")}<ArrowRight size={16} className="ml-2" /></>}
              </button>
            </div>
          </div>
        )}

        {/* ── Step 2: Stripe Connect ── */}
        {currentStep === "stripe" && (
          <div className="mt-8 space-y-5">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">{t("stripeTitle")}</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t("stripeSubtitle")}</p>
            </div>

            {/* R62 lot 5 — l'activation INTÉGRÉE, une fois le secret obtenu. Elle REMPLACE le bloc
                de redirection plutôt que de s'ajouter à côté : *deux portes vers le même geste,
                affichées ensemble, obligent le Voyageur à choisir sans savoir sur quoi.* */}
            {montrerLActivation ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
                <ActivationIntegree
                  fetchClientSecretAction={demanderLeSecret}
                  onExitAction={() => {
                    // Stripe dit que l'écran est terminé : on relit l'état côté serveur plutôt que
                    // de le DÉDUIRE — *seul le serveur sait si le compte est actif* (D341 § 1B).
                    void queryClient.invalidateQueries({ queryKey: ["user"] });
                    setMontrerLActivation(false);
                  }}
                  onLoadErrorAction={() => {
                    // *Un échec silencieux est une boîte vide* : on retombe sur le parcours hébergé.
                    setMontrerLActivation(false);
                    setEchecDeLActivation(true);
                  }}
                />
              </div>
            ) : (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-900/50">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#635BFF]/10"><CreditCard size={24} className="text-[#635BFF]" /></div>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">Stripe Connect</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{echecDeLActivation ? t("stripeEmbeddedUnavailable") : t("stripeSecure")}</p>
                </div>
              </div>
              {/**
                * ⚠️ **UN SEUL BOUTON À LA FOIS, ET C'EST LA MÊME RÈGLE QU'AU LOT 2.** L'intégré
                * quand il est possible ; l'hébergé **sinon** — pas de clé publiable, ou un échec
                * de chargement. *Deux portes vers le même geste, affichées ensemble, obligent le
                * Voyageur à choisir sans savoir sur quoi.* Et *un geste qui ne peut pas aboutir ne
                * s'affiche pas* (A209) : l'une des deux est TOUJOURS là.
                */}
              {peutMonterUnComposantConnect(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY) && !echecDeLActivation ? (
                <button type="button" onClick={ouvrirLActivation} disabled={isStripeLoading} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-mango px-4 py-2.5 text-sm font-semibold text-mango-ink transition-colors hover:bg-mango-hover disabled:opacity-60">
                  {isStripeLoading ? <><Loader2 size={16} className="animate-spin" />{t("stripeEmbeddedOpening")}</> : t("stripeEmbeddedCta")}
                </button>
              ) : (
                <button type="button" onClick={handleStripeConnect} disabled={isStripeLoading} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#635BFF] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#5147E5] disabled:opacity-60">
                  {isStripeLoading ? <><Loader2 size={16} className="animate-spin" />{t("stripeConnecting")}</> : <>{t("stripeConnect")}<ExternalLink size={14} /></>}
                </button>
              )}
            </div>
            )}

            <p className="text-xs text-slate-500 dark:text-slate-400">{t("stripeSkipHint")}</p>

            <div className="flex items-center justify-between gap-3 pt-4">
              <button type="button" onClick={() => setCurrentStep("profile")} className="inline-flex h-12 items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200">
                <ArrowLeft size={16} className="mr-2" />{t("back")}
              </button>
              <button type="button" onClick={handleSkipStripe} disabled={isSaving} className="inline-flex h-12 items-center justify-center rounded-2xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 disabled:opacity-50">
                {isSaving ? <Loader2 size={16} className="animate-spin" /> : (isStripeOnlyMode ? t("finishLater") : t("finish"))}
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
