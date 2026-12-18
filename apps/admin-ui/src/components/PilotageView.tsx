"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ApiError, apiFetch } from "@/lib/api";
import { dateTime, money, utcPeriodLabel } from "@/lib/format";
import type { CorridorsResponse, PilotageDrilldownResponse, PilotageMetric, PilotageSeriesPoint, PilotageSeriesResponse } from "@/lib/types";
import { isPermissionRefusal, useDenyPage } from "./PageAccess";
// R75.1 — la GÉOMÉTRIE sort de l'écran, parce que c'est la seule partie d'un
// graphique qui peut être FAUSSE : un `<path>` mal dessiné se voit, une échelle
// fausse SE CROIT. Le harnais du back-office ne rend aucun composant
// (A223/A224), donc une règle qu'on veut éprouver en sort — c'est aussi ce qui
// a écarté l'ajout d'une bibliothèque de graphiques, qui aurait dessiné dans un
// composant inéprouvable.
import {
  abscisse,
  barresDuGraphique,
  cadre,
  cheminDeLaCourbe,
  courbeEstInvisible,
  descriptionAccessible,
  descriptionAccessibleComparee,
  graduations,
  indexLePlusProche,
  libelleDePeriode,
  ordonnee,
  pasDesEtiquettes,
  plafondCommun,
  plafondDeLEchelle,
  type PointDeCourbe,
} from "@/lib/graphiques";

/* Une courbe = une mesure, une couleur (slot 1 de la palette validée), un seul axe. Agrandie : tableau dessous, clic = drill-down (D60 3A). */
type Metric = { key: PilotageMetric; label: string; hint: string; money?: boolean };
const ACTIVITY: Metric[] = [
  { key: "signups", label: "Inscriptions", hint: "comptes créés" },
  { key: "tripsPublished", label: "Trajets publiés", hint: "date de publication" },
  { key: "requests", label: "Demandes", hint: "réservations demandées" },
  { key: "accepted", label: "Acceptations", hint: "acceptées par le Voyageur" },
  { key: "delivered", label: "Livraisons", hint: "code de livraison validé" },
  { key: "completed", label: "Deals terminés", hint: "fin de transaction" },
  { key: "cancelled", label: "Annulations", hint: "deals annulés" },
  { key: "disputes", label: "Litiges", hint: "litiges ouverts" },
];
const FINANCE: Metric[] = [
  { key: "captured", label: "Encaissé", hint: "débits (captures)", money: true },
  { key: "refunded", label: "Remboursé", hint: "aux Expéditeurs, toutes causes", money: true },
  { key: "paidOut", label: "Versé aux Voyageurs", hint: "transferts partis", money: true },
  { key: "revenue", label: "Revenu reconnu", hint: "commission + prime des deals terminés", money: true },
  { key: "retention", label: "Retenues nées", hint: "annulations tardives", money: true },
];
const LINE = "#2a78d6";
/* R75.1 — la palette de la COMPARAISON. Huit teintes distinctes, dans l'ordre :
   une neuvième mesure réutiliserait une couleur, donc la comparaison est bornée
   à ce que l'œil sait distinguer. *Une légende de treize couleurs ne se lit pas.* */
const PALETTE = ["#2a78d6", "#d97706", "#059669", "#dc2626", "#7c3aed", "#0891b2", "#be185d", "#4d7c0f"] as const;

/* R75.1 — `periodLabel` a déménagé dans `lib/graphiques.ts` sous le nom
   `libelleDePeriode`, et y a gagné une correction : une semaine à cheval sur
   deux années porte désormais les DEUX (« 28 déc. 2026 → 3 janv. 2027 »), là où
   l'ancienne version écrivait « 28 déc. → 3 janv. 2027 » et laissait croire que
   le 28 décembre était de 2027. Un mensonge d'une seule journée est le plus
   difficile à repérer. */
const periodLabel = libelleDePeriode;

function valueOf(p: PilotageSeriesPoint, m: Metric, currency: string | null): number {
  if (!m.money) return p[m.key as keyof PilotageSeriesPoint] as number;
  const f = p.finance.find((x) => x.currencyCode === currency);
  if (!f) return 0;
  const map: Record<string, number> = { captured: f.capturedCents, refunded: f.refundedCents, paidOut: f.paidOutCents, revenue: f.revenueCents, retention: f.retentionCents };
  return map[m.key] ?? 0;
}

export default function PilotageView() {
  const [tab, setTab] = useState<"activity" | "finance">("activity");
  const [granularity, setGranularity] = useState<"week" | "month">("week");
  // R75.1 — la FORME et la VUE. Deux réglages, pas un : la forme dit comment on
  // lit UNE mesure (une courbe relie, une barre compte), la vue dit si on en
  // regarde une ou toutes. Les confondre obligerait à choisir entre « barres »
  // et « comparer ».
  const [forme, setForme] = useState<"courbe" | "barres">("courbe");
  const [vue, setVue] = useState<"grille" | "comparaison">("grille");
  const [months, setMonths] = useState(3);
  const [days, setDays] = useState(30);
  const [currency, setCurrency] = useState<string | null>(null);
  const deny = useDenyPage(); // décision du 15/09 : un refus de permission remplace la page entière
  const [series, setSeries] = useState<PilotageSeriesResponse | null>(null);
  const [corridors, setCorridors] = useState<CorridorsResponse | null>(null);
  const [expanded, setExpanded] = useState<PilotageMetric | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    setSeries(null);
    apiFetch<PilotageSeriesResponse>(`/admin/pilotage/series?granularity=${granularity}&months=${months}`).then(setSeries).catch((e) => (isPermissionRefusal(e) ? deny("Ton profil ne lit pas le pilotage.") : setErr(pilotageRefusal(e))));
  }, [granularity, months]);
  useEffect(() => {
    setCorridors(null);
    apiFetch<CorridorsResponse>(`/admin/pilotage/corridors?days=${days}`).then(setCorridors).catch((e) => (isPermissionRefusal(e) ? deny("Ton profil ne lit pas le pilotage.") : setErr(pilotageRefusal(e))));
  }, [days]);
  const currencies = useMemo(() => [...new Set((series?.points ?? []).flatMap((p) => p.finance.map((f) => f.currencyCode)))].sort(), [series]);
  useEffect(() => { if (!currency && currencies.length) setCurrency(currencies[0]); }, [currencies, currency]);
  /* D74 — taux sur TOUTE la période, recalculés depuis les cohortes : jamais une moyenne de pourcentages. */
  const rates = useMemo(() => {
    const pts = series?.points ?? [];
    const sum = (f: (p: PilotageSeriesPoint) => number) => pts.reduce((a, p) => a + f(p), 0);
    const accepted = sum((p) => p.requestsAccepted);
    const decided = accepted + sum((p) => p.requestsDeclined) + sum((p) => p.requestsExpired);
    const delivered = sum((p) => p.delivered);
    const disputed = sum((p) => p.deliveredDisputed);
    return {
      decided, accepted, delivered, disputed,
      acceptancePct: decided > 0 ? Math.round((accepted / decided) * 100) : null,
      disputePct: delivered > 0 ? Math.round((disputed / delivered) * 100) : null,
    };
  }, [series]);

  if (err) return <p className="mt-4 text-[13px] text-red-700">{err}</p>;
  const metrics = tab === "activity" ? ACTIVITY : FINANCE;
  const cur = currency ?? currencies[0] ?? "EUR";
  const points = series?.points ?? [];
  const expandedMetric = expanded ? [...ACTIVITY, ...FINANCE].find((m) => m.key === expanded) ?? null : null;
  /* R75.1 — UN SEUL constructeur de points, pour la grille ET la comparaison.
     Il était écrit en ligne dans le rendu ; recopié pour la comparaison, il
     aurait divergé au premier changement de libellé. *Une source de vérité que
     l'on n'importe pas est un commentaire* (D110) — ici, que l'on ne partage pas. */
  const pointsDeLaMesure = (m: Metric): PointDeCourbe[] =>
    points.map((p) => ({
      x: p.period,
      label: periodLabel(p, granularity),
      short: periodLabel(p, granularity, true),
      y: valueOf(p, m, cur),
    }));

  return (
    <div className="mt-4">
      {series && (
        <div className="grid grid-cols-3 gap-3">
          <Tile label="Comptes" v={String(series.totals.users)} />
          <Tile label="Voyageurs prêts (Stripe)" v={String(series.totals.carriersReady)} />
          <Tile label="Trajets publiés à venir" v={String(series.totals.tripsPublishedOpen)} />
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2 text-[12.5px]">
        <div className="flex gap-1 rounded-lg border border-slate-300 p-0.5">
          <button onClick={() => { setTab("activity"); setExpanded(null); }} className={`rounded-md px-3 py-1 ${tab === "activity" ? "bg-slate-900 text-white" : ""}`}>Activité</button>
          <button onClick={() => { setTab("finance"); setExpanded(null); }} className={`rounded-md px-3 py-1 ${tab === "finance" ? "bg-slate-900 text-white" : ""}`}>Finances</button>
        </div>
        <label className="ml-2 flex items-center gap-1">par
          <select value={granularity} onChange={(e) => { const g = e.target.value as "week" | "month"; setGranularity(g); setMonths(g === "week" ? 3 : 12); }} className="rounded-lg border border-slate-300 px-2 py-1.5">
            <option value="week">semaine</option><option value="month">mois</option>
          </select>
        </label>
        <label className="flex items-center gap-1">sur
          <select value={months} onChange={(e) => setMonths(Number(e.target.value))} className="rounded-lg border border-slate-300 px-2 py-1.5">
            {[1, 3, 6, 12, 24].map((m) => <option key={m} value={m}>{m} mois</option>)}
          </select>
        </label>
        {tab === "finance" && currencies.length > 1 && (
          <label className="flex items-center gap-1">devise
            <select value={cur} onChange={(e) => setCurrency(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-1.5">{currencies.map((c) => <option key={c} value={c}>{c}</option>)}</select>
          </label>
        )}
        {/* R75.1 — la FORME d'une mesure. Désactivée en comparaison : treize
            séries de barres superposées ne se lisent pas. */}
        <div className="flex gap-1 rounded-lg border border-slate-300 p-0.5" role="group" aria-label="Forme du graphique">
          <button onClick={() => setForme("courbe")} aria-pressed={forme === "courbe"} disabled={vue === "comparaison"} className={`rounded-md px-3 py-1 disabled:opacity-40 ${forme === "courbe" ? "bg-slate-900 text-white" : ""}`}>Courbe</button>
          <button onClick={() => setForme("barres")} aria-pressed={forme === "barres"} disabled={vue === "comparaison"} className={`rounded-md px-3 py-1 disabled:opacity-40 ${forme === "barres" ? "bg-slate-900 text-white" : ""}`}>Barres</button>
        </div>
        {/* R75.1 — la VUE : une mesure par cadre, ou toutes sur une échelle commune. */}
        <div className="flex gap-1 rounded-lg border border-slate-300 p-0.5" role="group" aria-label="Disposition">
          <button onClick={() => { setVue("grille"); setExpanded(null); }} aria-pressed={vue === "grille"} className={`rounded-md px-3 py-1 ${vue === "grille" ? "bg-slate-900 text-white" : ""}`}>Une par une</button>
          <button onClick={() => { setVue("comparaison"); setExpanded(null); }} aria-pressed={vue === "comparaison"} className={`rounded-md px-3 py-1 ${vue === "comparaison" ? "bg-slate-900 text-white" : ""}`}>Comparer</button>
        </div>
        {series && <span className="text-[11px] text-slate-400">calculé le {dateTime(series.generatedAt)}{series.cached ? " (cache)" : ""}</span>}
      </div>

      {!series ? <p className="mt-4 text-[13px] text-slate-500">Chargement…</p> : expandedMetric ? (
        <ExpandedChart metric={expandedMetric} points={points} currency={cur} granularity={granularity} onClose={() => setExpanded(null)} />
      ) : vue === "comparaison" ? (
        <div className="mt-3">
          <ComparaisonChart series={metrics.map((m) => ({ nom: m.label, points: pointsDeLaMesure(m) }))} unit={tab === "finance" ? cur : undefined} granularity={granularity} />
        </div>
      ) : (
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          {metrics.map((m) => (
            <LineChart key={m.key} title={m.label} hint={m.hint} points={pointsDeLaMesure(m)} unit={m.money ? cur : undefined} height={220} forme={forme} onExpand={() => setExpanded(m.key)} />
          ))}
        </div>
      )}

      {series && (
        <section className="mt-6">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Taux</h2>
          <p className="mt-1 text-[12px] text-slate-500">
            Chaque taux est calculé sur la <strong>cohorte</strong> : le sort d'une demande compte dans la période où elle a été faite, pas dans celle de la réponse.
            Une demande encore en attente, ou annulée par l'Expéditeur avant réponse, n'est décidée par personne et n'entre dans aucun taux. « — » signifie « pas de dénominateur », jamais zéro.
          </p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <Tile label={`Taux d'acceptation · ${rates.accepted} / ${rates.decided} demande(s) décidée(s)`} v={rates.acceptancePct != null ? `${rates.acceptancePct} %` : "—"} />
            <Tile label={`Taux de litige · ${rates.disputed} / ${rates.delivered} livraison(s)`} v={rates.disputePct != null ? `${rates.disputePct} %` : "—"} />
          </div>
          <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-[12.5px]">
              <thead className="bg-slate-50 text-left text-[10.5px] uppercase tracking-wider text-slate-500">
                <tr><th className="px-3 py-2">Période</th><th className="px-3 py-2 text-right">Décidées</th><th className="px-3 py-2 text-right">Acceptées</th><th className="px-3 py-2 text-right">Refusées</th><th className="px-3 py-2 text-right">Expirées</th><th className="px-3 py-2 text-right">Taux d'acceptation</th><th className="px-3 py-2 text-right">Livraisons</th><th className="px-3 py-2 text-right">Litiges</th><th className="px-3 py-2 text-right">Taux de litige</th></tr>
              </thead>
              <tbody>
                {points.length === 0 && <tr><td colSpan={9} className="px-3 py-6 text-center text-slate-500">Aucune période.</td></tr>}
                {points.map((p) => (
                  <tr key={p.period} className="border-t border-slate-100">
                    <td className="px-3 py-1.5 font-semibold">{periodLabel(p, granularity)}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{p.requestsAccepted + p.requestsDeclined + p.requestsExpired}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{p.requestsAccepted}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{p.requestsDeclined}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{p.requestsExpired}</td>
                    <td className="px-3 py-1.5 text-right font-semibold tabular-nums">{p.acceptanceRatePct != null ? `${p.acceptanceRatePct} %` : "—"}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{p.delivered}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{p.deliveredDisputed}</td>
                    <td className={`px-3 py-1.5 text-right font-semibold tabular-nums ${p.disputeRatePct != null && p.disputeRatePct >= 5 ? "text-amber-900" : ""}`}>{p.disputeRatePct != null ? `${p.disputeRatePct} %` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="mt-6">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Corridors</h2>
          <label className="ml-2 flex items-center gap-1 text-[12.5px]">sur
            <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="rounded-lg border border-slate-300 px-2 py-1.5">
              {[7, 30, 90, 365].map((d) => <option key={d} value={d}>{d} jours</option>)}
            </select>
          </label>
          {corridors && <span className="text-[11px] text-slate-400">{corridors.items.length} corridor(s){corridors.cached ? " · cache" : ""}</span>}
        </div>
        <p className="mt-1 text-[12px] text-slate-500">Un corridor avec des recherches sans résultat et aucun trajet est une demande sans offre : c'est là qu'il faut recruter des Voyageurs.</p>
        {!corridors ? <p className="mt-3 text-[13px] text-slate-500">Chargement…</p> : (
          <div className="mt-2 overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="w-full text-[12.5px]">
              <thead className="bg-slate-50 text-left text-[10.5px] uppercase tracking-wider text-slate-500">
                <tr><th className="px-3 py-2">Corridor</th><th className="px-3 py-2 text-right">Trajets</th><th className="px-3 py-2 text-right">Demandes</th><th className="px-3 py-2 text-right">Acceptées</th><th className="px-3 py-2 text-right">€/kg moyen</th><th className="px-3 py-2 text-right">Litiges</th><th className="px-3 py-2 text-right">Vues</th><th className="px-3 py-2 text-right">Recherches</th><th className="px-3 py-2 text-right">Sans résultat</th></tr>
              </thead>
              <tbody>
                {corridors.items.length === 0 && <tr><td colSpan={9} className="px-3 py-6 text-center text-slate-500">Aucune activité sur la période.</td></tr>}
                {corridors.items.map((c) => {
                  const gap = c.searchesNoResult > 0 && c.tripsPublished === 0;
                  return (
                    <tr key={c.key} className={`border-t border-slate-100 ${gap ? "bg-amber-50/60" : ""}`}>
                      <td className="px-3 py-2 font-semibold capitalize">{c.originCity}{c.originCountryCode ? ` (${c.originCountryCode})` : ""} → {c.destinationCity}{c.destinationCountryCode ? ` (${c.destinationCountryCode})` : ""}{gap && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">demande sans offre</span>}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{c.tripsPublished}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{c.requests}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{c.accepted}{c.acceptanceRatePct != null ? <span className="text-[10.5px] text-slate-400"> ({c.acceptanceRatePct} %)</span> : null}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{c.avgPricePerKgCents != null ? money(c.avgPricePerKgCents, c.currencyCode ?? "EUR") : "—"}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{c.disputes}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{c.views}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{c.searches}</td>
                      <td className={`px-3 py-2 text-right tabular-nums ${c.searchesNoResult > 0 ? "font-semibold text-amber-900" : ""}`}>{c.searchesNoResult}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

/** Recette § 5.17 — jamais « 500 : Internal… » : un refus du pilotage se dit en français. */
function pilotageRefusal(e: unknown): string {
  if (e instanceof ApiError && e.status === 403) return "Ton profil ne lit pas le pilotage.";
  if (e instanceof ApiError && e.status === 400) return "Période ou mesure invalide : recharge la page.";
  return "Le pilotage n'a pas pu être calculé. Recharge la page ; si le problème revient, préviens l'équipe technique.";
}

function Tile({ label, v }: { label: string; v: string }) {
  return <div className="rounded-xl border border-slate-200 bg-white p-3"><p className="text-xl font-black tabular-nums">{v}</p><p className="text-[11.5px] text-slate-600">{label}</p></div>;
}

/** Vue agrandie : courbe pleine largeur, tableau dessous, clic sur un point → liste des éléments (drill-down). */
function ExpandedChart({ metric, points, currency, granularity, onClose }: { metric: Metric; points: PilotageSeriesPoint[]; currency: string; granularity: "week" | "month"; onClose: () => void }) {
  const data = points.map((p) => ({ x: p.period, label: periodLabel(p, granularity), short: periodLabel(p, granularity, true), y: valueOf(p, metric, currency) }));
  const [selected, setSelected] = useState<string | null>(null);
  const [drill, setDrill] = useState<PilotageDrilldownResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    if (!selected) { setDrill(null); return; }
    setBusy(true); setErr(null);
    apiFetch<PilotageDrilldownResponse>(`/admin/pilotage/drilldown?metric=${metric.key}&granularity=${granularity}&period=${encodeURIComponent(selected)}`).then(setDrill).catch((e) => setErr(pilotageRefusal(e))).finally(() => setBusy(false));
  }, [selected, metric.key, granularity]);
  const unit = metric.money ? currency : undefined;
  const fmt = (y: number) => (unit ? money(y, unit) : String(y));
  const href = (it: { kind: string; id: string }) => (it.kind === "USER" ? `/users/${it.id}` : it.kind === "TRIP" ? `/trips/${it.id}` : `/deals/${it.id}`);
  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={onClose} className="rounded-lg border border-slate-300 px-3 py-1.5 text-[12.5px]">← Toutes les courbes</button>
        <span className="text-[12px] text-slate-500">Clique un point pour voir les éléments de la période.</span>
      </div>
      <div className="mt-3">
        <LineChart title={metric.label} hint={metric.hint} points={data} unit={unit} height={360} big onSelect={(x) => setSelected(x)} selected={selected} />
      </div>
      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-[12.5px]">
            <thead className="bg-slate-50 text-left text-[10.5px] uppercase tracking-wider text-slate-500"><tr><th className="px-3 py-2">Période</th><th className="px-3 py-2 text-right">{metric.label}</th><th className="px-3 py-2 text-right">Variation</th></tr></thead>
            <tbody>
              {data.map((d, i) => {
                const prev = i > 0 ? data[i - 1].y : null;
                const delta = prev == null ? null : d.y - prev;
                return (
                  <tr key={d.x} onClick={() => setSelected(d.x)} className={`cursor-pointer border-t border-slate-100 hover:bg-slate-50 ${selected === d.x ? "bg-blue-50" : ""}`}>
                    <td className="px-3 py-1.5 font-semibold">{d.label}<span className="ml-2 font-normal text-[10.5px] text-slate-400">{d.x}</span></td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{fmt(d.y)}</td>
                    <td className={`px-3 py-1.5 text-right tabular-nums ${delta == null ? "text-slate-400" : delta > 0 ? "text-emerald-700" : delta < 0 ? "text-red-700" : "text-slate-400"}`}>{delta == null ? "—" : `${delta > 0 ? "+" : ""}${unit ? money(delta, unit) : delta}`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3">
          <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{selected ? `Éléments · ${data.find((d) => d.x === selected)?.label ?? selected}` : "Éléments de la période"}</h3>
          {!selected && <p className="mt-2 text-[12.5px] text-slate-500">Sélectionne un point ou une ligne du tableau.</p>}
          {busy && <p className="mt-2 text-[12.5px] text-slate-500">Chargement…</p>}
          {err && <p className="mt-2 text-[12px] text-red-700">{err}</p>}
          {drill && !busy && (
            <>
              <p className="mt-1 text-[11.5px] text-slate-500">{drill.total} élément(s){drill.truncated ? " · 200 premiers affichés" : ""} · du {utcPeriodLabel(drill.periodStart, drill.periodEnd)} (UTC){metric.key === "refunded" ? " · un élément par remboursement" : ""}</p>
              {drill.items.length === 0 ? <p className="mt-2 text-[12.5px] text-slate-500">Rien sur cette période.</p> : (
                <ul className="mt-2 max-h-96 space-y-1 overflow-y-auto text-[12.5px]">
                  {drill.items.map((it) => (
                    <li key={`${it.kind}-${it.id}`} className="flex flex-wrap items-baseline gap-x-2 border-t border-slate-100 py-1">
                      <span className="rounded bg-slate-100 px-1.5 text-[10px] font-semibold uppercase">{it.kind === "USER" ? "compte" : it.kind === "TRIP" ? "trajet" : "deal"}</span>
                      <Link href={href(it)} className="font-semibold underline-offset-2 hover:underline">{it.label}</Link>
                      {it.status && <span className="font-mono text-[11px] text-slate-500">{it.status}</span>}
                      {it.amountCents != null && <span className="tabular-nums">{money(it.amountCents, it.currencyCode ?? "EUR")}</span>}
                      <span className="ml-auto text-[11px] text-slate-400">{dateTime(it.at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Courbe à une série : marques fines, axe unique, grille discrète, survol avec repère et infobulle, dernier point étiqueté, clic = sélection. */
/**
 * R75.1 — UN GRAPHIQUE, DEUX FORMES, ET TOUTE SA GÉOMÉTRIE ÉPROUVÉE.
 *
 * Plus une ligne de calcul ici : échelle, abscisses, chemin, barres,
 * graduations, point le plus proche et **description accessible** viennent de
 * `lib/graphiques.ts`, qui est pur et couvert par 41 fiches. Ce composant ne
 * fait plus que **peindre**.
 *
 * La forme `barres` répond à un défaut de lecture, pas à une envie : une courbe
 * relie des points, donc elle suggère une CONTINUITÉ entre deux semaines — or
 * « 12 inscriptions en S50 » et « 30 en S51 » sont deux comptages distincts,
 * pas une pente. *Une courbe sur des comptages discrets invente des valeurs
 * intermédiaires qui n'existent pas.*
 */
function LineChart({ title, hint, points, unit, height, big, forme = "courbe", onExpand, onSelect, selected }: { title: string; hint?: string; points: PointDeCourbe[]; unit?: string; height: number; big?: boolean; forme?: "courbe" | "barres"; onExpand?: () => void; onSelect?: (x: string) => void; selected?: string | null }) {
  const [hover, setHover] = useState<number | null>(null);
  const c = cadre(big ? 900 : 480, height, Boolean(unit));
  const plafond = plafondDeLEchelle(points.map((p) => p.y));
  const n = points.length;
  const px = (i: number) => abscisse(i, n, c);
  const py = (y: number) => ordonnee(y, plafond, c);
  const fmt = (y: number) => (unit ? money(y, unit) : String(y));
  const axis = (y: number) => (unit ? `${Math.round(y / 100)}` : String(Math.round(y)));
  const total = points.reduce((a, p) => a + p.y, 0);
  const last = points[n - 1];
  const fs = big ? 12 : 10;
  const barres = forme === "barres" ? barresDuGraphique(points, plafond, c) : [];
  // On passe un RATIO, pas des pixels : le `viewBox` et la largeur rendue
  // diffèrent, et c'est ce qui rend la fonction éprouvable hors navigateur.
  const vise = (clientX: number, el: SVGSVGElement) => { const r = el.getBoundingClientRect(); return indexLePlusProche((clientX - r.left) / r.width, n, c); };
  const pas = pasDesEtiquettes(n, 6);
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex items-baseline justify-between gap-2">
        <div><p className="text-[13px] font-semibold text-slate-800">{title}</p>{hint && <p className="text-[11px] text-slate-500">{hint}</p>}</div>
        <div className="flex items-center gap-2"><p className="text-[11.5px] text-slate-500">total {fmt(total)}</p>{onExpand && <button onClick={onExpand} className="rounded-md border border-slate-300 px-2 py-0.5 text-[11px]">Agrandir</button>}</div>
      </div>
      <svg viewBox={`0 0 ${c.largeur} ${c.hauteur}`} className="mt-1 w-full" style={{ minHeight: height }} role="img" aria-label={descriptionAccessible(title, points, fmt)}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => setHover(vise(e.clientX, e.currentTarget))}
        onClick={(e) => { if (onSelect && n > 0) { const i = vise(e.clientX, e.currentTarget); if (i >= 0) onSelect(points[i].x); } }}>
        {graduations(plafond, 5).map((v) => <g key={v}><line x1={c.margeGauche} x2={c.largeur - c.margeDroite} y1={py(v)} y2={py(v)} stroke="#e5e7eb" strokeWidth={1} /><text x={c.margeGauche - 6} y={py(v) + 4} fontSize={fs} textAnchor="end" fill="#6b7280">{axis(v)}{unit && v === plafond ? ` ${unit}` : ""}</text></g>)}
        {forme === "barres"
          ? barres.map((b) => <rect key={b.x} x={b.gauche} y={b.haut} width={b.largeur} height={b.hauteur} rx={2} fill={selected === b.x ? "#0b0b0b" : LINE} />)
          : n > 0 && <path d={cheminDeLaCourbe(points, plafond, c)} fill="none" stroke={LINE} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
        {/* ⛔ Une courbe d'UN seul point ne peint aucun segment : sans ce point,
            l'écran affirme « rien » alors que la donnée existe. */}
        {forme === "courbe" && courbeEstInvisible(points) && <circle cx={px(0)} cy={py(points[0].y)} r={5} fill={LINE} stroke="#fff" strokeWidth={2} />}
        {forme === "courbe" && points.map((p, i) => (selected === p.x ? <circle key={p.x} cx={px(i)} cy={py(p.y)} r={6} fill="#fff" stroke={LINE} strokeWidth={2} /> : null))}
        {forme === "courbe" && last && n > 1 && <circle cx={px(n - 1)} cy={py(last.y)} r={4} fill={LINE} stroke="#fff" strokeWidth={2} />}
        {last && <text x={px(n - 1)} y={py(last.y) - 8} fontSize={fs + 1} textAnchor="end" fill="#0b0b0b" fontWeight={600}>{fmt(last.y)}</text>}
        {points.map((p, i) => (i % pas === 0 || i === n - 1 ? <text key={p.x} x={px(i)} y={c.hauteur - 8} fontSize={fs - 1} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fill="#6b7280">{big ? p.label : p.short}</text> : null))}
        {hover != null && hover >= 0 && points[hover] && (
          <g>
            <line x1={px(hover)} x2={px(hover)} y1={c.margeHaut} y2={c.hauteur - c.margeBas} stroke="#9ca3af" strokeWidth={1} strokeDasharray="3 3" />
            <circle cx={px(hover)} cy={py(points[hover].y)} r={5} fill={LINE} stroke="#fff" strokeWidth={2} />
            <rect x={Math.min(px(hover) + 8, c.largeur - 190)} y={c.margeHaut} width={180} height={38} rx={6} fill="#0b0b0b" opacity={0.92} />
            <text x={Math.min(px(hover) + 14, c.largeur - 184)} y={c.margeHaut + 15} fontSize={fs} fill="#fff">{points[hover].label}</text>
            <text x={Math.min(px(hover) + 14, c.largeur - 184)} y={c.margeHaut + 31} fontSize={fs + 1} fill="#fff" fontWeight={700}>{fmt(points[hover].y)}</text>
          </g>
        )}
      </svg>
    </div>
  );
}

/**
 * R75.1 — LA COMPARAISON : CE QUI MANQUAIT VRAIMENT.
 *
 * Treize mesures, treize graphiques, **une page de petites courbes qu'on ne
 * peut pas confronter**. Le retour « il me manque une visualisation de type
 * Grafana » désigne d'abord cela : voir plusieurs mesures ENSEMBLE.
 *
 * ⛔ **Et une comparaison se fait sur UNE échelle, jamais deux.** Deux séries
 * dessinées chacune à la sienne atteignent le même sommet, et l'œil conclut
 * qu'elles varient ensemble : 3 litiges et 3 000 inscriptions se liraient comme
 * un même mouvement. `plafondCommun` l'interdit, et une fiche pose exactement
 * ce cas.
 *
 * ⚠️ Conséquence assumée, écrite plutôt que subie : sur une échelle commune,
 * **une petite mesure devient presque plate**. C'est la vérité du rapport
 * d'échelle, pas un défaut d'affichage — d'où le total rappelé par série dans
 * la légende, et le bouton « Agrandir » qui garde l'échelle propre à chacune.
 */
function ComparaisonChart({ series, unit, granularity }: { series: Array<{ nom: string; points: PointDeCourbe[] }>; unit?: string; granularity: "week" | "month" }) {
  const [hover, setHover] = useState<number | null>(null);
  const visibles = series.filter((s) => s.points.length > 0).slice(0, PALETTE.length);
  const c = cadre(900, 320, Boolean(unit));
  const plafond = plafondCommun(visibles.map((s) => s.points));
  const n = Math.max(0, ...visibles.map((s) => s.points.length));
  const fmt = (y: number) => (unit ? money(y, unit) : String(y));
  const axis = (y: number) => (unit ? `${Math.round(y / 100)}` : String(Math.round(y)));
  const reference = visibles[0]?.points ?? [];
  const vise = (clientX: number, el: SVGSVGElement) => { const r = el.getBoundingClientRect(); return indexLePlusProche((clientX - r.left) / r.width, n, c); };
  const pas = pasDesEtiquettes(n, 8);
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <p className="text-[13px] font-semibold text-slate-800">Toutes les mesures, sur une seule échelle</p>
          <p className="text-[11px] text-slate-500">par {granularity === "week" ? "semaine" : "mois"} — une échelle commune, sinon la comparaison ment</p>
        </div>
      </div>
      <svg viewBox={`0 0 ${c.largeur} ${c.hauteur}`} className="mt-1 w-full" style={{ minHeight: 320 }} role="img" aria-label={descriptionAccessibleComparee("Comparaison", visibles, fmt)}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => setHover(vise(e.clientX, e.currentTarget))}>
        {graduations(plafond, 5).map((v) => <g key={v}><line x1={c.margeGauche} x2={c.largeur - c.margeDroite} y1={ordonnee(v, plafond, c)} y2={ordonnee(v, plafond, c)} stroke="#e5e7eb" strokeWidth={1} /><text x={c.margeGauche - 6} y={ordonnee(v, plafond, c) + 4} fontSize={11} textAnchor="end" fill="#6b7280">{axis(v)}{unit && v === plafond ? ` ${unit}` : ""}</text></g>)}
        {visibles.map((s, k) => <path key={s.nom} d={cheminDeLaCourbe(s.points, plafond, c)} fill="none" stroke={PALETTE[k]} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />)}
        {visibles.map((s, k) => (courbeEstInvisible(s.points) ? <circle key={`p-${s.nom}`} cx={abscisse(0, s.points.length, c)} cy={ordonnee(s.points[0].y, plafond, c)} r={4} fill={PALETTE[k]} /> : null))}
        {reference.map((p, i) => (i % pas === 0 || i === n - 1 ? <text key={p.x} x={abscisse(i, n, c)} y={c.hauteur - 8} fontSize={11} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fill="#6b7280">{p.short}</text> : null))}
        {hover != null && hover >= 0 && reference[hover] && (
          <line x1={abscisse(hover, n, c)} x2={abscisse(hover, n, c)} y1={c.margeHaut} y2={c.hauteur - c.margeBas} stroke="#9ca3af" strokeWidth={1} strokeDasharray="3 3" />
        )}
      </svg>
      {/* La légende porte la COULEUR, le NOM et la valeur de la période survolée :
          sur une échelle commune, une courbe basse est illisible au pixel près —
          c'est le chiffre qui la rend lisible, pas le trait. */}
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px]">
        {visibles.map((s, k) => (
          <li key={s.nom} className="flex items-center gap-1.5">
            <span aria-hidden className="inline-block h-2 w-4 rounded-sm" style={{ backgroundColor: PALETTE[k] }} />
            <span className="text-slate-700">{s.nom}</span>
            <span className="text-slate-500">
              {hover != null && hover >= 0 && s.points[hover] ? fmt(s.points[hover].y) : fmt(s.points.reduce((a, p) => a + p.y, 0))}
            </span>
          </li>
        ))}
      </ul>
      {series.length > PALETTE.length && (
        <p className="mt-1 text-[11px] text-slate-500">
          {series.length - PALETTE.length} mesure(s) non tracée(s) : la palette compte {PALETTE.length} teintes distinguables, et une légende de treize couleurs ne se lit pas.
        </p>
      )}
    </div>
  );
}
