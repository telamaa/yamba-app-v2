/**
 * gabarit-de-reglages.ts — les mesures d'une liste de réglages (D149)
 * ===================================================================
 * **PUR** (zéro import) : le harnais d'A223 le charge, et c'est lui qui compte à
 * notre place. Même forme que `back-affordance.ts` (D105) et
 * `largeur-de-page.ts` (D110) — *un littéral qui vit dans un composant ne
 * protège que ce composant.*
 *
 * ── CE QUE LA CAPTURE DE RÉFÉRENCE ENSEIGNE ─────────────────────────────────
 * Les Réglages d'iOS, et les listes Material, partagent une grammaire :
 *  · des **blocs** arrondis séparés par une respiration franche ;
 *  · dans un bloc, des rangées d'une **seule ligne** — libellé à gauche, valeur
 *    ou contrôle à droite ;
 *  · des **séparateurs en retrait**, qui démarrent APRÈS l'icône et non au bord.
 *
 * Ce dernier point est le plus souvent raté, et c'est lui qui fait qu'une liste
 * « ressemble » au système ou non : un séparateur pleine largeur découpe le
 * bloc en tranches, un séparateur en retrait le laisse lire comme un tout dont
 * les lignes se suivent.
 */

/**
 * La hauteur d'une rangée. **44 et non 48** : c'est la cible d'Apple, et
 * `CIBLE_TACTILE_MINIMALE` (48, Material) la contient déjà — une rangée fait
 * donc 48 de haut en pratique, padding compris, sans qu'on ait à choisir entre
 * les deux doctrines.
 */
export const HAUTEUR_DE_RANGEE = 44;

/** Le côté du carré de l'icône. 29 pt est la mesure d'Apple dans ses Réglages. */
export const COTE_DE_LICONE = 29;

/** L'écart entre l'icône et le libellé. */
export const ECART_ICONE_LIBELLE = 12;

/** Le rayon d'un bloc. 12 : le même que les cartes de trajet, pour une seule langue de formes. */
export const RAYON_DE_BLOC = 12;

/**
 * Le retrait d'un séparateur : il démarre après l'icône ET son écart.
 *
 * Calculé plutôt qu'écrit : si l'icône change de taille un jour, le séparateur
 * suit. *Un nombre dérivé ne dérive pas de celui dont il dépend.*
 */
export const RETRAIT_DE_SEPARATEUR = COTE_DE_LICONE + ECART_ICONE_LIBELLE;

/** L'espace ENTRE deux blocs. Franc : c'est lui qui dit « autre sujet ». */
export const ESPACE_ENTRE_BLOCS = 24;

/**
 * Le cote de la photo, en tete de page.
 * ---------------------------------------
 * 60 pt : la carte de compte est plus HAUTE qu'une rangee, parce qu'elle porte
 * deux lignes de texte. Elle est donc la seule du gabarit a ne pas se mesurer
 * depuis `HAUTEUR_DE_RANGEE` — et c'est voulu : ce n'est pas une rangee, c'est
 * l'identite. *Une exception nommee vaut mieux qu'une regle qu'on plie.*
 */
export const COTE_DE_LA_PHOTO = 60;

/**
 * Faut-il un séparateur sous cette rangée ?
 *
 * **La dernière d'un bloc n'en porte pas** — sinon une ligne flotte au-dessus du
 * bord arrondi, et c'est le détail qui trahit une liste dessinée à la main.
 */
export function porteUnSeparateur(index: number, total: number): boolean {
  return index < total - 1;
}

/**
 * Une rangée est-elle correctement formée ? Une rangée de réglage dit **une**
 * chose à droite : une valeur, un contrôle, ou rien — jamais deux.
 *
 * *Une rangée qui porte à la fois une valeur et un interrupteur demande au
 * lecteur de deviner lequel des deux répond au toucher.*
 */
export function rangeeValide(droite: { valeur?: string; controle?: boolean }): boolean {
  const n = (droite.valeur !== undefined ? 1 : 0) + (droite.controle ? 1 : 0);
  return n <= 1;
}
