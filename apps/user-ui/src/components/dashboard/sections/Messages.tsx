"use client";

/**
 * Messages — la messagerie du tableau de bord (chantier F, D61 / F-PR2)
 * =====================================================================
 * Deux colonnes sur grand écran (liste + fil), une seule sur mobile (la liste laisse la place
 * au fil, retour par la flèche). Le placeholder « la messagerie arrive bientôt » est remplacé.
 */
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { DashboardCopy } from "@/app/[locale]/dashboard/dashboard.copy";
import SectionHeader from "@/components/dashboard/SectionHeader";
import ConversationsList from "@/components/dashboard/messages/ConversationsList";
import ConversationThread from "@/components/dashboard/messages/ConversationThread";
import { useConversations } from "@/hooks/useMessaging";
import { useSignalerLaRemise } from "@/hooks/useSignalerLaRemise";

export default function Messages({ copy }: { copy: DashboardCopy }) {
  const t = useTranslations("messaging");
  const searchParams = useSearchParams();
  const { data, isLoading } = useConversations();

  /**
   * D189 — **« MON NAVIGATEUR A VU CES MESSAGES. »** Monté ici et pas dans
   * l'en-tête, qui sonde pourtant la même liste sur toutes les pages : deux
   * montages signaleraient deux fois (sans dommage, l'écriture étant monotone,
   * mais pour rien), et surtout *« distribué » veut dire quelque chose de plus
   * honnête quand c'est l'écran des messages qui l'affirme qu'une pastille
   * d'arrière-plan.*
   *
   * Aucune requête ajoutée : le crochet se greffe sur le sondage existant.
   */
  useSignalerLaRemise(data?.items);
  // D124 — ce que l'on sélectionne est un DEAL, pas une conversation : un fil
  // peut exister sans ligne en base, donc sans identifiant de conversation.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // ?focus=phone (bouton « Appeler » d'un écran de deal, A137) : le fil met le numéro en avant.
  const focusPhone = searchParams?.get("focus") === "phone";

  // Ouverture directe depuis un écran de deal : ?conversation=<id>
  useEffect(() => {
    const wanted = searchParams?.get("conversation");
    if (wanted) setSelectedId(wanted);
  }, [searchParams]);

  // Sur grand écran, on ouvre le premier fil pour ne pas laisser une colonne vide — sauf si
  // l'URL a déjà choisi : quand la liste est déjà en cache (badge de l'en-tête), les deux effets
  // posent `selectedId` dans le même rendu et le dernier gagnait, ouvrant le premier fil à la
  // place de celui demandé (ANO-WEB-03, recette WEB-E2E-1 étape 11).
  useEffect(() => {
    if (searchParams?.get("conversation")) return;
    if (!selectedId && data?.items.length && typeof window !== "undefined" && window.innerWidth >= 1024) {
      setSelectedId(data.items[0].bookingId);
    }
  }, [data, selectedId, searchParams]);

  return (
    <>
      <SectionHeader title={copy.messages.title} subtitle={copy.messages.sub} />
      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/50">
        {/* minmax(0,1fr) aussi sur mobile : une colonne `auto` prend la largeur min-content du fil (titre du rendez-vous,
            puces) et déborde de l'écran — les bulles alignées à droite deviennent invisibles (recette 05/09). */}
        <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className={`min-w-0 border-slate-200 dark:border-slate-800 lg:border-r ${selectedId ? "hidden lg:block" : "block"}`}>
            {isLoading ? (
              /* Skeleton fidèle aux rangées de fils (avatar 9 + deux lignes) — plus de texte « Chargement… » */
              <ul className="divide-y divide-slate-100 dark:divide-slate-800" aria-busy="true">
                {[0, 1, 2, 3, 4].map((i) => (
                  <li key={i} className="flex items-start gap-3 px-3 py-3">
                    <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
                    <div className="min-w-0 flex-1">
                      <div className="h-3.5 w-32 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                      <div className="mt-1.5 h-3 w-44 max-w-full animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <ConversationsList items={data?.items ?? []} selectedId={selectedId} onSelectAction={setSelectedId} />
            )}
          </div>
          <div className={`min-w-0 ${selectedId ? "block" : "hidden lg:block"}`}>
            {selectedId ? (
              <ConversationThread bookingId={selectedId} focusPhone={focusPhone} onBack={() => setSelectedId(null)} />
            ) : (
              <p className="p-8 text-center text-[13px] text-slate-500 dark:text-slate-400">{t("selectOne")}</p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
