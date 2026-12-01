/**
 * logo-apple.ios.tsx — la marque Apple, par son SF Symbol officiel (D144 lot 2).
 * ==============================================================================
 * **`apple.logo` existe dans SF Symbols exactement pour cet usage.** Apple interdit de
 * redessiner sa marque et exige le glyphe fourni ; c'est donc la seule forme correcte, et
 * accessoirement la plus simple — ni image à embarquer, ni variante sombre à maintenir,
 * puisque le symbole suit la teinte et le Dynamic Type comme le reste du système.
 *
 * `expo-symbols` déclare `platforms: ["apple"]` : ce fichier est l'échappatoire bénie par
 * `modules-ios-seuls.spec.ts`, et son jumeau générique est à côté.
 */
import { SymbolView } from 'expo-symbols';

export function LogoApple({ taille, couleur }: { taille: number; couleur: string }) {
  return (
    <SymbolView
      name="apple.logo"
      size={taille}
      tintColor={couleur}
      type="monochrome"
      resizeMode="scaleAspectFit"
      style={{ width: taille, height: taille }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
