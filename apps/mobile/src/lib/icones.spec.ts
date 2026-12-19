/**
 * icones.spec.ts — le mappage est TOTAL, et personne ne nomme un glyphe.
 * =======================================================================
 * Cette fiche compte à la place de l'œil. Le défaut qu'elle garde ne casse rien et ne
 * se voit que sur l'autre système — c'est l'incident du 09/11/2026, où Android
 * affichait le mot « Afficher » à la place de l'œil du mot de passe.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { CATALOGUE_DICONES, nomsDIcones, TAILLES_DICONE, type NomDIcone } from './icones';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const SRC = resolve(__dirname, '..');

/**
 * Les doublons Material ADMIS, avec leur raison. La raison est obligatoire et vérifiée :
 * *une exception sans raison est une omission déguisée* (A224 lot 5). Et un couple qui
 * cesse d'être un doublon fait ROUGIR la fiche — sans quoi l'exception survivrait à son
 * objet et deviendrait un mensonge tranquille.
 */
const DOUBLONS_MATERIAL_ADMIS: Record<string, { noms: NomDIcone[]; raison: string }> = {
  'verified-user': {
    noms: ['bouclier', 'bouclier-plein'],
    raison:
      'Material Symbols ne publie pas de variante contour pour ce glyphe : le même dessin sert les deux, la nuance plein/contour restant une distinction propre a Apple.',
  },
};

/**
 * Le code d'un fichier, **commentaires dépouillés**.
 *
 * Le premier jet de cette fiche cherchait la chaîne `@expo/vector-icons` dans le texte
 * brut — et le compteur a grossi dès qu'un COMMENTAIRE de `barre-native.ts` a cité le
 * paquet pour expliquer qu'il ne faut pas le confondre avec les Material Symbols
 * d'`expo-router`. **Sixième fois ce mois-ci qu'un balayage vise une ORTHOGRAPHE au
 * lieu d'un USAGE** (D110 l'avait écrit, A224 lot 5 l'avait trouvé dans son propre
 * détecteur). On dépouille, et on cherche un `import`, pas une mention.
 */
function codeSansCommentaires(chemin: string): string {
  return sansCommentaires(readFileSync(chemin, 'utf8'));
}

/** Tous les fichiers de `src`, sauf les fiches elles-mêmes. */
function fichiersDeSrc(): string[] {
  const vus: string[] = [];
  (function descendre(dossier: string) {
    for (const entree of readdirSync(dossier)) {
      const chemin = join(dossier, entree);
      if (statSync(chemin).isDirectory()) descendre(chemin);
      else if (/\.tsx?$/.test(entree) && !entree.endsWith('.spec.ts')) vus.push(chemin);
    }
  })(SRC);
  return vus;
}

describe('le catalogue', () => {
  it('nomme au moins les quarante usages relevés dans le dépôt', () => {
    expect(nomsDIcones().length).toBeGreaterThanOrEqual(40);
  });

  it.each(nomsDIcones())('« %s » a ses trois glyphes, non vides et sans espace parasite', (nom) => {
    const e = CATALOGUE_DICONES[nom];
    for (const valeur of [e.sf, e.material, e.ionicon]) {
      expect(typeof valeur).toBe('string');
      expect(valeur.trim()).toBe(valeur);
      expect(valeur.length).toBeGreaterThan(0);
    }
  });

  it('parle bien les deux vocabulaires — Apple sépare par des points, Google par des tirets', () => {
    for (const nom of nomsDIcones()) {
      const { sf, material } = CATALOGUE_DICONES[nom];
      expect(sf).toMatch(/^[a-z0-9.]+$/);
      expect(material).toMatch(/^[a-z0-9-]+$/);
    }
  });

  it('ne sert jamais deux fois le même SF Symbol — un doublon y serait une erreur de copie', () => {
    const vus = new Map<string, NomDIcone[]>();
    for (const nom of nomsDIcones()) {
      const sf = CATALOGUE_DICONES[nom].sf;
      vus.set(sf, [...(vus.get(sf) ?? []), nom]);
    }
    expect([...vus.entries()].filter(([, noms]) => noms.length > 1)).toEqual([]);
  });

  it('ne tolère un doublon Material que NOMMÉ, et avec une raison qui tient debout', () => {
    const doublons = new Map<string, NomDIcone[]>();
    for (const nom of nomsDIcones()) {
      const m = CATALOGUE_DICONES[nom].material;
      doublons.set(m, [...(doublons.get(m) ?? []), nom]);
    }
    const constates = [...doublons.entries()].filter(([, noms]) => noms.length > 1);

    for (const [glyphe, noms] of constates) {
      const admis = DOUBLONS_MATERIAL_ADMIS[glyphe];
      expect(admis).toBeDefined();
      expect(admis.noms.sort()).toEqual(noms.sort());
      expect(admis.raison.length).toBeGreaterThan(20);
    }

    // …et l'inverse : une exception qui ne correspond plus à rien est un reste.
    for (const glyphe of Object.keys(DOUBLONS_MATERIAL_ADMIS)) {
      expect(constates.map(([g]) => g)).toContain(glyphe);
    }
  });
});

describe('les trois rendus', () => {
  const chemin = (f: string) => resolve(SRC, 'components/ui', f);
  const generique = readFileSync(chemin('icone.tsx'), 'utf8');
  const ios = readFileSync(chemin('icone.ios.tsx'), 'utf8');
  const android = readFileSync(chemin('icone.android.tsx'), 'utf8');

  it('existent tous les trois — un jumeau Apple seul serait refusé par Metro ET par la règle', () => {
    for (const source of [generique, ios, android]) expect(source.length).toBeGreaterThan(200);
  });

  it('exposent la MÊME signature, lue dans le fichier et jamais importée (A223)', () => {
    for (const source of [generique, ios, android]) {
      expect(source).toMatch(/export function Icone\(\{ nom, taille = 'moyenne', couleur, nomAccessible \}/);
    }
  });

  it('traitent l’accessibilité de la même façon : sans nom, l’icône est DÉCORATIVE', () => {
    for (const source of [generique, ios, android]) {
      expect(source).toContain('const decorative = nomAccessible === undefined;');
      expect(source).toContain("importantForAccessibility={decorative ? 'no-hide-descendants' : 'yes'}");
    }
  });

  it('puisent chacun dans la colonne qui est la sienne', () => {
    expect(ios).toContain('CATALOGUE_DICONES[nom].sf');
    expect(android).toContain('CATALOGUE_DICONES[nom].material');
    expect(generique).toContain('CATALOGUE_DICONES[nom].ionicon');
  });

  it('n’inventent aucune taille — les trois lisent le même barème', () => {
    for (const source of [generique, ios, android]) {
      expect(source).toContain('TAILLES_DICONE[taille]');
      expect(source).not.toMatch(/size=\{\d+\}/);
    }
  });
});

describe('les modules Apple-seuls', () => {
  it('`expo-symbols` n’est importé QUE depuis un fichier `.ios.tsx`', () => {
    const coupables = fichiersDeSrc().filter(
      (f) => /from 'expo-symbols'/.test(codeSansCommentaires(f)) && !/\.ios\.tsx?$/.test(f),
    );
    expect(coupables).toEqual([]);
  });
});

describe('la dette de migration', () => {
  /**
   * **MESURÉ le 01/12/2026 : 60 fichiers** nomment un glyphe en direct. Ce nombre est un
   * PLAFOND qui ne peut que DESCENDRE — l'inverse exact du piège de D142 : *un plancher
   * doit monter avec le travail, un reste doit fondre*. S'il remonte, c'est qu'un écran
   * neuf a nommé un glyphe au lieu de dire ce qu'il voulait dire.
   *
   * La couche `components/ui/icone*` est exclue du compte, et c'est la seule exclusion :
   * elle n'est pas la dette, elle en est la SORTIE. Trois fichiers y ont le droit de
   * connaître les vocabulaires d'Apple et de Google — personne d'autre.
   *
   * Le premier jet de cette fiche disait 59, repris d'un `grep` antérieur au lot et non
   * remesuré ; la fiche a rougi sur le bon chiffre. *Un compte se mesure.*
   */
  const PLAFOND_AU_01_12_2026 = 60;

  it('ne grandit jamais', () => {
    const restants = fichiersDeSrc()
      .filter((f) => !/components\/ui\/icone/.test(f))
      .filter((f) => /from '@expo\/vector-icons/.test(codeSansCommentaires(f)));
    expect(restants.length).toBeLessThanOrEqual(PLAFOND_AU_01_12_2026);
  });

  /**
   * ⛔ **CETTE FICHE A ROUGI LE 19/12/2026, ET ELLE AVAIT RAISON DE ROUGIR.**
   *
   * Elle disait « trois valeurs nommées, là où D105 en avait compté neuf », et
   * R77.15 en a ajouté une quatrième pour rétrécir une pastille d'état. *Une
   * charte ne se défait pas par malveillance, elle se défait par une prop de
   * trop* — c'est exactement ce que cette fiche garde.
   *
   * **Le barreau est conservé, et la raison est écrite** : les trois premiers
   * mesurent un glyphe AUTONOME (bouton, rangée, vignette) ; `dansLeTexte`
   * mesure un glyphe POSÉ SUR UNE LIGNE DE TEXTE, qui doit tenir dans son
   * interligne. C'est un RÔLE, pas un cran de plus — et un cinquième barreau
   * nommé « très petite » serait, lui, le retour du défaut de D105.
   *
   * ⚠️ **La liste reste CLOSE et ORDONNÉE** : la fiche rougira encore au
   * prochain ajout, et c'est le but. *Une garde qu'on assouplit en la rendant
   * vague ne garde plus rien.*
   */
  it('le barème a quatre valeurs nommées — trois tailles, et un RÔLE', () => {
    expect(Object.keys(TAILLES_DICONE)).toEqual(['dansLeTexte', 'petite', 'moyenne', 'grande']);
    // Le barreau de rôle tient dans l'interligne du texte `micro` (11/16).
    expect(TAILLES_DICONE.dansLeTexte).toBeLessThan(16);
  });
});
