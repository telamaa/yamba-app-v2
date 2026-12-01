/**
 * icone.ios.tsx — les SF Symbols d'Apple (D143 1B).
 * ==================================================
 * `expo-symbols` déclare `platforms: ["apple"]`. Ce fichier est donc l'ÉCHAPPATOIRE
 * que `modules-ios-seuls.spec.ts` bénit explicitement : « Metro ne le sert QU'À iOS
 * et exige un jumeau Android ou générique à côté — c'est le mécanisme du moteur, pas
 * une dérogation de confiance. » Les deux jumeaux sont là.
 *
 * POURQUOI LES SF SYMBOLS ET NON UN JEU DESSINÉ. Ils suivent le poids et la taille
 * du texte de l'utilisateur (Dynamic Type), ils ont les mêmes proportions optiques
 * que le reste du système, et l'iPhone les connaît déjà : un membre qui voit
 * `trash` sait ce qu'il risque avant de lire le mot. Un jeu importé ne donne aucune
 * de ces trois choses — il donne seulement la même image sur les deux OS, ce qui
 * n'est un avantage que pour celui qui écrit le code.
 */
import { SymbolView } from 'expo-symbols';

import { CATALOGUE_DICONES, TAILLES_DICONE } from '@/lib/icones';

import type { ProprietesDIcone } from './icone';

export function Icone({ nom, taille = 'moyenne', couleur, nomAccessible }: ProprietesDIcone) {
  const decorative = nomAccessible === undefined;
  const cote = TAILLES_DICONE[taille];
  return (
    <SymbolView
      name={CATALOGUE_DICONES[nom].sf as never}
      size={cote}
      tintColor={couleur}
      // `monochrome` suit la couleur demandée ; `hierarchical` la ferait varier et
      // casserait les contrastes mesurés de la charte.
      type="monochrome"
      resizeMode="scaleAspectFit"
      style={{ width: cote, height: cote }}
      accessibilityElementsHidden={decorative}
      importantForAccessibility={decorative ? 'no-hide-descendants' : 'yes'}
      accessibilityLabel={nomAccessible}
    />
  );
}
