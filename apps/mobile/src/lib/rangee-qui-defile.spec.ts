/**
 * rangee-qui-defile.spec.ts — une rangée qui défile va de bord à bord (D206)
 * ===========================================================================
 * **LE SIGNALEMENT PORTAIT SUR UNE RANGÉE. LE RECENSEMENT EN A TROUVÉ TROIS.**
 *
 * Retour de recette : la pastille de réponse rapide « déborde » dans la
 * conversation. Mesuré sur la capture du 05/12 (iPhone 402 pt de large) : la
 * fenêtre du défilement s'arrête à **377,3 pt**, la pastille est tranchée en
 * plein mot et **24 pt de blanc** la suivent. La cause n'est pas la pastille,
 * c'est le conteneur : `saisieBloc` porte la gouttière de 24 pt, donc le
 * `ScrollView` horizontal posé dedans la reçoit comme FENÊTRE.
 *
 * `grep -c horizontal` sur `src/app` et `src/components` : **six** rangées.
 * Trois portaient un `paddingRight` orphelin — la gouttière d'une rangée
 * pleine largeur, écrite pendant que le conteneur, lui, coupait encore. *Une
 * incohérence de charte ne se lit pas, elle se COMPTE* (D105), et quand
 * l'utilisateur en montre une, on compte les autres.
 *
 * **ET LA BONNE FORME ÉTAIT DÉJÀ DANS LE DÉPÔT**, deux cents lignes au-dessus
 * de la feuille de filtres : la bande d'onglets de l'accueil fait exactement
 * cela, avec un motif écrit. *Une source de vérité qu'on n'importe pas est un
 * commentaire* (D110) — d'où `rangeeQuiDefile`, qui rend les DEUX moitiés
 * ensemble : séparées, l'une se recopie sans l'autre, ce qui s'était produit
 * trois fois.
 *
 * ── CE QUE LA FICHE TIENT, ET CE QU'ELLE NE TIENT PAS ───────────────────────
 * Elle ne mesure aucun pixel : le harnais d'A223 ne rend rien. Elle tient
 * l'ARITHMÉTIQUE (la marge annule exactement le rembourrage) et le
 * RECENSEMENT — quelle rangée est couverte, quelle rangée est une exception
 * NOMMÉE. Une exception sans raison est une omission déguisée ; une exception
 * qui désigne un fichier disparu est un mensonge qui survit à son objet
 * (A224 lot 5).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

import { GOUTTIERE, rangeeQuiDefile } from './gabarit-de-page';

const RACINE = resolve(__dirname, '..');
const DOSSIERS = [join(RACINE, 'app'), join(RACINE, 'components')];

/**
 * Les rangées qui défilent SANS passer par le gabarit, et pourquoi.
 * La raison est obligatoire et doit dépasser vingt caractères.
 */
const EXCEPTIONS: ReadonlyArray<{ fichier: string; raison: string }> = [
  {
    fichier: 'app/welcome.tsx',
    raison:
      "Un pager plein écran : chaque volet porte sa propre gouttière, le conteneur n'en a aucune à annuler.",
  },
  {
    fichier: 'app/(tabs)/index.tsx',
    raison:
      "Débord à GAUCHE seulement, et c'est écrit : à droite les pastilles passeraient SOUS le bouton Filtres (capture du 11/10).",
  },
];

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((entree) => {
    const complet = join(dossier, entree);
    if (statSync(complet).isDirectory()) return fichiers(complet);
    return complet.endsWith('.tsx') ? [complet] : [];
  });
}

const lire = (chemin: string) => readFileSync(chemin, 'utf8');

/** Les fichiers portant au moins un `ScrollView` horizontal. */
function rangeesQuiDefilent(): ReadonlyArray<{ fichier: string; source: string; combien: number }> {
  return DOSSIERS.flatMap(fichiers)
    .map((complet) => {
      const source = lire(complet);
      const combien = (source.match(/<ScrollView[^>]*?\bhorizontal\b/gs) ?? []).length;
      return { fichier: relative(RACINE, complet), source, combien };
    })
    .filter(({ combien }) => combien > 0);
}

describe('rangeeQuiDefile — les deux moitiés, ensemble', () => {
  it('rend la gouttière au contenu exactement ce que la marge lui prend', () => {
    const { conteneur, contenu } = rangeeQuiDefile();
    expect(conteneur.marginHorizontal).toBe(-contenu.paddingHorizontal);
  });

  it('vaut la gouttière de page par défaut — la première pastille ne bouge pas', () => {
    expect(rangeeQuiDefile().contenu.paddingHorizontal).toBe(GOUTTIERE);
  });

  it('accepte une autre gouttière, et garde la symétrie', () => {
    const { conteneur, contenu } = rangeeQuiDefile(12);
    expect(conteneur.marginHorizontal).toBe(-12);
    expect(contenu.paddingHorizontal).toBe(12);
  });

  it("ne renvoie JAMAIS une marge positive : ce serait une gouttière de plus, pas un débord", () => {
    for (const g of [0, 8, 24, 40]) {
      expect(rangeeQuiDefile(g).conteneur.marginHorizontal).toBeLessThanOrEqual(0);
    }
  });
});

describe('le recensement des rangées qui défilent', () => {
  const trouvees = rangeesQuiDefilent();

  it('a bien trouvé des rangées — un balayage qui ne balaie rien est vert pour la pire raison', () => {
    expect(trouvees.length).toBeGreaterThanOrEqual(4);
  });

  it.each(trouvees.map(({ fichier }) => fichier))(
    '%s : passe par le gabarit, ou figure dans les exceptions',
    (fichier) => {
      const { source } = trouvees.find((r) => r.fichier === fichier)!;
      const exception = EXCEPTIONS.find((e) => e.fichier === fichier);
      if (exception !== undefined) {
        expect(exception.raison.length).toBeGreaterThan(20);
        return;
      }
      expect(source).toContain('rangeeQuiDefile');
    }
  );

  it('aucune exception ne désigne un fichier disparu', () => {
    const connus = new Set(DOSSIERS.flatMap(fichiers).map((c) => relative(RACINE, c)));
    for (const { fichier } of EXCEPTIONS) expect(connus.has(fichier)).toBe(true);
  });

  it("plus aucune rangée couverte ne garde un `paddingRight` orphelin", () => {
    for (const { fichier, source } of trouvees) {
      if (EXCEPTIONS.some((e) => e.fichier === fichier)) continue;
      // La gouttière d'une rangée pleine largeur est SYMÉTRIQUE : un
      // rembourrage à droite seul est la signature du défaut de D206.
      const styles = source.slice(source.indexOf('StyleSheet.create('));
      expect(styles).not.toMatch(/gap: Spacing\.two, paddingRight: Spacing\.four/);
    }
  });
});
