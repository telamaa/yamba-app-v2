import { readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { CARRIER_RATING_CRITERIA, SHIPPER_RATING_CRITERIA } from '@packages/api-contracts';

import { CARRIER_CRITERIA, SHIPPER_CRITERIA, criteresPour } from '@/lib/rating-form';

/**
 * D136 — la notation marche des DEUX côtés.
 *
 * Le serveur répondait déjà au Voyageur (`viewerRole: CARRIER · ratedRole:
 * SHIPPER · canRate: true`, mesuré sur la pile le 29/11) ; l'app jetait, pour
 * une raison qui avait expiré. Ces fiches tiennent les trois choses qui
 * peuvent redevenir fausses : les critères par rôle, l'écran unique, et
 * l'entrée qui ne se déduit pas.
 */
const MOBILE = resolve(__dirname, '../..');
const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');

describe('D136 ① — les critères suivent le rôle noté, et viennent du contrat', () => {
  it('les deux listes sont celles du contrat Zod', () => {
    // L'app RECOPIE (zod est hors du bundle Metro, A223) : la fiche confronte.
    expect([...CARRIER_CRITERIA]).toEqual([...CARRIER_RATING_CRITERIA]);
    expect([...SHIPPER_CRITERIA]).toEqual([...SHIPPER_RATING_CRITERIA]);
  });

  it('on note le Voyageur sur SES critères, l’Expéditeur sur les siens', () => {
    expect(criteresPour('CARRIER')).toEqual([...CARRIER_RATING_CRITERIA]);
    expect(criteresPour('SHIPPER')).toEqual([...SHIPPER_RATING_CRITERIA]);
  });

  it('les six critères ont leurs textes dans les deux langues', () => {
    // Le refus de l'app disait « les textes n'existent pas » — c'était vrai.
    for (const langue of ['fr', 'en']) {
      const criteres = JSON.parse(lire(`messages/${langue}/shipment.json`)).rating.criteria;
      for (const code of [...CARRIER_RATING_CRITERIA, ...SHIPPER_RATING_CRITERIA]) {
        expect(typeof criteres[code]?.name).toBe('string');
        expect(typeof criteres[code]?.desc).toBe('string');
        expect(criteres[code].desc.length).toBeGreaterThan(10);
      }
    }
  });
});

describe('D136 ② — un seul écran, deux routes, deux sorties', () => {
  it('l’écran vit hors des routes', () => {
    expect(existsSync(join(MOBILE, 'src/components/rating/ecran-de-notation.tsx'))).toBe(true);
    // Deux écrans jumeaux divergeraient en trois semaines.
    expect(lire('src/app/shipment/[id]/rate.tsx').length).toBeLessThan(1200);
    expect(lire('src/app/deal/[id]/rate.tsx').length).toBeLessThan(1500);
  });

  it('chaque route garde SA sortie', () => {
    expect(lire('src/app/shipment/[id]/rate.tsx')).toContain("pathname: '/shipment/[id]'");
    expect(lire('src/app/deal/[id]/rate.tsx')).toContain("pathname: '/deal/[id]'");
  });

  it('les critères affichés viennent du rôle SERVI, jamais d’une constante', () => {
    const ecran = lire('src/components/rating/ecran-de-notation.tsx');
    expect(ecran).toContain('criteresPour(context.ratedRole)');
    expect(ecran).not.toContain('CARRIER_CRITERIA.map');
  });

  it('et le refus du Voyageur a disparu de bout en bout', () => {
    const api = lire('src/lib/api/rating.api.ts');
    expect(api).not.toContain('WrongRatingSideError');
    expect(api).not.toContain("viewerRole !== 'SHIPPER'");
    expect(lire('src/components/rating/ecran-de-notation.tsx')).not.toContain('wrongRole');
  });
});

describe('D136 ③ — l’entrée se lit du serveur, elle ne se déduit pas', () => {
  it('le type du deal déclare enfin le verdict', () => {
    // Sixième forme du défaut de D127 : servi par l'API, absent du type.
    const module = lire('src/lib/mes-demandes.ts');
    expect(module).toContain('peutNoter');
    expect(module).toContain('notation.canRate === true');
  });

  it('l’écran du deal montre le geste SEULEMENT si le serveur l’autorise', () => {
    const ecran = lire('src/app/deal/[id]/index.tsx');
    expect(ecran).toContain('demande.peutNoter &&');
    expect(ecran).toContain("pathname: '/deal/[id]/rate'");
    // Jamais désactivé : un bouton que le serveur refuse n'existe pas (A209).
    expect(ecran).not.toMatch(/disabled=\{!demande\.peutNoter\}/);
  });

  it('et le geste dit POURQUOI l’avis n’apparaît pas tout de suite', () => {
    // Le double-aveugle se tait si on ne l'explique pas : l'auteur croirait
    // que sa note n'est pas partie.
    for (const langue of ['fr', 'en']) {
      const textes = JSON.parse(lire(`messages/${langue}/myDeals.json`)).detail;
      expect(typeof textes.rateCta).toBe('string');
      expect(textes.rateCtaWhy.length).toBeGreaterThan(20);
    }
  });
});
