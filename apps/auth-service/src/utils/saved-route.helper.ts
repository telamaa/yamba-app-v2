/**
 * Helpers pour les SavedRoute.
 *
 * **D216 — `DEFAULT_TTL_MONTHS` A DISPARU, et c'était la SECONDE constante.**
 *
 * `@packages/alertes/cycle-de-vie` porte `PROLONGATION_EN_MOIS` depuis D198 —
 * dont le commentaire avoue être « **recopiée** de `DEFAULT_TTL_MONTHS` ».
 * Deux constantes pour un nombre, et la partagée le savait.
 *
 * Pire : `echeanceApresProlongation`, écrite tout en UTC **pour cet endroit**,
 * n'avait **aucun appelant de production** — seulement sa propre fiche.
 * *Une source de vérité qu'on n'importe pas est un commentaire* (D110).
 */

import { echeanceApresProlongation } from "@packages/alertes/cycle-de-vie";

/**
 * Normalise un nom de ville pour comparaison case-insensitive.
 * "Paris " → "paris"
 * "Saint-Étienne" → "saint-étienne"
 */
export function normalizeCity(city: string): string {
  return city.trim().toLowerCase();
}

/**
 * Calcule la date d'expiration d'une SavedRoute.
 *
 * Règles :
 *   - Si latestDate fournie → expiresAt = latestDate + 1 jour (00:00 UTC le jour suivant)
 *   - Sinon → expiresAt = now() + la durée réglée
 *
 * **D216 — TOUT EN UTC.** La première branche MÉLANGEAIT `setDate`/`getDate`
 * (heure locale) et `setUTCHours` — le mélange exact que
 * `@packages/alertes/cycle-de-vie` interdit en toutes lettres : *« les
 * mélanger coûte un jour deux fois par an »*. La seconde ajoutait six mois en
 * heure locale ; elle délègue désormais à la règle partagée.
 */
export function computeExpiresAt(
  latestDate: Date | null | undefined,
  /** Réglable par `alerts.extensionMonths` ; la constante partagée est le défaut. */
  ttlEnMois?: number
): Date {
  if (latestDate) {
    const expiresAt = new Date(latestDate);
    expiresAt.setUTCDate(expiresAt.getUTCDate() + 1);
    expiresAt.setUTCHours(0, 0, 0, 0);
    return expiresAt;
  }

  return echeanceApresProlongation(new Date(), ttlEnMois);
}

/**
 * Calcule l'extension d'une SavedRoute lors d'un `/extend`.
 *
 * Ajoute la durée réglée à partir de MAINTENANT, peu importe `latestDate` —
 * c'est la règle de D198, et elle vit désormais au seul endroit qui l'écrit.
 */
export function computeExtendedExpiresAt(prolongationEnMois?: number): Date {
  return echeanceApresProlongation(new Date(), prolongationEnMois);
}

/**
 * Validation du payload de création/update.
 * Retourne un objet d'erreurs (vide si tout OK).
 */
export function validateSavedRoutePayload(input: {
  originCity?: string;
  originCountry?: string;
  originCountryCode?: string;
  destinationCity?: string;
  destinationCountry?: string;
  destinationCountryCode?: string;
  earliestDate?: string | null;
  latestDate?: string | null;
}): string | null {
  if (!input.originCity?.trim()) return "Origin city is required.";
  if (!input.originCountry?.trim()) return "Origin country is required.";
  if (!input.originCountryCode?.trim()) return "Origin country code is required.";
  if (input.originCountryCode.length !== 2) {
    return "Origin country code must be ISO 2 letters.";
  }

  if (!input.destinationCity?.trim()) return "Destination city is required.";
  if (!input.destinationCountry?.trim()) return "Destination country is required.";
  if (!input.destinationCountryCode?.trim()) {
    return "Destination country code is required.";
  }
  if (input.destinationCountryCode.length !== 2) {
    return "Destination country code must be ISO 2 letters.";
  }

  // Validation : origin et destination doivent être différentes
  if (
    normalizeCity(input.originCity) === normalizeCity(input.destinationCity) &&
    input.originCountryCode.toUpperCase() ===
    input.destinationCountryCode.toUpperCase()
  ) {
    return "Origin and destination must be different.";
  }

  // Validation des dates
  if (input.earliestDate && input.latestDate) {
    const earliest = new Date(input.earliestDate);
    const latest = new Date(input.latestDate);
    if (earliest > latest) {
      return "Earliest date must be before latest date.";
    }
  }

  // Validation : earliestDate ne doit pas être dans le passé (> 24h)
  if (input.earliestDate) {
    const earliest = new Date(input.earliestDate);
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    if (earliest < oneDayAgo) {
      return "Earliest date cannot be in the past.";
    }
  }

  return null;
}
