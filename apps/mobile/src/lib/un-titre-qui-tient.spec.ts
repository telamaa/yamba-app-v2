/**
 * un-titre-qui-tient.spec.ts — un titre de groupe promet sur chaque ligne (D210)
 * ==============================================================================
 * **LE CONSTAT, LU DANS LE DICTIONNAIRE, PAS SUR L'ÉCRAN.** « Mon bilan »
 * coiffait ses cinq totaux d'un seul titre — **« Ce que tu vas recevoir »**,
 * un futur — au-dessus de **« Versé ce mois-ci »** et **« Versé en tout »**,
 * qui sont du passé. Et le défaut est **symétrique** : côté Expéditeur, « Ce
 * que tu as payé » coiffait « Bloqué jusqu'à la livraison », qui n'est payé à
 * personne.
 *
 * ── POURQUOI UN GROUPE ET NON UN RENOMMAGE ──────────────────────────────────
 * Il n'existe **aucun** titre vrai pour ces cinq lignes ensemble : elles ne
 * forment pas un groupe. Renommer aurait déplacé le mensonge d'une rangée à
 * l'autre. *Quand aucun libellé n'est juste, ce n'est pas le libellé qu'il
 * faut changer.*
 *
 * ── CE QUE LA FICHE TIENT ───────────────────────────────────────────────────
 * ① chaque total appartient à un groupe, et aucun groupe n'est vide ;
 * ② un total d'HISTOIRE n'entre jamais dans le groupe d'ATTENTE, et
 *    réciproquement — c'est la règle que le titre promet ;
 * ③ les huit clés existent dans les deux langues ;
 * ④ le fait servi par DEUX écrans y est écrit de la même façon ;
 * ⑤ le segment remplit sa largeur.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  GROUPES_DE_TOTAUX,
  TEXTES_DU_ROLE,
  ROLES_DU_BILAN,
  totauxDuGroupe,
  totauxDuRole,
  type RoleDuBilan,
} from './bilan';

const RACINE = resolve(__dirname, '..');
const MESSAGES = resolve(__dirname, '..', '..', 'messages');
const lire = (chemin: string) => readFileSync(chemin, 'utf8');
const dictionnaire = (langue: string, espace: string): Record<string, never> =>
  JSON.parse(lire(join(MESSAGES, langue, `${espace}.json`)));

describe('① chaque total appartient à un groupe', () => {
  it.each(ROLES_DU_BILAN)('%s : la somme des groupes redonne la liste', (role) => {
    const parGroupe = GROUPES_DE_TOTAUX.flatMap((g) => totauxDuGroupe(role, g));
    expect(parGroupe).toHaveLength(totauxDuRole(role).length);
  });

  it.each(ROLES_DU_BILAN)('%s : aucun groupe n’est vide — pas de titre orphelin', (role) => {
    for (const groupe of GROUPES_DE_TOTAUX) {
      expect(totauxDuGroupe(role, groupe).length).toBeGreaterThan(0);
    }
  });

  it.each(ROLES_DU_BILAN)('%s : le regroupement ne change PAS l’ordre', (role) => {
    // L'ordre est un arbitrage de produit (en-tête de `TotalAMontrer`) : un
    // regroupement qui trierait le ferait sauter sans que personne le voie.
    const plat = totauxDuRole(role).map((t) => t.cle);
    for (const groupe of GROUPES_DE_TOTAUX) {
      const cles = totauxDuGroupe(role, groupe).map((t) => t.cle);
      const positions = cles.map((c) => plat.indexOf(c));
      expect(positions).toEqual([...positions].sort((a, b) => a - b));
    }
  });
});

describe('② ce que le titre promet, les rangées le tiennent', () => {
  /** Ce qui est DÉJÀ parti ou revenu — du passé, quel que soit le rôle. */
  const PASSE = ['verseCeMois', 'verseEnTout', 'depense', 'rembourse'];
  /** Ce qui n'a pas encore bougé — une attente. */
  const ATTENTE = ['aVenir', 'enAttente', 'bloque'];

  it('aucun total du passé n’entre dans le groupe « attente »', () => {
    for (const role of ROLES_DU_BILAN) {
      for (const total of totauxDuGroupe(role, 'attente')) {
        const nom = total.cle.split('.')[1];
        expect(`${total.cle} → ${PASSE.includes(nom)}`).toBe(`${total.cle} → false`);
      }
    }
  });

  it('et aucune attente n’entre dans le groupe « histoire »', () => {
    for (const role of ROLES_DU_BILAN) {
      for (const total of totauxDuGroupe(role, 'histoire')) {
        const nom = total.cle.split('.')[1];
        expect(`${total.cle} → ${ATTENTE.includes(nom)}`).toBe(`${total.cle} → false`);
      }
    }
  });

  it('le balayage couvre bien les huit totaux — il ne balaie pas du vide', () => {
    const tous = ROLES_DU_BILAN.flatMap((r) => totauxDuRole(r));
    expect(tous).toHaveLength(8);
    for (const total of tous) {
      expect([...PASSE, ...ATTENTE]).toContain(total.cle.split('.')[1]);
    }
  });
});

describe('③ les huit clés existent dans les deux langues', () => {
  it.each(['fr', 'en'])('%s', (langue) => {
    const d = dictionnaire(langue, 'bilan') as unknown as Record<
      RoleDuBilan,
      Record<string, string>
    >;
    for (const role of ROLES_DU_BILAN) {
      for (const groupe of GROUPES_DE_TOTAUX) {
        for (const suffixe of ['Titre', 'Aide'] as const) {
          const cle = `${groupe}${suffixe}`;
          expect(`${langue}/${role}.${cle} → ${typeof d[role][cle]}`).toBe(
            `${langue}/${role}.${cle} → string`
          );
        }
      }
    }
  });

  it('et les anciennes clés d’un seul bloc ont DISPARU', () => {
    // Une clé laissée derrière est un texte mort que le recensement du dépôt
    // finira par déclarer orphelin — autant la retirer avec son usage.
    for (const langue of ['fr', 'en']) {
      const d = dictionnaire(langue, 'bilan') as unknown as Record<
        RoleDuBilan,
        Record<string, string>
      >;
      for (const role of ROLES_DU_BILAN) {
        expect(d[role]['totauxTitre']).toBeUndefined();
        expect(d[role]['totauxAide']).toBeUndefined();
      }
    }
  });

  it('les clés du module pur sont LITTÉRALES, pas calculées', () => {
    // La leçon de D205 : une clé dont l'interpolation est au début n'est vue
    // ni par `tsc`, ni par le miroir FR/EN, ni par le détecteur de texte mort.
    const source = lire(join(RACINE, 'lib', 'bilan.ts'));
    for (const role of ROLES_DU_BILAN) {
      for (const groupe of GROUPES_DE_TOTAUX) {
        expect(source).toContain(`'${role}.${groupe}Titre'`);
        expect(source).toContain(`'${role}.${groupe}Aide'`);
      }
      expect(TEXTES_DU_ROLE[role]).toBeDefined();
    }
  });
});

describe('④ un fait servi par deux écrans y est écrit pareil', () => {
  it.each(['fr', 'en'])('%s : le délai de versement est le MÊME mot pour mot', (langue) => {
    const bilan = dictionnaire(langue, 'bilan') as unknown as Record<
      string,
      Record<string, string>
    >;
    const versements = dictionnaire(langue, 'versements') as unknown as object;
    // Le dictionnaire est imbriqué sur trois niveaux (`etats.verified.texte`) :
    // on l'aplatit, parce qu'une profondeur écrite en dur se périme au
    // prochain regroupement de clés.
    const toutesLesPhrases = (valeur: unknown): string[] =>
      typeof valeur === 'string'
        ? [valeur]
        : typeof valeur === 'object' && valeur !== null
          ? Object.values(valeur).flatMap(toutesLesPhrases)
          : [];
    // Le bilan disait « deux jours après la LIVRAISON », l'écran Versements
    // « deux jours après sa CONFIRMATION par l'Expéditeur ». La seconde est la
    // vraie : la première faisait attendre le virement deux jours trop tôt.
    const phraseDuBilan = bilan['voyageur']['attenteAide'];
    const phraseDesVersements = toutesLesPhrases(versements).find((v) =>
      v.includes(phraseDuBilan)
    );
    expect(`${langue} → ${phraseDesVersements === undefined ? 'ABSENTE' : 'identique'}`).toBe(
      `${langue} → identique`
    );
  });
});

describe('⑤ le segment remplit sa largeur', () => {
  const FILTRE = lire(join(RACINE, 'components', 'activite', 'filtre-de-sections.tsx'));

  it('il porte un style, et ce style fait toute la largeur', () => {
    expect(FILTRE).toContain('style={styles.plein}');
    expect(FILTRE).toMatch(/plein: \{ width: '100%' \}/);
  });

  it('et la gouttière reste celle de la page, sur son conteneur', () => {
    expect(FILTRE).toMatch(/rangee: \{ paddingHorizontal: Spacing\.four/);
  });

  it('`style` est bien dans le contrat du paquet — lu, pas supposé (D202)', () => {
    const contrat = lire(
      resolve(
        __dirname,
        '..',
        '..',
        '..',
        '..',
        'node_modules',
        '@expo',
        'ui',
        'build',
        'community',
        'segmented-control',
        'types.d.ts'
      )
    );
    expect(contrat).toMatch(/style\?: StyleProp<ViewStyle>/);
  });
});
