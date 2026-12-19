/**
 * carte-de-synthese.tsx — UNE SEULE CARTE, QUATRE CHIFFRES (R77.8).
 * ==================================================================
 * La carte que le Voyageur lit en premier, et **la première chose à l'écran**.
 *
 * ⛔ **Le premier jet en faisait TROIS** : un aplat teal, puis deux cartes
 * grises en dessous. Les maquettes en posent **une** — le montant dominant, un
 * trait, puis « En cours » et « À venir » côte à côte **dedans**. Ce n'est pas
 * un détail de goût : *trois cartes font trois objets à lire ; une carte fait
 * un total et sa décomposition.*
 *
 * ── LA RÈGLE EST AILLEURS, ET C'EST VOULU ──────────────────────────────────
 * Le calcul vit dans `lib/versements/synthese-des-versements.ts`, pur et sous
 * fiche : *une règle qu'on veut tester SORT de l'écran* (A223). Ce composant
 * **affiche** — en particulier il ne refait pas l'addition « à recevoir », dont
 * le piège (ne pas compter `blocked` deux fois) est épinglé par une fiche.
 */
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { formatMoneyFromCents } from '@/lib/pricing-example';
import { laSyntheseEstVide, type Synthese } from '@/lib/versements/synthese-des-versements';

type Proprietes = {
  synthese: Synthese;
  /** Étiquette BCP 47 — elle vient de `intlTagFor`, jamais reconstruite (D369). */
  etiquette: string;
  /** Ce qu'on dit quand il n'y a rien. ⛔ *Un vide n'est pas une erreur.* */
  vide: string;
  mots: { aRecevoir: string; enCours: string; aVenir: string; explication: string };
  /**
   * **Repliée, la carte devient une barre.** Les maquettes le montrent dès
   * qu'un accordéon s'ouvre : le total reste lisible, et la place va au détail
   * qu'on vient de demander. *Un résumé qui ne cède jamais la place finit par
   * occuper l'écran de quelqu'un qui lit autre chose.*
   */
  compacte?: boolean;
};

export function CarteDeSynthese({ synthese, etiquette, vide, mots, compacte = false }: Proprietes) {
  const argent = (cents: number) => formatMoneyFromCents(cents, etiquette, synthese.devise);

  if (compacte) {
    return (
      <View style={[styles.barre, { backgroundColor: Brand.teal }]}>
        <ThemedText type="small" style={[styles.surTeal, { color: Brand.encreSurTeal }]}>
          {mots.aRecevoir}
        </ThemedText>
        <ThemedText type="subtitle" style={[styles.montantCompact, { color: Brand.encreSurTeal }]}>
          {argent(synthese.aRecevoirCents)}
        </ThemedText>
      </View>
    );
  }

  return (
    <View style={[styles.carte, { backgroundColor: Brand.teal }]}>
      <ThemedText type="small" style={[styles.surTeal, { color: Brand.encreSurTeal }]}>
        {mots.aRecevoir}
      </ThemedText>
      {/* `adjustsFontSizeToFit` est volontairement ABSENT : la spécification
          demande une mise à l'échelle jusqu'à 200 %, et rétrécir le texte pour
          le faire tenir annulerait le réglage du lecteur. */}
      <ThemedText type="title" style={[styles.montant, { color: Brand.encreSurTeal }]}>
        {argent(synthese.aRecevoirCents)}
      </ThemedText>
      <ThemedText type="small" style={[styles.surTealDiscret, { color: Brand.encreSurTeal }]}>
        {laSyntheseEstVide(synthese) ? vide : mots.explication}
      </ThemedText>

      <View style={styles.trait} />

      <View style={styles.colonnes}>
        {[
          { libelle: mots.enCours, valeur: synthese.enCoursCents, point: '#F59E0B' },
          { libelle: mots.aVenir, valeur: synthese.aVenirCents, point: '#94A3B8' },
        ].map((colonne, rang) => (
          <View key={colonne.libelle} style={[styles.colonne, rang === 1 ? styles.colonneDroite : null]}>
            <View style={styles.titreDeColonne}>
              {/* La pastille DOUBLE le libellé, elle ne le remplace pas : on ne
                  distingue jamais deux chiffres par la seule couleur (AA). */}
              <View style={[styles.point, { backgroundColor: colonne.point }]} />
              <ThemedText type="small" style={[styles.surTealDiscret, { color: Brand.encreSurTeal }]}>
                {colonne.libelle}
              </ThemedText>
            </View>
            <ThemedText type="smallBold" style={[styles.montantDeColonne, { color: Brand.encreSurTeal }]}>
              {argent(colonne.valeur)}
            </ThemedText>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  carte: { borderRadius: 20, padding: Spacing.three, gap: Spacing.half },
  barre: {
    borderRadius: 14, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  montant: { fontVariant: ['tabular-nums'] },
  montantCompact: { fontVariant: ['tabular-nums'] },
  surTeal: { opacity: 0.9 },
  surTealDiscret: { opacity: 0.8 },
  trait: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.25)', marginVertical: Spacing.two },
  colonnes: { flexDirection: 'row' },
  colonne: { flex: 1, gap: 2 },
  colonneDroite: { paddingLeft: Spacing.three, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: 'rgba(255,255,255,0.25)' },
  titreDeColonne: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  point: { width: 6, height: 6, borderRadius: 3 },
  montantDeColonne: { fontVariant: ['tabular-nums'] },
});
