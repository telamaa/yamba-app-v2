/**
 * markdown.spec.ts — l'analyseur des documents légaux (D179 lot 3b)
 * ==================================================================
 * **CE QUE CES FICHES GARDENT, et la troisième est la plus importante :**
 *
 * ① le comportement de l'analyseur sur chaque construction ;
 * ② qu'il **REFUSE** ce qu'il ne couvre pas, au lieu de l'avaler — *un
 *    analyseur qui ignore ce qu'il ne comprend pas fait disparaître du texte
 *    juridique en silence* ;
 * ③ que les **quatre documents réels** ne produisent AUCUN refus. C'est le
 *    recensement promis par D179 : la grammaire couverte est celle qu'ils
 *    emploient, et le jour où un juriste ajoute un tableau à trois colonnes, la
 *    CI le dit au lieu de laisser un trou dans la page.
 *
 * **Elle vit dans le harnais du MOBILE et éprouve un paquet partagé**, comme les
 * fiches qui confrontent les constantes recopiées au contrat Zod (A223) : le
 * harnais ne balaye que `apps/mobile`, et la logique étant partagée, sa fiche
 * n'a pas à être dupliquée côté site.
 */
import { DOCUMENTS_LEGAUX } from '@packages/legal/documents';
import {
  blocsDuMarkdown,
  morceauxDeLaLigne,
  texteNu,
  type Bloc,
} from '@packages/legal/markdown';

/**
 * **On NARROWS par le type, on ne CASTE pas** — et c'est `tsc` qui l'a imposé
 * (TS2352 : « neither type sufficiently overlaps »). Un `as` dans une fiche est
 * une fiche qui peut mentir : elle passerait sur un bloc de la mauvaise sorte.
 */
const morceauxDe = (b: Bloc): readonly { texte: string; lien?: string }[] =>
  b.type === 'paragraphe' || b.type === 'titre' || b.type === 'citation' ? b.morceaux : [];
const itemsDe = (b: Bloc): readonly (readonly { texte: string }[])[] =>
  b.type === 'liste' ? b.items : [];
const lignesDe = (b: Bloc): readonly (readonly [string, string])[] =>
  b.type === 'definitions' ? b.lignes : [];

describe('① les morceaux d’une ligne', () => {
  it('le gras, le code et le lien sont reconnus', () => {
    const m = morceauxDeLaLigne('Un **gras**, du `code` et un [lien](https://y.app).');
    expect(m.filter((x) => x.gras === true).map((x) => x.texte)).toEqual(['gras']);
    expect(m.filter((x) => x.code === true).map((x) => x.texte)).toEqual(['code']);
    expect(m.filter((x) => x.lien !== undefined)).toEqual([
      { texte: 'lien', lien: 'https://y.app' },
    ]);
  });

  it('le texte nu reconstitue la ligne entière, sans perdre un caractère', () => {
    /**
     * **C'est la fiche qui compte.** Un analyseur de texte juridique n'a pas le
     * droit de perdre un mot : on compare donc la concaténation des morceaux à
     * la ligne d'origine, débarrassée de ses seuls marqueurs.
     */
    const ligne = 'Yamba **ne vend pas** tes données à des tiers, jamais.';
    expect(texteNu(morceauxDeLaLigne(ligne))).toBe(
      'Yamba ne vend pas tes données à des tiers, jamais.'
    );
  });

  it('un marqueur NON fermé reste du texte, il ne mange pas la fin de la ligne', () => {
    // `**` ouvert sans fermeture : le premier jet d'un tel analyseur avale tout
    // ce qui suit. Ici il n'avale rien.
    expect(texteNu(morceauxDeLaLigne('Un **gras non fermé ici'))).toBe('Un **gras non fermé ici');
  });

  it('deux formes qui se touchent ne se mélangent pas', () => {
    const m = morceauxDeLaLigne('**gras**`code`');
    expect(m).toEqual([
      { texte: 'gras', gras: true },
      { texte: 'code', code: true },
    ]);
  });
});

describe('② les blocs', () => {
  it('un titre h2 et un h3 sont distingués', () => {
    const { blocs } = blocsDuMarkdown('## Deux\n\n### Trois\n');
    expect(blocs).toHaveLength(2);
    expect(blocs[0]).toMatchObject({ type: 'titre', niveau: 2 });
    expect(blocs[1]).toMatchObject({ type: 'titre', niveau: 3 });
  });

  it('un paragraphe sur plusieurs lignes se RECOLLE', () => {
    /**
     * Un paragraphe markdown peut tenir sur plusieurs lignes. Les séparer
     * donnerait un texte haché, avec une respiration tous les quatre-vingts
     * caractères — ce qui se lit comme un défaut de mise en page.
     */
    const { blocs } = blocsDuMarkdown('Une phrase\nqui continue ici.\n');
    expect(blocs).toHaveLength(1);
    expect(texteNu(morceauxDe(blocs[0]))).toBe('Une phrase qui continue ici.');
  });

  it('une liste à puces devient UN bloc avec ses items', () => {
    const { blocs } = blocsDuMarkdown('- un\n- deux\n- trois\n');
    expect(blocs).toHaveLength(1);
    expect(blocs[0]).toMatchObject({ type: 'liste' });
    expect(itemsDe(blocs[0])).toHaveLength(3);
  });

  it('une citation sur deux lignes devient un seul bloc', () => {
    const { blocs } = blocsDuMarkdown('> Avertissement\n> et sa suite.\n');
    expect(blocs).toHaveLength(1);
    expect(blocs[0]).toMatchObject({ type: 'citation' });
  });

  it('un tableau à DEUX colonnes devient des définitions', () => {
    /**
     * Sur un téléphone, deux colonnes de texte n'ont pas la largeur, et un
     * tableau qui défile horizontalement est illisible. Une paire
     * « étiquette → valeur » dit exactement la même chose.
     */
    const { blocs, refus } = blocsDuMarkdown(
      '| Données | Durée |\n|---|---|\n| Compte actif | Tant que le compte existe |\n| Logs | 1 an |\n'
    );
    expect(refus).toEqual([]);
    expect(blocs).toHaveLength(1);
    expect(blocs[0]).toEqual({
      type: 'definitions',
      entete: ['Données', 'Durée'],
      lignes: [
        ['Compte actif', 'Tant que le compte existe'],
        ['Logs', '1 an'],
      ],
    });
  });

  it('un séparateur horizontal est ignoré SANS refus : il ne porte rien', () => {
    const { blocs, refus } = blocsDuMarkdown('Un texte.\n\n---\n\nUn autre.\n');
    expect(refus).toEqual([]);
    expect(blocs.filter((b) => b.type === 'paragraphe')).toHaveLength(2);
  });

  it('un titre suit un paragraphe sans le couper en deux', () => {
    const { blocs } = blocsDuMarkdown('Un texte.\n## Un titre\nUn autre texte.\n');
    expect(blocs.map((b) => b.type)).toEqual(['paragraphe', 'titre', 'paragraphe']);
  });
});

describe('③ ce qui n’est pas couvert est REFUSÉ, jamais avalé', () => {
  it('une image est signalée avec sa ligne et son motif', () => {
    const { refus } = blocsDuMarkdown('Un texte.\n\n![schéma](a.png)\n');
    expect(refus).toEqual([{ ligne: 3, contenu: '![schéma](a.png)', motif: 'IMAGE' }]);
  });

  it('un bloc de code est signalé', () => {
    const { refus } = blocsDuMarkdown('```\nconst a = 1;\n```\n');
    expect(refus.map((r) => r.motif)).toContain('BLOC_DE_CODE');
  });

  it('un tableau à TROIS colonnes est signalé, avec son nombre de colonnes', () => {
    const { refus } = blocsDuMarkdown('| a | b | c |\n|---|---|---|\n| 1 | 2 | 3 |\n');
    expect(refus[0]?.motif).toBe('TABLEAU_3_COLONNES');
  });

  it('une liste NUMÉROTÉE est signalée, parce qu’aucun document n’en a', () => {
    /**
     * *Le refus est plus honnête qu'un rendu approximatif* : une liste
     * numérotée rendue en puces perdrait la numérotation, et un document
     * juridique numérote pour pouvoir CITER un point.
     */
    const { refus } = blocsDuMarkdown('1. premier\n2. second\n');
    expect(refus.map((r) => r.motif)).toEqual(['LISTE_NUMEROTEE', 'LISTE_NUMEROTEE']);
  });

  it('un titre h1 est signalé : le titre de l’écran est servi par la page', () => {
    const { refus } = blocsDuMarkdown('# Un titre de page\n');
    expect(refus[0]?.motif).toBe('TITRE_H1');
  });
});

describe('④ les QUATRE documents réels ne produisent aucun refus', () => {
  /**
   * **Le recensement promis par D179.** La grammaire couverte est celle que ces
   * documents emploient ; le jour où un juriste ajoute une image ou un tableau à
   * trois colonnes, cette fiche rougit — plutôt que de laisser un trou dans la
   * page du téléphone.
   */
  const CLES = ['terms_fr', 'terms_en', 'privacy_fr', 'privacy_en'] as const;

  it('les quatre existent et ne sont pas vides', () => {
    for (const cle of CLES) {
      expect(typeof DOCUMENTS_LEGAUX[cle]).toBe('string');
      expect(DOCUMENTS_LEGAUX[cle].length).toBeGreaterThan(2_000);
    }
  });

  it('aucun refus, sur aucun des quatre', () => {
    for (const cle of CLES) {
      const { refus } = blocsDuMarkdown(DOCUMENTS_LEGAUX[cle]);
      expect(refus).toEqual([]);
    }
  });

  it('et chacun produit une structure PLAUSIBLE — un analyseur qui rend peu est suspect', () => {
    /**
     * Une fiche qui vérifie seulement « aucun refus » serait verte sur un
     * analyseur qui ne rendrait RIEN. On exige donc un plancher : des titres,
     * des paragraphes et des listes, en nombre.
     */
    for (const cle of CLES) {
      const { blocs } = blocsDuMarkdown(DOCUMENTS_LEGAUX[cle]);
      expect(blocs.filter((b) => b.type === 'titre').length).toBeGreaterThanOrEqual(10);
      expect(blocs.filter((b) => b.type === 'paragraphe').length).toBeGreaterThanOrEqual(5);
      expect(blocs.filter((b) => b.type === 'liste').length).toBeGreaterThanOrEqual(5);
      expect(blocs.filter((b) => b.type === 'citation').length).toBeGreaterThanOrEqual(1);
    }
  });

  it('le tableau de conservation des données est devenu des définitions', () => {
    const { blocs } = blocsDuMarkdown(DOCUMENTS_LEGAUX.privacy_fr);
    const definitions = blocs.filter((b) => b.type === 'definitions');
    expect(definitions).toHaveLength(1);
    expect(lignesDe(definitions[0]).length).toBeGreaterThanOrEqual(5);
  });

  it('aucun caractère du document n’est perdu par l’analyse', () => {
    /**
     * **La fiche la plus importante du fichier.** On recompose le texte nu de
     * tous les blocs et on vérifie qu'il contient chaque MOT du document (hors
     * marqueurs). Un analyseur peut passer toutes les fiches ci-dessus et
     * perdre un paragraphe sur un enchaînement particulier ; celle-ci ne le
     * laisse pas passer.
     */
    for (const cle of CLES) {
      const { blocs } = blocsDuMarkdown(DOCUMENTS_LEGAUX[cle]);
      /**
       * **Les URL comptent dans le rendu, et c'est ce qui a trouvé un défaut.**
       * Le premier jet ne concaténait que le TEXTE des morceaux : l'URL du seul
       * lien des quatre documents (la CNIL) manquait, et pour une bonne raison —
       * le composant colorait le lien **sans l'ouvrir**. La fiche a donc nommé le
       * défaut A205 commis dans le composant même qui le corrige.
       */
      const morceauxDeBloc = (b: (typeof blocs)[number]): string => {
        if (b.type === 'liste')
          return b.items
            .map((item) => item.map((m) => `${m.texte} ${m.lien ?? ''}`).join(' '))
            .join(' ');
        if (b.type === 'definitions') return [...b.entete, ...b.lignes.flat()].join(' ');
        return b.morceaux.map((m) => `${m.texte} ${m.lien ?? ''}`).join(' ');
      };
      const rendu = blocs.map(morceauxDeBloc).join(' ');
      const motsDuSource = DOCUMENTS_LEGAUX[cle]
        .replace(/[|#>*`\-[\]()]/g, ' ')
        .split(/\s+/)
        .filter((m) => m.length > 4);
      const manquants = motsDuSource.filter((m) => !rendu.includes(m));
      expect(manquants).toEqual([]);
    }
  });
});
