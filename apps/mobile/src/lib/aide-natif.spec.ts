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
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { ADRESSE_DU_SUPPORT, CLES_DE_DOCUMENT, documentLegal, titreDuDocument, versionDuDocument } from '@/lib/aide';
import { LEGAL_VERSIONS } from '@packages/legal/versions';

const MOBILE = resolve(__dirname, '../..');
const SITE = resolve(MOBILE, '../user-ui');
const lire = (racine: string, c: string): string => readFileSync(join(racine, c), 'utf8');
const nu = (s: string): string =>
  s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^[ \t]*\/\/.*$/gm, ' ');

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
      expect(titreDuDocument(cle)).toMatch(/^documents\.[a-z]+$/);
    }
    expect(nu(lire(MOBILE, 'src/lib/aide.ts'))).not.toMatch(/`documents\.\$\{/);
  });
});

describe('② l’écran Aide ne porte QUE des rangées qui mènent quelque part', () => {
  const ecran = (): string => nu(lire(MOBILE, 'src/app/aide.tsx'));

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
    const help = nu(lire(SITE, 'src/components/dashboard/sections/Help.tsx'));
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
    const cote = nu(lire(SITE, 'src/lib/aide.ts'));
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
  it('aucun des deux écrans n’ouvre une vue web ni une adresse du site', () => {
    /**
     * Consigne permanente du dépôt. Le `mailto:` de l'aide est une messagerie,
     * pas une page — c'est la seule sortie admise, et elle est nommée.
     */
    for (const chemin of ['src/app/aide.tsx', 'src/app/legal/[document].tsx']) {
      const s = nu(lire(MOBILE, chemin));
      expect(s).not.toContain('WebView');
      expect(s).not.toMatch(/openURL\(\s*['"`]https?:/);
      expect(s).not.toContain('yamba.app/fr');
    }
  });

  it('le document est rendu par le composant natif, depuis la source partagée', () => {
    const s = nu(lire(MOBILE, 'src/app/legal/[document].tsx'));
    expect(s).toContain('<DocumentLegal');
    expect(s).toContain('documentLegal(cle, locale)');
  });

  it('une clé de document inconnue retombe sur les CGU, pas sur un écran blanc', () => {
    // Un lien profond mal formé ne doit pas donner une page vide.
    expect(nu(lire(MOBILE, 'src/app/legal/[document].tsx'))).toContain(
      "document === 'privacy' ? 'privacy' : 'terms'"
    );
  });

  it('les deux routes sont déclarées dans la pile (D149)', () => {
    const pile = nu(lire(MOBILE, 'src/app/_layout.tsx'));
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
    const sources = ['terms-fr', 'terms-en', 'privacy-fr', 'privacy-en'];
    for (const nom of sources) {
      const md = readFileSync(join(PAQUET, 'content', `${nom}.md`), 'utf8');
      expect(genere).toContain(`${nom.replace('-', '_')}: \``);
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
