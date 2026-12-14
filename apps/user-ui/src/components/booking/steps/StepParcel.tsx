"use client";

import { ChevronDown, Lightbulb, Minus, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import {
  CLE_COLIS_OUVERT_EXPEDITEUR,
  CLE_TITRE_DES_INTERDITS,
  NAMESPACE_DES_INTERDITS,
  ligneDesInterdits,
} from "@/lib/ce-qui-ne-voyage-pas";
import { useCallback, useMemo, useRef, useState } from "react";
import { MAX_PARCEL_KG, MAX_PHOTOS, isPerKgTrip, parseWeight } from "../booking.config";
import { quoteShipperPrice } from "@packages/pricing";
import { PHOTO_MAX_SIZE_BYTES } from "@/hooks/useImageKitUpload";
import { toast } from "sonner";
import { usePricingParams } from "@/hooks/usePricingParams";
import { formatMoney } from "@/lib/pricing-example";
import { intlTagFor } from "@/lib/number-format";
import { partagerLesFamilles } from "@/lib/familles-affichees"; // R41.2
// R41.1 — LA RÈGLE EXISTE DÉJÀ, PARTAGÉE ET DUPLIQUÉE À L'OCTET PRÈS AVEC LE
// TÉLÉPHONE (D228). Elle n'était appelée qu'à la CRÉATION du trajet, contre
// `capacityKg` ; la réservation pose la même question contre `remainingKg`.
// *Une source de vérité que l'on n'importe pas est un commentaire* (D110).
import { BAG_FRANCHISE_KG, bagActive, bagLabelKey, type BagProduct } from "@/lib/bag-products";
// R41.3 — la place annoncée et ce qui a changé : une règle pure, dupliquée à
// l'octet près avec le téléphone (sixième du dépôt sous ce régime).
import { changementDeCapacite, placeAnnoncee } from "@/lib/capacite-restante";
import {
  FormField,
  FormInput,
  FormSelect,
  FormTextarea,
  InfoTooltip,
  InsuranceOption,
  PhotoGrid,
  RequiredBadge,
  RenderBoldText,
  SectionTitle,
} from "../BookingFormUi";
import {
  PARCEL_FAMILIES,
  type Draft,
  type ParcelCategory,
  type ParcelFamily,
  type ParcelPhoto,
  type ParcelProduct,
  type PhotoContext,
  type SizeClass,
  type TripContext,
  type ValidationErrors,
} from "../booking.types";
import { HAUTEUR_DE_CIBLE } from "@/lib/boutons/cible-tactile";


function ChoiceChip({
  active,
  disabled,
  title,
  onClickAction,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  title?: string;
  onClickAction: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      title={title}
      onClick={onClickAction}
      className={[
        "inline-flex min-h-[44px] items-center rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
        active
          ? "border-mango/60 bg-mango-tint text-slate-900 dark:bg-mango/10 dark:text-mango-on-dark"
          : disabled
            ? "cursor-not-allowed border-slate-100 text-slate-600 line-through dark:border-slate-800 dark:text-slate-300"
            // Fond TRANSPARENT : rempli, la seule pastille non refusée d'une rangée
            // prenait l'air d'une seconde sélection (revue UX 17/10).
            : "border-slate-200 bg-transparent text-slate-600 hover:border-slate-400 dark:border-slate-700 dark:text-slate-300",
      ].join(" ")}
    >
      {children}
    </button>
  );
}

type Props = {
  trip: TripContext;
  draft: Draft;
  setDraftAction: (updater: (prev: Draft) => Draft) => void;
  errors: ValidationErrors;
};

const GOLDEN_RULES_KEYS = ["pack", "weigh", "describe", "prohibited"] as const;

export default function StepParcel({
                                     trip,
                                     draft,
                                     setDraftAction,
                                     errors,
                                   }: Props) {
  const pricingParams = usePricingParams(); // D62 7A
  const t = useTranslations("booking");
  /**
   * R41.1 — les noms de franchise vivent dans `tripDetail`, et ils y restent.
   * Les recopier dans `booking.json` ferait **deux domiciles pour huit
   * libellés** — exactement la dette que D110 nomme. Un second traducteur ne
   * coûte rien ; une copie coûte une divergence.
   */
  const tBag = useTranslations("tripDetail");
  /**
   * **D259 — CE COMMENTAIRE AVAIT RAISON ET NE SUFFISAIT PAS.** Il disait déjà
   * « UNE source, pas une copie qui divergera », et désignait le dictionnaire
   * de la fiche trajet. Elle a divergé quand même : la case que le Voyageur
   * coche à la prise en charge en nommait **trois** là où celle-ci en nomme
   * **six**. *Une source de vérité qu'on n'importe pas est un commentaire*
   * (D110) — c'en était littéralement un. Elle vient maintenant d'un module.
   */
  const tInterdits = useTranslations(NAMESPACE_DES_INTERDITS);
  const locale = useLocale();
  const [showProhibited, setShowProhibited] = useState(false);
  const [showRefused, setShowRefused] = useState(false);
  // R41.2 — le repli des familles acceptées, au-delà du seuil partagé.
  const [showMoreFamilies, setShowMoreFamilies] = useState(false);

  const photoTagContent = t("step1.photos.tagContent");
  const photoTagPackaged = t("step1.photos.tagPackaged");

  const handleAddPhotos = useCallback(
    (files: File[]) => {
      // ANO-WEB-39 (recette 5.12) — une photo trop lourde est refusée DÈS la sélection, avec son message,
      // et non à l'étape 4 au moment du paiement (le téléversement, lui, part au paiement).
      const acceptees = files.filter((f) => f.size <= PHOTO_MAX_SIZE_BYTES);
      if (acceptees.length < files.length) {
        toast.error(t("step4.errors.UPLOAD_TOO_LARGE", { maxMb: Math.round(PHOTO_MAX_SIZE_BYTES / (1024 * 1024)) }));
      }
      if (acceptees.length === 0) return;
      setDraftAction((prev) => {
        const room = MAX_PHOTOS - prev.photos.length;
        const toAdd = acceptees.slice(0, room);
        const newPhotos: ParcelPhoto[] = toAdd.map((file, i) => {
          const totalIndex = prev.photos.length + i;
          const previewUrl = URL.createObjectURL(file);
          let context: PhotoContext = "CUSTOM";
          let label: string | undefined;
          if (totalIndex === 0) {
            context = "DECLARED_CONTENT";
            label = photoTagContent;
          } else if (totalIndex === 1) {
            context = "DECLARED_PACKAGED";
            label = photoTagPackaged;
          }
          return {
            id: `photo-${Date.now()}-${totalIndex}-${Math.random().toString(36).slice(2, 7)}`,
            file,
            previewUrl,
            context,
            label,
          };
        });
        return { ...prev, photos: [...prev.photos, ...newPhotos] };
      });
    },
    [setDraftAction, photoTagContent, photoTagPackaged]
  );

  const handleRemovePhoto = useCallback(
    (id: string) => {
      setDraftAction((prev) => {
        const photo = prev.photos.find((p) => p.id === id);
        if (photo?.previewUrl) URL.revokeObjectURL(photo.previewUrl);
        return { ...prev, photos: prev.photos.filter((p) => p.id !== id) };
      });
    },
    [setDraftAction]
  );

  /**
   * **R41.11 — CONSÉQUENCE NOMMÉE, PAS DÉCISION.** Les photos n'étaient
   * obligatoires **que** sous la garantie payante (D22). Celle-ci retirée, elles
   * redeviennent facultatives — ce qu'elles sont déjà pour toute réservation
   * d'aujourd'hui, qui est en protection de base.
   *
   * ⚠️ **Signalé plutôt que tranché** : les photos sont ce qu'un médiateur
   * regarde. Les rendre obligatoires POUR TOUS serait une décision de produit,
   * pas la conséquence de ce lot. Inscrite au backlog.
   *
   * Il n'y a donc **plus de variable du tout** : un `photosRequired = false`
   * avec sa branche de rendu serait du style mort qui a l'air d'une règle —
   * c'est le défaut que D100 a trouvé dans `SearchFiltersSidebar`
   * (`const disabled = false` et ses quatre branches inatteignables).
   */
  const perKg = isPerKgTrip(trip);

  const categoryOptions = trip.acceptedCategories.map((cat) => ({
    value: cat,
    label: t("step1.parcelDetails.categoryOption", {
      label: t(`categories.${cat}`),
      price: formatMoney(trip.categoryPrices[cat] ?? 0, intlTagFor(locale)),
    }),
  }));

  const goldenRules = GOLDEN_RULES_KEYS.map((key) =>
    t(`step1.goldenRules.${key}`, { carrierFirstName: trip.carrier.firstName })
  );

  // ── D14 — ce que le Voyageur ACCEPTE d'abord ; ses refus repliés ──────────
  // Six pastilles barrées en tête de page, c'était six fois « non » avant le
  // premier « oui » (revue UX 17/10).
  const acceptedFamilies = PARCEL_FAMILIES.filter(
    (f) => trip.familyStances[f]?.mode !== "REFUSE"
  );
  const refusedFamilies = PARCEL_FAMILIES.filter(
    (f) => trip.familyStances[f]?.mode === "REFUSE"
  );
  // R41.2 — le seuil vit dans `familles-affichees.ts`, pur et DUPLIQUÉ À
  // L'OCTET PRÈS avec le natif : deux copies d'un même seuil sont deux seuils.
  const { visibles: famillesVisibles, repliees: famillesRepliees } =
    partagerLesFamilles(acceptedFamilies);

  // ── PRC-03 — la taille dit son PRIX, pas son coefficient ─────────────────
  // « ×1,1 » est de la mécanique interne. On montre l'écart en euros, calculé
  // par LE moteur (@packages/pricing) avec les paramètres de la plateforme —
  // plancher par colis compris, d'où le cas « la taille ne change rien ».
  const sizeDeltaCents = useMemo((): Record<SizeClass, number> | null => {
    if (!perKg || draft.product !== "PARCEL") return null;
    const weight = parseWeight(draft.weightKg);
    if (!weight || weight <= 0) return null;
    const stance = trip.familyStances[draft.family];
    const surchargePct = stance?.mode === "SURCHARGE" ? stance.surchargePct : 0;
    try {
      const totals = (["S", "M", "L"] as SizeClass[]).map(
        (sz) =>
          quoteShipperPrice(
            {
              product: "PARCEL",
              pricePerKgCents: trip.pricePerKgCents,
              weightKg: weight,
              sizeClass: sz,
              familySurchargePct: surchargePct,
              protection: draft.insurance,
            },
            pricingParams
          ).totalShipperCents
      );
      const cheapest = Math.min(...totals);
      return { S: totals[0] - cheapest, M: totals[1] - cheapest, L: totals[2] - cheapest };
    } catch {
      // Prix du trajet absent / incohérent : on n'invente pas d'écart, on n'affiche rien.
      return null;
    }
  }, [perKg, draft.product, draft.weightKg, draft.family, draft.insurance, trip.familyStances, trip.pricePerKgCents, pricingParams]);

  // R41.11 — `guaranteeCap` et `guaranteePremium` sont partis avec le palier
  // payant. Ils lisaient les paramètres de la plateforme pour qu'un admin ne
  // fasse pas mentir la page ; il n'y a plus de page à faire mentir.

  const sizeIsFlat =
    sizeDeltaCents !== null &&
    sizeDeltaCents.S === 0 &&
    sizeDeltaCents.M === 0 &&
    sizeDeltaCents.L === 0;
  const sizeHint = sizeDeltaCents === null
    ? t("step1.size.hintPending")
    : sizeIsFlat
      ? t("step1.size.hintFlat")
      : t("step1.size.hint");

  /**
   * Le devis du choix COURANT — pour deux choses que seul lui connaît : la place
   * réellement réservée (D81/CAP-01) et la RAISON du poids facturé. Les écarts
   * par taille ci-dessus comparent trois devis ; celui-ci décrit le devis réel.
   */
  const currentQuote = useMemo(() => {
    const weight = parseWeight(draft.weightKg);
    if (!perKg || draft.product !== "PARCEL" || !weight || !draft.sizeClass) return null;
    try {
      return quoteShipperPrice(
        {
          product: "PARCEL",
          pricePerKgCents: trip.pricePerKgCents,
          weightKg: weight,
          sizeClass: draft.sizeClass,
          familySurchargePct: draft.family ? (trip.familyStances?.[draft.family]?.surchargePct ?? 0) : 0,
          protection: draft.insurance,
        },
        pricingParams
      );
    } catch {
      return null;
    }
  }, [perKg, draft.product, draft.weightKg, draft.sizeClass, draft.family, draft.insurance, trip.familyStances, trip.pricePerKgCents, pricingParams]);

  /** La place RÉSERVÉE : le poids facturé, pas le poids déclaré (D81). */
  const capacityUsedKg = currentQuote?.capacityKgConsumed ?? parseWeight(draft.weightKg) ?? 0;
  /**
   * R41.3 — **la place annoncée déduit le poids FACTURÉ** (`capacityKgConsumed`,
   * D81) et non le poids saisi : un colis « demi-valise » d'1 kg réserve 6 kg.
   * La demande proposait de soustraire le poids saisi — ce qui annoncerait
   * **plus de place qu'il n'en reste**, et d'autant plus que le colis est
   * volumineux. *Un affichage qui se trompe dans le sens rassurant est pire
   * qu'un affichage absent.*
   */
  const placeRestante = placeAnnoncee(trip.remainingKg, capacityUsedKg);
  /**
   * **CE QUE L'ÉCRAN A VU EN S'OUVRANT.** La référence reste celle du serveur ;
   * on ne mémorise ici qu'un point de comparaison, pour pouvoir DIRE qu'elle a
   * baissé. `useRef` et non `useState` : ce n'est pas un état qui rend, c'est un
   * souvenir.
   */
  const placeALOuverture = useRef<number | null>(null);
  if (placeALOuverture.current === null && typeof trip.remainingKg === "number") {
    placeALOuverture.current = trip.remainingKg;
  }
  const changement = changementDeCapacite(placeALOuverture.current, trip.remainingKg, capacityUsedKg);
  const capacityTight =
    typeof trip.remainingKg === "number" && capacityUsedKg > trip.remainingKg * 0.8;

  /** Pourquoi le poids facturé diffère du poids saisi — `billableReason`, affiché enfin. */
  const billedNote = (() => {
    if (!currentQuote?.billableReason || currentQuote.billableReason === "ACTUAL") return null;
    if (currentQuote.billableWeightKg === null) return null;
    return currentQuote.billableReason === "SIZE_MIN"
      ? t("step1.parcelCard.billedSizeMin", { kg: currentQuote.billableWeightKg, size: currentQuote.sizeClass ?? "" })
      : t("step1.parcelCard.billedFloor", { kg: currentQuote.billableWeightKg });
  })();

  /** Le pas : fin là où vivent les colis réels, large au-dessus. */
  const adjustWeight = (direction: 1 | -1) => {
    const current = parseWeight(draft.weightKg) ?? 0;
    const step = current < 5 ? 0.5 : 1;
    // `0.1 + 0.2` ne vaut pas `0.3` : on arrondit au dixième, sinon l'écran
    // affiche « 2.9000000000000004 ».
    const next = Math.round((current + direction * step) * 10) / 10;
    const ceiling = Math.min(MAX_PARCEL_KG, trip.remainingKg ?? MAX_PARCEL_KG);
    setDraftAction((prev) => ({ ...prev, weightKg: String(Math.min(ceiling, Math.max(0.1, next))) }));
  };

  // ── Les blocs de la page, nommés — l'ordre se lit d'un coup d'œil tout en bas ──

  const familyChip = (f: ParcelFamily, refused: boolean) => {
    const st = trip.familyStances[f];
    const pct = st?.mode === "SURCHARGE" ? st.surchargePct : 0;
    return (
      <ChoiceChip
        key={f}
        active={!refused && draft.family === f}
        disabled={refused}
        title={refused ? t("step1.family.refused", { carrierFirstName: trip.carrier.firstName }) : undefined}
        onClickAction={() => setDraftAction((prev) => ({ ...prev, family: f }))}
      >
        {t(`families.${f}`)}
        {pct > 0 && (
          <span className="ml-1 font-bold text-amber-700 dark:text-mango-on-dark">+{pct} %</span>
        )}
      </ChoiceChip>
    );
  };

  /**
   * PRC-04 — colis au kilo ou bagage entier (seulement si le Voyageur en propose un).
   *
   * ── R41.1 — DEUX DÉFAUTS DANS CE SEUL BLOC, ET UNE SEULE CAUSE ─────────────
   * Il ne posait qu'UNE question — « le Voyageur propose-t-il ce bagage ? » —
   * là où il y en a deux.
   *
   * **① LA PLACE.** Un bagage en soute consomme sa franchise NOMINALE de 23 kg
   * (PRC-04) ; il était proposé sur un trajet où il ne restait que 20,7 kg, et
   * le refus n'arrivait qu'au clic sur « Continuer ». *La règle existait sur
   * les TROIS* — ici (`booking.config.ts`), sur le téléphone
   * (`booking-rules.ts`) et au serveur (garde atomique de CAP-01) : **ce qui
   * manquait n'était pas la règle, c'était l'affordance.**
   *
   * **② LE NOM.** `bagLabelKey` (D228) choisit le mot selon le mode de
   * transport — « Coffre (23 kg) » en voiture, « Grande valise (23 kg) » en
   * train. Il était appelé sur la fiche du trajet et à la création, **jamais
   * ici** : le même bagage portait donc deux noms à deux écrans d'intervalle,
   * et le tunnel annonçait « soute » sur un trajet en voiture. *Après avoir
   * corrigé un écran, grep son jumeau* (D97) — le tunnel était le jumeau que
   * D228 n'a pas regardé.
   *
   * ── POURQUOI DÉSACTIVÉ ET NON ESTOMPÉ-MAIS-TAPABLE ────────────────────────
   * La maison a déjà une règle pour « une option qui existe et ne donne rien » :
   * D100 garde les facettes à zéro **estompées et tapables**, parce qu'*une
   * facette à zéro est la porte de SORTIE d'un filtre qui ne rend rien*. Elle
   * ne transfère pas ici, et la raison est nommée : **un bagage sans place
   * n'est la sortie de rien** — le taper ne défait aucun filtre, il mène à un
   * refus. On désactive donc, AVEC la raison visible. *Une justification de
   * mise en page vaut pour le contexte qui l'a motivée* (D104).
   */
  /**
   * **LE TUNNEL CONNAÎT UN MODE QUE LE MODULE PARTAGÉ IGNORE — et c'est le
   * typechecker qui l'a dit.** `booking.types.ts` déclare
   * `travelMode: "PLANE" | "TRAIN" | "CAR" | "BUS" | null`, alors que **`BUS`
   * n'existe ni au contrat Zod ni au schéma Prisma** : il est entré par le `as`
   * du mapper (`trip-context.mapper.ts:55`) et vit dans les deux dictionnaires.
   * Entrée délibérément anticipée, donc **on ne la retire pas ici** — ce serait
   * hors du périmètre de ce lot et non mesuré ; elle est NOMMÉE comme dette.
   *
   * On rétrécit donc au point d'appel, et le résultat est **juste et non un
   * repli** : la doc de `bagLabelKey` dit qu'un mode inconnu rend le libellé
   * **neutre** (« Bagage 23 kg »), *« qui n'est jamais faux, plutôt que le
   * vocabulaire de l'avion, qui l'est deux fois sur trois »*. Pour un bus,
   * neutre est exactement le bon mot.
   */
  const modeConnuDuModule = trip.travelMode === "PLANE" || trip.travelMode === "TRAIN" || trip.travelMode === "CAR" ? trip.travelMode : null;

  // Pas de `useCallback` : la fonction est appelée dans le `.map` du rendu
  // courant, donc mémoriser ne gagne rien — et sur le jumeau natif, le même
  // hook était tombé APRÈS une sortie anticipée (le balayage de D83 l'a
  // attrapé). *On aligne les deux fronts sur la forme qui ne peut pas mal se
  // placer.*
  const franchiseTientEncore = (k: ParcelProduct, cents: number | null): boolean =>
    k === "PARCEL" || bagActive(cents, BAG_FRANCHISE_KG[k as BagProduct], trip.remainingKg);

  const productBlock =
    trip.checkedBag23PriceCents || trip.cabinBag12PriceCents ? (
      <FormField label={t("step1.product.label")} error={errors.product}>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["PARCEL", t("step1.product.parcel"), null],
              ["CHECKED_BAG_23KG", tBag(`offer.bagNames.${bagLabelKey("CHECKED_BAG_23KG", modeConnuDuModule)}`), trip.checkedBag23PriceCents],
              ["CABIN_BAG_12KG", tBag(`offer.bagNames.${bagLabelKey("CABIN_BAG_12KG", modeConnuDuModule)}`), trip.cabinBag12PriceCents],
            ] as Array<[ParcelProduct, string, number | null]>
          )
            .filter(([k, , cents]) => k === "PARCEL" || !!cents)
            .map(([k, label, cents]) => {
              const disponible = franchiseTientEncore(k, cents);
              return (
                <ChoiceChip
                  key={k}
                  active={disponible && draft.product === k}
                  disabled={!disponible}
                  title={disponible ? undefined : t("step1.product.noRoom")}
                  onClickAction={() => setDraftAction((prev) => ({ ...prev, product: k }))}
                >
                  {label}
                  {cents ? <span className="ml-1 font-bold">{formatMoney(cents / 100, intlTagFor(locale))}</span> : null}
                </ChoiceChip>
              );
            })}
        </div>
        {/* R41.1 — LA RAISON EST ÉCRITE, PAS SEULEMENT SURVOLÉE. Un `title` ne
            se lit ni au doigt ni au lecteur d'écran : *un refus qui n'existe
            que dans une infobulle est un refus que personne ne lit.* */}
        {[["CHECKED_BAG_23KG", trip.checkedBag23PriceCents], ["CABIN_BAG_12KG", trip.cabinBag12PriceCents]].some(
          ([k, cents]) => !!cents && !franchiseTientEncore(k as ParcelProduct, cents as number | null)
        ) && (
          <div className="mt-1.5 text-xs text-amber-700 dark:text-mango-on-dark">{t("step1.product.noRoom")}</div>
        )}
        {/* CAP-01 — la place restante conditionne AUSSI le bagage entier (23 ou 12 kg) :
            elle n'était annoncée que sous le poids du colis, donc invisible pour un bagage. */}
        {draft.product !== "PARCEL" && typeof trip.remainingKg === "number" && (
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t("step1.parcelDetails.remainingKg", { kg: trip.remainingKg })}
          </div>
        )}
      </FormField>
    ) : null;

  /**
   * D14 — ce que le Voyageur accepte d'abord ; ses refus repliés sous une ligne.
   *
   * **R41.2 — le bloc NOMME le Voyageur et ses deux listes.** L'indice disait
   * « Le Voyageur choisit ce qu'il accepte de transporter » : une généralité sur
   * le fonctionnement du produit, là où l'Expéditeur veut savoir **ce que CETTE
   * personne accepte**. Il dit désormais « [Prénom] accepte de transporter : »,
   * et la ligne des refus « [Prénom] refuse de transporter : » au lieu de
   * compter des familles.
   *
   * **Le prénom n'est PAS reformaté ici, et c'est une décision** : D172 a tranché
   * que l'on normalise à la **frontière d'écriture**, pas à l'affichage —
   * `.firstName` est lu **487 fois dans 196 fichiers**, et le mettre en forme au
   * 488ᵉ site est exactement ce que cette décision refuse.
   *
   * Au-delà du seuil partagé, les familles acceptées passent sous un repli **qui
   * dit combien il cache** — *un repli muet se lit comme une fin de liste.*
   */
  const familyBlock = (
    <FormField label={t("step1.family.label")} error={errors.family}>
      {acceptedFamilies.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {famillesVisibles.map((f) => familyChip(f, false))}
          {showMoreFamilies && famillesRepliees.map((f) => familyChip(f, false))}
        </div>
      ) : (
        <p className="text-corps text-amber-700 dark:text-mango-on-dark">
          {t("step1.family.noneAccepted", { carrierFirstName: trip.carrier.firstName })}
        </p>
      )}
      {famillesRepliees.length > 0 && (
        <button
          type="button"
          onClick={() => setShowMoreFamilies((v) => !v)}
          aria-expanded={showMoreFamilies}
          className={`${HAUTEUR_DE_CIBLE} mt-1.5 inline-flex items-center gap-1 text-xs text-slate-500 underline-offset-2 hover:underline dark:text-slate-400`}
        >
          {showMoreFamilies
            ? t("step1.family.lessToggle")
            : t("step1.family.moreToggle", { count: famillesRepliees.length })}
          <ChevronDown
            size={13}
            className={showMoreFamilies ? "rotate-180 transition-transform" : "transition-transform"}
          />
        </button>
      )}
      {/* L'indice appartient au CHAMP : rendu par `FormField`, il tombait sous la
          ligne des refus et se lisait comme un commentaire sur les refus. */}
      <div className="mt-1.5 text-xs leading-5 text-slate-500 dark:text-slate-400">
        {t("step1.family.hint", { carrierFirstName: trip.carrier.firstName })}
      </div>
      {refusedFamilies.length > 0 && (
        <div className="mt-1.5">
          <button
            type="button"
            onClick={() => setShowRefused((v) => !v)}
            aria-expanded={showRefused}
            className={`${HAUTEUR_DE_CIBLE} inline-flex items-center gap-1 text-xs text-slate-500 underline-offset-2 hover:underline dark:text-slate-400`}
          >
            {t("step1.family.refusedToggle", {
              count: refusedFamilies.length,
              carrierFirstName: trip.carrier.firstName,
            })}
            <ChevronDown
              size={13}
              className={showRefused ? "rotate-180 transition-transform" : "transition-transform"}
            />
          </button>
          {showRefused && (
            <div className="mt-2 flex flex-wrap gap-2">{refusedFamilies.map((f) => familyChip(f, true))}</div>
          )}
        </div>
      )}
    </FormField>
  );

  /**
   * LA CARTE DU COLIS — poids ET taille dans un seul objet, parce que c'est une
   * seule décision : depuis D81, `poidsFacturé = max(poidsRéel, plancher,
   * minimumDeLaTaille)`. Les séparer en deux champs laissait croire qu'ils
   * étaient indépendants, et le prix sautait sans raison lisible.
   * L'ordre poids → taille suit A214 : sans poids, aucune taille n'a d'écart à
   * annoncer.
   */
  const parcelCardBlock = (
    // Pleine largeur et `SectionTitle`, comme « Protection du colis » : deux
    // blocs de même nature doivent avoir la même largeur et le même titre, sinon
    // la page donne l'impression de deux mises en page cousues ensemble.
    <div className="mb-4">
      {/* R41.3 — LE COMPTEUR EST À DROITE DU TITRE, et c'est un DÉPLACEMENT, pas
          un ajout : il vivait sous le libellé « Poids », où il se lisait comme
          une contrainte du champ plutôt que comme l'état du trajet. Sous le
          titre de la carte, il dit ce qu'il est — la place qui reste, pendant
          qu'on remplit. */}
      <div className="flex items-baseline justify-between gap-3">
        <SectionTitle>{t("step1.parcelCard.title")}</SectionTitle>
        {placeRestante !== null && (
          <span
            className={`shrink-0 text-xs tabular-nums ${
              capacityTight ? "font-medium text-amber-700 dark:text-mango-on-dark" : "text-slate-500 dark:text-slate-400"
            }`}
          >
            {t("step1.parcelCard.capacityLeft", { kg: placeRestante })}
          </span>
        )}
      </div>

      {/* Une carte à filets fins : chaque ligne est « libellé gras · ligne grise ·
          contrôle à droite ». Pas de cadre dans un cadre — c'est le blanc qui
          fait la structure. */}
      <div className="rounded-2xl border border-slate-200 px-4 dark:border-slate-800">
        {/* R41.3 — QUELQU'UN A RÉSERVÉ PENDANT QUE JE REMPLISSAIS. Deux phrases,
            parce que ce sont deux faits : « c'est arrivé » et « ça te
            concerne ». Les confondre apprend à ne plus les lire. */}
        {changement.aBaisse && (
          <div
            className={`mt-3 rounded-lg px-3 py-2 text-xs ${
              changement.neTientPlus
                ? "bg-amber-50 font-medium text-amber-800 dark:bg-amber-500/10 dark:text-mango-on-dark"
                : "text-slate-500 dark:text-slate-400"
            }`}
            role="status"
          >
            {t("step1.parcelCard.capacityDropped", { kg: changement.perduKg })}
            {changement.neTientPlus ? ` ${t("step1.parcelCard.capacityDroppedBlocking")}` : ""}
          </div>
        )}
        {/* LE POIDS — le libellé et sa contrainte à gauche, le pas à droite. La
            contrainte se dit en MOTS et passe en mangue avant la limite : une
            phrase survit à n'importe quel écran, une jauge non. */}
        <div className="flex items-center gap-3 py-4">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              {t("step1.parcelDetails.weightLabel")}
            </div>
            <div
              className={`text-xs ${
                capacityTight ? "font-medium text-amber-700 dark:text-mango-on-dark" : "text-slate-500 dark:text-slate-400"
              }`}
            >
              {/* R41.3 — « Kg à envoyer », et non plus « X kg restants sur ce
                  trajet » : sous un libellé « Poids », un compteur de place se
                  lit comme une limite du champ. Ce que la ligne doit dire, c'est
                  ce qu'on SAISIT ; la place qui reste est au titre. */}
              {typeof trip.remainingKg === "number"
                ? t("step1.parcelCard.toSend")
                : t("step1.parcelCard.weightFree")}
            </div>
          </div>
          <div className="flex flex-shrink-0 items-center gap-2">
            <StepperButton
              direction="minus"
              label={t("step1.parcelCard.decrease")}
              disabled={(parseWeight(draft.weightKg) ?? 0) <= 0.1}
              onClickAction={() => adjustWeight(-1)}
            />
            <div className="flex min-w-[56px] items-baseline justify-center gap-0.5">
              <input
                type="text"
                inputMode="decimal"
                value={draft.weightKg}
                onChange={(e) => setDraftAction((prev) => ({ ...prev, weightKg: e.target.value }))}
                aria-label={t("step1.parcelDetails.weightLabel")}
                className="w-10 border-0 bg-transparent p-0 text-center text-titreDeBloc font-bold text-slate-900 outline-none dark:text-white"
              />
              <span className="text-xs text-slate-500 dark:text-slate-400">kg</span>
            </div>
            <StepperButton
              direction="plus"
              label={t("step1.parcelCard.increase")}
              disabled={
                typeof trip.remainingKg === "number" && (parseWeight(draft.weightKg) ?? 0) >= trip.remainingKg
              }
              onClickAction={() => adjustWeight(1)}
            />
          </div>
        </div>

        {/* LES TAILLES — des lignes pleine largeur, le choix par une pastille à
            DROITE, la conséquence en ligne grise, et AUCUNE illustration
            (révision du 21/10). Les silhouettes à l'échelle avaient un sens en
            COLONNES, où trois rectangles adjacents se comparent d'un regard ;
            empilées, elles sont séparées par soixante pixels de texte et l'œil
            ne compare plus rien. « Une boîte à chaussures » dit déjà tout. */}
        <div role="radiogroup" aria-label={t("step1.size.label")}>
          {(["S", "M", "L"] as SizeClass[]).map((sz) => {
            const active = draft.sizeClass === sz;
            const delta = sizeDeltaCents?.[sz] ?? 0;
            /**
             * **R41.4 — LE MONTANT NOMME SA CAUSE.** Il affichait « +24,47 € »
             * seul, et la question posée était : *d'où sort ce nombre ?* La
             * réponse n'est pas un coefficient : **depuis D81, la taille ne
             * multiplie rien — elle pose un poids FACTURÉ MINIMUM**, c'est-à-dire
             * la place qu'elle prend dans le bagage (CAP-01).
             *
             * Un colis d'1 kg déclaré « demi-valise » est donc facturé 6 kg : le
             * supplément n'est pas une majoration, c'est **la place réservée**.
             * *Un montant sans sa cause se lit comme une taxe.*
             *
             * Le minimum vient du moteur (`sizeMinKg`, paramètre de plateforme
             * D62), jamais d'un nombre écrit ici.
             */
            const minKg = pricingParams.sizeMinKg?.[sz] ?? 0;
            const detail =
              sizeDeltaCents === null
                ? null
                : delta === 0
                  ? t("step1.parcelCard.sizeIncluded")
                  : minKg > 0
                    ? t("step1.size.extraWithMin", {
                        kg: minKg,
                        amount: formatMoney(delta / 100, intlTagFor(locale)),
                      })
                    : t("step1.size.extra", { amount: formatMoney(delta / 100, intlTagFor(locale)) });
            return (
              <button
                key={sz}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setDraftAction((prev) => ({ ...prev, sizeClass: sz }))}
                className="flex w-full items-center gap-3 border-t border-slate-100 py-4 text-left transition-opacity hover:opacity-80 dark:border-slate-800/70"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                    {sz} · {t(`step1.size.${sz}`)}
                  </span>
                  {detail && (
                    <span className="block text-xs text-slate-500 dark:text-slate-400">{detail}</span>
                  )}
                </span>
                <span
                  className={`flex h-[22px] w-[22px] flex-shrink-0 items-center justify-center rounded-full border-[1.5px] ${
                    active ? "border-mango" : "border-slate-400"
                  }`}
                >
                  {active && <span className="block h-2.5 w-2.5 rounded-full bg-mango" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {errors.weightKg && (
        <div className="mt-1.5 text-xs font-medium text-mango-on-tint dark:text-mango-on-dark">
          {errors.weightKg}
        </div>
      )}
      {errors.sizeClass && (
        <div className="mt-1.5 text-xs font-medium text-mango-on-tint dark:text-mango-on-dark">
          {errors.sizeClass}
        </div>
      )}

      {/* D81 sous la carte, comme « Annulation gratuite » sous le récapitulatif
          de la référence : la conséquence, en gris, au contact de la décision. */}
      <div className="mt-2 text-xs leading-[1.5] text-slate-500 dark:text-slate-400">
        {billedNote ?? sizeHint}
      </div>
    </div>
  );

  /**
   * LA VALEUR DU CONTENU — même grammaire que « Ton colis » et « Protection du
   * colis » : un titre, une carte, une ligne « libellé gras · ligne grise ·
   * contrôle à droite ». Une seule grammaire sur toute l'étape.
   *
   * Elle ne fait PAS le prix du transport : elle fixe le plafond
   * d'indemnisation. Elle est donc posée juste avant la protection, qu'elle
   * commande — et non à côté du poids, où elle laissait croire qu'elle entrait
   * dans le calcul. L'explication passe en ligne grise plutôt qu'en infobulle :
   * une phrase visible vaut mieux qu'une phrase à découvrir.
   */
  const valueBlock = (
    <div className="mb-4">
      {/* PAS de `SectionTitle` ici : il répéterait mot pour mot le libellé de la
          ligne. La référence fait la même distinction — ses cartes de CHAMPS
          (« Voyageurs · 1 adulte · Modifier ») n'ont pas de titre au-dessus,
          seuls ses groupes d'OPTIONS en ont un. Une carte à une seule ligne se
          suffit à elle-même. */}
      <div className="rounded-2xl border border-slate-200 px-4 dark:border-slate-800">
        <div className="flex items-center gap-3 py-4">
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-slate-900 dark:text-white">
              {t("step1.parcelDetails.valueLabel")}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {t("step1.parcelDetails.valueHint")}
            </div>
          </div>
          <div className="flex flex-shrink-0 items-baseline gap-1">
            <input
              type="text"
              inputMode="numeric"
              value={draft.declaredValueEur}
              onChange={(e) => setDraftAction((prev) => ({ ...prev, declaredValueEur: e.target.value }))}
              placeholder="150"
              aria-label={t("step1.parcelDetails.valueLabel")}
              className={`w-16 border-b bg-transparent pb-0.5 text-right text-titreDeBloc font-bold outline-none ${
                errors.declaredValueEur
                  ? "border-mango text-amber-700 dark:text-mango-on-dark"
                  : "border-slate-200 text-slate-900 focus:border-slate-400 dark:border-slate-700 dark:text-white dark:focus:border-slate-500"
              }`}
            />
            <span className="text-corps text-slate-500 dark:text-slate-400">€</span>
          </div>
        </div>
      </div>
      {errors.declaredValueEur && (
        <div className="mt-1.5 text-xs font-medium text-mango-on-tint dark:text-mango-on-dark">
          {errors.declaredValueEur}
        </div>
      )}
    </div>
  );

  /** Legacy PER_CATEGORY (déprécié) : un prix par catégorie, donc ni taille ni
   *  écart à annoncer. Le poids y reste un simple champ — la carte du colis
   *  n'aurait rien à y montrer. */
  const legacyWeightValueBlock = (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3.5 sm:grid-cols-2 md:max-w-md">
      <FormFieldWithTooltip
        label={t("step1.parcelDetails.weightLabel")}
        tooltip={t("step1.parcelDetails.weightTooltip", { min: 0.5, floor: 8 })}
        error={errors.weightKg}
      >
        <FormInput
          value={draft.weightKg}
          onChangeAction={(v) => setDraftAction((prev) => ({ ...prev, weightKg: v }))}
          hasError={Boolean(errors.weightKg)}
          inputMode="decimal"
          placeholder={locale === "fr" ? "2,5" : "2.5"}
        />
      </FormFieldWithTooltip>
      {/* Le legacy garde un champ simple : la carte pleine largeur de la valeur
          n'a pas sa place dans une grille à deux colonnes, et ce moteur est
          déprécié — on ne lui refait pas une mise en page. */}
      <FormFieldWithTooltip
        label={t("step1.parcelDetails.valueLabel")}
        tooltip={t("step1.parcelDetails.declaredValueTooltip")}
        error={errors.declaredValueEur}
      >
        <FormInput
          value={draft.declaredValueEur}
          onChangeAction={(v) => setDraftAction((prev) => ({ ...prev, declaredValueEur: v }))}
          hasError={Boolean(errors.declaredValueEur)}
          inputMode="numeric"
          placeholder="150"
        />
      </FormFieldWithTooltip>
    </div>
  );

  /** Bagage entier : ni poids ni taille, seule la valeur du contenu reste à dire */
  const bagValueBlock = (
    <FormFieldWithTooltip
      label={t("step1.parcelDetails.valueLabel")}
      tooltip={t("step1.parcelDetails.declaredValueTooltip")}
      error={errors.declaredValueEur}
    >
      <FormInput
        value={draft.declaredValueEur}
        onChangeAction={(v) => setDraftAction((prev) => ({ ...prev, declaredValueEur: v }))}
        hasError={Boolean(errors.declaredValueEur)}
        inputMode="numeric"
        placeholder="150"
      />
    </FormFieldWithTooltip>
  );

  /** Legacy PER_CATEGORY — les trajets publiés avant le moteur au kilo */
  const legacyBlock = (
    <>
      <FormField label={t("step1.parcelDetails.categoryLabel")} error={errors.category}>
        <FormSelect<ParcelCategory>
          value={draft.category}
          onChangeAction={(value) => setDraftAction((prev) => ({ ...prev, category: value }))}
          options={categoryOptions}
          hasError={Boolean(errors.category)}
        />
      </FormField>
      {legacyWeightValueBlock}
    </>
  );

  /* D22 — la garantie AVANT les photos : c'est elle qui les rend obligatoires.
     Posée après, l'expéditeur lisait « facultatif » sur un champ qui ne l'était
     plus deux décisions plus bas. Et elle vit DANS le formulaire, y compris sur
     desktop : rangée dans la colonne « récapitulatif », une décision à +6 € est
     une décision qu'on ne prend pas (revue UX 17/10). */
  const insuranceBlock = (
    <>
      <SectionTitle>{t("insurance.title")}</SectionTitle>
      <InsuranceOption
        selected
        onSelectAction={() => setDraftAction((prev) => ({ ...prev, insurance: "BASIC" }))}
        title={t("insurance.basic.title")}
        price={t("insurance.basic.price")}
        priceVariant="free"
        description={t("insurance.basic.description")}
      />
      {/* R41.11 / D321 — LE PALIER PAYANT EST RETIRÉ, ET SON DÉPLIANT D'EXCLUSIONS
          AVEC LUI. Il vendait 500 € de couverture pour 6 € sans aucun mécanisme
          de versement (mesuré par R41.10 : le plafond n'avait que des
          consommateurs d'AFFICHAGE), et le § 6.1 des CGU exclut la
          responsabilité pour « perte, vol ou détérioration » — *Yamba excluait
          par contrat ce qu'elle vendait par ailleurs.*

          Garder la liste des exclusions ferait croire qu'il reste une couverture
          dont ce serait le périmètre : il n'y a plus rien à exclure.

          ⚠️ Et PAS de palier grisé « bientôt » : dans un tunnel de paiement,
          « bientôt » pose la question qu'il veut éviter — « donc je suis couvert
          de quoi, là, maintenant ? » — et la réponse honnête est moins bonne que
          le silence (D100, R41.1).

          Le jour où un assureur est contractualisé, le palier revient AVEC SON
          NOM : c'est le plan de GAR-02, et le schéma est prêt (GAR-03). */}
    </>
  );

  const descriptionBlock = (
    <FormField
      label={t("step1.parcelDetails.descriptionLabel")}
      error={errors.description}
      badge={<RequiredBadge label={t("step1.requiredBadge")} />}
    >
      <FormTextarea
        value={draft.description}
        onChangeAction={(v) => setDraftAction((prev) => ({ ...prev, description: v }))}
        placeholder={t("step1.parcelDetails.descriptionPlaceholder")}
        rows={2}
        hasError={Boolean(errors.description)}
      />
    </FormField>
  );

  const photosBlock = (
    <FormField
      label={t("step1.photos.label")}
      hint={t("step1.photos.hint", { max: MAX_PHOTOS })}
      error={errors.photos}
    >
      <PhotoGrid
        photos={draft.photos}
        maxSlots={Math.min(draft.photos.length + 1, MAX_PHOTOS)}
        onAddAction={handleAddPhotos}
        onRemoveAction={handleRemovePhoto}
        addLabel={t("step1.photos.add")}
        removeAriaLabel={t("step1.photos.remove")}
        cols={5}
      />
    </FormField>
  );

  /** Les règles d'or : repliées, à plat. Trois défauts payés d'un coup (captures
   *  du 17/10) — le titre s'écrivait DEUX fois à l'ouverture (le `summary` et le
   *  `TipBlock` portaient le même), le mot « Voir » disparaissait sans laisser de
   *  quoi replier, et un encadré teinté vivait dans un encadré bordé. */
  const goldenRulesBlock = (
    <details className="group mb-2 border-t border-slate-200 pt-3 dark:border-slate-800">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-corps font-medium text-slate-700 dark:text-slate-200">
        <Lightbulb size={15} className="flex-shrink-0 text-teal-700" />
        <span className="flex-1">{t("step1.goldenRules.title")}</span>
        <ChevronDown
          size={15}
          className="flex-shrink-0 text-slate-500 dark:text-slate-400 transition-transform group-open:rotate-180"
        />
      </summary>
      <ul className="mt-2.5 list-disc space-y-1 pl-10 text-corps leading-[1.7] text-slate-600 dark:text-slate-300">
        {goldenRules.map((rule, i) => (
          <li key={i}>
            <RenderBoldText text={rule} />
            {i === goldenRules.length - 1 && !showProhibited && (
              <>
                {" "}
                <button
                  type="button"
                  onClick={() => setShowProhibited(true)}
                  className="text-teal-700 underline underline-offset-2 hover:no-underline dark:text-teal-300"
                >
                  {t("step1.goldenRules.linkProhibited")}
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      {showProhibited && (
        /* D259 — TROISIÈME rendu de la même liste sur ce front, et il tire
           maintenant de la source plutôt que du dictionnaire du trajet. */
        <p className="mt-2 pl-10 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          <span className="font-semibold">{tInterdits(CLE_TITRE_DES_INTERDITS)} : </span>
          {ligneDesInterdits(tInterdits)}
        </p>
      )}

      {/* **D259 — CE QU'ON NE DISAIT À PERSONNE : LE COLIS SE REMET OUVERT.**
          Mesuré sur les deux fronts, FR et EN : zéro consigne de ce genre
          adressée à l'Expéditeur. Or la prise en charge lui demande d'avoir
          « vu et identifié chaque article ». *On demandait une inspection que
          rien n'avait rendue possible* — et c'est ici, au moment où l'on pense
          à son emballage, que la phrase sert. */}
      <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
        {tInterdits(CLE_COLIS_OUVERT_EXPEDITEUR)}
      </p>
    </details>
  );

  // L'ordre de la page : le colis (ce que c'est, ce qu'il pèse, sa taille), ce qui
  // le protège, ce qui le montre, et SEULEMENT ensuite où l'on se voit. Les lieux
  // ouvraient une page intitulée « Décris ton colis » — on les a remis à leur place.
  return (
    <div className="px-4 py-5 md:px-0 md:py-0">
      <h1 className="mb-1.5 text-titreDEcran font-medium tracking-tight md:text-grandTitre">
        {t("step1.title")}
      </h1>
      <p className="mb-5 text-corps text-slate-500 dark:text-slate-400 md:text-sm md:mb-6">
        {t("step1.subtitle")}
      </p>

      {perKg ? (
        <>
          {productBlock}
          {draft.product === "PARCEL" ? (
            <>
              {familyBlock}
              {parcelCardBlock}
            </>
          ) : (
            bagValueBlock
          )}
        </>
      ) : (
        legacyBlock
      )}

      {draft.product === "PARCEL" && perKg ? valueBlock : null}
      {insuranceBlock}
      {descriptionBlock}
      {photosBlock}
      {goldenRulesBlock}
    </div>
  );
}

/**
 * Un bouton de pas : cercle BORDÉ et non plein, comme les références de recette
 * du 21/10 — un cercle plein attire l'œil autant que le CTA, alors qu'il ne fait
 * qu'ajuster. `disabled` plutôt que caché : un bouton qui disparaît déplace
 * l'autre sous le doigt entre deux appuis.
 */
function StepperButton({
  direction,
  label,
  disabled,
  onClickAction,
}: {
  direction: "plus" | "minus";
  label: string;
  disabled: boolean;
  onClickAction: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClickAction}
      className="flex h-[34px] w-[34px] flex-shrink-0 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition-colors hover:border-slate-300 hover:text-slate-900 disabled:opacity-30 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-white"
    >
      {direction === "plus" ? <Plus size={16} /> : <Minus size={16} />}
    </button>
  );
}

function FormFieldWithTooltip({
                                label,
                                tooltip,
                                error,
                                children,
                              }: {
  label: string;
  tooltip: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-4 min-w-0">
      {/* `relative` : c'est le LABEL qui ancre l'infobulle (pleine largeur du
          champ), pas l'icône — voir InfoTooltip dans BookingFormUi. */}
      <label className="relative mb-1.5 flex items-center text-corps font-medium text-slate-600 dark:text-slate-300">
        <span>{label}</span>
        <InfoTooltip content={tooltip} />
      </label>
      {children}
      {error && (
        <div className="mt-1.5 text-xs font-medium text-mango-on-tint dark:text-mango-on-dark">
          {error}
        </div>
      )}
    </div>
  );
}

