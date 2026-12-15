/**
 * selecteur-de-periode.tsx — la période est un MENU, pas une rangée (R43.2 ② / D332).
 * ===================================================================================
 * **Le retour** : *« les filtres ne sont pas bien faits […] c'est pas beau, le
 * “tout, 2026, …” que tu as ajouté. »* Trois défauts mesurés sur la capture, et
 * **une seule cause** : une liste **hiérarchique** (une année, puis ses mois) avait
 * été **couchée à l'horizontale**, où rien ne peut exprimer l'emboîtement.
 *
 * *Quand la donnée est juste et le rendu faux, on ne touche pas à la donnée* —
 * `lib/finances/periodes.ts` ne change pas d'une ligne, et son jumeau du site non
 * plus.
 *
 * ── UN SEUL LANGAGE DE SÉLECTION PAR ÉCRAN ──────────────────────────────────
 * Le **rôle** garde le contrôle segmenté : il **change la page**. La **période**
 * devient un menu : elle la **restreint**. Deux pouvoirs différents, deux gestes
 * différents — et **une seule peinture de « c'est celui-ci »** à l'écran. *Deux
 * signaux de sélection qui ne se ressemblent pas ne hiérarchisent pas : ils
 * concurrencent.*
 *
 * ── POURQUOI CE FICHIER COUVRE iOS ET LE WEB, ET PAS ANDROID ────────────────
 * Vérifié dans le paquet installé, pas supposé — `Picker` d'`@expo/ui` est **trois**
 * composants que Metro choisit :
 *   · iOS     → `SwiftUI.Picker` + `.pickerStyle(.menu)` : le bouton compact
 *               « sept. 2026 ⌄ » qui ouvre le menu du système. Rien à redessiner.
 *   · web     → un `<select>` du navigateur.
 *   · Android → un `ExposedDropdownMenuBox` ancré sur un **`TextField`**.
 * Les deux premiers sont ce qu'on veut ; le troisième est un **champ de
 * formulaire**, et *un champ de saisie annonce qu'on peut y écrire* — un filtre
 * n'est pas une saisie. D'où le jumeau `.android.tsx`, qui ancre le menu Material
 * sur un **`Chip`**, grammaire d'un filtre. C'est `selecteur-de-reglage.tsx`
 * réappliqué : *« universel » décrit la SIGNATURE, jamais la justesse* (A207).
 */
import { Host, Picker } from '@expo/ui';

import { Brand } from '@/constants/theme';

export type ProprietesDeSelecteurDePeriode = {
  /** Les périodes à proposer, DÉJÀ ordonnées par `periodesAProposer`. */
  periodes: readonly string[];
  valeur: string;
  onChangeAction: (periode: string) => void;
  /** Le mot que le membre lit pour une période — il vient du module partagé. */
  libelle: (periode: string) => string;
  /**
   * **Requis par la signature** (D105 2A) : un contrôle qui n'affiche que sa
   * valeur courante n'annonce pas ce qu'il règle.
   */
  nomAccessible: string;
};

export function SelecteurDePeriode({
  periodes,
  valeur,
  onChangeAction,
  libelle,
  nomAccessible,
}: ProprietesDeSelecteurDePeriode) {
  return (
    <Host matchContents seedColor={Brand.mango}>
      <Picker
        appearance="menu"
        selectedValue={valeur}
        // Le `Picker` ne rend que des valeurs de notre propre liste : le
        // transtypage est une frontière de type, pas un acte de confiance.
        onValueChange={(choisie) => onChangeAction(String(choisie))}
        accessibilityLabel={nomAccessible}>
        {periodes.map((p) => (
          <Picker.Item key={p || 'tout'} label={libelle(p)} value={p} />
        ))}
      </Picker>
    </Host>
  );
}
