"use client";

/**
 * BookingTrackingLinkCard.tsx — « Partage le suivi à {destinataire} » (D69 4A)
 * ============================================================================
 * L'Expéditeur demande le lien (POST /deals/:id/tracking-link, créé une fois) puis l'envoie
 * lui-même : WhatsApp vers le numéro qu'il a saisi, SMS natif, copie. Yamba n'envoie rien.
 */
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Copy, Link2, MessageCircle, MessageSquare } from "lucide-react";
import { useRouter } from "@/i18n/navigation";
import { track } from "@/lib/analytics";
import { issueTrackingLink, revokeTrackingLink } from "../booking-tracker.api";
import type { Booking } from "../booking-tracker.types";
import { CIBLE_TACTILE } from "@/lib/boutons/cible-tactile";
import { intlTagFor } from "@/lib/number-format";

export default function BookingTrackingLinkCard({
  booking,
  compact = false,
  sansCadre = false,
}: {
  booking: Booking;
  compact?: boolean;
  sansCadre?: boolean;
}) {
  const t = useTranslations("bookingTracker.trackingLink");
  const locale = useLocale();
  /**
   * D137 2A — le droit vient du serveur. Il est vrai dans les quatre vues qui
   * montent déjà cette carte : ce garde ne déplace aucun pixel, il supprime la
   * possibilité d'afficher un bouton dont le POST répondrait 409.
   */
  const partageAutorise = booking.canShareTracking ?? true;
  const [link, setLink] = useState<{ url: string; phone: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /**
   * D138 3A — la confirmation prend la forme de son appareil. Le téléphone
   * ouvre l'alerte native (D131 4A : le dépliement poussait les cartes pendant
   * que le pouce visait) ; ici, deux temps dans le bloc, parce que la raison
   * de D131 4A était le POUCE et qu'elle ne se transpose pas à une souris.
   * Une règle se rejoue avec son motif, pas avec sa conclusion.
   */
  const [confirmeLaCoupure, setConfirmeLaCoupure] = useState(false);
  const router = useRouter();
  const recipientFirstName = booking.recipient.firstName;
  const lienActifDepuis = booking.trackingLinkIssuedAt ?? null;

  async function ensureLink(): Promise<{ url: string; phone: string | null } | null> {
    if (link) return link;
    setBusy(true);
    setError(null);
    try {
      const r = await issueTrackingLink(booking.id);
      // D137 1A — l'hôte est celui que le SERVEUR nomme, jamais celui de l'onglet.
      const next = { url: r.url, phone: r.recipientPhoneE164 };
      setLink(next);
      return next;
    } catch {
      setError(t("failed"));
      return null;
    } finally {
      setBusy(false);
    }
  }
  const message = (url: string) => t("messageTemplate", { recipientFirstName, carrierFirstName: booking.carrier.firstName, url });

  async function share(channel: "whatsapp" | "sms" | "copy") {
    const l = await ensureLink();
    if (!l) return;
    void track("tracking_link_shared", { bookingId: booking.id, channel });
    const body = message(l.url);
    if (channel === "whatsapp") {
      const target = l.phone ? l.phone.replace(/[^\d]/g, "") : "";
      window.open(`https://wa.me/${target}?text=${encodeURIComponent(body)}`, "_blank");
    } else if (channel === "sms") {
      window.location.href = `sms:${l.phone ?? ""}?&body=${encodeURIComponent(body)}`;
    } else {
      try { await navigator.clipboard.writeText(body); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setError(t("failed")); }
    }
  }

  async function cut() {
    setBusy(true);
    setError(null);
    try {
      await revokeTrackingLink(booking.id);
      void track("tracking_link_revoked", { bookingId: booking.id });
      setConfirmeLaCoupure(false);
      setLink(null); // le lien en mémoire est mort : on ne le réaffiche pas
      router.refresh();
    } catch {
      setError(t("cutFailed"));
    } finally {
      setBusy(false);
    }
  }

  const btn = "inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-corps font-semibold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:hover:bg-slate-800";
  /**
   * D135 2A — `sansCadre` : le bloc vit DANS celui du partage du code quand il
   * y a un code (état « pris en charge »), et seul quand il n'y en a pas encore
   * (état « accepté »). Deux contextes réels, donc une variante assumée — pas
   * une prop de confort (D105).
   */
  const Cadre = sansCadre ? "div" : "section";
  if (!partageAutorise) return null;
  return (
    <Cadre className={sansCadre ? "" : `rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950 sm:rounded-2xl ${compact ? "p-4" : "p-5"}`}>
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white"><Link2 size={15} className="text-teal-700" />{t("title", { recipientFirstName })}</div>
      <p className="mt-1 text-corps text-slate-500 dark:text-slate-400">{t("subtitle", { recipientFirstName })}</p>{/* ANO-WEB-54 : sans la variable, next-intl rendait la clé brute */}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => share("whatsapp")} className={btn}><MessageCircle size={13} />{t("whatsapp")}</button>
        <button type="button" disabled={busy} onClick={() => share("sms")} className={btn}><MessageSquare size={13} />{t("sms")}</button>
        <button type="button" disabled={busy} onClick={() => share("copy")} className={btn}>{copied ? <Check size={13} /> : <Copy size={13} />}{copied ? t("copied") : t("copy")}</button>
      </div>
      {link && <p className="mt-2 break-all text-xs text-slate-500">{link.url}</p>}
      {/* D138 2A — on ne propose de couper que s'il y a quelque chose à couper,
          et la phrase n'affirme que le vrai : le serveur sait qu'un lien a été
          CRÉÉ, pas que l'Expéditeur l'a envoyé. */}
      {lienActifDepuis && (
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span>{t("active", { date: formatDay(lienActifDepuis, locale) })}</span>
          {confirmeLaCoupure ? (
            <>
              <span className="text-slate-700 dark:text-slate-300">{t("cutConfirm", { recipientFirstName })}</span>
              <button type="button" disabled={busy} onClick={cut} className={`${CIBLE_TACTILE} font-semibold text-red-600 underline underline-offset-2 disabled:opacity-60`}>
                {t("cut")}
              </button>
              <button type="button" disabled={busy} onClick={() => setConfirmeLaCoupure(false)} className={`${CIBLE_TACTILE} underline underline-offset-2`}>
                {t("cutCancel")}
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirmeLaCoupure(true)} className={`${CIBLE_TACTILE} underline underline-offset-2 hover:text-slate-700 dark:hover:text-slate-200`}>
              {t("cut")}
            </button>
          )}
        </div>
      )}
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </Cadre>
  );
}

/** Le jour, dans la langue du lecteur (D108 : un nombre affiché s'écrit dans la langue de celui qui le lit). */
function formatDay(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(intlTagFor(locale), { day: "numeric", month: "long" }).format(new Date(iso));
}
