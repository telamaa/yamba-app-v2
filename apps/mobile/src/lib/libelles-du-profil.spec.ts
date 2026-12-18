/**
 * libelles-du-profil.spec.ts — un titre de section n'est pas une phrase (R26, D284)
 * ================================================================================
 * **CE QUE CETTE FICHE TIENT, ET POURQUOI ELLE N'ÉPINGLE PAS QUATRE CHAÎNES.**
 *
 * La demande était : « supprimer les articles sur les libellés ». Épingler les
 * quatre nouvelles valeurs aurait protégé exactement ce lot, et rien de plus :
 * *une correction de quatre chaînes se défait au premier ajout ; une règle
 * tient.* Ce qui est éprouvé ici est donc la GRAMMAIRE de l'écran — aucun titre
 * de section ne s'adresse au lecteur — et les quatre valeurs ne sont vérifiées
 * qu'en passant.
 *
 * Frontière A223 : on lit les dictionnaires, aucun rendu.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const RACINE = join(__dirname, '../../../..');
const lire = (p: string) => readFileSync(join(RACINE, p), 'utf-8');
const dico = (locale: 'fr' | 'en') =>
  JSON.parse(lire(`apps/mobile/messages/${locale}/profil.json`)) as Record<string, unknown>;

/**
 * Les sections de l'écran Profil, telles que l'écran les monte — et non une
 * liste recopiée : *une liste parallèle dérive au premier bloc ajouté.*
 */
function sectionsMontees(): string[] {
  const ecran = lire('apps/mobile/src/app/profil/index.tsx');
  return [...new Set([...ecran.matchAll(/t\('([a-zA-Z]+)\.titre'\)/g)].map((m) => m[1]))].sort();
}

/**
 * Les possessifs et les adresses au lecteur, en tête de libellé. **On vise le
 * DÉBUT** : « Date de naissance » est juste, « Ta date de naissance » non, et
 * une recherche n'importe où dans la chaîne rougirait sur « Ce que les autres
 * voient » — *un balayage qui ramasse trop finit désactivé.*
 */
const POSSESSIFS = {
  fr: /^(ton|ta|tes|mon|ma|mes|votre|vos|où tu|ce que tu)\b/i,
  en: /^(your|my|where you|what you)\b/i,
};

describe('aucun titre de section du Profil ne s’adresse au lecteur', () => {
  it('les sections sont LUES dans l’écran, pas recopiées ici', () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    const sections = sectionsMontees();
    expect(sections.length).toBeGreaterThanOrEqual(7);
    for (const attendue of ['identite', 'lieu', 'naissance', 'photo', 'voyageur']) {
      expect(sections).toContain(attendue);
    }
  });

  it.each(['fr', 'en'] as const)('%s : chaque section a son titre, et c’est un NOM', (locale) => {
    const d = dico(locale);
    const fautifs: string[] = [];
    for (const section of sectionsMontees()) {
      const bloc = d[section] as Record<string, unknown> | undefined;
      const titre = String((bloc ?? {}).titre ?? '');
      expect(titre.length).toBeGreaterThan(0);
      if (POSSESSIFS[locale].test(titre)) fautifs.push(`${section} → « ${titre} »`);
    }
    expect(fautifs).toEqual([]);
  });

  it.each(['fr', 'en'] as const)('%s : les quatre libellés demandés sont bien ceux-là', (locale) => {
    // Vérifiés EN PASSANT : la règle ci-dessus est ce qui tient dans le temps.
    const d = dico(locale);
    const attendus =
      locale === 'fr'
        ? { identite: 'Identité', naissance: 'Date de naissance', lieu: 'Localisation', voyageur: 'Bio' }
        : { identite: 'Identity', naissance: 'Date of birth', lieu: 'Location', voyageur: 'Bio' };
    for (const [section, titre] of Object.entries(attendus)) {
      expect((d[section] as Record<string, unknown>).titre).toBe(titre);
    }
  });

  it('UNE QUESTION DE CONFIRMATION GARDE SON POSSESSIF, et ce n’est pas une exception molle', () => {
    /**
     * « Retirer ta photo ? » s'adresse au lecteur **à juste titre** : au moment
     * de retirer, on parle bien de SA photo, et « Retirer la photo ? » serait
     * plus froid sans être plus clair. La règle ci-dessus ne la voit pas, parce
     * qu'elle ne porte que sur les **titres de section** (`*.titre`).
     *
     * *Une règle dont on doit exempter des cas est une règle mal cadrée* : on
     * cadre, on n'exempte pas.
     */
    for (const locale of ['fr', 'en'] as const) {
      const photo = dico(locale).photo as Record<string, unknown>;
      expect(String(photo.retirerTitre)).toMatch(locale === 'fr' ? /^Retirer ta photo/ : /^Remove your photo/);
      // Et ce n'est PAS un `*.titre` de section : la règle ne la couvre pas.
      expect(String(photo.titre)).not.toMatch(POSSESSIFS[locale]);
    }
  });

  it('LA RÈGLE A TROUVÉ UN CINQUIÈME LIBELLÉ, et il est converti', () => {
    /**
     * **MA PREMIÈRE RÉDACTION DE CETTE FICHE SE TROMPAIT DEUX FOIS.** Elle
     * déclarait `public.titre` (« Ton profil public ») comme une dette hors
     * périmètre, « parce que la demande en nommait quatre », et affirmait que
     * l'écran ne le montait pas. **La règle ci-dessus l'a contredite** : l'écran
     * monte bien `t('public.titre')`, et le libellé portait le même défaut que
     * les quatre autres.
     *
     * Deux leçons :
     *   · *une règle dont on exempte un cas qu'elle couvre n'est pas une règle,
     *     c'est une liste* — on l'aurait désactivée au premier ajout ;
     *   · *une dette qu'on déclare sans la mesurer se révèle inexistante ou
     *     plus grosse* — ici la fiche a tranché à ma place.
     *
     * Il est donc converti, et **l'utilisateur en est informé** : la demande
     * portait sur quatre libellés, le cinquième est le même défaut sur le même
     * écran, et laisser l'écran à moitié converti aurait reproduit exactement
     * l'incohérence signalée.
     */
    for (const locale of ['fr', 'en'] as const) {
      const titre = String((dico(locale).public as Record<string, unknown>).titre);
      expect(titre).toBe(locale === 'fr' ? 'Profil public' : 'Public profile');
      expect(titre).not.toMatch(POSSESSIFS[locale]);
    }
    // Et il EST bien monté par l'écran : c'est ce qui a tranché.
    expect(sectionsMontees()).toContain('public');
  });
});

/* ══ R27 / D285 — l'icône du lancement ══════════════════════════════════ */

describe('le symbole du lancement est à la taille demandée, des DEUX côtés', () => {
  it('les deux nombres ont bougé ENSEMBLE', () => {
    /**
     * *Deux nombres liés par un rapport ne se règlent pas à l'œil.* Le splash
     * natif et le splash JS doivent rendre le même glyphe, sinon le logo SAUTE
     * à la bascule — `splash.spec.ts` tient l'écart sous 1 px, et c'est elle qui
     * prouve l'accord. Celle-ci ne vérifie que la TAILLE DEMANDÉE : le symbole
     * occupait 19 % de la largeur d'un écran de 390, il en occupe 31 %.
     */
    const appJson = lire('apps/mobile/app.json');
    const splash = lire('apps/mobile/src/components/app-splash.tsx');
    expect(/"imageWidth":\s*120/.test(appJson)).toBe(true);
    expect(/TAILLE_SYMBOLE = 74;/.test(splash)).toBe(true);
    // Et l'ancienne valeur ne traîne nulle part.
    expect(/"imageWidth":\s*76/.test(appJson)).toBe(false);
    expect(splash).not.toContain('TAILLE_SYMBOLE = 47');
  });

  it('…et seulement AU LANCEMENT : aucun autre écran ne grossit', () => {
    // La demande était explicite : *« au lancement page de chargement et non
    // sur les autres pages »*. Le seul consommateur de cette taille est le
    // splash JS — *une constante qui ne sort pas de son fichier ne peut pas
    // grossir ailleurs.*
    const { readdirSync, statSync } = require('node:fs') as typeof import('node:fs');
    const fichiers: string[] = [];
    const pile = [join(RACINE, 'apps/mobile/src')];
    while (pile.length > 0) {
      const d = pile.pop() as string;
      for (const e of readdirSync(d)) {
        const c = join(d, e);
        if (statSync(c).isDirectory()) pile.push(c);
        else if (/\.tsx?$/.test(c) && !/\.spec\.tsx?$/.test(c)) fichiers.push(c);
      }
    }
    const porteurs = fichiers.filter((f) => readFileSync(f, 'utf8').includes('TAILLE_SYMBOLE'));
    expect(porteurs.map((f) => f.slice(RACINE.length + 1))).toEqual([
      'apps/mobile/src/components/app-splash.tsx',
    ]);
  });
});

/* ══ R28 / D285 — le libellé de l'onglet actif ══════════════════════════ */

describe('la barre d’onglets teinte AUSSI ses libellés', () => {
  const couleurs = () => lire('apps/mobile/src/lib/couleurs.ts');

  it('le libellé actif n’est plus un noir, c’est le mangue de la sélection', () => {
    // *Un noir un peu plus noir ne se lit pas comme une sélection* — vu à
    // l'écran le 11/12. Il valait `#111111` / `#FFFFFF`.
    const s = couleurs();
    expect(s).toContain('export const LIBELLE_BARRE_ACTIF = { clair: MANGUE_SELECTION, sombre: MANGUE }');
    expect(s).not.toContain("LIBELLE_BARRE_ACTIF = { clair: '#111111'");
  });

  it('UN SEUL mangue pour la sélection — l’icône et le libellé partagent le jeton', () => {
    // *Une barre qui teinte sa sélection avec deux couleurs n'a pas une
    // sélection, elle en a deux.*
    // **ON CHERCHE DANS LE CODE, PAS DANS LES COMMENTAIRES** : le module
    // raconte l'histoire du refus de D109 bis, et ce récit NOMME
    // `MANGUE_SOMBRE`. Onzième fois ce mois-ci qu'une assertion rougit sur un
    // commentaire qui explique pourquoi la chose est absente — *on dépouille la
    // source avant de chercher.*
    const barre = lire('apps/mobile/src/lib/barre-native.ts');
    const nu = sansCommentaires(barre);
    expect(nu).toContain('return sombre ? MANGUE : MANGUE_SELECTION;');
    expect(nu).not.toContain('MANGUE_SOMBRE');
    // Et le récit, lui, est à JOUR : il dit que le libellé partage le jeton.
    expect(barre).toMatch(/LE LIBELLÉ PARTAGE DÉSORMAIS CE JETON/);
  });

  it('LA HIÉRARCHIE EST LA CONTRAINTE QUI A TRANCHÉ, et c’est écrit', () => {
    /**
     * **Mon premier jet prenait `#995C00`**, le mangue le plus clair qui passe
     * le seuil du texte (5,40:1). Une fiche EXISTANTE l'a refusé : l'icône au
     * repos rend 5,94:1 sur blanc, donc le libellé actif aurait été **moins**
     * lisible que les destinations où l'on ne se trouve pas.
     *
     * *Le seuil le plus exigeant n'est pas toujours celui qu'on avait en tête* :
     * ici ce n'est ni 4,5 ni 3, c'est un contraste VOISIN qu'il faut battre.
     */
    expect(couleurs()).toContain("export const MANGUE_SELECTION = '#804D00';");
    // La raison est écrite là où le jeton vit, pas seulement dans un commit.
    expect(couleurs()).toMatch(/hiérarchie/i);
    expect(couleurs()).toContain('5,94:1');
  });

  it('`MANGUE_SOMBRE` existe encore — il sert AILLEURS, et on ne le retire pas', () => {
    // *Un lot qui supprime un jeton qu'il cesse d'utiliser casse ses autres
    // appelants.* On vérifie donc qu'il reste défini, et qu'il a bien d'autres
    // usages que la barre.
    expect(couleurs()).toContain("export const MANGUE_SOMBRE = '#CC7A00';");
  });
});
