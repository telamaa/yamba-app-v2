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

/* ── ⑤ R43.2 ② / D332 — LA PÉRIODE EST UN MENU, PLUS UNE RANGÉE ───────────── */

/**
 * *« C'est pas beau, le “tout, 2026, …” que tu as ajouté. »* Trois défauts
 * mesurés, **une seule cause** : une liste hiérarchique couchée à l'horizontale.
 *
 * Ces fiches gardent **le contrôle employé**, pas son apparence — *un effet
 * d'interface se regarde ; ce qu'une fiche garde, c'est ce qui survit à un
 * changement d'avis* (D98).
 */
describe('⑤ le contrôle de la période est celui du système', () => {
  const NATIF = 'src/components/ui/selecteur-de-periode.tsx';
  const ANDROID = 'src/components/ui/selecteur-de-periode.android.tsx';

  it('le téléphone monte le sélecteur, il ne dessine plus de pastilles', () => {
    const src = sansCommentaires(lire(MOBILE, ECRAN_NATIF));
    expect(src).toContain('<SelecteurDePeriode');
    // La peinture de sélection faite à la main a disparu, pas été désactivée.
    for (const mort of ['pastilleDePeriode', 'contenuDesPeriodes', 'rangeeQuiDefile']) {
      expect(src).not.toContain(mort);
    }
    // Et plus aucun `accessibilityRole="tab"` : une période n'est pas un onglet.
    expect(src).not.toMatch(/accessibilityRole="tab"/);
  });

  it('le site s’en remet au contrôle du NAVIGATEUR', () => {
    const src = sansCommentaires(lire(WEB, ECRAN_WEB));
    expect(src).toContain('<select');
    // Un contrôle sans nom est muet au lecteur d'écran : le label est explicite.
    expect(src).toContain('htmlFor="periode-des-finances"');
    expect(src).toContain('id="periode-des-finances"');
    // Plus de `aria-pressed` : ce n'était pas un groupe de bascules.
    expect(src).not.toContain('aria-pressed={periode');
  });

  /**
   * **iOS : `appearance="menu"`**, c'est-à-dire `SwiftUI.Picker` en
   * `.pickerStyle(.menu)` — le bouton compact « sept. 2026 ⌄ ». *Rien à
   * redessiner* (D143).
   */
  it('iOS prend le menu du système', () => {
    const src = sansCommentaires(lire(MOBILE, NATIF));
    expect(src).toContain('appearance="menu"');
    expect(src).toContain("from '@expo/ui'");
  });

  /**
   * **Android ancre le menu sur un `Chip`, jamais sur un `TextField`.** Le
   * `Picker` d'`@expo/ui` y rend un `ExposedDropdownMenuBox` ancré sur un champ
   * de formulaire — *un champ de saisie annonce qu'on peut y écrire*, et un
   * filtre n'est pas une saisie. C'est `selecteur-de-reglage.tsx` réappliqué.
   */
  it('Android ancre le menu Material sur un Chip', () => {
    const src = sansCommentaires(lire(MOBILE, ANDROID));
    expect(src).toContain('AssistChip');
    expect(src).toContain('DropdownMenu.Trigger');
    expect(src).not.toContain('TextField');
  });

  /**
   * **UN MENU QU'ON NE PEUT PLUS FERMER.** `expanded` sans `onDismissRequest` est
   * exactement cela, et la documentation du paquet le dit. Le défaut ne se voit
   * qu'à la main, sur un appareil — donc il se garde ici.
   */
  it('le menu Android sait se fermer', () => {
    const src = sansCommentaires(lire(MOBILE, ANDROID));
    expect(src).toContain('expanded={ouvert}');
    expect(src).toContain('onDismissRequest');
  });

  /**
   * **LE NOM ACCESSIBLE EST REQUIS PAR LA SIGNATURE** (D105 2A) : un contrôle qui
   * n'affiche que sa valeur courante n'annonce pas ce qu'il règle.
   */
  it('le sélecteur exige son nom accessible', () => {
    const src = lire(MOBILE, NATIF);
    expect(src).toMatch(/nomAccessible:\s*string;/);
    expect(src).not.toMatch(/nomAccessible\?:/);
  });

  /**
   * **ET LES DEUX PLATEFORMES DISENT LA MÊME CHOSE.** Le jumeau Android partage le
   * TYPE des propriétés plutôt que de le recopier : *deux signatures recopiées
   * dérivent* (D110, et le défaut que `selecteur-de-reglage` nomme).
   */
  it('les deux rendus partagent une seule signature', () => {
    expect(sansCommentaires(lire(MOBILE, ANDROID))).toContain(
      "import type { ProprietesDeSelecteurDePeriode } from './selecteur-de-periode'",
    );
  });

  /**
   * **LE CONTRE-ESSAI** : la fiche doit savoir reconnaître la forme d'hier. Sans
   * lui, un balayage qui ne trouve plus rien serait vert pour la pire des raisons.
   */
  it('sait reconnaître la rangée de pastilles d’hier', () => {
    const forme = "style={[styles.pastilleDePeriode, { backgroundColor: actif ? theme.text : x }]}";
    expect(forme).toContain('pastilleDePeriode');
    expect(sansCommentaires(lire(MOBILE, ECRAN_NATIF))).not.toContain('pastilleDePeriode');
  });
});
