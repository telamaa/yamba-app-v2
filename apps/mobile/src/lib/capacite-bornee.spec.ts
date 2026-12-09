/**
 * capacite-bornee.spec.ts — **R14.1** : la copie du téléphone suit le contrat
 * ===========================================================================
 * Le téléphone **ne peut pas** importer `@packages/api-contracts` dans son
 * programme Metro (A223 : `tsconfig.json` ne le déclare pas, et `zod` n'a rien à
 * faire dans un bundle d'écran). Il garde donc sa copie des bornes — et cette
 * fiche, qui vit dans le **programme de tests** et peut lire le contrat, refuse
 * qu'elles divergent.
 *
 * *Deux copies d'une même borne sont deux bornes, et la seconde prend du retard
 * sans le dire.*
 *
 * Mesuré le 09/12/2026 avant ce lot : le serveur n'avait **aucun** maximum
 * (`z.number().positive()`), donc il acceptait 900 kg quand les deux fronts
 * plafonnaient à 30. La borne existe maintenant côté serveur, et c'est le
 * contrat qui la porte.
 */
import { MAX_CAPACITY_KG, MIN_CAPACITY_KG } from '@packages/api-contracts';

import { CAPACITE_MAX_KG, CAPACITE_MIN_KG, rameneCapacite } from './publish-pricing';

describe('R14.1 — les bornes de capacité du téléphone sont celles du contrat', () => {
  it('le plancher est le même', () => {
    expect(CAPACITE_MIN_KG).toBe(MIN_CAPACITY_KG);
  });

  it('et le plafond aussi', () => {
    expect(CAPACITE_MAX_KG).toBe(MAX_CAPACITY_KG);
  });

  it('le contrôle de l’écran ne laisse sortir aucune valeur que le serveur refuserait', () => {
    // Le vrai risque n'est pas la constante, c'est ce que le contrôle RAMÈNE :
    // une saisie hors bornes doit revenir dedans, sinon l'écran enverrait une
    // valeur que le serveur refuse — et la personne lirait un refus sans savoir
    // ce qu'elle a fait de mal.
    for (const saisie of [-10, 0, 1, 1.9, 2, 15, 30, 31, 1000, Number.NaN]) {
      const ramenee = rameneCapacite(saisie);
      expect(ramenee).toBeGreaterThanOrEqual(MIN_CAPACITY_KG);
      expect(ramenee).toBeLessThanOrEqual(MAX_CAPACITY_KG);
    }
  });
});
