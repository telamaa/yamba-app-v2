/**
 * verrou-biometrique.spec.ts — le verrou d'application, tenu (D154, lot 1 ②)
 * ===========================================================================
 * Ces fiches tiennent **les décisions**, pas les modules natifs : ni Keychain ni
 * capteur ici (frontière A223). Elles tiennent en plus **deux recopies** — les
 * valeurs numériques de `AuthenticationType` et les quatorze codes d'erreur —
 * confrontées au `.d.ts` du paquet INSTALLÉ, lu avec `readFileSync` et jamais
 * importé (D93 : un import à travers une frontière de projet est une dépendance
 * de build, et un module natif ne se charge pas dans le harnais).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { CATALOGUE_DICONES, type NomDIcone } from './icones';
import {
  CODES_DERREUR,
  DELAIS,
  DELAI_PAR_DEFAUT,
  ICONE_DU_GENRE,
  SECONDES_DU_DELAI,
  TYPE_EMPREINTE,
  TYPE_IRIS,
  TYPE_VISAGE,
  activeApresLeGeste,
  afficheLaRangee,
  aptitude,
  doitVerrouillerAuLancement,
  doitVerrouillerAuRetour,
  estUnDelai,
  genreDeBiometrie,
  issueDuGeste,
  peutReessayer,
  rangeeManipulable,
  renvoieAuxReglages,
} from './verrou-biometrique';

const PAQUET = join(__dirname, '../../../../node_modules/expo-local-authentication/build');
const lire = (f: string) => readFileSync(join(PAQUET, f), 'utf-8');

/* ══ Les délais ══════════════════════════════════════════════════════════ */

describe('les trois délais du cahier', () => {
  it('sont exactement trois, dans l’ordre du plus strict au plus permissif', () => {
    expect(DELAIS).toEqual(['immediat', 'uneMinute', 'cinqMinutes']);
  });

  it('« immédiat » vaut ZÉRO — pas « presque zéro »', () => {
    expect(SECONDES_DU_DELAI.immediat).toBe(0);
  });

  it('une minute fait soixante secondes, cinq minutes trois cents', () => {
    expect(SECONDES_DU_DELAI.uneMinute).toBe(60);
    expect(SECONDES_DU_DELAI.cinqMinutes).toBe(300);
  });

  it('le défaut est le plus strict : un verrou qu’on active protège tout de suite', () => {
    expect(DELAI_PAR_DEFAUT).toBe('immediat');
  });

  it('chaque délai a sa durée — aucune entrée ne manque à la table', () => {
    for (const d of DELAIS) expect(typeof SECONDES_DU_DELAI[d]).toBe('number');
    expect(Object.keys(SECONDES_DU_DELAI).sort()).toEqual([...DELAIS].sort());
  });

  it('refuse une valeur écrite par une version précédente de l’app', () => {
    expect(estUnDelai('immediat')).toBe(true);
    expect(estUnDelai('dixMinutes')).toBe(false);
    expect(estUnDelai(null)).toBe(false);
    expect(estUnDelai(60)).toBe(false);
    expect(estUnDelai('')).toBe(false);
  });
});

/* ══ Faut-il verrouiller ? ═══════════════════════════════════════════════ */

describe('doitVerrouillerAuLancement', () => {
  it('verrouille dès que le verrou est actif : au lancement il n’y a aucune durée à comparer', () => {
    expect(doitVerrouillerAuLancement(true)).toBe(true);
    expect(doitVerrouillerAuLancement(false)).toBe(false);
  });
});

describe('doitVerrouillerAuRetour', () => {
  const base = { actif: true, delai: 'uneMinute' as const, maintenant: 1_000_000 };

  it('ne verrouille jamais quand le verrou est éteint, quel que soit le temps passé', () => {
    expect(doitVerrouillerAuRetour({ ...base, actif: false, partiA: 0 })).toBe(false);
  });

  it('verrouille quand le délai est écoulé, pas avant', () => {
    expect(doitVerrouillerAuRetour({ ...base, partiA: base.maintenant - 59_000 })).toBe(false);
    expect(doitVerrouillerAuRetour({ ...base, partiA: base.maintenant - 60_000 })).toBe(true);
    expect(doitVerrouillerAuRetour({ ...base, partiA: base.maintenant - 61_000 })).toBe(true);
  });

  it('« immédiat » verrouille même pour un aller-retour de zéro milliseconde', () => {
    expect(doitVerrouillerAuRetour({ ...base, delai: 'immediat', partiA: base.maintenant })).toBe(true);
  });

  it('cinq minutes laisse passer quatre minutes cinquante-neuf', () => {
    expect(doitVerrouillerAuRetour({ ...base, delai: 'cinqMinutes', partiA: base.maintenant - 299_000 })).toBe(false);
    expect(doitVerrouillerAuRetour({ ...base, delai: 'cinqMinutes', partiA: base.maintenant - 300_000 })).toBe(true);
  });

  it('`partiA: null` VERROUILLE — l’ignorance penche du côté sûr (D106)', () => {
    expect(doitVerrouillerAuRetour({ ...base, partiA: null })).toBe(true);
    expect(doitVerrouillerAuRetour({ ...base, delai: 'cinqMinutes', partiA: null })).toBe(true);
  });

  it('une horloge revenue en arrière VERROUILLE au lieu d’offrir un contournement', () => {
    expect(doitVerrouillerAuRetour({ ...base, partiA: base.maintenant + 600_000 })).toBe(true);
  });

  it('une valeur non finie verrouille — aucune comparaison avec NaN n’est vraie (A224 lot 3)', () => {
    expect(doitVerrouillerAuRetour({ ...base, partiA: Number.NaN })).toBe(true);
    expect(doitVerrouillerAuRetour({ ...base, partiA: 0, maintenant: Number.NaN })).toBe(true);
    expect(doitVerrouillerAuRetour({ ...base, partiA: Number.POSITIVE_INFINITY })).toBe(true);
  });
});

/* ══ L'aptitude de l'appareil ════════════════════════════════════════════ */

describe('aptitude — trois états, parce que le cahier en distingue trois', () => {
  it('prête : capteur ET quelque chose d’enregistré', () => {
    expect(aptitude({ materiel: true, enrole: true })).toBe('prete');
  });

  it('sans biométrie : le capteur existe, rien n’est enregistré', () => {
    expect(aptitude({ materiel: true, enrole: false })).toBe('sansBiometrie');
  });

  it('incompatible : pas de capteur — et l’absence d’enrôlement n’y change rien', () => {
    expect(aptitude({ materiel: false, enrole: false })).toBe('incompatible');
    expect(aptitude({ materiel: false, enrole: true })).toBe('incompatible');
  });

  it('la rangée ne s’affiche PAS sur un appareil sans capteur', () => {
    expect(afficheLaRangee('incompatible')).toBe(false);
  });

  it('…mais elle s’affiche quand rien n’est enregistré, pour renvoyer aux réglages', () => {
    expect(afficheLaRangee('sansBiometrie')).toBe(true);
    expect(rangeeManipulable('sansBiometrie')).toBe(false);
    expect(rangeeManipulable('prete')).toBe(true);
  });
});

/* ══ Nommer le geste ═════════════════════════════════════════════════════ */

describe('genreDeBiometrie', () => {
  it('le VISAGE gagne quand les deux sont là : c’est le geste que le membre fait vraiment', () => {
    expect(genreDeBiometrie([TYPE_EMPREINTE, TYPE_VISAGE])).toBe('visage');
    expect(genreDeBiometrie([TYPE_VISAGE, TYPE_EMPREINTE])).toBe('visage');
  });

  it('nomme l’empreinte seule (Touch ID, lecteur Android)', () => {
    expect(genreDeBiometrie([TYPE_EMPREINTE])).toBe('empreinte');
  });

  it('nomme l’iris quand c’est tout ce qu’il y a', () => {
    expect(genreDeBiometrie([TYPE_IRIS])).toBe('iris');
  });

  it('une liste vide ne devine rien', () => {
    expect(genreDeBiometrie([])).toBe('aucun');
  });

  it('un type inconnu d’un futur SDK ne devient pas un visage par accident', () => {
    expect(genreDeBiometrie([99])).toBe('aucun');
  });

  it('les trois valeurs numériques sont CELLES du paquet installé', () => {
    const types = lire('LocalAuthentication.types.d.ts');
    expect(types).toContain(`FINGERPRINT = ${TYPE_EMPREINTE}`);
    expect(types).toContain(`FACIAL_RECOGNITION = ${TYPE_VISAGE}`);
    expect(types).toContain(`IRIS = ${TYPE_IRIS}`);
  });
});

describe('ICONE_DU_GENRE', () => {
  it('chaque genre a une icône, et c’est un NOM YAMBA du catalogue (D143 1B)', () => {
    for (const [genre, icone] of Object.entries(ICONE_DU_GENRE)) {
      expect(Object.keys(CATALOGUE_DICONES)).toContain(icone as NomDIcone);
      expect(icone).not.toMatch(/^[a-z]+\.[a-z]/); // pas un SF Symbol
      expect(genre.length).toBeGreaterThan(0);
    }
  });

  it('« aucun » retombe sur le cadenas : il dit « verrouillé » sans mentir sur le geste', () => {
    expect(ICONE_DU_GENRE.aucun).toBe('cadenas');
  });

  it('les quatre genres sont couverts — une table incomplète ferait disparaître une icône', () => {
    expect(Object.keys(ICONE_DU_GENRE).sort()).toEqual(['aucun', 'empreinte', 'iris', 'visage']);
  });
});

/* ══ Les quatorze codes, répartis en cinq issues ═════════════════════════ */

describe('issueDuGeste', () => {
  it('une réussite est une réussite', () => {
    expect(issueDuGeste({ success: true })).toBe('reussi');
  });

  it('les quatre annulations sont des annulations, pas des échecs', () => {
    for (const code of ['user_cancel', 'app_cancel', 'system_cancel', 'user_fallback']) {
      expect(issueDuGeste({ success: false, error: code })).toBe('annule');
    }
  });

  it('les indisponibilités se réparent AILLEURS, dans les réglages du téléphone', () => {
    for (const code of ['not_available', 'not_enrolled', 'passcode_not_set', 'no_space', 'invalid_context']) {
      expect(issueDuGeste({ success: false, error: code })).toBe('indisponible');
      expect(renvoieAuxReglages(issueDuGeste({ success: false, error: code }))).toBe(true);
    }
  });

  it('un verrouillage système est à part : on ne propose pas de réessayer tout de suite', () => {
    expect(issueDuGeste({ success: false, error: 'lockout' })).toBe('bloque');
    expect(peutReessayer('bloque')).toBe(false);
  });

  it('les échecs réessayables en sont', () => {
    for (const code of ['authentication_failed', 'unable_to_process', 'timeout', 'unknown']) {
      expect(issueDuGeste({ success: false, error: code })).toBe('echoue');
      expect(peutReessayer(issueDuGeste({ success: false, error: code }))).toBe(true);
    }
  });

  it('un QUINZIÈME code arrivé avec un SDK se comporte comme un échec, jamais comme une réussite', () => {
    expect(issueDuGeste({ success: false, error: 'code_de_demain' })).toBe('echoue');
    expect(issueDuGeste({ success: false })).toBe('echoue');
  });

  it('les quatorze codes du paquet installé sont TOUS répartis, et aucun n’est inventé', () => {
    const types = lire('LocalAuthentication.types.d.ts');
    const ligne = /export type LocalAuthenticationError = ([^;]+);/.exec(types);
    expect(ligne).not.toBeNull();
    const duPaquet = [...(ligne as RegExpExecArray)[1].matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
    expect(duPaquet.length).toBeGreaterThanOrEqual(14);
    expect([...CODES_DERREUR].sort()).toEqual([...duPaquet].sort());
  });

  it('aucun code n’est rangé dans deux groupes à la fois', () => {
    expect(new Set(CODES_DERREUR).size).toBe(CODES_DERREUR.length);
  });
});

/* ══ Activer exige un geste RÉUSSI ═══════════════════════════════════════ */

describe('activeApresLeGeste — le cahier l’exige : un prompt réussi, ou rien', () => {
  it('seule la réussite active', () => {
    expect(activeApresLeGeste('reussi')).toBe(true);
  });

  it('annuler, échouer, être indisponible ou bloqué laisse l’interrupteur où il était', () => {
    for (const issue of ['annule', 'echoue', 'indisponible', 'bloque'] as const) {
      expect(activeApresLeGeste(issue)).toBe(false);
    }
  });
});

/* ══ Les fonctions du paquet dont ce lot dépend existent-elles vraiment ? ═ */

describe('les six fonctions appelées existent dans le paquet installé', () => {
  it('expo-local-authentication les déclare toutes', () => {
    const api = lire('LocalAuthentication.d.ts');
    for (const f of ['hasHardwareAsync', 'isEnrolledAsync', 'supportedAuthenticationTypesAsync', 'authenticateAsync']) {
      expect(api).toContain(`export declare function ${f}(`);
    }
  });

  it('`disableDeviceFallback` existe, et NOUS NE LE POSONS PAS — le code d’appareil reste un repli', () => {
    expect(lire('LocalAuthentication.types.d.ts')).toContain('disableDeviceFallback?: boolean');
  });
});
