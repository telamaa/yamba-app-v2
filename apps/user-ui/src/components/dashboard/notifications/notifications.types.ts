import { formatMoneyFromCents } from "@/lib/pricing-example";
import { intlTagFor } from "@/lib/number-format";
/**
 * notifications.types.ts — DTO + présentation de la boîte (PR5, Lot 3)
 * =====================================================================
 * Le backend (notification-service, PR4bis) renvoie NotificationView :
 * { id, type (event key), bookingId, payload (payload d'événement A15),
 *   readAt, createdAt }. Ici : le type front, la table de présentation
 * (icône/tone par event key — en DATA, moule du preview) et les helpers
 * d'affichage. Les textes vivent en i18n (namespace "notifications",
 * clés = event key avec "_" : booking.requested → booking_requested).
 */
import {
  BadgeCheck,
  KeyRound,
  Mail,
  PackageCheck,
  PartyPopper,
  Plane,
  Star,
  Wallet,
  MessageSquare,
  CalendarClock,
  Phone,
  type LucideIcon,
  Scale,
} from "lucide-react";

export type NotificationListItem = {
  id: string;
  /** Event key du contrat (ex. "booking.requested"). */
  type: string;
  bookingId: string | null;
  /** Payload d'événement (A15) — accès défensif via les helpers. */
  payload: Record<string, unknown>;
  /** Prénom de l'autre partie (A91) — null si compte effacé / notification système. */
  counterpartFirstName?: string | null;
  readAt: string | null;
  createdAt: string;
};

export type NotificationRole = "SHIPPER" | "CARRIER";

/** Le rôle du lecteur dans le deal de la notification (A44). */
export function readerRole(payload: Record<string, unknown>, userId: string | undefined): NotificationRole {
  return userId && payload.carrierId === userId ? "CARRIER" : "SHIPPER";
}

type Translate = (key: string, values?: Record<string, string | number | Date>) => string;

/**
 * A91 (décision 2A) — titre et ligne PAR événement et PAR rôle, avec prénom,
 * corridor et détail utile (jalon, montant, dossier, date). Les clés vivent
 * dans `notifications.copy.<event>.<ROLE>` ; un jalon a sa propre entrée par
 * étape. Tout vient de la charge utile servie — rien n'est recalculé.
 */
export function buildNotificationCopy(
  item: NotificationListItem,
  role: NotificationRole,
  t: Translate,
  locale: string
): { title: string; line: string } {
  const p = item.payload;
  const name = item.counterpartFirstName ?? t("unknownName");
  const route = getCorridorLabel(p) ?? "";
  const weight = getWeightKg(p);
  const fmtMoney = (cents: unknown, currency: unknown) =>
    typeof cents === "number"
      ? formatMoneyFromCents(cents, intlTagFor(locale), typeof currency === "string" ? currency : undefined)
      : "";
  const fmtDate = (iso: unknown) =>
    typeof iso === "string" ? new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-US", { day: "numeric", month: "long" }).format(new Date(iso)) : "";
  const values = {
    name,
    route,
    weight: weight !== undefined ? `${weight} kg` : "",
    amount: fmtMoney(p.amountCents, p.currencyCode),
    net: fmtMoney(p.transportCents, p.currencyCode),
    ticket: typeof p.ticketNumber === "string" ? p.ticketNumber : "",
    date: fmtDate(p.payoutDueAt),
    preview: typeof p.preview === "string" ? p.preview : "",
  };
  const key = item.type.replace(/\./g, "_");
  if (item.type === "booking.tracking_event" && typeof p.step === "string") {
    return { title: t(`copy.${key}.${role}.${p.step}.title`, values), line: t(`copy.${key}.${role}.${p.step}.line`, values) };
  }
  if (item.type === "booking.payout_sent" && p.reason === "LATE_CANCELLATION") {
    return { title: t(`copy.${key}.${role}.lateTitle`, values), line: t(`copy.${key}.${role}.line`, values) };
  }
  /**
   * ⚠️ **D340 — UN FIL DIRECT N'A PAS DE RÔLE, ET L'INTERFACE NE LUI EN INVENTE PAS.**
   *
   * Toutes les clés ci-dessus sont par RÔLE (`copy.<event>.<SHIPPER|CARRIER>.*`), parce qu'un
   * deal a deux côtés nommés. Un fil direct a **deux personnes**. `readerRole` retomberait
   * mécaniquement sur `"SHIPPER"` (son payload n'a pas de `carrierId`), et le texte s'afficherait
   * — **ce qui est précisément le piège** : une entrée dupliquée sous deux rôles pour un objet
   * qui n'en a aucun apprendrait au prochain lecteur qu'un fil direct EST un deal.
   *
   * *Deux significations sous un même nom, jamais* (D185) : les clés du fil direct vivent donc
   * sans rôle, et c'est le GENRE de l'agrégat qui choisit la branche.
   */
  if (item.type.startsWith("direct_thread.")) {
    return { title: t(`copy.${key}.title`, values), line: t(`copy.${key}.line`, values) };
  }
  return { title: t(`copy.${key}.${role}.title`, values), line: t(`copy.${key}.${role}.line`, values) };
}

export type NotificationTone = "amber" | "emerald" | "teal" | "red" | "slate";

export type NotificationPresentation = {
  icon: LucideIcon;
  tone: NotificationTone;
  /** Clé i18n (event key, points remplacés par des underscores). */
  i18nKey: string;
};

const PRESENTATION: Record<string, Omit<NotificationPresentation, "i18nKey">> = {
  // D119 bis — QUATRE types tombaient dans le repli « Notification » faute
  // d'une ligne ici. Trois sont les rendez-vous et le numéro que D118 vient
  // de rendre quotidiens ; le quatrième, `dispute_carrier_responded`, avait
  // ses PHRASES écrites et pas sa ligne de présentation — écrit, puis
  // oublié à mi-chemin. Une union fermée se couvre en entier, et la
  // couverture se COMPTE (fiche `boite.spec.ts`, leçon ANO-API-16).
  "booking.dispute_carrier_responded": { icon: Scale, tone: "amber" },
  "conversation.meetup_proposed": { icon: CalendarClock, tone: "amber" },
  "conversation.meetup_accepted": { icon: CalendarClock, tone: "emerald" },
  "conversation.phone_revealed": { icon: Phone, tone: "teal" },
  "booking.requested": { icon: Mail, tone: "amber" },
  "booking.accepted": { icon: BadgeCheck, tone: "emerald" },
  "booking.declined": { icon: Mail, tone: "slate" },
  "booking.expired": { icon: Mail, tone: "slate" },
  "booking.cancelled": { icon: Mail, tone: "slate" },
  "booking.picked_up": { icon: KeyRound, tone: "amber" },
  "booking.pickup_refused": { icon: Mail, tone: "red" },
  "booking.tracking_event": { icon: Plane, tone: "teal" },
  "booking.delivered": { icon: PackageCheck, tone: "emerald" },
  "booking.completed": { icon: PartyPopper, tone: "emerald" },
  "booking.payout_sent": { icon: Wallet, tone: "emerald" },
  "booking.disputed": { icon: BadgeCheck, tone: "red" },
  "booking.verification_reminder": { icon: Star, tone: "amber" },
  "carrier.payout_failed": { icon: Wallet, tone: "red" }, // A87 : virement bancaire refusé
  "booking.rating_reminder": { icon: Star, tone: "amber" },
  "booking.rating_revealed": { icon: PartyPopper, tone: "emerald" },
  // ANO-WEB-06 (recette WEB-E2E-3) : un message reçu s'affichait « Notification », sans titre ni extrait.
  "conversation.message_posted": { icon: MessageSquare, tone: "teal" },
  // ANO-WEB-75 (recette 5.21) : quatre événements avaient leur texte (`copy.*`) mais pas d'entrée ici —
  // « Décision rendue », « Code de livraison renouvelé », « Remboursement émis », « Paiement autorisé »
  // s'affichaient « Notification » sans titre. La table de présentation est la porte du texte : les deux
  // listes doivent rester alignées.
  "booking.dispute_resolved": { icon: Scale, tone: "teal" },
  "booking.code_regenerated": { icon: KeyRound, tone: "amber" },
  "booking.refund_issued": { icon: Wallet, tone: "emerald" },
  "booking.payment_authorized": { icon: BadgeCheck, tone: "teal" },
  // D340 — le message d'un fil DIRECT. **Même icône et même ton que le message d'un deal** : ce
  // n'est pas un oubli de différenciation, c'est la même chose du point de vue du lecteur — on
  // lui a écrit. *Une pastille de plus est une chose de plus à apprendre* (R56.4), et ce qui
  // distingue les deux est dans le TEXTE, pas dans une décoration.
  "direct_thread.message_posted": { icon: MessageSquare, tone: "teal" },
};

/** Fallback : un event key inconnu (18e événement futur) s'affiche
 *  neutre plutôt que de casser la liste. */
const FALLBACK: Omit<NotificationPresentation, "i18nKey"> = {
  icon: Mail,
  tone: "slate",
};

export function getNotificationPresentation(
  type: string
): NotificationPresentation {
  const base = PRESENTATION[type] ?? FALLBACK;
  return { ...base, i18nKey: type.replace(/\./g, "_") };
}

/* ── Accès défensif au payload (Record<string, unknown>) ─────── */

function str(value: unknown): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

/** "Paris → Brazzaville" — depuis payload.corridor, sinon undefined. */
export function getCorridorLabel(
  payload: Record<string, unknown>
): string | undefined {
  const corridor = payload.corridor as Record<string, unknown> | undefined;
  if (!corridor) return undefined;
  const origin = str(corridor.originCity);
  const destination = str(corridor.destinationCity);
  return origin && destination ? origin + " → " + destination : undefined;
}

export function getWeightKg(
  payload: Record<string, unknown>
): number | undefined {
  const weight = payload.weightKg;
  return typeof weight === "number" ? weight : undefined;
}

/* ── Temps relatif ("il y a 2 h" / "2 h ago") ────────────────── */

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

export function formatWhen(
  createdAtIso: string,
  nowMs: number,
  locale: string
): string {
  const diff = Math.max(0, nowMs - new Date(createdAtIso).getTime());
  const days = Math.floor(diff / DAY_MS);
  const hours = Math.floor((diff % DAY_MS) / HOUR_MS);
  const minutes = Math.floor((diff % HOUR_MS) / 60_000);
  const fr = locale === "fr";
  if (days > 0) return fr ? `il y a ${days} j` : `${days} d ago`;
  if (hours > 0) return fr ? `il y a ${hours} h` : `${hours} h ago`;
  return fr ? `il y a ${minutes} min` : `${minutes} min ago`;
}

/** Un type est "connu" s'il a une entrée de présentation dédiée —
 *  sinon la section affiche le titre fallback (18e événement futur). */
export function isKnownNotificationType(type: string): boolean {
  return type in PRESENTATION;
}
