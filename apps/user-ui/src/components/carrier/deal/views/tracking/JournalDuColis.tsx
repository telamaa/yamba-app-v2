/**
 * JournalDuColis.tsx — LE JUMEAU WEB DU JOURNAL DU COLIS (R43.4).
 * ===============================================================
 * **Le module pur existait sur le site depuis R43.4, et PERSONNE ne
 * l'importait.** `lib/parcours-du-colis.ts` y était dupliqué octet pour octet
 * avec le téléphone (D93), gardé par une fiche de parité et cité par le seul
 * recensement : *une source de vérité qu'on n'importe pas est un commentaire*
 * (D110) — ici c'était un module entier, décidé, testé, et jamais rendu.
 *
 * ── CE QU'IL MONTRE, ET CE QU'IL N'OFFRE PAS ────────────────────────────────
 * Chaque acte du colis avec **son acteur**, décliné selon l'état : *« qui doit
 * le faire OU qui l'a fait »*, la demande d'origine mot pour mot. Poser un cran
 * reste sur la page du Deal (D219) — *un écran qui agit à deux endroits sur la
 * même donnée finit par en avoir deux vérités.*
 *
 * ⚠️ **Le composant ne décide RIEN.** Le module rend les huit actes, leur état
 * et leur instant ; ici on peint, et les mots viennent du dictionnaire
 * `parcours`, **le même que celui du téléphone**.
 *
 * ── ⛔ UN ACTE SANS INSTANT N'EST PAS UN ACTE SANS DATE ──────────────────────
 * Le **paiement** est le cas : son instant (`capturedAt`) est servi à
 * l'Expéditeur et **jamais au Voyageur** (A13, rôle-scoped). Le module le sait
 * et le déduit de la remise — *la capture a lieu à l'acceptation* (D39) —, donc
 * la ligne se lit « fait, par Yamba », **sans date**. C'est volontaire : un
 * front qui réclamerait cette date demanderait au serveur de rompre son
 * cloisonnement par rôle.
 */

"use client";

import { Check, Circle } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  type ActeAffiche,
  acteCourant,
  actesFaits,
  parcoursDuColis,
} from "@/lib/parcours-du-colis";
import { jourSemaineEtJour } from "@/lib/temps/heures-et-dates";
import type { DealRequest } from "@/components/carrier/deal/deal.types";

export default function JournalDuColis({ deal }: { deal: DealRequest }) {
  const t = useTranslations("parcours");
  const locale = useLocale();

  const parcours = parcoursDuColis({
    statut: deal.status,
    demandeLe: deal.createdAt,
    accepteLe: deal.acceptedAt,
    // ⚠️ `capturedAt` n'est pas servi au Voyageur (A13) : le module déduit le
    // paiement de la remise. *On ne réclame pas une donnée qu'un cloisonnement
    // de rôle refuse ; on vit avec la règle qui s'en passe.*
    debiteLe: null,
    remisLe: deal.pickup?.pickedUpAt,
    livreLe: deal.deliveredAt,
    termineLe: deal.completedAt,
    verseLe: deal.payoutSentAt,
    // ⚠️ Le site nomme l'instant d'un cran `at`, le téléphone `confirmedAt` :
    // *deux noms pour la même donnée, et c'est le typecheck qui l'a dit.* On lit
    // celui de ce front plutôt que de recopier l'autre.
    cransConfirmes: (deal.trackingEvents ?? []).filter((e) => e.at).map((e) => e.id),
  });

  /**
   * **Un parcours vide est une réponse, pas une erreur.** Le colis n'est jamais
   * parti (refus, expiration, annulation) : *un parcours qui n'a pas eu lieu ne
   * se dessine pas.*
   */
  if (parcours.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">{t("aucun")}</p>
    );
  }

  const faits = actesFaits(parcours);
  const gele = acteCourant(parcours) === null && faits < parcours.length;

  return (
    <section>
      <header className="mb-4 space-y-1">
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {t("resume", { faits, total: parcours.length })}
        </p>
        <p className="text-sm text-slate-500 dark:text-slate-400">{t("aide")}</p>
      </header>

      {gele ? (
        <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          {t("gele")}
        </p>
      ) : null}

      <ol className="space-y-0">
        {parcours.map((acte, rang) => (
          <Ligne
            key={acte.acte}
            acte={acte}
            dernier={rang === parcours.length - 1}
            locale={locale}
            t={t}
          />
        ))}
      </ol>
    </section>
  );
}

/**
 * Une ligne du journal : le rail (pastille + trait vertical), le libellé, son
 * acteur, et l'instant quand il est servi.
 *
 * ⚠️ **Trois états, trois traitements — et le troisième n'est pas « le deuxième
 * en plus pâle »** : un acte à venir n'est pas un acte en cours qu'on aurait
 * grisé. C'est la règle du ruban du parcours, reprise plutôt que réinventée.
 *
 * Le trait descend d'une pastille à la suivante : il montre **le chemin
 * parcouru**, donc il n'existe pas sous la dernière.
 */
function Ligne({
  acte,
  dernier,
  locale,
  t,
}: {
  acte: ActeAffiche;
  dernier: boolean;
  locale: string;
  t: ReturnType<typeof useTranslations<"parcours">>;
}) {
  const instant = acte.instant === null ? null : jourSemaineEtJour(acte.instant, locale);
  /**
   * ⚠️ **`text-mango` est INTERDIT comme encre** (R39.2 / D307) : le mangue est
   * un **aplat**, et son encre a deux noms — `mango-on-tint` en clair,
   * `mango-on-dark` en sombre. Mon premier jet l'a écrit en encre, et la fiche
   * l'a dit : *une charte ne se défait pas par malveillance, elle se défait par
   * des décisions locales toutes défendables* (R77.35).
   *
   * Et le gris des actes à venir est le **couple de la maison**
   * (`slate-500` / `slate-400`) : `slate-400` sur blanc échoue AA, et un
   * balayage du dépôt le refuse.
   */
  const teinte =
    acte.etat === "fait"
      ? "text-teal-700 dark:text-teal-400"
      : acte.etat === "courant"
        ? "text-mango-on-tint dark:text-mango-on-dark"
        : "text-slate-500 dark:text-slate-400";

  return (
    <li
      className="flex gap-3"
      aria-label={`${t(acte.cleDeLibelle)}, ${t(`etats.${acte.etat}`)}, ${t(acte.cleDActeur)}${
        instant === null ? "" : `, ${instant}`
      }`}
    >
      <div className="flex w-6 flex-col items-center">
        {acte.etat === "fait" ? (
          <Check size={16} className={teinte} aria-hidden />
        ) : (
          <Circle size={16} className={teinte} aria-hidden />
        )}
        {dernier ? null : (
          <span
            aria-hidden
            className={`mt-1 w-0.5 flex-1 ${
              acte.etat === "fait" ? "bg-teal-700 dark:bg-teal-400" : "bg-slate-200 dark:bg-slate-700"
            }`}
          />
        )}
      </div>
      <div className="flex-1 pb-6">
        <p
          className={
            acte.etat === "a-venir"
              ? "text-sm text-slate-500 dark:text-slate-400"
              : "text-sm font-semibold text-slate-900 dark:text-white"
          }
        >
          {t(acte.cleDeLibelle)}
        </p>
        <p className="text-sm text-slate-500 dark:text-slate-400">{t(acte.cleDActeur)}</p>
        {instant === null ? null : (
          <p className="text-sm text-slate-500 dark:text-slate-400">{instant}</p>
        )}
      </div>
    </li>
  );
}
