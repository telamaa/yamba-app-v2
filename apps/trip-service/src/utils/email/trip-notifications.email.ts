import type { Trip } from "@prisma/client";
import { platformSettings } from "@packages/libs/settings/default";
import { sendEmail } from "./send-email";

const APP_URL = process.env.USER_APP_URL ?? "http://localhost:3000";
import { resolveLocale } from "@packages/api-contracts";

// D44 — la locale vient du DESTINATAIRE (User.preferredLocale), repli fr.

// ───────────────────────────────────────────────────────
// Constantes i18n légères pour les emails
// ───────────────────────────────────────────────────────

const TRANSPORT_LABELS_FR: Record<string, string> = {
  AIRPLANE: "Avion",
  TRAIN: "Train",
  CAR: "Voiture",
  BUS: "Bus",
  BOAT: "Bateau",
};

const TRANSPORT_LABELS_EN: Record<string, string> = {
  AIRPLANE: "Plane",
  TRAIN: "Train",
  CAR: "Car",
  BUS: "Bus",
  BOAT: "Boat",
};

const TRANSPORT_EMOJIS: Record<string, string> = {
  AIRPLANE: "✈️",
  TRAIN: "🚆",
  CAR: "🚗",
  BUS: "🚌",
  BOAT: "🚢",
};

// ───────────────────────────────────────────────────────
// Types
// ───────────────────────────────────────────────────────

export type TripPublishedEmailPayload = {
  recipient: {
    userId: string;
    email: string;
    firstName: string;
    /** D44 — User.preferredLocale du destinataire (résolue par resolveLocale). */
    preferredLocale?: string | null;
    // Pourquoi cette personne reçoit cet email
    followsTripper: boolean;
    matchingSavedRoute: {
      id: string;
      matchScore: number; // 100 = exact, 70 = nearby
      originCity: string;
      destinationCity: string;
    } | null;
  };
  tripper: {
    id: string;
    firstName: string;
    lastName: string;
    publicSlug: string | null;
  };
  trip: Trip;
};

// ───────────────────────────────────────────────────────
// Helpers formatage
// ───────────────────────────────────────────────────────

function formatDate(date: Date | null, locale: "fr" | "en"): string {
  if (!date) return "";
  const d = new Date(date);
  return d.toLocaleDateString(locale === "fr" ? "fr-FR" : "en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatPrice(
  cents: number | null,
  currency: string | null,
  locale: "fr" | "en"
): string {
  if (cents == null || !currency) return "";
  const amount = cents / 100;
  try {
    return new Intl.NumberFormat(locale === "fr" ? "fr-FR" : "en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${amount} ${currency}`;
  }
}

function getTransportLabel(mode: string | null, locale: "fr" | "en"): string {
  if (!mode) return "";
  const dict = locale === "fr" ? TRANSPORT_LABELS_FR : TRANSPORT_LABELS_EN;
  return dict[mode] ?? "";
}

function getTransportEmoji(mode: string | null): string {
  if (!mode) return "📦";
  return TRANSPORT_EMOJIS[mode] ?? "📦";
}

// ───────────────────────────────────────────────────────
// Email principal : trip publié (follow / saved route / both)
// ───────────────────────────────────────────────────────

export async function sendTripPublishedEmail(
  payload: TripPublishedEmailPayload
): Promise<void> {
  const { recipient, tripper, trip } = payload;
  const locale = resolveLocale(recipient.preferredLocale);
  const firstInitial = tripper.firstName.charAt(0).toUpperCase();
  const lastInitial = tripper.lastName.charAt(0).toUpperCase();
  const initials = `${firstInitial}${lastInitial}`;

  // Sujet adapté au contexte
  let subject: string;
  if (recipient.followsTripper && recipient.matchingSavedRoute) {
    subject =
      locale === "fr"
        ? `${tripper.firstName} ${lastInitial}. a publié un trajet ${trip.originCity} → ${trip.destinationCity}`
        : `${tripper.firstName} ${lastInitial}. published a trip ${trip.originCity} → ${trip.destinationCity}`;
  } else if (recipient.followsTripper) {
    subject =
      locale === "fr"
        ? `${tripper.firstName} ${lastInitial}. vient de publier un nouveau trajet`
        : `${tripper.firstName} ${lastInitial}. just published a new trip`;
  } else {
    subject =
      locale === "fr"
        ? `Nouveau trajet ${trip.originCity} → ${trip.destinationCity}`
        : `New trip ${trip.originCity} → ${trip.destinationCity}`;
  }

  const data = {
    locale,
    subject,
    recipient: {
      firstName: recipient.firstName,
      followsTripper: recipient.followsTripper,
      matchingSavedRoute: recipient.matchingSavedRoute,
    },
    tripper: {
      firstName: tripper.firstName,
      lastInitial,
    },
    initials,
    trip,
    formattedDepartureDate: formatDate(trip.departureAt, locale),
    formattedPrice: formatPrice(trip.minPriceCents, trip.currencyCode, locale),
    transportLabel: getTransportLabel(trip.transportMode, locale),
    transportEmoji: getTransportEmoji(trip.transportMode),
    tripUrl: `${APP_URL}/${locale}/trips/${trip.id}`,
    tripperUrl: tripper.publicSlug
      ? `${APP_URL}/${locale}/u/${tripper.publicSlug}`
      : null,
    manageAlertsUrl: `${APP_URL}/${locale}/dashboard/saved-routes`,
  };

  await sendEmail(
    recipient.email,
    subject,
    "trip-notifications/trip-published",
    data
  );
}

// ─────────────────────────────────────────────────────────
// Helpers pour les emails de cycle de vie des SavedRoute
// (utilisés en Phase 7 par le cron d'expiration)
// ─────────────────────────────────────────────────────────

export async function sendSavedRouteExpiryWarningEmail(payload: {
  /** D44 — User.preferredLocale du destinataire. */
  preferredLocale?: string | null;
  recipient: { email: string; firstName: string };
  savedRoute: { id: string; originCity: string; destinationCity: string };
}): Promise<void> {
  const reglages = await platformSettings().get();
  const locale = resolveLocale(payload.preferredLocale);
  const subject =
    locale === "fr"
      ? `Votre alerte ${payload.savedRoute.originCity} → ${payload.savedRoute.destinationCity} expire bientôt`
      : `Your alert ${payload.savedRoute.originCity} → ${payload.savedRoute.destinationCity} expires soon`;

  await sendEmail(
    payload.recipient.email,
    subject,
    "trip-notifications/saved-route-expiry-warning",
    {
      locale,
      subject,
      recipient: payload.recipient,
      savedRoute: payload.savedRoute,
      /**
       * **D215 — LES DEUX NOMBRES VIENNENT DE LA SOURCE PARTAGÉE.**
       *
       * Le gabarit écrivait « expirera dans **7 jours** » et « prolonger de
       * **6 mois** », les deux langues en dur, dans un ternaire au milieu du
       * HTML. Le téléphone, lui, interpolait déjà `PROLONGATION_EN_MOIS` :
       * changer la constante aurait fait dire deux choses différentes à deux
       * surfaces, le même jour, pour la même alerte.
       *
       * **Ces phrases ne passent par AUCUN dictionnaire** : ni le contrôle
       * i18n de la CI ni le miroir FR/EN ne les voient. C'est l'angle mort que
       * D83 a nommé pour les clés calculées, transposé aux chaînes écrites
       * dans un gabarit.
       */
      /**
       * **D216 — DU RÉGLAGE, plus de la constante.** D215 avait branché ces
       * deux nombres sur `@packages/alertes/cycle-de-vie` ; ils viennent
       * maintenant de `platformSettings`, dont les constantes restent le
       * défaut. *On rend une valeur correcte, puis partagée, puis réglable* —
       * dans cet ordre, et chaque étape a été un lot.
       */
      preavisEnJours: reglages["savedroutes.expiryNoticeDays"],
      prolongationEnMois: reglages["savedroutes.extensionMonths"],
      /**
       * **D214 — LE PARAMÈTRE EST REVENU, ET CETTE FOIS IL A UN LECTEUR.**
       *
       * D198 l'avait RETIRÉ, et elle avait raison : *« il était écrit, aucun
       * front ne le lisait […] le livrer vivant avec un paramètre décoratif en
       * aurait fait un mensonge de plus »*. Ce lot paie la dette par le bon
       * bout — **le front d'abord** : `SavedRoutesList` lit `?extend=<id>`,
       * amène la carte sous l'œil et la souligne trois secondes.
       *
       * *Un paramètre d'URL ne se livre pas avant son lecteur.*
       *
       * Il DÉSIGNE et ne prolonge pas : un lien d'e-mail qui agit sans
       * confirmation est une action déclenchée par un clic qu'on n'a pas
       * forcément voulu, et la carte porte déjà son bouton.
       *
       * **Et les deux liens cessent d'être le même.** `manageAlertsUrl` garde
       * la liste nue, qui est bien ce qu'il promet — *deux libellés qui mènent
       * au même endroit ne sont pas deux portes, c'est une porte et un
       * doublon.*
       *
       * **Dette nommée** : ce lien ouvre le SITE. Réveiller l'application
       * demanderait un lien universel (`apple-app-site-association`,
       * `assetlinks.json`, un domaine servi en HTTPS) — une infrastructure que
       * le dépôt n'a pas, pas une ligne d'URL.
       */
      extendUrl: `${APP_URL}/${locale}/dashboard/saved-routes?extend=${encodeURIComponent(
        payload.savedRoute.id
      )}`,
      manageAlertsUrl: `${APP_URL}/${locale}/dashboard/saved-routes`,
    }
  );
}

export async function sendSavedRouteExpiredEmail(payload: {
  /** D44 — User.preferredLocale du destinataire. */
  preferredLocale?: string | null;
  recipient: { email: string; firstName: string };
  savedRoute: { originCity: string; destinationCity: string };
}): Promise<void> {
  const locale = resolveLocale(payload.preferredLocale);
  const subject =
    locale === "fr"
      ? `Votre alerte ${payload.savedRoute.originCity} → ${payload.savedRoute.destinationCity} a expiré`
      : `Your alert ${payload.savedRoute.originCity} → ${payload.savedRoute.destinationCity} has expired`;

  await sendEmail(
    payload.recipient.email,
    subject,
    "trip-notifications/saved-route-expired",
    {
      locale,
      subject,
      recipient: payload.recipient,
      savedRoute: payload.savedRoute,
      createAlertUrl: `${APP_URL}/${locale}/dashboard/saved-routes`,
    }
  );
}
