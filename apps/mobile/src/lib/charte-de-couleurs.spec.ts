/**
 * charte-de-couleurs.spec.ts — les deux chartes ne divergent pas (D213)
 * ======================================================================
 * **L'ÉCHELLE NE S'INVENTE PAS : LE SITE LA POSSÈDE DEPUIS D185.** Mesuré le
 * 05/12 sur le téléphone, avant ce lot :
 *
 * ```
 * #FFB84D ×14  →  est déjà MANGO.surSombre
 * #FFF6E8  ×7  →  est déjà MANGO.fondClair
 * #B45309  ×7  ·  #9A3412 ×5  ·  #C2410C ×1   → un rôle que la charte n'avait pas
 * ```
 *
 * Vingt et une occurrences recopiaient **la même valeur** que le site, sans
 * import. *Une source de vérité qu'on n'importe pas est un commentaire* (D110).
 *
 * ── POURQUOI UN JUMEAU, ET POURQUOI `readFileSync` ──────────────────────────
 * D93 : un `import` à travers une frontière de projet Nx est une dépendance de
 * **build**, et faire construire le site pour jouer une fiche du téléphone
 * couple deux contrôles de CI — 53,6 s mesurées. Le dépôt a son motif, employé
 * trois fois (`pricing-example.ts`, `search-facets.ts`, `parcel-weight.ts`) :
 * **on recopie, et une fiche compare les deux fichiers.**
 *
 * ── ET LE CONTRASTE SE CALCULE ──────────────────────────────────────────────
 * Les paires de rôles (une encre sur son fond) passent par `lib/couleurs.ts`,
 * qui CALCULE le rapport WCAG. *Un seuil cité dans un commentaire se périme ;
 * un seuil calculé rougit* (D208).
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { MANGO } from './charte-de-couleurs';
import { FONDS, SEUIL_AA_GRAND, SEUIL_AA_TEXTE, contraste } from './couleurs';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const MOBILE = resolve(__dirname, '..');
const SITE = resolve(MOBILE, '../../user-ui/src');

/** La charte du SITE, lue comme du TEXTE — jamais importée (D93). */
const CHARTE_DU_SITE = readFileSync(join(SITE, 'lib', 'charte-de-couleurs.ts'), 'utf8');

/** Les rôles déclarés dans un fichier de charte, dans l'ordre d'écriture. */
function rolesDe(source: string): ReadonlyArray<[string, string]> {
  const bloc = source.slice(source.indexOf('export const MANGO = {'));
  const fin = bloc.indexOf('} as const;');
  return [...bloc.slice(0, fin).matchAll(/^\s*(\w+): '(#[0-9A-Fa-f]{6})',/gm)].map(
    (m) => [m[1], m[2].toUpperCase()] as [string, string]
  );
}

describe('① le jumeau ne diverge pas de son original', () => {
  const duSite = rolesDe(CHARTE_DU_SITE);
  const duTelephone = Object.entries(MANGO).map(
    ([k, v]) => [k, (v as string).toUpperCase()] as [string, string]
  );

  it('le balayage a bien lu des rôles — sinon il serait vert pour la pire raison', () => {
    expect(duSite.length).toBeGreaterThanOrEqual(10);
  });

  it('les deux chartes portent EXACTEMENT les mêmes rôles, dans le même ordre', () => {
    // L'ordre compte : deux listes identiques mais permutées se relisent mal,
    // et un rôle ajouté au milieu d'un côté seulement passerait inaperçu.
    expect(duTelephone.map(([k]) => k)).toEqual(duSite.map(([k]) => k));
  });

  it.each(rolesDe(CHARTE_DU_SITE))('« %s » vaut la même chose des deux côtés', (role, valeur) => {
    const ici = (MANGO as Record<string, string>)[role];
    expect(`${role} = ${ici?.toUpperCase()}`).toBe(`${role} = ${valeur}`);
  });
});

describe('② les paires de rôles sont lisibles, et le rapport est CALCULÉ', () => {
  it('l’encre d’un fond teinté est lisible sur ce fond', () => {
    expect(contraste(MANGO.encreSurFondClair, MANGO.fondClair)).toBeGreaterThanOrEqual(
      SEUIL_AA_TEXTE
    );
  });

  it('…et sur le fond chaud, qui est le même rôle en plus affirmé', () => {
    expect(contraste(MANGO.encreSurFondClair, MANGO.fondChaud)).toBeGreaterThanOrEqual(
      SEUIL_AA_TEXTE
    );
  });

  it('le mangue éclairci est lisible sur les DEUX fonds sombres', () => {
    expect(contraste(MANGO.surSombre, FONDS.sombre.page)).toBeGreaterThanOrEqual(SEUIL_AA_TEXTE);
    expect(contraste(MANGO.surSombre, FONDS.sombre.element)).toBeGreaterThanOrEqual(
      SEUIL_AA_TEXTE
    );
  });

  it('le mangue PROFOND tient le seuil d’une icône sur fond clair', () => {
    // §1.4.11 : un composant d'interface se contente de 3, pas de 4,5 — et
    // c'est pour cela que ce rôle existe à côté de `repos`.
    expect(contraste(MANGO.profond, FONDS.clair.page)).toBeGreaterThanOrEqual(SEUIL_AA_GRAND);
  });

  it('et le mangue au repos ne suffirait PAS pour cette icône — la raison du rôle', () => {
    expect(contraste(MANGO.repos, FONDS.clair.page)).toBeLessThan(SEUIL_AA_GRAND);
  });

  it('aucun rôle ne partage sa valeur avec un autre', () => {
    const valeurs = Object.values(MANGO);
    expect(new Set(valeurs).size).toBe(valeurs.length);
  });
});

describe('③ la famille du mangue ne vit plus hors de son domicile', () => {
  const FAMILLE = [
    '#FFB84D',
    '#FFF6E8',
    '#B45309',
    '#9A3412',
    '#C2410C',
    '#FFEDD5',
    '#FFF1DB',
    '#FFE3C4',
  ];

  it('les teintes déménagées n’apparaissent plus dans `src`, hors charte', () => {
    const { readdirSync, statSync } = require('node:fs') as typeof import('node:fs');
    const fichiers = (d: string): string[] =>
      readdirSync(d).flatMap((e) => {
        const c = join(d, e);
        if (statSync(c).isDirectory()) return fichiers(c);
        return /\.tsx?$/.test(c) && !c.includes('.spec.') ? [c] : [];
      });
    const domiciles = ['lib/charte-de-couleurs.ts', 'lib/ton-du-statut.ts', 'lib/couleurs.ts'];
    for (const complet of fichiers(join(MOBILE, 'app')).concat(
      fichiers(join(MOBILE, 'components')),
      fichiers(join(MOBILE, 'lib'))
    )) {
      const court = complet.slice(MOBILE.length + 1);
      if (domiciles.includes(court)) continue;
      const nu = sansCommentaires(readFileSync(complet, 'utf8'));
      for (const teinte of FAMILLE) {
        expect(`${court} porte ${nu.toUpperCase().includes(teinte) ? teinte : ''}`).toBe(
          `${court} porte `
        );
      }
    }
  });

  it('`ton-du-statut.ts` garde les siennes — c’est une SOURCE, pas une copie', () => {
    // D208 y a pris son rouge de refus. *On ne déménage pas une source dans
    // une autre* : son ton « attention » a ses propres valeurs, arbitrées.
    const ton = readFileSync(join(MOBILE, 'lib', 'ton-du-statut.ts'), 'utf8');
    expect(ton).toContain('#FFFBEB');
    expect(ton).toContain('#92400E');
  });
});
