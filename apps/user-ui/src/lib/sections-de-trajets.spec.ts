/**
 * sections-de-trajets.spec.ts — le classement de « Mes trajets », côté SITE (D238).
 * ===================================================================================
 * Le module est **dupliqué octet pour octet** avec le téléphone, et une fiche du
 * harnais mobile compare les deux copies. Celle-ci garde le COMPORTEMENT de ce
 * côté — pour la raison qu'A224 énonce : *une comparaison octet pour octet
 * garde l'ÉGALITÉ de deux fichiers, jamais le comportement d'une règle ; une
 * règle fausse des deux côtés resterait verte.*
 *
 * Elle vise en plus les **deux défauts qui étaient propres au site** : le tri
 * sans l'heure, et la date absente qui remontait PREMIÈRE.
 */
import {
  SECTIONS_DE_TRAJETS,
  cleDeTri,
  compteEnCours,
  departEstPasse,
  grouperLesTrajets,
  sectionDuTrajet,
} from '@/lib/sections-de-trajets';

const MAINTENANT = new Date('2026-12-06T12:00:00Z');
const HIER = '2026-12-05';
const AUJOURDHUI = '2026-12-06';
const DEMAIN = '2026-12-07';

const trajet = (
  statut: string,
  dateDepart: string | null = null,
  heureDepart: string | null = null
) => ({ statut, dateDepart, heureDepart });

describe('D238 ① le départ est-il passé ?', () => {
  it('oui après la FIN du jour de départ, non pendant', () => {
    // On juge le JOUR, pas la minute : un trajet parti ce matin reste en ligne
    // jusqu'à la fin de sa journée. Basculer à l'heure exacte le ferait
    // disparaître pendant que le Voyageur est encore à l'aéroport.
    expect(departEstPasse(AUJOURDHUI, MAINTENANT)).toBe(false);
    expect(departEstPasse(HIER, MAINTENANT)).toBe(true);
    expect(departEstPasse(DEMAIN, MAINTENANT)).toBe(false);
  });

  it('une date absente ou illisible n’est PAS un départ passé', () => {
    // Un brouillon sans date attend une saisie, il n'appartient pas à
    // l'historique. *Dans le doute, l'option qui reste juste si la réponse est
    // l'inverse.*
    expect(departEstPasse(null, MAINTENANT)).toBe(false);
    expect(departEstPasse('', MAINTENANT)).toBe(false);
    expect(departEstPasse('le 6 décembre', MAINTENANT)).toBe(false);
  });
});

describe('D238 ② la section — le statut ne suffit pas', () => {
  it('trois sections, dans cet ordre', () => {
    expect(SECTIONS_DE_TRAJETS).toEqual(['aFinaliser', 'enLigne', 'passes']);
  });

  it('un PUBLIÉ dont le départ est passé quitte « en ligne »', () => {
    expect(sectionDuTrajet(trajet('PUBLISHED', DEMAIN), MAINTENANT)).toBe('enLigne');
    expect(sectionDuTrajet(trajet('PUBLISHED', HIER), MAINTENANT)).toBe('passes');
  });

  it('une PAUSE est « à finaliser » : elle est invisible des Expéditeurs', () => {
    expect(sectionDuTrajet(trajet('PAUSED', DEMAIN), MAINTENANT)).toBe('aFinaliser');
    expect(sectionDuTrajet(trajet('DRAFT'), MAINTENANT)).toBe('aFinaliser');
  });

  it('tout le reste est passé, y compris un statut INCONNU', () => {
    // Un statut ajouté demain et non classé ne doit pas se retrouver annoncé
    // « en ligne » : l'historique est le repli qui ne promet rien.
    for (const statut of ['COMPLETED', 'CANCELLED', 'ARCHIVED', 'UNE_NOUVEAUTE']) {
      expect(sectionDuTrajet(trajet(statut, DEMAIN), MAINTENANT)).toBe('passes');
    }
  });
});

describe('D238 ③ LES DEUX DÉFAUTS DU SITE', () => {
  it('L’HEURE DÉPARTAGE deux trajets du même jour — le site l’ignorait', () => {
    // `(a.departureDateLocal ?? "").localeCompare(…)` comparait la date SEULE :
    // deux trajets du même jour sortaient dans l'ordre du serveur, c'est-à-dire
    // par date de création.
    const groupes = grouperLesTrajets(
      [
        { ...trajet('PUBLISHED', DEMAIN, '20:30'), id: 'soir' },
        { ...trajet('PUBLISHED', DEMAIN, '06:15'), id: 'matin' },
      ],
      MAINTENANT
    );
    expect(groupes[0].trajets.map((t) => t.id)).toEqual(['matin', 'soir']);
  });

  it('UNE DATE ABSENTE PASSE EN DERNIER, jamais en tête', () => {
    // Le défaut : la clé valait la chaîne VIDE, qui remonte première en ordre
    // croissant — un trajet sans date s'affichait donc avant le prochain
    // départ. *Une clé de tri qui vaut la chaîne vide ne trie pas : elle met en
    // tête.*
    const groupes = grouperLesTrajets(
      [
        { ...trajet('PUBLISHED', null), id: 'sans' },
        { ...trajet('PUBLISHED', DEMAIN), id: 'avec' },
      ],
      MAINTENANT
    );
    expect(groupes[0].trajets.map((t) => t.id)).toEqual(['avec', 'sans']);
  });

  it('et en ordre DÉCROISSANT aussi : « passés » ne commence pas par un sans-date', () => {
    const groupes = grouperLesTrajets(
      [
        { ...trajet('COMPLETED', null), id: 'sans' },
        { ...trajet('COMPLETED', HIER), id: 'avec' },
      ],
      MAINTENANT
    );
    expect(groupes[0].trajets.map((t) => t.id)).toEqual(['avec', 'sans']);
  });

  it('la clé de tri complète l’heure manquante, au lieu de comparer un préfixe', () => {
    // « 2026-12-09 » et « 2026-12-09T08:00 » se comparent comme un préfixe :
    // le premier gagnerait toujours. On complète donc à minuit.
    expect(cleDeTri(trajet('PUBLISHED', DEMAIN))).toBe('2026-12-07T00:00');
    expect(cleDeTri(trajet('PUBLISHED', DEMAIN, '08:00'))).toBe('2026-12-07T08:00');
    expect(cleDeTri(trajet('PUBLISHED', DEMAIN, 'nawak'))).toBe('2026-12-07T00:00');
    expect(cleDeTri(trajet('DRAFT', null))).toBeNull();
  });
});

describe('D238 ④ le groupement', () => {
  it('garde l’ordre des sections et retire les vides', () => {
    const groupes = grouperLesTrajets(
      [
        { ...trajet('COMPLETED', HIER), id: 'c' },
        { ...trajet('PUBLISHED', DEMAIN), id: 'b' },
        { ...trajet('DRAFT'), id: 'a' },
      ],
      MAINTENANT
    );
    expect(groupes.map((g) => g.section)).toEqual(['aFinaliser', 'enLigne', 'passes']);
  });

  it('« en ligne » croissant, « passés » décroissant', () => {
    const groupes = grouperLesTrajets(
      [
        { ...trajet('PUBLISHED', '2026-12-20'), id: 'tard' },
        { ...trajet('PUBLISHED', DEMAIN), id: 'tot' },
        { ...trajet('PUBLISHED', '2026-10-01'), id: 'vieux' },
        { ...trajet('PUBLISHED', HIER), id: 'recent' },
      ],
      MAINTENANT
    );
    const par = Object.fromEntries(groupes.map((g) => [g.section, g.trajets.map((t) => t.id)]));
    expect(par.enLigne).toEqual(['tot', 'tard']);
    expect(par.passes).toEqual(['recent', 'vieux']);
  });

  it('les brouillons gardent l’ordre du serveur', () => {
    // Un brouillon n'a souvent pas de date : le trier par une valeur absente
    // reviendrait à ne pas le trier, en prétendant le faire.
    const groupes = grouperLesTrajets(
      [
        { ...trajet('DRAFT', '2027-01-01'), id: 'recent' },
        { ...trajet('DRAFT', DEMAIN), id: 'vieux' },
      ],
      MAINTENANT
    );
    expect(groupes[0].trajets.map((t) => t.id)).toEqual(['recent', 'vieux']);
  });

  it('aucun trajet : aucun groupe', () => {
    expect(grouperLesTrajets([], MAINTENANT)).toEqual([]);
  });

  it('elle ne modifie pas la liste reçue', () => {
    const entree = [
      { ...trajet('PUBLISHED', '2026-12-20'), id: 'tard' },
      { ...trajet('PUBLISHED', DEMAIN), id: 'tot' },
    ];
    grouperLesTrajets(entree, MAINTENANT);
    expect(entree.map((t) => t.id)).toEqual(['tard', 'tot']);
  });
});

describe('D238 ⑤ le compte en cours', () => {
  it('un trajet PARTI ne compte plus', () => {
    expect(compteEnCours([trajet('PUBLISHED', HIER)], MAINTENANT)).toBe(0);
    expect(compteEnCours([trajet('PUBLISHED', DEMAIN)], MAINTENANT)).toBe(1);
  });

  it('une pause compte : elle attend un geste, elle n’est pas finie', () => {
    expect(compteEnCours([trajet('PAUSED', DEMAIN), trajet('DRAFT')], MAINTENANT)).toBe(2);
  });

  it('zéro est un vrai zéro', () => {
    expect(compteEnCours([], MAINTENANT)).toBe(0);
    expect(compteEnCours([trajet('ARCHIVED')], MAINTENANT)).toBe(0);
  });
});
