/**
 * gabarit-de-reglages.spec.ts — ce qui fait qu'une liste « ressemble » au système (D149)
 * ======================================================================================
 * Trois choses, et la première est celle qu'on rate le plus souvent.
 *
 * ① **LE SÉPARATEUR EST EN RETRAIT, ET SON RETRAIT EST DÉRIVÉ.** Un séparateur
 *    pleine largeur découpe un bloc en tranches ; en retrait, il laisse le bloc
 *    se lire comme un tout dont les lignes se suivent. Et il est **calculé** à
 *    partir de la taille de l'icône : *un nombre dérivé ne dérive pas de celui
 *    dont il dépend.* Si quelqu'un agrandit l'icône un jour, le séparateur suit
 *    sans qu'on y pense — c'est la leçon de D110 appliquée à une liste.
 *
 * ② **LA DERNIÈRE RANGÉE D'UN BLOC NE PORTE PAS DE SÉPARATEUR.** Sinon une ligne
 *    flotte au-dessus du bord arrondi. C'est un pixel, et c'est ce pixel qui
 *    trahit une liste dessinée à la main.
 *
 * ③ **UNE RANGÉE DIT UNE SEULE CHOSE À DROITE.** Valeur, contrôle, ou rien. Une
 *    rangée qui porte les deux demande au lecteur de deviner lequel répond au
 *    toucher — et c'est la famille de D100 : *un contrôle qui affirme deux
 *    choses n'en affirme aucune.*
 */
import {
  COTE_DE_LICONE,
  ECART_ICONE_LIBELLE,
  ESPACE_ENTRE_BLOCS,
  HAUTEUR_DE_RANGEE,
  RAYON_DE_BLOC,
  RETRAIT_DE_SEPARATEUR,
  porteUnSeparateur,
  rangeeValide,
} from './gabarit-de-reglages';

describe('① le retrait du séparateur est DÉRIVÉ, pas écrit', () => {
  it('il vaut exactement l’icône plus son écart', () => {
    expect(RETRAIT_DE_SEPARATEUR).toBe(COTE_DE_LICONE + ECART_ICONE_LIBELLE);
  });

  it('… donc il n’est pas un littéral indépendant', () => {
    // Si quelqu'un remplace la dérivation par un nombre en dur, cette fiche
    // reste verte — mais la SUIVANTE tombe dès que l'icône change. C'est elle
    // qui tient la relation, pas celle-ci.
    expect(RETRAIT_DE_SEPARATEUR).toBeGreaterThan(COTE_DE_LICONE);
  });
});

describe('② la dernière rangée d’un bloc ne porte pas de séparateur', () => {
  it.each([
    [0, 3, true],
    [1, 3, true],
    [2, 3, false],
    [0, 1, false],
  ])('rangée %i sur %i → séparateur = %p', (index, total, attendu) => {
    expect(porteUnSeparateur(index, total)).toBe(attendu);
  });

  it('un bloc d’une seule rangée n’a aucun séparateur', () => {
    expect(porteUnSeparateur(0, 1)).toBe(false);
  });

  it('un bloc VIDE ne jette pas — il ne rend simplement rien', () => {
    expect(porteUnSeparateur(0, 0)).toBe(false);
  });
});

describe('③ une rangée dit UNE seule chose à droite', () => {
  it.each([
    [{}, true],
    [{ valeur: 'Clair' }, true],
    [{ controle: true }, true],
    [{ valeur: 'Clair', controle: true }, false],
  ])('%p → valide = %p', (droite, attendu) => {
    expect(rangeeValide(droite as { valeur?: string; controle?: boolean })).toBe(attendu);
  });

  it('une valeur VIDE reste une valeur — elle occupe la droite', () => {
    // `''` n'est pas `undefined` : une rangée dont la valeur est en cours de
    // chargement garde sa place, elle ne devient pas une rangée à chevron seul
    // qui sauterait en largeur quand la valeur arrive.
    expect(rangeeValide({ valeur: '', controle: true })).toBe(false);
  });
});

describe('les mesures tiennent les deux doctrines à la fois', () => {
  it('la rangée fait 44 pt — la cible d’Apple, contenue dans les 48 dp de Material', () => {
    expect(HAUTEUR_DE_RANGEE).toBe(44);
    // 48 est la cible de Material. Une rangée de 44 plus son padding vertical
    // l'atteint ; viser 48 d'emblée donnerait des listes trop aérées sur iOS.
    expect(HAUTEUR_DE_RANGEE).toBeLessThan(48);
  });

  it('l’espace entre blocs est FRANC — c’est lui qui dit « autre sujet »', () => {
    expect(ESPACE_ENTRE_BLOCS).toBeGreaterThanOrEqual(RAYON_DE_BLOC * 2);
  });

  it('le rayon d’un bloc est celui des cartes de trajet — une seule langue de formes', () => {
    expect(RAYON_DE_BLOC).toBe(12);
  });
});
