/**
 * carte-de-synthese.tsx — UNE BARRE, UN NOMBRE (R77.17).
 * ========================================================
 * La première chose à l'écran, et désormais **une seule rangée** : l'étiquette
 * à gauche, le montant à droite, sur l'aplat teal.
 *
 * ⛔ **Trois formes successives, et la troisième est celle des maquettes 02
 * et 03.** Le premier jet faisait trois cartes ; le deuxième une grande carte
 * (étiquette, montant, phrase, deux colonnes) qui occupait un tiers du premier
 * écran pour dire un nombre ; celle-ci fait **une barre**.
 *
 * ── OÙ EST PASSÉ LE DÉTAIL ────────────────────────────────────────────────
 * Derrière le **ⓘ**, et c'est la seule façon de tenir les deux consignes à la
 * fois : *« épure »* et *« ne perds pas de données »*. La bulle porte ce que
 * la barre ne dit pas — ce que « à recevoir » recouvre, **En cours**,
 * **À venir**, et **Reçus ce mois**.
 *
 * > *Une information rare n'est pas une information inutile : elle est mal
 * > placée.* Sur l'écran permanent, elle coûtait quatre lignes à chaque
 * > visite ; derrière un geste, elle ne coûte rien et reste atteignable.
 *
 * ── LA RÈGLE EST AILLEURS, ET C'EST VOULU ──────────────────────────────────
 * Le calcul vit dans `lib/versements/synthese-des-versements.ts`, pur et sous
 * fiche : *une règle qu'on veut tester SORT de l'écran* (A223). Ce composant
 * **affiche** — en particulier il ne refait pas l'addition « à recevoir »,
 * dont le piège (ne pas compter `blocked` deux fois) est épinglé par une fiche.
 */
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icone } from '@/components/ui/icone';
import { Brand, Spacing } from '@/constants/theme';
import { RAYON_DE_BLOC } from '@/lib/gabarit-de-reglages';
import { formatMoneyFromCents } from '@/lib/pricing-example';
import { laSyntheseEstVide, type Synthese } from '@/lib/versements/synthese-des-versements';

type Proprietes = {
  synthese: Synthese;
  /** Étiquette BCP 47 — elle vient de `intlTagFor`, jamais reconstruite (D369). */
  etiquette: string;
  mots: {
    aRecevoir: string;
    enCours: string;
    aVenir: string;
    recusCeMois: string;
    explication: string;
    aide: string;
  };
};

export function CarteDeSynthese({ synthese, etiquette, mots }: Proprietes) {
  const argent = (cents: number) => formatMoneyFromCents(cents, etiquette, synthese.devise);
  const [aideOuverte, setAideOuverte] = useState(false);

  /**
   * ⛔ `recusCeMoisCents === null` ne veut PAS dire zéro : il veut dire
   * « une période est filtrée, la question n'a pas de sens ici » (D328). La
   * ligne s'efface alors, plutôt que d'afficher un tiret.
   */
  const detail: Array<{ libelle: string; valeur: string }> = [
    ...(laSyntheseEstVide(synthese)
      ? []
      : [
          { libelle: mots.enCours, valeur: argent(synthese.enCoursCents) },
          { libelle: mots.aVenir, valeur: argent(synthese.aVenirCents) },
        ]),
    ...(synthese.recusCeMoisCents === null
      ? []
      : [{ libelle: mots.recusCeMois, valeur: argent(synthese.recusCeMoisCents) }]),
  ];

  return (
    <View style={[styles.barre, { backgroundColor: Brand.tealProfond }]}>
      <View style={styles.rangee}>
        <View style={styles.etiquette}>
          {/* R77.27 — l'icône de la maquette, devant l'étiquette : *un sujet
              se reconnaît avant d'être lu.* */}
          <Icone nom="portefeuille" taille="petite" couleur={Brand.encreSurTeal} />
          <ThemedText type="small" style={[styles.surTeal, { color: Brand.encreSurTeal }]}>
            {mots.aRecevoir}
          </ThemedText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={mots.aide}
            accessibilityState={{ expanded: aideOuverte }}
            onPress={() => setAideOuverte((v) => !v)}
            hitSlop={12}
            style={styles.declencheur}>
            <Icone nom="info" taille="dansLeTexte" couleur={Brand.encreSurTeal} />
          </Pressable>
        </View>
        {/* `adjustsFontSizeToFit` est volontairement ABSENT : la spécification
            demande une mise à l'échelle jusqu'à 200 %, et rétrécir le texte
            pour le faire tenir annulerait le réglage du lecteur. */}
        <ThemedText type="subtitle" style={[styles.montant, { color: Brand.encreSurTeal }]}>
          {argent(synthese.aRecevoirCents)}
        </ThemedText>
      </View>

      {aideOuverte ? (
        <View style={styles.bulle}>
          <ThemedText type="micro" style={[styles.surTealDiscret, { color: Brand.encreSurTeal }]}>
            {mots.explication}
          </ThemedText>
          {detail.map((ligne) => (
            <View key={ligne.libelle} style={styles.rangeeDuDetail}>
              <ThemedText type="micro" style={[styles.surTealDiscret, { color: Brand.encreSurTeal }]}>
                {ligne.libelle}
              </ThemedText>
              <ThemedText type="micro" style={[styles.montantDuDetail, { color: Brand.encreSurTeal }]}>
                {ligne.valeur}
              </ThemedText>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  barre: { borderRadius: RAYON_DE_BLOC, paddingHorizontal: 12, paddingVertical: Spacing.two },
  rangee: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  etiquette: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, flexShrink: 1 },
  declencheur: { minHeight: 24, justifyContent: 'center' },
  montant: { fontVariant: ['tabular-nums'] },
  surTeal: { opacity: 0.9 },
  surTealDiscret: { opacity: 0.85 },
  /**
   * ⛔ **UN VOILE, PAS UNE COULEUR — et sa raison vit ici parce que le
   * recensement des teintes ne la réclamera pas.** Ce détecteur ne lit que les
   * `#RRGGBB` (trou mesuré, R77.19) : rien ne m'obligerait à justifier cette
   * valeur. *Une justification qu'aucune garde ne réclame se note quand même,
   * ou elle n'existera jamais.*
   *
   * Du blanc à 12 % sur l'aplat teal : une **opacité** posée sur un fond
   * connu, pas une teinte de palette. Une couleur de thème y serait illisible
   * d'un côté ou de l'autre, puisque la barre reste teal en clair comme en
   * sombre — même raison que `Brand.encreSurTeal`. Elle ne porte aucune
   * information seule : le texte est écrit dessus.
   */
  bulle: {
    backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 10, marginTop: Spacing.two,
    paddingHorizontal: Spacing.two, paddingVertical: Spacing.one + 2, gap: Spacing.half,
  },
  rangeeDuDetail: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: Spacing.two },
  montantDuDetail: { fontVariant: ['tabular-nums'] },
});
