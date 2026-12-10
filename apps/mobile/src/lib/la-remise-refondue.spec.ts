/**
 * la-remise-refondue.spec.ts — ce que D258 doit tenir à l'écran
 * ==============================================================
 * **CE QUE LES FICHES DE D242 NE REGARDAIENT PAS, ET CE QUE ÇA A COÛTÉ.**
 * Elles confrontaient chaque CONSTANTE du budget à son fichier — méthode juste,
 * et elle a tenu. Aucune ne confrontait une **DISPOSITION**.
 *
 * Or `photo-shelf.tsx` posait ses deux boutons en `flexDirection: 'row'` avec
 * `flexWrap: 'wrap'`, et les deux libellés ne tiennent pas sur une ligne : ils
 * passaient à la ligne. Le budget comptait **une** action là où l'écran en
 * affichait deux empilées, sur les TROIS écrans qui montent cette étagère.
 *
 * > **Un `flexWrap` fait mentir un budget calculé sur une rangée.** Une fiche
 * > qui ne vérifie que des nombres est aveugle à la forme qui les additionne.
 *
 * Et l'erreur avait une jumelle de sens inverse (l'étagère comptée à 84 pt même
 * sans photo) : **deux erreurs qui se compensent sont pires qu'une seule, parce
 * que le total paraît plausible, donc personne ne le vérifie.**
 *
 * ── CE QUE CES FICHES VISENT ────────────────────────────────────────────────
 * Un USAGE, jamais une orthographe : la présence d'un geste, le nombre de
 * boutons, l'existence d'une clé — pas une tournure de phrase. Et elles
 * dépouillent les commentaires avant de chercher, parce qu'un `grep` qui lit
 * des commentaires mesure des phrases (A224 lot 5, D253).
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { HAUTEURS } from './hauteur-de-la-remise';
import { CRANS, ETATS_DE_CRAN } from './parcours-de-la-remise';

const RACINE = resolve(__dirname, '..');
const MESSAGES = resolve(__dirname, '..', '..', 'messages');
const lire = (chemin: string) => readFileSync(chemin, 'utf8');
const nu = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');

const ETAGERE = lire(join(RACINE, 'components', 'photo-shelf.tsx'));
const ETAGERE_NUE = nu(ETAGERE);
const RUBAN = lire(join(RACINE, 'components', 'ui', 'ruban-du-parcours.tsx'));
const FEUILLE = lire(join(RACINE, 'components', 'choix-de-source-photo.tsx'));
const FEUILLE_NUE = nu(FEUILLE);
const REMISE = nu(lire(join(RACINE, 'app', 'deal', '[id]', 'deliver.tsx')));

/** Les trois écrans qui montent l'étagère — comptés, jamais supposés. */
const ECRANS_A_ETAGERE = [
  join(RACINE, 'app', 'deal', '[id]', 'deliver.tsx'),
  join(RACINE, 'app', 'deal', '[id]', 'pickup.tsx'),
  join(RACINE, 'app', 'shipment', '[id]', 'report.tsx'),
];

describe('D258 ① UN SEUL bouton de photo, et il ne peut plus passer à la ligne', () => {
  it('l’étagère n’offre qu’un bouton — c’est la demande, mot pour mot', () => {
    // « Pour la photo pas besoin d'avoir 2 boutons distincts photos, un seul
    // suffit, au clic soit on prend la photo ou on en choisit dans la galerie. »
    const pressables = [...ETAGERE_NUE.matchAll(/accessibilityRole="button"/g)];
    // Deux restent : le réessai d'une photo en échec, et sa croix de retrait —
    // ils portent sur UNE photo, pas sur la source.
    expect(pressables.length).toBe(3);
    expect(ETAGERE_NUE).toContain('textes.ajouter');
  });

  it('les deux appels DIRECTS à une source ont disparu du bouton', () => {
    // Avant : `onChoisirAction('camera')` et `onChoisirAction('photothèque')`
    // étaient câblés sur deux boutons visibles. Le choix passe par la feuille.
    expect(ETAGERE_NUE).not.toContain("onChoisirAction('camera')");
    expect(ETAGERE_NUE).not.toContain("onChoisirAction('photothèque')");
  });

  it('**LA DISPOSITION, PAS LA CONSTANTE** : plus un seul `flexWrap` dans l’étagère hors vignettes', () => {
    /**
     * C'est LA fiche de ce lot. `flexWrap` reste légitime sur la rangée de
     * VIGNETTES (deux à cinq carrés de 84 pt qui doivent s'empiler) ; il ne
     * l'est plus sur ce qui sert à calculer une hauteur d'action.
     */
    const styles = ETAGERE_NUE.slice(ETAGERE_NUE.indexOf('StyleSheet.create'));
    expect(styles.length).toBeGreaterThan(100);
    const enveloppants = [...styles.matchAll(/(\w+):\s*\{[^}]*flexWrap/g)].map((m) => m[1]);
    expect(enveloppants).toEqual(['rangee']);
  });

  it('et le bouton tient le plancher de 44 pt', () => {
    const bouton = ETAGERE_NUE.slice(ETAGERE_NUE.indexOf('  bouton: {'));
    expect(bouton.length).toBeGreaterThan(50);
    expect(bouton.slice(0, 400)).toContain('minHeight: 44');
  });

  it('les TROIS écrans qui la montent passent les mots du nouveau contrat', () => {
    // Un composant partagé dont on change la signature laisse deux appelants
    // verts et un rouge si on ne les COMPTE pas (D104).
    for (const chemin of ECRANS_A_ETAGERE) {
      const source = nu(lire(chemin));
      expect(source).toContain('<PhotoShelf');
      expect(source).toMatch(/ajouter:\s*t\(/);
      expect(source).toMatch(/annuler:\s*t\(/);
    }
  });
});

describe('D258 ② la feuille de choix est celle du SYSTÈME (D143)', () => {
  it('elle s’appuie sur `BottomSheet` d’`@expo/ui`, pas sur un calque dessiné', () => {
    expect(FEUILLE_NUE).toContain("from '@expo/ui'");
    expect(FEUILLE_NUE).toContain('<BottomSheet');
    // Un `Modal` React Native ici, ce serait redessiner voile et poignée.
    expect(FEUILLE_NUE).not.toContain('<Modal');
  });

  it('**elle enveloppe son contenu dans `RNHostView`** — sans quoi rien ne répond (D148 1D)', () => {
    /**
     * `@expo/ui` 58 monte l'hôte de la feuille avec `pointerEvents: "none"` :
     * le chrome natif reste vivant, le sous-arbre React Native hébergé ne
     * reçoit AUCUN toucher. Payé une fois sur les DEUX plateformes ; on ne le
     * redécouvre pas.
     */
    expect(FEUILLE_NUE).toContain('<RNHostView>');
    const dedans = FEUILLE_NUE.indexOf('<RNHostView>');
    expect(dedans).toBeGreaterThan(0);
    expect(FEUILLE_NUE.indexOf('<Pressable')).toBeGreaterThan(dedans);
  });

  it('elle NE fixe PAS de détente : deux rangées se dimensionnent sur leur contenu', () => {
    // *Une feuille à demi écran pour deux lignes annonce un contenu qu'elle
    // n'a pas.* `snapPoints` absent = auto-dimensionnement (lu dans le type).
    expect(FEUILLE_NUE).not.toContain('snapPoints');
  });

  it('l’appareil photo est la PREMIÈRE rangée — on est devant le colis', () => {
    expect(FEUILLE_NUE.indexOf("choisir('camera')")).toBeLessThan(
      FEUILLE_NUE.indexOf("choisir('photothèque')")
    );
  });

  it('elle porte une sortie EXPLICITE, pas seulement le geste de glissement', () => {
    // *Une sortie qui n'existe que sur un geste est un raccourci, pas une
    // sortie* (D103).
    expect(FEUILLE_NUE).toContain('textes.annuler');
  });

  it('et elle ferme AVANT d’ouvrir l’appareil : deux modales qui se croisent, iOS en avale une', () => {
    const corps = FEUILLE_NUE.slice(FEUILLE_NUE.indexOf('const choisir'));
    expect(corps.indexOf('onFermerAction()')).toBeLessThan(corps.indexOf('onChoisirAction(source)'));
  });
});

describe('D258 ③ le ruban du parcours : toujours là, jamais actionnable', () => {
  it('l’écran de remise le MONTE — c’est le point de la demande', () => {
    expect(REMISE).toContain('<RubanDuParcours');
    expect(REMISE).toContain('parcoursAffiche(confirmes)');
  });

  it('il est monté SANS condition : « il doit toujours apparaître »', () => {
    /**
     * La tranche part du ruban et remonte : un `?` ou un `&&` juste avant le
     * composant signerait un affichage conditionnel. On vise l'USAGE (une
     * condition), pas une orthographe.
     */
    const avant = REMISE.slice(Math.max(0, REMISE.indexOf('<RubanDuParcours') - 220),
                               REMISE.indexOf('<RubanDuParcours'));
    expect(avant.length).toBeGreaterThan(100);
    expect(avant).not.toMatch(/[?&]{1,2}\s*\(\s*$/);
    expect(avant).not.toContain('parcoursTermine');
  });

  it('sa hauteur dessinée est CELLE DU BUDGET, et c’est la fiche qui tient le pont', () => {
    /**
     * Un module pur ne peut pas importer un composant (frontière A223), et un
     * composant ne doit pas réécrire un nombre du budget — *une source de
     * vérité qu'on n'importe pas est un commentaire* (D110). La fiche lit donc
     * la constante du composant dans son TEXTE et la confronte au modèle.
     */
    const declaree = /HAUTEUR_DU_RUBAN = (\d+)/.exec(RUBAN)?.[1];
    expect(declaree).toBeDefined();
    expect(Number(declaree)).toBe(HAUTEURS.rangeeDuParcours);
    expect(RUBAN).toContain('height: HAUTEUR_DU_RUBAN');
  });

  it('il n’a PAS de titre de section — un titre coûterait 54 pt pour redire les pastilles', () => {
    const bloc = REMISE.slice(REMISE.indexOf('styles.ruban'), REMISE.indexOf('<RubanDuParcours'));
    expect(bloc.length).toBeGreaterThan(50);
    expect(bloc).not.toContain('<Section');
  });

  it('chaque libellé de cran a sa clé dans les DEUX dictionnaires', () => {
    // Une clé CALCULÉE (`parcours.steps.${cran}`) échappe à `tsc` comme au
    // contrôle i18n de la CI, qui compare FR et EN entre eux (D83).
    for (const locale of ['fr', 'en']) {
      const d = JSON.parse(lire(join(MESSAGES, locale, 'deliver.json'))) as {
        parcours: { steps: Record<string, string>; statuses: Record<string, string> };
      };
      for (const cran of CRANS) expect(d.parcours.steps[cran]?.length).toBeGreaterThan(2);
      for (const etat of ETATS_DE_CRAN) expect(d.parcours.statuses[etat]?.length).toBeGreaterThan(1);
    }
  });

  it('les libellés du ruban sont COURTS — un mot qui déborde en ferait deux rangées', () => {
    /**
     * Trois colonnes égales sur l'iPhone SE : 320 pt moins 2 × 24 de gouttière,
     * soit ~90 pt par colonne. À 13 px (`type="small"`), on tient environ
     * quinze caractères. La fiche vise la contrainte, pas le mot choisi.
     */
    for (const locale of ['fr', 'en']) {
      const d = JSON.parse(lire(join(MESSAGES, locale, 'deliver.json'))) as {
        parcours: { steps: Record<string, string> };
      };
      for (const cran of CRANS) expect(d.parcours.steps[cran].length).toBeLessThanOrEqual(15);
    }
  });

  it('et les libellés d’ACTION de la page du deal restent des phrases — ce sont deux objets', () => {
    // `myDeals.detail.jalons.steps` dit « Je suis à l'aéroport avec le colis » :
    // c'est un geste à poser. Le ruban dit un ÉTAT. Les confondre donnerait soit
    // un bouton sibyllin, soit un ruban qui déborde.
    const d = JSON.parse(lire(join(MESSAGES, 'fr', 'myDeals.json'))) as {
      detail: { jalons: { steps: Record<string, string> } };
    };
    for (const cran of CRANS) expect(d.detail.jalons.steps[cran].length).toBeGreaterThan(15);
  });
});

describe('D258 ④ ce que ce lot n’a PAS touché, et qui tenait par une raison écrite', () => {
  it('l’ordre reste PHOTO → CODE : le code est irréversible (D219, D242)', () => {
    expect(REMISE.indexOf("t('photosTitle')")).toBeLessThan(REMISE.indexOf("t('codeTitle')"));
  });

  it('rien n’est replié : un acte irréversible ne valide pas ce qu’on ne voit pas (D223)', () => {
    for (const mot of ['Collapsible', 'DisclosureGroup', 'accordeon', 'replie']) {
      expect(REMISE).not.toContain(mot);
    }
  });

  it('le ruban ne remet AUCUN geste de jalon sur cet écran (D219)', () => {
    // Le geste vit sur la page du deal. Deux endroits qui écrivent la même
    // donnée finissent par en avoir deux vérités.
    expect(REMISE).not.toContain('confirmerLeJalon');
    expect(REMISE).not.toContain('jalonEnvoyable');
  });

  it('la photo reste FACULTATIVE : elle ne garde pas le code (A76)', () => {
    expect(REMISE).not.toMatch(/photos\.length\s*===?\s*0\s*\)?\s*return/);
  });
});
