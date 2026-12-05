/**
 * exchange-radius.spec.ts — la souplesse d'un lieu d'échange (D230, lot 3a).
 * ============================================================================
 * **La fiche qui compte est la ③** : elle garde ce qui est DÉJÀ ENREGISTRÉ.
 * Des trajets publiés portent 15 ou 20 km, deux rayons que le catalogue ne
 * propose plus — et un formulaire qui n'en montrerait aucun comme sélectionné
 * ferait poser silencieusement une autre valeur au premier cran.
 *
 * *Un contrôle qui affiche une valeur qu'il n'applique pas est pire qu'un
 * contrôle vide* (D99 3C) ; ici, c'est le contraire exact, et c'est la même
 * famille : un contrôle qui N'AFFICHE PAS la valeur qu'il applique.
 *
 * La ② garde la raison du lot : les deux fronts proposaient des listes
 * DIFFÉRENTES, et c'est la troisième fois que ce dépôt paie ce défaut.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  RAYONS_DUNE_ZONE,
  RAYONS_DUN_POINT,
  RAYONS_OFFERTS,
  catalogueDeSouplesses,
  estUnPoint,
  memeSouplesse,
  souplesseAuCatalogue,
  souplesseDOuverture,
  souplessesPour,
  type LocationKind,
} from '@/lib/exchange-radius';
import { flexibilitesPour, lieuxParDefaut, memeFlexibilite } from '@/lib/publish-trip';

const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');

const NATURES: readonly LocationKind[] = ['AIRPORT', 'TRAIN_STATION', 'CITY_AREA'];

/* ─────────────────────────────────────────────────────────────────────── */

describe('① le module est la MÊME copie des deux côtés', () => {
  it('octet pour octet', () => {
    const ici = readFileSync(join(MOBILE, 'src/lib/exchange-radius.ts'));
    const laBas = readFileSync(join(WEB, 'src/lib/exchange-radius.ts'));
    expect(laBas.equals(ici)).toBe(true);
  });

  it('et il n’importe RIEN', () => {
    const source = readFileSync(join(MOBILE, 'src/lib/exchange-radius.ts'), 'utf8');
    expect(source).not.toMatch(/^\s*import\s/m);
    expect(source).not.toMatch(/\brequire\(/);
  });
});

describe('② LA RAISON DU LOT — plus aucune liste n’est écrite deux fois', () => {
  it('le site ne déclare PLUS ses rayons à la main', () => {
    // La divergence venait de là : `getFlexOptions` listait 5, 10, 15, 20 et le
    // téléphone 5, 10, 20. On vise l'USAGE : la fonction doit APPELER le module
    // partagé, et non contenir des nombres.
    const carte = readFileSync(
      join(WEB, 'src/components/trips/create/LocationCard.tsx'),
      'utf8'
    );
    const debut = carte.indexOf('function getFlexOptions');
    expect(debut).toBeGreaterThan(-1);
    const corps = carte.slice(debut, carte.indexOf('\n}', debut));
    expect(corps).toContain('souplessesPour');
    expect(corps).not.toMatch(/radiusKm:\s*\d+/);
  });

  it('et il ne nomme plus un rayon par une clé figée', () => {
    // *Un libellé qui demande une clé par valeur fait diverger les listes qu'il
    // nomme* : ajouter un rayon coûtait une clé au site et rien au téléphone.
    const copie = readFileSync(
      join(WEB, 'src/components/trips/create/create-trip.copy.ts'),
      'utf8'
    );
    expect(copie).not.toMatch(/flexRadius\d+\s*:/);
    expect(copie).toMatch(/flexRadius:\s*\(km: number\)/);
  });

  it('le téléphone DÉLÈGUE aussi — ses deux noms ne recopient pas la règle', () => {
    for (const kind of NATURES) {
      expect(flexibilitesPour(kind)).toEqual(souplessesPour(kind, null));
    }
    expect(memeFlexibilite({ flexibility: 'RADIUS', radiusKm: 3 }, { flexibility: 'RADIUS', radiusKm: 3 })).toBe(
      true
    );
  });
});

describe('③ LA GARDE — ce qui est enregistré ne disparaît pas de l’écran', () => {
  it('un rayon RETIRÉ du catalogue reste proposé quand il est posé', () => {
    for (const ancien of [15, 20]) {
      const courante = { flexibility: 'RADIUS' as const, radiusKm: ancien };
      expect(souplesseAuCatalogue('CITY_AREA', courante)).toBe(false);
      const options = souplessesPour('CITY_AREA', courante);
      expect(options.some((o) => memeSouplesse(o, courante))).toBe(true);
      // Il est posé EN FIN de liste : plus recommandé, toujours atteignable.
      expect(options[options.length - 1]).toEqual(courante);
    }
  });

  it('CONTRE-ESSAI — sans ce second terme, AUCUNE option ne serait sélectionnée', () => {
    // La preuve que la garde voit quelque chose : c'est l'état qu'aurait
    // produit un simple remplacement de la liste.
    const courante = { flexibility: 'RADIUS' as const, radiusKm: 20 };
    const catalogue = catalogueDeSouplesses('CITY_AREA');
    expect(catalogue.some((o) => memeSouplesse(o, courante))).toBe(false);
  });

  it('mais une souplesse qui ne VEUT RIEN DIRE pour ce lieu n’est pas rescapée', () => {
    // « Exact » sur une zone de ville : la rescaper la rendrait choisissable.
    const absurde = { flexibility: 'EXACT' as const, radiusKm: null };
    expect(souplessesPour('CITY_AREA', absurde).some((o) => memeSouplesse(o, absurde))).toBe(false);
  });

  it('une valeur DÉJÀ au catalogue n’est pas ajoutée deux fois', () => {
    const courante = { flexibility: 'RADIUS' as const, radiusKm: RAYONS_DUNE_ZONE[0] };
    const options = souplessesPour('CITY_AREA', courante);
    expect(options.filter((o) => memeSouplesse(o, courante))).toHaveLength(1);
  });
});

describe('④ le catalogue, et pourquoi il dépend de la NATURE du lieu', () => {
  it('un point a « exact » ; une zone ne l’a pas — elle n’a pas de point', () => {
    expect(estUnPoint('AIRPORT')).toBe(true);
    expect(estUnPoint('TRAIN_STATION')).toBe(true);
    expect(estUnPoint('CITY_AREA')).toBe(false);
    for (const kind of ['AIRPORT', 'TRAIN_STATION'] as const) {
      expect(catalogueDeSouplesses(kind).some((o) => o.flexibility === 'EXACT')).toBe(true);
      // « Toute la ville » autour d'un aéroport ne nomme plus un aéroport.
      expect(catalogueDeSouplesses(kind).some((o) => o.flexibility === 'CITY_WIDE')).toBe(false);
    }
    expect(catalogueDeSouplesses('CITY_AREA').some((o) => o.flexibility === 'EXACT')).toBe(false);
    expect(catalogueDeSouplesses('CITY_AREA').some((o) => o.flexibility === 'CITY_WIDE')).toBe(true);
  });

  it('les rayons d’un POINT restent à l’échelle d’un point', () => {
    // Au-delà, ce n'est plus la gare — et le libellé mentirait.
    expect(RAYONS_DUN_POINT).toEqual([2, 5]);
    for (const km of RAYONS_DUN_POINT) expect(km).toBeLessThanOrEqual(5);
  });

  it('aucun catalogue ne contient de doublon', () => {
    for (const kind of NATURES) {
      const clés = catalogueDeSouplesses(kind).map((o) => `${o.flexibility}:${o.radiusKm ?? 'x'}`);
      expect(new Set(clés).size).toBe(clés.length);
    }
  });

  it('un rayon est TOUJOURS accompagné d’un nombre, et réciproquement', () => {
    // Le serveur refuse `RADIUS` sans `radiusKm` : une option qui en produirait
    // une ferait échouer la publication APRÈS le geste.
    for (const kind of NATURES) {
      for (const o of catalogueDeSouplesses(kind)) {
        if (o.flexibility === 'RADIUS') expect(typeof o.radiusKm).toBe('number');
        else expect(o.radiusKm).toBeNull();
      }
    }
  });
});

describe('⑤ ce que l’écran POSE à l’ouverture', () => {
  it('un point s’ouvre sur « exact », une zone sur son rayon le plus serré', () => {
    expect(souplesseDOuverture('AIRPORT')).toEqual({ flexibility: 'EXACT', radiusKm: null });
    expect(souplesseDOuverture('CITY_AREA')).toEqual({
      flexibility: 'RADIUS',
      radiusKm: RAYONS_DUNE_ZONE[0],
    });
  });

  it('et les lieux par défaut la LISENT — ils ne recopient plus 10 km', () => {
    // Ce fichier posait `radiusKm: 10` en dur : c'est exactement le nombre qui
    // reste quand la liste change autour de lui.
    for (const mode of ['PLANE', 'TRAIN', 'CAR'] as const) {
      for (const lieu of lieuxParDefaut(mode)) {
        const souplesse = { flexibility: lieu.flexibility, radiusKm: lieu.radiusKm };
        expect(souplesseAuCatalogue(lieu.kind, souplesse)).toBe(true);
        expect(souplesse).toEqual(souplesseDOuverture(lieu.kind));
      }
    }
  });
});

describe('⑥ tout ce que l’écran propose, le SERVEUR l’accepte', () => {
  it('les rayons sont des entiers dans les bornes du contrat (1..100)', () => {
    // *Une valeur que l'écran propose et que le serveur refuse est un refus qui
    // arrive après le geste.* Les bornes sont celles de
    // `apps/trip-service/src/schemas/trip.schema.ts`.
    expect(RAYONS_OFFERTS.length).toBeGreaterThan(0);
    for (const km of RAYONS_OFFERTS) {
      expect(Number.isInteger(km)).toBe(true);
      expect(km).toBeGreaterThanOrEqual(1);
      expect(km).toBeLessThanOrEqual(100);
    }
  });

  it('et ces bornes sont bien celles que le serveur écrit — lues à l’exécution', () => {
    const schema = readFileSync(
      resolve(MOBILE, '../trip-service/src/schemas/trip.schema.ts'),
      'utf8'
    );
    const debut = schema.indexOf('export const tripLocationPointSchema');
    expect(debut).toBeGreaterThan(-1);
    const corps = schema.slice(debut, schema.indexOf('});', debut));
    expect(corps).toMatch(/radiusKm:\s*z\.number\(\)\.int\(\)\.min\(1\)\.max\(100\)/);
  });
});
