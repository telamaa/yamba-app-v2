/**
 * cible-derniere-version.spec.ts — la cible, c'est la DERNIÈRE version.
 * ======================================================================
 * Consigne permanente du 01/12/2026 : installée sur un appareil à jour, l'app doit
 * avoir le dessin et les comportements de la dernière version du système.
 *
 * **Déclarer une API récente ne suffit PAS.** Le dessin d'iOS 26 (Liquid Glass) ne
 * s'applique que si trois conditions tiennent ensemble — la doc d'`expo-glass-effect`
 * le dit mot pour mot, `isLiquidGlassAvailable()` vérifiant « the system and compiler
 * versions, as well as the Info.plist settings » :
 *
 *   ① l'appareil tourne sous iOS 26+              → hors de notre main ;
 *   ② l'app est COMPILÉE avec le SDK d'iOS 26     → `image: latest` dans `eas.json` ;
 *   ③ l'app ne demande PAS le mode compatibilité  → pas de `UIDesignRequiresCompatibility`.
 *
 * Le ② est celui qu'on oublie : une app compilée avec un Xcode plus ancien garde le
 * dessin ancien **même sur un iPhone à jour**, sans que rien ne le signale. C'est la
 * forme « chaîne de build » du défaut que ce dépôt poursuit depuis D100 : *un réglage
 * absent se lit comme un choix, alors que personne ne l'a fait*.
 *
 * Ce poste ne peut rien vérifier de tout cela à l'écran (macOS 13.7.8, Xcode 15.2,
 * simulateur iOS 17.2) — **donc c'est la fiche qui tient la consigne**, puisque l'œil
 * ne le peut pas.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const RACINE = resolve(__dirname, '../..');
const lire = (f: string) => readFileSync(resolve(RACINE, f), 'utf8');

const eas = JSON.parse(lire('eas.json')) as {
  build: Record<string, { ios?: { image?: string }; android?: { image?: string } }>;
};
const app = JSON.parse(lire('app.json')) as { expo: Record<string, unknown> & { ios?: Record<string, unknown> } };
const layout = lire('src/app/(tabs)/_layout.tsx');

describe('② la compilation', () => {
  const profils = Object.keys(eas.build);

  /**
   * **LA RÈGLE N'EST PAS « l'image s'appelle `latest` », C'EST « l'image fournit AU MOINS
   * le SDK d'iOS 26 ».** Le premier jet de cette fiche exigeait le littéral `latest`, et
   * il avait tort pour une raison vérifiable : d'après la table officielle d'EAS,
   * `latest` pointe aujourd'hui sur `macos-tahoe-26.6-xcode-27.1`, c'est-à-dire un Xcode
   * **RC**. Pour une soumission, l'alias à retenir est celui que Expo MAINTIENT pour le
   * SDK du projet — depuis D146, `sdk-58` — qui satisfait l'exigence d'Apple (Xcode 26 /
   * SDK iOS 26 depuis le 28/04/2026). *L'image suit le SDK du projet, pas le calendrier* :
   * laisser `sdk-57` sur un projet monté en 58 serait compiler avec la chaîne d'un autre
   * SDK, et c'est exactement le ② que cette fiche existe pour tenir.
   *
   * *Une fiche qui épingle un NOM épingle la mise en œuvre ; une fiche qui épingle une
   * PROPRIÉTÉ épingle la décision.* C'est la leçon de D98 (« une fiche doit tenir ce qui
   * survit à un changement d'avis ») appliquée à la chaîne de fabrication.
   */
  const IMAGES_ADMISES = ['latest', 'sdk-57', 'sdk-58'] as const;

  it('il y a bien des profils à vérifier — un balayage qui ne balaie rien est vert pour la pire raison', () => {
    expect(profils.length).toBeGreaterThanOrEqual(3);
  });

  it.each(profils)('« %s » compile avec une image à jour, sur les deux plateformes', (nom) => {
    expect(IMAGES_ADMISES).toContain(eas.build[nom].ios?.image);
    expect(IMAGES_ADMISES).toContain(eas.build[nom].android?.image);
  });

  it('les profils qui PUBLIENT ne dépendent pas d’un Xcode RC', () => {
    // `latest` reste légitime pour un build de développement (on y veut le plus récent) ;
    // il ne l'est pas pour ce qui part à Apple, où un RC est un pari inutile.
    for (const nom of ['preview', 'production']) {
      expect(eas.build[nom].ios?.image).not.toBe('latest');
    }
  });
});

describe('③ le mode compatibilité', () => {
  it('n’est JAMAIS demandé — il renverrait l’app au dessin d’avant iOS 26', () => {
    expect(JSON.stringify(app.expo)).not.toContain('UIDesignRequiresCompatibility');
  });
});

describe('① ce que l’app déclare', () => {
  it('demande la barre qui se replie au défilement (API iOS 26)', () => {
    expect(layout).toContain('minimizeBehavior');
  });

  it('ne conditionne pas cette demande à une version — le système ignore ce qu’il ne connaît pas', () => {
    expect(layout).not.toMatch(/Platform\.Version/);
    expect(layout).not.toMatch(/isLiquidGlassAvailable/);
  });

  /**
   * **D146 — CETTE FICHE A ROUGI, ET C'ÉTAIT SON OFFICE.** Son premier jet épinglait le
   * littéral `expo-router/unstable-native-tabs` et `expo ^57.` : à la montée au SDK 58
   * elle est devenue rouge, ce pour quoi elle avait été écrite. Mais une fiche qui doit
   * être RÉÉCRITE à chaque montée n'est qu'un rappel déguisé en test — et un rappel
   * qu'on réécrit sous la pression d'une suite rouge finit par être réécrit *dans le
   * sens qui la calme*.
   *
   * Elle épingle donc désormais la RELATION et non la valeur : *le chemin d'import est
   * celui que le SDK installé exige.* La doc d'Expo : « For SDK 58 and later:
   * 'expo-router/native-tabs'. For SDK 54–57, use 'expo-router/unstable-native-tabs' ».
   * La fiche sait lire les deux côtés et n'a plus besoin qu'on la touche.
   *
   * *Une fiche qui épingle un NOM épingle la mise en œuvre ; une fiche qui épingle une
   * PROPRIÉTÉ épingle la décision* — la même phrase qu'au bloc des images EAS, payée
   * deux fois dans le même fichier.
   */
  it('importe la barre native par le chemin que le SDK installé exige', () => {
    const sdk = JSON.parse(lire('package.json')) as { dependencies: Record<string, string> };
    const majeur = Number(/(\d+)\./.exec(sdk.dependencies.expo)?.[1]);
    expect(Number.isFinite(majeur)).toBe(true);

    const ANCIEN = "from 'expo-router/unstable-native-tabs'";
    const NOUVEAU = "from 'expo-router/native-tabs'";

    if (majeur >= 58) {
      expect(layout).toContain(NOUVEAU);
      // Et SURTOUT pas l'ancien : en 58 il existe encore, mais il crie un
      // `console.warn` de dépréciation au chargement du module. Un avertissement
      // permanent dans la console est un avertissement que l'on cesse de lire.
      expect(layout).not.toContain(ANCIEN);
    } else {
      expect(layout).toContain(ANCIEN);
    }
  });
});
