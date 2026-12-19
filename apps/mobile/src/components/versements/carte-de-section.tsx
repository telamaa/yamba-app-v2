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
 * ── CE QUE CE GABARIT REMPLACE ─────────────────────────────────────────────
 * `Accordeon` (D173) reste le composant générique du dépôt. Celui-ci est sa
 * déclinaison pour un écran d'ARGENT : il ajoute l'icône, la valeur et la
 * pastille, et il garde tout ce qui comptait — contenu **monté** quand replié
 * (*un accordéon qui démonte son contenu est un accordéon qui oublie*), cible
 * de 44 pt, état annoncé par `accessibilityState`.
 */
import { Children, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icone } from '@/components/ui/icone';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAnimationsReduites } from '@/hooks/use-animations-reduites';
import { devraitAnimer } from '@/lib/moment-de-reussite';
import type { NomDIcone } from '@/lib/icones';

export type Proprietes = {
  icone: NomDIcone;
  /** La teinte de l'icône — celle du ton, jamais une couleur de plus. */
  teinte: { fond: string; encre: string };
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
   * ⛔ **R77.17 — LA SECTION N'EST PLUS UNE CARTE, C'EST UNE RANGÉE.**
   *
   * Les maquettes 02 et 03 ne posent pas six cartes flottantes : elles posent
   * **un conteneur bordé** et, dedans, des rangées séparées par un filet. La
   * différence n'est pas cosmétique — *six cartes font six objets ; un
   * conteneur fait une liste*, et une liste se parcourt.
   *
   * En mode rangée, le bloc ne peint rien et n'arrondit rien : c'est
   * `ConteneurDeRangees` qui porte le fond, la bordure et les filets.
   */
  rangee?: boolean;
  children?: React.ReactNode;
};

export function CarteDeSection({
  icone, teinte, titre, sousTitre = null, valeur = null,
  pastille = null, deplieParDefaut = false, statique = false, rangee = false, children,
}: Proprietes) {
  const theme = useTheme();
  const [deplie, setDeplie] = useState(deplieParDefaut);
  const reduites = useAnimationsReduites();
  const rotation = useRef(new Animated.Value(deplieParDefaut ? 1 : 0)).current;

  useEffect(() => {
    if (!devraitAnimer(reduites)) { rotation.setValue(deplie ? 1 : 0); return; }
    Animated.timing(rotation, { toValue: deplie ? 1 : 0, duration: 180, useNativeDriver: true }).start();
  }, [deplie, reduites, rotation]);

  const entete = (
    <View style={styles.entete}>
      <View style={[styles.vignette, { backgroundColor: teinte.fond }]}>
        <Icone nom={icone} taille="petite" couleur={teinte.encre} />
      </View>
      <View style={styles.mots}>
        <ThemedText type="smallBold">{titre}</ThemedText>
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
    <View style={rangee ? styles.rangee : [styles.carte, { backgroundColor: theme.backgroundElement }]}>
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
        <View
          style={[
            styles.corps,
            { display: deplie ? 'flex' : 'none', borderTopColor: theme.backgroundSelected },
          ]}>
          {children}
        </View>
      ) : null}
    </View>
  );
}

/**
 * **LE CONTENEUR DES MAQUETTES 02 ET 03.** Un bloc bordé, et dedans des
 * rangées séparées par un filet — jamais six cartes qui flottent.
 *
 * ⛔ `Children.toArray` **écarte les `null` et les `false`**, et c'est ce qui
 * rend la chose sûre : une section masquée (le calendrier, R77.18) ne laisse
 * pas un filet orphelin derrière elle. *Un séparateur sans voisin est une
 * barre au milieu de rien.*
 */
export function ConteneurDeRangees({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const rangees = Children.toArray(children);
  return (
    <View
      style={[
        styles.conteneur,
        { backgroundColor: theme.backgroundElement, borderColor: theme.backgroundSelected },
      ]}>
      {rangees.map((enfant, position) => (
        <View
          key={position}
          style={position === 0 ? undefined : [styles.filet, { borderTopColor: theme.backgroundSelected }]}>
          {enfant}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  conteneur: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  filet: { borderTopWidth: StyleSheet.hairlineWidth },
  rangee: {},
  carte: { borderRadius: 16, overflow: 'hidden' },
  cible: { minHeight: 44 },
  entete: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: Spacing.three },
  vignette: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  mots: { flex: 1, gap: 1 },
  droite: { alignItems: 'flex-end', gap: Spacing.half },
  valeur: { fontVariant: ['tabular-nums'] },
  corps: { borderTopWidth: StyleSheet.hairlineWidth, padding: Spacing.three, gap: Spacing.two },
});
