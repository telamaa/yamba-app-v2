/**
 * accordeon.tsx — un bloc qui se replie (D173)
 * =============================================
 * **UN CONTRÔLE REDESSINÉ, ET D143 EXIGE SA RAISON.** Le web a
 * `<details>/<summary>`, natif et accessible pour rien. **iOS et Android n'ont
 * aucun équivalent** : ni composant système, ni motif nommé dans les Human
 * Interface Guidelines ou Material pour un bloc repliable inline (le
 * « expansion panel » de Material est un composant de bibliothèque, pas du
 * système).
 *
 * Ce qui reste natif : la typographie du thème, l'icône par son SENS
 * (`lib/icones.ts`, jamais un nom de glyphe), « Réduire les animations », et
 * l'état d'expansion annoncé par `accessibilityState` — que VoiceOver et
 * TalkBack lisent tous les deux.
 *
 * ── DEUX DÉCISIONS QUI NE SE LISENT PAS ─────────────────────────────────────
 *
 * **① LE CONTENU RESTE MONTÉ QUAND IL EST REPLIÉ.** On le masque
 * (`display: 'none'`), on ne le démonte pas. Le bloc Rendez-vous porte des états
 * de chargement et un formulaire : le démonter perdrait une saisie en cours à
 * chaque repli. *Un accordéon qui démonte son contenu est un accordéon qui
 * oublie.*
 *
 * **② L'EN-TÊTE ENTIER EST LA CIBLE, et il fait 44 pt.** Un chevron seul est
 * une cible de 14 px au milieu d'une ligne : on le rate. La cible minimale
 * d'Apple s'applique au geste, pas à l'icône.
 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icone } from '@/components/ui/icone';
import { Brand, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useAnimationsReduites } from '@/hooks/use-animations-reduites';
import { devraitAnimer } from '@/lib/moment-de-reussite';

type Proprietes = {
  titre: string;
  /** Le résumé affiché à droite du titre quand il est replié. */
  resume?: string | null;
  /** Un point d'attention : quelque chose est attendu du membre. */
  signale?: boolean;
  /** Déplié au premier rendu. Le membre reste maître ensuite. */
  deplieParDefaut?: boolean;
  /**
   * **LE SECOND MODE, PILOTÉ (D219).** Fourni, il rend le parent maître du
   * pli : c'est ce dont un PARCOURS a besoin, où poser une photo doit ouvrir
   * l'étape suivante. Le membre garde la main — son geste remonte par
   * `onBasculerAction`, et c'est au parent d'en tenir compte.
   *
   * **Ce n'est pas un contournement de la décision ci-dessous, c'est son
   * contraire assumé** : `deplieParDefaut` refuse de resynchroniser parce que
   * personne ne lui a demandé de piloter ; ici le parent le demande, par un
   * nom qui le dit. *Un mode piloté se déclare ; il ne se devine pas d'un
   * défaut qui bouge.*
   */
  ouvert?: boolean;
  onBasculerAction?: (ouvert: boolean) => void;
  children: React.ReactNode;
};

export function Accordeon({
  titre,
  resume = null,
  signale = false,
  deplieParDefaut = false,
  ouvert,
  onBasculerAction,
  children,
}: Proprietes) {
  const theme = useTheme();
  const reduites = useAnimationsReduites();

  /**
   * **L'état initial vient du défaut, et le membre en reste maître ensuite.**
   * Un `useEffect` qui re-forcerait l'ouverture à chaque changement de
   * `deplieParDefaut` rouvrirait le bloc que le membre vient de replier —
   * *une bascule n'affiche que ce qui a été décidé, et le dernier à décider est
   * le membre.*
   */
  const [deplieLocal, setDeplieLocal] = useState(deplieParDefaut);

  /** Piloté dès que `ouvert` est fourni ; autonome sinon. */
  const pilote = ouvert !== undefined;
  const deplie = pilote ? ouvert : deplieLocal;

  const basculer = () => {
    const suivant = !deplie;
    if (!pilote) setDeplieLocal(suivant);
    onBasculerAction?.(suivant);
  };

  const rotation = useRef(new Animated.Value(deplie ? 1 : 0)).current;

  useEffect(() => {
    if (!devraitAnimer(reduites)) {
      rotation.setValue(deplie ? 1 : 0);
      return;
    }
    Animated.timing(rotation, {
      toValue: deplie ? 1 : 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [deplie, reduites, rotation]);

  return (
    <View>
      <Pressable
        onPress={basculer}
        accessibilityRole="button"
        // **C'est `expanded` qui fait l'accessibilité ici**, et les deux
        // lecteurs d'écran l'annoncent : « développé » / « replié ».
        accessibilityState={{ expanded: deplie }}
        accessibilityLabel={resume === null ? titre : `${titre} — ${resume}`}
        style={styles.entete}>
        <Animated.View
          style={{
            transform: [
              {
                rotate: rotation.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0deg', '90deg'],
                }),
              },
            ],
          }}>
          <Icone nom="chevron-avant" taille="petite" couleur={theme.textSecondary} />
        </Animated.View>

        <ThemedText type="small" themeColor="textSecondary" style={styles.titre}>
          {titre}
        </ThemedText>

        {/* Le résumé cède avant le titre quand la place manque : « Rendez-vous »
            doit rester lisible même si « confirmé · 12 déc., 14:00 » s'abrège
            (même règle que `RangeeDeReglage`, D149). */}
        {resume !== null ? (
          <ThemedText
            type="small"
            themeColor="textSecondary"
            numberOfLines={1}
            style={styles.resume}>
            {resume}
          </ThemedText>
        ) : null}

        {/* Le point d'attention, en mangue : *le mangue est réservé à ce qui
            demande une action* (D149). Il n'est pas la seule marque — l'état
            d'expansion et le résumé le disent aussi (WCAG 1.4.1). */}
        {signale ? <View style={[styles.point, { backgroundColor: Brand.mango }]} /> : null}
      </Pressable>

      {/* ① Masqué, pas démonté : voir l'en-tête. */}
      <View style={deplie ? undefined : styles.replie}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  // ② 44 pt : la cible minimale d'Apple s'applique au GESTE, pas à l'icône.
  entete: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    minHeight: 44,
  },
  titre: { flexShrink: 0 },
  resume: { flex: 1, textAlign: 'right' },
  point: { width: 8, height: 8, borderRadius: 4 },
  replie: { display: 'none' },
});
