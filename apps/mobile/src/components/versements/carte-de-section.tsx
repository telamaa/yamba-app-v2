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
import { useEffect, useRef, useState } from 'react';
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
  children?: React.ReactNode;
};

export function CarteDeSection({
  icone, teinte, titre, sousTitre = null, valeur = null,
  pastille = null, deplieParDefaut = false, statique = false, children,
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
          style={{ transform: [{ rotate: rotation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }) }] }}>
          {/**
            * ⛔ **C'ÉTAIT `echanger`, ET ÇA SE VOYAIT : DEUX FLÈCHES ⇅.**
            *
            * Vu à l'écran le 19/12 sur les trois cartes repliables. Le nom
            * d'icône de ce dépôt dit ce que l'icône VEUT DIRE (`lib/icones.ts`,
            * D143) — et `echanger` veut dire « permuter », pas « déplier ».
            * J'avais choisi le nom sans regarder le glyphe.
            *
            * `Accordeon` (D173) tranchait déjà la question trois fichiers plus
            * loin : `chevron-avant` tourné de 0 à **90°**. *La question n'est
            * pas « comment la faire » mais « où est-elle déjà faite ».*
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
      {/**
        * ⛔ **R77.15 — LE CONTENU DÉPLIÉ AVAIT LE FOND DE SON EN-TÊTE.**
        * *« accordéon : changer de fond de couleur pour les éléments enfants
        * afin de différencier visuellement. »* Vu sur la capture : l'historique
        * ouvert se fondait dans sa propre carte, et un simple filet d'un pixel
        * devait porter toute la séparation. *Une frontière qui tient sur un
        * cheveu n'est pas lue.*
        *
        * Le corps prend donc la TROISIÈME surface du thème
        * (`backgroundSelected`), et la hiérarchie fonctionne dans les deux
        * sens : les cartes imbriquées — une ligne de virement est elle-même
        * une carte — reprennent `backgroundElement` et se détachent à nouveau
        * sur ce fond. *Trois surfaces suffisent à dire trois niveaux.*
        */}
      {children !== undefined ? (
        <View
          style={[
            styles.corps,
            { display: deplie ? 'flex' : 'none', backgroundColor: theme.backgroundSelected },
          ]}>
          {children}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  carte: { borderRadius: 16, overflow: 'hidden' },
  cible: { minHeight: 44 },
  entete: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two, padding: Spacing.three },
  vignette: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  mots: { flex: 1, gap: 1 },
  droite: { alignItems: 'flex-end', gap: Spacing.half },
  valeur: { fontVariant: ['tabular-nums'] },
  // Plus de filet : *c'est le changement de surface qui sépare*, pas un cheveu.
  corps: { padding: Spacing.three, gap: Spacing.two },
});
