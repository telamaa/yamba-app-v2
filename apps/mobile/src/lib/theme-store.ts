/**
 * theme-store.ts — le côté IMPUR du thème : le trousseau et le système (D147)
 * ===========================================================================
 * Tout ce que `preference-de-theme.ts` ne peut pas porter sans cesser d'être
 * chargeable par le harnais (frontière A223). La règle est là-bas, les effets
 * sont ici, et ce fichier ne décide de rien.
 *
 * ── LE STOCKAGE : `expo-secure-store`, ET C'EST UN COMPROMIS ASSUMÉ ─────────
 * Le mobile n'a **qu'un** stockage persistant installé. Pas d'AsyncStorage, pas
 * d'`expo-file-system`, pas de `expo-sqlite`. Un thème n'est pas un secret, donc
 * le trousseau n'est pas son domicile naturel — mais la doctrine du dépôt est
 * **zéro dépendance nouvelle** (`packages/libs/totp` écrit la RFC 6238 sans
 * dépendance, le fournisseur `resend` parle HTTP sans SDK), et une dépendance de
 * plus pour trois mots n'en vaut pas le prix. Ce qu'on paie, nommé : un
 * aller-retour trousseau au démarrage, et l'impossibilité de lire avant le
 * premier déverrouillage de l'appareil — sans conséquence ici, puisque personne
 * ne regarde l'écran avant de déverrouiller.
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
import * as SecureStore from 'expo-secure-store';

import {
  CLE_DU_THEME,
  isThemePreference,
  pourAppearance,
  type ThemePreference,
} from './preference-de-theme';

/**
 * Le choix mémorisé sur CET appareil, ou `null` s'il n'y en a pas.
 *
 * Toute panne de lecture rend `null`, jamais une exception : un trousseau
 * indisponible ne doit pas empêcher l'app de s'afficher, et `null` a exactement
 * le bon sens ici — « cet appareil n'a rien à dire », donc le compte parlera.
 */
export async function lireLeChoixLocal(): Promise<ThemePreference | null> {
  try {
    const brut = await SecureStore.getItemAsync(CLE_DU_THEME);
    return isThemePreference(brut) ? brut : null;
  } catch {
    return null;
  }
}

/**
 * Mémorise le choix. Rend `true` si l'écriture a tenu — l'appelant peut le dire
 * à l'écran plutôt que de prétendre avoir enregistré (leçon de `SettingsSection`
 * sur le site : *une bascule n'affiche que ce qui est ENREGISTRÉ*).
 */
export async function ecrireLeChoixLocal(preference: ThemePreference): Promise<boolean> {
  try {
    await SecureStore.setItemAsync(CLE_DU_THEME, preference);
    return true;
  } catch {
    return false;
  }
}

/** Oublie le choix de cet appareil — le compte reprendra la main au prochain démarrage. */
export async function oublierLeChoixLocal(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(CLE_DU_THEME);
  } catch {
    /* rien à oublier, ou trousseau indisponible : sans conséquence */
  }
}

/**
 * Applique la préférence au SYSTÈME. `system` devient `'auto'`, qui RETIRE la
 * surcharge au lieu d'en poser une — c'est la seule façon de rendre la main à
 * l'OS, et `setColorScheme('system')` aurait été ignorée en silence.
 */
export function appliquerAuSysteme(preference: ThemePreference): void {
  Appearance.setColorScheme(pourAppearance(preference));
}
