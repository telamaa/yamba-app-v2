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
      {/**
        * ⛔ **R77.15 — « les statuts en plus petit, car trop grand actuellement ».**
        * La pastille pesait autant que le montant qu'elle qualifie : 13 px de
        * texte et 16 px de glyphe. *Un qualificatif ne se lit pas à la taille
        * de ce qu'il qualifie.* Elle passe en `micro` + `minuscule`, et c'est
        * la hauteur du GLYPHE qui faisait le plus gros de l'épaisseur.
        */}
      <Icone nom={ICONE[ton]} taille="dansLeTexte" couleur={habillage.encre} />
      <ThemedText type="micro" style={{ color: habillage.encre }}>{libelle}</ThemedText>
    </View>
  );
}

const styles = StyleSheet.create({
  pastille: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.half,
    borderRadius: 7, paddingHorizontal: Spacing.one + 2, paddingVertical: 2,
  },
});
