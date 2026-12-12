import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  TONS,
  TON_DE_L_ENVOI,
  TON_DU_TRAJET,
  habillageDuTon,
  tonDeLEnvoi,
  tonDuTrajet,
  type TonDeStatut,
} from '@/lib/ton-du-statut';
import { SEUIL_AA_TEXTE, contraste } from '@/lib/couleurs';

/**
 * D133 — un statut se voit avant d'être lu, et il se voit PAREIL sur les deux fronts.
 *
 * Le site avait la règle depuis la spec fonctionnelle (`getShipmentPresentation`,
 * `STATUS_CONFIG`) ; le téléphone peignait ses neuf statuts d'envoi et ses six
 * statuts de trajet avec la même encre. Ces fiches tiennent le miroir : les
 * TONS, jamais les classes CSS — et un statut qui changerait de famille d'un
 * côté sans l'autre rougit ici.
 */
const RACINE = resolve(__dirname, '../../../..');
const lire = (chemin: string) => readFileSync(join(RACINE, chemin), 'utf8');

describe('D133 ① — chaque statut a un ton, et aucun n’est oublié', () => {
  it('les neuf statuts d’envoi du contrat sont couverts', () => {
    // La liste vient du module qui la déclare, pas d'une recopie ici.
    const source = lire('apps/mobile/src/lib/mes-envois.ts');
    const bloc = source.slice(source.indexOf('export type StatutEnvoi'), source.indexOf(';', source.indexOf('export type StatutEnvoi')));
    const statuts = [...bloc.matchAll(/'([A-Z_]+)'/g)].map((m) => m[1]);
    expect(statuts.length).toBe(9);
    expect(statuts.filter((s) => !(s in TON_DE_L_ENVOI))).toEqual([]);
  });

  it('les six statuts de trajet sont couverts', () => {
    const source = lire('apps/mobile/src/lib/mes-trajets.ts');
    const bloc = source.slice(source.indexOf('export type StatutTrajet'), source.indexOf(';', source.indexOf('export type StatutTrajet')));
    const statuts = [...bloc.matchAll(/'([A-Z_]+)'/g)].map((m) => m[1]);
    expect(statuts.length).toBe(6);
    expect(statuts.filter((s) => !(s in TON_DU_TRAJET))).toEqual([]);
  });

  it('un statut inconnu est NEUTRE, jamais une alerte', () => {
    // Une valeur d'une version ultérieure ne doit pas peindre un écran en rouge.
    expect(tonDeLEnvoi('CE_STATUT_N_EXISTE_PAS')).toBe('neutre');
    expect(tonDuTrajet('')).toBe('neutre');
  });

  it('chaque ton a ses deux habillages, et ils diffèrent', () => {
    for (const ton of Object.keys(TONS) as TonDeStatut[]) {
      const clair = habillageDuTon(ton, false);
      const sombre = habillageDuTon(ton, true);
      expect(clair.fond).not.toBe(sombre.fond);
      expect(clair.encre).not.toBe(sombre.encre);
      for (const valeur of [clair.fond, clair.encre, sombre.fond, sombre.encre]) {
        expect(valeur).toMatch(/^(#[0-9A-Fa-f]{6}|rgba\()/);
      }
    }
  });

  it('« en cours » et « terminé » ne peuvent PAS se confondre', () => {
    // Le défaut rapporté, épinglé tel quel : c'était la même encre.
    for (const sombre of [false, true]) {
      const enRoute = habillageDuTon(tonDeLEnvoi('PICKED_UP'), sombre);
      const termine = habillageDuTon(tonDeLEnvoi('COMPLETED'), sombre);
      expect(enRoute.fond).not.toBe(termine.fond);
      expect(enRoute.encre).not.toBe(termine.encre);
    }
  });
});

describe('D133 ② — le miroir du site, statut par statut', () => {
  /** La table du site : `getShipmentPresentation`, lue (jamais importée — D93). */
  const tonsDuSite = (): Record<string, string> => {
    const source = lire('apps/user-ui/src/components/dashboard/shipments/shipments.types.ts');
    const bloc = source.slice(source.indexOf('export function getShipmentPresentation'));
    const out: Record<string, string> = {};
    const motif = /case "([A-Z_]+)":([\s\S]*?)(?=\n    case "|\n    default:|\n  }\n)/g;
    let trouve: RegExpExecArray | null;
    while ((trouve = motif.exec(bloc)) !== null) {
      // Le PREMIER ton rencontré dans la branche : c'est le cas courant, celui
      // que le téléphone peut connaître sans la donnée supplémentaire.
      const ton = trouve[2].match(/badgeTone: "(\w+)"/);
      if (ton) out[trouve[1]] = ton[1];
    }
    return out;
  };

  /** La correspondance des vocabulaires : le site nomme des teintes, nous des SENS. */
  const EQUIVALENCES: Record<string, TonDeStatut> = {
    slate: 'neutre',
    teal: 'encours',
    amber: 'attention',
    emerald: 'fait',
    red: 'alerte',
  };

  it('la lecture du site trouve bien ses statuts', () => {
    const site = tonsDuSite();
    expect(Object.keys(site).length).toBeGreaterThanOrEqual(6); // la sonde a visé juste
  });

  it('chaque statut porte le même SENS des deux côtés', () => {
    const site = tonsDuSite();
    const ecarts: string[] = [];
    for (const [statut, tonDuSite] of Object.entries(site)) {
      const attendu = EQUIVALENCES[tonDuSite];
      if (attendu === undefined) continue; // une teinte que le site ajouterait
      if (TON_DE_L_ENVOI[statut] !== attendu) {
        ecarts.push(`${statut}: site=${attendu} · mobile=${TON_DE_L_ENVOI[statut]}`);
      }
    }
    expect(ecarts).toEqual([]);
  });
});

describe('D133 ③ — les deux listes affichent le ton ET le mot', () => {
  // D150 — LA RÈGLE N'A PAS CHANGÉ, SON DOMICILE SI. La carte des envois vivait
  // dans le corps de `shipments/mine.tsx` (défaut de D148 1B, toléré faute de
  // champ de saisie) ; elle est sortie dans son propre module quand les cartes
  // sont devenues des rangées. **La fiche a rougi au déménagement, et c'est son
  // travail** : elle est le seul endroit qui savait que ce fichier portait le ton.
  const ecrans = [
    'apps/mobile/src/components/activite/rangee-d-envoi.tsx',
    'apps/mobile/src/app/trips/mine.tsx',
  ];

  it.each(ecrans)('%s peint sa pastille et garde son libellé', (chemin) => {
    const code = lire(chemin);
    expect(code).toContain('habillageDuTon');
    expect(code).toContain('habillage.fond');
    expect(code).toContain('habillage.encre');
    // WCAG 1.4.1 — la couleur n'est jamais seule : le mot du statut reste.
    expect(code).toMatch(/t\(`status\.\$\{\w+\.statut\}`\)/);
    // Et l'ancien gris uniforme a disparu.
    expect(code).not.toMatch(/styles\.badge, \{ backgroundColor: theme\.backgroundElement \}/);
  });

  it.each(ecrans)('%s écrit « Ville, Pays »', (chemin) => {
    const code = lire(chemin);
    expect(code).toContain('libelleVilleEtPays');
    expect(code).toContain('paysDe(');
  });
});

describe('D133 ④ — le pays traverse la projection', () => {
  it('les deux projections lisent le code pays que le serveur sert', () => {
    // Cinquième forme du défaut de D127 : `GET /me/bookings` servait
    // `originCountryCode` (mesuré sur la pile) et la projection le jetait.
    for (const module of ['apps/mobile/src/lib/mes-envois.ts', 'apps/mobile/src/lib/mes-trajets.ts']) {
      const code = lire(module);
      expect(code).toContain('originCountryCode');
      expect(code).toContain('destinationCountryCode');
      expect(code).toContain('paysDepart');
      expect(code).toContain('paysArrivee');
    }
  });
});

/**
 * **R39.5 / D309 — CHAQUE COUPLE DE CETTE TABLE SE MESURE, ET C'EST LA GARDE QUI
 * MANQUAIT.**
 *
 * Mesuré le 12/12/2026 : `TONS.neutre.clair` portait l'encre `#64748B` sur le
 * fond `#F1F5F9`, soit **4,34:1** — sous AA. Les quatre autres tons passaient
 * (6,84 à 7,29). **Et aucune fiche ne l'a dit** : celles de D133 comparaient les
 * deux fronts, couvraient les quinze statuts et vérifiaient que deux tons
 * diffèrent — jamais qu'un ton se LIT. *Une table de couleurs sans fiche de
 * contraste est une table dont on sait seulement qu'elle est cohérente.*
 *
 * Un fond translucide est **composé** sur la page avant d'être mesuré : le défaut
 * d'instrument payé en D308, ici dès l'écriture.
 */
describe('D309 — chaque ton se LIT, dans les deux thèmes', () => {
  /** `rgba(r,g,b,a)` posé sur un fond opaque → la couleur réellement vue. */
  function compose(couche: string, dessous: string): string {
    const m = couche.match(/[\d.]+/g);
    if (!m || m.length < 4) return couche;
    const [r, g, b, a] = m.map(Number);
    const n = Number.parseInt(dessous.slice(1), 16);
    const [R, G, B] = [(n >> 16) & 0xff, (n >> 8) & 0xff, n & 0xff];
    const melange = (x: number, y: number) => Math.round(x * a + y * (1 - a));
    const hex = (x: number) => x.toString(16).padStart(2, '0');
    return `#${hex(melange(r, R))}${hex(melange(g, G))}${hex(melange(b, B))}`;
  }

  const PAGE = { clair: '#ffffff', sombre: '#000000' } as const;

  it.each(Object.keys(TONS) as TonDeStatut[])(
    'le ton « %s » passe AA sur son propre fond, en clair comme en sombre',
    (ton) => {
      for (const theme of ['clair', 'sombre'] as const) {
        const { fond, encre } = TONS[ton][theme];
        const fondVu = fond.startsWith('rgba') ? compose(fond, PAGE[theme]) : fond;
        expect({ ton, theme, lisible: contraste(encre, fondVu) >= SEUIL_AA_TEXTE }).toEqual({
          ton,
          theme,
          lisible: true,
        });
      }
    }
  );

  it('et la table porte bien cinq tons — une fiche qui compte doit prouver qu’elle a compté', () => {
    expect(Object.keys(TONS)).toHaveLength(5);
  });
});
