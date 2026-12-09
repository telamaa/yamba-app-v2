/**
 * le-focus-ne-part-plus.spec.ts — **R02.A2 : la garde qui manquait** (téléphone)
 * ==============================================================================
 * **LA CAUSE RACINE, ET ELLE EST ÉCRITE DEPUIS D148 1B.** Un composant déclaré
 * **dans le corps d'un autre** est une **nouvelle identité de fonction à chaque
 * rendu**. React compare les types de composants par identité : il conclut
 * « autre composant » et **démonte le sous-arbre**. Si ce sous-arbre porte un
 * `TextInput`, le champ est détruit puis recréé — et **le focus part**.
 *
 * Deux faits sont nécessaires, aucun ne suffit seul :
 *   ① le composant vit dans le corps d'un autre ;
 *   ② l'écran se re-rend à chaque frappe (un brouillon, un `useState`).
 *
 * C'est pourquoi le défaut ne touchait pas tous les écrans à store, et c'est
 * pourquoi il est si difficile à voir en relisant : chaque fichier est
 * défendable seul.
 *
 * **POURQUOI CETTE FICHE EXISTE.** D148 1B a corrigé `publish-trip/when.tsx` et
 * `publish-trip/places.tsx`, et le balayage du 09/12 mesure **zéro** composant
 * interne portant un champ sur les trois fronts. Le code est donc propre — et
 * **rien n'empêchait le motif de revenir**. *Ce qui empêche la répétition est la
 * structure, pas la mémoire* (D105). Une correction sans garde est une
 * correction qui attend sa prochaine occasion.
 *
 * **CE QUE CETTE FICHE NE FAIT PAS.** Elle ne rend aucun composant (frontière
 * A223 : `testEnvironment: node`). Elle lit le TEXTE des écrans, donc elle doit
 * dépouiller les commentaires — et le faire avec un scanner qui tient l'état
 * « suis-je dans une chaîne ? », parce qu'une expression régulière détruit
 * exactement les fichiers qu'elle doit lire (A226, quatrième détecteur du mois
 * à contenir son propre défaut). Les deux fichiers corrigés par D148 CITENT
 * `TextInput` dans leurs commentaires pour expliquer le remède : un dépouillage
 * naïf les ferait rougir tous les deux.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const SRC = resolve(__dirname, '..');

/**
 * Les marques d'un champ de saisie. `TextInput` est celle qui compte ; les
 * autres sont les composants maison qui en portent un.
 */
const MARQUES_DE_CHAMP = ['TextInput', 'OtpVerifyView', 'SaisieManuelleAdresse'] as const;

/**
 * **EXCEPTIONS — chacune nomme un fichier et porte sa raison.**
 *
 * Vide à ce jour, et c'est le but. Une entrée doit nommer un fichier qui
 * EXISTE (une fiche le vérifie) et porter une raison de plus de vingt
 * caractères — *une exception sans raison est une omission déguisée*
 * (A224 lot 5).
 */
const EXCEPTIONS: readonly { fichier: string; raison: string }[] = [];

/**
 * Dépouille les commentaires **sans toucher aux chaînes**.
 *
 * Un scanner, pas une expression régulière : `"paths": { "@/*": ["src/*"] }`
 * contient un `/*` DANS une chaîne, et le motif naïf mangeait jusqu'au `*​/`
 * suivant (A226). Ici le risque est le même avec n'importe quel littéral
 * contenant `//` — une URL, par exemple.
 *
 * Limite assumée : les littéraux d'expression régulière ne sont pas suivis.
 * Aucun écran du dépôt n'en porte qui contienne un délimiteur de commentaire.
 */
function sansCommentaires(source: string): string {
  let sortie = '';
  let i = 0;
  let chaine: string | null = null;
  while (i < source.length) {
    const c = source[i];
    const suivant = source[i + 1];
    if (chaine !== null) {
      sortie += c;
      if (c === '\\') {
        sortie += suivant ?? '';
        i += 2;
        continue;
      }
      if (c === chaine) chaine = null;
      i += 1;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      chaine = c;
      sortie += c;
      i += 1;
      continue;
    }
    if (c === '/' && suivant === '/') {
      while (i < source.length && source[i] !== '\n') i += 1;
      continue;
    }
    if (c === '/' && suivant === '*') {
      i += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }
    sortie += c;
    i += 1;
  }
  return sortie;
}

function fichiersEcrans(dossier: string): string[] {
  return readdirSync(dossier).flatMap((entree) => {
    const complet = join(dossier, entree);
    if (statSync(complet).isDirectory()) return fichiersEcrans(complet);
    return complet.endsWith('.tsx') ? [complet] : [];
  });
}

/**
 * Une déclaration de composant **indentée** : `  function Truc(` ou
 * `  const Truc = (…) =>`. L'indentation est le signal — à la colonne zéro, un
 * composant vit au niveau du module et ne change jamais d'identité.
 */
const DECLARATION_INTERNE =
  /^([ \t]+)(?:const\s+([A-Z][A-Za-z0-9]*)\s*=\s*(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>|function\s+([A-Z][A-Za-z0-9]*)\s*\()/;

/** Le corps d'une déclaration : jusqu'à la prochaine ligne d'indentation ≤ la sienne. */
function corpsDe(lignes: string[], debut: number, indentation: number): string {
  const corps: string[] = [];
  for (let i = debut + 1; i < lignes.length; i += 1) {
    const ligne = lignes[i];
    if (ligne.trim().length === 0) {
      corps.push(ligne);
      continue;
    }
    const sienne = ligne.length - ligne.trimStart().length;
    if (sienne <= indentation) break;
    corps.push(ligne);
  }
  return corps.join('\n');
}

type Coupable = { fichier: string; ligne: number; composant: string };

function balayer(): { coupables: Coupable[]; fichiersLus: number } {
  const fichiers = fichiersEcrans(join(SRC, 'app')).concat(fichiersEcrans(join(SRC, 'components')));
  const coupables: Coupable[] = [];
  for (const complet of fichiers) {
    const relatif = relative(SRC, complet);
    const lignes = sansCommentaires(readFileSync(complet, 'utf8')).split('\n');
    for (let i = 0; i < lignes.length; i += 1) {
      const m = DECLARATION_INTERNE.exec(lignes[i]);
      if (!m) continue;
      const composant = m[2] ?? m[3];
      if (composant === undefined) continue;
      const corps = corpsDe(lignes, i, m[1].length);
      if (!MARQUES_DE_CHAMP.some((marque) => corps.includes(marque))) continue;
      coupables.push({ fichier: relatif, ligne: i + 1, composant });
    }
  }
  return { coupables, fichiersLus: fichiers.length };
}

describe('R02.A2 — aucun composant interne ne porte un champ de saisie', () => {
  const { coupables, fichiersLus } = balayer();

  it('le balayage a vraiment lu les écrans', () => {
    // Un balayage qui ne balaie rien est vert pour la pire des raisons
    // (A224 lot 5). On prouve d'abord qu'il a lu.
    expect(fichiersLus).toBeGreaterThanOrEqual(80);
  });

  it('et il ne trouve aucun composant interne portant un champ', () => {
    const noms = EXCEPTIONS.map((e) => e.fichier);
    const restants = coupables.filter((c) => !noms.includes(c.fichier));
    // Le message porte le remède, pas seulement le constat : la personne qui
    // lira ce rouge dans six mois n'aura pas D148 en tête.
    expect(
      restants.map((c) => `${c.fichier}:${c.ligne} → ${c.composant}`).join('\n') ||
        'aucun — sortir le composant au niveau du module (D148 1B)'
    ).toBe('aucun — sortir le composant au niveau du module (D148 1B)');
  });
});

describe('R02.A2 — la table des exceptions ne peut pas mentir', () => {
  it('chaque exception nomme un fichier qui EXISTE', () => {
    // Sans quoi elle survit à son objet et devient un mensonge archivé.
    for (const { fichier } of EXCEPTIONS) {
      expect(() => statSync(join(SRC, fichier))).not.toThrow();
    }
  });

  it('et porte une raison, pas un silence', () => {
    for (const { raison } of EXCEPTIONS) {
      expect(raison.length).toBeGreaterThan(20);
    }
  });
});

describe('R02.A2 — le dépouilleur de commentaires ne détruit pas les chaînes', () => {
  // Contre-essai du détecteur lui-même : c'est le défaut qu'A226, A225 et
  // A224 lot 5 ont trouvé CHACUN dans leur propre outil.
  it('un `/*` dans une chaîne ne commence pas un commentaire', () => {
    expect(sansCommentaires('const p = { "@/*": ["src/*"] }; const x = 1;')).toContain('"@/*"');
    expect(sansCommentaires('const p = { "@/*": ["src/*"] }; const x = 1;')).toContain('const x = 1');
  });

  it('un `//` dans une URL ne commence pas un commentaire', () => {
    expect(sansCommentaires("const u = 'https://yamba.app'; const y = 2;")).toContain('yamba.app');
    expect(sansCommentaires("const u = 'https://yamba.app'; const y = 2;")).toContain('const y = 2');
  });

  it('et un vrai commentaire citant `TextInput` est bien retiré', () => {
    // Les deux écrans corrigés par D148 citent `TextInput` dans leur
    // commentaire pour EXPLIQUER le remède. Un dépouillage naïf les
    // accuserait tous les deux.
    const source = ['  function Ligne({ x }) {', '    // porte un TextInput : explication', '    return null;', '  }'].join('\n');
    expect(sansCommentaires(source)).not.toContain('TextInput');
  });
});
