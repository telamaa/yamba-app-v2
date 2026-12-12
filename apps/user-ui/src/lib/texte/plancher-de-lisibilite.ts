/**
 * plancher-de-lisibilite.ts — la plus petite taille de texte du site (R33.8, D298)
 * ==================================================================================
 * **Pur, zéro import** : frontière A224.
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
export function taillesSousLePlancher(source: string): number[] {
  return [...source.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)]
    .map((m) => Number(m[1]))
    .filter((px) => tailleInterdite(px));
}
