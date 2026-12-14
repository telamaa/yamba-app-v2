import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { periodesAProposer, TOUTES_LES_PERIODES } from '@/lib/finances/periodes';

/**
 * periodes-des-deux-fronts.spec.ts — R42 / D328
 * ==============================================
 * Le sélecteur de période vit sur **les deux fronts**, et c'est la CONDITION et
 * les MOTS qui doivent être identiques, pas la forme : le site aligne des chips,
 * le téléphone fait **défiler une rangée de pastilles**, parce qu'un
 * `SegmentedControl` est fait pour deux ou trois segments connus d'avance, pas
 * pour une liste de mois qui grandit. *Copier le widget de l'autre front est la
 * mauvaise façon d'obtenir la parité* (D101).
 */

const MOBILE = resolve(__dirname, '../../..');
const WEB = resolve(MOBILE, '../user-ui');
const RACINE = resolve(MOBILE, '../..');

const lire = (racine: string, chemin: string): string => readFileSync(join(racine, chemin), 'utf8');
const sansCommentaires = (code: string): string =>
  code
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
    .replace(/^[ \t]*\/\/.*$/gm, ' ');

const ECRAN_WEB = 'src/components/dashboard/sections/FinancesSection.tsx';
const ECRAN_NATIF = 'src/app/bilan.tsx';

describe('① le module des périodes est le MÊME des deux côtés', () => {
  it('octet pour octet', () => {
    // Sixième fichier pur dupliqué entre les deux fronts, après
    // `pricing-example`, `search-facets`, `parcel-weight`, `etat-de-versement`
    // et `calendrier-de-versement`.
    expect(lire(MOBILE, 'src/lib/finances/periodes.ts')).toBe(lire(WEB, 'src/lib/finances/periodes.ts'));
  });

  it('et il reste SANS AUCUN import', () => {
    // Un seul import suffirait à le rendre inchargeable par ce harnais (A223).
    expect(sansCommentaires(lire(MOBILE, 'src/lib/finances/periodes.ts'))).not.toMatch(/^\s*import\s/m);
  });

  /** La granularité la plus fine est servie, l'autre est DÉDUITE (D328 1C). */
  it('les années sont déduites, jamais servies', () => {
    const contrat = lire(RACINE, 'packages/libs/api-contracts/src/booking/booking-wallet.schema.ts');
    expect(contrat).toContain('availablePeriods');
    expect(contrat).not.toContain('availableYears');
    expect(periodesAProposer(['2026-07'])).toEqual([TOUTES_LES_PERIODES, '2026', '2026-07']);
  });
});

describe('② les deux écrans se comportent pareil', () => {
  it.each([
    ['le site', WEB, ECRAN_WEB],
    ['le téléphone', MOBILE, ECRAN_NATIF],
  ])('%s lit la règle partagée, il ne la refait pas', (_nom, racine, chemin) => {
    const src = sansCommentaires(lire(racine, chemin));
    expect(src).toContain('periodesAProposer');
    expect(src).toContain('libelleDeLaPeriode');
    /**
     * **Aucun nom de mois en dur**, et c'est le vrai mode de défaillance : un
     * écran qui écrit « janvier » n'a plus de langue.
     *
     * Le premier jet interdisait `toLocaleDateString` dans tout le fichier et
     * rougissait sur le formatage des dates de l'ÉTAPE BANCAIRE, qui n'a rien à
     * voir. *Quand une fiche a tort, on change sa NATURE* (D110) — neuvième fois
     * ce mois-ci qu'un balayage vise une orthographe plutôt qu'un usage.
     */
    for (const mois of ['janvier', 'January', 'juillet', 'July', 'décembre', 'December']) {
      expect(src).not.toContain(mois);
    }
  });

  /**
   * **La rangée n'apparaît qu'au-delà d'un choix.** *Une porte qui ne mène qu'à
   * l'endroit où l'on est déjà n'est pas une porte* (A205).
   */
  it.each([
    ['le site', WEB, ECRAN_WEB],
    ['le téléphone', MOBILE, ECRAN_NATIF],
  ])('%s cache le sélecteur quand il n’y a qu’un choix', (_nom, racine, chemin) => {
    expect(sansCommentaires(lire(racine, chemin))).toMatch(/periodes\.length > 1/);
  });

  /**
   * **« rien du tout » et « rien CE mois-là » ne sont pas le même vide** : une
   * liste vide se lit « tu n'as rien gagné ». Les deux écrans distinguent.
   */
  it.each([
    ['le site', WEB, ECRAN_WEB],
    ['le téléphone', MOBILE, ECRAN_NATIF],
  ])('%s distingue les deux vides', (_nom, racine, chemin) => {
    const src = sansCommentaires(lire(racine, chemin));
    expect(src).toMatch(/period\.none|periode\.none/);
  });

  /**
   * **Les totaux ne doivent JAMAIS survivre à un changement de période.** Le
   * site met la période dans la clé de cache ; le téléphone relit au changement.
   * *Garder l'ancienne réponse sous la nouvelle étiquette serait le mensonge
   * qu'on cherche à éviter, et c'est l'écran de l'argent.*
   */
  it('le site met la période dans la CLÉ de cache', () => {
    const src = sansCommentaires(lire(WEB, 'src/hooks/useWallet.ts'));
    expect(src).toContain('queryKey: [...WALLET_QUERY_KEY, period]');
    expect(src).not.toContain('keepPreviousData');
    expect(src).not.toContain('placeholderData');
  });

  it('le téléphone relit quand la période change', () => {
    const src = sansCommentaires(lire(MOBILE, ECRAN_NATIF));
    expect(src).toContain('lireMonBilan(periode)');
    expect(src).toMatch(/\[t, periode\]/);
  });
});

describe('③ les mots de la période existent dans les QUATRE dictionnaires', () => {
  const dictionnaires = [
    ['mobile/fr', join(MOBILE, 'messages/fr/bilan.json'), 'periode'],
    ['mobile/en', join(MOBILE, 'messages/en/bilan.json'), 'periode'],
    ['site/fr', join(WEB, 'messages/fr/finances.json'), 'period'],
    ['site/en', join(WEB, 'messages/en/finances.json'), 'period'],
  ] as const;

  it.each(dictionnaires)('%s porte les quatre clés', (_nom, chemin, cle) => {
    const dico = JSON.parse(readFileSync(chemin, 'utf8')) as Record<string, Record<string, string>>;
    for (const feuille of ['label', 'all', 'noneTitle', 'none']) {
      expect((dico[cle]?.[feuille] ?? '').length).toBeGreaterThan(2);
    }
  });

  /** Les deux fronts disent la même chose, dans les deux langues. */
  it.each(['fr', 'en'])('les deux fronts servent les mêmes phrases (%s)', (langue) => {
    const site = JSON.parse(lire(WEB, `messages/${langue}/finances.json`)) as Record<string, Record<string, string>>;
    const tel = JSON.parse(lire(MOBILE, `messages/${langue}/bilan.json`)) as Record<string, Record<string, string>>;
    expect(tel.periode).toEqual(site.period);
  });
});

describe('④ le serveur reste le seul à compter', () => {
  /**
   * Décision 2A d'A83 : *les totaux sont calculés par le serveur, et le front ne
   * recalcule jamais.* Un filtre est exactement l'endroit où la tentation
   * revient — additionner les lignes visibles serait plus simple, et faux le
   * jour où une ligne porte un montant nul.
   */
  it.each([
    ['le site', WEB, ECRAN_WEB],
    ['le téléphone', MOBILE, ECRAN_NATIF],
  ])('%s n’additionne aucune ligne', (_nom, racine, chemin) => {
    const src = sansCommentaires(lire(racine, chemin));
    expect(src).not.toMatch(/items\s*\.\s*reduce/);
    expect(src).not.toMatch(/\.reduce\(\(acc/);
  });
});
