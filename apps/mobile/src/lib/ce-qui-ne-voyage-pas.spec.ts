/**
 * ce-qui-ne-voyage-pas.spec.ts — la liste ne peut plus se recopier (D259)
 * ========================================================================
 * **CE QUE CES FICHES GARDENT, et pourquoi la dernière est la plus importante.**
 *
 * Le module est trivial : six clés, un séparateur, une jointure. Ce qui ne
 * l'est pas, c'est **qu'il reste le seul endroit où cette liste existe**. Le
 * dépôt l'a déjà appris deux fois dans ce fichier-ci :
 *
 *   · `StepParcel.tsx` portait, écrit noir sur blanc, « UNE source, pas une
 *     copie qui divergera » — et désignait un dictionnaire ;
 *   · `families.tsx` portait « on le lit au lieu d'en écrire une onzième
 *     copie » — et lisait ce même dictionnaire.
 *
 * Les deux commentaires avaient raison, et la liste a divergé quand même :
 * **l'écran qui la fait SIGNER en nommait trois là où la page du trajet en
 * nomme six.** *Une source de vérité qu'on n'importe pas est un commentaire*
 * (D110), et ici c'en était littéralement deux.
 *
 * D'où la fiche ④ : elle interdit le LITTÉRAL ailleurs que dans les quatre
 * dictionnaires `interdits.json`. Un commentaire ne retient personne ; une
 * fiche rouge, si.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  CLE_COLIS_OUVERT_EXPEDITEUR,
  CLE_COLIS_OUVERT_VOYAGEUR,
  CLE_TITRE_DES_INTERDITS,
  INTERDITS,
  NAMESPACE_DES_INTERDITS,
  SEPARATEUR_DINTERDITS,
  cleDInterdit,
  ligneDesInterdits,
} from './ce-qui-ne-voyage-pas';

const RACINE = resolve(__dirname, '..');
const DEPOT = resolve(__dirname, '..', '..', '..', '..');
const MESSAGES_MOBILE = resolve(__dirname, '..', '..', 'messages');
const MESSAGES_SITE = join(DEPOT, 'apps', 'user-ui', 'messages');
const lire = (chemin: string) => readFileSync(chemin, 'utf8');
const dico = (front: string, locale: string) =>
  JSON.parse(lire(join(front, locale, 'interdits.json'))) as Record<string, unknown>;

const LOCALES = ['fr', 'en'] as const;
const FRONTS = [MESSAGES_MOBILE, MESSAGES_SITE] as const;

describe('D259 ① la liste est une, et elle est ordonnée', () => {
  it('les six familles, dans l’ordre du plus grave au plus administratif', () => {
    // L'ordre n'est PAS alphabétique, et c'est une décision : une liste se lit
    // du début, et « contrefaçons » ne précède pas « substances illicites ».
    expect([...INTERDITS]).toEqual([
      'SUBSTANCES',
      'ARMES',
      'ESPECES',
      'ANIMAUX',
      'DANGEREUX',
      'CONTREFACONS',
    ]);
  });

  it('aucun doublon, et aucune clé vide', () => {
    expect(new Set(INTERDITS).size).toBe(INTERDITS.length);
    for (const interdit of INTERDITS) expect(interdit.trim().length).toBeGreaterThan(2);
  });

  it('le module ne contient AUCUN texte — il ne sait pas dans quelle langue il sera lu', () => {
    const source = lire(join(RACINE, 'lib', 'ce-qui-ne-voyage-pas.ts'));
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
    // Un accent dans le CODE d'un module pur, c'est une langue qui s'y est
    // glissée. Le séparateur est le seul caractère non ASCII admis.
    const suspects = code.replace(/' · '/g, '').match(/[À-ÿ]/g) ?? [];
    expect(suspects).toEqual([]);
  });
});

describe('D259 ② la ligne se compose, et elle ne finit jamais sur un séparateur', () => {
  it('les six libellés joints par le point médian', () => {
    expect(ligneDesInterdits((cle) => `[${cle}]`)).toBe(
      INTERDITS.map((i) => `[${i}]`).join(SEPARATEUR_DINTERDITS)
    );
  });

  it('**une entrée sans libellé est SAUTÉE, pas rendue vide** (défaut D100)', () => {
    // « Thomas N. · » : un ` · ` posé sans condition autour d'une valeur
    // optionnelle finissait la ligne sur rien.
    const trouee = ligneDesInterdits((cle) => (cle === 'ESPECES' ? '' : `[${cle}]`));
    expect(trouee).not.toContain(`${SEPARATEUR_DINTERDITS}${SEPARATEUR_DINTERDITS}`);
    expect(trouee.endsWith(SEPARATEUR_DINTERDITS.trimEnd())).toBe(false);
    expect(trouee).not.toContain('[ESPECES]');
  });

  it('un libellé tout en espaces compte comme absent', () => {
    expect(ligneDesInterdits((cle) => (cle === 'ARMES' ? '   ' : `[${cle}]`))).not.toContain(
      '[ARMES]'
    );
  });

  it('et une traduction manquante ne jette pas la ligne entière', () => {
    // Un dictionnaire incomplet rendrait `undefined` : la ligne doit survivre.
    const partielle = ligneDesInterdits(
      (cle) => (cle === 'DANGEREUX' ? (undefined as unknown as string) : `[${cle}]`)
    );
    expect(partielle).toContain('[SUBSTANCES]');
    expect(partielle).not.toContain('undefined');
  });

  it('la clé d’une famille est la famille — le module ne préfixe rien', () => {
    for (const interdit of INTERDITS) expect(cleDInterdit(interdit)).toBe(interdit);
  });
});

describe('D259 ③ les quatre dictionnaires disent les six, dans les deux langues', () => {
  it.each(LOCALES)('mobile et site, en %s', (locale) => {
    for (const front of FRONTS) {
      const d = dico(front, locale);
      for (const interdit of INTERDITS) {
        const mot = d[interdit];
        expect(typeof mot).toBe('string');
        expect((mot as string).trim().length).toBeGreaterThan(2);
      }
      expect(typeof d[CLE_TITRE_DES_INTERDITS]).toBe('string');
    }
  });

  it('les deux fronts emploient les MÊMES mots — sinon la liste a déjà divergé', () => {
    for (const locale of LOCALES) {
      expect(dico(MESSAGES_MOBILE, locale)).toEqual(dico(MESSAGES_SITE, locale));
    }
  });

  it('les deux consignes « colis ouvert » existent, et elles ne sont pas la même phrase', () => {
    /**
     * Deux clés et non une : l'Expéditeur doit APPORTER le colis ouvert, le
     * Voyageur doit le RECEVOIR ouvert et savoir qu'il peut refuser. Une seule
     * phrase pour deux gestes dirait à chacun ce qui concerne l'autre.
     */
    const chemin = (racine: Record<string, unknown>, cle: string) =>
      cle.split('.').reduce<unknown>((n, k) => (n as Record<string, unknown>)?.[k], racine);
    for (const locale of LOCALES) {
      for (const front of FRONTS) {
        const d = dico(front, locale);
        const exp = chemin(d, CLE_COLIS_OUVERT_EXPEDITEUR) as string;
        const voy = chemin(d, CLE_COLIS_OUVERT_VOYAGEUR) as string;
        expect(typeof exp).toBe('string');
        expect(typeof voy).toBe('string');
        expect(exp.length).toBeGreaterThan(30);
        expect(voy.length).toBeGreaterThan(30);
        expect(exp).not.toBe(voy);
      }
    }
  });

  it('le dictionnaire porte le même NOM des deux côtés', () => {
    expect(NAMESPACE_DES_INTERDITS).toBe('interdits');
    // Et il est réellement ENREGISTRÉ : un fichier posé sans import ne se
    // charge pas, et `t()` rendrait le chemin de la clé à l'écran (D83).
    expect(lire(join(RACINE, 'i18n', 'messages.ts'))).toContain('interdits: interditsFr');
    expect(lire(join(RACINE, 'i18n', 'messages.ts'))).toContain('interdits: interditsEn');
    const requete = lire(join(DEPOT, 'apps', 'user-ui', 'src', 'i18n', 'request.ts'));
    expect(requete).toContain('interdits.json');
    expect(requete).toContain('interdits: interdits.default');
  });
});

describe('D259 ③ bis les deux copies du module sont la MÊME', () => {
  /**
   * **CETTE FICHE MANQUAIT, et l'en-tête du module la promettait déjà.** Un
   * commentaire qui annonce une garde inexistante est pire qu'un silence : il
   * rassure. C'est le défaut que D242 a nommé — *un husk de commentaire survit
   * à son mécanisme et promet ce qui n'existe plus* — commis ici à l'envers,
   * en promettant ce qui n'existait pas encore.
   *
   * Le site n'importe pas le module du téléphone : *un `import` par-dessus une
   * frontière de projet est une dépendance de BUILD* (D93). On duplique, et on
   * compare.
   */
  it('octet pour octet', () => {
    const ici = lire(join(RACINE, 'lib', 'ce-qui-ne-voyage-pas.ts'));
    const la = lire(join(DEPOT, 'apps', 'user-ui', 'src', 'lib', 'ce-qui-ne-voyage-pas.ts'));
    expect(la).toBe(ici);
  });

  it('et le recensement du site NOMME cette copie plutôt que de l’oublier', () => {
    /**
     * `recensement.spec.ts` (A224 lot 5) exige que tout module pur de
     * `src/lib` soit couvert par une fiche OU nommé avec sa raison. Celui-ci
     * est nommé, et sa raison est une **propriété** — le fichier est identique
     * à l'octet, donc le comportement éprouvé ici vaut là-bas — et non un
     * coût, ce que D109 refuse.
     */
    const recensement = lire(
      join(DEPOT, 'apps', 'user-ui', 'src', 'lib', 'recensement.spec.ts')
    );
    expect(recensement).toContain('"ce-qui-ne-voyage-pas.ts"');
  });
});

describe('D259 ④ LE LITTÉRAL N’EXISTE PLUS QU’À UN SEUL ENDROIT', () => {
  /**
   * **LA FICHE DU LOT.** Deux commentaires affirmaient déjà « une source, pas
   * une copie » et désignaient un dictionnaire ; la liste a divergé quand même.
   * Celle-ci ne demande à personne de se souvenir : elle balaie.
   */
  const SOURCES = [
    join(DEPOT, 'apps', 'mobile', 'src'),
    join(DEPOT, 'apps', 'mobile', 'messages'),
    join(DEPOT, 'apps', 'user-ui', 'src'),
    join(DEPOT, 'apps', 'user-ui', 'messages'),
  ];

  /** Les fichiers où la liste a LE DROIT d'être écrite en toutes lettres. */
  const DOMICILES = ['interdits.json', 'ce-qui-ne-voyage-pas.ts', 'ce-qui-ne-voyage-pas.spec.ts'];

  const fichiers = (racine: string): string[] => {
    // `readdirSync` récursif plutôt qu'une dépendance : le harnais n'en a aucune.
    const { readdirSync, statSync } = require('node:fs') as typeof import('node:fs');
    const sortie: string[] = [];
    const visiter = (dossier: string) => {
      for (const entree of readdirSync(dossier)) {
        if (entree === 'node_modules' || entree.startsWith('.')) continue;
        const chemin = join(dossier, entree);
        if (statSync(chemin).isDirectory()) visiter(chemin);
        else if (/\.(ts|tsx|json)$/.test(entree)) sortie.push(chemin);
      }
    };
    visiter(racine);
    return sortie;
  };

  const TOUS = SOURCES.flatMap(fichiers);

  it('le balayage a vraiment balayé — une fiche qui compte prouve qu’elle a compté', () => {
    // Un balayage qui ne balaie rien est vert pour la pire des raisons (D104).
    expect(TOUS.length).toBeGreaterThan(500);
  });

  it.each([
    ['animaux vivants', 'ANIMAUX'],
    ['live animals', 'ANIMAUX'],
    ['substances illicites', 'SUBSTANCES'],
    ['illicit substances', 'SUBSTANCES'],
  ])('« %s » ne s’écrit que dans son domicile', (mot) => {
    const coupables = TOUS.filter((chemin) => {
      if (DOMICILES.some((d) => chemin.endsWith(d))) return false;
      // On vise un USAGE, pas une orthographe : un commentaire qui CITE la
      // liste pour l'expliquer n'est pas une copie. Cinquième fois que ce
      // piège se paie dans ce dépôt — on dépouille avant de chercher.
      const nu = lire(chemin)
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/^[ \t]*\/\/.*$/gm, '');
      return nu.toLowerCase().includes(mot);
    });
    expect(coupables.map((c) => c.slice(DEPOT.length + 1))).toEqual([]);
  });

  it('et les anciens domiciles ont bien été VIDÉS, pas doublés', () => {
    // Une clé morte laissée en place est une copie qui attend son prochain
    // lecteur. On vérifie qu'elle a disparu des quatre dictionnaires.
    for (const locale of LOCALES) {
      const mobile = JSON.parse(lire(join(MESSAGES_MOBILE, locale, 'tripDetail.json'))) as {
        conditions: Record<string, unknown>;
      };
      expect(mobile.conditions['prohibitedDescription']).toBeUndefined();
      expect(mobile.conditions['prohibitedTitle']).toBeUndefined();
      const site = JSON.parse(lire(join(MESSAGES_SITE, locale, 'trip-detail.json'))) as {
        conditions: Record<string, unknown>;
      };
      expect(site.conditions['prohibited']).toBeUndefined();
    }
  });
});

describe('D259 ⑤ ce que les écrans doivent en faire', () => {
  const ECRAN = (chemin: string[]) => lire(join(DEPOT, ...chemin));

  it('les CINQ endroits qui montraient la liste la tirent du module', () => {
    const lieux: string[][] = [
      ['apps', 'mobile', 'src', 'app', 'trip', '[id].tsx'],
      ['apps', 'mobile', 'src', 'app', 'publish-trip', 'families.tsx'],
      ['apps', 'mobile', 'src', 'app', 'deal', '[id]', 'pickup.tsx'],
      ['apps', 'user-ui', 'src', 'components', 'trips', 'detail', 'ConditionsCard.tsx'],
      ['apps', 'user-ui', 'src', 'components', 'booking', 'steps', 'StepParcel.tsx'],
      [
        'apps',
        'user-ui',
        'src',
        'components',
        'carrier',
        'deal',
        'views',
        'pickup',
        'PickupChecklist.tsx',
      ],
      // D259 — le NEUVIÈME lieu, trouvé par le balayage ④ à son premier
      // passage : il vivait dans un fichier de `copy`, invisible à toute
      // recherche d'i18n.
      ['apps', 'user-ui', 'src', 'components', 'trips', 'create', 'steps', 'StepConditions.tsx'],
    ];
    for (const lieu of lieux) {
      const source = ECRAN(lieu);
      expect(source).toContain('ce-qui-ne-voyage-pas');
      expect(source).toContain('ligneDesInterdits');
    }
  });

  it('**la case des interdits MONTRE la liste** — c’est tout le lot', () => {
    // *On ne demande pas de certifier ce qu'on ne montre pas : on demande de
    // signer.* C'est D241, une section plus haut, laissée intacte ici.
    for (const chemin of [
      ['apps', 'mobile', 'src', 'app', 'deal', '[id]', 'pickup.tsx'],
      [
        'apps',
        'user-ui',
        'src',
        'components',
        'carrier',
        'deal',
        'views',
        'pickup',
        'PickupChecklist.tsx',
      ],
    ]) {
      const source = ECRAN(chemin);
      /**
       * **ON VISE LA CONDITION DE RENDU, PAS LE PREMIER `NO_FORBIDDEN`.** Le
       * premier est la DÉCLARATION du tableau des cinq points, à cent lignes
       * du rendu : une tranche prise là lit tout autre chose et rougit pour
       * rien. *Une fiche intelligente vise le mauvais bloc* (D103).
       */
      const condition = /=== ['"]NO_FORBIDDEN['"]/.exec(source);
      expect(condition).not.toBeNull();
      const i = condition?.index ?? -1;
      expect(i).toBeGreaterThan(0);
      // Et la liste se rend DANS cette branche, pas ailleurs sur l'écran.
      expect(source.slice(i, i + 600)).toContain('ligneDesInterdits');
    }
  });

  it('la consigne « colis ouvert » est dite AUX DEUX BOUTS du rendez-vous', () => {
    expect(ECRAN(['apps', 'mobile', 'src', 'app', 'booking', 'content.tsx'])).toContain(
      'CLE_COLIS_OUVERT_EXPEDITEUR'
    );
    expect(
      ECRAN(['apps', 'user-ui', 'src', 'components', 'booking', 'steps', 'StepParcel.tsx'])
    ).toContain('CLE_COLIS_OUVERT_EXPEDITEUR');
    expect(ECRAN(['apps', 'mobile', 'src', 'app', 'deal', '[id]', 'pickup.tsx'])).toContain(
      'CLE_COLIS_OUVERT_VOYAGEUR'
    );
    expect(
      ECRAN([
        'apps',
        'user-ui',
        'src',
        'components',
        'carrier',
        'deal',
        'views',
        'pickup',
        'PickupChecklist.tsx',
      ])
    ).toContain('CLE_COLIS_OUVERT_VOYAGEUR');
  });

  it('**ET CE N’EST PAS UNE SIXIÈME CASE** : la checklist reste à cinq (contrat B3)', () => {
    /**
     * La checklist est validée **5/5 côté serveur**. Une case de plus serait un
     * changement de contrat, donc de règle métier — ce que ce lot s'interdit.
     */
    const regles = lire(join(RACINE, 'lib', 'prise-en-charge.ts'));
    const bloc = regles.slice(regles.indexOf('POINTS_INSPECTION'), regles.indexOf('] as const'));
    expect(bloc.match(/'[A-Z_]+'/g)).toHaveLength(5);
  });

  it('le retrait de la liste suit la GÉOMÉTRIE de la case, lue dans son composant', () => {
    /**
     * *Une constante recopiée sans garde est une constante qui a déjà dérivé* —
     * le premier jet écrivait 24 là où la marque en fait 22.
     */
    const kit = lire(join(RACINE, 'components', 'shipment', 'shipment-kit.tsx'));
    const marque = kit.slice(kit.indexOf('  choiceMark: {'));
    expect(marque.slice(0, 200)).toContain('width: 22');
    const ecran = ECRAN(['apps', 'mobile', 'src', 'app', 'deal', '[id]', 'pickup.tsx']);
    expect(ecran).toContain('paddingLeft: 22 + Spacing.two');
  });
});
