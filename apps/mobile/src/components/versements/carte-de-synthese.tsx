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
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icone } from '@/components/ui/icone';
import { Brand, Spacing } from '@/constants/theme';
import { formatMoneyFromCents } from '@/lib/pricing-example';
import { laSyntheseEstVide, type Synthese } from '@/lib/versements/synthese-des-versements';

type Proprietes = {
  synthese: Synthese;
  /** Étiquette BCP 47 — elle vient de `intlTagFor`, jamais reconstruite (D369). */
  etiquette: string;
  mots: { aRecevoir: string; enCours: string; aVenir: string; explication: string; aide: string };
  /**
   * **Repliée, la carte devient une barre.** Les maquettes le montrent dès
   * qu'un accordéon s'ouvre : le total reste lisible, et la place va au détail
   * qu'on vient de demander. *Un résumé qui ne cède jamais la place finit par
   * occuper l'écran de quelqu'un qui lit autre chose.*
   */
  compacte?: boolean;
};

export function CarteDeSynthese({ synthese, etiquette, mots, compacte = false }: Proprietes) {
  const argent = (cents: number) => formatMoneyFromCents(cents, etiquette, synthese.devise);
  const [aideOuverte, setAideOuverte] = useState(false);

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
      {/**
        * ⛔ **R77.15 — « épure-la encore : à recevoir à gauche, le montant à
        * droite ».** L'étiquette, le montant et une phrase de deux lignes
        * s'empilaient sur trois rangs : la carte dominante occupait un tiers du
        * premier écran pour dire un seul nombre. *Une étiquette et sa valeur
        * sont une seule information ; les empiler en fait trois.*
        */}
      <View style={styles.rangeeDuTotal}>
        <View style={styles.etiquette}>
          <ThemedText type="small" style={[styles.surTeal, { color: Brand.encreSurTeal }]}>
            {mots.aRecevoir}
          </ThemedText>
          {/**
            * ⛔ **ET L'EXPLICATION PASSE DERRIÈRE UN ⓘ.** *« le texte "Ce que
            * Yamba te doit…" dans une info-bulle »* — il répond à une question
            * qu'on se pose **une fois**, et il la répondait à chaque visite, en
            * deux lignes, juste sous le chiffre venu pour être lu.
            *
            * ⚠️ **Il n'est pas supprimé, il est rangé** : la définition de « à
            * recevoir » est ce qui empêche de confondre ce total avec le solde
            * du compte. *Une information rare n'est pas une information
            * inutile ; elle est mal placée.*
            *
            * ℹ️ **Le motif vit ICI, pas dans `components/ui`** : il n'a qu'un
            * appelant. Le jour où un second écran en veut un, il déménage —
            * c'est ce qu'a fait `Brand.encreSurMangue` (D178 lot 2b). *On
            * partage ce qui est partagé, pas ce qui pourrait l'être.*
            */}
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
            demande une mise à l'échelle jusqu'à 200 %, et rétrécir le texte pour
            le faire tenir annulerait le réglage du lecteur. */}
        <ThemedText type="title" style={[styles.montant, { color: Brand.encreSurTeal }]}>
          {argent(synthese.aRecevoirCents)}
        </ThemedText>
      </View>

      {aideOuverte ? (
        <ThemedText
          type="micro"
          accessibilityRole="text"
          style={[styles.bulle, styles.surTealDiscret, { color: Brand.encreSurTeal }]}>
        {/**
          * ⛔ **IL Y AVAIT DEUX PHRASES POUR DIRE ZÉRO.** Vu à l'écran le 19/12 :
          * « À recevoir », « 0,00 € », puis « Rien à recevoir pour l'instant. »
          * — *trois façons de dire la même chose, empilées*, dans un écran dont
          * la recette reproche le trop-plein de texte depuis deux tours.
          *
          * Le montant dit déjà qu'il n'y a rien. Ce que le membre ne sait PAS,
          * c'est ce que « à recevoir » recouvre — et l'explication le dit, à
          * zéro comme à 185 €. *On garde la phrase qui apprend quelque chose.*
          */}
          {mots.explication}
        </ThemedText>
      ) : null}

      {/**
        * ⛔ **ET LES DEUX COLONNES À ZÉRO N'APPRENAIENT RIEN NON PLUS.**
        * « En cours 0,00 € | À venir 0,00 € » sous un total de 0,00 € : la
        * décomposition d'un vide est un vide en trois morceaux. Elle ne
        * s'affiche donc que lorsqu'il y a quelque chose à décomposer — et
        * c'est `laSyntheseEstVide` qui le dit, la règle pure qui existait
        * déjà et que plus rien n'appliquait.
        */}
      {laSyntheseEstVide(synthese) ? null : (
        <>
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
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  /**
   * ⛔ **`gap: Spacing.half` valait DEUX pixels** entre l'étiquette, un montant
   * de 30 pt et sa phrase d'explication. Les maquettes aèrent la carte
   * dominante : c'est elle qu'on regarde en premier, et un chiffre collé à son
   * étiquette se lit comme un bloc, pas comme une réponse.
   */
  carte: { borderRadius: 20, padding: Spacing.three, gap: Spacing.one },
  /** L'étiquette à gauche, le montant à droite — une seule information. */
  rangeeDuTotal: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: Spacing.two },
  etiquette: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one, flexShrink: 1 },
  declencheur: { minHeight: 24, justifyContent: 'center' },
  /** La bulle : un encart sur l'aplat, pas une ligne de plus. */
  bulle: {
    backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 10,
    paddingHorizontal: Spacing.two, paddingVertical: Spacing.one, marginTop: Spacing.one,
  },
  barre: {
    borderRadius: 14, paddingHorizontal: Spacing.three, paddingVertical: Spacing.two,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
  },
  montant: { fontVariant: ['tabular-nums'] },
  montantCompact: { fontVariant: ['tabular-nums'] },
  surTeal: { opacity: 0.9 },
  surTealDiscret: { opacity: 0.8 },
  trait: { height: StyleSheet.hairlineWidth, backgroundColor: 'rgba(255,255,255,0.25)', marginVertical: Spacing.three },
  colonnes: { flexDirection: 'row' },
  colonne: { flex: 1, gap: Spacing.one },
  colonneDroite: { paddingLeft: Spacing.three, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: 'rgba(255,255,255,0.25)' },
  titreDeColonne: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  point: { width: 6, height: 6, borderRadius: 3 },
  montantDeColonne: { fontVariant: ['tabular-nums'] },
});
