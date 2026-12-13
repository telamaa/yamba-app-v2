"use client";

/**
 * BlockedMembersList.tsx — la liste de ceux avec qui on ne fait plus affaire (D245)
 * =================================================================================
 * Jumeau web de `app/membres-bloques.tsx`. **Pourquoi elle existe** : un état
 * qu'on peut poser et qu'on ne peut pas RELIRE n'est pas un réglage, c'est un
 * piège. D244 servait `GET /auth/me/blocks` dès son premier lot, sans écran :
 * *une liste que l'on sait remplir et pas lire est une promesse à sens unique.*
 *
 * TROIS DÉCISIONS QUI SE LISENT À L'ÉCRAN
 * ---------------------------------------
 * ① **Le plus récent d'abord** (`ordonnerLesBlocages`, module partagé) : on
 *    vient ici pour défaire ce qu'on vient de faire.
 * ② **Le déblocage est IMMÉDIAT**, sans confirmation — réversible et sans effet
 *    de bord (`DEBLOCAGE_DEMANDE_CONFIRMATION` vaut `false`). Un échec se DIT :
 *    une liste qui ne change pas se lit comme une liste qui n'a pas entendu.
 * ③ **La liste vide ne s'excuse pas.** N'avoir bloqué personne est l'état
 *    normal, pas un réglage à finir.
 *
 * Et le NOM d'un membre bloqué reste un lien vers sa page : BLO-07 laisse la
 * page lisible, seul le geste de réservation disparaît.
 */
import { useCallback, useEffect, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { Ban } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { fetchMyBlocks, unblockMember, type BlockedMember } from "@/services/blocks.api";
import { ordonnerLesBlocages } from "@/lib/blocage-de-membre";
import { formatShortDate, getInitials } from "@/lib/public-trip.helpers";
import { CIBLE_TACTILE } from "@/lib/boutons/cible-tactile";

type State =
  | { kind: "loading" }
  | { kind: "loaded"; members: BlockedMember[] }
  | { kind: "error" };

export default function BlockedMembersList() {
  const t = useTranslations("blocage");
  const locale = useLocale() as "fr" | "en";

  const [state, setState] = useState<State>({ kind: "loading" });
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    try {
      setState({ kind: "loaded", members: ordonnerLesBlocages(await fetchMyBlocks(), (m) => m.createdAt) });
    } catch {
      setState({ kind: "error" });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const unblock = async (slug: string) => {
    if (busySlug !== null) return;
    setBusySlug(slug);
    setFailed(false);
    try {
      await unblockMember(slug);
    } catch {
      setFailed(true);
    } finally {
      // On RELIT dans les deux cas : un échec ne doit pas laisser croire que
      // c'est fait, et un succès ne doit pas être deviné côté écran.
      await load();
      setBusySlug(null);
    }
  };

  if (state.kind === "loading") {
    return (
      <div className="space-y-2" aria-busy>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-16 animate-pulse rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900"
          />
        ))}
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-500/30 dark:bg-red-500/10">
        <p className="text-sm text-red-700 dark:text-red-300">{t("liste.echec")}</p>
        <button
          type="button"
          onClick={() => void load()}
          className={`${CIBLE_TACTILE} mt-2 text-sm font-semibold text-teal-700 hover:text-teal-800 dark:text-teal-400`}
        >
          {t("liste.reessayer")}
        </button>
      </div>
    );
  }

  if (state.members.length === 0) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          <Ban size={22} strokeWidth={2.2} />
        </div>
        <h3 className="mb-2 text-base font-bold text-slate-900 dark:text-white">{t("liste.vide")}</h3>
        <p className="mx-auto max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          {t("liste.videAide")}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {failed && <p className="text-sm text-red-600 dark:text-red-400">{t("echecDeblocage")}</p>}
      {state.members.map((member) => (
        <div
          key={member.userSlug}
          className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-950"
        >
          {member.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={member.avatarUrl} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
          ) : (
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-slate-100 text-xs font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {/* D88 — `getInitials` attend un PRÉNOM et un NOM (ou son
                  initiale), jamais un nom complet d'un bloc : le serveur sert
                  ici un `displayName` d'une seule pièce, donc on le DÉCOUPE. */}
              {initialsOf(member.displayName)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <Link
              href={`/u/${member.userSlug}`}
              className="block truncate text-sm font-semibold text-slate-900 hover:underline dark:text-white"
            >
              {member.displayName}
            </Link>
            {/* `formatShortDate` — et NON `formatMemberSince`, qui rend
                « décembre 2026 » : un blocage se date au JOUR, on vient de le
                poser. Elle rend "" sur une date illisible (A224 lot 4), donc
                la ligne DISPARAÎT au lieu d'écrire « undefined NaN ». */}
            {formatShortDate(member.createdAt, locale) && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t("liste.bloqueLe", { date: formatShortDate(member.createdAt, locale) })}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => void unblock(member.userSlug)}
            aria-busy={busySlug === member.userSlug}
            disabled={busySlug !== null}
            className="shrink-0 rounded-full border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
          >
            {busySlug === member.userSlug ? t("enCours") : t("debloquer")}
          </button>
        </div>
      ))}
    </div>
  );
}

/**
 * Le `displayName` du serveur est d'une seule pièce et `getInitials` attend
 * deux morceaux : on découpe ici, au bord, et une seule fois. *Adapter une
 * donnée au bord de l'écran vaut mieux que de changer la signature d'une
 * fonction que d'autres écrans appellent correctement.*
 */
function initialsOf(displayName: string): string {
  const parts = displayName.trim().split(/\s+/);
  return getInitials(parts[0] ?? "", parts.length > 1 ? (parts[parts.length - 1] ?? "") : "");
}
