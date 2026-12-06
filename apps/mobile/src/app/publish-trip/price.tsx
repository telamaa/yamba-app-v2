/**
 * publish-trip/price.tsx — ③ TON PRIX ET TES KILOS (phase « Conditions »)
 * ========================================================================
 * L'écran qui décide du revenu. Il tient en deux réglages et une promesse :
 * ce que tu annonces est ce que tu touches (D16 — le prix du Voyageur EST
 * son net, la commission est payée par l'Expéditeur).
 *
 * TROIS PARTIS PRIS.
 *
 * ① Le geste est un PAS-À-PAS, pas un curseur (doctrine A207 / D101 2A) :
 *    le pourquoi est dans `components/publish/number-stepper.tsx`.
 *
 * ② Le gain est PERMANENT, dans la barre du bas, et il se met à jour à
 *    chaque cran. C'est le pendant exact de la barre de réservation, où le
 *    prix bouge à chaque choix : ici chaque choix RAPPORTE, et on le voit
 *    rapporter. Un Voyageur qui ne voit pas ce que son tarif produit n'a
 *    aucune raison de le monter.
 *
 * ③ LA JAUGE EST TOUJOURS LÀ (D227). D111 ter l'avait rendue possible en
 *    obtenant le code pays ; D227 la rend UTILE. Elle s'affichait jusqu'ici
 *    seulement quand le corridor était connu — et quand il l'était, elle ne
 *    pouvait rendre qu'un seul verdict, parce que le plancher de saisie
 *    (5 €/kg) était au-dessus du haut de fourchette d'un corridor domestique
 *    (3,67). Le plancher est passé à 3, et le corridor inconnu s'affiche
 *    désormais marqué « Estimation » plutôt que de se taire : *ce qui
 *    trompait n'était pas le chiffre de repli, c'était son silence sur sa
 *    nature.*
 *
 * ④ CE QUE L'EXPÉDITEUR PAIERA est écrit, sous la jauge. Le Voyageur n'arbitre
 *    pas un revenu, il arbitre entre un revenu et une PROBABILITÉ de demande —
 *    et celle-ci dépend du prix vu d'en face, commission comprise (D16 : elle
 *    est payée par l'Expéditeur EN SUS, le prix du Voyageur est déjà son net).
 */
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useLocale, useTranslations } from 'use-intl';

import { NumberStepper, ValeursUsuelles } from '@/components/publish/number-stepper';
import { PriceGauge } from '@/components/publish/price-gauge';
import { PublishStepFrame } from '@/components/publish/publish-step-frame';
import { ThemedText } from '@/components/themed-text';
import { Brand, Spacing } from '@/constants/theme';
import { intlTagFor } from '@/lib/number-format';
import {
  BILLING_FLOOR_KG,
  PRICING_EXAMPLE_PARAMS,
  estimateShipperTotalCents,
  formatAmountFromCents,
  formatMoney,
  formatMoneyCompact,
  formatMoneyFromCents,
  formatPerKg,
} from '@/lib/pricing-example';
import { setPublishDraft, usePublishDraft } from '@/lib/publish-draft';
import { sauvegarderLeBrouillon } from '@/lib/publish-sauvegarde';
import {
  arrondiCommercial,
  positionnementDuPrix,
  valeursConseillees,
} from '@/lib/price-gauge';
import { fourchetteDuCorridor } from '@/lib/publish-price-suggestion';
import {
  CAPACITES_USUELLES_KG,
  PRIX_MAX_PAR_KG,
  PRIX_MIN_PAR_KG,
  PRIX_PAS_PAR_KG,
  PRIX_USUELS_PAR_KG,
  cranCapacite,
  cranPrix,
  gainSiToutPartCents,
  manquesOffre,
  peutCranerCapacite,
  peutCranerPrix,
  rameneCapacite,
  ramenePrix,
} from '@/lib/publish-pricing';

/** Les valeurs d'ouverture : celles du site (12 kg), et le milieu du domaine. */
const PRIX_D_OUVERTURE = 10;
const CAPACITE_D_OUVERTURE = 12;

export default function PublishPriceScreen() {
  const t = useTranslations('publish');
  const locale = useLocale();
  const tag = intlTagFor(locale);
  const draft = usePublishDraft();
  const [montreLesManques, setMontreLesManques] = useState(false);

  /**
   * LES VALEURS D'OUVERTURE S'ÉCRIVENT DANS LE BROUILLON, à l'ouverture.
   *
   * Le premier jet les affichait sans les écrire : l'écran montrait
   * « 10,00 €/kg · 12 kg » pendant que le brouillon valait `null`, la barre
   * du bas disait « ton gain s'affichera ici », et « Continuer » reprochait
   * « fixe ton prix au kilo » juste sous un prix affiché. C'est le défaut
   * D99 3C mot pour mot — un contrôle qui montre une valeur qu'il n'applique
   * pas —, commis dans l'écran dont l'en-tête le cite. Vu au simulateur, pas
   * déduit : un effet d'interface se REGARDE (D98).
   *
   * CORRECTION DU 25/11 — j'avais écrit ici que « le site a exactement le
   * même défaut ». C'est FAUX, vérifié dans son code : `StepConditions.tsx`
   * écrit la médiane suggérée DANS le brouillon au montage (« D15 : la
   * suggestion guide, le Voyageur ajuste »). Le site avait raison, le défaut
   * était ici seul, et le correctif ci-dessous ne fait que rejoindre ce
   * qu'il faisait déjà.
   *
   * Écrire d'office n'est pas décider à la place : le septième écran REDIT
   * le prix et la capacité avant de publier.
   */
  useEffect(() => {
    const valeurs: { prixParKiloEur?: number; capaciteKg?: number } = {};
    if (draft.prixParKiloEur === null) {
      // La médiane du corridor quand elle est connue, sinon la valeur
      // d'ouverture : proposer le prix du marché fait gagner un réglage à
      // celui qui n'a pas d'avis, et n'enlève rien à celui qui en a un.
      valeurs.prixParKiloEur = fourchette.precis
        ? ramenePrix(arrondiCommercial(fourchette.mediane))
        : PRIX_D_OUVERTURE;
    }
    if (draft.capaciteKg === null) valeurs.capaciteKg = CAPACITE_D_OUVERTURE;
    if (Object.keys(valeurs).length > 0) setPublishDraft(valeurs);
    // Au montage seulement : une proposition d'ouverture, pas une règle qui
    // court pendant toute la vie de l'écran.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const prix = draft.prixParKiloEur ?? PRIX_D_OUVERTURE;
  const capacite = draft.capaciteKg ?? CAPACITE_D_OUVERTURE;

  /**
   * D111 ter — LA FOURCHETTE DU MARCHÉ.
   *
   * Elle se lit sur les deux codes pays et la distance, que `places/details`
   * a posés dans le brouillon au moment où les villes ont été choisies.
   *
   * D227 — quand aucun des deux n'est connu (saisie libre, service muet),
   * `precis` est faux et la jauge s'affiche QUAND MÊME, marquée
   * « Estimation ». C'est l'inverse de ce que D111 ter avait décidé, et le
   * retournement est motivé : se taire laissait le Voyageur sans aucun repère,
   * ce que D111 ter voulait précisément corriger — *ce qui trompait n'était
   * pas le chiffre, c'était son silence sur sa nature.*
   */
  const fourchette = useMemo(
    () =>
      fourchetteDuCorridor(draft.depart, draft.arrivee, {
        volDirect: draft.mode === 'PLANE' && draft.sousType === 'DIRECT',
        dateDepart: draft.dateDepart,
        maintenant: new Date(),
      }),
    [draft.depart, draft.arrivee, draft.mode, draft.sousType, draft.dateDepart]
  );

  /**
   * UN SEUL APPEL REND TOUT CE QUE LA JAUGE AFFICHE — zone, repère, zone
   * peinte, prix conseillé. L'écran ne recalcule rien : deux calculs du même
   * nombre, c'est deux occasions de diverger.
   */
  const positionnement = useMemo(
    () =>
      positionnementDuPrix(prix, fourchette, {
        min: PRIX_MIN_PAR_KG,
        max: PRIX_MAX_PAR_KG,
        pas: PRIX_PAS_PAR_KG,
      }),
    [prix, fourchette]
  );

  /**
   * LES REPÈRES SOUS LE PAS-À-PAS SUIVENT LE CORRIDOR.
   *
   * Les quatre valeurs fixes (8, 10, 12, 15 €/kg) valaient entre 2,5 et 4,7
   * fois la médiane d'un corridor domestique : *une valeur d'usage qui ne
   * tient compte d'aucun corridor est un raccourci vers le hors-marché.* Elles
   * restent la liste de REPLI, pour ne jamais rendre une rangée vide.
   */
  const repères = useMemo(
    () =>
      fourchette.precis
        ? valeursConseillees(fourchette, {
            min: PRIX_MIN_PAR_KG,
            max: PRIX_MAX_PAR_KG,
            pas: PRIX_PAS_PAR_KG,
          })
        : PRIX_USUELS_PAR_KG,
    [fourchette]
  );

  /**
   * CE QUE L'EXPÉDITEUR PAIERA pour le colis de référence (2 kg, D33).
   * Commission comprise (D16 : elle s'ajoute AU-DESSUS du prix du Voyageur,
   * qui est déjà son net — c'est pourquoi le gain de la barre du bas ne
   * change pas d'un centime ici).
   */
  const coutExpediteur = estimateShipperTotalCents(Math.round(prix * 100));

  const manques = manquesOffre(draft);

  const onContinue = useCallback(() => {
    if (manques.length > 0) {
      setMontreLesManques(true);
      return;
    }
    setMontreLesManques(false);
    // D111 quater — l'état part au serveur à chaque écran franchi, SANS
    // attendre : la navigation ne dépend pas du réseau (le brouillon local
    // reste la copie de travail).
    void sauvegarderLeBrouillon();
    router.push('/publish-trip/families');
  }, [manques.length]);

  const gainCents = gainSiToutPartCents(draft.prixParKiloEur, draft.capaciteKg);

  return (
    <PublishStepFrame
      title={t('price.title')}
      subtitle={t('price.subtitle')}
      step={3}
      valueLabel={
        gainCents === null ? t('bar.newTrip') : formatMoneyFromCents(gainCents, tag)
      }
      valueHint={gainCents === null ? undefined : t('price.gainBarHint')}
      ctaLabel={t('bar.continue')}
      onContinueAction={onContinue}>
      <View style={styles.group}>
        <ThemedText type="smallBold" themeColor="textSecondary">
          {t('price.perKgTitle')}
        </ThemedText>
        {/* D123 — seul endroit où le symbole n'est PAS placé par `Intl` : le
            pas-à-pas affiche un grand nombre et, dessous, une UNITÉ (« €/kg »,
            comme « km/h »). Une unité n'est pas un montant mis en forme ; le
            nom accessible, lui, dit bien « Prix au kilo : €10.50 ». */}
        <NumberStepper
          valeur={formatAmountFromCents(Math.round(prix * 100), tag)}
          unite={t('price.perKgUnit')}
          peutMonter={peutCranerPrix(prix, 1)}
          peutDescendre={peutCranerPrix(prix, -1)}
          labelMoins={t('price.stepDownPrice')}
          labelPlus={t('price.stepUpPrice')}
          nomDeLaValeur={t('price.priceValue', { value: formatMoney(prix, tag) })}
          onStepAction={(sens) => setPublishDraft({ prixParKiloEur: cranPrix(prix, sens) })}
        />
        <ValeursUsuelles
          valeurs={repères}
          choisie={draft.prixParKiloEur}
          // « 8 €/kg » × 4 débordait sur deux lignes (le dernier orphelin).
          // L'unité est déjà sous le pas-à-pas : la pastille garde le symbole.
          // Le repère CONSEILLÉ se nomme : c'est lui, le « bouton pour
          // appliquer le prix conseillé » — un second bouton qui ferait la
          // même chose à 40 px de là serait du bruit (leçon de la carte de
          // gain, retirée de cet écran pour la même raison).
          libelle={(valeur) =>
            fourchette.precis && Math.abs(valeur - positionnement.conseille) < 0.005
              ? t('price.advisedChip', { value: formatMoneyCompact(valeur, tag) })
              : formatMoneyCompact(valeur, tag)
          }
          onPickAction={(valeur) => setPublishDraft({ prixParKiloEur: ramenePrix(valeur) })}
        />
        <PriceGauge
          positionnement={positionnement}
          zoneLabel={t(`price.zone.${positionnement.zone}`)}
          conseilLabel={t(`price.advice.${positionnement.zone}`)}
          fourchetteLabel={t('price.advisedRange', {
            low: formatMoney(fourchette.bas, tag),
            high: formatPerKg(fourchette.haut, tag),
          })}
          estimationLabel={t('price.estimation')}
          accessibilityLabel={t('price.gaugeLabel', {
            price: formatPerKg(prix, tag),
            zone: t(`price.zone.${positionnement.zone}`),
            low: formatMoney(fourchette.bas, tag),
            high: formatPerKg(fourchette.haut, tag),
          })}
        />

        {/* D227 ④ — le prix vu d'EN FACE. Le gain de la barre du bas ne bouge
            pas : la commission est payée par l'Expéditeur en sus (D16). */}
        <ThemedText type="small" themeColor="textSecondary">
          {t('price.shipperPays', {
            kg: PRICING_EXAMPLE_PARAMS.exampleWeightKg,
            total: formatMoneyFromCents(coutExpediteur.totalCents, tag),
          })}
        </ThemedText>

        {/* D81 — le plancher est en KILOS : c'est la seule formulation vraie
            sur tous les corridors, et elle appartient à l'écran où le tarif se
            règle (la carte de résultat, elle, ne doit ni la répéter ni la
            contredire — D99 bis). */}
        <ThemedText type="small" themeColor="textSecondary">
          {t('price.floorHint', { kg: BILLING_FLOOR_KG })}
        </ThemedText>
      </View>

      <View style={styles.group}>
        <ThemedText type="smallBold" themeColor="textSecondary">
          {t('price.capacityTitle')}
        </ThemedText>
        <NumberStepper
          valeur={capacite.toLocaleString(tag)}
          unite={t('price.kgUnit')}
          peutMonter={peutCranerCapacite(capacite, 1)}
          peutDescendre={peutCranerCapacite(capacite, -1)}
          labelMoins={t('price.stepDownCapacity')}
          labelPlus={t('price.stepUpCapacity')}
          nomDeLaValeur={t('price.capacityValue', { value: capacite.toLocaleString(tag) })}
          onStepAction={(sens) => setPublishDraft({ capaciteKg: cranCapacite(capacite, sens) })}
        />
        <ValeursUsuelles
          valeurs={CAPACITES_USUELLES_KG}
          choisie={draft.capaciteKg}
          libelle={(valeur) => `${valeur.toLocaleString(tag)} ${t('price.kgUnit')}`}
          onPickAction={(valeur) => setPublishDraft({ capaciteKg: rameneCapacite(valeur) })}
        />
      </View>

      {/* PAS de carte de gain ici : la barre du bas porte le même nombre, à
          120 px de là. Deux fois le même montant sur un écran, c'est du bruit
          — et c'est la barre qui gagne, parce qu'elle SUIT le pouce sur les
          quatre écrans suivants. */}

      {montreLesManques && manques.length > 0 ? (
        <View style={styles.manques}>
          {manques.map((manque) => (
            <View key={manque} style={styles.manque}>
              <Ionicons name="alert-circle-outline" size={15} color={Brand.mango} />
              <ThemedText type="small" style={{ color: Brand.mango }}>
                {t(`missing.${manque}`)}
              </ThemedText>
            </View>
          ))}
        </View>
      ) : null}
    </PublishStepFrame>
  );
}

const styles = StyleSheet.create({
  group: {
    gap: Spacing.two,
  },
  manques: {
    gap: Spacing.one,
  },
  manque: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
  },
});
