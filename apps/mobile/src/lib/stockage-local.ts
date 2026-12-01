/**
 * stockage-local.ts — mémoriser un réglage sur CET appareil (D147)
 * ================================================================
 * Un seul endroit pour la danse `expo-secure-store` : lire, écrire, oublier,
 * sans jamais jeter. Le thème (D147 PR 2) et la langue (PR 3) s'en servent tous
 * les deux — en écrire une seconde copie aurait été le défaut que ce dépôt
 * poursuit depuis D105 et D110, commis le lot suivant.
 *
 * ── `expo-secure-store`, COMPROMIS ASSUMÉ ───────────────────────────────────
 * C'est le **seul** stockage persistant installé : ni AsyncStorage, ni
 * `expo-file-system`, ni `expo-sqlite`. Un réglage d'affichage n'est pas un
 * secret, donc le trousseau n'est pas son domicile naturel — mais la doctrine
 * du dépôt est **zéro dépendance nouvelle** (`libs/totp` écrit la RFC 6238 sans
 * dépendance, le fournisseur `resend` parle HTTP sans SDK), et une dépendance
 * de plus pour deux clés n'en vaut pas le prix.
 *
 * Ce qu'on paie, nommé plutôt que découvert : un aller-retour trousseau au
 * démarrage, et l'impossibilité de lire avant le premier déverrouillage de
 * l'appareil — sans conséquence ici, puisque personne ne regarde l'écran avant
 * de déverrouiller.
 *
 * ── TOUTE PANNE REND `null`, ET C'EST LE BON SENS ───────────────────────────
 * Navigation privée, trousseau indisponible, valeur corrompue : le résultat est
 * `null`, qui signifie exactement « cet appareil n'a rien à dire » — donc la
 * source suivante parlera. *Une lecture qui jette obligerait chaque appelant à
 * inventer ce repli, et l'un d'eux l'oublierait.*
 */
import * as SecureStore from 'expo-secure-store';

/**
 * Lit une valeur et la VALIDE avant de la rendre. Le garde est obligatoire :
 * sans lui, une valeur écrite par une version précédente de l'app traverserait
 * et se retrouverait typée à tort.
 */
export async function lireLeReglage<T extends string>(
  cle: string,
  estValide: (v: unknown) => v is T
): Promise<T | null> {
  try {
    const brut = await SecureStore.getItemAsync(cle);
    return estValide(brut) ? brut : null;
  } catch {
    return null;
  }
}

/**
 * Mémorise. Rend `true` si l'écriture a tenu — l'appelant peut le dire à
 * l'écran plutôt que de prétendre avoir enregistré (la leçon de
 * `SettingsSection` sur le site : *une bascule n'affiche que ce qui est
 * ENREGISTRÉ*).
 */
export async function ecrireLeReglage(cle: string, valeur: string): Promise<boolean> {
  try {
    await SecureStore.setItemAsync(cle, valeur);
    return true;
  } catch {
    return false;
  }
}

/** Oublie le réglage de cet appareil. Une absence d'entrée n'est pas une erreur. */
export async function oublierLeReglage(cle: string): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(cle);
  } catch {
    /* rien à oublier, ou trousseau indisponible : sans conséquence */
  }
}
