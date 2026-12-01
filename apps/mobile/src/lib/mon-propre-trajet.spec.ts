/**
 * mon-propre-trajet.spec.ts — on ne réserve pas son propre trajet (D148 1C)
 * =========================================================================
 * Deux choses, et la seconde est celle qui aurait cassé l'écran pour TOUT LE
 * MONDE si elle était passée.
 *
 * ① La règle, et son usage à l'endroit.
 * ② **Deux absences ne font pas une égalité.** Un `===` naïf sur deux `undefined`
 *    rend `true` : un visiteur face à un trajet au propriétaire inconnu aurait
 *    été traité comme le propriétaire, et le bouton « Réserver » aurait disparu
 *    **pour tous**. C'est la forme « null vaut null » du piège payé six fois sur
 *    Mongo, transposée à une comparaison d'écran — et c'est exactement le genre
 *    de défaut qu'aucune recette ne trouve, parce qu'il ne se voit que dans un
 *    état que personne ne visite en développement.
 *
 * ③ **La parité des libellés avec le site**, lue au `readFileSync` et jamais par
 *    un `import` : un import à travers une frontière de projet est une
 *    dépendance de BUILD (D93). Le site porte ces phrases depuis des mois et
 *    elles ont été relues par un humain (D126 ②) — le mobile n'en invente pas
 *    d'autres, c'est ainsi que D102 avait attrapé deux chaînes inventées.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { estMonPropreTrajet, peutEtreReserve } from './mon-propre-trajet';

const MOI = '64b000000000000000000001';
const AUTRE = '64b000000000000000000002';

describe('① la règle', () => {
  it('mon trajet est le mien', () => {
    expect(estMonPropreTrajet({ lecteur: MOI, proprietaire: MOI })).toBe(true);
    expect(peutEtreReserve({ lecteur: MOI, proprietaire: MOI })).toBe(false);
  });

  it('le trajet d’un autre se réserve', () => {
    expect(estMonPropreTrajet({ lecteur: MOI, proprietaire: AUTRE })).toBe(false);
    expect(peutEtreReserve({ lecteur: MOI, proprietaire: AUTRE })).toBe(true);
  });

  it('un visiteur n’est le propriétaire de rien', () => {
    expect(estMonPropreTrajet({ lecteur: null, proprietaire: AUTRE })).toBe(false);
    expect(peutEtreReserve({ lecteur: undefined, proprietaire: AUTRE })).toBe(true);
  });
});

describe('② deux absences ne font pas une égalité', () => {
  it.each([
    [null, null],
    [undefined, undefined],
    [null, undefined],
    [undefined, null],
    ['', ''],
    [null, ''],
  ])('lecteur=%p propriétaire=%p → PAS le propriétaire', (lecteur, proprietaire) => {
    expect(
      estMonPropreTrajet({
        lecteur: lecteur as string | null | undefined,
        proprietaire: proprietaire as string | null | undefined,
      })
    ).toBe(false);
  });

  it('… donc le bouton « Réserver » reste offert au visiteur', () => {
    expect(peutEtreReserve({ lecteur: undefined, proprietaire: undefined })).toBe(true);
  });
});

describe('③ les libellés sont MOT POUR MOT ceux du site', () => {
  const RACINE = resolve(__dirname, '../../../..');
  const lire = (f: string) => JSON.parse(readFileSync(resolve(RACINE, f), 'utf8')) as Record<string, unknown>;

  const site = lire('apps/user-ui/messages/fr/trip-detail.json');
  const mobile = lire('apps/mobile/messages/fr/tripDetail.json');

  const ownerDuSite = (site as { owner?: Record<string, string> }).owner ?? {};
  const ownerDuMobile = (mobile as { owner?: Record<string, string> }).owner ?? {};

  it('le site porte bien ces phrases — sinon la fiche compare du vide', () => {
    expect(Object.keys(ownerDuSite).length).toBeGreaterThanOrEqual(3);
  });

  it.each(['title', 'subtitle'])('« owner.%s » dit la même chose des deux côtés', (cle) => {
    expect(ownerDuMobile[cle]).toBe(ownerDuSite[cle]);
  });

  /**
   * `edit` et `dashboard` ne sont PAS comparés : les destinations diffèrent
   * légitimement — le site envoie vers `/dashboard/trips`, le téléphone vers son
   * écran « Mes trajets ». *Une divergence de destination n'est pas une
   * divergence de phrase*, et comparer les deux ferait rougir la fiche pour une
   * différence voulue. Le mobile a sa propre clé `manage`, et son existence est
   * vérifiée ci-dessous.
   */
  it('le mobile a son propre libellé d’action, non vide', () => {
    expect(typeof ownerDuMobile.manage).toBe('string');
    expect((ownerDuMobile.manage ?? '').trim().length).toBeGreaterThan(0);
  });
});
