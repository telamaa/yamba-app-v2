/**
 * Jetons de thème du client mobile — même système que le web (mangue + teal,
 * clair/sombre). Les couleurs de marque sont celles du design system
 * (`apps/user-ui`) : mangue #FF9900, teal #0F766E.
 */

import '@/global.css';

import { Platform } from 'react-native';

import { reserveBasse } from '@/lib/barre-native';
import { COIFFE, GOUTTIERE, LARGEUR_DE_LECTURE, PIED } from '@/lib/gabarit-de-page';

export const Brand = {
  mango: '#FF9900',
  /** Mangue assombrie pour l'état actif sur fond clair — la valeur de la
   *  barre mobile du web (`DashboardMobileNav`, #CC7A00) : le #FF9900 pur
   *  manque de contraste sur blanc. */
  mangoDark: '#CC7A00',
  teal: '#0F766E',
  /**
   * ⛔ **LE TEAL DE LA CARTE DOMINANTE N'EST PAS CELUI DE LA MARQUE** (R77.20)
   * **— ET PAS NON PLUS CELUI DE LA SPÉCIFICATION** (R77.36).
   *
   * `teal` (#0F766E) est la couleur d'ACCENT : liens, éléments actifs, texte
   * teal sur fond clair. *Une couleur lisible en petit sur du blanc n'est pas
   * une couleur sur laquelle écrire en blanc* — un accent et un aplat n'ont
   * pas le même travail.
   *
   * ── ⛔ ET LA SPÉCIFICATION CONTREDIT SES PROPRES MAQUETTES ────────────────
   * §5 chiffre *« dégradé teal profond (#0D3935 → #0B5149 → #11655B) »*. J'ai
   * repris la valeur médiane, et la recette a dit : *« la couleur du bloc À
   * recevoir ne correspond pas. »*
   *
   * **Relevé de pixels sur les trois maquettes**, ligne du milieu de la barre :
   * `#102F33` à gauche → `#104144` à droite, milieu **`#10383C`**. Les valeurs
   * écrites sont plus **claires** et plus **vertes** que celles livrées.
   *
   * > **Entre un document et l'image qu'il décrit, c'est l'image qui a été
   * > regardée.** Le texte d'une spécification est une intention ; le pixel
   * > d'une maquette est la décision.
   *
   * ⚠️ **C'est un APLAT, pas le dégradé.** `expo-linear-gradient` n'est pas
   * dans le paquet, et *on n'ajoute pas une dépendance pour une nuance* : on
   * prend le milieu MESURÉ des deux extrémités, et le dégradé reste une dette
   * nommée (R77.21) — dont les bornes réelles sont désormais écrites ici.
   */
  tealProfond: '#10383C',
  /**
   * D178 lot 2b — **l'encre sur un fond MANGUE**, et elle ne suit pas le thème.
   *
   * La mangue est une surface claire en thème clair comme en sombre : un libellé
   * qui prendrait `theme.text` deviendrait blanc sur orange au passage en
   * sombre. L'encre appartient donc à la MARQUE, pas à l'apparence.
   *
   * Ce jeton existe parce que la valeur était déjà écrite en dur dans
   * `versements.tsx` (`'#1A1A1A'`) et que l'écran Profil en aurait fait une
   * deuxième copie. *Deux copies d'une couleur divergent, et la seconde se
   * remarque sur une capture six mois plus tard.*
   */
  encreSurMangue: '#1A1A1A',
  /**
   * R77 — **l'encre sur un fond TEAL**, et c'est la même raison, un cran plus
   * loin : la carte de synthèse de « Mes versements » est un aplat teal profond
   * dans les DEUX thèmes. Un libellé qui prendrait `theme.text` deviendrait noir
   * sur teal en thème clair.
   *
   * Le jeton naît avant la deuxième copie, cette fois : le commentaire
   * d'`encreSurMangue` dit qu'il a été créé parce que la valeur était déjà
   * écrite en dur et qu'une seconde copie arrivait. *On ne refait pas le même
   * trajet en sachant où il mène.*
   */
  encreSurTeal: '#FFFFFF',
} as const;

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
    // Teinte d'accent (liens, éléments actifs) : teal lisible sur fond clair…
    tint: Brand.teal,
    /**
     * **D208 — LE ROUGE D'UN REFUS SUIT LE THÈME, comme `tint`.**
     *
     * Il était `#DC2626` dans dix-sept écrans : **4,35 : 1** sur le fond
     * sombre et **4,25** sur un fond d'élément clair — il échouait des DEUX
     * côtés, et la norme AA demande 4,5. Il avait été choisi pour du texte
     * sur blanc pur, où il passe (4,83), et personne ne l'avait rejoué
     * ailleurs.
     *
     * La valeur n'est pas choisie ici : c'est celle que `ton-du-statut.ts`
     * avait déjà arbitrée pour le ton `alerte`. *Quand on corrige une classe
     * de défaut, la première question est « où est-ce déjà corrigé ? »*
     */
    refus: '#B91C1C',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
    // …et teal éclairci sur fond sombre (le #0F766E y est illisible).
    tint: '#2DD4BF',
    /** …et le rouge éclairci sur fond sombre, pour la même raison (D208). */
    refus: '#FCA5A5',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

/**
 * LA BARRE N'EST PLUS DESSINÉE (D143 lot 2) — donc elle n'a plus de géométrie ici.
 *
 * `TabBar` (hauteur, écart) et `BottomTabInset` ont disparu avec elle. Le second
 * réservait **~102 pt** en bas de cinq écrans pour qu'une pilule flottante ne masque
 * pas la dernière carte ; la barre du système, elle, **pose ses propres marges de
 * contenu**, et ce que les écrans réservaient en plus était du **vide en double**.
 * *Quand on rend un travail au système, il faut aussi lui rendre ce qu'on faisait
 * POUR le faire* — sinon la compensation d'un problème disparu devient le problème.
 */
/**
 * Ce qu'un contenu défilant réserve sous lui. La règle et ses nombres vivent dans
 * `lib/barre-native.ts` (pur, éprouvé) ; ce fichier ne fait que les servir aux écrans.
 */
export const ReserveBasse = reserveBasse(Platform.OS === 'android' ? 'android' : 'ios');

export const MaxContentWidth = LARGEUR_DE_LECTURE;

/**
 * **LE CONTENU DÉFILANT D'UN ÉCRAN POUSSÉ** (D201).
 *
 * Neuf écrans poussés, quatre gouttières sur le conteneur, trois sans aucune —
 * leurs blocs touchaient le bord de l'écran pendant que leur titre était
 * rentré de 24 px. *Une gouttière recopiée enfant par enfant finit par
 * diverger d'un enfant* (D110, mesuré sur le site : 51 copies, cinq
 * gouttières).
 *
 * Les nombres vivent dans `lib/gabarit-de-page.ts` — pur, donc éprouvable par
 * le harnais d'A223, que ce fichier-ci ne peut pas atteindre (il tire
 * `react-native` et `@/global.css`). Ici on ne fait que les servir aux écrans,
 * sous une forme qu'ils étalent.
 *
 * **Pas `ReserveBasse` en bas** : elle vaut la hauteur de la barre d'onglets,
 * qu'un écran poussé n'a pas. *Un écran d'ONGLET réserve la barre, un écran
 * POUSSÉ ne la réserve pas.*
 */
export const ContenuDePagePoussee = {
  paddingHorizontal: GOUTTIERE,
  paddingTop: COIFFE,
  paddingBottom: PIED,
  maxWidth: LARGEUR_DE_LECTURE,
  width: '100%',
  alignSelf: 'center',
} as const;
