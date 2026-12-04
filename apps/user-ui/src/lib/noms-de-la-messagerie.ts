/**
 * noms-de-la-messagerie.ts — le nom se met en forme À LA LECTURE (D176)
 * =======================================================================
 * D172 avait placé la règle à l'**écriture** : inscription, profil, destinataire
 * d'un colis. C'est le bon endroit pour les comptes à venir, et cela ne dit rien
 * des comptes existants — la messagerie affichait donc « enrique » tant que la
 * migration de rattrapage n'avait pas été jouée.
 *
 * *Un affichage qui dépend d'une migration dépend de quelqu'un qui pense à la
 * lancer.* La mise en forme vit donc aussi ici, **au point d'entrée de la
 * messagerie** : la couche API en met une seule couche, et les quatre endroits
 * qui affichent le nom n'ont rien à savoir.
 *
 * ── POURQUOI PAS DANS LES COMPOSANTS ────────────────────────────────────────
 * Quatre composants lisaient `counterpart.firstName` **sans intermédiaire**
 * (liste des fils, en-tête du fil, bandeau du téléphone, pastille d'initiale).
 * Corriger à l'affichage composant par composant est le raisonnement que D172 a
 * refusé en comptant 487 sites : *on met en forme là où la donnée ENTRE, pas là
 * où elle sort*. Le téléphone fait exactement pareil, dans `fil.ts`.
 *
 * ── CE MODULE EST PUR, ET STRUCTUREL ────────────────────────────────────────
 * Il n'importe que la règle partagée (`@packages/noms`) et ne connaît aucun type
 * de composant : il décrit la FORME dont il a besoin (`{ counterpart: { … } }`).
 * Un `import` depuis `src/lib` vers un dossier de composants serait une
 * dépendance à contre-sens, et le harnais (A224, `testEnvironment: node`) ne
 * pourrait plus le charger.
 *
 * **L'idempotence est ce qui rend ces deux couches inoffensives** : la règle ne
 * met jamais rien en minuscule et ne retire aucun caractère, donc l'appliquer à
 * l'écriture ET à la lecture ne peut pas donner un résultat différent de
 * l'appliquer une fois (fiche à l'appui, côté `@packages/noms`).
 */
import { nomMisEnForme } from "@packages/noms";

/** La forme minimale attendue : un interlocuteur qui porte un prénom. */
type AvecInterlocuteur = {
  counterpart: { firstName: string };
};

/**
 * Un fil dont le prénom de l'interlocuteur est mis en forme. Le reste de l'objet
 * est rendu tel quel — *une fonction qui met en forme un nom ne touche à rien
 * d'autre*, sans quoi elle devient un endroit où l'on ajoute des règles.
 */
export function filAvecNomMisEnForme<T extends AvecInterlocuteur>(fil: T): T {
  return {
    ...fil,
    counterpart: { ...fil.counterpart, firstName: nomMisEnForme(fil.counterpart.firstName) },
  };
}

/**
 * Une liste de fils. **Le tableau est rendu NEUF** et jamais muté : la réponse
 * d'API est aussi ce que le cache garde, et muter une valeur partagée se paie
 * plus tard, ailleurs.
 */
export function listeAvecNomsMisEnForme<T extends AvecInterlocuteur>(
  items: readonly T[]
): T[] {
  return items.map(filAvecNomMisEnForme);
}

/**
 * Le nom servi avec un numéro révélé (`POST …/phone`). Il n'a pas la même forme
 * que les autres — un `firstName` à plat — et c'est pour cela qu'il a sa propre
 * fonction plutôt qu'un détour de typage : *deux formes différentes, deux
 * fonctions, et aucune des deux ne devine*.
 */
export function nomRevele<T extends { firstName: string }>(reponse: T): T {
  return { ...reponse, firstName: nomMisEnForme(reponse.firstName) };
}
