/**
 * markdown.ts — le markdown des documents légaux, en BLOCS (D179 lot 3b)
 * =======================================================================
 * Le site rend ces documents avec `react-markdown` + `remark-gfm`, qui sont du
 * DOM : le téléphone ne peut pas les employer. Deux voies s'offraient, et la
 * seconde a été choisie :
 *
 *  ① une dépendance de rendu markdown natif — pour **dix-sept kilo-octets de
 *    texte dont on connaît la grammaire**, c'est payer une dépendance, ses
 *    mises à jour et sa surface pour un cas qu'on maîtrise ;
 *  ② un analyseur PUR, qui rend une liste de blocs que chaque front peint avec
 *    ses propres composants.
 *
 * ── LA GRAMMAIRE EST MESURÉE, PAS DEVINÉE ───────────────────────────────────
 * Comptée le 04/12/2026 sur les quatre documents (`content/*.md`) :
 *
 * | construction | occurrences |
 * |---|---|
 * | titres h2 / h3 | 50 |
 * | paragraphes | 68 |
 * | listes à puces | 148 |
 * | gras | 84 |
 * | citations | 8 |
 * | code en ligne | 4 |
 * | tableau à DEUX colonnes | 1 (7 lignes) |
 * | lien | 1 |
 *
 * **Et ce qui n'y est pas est REFUSÉ, pas avalé** : image, bloc de code, tableau
 * à trois colonnes ou plus. `blocsDuMarkdown` les signale dans `refus`, et une
 * fiche exige que les quatre documents n'en produisent aucun. *Un analyseur qui
 * ignore ce qu'il ne comprend pas fait disparaître du texte juridique en
 * silence* — c'est le pire défaut qu'un tel module puisse avoir.
 *
 * ── CE MODULE EST PUR ET SANS IMPORT ────────────────────────────────────────
 * Les deux harnais (`node`, A223/A224) doivent pouvoir l'éprouver.
 */

/** Un morceau de texte en ligne : du texte, éventuellement gras, code, ou lien. */
export type Morceau = {
  readonly texte: string;
  readonly gras?: boolean;
  readonly code?: boolean;
  readonly lien?: string;
};

/**
 * Un bloc. **Le tableau à deux colonnes devient des DÉFINITIONS**, et ce n'est
 * pas une approximation : sur un téléphone, deux colonnes de texte n'ont pas la
 * largeur, et un tableau qui défile horizontalement est illisible. Une paire
 * « étiquette → valeur » dit exactement la même chose, verticalement.
 */
export type Bloc =
  | { readonly type: 'titre'; readonly niveau: 2 | 3; readonly morceaux: readonly Morceau[] }
  | { readonly type: 'paragraphe'; readonly morceaux: readonly Morceau[] }
  | { readonly type: 'liste'; readonly items: readonly (readonly Morceau[])[] }
  | { readonly type: 'citation'; readonly morceaux: readonly Morceau[] }
  | {
      readonly type: 'definitions';
      readonly entete: readonly [string, string];
      readonly lignes: readonly (readonly [string, string])[];
    };

/** Ce que l'analyseur n'a pas su lire, avec la ligne — jamais silencieux. */
export type Refus = { readonly ligne: number; readonly contenu: string; readonly motif: string };

export type DocumentAnalyse = {
  readonly blocs: readonly Bloc[];
  readonly refus: readonly Refus[];
};

/**
 * Découpe une ligne en morceaux : `**gras**`, `` `code` ``, `[texte](url)`.
 *
 * **Un seul passage, de gauche à droite** : une implémentation par `replace`
 * successifs sur des marqueurs imbriqués produit des morceaux faux dès que deux
 * formes se touchent (`**`code`**`). Ici on avance, on ne substitue pas.
 */
export function morceauxDeLaLigne(ligne: string): readonly Morceau[] {
  const morceaux: Morceau[] = [];
  let tampon = '';

  const vider = (): void => {
    if (tampon.length > 0) {
      morceaux.push({ texte: tampon });
      tampon = '';
    }
  };

  let i = 0;
  while (i < ligne.length) {
    if (ligne.startsWith('**', i)) {
      const fin = ligne.indexOf('**', i + 2);
      if (fin !== -1) {
        vider();
        morceaux.push({ texte: ligne.slice(i + 2, fin), gras: true });
        i = fin + 2;
        continue;
      }
    }
    if (ligne[i] === '`') {
      const fin = ligne.indexOf('`', i + 1);
      if (fin !== -1) {
        vider();
        morceaux.push({ texte: ligne.slice(i + 1, fin), code: true });
        i = fin + 1;
        continue;
      }
    }
    if (ligne[i] === '[') {
      const finTexte = ligne.indexOf(']', i + 1);
      if (finTexte !== -1 && ligne[finTexte + 1] === '(') {
        const finUrl = ligne.indexOf(')', finTexte + 2);
        if (finUrl !== -1) {
          vider();
          morceaux.push({
            texte: ligne.slice(i + 1, finTexte),
            lien: ligne.slice(finTexte + 2, finUrl),
          });
          i = finUrl + 1;
          continue;
        }
      }
    }
    tampon += ligne[i];
    i += 1;
  }
  vider();
  // Une ligne vide de morceaux ne doit pas rendre un tableau vide : l'appelant
  // teste `morceaux.length`, et un bloc sans contenu n'est pas un bloc.
  return morceaux;
}

const estSeparateurDeTableau = (ligne: string): boolean =>
  /^\|[\s:|-]+\|$/.test(ligne.trim()) && ligne.includes('-');

const cellules = (ligne: string): string[] =>
  ligne
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());

/**
 * Analyse un document markdown en blocs.
 *
 * **Les paragraphes se recollent**, parce qu'un paragraphe markdown peut tenir
 * sur plusieurs lignes : les séparer donnerait un texte haché, avec une
 * respiration tous les quatre-vingts caractères.
 */
export function blocsDuMarkdown(source: string): DocumentAnalyse {
  const blocs: Bloc[] = [];
  const refus: Refus[] = [];
  const lignes = source.replace(/\r\n/g, '\n').split('\n');

  let paragraphe: string[] = [];
  let items: (readonly Morceau[])[] = [];
  let citation: string[] = [];

  const viderParagraphe = (): void => {
    if (paragraphe.length === 0) return;
    const morceaux = morceauxDeLaLigne(paragraphe.join(' ').trim());
    if (morceaux.length > 0) blocs.push({ type: 'paragraphe', morceaux });
    paragraphe = [];
  };
  const viderListe = (): void => {
    if (items.length === 0) return;
    blocs.push({ type: 'liste', items });
    items = [];
  };
  const viderCitation = (): void => {
    if (citation.length === 0) return;
    const morceaux = morceauxDeLaLigne(citation.join(' ').trim());
    if (morceaux.length > 0) blocs.push({ type: 'citation', morceaux });
    citation = [];
  };
  const viderTout = (): void => {
    viderParagraphe();
    viderListe();
    viderCitation();
  };

  for (let n = 0; n < lignes.length; n += 1) {
    const brute = lignes[n];
    const ligne = brute.trimEnd();

    if (ligne.trim().length === 0) {
      viderTout();
      continue;
    }

    // ── Ce qu'on REFUSE, nommément ─────────────────────────────────────────
    if (/^!\[/.test(ligne.trim())) {
      viderTout();
      refus.push({ ligne: n + 1, contenu: ligne.trim(), motif: 'IMAGE' });
      continue;
    }
    if (ligne.trim().startsWith('```')) {
      viderTout();
      refus.push({ ligne: n + 1, contenu: ligne.trim(), motif: 'BLOC_DE_CODE' });
      continue;
    }

    // ── Titres ─────────────────────────────────────────────────────────────
    const titre = /^(#{1,6})\s+(.*)$/.exec(ligne);
    if (titre !== null) {
      viderTout();
      const niveau = titre[1].length;
      // h1 est le titre de l'écran, servi par la page : un document qui en
      // porterait un ferait DEUX titres. h4+ n'existe pas dans ces documents.
      if (niveau === 2 || niveau === 3) {
        blocs.push({ type: 'titre', niveau, morceaux: morceauxDeLaLigne(titre[2]) });
      } else {
        refus.push({ ligne: n + 1, contenu: ligne, motif: `TITRE_H${niveau}` });
      }
      continue;
    }

    // ── Séparateur horizontal : il ne porte rien, on l'ignore SANS refus ───
    if (/^(-{3,}|\*{3,})$/.test(ligne.trim())) {
      viderTout();
      continue;
    }

    // ── Tableau ────────────────────────────────────────────────────────────
    if (ligne.trim().startsWith('|')) {
      viderParagraphe();
      viderListe();
      viderCitation();
      const entete = cellules(ligne);
      if (entete.length !== 2) {
        refus.push({
          ligne: n + 1,
          contenu: ligne.trim(),
          motif: `TABLEAU_${entete.length}_COLONNES`,
        });
        continue;
      }
      if (n + 1 >= lignes.length || !estSeparateurDeTableau(lignes[n + 1])) {
        refus.push({ ligne: n + 1, contenu: ligne.trim(), motif: 'TABLEAU_SANS_SEPARATEUR' });
        continue;
      }
      const corps: [string, string][] = [];
      let m = n + 2;
      while (m < lignes.length && lignes[m].trim().startsWith('|')) {
        const c = cellules(lignes[m]);
        if (c.length === 2) corps.push([c[0], c[1]]);
        else refus.push({ ligne: m + 1, contenu: lignes[m].trim(), motif: 'LIGNE_IRREGULIERE' });
        m += 1;
      }
      blocs.push({ type: 'definitions', entete: [entete[0], entete[1]], lignes: corps });
      n = m - 1;
      continue;
    }

    // ── Citation ───────────────────────────────────────────────────────────
    if (ligne.trim().startsWith('>')) {
      viderParagraphe();
      viderListe();
      citation.push(ligne.trim().replace(/^>\s?/, ''));
      continue;
    }

    // ── Liste à puces ──────────────────────────────────────────────────────
    const puce = /^\s*[-*]\s+(.*)$/.exec(ligne);
    if (puce !== null) {
      viderParagraphe();
      viderCitation();
      items.push(morceauxDeLaLigne(puce[1]));
      continue;
    }

    // ── Liste numérotée : traitée comme une liste à puces ──────────────────
    // Le numéro est porté par le texte plutôt que par la forme : une liste
    // numérotée native demanderait un compteur, et ces documents n'en ont
    // aucune (mesuré). Le refus serait plus honnête qu'un rendu approximatif.
    const numerotee = /^\s*(\d+)\.\s+(.*)$/.exec(ligne);
    if (numerotee !== null) {
      viderParagraphe();
      viderCitation();
      refus.push({ ligne: n + 1, contenu: ligne.trim(), motif: 'LISTE_NUMEROTEE' });
      continue;
    }

    // ── Paragraphe ─────────────────────────────────────────────────────────
    viderListe();
    viderCitation();
    paragraphe.push(ligne.trim());
  }

  viderTout();
  return { blocs, refus };
}

/** Le texte nu d'une suite de morceaux — pour un nom accessible ou une fiche. */
export function texteNu(morceaux: readonly Morceau[]): string {
  return morceaux.map((m) => m.texte).join('');
}
