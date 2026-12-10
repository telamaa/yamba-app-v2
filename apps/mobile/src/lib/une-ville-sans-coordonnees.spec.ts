/**
 * une-ville-sans-coordonnees.spec.ts — la précision se décide UNE fois (R16.3, D264)
 * ================================================================================
 * **LE DÉFAUT, ET IL SE CHIFFRE.**
 *
 * `corridorBasePerKg` applique un facteur de distance de **±10 %**
 * (`log10(d/5000) × 0,1`, borné) et le **saute en silence** quand la distance
 * est nulle. Or une ville **tapée à la main** donne un pays — la saisie
 * manuelle exige ville + pays (D240 ③) — **sans coordonnées**.
 *
 * Les deux fronts calculaient alors la précision à partir du **seul code
 * pays**, chacun de son côté, et un commentaire du site affirmait « même règle
 * que le téléphone, mot pour mot ». **C'était vrai, et les deux étaient fausses
 * de la même façon.** *Deux copies d'une règle fausse ne font pas une règle
 * vraie* (D110).
 *
 * Mesuré : sur 500 km la médiane suggérée est **10 % trop haute**, sur 15 000 km
 * **5 % trop basse** — et l'écran affichait un chiffre ferme au lieu
 * d'« Estimation ». C'est la famille D100, commise dans le drapeau écrit pour
 * l'éviter.
 *
 * ── CE QUE CETTE FICHE GARDE ────────────────────────────────────────────────
 * Pas le résultat — les fiches de `publish-price-suggestion` et de
 * `price-gauge` s'en chargent des deux côtés. Elle garde la **STRUCTURE** :
 * qu'aucun appelant ne REDÉRIVE la précision à partir d'un sous-ensemble des
 * entrées. C'est la seule forme qui survive à un cinquième appelant.
 *
 * Les deux fronts sont lus au `readFileSync`, **jamais importés** (D93) : un
 * `import` à travers une frontière de projet est une dépendance de
 * construction, et ferait BÂTIR user-ui avant de jouer les fiches du mobile.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { corridorBasePerKg, DEFAULT_BASE_PER_KG } from './pricing-corridors';

const RACINE = resolve(__dirname, '../../../..');
const lire = (chemin: string): string => readFileSync(resolve(RACINE, chemin), 'utf8');
const nu = (s: string): string =>
  s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^[ \t]*\/\/.*$/gm, ' ');

const PARIS = { pays: 'FR', lat: 48.8566, lng: 2.3522 };
const ABIDJAN = { pays: 'CI', lat: 5.345, lng: -4.024 };

/* ══ ① La règle, et le chiffre qu'elle protège ═══════════════════════════ */

describe('la précision exige les DEUX entrées, pas une', () => {
  it('deux villes choisies dans l’autocomplétion : c’est une mesure', () => {
    const c = corridorBasePerKg(PARIS.pays, ABIDJAN.pays, 4800);
    expect(c.precis).toBe(true);
  });

  it('une ville tapée à la main : pays connu, distance absente → estimation', () => {
    const c = corridorBasePerKg(PARIS.pays, ABIDJAN.pays, null);
    expect(c.precis).toBe(false);
  });

  it('un seul pays connu : c’est le REPLI, pas un corridor', () => {
    // La cascade prend la branche `DEFAULT_BASE_PER_KG` dès qu'UNE zone est
    // inconnue. Deux fiches — une par front — épinglaient pourtant `true` ici.
    // Sans distance, pour ISOLER la branche de base : le facteur ±10 %
    // s'applique aussi au repli, et masquerait la valeur qu'on vient vérifier.
    expect(corridorBasePerKg(PARIS.pays, null).base).toBe(DEFAULT_BASE_PER_KG);
    // Et avec une distance valide, c'est toujours le repli — donc jamais précis.
    expect(corridorBasePerKg(PARIS.pays, null, 4800).precis).toBe(false);
  });

  it('le facteur de distance vaut bien ce qu’il annonce : ±10 %', () => {
    // C'est l'écart que le silence coûtait. On le mesure plutôt que de le dire.
    const sans = corridorBasePerKg(PARIS.pays, ABIDJAN.pays, null).base;
    const court = corridorBasePerKg(PARIS.pays, ABIDJAN.pays, 500).base;
    const long = corridorBasePerKg(PARIS.pays, ABIDJAN.pays, 15000).base;
    expect(court).toBeLessThan(sans); // 500 km → −10 %
    expect(long).toBeGreaterThan(sans); // 15 000 km → +5 %
    expect((sans - court) / sans).toBeCloseTo(0.1, 2);
  });

  it('une distance nulle ou négative ne passe pas pour une mesure', () => {
    for (const d of [0, -1, Number.NaN]) {
      expect(corridorBasePerKg(PARIS.pays, ABIDJAN.pays, d).precis).toBe(false);
    }
  });
});

/* ══ ② La structure : un seul domicile pour la précision ═════════════════ */

const APPELANTS = [
  'apps/mobile/src/lib/publish-price-suggestion.ts',
  'apps/user-ui/src/components/trips/create/create-trip.config.ts',
];

describe('aucun appelant ne REDÉRIVE la précision', () => {
  it.each(APPELANTS)('%s la transmet, il ne la recalcule pas', (chemin) => {
    const source = nu(lire(chemin));
    // La forme exacte du défaut, des deux côtés : le pays seul.
    expect(source).not.toMatch(/countryCode\s*\?\?\s*null\)\s*!==\s*null/);
    expect(source).toMatch(/preci[s|se]*:\s*corridor\.precis/);
  });

  it('le balayage vise bien DEUX appelants', () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(APPELANTS).toHaveLength(2);
    for (const chemin of APPELANTS) expect(lire(chemin).length).toBeGreaterThan(500);
  });

  it('les deux copies de la règle restent identiques à l’octet', () => {
    // Neuvième paire dupliquée du dépôt. Une divergence ici rendrait les deux
    // fronts différents sur un PRIX, ce qui se voit en recette et pas avant.
    expect(lire('apps/mobile/src/lib/pricing-corridors.ts')).toBe(
      lire('apps/user-ui/src/lib/pricing-corridors.ts')
    );
  });
});

/* ══ ③ Ce qu'on refuse de faire, et c'est écrit ══════════════════════════ */

describe('on ne géocode pas pour combler le trou', () => {
  it('aucun appel de géocodage n’est ajouté au calcul du prix', () => {
    // Reconduction de l'arbitrage de D261 : un géocodage rendrait le CENTRE de
    // la ville, donc une distance plausible et fausse — et il se paierait à
    // l'appel. *Mieux vaut une absence qu'une valeur qui a l'air juste.*
    for (const chemin of [...APPELANTS, 'apps/mobile/src/lib/pricing-corridors.ts']) {
      const source = nu(lire(chemin));
      expect(source).not.toMatch(/geocod/i);
    }
  });

  it('la règle reste PURE : aucun import dans le module de corridors', () => {
    const source = lire('apps/mobile/src/lib/pricing-corridors.ts');
    expect(source).not.toMatch(/^import /m);
  });
});
