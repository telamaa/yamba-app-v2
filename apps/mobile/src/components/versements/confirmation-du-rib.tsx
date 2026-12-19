/**
 * confirmation-du-rib.tsx — LES SIX CHIFFRES, DANS LA CARTE (R78.2).
 * ====================================================================
 * **Le geste et sa confirmation vivent au même endroit.** Le bloc générique de
 * la fenêtre sudo s'affichait plus bas dans l'écran ; D200 avait déjà corrigé
 * ce défaut une fois (*« je saisis le code mais rien ne se passe »*), et
 * R77.17 l'avait repayé en déplaçant le geste sans déplacer sa réponse.
 *
 * Ici, la confirmation **remplace le formulaire dans sa propre carte** —
 * maquette 08. *Une confirmation qu'il faut aller chercher se lit comme un
 * écran qui ne répond pas.*
 *
 * ── CE QUI EST ICI, ET CE QUI VIENT D'AILLEURS ─────────────────────────────
 * Les mots du code — l'explication, « Renvoyer un code », les refus — viennent
 * d'`auth.sudo` et d'`auth.otp`, où les cinq parcours d'authentification les
 * prennent depuis D97. *Une seconde copie divergerait au premier changement*
 * (D110). Seul le **titre** est propre à ce geste : « Confirmer la
 * modification » dit CE QU'ON CONFIRME, là où « Confirme que c'est bien toi »
 * dit seulement qu'on vérifie une identité.
 *
 * ⛔ **ET IL N'Y A PAS DE SECOND TITRE DANS L'ENCART.** La maquette en pose un
 * (« Vérification de sécurité ») au-dessus de son explication ; deux titres
 * qui disent la même chose à trois centimètres l'un de l'autre, c'est la
 * répétition que cette refonte combat depuis treize tours. L'encart garde son
 * **bouclier** — *l'icône dit « sécurité » sans prendre une ligne.*
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { CodeInput, CODE_LENGTH } from '@/components/code-input';
import { ThemedText } from '@/components/themed-text';
import { BoutonPrincipal } from '@/components/ui/bouton-principal';
import { Icone } from '@/components/ui/icone';
import { Spacing } from '@/constants/theme';
import { RAYON_DE_BLOC } from '@/lib/gabarit-de-reglages';
import { useTheme } from '@/hooks/use-theme';
import { habillageDuTon } from '@/lib/ton-du-statut';

export type MotsDeLaConfirmation = {
  /** « Confirmer la modification » — ce qu'on confirme, pas « qui on est ». */
  titre: string;
  /** Le nom accessible du retour. */
  revenir: string;
  /** `auth.sudo.aide` : un code à six chiffres vient de partir par e-mail. */
  aide: string;
  /** `auth.otp.enterCode` — le nom accessible des six cases. */
  nomDesCases: string;
  /** `auth.otp.verify`. */
  valider: string;
  /** `auth.sudo.renvoyer`, ou `null` quand un nouveau code ne servirait à rien. */
  renvoyer: string | null;
};

export function ConfirmationDuRib({
  code, occupe, sombre, mots, onCodeAction, onValiderAction, onRenvoyerAction, onRevenirAction,
}: {
  code: string;
  occupe: boolean;
  sombre: boolean;
  mots: MotsDeLaConfirmation;
  onCodeAction: (code: string) => void;
  onValiderAction: () => void;
  onRenvoyerAction: () => void;
  /**
   * ⛔ **REVENIR ANNULE LA CONFIRMATION, et c'est ce qu'il faut dire.** Le
   * jeton en attente est abandonné : il est à usage unique et de courte vie,
   * donc le garder « au cas où » ne rendrait service à personne. *Une sortie
   * qui laisse un geste à moitié fait est pire qu'une sortie absente.*
   */
  onRevenirAction: () => void;
}) {
  const theme = useTheme();
  const encart = habillageDuTon('encours', sombre);

  return (
    <View style={[styles.carte, { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.entete}>
        <ThemedText type="smallBold" style={styles.titre}>{mots.titre}</ThemedText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={mots.revenir}
          onPress={onRevenirAction}
          style={styles.retour}>
          <Icone nom="chevron-avant" taille="petite" couleur={theme.textSecondary} />
        </Pressable>
      </View>

      <View style={[styles.encart, { backgroundColor: encart.fond }]}>
        <Icone nom="bouclier" taille="petite" couleur={encart.encre} />
        <ThemedText type="small" style={[styles.aide, { color: encart.encre }]}>
          {mots.aide}
        </ThemedText>
      </View>

      <CodeInput
        value={code}
        onChangeAction={onCodeAction}
        accessibilityLabel={mots.nomDesCases}
        palette={{
          card: theme.background,
          border: theme.backgroundSelected,
          digit: theme.text,
        }}
        autofill
        autoFocus
      />

      {/* A209 — pas de bouton grisé sans raison lisible : ici la raison se
          voit, il manque des chiffres. */}
      <BoutonPrincipal
        libelle={mots.valider}
        onPressAction={onValiderAction}
        enCours={occupe}
        desactive={code.length < CODE_LENGTH}
      />

      {/* La sortie, offerte dès qu'elle est la seule utile — *un code expiré ou
          annulé ne redeviendra jamais bon* (D200). */}
      {mots.renvoyer !== null ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: occupe }}
          disabled={occupe}
          onPress={onRenvoyerAction}
          style={styles.lien}>
          <ThemedText type="linkPrimary">{mots.renvoyer}</ThemedText>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  carte: { borderRadius: RAYON_DE_BLOC, paddingHorizontal: 12, paddingVertical: 12, gap: Spacing.two },
  entete: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  titre: { flex: 1 },
  /** Le chevron est à DROITE sur la maquette, et il pointe vers la gauche. */
  retour: { minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' },
  encart: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.two, borderRadius: 10, padding: Spacing.two },
  aide: { flex: 1 },
  lien: { alignSelf: 'center', minHeight: 44, justifyContent: 'center' },
});
