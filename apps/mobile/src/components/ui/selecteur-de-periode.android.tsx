/**
 * selecteur-de-periode.android.tsx — le menu Material, ancré sur un Chip (R43.2 ② / D332).
 * ========================================================================================
 * Le `Picker` d'`@expo/ui` rend sur Android un `ExposedDropdownMenuBox` **ancré sur
 * un `TextField`** : un champ de formulaire. *Un champ de saisie annonce qu'on peut
 * y écrire*, et un filtre n'est pas une saisie — d'où ce jumeau, qui garde le menu
 * du système et change seulement son **ancre**.
 *
 * `AssistChip` est la grammaire Material d'une action attachée au contenu ; le
 * `DropdownMenu` enveloppe son déclencheur et s'ouvre dessus. Les deux viennent de
 * Compose : **rien n'est redessiné**, ni la forme, ni l'ondulation, ni l'ombre, ni
 * l'animation d'ouverture.
 *
 * L'état d'ouverture est **contrôlé** : `expanded` sans `onDismissRequest` laisse un
 * menu qu'on ne peut plus fermer — la documentation du paquet l'écrit, et c'est le
 * genre de défaut qui ne se voit qu'à la main.
 *
 * **Dette nommée** : `DropdownMenuPopup` + `DropdownMenuGroup` permettraient de
 * grouper les mois SOUS leur année, nativement. Non fait ici — la liste reste plate,
 * comme sur iOS, pour que les deux plateformes disent la même chose. *Une amélioration
 * qui n'existe que d'un côté est une divergence.*
 */
import { AssistChip, DropdownMenu, Host, SelectableDropdownMenuItem } from '@expo/ui/jetpack-compose';
import { useState } from 'react';
import { View } from 'react-native';

import { COULEURS_DE_BARRE } from '@/lib/barre-native';

import type { ProprietesDeSelecteurDePeriode } from './selecteur-de-periode';

export function SelecteurDePeriode({
  periodes,
  valeur,
  onChangeAction,
  libelle,
  nomAccessible,
}: ProprietesDeSelecteurDePeriode) {
  const [ouvert, setOuvert] = useState(false);

  return (
    /**
     * **`Host` ne porte pas de nom accessible** (vérifié : la prop n'existe pas
     * sur `HostProps`). Il vit donc sur une `View` qui l'enveloppe — le glyphe du
     * chip dit la valeur, jamais ce qu'elle règle.
     */
    <View accessibilityLabel={nomAccessible}>
      <Host matchContents>
        <DropdownMenu expanded={ouvert} onDismissRequest={() => setOuvert(false)}>
          <DropdownMenu.Trigger>
            <AssistChip onClick={() => setOuvert(true)}>{libelle(valeur)}</AssistChip>
          </DropdownMenu.Trigger>
          <DropdownMenu.Items>
            {periodes.map((p) => (
              <SelectableDropdownMenuItem
                key={p || 'tout'}
                selected={p === valeur}
                onClick={() => {
                  onChangeAction(p);
                  setOuvert(false);
                }}
                colors={{ selectedTextColor: COULEURS_DE_BARRE.indicateur }}>
                <SelectableDropdownMenuItem.Text>{libelle(p)}</SelectableDropdownMenuItem.Text>
              </SelectableDropdownMenuItem>
            ))}
          </DropdownMenu.Items>
        </DropdownMenu>
      </Host>
    </View>
  );
}
