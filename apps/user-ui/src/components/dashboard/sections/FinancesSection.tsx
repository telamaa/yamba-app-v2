"use client";

/**
 * Finances — Paiements (Expéditeur) + Portefeuille (Voyageur), données RÉELLES (A83/A84)
 * =======================================================================================
 * Tout vient de GET /me/wallet (totaux calculés serveur — décision 2A) ;
 * le front affiche, ne recalcule rien. Trois cartes + une liste par onglet
 * (décision 4A), bandeau « finalise ton compte Stripe » quand un versement
 * est bloqué, bouton vers le tableau de bord Stripe Express (3A).
 * Passé sous next-intl (espace `finances`, 5A) — fin du `isFr` inline.
 */

import { useEffect, useState } from "react";
import { CreditCard, ExternalLink, Wallet } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { useRouter } from "@/i18n/navigation";
import apiClient from "@/lib/api-client";
import useUser from "@/hooks/useUser";
import { useWallet } from "@/hooks/useWallet";
import { DashboardCopy } from "@/app/[locale]/dashboard/dashboard.copy";
import SectionHeader from "@/components/dashboard/SectionHeader";
import { EmptyState, RowSkeleton, StatCard, StatCardSkeleton } from "@/components/dashboard/DashboardUI";
import PayoutBlockedBanner from "@/components/dashboard/trips/PayoutBlockedBanner";
import SudoGate from "@/components/dashboard/sections/SudoGate";
import { isSudoRequired } from "@/services/account.api";
// R62 lot 2 / D341 — le composant Virements de Stripe, DANS Yamba. Chargé à la demande : le script
// de Connect ne doit pas peser sur le portefeuille de l'Expéditeur, qui n'a pas de RIB.
import dynamic from "next/dynamic";
import { USAGE_DU_RIB } from "@/lib/stripe/virements-integres";
import { peutMonterUnComposantConnect } from "@/lib/stripe/connect-integre";
const VirementsIntegres = dynamic(() => import("@/components/dashboard/sections/VirementsIntegres"), { ssr: false });
import { PaymentRow, PayoutRow, formatCents } from "@/components/dashboard/finances/WalletRows";

import { lireLeCodeDErreur } from "@/lib/api/refus-de-l-api";
import { COMMANDE_COMPACTE } from "@/lib/boutons/cible-tactile";
import {
  TOUTES_LES_PERIODES,
  libelleDeLaPeriode,
  periodesAProposer,
} from "@/lib/finances/periodes"; // R42 / D328
type FinancesTab = "payments" | "wallet";

export default function FinancesSection({ copy }: { copy: DashboardCopy }) {
  const t = useTranslations("finances");
  const locale = useLocale();
  const router = useRouter();
  const { user } = useUser();
  const isCarrier = Boolean(user?.roles?.includes("CARRIER"));
  // ANO-WEB-103 (chapitre 7) : `useState(isCarrier ? … : …)` n'était évalué qu'au MONTAGE, avant que le membre soit
  // chargé — un Voyageur qui ouvrait Finances directement restait sur « Paiements » (vide), sans ses gains ni le lien
  // Stripe. L'onglet est désormais DÉRIVÉ tant que le membre n'a rien choisi.
  const [choix, setTab] = useState<FinancesTab | null>(null);
  const tab: FinancesTab = choix ?? (isCarrier ? "wallet" : "payments");
  /**
   * **R42 / D328 — la période.** Elle fait partie de la clé de cache du hook :
   * deux périodes sont deux réponses, et un total de juin sous l'étiquette de
   * juillet serait pire qu'un écran vide.
   */
  const [periode, setPeriode] = useState<string>(TOUTES_LES_PERIODES);
  const { data, isPending, isError, refetch } = useWallet({ period: periode });

  /**
   * **Les chips sont une NAVIGATION, les totaux sont la RÉPONSE** — et les deux
   * n'ont pas le même droit à la latence. La rangée est donc MÉMORISÉE (elle ne
   * disparaît pas pendant le chargement), là où les totaux n'affichent jamais
   * rien tant que la nouvelle période n'est pas revenue. *Garder l'ancienne
   * réponse sous la nouvelle étiquette serait exactement le mensonge qu'on
   * cherche à éviter.*
   *
   * `availablePeriods` est calculé par le serveur sur la projection NON filtrée :
   * la liste ne se referme donc pas derrière la période choisie.
   */
  const [moisConnus, setMoisConnus] = useState<string[]>([]);
  const moisServis = data ? (tab === "wallet" ? data.carrier.availablePeriods : data.shipper.availablePeriods) : null;
  useEffect(() => {
    if (moisServis && moisServis.length > 0) setMoisConnus(moisServis);
  }, [moisServis?.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps
  const periodes = periodesAProposer(moisServis ?? moisConnus);

  const chipBase = `${COMMANDE_COMPACTE} rounded-full px-3.5 py-1.5 text-corps font-semibold transition-colors `;
  const chipActive = "bg-slate-900 text-white dark:bg-white dark:text-slate-900";
  const chipInactive = "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700";

  return (
    <div>
      <SectionHeader section="finances" subtitle={t("subtitle")} />
      <div className="mb-5 flex gap-2">
        {(["wallet", "payments"] as FinancesTab[]).map((k) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={chipBase + (tab === k ? chipActive : chipInactive)}>
            {t(`tabs.${k}`)}
          </button>
        ))}
      </div>

      {/* **R43.2 ② / D332 — LA PÉRIODE EST UN MENU, PLUS UNE RANGÉE.**
          La rangée couchait à l'horizontale une liste HIÉRARCHIQUE (une année,
          puis ses mois) : *trois granularités alignées à plat, sans dire qu'elles
          s'emboîtent*. Le contrôle du web est celui que **le navigateur** sert —
          un `<select>` —, pas celui qu'on dessine : il ouvre la liste native du
          système, gère le clavier, le lecteur d'écran et le défilement tout seul.

          Elle n'apparaît que s'il y a plus d'un choix : *une porte qui ne mène
          qu'à l'endroit où l'on est déjà n'est pas une porte* (A205). */}
      {periodes.length > 1 && (
        <div className="mb-5">
          <label htmlFor="periode-des-finances" className="sr-only">
            {t("period.label")}
          </label>
          <select
            id="periode-des-finances"
            value={periode}
            onChange={(e) => setPeriode(e.target.value)}
            className={`${COMMANDE_COMPACTE} rounded-full border border-slate-300 bg-white px-3.5 py-1.5 text-corps font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white`}
          >
            {periodes.map((p) => (
              <option key={p || "tout"} value={p}>
                {libelleDeLaPeriode(p, locale, t("period.all"))}
              </option>
            ))}
          </select>
        </div>
      )}

      {isPending ? (
        /* Skeleton fidèle : les trois cartes de totaux puis les rangées — plus de texte « Chargement… » */
        <div className="space-y-5" aria-busy="true">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatCardSkeleton />
            <StatCardSkeleton />
            <StatCardSkeleton />
          </div>
          <div className="space-y-2">
            {[0, 1, 2, 3].map((i) => (
              <RowSkeleton key={i} />
            ))}
          </div>
        </div>
      ) : isError || !data ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-corps text-red-800 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
          {t("error")}{" "}
          <button type="button" onClick={() => void refetch()} className="font-semibold underline">
            {t("retry")}
          </button>
        </div>
      ) : tab === "wallet" ? (
        <WalletTab data={data.carrier} isCarrier={isCarrier} locale={locale} sudoCopy={copy.sudo} periodeActive={periode !== TOUTES_LES_PERIODES} onBecomeCarrierAction={() => router.push("/carrier/onboarding")} />
      ) : (
        <PaymentsTab data={data.shipper} locale={locale} periodeActive={periode !== TOUTES_LES_PERIODES} onSearchAction={() => router.push("/search")} />
      )}
    </div>
  );
}

/* ── Portefeuille Voyageur ───────────────────────────────────── */

function WalletTab({ data, isCarrier, locale, sudoCopy, onBecomeCarrierAction, periodeActive }: {
  periodeActive: boolean;
  sudoCopy: DashboardCopy["sudo"];
  data: { upcomingCents: number; pendingCents: number; blockedCents: number; sentCents: number; sentThisMonthCents: number | null; currencyCode: string; items: Parameters<typeof PayoutRow>[0]["item"][]; bank?: BankLeg | null };
  isCarrier: boolean;
  locale: string;
  onBecomeCarrierAction: () => void;
}) {
  const t = useTranslations("finances.wallet");
  // Les mots de la période vivent au niveau de `finances`, pas de l'onglet : ils
  // servent les DEUX onglets (D110).
  const tp = useTranslations("finances");
  const [opening, setOpening] = useState(false);
  const cur = data.currencyCode;

  const [stripeGate, setStripeGate] = useState(false); // D65 1A — l'IBAN vit chez Stripe : geste sensible

  /**
   * **R62 LOT 2 — LE RIB SE CHANGE ICI, SANS QUITTER YAMBA.**
   *
   * `montrerLesVirements` n'est vrai qu'APRÈS un premier secret obtenu : *un cadre qu'on affiche
   * avant de savoir s'il peut se remplir est une boîte vide* (défaut déjà payé par `StepPayment`).
   * Tant qu'il est faux, le bloc du tableau de bord hébergé reste la porte — **le repli n'est pas
   * retiré, il est dépassé.**
   */
  const [montrerLesVirements, setMontrerLesVirements] = useState(false);
  const [echecDesVirements, setEchecDesVirements] = useState(false);

  /**
   * ⚠️ **Stripe RAPPELLE cette fonction quand la session expire** — elle doit donc rester
   * appelable, et non « jouée une fois puis oubliée ». Si la fenêtre sudo s'est refermée entre
   * deux appels, le serveur répond 403 et la porte se rouvre : *un secret qui se renouvelle
   * renouvelle aussi sa condition.*
   */
  const demanderLeSecret = async (): Promise<string> => {
    const res = await apiClient.post<{ success: boolean; clientSecret: string }>(
      "/carrier/account-session",
      { usage: USAGE_DU_RIB },
      { requireAuth: true },
    );
    return res.data.clientSecret;
  };

  const ouvrirLesVirements = async () => {
    if (opening) return;
    setOpening(true);
    try {
      await demanderLeSecret(); // la porte se joue ICI, pas dans le composant tiers
      setStripeGate(false);
      setEchecDesVirements(false);
      setMontrerLesVirements(true);
    } catch (e) {
      if (isSudoRequired(e)) setStripeGate(true);
      else if (lireLeCodeDErreur(e) === "STRIPE_ACCOUNT_MISSING") toast.info(t("stripeMissing"));
      else setEchecDesVirements(true); // le repli hébergé reste disponible — on ne crie pas
    } finally {
      setOpening(false);
    }
  };

  const openStripe = async () => {
    if (opening) return;
    setOpening(true);
    try {
      const res = await apiClient.post<{ success: boolean; url: string }>("/carrier/stripe/dashboard-link", {}, { requireAuth: true });
      setStripeGate(false);
      window.open(res.data.url, "_blank", "noopener,noreferrer");
    } catch (e) {
      if (isSudoRequired(e)) setStripeGate(true);
      // R30.6 (D297) — un seul lecteur de refus pour tout le site.
      else if (lireLeCodeDErreur(e) === "STRIPE_ACCOUNT_MISSING") toast.info(t("stripeMissing"));
      else toast.error(t("stripeError"));
    } finally {
      setOpening(false);
    }
  };

  /**
   * **R42 / D328 — « rien du tout » et « rien CE mois-là » ne sont pas le même
   * vide.** Proposer « deviens Voyageur » à un Voyageur qui a simplement filtré
   * un mois creux serait répondre à côté — et une liste vide se lit « tu n'as
   * rien gagné ». La construction rend ce cas quasi impossible (le sélecteur ne
   * propose que des mois qui ont une ligne), mais *un cas rare non traité est un
   * cas traité par hasard.*
   */
  if (data.items.length === 0) {
    return periodeActive ? (
      <EmptyState icon={Wallet} title={tp("period.noneTitle")} description={tp("period.none")} />
    ) : (
      <EmptyState
        icon={Wallet}
        title={t("empty.title")}
        description={isCarrier ? t("empty.text") : t("empty.notCarrier")}
        actionLabel={isCarrier ? undefined : t("empty.cta")}
        onAction={isCarrier ? undefined : onBecomeCarrierAction}
      />
    );
  }

  return (
    <div className="space-y-5">
      <PayoutBlockedBanner />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {stripeGate && <div className="md:col-span-3"><SudoGate copy={sudoCopy} onVerifiedAction={openStripe} onCancelAction={() => setStripeGate(false)} /></div>}
        <StatCard label={t("stats.upcoming")} value={formatCents(data.upcomingCents, cur, locale)} change={t("stats.upcomingHint")} />
        <StatCard
          label={t("stats.sent")}
          value={formatCents(data.sentCents, cur, locale)}
          /* D328 — `null` quand une période est choisie : « ce mois » dedans ne
             veut rien dire, et la mention disparaît plutôt que de dire deux
             choses. *Dire moins, jamais faux.* */
          change={
            data.sentThisMonthCents !== null && data.sentThisMonthCents > 0
              ? t("stats.sentThisMonth", { amount: formatCents(data.sentThisMonthCents, cur, locale) })
              : undefined
          }
        />
        <StatCard label={t("stats.pending")} value={formatCents(data.pendingCents, cur, locale)} change={t("stats.pendingHint")} />
      </div>

      {/* R41.13 ③ — L'ÉTAPE QUE « ENVOYÉ » NE SAVAIT PAS DIRE. `SENT` s'arrête au
          solde Stripe du Voyageur ; le virement vers SA banque était invisible,
          et Yamba ne pouvait même pas l'apprendre (elle n'écoutait que l'échec).
          Le bloc est au niveau du portefeuille, jamais par ligne : *Stripe agrège*
          les virements, et l'écrire par réservation serait écrire N fois le même
          fait. */}
      {isCarrier && data.bank && <BankLegCard bank={data.bank} />}

      {/* R62 lot 2 — le composant intégré, une fois le secret obtenu. Il REMPLACE le bloc du
          tableau de bord hébergé plutôt que de s'ajouter à côté : *deux portes vers le même geste,
          affichées ensemble, obligent le Voyageur à choisir sans savoir sur quoi.* */}
      {isCarrier && montrerLesVirements && (
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950">
          <VirementsIntegres
            fetchClientSecretAction={demanderLeSecret}
            onLoadErrorAction={() => {
              // *Un échec silencieux est une boîte vide* : on retombe sur le repli hébergé.
              setMontrerLesVirements(false);
              setEchecDesVirements(true);
            }}
          />
        </div>
      )}

      {isCarrier && !montrerLesVirements && (
        <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-corps text-slate-600 dark:text-slate-400">
            {echecDesVirements ? t("ribIndisponible") : t("stripeHint")}
          </p>
          {/* Le bouton du RIB intégré n'apparaît que si la clé publiable existe : *un geste qui ne
              peut pas aboutir ne s'affiche pas* (A209). Sinon seul le repli hébergé reste. */}
          {peutMonterUnComposantConnect(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY) && !echecDesVirements && (
            <button
              type="button"
              onClick={ouvrirLesVirements}
              disabled={opening}
              className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl bg-mango px-3.5 text-corps font-semibold text-mango-ink hover:bg-mango-hover disabled:opacity-60"
            >
              <Wallet size={13} aria-hidden="true" />
              {t("ribCta")}
            </button>
          )}
          <button
            type="button"
            // ANO-WEB-104 (chapitre 7) : le bouton testait `carrierPage.stripeAccountId`, que /auth/me ne sert JAMAIS (liste
            // blanche) — tous les Voyageurs voyaient « Finalise d'abord ton compte Stripe », le serveur n'était jamais appelé.
            // Le serveur décide (porte par code, puis STRIPE_ACCOUNT_MISSING) ; le front traduit.
            onClick={openStripe}
            disabled={opening}
            className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 text-corps font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <ExternalLink size={13} aria-hidden="true" />
            {t("stripeCta")}
          </button>
        </div>
      )}

      <div className="space-y-2">
        {data.items.map((item) => (
          <PayoutRow key={item.bookingId} item={item} />
        ))}
      </div>
    </div>
  );
}

/* ── Paiements Expéditeur ────────────────────────────────────── */

function PaymentsTab({ data, locale, onSearchAction, periodeActive }: {
  periodeActive: boolean;
  data: { heldCents: number; spentCents: number; refundedCents: number; currencyCode: string; items: Parameters<typeof PaymentRow>[0]["item"][] };
  locale: string;
  onSearchAction: () => void;
}) {
  const t = useTranslations("finances.payments");
  const tp = useTranslations("finances");
  const cur = data.currencyCode;
  if (data.items.length === 0) {
    // Voir WalletTab : « rien du tout » et « rien CE mois-là » ne sont pas le même vide.
    return periodeActive ? (
      <EmptyState icon={CreditCard} title={tp("period.noneTitle")} description={tp("period.none")} />
    ) : (
      <EmptyState icon={CreditCard} title={t("empty.title")} description={t("empty.text")} actionLabel={t("empty.cta")} onAction={onSearchAction} />
    );
  }
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label={t("stats.held")} value={formatCents(data.heldCents, cur, locale)} change={t("stats.heldHint")} />
        <StatCard label={t("stats.spent")} value={formatCents(data.spentCents, cur, locale)} />
        <StatCard label={t("stats.refunded")} value={formatCents(data.refundedCents, cur, locale)} />
      </div>
      <div className="space-y-2">
        {data.items.map((item) => (
          <PaymentRow key={item.bookingId} item={item} />
        ))}
      </div>
    </div>
  );
}

/* ══ R41.13 ③ — l'étape bancaire ══════════════════════════════ */

type BankLeg = {
  state: string;
  last4: string | null;
  lastPayoutAt: string | null;
  accountChangedAt: string | null;
};

/**
 * **Le front TRADUIT une clé, il ne recompose rien.** C'est la doctrine du
 * portefeuille depuis A83, et elle vaut doublement ici : l'état se dérive de
 * l'axe B côté serveur (`libelleDeLaBanque`), qui est le seul à connaître les
 * champs de `CarrierPage`.
 *
 * Les quatre derniers chiffres servent une seule chose : **reconnaître SON
 * compte**. Jamais l'IBAN — *on ne redonne pas une donnée pour prouver qu'on
 * l'a.*
 */
function BankLegCard({ bank }: { bank: BankLeg }) {
  /**
   * ⛔ **R77.5 — LES MOTS DE LA BANQUE ONT UN SEUL DOMICILE, et ce n'est plus
   * ici.** `finances.json#bank` portait **neuf clés identiques mot pour mot** à
   * `banque.json`, que le téléphone lit depuis R43.1. R77.4 en a créé une
   * TROISIÈME copie côté site sans le voir ; la mesure l'a dit (9 communes,
   * 0 texte différent) et les trois sont fondues en une.
   *
   * *Deux copies des mêmes phrases divergent* (D110) — et celle-ci était déjà
   * en train de le faire : `finances#bank` avait gagné `lastPayoutAt` et
   * `changedAt` que `banque.json` n'avait pas, donc **le téléphone ne pouvait
   * pas afficher la date d'arrivée** alors que le serveur la sert.
   */
  const t = useTranslations("banque");
  const locale = useLocale();
  const date = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "long" }) : null;

  const quand = date(bank.lastPayoutAt);
  const change = date(bank.accountChangedAt);
  // La date du changement n'a de sens QUE pendant la vérification : ailleurs,
  // elle raconte un événement sans rapport avec l'attente du moment.
  const montrerLeChangement = bank.state === "bankVerification" && change !== null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-950">
      <p className="text-corps font-semibold text-slate-900 dark:text-white">{t("title")}</p>
      <p className="mt-1 text-corps text-slate-600 dark:text-slate-400">{t(bank.state)}</p>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
        {bank.last4 && <span>{t("last4", { last4: bank.last4 })}</span>}
        {quand && <span>{t("lastPayoutAt", { date: quand })}</span>}
        {montrerLeChangement && <span>{t("changedAt", { date: change })}</span>}
      </div>
    </div>
  );
}
