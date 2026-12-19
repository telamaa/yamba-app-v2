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
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Icone } from '@/components/ui/icone';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatMoneyFromCents } from '@/lib/pricing-example';
import { habillageDuTon } from '@/lib/ton-du-statut';
import type { LigneDeVersement } from '@/lib/versements/lignes-de-versement';
import { etapesDuVirement, tonDeLaLigne } from '@/lib/versements/etapes-du-virement';
import { PastilleDEtat } from './pastille-detat';
import { TraitPointille } from './trait-pointille';

type Mots = {
  /** `etatsDuVirement.<STATE>` — déjà traduit par l'appelant. */
  etat: string;
  /** `etapes.<cle>` → libellé, résolu par l'appelant (clé CALCULÉE, D83). */
  etape: (cle: string) => string;
  quand: (dateIso: string | null, estUnePrevision: boolean) => string;
  destination: string | null;
  /** R77.5 — où se suit l'arrivée en banque. `null` = on n'en parle pas. */
  arriveeEnBanque: string | null;
  /**
   * ⛔ **R77.33 — CE QUI NOMME LA RANGÉE DÉPEND DE CE QU'ON CHERCHE.**
   *
   * Dans les virements en cours, on cherche **quelle livraison** : le titre est
   * le corridor (« Paris → Lyon »), la date en second. Dans l'historique, on
   * cherche **quand** : le titre est la date, le compte en second.
   *
   * *Une même donnée ne se hiérarchise pas pareil selon la question posée* —
   * c'est l'appelant qui sait laquelle, pas ce composant.
   */
  rangeeTitre: string;
  rangeeSousTitre: string | null;
};

export function LigneDeVirement({
  ligne, etiquette, mots, sombre, depliable = false,
}: {
  ligne: LigneDeVersement;
  etiquette: string;
  mots: Mots;
  sombre: boolean;
  /**
   * ⛔ **R77.33 — IL N'Y A PLUS DEUX RANGS, IL Y A UNE RANGÉE.**
   *
   * Le composant rendait une **carte** par virement actif. La recette a posé
   * la bonne question : *« ça veut dire que j'aurai un bloc Virement bancaire
   * à chaque transaction ? est-ce une bonne façon de faire ? »* — et non :
   * à dix livraisons, c'étaient dix cartes au même titre, le titre ne
   * distinguant rien.
   *
   * > *La maquette ne montrait qu'UN virement actif. J'en avais reproduit la
   * > forme sans me demander ce qu'elle devient à dix.*
   *
   * Tout est désormais une **rangée** dans une rubrique ; `depliable` dit
   * seulement si elle a quelque chose de plus à montrer — la frise, pour un
   * virement en cours. L'historique, lui, n'a rien à déplier.
   */
  depliable?: boolean;
}) {
  const theme = useTheme();
  const ton = tonDeLaLigne(ligne.state);
  const habillage = habillageDuTon(ton, sombre);
  const etapes = etapesDuVirement(ligne);
  const [deplie, setDeplie] = useState(false);

  /**
   * ⛔ `amountCents === null` n'affiche PAS « 0 € ». Le contrat le réserve à
   * `HELD`, où *rien n'est encore décidé* : un zéro affirmerait une décision.
   */
  const montant =
    ligne.amountCents === null
      ? null
      : formatMoneyFromCents(ligne.amountCents, etiquette, ligne.currencyCode);

  const entete = (
    <View style={styles.rangee}>
      {/**
        * ⛔ **R77.35 — PLUS D'ICÔNE SUR UNE RANGÉE DE LISTE.**
        *
        * Elle en portait une, teintée du ton de la ligne : en thème clair, des
        * portefeuilles rouges et verts minuscules, un par rangée. La charte du
        * dépôt est ailleurs — `rangee-d-envoi`, la rangée de « Mes envois »,
        * n'a **aucune** icône : corridor, date, montant, pastille.
        *
        * > *La couleur d'état vit dans la pastille, pas dans l'icône du sujet*
        * > — et répéter l'état deux fois sur la même ligne ne le dit pas deux
        * > fois mieux.
        */}
      <View style={styles.mots}>
        <ThemedText type="smallBold">{mots.rangeeTitre}</ThemedText>
        {mots.rangeeSousTitre !== null ? (
          <ThemedText type="micro" themeColor="textSecondary">{mots.rangeeSousTitre}</ThemedText>
        ) : null}
      </View>
      <View style={styles.droite}>
        {montant !== null ? (
          <ThemedText type="smallBold" style={styles.montant}>{montant}</ThemedText>
        ) : null}
        <PastilleDEtat ton={ton} libelle={mots.etat} sombre={sombre} />
      </View>
      {depliable ? (
        <Icone
          nom="chevron-avant"
          taille="dansLeTexte"
          couleur={theme.textSecondary}
        />
      ) : null}
    </View>
  );

  return (
    <View style={[styles.enfant, { borderTopColor: theme.backgroundSelected }]}>
      {depliable ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: deplie }}
          onPress={() => setDeplie((v) => !v)}>
          {entete}
        </Pressable>
      ) : (
        entete
      )}

      {depliable && deplie ? (
        <View style={styles.detail}>
          {/* La frise : une puce par étape, cochée quand c'est fait. */}
          <View style={styles.frise}>
            {etapes.map((etape, position) => {
              /**
               * Le ton suit l'ÉTAPE, pas la ligne : *une étape finie ne change
               * pas de sens parce que la suivante traîne* (R77.30).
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
                       * Pointillé, **dessiné** (R77.31) et **hors du flux**
                       * (R77.32) : *`overflow: hidden` coupe le dessin, pas la
                       * mesure.*
                       */
                      <View style={styles.trait} pointerEvents="none">
                        <TraitPointille sens="vertical" couleur={theme.backgroundSelected} />
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.texteDeLEtape}>
                    <ThemedText type="small">{mots.etape(etape.cle)}</ThemedText>
                    <ThemedText type="micro" themeColor="textSecondary">
                      {mots.quand(etape.dateIso, etape.estUnePrevision)}
                    </ThemedText>
                  </View>
                </View>
              );
            })}
          </View>

          {mots.destination !== null ? (
            <ThemedText type="micro" themeColor="textSecondary">{mots.destination}</ThemedText>
          ) : null}

          {/* ⛔ R77.5 — la suite de « Virement envoyé ». *Refuser d'inventer un
              fait n'autorise pas à laisser la question sans réponse.* */}
          {ligne.state === 'SENT' && mots.arriveeEnBanque !== null ? (
            <ThemedText type="micro" themeColor="textSecondary">{mots.arriveeEnBanque}</ThemedText>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  /** R77.25 — l'enfant d'une rubrique : même fond, séparé par un filet. */
  enfant: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: Spacing.two },
  rangee: { flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  mots: { flex: 1, gap: 1 },
  droite: { alignItems: 'flex-end', gap: Spacing.half },
  montant: { fontVariant: ['tabular-nums'] },
  detail: { paddingTop: Spacing.two, gap: Spacing.two },
  frise: { gap: 0 },
  etape: { flexDirection: 'row', gap: Spacing.two },
  colonneDePuce: { alignItems: 'center', width: 20, alignSelf: 'stretch' },
  /** R77.30 — un cercle PLEIN, sans contour : la maquette n'en a pas. */
  puce: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  /** R77.32 — sous la puce, hors du flux : il remplit, il ne réclame pas. */
  trait: { position: 'absolute', top: 20, bottom: 0, left: 0, right: 0, alignItems: 'center' },
  texteDeLEtape: { flex: 1, gap: 1, paddingBottom: Spacing.two },
});
