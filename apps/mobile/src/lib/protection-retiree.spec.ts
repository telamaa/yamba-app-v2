/**
 * protection-retiree.spec.ts — R41.11 / D321 : le palier payant est RETIRÉ.
 * =========================================================================
 * Yamba n'assure rien. Le palier « Garantie Yamba 500 € — +6 € » vendait une
 * couverture sans aucun mécanisme pour la verser (R41.10 : le plafond n'avait
 * que des consommateurs d'AFFICHAGE), et le § 6.1 des CGU excluait déjà la
 * responsabilité pour « perte, vol ou détérioration ».
 *
 * ── CE QUE CETTE FICHE ÉPINGLE, ET POURQUOI PAS AUTRE CHOSE ─────────────────
 * **D98, mot pour mot : une fiche épingle ce qui SURVIT à un changement
 * d'avis.** Le jour où un assureur signe, le palier revient — avec son nom
 * (GAR-02) et sans changer le schéma (GAR-03). Donc on n'épingle pas « il y a
 * un seul palier pour toujours » : on épingle **la cohérence des trois
 * sources** (contrat, téléphone, site) et le fait que **le type survit à
 * l'offre**.
 *
 * ── POURQUOI readFileSync ET NON UN IMPORT ─────────────────────────────────
 * D93 : un `import` à travers une frontière de projet est une dépendance de
 * BUILD — `targetDefaults.test.dependsOn = ["^build"]` ferait construire
 * user-ui avant de tester le mobile, et coupler deux contrôles de CI. Les cinq
 * fiches de parité existantes lisent l'autre front de la même façon.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { PROTECTION_TIERS_SOUSCRIPTIBLES, ProtectionTierSchema } from '@packages/api-contracts';

const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');

const ECRAN_NATIF = resolve(MOBILE, 'src/app/booking/protection.tsx');
const ECRAN_WEB = resolve(WEB, 'src/components/booking/steps/StepParcel.tsx');

const lire = (chemin: string): string => {
  expect(existsSync(chemin)).toBe(true);
  return readFileSync(chemin, 'utf8');
};

/** Les commentaires EXPLIQUENT le retrait : ils citent donc le palier retiré.
 *  Une fiche qui cherche une chaîne sans les dépouiller rougit sur sa propre
 *  justification — défaut payé cinq fois dans ce dépôt (A224 lot 5, D110). */
const sansCommentaires = (source: string): string =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

describe('le contrat — on retire l’OFFRE, jamais le TYPE', () => {
  it('un seul niveau est souscriptible, et c’est BASIC', () => {
    expect([...PROTECTION_TIERS_SOUSCRIPTIBLES]).toEqual(['BASIC']);
  });

  /** PRC-08 — le snapshot d’une réservation est immuable : une réservation
   *  passée qui porte EXTENDED_500 doit continuer à se relire. */
  it('EXTENDED_500 reste une valeur VALIDE du contrat', () => {
    expect(ProtectionTierSchema.safeParse('EXTENDED_500').success).toBe(true);
  });

  it('la liste souscriptible ne contient que des valeurs du contrat', () => {
    for (const niveau of PROTECTION_TIERS_SOUSCRIPTIBLES) {
      expect(ProtectionTierSchema.safeParse(niveau).success).toBe(true);
    }
  });
});

describe('l’écran natif n’OFFRE plus le palier payant', () => {
  const natif = () => sansCommentaires(lire(ECRAN_NATIF));

  it('aucune ligne de palier EXTENDED_500 n’est rendue', () => {
    expect(natif()).not.toMatch(/tier="EXTENDED_500"/);
    expect(natif()).not.toMatch(/EXTENDED_500/);
  });

  it('la protection de base est toujours proposée', () => {
    expect(natif()).toMatch(/tier="BASIC"/);
  });

  /** Le dépliant d’exclusions partait AVEC le palier : garder la liste ferait
   *  croire qu’il reste une couverture dont ce serait le périmètre. */
  it('le dépliant d’exclusions a disparu avec lui', () => {
    expect(natif()).not.toMatch(/exclusions/i);
  });

  /** Les deux paramètres de plateforme ne servaient qu’à l’argumentaire de
   *  vente. Une valeur lue et jamais utilisée est le défaut que R41.10
   *  dénonçait : on ne la lit plus. */
  it('l’écran ne lit plus le plafond ni la prime de la plateforme', () => {
    expect(natif()).not.toMatch(/protectionExtendedCapCents/);
    expect(natif()).not.toMatch(/protectionExtendedPremiumCents/);
  });
});

describe('le site non plus — et c’est la même mesure, pas la même confiance', () => {
  const web = () => sansCommentaires(lire(ECRAN_WEB));

  it('le palier payant n’est plus rendu', () => {
    expect(web()).not.toMatch(/EXTENDED_500/);
  });

  it('la protection de base est toujours rendue', () => {
    expect(web()).toMatch(/insurance\.basic\.title/);
  });

  it('le site ne lit plus le plafond ni la prime', () => {
    expect(web()).not.toMatch(/protectionExtendedCapCents/);
    expect(web()).not.toMatch(/protectionExtendedPremiumCents/);
  });

  /** D100 — un `false ? … : …` est du style mort qui a l’air d’une règle. */
  it('la variable morte photosRequired n’existe plus', () => {
    expect(web()).not.toMatch(/photosRequired/);
  });
});

describe('les quatre dictionnaires ne traduisent plus ce qui n’existe plus', () => {
  const dicos = [
    resolve(MOBILE, 'messages/fr/booking.json'),
    resolve(MOBILE, 'messages/en/booking.json'),
    resolve(WEB, 'messages/fr/booking.json'),
    resolve(WEB, 'messages/en/booking.json'),
  ];

  it.each(dicos)('%s ne porte plus de clé du palier payant', (chemin) => {
    const dico = JSON.parse(lire(chemin)) as Record<string, Record<string, unknown>>;
    const bloc = (dico.protection ?? dico.insurance) as Record<string, unknown> | undefined;
    expect(bloc).toBeDefined();
    expect(bloc).not.toHaveProperty('extended');
    expect(bloc).toHaveProperty('basic');
  });

  /**
   * **UNE CLÉ QUE PLUS RIEN N’ÉMET EST PIRE QU’UNE CLÉ MANQUANTE** : `tsc` ne
   * la voit pas (un gabarit se type toujours) et le contrôle i18n de la CI
   * compare FR et EN ENTRE EUX — deux dictionnaires également morts sont un
   * miroir parfait. C’est l’angle mort nommé par D83.
   */
  it.each(dicos)('%s ne traduit plus le code d’erreur des photos', (chemin) => {
    expect(lire(chemin)).not.toMatch(/PHOTOS_REQUIRED_WITH_GUARANTEE/);
  });
});
