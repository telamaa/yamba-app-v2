/**
 * pastilles-en-lignes.spec.ts — « les trois premières lignes » (R29, D286)
 * ========================================================================
 * Frontière A223 : aucun rendu. Ce qui est éprouvé est la **règle de
 * regroupement**, parce que c'est elle qui décide ce que le membre voit —
 * l'écran ne fait que mesurer et obéir.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  LIGNES_VISIBLES,
  REPLI_MINIMAL,
  TOLERANCE_DE_LIGNE,
  repartirParLignes,
  vautLaPeineDeReplier,
} from './pastilles-en-lignes';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const RACINE = join(__dirname, '../../../..');
const lire = (p: string) => readFileSync(join(RACINE, p), 'utf-8');

const FICHE = 'apps/mobile/src/app/trip/[id].tsx';
const REGLE = 'apps/mobile/src/lib/pastilles-en-lignes.ts';

/** Quatre lignes de deux pastilles, comme à l'écran avec huit familles. */
const huitPastilles = () => [
  { cle: 'a', y: 0 }, { cle: 'b', y: 0 },
  { cle: 'c', y: 30 }, { cle: 'd', y: 30 },
  { cle: 'e', y: 60 }, { cle: 'f', y: 60 },
  { cle: 'g', y: 90 }, { cle: 'h', y: 90 },
];

describe('repartirParLignes — on groupe par LIGNE, pas par nombre', () => {
  it('trois lignes restent, le reste se replie', () => {
    const { visibles, repliees } = repartirParLignes(huitPastilles());
    expect(visibles).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(repliees).toEqual(['g', 'h']);
    expect(LIGNES_VISIBLES).toBe(3);
  });

  it('LE NOMBRE DE PASTILLES PAR LIGNE N’ENTRE PAS DANS LA RÈGLE', () => {
    // *« Trois lignes » n'est pas « six pastilles »* : sur un écran étroit, ou
    // dans une langue plus bavarde, une ligne peut n'en porter qu'une.
    const etroit = [
      { cle: 'a', y: 0 },
      { cle: 'b', y: 30 },
      { cle: 'c', y: 60 },
      { cle: 'd', y: 90 },
      { cle: 'e', y: 120 },
    ];
    expect(repartirParLignes(etroit).visibles).toEqual(['a', 'b', 'c']);
    // Et sur un écran large, cinq pastilles sur une seule ligne restent toutes.
    const large = ['a', 'b', 'c', 'd', 'e'].map((cle) => ({ cle, y: 0 }));
    expect(repartirParLignes(large).repliees).toEqual([]);
  });

  it('L’ORDRE RENDU EST CONSERVÉ, jamais retrié', () => {
    // *Re-trier une liste que le serveur a ordonnée donnerait deux vérités sur
    // une seule question* (D150 1A). On reçoit les mesures dans l'ordre de
    // l'écran et on les rend dans cet ordre, même si les ordonnées ne suivent
    // pas (une pastille plus haute peut être mesurée après).
    //
    // **MON PREMIER CAS DE TEST ÉTAIT MAL CONSTRUIT** : trois ordonnées
    // distinctes seulement, donc trois lignes, donc **rien à replier** — et
    // j'attendais un pli. *Un cas de test qui mélange deux propriétés n'en
    // éprouve aucune.* Celui-ci porte QUATRE lignes, reçues en désordre : il
    // montre à la fois que l'ordre reçu est gardé (`c` avant `a`) et que le pli
    // suit bien les lignes.
    const desordre = [
      { cle: 'c', y: 60 }, { cle: 'a', y: 0 }, { cle: 'd', y: 90 }, { cle: 'b', y: 30 },
    ];
    const { visibles, repliees } = repartirParLignes(desordre);
    expect(visibles).toEqual(['c', 'a', 'b']);
    expect(repliees).toEqual(['d']);
  });

  it('une TOLÉRANCE absorbe les flottants d’`onLayout`', () => {
    // Deux pastilles d'une même ligne peuvent différer de quelques centièmes —
    // et davantage si l'une porte une majuscule accentuée. Sans tolérance,
    // chaque pastille serait sa propre ligne et le pli tomberait à trois
    // pastilles.
    const presque = [
      { cle: 'a', y: 0 }, { cle: 'b', y: 0.33 }, { cle: 'c', y: 1.5 },
      { cle: 'd', y: 30 }, { cle: 'e', y: 60 }, { cle: 'f', y: 90 },
    ];
    const { visibles, repliees } = repartirParLignes(presque);
    expect(visibles).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(repliees).toEqual(['f']);
    // La tolérance reste PLUS PETITE que la plus petite pastille (22 pt) :
    // sinon elle fusionnerait deux lignes réelles.
    expect(TOLERANCE_DE_LIGNE).toBeLessThan(22);
    expect(TOLERANCE_DE_LIGNE).toBeGreaterThan(1);
  });

  it('TANT QU’ON N’A PAS MESURÉ, rien n’est replié', () => {
    // *Montrer moins avant de savoir ferait sauter le bloc à la mesure.*
    expect(repartirParLignes([])).toEqual({ visibles: [], repliees: [] });
  });

  it('moins de trois lignes ne replie rien', () => {
    const deux = [{ cle: 'a', y: 0 }, { cle: 'b', y: 30 }];
    expect(repartirParLignes(deux).repliees).toEqual([]);
    expect(repartirParLignes([{ cle: 'a', y: 0 }]).repliees).toEqual([]);
  });

  it('le nombre de lignes visibles est un PARAMÈTRE, pas un littéral enfoui', () => {
    // Un autre bloc pourra en vouloir deux ou quatre sans toucher la règle.
    expect(repartirParLignes(huitPastilles(), 1).visibles).toEqual(['a', 'b']);
    expect(repartirParLignes(huitPastilles(), 4).repliees).toEqual([]);
  });
});

describe('vautLaPeineDeReplier — un accordéon qui cache UNE pastille coûte plus qu’il n’économise', () => {
  it('on ne replie qu’à partir de deux', () => {
    expect(vautLaPeineDeReplier([])).toBe(false);
    expect(vautLaPeineDeReplier(['x'])).toBe(false);
    expect(vautLaPeineDeReplier(['x', 'y'])).toBe(true);
    expect(REPLI_MINIMAL).toBe(2);
  });

  it('…et l’écran n’affiche le bouton QUE dans ce cas', () => {
    // *Un accordéon vide est un bouton qui ne mène à rien.*
    expect(sansCommentaires(lire(FICHE))).toContain('{onReplie && (');
  });
});

describe('le câblage de l’écran', () => {
  const fiche = () => sansCommentaires(lire(FICHE));

  it('chaque pastille DIT où elle s’est posée', () => {
    // *Un nombre qui dépend de l'écran se demande à l'écran* (la démarche de
    // D103 sur les encarts mesurés).
    expect(fiche()).toContain('onLayout={(e) => noter(key, e.nativeEvent.layout.y)}');
  });

  it('la règle PURE décide, l’écran ne recompte pas', () => {
    const s = fiche();
    expect(s).toContain('repartirParLignes(dansLOrdre)');
    expect(s).toContain('vautLaPeineDeReplier(repliees)');
    // Aucun nombre de pastilles codé dans l'écran.
    expect(s).not.toMatch(/slice\(0,\s*\d+\)/);
    expect(s).not.toMatch(/LIGNES_VISIBLES\s*=/);
  });

  it('la mesure ne se réécrit pas à l’identique', () => {
    // `onLayout` repasse à chaque rotation et à chaque changement de police :
    // *une lecture qui écrit la même valeur n'est pas inoffensive, elle réveille
    // tout l'arbre.*
    const s = fiche();
    const debut = s.indexOf('const noter = useCallback(');
    expect(debut).toBeGreaterThan(-1);
    const corps = s.slice(debut, s.indexOf('}, []);', debut));
    expect(corps).toContain('return avant;');
    expect(corps).toContain('Math.abs(connue.y - y) < 0.5');
  });

  it('LE LIBELLÉ DIT COMBIEN, et ce n’est pas « voir plus »', () => {
    // Demandé en recette : *« pas voir plus, plutôt Afficher les x(nbre)
    // autres »*. Et c'est plus juste — *« voir plus » ne dit pas s'il reste une
    // ligne ou dix, donc il ne permet pas de décider si l'on veut l'ouvrir.*
    const s = fiche();
    expect(s).toContain("t('offer.familiesMore', { count: repliees.length })");
    expect(s).toContain("t('offer.familiesLess')");
  });

  it.each(['fr', 'en'] as const)('%s : le libellé porte le NOMBRE, au pluriel', (locale) => {
    const offer = JSON.parse(lire(`apps/mobile/messages/${locale}/tripDetail.json`)).offer;
    const plus = String(offer.familiesMore);
    expect(plus).toContain('plural');
    expect(plus).toContain('#');
    // Le défaut de D280 : dans un `plural`, `#` EST le nombre — il ne doit pas
    // être collé à du texte.
    expect(plus).not.toMatch(/#[A-Za-z]/);
    expect(typeof offer.familiesLess).toBe('string');
    // Et surtout : ce n'est pas « voir plus ».
    const interdit = locale === 'fr' ? /voir plus/i : /see more|view more/i;
    expect(plus).not.toMatch(interdit);
  });

  it('LES FAMILLES REFUSÉES GARDENT LEUR PROPRE ACCORDÉON', () => {
    // *Un lot qui nettoie au-delà de son objet casse ce que personne ne lui
    // avait demandé de toucher.* Celui des refusées existait avant et reste.
    expect(fiche()).toContain("t('offer.refusedFamilies')");
  });

  it('la règle est PURE — elle ne mesure rien elle-même', () => {
    const s = sansCommentaires(lire(REGLE));
    expect(s).not.toContain('react');
    expect(s).not.toContain('Dimensions');
    expect(s).not.toContain('onLayout');
  });
});
