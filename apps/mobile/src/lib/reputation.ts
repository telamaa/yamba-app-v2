/**
 * reputation.ts — les niveaux de réputation visible (D29 ①, D141).
 * ==================================================================
 * ZÉRO IMPORT, et c'est la frontière A223 qui l'a décidé : la première
 * version de ces constantes vivait dans `api/public-user.api.ts`, et le
 * harnais (`testEnvironment: node`) ne peut pas le charger — ce fichier tire
 * `client.ts` → `base-url.ts` → `expo-constants`.
 *
 * **Quand un test ne peut pas charger ton code, il te dit où est la
 * frontière : on déplace le code, pas la frontière** (D102, `search-filters.ts`).
 *
 * Les trois niveaux sont RECOPIÉS du contrat (`PublicReputationSchema`) —
 * zod est hors du bundle Metro — et une fiche confronte la copie à la source.
 */

/** Les trois niveaux publics de D29 ① : jamais une note globale opaque. */
export const NIVEAUX_DE_REPUTATION = ['NEW', 'CONFIRMED', 'TOP'] as const;
export type NiveauDeReputation = (typeof NIVEAUX_DE_REPUTATION)[number];

/** Le niveau ET ce qui le compose. Le niveau seul serait le badge opaque que D29 ① refuse. */
export type ReputationPublique = {
  niveau: NiveauDeReputation;
  noteMoyenne: number;
  nombreDAvis: number;
  coursesTerminees: number;
  annulationsTardives: number;
};

/**
 * Un niveau hors de l'énumération ne sort pas : l'écran préfère son défaut à
 * un code technique qu'il ne sait pas traduire (D83).
 */
export function niveauDeReputation(valeur: string | null | undefined): NiveauDeReputation {
  return (NIVEAUX_DE_REPUTATION as readonly string[]).includes(valeur ?? '')
    ? (valeur as NiveauDeReputation)
    : 'NEW';
}

/**
 * Le ton d'un niveau — il vit ici, pas dans l'écran : deux écrans qui le
 * recopieraient divergeraient (D110). Les VALEURS viennent de la table des
 * tons (`ton-du-statut.ts`), ce module ne nomme qu'une intention.
 */
export function tonDuNiveau(niveau: NiveauDeReputation): 'neutre' | 'encours' | 'fait' {
  if (niveau === 'TOP') return 'fait';
  if (niveau === 'CONFIRMED') return 'encours';
  return 'neutre';
}
