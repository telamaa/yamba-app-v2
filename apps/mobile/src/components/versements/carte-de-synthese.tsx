/**
 * carte-de-synthese.tsx — LES QUATRE MONTANTS, DONT UN DOMINANT (R77).
 * =====================================================================
 * La carte que le Voyageur lit en premier. *« Où est mon argent ? »* — elle y
 * répond **sans qu'aucun accordéon soit ouvert** (critère d'acceptation).
 *
 * ── LA RÈGLE EST AILLEURS, ET C'EST VOULU ──────────────────────────────────
 * Le calcul vit dans `lib/versements/synthese-des-versements.ts`, pur et sous
 * fiche : *une règle qu'on veut tester SORT de l'écran* (A223). Ce composant
 * **affiche**, il ne décide pas — en particulier il ne refait pas l'addition
 * « à recevoir », dont le piège (ne pas compter `blocked` deux fois) est épinglé
 * par une fiche.
 *
 * ── ⛔ « REÇUS CE MOIS » DISPARAÎT PLUTÔT QUE DE DIRE UN TIRET ─────────────
 * `null` ne veut pas dire zéro : il veut dire *« une période est filtrée, la
 * question n'a pas de sens ici »* (D328). La carte s'efface donc. Le contrôle
 * i18n a d'ailleurs refusé le message « — » que j'avais écrit : *un tiret n'est
 * pas une information, c'est un aveu.*
 */
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatMoneyFromCents } from '@/lib/pricing-example';
import { laSyntheseEstVide, type Synthese } from '@/lib/versements/synthese-des-versements';

type Proprietes = {
  synthese: Synthese;
  /** Ce qu'on dit quand il n'y a rien. ⛔ *Un vide n'est pas une erreur.* */
  vide: string;
  /** Étiquette BCP 47 — elle vient de `intlTagFor`, jamais reconstruite (D369). */
  etiquette: string;
  mots: {
    aRecevoir: string;
    enCours: string;
    aVenir: string;
    recusCeMois: string;
    explication: string;
  };
};

export function CarteDeSynthese({ synthese, etiquette, vide, mots }: Proprietes) {
  const theme = useTheme();
  const argent = (cents: number) => formatMoneyFromCents(cents, etiquette, synthese.devise);

  return (
    <View>
      <View style={[styles.dominante, { backgroundColor: Brand.teal }]}>
        <ThemedText type="small" style={[styles.surTeal, { color: Brand.encreSurTeal }]}>
          {mots.aRecevoir}
        </ThemedText>
        {/* `adjustsFontSizeToFit` est volontairement ABSENT : la spécification
            demande une mise à l'échelle dynamique jusqu'à 200 %, et rétrécir le
            texte pour le faire tenir annulerait le réglage du lecteur. La carte
            grandit, le montant reste lisible. */}
        <ThemedText type="title" style={[styles.montant, { color: Brand.encreSurTeal }]}>
          {argent(synthese.aRecevoirCents)}
        </ThemedText>
        <ThemedText type="small" style={[styles.surTealDiscret, { color: Brand.encreSurTeal }]}>
          {laSyntheseEstVide(synthese) ? vide : mots.explication}
        </ThemedText>
      </View>

      <View style={styles.rangee}>
        <View style={[styles.secondaire, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
          <ThemedText type="small" style={{ color: theme.textSecondary }}>{mots.enCours}</ThemedText>
          <ThemedText type="smallBold">{argent(synthese.enCoursCents)}</ThemedText>
        </View>
        <View style={[styles.secondaire, { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected }]}>
          <ThemedText type="small" style={{ color: theme.textSecondary }}>{mots.aVenir}</ThemedText>
          <ThemedText type="smallBold">{argent(synthese.aVenirCents)}</ThemedText>
        </View>
      </View>

      {/* ⛔ `null` = la question n'a pas de sens, donc rien ne s'affiche. */}
      {synthese.recusCeMoisCents !== null ? (
        <View style={styles.recus}>
          <ThemedText type="small" style={{ color: theme.textSecondary }}>
            {mots.recusCeMois}
          </ThemedText>
          <ThemedText type="small" style={{ color: theme.textSecondary }}>
            {argent(synthese.recusCeMoisCents)}
          </ThemedText>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dominante: { borderRadius: 20, padding: Spacing.three, gap: Spacing.one },
  montant: { fontVariant: ['tabular-nums'] },
  surTeal: { opacity: 0.9 },
  surTealDiscret: { opacity: 0.75 },
  rangee: { flexDirection: 'row', gap: Spacing.two, marginTop: Spacing.two },
  secondaire: {
    flex: 1, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.three, gap: Spacing.half,
  },
  recus: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', marginTop: Spacing.two, paddingHorizontal: Spacing.half,
  },
});
