"use client";

/**
 * MyDeals.tsx — « Demandes reçues », la troisième porte du site (D180 lot 4a)
 * ============================================================================
 * **CE QUE D169 AVAIT NOMMÉ ET LAISSÉ À FAIRE.** Son entrée au registre dit,
 * mot pour mot : *« son groupe « Activité » n'a que deux portes sur trois (pas
 * de « Demandes reçues ») […] renvoyé au lot 4b »*. C'est celle-ci.
 *
 * Sur le site, les demandes d'un Voyageur n'étaient visibles que **par trajet**
 * (`TripDealsSection`, une bande dans la fiche d'un trajet, A44). Un Voyageur qui
 * publie quatre trajets devait donc ouvrir quatre pages pour savoir ce qu'on
 * attend de lui — alors que le téléphone le dit en une (D113).
 *
 * ── LA DONNÉE ÉTAIT DÉJÀ LÀ ─────────────────────────────────────────────────
 * `useMyDeals` lit `GET /me/deals` depuis A44, avec un cache partagé par trois
 * écrans. Cette section n'ajoute **aucune requête** : elle compose.
 *
 * ── LE CLASSEMENT EST PARTAGÉ, PAS RECOPIÉ ──────────────────────────────────
 * `@packages/demandes/sections` porte les cinq règles (section, ordre, urgence)
 * et le téléphone les lit depuis le même module. *Une projection peut différer
 * d'un front à l'autre, un CLASSEMENT non* : un Voyageur qui regarde son
 * téléphone puis son navigateur doit voir les mêmes demandes aux mêmes endroits.
 *
 * ── CE QUE CETTE SECTION NE FAIT PAS ────────────────────────────────────────
 * **Aucune action.** Accepter ou refuser se fait sur la page du deal
 * (`/carrier/deals/{id}`), qui existe et porte déjà ses garde-fous. *Une liste
 * qui agit duplique les règles de la page qui agit* — et un refus mal câblé sur
 * une liste engage le Voyageur sans qu'il ait lu le colis.
 */
import { useMemo } from "react";
import { AlertTriangle, ChevronRight, Clock, Package } from "lucide-react";
import { Link } from "@/i18n/navigation";
import SectionHeader from "@/components/dashboard/SectionHeader";
import { CardSection } from "@/components/dashboard/DashboardUI";
import { DashboardCopy } from "@/app/[locale]/dashboard/dashboard.copy";
import { useMyDeals } from "@/hooks/useMyDeals";
import type { CarrierBookingViewDto } from "@/components/carrier/deal/deal.adapter";
import {
  grouperLesDemandes,
  urgenceDeLaDemande,
  type SectionDesDemandes,
} from "@packages/demandes/sections";

import { useTranslations } from "next-intl";
/**
 * La projection vers la forme CLASSABLE : trois champs, et c'est tout ce que les
 * règles partagées demandent. Le reste du DTO sert l'affichage, ici.
 */
type Demande = CarrierBookingViewDto & {
  statut: string;
  expireLe: string | null;
  actions: readonly string[];
};

const classable = (d: CarrierBookingViewDto): Demande => ({
  ...d,
  statut: d.status,
  expireLe: d.expiresAt ?? null,
  actions: d.allowedActions,
});

export default function MyDeals({ copy }: { copy: DashboardCopy }) {
  // R72 ⑧ — les libellés viennent du dictionnaire. *Un booléen de langue
  // ne répond qu'à « est-ce du français ? », jamais à « laquelle ».*
  const t = useTranslations("dashboard");
  const { data, isPending, isError } = useMyDeals();

  /**
   * **`useMemo` avec `Date.now()` dans les dépendances serait un mensonge** : la
   * valeur changerait à chaque rendu et le mémo ne servirait à rien. L'instant
   * est donc capturé UNE fois par calcul de groupes — l'urgence d'une demande ne
   * se recalcule pas soixante fois par seconde, et l'écran est relu au focus.
   */
  const groupes = useMemo(() => {
    const maintenant = Date.now();
    return grouperLesDemandes((data ?? []).map(classable)).map((groupe) => ({
      ...groupe,
      demandes: groupe.demandes.map((demande) => ({
        demande,
        urgence: urgenceDeLaDemande(demande, maintenant),
      })),
    }));
  }, [data]);

  const titreDeSection = (section: SectionDesDemandes): string =>
    section === "aRepondre"
      ? t("myDeals.tabToAnswer")
      : section === "enCours"
        ? t("myDeals.tabOngoing")
        : t("myDeals.tabPast");

  return (
    <>
      {/* D190 — ce commentaire disait la bonne règle, et il était le SEUL endroit
          du dépôt à la dire : « le TITRE de la page vient du dictionnaire comme
          toutes les sections ». Neuf des dix sections ne l'appliquaient pas.
          Elle est désormais STRUCTURELLE — `SectionHeader` n'accepte plus de
          `title`, seulement une `SectionKey` — et le commentaire n'a plus rien
          à rappeler. Le sous-titre, lui, reste du contenu. */}
      <SectionHeader section="deals" subtitle={copy.deals.sub} />

      {isPending ? (
        <CardSection>
          <div className="h-20 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-900" />
        </CardSection>
      ) : isError ? (
        <CardSection>
          <p className="text-sm text-slate-600 dark:text-slate-400">{copy.deals.error}</p>
        </CardSection>
      ) : groupes.length === 0 ? (
        <CardSection>
          <div className="py-6 text-center">
            <Package size={22} className="mx-auto mb-3 text-slate-500 dark:text-slate-400" />
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              {copy.deals.emptyTitle}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {copy.deals.emptyBody}
            </p>
          </div>
        </CardSection>
      ) : (
        groupes.map(({ section, demandes }) => (
          <div key={section} className="mb-4">
            <h3 className="mb-1.5 px-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {titreDeSection(section)}
            </h3>
            {demandes.map(({ demande, urgence }) => (
              <Link
                key={demande.id}
                href={`/carrier/deals/${demande.id}`}
                className="mb-1.5 flex w-full items-center gap-3 rounded-lg bg-white px-4 py-3 text-left transition-colors hover:bg-slate-50 dark:bg-slate-950 dark:hover:bg-slate-900"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-corps font-medium text-slate-900 dark:text-white">
                    {demande.trip.originCity} → {demande.trip.destinationCity}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                    <span className="truncate">
                      {demande.shipper.firstName ?? ""} {demande.shipper.lastInitial}
                    </span>
                    <span aria-hidden>·</span>
                    <span>{demande.pricing.weightKg} kg</span>
                  </div>
                </div>
                {/**
                 * **L'urgence se dit en MOTS, pas seulement en couleur.** Un
                 * membre qui ne distingue pas deux teintes doit lire la même
                 * information — et le pictogramme porte son propre libellé.
                 */}
                {urgence === "bientot" ? (
                  <span className="inline-flex flex-shrink-0 items-center gap-1 rounded-full bg-orange-50 px-2 py-0.5 text-badge font-semibold text-orange-700 dark:bg-orange-500/15 dark:text-orange-300">
                    <AlertTriangle size={11} aria-hidden />
                    {t("myDeals.badgeSoon")}
                  </span>
                ) : urgence === "aujourdhui" ? (
                  <span className="inline-flex flex-shrink-0 items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-badge font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <Clock size={11} aria-hidden />
                    {t("myDeals.badgeToday")}
                  </span>
                ) : null}
                <ChevronRight size={16} className="flex-shrink-0 text-slate-500 dark:text-slate-400" />
              </Link>
            ))}
          </div>
        ))
      )}
    </>
  );
}
