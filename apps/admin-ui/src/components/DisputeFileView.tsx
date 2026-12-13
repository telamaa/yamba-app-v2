/**
 * DisputeFileView.tsx — le dossier de médiation, lecture seule (C-PR1)
 * ====================================================================
 * Quatre blocs : chronologie, argent, les deux parties (faits de réputation),
 * preuves (déclaration → prise en charge → jalons → remise → litige).
 * La consultation est journalisée côté serveur (DISPUTE_VIEWED).
 */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch, ApiError } from "@/lib/api";
import { CATEGORY_LABEL, GARANTIE_BLOCAGE_LABEL, GARANTIE_DETERMINE_LABEL, GARANTIE_TIER_LABEL, OUTCOME_LABEL, PARCEL_CATEGORY_LABEL, PAYOUT_STATUS_LABEL, RESOLUTION_LABEL, RETENTION_DISPOSITION_LABEL, STEP_LABEL, dateTime, money } from "@/lib/format";
import DecisionForm from "./DecisionForm";
import { can } from "@/lib/permissions";
import type { AdminMe } from "@/lib/types";
import type { AdminDisputeFile, Party } from "@/lib/types";

export default function DisputeFileView({ bookingId }: { bookingId: string }) {
  const [file, setFile] = useState<AdminDisputeFile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [me, setMe] = useState<AdminMe | null>(null);

  useEffect(() => {
    apiFetch<AdminMe>("/admin/me").then(setMe).catch(() => undefined);
  }, []);

  const [version, setVersion] = useState(0);
  useEffect(() => {
    apiFetch<AdminDisputeFile>(`/admin/disputes/${bookingId}`)
      .then(setFile)
      // A160 : un dossier tranché se relit ; un 404 ne concerne plus qu'un deal jamais passé en médiation.
      .catch((e) => setError(e instanceof ApiError && e.status === 404 ? "Ce deal n'est jamais passé en médiation." : e.message));
  }, [bookingId, version]);

  if (error) return <p className="text-[13px] text-red-700">{error}</p>;
  if (!file) return <p className="text-[13px] text-slate-500">Chargement du dossier…</p>;

  const cur = file.money.currencyCode;
  return (
    <div className="max-w-5xl">
      <Link href="/disputes" className="text-[12.5px] text-slate-500 hover:underline">← À arbitrer</Link>
      <div className="mt-2 flex flex-wrap items-baseline gap-3">
        <h1 className="text-xl font-bold">{file.kind === "DISPUTE" ? file.dispute?.ticketNumber ?? "Litige" : "Retenue à arbitrer"}</h1>
        <span className="text-[13px] text-slate-500">{file.corridor.originCity} → {file.corridor.destinationCity} · {file.status}</span>
      </div>
      {file.dispute && !file.dispute.resolution && (
        <p className={`mt-1 rounded-lg px-3 py-2 text-[12.5px] ${file.dispute.carrierStatement ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
          {file.dispute.carrierStatement
            ? `Version du Voyageur reçue le ${dateTime(file.dispute.carrierStatement.respondedAt)} — décision possible.`
            : `Version du Voyageur attendue jusqu'au ${dateTime(file.dispute.responseDeadlineAt)} — ${file.canDecide ? "délai passé, décision possible sans sa version." : "décision possible dès sa réponse ou à l'échéance."}`}
        </p>
      )}

      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <Card title="Chronologie">
          <Row k="Demande" v={dateTime(file.timeline.requestedAt)} />
          <Row k="Acceptation" v={dateTime(file.timeline.acceptedAt)} />
          <Row k="Départ du trajet" v={dateTime(file.timeline.departureAt)} />
          <Row k="Prise en charge" v={dateTime(file.timeline.pickedUpAt)} />
          <Row k="Remise" v={dateTime(file.timeline.deliveredAt)} />
          {file.timeline.disputedAt && <Row k="Signalement" v={dateTime(file.timeline.disputedAt)} />}
          {file.timeline.closedAt && <Row k={`Fermé (${file.timeline.closedBy ?? "?"})`} v={dateTime(file.timeline.closedAt)} />}
          {file.timeline.cancelReason && <Row k="Motif d'annulation" v={file.timeline.cancelReason} />}
        </Card>

        <Card title="Argent">
          {/* Recette § 5.12 (ANO-ADM-29) — le Support lit la chronologie mais pas l'argent : le lien dit ce qu'il ouvre.
              ANO-ADM-85 (§ 6) — « rapprochement fournisseur » : le libellé du § 5.13 (en local c'est Fake, pas Stripe). */}
          <Link href={`/deals/${bookingId}`} className="text-[12px] underline">{can(me?.adminRoles, "finances.read") ? "Fiche argent complète (chronologie, rapprochement fournisseur)" : "Chronologie du deal (événements, notifications, emails)"}</Link>
          <Row k="Payé par l'Expéditeur" v={money(file.money.totalShipperCents, cur)} />
          <Row k="Net Voyageur" v={money(file.money.transportCents, cur)} />
          <Row k="Commission Yamba" v={money(file.money.commissionCents, cur)} />
          {file.money.premiumCents > 0 && <Row k="Prime protection" v={money(file.money.premiumCents, cur)} />}
          <Row k="Capturé" v={dateTime(file.money.capturedAt)} />
          <Row k="Versement" v={file.money.payoutStatus ? PAYOUT_STATUS_LABEL[file.money.payoutStatus] ?? file.money.payoutStatus : "—"} />
          {file.money.refundAmountCents != null && <Row k="Remboursé" v={`${money(file.money.refundAmountCents, cur)} · ${dateTime(file.money.refundedAt)}`} />}
          {file.money.retentionCents != null && <Row k="Retenue" v={`${money(file.money.retentionCents, cur)} · ${file.money.retentionDisposition ? RETENTION_DISPOSITION_LABEL[file.money.retentionDisposition] ?? file.money.retentionDisposition : "—"}`} />}
        </Card>

        {/* GAR-06 (R41.10) — LE PLAFOND QUE LA GARANTIE OPPOSE AU MÉDIATEUR.
            Il manquait : le dossier servait la prime encaissée et la valeur déclarée
            sans jamais le chiffre qui les borne. Il ne verse rien — une indemnité n'a
            aucun rail (un Expéditeur n'a pas de compte Connect, et un remboursement est
            plafonné par la charge d'origine). La carte le DIT, au lieu de laisser croire
            qu'un montant est dû. */}
        {/* ⚠️ **ET LA CARTE NE DOIT PAS TOMBER SI LE BLOC MANQUE.** Trouvé À L'ÉCRAN :
            « Cannot read properties of undefined (reading 'tier') » — la page entière
            remplacée par l'écran d'incident. La cause immédiate était un bundle serveur
            périmé, mais le défaut de fond est le mien : *un écran qui lit un champ sans
            le garder tombe le jour où le serveur ne l'envoie pas* (A224 lot 4 : un profil
            servi sans `shipperRating` faisait tomber la page publique). Un front déployé
            avant son serveur est un cas RÉEL, pas une hypothèse. */}
        {file.garantie && (
        <Card title="Garantie du colis (GAR-06)">
          <Row k="Niveau souscrit" v={GARANTIE_TIER_LABEL[file.garantie.tier] ?? file.garantie.tier} />
          <Row k="Plafond du niveau" v={file.garantie.capCents == null ? "Non configuré" : money(file.garantie.capCents, cur)} />
          <Row k="Valeur déclarée" v={money(file.parcel.declaredValueCents, cur)} />
          <Row
            k="Plafond d'indemnisation"
            v={
              file.garantie.blockedBy
                ? GARANTIE_BLOCAGE_LABEL[file.garantie.blockedBy] ?? file.garantie.blockedBy
                : `${money(file.garantie.ceilingCents, cur)}${file.garantie.determinedBy ? ` · ${GARANTIE_DETERMINE_LABEL[file.garantie.determinedBy] ?? ""}` : ""}`
            }
          />
          <p className="mt-2 text-[12px] text-slate-500">
            Plafond opposable, pas un montant dû : la valeur justifiée en médiation le borne encore, et
            aucune indemnité n&apos;est versée automatiquement.
          </p>
        </Card>
        )}

        <PartyCard title="Expéditeur" p={file.shipper} unit="envois" />
        <PartyCard title="Voyageur" p={file.carrier} unit="Deals" />
        {me && can(me.adminRoles, "conversations.read") && (
          <p className="text-[13px] md:col-span-2">
            {/* F-PR3 (D61 7A) — la lecture est un geste volontaire et journalisé : un lien, pas un panneau chargé d'office */}
            <Link href={`/conversations/${bookingId}`} className="font-medium text-[#185FA5] hover:underline">Lire la conversation des deux parties →</Link>
            <span className="ml-2 text-slate-500">Lecture journalisée.</span>
          </p>
        )}
      </div>

      <Card title="Colis déclaré" className="mt-5">
        <Row k="Catégorie" v={PARCEL_CATEGORY_LABEL[file.parcel.category] ?? file.parcel.category} />
        <Row k="Description" v={file.parcel.description} />
        <Row k="Valeur déclarée" v={money(file.parcel.declaredValueCents, cur)} />
        <Row k="Poids" v={`${file.parcel.weightKg} kg`} />
        <Row k="Destinataire" v={`${file.recipient.firstName} ${file.recipient.lastName}`} />
        <Photos urls={file.parcel.photoUrls} label="Photos de déclaration" />
      </Card>

      {file.pickup && (
        <Card title={`Prise en charge · ${dateTime(file.pickup.confirmedAt)}`} className="mt-5">
          <Row k="Checklist" v={file.pickup.checklist.join(" · ") || "—"} />
          {file.pickup.notes && <Row k="Notes" v={file.pickup.notes} />}
          <Photos urls={file.pickup.photoUrls} label="Photos à la prise en charge" />
        </Card>
      )}

      {file.trackingEvents.length > 0 && (
        <Card title="Jalons du voyage" className="mt-5">
          {file.trackingEvents.map((e) => (
            <Row key={e.step + e.confirmedAt} k={STEP_LABEL[e.step] ?? e.step} v={dateTime(e.confirmedAt)} />
          ))}
        </Card>
      )}

      {file.deliveryPhotoUrls.length > 0 && (
        <Card title="Remise" className="mt-5">
          <Photos urls={file.deliveryPhotoUrls} label="Photos à la remise" />
        </Card>
      )}

      {file.dispute && (
        <Card title={`Signalement ${file.dispute.ticketNumber} · ${CATEGORY_LABEL[file.dispute.category] ?? file.dispute.category}`} className="mt-5 border-red-200">
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-slate-800">{file.dispute.description}</p>
          <Row k="Solution souhaitée" v={file.dispute.desiredOutcome ? OUTCOME_LABEL[file.dispute.desiredOutcome] : "—"} />
          <Row k="Engagement sur l'honneur" v={dateTime(file.dispute.pledgeAcceptedAt)} />
          <Photos urls={file.dispute.photoUrls} label="Photos du litige" />
        </Card>
      )}

      {file.dispute?.carrierStatement && (
        <Card title={`Version du Voyageur · ${dateTime(file.dispute.carrierStatement.respondedAt)}`} className="mt-5 border-emerald-200">
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-slate-800">{file.dispute.carrierStatement.statement}</p>
          <Photos urls={file.dispute.carrierStatement.photoUrls} label="Photos du Voyageur" />
        </Card>
      )}

      {(file.dispute?.resolution || file.retentionDecision) && (
        <Card title="Décision rendue" className="mt-5 border-slate-900">
          <Row k="Issue" v={RESOLUTION_LABEL[file.dispute?.resolution?.outcome ?? file.retentionDecision!.outcome] ?? ""} />
          {file.dispute?.resolution && <Row k="Remboursé / versé" v={`${money(file.dispute.resolution.refundCents, cur)} / ${money(file.dispute.resolution.carrierPayoutCents, cur)}`} />}
          <Row k="Le" v={dateTime(file.dispute?.resolution?.resolvedAt ?? file.retentionDecision!.decidedAt)} />
          <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-slate-800">{file.dispute?.resolution?.reason ?? file.retentionDecision!.reason}</p>
        </Card>
      )}

      <div className="mt-5">
        <DecisionForm file={file} canDecide={can(me?.adminRoles, "disputes.decide")} onDecidedAction={() => setVersion((n) => n + 1)} />
      </div>
    </div>
  );
}

function Card({ title, children, className = "" }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-slate-200 bg-white p-4 ${className}`}>
      <h2 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{title}</h2>
      <div className="mt-2 space-y-1.5">{children}</div>
    </section>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-4 text-[13px]">
      <span className="text-slate-500">{k}</span>
      <span className="text-right font-medium text-slate-900">{v}</span>
    </div>
  );
}

function PartyCard({ title, p, unit }: { title: string; p: Party; unit: string }) {
  return (
    <Card title={title}>
      <Row k="Nom" v={`${p.firstName} ${p.lastName}`} />
      <Row k="Email" v={p.email} />
      <Row k={`${unit} terminés`} v={String(p.completedDealsCount)} />
      <Row k="Annulations tardives" v={String(p.lateCancellationsCount)} />
      <Row k="Litiges perdus (interne)" v={String(p.disputesLostCount)} />
      <Row k="Avis révélés" v={p.ratingsCount > 0 ? `${p.ratingsAvg.toFixed(1)} sur ${p.ratingsCount}` : "aucun"} />
    </Card>
  );
}

function Photos({ urls, label }: { urls: string[]; label: string }) {
  if (urls.length === 0) return <p className="text-[12px] text-slate-400">{label} : aucune</p>;
  return (
    <div>
      <p className="text-[12px] text-slate-500">{label}</p>
      <div className="mt-1 flex flex-wrap gap-2">
        {urls.map((u) => (
          <a key={u} href={u} target="_blank" rel="noreferrer" className="block h-24 w-24 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt="" className="h-full w-full object-cover" loading="lazy" />
          </a>
        ))}
      </div>
    </div>
  );
}
