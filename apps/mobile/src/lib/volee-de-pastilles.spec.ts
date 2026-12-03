/**
 * volee-de-pastilles.spec.ts — la fête se tient (D162)
 * ======================================================
 * **Un aléa qu'on ne peut pas rejouer n'est pas éprouvable, et ce qui n'est pas éprouvable
 * dérive.** Les trajectoires sont donc dérivées de l'INDICE, pas de `Math.random()` — ces
 * fiches peuvent alors affirmer l'éventail, les bornes et la stabilité.
 *
 * Et elles gardent les deux règles qui ne se voient pas :
 *   · la volée **ne part pas** quand le mouvement est réduit (elle ne porte aucune
 *     information — même règle que l'auréole de D152) ;
 *   · elle ne part pas non plus tant qu'on ne SAIT pas : *un mouvement déclenché puis
 *     regretté ne se rattrape pas.*
 */
import {
  COTES_DE_PASTILLE,
  COULEURS_DE_PASTILLE,
  DEMI_ANGLE_DEG,
  DUREE_DE_LA_VOLEE_MS,
  NOMBRE_DE_PASTILLES,
  devraitLancerLaVolee,
  pastille,
  tirage,
  volee,
} from './volee-de-pastilles';

describe('le tirage est DÉTERMINISTE, donc rejouable', () => {
  it('le même indice et le même sel rendent toujours la même valeur', () => {
    for (const [i, sel] of [[0, 0], [3, 7], [23, 2], [999, 5]]) {
      expect(tirage(i, sel)).toBe(tirage(i, sel));
    }
  });

  it('il reste dans [0, 1) — une valeur hors bornes ferait sortir une pastille de l’écran', () => {
    for (let i = 0; i < 200; i += 1) {
      const v = tirage(i, i % 9);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('le SEL sépare les tirages : sans lui, l’angle et la rotation seraient corrélés', () => {
    // L'œil voit les motifs bien avant qu'on ne les cherche.
    const differents = [0, 1, 2, 3, 4].filter((i) => tirage(i, 1) !== tirage(i, 2));
    expect(differents).toHaveLength(5);
  });
});

describe('une pastille reste dans des bornes qui ont un sens', () => {
  const toutes = volee();

  it('la volée a le nombre annoncé, et il est raisonnable', () => {
    expect(toutes).toHaveLength(NOMBRE_DE_PASTILLES);
    // Assez pour une fête, pas assez pour une tempête — ni pour trente ponts à traverser.
    expect(NOMBRE_DE_PASTILLES).toBeGreaterThanOrEqual(12);
    expect(NOMBRE_DE_PASTILLES).toBeLessThanOrEqual(40);
  });

  it('chacune MONTE puis RETOMBE : le haut est négatif, le bas positif', () => {
    // Sur un écran, l'axe vertical descend : une montée est un déplacement NÉGATIF.
    for (const p of toutes) {
      expect(p.dyHaut).toBeLessThan(0);
      expect(p.dyBas).toBeGreaterThan(0);
      expect(p.dyBas).toBeGreaterThan(Math.abs(p.dyHaut));
    }
  });

  it('l’éventail est une GERBE, pas une sphère', () => {
    const portees = toutes.map((p) => Math.abs(p.dx));
    expect(Math.max(...portees)).toBeLessThanOrEqual(Math.round(180 * Math.sin((DEMI_ANGLE_DEG * Math.PI) / 180)) + 1);
    // …et elle s'ouvre des DEUX côtés : une gerbe d'un seul côté est un défaut d'angle.
    expect(toutes.some((p) => p.dx < -10)).toBe(true);
    expect(toutes.some((p) => p.dx > 10)).toBe(true);
  });

  it('les pastilles ne partent pas toutes ensemble, et aucune ne part trop tard', () => {
    const retards = toutes.map((p) => p.retard);
    expect(new Set(retards).size).toBeGreaterThan(3); // la volée s'étale
    for (const r of retards) {
      expect(r).toBeGreaterThanOrEqual(0);
      // Au-delà, la pastille n'aurait plus le temps de retomber avant la fin.
      expect(r).toBeLessThanOrEqual(0.35);
    }
  });

  it('elles tournent dans les DEUX sens, et jamais zéro tour', () => {
    expect(toutes.some((p) => p.tours < 0)).toBe(true);
    expect(toutes.some((p) => p.tours > 0)).toBe(true);
    for (const p of toutes) expect(Math.abs(p.tours)).toBeGreaterThanOrEqual(1);
  });

  it('les couleurs sont celles de la maison, et les tailles sont deux', () => {
    // Une fête aux couleurs de la marque, pas un arc-en-ciel.
    for (const p of toutes) {
      expect(COULEURS_DE_PASTILLE).toContain(p.couleur);
      expect(COTES_DE_PASTILLE).toContain(p.cote);
    }
    expect(new Set(toutes.map((p) => p.couleur)).size).toBe(2);
    expect(new Set(toutes.map((p) => p.cote)).size).toBe(2); // du relief
  });

  it('tout indice rend une pastille valide — y compris 0 et les grands nombres', () => {
    for (const i of [0, 1, 23, 999, -4, 2.7]) {
      const p = pastille(i);
      expect(Number.isFinite(p.dx)).toBe(true);
      expect(Number.isFinite(p.dyHaut)).toBe(true);
      expect(Number.isFinite(p.dyBas)).toBe(true);
    }
  });

  it('la volée est STABLE : deux appels rendent la même chose', () => {
    // Sans cela, une animation en cours se téléporterait à chaque rendu.
    expect(volee()).toEqual(volee());
  });

  it('un nombre absurde ne casse rien', () => {
    expect(volee(0)).toEqual([]);
    expect(volee(-5)).toEqual([]);
    expect(volee(3)).toHaveLength(3);
  });
});

describe('la durée est bornée : au-delà, une fête devient une attente', () => {
  it('moins de deux secondes', () => {
    expect(DUREE_DE_LA_VOLEE_MS).toBeGreaterThanOrEqual(800);
    expect(DUREE_DE_LA_VOLEE_MS).toBeLessThanOrEqual(2000);
  });
});

describe('quand la volée ne part PAS', () => {
  it('mouvement réduit : rien ne bouge — une pastille ne porte aucune information', () => {
    expect(devraitLancerLaVolee(true)).toBe(false);
  });

  it('réglage inconnu : rien non plus — un mouvement regretté ne se rattrape pas', () => {
    expect(devraitLancerLaVolee(null)).toBe(false);
  });

  it('et seulement quand on SAIT que le mouvement est permis', () => {
    expect(devraitLancerLaVolee(false)).toBe(true);
  });
});

describe('la marque, elle, reste — même quand on ne sait pas (D162 0B)', () => {
  const source = require('node:fs').readFileSync(
    require('node:path').resolve(__dirname, '../components/ui/marque-de-reussite.tsx'),
    'utf8'
  );

  it('elle est posée FINIE par sa valeur initiale', () => {
    // Le défaut : elle partait à 0,6 et n'atteignait 1 que dans l'effet — lequel SORT
    // quand le réglage n'a pas répondu. Une lecture ratée garde `null` pour toujours :
    // ni vibration, ni animation, et une marque visiblement rabougrie.
    expect(source).toMatch(/new Animated\.Value\(ECHELLE_FINALE\)/);
    expect(source).not.toMatch(/new Animated\.Value\(ECHELLE_DE_DEPART\)/);
  });

  it('et l’animation repart du début pour que la croissance se VOIE', () => {
    expect(source).toMatch(/echelle\.setValue\(ECHELLE_DE_DEPART\)/);
  });
});
