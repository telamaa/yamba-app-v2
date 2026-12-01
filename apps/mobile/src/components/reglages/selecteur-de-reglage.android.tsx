/**
 * selecteur-de-reglage.android.tsx — le même réglage, la grammaire de Material
 * =============================================================================
 * Le jumeau générique (`selecteur-de-reglage.tsx`) sert iOS et le web, où le
 * `Picker` d'`@expo/ui` rend le bon contrôle. Sur Android il rend un
 * **`ExposedDropdownMenuBox` ancré sur un `TextField`** — vérifié dans le paquet
 * installé, `@expo/ui/src/universal/Picker/Picker.android.tsx` : un champ de
 * formulaire pleine largeur.
 *
 * **Un champ de saisie n'est pas un réglage.** Posé à droite d'une rangée de
 * 44 pt il serait illisible, et surtout il ANNONCERAIT qu'on peut y écrire —
 * alors qu'il n'y a que trois valeurs à choisir. C'est la famille de D100 : *un
 * contrôle qui affiche une chose qu'il ne fait pas est pire qu'un contrôle vide.*
 *
 * ── CE QUE MATERIAL FAIT, LUI ───────────────────────────────────────────────
 * Le motif des Réglages d'Android pour un choix fermé (`ListPreference`) : la
 * rangée montre la valeur courante, et le toucher ouvre un **dialogue à boutons
 * radio**. C'est ce que rend ce fichier, avec les primitives Compose réelles —
 * `AlertDialog`, `RadioButton`, `Row`, `Column`, `Text`.
 *
 * ── DEUX CHOSES VÉRIFIÉES, PAS SUPPOSÉES ────────────────────────────────────
 *
 * **① LE `Host` PEUT ÊTRE DE TAILLE NULLE.** `AlertDialog` enveloppe ses enfants
 * dans `PresentedContent` (lu dans sa source) : il se présente dans SA PROPRE
 * fenêtre, comme le `BottomSheet` de l'accueil. Il n'occupe donc aucune place
 * dans la mise en page, et l'hôte n'a rien à mesurer.
 *
 * **② LE PIÈGE DE D148 1D NE S'APPLIQUE PAS ICI.** La feuille de filtres avait
 * besoin de `RNHostView` parce qu'elle héberge un sous-arbre REACT NATIVE qu'un
 * hôte en `pointerEvents: "none"` privait de tout toucher. Le contenu de ce
 * dialogue-ci est du **Compose** de bout en bout : il reçoit les touchers de
 * Compose, et il n'y a pas de frontière à franchir. *Un remède se rappelle avec
 * la raison qui l'a motivé, sinon il devient un rite.*
 *
 * **③ `selectable(…, 'radioButton')` SUR LA RANGÉE ENTIÈRE**, et non un
 * `onClick` sur le seul bouton : Material veut qu'on puisse viser le LIBELLÉ, et
 * le rôle d'accessibilité est porté par la rangée, de sorte que TalkBack annonce
 * « Clair, bouton radio, sélectionné » en une fois. Le `RadioButton` lui-même ne
 * reçoit donc aucun `onClick` — sinon la rangée serait annoncée deux fois.
 */
import {
  AlertDialog,
  Column,
  Host,
  RadioButton,
  Row,
  Text,
} from '@expo/ui/jetpack-compose';
import {
  fillMaxWidth,
  paddingAll,
  selectable,
  selectableGroup,
} from '@expo/ui/jetpack-compose/modifiers';
import { useState } from 'react';

import { RangeeDeReglage } from '@/components/reglages/rangee-de-reglage';
import { Brand } from '@/constants/theme';

import type { ProprietesDeSelecteur } from './selecteur-de-reglage';

export type { ChoixDeReglage, ProprietesDeSelecteur } from './selecteur-de-reglage';

export function SelecteurDeReglage<T extends string>({
  icone,
  libelle,
  choix,
  valeur,
  onChangeAction,
  prete = true,
}: ProprietesDeSelecteur<T>) {
  const [ouvert, setOuvert] = useState(false);

  // Le mot que le membre lit, et non la valeur qui voyage. S'il manque, la
  // rangée n'affiche RIEN à droite plutôt qu'un code technique — le défaut D83.
  const courant = choix.find((option) => option.valeur === valeur)?.libelle;

  // Tant que le choix n'est pas connu, la rangée ne dit rien et NE S'OUVRE PAS :
  // un dialogue dont aucune option n'est cochée demanderait au membre de deviner
  // laquelle est la sienne.
  if (!prete) return <RangeeDeReglage icone={icone} libelle={libelle} />;

  return (
    <>
      <RangeeDeReglage
        icone={icone}
        libelle={libelle}
        valeur={courant}
        onPressAction={() => setOuvert(true)}
      />
      {ouvert ? (
        <Host matchContents>
          <AlertDialog onDismissRequest={() => setOuvert(false)}>
            <AlertDialog.Title>
              <Text>{libelle}</Text>
            </AlertDialog.Title>
            <AlertDialog.Text>
              <Column modifiers={[selectableGroup()]}>
                {choix.map((option) => (
                  <Row
                    key={option.valeur}
                    verticalAlignment="center"
                    modifiers={[
                      fillMaxWidth(),
                      selectable(
                        option.valeur === valeur,
                        () => {
                          // Le dialogue se referme AU CHOIX : un dialogue de
                          // sélection unique n'a pas de bouton « Valider », et
                          // en poser un demanderait deux gestes pour un seul
                          // choix (le motif `ListPreference` de Material).
                          onChangeAction(option.valeur);
                          setOuvert(false);
                        },
                        'radioButton'
                      ),
                      paddingAll(8),
                    ]}>
                    <RadioButton
                      selected={option.valeur === valeur}
                      colors={{ selectedColor: Brand.mango }}
                    />
                    <Text>{option.libelle}</Text>
                  </Row>
                ))}
              </Column>
            </AlertDialog.Text>
          </AlertDialog>
        </Host>
      ) : null}
    </>
  );
}
