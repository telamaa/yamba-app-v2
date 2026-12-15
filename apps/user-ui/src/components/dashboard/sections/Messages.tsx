"use client";

/**
 * Messages — la messagerie du tableau de bord (chantier F D61 / F-PR2, R56.3 D338 ⑤)
 * =================================================================================
 * Deux colonnes sur grand écran (liste + fil), une seule sur mobile (la liste laisse la place
 * au fil, retour par la flèche).
 *
 * ── R56.3 — L'ÉCRAN RÉUNIT DEUX SOURCES, ET C'EST TOUT CE QU'IL AJOUTE ──────
 * `/messages/conversations` (les fils de deal) et `/messages/direct` (les fils
 * hors réservation) sont deux requêtes, deux caches, deux cadences identiques.
 * Ce composant ne fait que les **coudre** : l'ordre, la sélection et la lecture
 * de l'URL vivent dans un module PUR (`@/lib/messagerie/selection-de-fil`), parce
 * que c'est la seule forme qu'une fiche peut jouer — *une règle qu'on veut
 * éprouver sort de l'écran* (A224).
 *
 * ── CE QUI A CHANGÉ DANS L'ÉTAT, ET POURQUOI ────────────────────────────────
 * `selectedId: string | null` est devenu `FilSelectionne | null`. Un identifiant
 * nu ne dit plus **à quoi** il appartient : il faudrait le chercher dans les deux
 * listes, et répondre « dans aucune » au moment précis où l'une n'a pas fini de
 * charger. *Deux significations sous un même nom, jamais* (D185).
 */
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { DashboardCopy } from "@/app/[locale]/dashboard/dashboard.copy";
import SectionHeader from "@/components/dashboard/SectionHeader";
import ConversationsList from "@/components/dashboard/messages/ConversationsList";
import ConversationThread from "@/components/dashboard/messages/ConversationThread";
import DirectThreadView from "@/components/dashboard/messages/DirectThreadView";
import { useConversations } from "@/hooks/useMessaging";
import { useDirectThreads } from "@/hooks/useFilDirect";
import { useSignalerLaRemise } from "@/hooks/useSignalerLaRemise";
import {
  clefDeSelection,
  fusionnerLesFils,
  selectionDepuisLUrl,
  selectionParDefaut,
  type FilSelectionne,
} from "@/lib/messagerie/selection-de-fil";

export default function Messages({ copy }: { copy: DashboardCopy }) {
  const t = useTranslations("messaging");
  const searchParams = useSearchParams();
  const { data, isLoading } = useConversations();
  const { data: directs, isLoading: directsEnCours } = useDirectThreads();

  /**
   * D189 — **« MON NAVIGATEUR A VU CES MESSAGES. »** Monté ici et pas dans
   * l'en-tête, qui sonde pourtant la même liste sur toutes les pages : deux
   * montages signaleraient deux fois (sans dommage, l'écriture étant monotone,
   * mais pour rien), et surtout *« distribué » veut dire quelque chose de plus
   * honnête quand c'est l'écran des messages qui l'affirme qu'une pastille
   * d'arrière-plan.*
   *
   * Aucune requête ajoutée : le crochet se greffe sur le sondage existant.
   *
   * ⚠️ **Il ne couvre QUE les fils de deal**, et c'est fidèle : le lot d'accusés
   * (D181) est une route de `/conversations`, et le fil direct n'en a pas — il
   * n'a ni remise à coordonner, ni accusé de distribution.
   */
  useSignalerLaRemise(data?.items);

  const [selection, setSelection] = useState<FilSelectionne | null>(null);
  // ?focus=phone (bouton « Appeler » d'un écran de deal, A137) : le fil met le numéro en avant.
  const focusPhone = searchParams?.get("focus") === "phone";

  /** L'ordre des deux sources, recalculé quand l'une des deux bouge. */
  const rangees = useMemo(
    () => fusionnerLesFils(data?.items, directs?.items),
    [data?.items, directs?.items],
  );

  /**
   * L'URL d'abord, le premier fil ensuite — **et jamais l'inverse.**
   *
   * ANO-WEB-03 (recette WEB-E2E-1 étape 11) : deux effets posaient la sélection
   * dans le même rendu, et le dernier gagnait, ouvrant le premier fil à la place
   * de celui demandé. La priorité est désormais **une fonction** que la fiche
   * joue, plutôt qu'un ordre d'effets qu'il faut relire pour comprendre.
   */
  const depuisLUrl = useMemo(
    () => selectionDepuisLUrl(searchParams ? (clef: string) => searchParams.get(clef) : null),
    [searchParams],
  );

  useEffect(() => {
    const grandEcran = typeof window !== "undefined" && window.innerWidth >= 1024;
    setSelection((courante) => {
      if (courante) return courante;
      return selectionParDefaut(depuisLUrl, rangees, grandEcran);
    });
  }, [depuisLUrl, rangees]);

  // L'URL change en cours de route (une notification cliquée depuis cet écran) :
  // elle l'emporte sur ce qui est ouvert. Séparé de l'effet ci-dessus, qui ne
  // doit JAMAIS écraser un choix fait à la main.
  useEffect(() => {
    if (depuisLUrl) setSelection(depuisLUrl);
  }, [depuisLUrl]);

  const enCours = isLoading || directsEnCours;

  return (
    <>
      <SectionHeader section="messages" subtitle={copy.messages.sub} />
      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/50">
        {/* minmax(0,1fr) aussi sur mobile : une colonne `auto` prend la largeur min-content du fil (titre du rendez-vous,
            puces) et déborde de l'écran — les bulles alignées à droite deviennent invisibles (recette 05/09). */}
        <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[320px_minmax(0,1fr)]">
          <div className={`min-w-0 border-slate-200 dark:border-slate-800 lg:border-r ${selection ? "hidden lg:block" : "block"}`}>
            {enCours ? (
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
              <ConversationsList
                rangees={rangees}
                deals={data?.items ?? []}
                directs={directs?.items ?? []}
                selection={selection}
                onSelectAction={setSelection}
              />
            )}
          </div>
          <div className={`min-w-0 ${selection ? "block" : "hidden lg:block"}`}>
            {selection === null ? (
              <p className="p-8 text-center text-corps text-slate-500 dark:text-slate-400">{t("selectOne")}</p>
            ) : selection.genre === "deal" ? (
              <ConversationThread
                key={clefDeSelection(selection)}
                bookingId={selection.bookingId}
                focusPhone={focusPhone}
                onBack={() => setSelection(null)}
              />
            ) : (
              <DirectThreadView
                key={clefDeSelection(selection)}
                threadId={selection.threadId}
                onBack={() => setSelection(null)}
              />
            )}
          </div>
        </div>
      </div>
    </>
  );
}
