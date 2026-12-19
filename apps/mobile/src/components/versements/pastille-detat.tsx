/**
 * pastille-detat.tsx — L'ÉTAT D'UN VIREMENT, EN COULEUR **ET** EN MOTS (R77.8).
 * ==============================================================================
 * Les maquettes posent une pastille par ligne : « ⏱ En cours », « ✓ Reçu »,
 * « 📅 Planifié », « ✕ Refusé ».
 *
 * ⛔ **L'icône n'est pas un ornement : c'est la seconde lecture.** *Jamais la
 * couleur seule* (WCAG 1.4.1) — la règle du dépôt depuis `ton-du-statut.ts`. En
 * niveaux de gris, l'icône et le mot disent encore tout.
 */
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icone } from '@/components/ui/icone';
import { Spacing } from '@/constants/theme';
import { habillageDuTon } from '@/lib/ton-du-statut';
import type { NomDIcone } from '@/lib/icones';
import type { TonDeLaLigne } from '@/lib/versements/etapes-du-virement';

/** Une icône par TON — et non par état : *un ton, une lecture.* */
const ICONE: Record<TonDeLaLigne, NomDIcone> = {
  fait: 'coche',
  encours: 'horloge',
  attention: 'alerte',
  alerte: 'fermer',
  neutre: 'calendrier',
};

export function PastilleDEtat({ ton, libelle, sombre }: { ton: TonDeLaLigne; libelle: string; sombre: boolean }) {
  const habillage = habillageDuTon(ton, sombre);
  return (
    <View style={[styles.pastille, { backgroundColor: habillage.fond }]}>
      <Icone nom={ICONE[ton]} taille="petite" couleur={habillage.encre} />
      <ThemedText type="small" style={{ color: habillage.encre }}>{libelle}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  pastille: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.half,
    borderRadius: 8, paddingHorizontal: Spacing.two, paddingVertical: 2,
  },
});
