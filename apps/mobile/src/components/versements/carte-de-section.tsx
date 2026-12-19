/**
 * carte-de-section.tsx — LE GABARIT DES CARTES DE « MES VERSEMENTS » (R77.8).
 * ============================================================================
 * **Né d'une recette qui a refusé l'écran deux fois.** Le premier jet rendait
 * les sections en **lignes nues** — chevron, titre, résumé — là où les maquettes
 * posent des **cartes** : une icône carrée teintée, un titre, un sous-titre, une
 * valeur, une pastille d'état, un chevron.
 *
 * ⛔ **Et ce n'est pas de la décoration.** L'icône et la pastille portent
 * l'information que le texte seul noie : *d'un coup d'œil, on voit qu'il y a
 * trois sections, laquelle attend quelque chose, et combien.* Un empilement de
 * lignes grises demande de LIRE pour trouver la même chose.
 *
 * ⚠️ **ET CES CARTES SONT INDÉPENDANTES — il n'y a pas de cadre autour.**
 * R77.17 en avait dessiné un, pris sur les maquettes : c'était le **châssis du
 * téléphone du mockup**, reconnaissable à ce qu'il englobait aussi l'en-tête de
 * l'écran. *Une maquette montre le produit ET son support ; reproduire le
 * support, c'est livrer le cadre de la photo avec la photo* (R77.23).
 *
 * ── CE QUE CE GABARIT REMPLACE ─────────────────────────────────────────────
 * `Accordeon` (D173) reste le composant générique du dépôt. Celui-ci est sa
 * déclinaison pour un écran d'ARGENT : il ajoute l'icône, la valeur et la
 * pastille, et il garde tout ce qui comptait — contenu **monté** quand replié
 * (*un accordéon qui démonte son contenu est un accordéon qui oublie*), cible
 * de 44 pt, état annoncé par `accessibilityState`.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icone } from '@/components/ui/icone';
import { TraitPointille } from './trait-pointille';
import { Spacing } from '@/constants/theme';
import { COTE_DE_LICONE, ECART_ICONE_LIBELLE, RAYON_DE_BLOC } from '@/lib/gabarit-de-reglages';
import { useTheme } from '@/hooks/use-theme';
import { useAnimationsReduites } from '@/hooks/use-animations-reduites';
import { devraitAnimer } from '@/lib/moment-de-reussite';
import type { NomDIcone } from '@/lib/icones';

export type Proprietes = {
  icone: NomDIcone;
  titre: string;
  /** Sous le titre, en gris : « Dernier reçu · 14 déc. » */
  sousTitre?: string | null;
  /** À droite, en gras : un montant déjà mis en forme. */
  valeur?: string | null;
  /** Sous la valeur : la pastille d'état, déjà rendue par l'appelant. */
  pastille?: React.ReactNode;
  deplieParDefaut?: boolean;
  /** Pas de chevron, pas de pliage : une carte qui ne s'ouvre pas. */
  statique?: boolean;
  /**
   * Le trait qui sépare l'en-tête du corps. **Pointillé** dans la carte d'un
   * virement (la frise en fait partie), **plein** ailleurs — c'est ce que
   * montrent les deux maquettes, et la différence n'est pas gratuite : *un
   * pointillé dit « la suite du même objet », un trait plein « autre chose ».*
   */
  pointille?: boolean;
  /**
   * ⛔ **R77.29 — L'INFO-BULLE DE LA CARTE.**
   *
   * *« Le texte dans virement bancaire, mets-le dans info-bulle. »* Un
   * paragraphe posé dans le corps d'une carte se lit **à chaque ouverture** ;
   * derrière un ⓘ, il se lit **quand on se pose la question** — et c'est le
   * même geste que la barre « À recevoir », donc le même apprentissage.
   *
   * > *Une information rare n'est pas inutile : elle est mal placée.*
   *
   * `libelle` nomme le bouton pour les lecteurs d'écran (D105 2A : c'est le
   * BOUTON qui porte le nom, jamais le glyphe).
   */
  aide?: { libelle: string; texte: React.ReactNode } | null;
  children?: React.ReactNode;
};

export function CarteDeSection({
  icone, titre, sousTitre = null, valeur = null,
  pastille = null, deplieParDefaut = false, statique = false,
  pointille = false, aide = null, children,
}: Proprietes) {
  const theme = useTheme();
  const [deplie, setDeplie] = useState(deplieParDefaut);
  const [aideOuverte, setAideOuverte] = useState(false);
  const reduites = useAnimationsReduites();
  const rotation = useRef(new Animated.Value(deplieParDefaut ? 1 : 0)).current;

  useEffect(() => {
    if (!devraitAnimer(reduites)) { rotation.setValue(deplie ? 1 : 0); return; }
    Animated.timing(rotation, { toValue: deplie ? 1 : 0, duration: 180, useNativeDriver: true }).start();
  }, [deplie, reduites, rotation]);

  const entete = (
    <View style={styles.entete}>
      {/**
        * ⛔ **R77.35 — QUATRE TRAITEMENTS D'ICÔNE SUR UN MÊME ÉCRAN.**
        *
        * Vu en thème CLAIR : un portefeuille gris nu, une horloge verte cerclée,
        * des portefeuilles rouges et verts minuscules, une banque dans un carré
        * teinté. *Une charte ne se défait pas par malveillance : elle se défait
        * par quatre décisions locales toutes défendables.*
        *
        * La charte du dépôt est dans `RangeeDeReglage` : un glyphe **`petite`
        * (16)**, en **`theme.textSecondary`**, dans une fente de
        * `COTE_DE_LICONE` (29), à `ECART_ICONE_LIBELLE` (12) du libellé. Le
        * carré y est de la couleur du bloc, donc **invisible** — c'est une
        * FENTE, pas une pastille.
        *
        * > *La couleur d'état vit dans la pastille, pas dans l'icône du sujet.*
        * > L'icône dit DE QUOI on parle ; la pastille dit OÙ ça en est.
        */}
      <View style={styles.fente}>
        <Icone nom={icone} taille="petite" couleur={theme.textSecondary} />
      </View>
      <View style={styles.mots}>
        <View style={styles.titreEtAide}>
          <ThemedText type="smallBold">{titre}</ThemedText>
          {aide !== null ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={aide.libelle}
              accessibilityState={{ expanded: aideOuverte }}
              onPress={() => setAideOuverte((v) => !v)}
              hitSlop={12}>
              <Icone nom="info" taille="dansLeTexte" couleur={theme.textSecondary} />
            </Pressable>
          ) : null}
        </View>
        {sousTitre !== null ? (
          <ThemedText type="small" themeColor="textSecondary">{sousTitre}</ThemedText>
        ) : null}
      </View>
      {valeur !== null || pastille !== null ? (
        <View style={styles.droite}>
          {valeur !== null ? <ThemedText type="smallBold" style={styles.valeur}>{valeur}</ThemedText> : null}
          {pastille}
        </View>
      ) : null}
      {!statique ? (
        <Animated.View
          style={{ transform: [{ rotate: rotation.interpolate({ inputRange: [0, 1], outputRange: ['90deg', '270deg'] }) }] }}>
          {/**
            * ⛔ **C'ÉTAIT `echanger`, ET ÇA SE VOYAIT : DEUX FLÈCHES ⇅.**
            *
            * Vu à l'écran le 19/12 sur les trois cartes repliables. Le nom
            * d'icône de ce dépôt dit ce que l'icône VEUT DIRE (`lib/icones.ts`,
            * D143) — et `echanger` veut dire « permuter », pas « déplier ».
            * J'avais choisi le nom sans regarder le glyphe.
            *
            * `Accordeon` (D173) donnait le glyphe — `chevron-avant` — et c'est
            * de lui qu'il vient. *La question n'est pas « comment la faire »
            * mais « où est-elle déjà faite ».*
            *
            * ⛔ **MAIS PAS SA ROTATION.** `Accordeon` tourne de 0 à 90°, donc
            * son chevron pointe à DROITE au repos. Les maquettes 02 et 03 le
            * posent vers le BAS fermé et vers le HAUT ouvert — 90° → 270°.
            * *Reprendre un composant voisin ne dispense pas de regarder ce
            * qu'il fait* : j'avais copié la rotation avec le glyphe, et
            * l'écran affichait des « › » là où il fallait des « ⌄ ».
            *
            * ⚠️ `Accordeon` **n'est pas touché** : il sert des dizaines
            * d'écrans et sa rotation y est juste depuis D173. *On ne change
            * pas une charte parce qu'un écran a besoin d'autre chose* — c'est
            * l'écran qui porte sa déclinaison.
            */}
          <Icone nom="chevron-avant" taille="petite" couleur={theme.textSecondary} />
        </Animated.View>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.carte, { backgroundColor: theme.backgroundElement }]}>
      {statique ? (
        entete
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: deplie }}
          onPress={() => setDeplie((v) => !v)}
          style={styles.cible}>
          {entete}
        </Pressable>
      )}

      {/* ⛔ **Le contenu reste MONTÉ quand il est replié** (D173) : on le masque,
          on ne le démonte pas. Le calendrier porte un mois choisi et un jour
          sélectionné — les démonter perdrait la navigation à chaque repli. */}
      {aide !== null && aideOuverte ? (
        <View style={[styles.bulle, { backgroundColor: theme.backgroundSelected }]}>{aide.texte}</View>
      ) : null}

      {/**
        * ⛔ **R77.16 — J'AVAIS COLORÉ LE MAUVAIS OBJET, ET LA RECETTE L'A DIT
        * SANS DÉTOUR : *« tout le fond de l'accordéon doit être de la même
        * couleur ; ce que t'as fait, ce n'est vraiment pas ce que j'ai
        * demandé. »***
        *
        * La demande était *« changer de fond pour les ÉLÉMENTS ENFANTS »* —
        * les lignes **dans** l'accordéon. J'ai teinté le **CORPS** de
        * l'accordéon : la carte s'est retrouvée bicolore, en-tête d'un côté,
        * contenu de l'autre, ce qui est précisément l'inverse.
        *
        * > *Un conteneur et son contenu ne sont pas le même objet. Teinter le
        * > contenant pour distinguer le contenu les confond tous les deux.*
        *
        * La carte est donc d'une seule couleur, de l'en-tête au dernier
        * enfant ; ce sont les enfants qui portent leur propre surface (voir
        * `LigneDeVirement`, rang « enfant »). Le filet revient : il sépare
        * sans changer de couleur, comme sur les maquettes.
        */}
      {children !== undefined ? (
        <View style={{ display: deplie ? 'flex' : 'none' }}>
          {/* ⛔ **R77.31 — LE POINTILLÉ EST DESSINÉ, PAS DÉCLARÉ.**
              `borderStyle: 'dashed'` n'est honoré par React Native que si
              TOUS les côtés portent une bordure : sur un seul côté, il rend un
              trait plein. *Une propriété acceptée n'est pas une propriété
              appliquée* — le typecheck garde la forme d'un style, pas son
              effet. */}
          {pointille ? (
            <View style={styles.pointille}>
              <TraitPointille sens="horizontal" couleur={theme.backgroundSelected} />
            </View>
          ) : null}
          <View
            style={[
              styles.corps,
              pointille ? styles.corpsSansFilet : { borderTopColor: theme.backgroundSelected },
            ]}>
            {children}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  /**
   * ⛔ **R77.34 — LA CHARTE EST DANS `gabarit-de-reglages.ts`, PAS ICI.**
   *
   * *« respecte la charte graphique en light et dark en comparaison avec la
   * page Trajet. »* Mesuré : les blocs groupés du dépôt (`BlocDeReglages`, que
   * « Mes trajets » et « Mes envois » emploient) portent `RAYON_DE_BLOC` — 12,
   * *« le même que les cartes de trajet, pour une seule langue de formes »*.
   * J'avais écrit 16, puis 14 ailleurs : **trois rayons pour une seule app.**
   *
   * > *Un littéral qui vit dans un composant ne protège que ce composant*
   * > (D149, D110). On importe le jeton, on ne recopie pas le nombre.
   */
  carte: { borderRadius: RAYON_DE_BLOC, overflow: 'hidden' },
  cible: { minHeight: 44 },
  // La gouttière du bloc groupé : 12, comme `BlocDeReglages`.
  entete: { flexDirection: 'row', alignItems: 'center', gap: ECART_ICONE_LIBELLE, paddingHorizontal: 12, paddingVertical: 12 },
  /** La FENTE de la charte : elle aligne, elle ne peint pas. */
  fente: { width: COTE_DE_LICONE, alignItems: 'center' },
  mots: { flex: 1, gap: 1 },
  titreEtAide: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  /** La bulle : un encart dans la carte, sous l'en-tête qui l'a ouverte. */
  bulle: { marginHorizontal: 12, marginBottom: 12, borderRadius: 10, padding: Spacing.two, gap: Spacing.half },
  droite: { alignItems: 'flex-end', gap: Spacing.half },
  valeur: { fontVariant: ['tabular-nums'] },
  corps: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingVertical: 12, gap: Spacing.two },
  corpsSansFilet: { borderTopWidth: 0 },
  /** Le pointillé prend la gouttière de la carte, comme le ferait un filet. */
  pointille: { paddingHorizontal: 12 },
});
