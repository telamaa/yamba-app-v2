/**
 * cycle-de-vie.ts — l'échéance d'une alerte, pour le serveur ET les deux fronts (D198)
 * =====================================================================================
 * **UNE ALERTE N'AVAIT JAMAIS CESSÉ DE SONNER.**
 *
 * `expiresAt` était écrit à la création, affiché par les deux fronts, et **lu
 * par rien qui décide** : la requête d'appariement
 * (`trip-notifications.service.ts`) filtre sur `isActive`, `emailEnabled`, les
 * codes pays, le cooldown, le score et la fenêtre de départ — jamais sur
 * l'échéance. Et `isActive: false` n'était écrit nulle part. Le site affichait
 * donc « Expirée » sur une alerte qui envoyait encore des e-mails.
 *
 * Ce module est la règle qui manquait, et il n'a qu'un domicile parce que
 * **trois** lecteurs doivent répondre pareil : la requête qui décide d'envoyer,
 * le cron qui prévient puis désactive, et les deux écrans qui le disent au
 * membre. *Une projection peut différer d'un front à l'autre ; une règle non*
 * (D180) — et une règle partagée avec un SERVEUR l'est d'autant moins.
 *
 * ── POURQUOI UN AVERTISSEMENT, ET POURQUOI SEPT JOURS ───────────────────────
 * Une alerte qui s'éteint sans prévenir laisse le membre croire qu'il surveille
 * un trajet qu'il ne surveille plus — *un silence se confond avec une absence
 * de trajets.* Sept jours, parce que c'est le seuil que le site tenait déjà
 * (`expiresWithinDays(savedRoute, 7)`, `SavedRouteCard.tsx`) pour proposer la
 * prolongation : la règle existait, à l'écran, sans personne derrière.
 *
 * PUR, zéro import : quatre harnais doivent le charger (les deux fronts, le
 * `tsconfig` de Metro, celui du site) et deux services l'importent.
 */

/** Le préavis, en jours. Le seuil que le site tenait déjà à l'écran. */
export const PREAVIS_EN_JOURS = 7;

/**
 * La durée d'une prolongation, en mois.
 *
 * Recopiée de `DEFAULT_TTL_MONTHS` (`apps/auth-service/src/utils/saved-route.helper.ts`),
 * que `computeExtendedExpiresAt` applique. *Une constante recopiée sans fiche
 * est une constante qui divergera* — une fiche confronte les deux.
 */
export const PROLONGATION_EN_MOIS = 6;

/** Ce que le cycle de vie a besoin de savoir d'une alerte. */
export type AlerteDatee = {
  /** L'échéance. Le champ est REQUIS en base : il y en a toujours une. */
  readonly expiresAt: Date | string;
  /** `null` tant qu'aucun avertissement n'est parti. */
  readonly expiryWarningSentAt?: Date | string | null;
  /** `false` une fois l'échéance passée et le cron passé. */
  readonly isActive?: boolean;
};

/**
 * Lecture tolérante d'une date.
 *
 * **Une date illisible rend `null`, jamais `NaN`.** Toute comparaison avec
 * `NaN` est fausse **dans les deux sens** : une cascade de `if` la laisserait
 * tomber dans son dernier cas sans qu'aucune condition ne l'ait choisie — le
 * défaut `formatExpiresIn` d'A224 lot 3, et *le dernier cas d'une cascade n'est
 * pas un cas, c'est un fourre-tout.*
 */
function instant(valeur: Date | string | null | undefined): number | null {
  if (valeur === null || valeur === undefined) return null;
  const t = typeof valeur === 'string' ? Date.parse(valeur) : valeur.getTime();
  return Number.isNaN(t) ? null : t;
}

/**
 * L'échéance est-elle passée ?
 *
 * Une échéance illisible rend `false` : *on ne coupe pas le service d'un membre
 * sur une donnée qu'on n'a pas su lire.* Le silence est réversible, la coupure
 * ne l'est qu'au prix d'un geste de sa part.
 */
export function estExpiree(alerte: AlerteDatee, maintenant: Date): boolean {
  const echeance = instant(alerte.expiresAt);
  if (echeance === null) return false;
  return echeance <= maintenant.getTime();
}

/** L'échéance tombe-t-elle dans les sept jours ? (donc : pas encore passée) */
export function expireBientot(
  alerte: AlerteDatee,
  maintenant: Date,
  preavisEnJours: number = PREAVIS_EN_JOURS
): boolean {
  const echeance = instant(alerte.expiresAt);
  if (echeance === null) return false;
  if (echeance <= maintenant.getTime()) return false;
  const seuil = maintenant.getTime() + preavisEnJours * 24 * 60 * 60 * 1000;
  return echeance <= seuil;
}

/**
 * Faut-il envoyer l'avertissement « expire bientôt » ?
 *
 * **Une seule fois par échéance**, d'où la lecture de `expiryWarningSentAt` —
 * que la prolongation remet à `null`, ce qui rouvre le droit à un
 * avertissement pour la NOUVELLE échéance. Le champ existait et n'était ni
 * écrit ni lu ; c'est ici qu'il prend son sens.
 */
export function doitEtrePrevenue(
  alerte: AlerteDatee,
  maintenant: Date,
  /**
   * **D216 — LE PARAMÈTRE SE TRANSMET, sinon il n'atteint rien.**
   *
   * `expireBientot` avait déjà la forme que D62 demande — une constante en
   * argument par défaut. Mais celle-ci ne la lui PASSAIT pas : un réglage posé
   * par un administrateur se serait arrêté ici, et personne ne l'aurait vu
   * puisque le défaut vaut exactement l'ancienne valeur.
   */
  preavisEnJours: number = PREAVIS_EN_JOURS
): boolean {
  if (alerte.isActive === false) return false;
  if (instant(alerte.expiryWarningSentAt) !== null) return false;
  return expireBientot(alerte, maintenant, preavisEnJours);
}

/**
 * Faut-il l'éteindre ?
 *
 * `isActive === false` rend `false` : *une passe idempotente ne refait pas ce
 * qu'elle a fait*, sans quoi chaque nuit renverrait l'e-mail « a expiré » à
 * tous les membres dont une alerte est morte un jour.
 */
export function doitEtreEteinte(alerte: AlerteDatee, maintenant: Date): boolean {
  if (alerte.isActive === false) return false;
  return estExpiree(alerte, maintenant);
}

/**
 * Une alerte DOIT-elle encore déclencher une notification ?
 *
 * C'est la question que la requête d'appariement ne posait pas. Elle vérifie
 * les deux, et pas seulement `isActive` : entre deux passages du cron, une
 * alerte peut être échue sans être encore éteinte, et *douze heures d'e-mails
 * en trop sont douze heures de trop.* `isActive` reste la vérité en base, mais
 * l'échéance est la vérité tout court.
 */
export function sonneEncore(
  alerte: AlerteDatee & { readonly emailEnabled?: boolean },
  maintenant: Date
): boolean {
  if (alerte.isActive === false) return false;
  if (alerte.emailEnabled === false) return false;
  return !estExpiree(alerte, maintenant);
}

/**
 * La nouvelle échéance d'une alerte prolongée.
 *
 * **Tout en UTC** — `setMonth` et `getMonth` travaillent en heure LOCALE, et
 * les mélanger coûte un jour deux fois par an, au changement d'heure. C'est le
 * défaut mesuré par D197 sur `applyDateRangePreset` : un « 6 mois » posé en
 * hiver rendait `23:00:00.000Z` la veille. *Une leçon écrite n'est pas une
 * leçon apprise* — ce qui empêche la rechute est la forme, et une fiche
 * interdit ici les accesseurs locaux.
 */
export function echeanceApresProlongation(
  maintenant: Date,
  /** D216 — réglable par `alerts.extensionMonths` ; la constante est le DÉFAUT. */
  prolongationEnMois: number = PROLONGATION_EN_MOIS
): Date {
  const echeance = new Date(maintenant.getTime());
  echeance.setUTCMonth(echeance.getUTCMonth() + prolongationEnMois);
  return echeance;
}
