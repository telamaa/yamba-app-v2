/**
 * verrou-biometrique-store.ts — la seule porte vers le trousseau et le capteur
 * =============================================================================
 * Les DÉCISIONS sont dans `verrou-biometrique.ts` (pur, 40 fiches). Ici, et ici
 * seulement, on parle aux deux modules natifs. Même découpage que
 * `webauthn.rules.ts` / `webauthn.service.ts` du lot ① : *un littéral qui vit
 * dans un service ne protège que ce service.*
 *
 * ── LA SENTINELLE, ET POURQUOI ELLE EXISTE ──────────────────────────────────
 * Le cahier demande que **la biométrie déverrouille un secret stocké
 * localement** et que le verrou **s'invalide si la biométrie de l'appareil
 * change**. Un simple `authenticateAsync` ne donne ni l'un ni l'autre : il pose
 * une question et rend un booléen.
 *
 * On écrit donc une **sentinelle** — une valeur aléatoire sans aucun sens — avec
 * `requireAuthentication: true`. Ce drapeau vaut, dans le paquet installé
 * (`expo-secure-store` 58.0.3, lu dans son `.d.ts`) :
 *   · iOS    → `biometryCurrentSet` : **le système SUPPRIME l'entrée dès qu'un
 *              visage ou une empreinte est ajouté ou retiré** ;
 *   · Android → `setUserAuthenticationRequired(true)` : la clé est invalidée
 *              dans les mêmes conditions.
 *
 * **L'invalidation n'est donc pas du code que nous écrivons : c'est une
 * propriété du système.** Une sentinelle absente = la biométrie a changé, et
 * seul le mot de passe rouvre la porte.
 *
 * ── LA TENSION DU CAHIER, NOMMÉE PLUTÔT QUE TRANCHÉE EN SILENCE ─────────────
 * Le cahier demande à la fois l'invalidation ci-dessus **et** « le repli reste
 * toujours possible (code de l'appareil, mot de passe/OTP) ». Les deux
 * s'opposent sur un point précis : *si le code de l'appareil ouvre le verrou de
 * Yamba, alors quelqu'un qui connaît ce code peut enrôler son propre visage et
 * entrer — ce que l'invalidation cherchait justement à empêcher.*
 *
 * Arbitrage, écrit dans D154 : **`disableDeviceFallback: true`** — le code de
 * l'appareil n'ouvre pas le verrou — et le repli est le **mot de passe ou le
 * code e-mail** (D96, D97), offert à chaque instant sur l'écran de verrou. Le
 * repli existe donc toujours ; il n'est simplement pas celui qui annulerait la
 * garantie.
 *
 * ── UN MAGASIN À PART, PARCE QUE LE PAQUET L'EXIGE ──────────────────────────
 * La documentation de `requireAuthentication` est explicite : « *Complete
 * functionality is unlocked only with a freshly generated key — this would not
 * work in tandem with the `keychainService` value used for the others
 * non-authenticated operations.* » La sentinelle a donc **son propre
 * `keychainService`**, séparé du jeton de session et des réglages.
 *
 * ── CE QUE CE POSTE NE PEUT PAS VÉRIFIER, ET QUI EST DIT ────────────────────
 * Le même paquet prévient : `requireAuthentication` **ne fonctionne pas dans
 * Expo Go** (NSFaceIDUsageDescription absent de l'hôte), et « *requires a real
 * device for testing since emulators/simulators do not require biometric
 * authentication when retrieving secrets* ». Ce lot est donc **tenu par des
 * fiches et invérifiable à l'œil sur ce Mac** — dit dans la PR, pas découvert
 * par la recette.
 */
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';

import { ecrireLeReglage, lireLeReglage, oublierLeReglage } from './stockage-local';
import {
  DELAI_PAR_DEFAUT,
  aptitude,
  estUnDelai,
  genreDeBiometrie,
  issueDuGeste,
  type Aptitude,
  type Delai,
  type GenreDeBiometrie,
  type IssueDuGeste,
} from './verrou-biometrique';

/* ══ Les clés ════════════════════════════════════════════════════════════ */

const CLE_ACTIF = 'yamba.verrou.actif';
const CLE_DELAI = 'yamba.verrou.delai';
const CLE_SENTINELLE = 'yamba.verrou.sentinelle';

/** Le magasin séparé qu'exige `requireAuthentication` (voir l'en-tête). */
const MAGASIN_SENTINELLE = 'yamba.verrou';

const estUnDrapeau = (v: unknown): v is '0' | '1' => v === '0' || v === '1';

/* ══ Ce que l'appareil sait faire ════════════════════════════════════════ */

export type EtatDeLAppareil = {
  aptitude: Aptitude;
  genre: GenreDeBiometrie;
  /** `canUseBiometricAuthentication()` : la sentinelle peut-elle être posée ? */
  sentinellePossible: boolean;
};

/**
 * Trois questions au système, jamais une seule. **Une panne rend
 * « incompatible »** : la rangée disparaît plutôt que de promettre un réglage
 * dont on ne sait rien (A220, D100).
 */
export async function interrogerLAppareil(): Promise<EtatDeLAppareil> {
  try {
    const [materiel, enrole, types] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
      LocalAuthentication.supportedAuthenticationTypesAsync(),
    ]);
    return {
      aptitude: aptitude({ materiel, enrole }),
      genre: genreDeBiometrie(types),
      // Synchrone dans le paquet installé — pas de `await` à ajouter par réflexe.
      sentinellePossible: SecureStore.canUseBiometricAuthentication(),
    };
  } catch {
    return { aptitude: 'incompatible', genre: 'aucun', sentinellePossible: false };
  }
}

/* ══ Le réglage mémorisé sur CET appareil ════════════════════════════════ */

export type ReglageDuVerrou = { actif: boolean; delai: Delai };

/**
 * **Le verrou est un réglage de l'APPAREIL, pas du compte**, et il n'est donc
 * pas synchronisé : le téléphone de quelqu'un peut être verrouillé et sa
 * tablette non. C'est le même raisonnement que le thème (D147) — *une propriété
 * de l'appareil reste sur l'appareil* —, et l'inverse de la langue, qui suit le
 * compte parce qu'elle est aussi celle des e-mails.
 */
export async function lireLeReglageDuVerrou(): Promise<ReglageDuVerrou> {
  const [drapeau, delai] = await Promise.all([
    lireLeReglage(CLE_ACTIF, estUnDrapeau),
    lireLeReglage(CLE_DELAI, estUnDelai),
  ]);
  return { actif: drapeau === '1', delai: delai ?? DELAI_PAR_DEFAUT };
}

export async function ecrireLeDelai(delai: Delai): Promise<boolean> {
  return ecrireLeReglage(CLE_DELAI, delai);
}

/* ══ Armer : un geste RÉUSSI, puis la sentinelle ═════════════════════════ */

export type ResultatDArmement =
  | { arme: true }
  | { arme: false; issue: IssueDuGeste }
  /** Le geste a réussi mais le trousseau a refusé la sentinelle (Expo Go, par exemple). */
  | { arme: false; issue: 'sansSentinelle' };

/**
 * **L'ORDRE COMPTE, ET IL N'EST PAS INTERCHANGEABLE.**
 *
 * ① On demande le geste. Le cahier l'exige : *un prompt biométrique réussi est
 *    requis pour ACTIVER.* Sur iOS, écrire une entrée NEUVE ne déclenche aucune
 *    invite (le paquet le dit) — sans cet appel explicite, « activer Face ID »
 *    n'aurait donc rien vérifié du tout.
 * ② On pose la sentinelle. Si elle échoue, **on n'active pas** : un verrou sans
 *    sentinelle perdrait l'invalidation, c'est-à-dire la moitié de ce qu'il
 *    promet. *Une propriété de sécurité qui disparaît en silence est pire
 *    qu'une fonction absente* (D138).
 * ③ On mémorise le drapeau **en dernier**. Écrit avant, il affirmerait un
 *    verrou armé que rien ne garde — exactement le défaut de `SettingsSection`
 *    sur le site : *une bascule n'affiche que ce qui est ENREGISTRÉ.*
 */
export async function armerLeVerrou(message: string): Promise<ResultatDArmement> {
  let resultat: LocalAuthentication.LocalAuthenticationResult;
  try {
    resultat = await LocalAuthentication.authenticateAsync({
      promptMessage: message,
      // Voir l'en-tête : le code de l'appareil n'ouvre pas ce verrou, sinon
      // l'invalidation ne garantirait plus rien. Le repli est le mot de passe.
      disableDeviceFallback: true,
    });
  } catch {
    return { arme: false, issue: 'echoue' };
  }

  const issue = issueDuGeste(resultat as { success: boolean; error?: string });
  if (issue !== 'reussi') return { arme: false, issue };

  const posee = await poserLaSentinelle(message);
  if (!posee) return { arme: false, issue: 'sansSentinelle' };

  const memorise = await ecrireLeReglage(CLE_ACTIF, '1');
  if (!memorise) {
    await oublierLaSentinelle();
    return { arme: false, issue: 'echoue' };
  }
  return { arme: true };
}

async function poserLaSentinelle(message: string): Promise<boolean> {
  try {
    await SecureStore.setItemAsync(CLE_SENTINELLE, nouvelleSentinelle(), {
      requireAuthentication: true,
      keychainService: MAGASIN_SENTINELLE,
      authenticationPrompt: message,
    });
    return true;
  } catch {
    // Expo Go, ou trousseau indisponible. Le refus est FRANC : rien n'est armé.
    return false;
  }
}

/**
 * Une valeur sans aucun sens, et c'est volontaire : **la sentinelle ne protège
 * rien par son contenu**, seulement par les conditions d'accès que le système
 * lui attache. `Math.random` suffit donc, et `expo-crypto` serait une
 * dépendance de plus pour une valeur dont personne ne devinera jamais l'usage.
 */
function nouvelleSentinelle(): string {
  return `${Date.now().toString(36)}.${Math.random().toString(36).slice(2)}`;
}

/* ══ Désarmer ════════════════════════════════════════════════════════════ */

/**
 * **La sentinelle part AVANT le drapeau.** Dans l'autre ordre, une coupure
 * entre les deux écritures laisserait une entrée protégée orpheline dans le
 * trousseau, que plus rien dans l'app ne sait lire ni effacer.
 */
export async function desarmerLeVerrou(): Promise<void> {
  await oublierLaSentinelle();
  await oublierLeReglage(CLE_ACTIF);
}

async function oublierLaSentinelle(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(CLE_SENTINELLE, { keychainService: MAGASIN_SENTINELLE });
  } catch {
    /* rien à oublier, ou trousseau indisponible */
  }
}

/* ══ Déverrouiller ═══════════════════════════════════════════════════════ */

export type ResultatDeDeverrouillage =
  | { ouvert: true }
  | { ouvert: false; issue: IssueDuGeste }
  /** La sentinelle a disparu : la biométrie de l'appareil a changé. */
  | { ouvert: false; issue: 'invalide' };

/**
 * **LIRE LA SENTINELLE *EST* LE GESTE.** C'est le système qui pose l'invite,
 * parce que l'entrée est protégée — on ne demande donc pas deux fois
 * (`authenticateAsync` *puis* une lecture), ce qui afficherait deux Face ID à la
 * suite pour une seule intention.
 *
 * **Trois sorties, et aucune n'est un cul-de-sac** :
 *   · la valeur revient → ouvert ;
 *   · elle revient `null` → l'entrée n'est plus lisible : **seul le mot de passe
 *     rouvre**. La cause la plus probable est une biométrie modifiée (c'est ce
 *     que `biometryCurrentSet` provoque), mais **ce n'est pas la seule** — un
 *     trousseau indisponible rend `null` lui aussi. *Vu à l'écran le 02/12 : le
 *     message affirmait « la biométrie a changé », ce que le code ne peut pas
 *     prouver.* Il énonce désormais l'EFFET, et la cause au conditionnel : un
 *     message qui affirme une cause invérifiable ment une fois sur deux ;
 *   · la lecture jette → annulation ou échec, selon le code.
 *
 * **Et c'est pourquoi la classification n'a pas besoin d'être parfaite** : les
 * deux plateformes signalent une invalidation différemment (iOS supprime
 * l'entrée, Android fait échouer la lecture), et ce poste ne peut pas les
 * départager sans appareil réel. L'écran de verrou offre « entrer autrement »
 * **dans tous les cas**, donc une lecture durablement en échec n'enferme
 * personne. *Quand on ne peut pas distinguer deux pannes, on s'assure que la
 * sortie est la même.*
 */
export async function deverrouiller(message: string): Promise<ResultatDeDeverrouillage> {
  try {
    const valeur = await SecureStore.getItemAsync(CLE_SENTINELLE, {
      requireAuthentication: true,
      keychainService: MAGASIN_SENTINELLE,
      authenticationPrompt: message,
    });
    if (valeur === null) return { ouvert: false, issue: 'invalide' };
    return { ouvert: true };
  } catch (e) {
    return { ouvert: false, issue: issueDeLErreurNative(e) };
  }
}

/**
 * Le paquet documente les deux chaînes natives : « *User canceled the
 * authentication* » (Android) et « *User canceled the operation.* » (iOS). On ne
 * lit donc pas un code, on lit un MESSAGE — ce qui est fragile, et c'est
 * assumé : le seul enjeu est de ne pas afficher « échec » à quelqu'un qui vient
 * d'appuyer sur « Annuler ». *Un faux « échec » fait croire à une panne du
 * capteur ; un faux « annulé » ne coûte qu'un essai de plus.*
 */
function issueDeLErreurNative(e: unknown): IssueDuGeste {
  const message = e instanceof Error ? e.message.toLowerCase() : '';
  if (message.includes('cancel')) return 'annule';
  if (message.includes('lockout') || message.includes('too many')) return 'bloque';
  return 'echoue';
}
