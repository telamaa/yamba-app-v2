import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { ICON_SIZE, INDICATOR_HEIGHT, LABEL_LINE_HEIGHT, STACK_GAP, barHeight } from '@/lib/tab-bar-geometry';

/**
 * D132 — la parenthèse d'authentification, et la pastille qui contient son mot.
 */
const MOBILE = resolve(__dirname, '../..');
const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');

describe('D132 ① — la parenthèse se referme ENTIÈREMENT', () => {
  const sortie = () => lire('src/lib/parenthese-auth.ts');

  it('vide toute la pile, puis NOMME la destination', () => {
    // Deux gestes et non un : la forme exacte de la pile est lue dans le code,
    // pas mesurée (simctl ne sait pas taper). Redondance plutôt que
    // compréhension quand le coût de l'échec dépasse celui de la redondance.
    const code = sortie();
    expect(code).toContain('router.dismissAll()');
    expect(code).toContain('router.replace(APRES_AUTHENTIFICATION)');
    expect(code).toContain("APRES_AUTHENTIFICATION = '/(tabs)'");
  });

  it("aucun écran d'authentification ne referme la parenthèse lui-même", () => {
    // La fonction était recopiée À L'IDENTIQUE dans deux fichiers : une
    // sortie de tunnel sans domicile en gagne une troisième au prochain
    // parcours. Le balayage porte sur TOUT le groupe (auth).
    const ecrans = readdirSync(join(MOBILE, 'src/app/(auth)')).filter((f) => f.endsWith('.tsx'));
    expect(ecrans.length).toBeGreaterThanOrEqual(6); // le balayage a balayé
    const fautifs = ecrans.filter((f) => {
      const code = lire(`src/app/(auth)/${f}`)
        .replace(/\/\*[\s\S]*?\*\//g, ' ')
        .replace(/\/\/[^\n]*/g, ' ');
      return /router\.dismiss\s*\(/.test(code) || /function closeAuthSheet/.test(code);
    });
    expect(fautifs).toEqual([]);
  });

  it('les deux écrans de sortie appellent la fonction partagée', () => {
    for (const ecran of ['login-password', 'register-verify']) {
      expect(lire(`src/app/(auth)/${ecran}.tsx`)).toContain('fermerLaParentheseAuth()');
    }
  });

  it("le module ne connaît QUE le routeur", () => {
    // Il importe `expo-router`, donc le harnais ne peut pas le CHARGER (A223,
    // `testEnvironment: node`) : la fiche le lit comme du texte. C'est la
    // frontière, et elle est tenue — un import de plus et ce module
    // deviendrait un écran déguisé.
    const imports = sortie().match(/^import .*$/gm) ?? [];
    expect(imports).toEqual(["import { router } from 'expo-router';"]);
  });
});

describe('D132 ② — la pastille contient son mot', () => {
  const barre = () => lire('src/components/tab-bar.tsx');

  it("le libellé est DANS l'indicateur, pas sous lui", () => {
    const code = barre();
    const debutIndicateur = code.indexOf('style={[styles.indicator');
    const finIndicateur = code.indexOf('</Animated.View>', debutIndicateur);
    const libelle = code.indexOf('{label}', debutIndicateur);
    expect(debutIndicateur).toBeGreaterThan(0);
    expect(libelle).toBeGreaterThan(debutIndicateur);
    expect(libelle).toBeLessThan(finIndicateur);
  });

  it("l'indicateur n'impose plus de hauteur : c'est son contenu qui la donne", () => {
    // Une hauteur figée recréerait la fente trop courte de D109 au premier
    // changement de police.
    const styles = barre().slice(barre().indexOf('  indicator: {'), barre().indexOf('  iconBox: {'));
    expect(styles).toContain('paddingVertical: INDICATOR_PAD');
    expect(styles).not.toMatch(/\bheight: INDICATOR_HEIGHT\b/);
  });

  it("L'ADDITION TIENT : le mot ne perd pas un point de police", () => {
    // D109 1B avait sorti le mot pour une raison chiffrée : 42 pt de pastille
    // dans une barre de 52 ne laissaient que 11 pt de fente, donc 9 pt de
    // police — sous le minimum d'iOS (10) et de Material 3 (11). La barre
    // fait 60 depuis ce lot-là : l'addition redevient possible.
    const pad = (INDICATOR_HEIGHT - ICON_SIZE) / 2;
    const pastille = pad + ICON_SIZE + STACK_GAP + LABEL_LINE_HEIGHT + pad;
    expect(pastille).toBeLessThanOrEqual(barHeight());
    // Et il reste de la respiration de chaque côté.
    expect(barHeight() - pastille).toBeGreaterThanOrEqual(8);
  });

  it('les CINQ onglets gardent leur mot', () => {
    // D109 1A : deux des cinq glyphes sont indevinables (le cube d'Activité,
    // le squircle de Publier). La demande portait sur la PLACE du libellé,
    // jamais sur sa présence.
    const code = barre();
    expect(code).toContain('{label}');
    // Aucune condition de focus autour du rendu du mot.
    expect(code).not.toMatch(/focused\s*&&\s*\(?\s*<Text/);
  });

  it('la géométrie est la même pour les cinq : rien ne bouge à la sélection', () => {
    // Seul le FOND change. Si la cellule grandissait, les quatre voisines se
    // déplaceraient à chaque tape (revue du 08/11, arbitrage conservé).
    const code = barre();
    expect(code).toContain("const fond = focused ? indicateur : 'transparent'");
    const styles = code.slice(code.indexOf('  stack: {'), code.indexOf('  indicator: {'));
    expect(styles).not.toContain('gap:'); // l'écart vit dans la pastille
  });
});
