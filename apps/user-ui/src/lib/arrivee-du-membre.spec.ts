/**
 * arrivee-du-membre.spec.ts — **R00.5, le geste d'arrivée**
 * ==========================================================
 * `clesAMigrer` et `clesDesAutresMembres` sont déjà éprouvées comme règles
 * pures. Ces fiches éprouvent le **geste** : ce qui est réellement écrit, lu et
 * effacé dans un magasin, à travers `accueillirLeMembre`.
 *
 * *Deux fonctions d'accord sur un nom ne disent rien de ce qu'un appel fait* —
 * la leçon de D246.
 */
import { accueillirLeMembre, nettoyerLaSession } from './nettoyage-de-session';
import { CLES_DAPPAREIL, cleCloisonnee } from './cloisonnement-par-membre';

const A = '69e2847355ce6c6ed0c24eea';
const B = '6a5c1d3b8faeca66b436c0eb';

function magasinFactice(contenu: Record<string, string> = {}) {
  const donnees = new Map(Object.entries(contenu));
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

function poserLeNavigateur(magasin: ReturnType<typeof magasinFactice>) {
  // Les deux magasins pointent sur le même faux : le module les parcourt tous
  // les deux, et une clé effacée deux fois ne doit pas être comptée deux fois.
  (globalThis as { window?: unknown }).window = { localStorage: magasin, sessionStorage: magasin };
}

afterEach(() => {
  delete (globalThis as { window?: unknown }).window;
});

describe('R00.5 — à l’arrivée, l’espace du visiteur DÉMÉNAGE', () => {
  it('le brouillon commencé sans compte suit le membre qui se connecte', () => {
    const anonyme = cleCloisonnee(null, 'yamba:form:booking-wizard:t1');
    const magasin = magasinFactice({ [anonyme]: '{"poids":3}' });
    poserLeNavigateur(magasin);

    accueillirLeMembre(B);

    expect(magasin.getItem(anonyme)).toBeNull();
    expect(magasin.getItem(cleCloisonnee(B, 'yamba:form:booking-wizard:t1'))).toBe('{"poids":3}');
  });

  it('et ce que le membre avait déjà GAGNE sur ce qu’il a fait en visiteur', () => {
    const anonyme = cleCloisonnee(null, 'yamba:form:x');
    const sienne = cleCloisonnee(B, 'yamba:form:x');
    const magasin = magasinFactice({ [anonyme]: 'avant', [sienne]: 'apres' });
    poserLeNavigateur(magasin);

    accueillirLeMembre(B);

    expect(magasin.getItem(sienne)).toBe('apres');
  });
});

describe('R00.5 — à l’arrivée, les espaces des AUTRES partent', () => {
  it('les clés de A sont purgées quand B arrive', () => {
    const deA = cleCloisonnee(A, 'yamba:form:x');
    const deB = cleCloisonnee(B, 'yamba:form:x');
    const magasin = magasinFactice({ [deA]: '1', [deB]: '2' });
    poserLeNavigateur(magasin);

    const { purgees } = accueillirLeMembre(B);

    expect(magasin.getItem(deA)).toBeNull();
    expect(magasin.getItem(deB)).toBe('2');
    // Comptée UNE fois, bien que les deux magasins soient parcourus.
    expect(purgees).toEqual([deA]);
  });

  it('les clés d’APPAREIL ne sont jamais touchées', () => {
    const contenu: Record<string, string> = {};
    for (const cle of CLES_DAPPAREIL) contenu[cle] = 'garde-moi';
    const magasin = magasinFactice(contenu);
    poserLeNavigateur(magasin);

    accueillirLeMembre(B);

    for (const cle of CLES_DAPPAREIL) expect(magasin.getItem(cle)).toBe('garde-moi');
  });

  it('un identifiant vide ne déclenche rien du tout', () => {
    // Un `/auth/me` qui rendrait une forme inattendue ne doit pas provoquer de
    // purge : ne rien faire est toujours le repli sûr.
    const deA = cleCloisonnee(A, 'yamba:form:x');
    const magasin = magasinFactice({ [deA]: '1' });
    poserLeNavigateur(magasin);

    expect(accueillirLeMembre('   ')).toEqual({ migrees: [], purgees: [] });
    expect(magasin.getItem(deA)).toBe('1');
  });

  it('et un navigateur absent ne fait jeter personne', () => {
    delete (globalThis as { window?: unknown }).window;
    expect(() => accueillirLeMembre(B)).not.toThrow();
  });
});

describe('R00.5 — le DÉPART efface tout espace, y compris celui du visiteur', () => {
  it('une famille de clés qui n’est dans aucune liste part quand même', () => {
    // C'est le défaut que ce lot ferme : trois familles de clés DYNAMIQUES ne
    // pouvaient figurer dans la liste fixe de D170 et survivaient donc.
    const inconnue = cleCloisonnee(A, 'une.famille.inventee.demain:42');
    const anonyme = cleCloisonnee(null, 'yamba:form:x');
    const magasin = magasinFactice({ [inconnue]: '1', [anonyme]: '2', theme: 'dark' });
    poserLeNavigateur(magasin);

    nettoyerLaSession({ clear: () => undefined });

    expect(magasin.getItem(inconnue)).toBeNull();
    expect(magasin.getItem(anonyme)).toBeNull();
    // Et l'apparence du navigateur survit : se déconnecter ne change pas le
    // thème de l'écran qu'on tient (arbitrage D147).
    expect(magasin.getItem('theme')).toBe('dark');
  });
});
