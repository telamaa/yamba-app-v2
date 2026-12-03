/**
 * activite-grammaire.spec.ts — le carrefour parle la langue du système (D163)
 * =============================================================================
 * **D150 1G avait fait passer les trois LISTES** (envois, trajets, demandes) des cartes
 * dessinées à la main aux blocs arrondis à séparateurs en retrait — la brique `BlocDeReglages`
 * de D149, « le détail qui décide si une liste ressemble au système ». **L'écran qui les
 * ouvre avait été oublié** : on traversait deux grammaires en un geste.
 *
 * *Une règle qui vaut pour « les listes » et qu'on n'applique qu'aux fichiers nommés
 * `mine.tsx` n'est pas une règle, c'est une coïncidence de nommage.*
 *
 * Ces fiches gardent la FORME — et surtout **ce que le lot ne devait pas changer** : les
 * destinations, l'ordre (D134 1A), les compteurs à partir de un (D134 1B), la disparition
 * de la section d'attente. *Un lot de forme qui déplace une destination est un lot de
 * fond qui ne le dit pas.*
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const ECRAN = resolve(__dirname, '../app/(tabs)/activity.tsx');
const source = readFileSync(ECRAN, 'utf8');
/** La source SANS ses commentaires : ils citent `borderRadius` et les destinations. */
const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('la forme : les briques du système, plus rien de dessiné à la main', () => {
  it('le dépouillement a eu lieu (sinon la fiche est verte pour la pire raison)', () => {
    expect(code).toContain('export default function ActivityScreen');
    expect(code).not.toContain('coïncidence de nommage'); // une phrase d'en-tête
  });

  it('l’écran utilise les briques D149, comme les trois listes qu’il ouvre', () => {
    expect(code).toContain('BlocDeReglages');
    expect(code).toContain('RangeeDeReglage');
  });

  it('et il ne dessine plus ses rangées : aucun rayon à la main hors de la carte « Publier »', () => {
    // `borderRadius: 12` / `22` étaient les marqueurs exacts que D150 1G nomme.
    const rayons = [...code.matchAll(/borderRadius:\s*(\d+)/g)].map((m) => Number(m[1]));
    // La carte « Publier » garde les siens : ce n'est pas une rangée de liste (D163 1C).
    expect(rayons.every((r) => r >= 12)).toBe(true);
    expect(code).not.toMatch(/styles\.(attente|lien|counters)\b/);
  });

  it('DEUX blocs, pas un seul : une urgence et une porte ne vont pas ensemble', () => {
    expect((code.match(/<BlocDeReglages/g) ?? []).length).toBe(2);
    expect(code).toContain("titre={t('activity.waitingTitle')}");
    expect(code).toContain("titre={t('activity.doorsTitle')}");
  });

  it('l’invitation à publier RESTE une carte (D163 1C)', () => {
    // Ce qui appelle une action se distingue de ce qui se parcourt : la noyer dans un
    // bloc groupé la ferait lire comme une quatrième porte.
    expect(code).toContain('styles.publishCard');
    expect(code).toContain("router.push('/publish-trip')");
  });
});

describe('ce que le lot ne devait PAS changer', () => {
  it('les cinq destinations des attentes sont intactes', () => {
    for (const route of [
      "pathname: '/deal/[id]'",
      "pathname: '/deal/[id]/pickup'",
      "pathname: '/deal/[id]/deliver'",
      "pathname: '/shipment/[id]/rate'",
      "pathname: '/shipment/[id]'",
    ]) {
      expect(code).toContain(route);
    }
  });

  it('l’ORDRE des portes reste celui du web : trajets, demandes, envois (D134 1A)', () => {
    const posTrajets = code.indexOf("t('activity.myTrips')");
    const posDemandes = code.indexOf("t('activity.myDeals')");
    const posEnvois = code.indexOf("t('activity.myShipments')");
    expect(posTrajets).toBeGreaterThan(0);
    expect(posTrajets).toBeLessThan(posDemandes);
    expect(posDemandes).toBeLessThan(posEnvois);
  });

  it('un compteur n’apparaît qu’à partir de UN (D134 1B)', () => {
    // *Un signal toujours présent n'est pas un signal* — quatrième fois dans ce dépôt.
    for (const badge of ['draftTrips', 'pendingDeals', 'shipmentsToHandle']) {
      expect(code).toMatch(new RegExp(`badges\\.${badge} > 0`));
    }
    // …et l'absence se dit `undefined`, pas « 0 » : la brique n'affiche alors rien.
    expect((code.match(/: undefined,?\n/g) ?? []).length).toBeGreaterThanOrEqual(3);
  });

  it('la porte des envois reste ouverte à TOUT LE MONDE (D112)', () => {
    // `isCarrier &&` masquait jadis les seuls compteurs de l'écran : un compte sans rôle
    // Voyageur ne voyait rien sur l'onglet censé servir les deux faces.
    const bloc = /libelle=\{t\('activity\.myShipments'\)\}[\s\S]{0,400}?\/>/.exec(code)?.[0] ?? '';
    expect(bloc).not.toContain('isCarrier');
    expect(bloc).toContain("router.push('/shipments/mine')");
  });

  it('la section d’attente DISPARAÎT quand rien n’attend', () => {
    expect(code).toContain('attendent.length > 0 ?');
    expect(code).toContain("t('activity.nothingWaiting')");
  });
});

describe('les icônes se nomment par ce qu’elles VEULENT DIRE (D143)', () => {
  it('la table est au-dessus du composant, en un seul endroit', () => {
    expect(code).toContain('const ICONE_DE_LATTENTE');
    for (const nom of ['message', 'colis', 'echanger', 'etoile']) {
      expect(code).toContain(`'${nom}'`);
    }
  });

  it('un type d’attente inconnu retombe sur une coche, jamais sur une case vide', () => {
    // Un sixième type ajouté à `carrefour.ts` et oublié ici ne doit pas trouer la rangée.
    expect(code).toMatch(/ICONE_DE_LATTENTE\[chose\.type\] \?\? 'coche-cercle-contour'/);
  });

  it('aucun glyphe d’Apple, de Google ou d’Ionicons dans les rangées', () => {
    // La carte « Publier » garde son `Ionicons` (lot à part) ; les rangées, non.
    const rangees = [...code.matchAll(/<RangeeDeReglage[\s\S]{0,400}?\/>/g)].map((m) => m[0]);
    expect(rangees.length).toBeGreaterThanOrEqual(3);
    for (const r of rangees) expect(r).not.toMatch(/Ionicons|sf:|material:/);
  });
});
