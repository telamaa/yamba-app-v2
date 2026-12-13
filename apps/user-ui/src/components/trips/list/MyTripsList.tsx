"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Car, ChevronDown, Plane, Plus, Train } from "lucide-react";
import { useFlashToast } from "@/hooks/useFlashToast";
import useUser from "@/hooks/useUser";
import { useMyDeals } from "@/hooks/useMyDeals";
import TripActionRow from "@/components/dashboard/trips/TripActionRow";
import TripDealRow from "@/components/dashboard/trips/TripDealRow";
import PayoutBlockedBanner from "@/components/dashboard/trips/PayoutBlockedBanner";
import { deriveCarrierActions, type CarrierDealItem } from "@/components/dashboard/trips/trips.types";
import { grouperLesTrajets, type SectionDeTrajet } from "@/lib/sections-de-trajets"; // D238
import {
  countPending,
  groupDealsByTrip,
  toCarrierTripItem,
} from "@/components/dashboard/trips/my-deals.adapter";
import {
  useMyTrips,
  usePauseTrip,
  useResumeTrip,
  useCancelTrip,
  useRestoreTrip,
} from "@/hooks/useTrip";
import {
  useActivateTrip,
  useArchiveTrip,
  useDeleteTrip,
  useDuplicateTrip,
  useRevertToDraft,
} from "./my-trips.mutations";
import {
  ActionMenu,
  ConfirmModal,
  OnboardingBanner,
  StatusBadge,
} from "./MyTripsShared";
import {
  TRANSPORT_LABEL_KEYS,
  formatTripDate,
  isTripPastDeparture,
  type TransportMode,
  type TripActionKey,
  type TripListItem,
} from "./my-trips.config";
import MyTripsSkeleton from "@/components/dashboard/trips/list/MyTripsSkeleton";
import VilleEtPays from "@/components/shared/VilleEtPays";
import { countryName } from "@/lib/country-name";
import { libelleVilleEtPays } from "@/lib/ville-et-pays";
import { MANGO } from "@/lib/charte-de-couleurs";

import { detailDuRefus, lireLeCodeDErreur } from "@/lib/api/refus-de-l-api";
import { CIBLE_TACTILE, COMMANDE_COMPACTE } from "@/lib/boutons/cible-tactile";
/**
 * Mes trajets — vue réelle (trip-service + deal-service), identité
 * visuelle "Mes envois" : bande « À traiter » trans-trajets (A44 :
 * répondre / prise en charge / livraison, dérivée de GET /me/deals),
 * groupes par urgence (À finaliser / À venir / Historique), rows flat,
 * CTA contextuel, et sous chaque trajet ses deals réels (lignes
 * cliquables). La vitrine mock vit sur /dashboard/trips/preview.
 * ⭐ i18n : namespace "myTrips" (next-intl) — zéro ternaire isFr.
 */

const TRANSPORT_ICONS: Record<TransportMode, React.ElementType> = {
  PLANE: Plane,
  TRAIN: Train,
  CAR: Car,
};

type Group = "finalize" | "upcoming" | "history";
type Filter = "all" | Group;

/* ── Row ─────────────────────────────────────────────────────────── */

function TripRow({
                   trip,
                   group,
                   deals,
                   nowMs,
                   needsOnboarding,
                   onAction,
                 }: {
  trip: TripListItem;
  group: Group;
  deals: CarrierDealItem[];
  nowMs: number;
  needsOnboarding: boolean;
  onAction: (key: TripActionKey, trip: TripListItem) => void;
}) {
  const t = useTranslations("myTrips");
  const locale = useLocale();

  const TransportIcon = trip.transportMode
    ? TRANSPORT_ICONS[trip.transportMode]
    : Plane;
  // A44 : dérivé des deals réels (le compteur serveur n'existe pas)
  const demands = countPending(deals);
  const hasLiveDeal = deals.some((d) =>
    d.status === "PENDING" || d.status === "ACCEPTED" || d.status === "PICKED_UP" || d.status === "DELIVERED"
  );
  // Ouvert par défaut quand quelque chose se passe ; replié sur l'historique.
  const [dealsOpen, setDealsOpen] = useState(hasLiveDeal && group !== "history");
  const isDraft = trip.status === "DRAFT";
  const isPaused = trip.status === "PAUSED";
  const muted = group === "history";

  const from = trip.originCity ?? trip.originLabel ?? "—";
  const to = trip.destinationCity ?? trip.destinationLabel ?? "—";
  /* D127 — le pays s'affiche comme sur la carte de recherche, et dans la langue du lecteur.
     Le libellé textuel sert au lecteur d'écran : « Paris, France → Brazzaville, Congo » dit le
     corridor mieux que deux villes seules, surtout entre deux pays qui partagent un nom de ville. */
  const paysDepart = countryName(trip.originCountryCode, locale, trip.originCountry);
  const paysArrivee = countryName(trip.destinationCountryCode, locale, trip.destinationCountry);

  const transportLabel = trip.transportMode
    ? t(TRANSPORT_LABEL_KEYS[trip.transportMode])
    : "";

  const subParts = [
    formatTripDate(trip.departureDateLocal, locale),
    transportLabel,
  ];
  if (
    trip.arrivalDateLocal &&
    trip.arrivalDateLocal !== trip.departureDateLocal
  ) {
    subParts.splice(1, 0, "→ " + formatTripDate(trip.arrivalDateLocal, locale));
  }

  const iconWrapperClass =
    "grid h-10 w-10 flex-shrink-0 place-items-center rounded-xl " +
    (muted
      ? "border border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
      : isDraft || isPaused
        ? "bg-amber-50 text-amber-700 dark:bg-amber-900/25 dark:text-amber-300"
        : "bg-teal-50 text-teal-700 dark:bg-teal-900/25 dark:text-teal-300");

  // "relative" pour ancrer le lien overlay
  const rowClass =
    "group relative flex w-full cursor-pointer items-center gap-3 rounded-lg bg-white px-4 py-3 " +
    "transition-colors hover:bg-slate-100 dark:bg-slate-950 dark:hover:bg-slate-800/60 mb-1.5 " +
    (muted ? "opacity-70 hover:opacity-100" : "");

  /* CTA contextuel par groupe */
  let cta: React.ReactNode = null;
  if (isDraft || isPaused) {
    const canTry = !isTripPastDeparture(trip.departureDateLocal);
    if (canTry) {
      cta = (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onAction("activate", trip);
          }}
          className="hidden whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium text-slate-900 transition-[filter] hover:brightness-95 sm:inline-flex"
          style={{ backgroundColor: MANGO.repos }}
        >
          {isDraft ? t("actionsMenu.activate") : t("actionsMenu.resume")}
        </button>
      );
    }
  } else if (group === "upcoming" && demands > 0) {
    cta = (
      <span
        className="hidden whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium sm:inline-flex text-mango-on-tint dark:text-mango-on-dark"
        style={{ background: "rgba(255,153,0,0.10)" }}
      >
        {t("list.demands", { count: demands })}
      </span>
    );
  }

  const dealsToggle =
    deals.length > 0 ? (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setDealsOpen((v) => !v);
        }}
        aria-expanded={dealsOpen}
        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
      >
        {t("list.deals.toggle", { count: deals.length })}
        <ChevronDown
          size={14}
          className={"transition-transform " + (dealsOpen ? "rotate-180" : "")}
        />
      </button>
    ) : null;

  return (
    <>
    <div className={rowClass}>
      {/* Lien réel en overlay : toute la row est un <a> natif
          (clic droit → nouvel onglet, clic molette, Enter au clavier),
          sans imbriquer les boutons dans le lien (HTML invalide). */}
      <Link
        href={`/dashboard/trips/${trip.id}`}
        className="absolute inset-0 z-0 rounded-lg"
        aria-label={`${libelleVilleEtPays(from, paysDepart)} → ${libelleVilleEtPays(to, paysArrivee)}`}
      />

      <div className={iconWrapperClass}>
        <TransportIcon size={17} />
      </div>

      <div className="min-w-0 flex-1">
        <div className="truncate text-corps font-medium text-slate-900 dark:text-white">
          <VilleEtPays ville={from} codePays={trip.originCountryCode} paysStocke={trip.originCountry} locale={locale} />
          <span className="mx-1 font-normal text-slate-500 dark:text-slate-400">→</span>
          <VilleEtPays ville={to} codePays={trip.destinationCountryCode} paysStocke={trip.destinationCountry} locale={locale} />
        </div>
        <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
          {subParts.filter(Boolean).join(" · ")}
        </div>
        {/* Mobile : badge + demandes + colis sous le texte */}
        <div className="relative z-10 mt-2 flex flex-wrap items-center gap-2 sm:hidden">
          <StatusBadge status={trip.status} needsOnboarding={needsOnboarding} />
          {demands > 0 && (
            <span
              className="rounded-full px-2 py-0.5 text-xs font-medium text-mango-on-tint dark:text-mango-on-dark"
              style={{ background: "rgba(255,153,0,0.10)" }}
            >
              {t("list.demands", { count: demands })}
            </span>
          )}
          {dealsToggle}
        </div>
      </div>

      {/* z-10 : les contrôles restent cliquables AU-DESSUS du lien overlay */}
      <div className="relative z-10 flex flex-shrink-0 items-center gap-3">
        <span className="hidden sm:inline-flex">
          <StatusBadge status={trip.status} needsOnboarding={needsOnboarding} />
        </span>
        {cta}
        <span className="hidden sm:inline-flex">{dealsToggle}</span>
        <ActionMenu trip={trip} onAction={onAction} />
      </div>
    </div>

    {/* Deals réels du trajet (A44) — lignes cliquables vers /carrier/deals/[id] */}
    {deals.length > 0 && dealsOpen && (
      <div className="mb-1.5 -mt-0.5 rounded-lg border border-slate-100 bg-white px-2 py-1.5 dark:border-slate-800 dark:bg-slate-950 sm:ml-[52px]">
        {deals.map((deal) => (
          <TripDealRow key={deal.id} deal={deal} nowMs={nowMs} />
        ))}
      </div>
    )}
    </>
  );
}

/* ── Composant principal ─────────────────────────────────────────── */

export default function MyTripsList() {
  const t = useTranslations("myTrips");
  const router = useRouter();

  useFlashToast();

  const { user } = useUser();
  const { data: rawData, isLoading, isError, refetch } = useMyTrips();
  const trips: TripListItem[] = useMemo(() => {
    if (!rawData) return [];
    if (Array.isArray(rawData)) return rawData;
    if (rawData.trips && Array.isArray(rawData.trips)) return rawData.trips;
    return [];
  }, [rawData]);

  /* Deals réels (A44) : une lecture, dérivations en mémoire */
  const { data: dealViews } = useMyDeals();
  const dealsByTrip = useMemo(() => groupDealsByTrip(dealViews ?? []), [dealViews]);
  const actions = useMemo(
    () =>
      deriveCarrierActions(
        trips
          .filter((trip) => (dealsByTrip.get(trip.id)?.length ?? 0) > 0)
          .map((trip) => toCarrierTripItem(trip, dealsByTrip.get(trip.id) ?? []))
      ),
    [trips, dealsByTrip]
  );

  /* Tick 60 s pour les échéances (« expire dans 3 h ») */
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 60_000);
    return () => clearInterval(interval);
  }, []);

  const pauseTrip = usePauseTrip();
  const resumeTrip = useResumeTrip();
  const cancelTrip = useCancelTrip();
  const restoreTrip = useRestoreTrip();
  const deleteTrip = useDeleteTrip();
  const duplicateTrip = useDuplicateTrip();
  const activateTrip = useActivateTrip();
  const revertToDraft = useRevertToDraft();
  const archiveTrip = useArchiveTrip();

  const [filter, setFilter] = useState<Filter>("all");
  const [modal, setModal] = useState<{
    type: "delete" | "cancel" | "revertToDraft";
    trip: TripListItem;
  } | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  /* Onboarding + Stripe */
  const carrierPage = (user as any)?.carrierPage;
  const hasOnboarding =
    carrierPage?.onboardingStep === "STRIPE" ||
    carrierPage?.onboardingStep === "COMPLETE";
  const stripeReady =
    carrierPage?.stripeOnboardingComplete && carrierPage?.stripeChargesEnabled;
  const needsOnboarding = !hasOnboarding;

  /**
   * Groupement — D238 : LA RÈGLE EST PARTAGÉE AVEC LE TÉLÉPHONE.
   *
   * Elle vivait ici, en vingt lignes, et le téléphone en portait une autre
   * version qui ne regardait que le statut. Elle vit maintenant dans
   * `lib/sections-de-trajets.ts`, **dupliqué à l'octet** entre les deux fronts
   * avec une fiche qui compare les deux copies.
   *
   * Deux défauts de CE côté tombent avec le déménagement :
   *   · le tri comparait `departureDateLocal` SANS l'heure, donc deux trajets
   *     du même jour sortaient dans l'ordre du serveur ;
   *   · une date absente valait la chaîne VIDE, qui remonte **première** en
   *     ordre croissant — un trajet sans date s'affichait donc avant le
   *     prochain départ. *Une clé de tri qui vaut la chaîne vide ne trie pas :
   *     elle met en tête.*
   */
  const grouped = useMemo(() => {
    const map: Record<Group, TripListItem[]> = {
      finalize: [],
      upcoming: [],
      history: [],
    };
    const parSection: Record<SectionDeTrajet, Group> = {
      aFinaliser: "finalize",
      enLigne: "upcoming",
      passes: "history",
    };
    for (const groupe of grouperLesTrajets(
      trips.map((trip) => ({
        ...trip,
        statut: trip.status,
        dateDepart: trip.departureDateLocal,
        heureDepart: trip.departureTimeLocal ?? null,
      })),
      new Date()
    )) {
      map[parSection[groupe.section]] = groupe.trajets as unknown as TripListItem[];
    }
    return map;
  }, [trips]);

  const draftCount = grouped.finalize.filter((t) => t.status === "DRAFT").length;
  const showOnboardingBanner =
    needsOnboarding && draftCount > 0 && !bannerDismissed;

  const toastOpts = { duration: Infinity, closeButton: true } as const;

  /* Actions */
  const handleAction = useCallback(
    (actionKey: TripActionKey, trip: TripListItem) => {
      const ok = (msg: string) => toast.success(msg, toastOpts);
      const ko = () => toast.error(t("toasts.error"), toastOpts);

      switch (actionKey) {
        case "view":
          router.push(`/dashboard/trips/${trip.id}`);
          break;
        case "viewPublic":
          window.open(`/trips/${trip.id}`, "_blank");
          break;
        case "edit":
          router.push(`/trips/create?edit=${trip.id}`);
          break;
        case "activate": {
          if (!hasOnboarding) {
            toast.info(t("gates.onboardingToast"), {
              duration: Infinity,
              closeButton: true,
              action: {
                label: t("gates.onboardingCta"),
                onClick: () => router.push("/carrier/onboarding"),
              },
            });
            return;
          }
          if (!stripeReady) {
            toast.info(t("gates.stripeToast"), {
              duration: Infinity,
              closeButton: true,
              action: {
                label: t("gates.stripeCta"),
                onClick: () => router.push("/carrier/onboarding?step=stripe"),
              },
            });
            return;
          }
          if (trip.status === "DRAFT") {
            activateTrip.mutate(trip.id, {
              onSuccess: () => ok(t("toasts.activated")),
              onError: ko,
            });
          } else if (trip.status === "PAUSED") {
            resumeTrip.mutate(trip.id, {
              onSuccess: () => ok(t("toasts.resumed")),
              onError: ko,
            });
          }
          break;
        }
        case "pause":
          pauseTrip.mutate(trip.id, {
            onSuccess: () => ok(t("toasts.paused")),
            onError: ko,
          });
          break;
        case "revertToDraft":
          setModal({ type: "revertToDraft", trip });
          break;
        case "duplicate":
          duplicateTrip.mutate(trip.id, {
            onSuccess: () => ok(t("toasts.duplicated")),
            onError: ko,
          });
          break;
        case "restoreDraft":
          restoreTrip.mutate(trip.id, {
            onSuccess: () => ok(t("toasts.restored")),
            onError: ko,
          });
          break;
        case "archive":
          archiveTrip.mutate(trip.id, {
            onSuccess: () => ok(t("toasts.archived")),
            onError: ko,
          });
          break;
        case "cancel":
          setModal({ type: "cancel", trip });
          break;
        case "delete":
          setModal({ type: "delete", trip });
          break;
      }
    },
    [
      router,
      t,
      hasOnboarding,
      stripeReady,
      pauseTrip,
      resumeTrip,
      duplicateTrip,
      restoreTrip,
      activateTrip,
      archiveTrip,
    ]
  );

  const confirmModal = useCallback(() => {
    if (!modal) return;
    const ok = (msg: string) => {
      toast.success(msg, toastOpts);
      setModal(null);
    };
    const ko = () => toast.error(t("toasts.error"), toastOpts);

    if (modal.type === "delete") {
      deleteTrip.mutate(modal.trip.id, {
        onSuccess: () => ok(t("toasts.deleted")),
        onError: ko,
      });
    } else if (modal.type === "cancel") {
      cancelTrip.mutate(modal.trip.id, {
        onSuccess: () => ok(t("toasts.cancelled")),
        // D72 — un trajet ne s'annule pas tant qu'un deal est vivant : on dit pourquoi.
        onError: (err: unknown) => {
          // R30.6 (D297) — le CODE par `lireLeCodeDErreur` (les deux places), et le
          // DÉTAIL par `detailDuRefus`, qui ne lit QUE `details` : `activeDeals` n'est
          // pas recopié au premier niveau, et l'y chercher ferait croire qu'il y est.
          const code = lireLeCodeDErreur(err);
          const actifs = detailDuRefus(err, "activeDeals");
          if (code === "TRIP_HAS_ACTIVE_DEALS") {
            // Recette 01-WEB chapitre 7 (regard d'expert, WEB-NRG-9) : le refus disait où aller sans y mener.
            const tripId = modal.trip.id;
            toast.error(t("toasts.cancelBlocked", { count: typeof actifs === "number" ? actifs : 1 }), {
              ...toastOpts,
              action: { label: t("toasts.cancelBlockedCta"), onClick: () => router.push(`/dashboard/trips/${tripId}`) },
            });
            return;
          }
          ko();
        },
      });
    } else if (modal.type === "revertToDraft") {
      revertToDraft.mutate(modal.trip.id, {
        onSuccess: () => ok(t("toasts.reverted")),
        onError: ko,
      });
    }
  }, [modal, t, deleteTrip, cancelTrip, revertToDraft, router]);

  const isConfirming =
    deleteTrip.isPending || cancelTrip.isPending || revertToDraft.isPending;

  /* Modal — libellés dérivés du type */
  const modalCopy = useMemo(() => {
    if (!modal) return { title: "", message: "", confirmLabel: "" };
    const from = modal.trip.originCity ?? modal.trip.originLabel ?? "—";
    const to = modal.trip.destinationCity ?? modal.trip.destinationLabel ?? "—";
    if (modal.type === "delete")
      return {
        title: t("modals.deleteTitle"),
        message: t("modals.deleteMessage", { from, to }),
        confirmLabel: t("modals.deleteConfirm"),
      };
    if (modal.type === "cancel")
      return {
        title: t("modals.cancelTitle"),
        message: t("modals.cancelMessage", { from, to }),
        confirmLabel: t("modals.cancelConfirm"),
      };
    return {
      title: t("modals.revertTitle"),
      message: t("modals.revertMessage", { from, to }),
      confirmLabel: t("modals.revertConfirm"),
    };
  }, [modal, t]);

  /* ── Rendus ─────────────────────────────────────────────────── */

  if (isLoading) return <MyTripsSkeleton />;

  if (isError)
    return (
      <div className="py-20 text-center">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {t("list.errorTitle")}
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className={`${CIBLE_TACTILE} mt-3 text-corps font-medium text-mango-on-tint dark:text-mango-on-dark`}
          
        >
          {t("list.retry")}
        </button>
      </div>
    );

  const totalCount = trips.length;

  const filters: { key: Filter; label: string; count: number }[] = [
    { key: "all", label: t("list.filters.all"), count: totalCount },
    {
      key: "finalize",
      label: t("list.filters.finalize"),
      count: grouped.finalize.length,
    },
    {
      key: "upcoming",
      label: t("list.filters.upcoming"),
      count: grouped.upcoming.length,
    },
    {
      key: "history",
      label: t("list.filters.history"),
      count: grouped.history.length,
    },
  ];

  const chipBase =
    `${COMMANDE_COMPACTE} rounded-full border px-3 py-1 text-xs font-medium transition-colors `;
  const chipInactive =
    "border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-900 " +
    "dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-white";
  const chipActive =
    "border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900";

  const groupHead = (dotClass: string, label: string, count: number) => (
    <div className="mb-2 mt-7 flex items-center gap-2 px-0.5 first:mt-0">
      <span className={"h-1.5 w-1.5 rounded-full " + dotClass} />
      <h2 className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {label}
      </h2>
      <span className="text-xs text-slate-500 dark:text-slate-400">
        · {count}
      </span>
    </div>
  );

  const groupLabels: Record<Group, string> = {
    finalize: t("list.groups.finalize"),
    upcoming: t("list.groups.upcoming"),
    history: t("list.groups.history"),
  };
  const groupDots: Record<Group, string> = {
    finalize: "bg-amber-400",
    upcoming: "bg-teal-600",
    history: "bg-slate-300 dark:bg-slate-600",
  };

  const visibleGroups = (["finalize", "upcoming", "history"] as Group[]).filter(
    (g) => (filter === "all" || filter === g) && grouped[g].length > 0
  );

  return (
    <div>
      {/* Header + CTA */}
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-medium text-slate-900 dark:text-white">
            {t("title")}
          </h1>
          {totalCount > 0 && (
            <p className="mt-0.5 truncate text-corps text-slate-500 dark:text-slate-400">
              {t("list.subtitle", {
                actions: actions.length,
                upcoming: grouped.upcoming.length,
              })}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => router.push("/trips/create")}
          className={`${CIBLE_TACTILE} flex-shrink-0 gap-1.5 rounded-lg px-4 py-2 text-corps font-medium text-slate-900 transition-[filter] hover:brightness-95`}
          style={{ backgroundColor: MANGO.repos }}
        >
          <Plus size={15} strokeWidth={2.5} />
          <span className="hidden sm:inline">{t("publishTrip")}</span>
        </button>
      </div>

      {showOnboardingBanner && (
        <OnboardingBanner
          draftCount={draftCount}
          onAction={() => router.push("/carrier/onboarding")}
          onDismiss={() => setBannerDismissed(true)}
        />
      )}

      {/* ANO-WEB-66 : « {montant} en attente : finalise ton compte Stripe » — le bandeau (A75) n'était posé
          que sur l'ancien TripsClient, jamais sur cette liste : un Voyageur au versement bloqué ne le voyait pas. */}
      <PayoutBlockedBanner />

      {/* À traiter — inbox dérivée, trans-trajets (A44) */}
      {actions.length > 0 && (
        <section className="mb-6">
          {groupHead("bg-amber-400", t("groups.actions"), actions.length)}
          {actions.map((action) => (
            <TripActionRow
              key={action.kind + "_" + action.dealId}
              action={action}
              nowMs={nowMs}
            />
          ))}
        </section>
      )}

      {totalCount === 0 ? (
        <div className="rounded-xl bg-white px-6 py-12 text-center dark:bg-slate-950">
          <Plane
            size={40}
            className="mx-auto text-slate-600 dark:text-slate-300"
          />
          <p className="mt-3 text-intertitre font-medium text-slate-900 dark:text-white">
            {t("empty.title")}
          </p>
          <p className="mx-auto mt-1 max-w-[300px] text-corps text-slate-500 dark:text-slate-400">
            {t("empty.subtitle")}
          </p>
          <button
            type="button"
            onClick={() => router.push("/trips/create")}
            className="mt-4 rounded-lg px-5 py-2 text-corps font-medium text-slate-900"
            style={{ backgroundColor: MANGO.repos }}
          >
            {t("empty.cta")}
          </button>
        </div>
      ) : (
        <>
          {/* Filtres — visibles uniquement s'il y a des trajets */}
          <div className="mb-6 flex flex-wrap gap-2">
            {filters.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={
                  chipBase + (filter === f.key ? chipActive : chipInactive)
                }
              >
                {f.label}
                <span className="ml-1.5 opacity-60">{f.count}</span>
              </button>
            ))}
          </div>

          {visibleGroups.map((g) => (
            <section key={g}>
              {groupHead(groupDots[g], groupLabels[g], grouped[g].length)}
              {grouped[g].map((trip) => (
                <TripRow
                  key={trip.id}
                  trip={trip}
                  group={g}
                  deals={dealsByTrip.get(trip.id) ?? []}
                  nowMs={nowMs}
                  needsOnboarding={needsOnboarding}
                  onAction={handleAction}
                />
              ))}
            </section>
          ))}
        </>
      )}

      <ConfirmModal
        open={!!modal}
        title={modalCopy.title}
        message={modalCopy.message}
        confirmLabel={modalCopy.confirmLabel}
        isLoading={isConfirming}
        onConfirm={confirmModal}
        onCancel={() => setModal(null)}
      />

      <style jsx global>{`
        @keyframes fadeSlide {
          from {
            opacity: 0;
            transform: translateY(4px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes scaleIn {
          from {
            opacity: 0;
            transform: scale(0.95);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
      `}</style>
    </div>
  );
}
