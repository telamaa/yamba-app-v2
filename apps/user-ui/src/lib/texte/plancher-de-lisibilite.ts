/**
 * plancher-de-lisibilite.ts — la plus petite taille de texte du site (R33.8, D298)
 * ==================================================================================
 * **Pur, un seul import — son jumeau `echelle-des-tailles`** : frontière A224
 * (aucune infrastructure).
 *
 * ── R40.2 / D313 — LA RÈGLE LIT L'ÉCHELLE, PLUS DES LITTÉRAUX ───────────────
 * Ce module cherchait `text-[Npx]`. Depuis que les 809 littéraux du site sont
 * devenus des **jetons nommés** (`text-corps`, `text-puce`…), un balayage qui ne
 * connaît que le littéral ne voit **plus rien** : les six fiches du plancher ont
 * rougi d'un coup, pour une adoption et non pour un défaut.
 *
 * *Une garde qui ne comprend qu'une écriture punit celui qui adopte l'autre* —
 * c'est la leçon payée par la fiche de D127, ici à l'échelle du dépôt. La lecture
 * résout donc **les trois formes** : le littéral, le pas de Tailwind, le rôle
 * nommé.
 *
 * ── POURQUOI CE FICHIER EXISTE ALORS QUE LA RÈGLE EXISTAIT DÉJÀ ──────────────
 * `PLANCHER_DE_TEXTE_PX = 12` vivait dans `lib/accueil/regles-de-l-accueil.ts`
 * depuis D289, **avec sa fiche** — et cette fiche balayait
 * `components/accueil-v2/` et **rien d'autre**. Mesuré le 12/12 : **513
 * littéraux `text-[Npx]` sous 12 px dans 170 fichiers**, dont une à **8 px**.
 *
 * C'est **D110 mot pour mot** : *une source de vérité que l'on n'importe pas est
 * un commentaire.* Le plancher a donc un domicile **neutre** — un module nommé
 * d'après la règle, pas d'après l'écran qui l'a découverte — et
 * `regles-de-l-accueil.ts` le ré-exporte pour ses appelants : *un déménagement
 * qui casse ses appelants est un déménagement qu'on repousse* (D238).
 *
 * ── CE QUE LE PLANCHER RÉGIT, ET CE QU'IL NE RÉGIT PAS ──────────────────────
 * Il vaut pour **tout texte que l'on doit LIRE**. Il ne prétend pas régir une
 * pastille d'état ou un indice numéroté, qui ne portent pas de phrase (D289).
 *
 * **Mais une exception au plancher n'est pas une dispense de lisibilité** : la
 * pastille « BETA » du logo était à **8 px** sur téléphone, ce qui n'est une
 * taille pour rien. Les exceptions ont donc leur propre plancher, et il est
 * écrit ici.
 */

import { MOTIF_DE_TAILLE, pixelsDe } from "@/lib/texte/echelle-des-tailles";

/**
 * **La plus petite taille d'un texte que l'on doit lire.** 12 px, c'est-à-dire
 * `text-xs` de Tailwind : *une valeur arbitraire remplacée par une autre valeur
 * arbitraire ne corrige que le nombre.*
 */
export const PLANCHER_DE_TEXTE_PX = 12;

/**
 * **Le plancher des EXCEPTIONS** — ce qui ne porte pas de phrase (une pastille
 * d'état, un indice) peut descendre sous le plancher, jamais sous celui-ci.
 *
 * 10 px est la taille que la pastille « BETA » portait déjà sur grand écran :
 * on ne choisit pas un nombre, on reprend celui qui était jugé acceptable là où
 * quelqu'un l'avait regardé.
 */
export const PLANCHER_DES_PASTILLES_PX = 10;

/** La classe de la maison qui vaut exactement le plancher. */
export const CLASSE_DU_PLANCHER = "text-xs";

/** Une taille en dur est-elle interdite pour un texte à lire ? */
export function tailleInterdite(px: number): boolean {
  return px < PLANCHER_DE_TEXTE_PX;
}

/** Et pour une pastille, qui ne porte pas de phrase ? */
export function tailleInterditeMemePourUnePastille(px: number): boolean {
  return px < PLANCHER_DES_PASTILLES_PX;
}

/**
 * **Les tailles sous le plancher qu'un source déclare**, lues dans son texte.
 *
 * Exportée pour que la fiche de recensement et les futurs lots emploient la
 * **même** lecture : *deux balayages d'une même règle finissent par compter deux
 * choses différentes.*
 */
/**
 * **LA FORME D'UNE PUCE — et c'est le critère de D299, qui entre ici (R38, D301).**
 *
 * D289 distingue le texte qu'on LIT de la pastille qui ne porte pas de phrase.
 * Appliquer cette distinction au jugement, littéral par littéral, ce sont autant
 * d'occasions de se tromper ; elle se lit donc **dans la forme CSS** :
 *
 *   · un **fond** (`bg-…`) ;
 *   · une **géométrie fixe** (`h-[18px]`, `min-w-[…]`) — la forme d'un badge ;
 *   · une classe **conditionnelle** (`${…}`), dont le fond change avec l'état.
 *
 * Il a été écrit pour la page de recherche et a servi tel quel pour la fiche de
 * trajet et dix autres surfaces : *un critère qui ne sert qu'une fois est un
 * jugement déguisé en règle.* Il vit donc **au même endroit que le plancher**, et
 * ses deux fiches l'importent au lieu de le recopier — *deux copies d'un critère
 * finissent par classer deux choses différentes.*
 *
 * ── SES ANGLES MORTS, NOMMÉS ────────────────────────────────────────────────
 * Un **indice nu** (« +2 », « 01 ») n'a ni fond ni géométrie : le critère le
 * classe « à lire » et le remonte à 12 px. C'est **assumé** — *un indice à 12 px
 * ne coûte rien ; une exception de plus coûte une ligne à maintenir, pour
 * toujours.*
 */
/**
 * **R38.5 / D304 — LA TROISIÈME FORME DIT « FOND », ET ELLE ACCEPTAIT N'IMPORTE
 * QUELLE CLASSE CONDITIONNELLE.**
 *
 * Elle était écrite `classes.includes("${")`, ce qui attrape aussi une condition
 * ne changeant qu'une **couleur de texte** — c'est ainsi que l'**horodatage d'un
 * message** était classé « pastille » à 10,5 px, et le **libellé d'étape** de
 * `StatusStepper` à 10 px. La condition doit donc porter un **fond**.
 *
 * **Mesuré avant de changer** : sur les 136 littéraux du site, **3 verdicts
 * changent, tous « pastille → à lire »**. *Un resserrement ne peut qu'exiger PLUS
 * de lisibilité : c'est le seul sens dans lequel un critère se corrige sans
 * risque de faux positif* — à l'inverse de l'élargissement écrit, mesuré et jeté
 * en D303 (20 désaccords, dont des textes à lire et une exception dissoute).
 *
 * **Et la signature prend le LITTÉRAL, pas la seule liste de classes** : oublier
 * la condition redeviendrait l'ancien comportement, en silence. Ici c'est une
 * erreur de compilation, vue par `TypeScript (fiches de test)` — *ce qu'un
 * contrôle requis peut attraper, il doit l'attraper* (D126).
 */
export function estUnePastille(litteral: { classes: string; condition?: string }): boolean {
  const { classes, condition = "" } = litteral;
  return (
    /\bbg-/.test(classes) ||
    classes.includes("h-[18px]") ||
    classes.includes("min-w-[") ||
    (classes.includes("${") && /\bbg-/.test(condition))
  );
}

/**
 * **Les littéraux sous le plancher d'un source, AVEC leur liste de classes.**
 *
 * Exportée pour que les fiches puissent classer sans recopier le découpage :
 * remonter au guillemet ouvrant est la partie fragile, et elle n'a qu'un
 * domicile.
 */
export function litterauxSousLePlancher(
  source: string
): { px: number; classes: string; condition: string }[] {
  const trouves: { px: number; classes: string; condition: string }[] = [];
  for (const m of source.matchAll(MOTIF_DE_TAILLE())) {
    const px = pixelsDe(m);
    if (!tailleInterdite(px)) continue;
    const i = m.index ?? 0;
    const deb = Math.max(
      source.lastIndexOf('"', i),
      source.lastIndexOf("`", i),
      source.lastIndexOf("'", i)
    );
    const apres = i + m[0].length;
    const fins = [source.indexOf('"', apres), source.indexOf("`", apres), source.indexOf("'", apres)]
      .filter((x) => x > 0);
    const fin = fins.length > 0 ? Math.min(...fins) : apres;
    // **LA CONDITION, c'est-à-dire ce qui suit le `${`** — D304 en a besoin pour
    // savoir si c'est un FOND qui change avec l'état, ou seulement une couleur
    // de texte. Bornée à 400 caractères : au-delà, ce n'est plus la condition de
    // ce littéral, c'est le reste du fichier.
    const ouvre = source.indexOf("${", i);
    const condition =
      ouvre >= 0 && ouvre < fin + 4
        ? source.slice(ouvre, ouvre + 400).replace(/\s+/g, " ")
        : "";
    trouves.push({
      px,
      classes: source.slice(deb + 1, fin).replace(/\s+/g, " ").trim(),
      condition,
    });
  }
  return trouves;
}

export function taillesSousLePlancher(source: string): number[] {
  return [...source.matchAll(MOTIF_DE_TAILLE())]
    .map((m) => pixelsDe(m))
    .filter((px) => tailleInterdite(px));
}

/**
 * **R38.4 / D303 — L'INTERACTIVITÉ L'EMPORTE SUR LA FORME.**
 *
 * `estUnePastille` lit une FORME : un fond, une géométrie, une classe
 * conditionnelle. Cette forme ne dit rien de ce que le texte DEMANDE au membre.
 *
 * Mesuré le 12/12 : **six libellés de `<button>` étaient gardés à 11 px par leur
 * `bg-`** — « Ajouter une photo » sur quatre tuiles de dépôt, les trois choix de
 * thème, l'alerte e-mail d'une route sauvegardée. *Une pastille RAPPORTE un
 * état ; un bouton DEMANDE une décision — seul le second a besoin d'être lu.*
 *
 * Quatre d'entre eux vivaient dans les deux tunnels **déclarés faits la veille**
 * (D302) : la fiche de surface les acceptait parce qu'elle ne posait qu'une
 * question de forme. *Une garde qui ne demande qu'une chose ne protège que
 * celle-là.*
 *
 * ── CE QUE LA LECTURE FAIT, ET CE QU'ELLE REFUSE DE FAIRE ───────────────────
 * Elle remonte à la **balise ouvrante** qui porte le littéral et n'en sort pas.
 * Elle exige d'y trouver une `className` — sans quoi un générique TypeScript
 * (`Record<Cle, string>`) fait office de balise et le relevé devient faux : *le
 * premier jet de ce détecteur a classé une concaténation de classes comme un
 * bouton, parce qu'un `<` ne commence pas toujours une balise.*
 */
const MARQUES_DU_GESTE = ["onClick", "aria-pressed", 'role="button"'] as const;

export function estUnLibelleQuOnPresse(source: string, index: number): boolean {
  let debut = source.lastIndexOf("<", index);
  while (debut > 0 && !/[A-Za-z]/.test(source[debut + 1] ?? "")) {
    debut = source.lastIndexOf("<", debut - 1);
  }
  if (debut < 0) return false;
  const brut = source.slice(debut, index + 600);
  const coupe = brut.indexOf(">");
  const balise = coupe > 0 ? brut.slice(0, coupe) : brut;
  // Sans `className`, ce n'est pas la balise du littéral : c'est un générique.
  if (!balise.includes("className")) return false;
  const nom = balise.replace("<", "").split(/[\s>]/)[0];
  return (
    nom === "button" ||
    nom === "a" ||
    MARQUES_DU_GESTE.some((marque) => balise.includes(marque))
  );
}

/** Les libellés qu'on PRESSE et qui sont pourtant sous le plancher. */
export function libellesQuOnPresseSousLePlancher(
  source: string
): { px: number; classes: string }[] {
  const fautifs: { px: number; classes: string }[] = [];
  for (const m of source.matchAll(MOTIF_DE_TAILLE())) {
    const px = pixelsDe(m);
    if (!tailleInterdite(px)) continue;
    if (!estUnLibelleQuOnPresse(source, m.index ?? 0)) continue;
    fautifs.push({ px, classes: "" });
  }
  return fautifs;
}
