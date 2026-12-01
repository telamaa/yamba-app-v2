/**
 * interrupteur-de-reglage.tsx — l'interrupteur du système, à droite d'une rangée
 * ==============================================================================
 * Le `Switch` d'`@expo/ui` est *universal* : un `UISwitch` sur iOS, un `Switch`
 * Material 3 sur Android, une case du navigateur sur le web. Il n'y a rien à
 * redessiner — et `react-native`, lui, n'a qu'un seul rendu pour les trois.
 *
 * Ce module existe pour une seule raison : **que la décision du `Host` ait un
 * domicile**. Recopiée à chaque rangée, elle dériverait au premier oubli (c'est
 * la leçon de D110 : *une source de vérité qu'on n'importe pas est un
 * commentaire*).
 *
 * **ANDROID A SON JUMEAU** (`interrupteur-de-reglage.android.tsx`) : la graine y
 * GÉNÈRE une palette au lieu d'appliquer la couleur, et le mangue en ressort brun
 * — constaté à l'écran. Sur iOS elle devient la teinte SwiftUI, exacte : c'est ce
 * fichier-ci qui est juste là-bas, et il n'y a donc rien à y corriger.
 *
 * `label` n'est PAS passé au `Switch` : le libellé est déjà la rangée, à gauche.
 * Le passer l'écrirait deux fois et le lecteur d'écran l'annoncerait deux fois.
 */
import { Host, Switch } from '@expo/ui';

import { Brand } from '@/constants/theme';

export type ProprietesDInterrupteur = {
  valeur: boolean;
  onChangeAction: (valeur: boolean) => void;
  /** Ce que le lecteur d'écran annonce — la rangée ne le dit pas pour lui. */
  nomAccessible: string;
};

export function InterrupteurDeReglage({
  valeur,
  onChangeAction,
  nomAccessible,
}: ProprietesDInterrupteur) {
  return (
    <Host matchContents seedColor={Brand.mango} accessibilityLabel={nomAccessible}>
      <Switch value={valeur} onValueChange={onChangeAction} />
    </Host>
  );
}
