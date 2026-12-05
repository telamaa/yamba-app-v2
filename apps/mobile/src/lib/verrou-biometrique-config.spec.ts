/**
 * verrou-biometrique-config.spec.ts — la CONFIGURATION du verrou (D154, lot 1 ②)
 * ==============================================================================
 * Un verrou biométrique ne tient pas qu'à du code : il tient à trois fichiers de
 * configuration que **rien n'exécute**, et c'est exactement pour cela qu'ils se
 * trompent en silence.
 *
 * **CE QUE CETTE FICHE A TROUVÉ EN NAISSANT** : `app.json` déclarait
 * `"expo-secure-store"` tout court. Le greffon applique alors sa phrase par
 * DÉFAUT — « *Allow Yamba to access your Face ID biometric data.* » — lue dans
 * son code (`node_modules/expo-secure-store/plugin/build/withSecureStore.js`,
 * constante `FACEID_USAGE`). Un membre francophone aurait donc reçu l'invite
 * Face ID d'Apple **en anglais**, et aucun contrôle de la CI ne regarde cette
 * chaîne : elle ne vit ni dans un dictionnaire i18n, ni dans un composant.
 *
 * *Une chaîne visible par l'utilisateur qui n'est pas dans un dictionnaire est
 * une chaîne que personne ne traduira.*
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const RACINE = join(__dirname, '../..');
const lire = (p: string) => readFileSync(join(RACINE, p), 'utf-8');
const lireJson = (p: string): Record<string, unknown> => JSON.parse(lire(p));

type Greffon = string | [string, Record<string, unknown>];

function greffons(): Greffon[] {
  const config = lireJson('app.json') as { expo: { plugins: Greffon[] } };
  return config.expo.plugins;
}

function greffon(nom: string): Greffon | undefined {
  return greffons().find((g) => (Array.isArray(g) ? g[0] === nom : g === nom));
}

describe('NSFaceIDUsageDescription — la phrase que le SYSTÈME affiche', () => {
  it('`expo-secure-store` est déclaré en forme OBJET, pas en chaîne nue', () => {
    const g = greffon('expo-secure-store');
    expect(g).toBeDefined();
    // Une chaîne nue laisserait la phrase par défaut du greffon, en anglais.
    expect(Array.isArray(g)).toBe(true);
  });

  it('il porte une `faceIDPermission`, et elle est en français', () => {
    const g = greffon('expo-secure-store') as [string, Record<string, unknown>];
    const phrase = g[1]?.faceIDPermission;
    expect(typeof phrase).toBe('string');
    expect(phrase as string).toMatch(/Face ID/);
    // Le mot qui prouve que ce n'est pas la phrase par défaut du greffon.
    expect(phrase as string).toMatch(/déverrouiller/i);
  });

  it("elle DIT que rien ne part de l'appareil — c'est la promesse du cahier", () => {
    const g = greffon('expo-secure-store') as [string, Record<string, unknown>];
    expect(g[1]?.faceIDPermission as string).toMatch(/ne quitte jamais l'appareil/);
  });

  it("ce n'est PAS la phrase par défaut du greffon installé", () => {
    const defaut = lire('../../node_modules/expo-secure-store/plugin/build/withSecureStore.js');
    const extrait = /const FACEID_USAGE = '([^']+)'/.exec(defaut);
    expect(extrait).not.toBeNull();
    const g = greffon('expo-secure-store') as [string, Record<string, unknown>];
    expect(g[1]?.faceIDPermission).not.toBe((extrait as RegExpExecArray)[1]);
  });
});

  it('AUCUN autre greffon déclaré ne peut faire repasser la phrase en anglais', () => {
    /**
     * **LE PIÈGE QUI DORT, trouvé en vérifiant plutôt qu'en lisant.**
     * `expo-local-authentication` porte LUI AUSSI un greffon qui écrit
     * `NSFaceIDUsageDescription` (`plugin/build/withLocalAuthentication.js`,
     * constante `FACE_ID_USAGE` = « *Allow $(PRODUCT_NAME) to use Face ID* »).
     * Il n'est pas déclaré aujourd'hui — vérifié par
     * `npx expo config --type introspect`, qui résout bien la phrase française
     * —, mais **le déclarer plus tard sans sa permission la ferait repasser en
     * anglais** : à clé égale, le dernier greffon appliqué gagne.
     *
     * On ne change pas une configuration vérifiée correcte ; on garde le piège.
     * *Ce qu'un contrôle requis peut attraper, il doit l'attraper.*
     */
    const ECRIVAINS = ['expo-secure-store', 'expo-local-authentication'];
    for (const nom of ECRIVAINS) {
      const g = greffon(nom);
      if (g === undefined) continue; // non déclaré : il n'écrit rien
      expect(Array.isArray(g)).toBe(true);
      const phrase = (g as [string, Record<string, unknown>])[1]?.faceIDPermission;
      expect(typeof phrase).toBe('string');
      expect(phrase as string).toMatch(/déverrouiller/i);
    }
  });

describe('expo.locales — les invites système dans les DEUX langues', () => {
  it('les deux langues de Yamba sont déclarées', () => {
    const config = lireJson('app.json') as { expo: { locales?: Record<string, string> } };
    expect(Object.keys(config.expo.locales ?? {}).sort()).toEqual(['en', 'fr']);
  });

  it('chaque fichier déclaré existe et porte la clé Face ID', () => {
    const config = lireJson('app.json') as { expo: { locales: Record<string, string> } };
    for (const chemin of Object.values(config.expo.locales)) {
      const contenu = lireJson(chemin) as Record<string, string>;
      expect(typeof contenu.NSFaceIDUsageDescription).toBe('string');
      expect(contenu.NSFaceIDUsageDescription.length).toBeGreaterThan(40);
    }
  });

  it("la version anglaise n'est pas la française recopiée", () => {
    const fr = lireJson('locales/fr.json') as Record<string, string>;
    const en = lireJson('locales/en.json') as Record<string, string>;
    expect(en.NSFaceIDUsageDescription).not.toBe(fr.NSFaceIDUsageDescription);
    expect(en.NSFaceIDUsageDescription).toMatch(/never leaves the device/);
  });

  it('les deux fichiers portent EXACTEMENT les mêmes clés — un miroir, comme les dictionnaires', () => {
    const fr = Object.keys(lireJson('locales/fr.json')).sort();
    const en = Object.keys(lireJson('locales/en.json')).sort();
    expect(en).toEqual(fr);
  });
});

describe('la dépendance', () => {
  it('`expo-local-authentication` est déclarée dans le manifeste du mobile', () => {
    const pkg = lireJson('package.json') as { dependencies: Record<string, string> };
    expect(pkg.dependencies['expo-local-authentication']).toBeDefined();
  });

  it("…et PAS à la racine : le verrou n'existe que sur le téléphone", () => {
    const racine = lireJson('../../package.json') as { dependencies: Record<string, string> };
    expect(racine.dependencies['expo-local-authentication']).toBeUndefined();
  });
});

/* ══ Les clés CALCULÉES — l'angle mort que `tsc` ne voit pas ═════════════ */

/**
 * `t(`verrou.rangee.${genre}`)` et `t(`verrou.delais.${delai}`)` sont des
 * gabarits : **ils se typent toujours**, quelle que soit la clé qui en sort.
 * Ni `tsc`, ni le contrôle i18n de la CI (qui compare FR et EN *entre eux*), ni
 * le harnais (qui ne rend aucun composant) ne voient une clé manquante — et une
 * clé absente fait lire le CHEMIN de la clé au membre (D83).
 *
 * C'est l'angle mort que `payment-i18n.spec.ts` a nommé le premier, avec ses
 * 58 fiches. Celles-ci le ferment pour le verrou.
 */
describe('les clés calculées existent dans les DEUX dictionnaires', () => {
  const dico = (locale: 'fr' | 'en') => lireJson(`messages/${locale}/tabs.json`) as Record<string, any>;

  // Recopié depuis `verrou-biometrique.ts` — et confronté à la source
  // ci-dessous, pour qu'un genre ou un délai ajouté là-bas rougisse ici.
  const GENRES = ['visage', 'empreinte', 'iris', 'aucun'];
  const DELAIS = ['immediat', 'uneMinute', 'cinqMinutes'];

  it('les quatre genres sont les MÊMES que ceux de la règle', () => {
    const source = lire('src/lib/verrou-biometrique.ts');
    for (const g of GENRES) expect(source).toContain(`'${g}'`);
    const union = /export type GenreDeBiometrie = ([^;]+);/.exec(source);
    expect(union).not.toBeNull();
    const declares = [...(union as RegExpExecArray)[1].matchAll(/'([a-z]+)'/g)].map((m) => m[1]);
    expect(declares.sort()).toEqual([...GENRES].sort());
  });

  it('les trois délais sont les MÊMES que ceux de la règle', () => {
    const source = lire('src/lib/verrou-biometrique.ts');
    const tuple = /export const DELAIS = \[([^\]]+)\]/.exec(source);
    expect(tuple).not.toBeNull();
    const declares = [...(tuple as RegExpExecArray)[1].matchAll(/'([a-zA-Z]+)'/g)].map((m) => m[1]);
    expect(declares).toEqual(DELAIS);
  });

  it.each(['fr', 'en'] as const)('%s : chaque genre a son libellé de rangée', (locale) => {
    const d = dico(locale);
    for (const g of GENRES) {
      expect(typeof d.verrou?.rangee?.[g]).toBe('string');
      expect(String(d.verrou.rangee[g]).trim().length).toBeGreaterThan(0);
    }
  });

  it.each(['fr', 'en'] as const)('%s : chaque délai a son libellé', (locale) => {
    const d = dico(locale);
    for (const dd of DELAIS) {
      expect(typeof d.verrou?.delais?.[dd]).toBe('string');
      expect(String(d.verrou.delais[dd]).trim().length).toBeGreaterThan(0);
    }
  });

  it.each(['fr', 'en'] as const)('%s : les six messages de l’écran de verrou existent', (locale) => {
    const d = dico(locale);
    for (const cle of ['titre', 'corps', 'reessaie', 'invalide', 'bloque', 'indisponible']) {
      expect(typeof d.verrou?.[cle]).toBe('string');
    }
  });

  it.each(['fr', 'en'] as const)('%s : les deux sorties et l’invite système sont nommées', (locale) => {
    const d = dico(locale);
    for (const cle of ['deverrouiller', 'autrement', 'invite', 'ouvrirLesReglages', 'delaiChamp']) {
      expect(typeof d.verrou?.[cle]).toBe('string');
    }
  });

  it.each(['fr', 'en'] as const)('%s : le bloc Sécurité de Paramètres a ses trois textes', (locale) => {
    const d = dico(locale);
    for (const cle of ['securiteTitre', 'securiteAide', 'securiteSansBiometrie']) {
      expect(typeof d.parametres?.[cle]).toBe('string');
    }
  });

  it('AUCUNE clé du verrou ne contient de point — le namespace entier serait refusé au rendu', () => {
    const aplatir = (o: Record<string, any>, prefixe = ''): string[] =>
      Object.entries(o).flatMap(([k, v]) =>
        typeof v === 'object' && v !== null ? aplatir(v, `${prefixe}${k}.`) : [`${prefixe}${k}`]
      );
    for (const locale of ['fr', 'en'] as const) {
      const verrou = (dico(locale).verrou ?? {}) as Record<string, any>;
      for (const chemin of aplatir(verrou)) {
        for (const segment of chemin.split('.')) expect(segment).not.toContain('.');
      }
      expect(aplatir(verrou).length).toBeGreaterThanOrEqual(16);
    }
  });
});

/* ══ Le CÂBLAGE : un balayage, parce qu'un verrou mal branché ne verrouille rien ═ */

/**
 * Trois propriétés qui ne vivent dans aucun des fichiers testés plus haut, et
 * qu'un refactor défait sans bruit. *Un garde-fou qu'on ne persiste pas ne garde
 * rien* — et un calque qu'on ne monte pas ne masque rien.
 */
describe('le câblage du verrou dans l’arbre racine', () => {
  const layout = () => lire('src/app/_layout.tsx');

  it('le calque est monté UNE fois, et une seule', () => {
    expect(layout().split('<EcranDeVerrou />')).toHaveLength(2);
  });

  it('il est monté APRÈS la pile et APRÈS le splash : il peint par-dessus les deux', () => {
    const s = layout();
    expect(s.indexOf('<EcranDeVerrou />')).toBeGreaterThan(s.indexOf('</Stack>'));
    expect(s.indexOf('<EcranDeVerrou />')).toBeGreaterThan(s.indexOf('<LaunchGate />'));
  });

  it('son zIndex dépasse celui du splash — sinon l’écran se montre en clair à l’ouverture', () => {
    const splash = /zIndex: (\d+)/.exec(layout());
    const verrou = /zIndex: (\d+)/.exec(lire('src/components/verrou/ecran-de-verrou.tsx'));
    expect(splash).not.toBeNull();
    expect(verrou).not.toBeNull();
    expect(Number((verrou as RegExpExecArray)[1])).toBeGreaterThan(Number((splash as RegExpExecArray)[1]));
  });

  it('le fournisseur est AU-DESSUS de la session : `signOut` appelle son désarmement', () => {
    const s = layout();
    expect(s.indexOf('<VerrouProvider>')).toBeLessThan(s.indexOf('<SessionProvider>'));
  });

  it('`signOut` DÉSARME le verrou — le cahier l’exige, et il protège une session', () => {
    const session = lire('src/lib/session-context.tsx');
    const debut = session.indexOf('const signOut');
    expect(debut).toBeGreaterThan(-1);
    const corps = session.slice(debut, session.indexOf('const value', debut));
    expect(corps).toContain('desarmerLeVerrou()');
  });

  it('l’écran de verrou ne code AUCUNE couleur en dur — il suit donc les deux thèmes', () => {
    /**
     * **CE QUI N'A PAS ÉTÉ VU, et ce que cette fiche met à sa place.** Le calque
     * a été vu sur l'émulateur Android en thème SOMBRE (capture du 02/12) ; le
     * thème clair ne l'a pas été. Plutôt que d'affirmer qu'il est correct, on
     * épingle la propriété qui le rend correct : **aucune couleur littérale**.
     * Les teintes viennent de `useInviteColors()`, le même crochet que la porte
     * d'identité — validée, elle, dans les deux thèmes.
     *
     * La seule exception est la mangue de marque, invariante par construction
     * (D109 : *une couleur posée sur une surface de marque suit la marque*).
     */
    const ecran = lire('src/components/verrou/ecran-de-verrou.tsx');
    const sansCommentaires = ecran.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');
    expect(sansCommentaires).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(sansCommentaires).not.toMatch(/rgba?\(/);
    // …et les teintes viennent bien du crochet partagé.
    expect(sansCommentaires).toContain('useInviteColors()');
    for (const teinte of ['c.background', 'c.headline', 'c.hairline']) {
      expect(sansCommentaires).toContain(teinte);
    }
    /**
     * **D203 — `c.onMango` n'est plus ici, et c'est un GAIN.**
     *
     * Cet écran posait lui-même l'encre de son bouton mangue, via une teinte
     * locale (`onMango: '#0B1120'`, déclarée dans `invite-kit`). C'était la
     * **cinquième** valeur d'une encre que `Brand.encreSurMangue` nomme depuis
     * D178 — les quatre autres étant `#1A1A1A`, `#0B0B0C`, `#FFFFFF` et le
     * jeton lui-même.
     *
     * Le bouton porte désormais sa propre encre, et cet écran n'a plus de
     * couleur de marque à poser du tout. *Ce que la fiche gardait n'était pas
     * la teinte, c'était l'absence de littéral* — elle le garde toujours, deux
     * lignes plus haut.
     */
    expect(sansCommentaires).not.toContain('c.onMango');
    expect(sansCommentaires).toContain('BoutonPrincipal');
  });

  it('le code de l’appareil n’ouvre PAS le verrou (sinon l’invalidation ne garantirait rien)', () => {
    expect(lire('src/lib/verrou-biometrique-store.ts')).toContain('disableDeviceFallback: true');
  });

  it('la sentinelle est écrite AVEC `requireAuthentication` et dans son propre magasin', () => {
    const store = lire('src/lib/verrou-biometrique-store.ts');
    expect(store).toContain('requireAuthentication: true');
    expect(store).toContain('keychainService: MAGASIN_SENTINELLE');
  });

  it('l’écran de verrou offre TOUJOURS une sortie, quelle que soit l’issue', () => {
    const ecran = lire('src/components/verrou/ecran-de-verrou.tsx');
    const sortie = ecran.indexOf("t('verrou.autrement')");
    expect(sortie).toBeGreaterThan(-1);
    const avant = ecran.slice(ecran.lastIndexOf('<Pressable', sortie), sortie);

    /**
     * **CETTE FICHE A VISÉ UNE FORME AVANT DE VISER UN SENS, et elle a eu tort.**
     * Son premier jet interdisait `&&` dans ce bloc — et a rougi sur
     * `pressed && styles.presse`, l'idiome de style de tout le dépôt. C'est la
     * SIXIÈME fois ce mois-ci qu'une fiche vise une orthographe au lieu d'un
     * usage (A224 lot 5 dans son propre détecteur, D110 sur les hauteurs, D100
     * sur un mot…). Ce qu'il faut garder n'est pas « aucun `&&` » : c'est
     * **« la sortie n'est conditionnée par AUCUNE issue »**. On nomme donc les
     * conditions interdites, une par une.
     */
    for (const condition of ['invalide', 'bloque', 'issue', 'peutReessayer', 'enCours']) {
      expect(avant).not.toContain(condition);
    }
    expect(avant).toContain('sortir()');
    expect(ecran).toContain('await abandonner();');
  });
});
