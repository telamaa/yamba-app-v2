/**
 * issue-de-la-session.spec.ts — **R18**
 * ======================================
 * Les fiches épinglent la **distinction** — « pas pu demander » contre « on m'a
 * dit non » — et jamais une forme d'erreur particulière : c'est la règle qui
 * compte, pas le nom de la classe qui la porte.
 */
import {
  DELAIS_DE_REPRISE_MS,
  REFUS_DU_SERVEUR,
  delaiAvantLaReprise,
  estUnRefusDuServeur,
  faudraOublierLesJetons,
  issueDeLaSession,
  peutReessayer,
} from './issue-de-la-session';

/** Ce que `ApiError` est, vu d'ici : un objet qui porte un `status`. */
const reponseDuServeur = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status });
const panneReseau = () => new TypeError('Network request failed');

describe('R18 ① sans jeton, la seule certitude d’absence', () => {
  it('aucun jeton → anonyme, même sans erreur', () => {
    expect(issueDeLaSession({ aUnJeton: false, echec: null })).toBe('anonyme');
  });

  it('et aucun jeton l’emporte sur n’importe quelle panne', () => {
    expect(issueDeLaSession({ aUnJeton: false, echec: panneReseau() })).toBe('anonyme');
  });
});

describe('R18 ② une RÉPONSE du serveur conclut, un SILENCE non', () => {
  it.each([...REFUS_DU_SERVEUR])('le serveur répond %s → anonyme', (statut) => {
    expect(issueDeLaSession({ aUnJeton: true, echec: reponseDuServeur(statut) })).toBe('anonyme');
  });

  it('une panne réseau → INDÉTERMINÉE, jamais anonyme', () => {
    // C'est le défaut rapporté : `.catch(() => null)` concluait « anonyme »,
    // donc l'app proposait une connexion dont elle n'avait pas besoin.
    expect(issueDeLaSession({ aUnJeton: true, echec: panneReseau() })).toBe('indeterminee');
  });

  it.each([500, 502, 503, 504, 429])('un %s du serveur → indéterminée', (statut) => {
    // Le serveur a bien renvoyé un code, mais il n'a pas répondu à la QUESTION :
    // « ce jeton est-il valide ? » reste sans réponse.
    expect(issueDeLaSession({ aUnJeton: true, echec: reponseDuServeur(statut) })).toBe('indeterminee');
  });

  it('une erreur sans `status` → indéterminée', () => {
    // Un délai dépassé, un abandon, une exception du client : aucun de ces cas
    // n'est une réponse.
    const sansReponse: unknown[] = [new Error('timeout'), 'une chaîne', {}, 42, undefined];
    for (const echec of sansReponse) {
      expect(issueDeLaSession({ aUnJeton: true, echec })).toBe('indeterminee');
    }
  });

  it('la vérification réussie → authentifiée', () => {
    expect(issueDeLaSession({ aUnJeton: true, echec: null })).toBe('authentifiee');
  });
});

describe('R18 ③ on ne jette pas une clé parce qu’on n’a pas pu essayer la porte', () => {
  it('un refus du serveur fait oublier les jetons', () => {
    expect(faudraOublierLesJetons(reponseDuServeur(401))).toBe(true);
    expect(faudraOublierLesJetons(reponseDuServeur(403))).toBe(true);
  });

  it('une panne réseau ne les touche PAS — c’était le second défaut', () => {
    // `doRefresh` portait le commentaire « on n'invalide PAS la session » et
    // rendait `false`, sur quoi `refreshSession` appelait `clearTokens()`.
    // Une intention n'est pas une garde (D246).
    expect(faudraOublierLesJetons(panneReseau())).toBe(false);
  });

  it.each([500, 503, 429])('ni un %s', (statut) => {
    expect(faudraOublierLesJetons(reponseDuServeur(statut))).toBe(false);
  });

  it('et une réussite non plus', () => {
    expect(faudraOublierLesJetons(null)).toBe(false);
  });
});

describe('R18 ④ la reprise est courte, bornée, et ne retarde aucun refus', () => {
  it('deux reprises au plus', () => {
    expect(peutReessayer(0)).toBe(true);
    expect(peutReessayer(DELAIS_DE_REPRISE_MS.length - 1)).toBe(true);
    expect(peutReessayer(DELAIS_DE_REPRISE_MS.length)).toBe(false);
  });

  it('les délais sont courts et croissants', () => {
    // Le cas visé est un réseau pas encore prêt au rechargement, pas une panne
    // durable : marteler est le travail du disjoncteur, pas celui-ci.
    expect(DELAIS_DE_REPRISE_MS[0]).toBeLessThanOrEqual(500);
    for (let i = 1; i < DELAIS_DE_REPRISE_MS.length; i += 1) {
      expect(DELAIS_DE_REPRISE_MS[i]).toBeGreaterThan(DELAIS_DE_REPRISE_MS[i - 1]);
    }
    // R18.6 — la somme reste sous la seconde et demie : au-delà, le remède
    // coûterait plus que le défaut.
    expect(DELAIS_DE_REPRISE_MS.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(1500);
  });

  it('le délai s’épuise proprement', () => {
    expect(delaiAvantLaReprise(0)).toBe(DELAIS_DE_REPRISE_MS[0]);
    expect(delaiAvantLaReprise(DELAIS_DE_REPRISE_MS.length)).toBeNull();
  });

  it('et un REFUS ne passe jamais par une reprise', () => {
    // R18.6 : une session réellement expirée mène à l'écran de connexion sans
    // attente perceptible. C'est garanti par l'issue, pas par le délai.
    expect(issueDeLaSession({ aUnJeton: true, echec: reponseDuServeur(401) })).toBe('anonyme');
  });
});

describe('R18 ⑤ `estUnRefusDuServeur` ne se laisse pas abuser', () => {
  it('un `status` qui n’est pas un nombre n’est pas une réponse', () => {
    expect(estUnRefusDuServeur({ status: '401' })).toBe(false);
  });

  it('ni un objet sans `status`', () => {
    expect(estUnRefusDuServeur({})).toBe(false);
    expect(estUnRefusDuServeur(new Error('x'))).toBe(false);
  });

  it('ni une valeur primitive', () => {
    for (const v of [null, undefined, 401, '401', true]) expect(estUnRefusDuServeur(v)).toBe(false);
  });
});
