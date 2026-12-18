import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { LIBELLES_PERMANENTS, ONGLETS_NATIFS } from '@/lib/barre-native';
import { sansCommentaires } from '@packages/source/sans-commentaires';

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
      const code = sansCommentaires(lire(`src/app/(auth)/${f}`));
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

describe("D132 ② — le mot de l'onglet, rendu à la barre du système (D143 lot 2)", () => {
  /**
   * **CE QUI MEURT AVEC LA BARRE DESSINÉE, ET CE QUI SURVIT.**
   *
   * D132 ② épinglait une GÉOMÉTRIE : le libellé dans l'indicateur, la hauteur donnée
   * par le contenu, l'addition 32 + 4 + 14 tenant dans 60 pt. Cette arithmétique
   * n'existe plus — la barre est celle du système, et *quand on rend un travail au
   * système, on lui rend aussi ses mesures.*
   *
   * **Ce qui survit est la DEMANDE, pas sa réalisation** : les cinq destinations sont
   * nommées, en permanence. D88 2A ne nommait que l'onglet actif, D109 1A l'a corrigé
   * pour une raison qui n'a pas vieilli — *le mot était montré là où il ne sert à rien,
   * pendant que les quatre destinations possibles restaient anonymes*. Sur iOS,
   * `UITabBar` nomme toujours ; sur Android, c'est `labelVisibilityMode` qui le tient.
   * La fiche garde donc la règle à l'endroit où elle vit désormais.
   */
  it('les cinq destinations sont nommées, en permanence', () => {
    expect(LIBELLES_PERMANENTS).toBe('labeled');
    expect(lire('src/app/(tabs)/_layout.tsx')).toContain('labelVisibilityMode={LIBELLES_PERMANENTS}');
  });

  it('chacune des cinq porte un libellé, et il vient du dictionnaire', () => {
    const layout = lire('src/app/(tabs)/_layout.tsx');
    expect(layout).toContain('<NativeTabs.Trigger.Label>{t(`bar.${onglet.cleDeLibelle}`)}</NativeTabs.Trigger.Label>');
    expect(ONGLETS_NATIFS).toHaveLength(5);
    for (const onglet of ONGLETS_NATIFS) expect(onglet.cleDeLibelle.length).toBeGreaterThan(0);
  });

  it("le mot n'est JAMAIS conditionné à la sélection", () => {
    const layout = lire('src/app/(tabs)/_layout.tsx');
    expect(layout).not.toMatch(/focused\s*&&[\s\S]{0,40}Label/);
    expect(layout).not.toMatch(/Label[\s\S]{0,20}hidden/);
  });

  it("plus personne ne redéclare la hauteur d'une barre que l'on ne dessine plus", () => {
    // Une hauteur figée quelque part serait le premier pas vers une barre
    // redessinée — et la géométrie appartient au système, sur les deux OS.
    // On vise la DÉCLARATION, pas le mot : le commentaire qui explique la
    // disparition de `BottomTabInset` le cite forcément, et une fiche qui rougit
    // là-dessus est un faux positif — septième du mois dans ce dépôt, dont une
    // dans le détecteur d'omissions d'A224 lot 5 et une dans `icones.spec.ts`
    // ce matin même. *On vise un USAGE, jamais une orthographe.*
    const theme = lire('src/constants/theme.ts');
    expect(theme).not.toMatch(/from '@\/lib\/tab-bar-geometry'/);
    expect(theme).not.toMatch(/export const TabBar\b/);
    expect(theme).not.toMatch(/export const BottomTabInset\b/);
  });
});
