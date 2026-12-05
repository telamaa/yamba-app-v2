/**
 * trajet-en-ligne.spec.ts — l'itinéraire prend la route (D229).
 * ================================================================
 * **La fiche qui compte est la ②** : elle tient la durée totale de la séquence
 * aux DEUX bornes de la fenêtre demandée (1,5 à 2,5 s). Un effet se règle
 * durée par durée, et chaque réglage est défendable seul ; c'est la SOMME qui
 * déborde, et personne ne l'additionne en relisant.
 *
 * *Un effet qui s'allonge d'un réglage à l'autre finit par faire attendre.*
 *
 * Et elle vérifie un total CALCULÉ, jamais recopié : un nombre figé ici se
 * périmerait au premier réglage de durée, et rougirait sans dire lequel.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  DUREE_DES_VILLES_MS,
  DUREE_DE_LA_LIGNE_MS,
  DUREE_DE_LAUREOLE_MS,
  RETARD_DE_LAUREOLE_MS,
  SEQUENCE_MAX_MS,
  SEQUENCE_MIN_MS,
  devraitAnimer,
  devraitVibrer,
  dureeTotaleDeLaSequenceMs,
  etatFinalApresInterruption,
  traceDeLaLigne,
} from '@/lib/moment-de-reussite';

const MOBILE = resolve(__dirname, '../..');
const COMPOSANT = join(MOBILE, 'src/components/ui/trajet-en-ligne.tsx');
const ECRAN = join(MOBILE, 'src/app/publish-trip/done.tsx');

/* ─────────────────────────────────────────────────────────────────────── */

describe('① les durées descendent du paquet partagé', () => {
  it('aucune n’est nulle ni négative', () => {
    for (const duree of [DUREE_DES_VILLES_MS, DUREE_DE_LA_LIGNE_MS]) {
      expect(duree).toBeGreaterThan(0);
    }
  });

  it('les villes arrivent AVANT le trait — on sait d’où il part', () => {
    expect(DUREE_DES_VILLES_MS).toBeLessThan(DUREE_DE_LA_LIGNE_MS);
  });

  it('le trait dure assez pour qu’on le voie SE TRACER', () => {
    // En dessous de ~200 ms, un mouvement n'est pas perçu comme un mouvement
    // mais comme un défaut d'affichage (même seuil que la marque, D152).
    expect(DUREE_DE_LA_LIGNE_MS).toBeGreaterThanOrEqual(400);
  });
});

describe('② LA GARDE — la séquence tient dans sa fenêtre, aux deux bornes', () => {
  it('le total est bien la SOMME des quatre temps, pas un nombre recopié', () => {
    expect(dureeTotaleDeLaSequenceMs()).toBe(
      DUREE_DES_VILLES_MS + DUREE_DE_LA_LIGNE_MS + RETARD_DE_LAUREOLE_MS + DUREE_DE_LAUREOLE_MS
    );
  });

  it('il ne descend pas sous 1,5 s — en dessous, l’effet n’a pas eu lieu', () => {
    expect(dureeTotaleDeLaSequenceMs()).toBeGreaterThanOrEqual(SEQUENCE_MIN_MS);
  });

  it('il ne dépasse pas 2,5 s — au-dessus, c’est une attente', () => {
    expect(dureeTotaleDeLaSequenceMs()).toBeLessThanOrEqual(SEQUENCE_MAX_MS);
  });

  it('CONTRE-ESSAI — une durée doublée ferait bien déborder la fenêtre', () => {
    // La preuve que la garde voit quelque chose : sans elle, rien n'empêche
    // d'allonger « juste un peu » le trait, quatre fois de suite.
    const debordement =
      DUREE_DES_VILLES_MS +
      DUREE_DE_LA_LIGNE_MS * 2 +
      RETARD_DE_LAUREOLE_MS +
      DUREE_DE_LAUREOLE_MS;
    expect(debordement).toBeGreaterThan(SEQUENCE_MAX_MS);
  });
});

describe('③ « Réduire les animations » : tracée, pas absente', () => {
  it('mouvement réduit → la ligne est à son état FINAL', () => {
    // *Le réglage demande de ne rien faire bouger, pas de retirer ce qui
    // informe.* Une ligne qui relie deux villes porte une information.
    expect(traceDeLaLigne(true)).toBe(1);
  });

  it('mouvement autorisé → elle part de zéro', () => {
    expect(traceDeLaLigne(false)).toBe(0);
  });

  it('réglage PAS ENCORE LU → tracée, et surtout pas animée', () => {
    // `null` veut dire « on ne sait pas » : un mouvement qu'on déclenche puis
    // qu'on devrait annuler est pire que pas de mouvement du tout.
    expect(devraitAnimer(null)).toBe(false);
    expect(traceDeLaLigne(null)).toBe(1);
  });

  it('et la VIBRATION ne suit pas ce réglage-là', () => {
    // *Une vibration n'est pas un mouvement* (D152 1C) : elle a son propre
    // réglage (« Vibrations », D217), et elle reste quand le mouvement part.
    expect(devraitVibrer(true)).toBe(true);
  });
});

describe('④ interruptible veut dire « saute à la fin », pas « annule »', () => {
  it('l’état après interruption est l’état d’ARRIVÉE', () => {
    // D220 ⑧ : l'état final est le même par tous les chemins. Si une
    // interruption rendait 0, toucher l'écran EFFACERAIT le trajet dessiné.
    expect(etatFinalApresInterruption()).toEqual({ ligne: 1, villes: 1 });
  });

  it('et il coïncide avec l’état « mouvement réduit »', () => {
    expect(etatFinalApresInterruption().ligne).toBe(traceDeLaLigne(true));
  });
});

describe('⑤ ce que le composant et l’écran ne font PAS', () => {
  it('le composant n’importe pas `expo-haptics` — l’haptique a un service', () => {
    // D217 : `@/lib/haptique` est le SEUL importateur du dépôt, parce qu'il
    // porte le réglage « Vibrations » et avale l'erreur d'un appareil sans
    // moteur haptique. On vise l'USAGE, jamais l'orthographe : le mot
    // apparaîtrait dans un commentaire sans que rien ne soit importé.
    const source = readFileSync(COMPOSANT, 'utf8');
    expect(source).not.toMatch(/^\s*import .* from 'expo-haptics'/m);
  });

  it('il anime `transform` et `opacity`, jamais une LARGEUR', () => {
    // Le pilote natif ne sait animer que ces deux-là ; une largeur repasse par
    // le pont JavaScript et saute sur un écran qui vient d'appeler le réseau.
    const source = readFileSync(COMPOSANT, 'utf8');
    expect(source).toMatch(/useNativeDriver:\s*true/);
    expect(source).toMatch(/scaleX/);
  });

  it('la séquence est DÉCORATIVE pour un lecteur d’écran', () => {
    // Les deux villes sont déjà dites par le titre et la ligne de trajet juste
    // dessous : les annoncer ici ferait entendre un bégaiement.
    const source = readFileSync(COMPOSANT, 'utf8');
    expect(source).toMatch(/accessibilityElementsHidden/);
  });

  it('l’écran de fin garde la célébration de MAISON — elle n’est pas remplacée', () => {
    // D220 : elle a été arbitrée en recette et elle est partagée avec la remise
    // du colis et le site. *Remplacer l'effet ici seulement ferait diverger
    // trois écrans qu'un lot a mis d'accord.*
    const source = readFileSync(ECRAN, 'utf8');
    expect(source).toMatch(/<MarqueDeReussite/);
    expect(source).toMatch(/<VoleeDePastilles/);
    expect(source).toMatch(/<TrajetEnLigne/);
  });

  it('et le partage ne promet AUCUNE page tant qu’aucun domaine n’existe', () => {
    // D214 : le lien universel est une dette d'infrastructure. *Un partage qui
    // promet une page que personne ne peut ouvrir est pire qu'un partage
    // absent.* La fiche lit le MESSAGE, pas le code : c'est lui qui part.
    const fr = JSON.parse(readFileSync(join(MOBILE, 'messages/fr/publish.json'), 'utf8'));
    const en = JSON.parse(readFileSync(join(MOBILE, 'messages/en/publish.json'), 'utf8'));
    for (const message of [fr.done.shareMessage, en.done.shareMessage]) {
      expect(message).not.toMatch(/https?:\/\//);
      expect(message).not.toMatch(/\{url\}/);
    }
  });
});
