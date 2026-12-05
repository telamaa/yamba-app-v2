/**
 * liste-et-recours.spec.ts — la grammaire qu'on importe, le recours qui reste
 * ============================================================================
 * Deux constats de la recette du 05/12, deux formes du même geste : prendre
 * une forme ailleurs sans prendre ce qui la fait marcher.
 *
 * ── ① LA FEUILLE DE FILTRES DESSINAIT À LA MAIN LA LISTE DU DÉPÔT ───────────
 * Son commentaire revendique « **la grammaire du système** : une liste
 * groupée, libellé à gauche, coche à droite — celle des Réglages d'iOS et des
 * listes Material ». Mesuré sur la capture : la liste de tri a un pas de
 * **48 pt**, celle des poids de **56,7 pt** — *même style de rangée, deux pas,
 * dans une seule feuille*, parce qu'un conteneur ajoutait un `gap` par-dessus
 * — et **aucune des deux ne porte de séparateur**. `BlocDeReglages` porte les
 * trois depuis D149, et son `retrait` est une prop depuis D150 1G
 * *précisément* pour les listes sans icône de tête.
 *
 * **Le défaut est de la famille de D204** : un commentaire qui affirme ce que
 * le rendu ne livre pas. Et de celle de D110 : *une source de vérité qu'on
 * n'importe pas est un commentaire.*
 *
 * ── ② LE DRAPEAU ÉTAIT UNE AFFORDANCE DE SURVOL SUR UN ÉCRAN SANS SURVOL ────
 * Le site met le drapeau DANS la rangée de la bulle, en `opacity-60
 * group-hover:opacity-100` : il n'existe que sous le pointeur. Le téléphone en
 * a recopié le balisage, mais sa rangée de bulle est une COLONNE — le bouton
 * est tombé sous la bulle, 6 pt d'encre sans libellé, cible de 32 × 36 pt,
 * sous les 44 pt de la HIG comme sous les 48 dp de Material.
 *
 * Le geste équivalent, sans pointeur, est l'appui long — qui vivait déjà sur
 * cette bulle. Un geste, un menu. **Mais un appui long n'est pas atteignable à
 * un lecteur d'écran** : la bulle déclare donc l'action. *Un recours qui
 * n'existe que sur un geste caché est un raccourci, pas un recours* (D103,
 * transposée du clavier au doigt).
 *
 * La fiche tient les DEUX moitiés : le drapeau est parti, **et** le recours
 * est resté. Une fiche qui ne tiendrait que la première serait verte le jour
 * où le signalement disparaîtrait entièrement.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { HAUTEUR_DE_RANGEE } from './gabarit-de-reglages';

const RACINE = resolve(__dirname, '..');
const lire = (chemin: string) => readFileSync(join(RACINE, chemin), 'utf8');
const sansCommentaires = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');

const ACCUEIL = sansCommentaires(lire('app/(tabs)/index.tsx'));
const CONVERSATION = sansCommentaires(lire('app/conversation/[id].tsx'));
const RANGEE_DE_CHOIX = lire('components/ui/rangee-de-choix.tsx');

describe('la feuille de filtres emploie la liste groupée du dépôt', () => {
  it('ses deux listes de choix passent par le bloc, pas par un style maison', () => {
    for (const liste of ['SORT_OPTIONS.map', 'PARCEL_PRESETS_KG.map']) {
      const debut = ACCUEIL.indexOf(liste);
      expect(debut).toBeGreaterThan(-1);
      // Le bloc qui ouvre juste avant la boucle : on remonte jusqu'à lui.
      const avant = ACCUEIL.slice(Math.max(0, debut - 400), debut);
      expect(avant).toContain('<BlocDeReglages');
      const corps = ACCUEIL.slice(debut, debut + 500);
      expect(corps).toContain('<RangeeDeChoix');
    }
  });

  it("ne redessine plus de rangée de choix : plus un seul `checkmark` à la main", () => {
    expect(ACCUEIL).not.toContain('name="checkmark"');
  });

  it("n'a plus de style de rangée dessiné à la main dans la feuille", () => {
    expect(ACCUEIL).not.toMatch(/\bsortRow\b/);
    expect(ACCUEIL).not.toMatch(/\bsheetHint\b/);
  });

  it('passe `retrait={0}` — une liste sans icône de tête part du bord du contenu', () => {
    expect(ACCUEIL).toMatch(/<BlocDeReglages[^>]*retrait=\{0\}/s);
  });
});

describe('la rangée de choix tient sa hauteur du gabarit, pas d’un nombre écrit', () => {
  it('lit `HAUTEUR_DE_RANGEE` au lieu de recopier 44', () => {
    expect(RANGEE_DE_CHOIX).toContain('HAUTEUR_DE_RANGEE');
  });

  it("n'écrit AUCUNE hauteur en dur — la leçon du `BackButton` sans prop `size` (D105)", () => {
    const nu = sansCommentaires(RANGEE_DE_CHOIX);
    expect(nu).not.toMatch(/(minHeight|height):\s*\d/);
  });

  it("et c'est bien la hauteur de rangée du système", () => {
    expect(HAUTEUR_DE_RANGEE).toBe(44);
  });

  it("n'expose ni géométrie ni couleur dans sa signature", () => {
    const signature = RANGEE_DE_CHOIX.slice(
      RANGEE_DE_CHOIX.indexOf('ProprietesDeRangeeDeChoix = {'),
      RANGEE_DE_CHOIX.indexOf('export function RangeeDeChoix')
    );
    expect(signature.length).toBeGreaterThan(20);
    for (const interdit of ['taille', 'couleur', 'hauteur', 'style']) {
      expect(signature).not.toContain(`${interdit}?`);
    }
  });
});

describe('le recours a quitté le fil sans quitter le produit', () => {
  it('plus aucun drapeau orphelin sous les bulles', () => {
    expect(CONVERSATION).not.toContain('flag-outline');
  });

  it('le signalement vit dans le menu de l’appui long', () => {
    const menu = CONVERSATION.slice(
      CONVERSATION.indexOf('const ouvrirLeMenuDeLaBulle'),
      CONVERSATION.indexOf('return (', CONVERSATION.indexOf('const ouvrirLeMenuDeLaBulle'))
    );
    expect(menu).toContain("t('report.action')");
    expect(menu).toContain('onSignalerAction');
    // Seulement sur la bulle de l'AUTRE : D117 bis interdit de désigner
    // quelqu'un du doigt sur sa propre bulle.
    expect(menu).toContain('mienne');
  });

  it("et reste atteignable sans l'appui long : l'action est DÉCLARÉE", () => {
    expect(CONVERSATION).toMatch(/accessibilityActions=\{[^}]*report\.action/s);
    expect(CONVERSATION).toContain('onAccessibilityAction');
  });

  it('la feuille de signalement est toujours branchée — le recours existe encore', () => {
    expect(CONVERSATION).toContain('<MessageReportSheet');
    expect(CONVERSATION).toContain('setASignaler');
  });

  it("l'indice d'accessibilité dit ce que le geste fait sur la bulle de l'autre", () => {
    expect(CONVERSATION).toContain('heure.indiceAppuiLongAutre');
  });
});
