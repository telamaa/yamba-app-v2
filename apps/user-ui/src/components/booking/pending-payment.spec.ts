/**
 * pending-payment.spec.ts — **R00.5, la preuve de bout en bout**
 * ===============================================================
 * Les fiches de `cloisonnement-par-membre` prouvent que les NOMS de clés
 * diffèrent. Celle-ci prouve ce qui compte vraiment : **B ne lit pas le dossier
 * de A**, à travers les fonctions réelles et un vrai magasin de clés-valeurs.
 *
 * *Deux fonctions d'accord sur un nom ne disent rien de ce qu'un appel rend* —
 * c'est la leçon de D246, où vingt fiches fabriquaient la réponse du serveur et
 * se trompaient ensemble.
 *
 * **Pourquoi ce fichier n'existait pas, et c'est un constat.** Ces trois
 * fonctions décident si un paiement **déjà autorisé** est repris après un retour
 * de Stripe. Elles n'avaient **aucune fiche** avant R00.5 — mesuré au `grep`.
 *
 * Le harnais est en `testEnvironment: node` : il n'y a pas de `window`. On en
 * pose un minimal (un `Map`), ce qui reste de la logique pure — aucun composant
 * n'est rendu, la frontière A224 tient.
 */
import {
  PENDING_PAYMENT_TTL_MS,
  clearPendingPayment,
  readPendingPayment,
  savePendingPayment,
} from './pending-payment';

const A = '69e2847355ce6c6ed0c24eea';
const B = '6a5c1d3b8faeca66b436c0eb';
const TRAJET = '6b0b8a5c3e9e479efddb1e20';

/** Un magasin de clés-valeurs qui se comporte comme `sessionStorage`. */
function magasinFactice() {
  const donnees = new Map<string, string>();
  return {
    donnees,
    getItem: (c: string) => donnees.get(c) ?? null,
    setItem: (c: string, v: string) => void donnees.set(c, v),
    removeItem: (c: string) => void donnees.delete(c),
    get length() {
      return donnees.size;
    },
    key: (i: number) => [...donnees.keys()][i] ?? null,
    clear: () => donnees.clear(),
  };
}

let magasin: ReturnType<typeof magasinFactice>;

beforeEach(() => {
  magasin = magasinFactice();
  (globalThis as { window?: unknown }).window = { sessionStorage: magasin };
});

afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
});

const dossier = {
  tripId: TRAJET,
  paymentIntentId: 'pi_123',
  photoUrls: ['https://ik.imagekit.io/telamaa/a.jpg'],
  totalCents: 2800,
};

describe('R00.5 — le dossier d’attente d’un membre est invisible aux autres', () => {
  it('B ne lit PAS le dossier que A vient d’écrire', () => {
    savePendingPayment(A, dossier);
    expect(readPendingPayment(A, TRAJET)).not.toBeNull();
    // Le cœur du lot : même onglet, même trajet, autre compte.
    expect(readPendingPayment(B, TRAJET)).toBeNull();
  });

  it('et un VISITEUR ne lit pas non plus celui d’un membre', () => {
    savePendingPayment(A, dossier);
    expect(readPendingPayment(null, TRAJET)).toBeNull();
  });

  it('chacun garde le sien quand les deux ont écrit', () => {
    savePendingPayment(A, { ...dossier, paymentIntentId: 'pi_de_A' });
    savePendingPayment(B, { ...dossier, paymentIntentId: 'pi_de_B' });
    expect(readPendingPayment(A, TRAJET)?.paymentIntentId).toBe('pi_de_A');
    expect(readPendingPayment(B, TRAJET)?.paymentIntentId).toBe('pi_de_B');
  });

  it('effacer celui de A laisse celui de B intact', () => {
    savePendingPayment(A, dossier);
    savePendingPayment(B, dossier);
    clearPendingPayment(A, TRAJET);
    expect(readPendingPayment(A, TRAJET)).toBeNull();
    expect(readPendingPayment(B, TRAJET)).not.toBeNull();
  });

  it('aucune clé NUE n’est écrite — ce serait le défaut d’origine', () => {
    savePendingPayment(A, dossier);
    const clés = [...magasin.donnees.keys()];
    expect(clés).toHaveLength(1);
    expect(clés[0]).not.toBe(`yamba.booking.pendingPayment:${TRAJET}`);
    expect(clés[0]).toContain(A);
  });
});

describe('R00.5 — les gardes d’origine du dossier tiennent toujours', () => {
  // Le cloisonnement ne doit RIEN changer aux règles existantes : un lot qui
  // range ne doit pas déplacer une décision au passage.
  it('un dossier périmé n’est pas rendu', () => {
    savePendingPayment(A, dossier, 1_000);
    expect(readPendingPayment(A, TRAJET, 1_000 + PENDING_PAYMENT_TTL_MS + 1)).toBeNull();
  });

  it('un dossier encore frais est rendu', () => {
    savePendingPayment(A, dossier, 1_000);
    expect(readPendingPayment(A, TRAJET, 1_000 + PENDING_PAYMENT_TTL_MS - 1)).not.toBeNull();
  });

  it('un dossier qui parle d’un autre trajet n’est pas rendu', () => {
    savePendingPayment(A, dossier);
    expect(readPendingPayment(A, 'un-autre-trajet')).toBeNull();
  });

  it('et un stockage absent ne fait jeter personne', () => {
    delete (globalThis as { window?: unknown }).window;
    expect(() => savePendingPayment(A, dossier)).not.toThrow();
    expect(readPendingPayment(A, TRAJET)).toBeNull();
    expect(() => clearPendingPayment(A, TRAJET)).not.toThrow();
  });
});
