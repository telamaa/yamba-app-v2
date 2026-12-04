/**
 * date-de-naissance.ts — les bornes du serveur, lisibles par un sélecteur (D182)
 * ==============================================================================
 * **POURQUOI CE MODULE EXISTE, et pourquoi il recopie des nombres.**
 *
 * Le serveur refuse une date dans le futur, une date de moins de seize ans
 * (`PROFILE_MIN_AGE_YEARS`) et une date de plus de cent-vingt ans
 * (`validateBirthDate`, auth-service). Un sélecteur natif sait **borner** ce
 * qu'il propose — et un contrôle qui propose ce que le serveur refusera est un
 * contrôle qui mente (D100, et le cas précis de D99 3C : *un contrôle qui
 * affiche une valeur qu'il n'applique pas est pire qu'un contrôle vide*).
 *
 * Les constantes sont donc **recopiées ici**, parce qu'un écran du mobile ne peut
 * pas importer `@packages/api-contracts` (zod hors du bundle Metro — A223), et
 * **une fiche les confronte au Zod RÉEL** : c'est le motif de `search-filters.ts`
 * (D102) et de `fil.ts`. *Une constante recopiée sans fiche est une constante qui
 * divergera.*
 *
 * Ce module est PUR, zéro import : le harnais `node` doit pouvoir l'éprouver.
 *
 * ── CE QU'IL NE FAIT PAS ────────────────────────────────────────────────────
 * Il ne VALIDE pas. Le serveur valide, et c'est lui qui a raison (règle du
 * dépôt : *toute limite métier est tenue côté serveur, le front ne fait que la
 * refléter*). Ce module calcule **ce que le sélecteur a le droit de montrer**.
 */

/** Recopié de `PROFILE_MIN_AGE_YEARS` (contrat). Fiche à l'appui. */
export const AGE_MINIMUM_ANS = 16;

/**
 * Recopié de `validateBirthDate` : au-delà, le serveur rend `INVALID_DATE`.
 * Ce n'est pas un âge maximum « métier », c'est la borne de vraisemblance.
 */
export const AGE_MAXIMUM_ANS = 120;

/**
 * Les deux dates entre lesquelles le sélecteur a le droit de naviguer.
 *
 * **Le calcul passe par `setUTCFullYear` et non par une soustraction de
 * millisecondes** : une année n'a pas une durée constante (bissextiles), et
 * `now - 16 * 365 * 86_400_000` dérive de quatre jours sur seize ans. Quatre
 * jours, c'est exactement la largeur du désaccord possible entre ce que le
 * sélecteur propose et ce que le serveur accepte — soit un refus que le membre
 * ne peut pas comprendre.
 *
 * C'est aussi ce que fait le serveur (`min.setUTCFullYear(… - PROFILE_MIN_AGE_YEARS)`),
 * donc les deux arrivent au même jour.
 */
export function bornesDuSelecteur(maintenant: Date): { debut: Date; fin: Date } {
  const fin = new Date(maintenant.getTime());
  fin.setUTCFullYear(fin.getUTCFullYear() - AGE_MINIMUM_ANS);
  const debut = new Date(maintenant.getTime());
  debut.setUTCFullYear(debut.getUTCFullYear() - AGE_MAXIMUM_ANS);
  return { debut, fin };
}

/**
 * La date que le sélecteur ouvre quand le membre n'en a aucune.
 *
 * **Pas « aujourd'hui »**, qui est hors bornes et ferait ouvrir le contrôle sur
 * une date refusée. Pas le plancher à cent-vingt ans non plus : on ouvrirait en
 * 1906 et il faudrait remonter un siècle. On ouvre au **plafond** — la date la
 * plus récente autorisée — qui est le bord le plus proche de la majorité des
 * membres.
 */
export function dateDOuverture(
  existante: string | null,
  maintenant: Date
): Date {
  const lue = dateDepuisISO(existante);
  return lue ?? bornesDuSelecteur(maintenant).fin;
}

/**
 * `YYYY-MM-DD` → `Date`, ou `null` si c'est illisible.
 *
 * **La forme est vérifiée AVANT `new Date`**, parce que `new Date('2026-13-45')`
 * ne lève pas : il rend `Invalid Date`, dont toute comparaison est fausse — le
 * défaut `formatExpiresIn` d'A224 lot 3. Et le mois `13` ne doit pas « rouler »
 * en janvier suivant, d'où la comparaison aller-retour.
 */
export function dateDepuisISO(iso: string | null | undefined): Date | null {
  if (typeof iso !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const d = new Date(`${iso}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10) === iso ? d : null;
}

/**
 * `Date` → `YYYY-MM-DD`, la forme que le contrat exige.
 *
 * **En UTC, et c'est le piège de tout ce module.** Un sélecteur natif rend une
 * `Date` à l'heure LOCALE ; à Brazzaville (UTC+1) un 3 décembre à 00 h 00 local
 * est un 2 décembre en UTC, et `toISOString()` écrirait la veille. Une date de
 * naissance n'a pas d'heure : on prend donc les composantes LOCALES du
 * sélecteur, qui sont le jour que le membre a vu et touché.
 */
export function isoDepuisDate(d: Date): string | null {
  if (Number.isNaN(d.getTime())) return null;
  const a = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const j = `${d.getDate()}`.padStart(2, '0');
  return `${a}-${m}-${j}`;
}

/** Les trois refus du serveur, pour que l'écran les dise avec ses mots. */
export const REFUS_DE_DATE = ['INVALID_DATE', 'IN_THE_FUTURE', 'TOO_YOUNG'] as const;
export type RefusDeDate = (typeof REFUS_DE_DATE)[number];

export function estUnRefusDeDate(code: unknown): code is RefusDeDate {
  return typeof code === 'string' && (REFUS_DE_DATE as readonly string[]).includes(code);
}
