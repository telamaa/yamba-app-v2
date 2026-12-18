"use client";

/**
 * DirectThreadView.tsx — le fil DIRECT, à l'écran (R56.3, D338 ⑤)
 * ===============================================================
 * ── POURQUOI UNE VUE À PART, ET NON UN `if` DANS `ConversationThread` ───────
 * `ConversationThread` fait 484 lignes et porte **quatre gardes du deal** : le
 * rendez-vous, le téléphone révélé 2 h avant, la fenêtre d'écriture, les accusés
 * de remise. Un fil direct n'en a aucune. Les loger dans le même composant
 * obligerait **chaque bloc à commencer par demander « y a-t-il un deal ? »** —
 * *une garde qui doit demander si elle s'applique est une garde qu'on oubliera
 * d'appliquer* (D338 1B), ici transposée du modèle à l'écran.
 *
 * ── CE QUI EST PARTAGÉ MALGRÉ TOUT, ET POURQUOI ─────────────────────────────
 * La **langue visuelle** : même bulle, même mangue pour soi, même en-tête, même
 * flèche de retour masquée en `lg:`. *Deux messageries qui ne se ressemblent pas
 * sont deux messageries* — et la liste, elle, est bel et bien UNE (voir
 * `ConversationsList`).
 *
 * Ce qu'on ne partage PAS : le code de livraison n'a rien à protéger ici (il se
 * compare au hash DU DEAL), donc son avertissement ne s'affiche pas. *Un
 * avertissement sans objet apprend à ignorer les avertissements.*
 */
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowLeft, Eye, Send } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useDirectThread, useMarkDirectThreadRead, usePostDirectMessage } from "@/hooks/useFilDirect";
import { lireLeCodeDErreur } from "@/lib/api/refus-de-l-api";
import { refusDOuvertureDuFil } from "@/lib/messagerie/refus-du-fil-direct";
import { grouperParJour } from "@/lib/messagerie/groupes-par-jour";
// R74 — l'étiquette ET l'heure viennent du domicile unique. La copie locale
// qui vivait ici prétendait être « la même étiquette que le fil de deal » : les
// deux corps étaient identiques, et aucun des deux ne disait « Aujourd'hui ».
import { etiquetteDuJour, heureDuMessage } from "@/lib/messagerie/etiquette-du-jour";

/** Même borne que le fil de deal : une seule longueur de message dans le produit. */
const MESSAGE_MAX = 2000;


export default function DirectThreadView({ threadId, onBack }: { threadId: string; onBack?: () => void }) {
  const t = useTranslations("messaging");
  const locale = useLocale();
  const { data, isLoading } = useDirectThread(threadId);
  const post = usePostDirectMessage(threadId);
  const markRead = useMarkDirectThreadRead(threadId);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const composerRef = useRef<HTMLTextAreaElement | null>(null);
  const finRef = useRef<HTMLDivElement | null>(null);

  /**
   * Marquer lu — **une seule fois par arrivée de non-lus**, et jamais à chaque
   * sondage. `unreadCount` est la seule condition : le serveur n'AVANCE le
   * marqueur que (A195), donc un appel de trop serait sans effet — mais un appel
   * toutes les trois secondes serait une requête d'écriture par sondage.
   */
  const nonLus = data?.thread.unreadCount ?? 0;
  useEffect(() => {
    if (nonLus > 0 && !markRead.isPending) markRead.mutate();
    // `markRead` est volontairement hors dépendances : la mutation est recréée à
    // chaque rendu, et l'inclure relancerait l'effet en boucle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nonLus, threadId]);

  /** On descend au dernier message à l'ouverture et à chaque nouveau message. */
  const dernierId = data?.messages[data.messages.length - 1]?.id ?? null;
  useEffect(() => {
    finRef.current?.scrollIntoView({ block: "end" });
  }, [dernierId, threadId]);

  if (isLoading || !data) {
    return <p className="p-8 text-center text-corps text-slate-500 dark:text-slate-400">{t("loading")}</p>;
  }

  const { thread, messages } = data;
  const groupes = grouperParJour(messages, (m) => m.createdAt, (iso) => etiquetteDuJour(iso, Date.now(), locale, t));

  async function envoyer(texte: string) {
    const net = texte.trim();
    if (!net || post.isPending) return;
    setError(null);
    try {
      await post.mutateAsync(net);
      setBody("");
    } catch (err) {
      // ANO-WEB-45 / A146 — on traduit le `details.code`, jamais le `message`
      // anglais de l'API. La table des refus est partagée avec l'ouverture :
      // `BLOCKED` y reste NEUTRE, sans quoi l'écran annulerait la mesure du
      // serveur (SIG-04).
      setError(t(`direct.refus.${refusDOuvertureDuFil(lireLeCodeDErreur(err))}`));
    }
  }

  return (
    <div className="flex h-full min-h-[60vh] flex-col">
      <header className="flex items-center gap-2 border-b border-slate-200 px-3 py-2 dark:border-slate-800">
        {onBack && (
          <button onClick={onBack} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 lg:hidden" aria-label={t("back")}>
            <ArrowLeft size={16} />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{thread.counterpart.firstName}</p>
          {/* À la place du corridor : dire ce que ce fil EST, puisqu'il n'a pas
              de trajet. *Une ligne vide se lit comme une donnée manquante.* */}
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{t("direct.subtitle")}</p>
        </div>
      </header>

      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {groupes.length === 0 && (
          <p className="py-8 text-center text-corps text-slate-500 dark:text-slate-400">{t("direct.empty")}</p>
        )}
        {/**
          * **D173, SORTI DE SON COMPOSANT EN R56.3.** Le premier jet de cette vue
          * n'affichait que `23:23` : une heure qui MENT dès que le fil dépasse
          * minuit. Le fil de deal avait corrigé exactement cela, et sa règle
          * vivait dans un `useMemo` local — *une règle écrite DANS le composant
          * qui s'en sert ne protège qu'une page* (D93). Elle est maintenant
          * partagée, et les deux vues la traversent.
          *
          * Trouvé **en regardant l'écran**, pas en relisant le code : aucun
          * balayage ne compare deux composants sur ce qu'ils OMETTENT.
          */}
        {groupes.map((groupe) => (
          <div key={groupe.jour} className="space-y-2">
            <p className="mb-2 text-center text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{groupe.jour}</p>
            {groupe.items.map((m) => {
              const deMoi = m.authorId !== thread.counterpart.id;
              return (
            <div key={m.id}>
              <div className={`flex items-end gap-1 ${deMoi ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[80%] rounded-2xl px-3 py-2 text-corps ${
                    deMoi ? "bg-mango text-slate-950" : "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100"
                  }`}
                >
                  <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  <p className={`mt-0.5 text-right text-xs ${deMoi ? "text-slate-800/70" : "text-slate-500 dark:text-slate-400"}`}>
                    {heureDuMessage(m.createdAt, locale)}
                  </p>
                </div>
              </div>
              {/* D117 bis ① — on avertit l'AUTEUR, et lui seul : une mention sur
                  la bulle de l'autre le désignerait du doigt sur la foi d'une
                  regex qui ne distingue pas un numéro de vol d'un téléphone. */}
              {m.flaggedContact && deMoi && (
                <p className="mt-0.5 flex items-start justify-end gap-1 text-right text-xs text-slate-500 dark:text-slate-400" role="status">
                  <Eye size={11} className="mt-0.5 shrink-0" />
                  <span className="max-w-[80%]">{t("contactWarning")}</span>
                </p>
              )}
            </div>
              );
            })}
          </div>
        ))}
        <div ref={finRef} />
      </div>

      {thread.canWrite ? (
        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          {error && (
            <p className="mb-2 flex items-start gap-1.5 rounded-lg bg-red-50 px-2.5 py-2 text-corps text-red-800 dark:bg-red-950/40 dark:text-red-200">
              <AlertTriangle size={13} className="mt-0.5 shrink-0" />
              {error}
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void envoyer(body);
            }}
            className="flex items-end gap-2"
          >
            <textarea
              ref={composerRef}
              value={body}
              onChange={(e) => setBody(e.target.value.slice(0, MESSAGE_MAX))}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void envoyer(body);
                }
              }}
              rows={1}
              placeholder={t("direct.placeholder", { firstName: thread.counterpart.firstName })}
              className="max-h-32 min-h-[38px] flex-1 resize-y rounded-xl border border-slate-300 px-3 py-2 text-corps dark:border-slate-700 dark:bg-slate-900"
            />
            <button
              disabled={post.isPending || !body.trim()}
              className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white disabled:opacity-40 dark:bg-white dark:text-slate-900"
              aria-label={t("send")}
            >
              <Send size={16} />
            </button>
          </form>
        </div>
      ) : (
        /* `canWrite` est FAUX quand un blocage existe (dans un sens ou dans
           l'autre) ou quand le compte d'en face est effacé. La phrase ne nomme
           ni l'un ni l'autre — c'est la même neutralité que le refus du serveur. */
        <div className="border-t border-slate-200 p-3 text-center text-corps text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {t("direct.readOnly")}
        </div>
      )}
    </div>
  );
}
