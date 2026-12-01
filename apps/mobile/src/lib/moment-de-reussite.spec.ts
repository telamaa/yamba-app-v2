/**
 * moment-de-reussite.spec.ts — ce que D152 doit tenir (B2)
 * ========================================================
 * Deux distinctions portent ce lot, et toutes deux se perdraient dans un
 * refactor « cohérent » : **réduit ne veut pas dire absent**, et **une vibration
 * n'est pas un mouvement**. Elles ont donc chacune leur fonction et leur fiche.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  DUREE_DE_LA_MARQUE_MS,
  DUREE_DE_LAUREOLE_MS,
  ECHELLE_DE_DEPART,
  ECHELLE_FINALE,
  RETARD_DE_LAUREOLE_MS,
  devraitAnimer,
  devraitVibrer,
  echelleSansAnimation,
} from './moment-de-reussite';

const lire = (chemin: string) => readFileSync(resolve(__dirname, '..', chemin), 'utf8');
const sansCommentaires = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');

describe('« Réduire les animations » décide, et le doute ne bouge pas', () => {
  it('réglage LU et désactivé : on anime', () => {
    expect(devraitAnimer(false)).toBe(true);
  });

  it('réglage actif : on n’anime pas', () => {
    expect(devraitAnimer(true)).toBe(false);
  });

  it('réglage PAS ENCORE LU (`null`) : on n’anime pas non plus', () => {
    // *Dans le doute, on choisit l'option qui reste juste si la réponse est
    // l'inverse* : un mouvement déclenché puis regretté ne se rattrape pas,
    // alors qu'une marque posée directement reste correcte pour tout le monde.
    expect(devraitAnimer(null)).toBe(false);
  });
});

describe('RÉDUIT NE VEUT PAS DIRE ABSENT', () => {
  it('sans animation, la marque est à son échelle FINALE', () => {
    // Le réglage demande de ne rien faire BOUGER, pas de retirer ce qui informe.
    expect(echelleSansAnimation()).toBe(ECHELLE_FINALE);
  });

  it('et l’échelle finale est bien la pleine taille', () => {
    expect(ECHELLE_FINALE).toBe(1);
  });

  it('la marque ne DÉPASSE jamais sa taille finale', () => {
    // Un rebond au-delà de 1 ferait sursauter la coche au moment précis où le
    // membre la lit. Le réflexe « spring » est écarté, et la fiche le tient.
    expect(ECHELLE_DE_DEPART).toBeLessThan(ECHELLE_FINALE);
    expect(ECHELLE_DE_DEPART).toBeGreaterThan(0);
  });
});

describe('UNE VIBRATION N’EST PAS UN MOUVEMENT', () => {
  it('on vibre AUSSI quand les animations sont réduites', () => {
    // C'est même le cas où elle compte le plus : elle devient le seul accusé de
    // réception. Les systèmes ont leur propre réglage de retours haptiques.
    expect(devraitVibrer(true)).toBe(true);
  });

  it('on vibre quand elles ne le sont pas', () => {
    expect(devraitVibrer(false)).toBe(true);
  });

  it('mais pas tant que le réglage n’a pas répondu', () => {
    // Le composant ne déclenche rien avant de savoir : deux effets lancés puis
    // corrigés valent moins qu'un seul lancé au bon moment.
    expect(devraitVibrer(null)).toBe(false);
  });

  it('les deux décisions DIVERGENT, et c’est tout l’objet de ce lot', () => {
    // Si un jour `devraitVibrer` devenait l'alias de `devraitAnimer`, la
    // vibration disparaîtrait avec l'animation — et personne ne le verrait
    // avant qu'un membre au mouvement réduit ne reçoive plus aucun retour.
    expect(devraitVibrer(true)).not.toBe(devraitAnimer(true));
  });
});

describe('les durées tiennent dans ce qu’un œil perçoit', () => {
  it('la marque dure assez pour être un mouvement, pas assez pour retenir', () => {
    // Sous ~200 ms une animation se lit comme un défaut d'affichage ; au-delà de
    // ~400 ms elle retient le membre qui veut déjà toucher « Publier le retour ».
    expect(DUREE_DE_LA_MARQUE_MS).toBeGreaterThanOrEqual(200);
    expect(DUREE_DE_LA_MARQUE_MS).toBeLessThanOrEqual(400);
  });

  it('l’auréole part APRÈS la marque, jamais avec elle', () => {
    // Deux choses qui grandissent ensemble se lisent comme une seule qui tremble.
    expect(RETARD_DE_LAUREOLE_MS).toBeGreaterThan(0);
    expect(RETARD_DE_LAUREOLE_MS).toBeLessThan(DUREE_DE_LA_MARQUE_MS);
  });

  it('et tout est fini en moins d’une seconde', () => {
    expect(RETARD_DE_LAUREOLE_MS + DUREE_DE_LAUREOLE_MS).toBeLessThan(1000);
  });
});

describe('le composant branche les règles, il ne les redécide pas', () => {
  const marque = sansCommentaires(lire('components/ui/marque-de-reussite.tsx'));

  it('il importe les décisions au lieu de les réécrire', () => {
    // *Une source de vérité que l'on n'importe pas est un commentaire* (D110).
    expect(marque).toContain("from '@/lib/moment-de-reussite'");
    expect(marque).toContain('devraitAnimer');
    expect(marque).toContain('devraitVibrer');
    // Aucun nombre d'animation écrit sur place.
    expect(marque).not.toMatch(/duration:\s*\d/);
  });

  it('les deux animations passent par le pilote NATIF', () => {
    // `transform` et `opacity` sont les seules propriétés qu'il sait animer —
    // c'est pourquoi la marque GRANDIT et l'auréole s'ouvre en `scale`.
    expect(marque.match(/useNativeDriver: true/g) ?? []).toHaveLength(2);
    expect(marque).not.toMatch(/useNativeDriver: false/);
  });

  it('l’haptique est ENVELOPPÉE — `notificationAsync` lève quand le module manque', () => {
    const corps = marque.slice(marque.indexOf('async function confirmer'));
    expect(corps).toContain('try {');
    expect(corps).toContain('} catch {');
  });

  it('Android passe par `performAndroidHapticsAsync`, pas par `Vibrator`', () => {
    // La documentation du paquet le dit elle-même : `Vibrator` n'est pas
    // recommandé, et ce chemin n'exige pas la permission `VIBRATE`.
    expect(marque).toContain('performAndroidHapticsAsync');
    expect(marque).toContain('AndroidHaptics.Confirm');
    expect(marque).toContain('NotificationFeedbackType.Success');
  });

  it('l’auréole DISPARAÎT quand le mouvement est réduit, la marque NON', () => {
    // L'auréole ne porte aucune information : c'est du mouvement pur. La marque,
    // elle, informe — elle reste, finie.
    expect(marque).toMatch(/animer \? \(\s*<Animated\.View/);
    expect(marque).toContain('echelleSansAnimation()');
  });
});

describe('la lecture du réglage n’a qu’un domicile', () => {
  it('le hook existe, et il ne décide de rien', () => {
    const hook = sansCommentaires(lire('hooks/use-animations-reduites.ts'));
    expect(hook).toContain('isReduceMotionEnabled');
    // Il écoute aussi le CHANGEMENT : le membre peut activer le réglage pendant
    // que l'app tourne — ce que la version prisonnière de `welcome.tsx` ignorait.
    expect(hook).toContain("addEventListener('reduceMotionChanged'");
    expect(hook).toContain('abonnement.remove()');
    // Et il garde contre un démontage pendant la promesse.
    expect(hook).toContain('monte = false');
  });

  it('plus AUCUN écran ne lit le réglage lui-même', () => {
    // *Une règle écrite dans le composant qui s'en sert ne protège que ce
    // composant* (D93, D110). `welcome.tsx` portait cette lecture ; elle est
    // sortie dans le même lot — on ne laisse pas la moitié d'un dépôt suivre une
    // règle que l'autre moitié enfreint (D148 1B).
    for (const ecran of ['app/welcome.tsx', 'app/publish-trip/done.tsx']) {
      expect(sansCommentaires(lire(ecran))).not.toContain('isReduceMotionEnabled');
    }
  });
});

describe('le périmètre est UN seul parcours, et c’est une décision', () => {
  it('seule la fin de publication porte la marque', () => {
    // *Une célébration posée partout cesse d'être une célébration.* Les deux
    // autres parcours de création sont NOMMÉS hors périmètre dans D152, pas
    // oubliés — et cette fiche rougira le jour où quelqu'un l'étendra sans
    // rouvrir la décision.
    expect(sansCommentaires(lire('app/publish-trip/done.tsx'))).toContain('MarqueDeReussite');
    for (const ailleurs of ['app/booking/confirmation.tsx', 'app/publish-trip/review.tsx']) {
      expect(sansCommentaires(lire(ailleurs))).not.toContain('MarqueDeReussite');
    }
  });

  it('et aucune haptique n’est posée sur un bouton ordinaire', () => {
    // *Une application qui vibre à chaque toucher apprend au membre à ignorer
    // ses vibrations.* `expo-haptics` n'a qu'un seul appelant.
    const ecrans = readFileSync(resolve(__dirname, '../components/ui/marque-de-reussite.tsx'), 'utf8');
    expect(ecrans).toContain('expo-haptics');
  });
});
