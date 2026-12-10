/**
 * capacite.ts — **les bornes de la capacité déclarée par le Voyageur (R14.1)**
 * ============================================================================
 * **ZÉRO IMPORT, et c'est la raison d'être de ce fichier.** Les bornes doivent
 * être lisibles par le serveur (qui les applique), par le site et par le
 * téléphone (qui bornent leurs contrôles). Les poser dans `trip.schema.ts`
 * obligerait le navigateur à embarquer tout le schéma de trajet et `zod` avec
 * lui ; elles vivent donc seules, sur le modèle de `locale.ts` et `theme.ts`,
 * et `trip.schema.ts` les ré-exporte pour que `@packages/api-contracts` continue
 * de les servir d'un seul tenant.
 *
 * ── CE QUI A MOTIVÉ CE FICHIER (mesuré le 09/12/2026) ───────────────────────
 * Le serveur déclarait `capacityKg: z.number().positive()` : il acceptait
 * **900 kg** pendant que les deux fronts plafonnaient à 30 — chacun avec sa
 * propre copie du nombre.
 *
 * > **Une borne que seuls les fronts connaissent n'est pas une borne, c'est une
 * > convention.** Et *toute limite métier s'applique côté serveur* (règle non
 * > négociable du dépôt).
 *
 * ── POURQUOI CES DEUX VALEURS ───────────────────────────────────────────────
 * **30 kg** : la valeur que les deux fronts portaient déjà. Elle dépasse la
 * plus grande franchise de bagage en soute (23 kg) sans permettre de déclarer
 * une capacité qu'aucun voyage ne transporte. Maximum observé en base avant la
 * borne : **23 kg sur 29 trajets** — aucun trajet existant n'est invalidé.
 *
 * **2 kg** : en dessous, le plancher de facturation (2,3 kg, D81) dépasserait la
 * capacité entière, et le Voyageur publierait une offre qu'aucun colis ne peut
 * remplir.
 *
 * ── CE QUE CES BORNES NE SONT PAS ───────────────────────────────────────────
 * Elles ne concernent **pas le colis de l'Expéditeur** (0,5 → 30 kg,
 * `parcel-weight.ts`), ni le **colis de référence** du moteur de prix (2 kg,
 * D33). Trois grandeurs, trois vocabulaires : la capacité se déclare en
 * franchises de bagage (5, 10, 12, 23), le colis en tailles d'envoi
 * (1, 2, 5, 10, 20), et la référence sert à afficher un prix d'exemple.
 * *Confondre les trois est l'erreur qu'a faite le premier diagnostic de R14.1.*
 */

/** Plancher : en dessous, le plancher de facturation (2,3 kg) dépasserait la capacité. */
export const MIN_CAPACITY_KG = 2;

/** Plafond : au-dessus de la plus grande franchise en soute (23 kg), sans excès. */
export const MAX_CAPACITY_KG = 30;
