/**
 * compte-a-rebours-parite.spec.ts — R41.8 : la même règle des deux côtés.
 * =======================================================================
 * **Huitième fichier du dépôt dupliqué à l'octet près**, après
 * `pricing-example`, `search-facets`, `parcel-weight`, `price-gauge`,
 * `bag-products`, `capacite-restante` et `familles-affichees`.
 *
 * *Deux copies d'un même arrondi sont deux arrondis* — et un compte à rebours
 * qui arrondit vers le haut d'un côté et vers le bas de l'autre afficherait deux
 * durées différentes pour la même demande, sans que rien ne rougisse.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');
const lire = (c: string) => readFileSync(c, 'utf8');

describe('la règle du compte à rebours est jumelle', () => {
  it('les deux copies sont identiques à l’octet', () => {
    const duTel = lire(resolve(MOBILE, 'src/lib/compte-a-rebours.ts'));
    const duSite = lire(resolve(WEB, 'src/lib/compte-a-rebours.ts'));
    expect(duTel.length).toBeGreaterThan(1500);
    expect(duTel).toBe(duSite);
  });

  it('et elle reste pure : aucun import, aucun minuteur', () => {
    const nu = lire(resolve(MOBILE, 'src/lib/compte-a-rebours.ts'))
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    expect(nu).not.toMatch(/^\s*import\s/m);
    expect(nu).not.toMatch(/setInterval|setTimeout/);
  });

  /**
   * La fenêtre de réponse est de 24 h côté serveur (`ACCEPTANCE_WINDOW_HOURS`,
   * DEA-01). La règle ne la REDÉCLARE pas : elle reçoit `expiresAt` et le début.
   * *Un front qui redéclare une fenêtre serveur ment le jour où elle change.*
   */
  it('la règle ne redéclare aucune fenêtre de 24 heures', () => {
    const nu = lire(resolve(MOBILE, 'src/lib/compte-a-rebours.ts'))
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');
    expect(nu).not.toMatch(/\b24\b/);
    expect(nu).not.toMatch(/ACCEPTANCE_WINDOW/);
  });
});
