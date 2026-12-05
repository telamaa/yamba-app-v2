import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  DUREE_DU_TRACE_MS,
  HAUTEUR_DE_CRAN,
  devraitTracer,
  fractionRemplie,
  longueurDuRail,
  phraseVisible,
} from './trace-du-voyage';
import { MOTIFS_DE_VIBRATION } from './vibrations';

/**
 * un-voyage-qui-se-trace.spec.ts — LE TRACÉ, LA CÉLÉBRATION, ET CE QUI N'EST PAS AJOUTÉ (D220)
 * ==============================================================================================
 * Ce que ces fiches tiennent :
 *   ① la règle du rail — et l'erreur d'un tiers qu'elle évite ;
 *   ② les contraintes de la demande, toutes dans le module pur ;
 *   ③ la célébration est celle de MAISON, pas une seconde ;
 *   ④ un seul motif haptique ajouté, et l'entrée reste MUETTE.
 */

const MOBILE = resolve(__dirname, '../..');

const nu = (s: string): string =>
  s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

const code = (relatif: string): string => nu(readFileSync(join(MOBILE, relatif), 'utf8'));

const RAIL = 'src/components/ui/rail-du-voyage.tsx';
const REMISE = 'src/app/deal/[id]/deliver.tsx';
const PAGE = 'src/app/deal/[id]/index.tsx';

describe('① le rail compte des INTERVALLES, pas des crans', () => {
  it('trois crans font deux intervalles', () => {
    /**
     * **L'ERREUR D'UN TIERS, ÉVITÉE UNE FOIS POUR TOUTES.** Le rail va du
     * centre du PREMIER cran au centre du DERNIER : avec trois crans il
     * compte deux intervalles. Diviser par `total` remplirait le rail d'un
     * tiers de trop — ça se voit à l'œil, et ça se corrige ici.
     */
    expect(fractionRemplie(0, 3)).toBe(0);
    expect(fractionRemplie(1, 3)).toBe(0);
    expect(fractionRemplie(2, 3)).toBe(0.5);
    expect(fractionRemplie(3, 3)).toBe(1);
  });

  it('un compte aberrant ne déborde ni ne devient négatif', () => {
    // Le serveur peut servir un cran que l'app ne connaît pas encore.
    expect(fractionRemplie(7, 3)).toBe(1);
    expect(fractionRemplie(-2, 3)).toBe(0);
  });

  it('un seul cran n’a aucun rail à remplir', () => {
    expect(longueurDuRail(1)).toBe(0);
    expect(fractionRemplie(1, 1)).toBe(1);
    expect(fractionRemplie(0, 1)).toBe(0);
  });

  it('la longueur se CALCULE : aucune mesure d’écran', () => {
    /**
     * *Une géométrie fixe se calcule ; une géométrie mesurée se débogue* — et
     * un `onLayout` qui mesure zéro au premier rendu est un défaut que ce
     * dépôt a déjà payé (D103).
     */
    expect(longueurDuRail(3)).toBe(2 * HAUTEUR_DE_CRAN);
    expect(code(RAIL)).not.toContain('onLayout');
  });

  it('un cran fait au moins la cible tactile d’Apple', () => {
    expect(HAUTEUR_DE_CRAN).toBeGreaterThanOrEqual(44);
  });
});

describe('② les contraintes de la demande vivent dans le module PUR', () => {
  const base = { poses: 2, animationsReduites: false as boolean | null, dejaJoue: false };

  it('le tracé ne se joue QU’UNE fois par affichage', () => {
    expect(devraitTracer(base)).toBe(true);
    expect(devraitTracer({ ...base, dejaJoue: true })).toBe(false);
  });

  it('« Réduire les animations » le remplace par l’état final', () => {
    expect(devraitTracer({ ...base, animationsReduites: true })).toBe(false);
  });

  it('un réglage pas encore lu ne lance rien', () => {
    // Une animation lancée puis contredite est pire que son absence.
    expect(devraitTracer({ ...base, animationsReduites: null })).toBe(false);
  });

  it('sans aucun cran posé, il n’y a rien à tracer', () => {
    // Un point qui ne parcourt aucune distance est du mouvement pur.
    expect(devraitTracer({ ...base, poses: 0 })).toBe(false);
  });

  it('il dure bien moins que les 2 à 3 s demandées', () => {
    expect(DUREE_DU_TRACE_MS).toBeLessThanOrEqual(2000);
  });

  it('la phrase de valeur ne BOUGE pas : elle attend que le point soit posé', () => {
    // *On ne lit pas un texte en mouvement*, et VoiceOver ne le suit pas.
    expect(phraseVisible({ trace: true, traceFinie: false })).toBe(false);
    expect(phraseVisible({ trace: true, traceFinie: true })).toBe(true);
    // Et quand on ne trace pas, elle est là tout de suite : *le réglage
    // retire le mouvement, pas le sens.*
    expect(phraseVisible({ trace: false, traceFinie: false })).toBe(true);
  });

  it('le composant ne décide RIEN de tout cela', () => {
    const rail = code(RAIL);
    expect(rail).toContain('devraitTracer');
    expect(rail).toContain('fractionRemplie');
    expect(rail).toContain('longueurDuRail');
    // Aucune durée ni fraction écrite en dur dans l'écran.
    expect(rail).not.toMatch(/duration:\s*\d/);
  });

  it('il est interruptible au toucher, et interrompre n’est pas annuler', () => {
    const rail = code(RAIL);
    expect(rail).toContain('onPress={interrompre}');
    expect(rail).toContain('progression.setValue(1)');
  });

  it('UNE seule valeur animée, et elle passe par le pilote natif', () => {
    const rail = code(RAIL);
    expect((rail.match(/new Animated\.Value/g) ?? []).length).toBe(1);
    expect(rail).toContain('useNativeDriver: true');
    expect(rail).not.toContain('useNativeDriver: false');
  });

  it('le point ne porte aucune information : inerte et invisible aux lecteurs d’écran', () => {
    // WCAG 1.4.1 — les pastilles disent déjà ce que le point illustre.
    const rail = code(RAIL);
    expect(rail).toContain('pointerEvents="none"');
    expect(rail).toContain('accessibilityElementsHidden');
    expect(rail).toContain('importantForAccessibility="no-hide-descendants"');
  });

  it('le rail n’invente aucune couleur : il lit le thème', () => {
    const rail = code(RAIL);
    expect(rail).not.toMatch(/#[0-9a-fA-F]{6}/);
  });
});

describe('③ la célébration est celle de MAISON', () => {
  it('la remise réussie monte la marque ET la volée, comme la publication', () => {
    /**
     * *Deux célébrations dans une application, ce sont deux produits.* Et le
     * dépôt avait déjà la sienne, arbitrée en recette (D162) — proposer avant
     * de mesurer, c'est proposer contre ce qui existe.
     */
    const remise = code(REMISE);
    const publication = code('src/app/publish-trip/done.tsx');
    for (const piece of ['MarqueDeReussite', 'VoleeDePastilles', 'devraitLancerLaVolee']) {
      expect(remise).toContain(piece);
      expect(publication).toContain(piece);
    }
  });

  it('et la coche STATIQUE a disparu', () => {
    // Le défaut que D152 avait corrigé sur la publication, resté ici.
    const remise = code(REMISE);
    expect(remise).not.toContain('checkmark-circle-outline');
  });

  it('la suite annoncée est VRAIE, et elle a été lue côté serveur', () => {
    /**
     * `booking.delivered` part en outbox et `booking-emails.ts` l'adresse au
     * `SHIPPER`. *On n'écrit pas « il est prévenu » parce que c'est
     * rassurant : on l'écrit parce qu'on a lu le consommateur de l'événement.*
     */
    const emails = readFileSync(
      resolve(MOBILE, '../notification-service/src/emails/booking-emails.ts'),
      'utf8'
    );
    expect(emails).toMatch(/"booking\.delivered":\s*"SHIPPER"/);
    expect(code(REMISE)).toContain('donePrevenu');
    for (const langue of ['fr', 'en']) {
      const dict = JSON.parse(
        readFileSync(join(MOBILE, `messages/${langue}/deliver.json`), 'utf8')
      ) as Record<string, string>;
      expect(dict['donePrevenu']).toBeTruthy();
      expect(dict['donePrevenuNamed']).toBeTruthy();
    }
  });

  it('aucune invitation à noter n’est ajoutée ici — le droit appartient au serveur', () => {
    // La page de la réservation porte déjà l'entrée, conditionnée à
    // `peutNoter`. Un bouton qui pourrait recevoir un 403 contredirait la
    // règle non négociable du dépôt.
    expect(code(REMISE)).not.toMatch(/\/rate|peutNoter/);
    expect(code(PAGE)).toContain('peutNoter');
  });
});

describe('④ un seul motif ajouté, et l’entrée reste muette', () => {
  it('`error` est entré, `warning` et `celebration` non', () => {
    expect([...MOTIFS_DE_VIBRATION]).toEqual(['selection', 'success', 'error']);
  });

  it('et `error` a son appelant réel : le code refusé', () => {
    expect(code(REMISE)).toContain("vibrer('error')");
  });

  it('un cran posé vibre `selection`, et c’est un GESTE qui le déclenche', () => {
    /**
     * **L'ÉCART ASSUMÉ À LA PROPOSITION.** On avait proposé une vibration à
     * chaque cran traversé par le point lumineux. Mais le point traverse des
     * crans DÉJÀ posés : l'app vibrerait à chaque ouverture de la page.
     * *Une vibration qui ne répond à aucun geste est du bruit*, et un signal
     * toujours présent n'est pas un signal (D100).
     */
    const page = code(PAGE);
    expect(page).toContain("vibrer('selection')");
    // Le composant du rail, lui, ne vibre JAMAIS.
    expect(code(RAIL)).not.toContain('vibrer');
    expect(code(RAIL)).not.toContain('haptique');
  });

  it('le motif ajouté a sa traduction sur LES DEUX systèmes', () => {
    // La leçon d'`icones.ts` : une table à moitié remplie produit un repli
    // silencieux, et rien ne le signale.
    const service = code('src/lib/haptique.ts');
    expect(service).toContain('error: Haptics.AndroidHaptics.Reject');
    expect(service).toContain('NotificationFeedbackType.Error');
  });
});
