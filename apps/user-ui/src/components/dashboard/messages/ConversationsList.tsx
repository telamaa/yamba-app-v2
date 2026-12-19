"use client";

/**
 * ConversationsList.tsx — mes fils, **les deux espèces** (chantier F D61, R56.3 D338 ⑤)
 * ====================================================================================
 * Un fil par deal, le plus actif en haut, avec le nombre de messages non lus et le prochain
 * rendez-vous s'il existe : ce qui compte pour se coordonner, visible sans ouvrir.
 *
 * ── R56.3 — POURQUOI UNE SEULE LISTE, ET NON DEUX EMPILÉES ──────────────────
 * Les fils directs auraient pu occuper leur propre bloc sous celui-ci. **Deux
 * listes, c'est deux langages visuels pour une seule boîte de réception** : on
 * chercherait un nom dans l'une puis dans l'autre, et le « plus récent en haut »
 * ne voudrait plus rien dire à l'échelle de l'écran.
 *
 * L'ordre vient donc d'un module PUR (`fusionnerLesFils`), parce que c'est la
 * seule partie qu'une fiche peut jouer — *une règle qu'on veut éprouver sort de
 * l'écran* (A224).
 *
 * ── CE QUI DISTINGUE LES DEUX RANGÉES, ET CE QUI NE LES DISTINGUE PAS ───────
 * La rangée d'un deal porte son corridor (`Paris → Brazzaville`) et son
 * rendez-vous ; celle d'un fil direct porte une mention discrète. **Ni couleur,
 * ni icône de genre** : la différence est dans ce qu'il y a À DIRE, pas dans une
 * décoration — *une pastille de plus est une chose de plus à apprendre.*
 */
import { useLocale, useTranslations } from "next-intl";
import { CalendarClock, MessageSquare } from "lucide-react";
import type { ConversationSummary } from "./messaging.types";
import type { DirectThreadSummary } from "./direct.types";
import type { FilSelectionne, RangeeDeFil } from "@/lib/messagerie/selection-de-fil";
import { clefDeSelection } from "@/lib/messagerie/selection-de-fil";

import { intlTagFor } from "@/lib/number-format";
function relative(iso: string, locale: string): string {
  const diffMin = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (diffMin < 1) return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(0, "minute");
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (diffMin < 60) return rtf.format(-diffMin, "minute");
  const diffH = Math.round(diffMin / 60);
  if (diffH < 24) return rtf.format(-diffH, "hour");
  return rtf.format(-Math.round(diffH / 24), "day");
}

const PASTILLE =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-corps font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200";

export default function ConversationsList({
  rangees,
  deals,
  directs,
  selection,
  onSelectAction,
}: {
  /** L'ordre, calculé par le module pur : les deux sources entrelacées. */
  rangees: RangeeDeFil[];
  deals: ConversationSummary[];
  directs: DirectThreadSummary[];
  selection: FilSelectionne | null;
  onSelectAction: (selection: FilSelectionne) => void;
}) {
  const t = useTranslations("messaging");
  const locale = useLocale();

  if (rangees.length === 0) {
    return (
      <div className="p-6 text-center">
        <MessageSquare size={22} className="mx-auto text-slate-600 dark:text-slate-300" />
        <p className="mt-2 text-corps font-semibold text-slate-700 dark:text-slate-200">{t("list.emptyTitle")}</p>
        <p className="mt-1 text-corps text-slate-500 dark:text-slate-400">{t("list.emptyBody")}</p>
      </div>
    );
  }

  const clefChoisie = selection ? clefDeSelection(selection) : null;

  return (
    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
      {rangees.map((rangee) => {
        // Extrait dans une const : TypeScript ne rétrécit pas une union lue à
        // travers une propriété d'objet, et c'est ce rétrécissement qui rend
        // l'oubli du genre impossible.
        const sel = rangee.selection;
        const selected = rangee.clef === clefChoisie;
        const classe = `flex w-full items-start gap-3 px-3 py-3 text-left transition-colors ${
          selected ? "bg-slate-50 dark:bg-slate-800/60" : "hover:bg-slate-50 dark:hover:bg-slate-800/40"
        }`;

        if (sel.genre === "deal") {
          const c = deals.find((d) => d.bookingId === sel.bookingId);
          // Une rangée dont la source a disparu entre deux sondages n'est pas une
          // erreur : on la saute plutôt que de rendre une ligne vide.
          if (!c) return null;
          return (
            <li key={rangee.clef}>
              <button onClick={() => onSelectAction(sel)} className={classe}>
                <div className={PASTILLE}>{c.counterpart.firstName.charAt(0).toUpperCase()}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="truncate text-corps font-semibold text-slate-900 dark:text-white">{c.counterpart.firstName}</p>
                    {c.lastMessage && <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">{relative(c.lastMessage.createdAt, locale)}</span>}
                  </div>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {c.corridor.originCity} → {c.corridor.destinationCity}
                  </p>
                  {c.lastMessage ? (
                    <p className="mt-0.5 truncate text-corps text-slate-600 dark:text-slate-300">
                      {c.lastMessage.authorRole === c.role ? `${t("list.you")} ` : ""}
                      {c.lastMessage.body}
                    </p>
                  ) : (
                    <p className="mt-0.5 truncate text-corps italic text-slate-500 dark:text-slate-400">{t("list.noMessage")}</p>
                  )}
                  {c.nextMeetup && (
                    <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-badge text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <CalendarClock size={10} />
                      {new Date(c.nextMeetup.startAt).toLocaleString(intlTagFor(locale), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                      {c.nextMeetup.status === "PROPOSED" ? ` · ${t("list.toConfirm")}` : ""}
                    </p>
                  )}
                </div>
                {rangee.unreadCount > 0 && <Pastille n={rangee.unreadCount} />}
              </button>
            </li>
          );
        }

        const f = directs.find((d) => d.id === sel.threadId);
        if (!f) return null;
        return (
          <li key={rangee.clef}>
            <button onClick={() => onSelectAction(rangee.selection)} className={classe}>
              <div className={PASTILLE}>{f.counterpart.firstName.charAt(0).toUpperCase()}</div>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-corps font-semibold text-slate-900 dark:text-white">{f.counterpart.firstName}</p>
                  {f.lastMessage && <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">{relative(f.lastMessage.createdAt, locale)}</span>}
                </div>
                {/* À la place du corridor : il n'y en a pas, et l'inventer serait pire qu'un vide. */}
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">{t("direct.listHint")}</p>
                {f.lastMessage ? (
                  <p className="mt-0.5 truncate text-corps text-slate-600 dark:text-slate-300">
                    {f.lastMessage.authorId !== f.counterpart.id ? `${t("list.you")} ` : ""}
                    {f.lastMessage.body}
                  </p>
                ) : (
                  <p className="mt-0.5 truncate text-corps italic text-slate-500 dark:text-slate-400">{t("list.noMessage")}</p>
                )}
              </div>
              {rangee.unreadCount > 0 && <Pastille n={rangee.unreadCount} />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Pastille({ n }: { n: number }) {
  return (
    <span className="mt-1 flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-mango px-1.5 text-badge font-bold text-slate-950">
      {n}
    </span>
  );
}
