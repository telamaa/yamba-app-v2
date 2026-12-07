import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { contraste, SEUIL_AA_GRAND, SEUIL_AA_TEXTE } from '@/lib/couleurs';
import {
  COULEURS_DE_BARRE,
  icôneActive,
  icôneAuRepos,
  libelleActif,
  ONGLETS_NATIFS,
} from '@/lib/barre-native';

/**
 * barre-couleurs-du-theme.spec.ts — L'ONGLET ACTIF SE VOIT, DANS LES DEUX THÈMES (D249)
 * ========================================================================================
 * **LE DÉFAUT, SIGNALÉ EN RECETTE** : « dans la barre de navigation, en thème
 * sombre, l'icône de l'onglet actif reste noire, donc invisible ».
 *
 * La cause tient en une phrase : `iconColor.selected` recevait `'#111111'`,
 * justifié par « elle est posée sur la pastille mangue ». **Vrai sur Android,
 * faux sur iOS** — `UITabBar` ne peint aucune pastille, donc cette encre se
 * posait sur le fond de la barre : **1,11:1** en thème sombre.
 *
 * > **Une propriété qui vaut pour deux plateformes ne peut pas porter la
 * > justification d'une seule.**
 *
 * ── CE QUE CETTE FICHE GARDE, ET POURQUOI ELLE EXISTE À PART ────────────────
 * `barre-qui-se-nomme.spec.ts` gardait déjà des contrastes, mais **tous sur la
 * pastille** : elle ne pouvait pas voir un défaut qui ne vit que sur le fond de
 * la barre d'iOS. Celle-ci balaie les QUATRE combinaisons (deux plateformes ×
 * deux thèmes) et les deux rôles (icône, libellé), avec leurs DEUX seuils.
 */

/**
 * Les fonds de barre contre lesquels on mesure.
 *
 * Ce ne sont pas des couleurs inventées : `#1C1C1E` est le gris de chrome du
 * thème sombre d'iOS et `#FFFFFF` celui du thème clair, les deux valeurs déjà
 * employées par les fiches de D147 et D109 bis. On garde la MÊME référence que
 * le dépôt pour que deux fiches ne mesurent pas contre deux fonds différents.
 */
const FOND_DE_BARRE = { clair: '#FFFFFF', sombre: '#1C1C1E' } as const;

const THEMES = [
  ['clair', false],
  ['sombre', true],
] as const;

describe('① l’icône de l’onglet ACTIF atteint son seuil, partout', () => {
  it.each(THEMES)(
    'iOS, thème %s : elle repose sur le FOND de la barre',
    (nom, sombre) => {
      const fond = sombre ? FOND_DE_BARRE.sombre : FOND_DE_BARRE.clair;
      expect(contraste(icôneActive('ios', sombre), fond)).toBeGreaterThanOrEqual(SEUIL_AA_GRAND);
    }
  );

  it.each(THEMES)(
    'Android, thème %s : elle repose sur la PASTILLE mangue',
    (nom, sombre) => {
      expect(
        contraste(icôneActive('android', sombre), COULEURS_DE_BARRE.indicateur)
      ).toBeGreaterThanOrEqual(SEUIL_AA_GRAND);
    }
  );

  it('CONTRE-ESSAI — l’ancienne encre échoue en sombre, et c’est tout le défaut', () => {
    /**
     * *Un contre-essai n'est pas une formalité : c'est la seule chose qui
     * distingue une fiche d'une décoration.* Sans cette ligne, rien ne prouve
     * que la fiche ci-dessus aurait attrapé le défaut qu'elle prétend garder.
     */
    expect(contraste('#111111', FOND_DE_BARRE.sombre)).toBeLessThan(SEUIL_AA_GRAND);
    expect(contraste('#111111', FOND_DE_BARRE.sombre)).toBeCloseTo(1.11, 2);
  });

  it('CONTRE-ESSAI — le mangue PUR échoue en clair, d’où la variante assombrie', () => {
    // Le réflexe « mets la couleur de marque » casse l'autre thème : 2,14:1.
    expect(contraste(COULEURS_DE_BARRE.indicateur, FOND_DE_BARRE.clair)).toBeLessThan(
      SEUIL_AA_GRAND
    );
    // Et la variante retenue, elle, passe.
    expect(contraste(icôneActive('ios', false), FOND_DE_BARRE.clair)).toBeGreaterThanOrEqual(
      SEUIL_AA_GRAND
    );
  });
});

describe('② l’icône au REPOS et le LIBELLÉ suivent le thème, avec leurs seuils propres', () => {
  it.each(THEMES)('thème %s : l’icône au repos tient 3:1 (composant)', (nom, sombre) => {
    const fond = sombre ? FOND_DE_BARRE.sombre : FOND_DE_BARRE.clair;
    expect(contraste(icôneAuRepos(sombre), fond)).toBeGreaterThanOrEqual(SEUIL_AA_GRAND);
  });

  it.each(THEMES)('thème %s : le libellé actif tient 4,5:1 (texte)', (nom, sombre) => {
    /**
     * **DEUX SEUILS, DONC DEUX JETONS — et ce n'est pas une incohérence.** Une
     * icône est un composant d'interface (WCAG 1.4.11, 3:1) ; un libellé de
     * 10 pt est du texte (1.4.3, 4,5:1). Le mangue assombri ne rend que 3,31:1
     * sur blanc : l'accorder au libellé « pour l'harmonie » casserait le plus
     * exigeant des deux.
     */
    const fond = sombre ? FOND_DE_BARRE.sombre : FOND_DE_BARRE.clair;
    expect(contraste(libelleActif(sombre), fond)).toBeGreaterThanOrEqual(SEUIL_AA_TEXTE);
  });

  it('et aucune de ces trois couleurs n’est la même dans les deux thèmes', () => {
    // *Une couleur qui ne change pas entre les thèmes n'a pas été pensée pour
    // les deux : elle a été pensée pour celui qu'on avait sous les yeux.*
    expect(icôneAuRepos(false)).not.toBe(icôneAuRepos(true));
    expect(libelleActif(false)).not.toBe(libelleActif(true));
    expect(icôneActive('ios', false)).not.toBe(icôneActive('ios', true));
  });
});

describe('③ la barre ne contient AUCUNE couleur écrite en dur', () => {
  const MOBILE = resolve(__dirname, '../..');
  const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');

  /** Le texte, commentaires retirés : une couleur CITÉE dans une explication n'est pas une couleur POSÉE. */
  const sansCommentaires = (source: string): string =>
    source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

  it.each([
    ['src/app/(tabs)/_layout.tsx'],
    ['src/components/ui/bouton-action-flottant.android.tsx'],
  ])('%s ne pose aucun #rrggbb ni rgba(…)', (chemin) => {
    /**
     * La consigne du lot : *les couleurs viennent des jetons, jamais du
     * composant.* Un hexadécimal posé ici est le défaut de D249 en germe —
     * `'#111111'` y vivait avant de migrer dans le module, et il y a survécu
     * une semaine parce qu'aucune garde ne regardait cette forme.
     */
    const code = sansCommentaires(lire(chemin));
    expect(code).not.toMatch(/#[0-9A-Fa-f]{6}\b/);
    expect(code).not.toMatch(/rgba?\(/);
  });

  it('et `barre-native.ts` ne porte plus que des jetons IMPORTÉS', () => {
    // Le module a le droit de COMPOSER des couleurs (l'ondulation dérive du
    // mangue) ; il n'a pas le droit d'en inventer une.
    const code = sansCommentaires(lire('src/lib/barre-native.ts'));
    expect(code).not.toMatch(/#[0-9A-Fa-f]{6}\b/);
    expect(code).toContain("from '@/lib/couleurs'");
  });

  it('la garde se garde : les fichiers lus existent et ne sont pas vides', () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    for (const chemin of [
      'src/app/(tabs)/_layout.tsx',
      'src/lib/barre-native.ts',
      'src/components/ui/bouton-action-flottant.android.tsx',
    ]) {
      expect(lire(chemin).length).toBeGreaterThan(400);
    }
  });
});

describe('④ les glyphes existent dans les catalogues OFFICIELS', () => {
  /**
   * **VÉRIFIÉ DANS LES SOURCES INSTALLÉES, PAS DE MÉMOIRE.** Les noms de
   * glyphes sont la seule partie de cette barre qu'on ne peut pas éprouver par
   * le calcul : un nom inventé ne casse rien, il rend une icône VIDE.
   *
   * `tsc` les valide déjà (les unions `SFSymbol` et `AndroidSymbol` arrivent
   * par `satisfies`), mais cette fiche le dit en CLAIR et survivrait à un
   * assouplissement du typage.
   */
  const RACINE = resolve(__dirname, '../../../..');
  const unionSF = readFileSync(
    join(RACINE, 'node_modules/sf-symbols-typescript/dist/index.d.ts'),
    'utf8'
  );
  const catalogueMD = Object.keys(
    JSON.parse(
      readFileSync(join(RACINE, 'node_modules/expo-symbols/build/android/symbols.json'), 'utf8')
    ) as Record<string, unknown>
  );

  it('le catalogue Material embarqué est bien celui de Google (plus de 3 000 noms)', () => {
    expect(catalogueMD.length).toBeGreaterThan(3000);
    expect(unionSF.length).toBeGreaterThan(100_000);
  });

  it.each(ONGLETS_NATIFS.map((o) => [o.cleDeLibelle, o] as const))(
    '%s : ses quatre noms sont au catalogue',
    (_cle, onglet) => {
      for (const nom of [onglet.sf.default, onglet.sf.selected]) {
        expect(new RegExp(`["'\`]${nom.replace(/\./g, '\\.')}["'\`]`).test(unionSF)).toBe(true);
      }
      for (const nom of [onglet.md.default, onglet.md.selected]) {
        expect(catalogueMD).toContain(nom);
      }
    }
  );

  it('Messages ne porte plus la DOUBLE bulle — une conversation de groupe', () => {
    /**
     * D249 2A — `bubble.left.and.bubble.right` était le glyphe le plus chargé
     * des cinq, à côté d'un cœur et d'un carton qui sont des objets simples. Et
     * il dit autre chose que ce que l'écran fait : deux bulles, c'est un fil de
     * groupe.
     */
    const messages = ONGLETS_NATIFS.find((o) => o.cleDeLibelle === 'messages');
    expect(messages?.sf.default).toBe('message');
    expect(messages?.md.default).toBe('chat_bubble_outline');
  });

  it('Accueil garde `house` — déjà le plus sobre, et on ne change pas pour changer', () => {
    const accueil = ONGLETS_NATIFS.find((o) => o.cleDeLibelle === 'home');
    expect(accueil?.sf.default).toBe('house');
    expect(accueil?.md.default).toBe('home');
  });
});
