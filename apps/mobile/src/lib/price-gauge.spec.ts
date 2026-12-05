/**
 * price-gauge.spec.ts — la jauge de positionnement du prix (D227).
 * ===================================================================
 * **La fiche qui compte est la ⑥**, et elle n'épingle pas un affichage : elle
 * épingle le fait qu'un Voyageur PUISSE atteindre la fourchette qu'on lui
 * conseille. Avant D227, il ne le pouvait pas sur un corridor domestique — le
 * plancher du formulaire (5 €/kg) était au-dessus du haut de fourchette (3,67),
 * donc la jauge ne pouvait rendre qu'un seul verdict, et aucune fiche, aucune
 * relecture, aucun écran ne le disait.
 *
 * *Ce qui rend ce défaut invisible, c'est qu'il n'est dans AUCUN des deux
 * fichiers* : la table des corridors est juste, les bornes de saisie sont
 * justes, c'est leur RENCONTRE qui ne l'est pas. On ne le voit qu'en les
 * confrontant, et seule une machine confronte 256 corridors sans se lasser.
 *
 * La ⑥ porte donc aussi son CONTRE-ESSAI : avec l'ancien plancher, elle
 * rougit. Une garde qui n'a jamais rougi n'est pas une garde, c'est une
 * intention (D166 bis).
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { corridorBasePerKg } from '@/lib/pricing-corridors';
import {
  arrondiCommercial,
  bornesDeLaJauge,
  fourchetteAtteignable,
  positionSurLaJauge,
  positionnementDuPrix,
  prixConseille,
  rameneAuCran,
  valeursConseillees,
  zoneDuPrix,
  type BornesDeSaisie,
  type Fourchette,
} from '@/lib/price-gauge';
import {
  PRIX_MAX_PAR_KG,
  PRIX_MIN_PAR_KG,
  PRIX_PAS_PAR_KG,
} from '@/lib/publish-pricing';
import { fourchetteDuCorridor } from '@/lib/publish-price-suggestion';

const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');

/** Les bornes RÉELLES de l'écran — pas un jeu d'essai. */
const BORNES: BornesDeSaisie = {
  min: PRIX_MIN_PAR_KG,
  max: PRIX_MAX_PAR_KG,
  pas: PRIX_PAS_PAR_KG,
};

const fourchette = (bas: number, mediane: number, haut: number, precis = true): Fourchette => ({
  bas,
  mediane,
  haut,
  precis,
});

/* ─────────────────────────────────────────────────────────────────────── */

describe('① le module est la MÊME copie des deux côtés', () => {
  it('octet pour octet', () => {
    // Même régime que `pricing-example.ts`, `search-facets.ts` et
    // `parcel-weight.ts` : deux fronts ne peuvent pas s'accorder sur des
    // nombres qu'aucun des deux ne nomme (D101). Et on compare les OCTETS,
    // pas les sorties : une comparaison de sorties ne prend que les cas
    // auxquels on a pensé (leçon d'A224 lot 3).
    const ici = readFileSync(join(MOBILE, 'src/lib/price-gauge.ts'));
    const laBas = readFileSync(join(WEB, 'src/lib/price-gauge.ts'));
    expect(laBas.equals(ici)).toBe(true);
  });

  it('et il n’importe RIEN — un import est un chemin, deux fronts n’ont pas les mêmes', () => {
    const source = readFileSync(join(MOBILE, 'src/lib/price-gauge.ts'), 'utf8');
    // On vise l'USAGE, jamais l'orthographe : le mot « import » apparaît dans
    // l'en-tête qui explique pourquoi il n'y en a pas (piège payé quatre fois
    // dans ce dépôt, dont deux fois dans la même heure le 05/12).
    expect(source).not.toMatch(/^\s*import\s/m);
    expect(source).not.toMatch(/\brequire\(/);
  });
});

describe('② les trois zones', () => {
  const f = fourchette(9, 10, 11.5);

  it('en dessous, dedans, au-dessus', () => {
    expect(zoneDuPrix(8.99, f)).toBe('bas');
    expect(zoneDuPrix(10, f)).toBe('juste');
    expect(zoneDuPrix(11.51, f)).toBe('haut');
  });

  it('les BORNES sont « justes » — on ne punit pas l’exactitude', () => {
    expect(zoneDuPrix(f.bas, f)).toBe('juste');
    expect(zoneDuPrix(f.haut, f)).toBe('juste');
  });
});

describe('③ la piste', () => {
  const f = fourchette(9, 10, 11.5);

  it('laisse une marge : un prix hors fourchette se voit DÉPASSER', () => {
    const bornes = bornesDeLaJauge(f);
    expect(bornes.min).toBeLessThan(f.bas);
    expect(bornes.max).toBeGreaterThan(f.haut);
  });

  it('la position reste toujours dans [0, 1]', () => {
    expect(positionSurLaJauge(0, f)).toBe(0);
    expect(positionSurLaJauge(999, f)).toBe(1);
    expect(positionSurLaJauge(f.mediane, f)).toBeGreaterThan(0);
    expect(positionSurLaJauge(f.mediane, f)).toBeLessThan(1);
  });

  it('une fourchette PLATE ne rend pas `NaN` — elle centre le repère', () => {
    // `NaN` traverse toutes les comparaisons sans en déclencher une seule :
    // une position `NaN` donnerait un `left: NaN%` silencieux.
    const plate = fourchette(10, 10, 10);
    expect(positionSurLaJauge(10, plate)).toBe(0.5);
  });

  it('la zone peinte commence AVANT de finir', () => {
    const p = positionnementDuPrix(10, f, BORNES);
    expect(p.finZoneJuste).toBeGreaterThan(p.debutZoneJuste);
  });
});

describe('④ le prix conseillé', () => {
  it('tombe sur un demi-euro', () => {
    expect(arrondiCommercial(11.47)).toBe(11.5);
    expect(arrondiCommercial(11.2)).toBe(11);
    expect(arrondiCommercial(9.76)).toBe(10);
  });

  it('est TOUJOURS un cran saisissable — sinon le bouton pose un état inatteignable', () => {
    for (const mediane of [0.1, 1, 3.2, 7.77, 19.9, 42, 1000]) {
      const conseille = prixConseille(fourchette(mediane * 0.9, mediane, mediane * 1.15), BORNES);
      expect(conseille).toBeGreaterThanOrEqual(BORNES.min);
      expect(conseille).toBeLessThanOrEqual(BORNES.max);
      expect(rameneAuCran(conseille, BORNES)).toBe(conseille);
    }
  });

  it('une médiane sous le plancher est REMONTÉE au plancher, pas rendue telle quelle', () => {
    expect(prixConseille(fourchette(0.5, 0.6, 0.7), BORNES)).toBe(BORNES.min);
  });

  it('`dejaConseille` ne se fie pas à l’égalité de deux flottants', () => {
    const f = fourchette(2.9, 3.2, 3.67);
    const conseille = prixConseille(f, BORNES);
    expect(positionnementDuPrix(conseille, f, BORNES).dejaConseille).toBe(true);
    expect(positionnementDuPrix(conseille + BORNES.pas, f, BORNES).dejaConseille).toBe(false);
  });
});

describe('⑤ les repères proposés sous le pas-à-pas', () => {
  it('sont dédoublonnés et triés', () => {
    // Fourchette étroite : bas, médiane et haut tombent sur le même cran, et
    // trois pastilles identiques se lisent comme trois choix différents.
    const serrée = valeursConseillees(fourchette(3.05, 3.1, 3.15), BORNES);
    expect(serrée).toEqual([3]);

    // Et une fourchette à peine plus large rend bien DEUX crans : le
    // dédoublonnage ne doit pas avaler une différence réelle.
    expect(valeursConseillees(fourchette(3.1, 3.2, 3.3), BORNES)).toEqual([3, 3.5]);

    const large = valeursConseillees(fourchette(9, 11, 13), BORNES);
    expect(large).toEqual([9, 11, 13]);
    expect([...large].sort((a, b) => a - b)).toEqual(large);
  });

  it('restent tous saisissables', () => {
    for (const v of valeursConseillees(fourchette(0.2, 0.4, 999), BORNES)) {
      expect(v).toBeGreaterThanOrEqual(BORNES.min);
      expect(v).toBeLessThanOrEqual(BORNES.max);
    }
  });
});

describe('⑥ LA GARDE — la fourchette conseillée est ATTEIGNABLE sur tout corridor', () => {
  // La liste de `pricing-corridors.spec.ts` : la matrice a des trous
  // volontaires, et c'est le REPLI qui doit tenir partout.
  const pays = ['FR', 'RU', 'MA', 'SN', 'CD', 'KE', 'AE', 'IN', 'CN', 'TH', 'KZ', 'US', 'BR', 'GP', 'AU', 'ZZ'];
  // Les distances qui font bouger la base de ±10 % : la plus courte et la plus
  // longue tirent la médiane dans les deux sens.
  const distances = [1, 500, 5000, 15000, 40000];

  it('les 16 pays balayés couvrent bien 256 corridors', () => {
    // Un balayage qui ne balaie rien est vert pour la pire des raisons.
    expect(pays.length).toBe(16);
    expect(pays.length * pays.length).toBe(256);
  });

  it('aucun corridor ne laisse la fourchette hors de portée', () => {
    const horsDePortee: string[] = [];
    for (const a of pays) {
      for (const b of pays) {
        for (const km of distances) {
          const { base } = corridorBasePerKg(a, b, km);
          const f = fourchette(
            Math.round(base * 0.9 * 100) / 100,
            base,
            Math.round(base * 1.15 * 100) / 100
          );
          if (!fourchetteAtteignable(f, BORNES)) {
            horsDePortee.push(`${a}→${b} à ${km} km : [${f.bas} ; ${f.haut}]`);
          }
        }
      }
    }
    // Le message porte les corridors FAUTIFS : une assertion booléenne aurait
    // dit « false », et il aurait fallu rejouer pour savoir lesquels.
    expect(horsDePortee).toEqual([]);
  });

  it('CONTRE-ESSAI — avec l’ancien plancher de 5 €/kg, le corridor domestique sort de portée', () => {
    // La preuve que la garde ⑥ voit quelque chose. Sans elle, ce défaut a vécu
    // dans le dépôt sans qu'aucun des deux nombres ne soit faux pris seul.
    const ancien: BornesDeSaisie = { min: 5, max: 20, pas: 0.5 };
    const { base } = corridorBasePerKg('FR', 'FR', 360);
    const f = fourchette(
      Math.round(base * 0.9 * 100) / 100,
      base,
      Math.round(base * 1.15 * 100) / 100
    );
    expect(f.haut).toBeLessThan(ancien.min);
    expect(fourchetteAtteignable(f, ancien)).toBe(false);
    // Et avec le plancher d'aujourd'hui, il rentre.
    expect(fourchetteAtteignable(f, BORNES)).toBe(true);
  });

  it('le corridor domestique réel passe le verdict « juste » — mesuré, pas supposé', () => {
    const f = fourchetteDuCorridor(
      { countryCode: 'FR', lat: 43.6045, lng: 1.4442 },
      { countryCode: 'FR', lat: 45.7578, lng: 4.832 },
      { volDirect: false, dateDepart: null, maintenant: new Date('2026-12-05T12:00:00Z') }
    );
    const conseille = prixConseille(f, BORNES);
    expect(zoneDuPrix(conseille, f)).toBe('juste');
  });
});

describe('⑦ l’estimation se dit, elle ne se tait pas', () => {
  it('`precis: false` lève le drapeau « Estimation »', () => {
    // D227 (1D) : c'est l'INVERSE de D111 ter, qui masquait la jauge. Ce qui
    // trompait n'était pas le chiffre, c'était son silence sur sa nature.
    expect(positionnementDuPrix(10, fourchette(9, 10, 11.5, false), BORNES).estimation).toBe(true);
    expect(positionnementDuPrix(10, fourchette(9, 10, 11.5, true), BORNES).estimation).toBe(false);
  });

  it('et la jauge rend quand même une position utilisable', () => {
    const p = positionnementDuPrix(10, fourchette(9, 10, 11.5, false), BORNES);
    expect(Number.isFinite(p.position)).toBe(true);
    expect(p.zone).toBe('juste');
  });
});
