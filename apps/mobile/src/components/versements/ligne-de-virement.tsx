/**
 * ligne-de-virement.tsx — UN VIREMENT, SON MONTANT, SA PROGRESSION (R77).
 * ========================================================================
 * Un accordéon par virement. **Fermé, il montre déjà l'essentiel** — montant,
 * état, date — parce que *les montants et statuts importants restent visibles
 * accordéon fermé* (spécification §6).
 *
 * ── ⛔ CE QUE LA PROGRESSION NE DIT PAS ────────────────────────────────────
 * La maquette pose quatre étapes, dont « Arrivée sur ton compte ». **Cette
 * quatrième n'appartient pas à un virement** : Stripe AGRÈGE les virements
 * bancaires, un seul couvre plusieurs transferts, et le contrat refuse
 * explicitement de l'attacher à une réservation (R41.13 ③) —
 *
 * > *Le transfert appartient à la réservation. Le virement bancaire appartient
 * > au Voyageur.*
 *
 * L'écran la dit donc **une fois**, dans la carte bancaire. Ici, trois étapes
 * au plus, toutes justifiées par une donnée : la règle est dans
 * `lib/versements/etapes-du-virement.ts`, sous fiche.
 */
import { StyleSheet, View } from 'react-native';

import { Accordeon } from '@/components/ui/accordeon';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatMoneyFromCents } from '@/lib/pricing-example';
import { habillageDuTon } from '@/lib/ton-du-statut';
import type { LigneDeVersement } from '@/lib/versements/lignes-de-versement';
import { etapesDuVirement, tonDeLaLigne } from '@/lib/versements/etapes-du-virement';

type Mots = {
  /** `etatsDuVirement.<STATE>` — déjà traduit par l'appelant. */
  etat: string;
  /** `etapes.<cle>` → libellé, résolu par l'appelant (clé CALCULÉE, D83). */
  etape: (cle: string) => string;
  /** « Prévue le {date} » / « Le {date} » / « Date non communiquée ». */
  quand: (dateIso: string | null, estUnePrevision: boolean) => string;
  destination: string | null;
  /** R77.5 — où se suit l'arrivée en banque. `null` = on n'en parle pas. */
  arriveeEnBanque: string | null;
};

export function LigneDeVirement({
  ligne, etiquette, mots, sombre,
}: {
  ligne: LigneDeVersement;
  etiquette: string;
  mots: Mots;
  sombre: boolean;
}) {
  const theme = useTheme();
  const habillage = habillageDuTon(tonDeLaLigne(ligne.state), sombre);
  const etapes = etapesDuVirement(ligne);

  /**
   * ⛔ `amountCents === null` n'affiche PAS « 0 € ». Le contrat le réserve à
   * `HELD`, où *rien n'est encore décidé* : un zéro affirmerait une décision.
   */
  const montant =
    ligne.amountCents === null
      ? null
      : formatMoneyFromCents(ligne.amountCents, etiquette, ligne.currencyCode);

  return (
    <Accordeon titre={montant ?? mots.etat} resume={montant === null ? null : mots.etat}>
      <View style={styles.corps}>
        {/* La pastille porte un LIBELLÉ, jamais la couleur seule (AA). */}
        <View style={[styles.pastille, { backgroundColor: habillage.fond }]}>
          <ThemedText type="small" style={{ color: habillage.encre }}>{mots.etat}</ThemedText>
        </View>

        {etapes.map((etape, rang) => (
          <View key={`${etape.cle}-${rang}`} style={styles.etape}>
            <View
              style={[
                styles.puce,
                {
                  backgroundColor: etape.etat === 'FAITE' ? habillage.encre : 'transparent',
                  borderColor: habillage.encre,
                },
              ]}
            />
            <View style={styles.texteDeLEtape}>
              <ThemedText type="small">{mots.etape(etape.cle)}</ThemedText>
              <ThemedText type="small" style={{ color: theme.textSecondary }}>
                {mots.quand(etape.dateIso, etape.estUnePrevision)}
              </ThemedText>
            </View>
          </View>
        ))}

        {mots.destination !== null ? (
          <ThemedText type="small" style={{ color: theme.textSecondary }}>
            {mots.destination}
          </ThemedText>
        ) : null}

        {/**
          * ⛔ **R77.5 — CE QUI MANQUAIT APRÈS « VIREMENT ENVOYÉ ».**
          *
          * La maquette posait une quatrième étape, « Arrivée sur ton compte ».
          * Le modèle refuse de l'attacher ici — *Stripe AGRÈGE, un virement
          * bancaire couvre plusieurs transferts* (R41.13 ③) — et il a raison.
          * Mais s'arrêter à « envoyé » laissait le lecteur **sans la suite** :
          * *refuser d'inventer un fait n'autorise pas à laisser la question
          * sans réponse.*
          *
          * Une phrase dit donc **où** se suit l'arrivée, et **pourquoi** elle
          * n'est pas ici. Elle n'apparaît que sur un virement `SENT` : ailleurs
          * l'argent n'est pas parti, et la question ne se pose pas encore.
          */}
        {ligne.state === 'SENT' && mots.arriveeEnBanque !== null ? (
          <ThemedText type="small" style={{ color: theme.textSecondary }}>
            {mots.arriveeEnBanque}
          </ThemedText>
        ) : null}
      </View>
    </Accordeon>
  );
}

const styles = StyleSheet.create({
  corps: { gap: Spacing.two, paddingTop: Spacing.two },
  pastille: { alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: Spacing.two, paddingVertical: Spacing.half },
  etape: { flexDirection: 'row', gap: Spacing.two, alignItems: 'flex-start' },
  puce: { width: 10, height: 10, borderRadius: 5, borderWidth: 1.5, marginTop: 5 },
  texteDeLEtape: { flex: 1, gap: 1 },
});
