/**
 * couleurs.ts — le contraste se CALCULE, il ne se cite pas (D208)
 * ================================================================
 * **POURQUOI CE MODULE EXISTE.** Trois lots ont cité un rapport de contraste
 * dans un commentaire : D203 (« `#FFFFFF` sur `#FF9900` donne 2,14 : 1 »),
 * D178 2b, D109. Un nombre écrit dans une phrase ne rougit jamais — il se
 * périme le jour où quelqu'un change la teinte au-dessus de lui. Mesuré le
 * 05/12 : le blanc sur mangue avait **survécu** dans le kit d'envoi, et les
 * deux rouges de refus échouaient sur le thème sombre depuis toujours.
 *
 * *Un seuil d'accessibilité cité dans un commentaire se périme ; un seuil
 * calculé rougit.*
 *
 * ── PUR, ZÉRO IMPORT ────────────────────────────────────────────────────────
 * Le harnais `node` d'A223 doit pouvoir l'éprouver, et `constants/theme.ts`
 * tire `react-native` et `@/global.css`. Les valeurs de marque y sont donc
 * RECOPIÉES, et une fiche les confronte à l'original — le motif de
 * `gabarit-de-page.ts` (D201) et de `search-filters.ts` (D102).
 *
 * ── LA FORMULE ──────────────────────────────────────────────────────────────
 * WCAG 2.1, §1.4.3. La luminance relative linéarise chaque canal sRGB
 * (seuil 0,04045, exposant 2,4), puis le rapport vaut (L_clair + 0,05) /
 * (L_sombre + 0,05). Le 0,05 modélise la lumière ambiante réfléchie par
 * l'écran : sans lui, deux noirs purs auraient un rapport infini.
 */

/** Le rapport minimal d'un TEXTE normal sur son fond (WCAG 2.1 AA, §1.4.3). */
export const SEUIL_AA_TEXTE = 4.5;

/**
 * Le rapport minimal d'un GRAND texte, et d'un composant d'interface
 * (§1.4.11) : une icône porteuse de sens, la bordure d'un champ actif.
 */
export const SEUIL_AA_GRAND = 3;

/** Recopié de `Brand.mango`. La surface de marque, claire dans les DEUX thèmes. */
export const MANGUE = '#FF9900';

/** Recopié de `Brand.teal`. La seconde couleur de la charte. */
export const TEAL = '#0F766E';

/** Recopié de `Brand.encreSurMangue`. L'encre de cette surface, et la seule. */
export const ENCRE_SUR_MANGUE = '#1A1A1A';

/**
 * Recopié de `Brand.mangoDark`. **Le mangue assombri, pour une petite icône
 * posée sur un fond CLAIR.**
 *
 * Il existait déjà — côté SITE (`MANGO.profond`), et son commentaire disait
 * pourquoi : « le mangue au repos manque de contraste » sur blanc. Mesuré :
 * `#FF9900` rend **2,14:1** sur blanc, `#CC7A00` rend **3,31:1**, au-dessus du
 * seuil de 3:1 d'un composant d'interface.
 *
 * *Quand on corrige une classe de défaut, la première question n'est pas
 * « comment » mais « où est-ce déjà corrigé ? »* (A224 lot 4) — la barre native
 * a passé une semaine avec une encre invisible pendant que le site servait la
 * bonne valeur.
 */
export const MANGUE_SOMBRE = '#CC7A00';

/**
 * **LE MANGUE DE LA SÉLECTION DE LA BARRE D'ONGLETS, sur fond CLAIR** (R28,
 * D285).
 *
 * Mesuré : `#804D00` rend **7,05:1** sur blanc et **6,20:1** sur l'élément.
 *
 * ── TROIS CONTRAINTES, ET C'EST LA TROISIÈME QUI A TRANCHÉ ──────────────────
 * ① le seuil du **TEXTE** (4,5:1), parce qu'un libellé de 10 pt est du texte et
 *    non un composant — c'est ce qui avait fait écarter le mangue en D109 bis
 *    (`MANGUE_SOMBRE` ne rend que 3,31:1 sur blanc) ;
 * ② le seuil d'un **composant** (3:1) pour l'icône, qui partage le jeton ;
 * ③ **la HIÉRARCHIE** : le libellé actif doit être PLUS lisible que l'icône au
 *    REPOS (5,94:1 sur blanc), *sinon la destination où l'on se trouve se lit
 *    moins bien que celles où l'on ne se trouve pas.*
 *
 * **Mon premier jet prenait `#995C00`** — le mangue le plus clair qui passe ①
 * (5,40:1) — et **une fiche existante l'a refusé** : 5,40 < 5,94, la hiérarchie
 * s'inversait. *Le seuil le plus exigeant n'est pas toujours celui qu'on avait
 * en tête* : ici ce n'est ni 4,5 ni 3, c'est un contraste VOISIN qu'il faut
 * battre. `#8C5500` (6,15:1) passerait de 0,21 — on prend `#804D00`, qui laisse
 * une marge.
 *
 * ── POURQUOI UN SEUL JETON POUR L'ICÔNE **ET** LE LIBELLÉ ───────────────────
 * Le retour de recette du 11/12 était : *« les icônes changent de couleur
 * lorsqu'elles sont actives, changer également la couleur des libellés »*. On
 * pouvait teinter le libellé avec un mangue plus sombre que celui de l'icône —
 * et obtenir **deux mangues différents à deux millimètres d'écart**. *Une barre
 * qui teinte sa sélection avec deux couleurs n'a pas une sélection, elle en a
 * deux.*
 *
 * Le jeton est donc UNIQUE, et c'est **la contrainte la plus exigeante des
 * trois qui le choisit**. L'icône y gagne au passage (7,05:1 là où elle tenait
 * 3,31:1) — *quand deux usages partagent une couleur, on la calcule sur le plus
 * strict, jamais sur la moyenne.*
 */
/**
 * ⛔ **R77.19 — LE MANGUE ÉCLAIRCI, QUI VIVAIT EN DÉCIMAL.**
 *
 * `rgba(255,184,77,0.6)` était écrit à la main dans `search-calendar.tsx` :
 * c'est #FFB84D, le mangue éclairci pour rester lisible sur un fond sombre —
 * **le même que `MANGO.surSombre` du site**, et rien ne reliait les deux.
 *
 * *Une couleur recopiée sous une autre notation échappe à tous les balayages
 * qui cherchent la première* — c'est exactement pour cela que le recensement
 * des teintes ne l'avait jamais vue.
 */
export const MANGUE_SUR_SOMBRE = '#FFB84D';

export const MANGUE_SELECTION = '#804D00';

/**
 * **LES DEUX ENCRES QUI REPOSENT SUR LE FOND DE LA BARRE D'ONGLETS.**
 *
 * Elles vivaient en dur dans `barre-native.ts` (D147, D109 bis), ce qui les
 * rendait invisibles à tout balayage de couleurs — et D249 a dû en ajouter une
 * troisième au même endroit. *Une couleur qui n'a pas de nom ne peut pas être
 * comparée, donc elle ne peut pas être fausse : elle peut seulement se
 * remarquer sur une capture.*
 *
 * Les rapports, calculés par les fiches et non cités ici de mémoire — **remesurés
 * le 15/12 contre le fond RÉEL de la barre**, qui est désormais FIXÉ sur l'aplat
 * de la page (R45.1 / D335) et non plus le gris de chrome translucide d'iOS :
 *  · repos : **5,94:1** sur `#ffffff`, **8,06:1** sur `#000000` (c'était 6,53:1
 *    sur `#1C1C1E`, et ce fond n'existe plus) ;
 *  · libellé actif : **7,05:1** et **9,81:1** — c'est du TEXTE (seuil 4,5:1).
 *
 * *Un rapport de contraste porte le fond contre lequel il a été calculé, ou il ne
 * veut rien dire* — et celui-ci vient de changer.
 */
export const ICONE_BARRE_AU_REPOS = { clair: '#60646C', sombre: '#9BA1A8' } as const;

/**
 * L'encre du libellé de l'onglet actif, posée sur le même fond.
 *
 * **R28 / D285 — ELLE EST MANGUE, et elle ne l'était pas.** Elle valait
 * `#111111` / `#FFFFFF` : le libellé actif changeait bien (le repos est gris),
 * mais *un noir un peu plus noir ne se lit pas comme une sélection* — vu à
 * l'écran. Les deux valeurs passent le seuil du TEXTE : 5,40:1 et 7,95:1 sur le
 * fond de barre, et une fiche les mesure.
 */
export const LIBELLE_BARRE_ACTIF = { clair: MANGUE_SELECTION, sombre: MANGUE } as const;

/** Recopiés de `Colors.light` / `Colors.dark` — les quatre fonds à éprouver. */
export const FONDS = {
  clair: { page: '#ffffff', element: '#F0F0F3' },
  sombre: { page: '#000000', element: '#212225' },
} as const;

/**
 * Le rouge d'un refus, PAR THÈME.
 *
 * Recopiés du ton `alerte` de `ton-du-statut.ts`, qui avait déjà tranché la
 * question pour les pastilles d'état. *On ne choisit pas une couleur quand le
 * dépôt en a déjà arbitré une pour le même sens.*
 */
export const REFUS = { clair: '#B91C1C', sombre: '#FCA5A5' } as const;

function canal(octet: number): number {
  const v = octet / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

/**
 * La luminance relative d'une couleur sRGB notée `#rrggbb`.
 *
 * Refuse toute autre notation plutôt que de rendre un nombre faux : un
 * `rgba(…)` passé ici donnerait `NaN`, et **toute comparaison avec `NaN` est
 * fausse**, donc un seuil le laisserait passer en silence (A224 lot 3).
 */
export function luminanceRelative(hex: string): number {
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) {
    throw new Error(`luminanceRelative : « ${hex} » n'est pas un #rrggbb.`);
  }
  const n = Number.parseInt(hex.slice(1), 16);
  return (
    0.2126 * canal((n >> 16) & 0xff) +
    0.7152 * canal((n >> 8) & 0xff) +
    0.0722 * canal(n & 0xff)
  );
}

/**
 * La même couleur, avec une opacité — en `rgba(…)`, la seule notation que
 * React Native accepte pour un canal alpha sur toutes les plateformes.
 *
 * **Existe pour tuer une littérale.** `barre-native.ts` portait
 * `'rgba(255,153,0,0.20)'` écrit à la main : un quatrième exemplaire du mangue,
 * que rien ne reliait au jeton et qu'aucune fiche ne pouvait confronter à lui.
 * *Une couleur recopiée sous une autre notation échappe à tous les balayages
 * qui cherchent la première.*
 */
export function avecOpacite(hex: string, opacite: number): string {
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) {
    throw new Error(`avecOpacite : « ${hex} » n'est pas un #rrggbb.`);
  }
  if (!(opacite >= 0 && opacite <= 1)) {
    throw new Error(`avecOpacite : l'opacité « ${opacite} » sort de [0, 1].`);
  }
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 0xff},${(n >> 8) & 0xff},${n & 0xff},${opacite})`;
}

/** Le rapport de contraste entre deux couleurs, de 1 (identiques) à 21. */
export function contraste(a: string, b: string): number {
  const la = luminanceRelative(a);
  const lb = luminanceRelative(b);
  const haut = Math.max(la, lb);
  const bas = Math.min(la, lb);
  return (haut + 0.05) / (bas + 0.05);
}

/** Ce texte est-il lisible sur ce fond, au sens d'AA ? */
export function lisible(encre: string, fond: string, seuil: number = SEUIL_AA_TEXTE): boolean {
  return contraste(encre, fond) >= seuil;
}
