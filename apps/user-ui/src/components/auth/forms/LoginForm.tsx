"use client";

/**
 * LoginForm.tsx — la connexion du site, alignée sur le parcours du téléphone (D96).
 * =================================================================================
 * Page 3 de la passe de finitions. Jusqu'ici, les deux applications ne
 * proposaient pas le même PARCOURS : le téléphone demandait l'adresse, la
 * faisait confirmer, puis le mot de passe (identifier-first, A208) ; le site
 * posait un seul formulaire, avec les fournisseurs sociaux AU-DESSUS — ce que
 * sa propre page d'inscription ne fait pas.
 *
 * **Le site s'aligne sur le téléphone, et non l'inverse** (arbitrage du
 * 11/11). Ce qui change ici :
 *
 *  1A — DEUX ÉTAPES : l'adresse, puis le mot de passe. L'étape 1 porte aussi
 *       les autres méthodes (mot de passe, Google, Facebook), donc l'écran
 *       répond d'abord à « qui es-tu ? » et ensuite seulement à « comment le
 *       prouves-tu ? ».
 *  2A — la confirmation d'adresse est PORTÉE TELLE QUELLE depuis le mobile.
 *       Elle protège le parcours « code par e-mail » (une faute de frappe =
 *       un code qui ne vient jamais, en silence) — parcours qui n'existe pas
 *       encore côté serveur. On porte le parcours, on ne le juge pas ici.
 *  3A — les fournisseurs sociaux passent SOUS le formulaire, derrière un
 *       séparateur, comme sur la page d'inscription du même site.
 *  4A — les refus parlent par `details.code` (RG-MOB-1), comme le mobile.
 *       Les DIX-HUIT comparaisons de messages anglais normalisés qui
 *       tenaient lieu de traduction sont SUPPRIMÉES : il suffisait qu'un
 *       mot change côté serveur pour que l'Expéditeur reçoive le message
 *       générique à la place de la vraie raison.
 *  5A — la LONGUEUR MINIMALE est retirée du champ mot de passe. Une politique de mot de
 *       passe se vérifie à la CRÉATION. Sur la connexion, elle refuse
 *       d'essayer un mot de passe ancien et renseigne un attaquant sur la
 *       politique — pour un gain nul, le serveur étant seul juge.
 *  6A — les textes vivent dans `messages/{fr,en}/auth.json` sous `auth.login`,
 *       espace de noms calqué sur celui du mobile (les ~45 ternaires
 *       `fr ? … : …` de `buildCopy` disparaissent, et avec eux le dernier
 *       usage de `UiPreferencesProvider` sur cet écran).
 *  7A — le bouton qui travaille garde sa taille et son mot (D95 4A) : le
 *       libellé s'efface, il ne change pas.
 *  8A — plus de pastille de sécurité auto-décernée : un signal de confiance
 *       nomme un tiers ou un fait vérifiable, sinon il ne dit rien (D91 1A,
 *       déjà appliqué à l'inscription — il n'avait survécu ici que parce que
 *       personne n'avait relu cet écran).
 *
 * L'ÉTAT DE L'ÉTAPE N'EST PAS DANS L'URL, délibérément : le mobile a deux
 * routes (`/login`, `/login-password`) parce qu'une pile de navigation native
 * donne le retour gratuitement. Ici, une seconde URL perdrait l'adresse au
 * rechargement (le mobile la garde en mémoire de module) et casserait la
 * variante MODALE — la fenêtre « ta session a expiré », qui est précisément
 * l'endroit où la connexion compte le plus.
 */

import Link from "next/link";
import { nettoyerLaSession } from "@/lib/nettoyage-de-session";
import { useRef, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { CheckCircle2, Eye, EyeOff, Fingerprint, Mail } from "lucide-react";
import LoadingDots from "@/components/ui/LoadingDots";
import { useFlashToast } from "@/hooks/useFlashToast";
import { sanitizeRedirect, withRedirect } from "@/lib/auth/safe-redirect";
import GoogleSignInButton from "@/components/auth/shared/GoogleSignInButton";
import { usePasskeySignIn } from "@/components/auth/usePasskeySignIn"; // D155
import { NAMESPACE_DES_MESSAGES } from "@/lib/auth/passkeys"; // D155
import OtpVerifyView from "@/components/auth/shared/OtpVerifyView"; // D158 PR 4
import {
  isFatalLoginCodeRefusal,
  loginCodeRefusalKey,
} from "@/lib/auth/auth-error-codes"; // D158 PR 4
import {
  requestLoginCode,
  resendLoginCode,
  verifyLoginCode,
} from "@/services/auth.api"; // D158 PR 4
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getApiErrorData,
  hasApiBaseUrl,
  loginUser,
  type LoginPayload,
  type LoginResponse,
} from "@/services/auth.api";
import { readLoginErrorCode, isLoginErrorCode } from "@/lib/auth/auth-error-codes";
import type { HeroVisual } from "@/lib/auth/hero-visuals";
import AuthHeroVisual from "@/components/auth/visual/AuthHeroVisual";
import { conteneurDePage } from "@/lib/layout/largeur-de-page";
import { CIBLE_TACTILE_CENTREE } from "@/lib/boutons/cible-tactile";

/** Le miroir de `isValidEmail` du mobile, elle-même miroir de la regex serveur. */
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isValidEmail = (value: string) => EMAIL_REGEX.test(value.trim().toLowerCase());

/**
 * D158 (PR 4) — une TROISIÈME étape, et toujours pas d'URL.
 *
 * L'état de l'étape n'est pas dans l'URL (voir l'en-tête) : une seconde URL perdrait
 * l'adresse au rechargement et casserait la variante MODALE. La même raison vaut pour la
 * troisième — d'autant qu'un code en cours ne survit pas à un rechargement de toute façon.
 */
type Step = "identifier" | "password" | "code";

type Props = {
  /** Page : visuel de gauche (absent en variante modale). */
  heroVisual?: HeroVisual;
  /** `page` (défaut) = /login plein écran · `modal` = formulaire seul dans AuthGateModal (A63). */
  variant?: "page" | "modal";
  /** Modal : chemin de retour imposé (sinon lu dans ?redirect=). */
  redirectOverride?: string | null;
  /** Modal : appelé après connexion réussie (cache utilisateur déjà rafraîchi) — remplace la navigation. */
  onSuccessAction?: () => void;
};

function FacebookIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#1877F2" d="M24 4C13 4 4 13 4 24s9 20 20 20 20-9 20-20S35 4 24 4z" />
      <path fill="#fff" d="M26.6 38V26.8h3.7l.6-4.4h-4.3v-2.8c0-1.3.4-2.2 2.2-2.2h2.3V13.5c-.4-.1-1.8-.2-3.4-.2-3.4 0-5.7 2.1-5.7 6v3.1h-3.8v4.4H24V38h2.6z" />
    </svg>
  );
}

export default function LoginForm({ heroVisual, variant = "page", redirectOverride, onSuccessAction }: Props) {
  const isModal = variant === "modal";
  const t = useTranslations("auth.login");
  const tc = useTranslations("auth.common");
  const ts = useTranslations("auth.social");
  const tp = useTranslations(NAMESPACE_DES_MESSAGES); // D155
  const tOtp = useTranslations("auth.otp"); // D158 PR 4 — la phrase « si un compte existe »
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const passwordFieldRef = useRef<HTMLInputElement | null>(null);
  /** Le champ reçoit le focus quand il refuse : un message sans focus laisse chercher. */
  const emailFieldRef = useRef<HTMLInputElement | null>(null);

  // Message de succès posé par l'étape précédente (vérification OTP, etc.)
  useFlashToast();
  const justVerified = !isModal && searchParams.get("verified") === "1";
  // Retour à la page visée (réservation, publication…) — chemin interne seulement
  const redirectTo = isModal
    ? sanitizeRedirect(redirectOverride)
    : sanitizeRedirect(searchParams.get("redirect") ?? searchParams.get("returnTo"));
  const registerHref = withRedirect("/register", redirectTo);

  const [step, setStep] = useState<Step>("identifier");
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false); // A62 — DÉCOCHÉ par défaut (60 min d'inactivité, D27)
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** L'adresse VERROUILLÉE par l'étape 1 ; null = on est entré par « e-mail et mot de passe ». */
  const [lockedEmail, setLockedEmail] = useState<string | null>(null);
  /** D158 — l'échéance du code EN COURS, posée par le SERVEUR (D157 1E). */
  const [codeExpiresAt, setCodeExpiresAt] = useState<string | null>(null);
  const [codePending, setCodePending] = useState(false);

  const normalized = email.trim().toLowerCase();
  const emailValid = isValidEmail(normalized);

  /**
   * Le message d'un refus, lu sur son CODE et jamais sur son message.
   * Les quatre codes connus ont leur clé dans les deux dictionnaires — une
   * clé calculée que `tsc` ne voit pas (gabarit) et que le contrôle i18n de
   * la CI ne voit pas non plus (il compare FR et EN entre EUX) : c'est une
   * fiche qui le tient.
   */
  const messageOf = (err: unknown): string => {
    const code = readLoginErrorCode(getApiErrorData(err));
    if (code !== null && isLoginErrorCode(code)) return t(`errors.${code}`);
    // Aucun code : soit le réseau n'a pas répondu, soit le serveur a parlé
    // d'autre chose. On ne traduit JAMAIS son message, on dit le nôtre.
    const data = getApiErrorData(err);
    return Object.keys(data).length === 0 ? t("errors.network") : t("errors.generic");
  };

  const loginMutation = useMutation<LoginResponse, unknown, LoginPayload>({
    mutationFn: loginUser,
    onSuccess: async () => {
      /**
       * P0 — **on vide AVANT d'entrer, et ce n'est pas une précaution en
       * double.** Un compte peut remplacer un autre sans déconnexion visible :
       * session expirée côté serveur, un 401, et la connexion suivante est
       * celle d'un autre membre sans qu'aucune déconnexion n'ait eu lieu. Dans
       * ce chemin, le nettoyage de la sortie n'a jamais tourné. *Le nettoyage
       * appartient au changement d'identité, pas au geste de déconnexion.*
       */
      nettoyerLaSession(queryClient);
      await queryClient.invalidateQueries({ queryKey: ["user"] });
      if (onSuccessAction) {
        // A63 — connexion DANS la page : l'appelant reprend son action, pas de navigation ici
        onSuccessAction();
        return;
      }
      router.push(redirectTo || "/");
      router.refresh();
    },
    onError: (err) => setError(messageOf(err)),
  });

  /**
   * **D155 — LA CLÉ D'ACCÈS, ET ELLE NE DEMANDE AUCUNE ADRESSE.** Elle est
   * « découvrable » : c'est l'APPAREIL qui propose les comptes qu'il connaît.
   * Sa place est donc à l'ÉTAPE 1, en alternative au fait de taper une adresse
   * — la mettre parmi les méthodes de l'étape 2, après avoir fait saisir
   * l'adresse, gaspillerait tout l'intérêt du mécanisme.
   */
  const clefDAcces = usePasskeySignIn({ redirectTo, rememberMe: remember, onSuccessAction });

  /**
   * Étape 1 → **l'étape mot de passe, directement.**
   *
   * Ce geste ouvrait une modale de confirmation d'adresse, puis menait ici — la même
   * destination que le bouton « Continuer avec e-mail et mot de passe » posé juste en
   * dessous, lui sans modale. *Un parcours qui propose deux fois la même porte fait
   * douter de la différence entre les deux.* Le garde-fou que la modale portait (une
   * faute de frappe = un code qui ne vient jamais, en silence) a déménagé à l'écran de
   * saisie du code, qui affiche l'adresse et sa sortie.
   */
  const onContinue = (event: FormEvent) => {
    event.preventDefault();
    if (!emailValid) {
      setError(normalized.length === 0 ? t("errors.MISSING_EMAIL") : t("errors.INVALID_EMAIL"));
      emailFieldRef.current?.focus();
      return;
    }
    setError(null);
    goToPassword(true);
  };

  const goToPassword = (locked: boolean) => {
    setLockedEmail(locked ? normalized : null);
    setStep("password");
    // Le mobile pose le focus sur le mot de passe quand l'adresse est connue.
    if (locked) window.setTimeout(() => passwordFieldRef.current?.focus(), 0);
  };

  /**
   * **`backToIdentifier` a été SUPPRIMÉE.** Elle servait le bouton « Modifier » de la puce
   * d'adresse — puce remplacée par un champ pré-rempli, modifiable sur place. *Un retour en
   * arrière pour corriger une lettre est un détour quand le champ est là.*
   *
   * Et personne n'est enfermé sur le mot de passe : l'alternative « Recevoir un code par
   * e-mail » est offerte ici depuis D158 PR 4, sous la soumission. *On vérifie qu'une
   * sortie existe avant de retirer une porte — pas après.*
   */

  /**
   * D158 — LE PARCOURS « CODE PAR E-MAIL », ET SES TROIS GESTES.
   *
   * **Il n'est PAS la soumission du formulaire** : en faire le geste par défaut enverrait
   * un e-mail à chaque faute de frappe sur le mot de passe. Le mot de passe reste la
   * soumission ; ceci est une alternative, offerte sous elle. *(PR 5 arbitrera sa PLACE
   * parmi les alternatives — ici elle est seulement atteignable.)*
   *
   * **Et il n'est pas offert dans la variante MODALE**, délibérément : l'écran de saisie du
   * code (`OtpVerifyView`) est une PAGE — colonne d'attente, bouton « ouvrir ma boîte
   * mail », trois compteurs. Le rendre dans la fenêtre « ta session a expiré » demanderait
   * une SECONDE interface de saisie, c'est-à-dire exactement ce que D97 a fusionné après
   * l'avoir payé. Le chemin reste ouvert depuis la page de connexion.
   *
   * **Le visuel d'attente conditionne l'offre, et ce n'est pas une contorsion de typage** :
   * `OtpVerifyView` rend une colonne « ouvre ta boîte mail » qu'il faut pouvoir dessiner.
   * Offrir un geste dont la destination ne peut pas se rendre serait un contrôle mort —
   * le défaut que D100 a nommé et que D155 a évité en n'affichant le bouton de clé d'accès
   * que là où une clé peut exister.
   */
  /**
   * D187 — **LA FENÊTRE OFFRE LE CODE, ET ELLE OUVRE LA PAGE POUR LE SAISIR.**
   *
   * Le `!isModal` qui vivait ici retirait le code e-mail de **toute** fenêtre de
   * reconnexion — et `AuthGateModal` n'est pas employé une fois mais **neuf** :
   * session expirée, cœur des favoris, alerte de trajet, suivi d'un Voyageur,
   * signalement, partage (deux chemins), réservation (trois surfaces). *Le
   * retour de recette nommait la porte qu'il avait vue ; la correction en sert
   * neuf.*
   *
   * Ce que le refus initial protégeait était juste, et on le garde : la SAISIE du
   * code reste sur la page, parce qu'`OtpVerifyView` **est** une page (colonne
   * d'attente, « ouvrir ma boîte mail », trois compteurs). L'imbriquer ici
   * demanderait une seconde interface de saisie — exactement ce que D97 a
   * fusionné après avoir payé onze jours de divergence.
   *
   * L'aiguillage vit donc dans `onDemanderUnCode`, et **pas dans le balisage** :
   * les deux points d'offre du formulaire restent identiques. *Dupliquer le
   * balisage pour changer un comportement est la façon la plus sûre de les faire
   * diverger.*
   */
  const peutDemanderUnCode = isModal || heroVisual !== undefined;

  /**
   * Le chemin vers la page de connexion, **avec ce que le membre a déjà donné**.
   *
   * `redirect` le ramène là où il était (garde-fou anti « open redirect » :
   * `sanitizeRedirect` a déjà filtré `redirectOverride`), et `email` lui évite de
   * retaper son adresse — la transmission construite par D167 bis, que la page
   * lit depuis `searchParams`. *Trois lots antérieurs avaient posé les pièces.*
   */
  const pageDeConnexionPourLeCode = (): string =>
    withRedirect(
      normalized.length > 0 ? `/login?email=${encodeURIComponent(normalized)}` : "/login",
      redirectTo
    );

  const messageDuRefusDeCode = (err: unknown): string => {
    const code = readLoginErrorCode(getApiErrorData(err));
    const cle = loginCodeRefusalKey(code);
    // Un code hors de la liste fermée ne s'affiche JAMAIS tel quel (défaut D83).
    return cle === null ? t("errors.generic") : t(cle);
  };

  const onDemanderUnCode = async () => {
    if (codePending || loginMutation.isPending) return;
    /**
     * **EN FENÊTRE, ON NAVIGUE — ON NE DEMANDE PAS LE CODE ICI.** Le demander
     * ferait partir un e-mail puis buter sur l'absence de surface pour le
     * saisir : *un geste qui réussit à moitié est pire qu'un geste qui renvoie
     * ailleurs.* La validité de l'adresse est donc vérifiée par la PAGE, qui
     * sait l'afficher — et le membre y arrive avec son adresse déjà remplie.
     */
    if (isModal) {
      router.push(pageDeConnexionPourLeCode());
      return;
    }
    if (!hasApiBaseUrl()) {
      setError(t("errors.config"));
      return;
    }
    if (!emailValid) {
      setError(normalized.length === 0 ? t("errors.MISSING_EMAIL") : t("errors.INVALID_EMAIL"));
      emailFieldRef.current?.focus();
      return;
    }
    setCodePending(true);
    setError(null);
    try {
      const { expiresAt } = await requestLoginCode({ email: normalized });
      setCodeExpiresAt(expiresAt ?? null);
      // On avance vers la saisie MÊME si l'adresse n'a pas de compte : le serveur répond la
      // même chose dans les deux cas (D158 1B), et s'arrêter ici serait la fuite.
      setStep("code");
    } catch (err) {
      setError(messageDuRefusDeCode(err));
    } finally {
      setCodePending(false);
    }
  };

  const onVerifierLeCode = async (otp: string) => {
    try {
      await verifyLoginCode({ email: normalized, otp, rememberMe: remember });
    } catch (err) {
      const code = readLoginErrorCode(getApiErrorData(err));
      if (isFatalLoginCodeRefusal(code)) {
        // Le code était BON (D158 1C) : insister ne servira jamais. On revient au mot de
        // passe en disant pourquoi, plutôt que de laisser retaper un code devant un compte
        // suspendu — une impasse déguisée en formulaire.
        setStep("password");
        setError(messageDuRefusDeCode(err));
        return;
      }
      // Tout le reste appartient à `OtpVerifyView` : code faux, invalidé, expiré, verrouillé.
      throw err;
    }
    // Succès : la session est ouverte par cookies, exactement comme `/auth/login`.
    /**
       * P0 — **on vide AVANT d'entrer, et ce n'est pas une précaution en
       * double.** Un compte peut remplacer un autre sans déconnexion visible :
       * session expirée côté serveur, un 401, et la connexion suivante est
       * celle d'un autre membre sans qu'aucune déconnexion n'ait eu lieu. Dans
       * ce chemin, le nettoyage de la sortie n'a jamais tourné. *Le nettoyage
       * appartient au changement d'identité, pas au geste de déconnexion.*
       */
      nettoyerLaSession(queryClient);
      await queryClient.invalidateQueries({ queryKey: ["user"] });
    if (onSuccessAction) {
      onSuccessAction();
      return;
    }
    router.push(redirectTo || "/");
    router.refresh();
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (loginMutation.isPending) return;
    if (!hasApiBaseUrl()) {
      setError(t("errors.config"));
      return;
    }
    if (!emailValid) {
      setError(t("errors.INVALID_EMAIL"));
      return;
    }
    if (password.length === 0) {
      setError(t("errors.MISSING_PASSWORD"));
      return;
    }
    setError(null);
    try {
      await loginMutation.mutateAsync({ email: normalized, password, rememberMe: remember });
    } catch {
      // géré par onError
    }
  };

  // ====== Styles centralisés ======
  const inputBase =
    "mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-base sm:text-sm text-slate-900 outline-none " +
    "transition-colors placeholder:text-slate-400 " +
    "focus:border-mango focus:ring-4 focus:ring-mango/20 " +
    "dark:border-slate-800 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-600 " +
    "dark:focus:border-mango-focus-dark dark:focus:ring-mango/15";
  const labelBase = "text-xs font-semibold text-slate-800 dark:text-slate-100";
  /** D91 5A / D95 : un lien secondaire se désigne par sa COULEUR, pas par sa graisse. */
  const linkSubtle =
    "text-xs font-medium text-teal-700 hover:text-teal-800 hover:underline " +
    "dark:text-teal-400 dark:hover:text-teal-300";
  const methodBtn =
    "flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 " +
    "text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 " +
    "dark:border-slate-800 dark:bg-slate-950 dark:text-white dark:hover:bg-slate-900/50";
  const ctaBtn =
    "relative inline-flex w-full items-center justify-center gap-2 rounded-lg bg-mango px-4 py-2.5 text-sm font-bold text-slate-900 " +
    "shadow-sm transition-colors hover:bg-mango-hover active:bg-mango-active disabled:opacity-60 " +
    "focus:outline-none focus-visible:ring-4 focus-visible:ring-mango/30 dark:focus-visible:ring-mango/20";

  const errorBlock = error !== null && (
    <div
      role="alert"
      className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-200"
    >
      {error}
    </div>
  );

  const emailField = (
    <div>
      <label htmlFor="email" className={labelBase}>
        {t("emailLabel")}
      </label>
      <input
        ref={emailFieldRef}
        id="email"
        type="email"
        inputMode="email"
        enterKeyHint={step === "identifier" ? "go" : "next"}
        /* D155 — `username webauthn` fait apparaître la clé d'accès DANS la
           liste de saisie automatique, et seulement si le membre en a une.
           `email` sinon : le mot `webauthn` sur un navigateur qui ne sait pas
           le lire n'apporte rien et brouille la saisie automatique. */
        autoComplete={clefDAcces.autocomplete}
        placeholder={t("emailPlaceholder")}
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          setError(null);
        }}
        className={inputBase}
      />
    </div>
  );

  const identifierStep = (
    <>
      {justVerified && (
        <div
          role="status"
          className="mb-4 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/30"
        >
          <CheckCircle2 size={18} className="mt-0.5 flex-shrink-0 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
          <p className="text-corps text-emerald-900 dark:text-emerald-100">{t("notices.accountVerified")}</p>
        </div>
      )}

      {/* ── LE GROUPE E-MAIL ────────────────────────────────────────────────
          Le champ et les DEUX portes qui en ont besoin, dans un seul formulaire
          et volontairement serrés : la loi de proximité dit cette appartenance
          mieux qu'un ordre. Apple, Google et la clé d'accès viennent après le
          « ou » — *les y coller ferait croire que l'adresse leur est
          nécessaire ; les placer au-dessus ferait croire qu'il faut faire les
          deux.*

          Le formulaire reste un `<form>` : « Entrée » dans le champ déclenche
          la porte principale, et les gestionnaires de mots de passe lisent un
          formulaire, pas une collection de boutons.

          Plus de `disabled` : les deux portes valident AU GESTE et le disent
          sous le champ, avec le focus. *Un bouton éteint laisse chercher ; un
          message dit.* */}
      <form onSubmit={onContinue} noValidate className="mt-6 space-y-3">
        {emailField}
        {errorBlock}
        {/* PRIMAIRE — et c'est une mesure, pas un goût : D161 0B a chiffré
            trois secondes pour un mot de passe rempli par le gestionnaire
            contre une trentaine pour un code e-mail. */}
        <button type="submit" className={ctaBtn}>
          {t("methodPassword")}
        </button>
        {peutDemanderUnCode && (
          <button
            type="button"
            onClick={() => void onDemanderUnCode()}
            disabled={codePending}
            aria-busy={codePending}
            className={methodBtn}
          >
            <Mail size={16} aria-hidden="true" />
            {codePending ? t("codeSending") : t("codeEntry")}
          </button>
        )}
      </form>

      {/* Séparateur — « ou », le mot du mobile */}
      <div className="my-4 flex items-center gap-3">
        <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          {tc("or")}
        </span>
        <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
      </div>

      <div className="space-y-2">
        {/* D155 — le chemin le plus court en premier. Il n'apparaît QUE si
            l'interface conditionnelle manque : là où elle existe, la clé est
            déjà dans la liste de saisie automatique du champ, et un bouton de
            plus pourrait mener à « annulé » pour qui n'a pas de clé — le
            contrôle mort de D100. */}
        {clefDAcces.offre === "bouton" && (
          <button
            type="button"
            onClick={clefDAcces.lancer}
            disabled={clefDAcces.enCours}
            aria-busy={clefDAcces.enCours}
            className={methodBtn}
          >
            <Fingerprint size={16} aria-hidden="true" />
            {t("methodPasskey")}
          </button>
        )}
        {clefDAcces.cleDErreur !== null && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-200">
            {tp(clefDAcces.cleDErreur)}
          </div>
        )}
        {/* D47 — bouton officiel Google Identity Services (inerte sans client ID).
            Son LIBELLÉ ne nous appartient pas : le SDK le localise depuis la
            langue, et l'écrire à la main serait le contourner. */}
        <GoogleSignInButton redirectTo={redirectTo} rememberMe={false} text="signin_with" onSuccessAction={onSuccessAction} />
        <button type="button" onClick={() => console.log("facebook oauth (ui only)")} className={methodBtn}>
          <FacebookIcon />
          {ts("facebook")}
        </button>
      </div>
    </>
  );

  const passwordStep = (
    <form onSubmit={onSubmit} noValidate className="mt-6 space-y-3">
      {/* ── L'ADRESSE EST UN CHAMP, TOUJOURS, ET C'EST UNE EXIGENCE TECHNIQUE ──
          Quand l'adresse venait de l'étape 1, elle était rendue dans un `<span>`
          avec un bouton « Modifier » qui revenait en arrière. Lisible, et
          **inutilisable par un gestionnaire de mots de passe** : le navigateur a
          besoin d'un CHAMP `autocomplete="username"` dans le même formulaire pour
          apparier le couple, le proposer, et proposer de l'enregistrer. *Une
          adresse affichée n'est pas une adresse saisie.*

          Le champ pré-rempli répond aux deux besoins : modifiable sur place (plus
          besoin de revenir en arrière) et reconnu comme identifiant. */}
      {emailField}

      <div>
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="password" className={labelBase}>
            {t("passwordLabel")}
          </label>
          <Link href="/password/forgot" className={linkSubtle}>
            {t("forgot")}
          </Link>
        </div>
        <div className="relative">
          <input
            id="password"
            ref={passwordFieldRef}
            type={passwordVisible ? "text" : "password"}
            enterKeyHint="go"
            autoComplete="current-password"
            placeholder={t("passwordPlaceholder")}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError(null);
            }}
            className={`${inputBase} pr-11`}
          />
          {/* Bouton œil — centrage robuste avec inset-y-0 + my-auto */}
          <button
            type="button"
            onClick={() => setPasswordVisible((v) => !v)}
            aria-label={passwordVisible ? tc("hidePassword") : tc("showPassword")}
            aria-pressed={passwordVisible}
            className="absolute bottom-0 right-1.5 top-1.5 my-auto inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            {passwordVisible ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </div>
      </div>

      <label className="flex cursor-pointer items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
        <input
          type="checkbox"
          aria-describedby="remember-hint"
          checked={remember}
          onChange={(e) => setRemember(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-mango focus:ring-2 focus:ring-mango/30 focus:ring-offset-2 focus:ring-offset-white dark:focus:ring-offset-slate-950"
        />
        <span>
          {t("rememberLabel")}
          <span id="remember-hint" className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
            {t("rememberHelper")}
          </span>
        </span>
      </label>

      {errorBlock}

      <button type="submit" disabled={loginMutation.isPending} aria-busy={loginMutation.isPending} className={ctaBtn}>
        {/* La vague de trois points PREND la place du libellé (arbitrage à l'écran du
            13/11/2026). Le bouton ne change pas de taille pour autant : il est en
            pleine largeur et sa hauteur vient de son padding.
            Le `sr-only` garde le NOM du bouton pour un lecteur d'écran — sans lui, le
            bouton devient anonyme pendant toute l'attente, et c'est le seul coût réel
            de cette disposition. */}
        {loginMutation.isPending ? (
          <>
            <LoadingDots />
            <span className="sr-only">{t("submit")}</span>
          </>
        ) : (
          t("submit")
        )}
      </button>

      {/* D158 PR 4 — l'alternative, SOUS la soumission et jamais à sa place. */}
      {peutDemanderUnCode && (
        <button
          type="button"
          onClick={onDemanderUnCode}
          disabled={codePending}
          aria-busy={codePending}
          className={`${CIBLE_TACTILE_CENTREE} mx-auto block text-corps font-medium text-teal-700 hover:underline hover:underline-offset-[3px] disabled:opacity-60 dark:text-teal-300`}
        >
          {codePending ? t("codeSending") : t("codeEntry")}
        </button>
      )}
    </form>
  );

  /**
   * L'étape « code » REMPLACE la coquille au lieu de s'y nicher : `OtpVerifyView` rend une
   * PAGE (colonne d'attente, « ouvrir ma boîte mail », trois compteurs), pas un bloc de
   * formulaire. L'imbriquer produirait deux pages l'une dans l'autre.
   */
  if (step === "code" && heroVisual !== undefined) {
    return (
      <OtpVerifyView
        heroVisual={heroVisual}
        email={normalized}
        title={t("codeTitle")}
        subtitle={tOtp("sentToIfExists")}
        expiresAt={codeExpiresAt}
        onVerifyAction={onVerifierLeCode}
        onResendAction={async () => {
          const { expiresAt } = await resendLoginCode({ email: normalized });
          // Le compte à rebours repart sur la NOUVELLE échéance : continuer sur celle du
          // code précédent annoncerait une expiration qui n'est plus la bonne.
          setCodeExpiresAt(expiresAt ?? null);
        }}
        onChangeEmailAction={() => {
          setCodeExpiresAt(null);
          setStep(lockedEmail === null ? "password" : "identifier");
          setLockedEmail(null);
          setError(null);
        }}
      />
    );
  }

  const formBlock = (
    <>
      {step === "identifier" ? identifierStep : passwordStep}

      {/* Pied d'écran — le gabarit de D95 6A : 13 px, graisse de corps, mangue. */}
      <p className="mt-5 text-center text-corps text-slate-500 dark:text-slate-400">
        {t("noAccount")}{" "}
        <Link
          href={registerHref}
          className="text-mango-on-tint dark:text-mango-on-dark hover:underline hover:underline-offset-[3px] dark:text-[#FFB347]"
        >
          {t("registerLink")}
        </Link>
      </p>

    </>
  );

  if (isModal) {
    return <div className="w-full">{formBlock}</div>;
  }

  return (
    <main className={conteneurDePage()}>
      {/* D110 — la largeur et la gouttière viennent de `conteneurDePage()` :
          elles sont celles de l'en-tête, et elles n'ont qu'un domicile. D92
          avait posé la règle sur l'INSCRIPTION le 10/11 en RECOPIANT la
          classe ; les sept écrans jumeaux sont restés désalignés onze jours,
          parce qu'une classe recopiée ne dit à personne qu'elle est une
          règle. La raison, elle, n'a pas changé : bord à bord, le logo et les
          contrôles de droite seraient les deux seuls éléments à respecter une
          marge, et la colonne de gauche toucherait le bord d'un grand
          moniteur. */}
      <div className="lg:grid lg:grid-cols-2 lg:min-h-[calc(var(--yamba-viewport)-78px)]">
        {/* LEFT — visuel desktop only */}
        <div className="hidden lg:block">
          {heroVisual && <AuthHeroVisual visual={heroVisual} />}
      </div>

      {/* RIGHT — formulaire */}
      <div className="flex items-center justify-center px-4 py-8 lg:px-8 lg:py-10">
        <div className="w-full max-w-[360px]">
          {/* Titre + sous-titre — l'étape 2 dit ce qu'elle attend, et n'a plus
              de sous-titre : l'adresse affichée dit déjà où l'on en est. */}
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white lg:text-3xl">
            {step === "identifier" ? t("title") : t("passwordTitle")}
          </h1>
          {step === "identifier" && (
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{t("subtitle")}</p>
          )}

          {formBlock}
        </div>
      </div>
    </div>
    </main>
  );
}
