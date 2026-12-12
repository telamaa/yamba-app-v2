"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Bell, Plus, Sparkles } from "lucide-react";
import { useSavedRoutes } from "@/hooks/useSavedRoutes";
import { useRetraitDeSouhait } from "@/hooks/useRetraitDeSouhait";
import SavedRouteCard from "./SavedRouteCard";
import CreateSavedRouteModal from "./CreateSavedRouteModal";

export default function SavedRoutesList() {
  const t = useTranslations("savedRoutes.list");
  const tCard = useTranslations("savedRoutes.card");
  const [createModalOpen, setCreateModalOpen] = useState(false);

  /**
   * D175 — **LA FENÊTRE D'ANNULATION EST TENUE PAR LA LISTE.** La carte est
   * démontée au geste (retrait optimiste du cache) : une fenêtre tenue par elle
   * mourrait avant de s'être refermée, et le `DELETE` ne partirait jamais.
   *
   * Les libellés sont PASSÉS au hook, jamais lus par lui : *l'appelant connaît
   * sa langue, le hook connaît son mécanisme* (D174).
   */
  const { retirer } = useRetraitDeSouhait({
    retire: tCard("deleteSuccess"),
    annuler: tCard("undo"),
    echec: tCard("deleteError"),
  });

  const { data: savedRoutes, isLoading, isError } = useSavedRoutes();

  /**
   * **D214 — L'ALERTE QUE L'E-MAIL DÉSIGNE.**
   *
   * Le bouton « Tu veux la prolonger de 6 mois ? » menait à cette liste, et
   * c'est tout : le membre devait refaire le tri que l'e-mail venait de faire
   * pour lui. Il porte maintenant `?extend=<id>`.
   *
   * **Il DÉSIGNE, il ne prolonge pas.** Un lien d'e-mail qui agit sans
   * confirmation est une action déclenchée par un clic qu'on n'a pas forcément
   * voulu — et la carte porte déjà son bouton.
   *
   * L'effet se déclenche sur l'ARRIVÉE des données, pas au montage : la liste
   * est vide au premier rendu, et une carte qu'on n'a pas encore rendue n'a
   * pas de position à montrer.
   */
  const designee = useSearchParams().get("extend");
  const carteDesignee = useRef<HTMLDivElement>(null);
  const [soulignee, setSoulignee] = useState<string | null>(null);

  useEffect(() => {
    if (designee === null || savedRoutes === undefined) return;
    if (!savedRoutes.some((r) => r.id === designee)) return;
    carteDesignee.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setSoulignee(designee);
    // Le soulignement S'EFFACE : il sert à retrouver la carte, pas à la
    // marquer. Un état visuel permanent posé par une URL survivrait à la
    // raison qui l'a posé — c'est le défaut que D100 nomme « un signal
    // toujours présent n'est pas un signal ».
    const minuteur = setTimeout(() => setSoulignee(null), 3000);
    return () => clearTimeout(minuteur);
  }, [designee, savedRoutes]);

  // ─── Loading ────────────────────────────────
  if (isLoading) {
    return <SavedRoutesListSkeleton />;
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

  const routes = savedRoutes ?? [];

  // ─── Empty state ───────────────────────────
  if (routes.length === 0) {
    return (
      <>
        <div className="rounded-2xl border-2 border-dashed border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-950">
          <div className="mx-auto mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-orange-50 text-mango-on-tint dark:text-mango-on-dark dark:bg-orange-500/15">
            <Bell size={22} strokeWidth={2.2} />
          </div>
          <h3 className="mb-2 text-base font-bold text-slate-900 dark:text-white">
            {t("emptyTitle")}
          </h3>
          <p className="mx-auto mb-5 max-w-sm text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            {t("emptyDescription")}
          </p>
          <button
            type="button"
            onClick={() => setCreateModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full bg-mango px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-mango-hover"
          >
            <Sparkles size={14} />
            {t("emptyCta")}
          </button>
        </div>

        <CreateSavedRouteModal
          isOpen={createModalOpen}
          closeAction={() => setCreateModalOpen(false)}
        />
      </>
    );
  }

  // ─── Liste ──────────────────────────────────
  return (
    <>
      {/* Header avec compteur + CTA */}
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {t("count", { count: routes.length })}
        </p>
        <button
          type="button"
          onClick={() => setCreateModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-mango px-4 py-2 text-xs font-bold text-slate-950 transition-colors hover:bg-mango-hover"
        >
          <Plus size={13} strokeWidth={2.5} />
          {t("newAlert")}
        </button>
      </div>

      {/* Cards */}
      <div className="space-y-3">
        {routes.map((route) => (
          <div
            key={route.id}
            ref={route.id === designee ? carteDesignee : undefined}
            className={
              route.id === soulignee
                ? "rounded-2xl ring-2 ring-mango ring-offset-2 transition-shadow duration-500 dark:ring-offset-slate-950"
                : "rounded-2xl transition-shadow duration-500"
            }
          >
            <SavedRouteCard savedRoute={route} onRetirerAction={retirer} />
          </div>
        ))}
      </div>

      {/* Modal de création */}
      <CreateSavedRouteModal
        isOpen={createModalOpen}
        closeAction={() => setCreateModalOpen(false)}
      />
    </>
  );
}

/* ============================================================ */
/*                       SKELETON                                */
/* ============================================================ */

function SavedRoutesListSkeleton() {
  // Fidèle à la carte d'alerte : corridor en tête, période, rangée d'options et actions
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
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <Sk className="h-4 w-56 max-w-full" />
              <Sk className="mt-2 h-3 w-40" />
            </div>
            <Sk className="h-6 w-11 shrink-0 rounded-full" />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Sk className="h-6 w-28 rounded-full" />
            <Sk className="h-6 w-36 rounded-full" />
          </div>
          <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            <Sk className="h-7 w-24 rounded-lg" />
            <Sk className="h-7 w-24 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}
