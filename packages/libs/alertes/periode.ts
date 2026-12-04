/**
 * periode.ts — la période d'une alerte de trajet, pour les deux fronts (D197)
 * ===========================================================================
 * Quatre choix, et leur traduction en deux dates. C'est une **règle**, pas une
 * présentation : un membre qui crée une alerte de trois mois depuis son
 * téléphone doit obtenir exactement la même fenêtre que depuis le site.
 *
 * Elle vivait dans `apps/user-ui/src/lib/saved-route.helpers.ts`, c'est-à-dire
 * dans le front qui s'en servait — et le téléphone, en ouvrant le même
 * parcours, en aurait fait une seconde copie. *Une projection peut différer
 * d'un front à l'autre ; une règle non* (D180).
 *
 * ── POURQUOI « DEMAIN » ET NON « AUJOURD'HUI » ──────────────────────────────
 * Tous les choix bornés démarrent **au prochain minuit UTC**. La borne porte
 * sur des DATES DE DÉPART : commencer aujourd'hui ferait prévenir le membre de
 * trajets qui partent dans l'heure, ou qui sont déjà partis — *une alerte qui
 * annonce un train quitté n'est pas une alerte.*
 *
 * ── TOUT EST CALCULÉ EN UTC, ET CE N'EST PAS UN DÉTAIL ──────────────────────
 * `setMonth`, `setDate` et `getMonth` travaillent en heure LOCALE ; seuls leurs
 * jumeaux `setUTC*` sont stables. Mélanger les deux coûte un jour deux fois
 * par an, au changement d'heure — **mesuré, et c'était le cas du site** : en
 * `Europe/Paris`, un « 6 mois » ouvert le 5 décembre (CET, UTC+1) et refermé le
 * 5 juin (CEST, UTC+2) rendait `2027-06-04T23:00:00.000Z`. Une alerte d'un jour
 * plus courte que demandée, et une expiration (`computeExpiresAt` = `latestDate`
 * + 1 jour) décalée d'autant.
 *
 * La fiche d'aller-retour du site (`detectPreset(applyDateRangePreset(p))`)
 * restait verte : sa tolérance est de 170 à 195 jours, et 181 comme 182 y
 * entrent. *Une tolérance qui absorbe un défaut est une tolérance qui le
 * cache* — d'où ici des attendus à la milliseconde.
 *
 * PUR, zéro import : quatre harnais doivent le charger (les deux fronts, le
 * `tsconfig` de Metro, celui du site).
 */

/** Les quatre choix offerts, dans l'ordre où ils s'affichent. */
export type ChoixDePeriode = '3mois' | '6mois' | 'illimitee' | 'personnalisee';

export const CHOIX_DE_PERIODE: readonly ChoixDePeriode[] = [
  '3mois',
  '6mois',
  'illimitee',
  'personnalisee',
] as const;

/** Les deux bornes envoyées au serveur. `null` = pas de borne. */
export type FenetreDAlerte = {
  readonly debut: string | null;
  readonly fin: string | null;
};

/**
 * Traduit un choix en fenêtre.
 *
 * `illimitee` et `personnalisee` rendent deux `null` : la première parce
 * qu'elle n'a pas de borne, la seconde parce que c'est le membre qui les
 * fournit — et l'écran les pose ensuite. *Rendre une fenêtre inventée pour un
 * choix « personnalisé » serait plus faux que de ne rien rendre.*
 *
 * @param maintenant injecté pour que la règle soit jouable sans horloge.
 */
export function fenetreDuChoix(
  choix: ChoixDePeriode,
  maintenant: Date = new Date()
): FenetreDAlerte {
  if (choix === 'illimitee' || choix === 'personnalisee') {
    return { debut: null, fin: null };
  }

  const demain = new Date(maintenant.getTime());
  demain.setUTCHours(0, 0, 0, 0);
  demain.setUTCDate(demain.getUTCDate() + 1);

  const plusTard = new Date(demain.getTime());
  /**
   * Le débordement de fin de mois est celui de JavaScript (31 janvier + 1 mois
   * = 3 mars) et il est ASSUMÉ : « trois mois » est une durée approchée, le
   * serveur n'en vérifie pas la longueur, et corriger le débordement
   * donnerait une fenêtre plus courte que le mot affiché.
   */
  plusTard.setUTCMonth(plusTard.getUTCMonth() + (choix === '3mois' ? 3 : 6));

  return { debut: demain.toISOString(), fin: plusTard.toISOString() };
}

/**
 * Ce qu'un lieu doit porter pour qu'une alerte soit CRÉABLE.
 *
 * **Ce n'est pas un confort, c'est ce que le serveur exige** : `city`,
 * `country` et un `countryCode` ISO à deux lettres sont requis par
 * `validateSavedRoutePayload` (auth-service), et les trois paliers
 * d'appariement (`saved-route-matching.helper.ts`) reposent tous sur le code
 * pays — l'exact, les codes ISO, et le rayon de 50 km. *Une ville sans pays
 * n'apparie rien.*
 */
export type LieuDAlerte = {
  readonly ville: string | null;
  readonly pays: string | null;
  readonly codePays: string | null;
};

/**
 * Le lieu est-il utilisable ?
 *
 * Le site posait cette question dans son modal (`isPlaceComplete`,
 * `CreateSavedRouteModal`) ; le téléphone allait la reposer. *Une règle écrite
 * DANS le composant qui s'en sert ne protège qu'une page* (D93) — elle vit
 * donc ici, et les deux fronts la lisent.
 */
export function lieuComplet(lieu: LieuDAlerte | null): boolean {
  if (lieu === null) return false;
  return (
    (lieu.ville?.trim().length ?? 0) > 0 &&
    (lieu.pays?.trim().length ?? 0) > 0 &&
    (lieu.codePays?.trim().length ?? 0) > 0
  );
}

/** Les quatre refus possibles — nommés, jamais une phrase libre. */
export type RefusDAlerte =
  | 'villes-incompletes'
  | 'villes-identiques'
  | 'dates-manquantes'
  | 'dates-inversees';

/**
 * Ce qui empêche de créer l'alerte, ou `null` si rien.
 *
 * On vérifie dans l'ordre où le membre remplit : les villes d'abord, les dates
 * ensuite. *Un refus doit désigner le premier champ à corriger, pas le
 * dernier.*
 *
 * ── CE QU'IL NE REMPLACE PAS ────────────────────────────────────────────────
 * Le serveur refuse pour son compte (`ROUTE_ALERT_INVALID`,
 * `ROUTE_ALERT_DUPLICATE`, `ROUTE_ALERT_LIMIT`) et c'est lui qui a raison : la
 * règle du dépôt est que *toute limite métier est tenue côté serveur, le front
 * ne fait que la refléter*. Ces quatre refus-ci existent pour que le membre
 * sache quel CHAMP corriger avant de partir — un `ROUTE_ALERT_INVALID` ne le
 * dit pas.
 */
export function refusDeLAlerte(saisie: {
  readonly depart: LieuDAlerte | null;
  readonly arrivee: LieuDAlerte | null;
  readonly choix: ChoixDePeriode;
  readonly debut: string | null;
  readonly fin: string | null;
}): RefusDAlerte | null {
  const { depart, arrivee } = saisie;
  if (!lieuComplet(depart) || !lieuComplet(arrivee)) return 'villes-incompletes';

  /**
   * Deux villes homonymes dans deux pays différents sont un trajet valable
   * (« Paris, France » → « Paris, Texas »). On compare donc la ville **et** le
   * code pays — comparer la seule ville refuserait un trajet réel.
   *
   * Et le CODE, pas le nom du pays : « France » et « France métropolitaine »
   * sont deux libellés du même `FR`, et c'est `FR` que le serveur appariera.
   */
  const villeA = depart!.ville!.trim().toLocaleLowerCase();
  const villeB = arrivee!.ville!.trim().toLocaleLowerCase();
  const paysA = depart!.codePays!.trim().toUpperCase();
  const paysB = arrivee!.codePays!.trim().toUpperCase();
  if (villeA === villeB && paysA === paysB) return 'villes-identiques';

  /**
   * Un choix « personnalisé » sans AUCUNE borne n'est pas une période : c'est
   * « illimitée » demandée par un chemin qui ne le dit pas. Le site le refuse
   * déjà (`canSubmit`), et le refuser ici évite de créer une alerte dont le
   * membre croirait avoir borné les dates.
   */
  if (saisie.choix === 'personnalisee' && saisie.debut === null && saisie.fin === null) {
    return 'dates-manquantes';
  }

  if (saisie.debut !== null && saisie.fin !== null) {
    const d = new Date(saisie.debut).getTime();
    const f = new Date(saisie.fin).getTime();
    // Une date illisible n'est pas une date inversée : on ne refuse pas sur
    // une comparaison avec `NaN`, qui est fausse dans les deux sens (A224).
    if (!Number.isNaN(d) && !Number.isNaN(f) && d > f) return 'dates-inversees';
  }

  return null;
}

/**
 * L'horizon d'un sélecteur de dates personnalisées, en années.
 *
 * **Le serveur n'a pas de plafond** : il refuse une `earliestDate` de plus de
 * vingt-quatre heures dans le passé (`validateSavedRoutePayload`) et accepte
 * n'importe quel futur — l'alerte expire au lendemain de sa `latestDate`
 * (`computeExpiresAt`). Une molette de dates, elle, doit finir quelque part.
 *
 * Ce nombre est donc un choix d'INTERFACE, et il est écrit ici plutôt que dans
 * un écran pour deux raisons : une fiche peut le lire, et les deux rendus
 * natifs (iOS / Android, D143) doivent proposer le même horizon. *Deux rendus
 * se justifient, deux règles non.*
 */
export const HORIZON_EN_ANNEES = 2;

/**
 * Les deux dates entre lesquelles un sélecteur a le droit de naviguer.
 *
 * `debut` est **aujourd'hui** et non demain : le serveur tolère vingt-quatre
 * heures de passé, et interdire aujourd'hui ferait refuser une alerte qui
 * commence le jour même — un départ possible. *Un contrôle ne doit pas être
 * plus strict que la règle qu'il sert*, sans quoi il interdit du réel.
 */
export function bornesDesDates(maintenant: Date): { readonly debut: Date; readonly fin: Date } {
  const debut = new Date(maintenant.getTime());
  debut.setUTCHours(0, 0, 0, 0);
  const fin = new Date(debut.getTime());
  fin.setUTCFullYear(fin.getUTCFullYear() + HORIZON_EN_ANNEES);
  return { debut, fin };
}

/**
 * La date sur laquelle un sélecteur d'alerte s'OUVRE quand rien n'est choisi.
 *
 * **Demain**, le premier jour utile — la même borne que `fenetreDuChoix`, pour
 * que les quatre choix de période commencent visiblement au même endroit. Même
 * arithmétique tout-UTC, pour la même raison.
 */
export function ouvertureDesDates(maintenant: Date): Date {
  const demain = new Date(maintenant.getTime());
  demain.setUTCHours(0, 0, 0, 0);
  demain.setUTCDate(demain.getUTCDate() + 1);
  return demain;
}
