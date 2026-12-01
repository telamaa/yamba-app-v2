/**
 * theme-store.ts — le côté IMPUR du thème : le système (D147)
 * ===========================================================
 * La règle vit dans `preference-de-theme.ts` (pur, chargeable par le harnais —
 * frontière A223), la persistance dans `stockage-local.ts`, et ce fichier ne
 * garde que ce qui touche au SYSTÈME. Il ne décide de rien.
 *
 * ── POURQUOI PASSER PAR `Appearance` ET NON PAR UN THÈME JS ────────────────
 * `Appearance.setColorScheme()` pose la surcharge au niveau du **système** :
 * `useColorScheme()` la reflète (sa documentation le dit), donc les **64**
 * fichiers qui passent par `useTheme` ET les **19** qui lisent `useColorScheme`
 * en direct suivent sans qu'une ligne d'écran ne change. Et surtout, les
 * contrôles NATIFS suivent aussi — feuilles, sélecteurs de date, clavier, barre
 * de statut, et le sous-arbre d'un `Host` de `@expo/ui`, dont la documentation
 * précise que `colorScheme` omis « follows the device setting ». Un thème JS
 * parallèle aurait laissé tout cela dehors.
 *
 * *Une source de vérité que l'on n'oblige pas à passer est un commentaire*
 * (D110) : ici, c'est le système qui oblige.
 */
import { Appearance } from 'react-native';

import {
  CLE_DU_THEME,
  isThemePreference,
  pourAppearance,
  type ThemePreference,
} from './preference-de-theme';
import { ecrireLeReglage, lireLeReglage, oublierLeReglage } from './stockage-local';

/** Le choix mémorisé sur CET appareil, ou `null` s'il n'y en a pas. */
export function lireLeChoixLocal(): Promise<ThemePreference | null> {
  return lireLeReglage(CLE_DU_THEME, isThemePreference);
}

/** Mémorise le choix. Rend `true` si l'écriture a tenu. */
export function ecrireLeChoixLocal(preference: ThemePreference): Promise<boolean> {
  return ecrireLeReglage(CLE_DU_THEME, preference);
}

/** Oublie le choix de cet appareil — le compte reprendra la main au prochain démarrage. */
export function oublierLeChoixLocal(): Promise<void> {
  return oublierLeReglage(CLE_DU_THEME);
}

/**
 * Applique la préférence au SYSTÈME. `system` devient `'auto'`, qui RETIRE la
 * surcharge au lieu d'en poser une — c'est la seule façon de rendre la main à
 * l'OS, et `setColorScheme('system')` aurait été ignorée en silence.
 */
export function appliquerAuSysteme(preference: ThemePreference): void {
  Appearance.setColorScheme(pourAppearance(preference));
}
