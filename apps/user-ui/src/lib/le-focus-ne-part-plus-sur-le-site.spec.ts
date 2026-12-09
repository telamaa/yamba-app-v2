/**
 * le-focus-ne-part-plus-sur-le-site.spec.ts — **R02.A2, le jumeau du site**
 * ==========================================================================
 * Même cause, même remède, autres balises. Un composant déclaré **dans le corps
 * d'un autre** change d'identité à chaque rendu ; React compare les types par
 * identité, conclut « autre composant », **démonte le sous-arbre** — et le champ
 * qu'il porte est détruit puis recréé. Le focus part à chaque caractère dès que
 * l'écran se re-rend à chaque frappe.
 *
 * **Pourquoi une fiche par front plutôt qu'une seule.** Le motif est identique
 * mais les **marques d'un champ** ne le sont pas : `TextInput` sur le téléphone,
 * `<input>` / `<textarea>` / `<select>` ici. *Après avoir corrigé un écran, on
 * COMPTE ses jumeaux* (D97, D103, A224 lot 4) — et corriger un seul front
 * aurait laissé l'autre sans garde, ce qui est précisément l'état que ce lot
 * referme.
 *
 * Mesuré le 09/12/2026 avant d'écrire la garde : **zéro** coupable sur
 * `apps/user-ui` et **zéro** sur `apps/admin-ui`. La garde ne corrige donc rien,
 * elle **empêche** — ce qui est tout son objet.
 *
 * **DETTE NOMMÉE : `apps/admin-ui` n'a aucune cible de test** (le contrôle
 * `Tests unitaires (admin-ui)` n'existe pas dans `ci.yml`), donc le back-office
 * ne peut pas porter sa propre garde. C'est le constat d'A223, A224, A226 et
 * A227 transposé au dernier front sans fiches. Compté, pas corrigé ici.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const SITE = resolve(__dirname, '../..');
const SRC = join(SITE, 'src');

/** Les marques d'un champ de saisie sur le web, y compris les composants maison. */
const MARQUES_DE_CHAMP = ['<input', '<textarea', '<select', 'CityAutocomplete', 'OtpVerifyView'] as const;

/**
 * **EXCEPTIONS — chacune nomme un fichier et porte sa raison.** Vide à ce jour.
 * Une entrée doit nommer un fichier qui EXISTE et porter plus de vingt
 * caractères de raison : *une exception sans raison est une omission déguisée.*
 */
const EXCEPTIONS: readonly { fichier: string; raison: string }[] = [];

/**
 * Dépouille les commentaires **sans toucher aux chaînes** — un scanner, pas une
 * expression régulière. Le motif naïf `/\/\*[\s\S]*?\*\//g` détruit
 * `"@/*": ["src/*"]` et tout ce qui suit (A226). Ici le piège le plus proche est
 * une URL : `'https://…'` contient `//`.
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

function fichiersTsx(dossier: string): string[] {
  return readdirSync(dossier).flatMap((entree) => {
    const complet = join(dossier, entree);
    if (statSync(complet).isDirectory()) return fichiersTsx(complet);
    return complet.endsWith('.tsx') ? [complet] : [];
  });
}

const DECLARATION_INTERNE =
  /^([ \t]+)(?:const\s+([A-Z][A-Za-z0-9]*)\s*=\s*(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>|function\s+([A-Z][A-Za-z0-9]*)\s*\()/;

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

function balayer(racine: string, base: string): { coupables: Coupable[]; fichiersLus: number } {
  const fichiers = fichiersTsx(racine);
  const coupables: Coupable[] = [];
  for (const complet of fichiers) {
    const lignes = sansCommentaires(readFileSync(complet, 'utf8')).split('\n');
    for (let i = 0; i < lignes.length; i += 1) {
      const m = DECLARATION_INTERNE.exec(lignes[i]);
      if (!m) continue;
      const composant = m[2] ?? m[3];
      if (composant === undefined) continue;
      const corps = corpsDe(lignes, i, m[1].length);
      if (!MARQUES_DE_CHAMP.some((marque) => corps.includes(marque))) continue;
      coupables.push({ fichier: relative(base, complet), ligne: i + 1, composant });
    }
  }
  return { coupables, fichiersLus: fichiers.length };
}

describe('R02.A2 — aucun composant interne du site ne porte un champ de saisie', () => {
  const { coupables, fichiersLus } = balayer(SRC, SITE);

  it('le balayage a vraiment lu les écrans du site', () => {
    expect(fichiersLus).toBeGreaterThanOrEqual(150);
  });

  it('et il ne trouve aucun composant interne portant un champ', () => {
    const noms = EXCEPTIONS.map((e) => e.fichier);
    const restants = coupables.filter((c) => !noms.includes(c.fichier));
    expect(
      restants.map((c) => `${c.fichier}:${c.ligne} → ${c.composant}`).join('\n') ||
        'aucun — sortir le composant au niveau du module (D148 1B)'
    ).toBe('aucun — sortir le composant au niveau du module (D148 1B)');
  });
});

describe('R02.A2 — le back-office est balayé AUSSI, faute de cible de test chez lui', () => {
  /**
   * `apps/admin-ui` n'a pas de cible `test` : sans ce balayage-ci, il serait le
   * seul front sans garde. Lire un autre projet depuis une fiche est le motif
   * de D191 — *ce que les fiches lisent entre dans l'empreinte de la cible* —
   * et c'est un `readFileSync`, jamais un `import` (D93) : aucune dépendance de
   * construction n'est créée entre les deux projets.
   */
  const ADMIN = resolve(SITE, '..', 'admin-ui');

  it('le back-office existe toujours là où cette fiche le cherche', () => {
    // Sans cette ligne, un déplacement du projet rendrait le balayage vide,
    // donc vert, donc muet.
    expect(() => statSync(join(ADMIN, 'src'))).not.toThrow();
  });

  it('et aucun de ses composants internes ne porte un champ', () => {
    const { coupables, fichiersLus } = balayer(join(ADMIN, 'src'), ADMIN);
    expect(fichiersLus).toBeGreaterThanOrEqual(20);
    expect(
      coupables.map((c) => `${c.fichier}:${c.ligne} → ${c.composant}`).join('\n') || 'aucun'
    ).toBe('aucun');
  });
});

describe('R02.A2 — le dépouilleur de commentaires ne détruit pas les chaînes', () => {
  it('un `/*` dans une chaîne ne commence pas un commentaire', () => {
    expect(sansCommentaires('const p = { "@/*": ["src/*"] }; const x = 1;')).toContain('const x = 1');
  });

  it('un `//` dans une URL ne commence pas un commentaire', () => {
    expect(sansCommentaires("const u = 'https://yamba.app'; const y = 2;")).toContain('const y = 2');
  });

  it('et un vrai commentaire citant `<input` est bien retiré', () => {
    const source = ['  function Ligne() {', '    /* porte un <input> : explication */', '    return null;', '  }'].join('\n');
    expect(sansCommentaires(source)).not.toContain('<input');
  });
});
