import { type ChoixDePeriode, fenetreDuChoix } from "@packages/alertes/periode";
import { estExpiree, expireBientot } from "@packages/alertes/cycle-de-vie";

import type { SavedRoute, DateRangePreset } from "./saved-route.types";
import { intlTagFor } from "@/lib/number-format";

/**
 * Formate l'intitulé d'une route : "Paris → Brazzaville"
 */
export function formatRouteLabel(savedRoute: SavedRoute): string {
  return `${savedRoute.originCity} → ${savedRoute.destinationCity}`;
}

/**
 * Formate l'intervalle de dates d'une alerte.
 * Si pas de dates → "Sans limite de date"
 * Si juste earliestDate → "À partir du 1 juin 2026"
 * Si juste latestDate → "Jusqu'au 31 août 2026"
 * Si les deux → "Du 1 juin au 31 août 2026"
 */
export function formatDateRange(
  earliestDate: string | null,
  latestDate: string | null,
  locale: "fr" | "en"
): string {
  if (!earliestDate && !latestDate) {
    return locale === "fr" ? "Sans limite de date" : "No date limit";
  }

  const formatShort = (iso: string) =>
    new Date(iso).toLocaleDateString(intlTagFor(locale), {
      day: "numeric",
      month: "long",
      year: "numeric",
    });

  if (earliestDate && latestDate) {
    return locale === "fr"
      ? `Du ${formatShort(earliestDate)} au ${formatShort(latestDate)}`
      : `From ${formatShort(earliestDate)} to ${formatShort(latestDate)}`;
  }
  if (earliestDate) {
    return locale === "fr"
      ? `À partir du ${formatShort(earliestDate)}`
      : `From ${formatShort(earliestDate)}`;
  }
  return locale === "fr"
    ? `Jusqu'au ${formatShort(latestDate!)}`
    : `Until ${formatShort(latestDate!)}`;
}

/**
 * Indique si une alerte est expirée.
 *
 * **D198 — la règle est partagée avec le SERVEUR**, qui l'applique désormais
 * pour de bon : la requête d'appariement cesse à l'échéance et un cron éteint
 * les échues. Avant, cette fonction décidait seule d'un mot — « Expirée » —
 * pendant que l'alerte continuait d'envoyer des e-mails. *Un écran qui dit le
 * contraire du serveur ne se corrige pas dans l'écran.*
 *
 * La copie locale lisait `new Date(…) < new Date()` : sur une date illisible,
 * toute comparaison est fausse, donc une alerte au `expiresAt` corrompu
 * passait pour vivante — ce que la règle partagée assume maintenant
 * explicitement, et pour une raison écrite (on ne coupe pas sur une donnée
 * qu'on n'a pas su lire).
 */
export function isExpired(savedRoute: SavedRoute): boolean {
  return estExpiree(savedRoute, new Date());
}

/**
 * Indique si une alerte expire dans les N jours.
 *
 * **D198 — et elle n'inclut plus les DÉJÀ expirées.** L'ancienne version
 * répondait `true` pour une alerte morte depuis six mois (`expiresAt` d'hier
 * est bien « avant maintenant + 7 jours »), ce qui n'était pas faux mais ne
 * voulait rien dire : « expire bientôt » et « a expiré » sont deux états, et
 * le site les affichait déjà séparément (`!expired && expiresWithinDays(…)`).
 * La séparation vit maintenant dans la règle, pas dans l'appelant.
 */
export function expiresWithinDays(savedRoute: SavedRoute, days: number): boolean {
  return expireBientot(savedRoute, new Date(), days);
}

/**
 * Formate "Expire dans X jours / mois".
 */
export function formatExpiresIn(
  expiresAt: string,
  locale: "fr" | "en"
): string {
  const now = new Date();
  const exp = new Date(expiresAt);

  // A224 lot 3 — une date illisible rendait « Expire dans NaN mois ».
  // `NaN < 0` est FAUX, donc la garde « Expirée » juste en dessous était
  // franchie, puis `NaN <= 7` et `NaN <= 60` le sont aussi — toute
  // comparaison avec NaN est fausse, et le flot tombait dans le dernier cas
  // sans qu'aucune condition ne l'ait choisi. Le silence vaut mieux qu'un
  // texte faux sur une alerte : c'est déjà ce que fait `formatMemberSince`
  // (`public-trip.helpers.ts`) face à la même entrée.
  if (Number.isNaN(exp.getTime())) return "";

  const diffMs = exp.getTime() - now.getTime();

  if (diffMs < 0) {
    return locale === "fr" ? "Expirée" : "Expired";
  }

  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 7) {
    return locale === "fr"
      ? `Expire dans ${diffDays} jour${diffDays > 1 ? "s" : ""}`
      : `Expires in ${diffDays} day${diffDays > 1 ? "s" : ""}`;
  }
  if (diffDays <= 60) {
    return locale === "fr"
      ? `Expire dans ${diffDays} jours`
      : `Expires in ${diffDays} days`;
  }
  const diffMonths = Math.floor(diffDays / 30);
  return locale === "fr"
    ? `Expire dans ${diffMonths} mois`
    : `Expires in ${diffMonths} months`;
}

/**
 * Le nom du site pour chacun des quatre choix de la règle partagée.
 *
 * **D197 — c'est une PROJECTION, et elle reste ici.** La règle (quelle fenêtre
 * un choix produit) est partagée avec le téléphone dans
 * `@packages/alertes/periode` ; les mots `"3months"` / `"unlimited"` sont, eux,
 * le vocabulaire de ce front et de ses composants depuis sa première version.
 * *On partage la RÈGLE, pas la projection* (D180) — et renommer un type public
 * du site pour le plaisir de la symétrie aurait touché le modal, ses boutons et
 * sa fiche sans rien corriger.
 *
 * La table est exhaustive par construction (`Record<DateRangePreset, …>`) :
 * ajouter un cinquième preset au site sans lui donner son choix partagé ne
 * compile pas.
 */
const CHOIX_PARTAGE: Record<DateRangePreset, ChoixDePeriode> = {
  "3months": "3mois",
  "6months": "6mois",
  unlimited: "illimitee",
  custom: "personnalisee",
};

/**
 * Applique un preset de période et retourne (earliestDate, latestDate).
 *
 * **D197 — le calcul n'est plus ici, il est PARTAGÉ.** Cette fonction
 * contenait, mot pour mot, la règle que le téléphone allait recopier en ouvrant
 * le même parcours : demain à minuit UTC, plus trois ou six mois. *Une source
 * de vérité que l'on n'importe pas est un commentaire* (D110) — donc le site
 * l'importe, et ce qu'il garde est la traduction de ses propres noms.
 */
export function applyDateRangePreset(
  preset: DateRangePreset
): { earliestDate: string | null; latestDate: string | null } {
  const fenetre = fenetreDuChoix(CHOIX_PARTAGE[preset]);
  return { earliestDate: fenetre.debut, latestDate: fenetre.fin };
}

/**
 * Détecte le preset utilisé à partir de earliestDate + latestDate.
 * Utile pour pré-sélectionner le preset à l'ouverture d'un edit modal.
 */
export function detectPreset(
  earliestDate: string | null,
  latestDate: string | null
): DateRangePreset {
  if (!earliestDate && !latestDate) return "unlimited";
  if (!earliestDate || !latestDate) return "custom";

  const earliest = new Date(earliestDate);
  const latest = new Date(latestDate);
  const diffMs = latest.getTime() - earliest.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

  // Tolérance de quelques jours pour matcher les presets
  if (diffDays >= 80 && diffDays <= 100) return "3months";
  if (diffDays >= 170 && diffDays <= 195) return "6months";
  return "custom";
}
