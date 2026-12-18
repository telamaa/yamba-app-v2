/**
 * aide-natif.spec.ts — « Aide », et la porte morte qu'on n'a pas portée (D179 3b)
 * ================================================================================
 * **CE QUE CES FICHES GARDENT D'ABORD : une absence.** La section « Aide » du
 * site portait quatre rangées rendues en `<button type="button">` **sans aucun
 * `onClick`** — quatre portes peintes sur un mur, dont une qui AFFICHAIT
 * l'adresse du support sans ouvrir de messagerie.
 *
 * La règle transversale dit « le site sert de référence fonctionnelle ». Ces
 * fiches épinglent son exception : *une référence qui ne fait rien n'est pas une
 * référence*, et **on ne porte pas une porte morte, on la retire là où elle
 * est.**
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  ADRESSE_DU_SUPPORT,
  CLES_DE_DOCUMENT,
  cleDepuisLeSlug,
  documentLegal,
  slugDuDocument,
  titreDuDocument,
  versionDuDocument,
} from '@/lib/aide';
import { LEGAL_VERSIONS } from '@packages/legal/versions';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const MOBILE = resolve(__dirname, '../..');
const SITE = resolve(MOBILE, '../user-ui');
const lire = (racine: string, c: string): string => readFileSync(join(racine, c), 'utf8');

describe('① le document servi, et sa version', () => {
  it('les deux documents existent dans les deux langues, et ne sont pas vides', () => {
    for (const cle of CLES_DE_DOCUMENT) {
      for (const langue of ['fr', 'en']) {
        expect(documentLegal(cle, langue).length).toBeGreaterThan(2_000);
      }
    }
  });

  it('une langue inconnue retombe sur le FRANÇAIS, pas sur du vide', () => {
    /**
     * *Un document juridique absent est pire qu'un document dans la mauvaise
     * langue* : le membre a le droit de lire ce qu'il a accepté, et les deux
     * versions disent la même chose.
     */
    expect(documentLegal('terms', 'de')).toBe(documentLegal('terms', 'fr'));
    expect(documentLegal('terms', '')).toBe(documentLegal('terms', 'fr'));
  });

  it('« en-GB » est bien de l’anglais : on lit le PRÉFIXE, pas l’égalité', () => {
    expect(documentLegal('privacy', 'en-GB')).toBe(documentLegal('privacy', 'en'));
  });

  it('la version vient de la MÊME source que l’acceptation à l’inscription', () => {
    // `LEGAL_VERSIONS` est ce que le formulaire d'inscription fait accepter :
    // un document affiché sous une autre version serait incitable.
    for (const cle of CLES_DE_DOCUMENT) {
      expect(versionDuDocument(cle)).toBe(LEGAL_VERSIONS[cle]);
      expect(versionDuDocument(cle)).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('le titre est une clé LITTÉRALE, jamais interpolée', () => {
    // La leçon du lot 3a : une clé calculée est invisible à `tsc`, au contrôle
    // i18n ET au détecteur de textes morts.
    for (const cle of CLES_DE_DOCUMENT) {
      // `[a-zA-Z]` et non `[a-z]` : les clés du dépôt sont en camelCase
      // (`charterLabel`, `contratDeTransport`) et le premier jet rougissait sur
      // une clé parfaitement littérale — *on vise un usage, jamais une
      // orthographe.*
      expect(titreDuDocument(cle)).toMatch(/^documents\.[a-zA-Z]+$/);
    }
    expect(sansCommentaires(lire(MOBILE, 'src/lib/aide.ts'))).not.toMatch(/`documents\.\$\{/);
  });
});

describe('② l’écran Aide ne porte QUE des rangées qui mènent quelque part', () => {
  const ecran = (): string => sansCommentaires(lire(MOBILE, 'src/app/aide.tsx'));

  it('trois rangées, trois destinations, et aucune muette', () => {
    const s = ecran();
    // Chaque `RangeeDeReglage` de cet écran porte un `onPressAction`.
    const rangees = s.match(/<RangeeDeReglage/g) ?? [];
    const gestes = s.match(/onPressAction=\{/g) ?? [];
    expect(rangees.length).toBe(3);
    expect(gestes.length).toBe(3);
  });

  it('le support s’OUVRE, il ne s’affiche pas', () => {
    /**
     * C'est le défaut exact du site : la rangée « Contacter le support »
     * affichait `support@yamba.app` en sous-titre **sans `onClick`**.
     */
    const s = ecran();
    expect(s).toContain('Linking.openURL');
    expect(s).toContain('mailto:');
  });

  it('les trois rangées « FAQ / guides » du site n’ont PAS été portées', () => {
    /**
     * Elles n'avaient aucun contenu derrière elles. *Le jour où un contenu
     * d'aide existe, la rangée naîtra avec lui* — et cette fiche rougira, ce qui
     * est le bon moment pour y penser.
     */
    const s = ecran();
    for (const mort of ['Comment fonctionne', 'Comment créer', 'guide']) {
      expect(s).not.toContain(mort);
    }
  });

  it('et le SITE ne les porte plus non plus : on ne laisse pas la porte morte en place', () => {
    const help = sansCommentaires(lire(SITE, 'src/components/dashboard/sections/Help.tsx'));
    expect(help).not.toContain('HELP_ITEMS_FR');
    expect(help).not.toContain('Comment fonctionne Yamba');
    // Et ses rangées mènent vraiment quelque part.
    expect(help).toContain('/legal/terms');
    expect(help).toContain('/legal/privacy');
    expect(help).toContain('mailto:');
  });
});

describe('③ une seule adresse de support pour les deux fronts', () => {
  it('le téléphone et le site portent la MÊME valeur', () => {
    /**
     * *Deux adresses de support valent moins qu'une.* Les deux constantes sont
     * comparées ici plutôt qu'espérées égales — et l'une est lue par
     * `readFileSync`, jamais importée (D93 : un import à travers une frontière
     * de projet Nx est une dépendance de build).
     */
    const cote = sansCommentaires(lire(SITE, 'src/lib/aide.ts'));
    const trouve = /ADRESSE_DU_SUPPORT = "([^"]+)"/.exec(cote);
    expect(trouve).not.toBeNull();
    expect(trouve?.[1]).toBe(ADRESSE_DU_SUPPORT);
  });

  it('et c’est celle que `.env.example` documente par défaut', () => {
    const env = lire(resolve(MOBILE, '../..'), '.env.example');
    expect(env).toContain(ADRESSE_DU_SUPPORT);
  });
});

describe('④ le texte est NATIF : ni WebView, ni renvoi au site', () => {
  /** Tous les écrans, récursivement — plus deux noms écrits à la main. */
  const ecrans = (): string[] => {
    const trouves: string[] = [];
    const parcourir = (dossier: string): void => {
      for (const nom of readdirSync(dossier)) {
        const chemin = join(dossier, nom);
        if (statSync(chemin).isDirectory()) parcourir(chemin);
        else if (nom.endsWith('.tsx')) trouves.push(chemin);
      }
    };
    parcourir(join(MOBILE, 'src/app'));
    return trouves;
  };

  it('le balayage VOIT les écrans — un balayage qui ne trouve rien est vert pour rien', () => {
    expect(ecrans().length).toBeGreaterThanOrEqual(30);
  });

  it('aucun écran n’ouvre une vue web ni une adresse du site', () => {
    /**
     * Consigne permanente du dépôt. Le `mailto:` de l'aide est une messagerie,
     * pas une page — c'est la seule sortie admise, et elle est nommée.
     *
     * ⛔ **CETTE GARDE AVAIT DEUX TROUS, et R41.6 est passé par les deux.**
     *   ① son **périmètre** : elle ne lisait que `aide.tsx` et
     *      `legal/[document].tsx`, alors que la violation vivait dans
     *      `booking/charter.tsx` — *une garde d'ABSENCE est très sensible à son
     *      périmètre*, et celui-ci nommait deux fichiers sur une quarantaine ;
     *   ② sa **forme** : elle cherchait `openURL('https://…')`, c'est-à-dire
     *      l'adresse ÉCRITE DANS L'APPEL. L'écran de charte faisait
     *      `openURL(t('charter.pledge.fullUrl'))` : l'adresse vivait dans le
     *      **dictionnaire de traduction**, donc hors de portée du motif — et
     *      elle s'y était fait TRADUIRE, le français pointant
     *      `/legal/charte-expediteur` et l'anglais `/legal/shipper-charter`.
     *
     * *Une adresse rangée dans un dictionnaire de traduction est une adresse que
     * personne ne vérifie.* La garde porte donc désormais sur TOUT `openURL`
     * dont l'argument n'est pas un `mailto:` ou un `tel:` littéral.
     */
    for (const chemin of ecrans()) {
      const s = sansCommentaires(readFileSync(chemin, 'utf8'));
      expect(s).not.toContain('WebView');
      for (const appel of s.matchAll(/openURL\(([^)]*)\)/g)) {
        expect(appel[1]).toMatch(/^\s*['"`](mailto:|tel:)/);
      }
    }
  });

  it('et aucun dictionnaire du mobile ne range une adresse du site', () => {
    // Le second trou, gardé à sa source : une URL n'est pas une phrase.
    const MESSAGES = join(MOBILE, 'messages');
    const fautifs: string[] = [];
    for (const langue of readdirSync(MESSAGES)) {
      const dossier = join(MESSAGES, langue);
      if (!statSync(dossier).isDirectory()) continue;
      for (const fichier of readdirSync(dossier)) {
        const brut = readFileSync(join(dossier, fichier), 'utf8');
        if (/https?:\/\/[^"']*yamba/.test(brut)) fautifs.push(`${langue}/${fichier}`);
      }
    }
    expect(fautifs).toEqual([]);
  });

  it('le document est rendu par le composant natif, depuis la source partagée', () => {
    const s = sansCommentaires(lire(MOBILE, 'src/app/legal/[document].tsx'));
    expect(s).toContain('<DocumentLegal');
    expect(s).toContain('documentLegal(cle, locale)');
  });

  it('une clé de document inconnue retombe sur les CGU, pas sur un écran blanc', () => {
    /**
     * Un lien profond mal formé ne doit pas donner une page vide.
     *
     * ⚠️ **Cette fiche épinglait un TERNAIRE** —
     * `document === 'privacy' ? 'privacy' : 'terms'` — donc la FORME de la
     * réponse et non la réponse. Or cette forme était elle-même le défaut :
     * elle servait les CGU pour **toute** autre valeur, donc pour les trois
     * documents nés de R41.6, en silence. *Une fiche qui épingle une écriture
     * garde une écriture ; une fiche qui appelle la fonction garde une règle.*
     */
    expect(cleDepuisLeSlug('n-importe-quoi')).toBeUndefined();
    expect(cleDepuisLeSlug(undefined)).toBeUndefined();
    expect(sansCommentaires(lire(MOBILE, 'src/app/legal/[document].tsx'))).toContain(
      "cleDepuisLeSlug(document) ?? 'terms'"
    );
  });

  it('et chaque slug déclaré se retrouve par son slug — aller-retour', () => {
    for (const cle of CLES_DE_DOCUMENT) {
      expect(cleDepuisLeSlug(slugDuDocument(cle))).toBe(cle);
      // Un slug ne porte JAMAIS de tiret bas : c'est l'URL, pas la clé.
      expect(slugDuDocument(cle)).not.toContain('_');
    }
  });

  it('les deux routes sont déclarées dans la pile (D149)', () => {
    const pile = sansCommentaires(lire(MOBILE, 'src/app/_layout.tsx'));
    expect(pile).toContain('name="aide"');
    expect(pile).toContain('name="legal/[document]"');
  });
});

describe('⑤ le module généré suit ses sources markdown', () => {
  it('chaque fichier `.md` du paquet a sa clé dans le module généré', () => {
    /**
     * **La garantie du générateur.** `npm run legal-content` produit le module
     * depuis les markdown ; si quelqu'un corrige un texte juridique et oublie de
     * régénérer, cette fiche le dit. *Un généré qui ne suit pas sa source est un
     * mensonge versionné* — même garantie que `npm run settings-doc` (D62).
     */
    const PAQUET = resolve(MOBILE, '../../packages/libs/legal');
    const genere = readFileSync(join(PAQUET, 'documents.generated.ts'), 'utf8');
    /**
     * ⚠️ **CETTE LISTE ÉTAIT ÉCRITE EN DUR**, et c'est le défaut que R41.6 a
     * révélé : elle nommait `['terms-fr','terms-en','privacy-fr','privacy-en']`,
     * donc **elle serait restée verte avec six documents non générés**. Elle
     * énumère désormais le répertoire.
     *
     * *Un balayage qui voit moins n'est pas un balayage qui a moins à voir* —
     * et c'est le sens le plus dangereux d'un faux négatif : **celui qui
     * rassure** (#769). Le compte ci-dessous est la contre-mesure : *un
     * balayage qui ne trouve rien est vert pour rien.*
     */
    const sources = readdirSync(join(PAQUET, 'content'))
      .filter((f) => f.endsWith('.md'))
      .map((f) => f.replace(/\.md$/, ''))
      .sort();
    expect(sources.length).toBeGreaterThanOrEqual(10);
    for (const nom of sources) {
      const md = readFileSync(join(PAQUET, 'content', `${nom}.md`), 'utf8');
      /**
       * ⚠️ `replace('-', '_')` sans drapeau global ne remplace que le PREMIER
       * tiret : il rendait `sales_terms-fr`, qui n'existe nulle part. Le défaut
       * dormait tant que tous les noms n'avaient qu'un tiret — *un code juste
       * par coïncidence est un code faux qui attend son cas.*
       */
      expect(genere).toContain(`${nom.replace(/-/g, '_')}: \``);
      /**
       * Une phrase significative du markdown doit se retrouver dans le généré.
       *
       * **On ne DÉPOUILLE pas le markdown de l'extrait** : le généré porte le
       * texte tel quel, `**gras**` compris. Le premier jet retirait `*` et `>`
       * de l'extrait et le cherchait dans un fichier qui les a gardés — septième
       * fois ce mois-ci qu'une comparaison échoue parce qu'elle normalise un
       * seul des deux côtés.
       *
       * On écarte en revanche les lignes à accent grave : le générateur les
       * échappe, donc elles ne se comparent pas caractère pour caractère.
       */
      const ligne =
        md
          .split('\n')
          .map((l) => l.trim())
          .find((l) => l.length > 40 && !l.includes('`')) ?? '';
      expect(ligne.length).toBeGreaterThan(40);
      expect(genere).toContain(ligne.slice(0, 40));
    }
  });

  it('le générateur échappe ce qui casserait un gabarit', () => {
    // Les documents contiennent du code en ligne : sans échappement, la
    // génération produirait un fichier qui ne compile pas.
    const script = readFileSync(
      join(resolve(MOBILE, '../..'), 'scripts/build-legal-content.mjs'),
      'utf8'
    );
    expect(script).toContain('echapper');
    expect(script).toContain('\\\\`');
  });
});
