/**
 * une-gouttiere-pour-tous.spec.ts — le gabarit d'un écran poussé (D201)
 * =======================================================================
 * **TROIS ÉCRANS AVAIENT ÉTÉ COMMENCÉS EN COPIANT UN ÉCRAN D'ONGLET.**
 *
 * Retour de recette : « Mon bilan » et « Profil » ne respectent pas les normes
 * de marges. Comptés plutôt que lus, les neuf écrans poussés de l'app : quatre
 * portaient la gouttière sur leur CONTENEUR, trois n'en portaient aucune et la
 * posaient sur chaque enfant — les `BlocDeReglages` n'en recevant aucune, leur
 * fond touchait le bord de l'écran pendant que le titre au-dessus était rentré
 * de 24 px. **Le troisième, `aide`, n'avait été signalé par personne** : *quand
 * on vous dit qu'un écran est différent des autres, comptez les autres* (D105).
 *
 * Et les **mêmes trois** réservaient `ReserveBasse` en bas — la hauteur de la
 * barre d'onglets, qu'un écran poussé n'a pas. *Deux défauts qui frappent
 * exactement le même ensemble ne sont pas deux défauts.*
 *
 * ① **LE GABARIT N'A QU'UN DOMICILE**, et le littéral est interdit ailleurs.
 * ② **TOUT ÉCRAN POUSSÉ LE CONSOMME**, ou figure aux exceptions avec sa raison.
 * ③ **LA RÈGLE DE LA BARRE SE TIENT DANS LES DEUX SENS.**
 * ④ **LES NOMBRES RECOPIÉS SONT CONFRONTÉS À LEUR ORIGINAL.**
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  COIFFE,
  FamilleDEcran,
  GOUTTIERE,
  LARGEUR_DE_LECTURE,
  PIED,
  reserveLaBarre,
} from '@/lib/gabarit-de-page';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const APP = resolve(__dirname, '../app');
const RACINE = resolve(__dirname, '../../../..');
const lire = (chemin: string): string => readFileSync(join(RACINE, chemin), 'utf8');

/**
 * Les écrans poussés de la grammaire des RÉGLAGES — ceux que ce lot concerne.
 *
 * **Ce sont les DESTINATIONS, pas les tunnels.** `booking/`, `publish-trip/`,
 * `deal/`, `shipment/`, `search/`… sont des parcours à étapes : leur mise en
 * page vient d'un cadre partagé (`booking-step-frame`, `publish-step-frame`)
 * et leur gouttière appartient à ce cadre, pas à chaque étape. *Une règle qui
 * vaut pour une grammaire ne s'impose pas à une autre par la force* (D110 :
 * les 29 conteneurs plus étroits du site avaient été RECENSÉS, pas alignés).
 *
 * La population est donc : les fichiers à la racine de `src/app`, plus ceux de
 * `profil/` — c'est exactement l'ensemble qui a été compté avant le lot.
 */
const DOSSIERS_DE_DESTINATION = ['', 'profil'] as const;

function ecransPousses(): string[] {
  const trouves: string[] = [];
  for (const sous of DOSSIERS_DE_DESTINATION) {
    const dossier = sous === '' ? APP : join(APP, sous);
    for (const entree of readdirSync(dossier)) {
      if (!entree.endsWith('.tsx') || entree === '_layout.tsx') continue;
      trouves.push(sous === '' ? entree : `${sous}/${entree}`);
    }
  }
  return trouves.sort();
}

/** Les écrans d'ONGLET, qui ont la barre du système sous eux. */
function ecransDOnglet(): string[] {
  return readdirSync(join(APP, '(tabs)'))
    .filter((f) => f.endsWith('.tsx') && f !== '_layout.tsx')
    .sort();
}

/* ─────────────────── ① le gabarit n'a qu'un domicile ─────────────────────── */

describe('① la gouttière vit à un seul endroit', () => {
  it('le module est PUR — le harnais doit pouvoir l’éprouver', () => {
    // `constants/theme.ts` tire `react-native` et `@/global.css` : inatteignable
    // depuis ce harnais. *Quand un test ne peut pas charger ton code, il te dit
    // où est la frontière — on déplace le code, pas la frontière* (D102).
    expect(sansCommentaires(lire('apps/mobile/src/lib/gabarit-de-page.ts'))).not.toMatch(/^\s*import\s/m);
  });

  it('le thème SERT le gabarit, il ne le redéfinit pas', () => {
    const theme = sansCommentaires(lire('apps/mobile/src/constants/theme.ts'));
    expect(theme).toContain("from '@/lib/gabarit-de-page'");
    expect(theme).toContain('export const ContenuDePagePoussee');
    expect(theme).toContain('paddingHorizontal: GOUTTIERE');
    expect(theme).toContain('paddingBottom: PIED');
  });

  it('aucun écran ne redéclare le gabarit à la main', () => {
    /**
     * *Une source de vérité que l'on n'importe pas est un commentaire* (D110).
     * Le littéral complet — gouttière + largeur de lecture sur un conteneur de
     * défilement — ne doit plus exister ailleurs.
     */
    const fautifs = ecransPousses().filter((f) => {
      const source = sansCommentaires(readFileSync(join(APP, f), 'utf8'));
      const bloc = /contenu\s*:\s*\{[^}]*\}/.exec(source)?.[0] ?? '';
      return bloc.includes('maxWidth: MaxContentWidth') && !bloc.includes('ContenuDePagePoussee');
    });
    expect(fautifs).toEqual([]);
  });
});

/* ──────────── ② tout écran poussé consomme le gabarit, ou s'explique ─────── */

describe('② chaque écran poussé consomme le gabarit, ou figure aux exceptions', () => {
  /**
   * Les écrans qui n'ont pas de conteneur de page — et pourquoi. *Une
   * exception sans raison est une omission déguisée* (A224 lot 5).
   */
  const EXCEPTIONS: ReadonlyArray<{ fichier: string; pourquoi: string }> = [
    {
      fichier: 'welcome.tsx',
      pourquoi:
        "L'écran d'accueil hors session n'est pas une page poussée : il occupe tout l'écran, sans retour ni titre, et sa mise en page est celle d'un carrousel plein cadre.",
    },
    {
      fichier: 'notifications.tsx',
      pourquoi:
        "Son défilement est une FlatList dont les RANGÉES portent elles-mêmes la gouttière, parce qu'un séparateur pleine largeur est la grammaire d'une liste système. Grammaire différente, nommée et non alignée de force (D110).",
    },
    {
      fichier: 'profil/lieu.tsx',
      pourquoi:
        "Enveloppe mince autour de `CityPicker`, qui porte sa propre mise en page plein écran (A207). Elle n'a ni titre ni conteneur à elle.",
    },
  ];

  it('le balayage trouve bien les écrans', () => {
    // Un balayage qui ne balaie rien est vert pour la pire des raisons.
    expect(ecransPousses().length).toBeGreaterThanOrEqual(9);
    expect(ecransDOnglet().length).toBeGreaterThanOrEqual(5);
  });

  it('chaque exception porte une raison, et désigne un fichier qui existe', () => {
    for (const e of EXCEPTIONS) {
      expect(e.pourquoi.length).toBeGreaterThan(40);
      expect(ecransPousses()).toContain(e.fichier);
    }
  });

  it('aucun écran poussé n’est resté sans gabarit ni raison', () => {
    const nommees = new Set(EXCEPTIONS.map((e) => e.fichier));
    const orphelins = ecransPousses().filter(
      (f) => !nommees.has(f) && !readFileSync(join(APP, f), 'utf8').includes('ContenuDePagePoussee')
    );
    expect(orphelins).toEqual([]);
  });
});

/* ─────────── ③ la barre se réserve d'un côté, jamais de l'autre ──────────── */

describe('③ un onglet réserve la barre, une page poussée ne la réserve pas', () => {
  it('la règle le dit', () => {
    expect(reserveLaBarre('onglet')).toBe(true);
    expect(reserveLaBarre('poussee')).toBe(false);
    // Le type est fermé : une troisième famille ne compilerait pas.
    const familles: FamilleDEcran[] = ['onglet', 'poussee'];
    expect(familles).toHaveLength(2);
  });

  it('les cinq écrans d’onglet la réservent', () => {
    const sansReserve = ecransDOnglet().filter(
      (f) => !readFileSync(join(APP, '(tabs)', f), 'utf8').includes('ReserveBasse')
    );
    expect(sansReserve).toEqual([]);
  });

  it('aucun écran POUSSÉ ne la réserve — il n’a pas de barre', () => {
    /**
     * **L'autre sens, et c'est lui qui a trouvé le défaut.** Une fiche qui ne
     * vérifie qu'un sens laisse passer l'erreur inverse (D104) : ici, trois
     * écrans réservaient 83 pt (iOS) ou 104 (Android) de vide sous un contenu
     * qu'aucune barre ne recouvre.
     */
    const fautifs = ecransPousses().filter((f) =>
      sansCommentaires(readFileSync(join(APP, f), 'utf8')).includes('ReserveBasse')
    );
    expect(fautifs).toEqual([]);
  });
});

/* ──────────── ④ les nombres recopiés sont confrontés à l'original ───────── */

describe('④ une constante recopiée sans fiche est une constante qui divergera', () => {
  const theme = lire('apps/mobile/src/constants/theme.ts');

  const valeurDeSpacing = (nom: string): number => {
    const bloc = theme.slice(theme.indexOf('export const Spacing'));
    const m = new RegExp(`\\b${nom}:\\s*(\\d+)`).exec(bloc.slice(0, bloc.indexOf('}')));
    expect(m).not.toBeNull();
    return Number(m?.[1]);
  };

  it('la gouttière vaut `Spacing.four`', () => {
    expect(GOUTTIERE).toBe(valeurDeSpacing('four'));
  });

  it('la coiffe vaut `Spacing.two`', () => {
    expect(COIFFE).toBe(valeurDeSpacing('two'));
  });

  it('le pied vaut `Spacing.six`, PAS la réserve de barre', () => {
    expect(PIED).toBe(valeurDeSpacing('six'));
    // Et il est bien plus court que ce que réserve un écran d'onglet : c'est
    // tout l'objet du second défaut corrigé par ce lot.
    const barre = lire('apps/mobile/src/lib/barre-native.ts');
    const ios = /HAUTEUR_DE_BARRE_SYSTEME = \{ ios: (\d+)/.exec(barre);
    const inset = /PIRE_INSET_BAS = \{ ios: (\d+)/.exec(barre);
    expect(ios).not.toBeNull();
    expect(inset).not.toBeNull();
    expect(PIED).toBeLessThan(Number(ios?.[1]) + Number(inset?.[1]));
  });

  it('la largeur de lecture vaut `MaxContentWidth`', () => {
    const m = /export const MaxContentWidth = (\w+)/.exec(theme);
    expect(m?.[1]).toBe('LARGEUR_DE_LECTURE');
    expect(LARGEUR_DE_LECTURE).toBe(800);
  });
});
