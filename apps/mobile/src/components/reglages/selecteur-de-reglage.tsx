/**
 * selecteur-de-reglage.tsx — une rangée dont la droite est un CHOIX (D149, C2)
 * ============================================================================
 * « Thème — Clair », « Langue — Français » : le réglage à gauche, sa valeur
 * courante à droite, et le geste qui ouvre les autres valeurs est celui du
 * système. Ce fichier-ci sert **iOS et le web** ; Android a son jumeau, et sa
 * raison est écrite plus bas.
 *
 * ── POURQUOI UN SEUL FICHIER COUVRE DEUX PLATEFORMES ────────────────────────
 *
 * Le `Picker` d'`@expo/ui` n'est pas un composant : c'est **trois**, que Metro
 * choisit à notre place. Vérifié dans le paquet installé (`@expo/ui/src/universal/
 * Picker/`), et non supposé :
 *
 *   · `Picker.ios.tsx`     → `SwiftUI.Picker` + `.pickerStyle(.menu)` : un bouton
 *                            compact « Clair ⌄ » qui ouvre le menu d'iOS. C'est
 *                            EXACTEMENT le contrôle de droite d'une rangée de
 *                            Réglages — rien à redessiner.
 *   · `Picker.tsx` (web)   → un `<select>` du navigateur. Le contrôle du web est
 *                            celui que le navigateur sert, pas celui qu'on dessine.
 *   · `Picker.android.tsx` → un `ExposedDropdownMenuBox` dont l'ancre est un
 *                            **`TextField`** Material 3, pleine largeur.
 *
 * Les deux premiers sont ce qu'on veut. Le troisième est un **champ de
 * formulaire**, et un champ de saisie coincé à droite d'une rangée de 44 pt
 * n'est ni la grammaire d'une liste Material, ni compact, ni honnête : il
 * annonce qu'on peut y écrire. D'où le jumeau `selecteur-de-reglage.android.tsx`,
 * qui rend le motif Material d'un réglage à choix — la valeur en texte, et un
 * dialogue à boutons radio.
 *
 * **La leçon, et c'est A207 sous un autre jour :** « universel » décrit la
 * SIGNATURE, jamais la justesse. Un composant partagé peut être le bon contrôle
 * sur une plateforme et le mauvais sur l'autre, et c'est au point d'appel qu'on
 * s'en aperçoit — jamais dans sa documentation.
 *
 * ── CE QUE LA RANGÉE NE FAIT PAS ────────────────────────────────────────────
 * Elle ne passe **pas** `valeur` à `RangeeDeReglage` : le `Picker` PORTE déjà la
 * valeur courante. Les deux ensemble l'écriraient deux fois, et le garde
 * `rangeeValide` (D149) refuserait la rangée — à raison.
 */
import { Host, Picker } from '@expo/ui';

import { RangeeDeReglage } from '@/components/reglages/rangee-de-reglage';
import { Brand } from '@/constants/theme';
import type { NomDIcone } from '@/lib/icones';

/** Un choix offert : la valeur qui part, et le mot que le membre lit. */
export type ChoixDeReglage<T extends string> = { valeur: T; libelle: string };

export type ProprietesDeSelecteur<T extends string> = {
  icone: NomDIcone;
  libelle: string;
  choix: readonly ChoixDeReglage<T>[];
  valeur: T;
  onChangeAction: (valeur: T) => void;
  /**
   * **FAUX = « ON NE SAIT PAS ENCORE », ET LA RANGÉE SE TAIT.**
   * Le trousseau répond de façon asynchrone. Afficher « Automatique » pendant
   * qu'on ignore le choix du membre désignerait une valeur AU HASARD — le défaut
   * que D147 a écarté en masquant le contrôle. La rangée garde sa place et sa
   * hauteur (sinon le séparateur sauterait), elle n'annonce simplement rien.
   * @default true
   */
  prete?: boolean;
};

export function SelecteurDeReglage<T extends string>({
  icone,
  libelle,
  choix,
  valeur,
  onChangeAction,
  prete = true,
}: ProprietesDeSelecteur<T>) {
  if (!prete) return <RangeeDeReglage icone={icone} libelle={libelle} />;

  return (
    <RangeeDeReglage
      icone={icone}
      libelle={libelle}
      controle={
        /**
         * `seedColor` plutôt qu'un hexadécimal (décision reprise de D147) : sur
         * iOS la valeur devient la teinte SwiftUI et se propage par
         * l'environnement ; chaque plateforme en dérive son propre jeu, au lieu
         * de recevoir le nôtre.
         *
         * `colorScheme` n'est **pas** passé : sa documentation dit qu'omis il
         * suit le réglage de l'appareil — et ce réglage EST déjà la surcharge
         * posée par `Appearance` (D147). Le passer dupliquerait la source de
         * vérité (D110) et créerait deux endroits à corriger.
         */
        <Host matchContents seedColor={Brand.mango}>
          <Picker
            appearance="menu"
            selectedValue={valeur}
            // Le `Picker` ne rend que des valeurs de notre propre liste : le
            // transtypage est une frontière de type, pas un acte de confiance.
            onValueChange={(choisi) => onChangeAction(choisi as T)}
            accessibilityLabel={libelle}>
            {choix.map((option) => (
              <Picker.Item key={option.valeur} label={option.libelle} value={option.valeur} />
            ))}
          </Picker>
        </Host>
      }
    />
  );
}
