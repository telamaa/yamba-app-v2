/**
 * champ-de-saisie.tsx — un champ texte dans la grammaire des réglages (R21.1, D274)
 * ================================================================================
 * **CE COMPOSANT ÉTAIT LOCAL À `profil/index.tsx`.** Il y vivait sous le nom
 * `ChampTexte`, correct et bien commenté — et le parcours « Devenir Voyageur »
 * avait besoin exactement du même. Le recopier en aurait fait la **seconde**
 * copie, c'est-à-dire la première occasion de diverger.
 *
 * *Une règle écrite DANS le composant qui s'en sert ne protège qu'une page*
 * (D93), et *une source de vérité que l'on n'importe pas est un commentaire*
 * (D110). Il sort donc, et `profil/index.tsx` le consomme au lieu de le
 * posséder — le geste de D110 sur `AppContainer`, appliqué à un champ.
 *
 * ── CE QUE L'EXTRACTION AJOUTE, ET POURQUOI ÇA N'EST PAS UN DÉTAIL ──────────
 * Un emplacement de **faute**. L'écran du profil enregistre d'un bouton et
 * affiche un message global ; le parcours Voyageur valide **quatre champs** et
 * doit dire LEQUEL est en faute. Un message global sur un formulaire de quatre
 * champs oblige à relire les quatre.
 *
 * La faute est rendue sous le champ, et `accessibilityLabel` la REPREND : un
 * lecteur d'écran qui annonce « Bio » sans dire qu'elle est trop courte laisse
 * son lecteur deviner. *Un signal visuel sans équivalent annoncé n'est pas un
 * signal, c'est une couleur.*
 */
import { StyleSheet, TextInput, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

export type ProprietesDeChampDeSaisie = {
  /** Le libellé, **toujours visible à gauche** pendant la frappe. */
  libelle: string;
  valeur: string;
  onChangeAction: (v: string) => void;
  /**
   * Absent sur un texte libre : **il n'existe aucune valeur `autoComplete` pour
   * une biographie**, et en mettre une au hasard ferait proposer au clavier de
   * la remplir avec un nom. *Un indice de remplissage faux est pire qu'aucun.*
   */
  autoComplete?: 'given-name' | 'family-name' | 'nickname' | 'tel' | 'email';
  /**
   * Le clavier : `tel` pour un numéro, `email` pour une adresse, le défaut
   * sinon.
   *
   * **`email` est arrivé avec R24.7 (D281)**, et pas seulement pour le confort :
   * sur le clavier par défaut, le `@` et le `.` sont dans un sous-menu, et une
   * adresse se tape caractère par caractère en changeant de page. *Un clavier
   * qui cache la touche dont on a besoin est une faute de saisie en attente.*
   */
  clavier?: 'default' | 'phone-pad' | 'email';
  multiligne?: boolean;
  maxLongueur?: number;
  /** Le compte de caractères, affiché AVANT la coupe — jamais après. */
  compteur?: string;
  /** L'indice, qui disparaît au premier caractère — donc jamais seul porteur du sens. */
  exemple?: string;
  /** La faute du champ, s'il y en a une. Rendue sous le champ ET annoncée. */
  faute?: string;
};

export function ChampDeSaisie({
  libelle,
  valeur,
  onChangeAction,
  autoComplete,
  clavier = 'default',
  multiligne = false,
  maxLongueur = 40,
  compteur,
  exemple,
  faute,
}: ProprietesDeChampDeSaisie) {
  const theme = useTheme();
  return (
    <View style={styles.champ}>
      <View style={styles.entete}>
        <ThemedText type="small" themeColor="textSecondary">
          {libelle}
        </ThemedText>
        {compteur !== undefined ? (
          <ThemedText type="small" themeColor="textSecondary">
            {compteur}
          </ThemedText>
        ) : null}
      </View>
      <TextInput
        value={valeur}
        onChangeText={onChangeAction}
        style={[styles.saisie, multiligne && styles.saisieHaute, { color: theme.text }]}
        // La faute est DANS le nom annoncé : un lecteur d'écran qui dit « Bio »
        // sans dire qu'elle est trop courte laisse son lecteur deviner.
        accessibilityLabel={faute === undefined ? libelle : `${libelle}. ${faute}`}
        placeholder={exemple}
        placeholderTextColor={theme.textSecondary}
        {...(autoComplete !== undefined ? { autoComplete } : {})}
        /* `email` côté API s'écrit `email-address` côté React Native : le nom
           de la propriété n'est pas celui de la valeur. */
        keyboardType={clavier === 'email' ? 'email-address' : clavier}
        /**
         * **`words` sur un nom, `sentences` sur un texte libre, `none` sur ce
         * qui n'est pas de la prose.** Mettre des capitales à chaque mot d'une
         * biographie en ferait un titre — et D172 capitalise les NOMS, pas les
         * phrases. Un numéro ne se capitalise pas.
         *
         * **Une ADRESSE non plus, et c'était un défaut en attente** : avant
         * R24.7, un champ d'e-mail aurait hérité de `words` et affiché
         * « Marven@Exemple.Com » pendant la frappe. Le serveur normalise en
         * minuscules, donc rien n'aurait cassé — *un défaut qui ne casse rien
         * est celui qu'on ne corrige jamais*, et il aurait fait douter le membre
         * de ce qu'il venait de taper.
         */
        autoCapitalize={
          clavier === 'phone-pad' || clavier === 'email'
            ? 'none'
            : multiligne
              ? 'sentences'
              : 'words'
        }
        multiline={multiligne}
        maxLength={maxLongueur}
        // Sur un champ multiligne, « Entrée » doit faire un retour à la ligne :
        // `done` fermerait le clavier au milieu d'un paragraphe.
        returnKeyType={multiligne ? undefined : 'done'}
      />
      {faute !== undefined ? (
        <ThemedText type="small" style={{ color: theme.refus }}>
          {faute}
        </ThemedText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  champ: { paddingHorizontal: Spacing.three, paddingVertical: Spacing.two, gap: Spacing.one },
  entete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  saisie: { fontSize: 16, minHeight: 44 },
  // Trois lignes visibles : assez pour relire une bio courte sans transformer
  // la rangée en page. `textAlignVertical` est sans effet sur iOS, requis sur
  // Android — sans lui le texte se centre verticalement dans la boîte.
  saisieHaute: { minHeight: 88, textAlignVertical: 'top' },
});
