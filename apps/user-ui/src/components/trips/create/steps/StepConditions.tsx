"use client";

/**
 * StepConditions — étape 2 du wizard : l'offre tarifaire du Voyageur.
 * Miroir de context/mockup-pricing-yamba.html (colonne « Tu publies un
 * trajet »), refondu « dépôt d'annonce en 90 s » :
 *
 *   TON OFFRE   prix au kilo (pré-rempli à la médiane D15) + jauge · capacité
 *               (pré-remplie) · gain net immédiatement dessous (D16)
 *   ▸ Familles de colis        (accordéon fermé, résumé sur la ligne — D14)
 *   ▸ Bagage entier (forfait)  (accordéon fermé — PRC-04)
 *   Lieux de remise / livraison (obligatoires, inchangés)
 *   ▸ Options & message        (accordéon fermé)
 *
 * Trois champs obligatoires visibles (prix, capacité, un lieu par contexte),
 * tout le reste replié : un Voyageur pressé publie en deux « Continuer ».
 * Les explications vivent dans des popovers ⓘ (tap-friendly), pas en texte
 * courant. « Réservation instantanée » n'est plus proposée (D20 v1 : toute
 * demande passe par l'acceptation du Voyageur).
 *
 * Le moteur legacy PER_CATEGORY n'est plus saisi ici (A28) — un trajet
 * existant relu en édition migre vers PER_KG à sa prochaine publication.
 */

import React, { useCallback, useEffect, useMemo } from "react";
import { useTranslations } from "next-intl";

import {
  NAMESPACE_DES_INTERDITS,
  ligneDesInterdits,
} from "@/lib/ce-qui-ne-voyage-pas";
import type {
  CreateTripCopy,
  Draft,
  FamilyConditionDraft,
  ParcelFamily,
  TripLocationPoint,
} from "../create-trip.types";
import type { ValidationErrors } from "../create-trip.config";
import {
  CABIN_BAG_KG,
  CAPACITY_KG_RANGE,
  CHECKED_BAG_KG,
  DEFAULT_CAPACITY_KG,
  PARCEL_FAMILIES,
  PRICE_PER_KG_RANGE,
  SURCHARGE_PCT_RANGE,
  bagEquivalentPerKg,
  estimateNetGain,
  prixConseilleDuCorridor,
  getDefaultLocationsForMode,
  getFairPriceVerdict,
  isBagActive,
  roundToHalf,
  suggestPricePerKg,
  summarizeFamilyConditions,
} from "../create-trip.config";
import { SectionLabel, Toggle } from "@/components/trips/create/TripFormUi";
import {
  Accordion,
  BAG_ICONS,
  BagFlatRateRow,
  FairPriceGauge,
  FamilyConditionRow,
  InfoHint,
  NetGainCard,
  SliderField,
} from "../TripPricingUi";
import LocationsSection from "../LocationsSection";
import { bagLabelKey } from "@/lib/bag-products";
import {
  BILLING_FLOOR_KG,
  PRICING_EXAMPLE_PARAMS,
  estimateShipperTotalCents,
  formatMoney,
  formatMoneyFromCents,
  formatPerKg,
} from "@/lib/pricing-example";
import { intlTagFor } from "@/lib/number-format";
import { useUiPreferences } from "@/components/providers/UiPreferencesProvider";

export default function StepConditions({
  copy,
  isFr,
  draft,
  setDraft,
  errors,
}: {
  copy: CreateTripCopy;
  isFr: boolean;
  draft: Draft;
  setDraft: React.Dispatch<React.SetStateAction<Draft>>;
  errors: ValidationErrors;
}) {
  /**
   * ⛔ R72 ⑤ — la locale TYPÉE du site a UN domicile : `useUiPreferences()`, qui
   * la rétrécit une seule fois (`useLocale() as UiLang`). On la lit ; on ne la
   * reconstruit pas depuis le booléen qui en dérive. *Une source de vérité que
   * l'on n'importe pas est un commentaire* (D110).
   */
  const { lang: langue } = useUiPreferences();
  // D259 — les interdits ont leur dictionnaire, le même nom sur les deux fronts.
  const tInterdits = useTranslations(NAMESPACE_DES_INTERDITS);
  /**
   * ⛔ **R72 ⑧ — le libellé des familles était recopié une QUATRIÈME fois**
   * (`isFr ? f.labelFr : f.labelEn`), alors que `search.families.<KEY>` le porte
   * déjà dans les deux langues. *Une source de vérité qu'on n'importe pas est un
   * commentaire* (D110).
   */
  const tFamilles = useTranslations("search.families");
  const tAssistant = useTranslations("createTrip");
  const motsDesFamilles = {
    libelle: (cle: string) => tFamilles(cle),
    refuse: tAssistant("refused"),
  };
  // La suggestion ne dépend que de 3 champs de l'étape 1 → mémo ciblé
  const suggestion = useMemo(
    () => suggestPricePerKg(draft),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [draft.transportMode, draft.flightType, draft.departureDate, draft.fromPlace, draft.toPlace]
  );
  const verdict =
    typeof draft.pricePerKg === "number" && draft.pricePerKg > 0
      ? getFairPriceVerdict(draft.pricePerKg, suggestion)
      : null;
  const netGain = estimateNetGain(draft);
  /** D227 — le prix conseillé, déjà ramené à un cran du champ. */
  const advised = prixConseilleDuCorridor(suggestion);
  const capacity = typeof draft.capacityKg === "number" ? draft.capacityKg : 0;

  /* ── Pré-remplissage (D15 : la suggestion guide, le Voyageur ajuste) ──
   * Une seule fois, à l'arrivée sur l'étape, si rien n'est encore saisi.
   * ──────────────────────────────────────────────────────────────────── */
  useEffect(() => {
    if (draft.pricePerKg === "" || draft.capacityKg === "") {
      setDraft((prev) => ({
        ...prev,
        pricePerKg: prev.pricePerKg === "" ? roundToHalf(suggestion.median) : prev.pricePerKg,
        capacityKg: prev.capacityKg === "" ? DEFAULT_CAPACITY_KG : prev.capacityKg,
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── Defensive seed of default locations (mode édition) ── */
  useEffect(() => {
    const noPickup = (draft.pickupLocations?.length ?? 0) === 0;
    const noDelivery = (draft.deliveryLocations?.length ?? 0) === 0;
    if (draft.transportMode && noPickup && noDelivery) {
      const defaults = getDefaultLocationsForMode(draft.transportMode);
      setDraft((prev) => ({
        ...prev,
        pickupLocations: defaults.pickupLocations,
        deliveryLocations: defaults.deliveryLocations,
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.transportMode]);

  /* ── Handlers (stables : les lignes famille sont mémoïsées) ── */

  const setField = useCallback(
    <K extends keyof Draft>(key: K, value: Draft[K]) =>
      setDraft((prev) => ({ ...prev, [key]: value })),
    [setDraft]
  );

  const familyHandlers = useMemo(
    () =>
      Object.fromEntries(
        PARCEL_FAMILIES.map((f) => [
          f.key,
          (next: FamilyConditionDraft) =>
            setDraft((prev) => ({
              ...prev,
              familyConditions: { ...prev.familyConditions, [f.key]: next },
            })),
        ])
      ) as Record<ParcelFamily, (next: FamilyConditionDraft) => void>,
    [setDraft]
  );

  const familyLabels = useMemo(
    () => ({
      accepted: copy.accepted,
      refused: copy.refused,
      addSurcharge: copy.addSurcharge,
      surcharge: copy.surchargeLabel,
      removeSurcharge: copy.removeSurcharge,
    }),
    [copy]
  );

  const handlePickupChange = (next: TripLocationPoint[]) => setField("pickupLocations", next);
  const handleDeliveryChange = (next: TripLocationPoint[]) => setField("deliveryLocations", next);

  /* ── Résumés des accordéons ── */
  const tag = intlTagFor(langue);
  /**
   * D228 — le brouillon du site écrit le mode en minuscules (« plane »), le
   * contrat en majuscules (« PLANE »). La traduction se fait ICI, une fois :
   * `bagLabelKey` ne connaît que le vocabulaire du CONTRAT, puisqu'il est
   * dupliqué à l'octet près avec le téléphone, qui n'a que celui-là.
   */
  const modeDuTrajet =
    draft.transportMode === "plane"
      ? "PLANE"
      : draft.transportMode === "train"
        ? "TRAIN"
        : draft.transportMode === "car"
          ? "CAR"
          : null;
  const familiesSummary =
    summarizeFamilyConditions(draft.familyConditions, motsDesFamilles) ??
    copy.familiesAllAccepted(PARCEL_FAMILIES.length);
  const bagsCount =
    (isBagActive(draft.checkedBag23Price, CHECKED_BAG_KG, draft.capacityKg) ? 1 : 0) +
    (isBagActive(draft.cabinBag12Price, CABIN_BAG_KG, draft.capacityKg) ? 1 : 0);
  const bagsSummary = bagsCount === 0 ? copy.bagsNone : copy.bagsSummary(bagsCount);
  const optionsSummary = draft.handDeliveryOnly ? copy.handOnly : null;

  const eqChecked = bagEquivalentPerKg(draft.checkedBag23Price, CHECKED_BAG_KG);
  const eqCabin = bagEquivalentPerKg(draft.cabinBag12Price, CABIN_BAG_KG);

  /* ── Render ──────────────────────────────────────── */

  return (
    <div>
      {/* ═══ TON OFFRE : prix · capacité · gain ═══ */}
      <SectionLabel first>{copy.yourOffer}</SectionLabel>

      <div className="mb-1.5 flex items-center gap-1 text-corps font-medium text-slate-700 dark:text-slate-300">
        {copy.pricePerKg}
        <InfoHint label={copy.pricePerKg}>{copy.priceHint}</InfoHint>
      </div>
      <SliderField
        value={draft.pricePerKg}
        min={PRICE_PER_KG_RANGE.min}
        max={PRICE_PER_KG_RANGE.max}
        step={PRICE_PER_KG_RANGE.step}
        unit={copy.perKgUnit}
        ariaLabel={copy.pricePerKg}
        onChangeAction={(v) => setField("pricePerKg", v)}
        error={errors.pricePerKg}
      />
      <FairPriceGauge
        price={draft.pricePerKg}
        suggestion={suggestion}
        verdict={verdict}
        advised={advised}
        onApplyAdvisedAction={(value) => setDraft((prev) => ({ ...prev, pricePerKg: value }))}
        labels={{
          low: copy.gaugeLow,
          median: copy.gaugeMedian,
          high: copy.gaugeHigh,
          zone:
            verdict === "bas" ? copy.zoneBas : verdict === "haut" ? copy.zoneHaut : copy.zoneJuste,
          advice:
            verdict === "bas"
              ? copy.adviceBas
              : verdict === "haut"
                ? copy.adviceHaut
                : copy.adviceJuste,
          apply: copy.applyAdvised(formatPerKg(advised, tag)),
          estimate: copy.gaugeEstimate,
        }}
      />
      {/* D227 ④ — le prix vu d'EN FACE. Le gain ne bouge pas d'un centime :
          la commission est payée par l'Expéditeur EN SUS (D16/COM-01), le
          prix du Voyageur est déjà son net. */}
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        {copy.shipperPays(
          PRICING_EXAMPLE_PARAMS.exampleWeightKg,
          formatMoneyFromCents(
            estimateShipperTotalCents(Math.round((typeof draft.pricePerKg === "number" ? draft.pricePerKg : 0) * 100))
              .totalCents,
            tag
          )
        )}
      </p>
      <div className="-mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
        {copy.priceAnchor(formatPerKg(suggestion.median, tag), formatMoney(suggestion.low, tag), formatPerKg(suggestion.high, tag))}
        <InfoHint label={copy.whyThisPrice}>
          <span className="block font-semibold text-slate-800 dark:text-slate-100">{copy.whyThisPrice}</span>
          <ul className="mt-1 space-y-0.5">
            {suggestion.factors.map((f) => (
              <li key={f.key} className="flex justify-between gap-3">
                <span>
                  {f.key === "base"
                    ? copy.factorBase(
                        formatPerKg(f.value ?? 0, tag),
                        f.corridor
                          ? f.corridor.domestic
                            ? copy.domesticLabel
                            : copy.zoneLabel(f.corridor.fromZone) + " → " + copy.zoneLabel(f.corridor.toZone)
                          : ""
                      )
                    : f.key === "directFlight"
                      ? copy.factorDirectFlight
                      : copy.factorDepartureSoon}
                </span>
                {f.key !== "base" && (
                  <span className="tabular-nums font-medium">
                    {f.pct > 0 ? "+" : ""}
                    {f.pct} %
                  </span>
                )}
              </li>
            ))}
          </ul>
        </InfoHint>
      </div>

      {/* D32 — le plancher par colis, dit au Voyageur (pas seulement appliqué) */}
      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
        {copy.minParcelPrice(BILLING_FLOOR_KG)}
      </p>

      <div className="mb-1.5 mt-5 flex items-center gap-1 text-corps font-medium text-slate-700 dark:text-slate-300">
        {copy.capacity}
        <InfoHint label={copy.capacity}>{copy.capacityHint}</InfoHint>
      </div>
      <SliderField
        value={draft.capacityKg}
        min={CAPACITY_KG_RANGE.min}
        max={CAPACITY_KG_RANGE.max}
        step={CAPACITY_KG_RANGE.step}
        unit={copy.kgUnit}
        ariaLabel={copy.capacity}
        onChangeAction={(v) => setField("capacityKg", v)}
        error={errors.capacityKg}
      />

      {netGain > 0 && capacity > 0 && (
        <div className="mt-4">
          <NetGainCard title={copy.netGainTitle(capacity)} amount={netGain} sub={copy.netGainPaid} />
        </div>
      )}

      {/* ═══ ▸ Familles de colis (D14) ═══ */}
      <div className="mt-6">
        <Accordion
          title={copy.families}
          summary={familiesSummary}
          actionLabel={copy.adjust}
          hint={<InfoHint label={copy.families}>{copy.familiesHint}</InfoHint>}
        >
          <div className="space-y-2">
            {PARCEL_FAMILIES.map((family) => (
              <FamilyConditionRow
                key={family.key}
                iconKey={family.icon}
                label={tFamilles(family.key)}
                condition={draft.familyConditions[family.key]}
                surchargeRange={SURCHARGE_PCT_RANGE}
                labels={familyLabels}
                onChangeAction={familyHandlers[family.key]}
                error={errors[`family_${family.key}`]}
              />
            ))}
          </div>
        </Accordion>

        {/* D228 — le lien vers ce qui est INTERDIT. Il ne quitte pas le
            formulaire : le tunnel de création perdrait son brouillon de vue. */}
        <details className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          <summary className="inline-flex min-h-[44px] cursor-pointer items-center font-semibold text-mango-on-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mango dark:text-mango-on-dark">
            {copy.prohibitedLink}
          </summary>
          {/* **D259 — LA NEUVIÈME COPIE, trouvée par le balayage à son premier
              passage.** Elle vivait dans un fichier de `copy` et non dans un
              dictionnaire : aucune recherche d'i18n ne la voyait. */}
          <p className="mt-1">{ligneDesInterdits(tInterdits)}</p>
        </details>

        {/* ═══ ▸ Bagage entier — forfait (PRC-04) ═══ */}
        <Accordion
          title={copy.bags}
          summary={bagsSummary}
          actionLabel={bagsCount === 0 ? copy.add : copy.adjust}
          hint={<InfoHint label={copy.bags}>{copy.bagsHint}</InfoHint>}
          defaultOpen={bagsCount > 0}
        >
          <div className="space-y-2">
            <BagFlatRateRow
              icon={BAG_ICONS.checked}
              label={copy.bagLabel(bagLabelKey("CHECKED_BAG_23KG", modeDuTrajet))}
              hint={copy.bagConsumes(CHECKED_BAG_KG)}
              equivalent={eqChecked !== null ? copy.bagEquivalent(formatPerKg(eqChecked, tag)) : null}
              disabledReason={capacity < CHECKED_BAG_KG ? copy.bagNeedsCapacity(CHECKED_BAG_KG) : null}
              value={draft.checkedBag23Price}
              onChangeAction={(v) => setField("checkedBag23Price", v)}
              error={errors.checkedBag23Price}
            />
            <BagFlatRateRow
              icon={BAG_ICONS.cabin}
              label={copy.bagLabel(bagLabelKey("CABIN_BAG_12KG", modeDuTrajet))}
              hint={copy.bagConsumes(CABIN_BAG_KG)}
              equivalent={eqCabin !== null ? copy.bagEquivalent(formatPerKg(eqCabin, tag)) : null}
              disabledReason={capacity < CABIN_BAG_KG ? copy.bagNeedsCapacity(CABIN_BAG_KG) : null}
              value={draft.cabinBag12Price}
              onChangeAction={(v) => setField("cabinBag12Price", v)}
              error={errors.cabinBag12Price}
            />
          </div>
        </Accordion>
      </div>

      {/* ═══ Lieux de remise / livraison (obligatoires) ═══ */}
      <div className="mt-6">
        <LocationsSection
          context="PICKUP"
          title={copy.pickupLocations}
          subtitle={copy.pickupLocationsSub}
          locations={draft.pickupLocations ?? []}
          onChangeAction={handlePickupChange}
          villeDuTrajet={draft.fromPlace?.city ?? null}
          copy={copy}
          error={errors.pickupLocations}
        />
      </div>
      <LocationsSection
        context="DELIVERY"
        title={copy.deliveryLocations}
        subtitle={copy.deliveryLocationsSub}
        locations={draft.deliveryLocations ?? []}
        onChangeAction={handleDeliveryChange}
        villeDuTrajet={draft.toPlace?.city ?? null}
        copy={copy}
        error={errors.deliveryLocations}
      />

      {/* ═══ ▸ Options & message ═══ */}
      <div className="mt-6">
        <Accordion
          title={copy.optionsAndMessage}
          summary={optionsSummary ?? (draft.notes.trim() ? draft.notes.trim() : null)}
          actionLabel={copy.adjust}
        >
          <div className="rounded-xl bg-slate-50 px-4 dark:bg-slate-800/50">
            <Toggle
              label={copy.handOnly}
              on={draft.handDeliveryOnly}
              onChange={(v) => setField("handDeliveryOnly", v)}
            />
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{copy.responseWithin24h}</p>
          <textarea
            value={draft.notes}
            onChange={(e) => setField("notes", e.target.value)}
            placeholder={copy.notesPlaceholder}
            rows={2}
            maxLength={2000}
            className="mt-3 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-corps text-slate-900 placeholder:text-slate-400 focus:border-mango focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:placeholder:text-slate-500"
          />
        </Accordion>
      </div>
    </div>
  );
}
