/**
 * segment-d-ouverture.spec.ts — la règle d'ouverture des listes d'Activité (D150)
 */
import {
  afficheLeCompte,
  segmentDOuverture,
  segmentsVisibles,
} from './segment-d-ouverture';
import { SECTIONS as SECTIONS_ENVOIS } from './mes-envois';
import { SECTIONS as SECTIONS_TRAJETS } from './mes-trajets';
import { SECTIONS as SECTIONS_DEMANDES } from './mes-demandes';

describe('le segment ouvert est celui qui demande un geste', () => {
  const sections = ['aTraiter', 'enCours', 'passes'] as const;

  it('s’ouvre sur la première section quand elle a du contenu', () => {
    expect(segmentDOuverture(sections, (s) => (s === 'aTraiter' ? 2 : 9))).toBe('aTraiter');
  });

  it('passe à la suivante quand la première est vide', () => {
    // *Un écran qui s'ouvre sur une liste vide alors qu'une autre section a du
    // contenu ment sur l'état du compte.*
    expect(segmentDOuverture(sections, (s) => (s === 'enCours' ? 3 : 0))).toBe('enCours');
  });

  it('va jusqu’à la dernière si c’est la seule qui porte quelque chose', () => {
    expect(segmentDOuverture(sections, (s) => (s === 'passes' ? 1 : 0))).toBe('passes');
  });

  it('rend la PREMIÈRE quand tout est vide, jamais `undefined`', () => {
    // Un écran sans segment choisi n'a rien à peindre ; l'état vide d'une
    // section NOMMÉE est plus clair qu'un écran sans titre.
    expect(segmentDOuverture(sections, () => 0)).toBe('aTraiter');
  });

  it('respecte l’ORDRE donné, pas le plus gros compte', () => {
    // La section qui demande un geste gagne même si une autre est plus remplie :
    // on ouvre sur ce qui attend le membre, pas sur ce qui est volumineux.
    expect(segmentDOuverture(sections, (s) => (s === 'aTraiter' ? 1 : 40))).toBe('aTraiter');
  });
});

describe('la règle sert les TROIS listes sans en nommer une seule', () => {
  // Si une liste change ses sections, c'est ici qu'on doit le voir : le module
  // est générique, mais les trois catalogues réels doivent rester compatibles
  // avec sa signature (au moins une section, la première demandant un geste).
  it.each([
    ['envois', SECTIONS_ENVOIS, 'aTraiter'],
    ['trajets', SECTIONS_TRAJETS, 'aFinaliser'],
    ['demandes', SECTIONS_DEMANDES, 'aRepondre'],
  ])('%s : au moins une section, et la première demande un geste', (_nom, sections, premiere) => {
    expect(sections.length).toBeGreaterThanOrEqual(2);
    expect(sections[0]).toBe(premiere);
  });

  it('et le choix par défaut de chaque liste est bien sa première section pleine', () => {
    const envois = segmentDOuverture(
      SECTIONS_ENVOIS as unknown as readonly [string, ...string[]],
      (s) => (s === 'enCours' ? 5 : 0)
    );
    expect(envois).toBe('enCours');
  });
});

describe('un compteur n’apparaît qu’à partir de UN', () => {
  it('zéro ne s’affiche pas — un signal toujours présent n’est pas un signal', () => {
    expect(afficheLeCompte(0)).toBe(false);
  });

  it('un et au-delà s’affichent', () => {
    expect(afficheLeCompte(1)).toBe(true);
    expect(afficheLeCompte(42)).toBe(true);
  });

  it('un négatif est REFUSÉ, pas affiché', () => {
    // Un compte ne peut pas être négatif : l'afficher ferait passer un défaut
    // de calcul pour une donnée.
    expect(afficheLeCompte(-1)).toBe(false);
  });

  it('NaN est refusé — toute comparaison avec NaN est fausse', () => {
    // Le défaut de `formatExpiresIn` (A224 lot 3) : `NaN > 0` est faux, donc le
    // garde tient déjà — la fiche l'épingle pour qu'un refactor ne l'inverse pas.
    expect(afficheLeCompte(Number.NaN)).toBe(false);
  });
});

describe('un segment vide reste atteignable', () => {
  it('aucun segment n’est retiré de la rangée', () => {
    // Le masquer le ferait disparaître sous le doigt du membre entre deux
    // chargements, et la largeur des autres sauterait.
    const sections = ['aTraiter', 'enCours', 'passes'] as const;
    expect(segmentsVisibles(sections)).toHaveLength(3);
    expect(segmentsVisibles(sections)).toEqual(sections);
  });
});
