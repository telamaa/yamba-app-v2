/**
 * sections-datees.ts — une section de la doc technique porte son numéro de PR (R49.2).
 * =====================================================================================
 * **Pur, zéro import** : frontière A224.
 *
 * ── POURQUOI CE MODULE EXISTE ───────────────────────────────────────────────
 * Le 15/12, `grep -c "PR à venir"` rendait **37** dans `YAMBA-DOC-TECHNIQUE.md`,
 * dont **31 en-têtes de lots FUSIONNÉS** — certains depuis le 13/12. R49.1 en a
 * daté 21 sur preuve et **a dit lui-même que ce n'était pas la correction** :
 *
 * > *Dater 31 en-têtes à la main ne protège de rien : le 32ᵉ arrivera. Le défaut
 * > est qu'une section est écrite AVANT que son numéro existe, et que rien ne
 * > revient le poser.*
 *
 * Voici le remède de fond. *Ce qui empêche la répétition est la structure, pas la
 * mémoire* (D105).
 *
 * ── LA RÈGLE EST UN COMPTE, ET C'EST DÉLIBÉRÉ ───────────────────────────────
 * **Au plus UN en-tête non daté à la fois** — celui du lot en vol, qui ne peut
 * pas connaître son numéro avant que la PR existe.
 *
 * Deux formulations ont été écartées, et la raison vaut d'être gardée :
 *
 *   · *« aucun en-tête non daté »* — **impossible** : la fiche rougirait sur la
 *     PR du lot qui l'introduit, et sur chaque lot suivant. Une règle qui
 *     interdit son propre usage se fait désactiver le jour même ;
 *   · *« seul le DERNIER en-tête peut être non daté »* — **angle mort** : le
 *     dernier le reste jusqu'au lot suivant, donc une section fusionnée garde son
 *     « PR à venir » aussi longtemps que personne n'écrit après elle. C'est
 *     exactement comment les 31 sont nés.
 *
 * Le compte, lui, n'a pas d'angle mort : **écrire la section du lot N+1 oblige à
 * dater celle du lot N.** La contrainte tombe au moment où l'information existe.
 */

/** L'en-tête d'une section de lot : un `# titre (#123)` ou `# titre (PR à venir)`. */
const EN_TETE = /^# (.*?) \((#\d+|PR à venir)\)\s*$/gm;

export type SectionDeLot = {
  readonly titre: string;
  /** Le numéro de PR, ou `null` quand la section dit encore « PR à venir ». */
  readonly pr: number | null;
};

/**
 * Les en-têtes de lot d'un document, dans l'ordre du fichier.
 *
 * Ne ramasse que les titres de **niveau 1** qui portent une parenthèse de
 * numéro : les autres `#` du document (chapitres, exemples de code commentés)
 * n'en portent pas. *On vise un usage, jamais une orthographe.*
 */
export function sectionsDeLot(markdown: string): SectionDeLot[] {
  return [...markdown.matchAll(EN_TETE)].map(([, titre, marque]) => ({
    titre,
    pr: marque === "PR à venir" ? null : Number(marque.slice(1)),
  }));
}

/** Les titres des sections encore non datées. */
export function sectionsNonDatees(markdown: string): string[] {
  return sectionsDeLot(markdown)
    .filter((s) => s.pr === null)
    .map((s) => s.titre);
}

/**
 * La dette héritée de R49.1 : les en-têtes qu'on **ne pouvait pas** dater sur
 * preuve, avec leur raison.
 *
 * Même forme que le recensement d'A224 lot 5 : la raison est **obligatoire**, la
 * fiche exige qu'elle dépasse vingt caractères, et **un titre disparu la fait
 * rougir** — *une exception qui survit à son objet devient un mensonge.*
 *
 * ⚠️ **Cette liste ne peut que RÉTRÉCIR.** Chaque entrée se solde en ouvrant la
 * PR et en confrontant son diff à la section ; aucune ne se solde par un
 * raisonnement. *Un numéro faux est pire qu'un numéro absent : il a l'air d'une
 * preuve.*
 */
export const NON_DATEES_HERITEES: Record<string, string> = {
  "Le colis devient UN objet — la carte qui fusionne le poids et la taille":
    "Le seul en-tête sans identifiant R : rien dans le titre ne permet de le rattacher à une PR, il faut le reconnaître à son diff.",
  "R41.13 ② — La clé de déduplication était aléatoire":
    "`R41.13` est cité par QUATRE PR et les messages de commit ne portent pas les ①②③ : seul le diff distingue les quatre sections.",
  "R41.13 ⑤⑥ — Les clés d'idempotence, et celle qu'il ne faut PAS poser":
    "Même famille que ci-dessus : `R41.13` est cité par quatre PR, et les repères ⑤⑥ n'apparaissent dans aucun message de commit.",
  "R41.13 ③ — Où est l'argent, de bout en bout":
    "Même famille, et pire : DEUX sections portent `R41.13 ③`, l'une pour la règle et l'autre pour son affichage.",
  "R41.13 ① — Un événement Stripe n'est traité qu'une fois":
    "Même famille que les trois autres `R41.13` : quatre PR candidates, aucun repère dans les messages.",
  "R41.13 ③ (affichage) — L'axe B arrive à l'écran":
    "La seconde section portant `R41.13 ③` : la distinguer de sa jumelle demande de lire les deux diffs.",
  "A229 — Deux réglages déclarés « réglables en ligne » étaient inéditables":
    "Identifiant d'architecture et non de retour : il ne figure pas dans la liste des PR citant un `R`, il faut le chercher par son contenu.",
  "R41.2 — Le bloc des familles nomme le Voyageur":
    "L'identifiant n'apparaît tel quel dans aucun sujet de commit de la fenêtre lue : à retrouver par le fichier qu'il modifie.",
  "R41.16 ② — La vérification différée : lire ce qui ATTEND, pas seulement ce qui bloque":
    "`R41.16` est cité par DEUX PR consécutives (#691 et #692) et les ②③ n'y figurent pas : l'ordre est une hypothèse, pas une preuve.",
  "R41.16 ③ — L'authentification forte est décidée, plus subie":
    "La seconde des deux PR `R41.16` : la rattacher sans ouvrir les diffs reviendrait à parier sur l'ordre chronologique.",
  "R41.8 ① — Le temps qu'il reste, calculé juste":
    "`R41.8` est cité par TROIS PR (#693, #697, #698) et aucune ne nomme son numéro de volet.",
  "R41.8 ② — L'écran d'attente : un temps qui coule, et une action qu'on n'a pas mise":
    "Deuxième des trois `R41.8` : même raison, l'ordre des volets n'est pas celui des PR par construction.",
  "R41.8 ③ — Le natif avait déjà son décompte, et j'avais créé un écart":
    "Troisième des trois `R41.8`, et la plus trompeuse : son titre dit qu'elle CORRIGE un écart, donc elle peut suivre une PR qui n'est pas la sienne.",
  "R41.12 ① — Un Voyageur est prêt quand il peut être PAYÉ":
    "`R41.12` est cité par TROIS PR (#694, #696, #699) sans repère de volet dans les sujets.",
  "R41.12 ③ — L'enrôlement ne quitte pas l'app : déjà fait, désormais GARDÉ":
    "Autre volet de `R41.12`, et son titre dit « déjà fait » : la section peut décrire un GARDE posé par une PR ultérieure à celle du code.",
};

/**
 * Les sections non datées qui ne sont PAS couvertes par la dette héritée.
 *
 * Au plus **une** est tolérée : celle du lot en vol.
 */
export function nonDateesInattendues(markdown: string): string[] {
  return sectionsNonDatees(markdown).filter((titre) => !(titre in NON_DATEES_HERITEES));
}

/** Le nombre d'en-têtes non datés tolérés hors dette héritée : le lot en vol. */
export const EN_VOL_TOLERE = 1;
