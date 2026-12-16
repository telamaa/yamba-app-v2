"use client";

/**
 * BoutonDeDiscussion.tsx — « Discuter avec X », **une seule fois** (R56.3, D338 ④)
 * ===============================================================================
 * ── POURQUOI UN COMPOSANT PARTAGÉ, ET PAS DEUX BOUTONS ──────────────────────
 * Il y avait **deux** boutons « Discuter avec X » dans le site, et R56.1 n'en a
 * corrigé **qu'un** :
 *
 *  · `trips/detail/ItineraryCard.tsx` — corrigé en R56.1 ;
 *  · `users/profile/FollowSidebar.tsx` — **resté `disabled` EN DUR avec un badge
 *    « Bientôt »**, c'est-à-dire *exactement* le défaut que R56.1 dénonce, intact,
 *    sur la page du profil public.
 *
 * *« Grep ton jumeau » contient un singulier tacite* (A224 lot 4) : il ne fallait
 * pas chercher LE jumeau, il fallait **compter les copies**. Un seul composant
 * porte désormais les quatre états, et *une charte ne se défait pas par malice,
 * elle se défait par une prop de trop* (D105) — d'où une `variante` fermée à deux
 * valeurs plutôt qu'un `className` ouvert.
 *
 * ── LES QUATRE ÉTATS VIENNENT DU MODULE PUR ─────────────────────────────────
 * `etatDuBoutonDeDiscussion` décide ; ce composant rend. *Un écran qui calcule
 * son propre état en invente un cinquième.*
 */
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import useUser from "@/hooks/useUser";
import { useConversations } from "@/hooks/useMessaging";
import { useOpenDirectThread } from "@/hooks/useFilDirect";
import { etatDuBoutonDeDiscussion, lienVersLeFil } from "@/lib/messagerie/fil-avec-un-membre";
import { loginHrefFor } from "@/lib/auth/login-redirect";
// R40.5 / D316 — la hauteur de cible vient de son UNIQUE domicile. Elle est
// écrite ICI, dans chaque `className`, et non repliée dans `PILULE` / `BLOC` :
// le balayage `cible-tactile.spec.ts` résout `${HAUTEUR_DE_CIBLE}` mais pas un
// ternaire, et *une garde qui ne peut pas voir le remède condamne sa propre
// ordonnance* (sa neuvième correction, mot pour mot).
import { HAUTEUR_DE_CIBLE } from "@/lib/boutons/cible-tactile";

type Props = {
  /** Le membre à qui l'on veut écrire. */
  membreId: string;
  /** Son prénom, déjà mis en forme par l'appelant. */
  prenom: string;
  /**
   * `pilule` — la fiche d'un trajet, à côté d'autres actions en ligne ;
   * `bloc` — la colonne du profil public, pleine largeur.
   *
   * Fermée à deux valeurs : un `className` ouvert rouvrirait les six divergences
   * que R48.2 a comptées sur une autre tuile recopiée cinq fois.
   */
  variante?: "pilule" | "bloc";
};

const PILULE =
  "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mango/40";
const BLOC =
  "inline-flex w-full items-center justify-center gap-1.5 rounded-full border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mango/40";
const VIF =
  "border-slate-200 bg-white text-slate-700 hover:border-mango hover:text-mango dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200";
const ETEINT =
  "border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400";

export default function BoutonDeDiscussion({ membreId, prenom, variante = "pilule" }: Props) {
  // UN SEUL espace de noms. Le libellé vivait dans `trip-detail` ET dans
  // `user-profile` — deux domiciles pour une même phrase, donc deux traductions
  // à maintenir pour un bouton désormais unique. Il habite `messaging`, avec le
  // reste de ce que ce bouton ouvre.
  const t = useTranslations("messaging");
  const pathname = usePathname();
  const { user: utilisateur } = useUser();
  // La liste des fils de deal porte déjà `counterpart.id` : *une question à
  // laquelle le contrat répond déjà ne mérite pas un appel de plus* (D326).
  const { data: fils } = useConversations({ enabled: Boolean(utilisateur) });
  const { open, isPending } = useOpenDirectThread();

  const etat = etatDuBoutonDeDiscussion(Boolean(utilisateur), fils?.items, membreId);
  const forme = variante === "bloc" ? BLOC : PILULE;
  const libelle = t("direct.chatWith", { firstName: prenom });
  const taille = variante === "bloc" ? 13 : 14;

  if (etat.quoi === "connexion") {
    return (
      <Link href={loginHrefFor(pathname)} className={`${forme} ${VIF} ${HAUTEUR_DE_CIBLE}`}>
        <MessageCircle size={taille} />
        {libelle}
      </Link>
    );
  }

  if (etat.quoi === "ouvrir") {
    // R56.4 — l'état porte le `bookingId`, le lien se compose ICI. *Un module
    // pur décide, l'écran navigue* : c'est ce qui permet au téléphone de
    // partager le même fichier à l'octet, lui qui navigue par `expo-router`.
    return (
      <Link href={lienVersLeFil(etat.bookingId)} className={`${forme} ${VIF} ${HAUTEUR_DE_CIBLE}`}>
        <MessageCircle size={taille} />
        {libelle}
      </Link>
    );
  }

  /**
   * `chargement` — on ne sait pas encore quels fils existent, donc on ne sait
   * pas encore OÙ ce bouton mène. Il est inerte le temps de l'apprendre plutôt
   * que d'ouvrir un fil direct avec quelqu'un dont on a déjà le fil de deal.
   * *« Je ne sais pas encore » n'est pas « il n'y en a pas ».*
   */
  if (etat.quoi === "chargement") {
    return (
      <span className={`${forme} ${ETEINT} ${HAUTEUR_DE_CIBLE}`} aria-busy="true">
        <MessageCircle size={taille} />
        {libelle}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={() => open(etat.membreId)}
      disabled={isPending}
      aria-busy={isPending}
      className={`${forme} ${VIF} ${HAUTEUR_DE_CIBLE} disabled:opacity-60`}
    >
      <MessageCircle size={taille} />
      {isPending ? t("direct.opening") : libelle}
    </button>
  );
}
