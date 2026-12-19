/**
 * ligne-de-virement.tsx — UN VIREMENT, SA PASTILLE, SA PROGRESSION (R77.8).
 * ==========================================================================
 * Une carte par virement (gabarit `CarteDeSection`). **Fermée, elle montre déjà
 * l'essentiel** — montant, état, date — parce que *les montants et statuts
 * importants restent visibles accordéon fermé*.
 *
 * Dépliée, les maquettes posent une **frise verticale** : une pastille ronde par
 * étape, cochée quand c'est fait, reliée par un trait.
 *
 * ── ⛔ CE QUE LA PROGRESSION NE DIT PAS ────────────────────────────────────
 * La maquette pose quatre étapes, dont « Arrivée sur ton compte ». **Cette
 * quatrième n'appartient pas à un virement** : Stripe AGRÈGE, et le contrat
 * refuse de l'attacher à une réservation (R41.13 ③) —
 *
 * > *Le transfert appartient à la réservation. Le virement bancaire appartient
 * > au Voyageur.*
 *
 * L'écran la dit donc **une fois**, dans la carte bancaire, et une phrase dit
 * ici OÙ la suivre (D374). La règle est dans `lib/versements/etapes-du-virement.ts`.
 */
import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icone } from '@/components/ui/icone';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatMoneyFromCents } from '@/lib/pricing-example';
import { habillageDuTon } from '@/lib/ton-du-statut';
import type { LigneDeVersement } from '@/lib/versements/lignes-de-versement';
import { etapesDuVirement, tonDeLaLigne } from '@/lib/versements/etapes-du-virement';
import { CarteDeSection } from './carte-de-section';
import { PastilleDEtat } from './pastille-detat';

type Mots = {
  /** `etatsDuVirement.<STATE>` — déjà traduit par l'appelant. */
  etat: string;
  /** Le sous-titre de la carte : « Arrivée estimée · 21 déc. » ou le corridor. */
  sousTitre: string | null;
  /** `etapes.<cle>` → libellé, résolu par l'appelant (clé CALCULÉE, D83). */
  etape: (cle: string) => string;
  quand: (dateIso: string | null, estUnePrevision: boolean) => string;
  destination: string | null;
  /** R77.5 — où se suit l'arrivée en banque. `null` = on n'en parle pas. */
  arriveeEnBanque: string | null;
  /** Le titre de la carte quand le montant est inconnu (HELD). */
  titreSansMontant: string;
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
  const ton = tonDeLaLigne(ligne.state);
  const habillage = habillageDuTon(ton, sombre);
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
    <CarteDeSection
      icone="portefeuille"
      teinte={habillage}
      titre={montant !== null ? mots.titreSansMontant : mots.etat}
      sousTitre={mots.sousTitre}
      valeur={montant}
      pastille={<PastilleDEtat ton={ton} libelle={mots.etat} sombre={sombre} />}>
      {/* La frise : une pastille par étape, cochée quand c'est fait. */}
      <View style={styles.frise}>
        {etapes.map((etape, rang) => {
          const faite = etape.etat === 'FAITE';
          return (
            <View key={`${etape.cle}-${rang}`} style={styles.etape}>
              <View style={styles.colonneDePuce}>
                <View
                  style={[
                    styles.puce,
                    { backgroundColor: faite ? habillage.fond : 'transparent', borderColor: habillage.encre },
                  ]}>
                  <Icone
                    nom={faite ? 'coche' : 'horloge'}
                    taille="petite"
                    couleur={faite ? habillage.encre : theme.textSecondary}
                  />
                </View>
                {rang < etapes.length - 1 ? (
                  <View style={[styles.trait, { backgroundColor: theme.backgroundSelected }]} />
                ) : null}
              </View>
              <View style={styles.texteDeLEtape}>
                <ThemedText type="small">{mots.etape(etape.cle)}</ThemedText>
                {/**
                  * ⛔ **R77.15 — l'étape et sa date avaient la MÊME taille.**
                  * *« Les éléments en dessous de livraison […] baisser la
                  * police car actuellement même taille que les éléments
                  * parents. »* Deux textes de même taille se lisent comme deux
                  * informations de même rang — or « Date non communiquée » est
                  * la précision de « Livraison effectuée », pas sa voisine.
                  * Le gris ne suffisait pas : *une hiérarchie portée par la
                  * seule couleur n'est pas une hiérarchie.*
                  */}
                <ThemedText type="micro" themeColor="textSecondary">
                  {mots.quand(etape.dateIso, etape.estUnePrevision)}
                </ThemedText>
              </View>
            </View>
          );
        })}
      </View>

      {mots.destination !== null ? (
        <View style={[styles.pied, { borderTopColor: theme.backgroundSelected }]}>
          <ThemedText type="micro" themeColor="textSecondary">{mots.destination}</ThemedText>
        </View>
      ) : null}

      {/* ⛔ R77.5 — la suite de « Virement envoyé ». *Refuser d'inventer un fait
          n'autorise pas à laisser la question sans réponse.* */}
      {ligne.state === 'SENT' && mots.arriveeEnBanque !== null ? (
        <ThemedText type="micro" themeColor="textSecondary">{mots.arriveeEnBanque}</ThemedText>
      ) : null}
    </CarteDeSection>
  );
}

const styles = StyleSheet.create({
  frise: { gap: 0 },
  etape: { flexDirection: 'row', gap: Spacing.two },
  colonneDePuce: { alignItems: 'center', width: 26 },
  puce: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  trait: { width: StyleSheet.hairlineWidth * 2, flex: 1, minHeight: 14 },
  texteDeLEtape: { flex: 1, gap: 1, paddingBottom: Spacing.two },
  pied: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Spacing.two },
});
