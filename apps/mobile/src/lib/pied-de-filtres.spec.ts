/**
 * pied-de-filtres.spec.ts — la feuille de filtres a une SORTIE et un COMPTEUR (D262)
 * ================================================================================
 * **CE QUE L'AUDIT DE R13 A MESURÉ, ET QUI CORRIGEAIT LE SUIVI LUI-MÊME.**
 *
 * Le backlog disait « chips, accordéon, pied fixe : non vérifiés un par un »,
 * ce qui se lit « faits mais pas contrôlés ». Confronté au code des deux
 * fronts : **trois des quatre points de R13 n'étaient pas faits sur le
 * téléphone**, et R13.4 est un écart **à sens unique** — le site sert déjà, en
 * largeur téléphone, « Tout effacer » en tête, un corps qui défile et un pied
 * fixe portant un compteur vivant ; la feuille du mobile s'arrêtait à son
 * `ScrollView`.
 *
 * **Aucun « Réinitialiser » n'existait dans les filtres du téléphone.**
 * `clearAll` n'y vit que dans l'éditeur de recherche, pour les trois champs de
 * la recherche — ce qui n'est pas la même chose, et les confondre effacerait le
 * trajet qu'on cherche.
 *
 * ── POURQUOI UNE FICHE QUI LIT DU TEXTE ─────────────────────────────────────
 * Frontière A223 : ce harnais est `testEnvironment: node` et ne rend aucun
 * composant. Ce qui PEUT sortir de l'écran en est sorti — la géométrie d'une
 * pastille vit dans `search-filters.ts`, pur, et les fiches l'importent. Ce qui
 * ne peut pas sortir (une DISPOSITION : « le pied est hors du `ScrollView` »)
 * se lit dans le fichier, au `readFileSync`, jamais par un `import` (D93).
 *
 * C'est la leçon de D258 : *une fiche qui ne vérifie que des nombres est
 * aveugle à la forme qui les additionne.* Seize fiches vertes validaient chaque
 * constante pendant qu'un `flexWrap` faisait mentir le budget.
 *
 * ── CE QU'ELLE NE PRÉTEND PAS ÊTRE ──────────────────────────────────────────
 * Pas une preuve que l'écran est juste : **aucun pixel n'a été vu**. Elle
 * épingle ce qui DOIT survivre à une relecture — pas l'effet du jour (D98).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { CIBLE_TACTILE_MINIMALE } from './icones';
import {
  ECART_ENTRE_PASTILLES,
  HAUTEUR_DE_PASTILLE,
  MARGE_TACTILE_DE_PASTILLE,
} from './search-filters';

const ECRAN = resolve(__dirname, '../app/(tabs)/index.tsx');
const REGLES = resolve(__dirname, 'search-filters.ts');

const lire = (chemin: string): string => readFileSync(chemin, 'utf8');

/** Le texte SANS ses commentaires : cinq d'entre eux citent les règles pour
 *  les expliquer, et un détecteur qui lit les commentaires se trompe — c'est
 *  arrivé six fois dans ce dépôt, trois fois dans un détecteur. */
const nu = (s: string): string =>
  s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^[ \t]*\/\/.*$/gm, ' ');

const ecran = () => nu(lire(ECRAN));

/* ══ ① R13.2 — la cible tactile se CALCULE ═══════════════════════════════ */

describe('R13.2 — une pastille atteint la cible tactile du système', () => {
  it('le DESSIN fait 44 : la cible d’Apple, et le mot même de R13.2', () => {
    expect(HAUTEUR_DE_PASTILLE).toBe(44);
  });

  it('dessin + marges atteint la cible la plus exigeante des deux systèmes', () => {
    expect(HAUTEUR_DE_PASTILLE + 2 * MARGE_TACTILE_DE_PASTILLE).toBeGreaterThanOrEqual(
      CIBLE_TACTILE_MINIMALE
    );
  });

  it('les zones tactiles se TOUCHENT sans se CHEVAUCHER', () => {
    // Deux cibles qui se recouvrent rendent un toucher ambigu : la pastille
    // touchée n'est plus celle qu'on vise. L'écart entre pastilles doit donc
    // valoir au moins les deux marges réunies.
    expect(2 * MARGE_TACTILE_DE_PASTILLE).toBeLessThanOrEqual(ECART_ENTRE_PASTILLES);
  });

  it('la marge est DÉRIVÉE de la constante du dépôt, jamais écrite en chiffre', () => {
    // *Ce qui empêche une charte de se défaire n'est pas la mémoire, c'est la
    // structure* (D105). Si `CIBLE_TACTILE_MINIMALE` bouge, la marge suit.
    const source = nu(lire(REGLES));
    const ligne = source
      .split('\n')
      .find((l) => l.includes('MARGE_TACTILE_DE_PASTILLE') && l.includes('='));
    expect(ligne).toBeDefined();
    expect(ligne).toContain('CIBLE_TACTILE_MINIMALE');
    expect(ligne).toContain('HAUTEUR_DE_PASTILLE');
  });

  it('l’écran n’écrit AUCUNE hauteur de pastille en dur', () => {
    const source = ecran();
    // Le défaut d'origine, mot pour mot.
    expect(source).not.toMatch(/minHeight:\s*34\b/);
    // Et la règle générale : la pastille lit la constante, pas un nombre.
    const bloc = source.slice(source.indexOf('chip: {'), source.indexOf('chipEmpty: {'));
    expect(bloc.length).toBeGreaterThan(40); // un `slice` vide passe tout (D98)
    expect(bloc).toContain('HAUTEUR_DE_PASTILLE');
    expect(bloc).not.toMatch(/minHeight:\s*\d/);
  });

  it('les DEUX rangées de pastilles portent la marge — pas une seule', () => {
    // La confiance et les familles sont deux blocs jumeaux : D105 a appris que
    // corriger l'écran montré sans COMPTER les autres rate la moitié du défaut.
    const occurrences = ecran().match(/hitSlop=\{\{\s*top:\s*MARGE_TACTILE_DE_PASTILLE/g);
    expect(occurrences).toHaveLength(2);
  });
});

/* ══ ② R13.4 — le pied FIXE, sa sortie et son compteur ════════════════════ */

describe('R13.4 — la feuille a un pied fixe, une remise à zéro et un compteur', () => {
  it('le pied est HORS du `ScrollView` : c’est ce qui le rend fixe', () => {
    const source = ecran();
    const finDuDefilement = source.indexOf('</ScrollView>');
    const pied = source.indexOf('styles.sheetFooter');
    expect(finDuDefilement).toBeGreaterThan(0);
    expect(pied).toBeGreaterThan(finDuDefilement);
  });

  it('le corps CROÎT, sinon le pied remonte avec le contenu', () => {
    // D262 3A — `flexGrow: 0` était un reliquat inoffensif (un `ScrollView`
    // vertical compose `flexShrink: 1` sous le style fourni) ; un pied fixe le
    // rend faux. *Un reliquat le reste jusqu'à ce qu'on ajoute la pièce qui le
    // rend faux.*
    const source = ecran();
    const bloc = source.slice(source.indexOf('sheetScroll: {'), source.indexOf('sheetFooter: {'));
    expect(bloc.length).toBeGreaterThan(20);
    expect(bloc).toContain('flex: 1');
    expect(bloc).not.toContain('flexGrow: 0');
  });

  it('« Réinitialiser » n’apparaît QUE s’il y a quelque chose à réinitialiser', () => {
    // A209 : on n'offre pas un geste pour le refuser ensuite. Donc pas de
    // bouton grisé — il est absent, ou il agit.
    const source = ecran();
    const pied = source.slice(source.indexOf('styles.sheetFooter'));
    expect(pied).toContain('filtersActive');
    expect(pied).toContain('reinitialiserLesFiltres');
    expect(pied).not.toMatch(/disabled=\{!filtersActive\}/);
  });

  it('le compteur PERD son nombre pendant la recherche', () => {
    // *Mieux vaut une absence qu'une valeur qui a l'air juste* (D261, D100).
    // Pendant l'aller-retour, `totalCount` porte encore le compte d'AVANT.
    const source = ecran();
    const pied = source.slice(source.indexOf('styles.sheetFooter'));
    expect(pied).toContain('afficherTrajetsEnCours');
    expect(pied).toContain('refreshing');
    // Le nombre n'est lu que dans la branche « pas en train de rafraîchir ».
    const avecNombre = pied.slice(pied.indexOf('libelle='), pied.indexOf('enCours='));
    expect(avecNombre).toContain('!state.refreshing');
  });

  it('le bouton du pied est le bouton principal du dépôt, pas une mangue de plus', () => {
    // D203 : un seul domicile pour la mangue, et le littéral interdit ailleurs.
    // La borne de fin compte : au-delà vit la feuille de styles, où le POINT
    // des filtres porte légitimement `Brand.mango`. *Un `slice` trop large
    // accuse le voisin.*
    const source = ecran();
    const pied = source.slice(
      source.indexOf('styles.sheetFooter}'),
      source.indexOf('</ThemedView>', source.indexOf('styles.sheetFooter}'))
    );
    expect(pied.length).toBeGreaterThan(200);
    expect(pied).toContain('<BoutonPrincipal');
    expect(pied).not.toContain('Brand.mango');
  });
});

/* ══ ③ La remise à zéro lit EXACTEMENT la règle de la pastille mangue ═════ */

describe('« Réinitialiser » et le point mangue parlent du même ensemble', () => {
  /** Les noms d'état que `filtersActive` consulte. */
  function filtresLusParLePoint(source: string): string[] {
    const debut = source.indexOf('const filtersActive =');
    const fin = source.indexOf(';', debut);
    expect(debut).toBeGreaterThan(0);
    const corps = source.slice(debut, fin);
    return ['sort', 'weightKg', 'families', 'trust'].filter((nom) =>
      new RegExp(`\\b${nom}\\b`).test(corps)
    );
  }

  /** Les états que la remise à zéro repose. */
  function filtresRemisAZero(source: string): string[] {
    const debut = source.indexOf('const reinitialiserLesFiltres');
    const fin = source.indexOf('const filtersActive =');
    expect(debut).toBeGreaterThan(0);
    expect(fin).toBeGreaterThan(debut);
    const corps = source.slice(debut, fin);
    return ['sort', 'weightKg', 'families', 'trust'].filter((nom) =>
      new RegExp(`set${nom[0].toUpperCase()}${nom.slice(1)}\\(`).test(corps)
    );
  }

  it('les deux portent sur les mêmes quatre filtres', () => {
    const source = ecran();
    const lus = filtresLusParLePoint(source).sort();
    const remis = filtresRemisAZero(source).sort();
    expect(lus).toHaveLength(4); // le balayage doit avoir balayé (D104)
    expect(remis).toEqual(lus);
  });

  it('la remise à zéro ne touche NI la ville NI la date', () => {
    // Elles ont leur propre « Tout effacer » dans l'éditeur de recherche.
    // Les confondre effacerait le trajet qu'on cherche.
    const source = ecran();
    const debut = source.indexOf('const reinitialiserLesFiltres');
    const corps = source.slice(debut, source.indexOf('const filtersActive ='));
    expect(corps).not.toMatch(/setSearchDraft\(|setFrom\(|setTo\(|setDate\(/);
  });

  it('elle passe les valeurs neuves EN DUR, jamais l’état du rendu courant', () => {
    // Une dépendance lue après un `setState` est une VALEUR GELÉE : c'est le
    // défaut que `filtres-qui-tiennent.spec.ts` traque depuis D143, et il
    // rendrait la remise à zéro inopérante au premier essai.
    const source = ecran();
    const debut = source.indexOf('const reinitialiserLesFiltres');
    const corps = source.slice(debut, source.indexOf('const filtersActive ='));
    const debutAppel = corps.indexOf('paramsFor(');
    const appel = corps.slice(debutAppel, corps.indexOf('}),', debutAppel));
    expect(appel.length).toBeGreaterThan(40);
    expect(appel).toContain('sort: TRI_PAR_DEFAUT');
    expect(appel).toContain('weightKg: null');
    expect(appel).toContain('families: []');
  });
});

/* ══ ④ Les clés CALCULÉES existent dans les DEUX dictionnaires ═══════════ */

describe('les trois chaînes neuves existent en français ET en anglais', () => {
  // Angle mort que ni `tsc` (un gabarit se type toujours), ni le contrôle i18n
  // de la CI (il compare FR et EN entre EUX, pas à l'usage), ni ce harnais
  // (aucun rendu) ne couvrait — défaut D83. Une clé absente fait lire le CHEMIN
  // de la clé au membre.
  const CLES = ['reinitialiser', 'afficherTrajets', 'afficherTrajetsEnCours'];

  it.each(['fr', 'en'])('%s/search.json porte les trois clés sous `filters`', (langue) => {
    const dict = JSON.parse(
      readFileSync(resolve(__dirname, `../../messages/${langue}/search.json`), 'utf8')
    ) as { filters: Record<string, string> };
    for (const cle of CLES) {
      expect(typeof dict.filters[cle]).toBe('string');
      expect(dict.filters[cle].length).toBeGreaterThan(0);
    }
  });

  it('le compteur gère le ZÉRO, le UN et le PLURIEL', () => {
    // « Afficher 0 trajets » est une phrase qu'un produit ne dit pas.
    for (const langue of ['fr', 'en']) {
      const dict = JSON.parse(
        readFileSync(resolve(__dirname, `../../messages/${langue}/search.json`), 'utf8')
      ) as { filters: Record<string, string> };
      expect(dict.filters.afficherTrajets).toContain('=0');
      expect(dict.filters.afficherTrajets).toContain('=1');
      expect(dict.filters.afficherTrajets).toContain('other');
    }
  });

  it('l’écran emploie bien les trois clés', () => {
    const source = ecran();
    for (const cle of CLES) expect(source).toContain(`filters.${cle}`);
  });
});
