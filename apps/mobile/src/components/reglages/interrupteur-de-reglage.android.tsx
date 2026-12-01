/**
 * interrupteur-de-reglage.android.tsx — le mangue est posé, pas dérivé (D149)
 * ===========================================================================
 * **CONSTATÉ À L'ÉCRAN, ÉMULATEUR PIXEL 6, LE 01/12.** Le jumeau générique passe
 * `seedColor={Brand.mango}` au `Host`, et sa documentation est explicite : sur
 * Android la graine **GÉNÈRE une palette Material 3** (`SchemeTonalSpot`,
 * l'algorithme de Material You) — elle n'applique pas la couleur. Le mangue en
 * ressort **désaturé et assombri, franchement brun**, pendant que le bouton
 * flottant de l'accueil, lui, porte `#FF9900` franc.
 *
 * **Deux couleurs de marque sur le même écran ne sont pas une adaptation, c'est
 * une incohérence.** Et le dépôt avait déjà tranché la question quatre semaines
 * plus tôt : `COULEURS_DE_BARRE` (D109/D143 1C) pose le mangue EN DUR sur la
 * barre Material et ne laisse suivre le thème qu'à l'icône au repos — *la seule
 * couleur de la barre posée sur son propre FOND*. Même règle ici : la piste de
 * l'interrupteur actif est de la marque, le reste est au système.
 *
 * ── CE QUE SEED FAIT BIEN, ET POURQUOI iOS LE GARDE ─────────────────────────
 * Sur iOS, `seedColor` devient la **teinte SwiftUI** et se propage telle quelle
 * par l'environnement : l'`UISwitch` passe du vert au mangue exact. Rien à
 * corriger de ce côté, donc rien à écrire — le fichier générique reste
 * celui d'iOS et du web. *Un correctif qui n'est pas nécessaire sur une
 * plateforme ne doit pas y être appliqué « par symétrie ».*
 *
 * ── POURQUOI LES DEUX LEVIERS, ET PAS UN SEUL ──────────────────────────────
 * `colors` nomme la couleur exacte ; `seedColor` fait dériver une palette. Les
 * deux sont posés, et **c'est délibéré**, pour une raison MESURÉE sur
 * l'émulateur (Expo Go 58.0.6, Pixel 6) :
 *
 *   · le `colors` d'un `RadioButton` est honoré — le radio du dialogue de thème
 *     s'affiche bien en mangue, vu à l'écran ;
 *   · celui d'un `Switch`, non : la piste garde la teinte DÉRIVÉE de la graine,
 *     brune en clair et mangue pâle en sombre. Expo Go sert un binaire natif
 *     FIGÉ, et un champ que son `SwitchView` ne connaît pas est ignoré en
 *     silence — rien, côté JavaScript, ne peut le dire.
 *
 * Ce que la source dit est vérifiable, lui : `SwitchView.kt` du paquet installé
 * LIT bien `colors.checkedTrackColor`, et `HostView.kt` retombe SANS graine sur
 * `dynamicLightColorScheme(context)` — **le fond d'écran du membre**. Poser les
 * deux garantit donc que, quel que soit le levier honoré par le binaire, la
 * teinte vienne de la MARQUE et jamais du fond d'écran. C'est la règle de
 * D107 : *la redondance plutôt que la compréhension, quand le coût de l'échec
 * dépasse celui de la redondance* — ici, deux attributs.
 *
 * **CE QUI RESTE À VOIR SUR UNE VRAIE COMPILATION** (EAS, seul endroit où le
 * natif suit le `package.json`) : le mangue EXACT plutôt que sa dérivation.
 * C'est écrit ici pour que personne ne le tienne pour acquis — *un correctif
 * non vu est une hypothèse déployée* (D107).
 *
 * Seule la piste COCHÉE est peinte. Décochée, l'interrupteur reste celui du
 * système : un interrupteur éteint n'a rien à dire de la marque, et le peindre
 * reviendrait à signaler un état qui n'en est pas un (D143 1D).
 */
import { Host, Switch } from '@expo/ui/jetpack-compose';
import { View } from 'react-native';

import { Brand } from '@/constants/theme';

import type { ProprietesDInterrupteur } from './interrupteur-de-reglage';

export type { ProprietesDInterrupteur } from './interrupteur-de-reglage';

export function InterrupteurDeReglage({
  valeur,
  onChangeAction,
  nomAccessible,
}: ProprietesDInterrupteur) {
  return (
    // Le `Host` de Compose n'accepte PAS `accessibilityLabel` (son `HostProps`
    // n'etend pas `ViewProps`, contrairement a l'hote universel) : le nom se
    // pose sur une `View` qui l'enveloppe — le meme motif que
    // `bouton-action-flottant.android.tsx`, pour la meme raison.
    <View accessibilityLabel={nomAccessible}>
      <Host matchContents seedColor={Brand.mango}>
        <Switch
          value={valeur}
          onCheckedChange={onChangeAction}
          colors={{
            checkedTrackColor: Brand.mango,
            // L'encre du produit sur le mangue : 8,82:1, la même paire que la
            // pastille de la barre d'onglets. Le pouce blanc du défaut de
            // Material tombe à 1,9:1 sur cette piste-là.
            checkedThumbColor: '#111111',
          }}
        />
      </Host>
    </View>
  );
}
