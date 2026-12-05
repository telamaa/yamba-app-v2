/**
 * haptique.ts — LE SEUL FICHIER DU DÉPÔT QUI IMPORTE `expo-haptics` (D217)
 * =========================================================================
 * La règle et le catalogue vivent dans `vibrations.ts` (pur, chargeable par le
 * harnais — frontière A223). Ce fichier ne décide de rien : il **traduit** un
 * motif Yamba en appel de plateforme, et il obéit au réglage.
 *
 * Une fiche balaie `src/` et refuse tout autre importateur d'`expo-haptics` :
 * *un réglage global n'existe que s'il n'existe aucun chemin qui le contourne.*
 *
 * ── LES APPELS SONT CEUX DU PAQUET INSTALLÉ, VÉRIFIÉS ───────────────────────
 * `expo-haptics@58.0.8` — lu dans `build/Haptics.d.ts` et `Haptics.types.d.ts`,
 * pas supposé (D202) : `notificationAsync`, `impactAsync`, `selectionAsync`,
 * `performAndroidHapticsAsync`, et les deux valeurs `Confirm` / `Clock_Tick`.
 *
 * · **Android** passe par `performAndroidHapticsAsync`, **parce que la
 *   documentation d'`expo-haptics` dit elle-même que `Vibrator` n'est pas
 *   recommandé** et que ce chemin n'exige pas la permission `VIBRATE`.
 * · **iOS** reçoit `UINotificationFeedbackType` / `UIImpactFeedbackGenerator`.
 *
 * Les deux motifs d'aujourd'hui gardent EXACTEMENT les appels qu'ils avaient
 * avant ce lot, dans `marque-de-reussite.tsx` et `bandeau-dannulation.tsx` :
 * **ce lot déplace, il n'accorde rien de nouveau.**
 *
 * ── TOUT EST AVALÉ ──────────────────────────────────────────────────────────
 * `notificationAsync` **lève** `UnavailabilityError` quand le module natif
 * manque — lu dans `Haptics.js`. *Un écran ne doit pas planter parce que
 * l'appareil ne sait pas vibrer*, et un retour tactile absent n'est pas une
 * erreur d'écran.
 */
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { ecrireLeReglage, lireLeReglage } from './stockage-local';
import {
  CLE_DES_VIBRATIONS,
  depuisLeReglage,
  doitVibrer,
  estUnReglageDeVibration,
  versLeReglage,
  type MotifDeVibration,
} from './vibrations';

/** Ce que cet appareil a répondu, ou `null` tant que le trousseau n'a rien dit. */
let actives: boolean | null = null;

/**
 * Lit le réglage de CET appareil. Rend toujours un booléen : une lecture ratée
 * vaut le défaut, jamais le silence (`depuisLeReglage`, D162 0B).
 */
export async function chargerLesVibrations(): Promise<boolean> {
  const brut = await lireLeReglage(CLE_DES_VIBRATIONS, estUnReglageDeVibration);
  actives = depuisLeReglage(brut);
  return actives;
}

/**
 * Mémorise le choix. Rend `true` si l'écriture a tenu — l'appelant peut le dire
 * à l'écran plutôt que de prétendre avoir enregistré.
 *
 * **Le cache ne bouge que si l'écriture a tenu** : afficher « éteint » alors
 * que le trousseau a refusé ferait vibrer l'app au prochain démarrage sans que
 * rien ne l'explique.
 */
export async function reglerLesVibrations(valeur: boolean): Promise<boolean> {
  const tenu = await ecrireLeReglage(CLE_DES_VIBRATIONS, versLeReglage(valeur));
  if (tenu) actives = valeur;
  return tenu;
}

/** Le dernier état connu, sans lecture. Pour un écran qui a déjà chargé. */
export function vibrationsActives(): boolean {
  return doitVibrer(actives);
}

/**
 * **Android : une valeur par motif. iOS : un appel par motif.** La table est
 * ici et nulle part ailleurs — c'est le seul endroit du dépôt où le vocabulaire
 * de Yamba rencontre celui des deux systèmes (même discipline qu'`icones.ts`).
 */
const ANDROID: Record<MotifDeVibration, Haptics.AndroidHaptics> = {
  selection: Haptics.AndroidHaptics.Clock_Tick,
  success: Haptics.AndroidHaptics.Confirm,
  // `Reject` est le pendant exact de `Confirm` côté Android (D220) — lu dans
  // `Haptics.types.d.ts`, pas supposé.
  error: Haptics.AndroidHaptics.Reject,
};

const IOS: Record<MotifDeVibration, () => Promise<void>> = {
  selection: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
  error: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
};

/**
 * Vibre, si le membre le veut bien.
 *
 * **Le réglage est lu AVANT la première vibration, pas au démarrage de l'app.**
 * Un cache amorcé par un effet de l'écran racine laisserait passer une
 * vibration dans la fenêtre où la lecture n'a pas encore répondu — c'est-à-dire
 * exactement chez quelqu'un qui les a éteintes. Une lecture de trousseau, une
 * seule fois, coûte moins qu'une vibration qu'on n'a pas demandée.
 */
export async function vibrer(motif: MotifDeVibration): Promise<void> {
  const permis = actives ?? (await chargerLesVibrations());
  if (!permis) return;
  try {
    if (Platform.OS === 'android') {
      await Haptics.performAndroidHapticsAsync(ANDROID[motif]);
      return;
    }
    await IOS[motif]();
  } catch {
    /* Pas de moteur haptique, ou module absent : sans conséquence. */
  }
}
