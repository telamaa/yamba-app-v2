/**
 * rangee-de-choix.spec.ts — « Supplément » ne se coupe plus (D228 2B).
 * =======================================================================
 * **Cette fiche garde une DÉCISION DE GABARIT, pas un rendu**, et il faut le
 * dire : ce harnais ne rend aucun composant (frontière A223), donc elle lit la
 * source. *Une fiche qui lit la source d'un écran ne voit qu'une FORME, jamais
 * une VALEUR* (leçon du 05/12, D219). Elle ne prouve donc pas que le mot tient
 * à l'écran — seul l'iPhone le prouve. Elle empêche le RETOUR en arrière, qui
 * est l'autre moitié du travail : `flex: 1` est le réflexe de quiconque veut
 * « trois boutons de même largeur », et c'est exactement ce qui coupait le mot.
 *
 * LE DÉFAUT, MESURÉ. Les trois pastilles se partageaient le tiers EXACT de la
 * rangée. À 390 pt d'écran : 390 − 2×16 (gouttière) − 2×16 (padding de carte)
 * − 2×12 (écarts) = ~302, divisé par 3 = ~100 pt, moins 2×12 de padding
 * intérieur = **~76 pt pour un mot qui en mesure 78**. Et le rapport empire à
 * chaque cran de Dynamic Type.
 *
 * POURQUOI PAS `numberOfLines={1}` : il remplacerait une coupure par des points
 * de suspension. *On ne corrige pas un texte tronqué en le tronquant mieux.*
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const MOBILE = resolve(__dirname, '../..');
const ECRAN = join(MOBILE, 'src/app/publish-trip/families.tsx');

/** Le bloc de style d'un nom donné, commentaires retirés. */
function styleDe(nom: string): string {
  const source = sansCommentaires(readFileSync(ECRAN, 'utf8'));
  const debut = source.indexOf(`${nom}: {`);
  expect(debut).toBeGreaterThan(-1);
  const fin = source.indexOf('},', debut);
  expect(fin).toBeGreaterThan(debut);
  return source.slice(debut, fin);
}

describe('la rangée des trois choix d’une famille', () => {
  it('ne divise PLUS la largeur en tiers exacts', () => {
    // `flex: 1` = `flexGrow:1 flexShrink:1 flexBasis:0%` : la base à zéro est
    // ce qui écrase le contenu, et le `flexShrink: 1` ce qui l'autorise.
    const pastille = styleDe('pastille');
    expect(pastille).not.toMatch(/\bflex:\s*1\b/);
    expect(pastille).toMatch(/flexShrink:\s*0/);
    expect(pastille).toMatch(/flexBasis:\s*'auto'/);
  });

  it('retourne à la ligne plutôt que de couper', () => {
    expect(styleDe('choix')).toMatch(/flexWrap:\s*'wrap'/);
  });

  it('et chaque choix garde sa cible de 44 pt', () => {
    // La correction ne doit pas se payer en accessibilité tactile : c'est le
    // genre de régression qu'un correctif de largeur introduit sans bruit.
    expect(styleDe('pastille')).toMatch(/minHeight:\s*44/);
  });

  it('aucun choix n’est tronqué à une ligne', () => {
    const source = readFileSync(ECRAN, 'utf8');
    expect(source).not.toMatch(/numberOfLines/);
  });
});
