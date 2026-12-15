/**
 * sections-datees.ts — une section de la doc technique porte son numéro de PR (R49.2, R49.3).
 * ============================================================================================
 * **Pur, zéro import** : frontière A224.
 *
 * ── CE QUE CE MODULE GARDE ──────────────────────────────────────────────────
 * **Au plus UN en-tête non daté à la fois** — celui du lot en vol, qui ne peut
 * pas connaître son numéro avant que la PR existe.
 *
 * Deux formulations ont été écartées, et la raison vaut d'être gardée :
 *
 *   · *« aucun en-tête non daté »* — **impossible** : la fiche rougirait sur la
 *     PR du lot qui l'introduit, et sur chaque lot suivant. *Une règle qui
 *     interdit son propre usage se fait désactiver le jour même* ;
 *   · *« seul le DERNIER en-tête peut être non daté »* — **angle mort** : le
 *     dernier le reste jusqu'au lot suivant, donc une section fusionnée garde son
 *     « PR à venir » aussi longtemps que personne n'écrit après elle. C'est
 *     exactement comment les trente-sept sont nés.
 *
 * Le compte, lui, n'a pas d'angle mort : **écrire la section du lot N+1 oblige à
 * dater celle du lot N.** La contrainte tombe au moment où l'information existe.
 *
 * ── ⚠️ R49.3 — LE PREMIER DÉTECTEUR VISAIT UNE ORTHOGRAPHE ───────────────────
 * Écrit la veille, il cherchait `\((#\d+|PR à venir)\)$` : la parenthèse **en fin
 * de titre**, contenant **exactement** le marqueur. **Six en-têtes lui ont
 * échappé** — ils écrivent `(PR à venir, D82)` ou `(D321, PR à venir)`, la
 * parenthèse portant aussi la décision d'architecture.
 *
 * *On vise un usage, jamais une orthographe* — la règle de la maison, commise
 * **dans la fiche qui l'édicte**, et trouvée le lendemain en soldant la dette.
 * Le détecteur vise désormais **le marqueur où qu'il soit** dans un titre de
 * niveau 1.
 *
 * ── ET POURQUOI « TOUTE PARENTHÈSE » SERAIT FAUX ────────────────────────────
 * Mesuré sur le document : les parenthèses d'en-tête portent **39 numéros de PR**,
 * mais aussi **57 dates** (`(29/11/2026)`), des jalons (`(Jalon 2)`) et du texte
 * libre (`(solde D27)`, `(micro-PR confiance, lot 2)`). Traiter toute parenthèse
 * comme un marqueur produirait **plus de cent faux positifs** — et *un faux
 * positif dans un balayage coûte autant qu'un trou, parce qu'on finit par le
 * désactiver.*
 */

/** Tout titre de niveau 1 du document, texte complet de la ligne. */
export function enTetesDeNiveau1(markdown: string): string[] {
  return [...markdown.matchAll(/^# (.*)$/gm)].map(([, ligne]) => ligne.trim());
}

/**
 * Les en-têtes encore marqués « PR à venir », **où que le marqueur soit** dans la
 * ligne : seul, accompagné d'une décision, avant elle ou après.
 */
export function sectionsNonDatees(markdown: string): string[] {
  return enTetesDeNiveau1(markdown).filter((ligne) => ligne.includes("PR à venir"));
}

/**
 * Les en-têtes qui portent un numéro de PR.
 *
 * `(#733)`, `(D321, #682)` et `(PR #391)` comptent tous les trois : *on vise le
 * fait — un numéro est présent — jamais sa mise en forme.*
 */
export function sectionsDatees(markdown: string): string[] {
  return enTetesDeNiveau1(markdown).filter(
    (ligne) => /\(.*#\d+.*\)\s*$/.test(ligne) && !ligne.includes("PR à venir"),
  );
}

/**
 * Le nombre d'en-têtes non datés tolérés : le lot en vol, et lui seul.
 *
 * ⚠️ **La dette héritée est SOLDÉE** (R49.3) : les quinze en-têtes que R49.1 ne
 * pouvait pas dater, plus les six que le détecteur ne voyait pas, ont été
 * rattachés **sur deux preuves chacun** — le commit qui a créé la fiche que la
 * section cite, et le titre de la PR, qui reprend le titre de la section presque
 * mot pour mot. La liste d'exceptions et sa machinerie sont **supprimées** :
 * *une exception qui survit à son objet devient un mensonge.*
 */
export const EN_VOL_TOLERE = 1;

/** Les en-têtes non datés au-delà du quota — vide, ou la fiche rougit. */
export function nonDateesEnTrop(markdown: string): string[] {
  return sectionsNonDatees(markdown).slice(EN_VOL_TOLERE);
}
