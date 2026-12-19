import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { ESPACE_ENTRE_BLOCS } from './gabarit-de-reglages';

/**
 * rythme-des-ecrans-pousses.spec.ts — UN ÉCART ENTRE BLOCS, PAS TROIS (R77.13).
 * ==============================================================================
 * **Dette nommée depuis R77.12, et elle était anonyme : « les neuf écrans
 * poussés n'ont aucun rythme ».** Mesurée le 19/12, écran par écran, elle n'est
 * pas ce qu'elle disait.
 *
 * `ContenuDePagePoussee` (D201) pose la gouttière, la coiffe et le pied — **pas
 * le `gap`**. Sur les **douze** écrans qui l'étalent :
 *
 * | ce que porte le conteneur | écrans |
 * |---|---|
 * | **aucun `gap`** | **neuf** |
 * | `Spacing.three` (**16**) | deux — `membres-bloques`, `suppression-de-compte` |
 * | `ESPACE_ENTRE_BLOCS` (**24**) | un — `versements` (R77.34) |
 *
 * ⛔ **Donc trois écrans en posaient un, avec DEUX valeurs.** Et la charte est
 * écrite : D149 chiffre `ESPACE_ENTRE_BLOCS` à **24**, *« franc : c'est lui qui
 * dit "autre sujet" »*, et R77.34 y a déjà aligné « Mes versements » en le
 * comparant à « Mes trajets » et « Mes envois ».
 *
 * > *Un littéral qui vit dans un composant ne protège que ce composant* (D110).
 * > Ici le littéral vivait dans **deux écrans**, et il n'était pas le bon.
 *
 * ── ⚠️ CE QUE CETTE FICHE NE FAIT PAS, ET POURQUOI C'EST ÉCRIT ──────────────
 * Elle **n'ajoute pas** de `gap` aux neuf autres. Leur rythme vient de leurs
 * sous-conteneurs, et le leur en poser un **changerait neuf écrans d'un coup**
 * — *un changement d'interface ne se raisonne pas, il se REGARDE* (D98), et ce
 * Mac ne peut pas ouvrir l'application.
 *
 * Ce qu'elle fait à la place : **les nommer**. La dette passe d'anonyme
 * (« les neuf écrans ») à **listée**, et un dixième ne s'ajoutera pas en
 * silence — *une dette anonyme ne se solde pas.*
 */
const APP = resolve(__dirname, '../app');

/** Tous les écrans, récursivement, fiches exclues. */
function ecrans(dossier: string = APP): string[] {
  const trouves: string[] = [];
  for (const e of readdirSync(dossier, { withFileTypes: true })) {
    const chemin = resolve(dossier, e.name);
    if (e.isDirectory()) trouves.push(...ecrans(chemin));
    else if (e.name.endsWith('.tsx') && !e.name.includes('.spec.')) trouves.push(chemin);
  }
  return trouves;
}

/** Le bloc de style qui étale `ContenuDePagePoussee`, s'il existe. */
function conteneurPousse(source: string): string | null {
  const m = /\w+\s*:\s*\{[^}]*?\.\.\.ContenuDePagePoussee[^}]*?\}/s.exec(source);
  return m ? m[0] : null;
}

const POUSSES = ecrans()
  .map((f) => [f.slice(APP.length + 1), readFileSync(f, 'utf8')] as const)
  .filter(([, s]) => s.includes('ContenuDePagePoussee'));

/**
 * ⛔ **LES NEUF SANS ÉCART, NOMMÉS AVEC LEUR RAISON.** Chacun espace ses blocs
 * autrement — par les `gap` de ses sous-conteneurs, ou parce qu'il n'a qu'un
 * bloc. Les aligner demande **une capture par écran**, et c'est le lot que
 * R77.13 décrit.
 */
const SANS_ECART: Record<string, string> = {
  'aide.tsx':
    "Un seul bloc de rangées : il n'y a rien à espacer. L'ajout d'un second bloc fera tomber cette ligne, et c'est le bon moment pour poser l'écart.",
  'bilan.tsx':
    'Ses quatre `gap` vivent dans les sous-conteneurs (période, totaux, lignes). À regarder en recette avant de remonter quoi que ce soit : le rythme y est déjà dense.',
  'mes-donnees.tsx':
    "Un bloc d'explication et un bouton : l'écart entre eux est celui du bloc, pas de la page.",
  'parametres.tsx':
    "Il utilise déjà `ESPACE_ENTRE_BLOCS`, mais à l'INTÉRIEUR de ses groupes de réglages — c'est la page de référence de la charte D149, et son conteneur n'a volontairement pas de `gap` global.",
  'profil/index.tsx':
    'Cinq `gap` internes, et une carte d\'identité en tête qui porte sa propre marge. À regarder avec la capture de la carte de compte.',
  'securite/index.tsx':
    "Même forme que `parametres.tsx` : des groupes qui portent leur écart. Les deux écrans se ressemblent à l'œil, et c'est voulu.",
  'securite/adresse-email.tsx':
    "Un formulaire : son rythme est celui de ses champs, pas celui d'une page de rubriques.",
  'deal/[id]/suivi.tsx':
    'La frise verticale porte son propre rythme (R77.32), et un écart de page le doublerait.',
  'deal/[id]/ma-version.tsx':
    "Un champ et un bouton d'envoi : il n'y a pas de rubriques à séparer.",
};

describe('⛔ un écart entre blocs, pas trois', () => {
  it('le balayage a bien trouvé les écrans poussés', () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(POUSSES.length).toBeGreaterThanOrEqual(12);
  });

  /**
   * ⛔ **LE CŒUR DE LA FICHE.** Un écran qui DÉCIDE d'espacer ses blocs lit le
   * jeton de la charte, jamais un autre nombre — *une charte ne se défait pas
   * par malveillance : elle se défait par des décisions locales toutes
   * défendables* (R77.35).
   */
  it("⛔ tout écart entre blocs d'un écran poussé vaut ESPACE_ENTRE_BLOCS", () => {
    const fautifs: string[] = [];
    for (const [nom, source] of POUSSES) {
      const bloc = conteneurPousse(source);
      if (!bloc) continue;
      const g = /gap:\s*([^,\n}]+)/.exec(bloc);
      if (!g) continue;
      const valeur = g[1].trim();
      if (valeur !== 'ESPACE_ENTRE_BLOCS') fautifs.push(`${nom} : gap = ${valeur}`);
    }
    expect(fautifs).toEqual([]);
  });

  it('et le jeton vaut bien 24, comme la charte D149 le chiffre', () => {
    // *Un commentaire qui dit « 24 » ne fait pas 24* : on lit la valeur.
    expect(ESPACE_ENTRE_BLOCS).toBe(24);
  });

  /**
   * ⛔ **LES NEUF SONT NOMMÉS, ET UN DIXIÈME ROUGIRAIT.** C'est la forme du
   * cliquet : on ne punit pas l'état, on empêche qu'il grandisse en silence.
   */
  it("⛔ aucun écran poussé NOUVEAU n'arrive sans écart et sans raison", () => {
    const sansEcart = POUSSES.filter(([, s]) => {
      const bloc = conteneurPousse(s);
      return bloc !== null && !/gap:/.test(bloc);
    }).map(([nom]) => nom);
    const inattendus = sansEcart.filter((nom) => !(nom in SANS_ECART));
    expect(inattendus).toEqual([]);
  });

  it('chaque raison écrite est une vraie raison, pas un mot', () => {
    // *Une exception sans raison est une omission déguisée* (A224 lot 5).
    for (const [nom, raison] of Object.entries(SANS_ECART)) {
      expect(raison.length).toBeGreaterThan(40);
      expect(nom).toMatch(/\.tsx$/);
    }
  });

  /**
   * ⛔ **ET UNE RAISON QUI NOMME UN ÉCRAN DISPARU ROUGIT** — sinon elle survit à
   * son objet et devient un mensonge silencieux (A224 lot 5, D258).
   */
  it('⛔ aucune raison ne nomme un écran qui n’existe plus', () => {
    const noms = new Set(POUSSES.map(([nom]) => nom));
    const fantomes = Object.keys(SANS_ECART).filter((nom) => !noms.has(nom));
    expect(fantomes).toEqual([]);
  });
});
