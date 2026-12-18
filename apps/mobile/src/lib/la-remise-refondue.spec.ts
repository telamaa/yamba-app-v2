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
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { COTE_DE_LA_TUILE, tuileAssezGrande } from './tuile-de-photo';
import { sansCommentaires } from '@packages/source/sans-commentaires'; // R48.1


const RACINE = resolve(__dirname, '..');
const MESSAGES = resolve(__dirname, '..', '..', 'messages');
const lire = (chemin: string) => readFileSync(chemin, 'utf8');

const ETAGERE = lire(join(RACINE, 'components', 'photo-shelf.tsx'));
const ETAGERE_NUE = sansCommentaires(ETAGERE);
const FEUILLE = lire(join(RACINE, 'components', 'choix-de-source-photo.tsx'));
const FEUILLE_NUE = sansCommentaires(FEUILLE);
const REMISE = sansCommentaires(lire(join(RACINE, 'app', 'deal', '[id]', 'deliver.tsx')));

/** Les trois écrans qui montent l'étagère — comptés, jamais supposés. */
const ECRANS_A_ETAGERE = [
  join(RACINE, 'app', 'deal', '[id]', 'deliver.tsx'),
  join(RACINE, 'app', 'deal', '[id]', 'pickup.tsx'),
  join(RACINE, 'app', 'shipment', '[id]', 'report.tsx'),
];

describe('D258 ① UN SEUL bouton de photo, et il ne peut plus passer à la ligne', () => {
  /**
   * **R48.1 / D337 — LA FORME A CHANGÉ, LE FOND NON.** D258 demandait *« un seul
   * bouton, au clic soit on prend la photo soit on en choisit dans la galerie »* :
   * l'invite dit l'**intention**, la source se choisit **après**, dans la feuille.
   * **Cette raison-là tient toujours** — c'est la FORME de l'invite qui est
   * devenue la tuile pointillée des cinq écrans.
   *
   * La fiche épingle donc le fond (une seule invite, aucune source au point
   * d'appel) et non le dessin, *qui a déjà changé une fois*.
   */
  it('l’étagère n’offre qu’UNE invite, et elle ne nomme aucune source', () => {
    // Restent, sur une PHOTO et non sur la source : le réessai et la croix.
    const pressables = [...ETAGERE_NUE.matchAll(/accessibilityRole="button"/g)];
    expect(pressables.length).toBe(2);
    expect(ETAGERE_NUE).toContain('<TuileDAjoutDePhoto');
    expect(ETAGERE_NUE).toContain('nomAccessible={textes.ajouter}');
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

  /**
   * **ET LA TUILE DÉPASSE LE PLANCHER TACTILE**, comme le bouton qu'elle
   * remplace : 84 pt de côté contre les 44 exigés. On lit la constante du
   * composant partagé plutôt que de la recopier (D110).
   */
  it('et la tuile tient le plancher tactile, largement', () => {
    expect(tuileAssezGrande(COTE_DE_LA_TUILE)).toBe(true);
    const tuile = lire(join(RACINE, 'components', 'ui', 'tuile-dajout-de-photo.tsx'));
    expect(tuile).toContain("borderStyle: 'dashed'");
    // Le nom accessible est REQUIS par la signature : un `+` seul ne se nomme pas.
    expect(tuile).toMatch(/nomAccessible:\s*string;/);
  });

  /**
   * **LA TUILE EST LA MÊME POUR LES CINQ ÉCRANS, et plus un style local.**
   * `booking/content.tsx` la déclarait en privé (`thumbAdd`) pendant que quatre
   * autres écrans montraient un bouton. *Une incohérence de charte ne se lit pas,
   * elle se compte* (D105).
   */
  it('les cinq écrans d’ajout passent par la même tuile', () => {
    const tunnel = sansCommentaires(lire(join(RACINE, 'app', 'booking', 'content.tsx')));
    expect(tunnel).toContain('<TuileDAjoutDePhoto');
    expect(tunnel).not.toContain('thumbAdd');
    // Et les quatre autres passent par l'étagère, qui la monte.
    for (const chemin of ECRANS_A_ETAGERE) expect(sansCommentaires(lire(chemin))).toContain('<PhotoShelf');
    expect(ECRANS_A_ETAGERE.length).toBeGreaterThanOrEqual(3);
  });

  it('les TROIS écrans qui la montent passent les mots du nouveau contrat', () => {
    // Un composant partagé dont on change la signature laisse deux appelants
    // verts et un rouge si on ne les COMPTE pas (D104).
    for (const chemin of ECRANS_A_ETAGERE) {
      const source = sansCommentaires(lire(chemin));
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

describe('R47.1 — le ruban du parcours A QUITTÉ l’écran de remise', () => {
  /**
   * **CETTE SECTION EST LE RETOURNEMENT DE D258 ③, et elle le dit.**
   *
   * D258 exigeait la présence du ruban, *« demandé mot pour mot »* le 10/12 :
   * « il doit toujours apparaître mais en lecture seule ». Le 15/12, le même
   * utilisateur a demandé l'inverse — *« on a validé de sortir le suivi de cette
   * page »* — après avoir vu l'écran.
   *
   * *Un effet d'interface ne se raisonne pas, il se regarde* (D98). La fiche
   * change donc de sens **avec sa raison**, au lieu d'être supprimée en silence :
   * c'est ce qui permettra, dans six mois, de savoir que l'absence est une
   * décision et non un oubli.
   *
   * **Et ce qui N'EST PAS retourné** : la contre-fiche qui interdit une PORTE vers
   * le journal depuis cet écran. *On ne met pas une porte dans un couloir qu'on
   * demande de terminer* — elle vit dans `parcours-du-colis.spec.ts` ⑥.
   */
  it('l’écran ne monte plus aucun ruban', () => {
    expect(REMISE).not.toContain('RubanDuParcours');
    expect(REMISE).not.toContain('parcoursAffiche');
    expect(REMISE).not.toContain('cransPoses');
  });

  /**
   * **ET LE COMPOSANT A ÉTÉ SUPPRIMÉ, pas laissé orphelin.** Plus personne ne le
   * montait : *un composant que personne n'importe est un commentaire* (D110), et
   * *une dette morte ressemble à une décision* (D100).
   */
  it('le composant et sa règle n’existent plus du tout', () => {
    for (const chemin of [
      'components/ui/ruban-du-parcours.tsx',
      'lib/parcours-de-la-remise.ts',
    ]) {
      expect(existsSync(join(RACINE, chemin))).toBe(false);
    }
  });

  /** Les mots du ruban sont partis avec lui, des DEUX dictionnaires. */
  it.each(['fr', 'en'])('%s ne garde aucune clé orpheline du ruban', (locale) => {
    const d = JSON.parse(lire(join(MESSAGES, locale, 'deliver.json'))) as Record<string, unknown>;
    expect(d.parcours).toBeUndefined();
  });

  /**
   * **LE SUIVI N'A PAS DISPARU : IL A DÉMÉNAGÉ.** La page verticale existe, et
   * c'est elle qui porte désormais le parcours — *sortir quelque chose d'un écran
   * n'est acceptable que si on peut dire où il est allé.*
   */
  it('la page verticale du suivi existe, et la porte est sur la page du deal', () => {
    expect(existsSync(join(RACINE, 'app', 'deal', '[id]', 'suivi.tsx'))).toBe(true);
    expect(lire(join(RACINE, 'app', 'deal', '[id]', 'index.tsx'))).toContain(
      "pathname: '/deal/[id]/suivi'",
    );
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
