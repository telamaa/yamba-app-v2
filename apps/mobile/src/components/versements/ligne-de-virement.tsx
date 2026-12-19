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
 *
 * ── ⛔ R77.16 — DEUX RANGS, PARCE QU'UN SEUL AVAIT IMBRIQUÉ L'ÉCRAN ────────
 * **La recette : *« t'as modifié l'arborescence : Virement bancaire /
 * Historique des virements, tu les as imbriqués ».*** Et c'était exact.
 *
 * Ce composant rendait **toujours** une `CarteDeSection` — icône carrée,
 * titre, pastille, chevron. Au premier rang c'est juste : les maquettes
 * posent « Virement bancaire » comme une section. Mais l'historique rend les
 * **mêmes** cartes **dedans** : on obtenait une section dans une section, et
 * l'œil lisait un niveau d'arborescence qui n'existe pas.
 *
 * > *Deux choses de rang différent qui se dessinent pareil sont lues comme de
 * > même rang — peu importe où elles sont posées.*
 *
 * D'où `rang` :
 *   · **`section`** (défaut) — un virement ACTIF, au premier rang de l'écran :
 *     carte, frise dépliable, tout ce que les maquettes 02 montrent ;
 *   · **`enfant`** — une ligne D'HISTOIRE ou d'un jour du calendrier :
 *     une **rangée**, pas une carte. Date, compte, montant, pastille, sur sa
 *     propre surface — c'est ce que demandait *« changer de fond pour les
 *     éléments enfants »*, et c'est ce que montre la maquette 03.
 *
 * ⚠️ **Et l'enfant ne se déplie pas.** Sa frise dirait trois fois « date non
 * communiquée » pour un virement déjà arrivé : *on ne déplie pas ce qui n'a
 * rien de plus à dire.* La question « où en est mon argent ? » se pose sur les
 * virements actifs, et c'est là que la frise vit.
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
import { TraitPointille } from './trait-pointille';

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
  ligne, etiquette, mots, sombre, rang = 'section',
}: {
  ligne: LigneDeVersement;
  etiquette: string;
  mots: Mots;
  sombre: boolean;
  /** `section` au premier rang de l'écran ; `enfant` DANS un accordéon. */
  rang?: 'section' | 'enfant';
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

  /**
   * ⛔ **UNE RANGÉE, SUR LE MÊME FOND QUE L'ACCORDÉON** (R77.25).
   *
   * *« Regarde bien l'intérieur de l'accordéon d'historique de virement,
   * reproduis la même chose. »* La maquette 03 montre, sous l'en-tête
   * déplié : des lignes **sur le fond de la carte**, séparées par un **filet**,
   * avec une **icône nue** — pas de vignette teintée, pas de surface à elles.
   *
   * ⛔ J'avais teinté ces lignes (fond `backgroundSelected`, vignette carrée) :
   * elles redevenaient des objets, et l'accordéon redevenait bicolore — *ce
   * que la recette avait déjà refusé une fois.*
   *
   * > *Un enfant se distingue par son RANG, pas par sa couleur : une icône
   * > plus discrète, un filet, et c'est lu.*
   *
   * Le titre est ce qu'on cherche dans un historique — la **date** ; le
   * sous-titre, le compte de destination. Aucun chevron : *on n'offre pas
   * d'ouvrir ce qui n'a rien de plus à dire.*
   */
  if (rang === 'enfant') {
    return (
      <View style={[styles.enfant, { borderTopColor: theme.backgroundSelected }]}>
        <Icone nom="portefeuille" taille="petite" couleur={habillage.encre} />
        <View style={styles.motsDeLEnfant}>
          <ThemedText type="smallBold">{mots.sousTitre ?? mots.etat}</ThemedText>
          {mots.destination !== null ? (
            <ThemedText type="micro" themeColor="textSecondary">{mots.destination}</ThemedText>
          ) : null}
        </View>
        <View style={styles.droiteDeLEnfant}>
          {montant !== null ? (
            <ThemedText type="smallBold" style={styles.montantDeLEnfant}>{montant}</ThemedText>
          ) : null}
          <PastilleDEtat ton={ton} libelle={mots.etat} sombre={sombre} />
        </View>
      </View>
    );
  }

  return (
    <CarteDeSection
      vignette
      pointille
      icone="portefeuille"
      teinte={habillage}
      titre={montant !== null ? mots.titreSansMontant : mots.etat}
      sousTitre={mots.sousTitre}
      valeur={montant}
      pastille={<PastilleDEtat ton={ton} libelle={mots.etat} sombre={sombre} />}>
      {/* La frise : une pastille par étape, cochée quand c'est fait. */}
      <View style={styles.frise}>
        {etapes.map((etape, position) => {
          /**
           * ⛔ **R77.30 — LES PUCES AVAIENT UN CONTOUR, ET LA MAQUETTE N'EN A
           * PAS.** *« les icônes de suivi dans les accordéons ne sont pas
           * conformes, bordures à tort »* — recadrée au triple, la maquette
           * montre des **cercles pleins** sans le moindre trait, un peu plus
           * petits que les miens (≈ 20 pt contre 26).
           *
           * ⛔ **Et le ton n'était pas le bon non plus.** Je peignais toutes
           * les puces avec le ton de la LIGNE, en laissant celle qui attend
           * transparente. La maquette fait l'inverse, et c'est plus juste :
           * **ce qui est fait est teal** (le ton « fait », quel que soit l'état
           * du virement) et **ce qui attend porte le ton de la ligne** — ambre
           * quand le virement est en cours.
           *
           * > *Une étape finie ne change pas de sens parce que la suivante
           * > traîne : elle reste finie.*
           */
          const tonDeLEtape =
            etape.etat === 'FAITE' ? 'fait' : etape.etat === 'ARRETEE' ? 'alerte' : ton;
          const peinture = habillageDuTon(tonDeLEtape, sombre);
          const glyphe =
            etape.etat === 'FAITE' ? 'coche' : etape.etat === 'ARRETEE' ? 'fermer' : 'horloge';
          return (
            <View key={`${etape.cle}-${position}`} style={styles.etape}>
              <View style={styles.colonneDePuce}>
                <View style={[styles.puce, { backgroundColor: peinture.fond }]}>
                  <Icone nom={glyphe} taille="dansLeTexte" couleur={peinture.encre} />
                </View>
                {position < etapes.length - 1 ? (
                  /**
                   * Le trait des maquettes est POINTILLÉ : *il relie sans
                   * affirmer que le chemin est parcouru.* Et il est DESSINÉ —
                   * `borderStyle: 'dashed'` sur un seul côté rend un trait
                   * plein sous React Native (R77.31).
                   *
                   * ⛔ **HORS DU FLUX, et c'est tout le sujet de R77.32.**
                   * Posé dans la colonne, il réclamait la hauteur de ses
                   * 64 tirets — ≈ 380 px — et étirait chaque étape sur un
                   * écran entier. *`overflow: hidden` coupe le dessin, pas la
                   * mesure.* En absolu, il remplit ce qui reste sous la puce
                   * et ne demande rien : **la hauteur d'une étape est celle de
                   * son texte.**
                   */
                  <View style={styles.trait} pointerEvents="none">
                    <TraitPointille sens="vertical" couleur={theme.backgroundSelected} />
                  </View>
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
  /** R77.25 — l'enfant : même fond que l'accordéon, séparé par un filet. */
  enfant: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.two,
    borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: Spacing.two,
  },
  motsDeLEnfant: { flex: 1, gap: 1 },
  droiteDeLEnfant: { alignItems: 'flex-end', gap: Spacing.half },
  montantDeLEnfant: { fontVariant: ['tabular-nums'] },
  frise: { gap: 0 },
  etape: { flexDirection: 'row', gap: Spacing.two },
  colonneDePuce: { alignItems: 'center', width: 20, alignSelf: 'stretch' },
  /** R77.30 — un cercle PLEIN, sans contour : la maquette n'en a pas. */
  puce: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  /** R77.32 — sous la puce, hors du flux : il remplit, il ne réclame pas. */
  trait: { position: 'absolute', top: 20, bottom: 0, left: 0, right: 0, alignItems: 'center' },
  texteDeLEtape: { flex: 1, gap: 1, paddingBottom: Spacing.two },
  pied: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: Spacing.two },
});
