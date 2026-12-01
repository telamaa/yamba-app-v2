/**
 * activite-filtree.spec.ts — ce que D150 doit tenir dans les trois écrans
 * =======================================================================
 * La frontière d'A223 tient : rien n'est rendu ici. La fiche lit les sources et
 * épingle ce qu'aucun outil ne voit — y compris **une absence**, ce qui est le
 * cas le plus fragile : un code qui n'existe pas ne casse aucun test, et rien
 * n'empêche quelqu'un de l'ajouter en croyant finir le travail.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const RACINE = resolve(__dirname, '..');
const lire = (chemin: string) => readFileSync(resolve(RACINE, chemin), 'utf8');
const sansCommentaires = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');

/** Les trois listes d'Activité, et le nom de leur collection dans le groupe. */
const ECRANS = [
  { nom: 'envois', chemin: 'app/shipments/mine.tsx', collection: 'envois' },
  { nom: 'trajets', chemin: 'app/trips/mine.tsx', collection: 'trajets' },
  { nom: 'demandes', chemin: 'app/deals/mine.tsx', collection: 'demandes' },
] as const;

describe('les trois listes portent le filtre du système', () => {
  it.each(ECRANS.map((e) => [e.nom, e.chemin]))('%s branche `FiltreDeSections`', (_nom, chemin) => {
    const code = sansCommentaires(lire(chemin as string));
    expect(code).toContain('FiltreDeSections');
    expect(code).toContain('segmentDOuverture');
  });

  it.each(ECRANS.map((e) => [e.nom, e.chemin]))(
    '%s ne décide RIEN lui-même : la règle vient du module pur',
    (_nom, chemin) => {
      const code = sansCommentaires(lire(chemin as string));
      // *Une source de vérité qu'on n'importe pas est un commentaire* (D110).
      // Le seuil du compteur et le choix du segment n'ont qu'un domicile.
      expect(code).toContain("from '@/lib/segment-d-ouverture'");
      expect(code).not.toMatch(/compte\s*>\s*0/);
    }
  );

  it.each(ECRANS.map((e) => [e.nom, e.chemin]))(
    '%s passe par le dictionnaire pour écrire un compteur',
    (_nom, chemin) => {
      const code = sansCommentaires(lire(chemin as string));
      // D108 — un nombre affiché s'écrit dans la langue de celui qui le lit.
      // Un `(${n})` concaténé dans l'écran contournerait ICU.
      expect(code).toContain('sectionWithCount');
      expect(code).not.toMatch(/\(\$\{\w*[Cc]ompte\w*\}\)/);
    }
  );
});

describe('AUCUN sélecteur de tri n’existe, et c’est une décision (D150 1A)', () => {
  // **CETTE FICHE GARDE UNE ABSENCE**, le plus fragile des gardes : D133 2B a
  // mesuré que l'ordre existe, qu'il est décidé et qu'il est écrit, et que le
  // symptôme rapporté (« pas moyen de trier ») était une hiérarchie invisible —
  // corrigée depuis. *Poser un sélecteur d'ordre au-dessus d'un ordre juste,
  // c'est livrer un remède contre un défaut qui n'existe plus.* Sans cette
  // fiche, quelqu'un relira C4 dans six mois et « finira » le travail.
  it.each(ECRANS.map((e) => [e.nom, e.chemin]))('%s ne trie pas à la demande', (_nom, chemin) => {
    const code = sansCommentaires(lire(chemin as string));
    for (const interdit of ['sortBy', 'setTri', 'ordreChoisi', 'TRIS', 'sortOrder']) {
      expect(code).not.toContain(interdit);
    }
  });

  it('et les écrans n’inventent pas un second ordre après le serveur', () => {
    // Un `.sort(` dans l'écran recoudrait un ordre par-dessus celui du serveur,
    // qui est documenté dans les trois modules de regroupement.
    for (const { chemin } of ECRANS) {
      expect(sansCommentaires(lire(chemin))).not.toMatch(/\.sort\(/);
    }
  });
});

describe('les rangées vivent dans un bloc groupé, pas dans des cartes', () => {
  it.each(ECRANS.map((e) => [e.nom, e.chemin]))('%s monte un bloc', (_nom, chemin) => {
    const code = sansCommentaires(lire(chemin as string));
    expect(code).toContain('<BlocDeReglages');
    // `retrait={0}` : pas de carré d'icône en tête de rangée, donc le séparateur
    // part du bord du contenu. Le défaut du gabarit le ferait flotter.
    expect(code).toContain('retrait={0}');
  });

  it.each(ECRANS.map((e) => [e.nom, e.chemin]))(
    '%s ne redessine plus un cadre autour de chaque ligne',
    (_nom, chemin) => {
      const code = sansCommentaires(lire(chemin as string));
      // Deux cadres imbriqués : celui du bloc et celui de la carte. Le second
      // part, et la fiche interdit son retour par copier-coller.
      expect(code).not.toMatch(/borderRadius:\s*16/);
      expect(code).not.toMatch(/carte:\s*\{\s*borderWidth:\s*1/);
    }
  );

  it('le liseré d’URGENCE des demandes, lui, est RESTÉ', () => {
    // *Changer un conteneur ne doit pas supprimer un signal au passage.* La
    // bordure générique part ; celle qui dit « cette demande meurt bientôt »
    // reste, et elle est la seule que ce fichier garde.
    const code = lire('app/deals/mine.tsx');
    expect(code).toContain('borderLeftColor: Brand.mango');
    expect(code).toContain("urgence === 'bientot'");
  });
});

describe('une section vide se DIT, elle ne se rend pas vide', () => {
  // *Un écran vide qu'on a provoqué soi-même se lit comme une panne* —
  // l'objection écrite dans l'en-tête de `trips/mine.tsx` avant D150, et elle
  // était juste. Un bloc sans rangée se lirait comme un défaut de chargement.
  it.each(ECRANS.map((e) => [e.nom, e.chemin]))('%s a sa phrase d’état vide', (_nom, chemin) => {
    expect(sansCommentaires(lire(chemin as string))).toContain('sectionEmpty');
  });

  it.each(['fr', 'en'])('%s : les trois dictionnaires portent les trois clés', (langue) => {
    for (const domaine of ['myShipments', 'myTrips', 'myDeals']) {
      const dico = JSON.parse(
        readFileSync(resolve(RACINE, `../messages/${langue}/${domaine}.json`), 'utf8')
      ) as Record<string, unknown>;
      for (const cle of ['filterLabel', 'sectionWithCount', 'sectionEmpty']) {
        expect(typeof dico[cle]).toBe('string');
      }
      // Le compteur passe par ICU avec un `number`, pas par une interpolation nue.
      expect(dico.sectionWithCount).toContain('{count, number}');
    }
  });
});

describe('le `status` du serveur reste délibérément inutilisé, et c’est écrit', () => {
  it('aucune des trois couches d’API n’émet de statut', () => {
    // D150 1D — `GET /trips/my` l'accepte, le client ne l'émet pas : les données
    // sont déjà toutes en main (aucune pagination), donc un aller-retour par
    // changement de segment serait plus lent sans rien apprendre. *Après six
    // lots où un champ servi mourait avant l'écran, un NON-usage se dit* (D137).
    for (const couche of ['lib/api/my-trips.api.ts', 'lib/api/shipment.api.ts', 'lib/api/my-deals.api.ts']) {
      expect(sansCommentaires(lire(couche))).not.toMatch(/['"`]status['"`]\s*,/);
    }
  });

  it('et le registre porte la raison, pas seulement le code', () => {
    const registre = readFileSync(
      resolve(RACINE, '../../../context/YAMBA-REGISTRE-DECISIONS-ROADMAP-v1.3.md'),
      'utf8'
    );
    expect(registre).toContain('**D150**');
    expect(registre).toContain('AUCUN TRI N');
  });
});
