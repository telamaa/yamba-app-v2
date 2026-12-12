"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { UserPlus, Search } from "lucide-react";
import { useFollowing } from "@/hooks/useFollowing";
import FollowedTripperCard from "./FollowedTripperCard";

export default function FollowedTrippersList() {
  const t = useTranslations("following.list");

  const { data: following, isLoading, isError } = useFollowing();

  // ─── Loading ────────────────────────────────
  if (isLoading) {
    return <FollowedTrippersListSkeleton />;
  }

  // ─── Error ──────────────────────────────────
  if (isError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-500/30 dark:bg-red-500/10">
        <p className="text-sm text-red-700 dark:text-red-300">
          {t("errorMessage")}
        </p>
      </div>
    );
  }

  const items = following ?? [];

  // ─── Empty state ───────────────────────────
  if (items.length === 0) {
    return (
      <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-orange-50 text-mango-on-tint dark:text-mango-on-dark dark:bg-orange-500/15">
          <UserPlus size={22} strokeWidth={2.2} />
        </div>
        <h3 className="mb-2 text-base font-bold text-slate-900 dark:text-white">
          {t("emptyTitle")}
        </h3>
        <p className="mx-auto mb-5 max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">
          {t("emptyDescription")}
        </p>
        <Link
          href="/search"
          className="inline-flex items-center gap-1.5 rounded-full bg-mango px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-mango-hover"
        >
          <Search size={14} />
          {t("emptyCta")}
        </Link>
      </div>
    );
  }

  // ─── Liste ──────────────────────────────────
  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {t("count", { count: items.length })}
        </p>
        <Link
          href="/search"
          className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-900"
        >
          <Search size={13} strokeWidth={2.5} />
          {t("discoverMore")}
        </Link>
      </div>

      <div className="space-y-3">
        {items.map((item) => (
          <FollowedTripperCard key={item.user.id} item={item} />
        ))}
      </div>
    </>
  );
}

/* ============================================================ */
/*                       SKELETON                                */
/* ============================================================ */

function FollowedTrippersListSkeleton() {
  // Fidèle à la carte de Voyageur suivi : avatar, identité, statistiques, action
  const Sk = ({ className }: { className: string }) => (
    <div className={`animate-pulse rounded bg-slate-200 dark:bg-slate-800 ${className}`} />
  );
  return (
    <div className="space-y-3" aria-busy="true">
      {Array.from({ length: 3 }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900/40"
        >
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 shrink-0 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
            <div className="min-w-0 flex-1">
              <Sk className="h-4 w-40 max-w-full" />
              <Sk className="mt-1.5 h-3 w-28" />
            </div>
            <Sk className="h-8 w-24 shrink-0 rounded-full" />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
            {[0, 1, 2].map((j) => (
              <div key={j}>
                <Sk className="h-4 w-12" />
                <Sk className="mt-1.5 h-3 w-16" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
