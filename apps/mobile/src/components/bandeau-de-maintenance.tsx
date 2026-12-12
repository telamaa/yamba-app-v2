/**
 * bandeau-de-maintenance.tsx — dire ce qui ne marche pas, pas arrêter l'app (R32.5, D293)
 * ========================================================================================
 * **UN seul endroit l'affiche**, monté à la racine : la condition est globale
 * (trente écrans écrivent), et les faire tous réagir serait trente copies d'un
 * même message — le défaut que D166 a compté sur dix-huit endroits. *Une
 * condition globale se dit à un seul endroit.*
 *
 * ── POURQUOI UN BANDEAU ET PAS UN ÉCRAN DE PANNE ────────────────────────────
 * Mesuré : la passerelle ne bloque que les **écritures**, et exempte
 * `/api/auth`, `/api/admin`, `/api/maintenance`. Le membre peut donc naviguer,
 * chercher, relire ses trajets.
 *
 * *On n'arrête pas une app qui marche à moitié, on dit ce qui ne marche pas.*
 *
 * ── CE QU'IL DIT, ET DANS QUELLE LANGUE ────────────────────────────────────
 * Le texte vient du **serveur**, écrit par un administrateur dans les deux
 * langues — *un texte servi par le serveur se lit, il ne se remplace pas.* Avec
 * un repli, parce que le serveur peut le laisser vide.
 *
 * ── IL NE SE FERME PAS À LA MAIN, ET C'EST VOULU ───────────────────────────
 * *Un bandeau qu'on peut fermer sur un état qui dure est un bandeau qu'on ferme
 * puis qu'on oublie* — et le membre retrouverait un refus sans explication au
 * geste suivant. Il part quand la maintenance est levée, c'est-à-dire **quand
 * une écriture réussit** (D293 1E).
 */
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslations } from 'use-intl';

import { Icone } from '@/components/ui/icone';
import { ThemedText } from '@/components/themed-text';
import { Brand } from '@/constants/theme';
import { useMaintenance } from '@/lib/maintenance-store';

export function BandeauDeMaintenance() {
  const etat = useMaintenance();
  const insets = useSafeAreaInsets();
  const t = useTranslations('maintenance');

  if (etat === null) return null;

  /** Le texte de l'administrateur, ou le nôtre : *l'écran sait parler seul.* */
  const phrase = etat.message ?? t('parDefaut');
  const delai = etat.minutes === null ? null : t('reessai', { minutes: etat.minutes });

  return (
    <View
      // `accessibilityLiveRegion` : un lecteur d'écran l'annonce à son
      // apparition, sans que le membre ait à le chercher.
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      style={[styles.bandeau, { paddingTop: Math.max(insets.top, 8) + 8 }]}>
      <Icone nom="alerte" taille="petite" couleur="#1A1206" nomAccessible={t('titre')} />
      <View style={styles.textes}>
        <ThemedText type="smallBold" style={styles.encre}>
          {phrase}
        </ThemedText>
        {delai === null ? null : (
          <ThemedText type="small" style={styles.encre}>
            {delai}
          </ThemedText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bandeau: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: Brand.mango,
    // Au-dessus de la pile, sous le splash (10) et le verrou (20) : une
    // maintenance ne doit pas couvrir l'écran de verrouillage.
    zIndex: 5,
  },
  textes: { flex: 1, minWidth: 0, gap: 2 },
  /* Encre sombre fixée : le fond est mangue dans les DEUX thèmes, donc une
     couleur de thème serait illisible dans l'un des deux. */
  encre: { color: '#1A1206' },
});
