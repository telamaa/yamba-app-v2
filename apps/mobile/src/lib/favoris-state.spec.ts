/**
 * favoris-state.spec.ts — le cœur d'un favori a un seul domicile (D148 1A)
 * ========================================================================
 * Cinq choses, et trois d'entre elles ne tiennent pas une RÈGLE mais une
 * PROPRIÉTÉ de mémoire — ce sont celles qui cassent en silence.
 *
 * ① **La règle de conflit** : l'écart local l'emporte sur ce que le serveur a
 *    dit, et « rien dit » n'est pas « retiré ». C'est la leçon de D106 : *quand
 *    on persiste un état, on se demande ce que sa valeur VIDE signifie.* Ici
 *    `null` = « le membre n'a rien fait sur ce trajet », `false` = « il l'a
 *    retiré ». Les confondre ferait disparaître de la liste des trajets que
 *    personne n'a touchés.
 *
 * ② **L'INSTANTANÉ EST STABLE PAR `Object.is`.** `useSyncExternalStore` compare
 *    ainsi ; un instantané qui change d'identité à chaque appel provoque une
 *    **boucle de rendu infinie**. C'est la raison pour laquelle ce fichier ne
 *    rend que des primitives, et c'est la fiche la plus utile du lot : le défaut
 *    ne se voit pas en lisant, il se voit en bouclant.
 *
 * ③ **UNE LECTURE N'ÉCRIT JAMAIS** (CQS, leçon D88). Une lecture qui prévient
 *    ses abonnés pendant un rendu fait lever React — « Cannot update a component
 *    while rendering a different component ». La fiche **compte** les
 *    notifications, comme D88 l'avait fait, plutôt que de le supposer.
 *
 * ④ **Une écriture qui ne change rien ne prévient personne** — sinon chaque
 *    toucher re-rend tous les écrans abonnés pour rien.
 *
 * ⑤ **Le retour arrière et l'annulation du toast sont LE MÊME geste.** Un seul
 *    mécanisme, deux usages : s'ils divergeaient, l'un des deux pourrirait.
 */
import {
  estFavori,
  lireLEcart,
  oublierLEcart,
  oublierTousLesFavoris,
  poserLEcart,
  subscribeFavoris,
  useFavori,
  versionDesFavoris,
} from './favoris-state';

const TRAJET = '64b0000000000000000000aa';
const AUTRE = '64b0000000000000000000bb';

beforeEach(() => {
  oublierTousLesFavoris();
});

describe('① la règle de conflit', () => {
  it('sans écart local, c’est le serveur qui parle', () => {
    expect(estFavori(TRAJET, true)).toBe(true);
    expect(estFavori(TRAJET, false)).toBe(false);
  });

  it('un serveur muet n’est pas un favori', () => {
    expect(estFavori(TRAJET, undefined)).toBe(false);
  });

  it('l’écart local l’emporte, dans les DEUX sens', () => {
    poserLEcart(TRAJET, true);
    expect(estFavori(TRAJET, false)).toBe(true);
    poserLEcart(TRAJET, false);
    expect(estFavori(TRAJET, true)).toBe(false);
  });

  /**
   * Le cas qui donne son sens à la règle. Si « rien dit » valait « retiré »,
   * l'écran Favoris viderait sa liste au premier rendu — tous les trajets que
   * le membre n'a pas touchés auraient un écart `false`.
   */
  it('« rien dit » (null) n’est PAS « retiré » (false)', () => {
    expect(lireLEcart(TRAJET)).toBeNull();
    poserLEcart(TRAJET, false);
    expect(lireLEcart(TRAJET)).toBe(false);
    expect(lireLEcart(TRAJET)).not.toBeNull();
  });

  it('un trajet n’influence pas son voisin', () => {
    poserLEcart(TRAJET, true);
    expect(estFavori(AUTRE, false)).toBe(false);
    expect(lireLEcart(AUTRE)).toBeNull();
  });
});

describe('② l’instantané est stable par Object.is', () => {
  it('deux lectures d’affilée rendent la MÊME valeur — sinon boucle infinie', () => {
    poserLEcart(TRAJET, true);
    expect(Object.is(estFavori(TRAJET, false), estFavori(TRAJET, false))).toBe(true);
    expect(Object.is(versionDesFavoris(), versionDesFavoris())).toBe(true);
    expect(Object.is(lireLEcart(TRAJET), lireLEcart(TRAJET))).toBe(true);
  });

  it('les lectures rendent des PRIMITIVES, jamais un objet', () => {
    poserLEcart(TRAJET, true);
    // Un objet ou un tableau rendrait une identité neuve à chaque appel.
    for (const v of [estFavori(TRAJET, false), lireLEcart(TRAJET), versionDesFavoris()]) {
      expect(['boolean', 'number', 'object']).toContain(typeof v);
      if (typeof v === 'object') expect(v).toBeNull(); // seul `null` est admis
    }
  });

  it('la version ne bouge QUE sur une écriture effective', () => {
    const avant = versionDesFavoris();
    poserLEcart(TRAJET, true);
    const apres = versionDesFavoris();
    expect(apres).toBeGreaterThan(avant);
    poserLEcart(TRAJET, true); // même valeur
    expect(versionDesFavoris()).toBe(apres);
  });
});

describe('③ une lecture n’écrit jamais, et ④ une écriture inutile ne prévient personne', () => {
  function compterLesNotifications(geste: () => void): number {
    let n = 0;
    const stop = subscribeFavoris(() => {
      n += 1;
    });
    geste();
    stop();
    return n;
  }

  it('lire ne prévient AUCUN abonné', () => {
    poserLEcart(TRAJET, true);
    const n = compterLesNotifications(() => {
      estFavori(TRAJET, false);
      lireLEcart(TRAJET);
      versionDesFavoris();
      estFavori(AUTRE, undefined);
    });
    expect(n).toBe(0);
  });

  it('poser la même valeur ne prévient personne', () => {
    poserLEcart(TRAJET, true);
    expect(compterLesNotifications(() => poserLEcart(TRAJET, true))).toBe(0);
  });

  it('oublier un écart inexistant ne prévient personne', () => {
    expect(compterLesNotifications(() => oublierLEcart(AUTRE))).toBe(0);
  });

  it('tout oublier quand il n’y a rien ne prévient personne', () => {
    expect(compterLesNotifications(() => oublierTousLesFavoris())).toBe(0);
  });

  it('… mais un vrai changement prévient UNE fois, pas deux', () => {
    expect(compterLesNotifications(() => poserLEcart(TRAJET, true))).toBe(1);
    expect(compterLesNotifications(() => oublierLEcart(TRAJET))).toBe(1);
  });

  it('se désabonner coupe vraiment', () => {
    let n = 0;
    const stop = subscribeFavoris(() => {
      n += 1;
    });
    stop();
    poserLEcart(TRAJET, true);
    expect(n).toBe(0);
  });
});

describe('⑤ le retour arrière et l’annulation sont le même geste', () => {
  /**
   * `oublierLEcart` RETIRE l'écart au lieu de l'inverser : inverser supposerait
   * qu'on connaît l'état d'origine, alors que la carte le porte déjà
   * (`trip.isFavorite`). *On n'invente pas une vérité qu'on a déjà sous la main.*
   */
  it('après un échec API, on rend la main au serveur', () => {
    poserLEcart(TRAJET, true);
    oublierLEcart(TRAJET);
    expect(lireLEcart(TRAJET)).toBeNull();
    expect(estFavori(TRAJET, false)).toBe(false); // le serveur reprend la parole
    expect(estFavori(TRAJET, true)).toBe(true);
  });

  it('« Annuler » depuis le toast fait exactement la même chose', () => {
    poserLEcart(TRAJET, false); // retiré depuis la liste
    expect(estFavori(TRAJET, true)).toBe(false);
    oublierLEcart(TRAJET); // Annuler
    expect(estFavori(TRAJET, true)).toBe(true);
  });

  it('la déconnexion oublie tout — un favori dit quelque chose de qui l’a posé', () => {
    poserLEcart(TRAJET, true);
    poserLEcart(AUTRE, false);
    oublierTousLesFavoris();
    expect(lireLEcart(TRAJET)).toBeNull();
    expect(lireLEcart(AUTRE)).toBeNull();
  });
});

describe('le hook existe et s’appuie sur le magasin', () => {
  it('useFavori est exporté et n’est pas la fonction pure', () => {
    // Le harnais ne rend aucun composant (frontière A223) : on vérifie le
    // CÂBLAGE, pas le rendu — qu'un hook existe, distinct de la lecture pure.
    expect(typeof useFavori).toBe('function');
    expect(useFavori).not.toBe(estFavori);
  });
});
