"use client";

/**
 * ConversationThread.tsx — le fil (chantier F, D61)
 * ==================================================
 * Affiche ce que le serveur décide : `access.canWrite` ferme la saisie (litige en cours,
 * fenêtre de 14 jours écoulée), `phone.opensAt` dit quand le numéro s'ouvre. Le refus du code
 * de livraison remonte tel quel : c'est une règle, pas une erreur technique.
 *
 * D117 bis — QUATRE CORRECTIONS VENUES DE L'ÉCRAN NATIF :
 *   ① `flaggedContact` était servi, marqué par le serveur, affiché par l'ADMIN — et
 *      par aucun front membre, alors que le contrat dit « averti, jamais bloqué » ;
 *   ② `access.writeClosesAt` était TYPÉ et lu nulle part : la conversation se
 *      fermait sans prévenir ;
 *   ③ le plafond de 2 000 caractères était écrit deux fois EN DUR ici même ;
 *   ④ `unreadCount >= 0` est toujours vrai — un compteur n'est jamais négatif.
 * Les règles vivent désormais dans `@/lib/messaging/fil` (pur, zéro import).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useHorloge } from "@/hooks/useHorloge"; // D173
import { AlertTriangle, ArrowLeft, Check, CheckCheck, Clock, Eye, Flag, Phone, Send } from "lucide-react";

import {
  etatDeRemise,
  type EtatDeRemise,
  type MarqueursDeLaContrepartie,
} from "@packages/accuses-de-lecture/etats";
import { useMarkConversationRead, usePostMessage, useQuickReplies, useRevealPhone, useThreadByDeal } from "@/hooks/useMessaging";
import MeetupPanel from "./MeetupPanel";
import ReportMessageDialog from "./ReportMessageDialog";
import {
  MESSAGE_MAX,
  avertirDesCoordonnees,
  estDeMoi,
  fautIlMarquerLu,
  motifDeFermeture,
  preavisDeFermeture,
} from "@/lib/messaging/fil";
import type { ChatMessage } from "./messaging.types";

import { lireLeCodeDErreur } from "@/lib/api/refus-de-l-api";
import { CIBLE_TACTILE } from "@/lib/boutons/cible-tactile";
import { grouperParJour } from "@/lib/messagerie/groupes-par-jour"; // D173, sortie du composant en R56.3
// R74 — l'étiquette de journée était RECOPIÉE ici et dans `DirectThreadView`,
// et le site n'a jamais dit « Aujourd'hui » là où le téléphone le disait. Elle a
// désormais un domicile unique, et sa DÉCISION vit dans un module pur dupliqué
// octet pour octet avec le téléphone (`paliers-du-jour.ts`).
import { dateComplete, etiquetteDuJour, heureDuMessage } from "@/lib/messagerie/etiquette-du-jour";
import { intlTagFor } from "@/lib/number-format";
function timeLabel(iso: string, locale: string): string {
  return new Date(iso).toLocaleTimeString(intlTagFor(locale), { hour: "2-digit", minute: "2-digit" });
}

/**
 * ⛔ **R74 — `libelleRelatif` A ÉTÉ SUPPRIMÉE, PAS MISE DE CÔTÉ.**
 *
 * D173 l'avait écrite pour remplacer `14:32` par « il y a 5 min », et son
 * argument tenait : *« 14:32 obligeait à faire la soustraction soi-même dans un
 * fil où l'on répond en quelques minutes »*. **Le propriétaire a regardé l'écran
 * et a tranché autrement** : dans un fil, on lit une CHRONOLOGIE, pas une
 * fraîcheur — ce que font WhatsApp, iMessage, Signal et Telegram.
 *
 * *Un effet d'interface ne se raisonne pas, il se REGARDE* (D98) — et D98 avait
 * déjà renversé un effet argumenté, mesuré, défendu par trois défauts à son
 * crédit.
 *
 * **Le relatif n'a pas disparu du produit** : il vit dans `ConversationsList`,
 * où l'on compare la fraîcheur de plusieurs fils — c'est-à-dire là où sa
 * question est vraiment posée.
 */

/**
 * IndicateurDeRemise — trois états, et le mot jamais seulement la teinte (D189)
 * =============================================================================
 * **LE JUMEAU DU TÉLÉPHONE** (`IndicateurDeRemise` dans `conversation/[id].tsx`),
 * et il lit la MÊME règle : `etatDeRemise` de `@packages/accuses-de-lecture/etats`.
 * *Une projection peut différer d'un front à l'autre, un classement non* (D180).
 *
 * **Le teal est un écart assumé, hérité de D188** : le brief demandait la couleur
 * d'accent Yamba, impossible puisque la bulle EST déjà mangue (`bg-mango`, nommée
 * depuis D185). Le teal est la seconde couleur de la charte, et elle se lit sur
 * le mangue.
 *
 * **La couleur n'est jamais seule** : le libellé part dans `aria-label`, et
 * l'icône est `aria-hidden`. *Un indicateur qui ne se lit qu'à sa teinte est déjà
 * un défaut d'accessibilité.*
 *
 * **Trois états, pas cinq, et c'est une CONSTATATION** : `usePostMessage` fait
 * `onSuccess: refresh`, sans mise à jour optimiste — donc une bulle n'existe
 * qu'une fois le message accepté, exactement comme sur le téléphone. Le repli
 * existe quand même : *une branche manquante rendrait `undefined`, et React n'en
 * dirait rien.*
 */
function IndicateurDeRemise({ etat, libelle }: { etat: EtatDeRemise; libelle: string }) {
  const commun = "inline-block shrink-0";
  if (etat === "envoye") {
    return <Check size={12} className={commun} aria-label={libelle} role="img" />;
  }
  if (etat === "distribue") {
    return <CheckCheck size={12} className={commun} aria-label={libelle} role="img" />;
  }
  if (etat === "lu") {
    return <CheckCheck size={12} className={`${commun} text-teal-700`} aria-label={libelle} role="img" />;
  }
  return etat === "echec" ? (
    <AlertTriangle size={12} className={commun} aria-label={libelle} role="img" />
  ) : (
    <Clock size={12} className={commun} aria-label={libelle} role="img" />
  );
}

export default function ConversationThread({
  bookingId,
  focusPhone = false,
  onBack,
}: {
  /**
   * D124 — on ouvre un fil par son DEAL. Un fil EXISTE dès que le deal est
   * engagé, mais sa ligne en base n'est écrite qu'à la première ouverture :
   * l'identifiant de conversation n'est donc pas une adresse. Il arrive avec
   * la réponse, et ne sert qu'aux gestes d'ÉCRITURE.
   */
  bookingId: string;
  /** Vrai quand on arrive par « Appeler » (A137) : le numéro, ou son heure d'ouverture, est mis en avant. */
  focusPhone?: boolean;
  onBack?: () => void;
}) {
  const t = useTranslations("messaging");
  /**
   * D173 — **UNE horloge pour tout le fil.** Elle se réveille deux fois par
   * minute, ce qui garde « il y a N min » à moins de trente secondes de la
   * vérité, pour un seul rendu par réveil.
   */
  const maintenant = useHorloge();
  const locale = useLocale();
  const { data, isLoading, isError } = useThreadByDeal(bookingId);
  const conversationId = data?.conversation.id ?? "";
  const post = usePostMessage(conversationId);
  const markRead = useMarkConversationRead(conversationId);
  const reveal = useRevealPhone(conversationId);
  const { data: quickReplies } = useQuickReplies({ enabled: !!data?.conversation.access.canWrite });
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  // F-PR3 (D61 7A) — message en cours de signalement (bulle de l'autre partie seulement)
  const [reporting, setReporting] = useState<ChatMessage | null>(null);
  // D117 bis — UN COMPOSANT CLIENT EST AUSSI RENDU SUR LE SERVEUR (doc Next
  // 16, « Server and Client Boundary ») : la passe serveur et l'hydratation
  // doivent produire le MÊME balisage. Un `Date.now()` lu pendant le rendu
  // peut donner deux réponses de part et d'autre d'une frontière de jour —
  // donc l'heure n'entre dans le rendu qu'APRÈS le montage, et le bandeau
  // qui en dépend est simplement absent du HTML initial.
  const [monte, setMonte] = useState(false);
  useEffect(() => setMonte(true), []);
  const bottomRef = useRef<HTMLDivElement>(null);
  // A142 — la réponse rapide remplit la saisie, elle n'envoie jamais : le geste d'envoi reste à l'utilisateur.
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const lastMessageId = data?.messages[data.messages.length - 1]?.id ?? null;

  // Marque lu à l'ouverture et à chaque nouveau message reçu.
  useEffect(() => {
    // D117 bis ④ — la question n'est pas « le compteur existe-t-il » mais
    // « y a-t-il quelque chose à marquer ». `>= 0` postait une lecture à
    // chaque ouverture, même quand tout était déjà lu.
    if (data && fautIlMarquerLu(data.conversation)) markRead.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId, lastMessageId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [lastMessageId]);

  /**
   * D189 — **LES DEUX MARQUEURS DE L'AUTRE, UNE FOIS POUR TOUT LE FIL.** Même
   * motif que l'horloge de D173 : une valeur calculée ici plutôt que relue par
   * chaque bulle. Mémoïsée parce qu'elle descend en prop — recréée à chaque
   * rendu, elle réafficherait toutes les bulles.
   */
  const marqueurs: MarqueursDeLaContrepartie = useMemo(
    () => ({
      luJusquA: data?.conversation.counterpartLastReadAt ?? null,
      distribueJusquA: data?.conversation.counterpartLastDeliveredAt ?? null,
    }),
    [data?.conversation.counterpartLastReadAt, data?.conversation.counterpartLastDeliveredAt]
  );

  /**
   * **R56.3 — LA RÈGLE EST SORTIE D'ICI**, sans changer d'un pixel ce qu'elle
   * produit. Elle vivait dans ce `useMemo` depuis D173, donc elle ne protégeait
   * que cette page — et la vue du fil direct, écrite le même jour, a repayé le
   * défaut exact qu'elle corrige. *Une règle écrite DANS le composant qui s'en
   * sert ne protège qu'une page* (D93).
   */
  const grouped = useMemo(
    () => grouperParJour(data?.messages, (m) => m.createdAt, (iso) => etiquetteDuJour(iso, maintenant, locale, t)).map((g) => ({ day: g.jour, items: g.items })),
    [data?.messages, locale],
  );

  // ANO-WEB-48 (recette 5.15) : un fil refusé (tiers, 403) ou introuvable restait sur « Chargement… » sans fin.
  if (isError) return <div className="p-6 text-corps text-slate-500 dark:text-slate-400">{t("open.failed")}</div>;
  if (isLoading || !data) return <div className="p-6 text-corps text-slate-500 dark:text-slate-400">{t("loading")}</div>;

  const { conversation, phone } = data;
  const access = conversation.access;
  const preavis = monte ? preavisDeFermeture(access.writeClosesAt, Date.now()) : null;

  async function send(text: string) {
    const value = text.trim();
    if (!value) return;
    setError(null);
    try {
      await post.mutateAsync({ body: value });
      setBody("");
    } catch (err) {
      // ANO-WEB-45 (recette 5.15) : le refus métier porte un `details.code` (A146) ; c'est lui qu'on traduit —
      // jamais le `message` anglais de l'API, qui s'affichait tel quel sous la saisie.
      // R30.6 (D297) — le déballage était écrit ici, donc aveugle au `code` que la
      // dette D-5 recopie au premier niveau. Le lecteur partagé lit les deux.
      const code = lireLeCodeDErreur(err);
      setError(code === "DELIVERY_CODE_IN_MESSAGE" ? t("errors.deliveryCode") : code === "CONVERSATION_READ_ONLY" ? t("closed.generic") : t("sendFailed"));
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
          <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{conversation.counterpart.firstName}</p>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            {conversation.corridor.originCity} → {conversation.corridor.destinationCity}
          </p>
        </div>
        <button
          onClick={() => reveal.mutate()}
          disabled={reveal.isPending || phone.revealed}
          title={phone.revealed ? (phone.phoneE164 ?? "") : phone.opensAt ? t("phone.opensAt", { time: `${dateComplete(phone.opensAt, locale)} ${timeLabel(phone.opensAt, locale)}` }) : ""}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-300 px-2.5 py-1.5 text-corps font-medium disabled:opacity-70 dark:border-slate-700"
        >
          <Phone size={13} />
          {phone.revealed ? phone.phoneE164 ?? t("phone.hidden") : t("phone.reveal")}
        </button>
      </header>

      {/* ANO-WEB-85 (recette 5.25) : un refus de révélation (400 TOO_EARLY, contrepartie effacée) ne disait RIEN —
          le motif ne vivait que dans l'attribut `title` du bouton, et le bandeau n'apparaît qu'en arrivant par « Appeler ». */}
      {reveal.isError && !focusPhone && (
        <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-3 py-2 text-corps text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100" role="status">
          <Phone size={13} className="shrink-0" />
          <span>
            {phone.opensAt
              ? t("phone.banner.opensAt", { time: `${dateComplete(phone.opensAt, locale)} ${timeLabel(phone.opensAt, locale)}` })
              : t("phone.banner.needsMeetup")}
          </span>
        </div>
      )}

      {focusPhone && (
        <div className="flex flex-wrap items-center gap-2 border-b border-amber-200 bg-amber-50 px-3 py-2 text-corps text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-100">
          <Phone size={13} className="shrink-0" />
          {phone.revealed && phone.phoneE164 ? (
            <>
              <span>{t("phone.banner.ready", { name: conversation.counterpart.firstName })}</span>
              <a href={`tel:${phone.phoneE164}`} className="font-semibold underline">
                {phone.phoneE164}
              </a>
            </>
          ) : monte && phone.opensAt && new Date(phone.opensAt).getTime() <= Date.now() ? (
            <>
              <span>{t("phone.banner.available")}</span>
              <button onClick={() => reveal.mutate()} disabled={reveal.isPending} className={`${CIBLE_TACTILE} font-semibold underline disabled:opacity-60`}>
                {t("phone.reveal")}
              </button>
            </>
          ) : phone.opensAt ? (
            <span>{t("phone.banner.opensAt", { time: `${dateComplete(phone.opensAt, locale)} ${timeLabel(phone.opensAt, locale)}` })}</span>
          ) : (
            <span>{t("phone.banner.needsMeetup")}</span>
          )}
        </div>
      )}

      {/* D117 bis ② — une porte qui se ferme le dit AVANT. `writeClosesAt`
          était typé et lu nulle part : la conversation se fermait sans
          prévenir, et c'est la même famille que le bouton muet (A209). */}
      {preavis !== null && (
        <div
          className="flex items-center gap-2 border-b border-slate-200 px-3 py-2 text-corps text-slate-600 dark:border-slate-800 dark:text-slate-300"
          role="status"
        >
          <AlertTriangle size={13} className="shrink-0" />
          <span>{t("notice.closing", { count: preavis })}</span>
        </div>
      )}

      <div className="border-b border-slate-200 p-3 dark:border-slate-800">
        <MeetupPanel thread={data} />
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto p-3">
        {grouped.length === 0 && <p className="py-8 text-center text-corps text-slate-500 dark:text-slate-400">{t("empty")}</p>}
        {grouped.map((group) => (
          <div key={group.day}>
            <p className="mb-2 text-center text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">{group.day}</p>
            <div className="space-y-2">
              {group.items.map((m) => {
                if (m.kind !== "TEXT") {
                  return (
                    <p key={m.id} className="text-center text-xs text-slate-500 dark:text-slate-400">
                      {m.systemKey ? t(`system.${m.systemKey}` as never, { default: m.body } as never) : m.body}
                    </p>
                  );
                }
                const mine = estDeMoi(m, conversation.role);
                /**
                 * D189 — l'état de remise, et `null` sur la bulle de l'autre :
                 * un accusé y dirait « j'ai lu », ce qu'il sait déjà.
                 */
                const etat = etatDeRemise({ creeA: m.createdAt, deMoi: mine }, marqueurs);
                return (
                  <div key={m.id}>
                  <div className={`group flex items-end gap-1 ${mine ? "justify-end" : "justify-start"}`}>
                    <div
                      className={`max-w-[80%] rounded-2xl px-3 py-2 text-corps ${
                        mine ? "bg-mango text-slate-950" : "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-100"
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{m.body}</p>
                      <p
                        className={`mt-0.5 text-right text-xs ${mine ? "text-slate-800/70" : "text-slate-500 dark:text-slate-400"}`}
                        /* L'heure EXACTE au survol, et pas en second affichage
                           permanent : le relatif répond à la question qu'on se
                           pose (« c'est récent ? »), l'exacte à celle qu'on se
                           pose rarement. Les montrer toutes les deux, c'est
                           n'en privilégier aucune. `title` est l'infobulle du
                           NAVIGATEUR — un contrôle fourni, pas redessiné. */
                        /**
                         * D189 — **LES DEUX LIGNES DE L'ACCUSÉ S'AJOUTENT À
                         * CETTE INFOBULLE, elles n'en créent pas une seconde.**
                         * C'est le même geste conceptuel que l'appui long du
                         * téléphone (D173, D188) : *un geste, trois faits.*
                         */
                        title={[
                          t("heure.exacte", {
                            date: dateComplete(m.createdAt, locale),
                            heure: heureDuMessage(m.createdAt, locale),
                          }),
                          etat === "distribue" || etat === "lu"
                            ? t("accuses.distribueA", {
                                heure: timeLabel(marqueurs.distribueJusquA ?? m.createdAt, locale),
                              })
                            : null,
                          etat === "lu"
                            ? t("accuses.luA", {
                                heure: timeLabel(marqueurs.luJusquA ?? m.createdAt, locale),
                              })
                            : null,
                        ]
                          .filter((ligne): ligne is string => ligne !== null)
                          .join("\n")}
                      >
                        <span className="inline-flex items-center gap-1">
                          {heureDuMessage(m.createdAt, locale)}
                          {/* L'indicateur, À CÔTÉ de l'heure — jamais à sa place. */}
                          {etat !== null ? <IndicateurDeRemise etat={etat} libelle={t(`accuses.etat.${etat}` as never)} /> : null}
                        </span>
                      </p>
                    </div>
                    {!mine && (
                      <button
                        type="button"
                        onClick={() => setReporting(m)}
                        aria-label={t("report.action")}
                        title={t("report.action")}
                        className="rounded-md p-1 text-slate-500 dark:text-slate-400 opacity-60 hover:bg-slate-100 hover:text-slate-600 group-hover:opacity-100 dark:hover:bg-slate-800"
                      >
                        <Flag size={12} />
                      </button>
                    )}
                  </div>
                  {/* D117 bis ① — on avertit l'AUTEUR, et lui seul : une
                      pastille sur la bulle de l'autre le désignerait du doigt
                      sur la foi d'une regex qui ne distingue pas un numéro de
                      vol d'un téléphone. */}
                  {avertirDesCoordonnees(m, conversation.role) && (
                    <p
                      className="mt-0.5 flex items-start justify-end gap-1 text-right text-xs text-slate-500 dark:text-slate-400"
                      role="status"
                    >
                      <Eye size={11} className="mt-0.5 shrink-0" />
                      <span className="max-w-[80%]">{t("contactWarning")}</span>
                    </p>
                  )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {reporting && <ReportMessageDialog conversationId={conversationId} message={reporting} onCloseAction={() => setReporting(null)} />}

      {access.canWrite ? (
        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          {quickReplies && quickReplies.length > 0 && (
            <div className="mb-2 flex gap-1.5 overflow-x-auto pb-1">
              {quickReplies.map((q) => (
                <button
                  key={q.key}
                  type="button"
                  onClick={() => {
                    setBody(q.text.slice(0, MESSAGE_MAX));
                    composerRef.current?.focus();
                  }}
                  className="shrink-0 rounded-full border border-slate-300 px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {q.text}
                </button>
              ))}
            </div>
          )}
          {error && (
            <p className="mb-2 flex items-start gap-1.5 rounded-lg bg-red-50 px-2.5 py-2 text-corps text-red-800 dark:bg-red-950/40 dark:text-red-200">
              <AlertTriangle size={13} className="mt-0.5 shrink-0" />
              {error}
            </p>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(body);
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
                  void send(body);
                }
              }}
              rows={1}
              placeholder={t("placeholder")}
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
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{t("codeWarning")}</p>
        </div>
      ) : (
        <div className="border-t border-slate-200 p-3 text-center text-corps text-slate-500 dark:border-slate-800 dark:text-slate-400">
          {/* Une clé INCONNUE ferme quand même : `motifDeFermeture` rend
              « autre » plutôt que `null`, pour ne pas prétendre que c'est
              ouvert quand le serveur dit que non. */}
          {motifDeFermeture(access.reason) === "litige"
            ? t("closed.dispute")
            : motifDeFermeture(access.reason) === "fenetre"
              ? t("closed.window")
              : t("closed.generic")}
        </div>
      )}
    </div>
  );
}
