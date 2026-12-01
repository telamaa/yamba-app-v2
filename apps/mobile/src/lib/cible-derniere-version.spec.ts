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
   * SDK du projet — `sdk-57`, soit Xcode 26.6 — qui satisfait déjà l'exigence d'Apple
   * (Xcode 26 / SDK iOS 26 depuis le 28/04/2026).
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

  it('importe la barre native par le chemin du SDK 57, et le dira au passage au SDK 58', () => {
    // La doc v57 : « For SDK 58 and later: 'expo-router/native-tabs'. For SDK 54–57,
    // use 'expo-router/unstable-native-tabs' ». Cette fiche rougira à la montée de
    // version, ce qui est exactement son office.
    expect(layout).toContain("from 'expo-router/unstable-native-tabs'");
    const sdk = JSON.parse(lire('package.json')) as { dependencies: Record<string, string> };
    expect(sdk.dependencies.expo).toMatch(/^[~^]?57\./);
  });
});
