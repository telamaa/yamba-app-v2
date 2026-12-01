/**
 * segment-d-ouverture.ts — quel segment s'ouvre, et quand un compteur se montre
 * =============================================================================
 * PUR : zéro import. Le harnais d'A223 le charge, et c'est lui qui compte à notre
 * place — même forme que `back-affordance.ts` (D105), `largeur-de-page.ts` (D110)
 * et `gabarit-de-reglages.ts` (D149). *Une règle écrite dans l'écran qui s'en
 * sert ne protège que cet écran.*
 *
 * Les trois listes d'Activité — envois, trajets, demandes — ont chacune leurs
 * sections, déjà ordonnées, **la première étant celle qui demande un geste**
 * (`aTraiter`, `aFinaliser`, `aRepondre`). Ce module ne connaît aucune d'elles :
 * il reçoit l'ordre et une façon de compter. C'est ce qui lui permet de servir
 * les trois sans en nommer une seule.
 */

/**
 * Le segment ouvert à l'arrivée (D150 1F).
 * ----------------------------------------
 * **Celui qui demande un geste s'il n'est pas vide, sinon le premier non vide.**
 *
 * *Un écran qui s'ouvre sur une liste vide alors qu'une autre section a du
 * contenu ment sur l'état du compte.* C'est la famille de D106 — *quand on
 * persiste un état, on demande ce que sa valeur vide veut dire* — transposée à
 * un choix d'ouverture : « rien à traiter » et « rien du tout » sont deux
 * réponses différentes, et la première ne doit pas se lire comme la seconde.
 *
 * Tout vide : on rend la PREMIÈRE section, jamais `undefined`. Un écran sans
 * segment choisi n'aurait rien à peindre, et l'état vide d'une section nommée
 * est plus clair qu'un écran sans titre.
 *
 * Le type exige **au moins une** section : un tableau vide ne compile pas, ce
 * qui évite d'avoir à inventer une réponse à une question sans objet.
 */
export function segmentDOuverture<S extends string>(
  sections: readonly [S, ...S[]],
  compter: (section: S) => number
): S {
  for (const section of sections) {
    if (compter(section) > 0) return section;
  }
  return sections[0];
}

/**
 * Un compteur n'apparaît qu'à partir de UN (D150 1E).
 * ---------------------------------------------------
 * *Un signal toujours présent n'est pas un signal* — quatrième fois que ce dépôt
 * le paie (D100 sur les facettes, D101 sur la pastille de filtres, D134 sur les
 * trois compteurs d'Activité, ici). Un segment portant « 0 » occupe la place
 * d'une information sans en être une.
 *
 * Négatif : refusé aussi. Un compte ne peut pas l'être, et l'afficher ferait
 * passer un défaut de calcul pour une donnée.
 */
export function afficheLeCompte(n: number): boolean {
  return Number.isFinite(n) && n > 0;
}

/**
 * Un segment vide reste ATTEIGNABLE (D150 1E).
 * --------------------------------------------
 * On ne masque pas un segment dont la section est vide : il disparaîtrait sous
 * le doigt du membre entre deux chargements, et la largeur des autres sauterait.
 * Cette fonction existe pour que la règle ait un domicile et une fiche, plutôt
 * que de vivre comme une absence de condition dans trois écrans.
 */
export function segmentsVisibles<S extends string>(sections: readonly S[]): readonly S[] {
  return sections;
}
