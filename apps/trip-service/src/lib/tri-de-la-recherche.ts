/**
 * tri-de-la-recherche.ts — LES TRIS QUI NE SE PAGINENT PAS PAR CURSEUR (D235).
 * ==============================================================================
 * **Ce qui a été mesuré le 06/12, sur les huit trajets visibles de la pile.**
 * `sort=bestRated&limit=2` rendait deux trajets **et un `nextCursor`**, puis
 * **zéro** à la page suivante, avec `totalCount: 8`. Le balayage complet des
 * treize trajets, rejoué directement sur Prisma, dit où ça casse :
 *
 *     curseur 1e27 -> 1   (1e28)
 *     curseur 1e28 -> 0            ← six trajets suivent pourtant
 *     curseur b6f7 -> 4   (b6fb 7603 205f 3a28)
 *
 * ── LA CAUSE, ET C'EST LE PIÈGE §6.5 DANS UN CURSEUR ────────────────────────
 * `carrierRatingSnapshot` est **absent** sur quinze documents et
 * **explicitement `null`** sur trente-sept. Prisma fabrique la condition de
 * curseur depuis la valeur de la ligne-curseur : `note == null AND id > curseur`
 * **ne matche pas un champ ABSENT**. Les deux populations sont donc
 * mutuellement inatteignables, et la frontière entre elles est un mur.
 *
 * *Un `null` et un champ absent ne se distinguent pas à la lecture d'un
 * document ; ils se distinguent à la lecture d'un FILTRE — et un curseur est un
 * filtre.*
 *
 * **LA LOI QUI EN SORT, et elle dépasse ce lot : toute pagination par curseur
 * dont la clé de tri de TÊTE est nullable tronque silencieusement la liste sur
 * Prisma+Mongo.** `tri-de-la-recherche.spec.ts` la balaie contre
 * `prisma/schema.prisma` — *ce qui empêche la répétition est la structure, pas
 * la mémoire* (D104, D105).
 *
 * ── ET LE SECOND DÉFAUT SE CORRIGE DU MÊME GESTE ────────────────────────────
 * « Prix le plus bas » rendait `… 24,85 · 29,62 · 26,00` — les deux derniers
 * inversés **sur l'écran** : le tri portait sur `comparablePriceCents`, figé à
 * la publication, et la carte affiche un total **recalculé à la lecture**
 * (D99 3C). Même maladie sur la note. D'où la règle, et c'est le titre de
 * D235 : **un tri classe la valeur qu'il AFFICHE.**
 *
 * Les deux rejoignent donc le patron « fenêtre bornée + curseur-offset `o:<n>` »
 * que `relevance` (D80) et `lowestPrice`-avec-poids (D33 V2) utilisent déjà.
 * *Deux défauts qui se corrigent d'un même geste n'étaient pas deux défauts.*
 *
 * Ce module est **pur** : trier une liste en mémoire et compter un offset sont
 * des fonctions ; lire la base n'en est pas une (forme D110).
 */

/**
 * La fenêtre des tris classés en mémoire.
 *
 * Au-delà, ces deux tris classent une fenêtre et non l'ensemble — arbitrage
 * déjà assumé par D33 V2 et D80 pour la même raison : la clé dépend de
 * paramètres de LECTURE (poids demandé, note vivante, paramètres de
 * plateforme), donc aucun index n'est possible.
 *
 * *Mieux vaut un ordre juste sur une fenêtre nommée qu'une liste tronquée au
 * milieu sans que personne le sache.*
 */
export const FENETRE_DE_TRI = 200;

/** Le préfixe qui distingue un curseur-offset d'un identifiant de document. */
export const PREFIXE_OFFSET = "o:";

/**
 * L'offset porté par un curseur, ou 0.
 *
 * **Tout ce qui n'est pas un offset lisible vaut ZÉRO**, et c'est délibéré :
 * un curseur illisible doit rendre la PREMIÈRE page, jamais une page vide.
 * C'est le défaut qu'on vient de corriger, dans sa version client — *une
 * pagination qui rend le vide sur une entrée douteuse se lit comme une fin de
 * liste.* Un offset négatif ou fractionnaire est ramené à 0 pour la même raison.
 */
export function offsetDuCurseur(cursor?: string | null): number {
  if (typeof cursor !== "string" || !cursor.startsWith(PREFIXE_OFFSET)) return 0;
  const brut = Number(cursor.slice(PREFIXE_OFFSET.length));
  if (!Number.isFinite(brut) || brut <= 0) return 0;
  return Math.floor(brut);
}

/**
 * Le curseur de la page suivante, ou `null` s'il n'y a plus rien.
 *
 * Il se calcule sur la TAILLE DE LA FENÊTRE classée, jamais sur `totalCount` :
 * le total compte ce que le filtre trouve, la fenêtre dit ce que ce tri peut
 * classer. *Un curseur qui promet au-delà de ce que la page sait rendre rend
 * une page vide — c'est le défaut de ce lot.*
 */
export function curseurSuivant(offset: number, limite: number, classes: number): string | null {
  const prochain = offset + limite;
  return prochain < classes ? `${PREFIXE_OFFSET}${prochain}` : null;
}

/* ── La note VIVANTE, celle que la carte affiche ──────────────────────────── */

/** Ce que le tri a besoin de savoir d'un trajet : son identité et sa note. */
export type TrajetNote = {
  id: string;
  carrierPage?: { ratingsAvg?: number | null; ratingsCount?: number | null } | null;
};

/**
 * La note affichée sur la carte, ou `null` si le Voyageur n'en a pas.
 *
 * **La règle est celle du mappeur, et pas une autre** (`trip-mappers.ts` :
 * `rating = ratingsCount > 0 ? ratingsAvg : undefined`) : un Voyageur sans
 * avis n'affiche pas « 0,0 », donc le tri ne doit pas le classer comme un zéro.
 * *Deux lectures de la même note dans le même écran finiraient par diverger* —
 * c'est exactement ce que D235 corrige entre l'instantané et la carte.
 */
export function noteAffichee(trajet: TrajetNote): number | null {
  const page = trajet.carrierPage;
  if (!page) return null;
  const compte = page.ratingsCount;
  const moyenne = page.ratingsAvg;
  if (typeof compte !== "number" || compte <= 0) return null;
  return typeof moyenne === "number" && Number.isFinite(moyenne) ? moyenne : null;
}

/**
 * « Les mieux notés » : la note VIVANTE décroissante, les non-notés en dernier,
 * puis l'identifiant pour que deux appels rendent le même ordre.
 *
 * Le départage par `id` n'est pas un détail de confort : sans lui, l'offset de
 * la page 2 ne désigne pas la même ligne que celui de la page 1. *Un tri sans
 * départage n'est pas un tri instable, c'est un tri absent une fois sur deux.*
 */
export function classerParNoteVivante<T extends TrajetNote>(trajets: readonly T[]): T[] {
  return [...trajets].sort((a, b) => {
    const na = noteAffichee(a);
    const nb = noteAffichee(b);
    if (na !== nb) {
      // Un non-noté passe DERRIÈRE tout noté, quelle que soit la note.
      if (na === null) return 1;
      if (nb === null) return -1;
      return nb - na;
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}
