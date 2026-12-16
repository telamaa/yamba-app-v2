/**
 * selection-de-fil.ts — l'écran des messages réunit DEUX sources (R56.3, D338 ⑤).
 * ==============================================================================
 * **Pur, zéro import** : frontière A224. C'est *la* couture de ce lot, et D338 1D
 * l'avait annoncée — *« l'écran des messages devra réunir deux sources : c'est
 * une couture de front, pas une couture de règle »*.
 *
 * ── CE QUE CE MODULE DÉCIDE ─────────────────────────────────────────────────
 *  · **ce qui est sélectionné**, de façon DISCRIMINÉE (§ `FilSelectionne`) ;
 *  · ce que l'URL en dit, en lisant **les deux** paramètres (§ `selectionDepuisLUrl`) ;
 *  · **l'ordre d'une liste faite de deux listes** (§ `fusionnerLesFils`).
 *
 * ── POURQUOI UNE SÉLECTION DISCRIMINÉE, ET NON UN IDENTIFIANT ───────────────
 * L'écran était clé par un `bookingId` nu (`selectedId: string | null`). Avec
 * deux espèces de fils, un identifiant nu ne dit plus **à quoi** il appartient :
 * il faudrait le chercher dans les deux listes pour le savoir, et répondre
 * « dans aucune » au moment précis où l'une des deux n'a pas fini de charger.
 *
 * *Deux significations sous un même nom, jamais* (D185). Le genre voyage donc
 * AVEC l'identifiant, et TypeScript rend l'oubli impossible : on ne peut pas
 * lire `.threadId` sans avoir prouvé `genre === "direct"`.
 */

/** Ce qui est ouvert dans la colonne de droite — ou rien. */
export type FilSelectionne =
  | { readonly genre: "deal"; readonly bookingId: string }
  | { readonly genre: "direct"; readonly threadId: string };

/**
 * ⚠️ **DEUX paramètres, et le premier porte un nom trompeur.**
 *
 * `?conversation=` contient un **`bookingId`** — piège mesuré en R56.1 et
 * conservé exprès : les notifications et les écrans de deal émettent déjà des
 * liens de cette forme, et les casser perdrait l'historique des e-mails envoyés.
 * `?direct=` contient un identifiant de `DirectThread`.
 *
 * **Si les deux sont présents, le deal gagne.** Ce n'est pas arbitraire : un
 * lien `?conversation=` vient d'une notification ou d'un écran de deal, donc
 * d'une intention précise et datée ; `?direct=` est posé par notre propre bouton
 * à l'instant d'après. *Entre deux intentions, on sert celle qu'on n'a pas
 * fabriquée soi-même.* Le cas ne devrait jamais se produire — et c'est
 * précisément pour cela qu'il doit être tranché ici plutôt qu'à l'écran.
 */
export function selectionDepuisLUrl(
  lire: ((clef: string) => string | null) | null | undefined,
): FilSelectionne | null {
  if (typeof lire !== "function") return null;
  const deal = propre(lire("conversation"));
  if (deal) return { genre: "deal", bookingId: deal };
  const direct = propre(lire("direct"));
  if (direct) return { genre: "direct", threadId: direct };
  return null;
}

/** Une valeur d'URL utilisable, ou `null` — une chaîne vide n'est pas une valeur. */
function propre(valeur: string | null | undefined): string | null {
  if (typeof valeur !== "string") return null;
  const net = valeur.trim();
  return net === "" ? null : net;
}

/**
 * La clef d'une sélection, pour React et pour les comparaisons.
 *
 * **Le genre fait partie de la clef**, sans quoi un `DirectThread` et un
 * `Booking` qui partageraient un identifiant — improbable, mais ce sont deux
 * collections Mongo indépendantes, donc rien ne l'interdit — se mélangeraient
 * dans le cache de requêtes.
 */
export function clefDeSelection(selection: FilSelectionne): string {
  return selection.genre === "deal" ? `deal:${selection.bookingId}` : `direct:${selection.threadId}`;
}

export function memeSelection(a: FilSelectionne | null, b: FilSelectionne | null): boolean {
  if (a === null || b === null) return a === b;
  return clefDeSelection(a) === clefDeSelection(b);
}

/* ─────────────────────── la liste, faite de deux listes ─────────────────────── */

/** Le strict nécessaire d'un fil de DEAL pour prendre son rang dans la liste. */
export type FilDeDealPourLaListe = {
  readonly bookingId: string;
  readonly lastMessage: { readonly createdAt: string } | null;
  readonly unreadCount: number;
};

/** Le strict nécessaire d'un fil DIRECT. */
export type FilDirectPourLaListe = {
  readonly id: string;
  readonly createdAt: string;
  readonly lastMessage: { readonly createdAt: string } | null;
  readonly unreadCount: number;
};

/** Une rangée de la liste unifiée : son genre, sa sélection, et de quoi la classer. */
export type RangeeDeFil = {
  readonly clef: string;
  readonly selection: FilSelectionne;
  /** L'instant de la dernière activité, ou `null` quand il n'y en a aucune. */
  readonly activite: number | null;
  readonly unreadCount: number;
};

/** Un instant lisible, ou `null` — une date invalide n'est pas une date. */
function instant(iso: string | null | undefined): number | null {
  if (typeof iso !== "string" || iso === "") return null;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : null;
}

/**
 * LES DEUX LISTES EN UNE, TRIÉE PAR ACTIVITÉ.
 *
 * ── CE QUI REND CE TRI DÉLICAT, ET CE N'EST PAS LE TRI ──────────────────────
 * Le serveur trie **chaque** liste, et il les trie avec des informations que le
 * front n'a pas : un fil de deal jamais ouvert n'a aucun message, et le serveur
 * le classe alors sur `acceptedAt` — **que le contrat ne projette pas** (D124).
 * Les deux listes n'ont donc **qu'un seul instant en commun** : celui du dernier
 * message.
 *
 * On ne devine pas ce qui manque. Un fil de deal sans message a une activité
 * `null` et passe **derrière tous ceux qui en ont une**, en gardant l'ordre que
 * le serveur lui a donné. *Un tri qui invente la clef qui lui manque ment sur
 * les deux listes à la fois* — alors qu'un tri qui l'avoue reste lisible : les
 * fils vivants d'abord, les fils jamais ouverts ensuite, dans l'ordre du serveur.
 *
 * Un fil DIRECT, lui, a toujours une activité : à défaut de message, sa propre
 * date de création — il n'existe que parce que quelqu'un l'a ouvert.
 *
 * ── LE TRI EST STABLE, ET C'EST UNE EXIGENCE, PAS UN DÉTAIL ─────────────────
 * Deux rangées de même activité gardent leur ordre d'entrée, et à égalité
 * parfaite la clef tranche. Sans cela, le sondage de 20 s réordonnerait la liste
 * sous le doigt sans qu'aucune donnée n'ait bougé.
 */
export function fusionnerLesFils(
  deals: readonly FilDeDealPourLaListe[] | null | undefined,
  directs: readonly FilDirectPourLaListe[] | null | undefined,
): RangeeDeFil[] {
  const rangees: RangeeDeFil[] = [];

  for (const fil of Array.isArray(deals) ? deals : []) {
    if (!fil || typeof fil.bookingId !== "string" || fil.bookingId === "") continue;
    const selection: FilSelectionne = { genre: "deal", bookingId: fil.bookingId };
    rangees.push({
      clef: clefDeSelection(selection),
      selection,
      activite: instant(fil.lastMessage?.createdAt),
      unreadCount: entier(fil.unreadCount),
    });
  }

  for (const fil of Array.isArray(directs) ? directs : []) {
    if (!fil || typeof fil.id !== "string" || fil.id === "") continue;
    const selection: FilSelectionne = { genre: "direct", threadId: fil.id };
    rangees.push({
      clef: clefDeSelection(selection),
      selection,
      // Jamais null : un fil direct n'existe que parce qu'on l'a ouvert.
      activite: instant(fil.lastMessage?.createdAt) ?? instant(fil.createdAt),
      unreadCount: entier(fil.unreadCount),
    });
  }

  return rangees
    .map((rangee, rang) => ({ rangee, rang }))
    .sort((x, y) => {
      const a = x.rangee.activite;
      const b = y.rangee.activite;
      if (a === null && b === null) return x.rang - y.rang; // l'ordre du serveur
      if (a === null) return 1; // sans activité : derrière
      if (b === null) return -1;
      if (a !== b) return b - a; // le plus récent d'abord
      return x.rang - y.rang || x.rangee.clef.localeCompare(y.rangee.clef);
    })
    .map(({ rangee }) => rangee);
}

/** Un compteur abîmé ne doit pas devenir `NaN` dans une pastille. */
function entier(valeur: unknown): number {
  return typeof valeur === "number" && Number.isFinite(valeur) && valeur > 0 ? Math.floor(valeur) : 0;
}

/**
 * Le total des non-lus des DEUX sources.
 *
 * ⚠️ Écrit ici et pas additionné à l'écran : les deux réponses portent chacune
 * un `totalUnread` **calculé par le serveur sur sa seule liste**. Les additionner
 * telles quelles marcherait aujourd'hui et se tairait le jour où l'une des deux
 * se mettrait à plafonner son compte. On recompte donc sur ce qu'on AFFICHE.
 */
export function totalNonLus(rangees: readonly RangeeDeFil[]): number {
  return (Array.isArray(rangees) ? rangees : []).reduce((n, r) => n + entier(r.unreadCount), 0);
}

/**
 * La sélection par défaut sur grand écran : la première rangée.
 *
 * **Elle ne s'applique que si l'URL n'a pas choisi** — c'est ANO-WEB-03 (recette
 * WEB-E2E-1 étape 11), où deux effets posaient la sélection dans le même rendu
 * et le dernier gagnait, ouvrant le premier fil à la place de celui demandé. La
 * règle est écrite ici plutôt que dans un `useEffect`, pour qu'une fiche puisse
 * la jouer.
 */
export function selectionParDefaut(
  depuisLUrl: FilSelectionne | null,
  rangees: readonly RangeeDeFil[] | null | undefined,
  grandEcran: boolean,
): FilSelectionne | null {
  if (depuisLUrl) return depuisLUrl;
  if (!grandEcran) return null;
  const premiere = (Array.isArray(rangees) ? rangees : [])[0];
  return premiere ? premiere.selection : null;
}
