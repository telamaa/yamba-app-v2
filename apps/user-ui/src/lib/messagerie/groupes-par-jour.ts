/**
 * groupes-par-jour.ts — un fil se lit par journées (D173, sorti du composant en R56.3)
 * ====================================================================================
 * **Pur, zéro import** : frontière A224.
 *
 * ── POURQUOI CE FICHIER EXISTE, ET CE QU'IL A COÛTÉ DE NE PAS L'AVOIR ───────
 * La règle était écrite — **dans `ConversationThread.tsx`**, en `useMemo` local.
 * Son commentaire D173 disait déjà le défaut qu'elle corrigeait : *« 14:32 […]
 * ne disait même pas de quel JOUR il s'agissait sur un fil de plusieurs jours »*.
 *
 * **Et R56.3 l'a repayé le jour même** : la vue du fil direct, écrite à côté,
 * n'affichait que `23:23` — donc une heure qui MENT dès que le fil dépasse
 * minuit. Trouvé **en regardant l'écran**, pas en relisant le code : aucun
 * balayage ne compare deux composants sur ce qu'ils omettent.
 *
 * *Une règle écrite DANS le composant qui s'en sert ne protège qu'une page*
 * (D93) — et *une source de vérité qu'on n'importe pas est un commentaire*
 * (D110). Elle vit donc ici, et les deux vues la traversent.
 *
 * ── CE QU'IL NE FAIT PAS ────────────────────────────────────────────────────
 * Il ne formate rien : l'étiquette du jour arrive par un ACCESSEUR, parce que
 * la mise en forme dépend de la locale et que ce module doit rester pur. Même
 * forme que `ordonnerLesBlocages`, pour la même raison.
 */

export type GroupeDeJour<T> = { readonly jour: string; readonly items: T[] };

/**
 * Les messages, regroupés par journée **dans leur ordre d'arrivée**.
 *
 * ⚠️ **Le regroupement est SÉQUENTIEL, pas un tri par clef**, et c'est
 * délibéré : il ne réordonne rien. Si deux journées se succédaient deux fois
 * dans la liste reçue, on obtiendrait deux groupes du même jour — ce qui est la
 * lecture honnête d'une liste mal ordonnée, là où un regroupement par clef
 * CACHERAIT le désordre en le recollant.
 *
 * Une date illisible n'ouvre pas un groupe fantôme : elle rejoint le groupe en
 * cours, parce que *un message est toujours quelque part dans le fil*, et que
 * le faire disparaître serait pire que de le mal dater.
 */
export function grouperParJour<T>(
  items: readonly T[] | null | undefined,
  dateDe: (item: T) => string,
  etiquetteDuJour: (iso: string) => string,
): GroupeDeJour<T>[] {
  const groupes: GroupeDeJour<T>[] = [];
  for (const item of Array.isArray(items) ? items : []) {
    const iso = dateDe(item);
    const jour = lisible(iso) ? etiquetteDuJour(iso) : groupes[groupes.length - 1]?.jour ?? "";
    const dernier = groupes[groupes.length - 1];
    if (dernier && dernier.jour === jour) dernier.items.push(item);
    else groupes.push({ jour, items: [item] });
  }
  return groupes;
}

/** Une date lisible, ou rien — `new Date("n'importe quoi")` rend `Invalid Date`. */
function lisible(iso: unknown): boolean {
  return typeof iso === "string" && iso !== "" && Number.isFinite(new Date(iso).getTime());
}

/**
 * **L'HEURE SEULE NE SUFFIT QUE SI LE JOUR EST DIT AILLEURS.**
 *
 * Cette constante n'est pas une option de mise en forme : c'est le rappel que
 * `23:23` affiché sans son groupe de jour est une **information fausse** sur un
 * fil de plusieurs journées, pas une information incomplète. Les deux vues
 * affichent l'heure DANS un groupe qui porte sa date.
 */
export const HEURE_SEULE_EXIGE_UN_GROUPE_DE_JOUR = true;
