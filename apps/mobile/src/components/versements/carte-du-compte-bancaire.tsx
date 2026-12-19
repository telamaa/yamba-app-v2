/**
 * carte-du-compte-bancaire.tsx — « MON COMPTE BANCAIRE », AUX MAQUETTES (R77.8).
 * ==============================================================================
 * **Cette carte est née d'un refus de recette, le deuxième sur le même écran.**
 * Le compte bancaire était rendu par `CarteDeSection`, donc comme un accordéon :
 * un chevron, un titre, et six lignes de texte empilées dessous — l'état, la
 * date du dernier virement, la date du changement, l'avertissement qui suit un
 * changement, un lien « Modifier », et un accordéon DE PLUS intitulé « Pourquoi
 * chez Stripe ? ». *Six réponses à une question que personne ne pose, autour du
 * seul chiffre qu'on vient chercher.*
 *
 * Les maquettes en font une carte **statique** de trois éléments :
 *
 * ```
 *   ┌────────────────────────────────────────────────┐
 *   │ [🏛]  Mon compte bancaire        ✏️ Modifier   │
 *   │       •••• 2606                                │
 *   │ ────────────────────────────────────────────── │
 *   │ ✓ Compte bancaire enregistré                   │
 *   └────────────────────────────────────────────────┘
 * ```
 *
 * ── TROIS CHOIX QUI NE SONT PAS DE LA DÉCORATION ───────────────────────────
 * ① **« Modifier » est EN HAUT, à droite du titre.** Il était en bas, après
 *    quatre paragraphes : le geste principal de la carte se méritait. *Une
 *    action qu'il faut lire quatre lignes pour trouver n'est pas offerte.*
 * ② **Les quatre chiffres sont la VALEUR**, pas une incise dans une phrase. Ils
 *    sont ce que le membre vient reconnaître ; ils s'écrivent en gros, sous le
 *    nom de la carte, en chiffres tabulaires. *Une incise dans une phrase se
 *    lit ; une valeur se repère.*
 * ③ **L'état porte son icône**, et son ton vient de `TON_DU_COMPTE`, une règle
 *    pure. *Une couleur seule n'est pas une information* — critère AA de la
 *    spécification, et le dépôt l'exige depuis D109.
 *
 * ⛔ **Rien ici ne reconstitue un IBAN.** Le serveur sert `last4`, et c'est
 * tout ce dont cette carte dispose : ni titulaire, ni banque, ni BIC — *ne pas
 * inventer ce qu'on n'a pas* (spécification §2, « Compte bancaire »).
 */
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icone } from '@/components/ui/icone';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { ICONE_DU_COMPTE, TON_DU_COMPTE, type EtatDuCompte } from '@/lib/compte-bancaire-servi';
import { habillageDuTon } from '@/lib/ton-du-statut';

export type MotsDuCompte = {
  /** « Mon compte bancaire » — le nom de la carte. */
  titre: string;
  /** « •••• 2606 », déjà mis en forme, ou « Aucun compte enregistré ». */
  numero: string;
  /** « Modifier ». */
  modifier: string;
  /** L'état, déjà traduit par l'appelant depuis le domaine `banque`. */
  etatTexte: string;
  /** « Dernier virement le … », déjà mis en forme, ou `null`. */
  dernierVirement: string | null;
  /** « Compte changé le … », déjà mis en forme, ou `null`. */
  changeLe: string | null;
};

export function CarteDuCompteBancaire({
  etat, sombre, occupe, modifiable, mots, onModifierAction, repli = null, rangee = false,
}: {
  etat: EtatDuCompte;
  sombre: boolean;
  occupe: boolean;
  /**
   * `false` quand la saisie ne peut pas aboutir sur cet appareil — *un geste
   * qui ne peut pas aboutir ne s'affiche pas* (A209). L'appelant dit alors
   * pourquoi, et rouvre la porte du prestataire.
   */
  modifiable: boolean;
  mots: MotsDuCompte;
  onModifierAction: () => void;
  /**
   * ⛔ **LE REPLI SE RANGE DANS LA CARTE, PAS SOUS ELLE.** Vu à l'écran le
   * 19/12 : « La saisie n'est pas possible sur cet appareil. Passe par ton
   * tableau de bord Stripe. » s'étalait **hors de toute carte**, pleine
   * largeur, suivi d'un lien nu — et la bulle du menu développeur d'Expo
   * passait par-dessus. *Un texte qui n'appartient à aucun bloc appartient à
   * l'écran entier, et c'est ce qu'on lit.*
   */
  repli?: React.ReactNode;
  /**
   * R77.17 — la carte vit dans `ConteneurDeRangees` : elle ne peint ni fond ni
   * arrondi, c'est le conteneur qui les porte. *Une rangée qui se peint
   * elle-même redevient une carte, et on retombe sur six objets qui flottent.*
   */
  rangee?: boolean;
}) {
  const theme = useTheme();
  const teinte = habillageDuTon('neutre', sombre);
  const tonDeLEtat = habillageDuTon(TON_DU_COMPTE[etat], sombre);

  return (
    <View style={rangee ? undefined : [styles.carte, { backgroundColor: theme.backgroundElement }]}>
      <View style={styles.entete}>
        <View style={[styles.vignette, { backgroundColor: teinte.fond }]}>
          <Icone nom="banque" taille="petite" couleur={teinte.encre} />
        </View>

        <View style={styles.mots}>
          <ThemedText type="smallBold">{mots.titre}</ThemedText>
          {/* *Les quatre chiffres sont ce qu'on vient reconnaître.* Les points
              sont des puces typographiques, jamais des chiffres masqués : il
              n'y a rien à démasquer, Yamba n'a que ces quatre-là. */}
          <ThemedText type="subtitle" style={styles.numero}>{mots.numero}</ThemedText>
        </View>

        {modifiable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={mots.modifier}
            accessibilityState={{ disabled: occupe }}
            disabled={occupe}
            onPress={onModifierAction}
            style={styles.modifier}>
            <Icone nom="crayon" taille="petite" couleur={theme.tint} />
            <ThemedText type="linkPrimary">{mots.modifier}</ThemedText>
          </Pressable>
        ) : null}
      </View>

      {/**
        * ⛔ **R77.20 — CE PIED SE LISAIT COMME UNE RANGÉE DE PLUS.**
        *
        * Il porte son propre filet depuis R77.8, ce qui était juste quand la
        * carte flottait seule. Dans le conteneur de R77.17, le filet interne a
        * **exactement la couleur et l'épaisseur** de ceux qui séparent les
        * rubriques : « Aucun virement bancaire pour l'instant » apparaissait
        * donc comme une rubrique à part entière, entre le compte et les
        * informations.
        *
        * > *Un séparateur qui ressemble à celui du niveau au-dessus promeut ce
        * > qu'il sépare.*
        *
        * En rangée, le filet disparaît : l'état devient la troisième ligne du
        * bloc bancaire, ce qu'il a toujours été.
        */}
      <View
        style={[
          styles.pied,
          rangee ? styles.piedEnRangee : { borderTopColor: theme.backgroundSelected },
        ]}>
        <View style={styles.etat}>
          <Icone nom={ICONE_DU_COMPTE[etat]} taille="petite" couleur={tonDeLEtat.encre} />
          <ThemedText type="small" style={[styles.etatTexte, { color: tonDeLEtat.encre }]}>
            {mots.etatTexte}
          </ThemedText>
        </View>

        {/* R77.5 — ces deux dates étaient SERVIES et affichées nulle part. Elles
            restent, en second plan : *une donnée servie que rien ne rend est une
            promesse que le serveur tient tout seul.* */}
        {mots.dernierVirement !== null ? (
          <ThemedText type="small" themeColor="textSecondary">{mots.dernierVirement}</ThemedText>
        ) : null}
        {mots.changeLe !== null ? (
          <ThemedText type="small" themeColor="textSecondary">{mots.changeLe}</ThemedText>
        ) : null}

        {repli}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  carte: { borderRadius: 16, overflow: 'hidden' },
  entete: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: Spacing.three },
  vignette: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  mots: { flex: 1, gap: 1 },
  numero: { fontVariant: ['tabular-nums'], letterSpacing: 1 },
  // 44 pt de cible, comme toute action du dépôt (D105).
  modifier: { flexDirection: 'row', alignItems: 'center', gap: Spacing.half, minHeight: 44, paddingLeft: Spacing.one },
  pied: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    gap: Spacing.half,
  },
  /** En rangée : pas de filet, et l'état remonte contre le numéro. */
  piedEnRangee: { borderTopWidth: 0, paddingTop: 0, paddingBottom: Spacing.three },
  etat: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  etatTexte: { flex: 1 },
});
