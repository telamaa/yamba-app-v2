import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

import { sansCommentaires } from '@packages/source/sans-commentaires';

/**
 * les-deux-plateformes.spec.ts — « MES VERSEMENTS » EST LE MÊME SUR iOS ET ANDROID (R77.4).
 * ===========================================================================================
 * **Posée parce que la question a été posée**, et qu'une affirmation ne vaut pas
 * une mesure. Expo rend un seul code sur les deux plateformes — mais ce dépôt
 * **a bel et bien des variantes par plateforme** : `icone.android.tsx`,
 * `selecteur-de-periode.android.tsx`, `interrupteur-de-reglage.android.tsx`,
 * `logo-apple.ios.tsx`… *« C'est React Native, donc c'est pareil » est faux dans
 * ce dépôt précis* : la seule réponse honnête est un balayage.
 *
 * ── CE QUE CETTE FICHE PROUVE ──────────────────────────────────────────────
 * ① Aucun fichier de la refonte n'a de **jumeau `.ios` ou `.android`** — donc
 *    le résolveur de Metro sert le même module aux deux.
 * ② Aucun ne **branche sur `Platform.OS`** — donc le même code s'exécute.
 * ③ Les composants partagés qu'elle utilise (`Accordeon`, `ThemedText`,
 *    `BlocDeReglages`, `RangeeDeReglage`) n'ont **pas de variante** non plus :
 *    *une divergence peut venir d'un composant qu'on appelle, pas seulement de
 *    celui qu'on écrit.*
 *
 * ⚠️ **Ce qu'elle NE prouve PAS** : que l'écran est beau sur les deux. Le rendu
 * se regarde, il ne se déduit pas (D98 : *un effet d'interface ne se raisonne
 * pas, il se REGARDE*). Elle prouve qu'il n'y a **aucune divergence de code**,
 * ce qui est la question posée.
 */

const SRC = resolve(__dirname, '../..');

/** Les fichiers de la refonte — règles, composants, écran. */
const DE_LA_REFONTE = [
  'lib/versements/synthese-des-versements.ts',
  'lib/versements/lignes-de-versement.ts',
  'lib/versements/etapes-du-virement.ts',
  /**
   * R78.1 — la lecture d'un RIB en PDF. Elle entre ici parce que **cette liste
   * garde la parité iOS/Android** : aucun de ces fichiers ne doit gagner un
   * jumeau `.ios` / `.android` sans qu'on le sache.
   *
   * ℹ️ Elle n'a **pas** de jumeau sur le SITE, et c'est une autre question :
   * le site édite le RIB par le composant Connect intégré (R77.3) et n'ouvre
   * aucun PDF. *On ne duplique pas une règle vers un front qui n'a pas le
   * problème.*
   */
  'lib/versements/extraction-du-rib.ts',
  'lib/versements/mois-du-calendrier.ts',
  'lib/versements/iban.ts',
  'components/versements/carte-du-compte-bancaire.tsx',
  'components/versements/confirmation-du-rib.tsx',
  'components/versements/trait-pointille.tsx',
  'components/versements/carte-de-synthese.tsx',
  'components/versements/carte-de-section.tsx',
  'components/versements/pastille-detat.tsx',
  'components/versements/formulaire-de-rib.tsx',
  'components/versements/ligne-de-virement.tsx',
  'components/versements/grille-du-calendrier.tsx',
  'app/versements.tsx',
];

/** Les composants partagés que la refonte appelle, et qui pourraient diverger. */
const PARTAGES_APPELES = [
  'components/ui/accordeon.tsx',
  'components/themed-text.tsx',
  'components/reglages/bloc-de-reglages.tsx',
  'components/reglages/rangee-de-reglage.tsx',
];

const lire = (rel: string) => readFileSync(join(SRC, rel), 'utf8');
const existe = (rel: string) => {
  try { statSync(join(SRC, rel)); return true; } catch { return false; }
};

/** Le jumeau `.ios`/`.android` d'un fichier, s'il existe. */
function jumeauxDePlateforme(rel: string): string[] {
  const base = rel.replace(/\.(tsx?|jsx?)$/, '');
  const ext = rel.endsWith('.tsx') ? 'tsx' : 'ts';
  return ['ios', 'android', 'native', 'web']
    .map((p) => `${base}.${p}.${ext}`)
    .filter(existe);
}

describe('⛔ « Mes versements » rend le MÊME code sur iOS et sur Android', () => {
  it('le balayage lit bien les fichiers — sinon il est vert pour rien', () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    for (const rel of [...DE_LA_REFONTE, ...PARTAGES_APPELES]) {
      expect(() => lire(rel)).not.toThrow();
    }
    expect(DE_LA_REFONTE.length + PARTAGES_APPELES.length).toBeGreaterThanOrEqual(12);
  });

  it('⛔ aucun fichier de la refonte n’a de jumeau `.ios` ou `.android`', () => {
    const avecJumeau = DE_LA_REFONTE.flatMap((rel) =>
      jumeauxDePlateforme(rel).map((j) => `${rel} → ${j}`)
    );
    expect(avecJumeau).toEqual([]);
  });

  it('⛔ ni les composants partagés qu’elle appelle', () => {
    // *Une divergence peut venir d'un composant qu'on appelle, pas seulement de
    // celui qu'on écrit.*
    const avecJumeau = PARTAGES_APPELES.flatMap((rel) =>
      jumeauxDePlateforme(rel).map((j) => `${rel} → ${j}`)
    );
    expect(avecJumeau).toEqual([]);
  });

  /**
   * **L'UNIQUE branchement de plateforme trouvé, et pourquoi il est sain.**
   *
   * `themed-text.tsx` écrit `fontWeight: Platform.select({ android: 700 }) ?? 500`
   * **sur le seul style `code`** (police mono), avec sa raison écrite :
   * *« la mono d'Android est trop maigre d'un cran »*. C'est une correction
   * TYPOGRAPHIQUE voulue — exactement ce qui DOIT différer entre deux
   * plateformes (D143 : on utilise ce que le système fournit).
   *
   * ⛔ Et la fiche ne se contente pas de l'excuser : elle prouve que **la
   * refonte n'atteint pas ce style**. *Une exception qu'on nomme sans vérifier
   * sa portée est une permission, pas une analyse.*
   */
  const BRANCHEMENT_SAIN = 'components/themed-text.tsx';

  it('⛔ un SEUL branchement de plateforme, et il est nommé', () => {
    // Les commentaires sont dépouillés : *un détecteur qui compte ses
    // commentaires punit celui qui documente* (leçon payée trois fois le 19/12).
    const branchements: string[] = [];
    for (const rel of [...DE_LA_REFONTE, ...PARTAGES_APPELES]) {
      const code = sansCommentaires(lire(rel));
      if (/\bPlatform\.(OS|select)\b/.test(code)) branchements.push(rel);
    }
    expect(branchements).toEqual([BRANCHEMENT_SAIN]);
  });

  it('⛔ et ce branchement est HORS DE PORTÉE de la refonte', () => {
    // Il ne porte que le style `code` (mono). Aucun écran de « Mes versements »
    // ne le demande — donc aucune divergence visible entre les deux plateformes.
    const fautifs: string[] = [];
    for (const rel of DE_LA_REFONTE.filter((f) => f.endsWith('.tsx'))) {
      if (/type="code"|type={'code'}/.test(sansCommentaires(lire(rel)))) fautifs.push(rel);
    }
    expect(fautifs).toEqual([]);

    // Et le branchement est bien cantonné au style `code` dans le composant.
    const texte = sansCommentaires(lire(BRANCHEMENT_SAIN));
    const occurrences = texte.match(/Platform\.(OS|select)/g) ?? [];
    expect(occurrences).toHaveLength(1);
  });

  it('et le dépouillement ne rend pas la garde aveugle — contre-essai', () => {
    /**
     * Le dépôt a de VRAIES variantes de plateforme : la fiche doit les voir.
     * Sans ce contre-essai, un balayage qui ne trouve jamais rien ressemble à
     * un balayage qui marche.
     */
    expect(jumeauxDePlateforme('components/ui/icone.tsx').length).toBeGreaterThanOrEqual(2);
    expect(sansCommentaires('const x = Platform.OS;')).toMatch(/Platform\.OS/);
    expect(sansCommentaires('// on n’utilise pas Platform.OS ici\nconst x = 1;')).not.toMatch(/Platform\.OS/);
  });

  it('⛔ et la liste balayée reste à jour : tout `components/versements` y figure', () => {
    // *Une liste écrite à la main vieillit* : celle-ci se confronte au dossier.
    const surDisque = readdirSync(join(SRC, 'components/versements'))
      .filter((f) => /\.tsx?$/.test(f) && !f.includes('.spec.'))
      .map((f) => `components/versements/${f}`);
    const manquants = surDisque.filter((f) => !DE_LA_REFONTE.includes(f));
    expect(manquants).toEqual([]);

    const regles = readdirSync(join(SRC, 'lib/versements'))
      .filter((f) => /\.ts$/.test(f) && !f.includes('.spec.'))
      .map((f) => `lib/versements/${f}`);
    expect(regles.filter((f) => !DE_LA_REFONTE.includes(f))).toEqual([]);
    expect(relative(SRC, join(SRC, 'app/versements.tsx'))).toBe('app/versements.tsx');
  });
});
