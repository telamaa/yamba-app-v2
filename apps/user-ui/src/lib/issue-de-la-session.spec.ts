/**
 * issue-de-la-session.spec.ts — **R18.4**, le jumeau du site
 * ===========================================================
 * Les fiches épinglent la **distinction** — « on m'a dit non » contre « je n'ai
 * pas pu demander » — et acceptent les **deux formes d'erreur** que le site
 * rencontre : celle d'axios (`error.response.status`) et la forme plate.
 */
import {
  REFUS_DU_SERVEUR,
  estUnRefusDuServeur,
  faudraAnnoncerLExpiration,
  faudraOublierLaMarque,
} from './issue-de-la-session';

/** La forme d'axios : le code vit dans `response.status`. */
const reponseAxios = (status: number) => Object.assign(new Error(`HTTP ${status}`), { response: { status } });
/** La forme plate, qu'un autre client pourrait servir. */
const reponsePlate = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status });
const panneReseau = () => new TypeError('Network Error');

describe('R18.4 ① une RÉPONSE du serveur conclut, un SILENCE non', () => {
  it.each([...REFUS_DU_SERVEUR])('le serveur répond %s → on annonce l’expiration', (statut) => {
    expect(faudraAnnoncerLExpiration(reponseAxios(statut))).toBe(true);
  });

  it('une panne réseau n’annonce RIEN — c’était le défaut', () => {
    // Le `catch` de l'intercepteur ouvrait « ta session a expiré » sur n'importe
    // quel échec. Les jetons du site vivent dans des cookies : ils survivaient,
    // donc un membre connecté lisait qu'il ne l'était plus.
    expect(faudraAnnoncerLExpiration(panneReseau())).toBe(false);
  });

  it.each([500, 502, 503, 504, 429, 0])('ni un %s', (statut) => {
    expect(faudraAnnoncerLExpiration(reponseAxios(statut))).toBe(false);
  });

  it('la marque de session suit la même règle', () => {
    // L'effacer sur un silence ferait perdre, au prochain vrai refus,
    // l'information qui distingue un membre déconnecté d'un visiteur
    // (ANO-WEB-01).
    expect(faudraOublierLaMarque(reponseAxios(401))).toBe(true);
    expect(faudraOublierLaMarque(panneReseau())).toBe(false);
  });
});

describe('R18.4 ② la règle reconnaît les deux formes d’erreur', () => {
  it.each([...REFUS_DU_SERVEUR])('forme axios, %s', (statut) => {
    expect(estUnRefusDuServeur(reponseAxios(statut))).toBe(true);
  });

  it.each([...REFUS_DU_SERVEUR])('forme plate, %s', (statut) => {
    // *Une règle qui ne reconnaît qu'une bibliothèque devient fausse le jour où
    // l'on en change* — et le téléphone utilise déjà la forme plate.
    expect(estUnRefusDuServeur(reponsePlate(statut))).toBe(true);
  });

  it('et ne se laisse pas abuser', () => {
    expect(estUnRefusDuServeur({ response: { status: '401' } })).toBe(false);
    expect(estUnRefusDuServeur({ response: {} })).toBe(false);
    expect(estUnRefusDuServeur({})).toBe(false);
    for (const v of [null, undefined, 401, '401', true]) expect(estUnRefusDuServeur(v)).toBe(false);
  });
});
