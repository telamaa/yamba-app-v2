"use client";

/**
 * LigneDeVirement.tsx — UN VIREMENT ET SA PROGRESSION, CÔTÉ SITE (R77.4).
 * =========================================================================
 * Jumeau de `apps/mobile/src/components/versements/ligne-de-virement.tsx`.
 *
 * ── ⛔ TROIS ÉTAPES, PAS QUATRE ────────────────────────────────────────────
 * La maquette pose « Arrivée sur ton compte » par virement. **Stripe AGRÈGE**
 * les virements bancaires : *« le transfert appartient à la réservation, le
 * virement bancaire appartient au Voyageur »* (R41.13 ③). L'écran le dit donc
 * **une fois**, dans la carte bancaire — ici, seulement ce que la donnée
 * justifie. La règle est dans `lib/versements/etapes-du-virement.ts`.
 *
 * ── ⛔ R77.16 — DEUX RANGS, COMME SUR LE TÉLÉPHONE ─────────────────────────
 * Ce composant rendait **toujours** un `BlocRepliable`. Dans l'historique, on
 * obtenait donc **un repliable dans un repliable** : une section dans une
 * section, et l'œil lit un niveau d'arborescence qui n'existe pas. La recette
 * l'a dit mot pour mot sur le téléphone — *« tu les as imbriqués »* — et le
 * site avait exactement le même défaut.
 *
 * `rang="enfant"` rend une **rangée**, sur sa propre surface, sans repli :
 * date, compte, montant, pastille. *On ne déplie pas ce qui n'a rien de plus
 * à dire.*
 */
import { formatMoneyFromCents } from "@/lib/pricing-example";
import type { LigneDeVersement } from "@/lib/versements/lignes-de-versement";
import { etapesDuVirement, tonDeLaLigne } from "@/lib/versements/etapes-du-virement";
import BlocRepliable from "./BlocRepliable";

/** Les cinq tons du dépôt, en classes. *Un seul vocabulaire* (ton-du-statut). */
const HABILLAGE: Record<string, string> = {
  neutre: "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  encours: "bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300",
  attention: "bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300",
  fait: "bg-teal-50 text-teal-800 dark:bg-teal-950/40 dark:text-teal-300",
  alerte: "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300",
};

export default function LigneDeVirement({
  ligne,
  etiquette,
  mots,
  rang = "section",
}: {
  ligne: LigneDeVersement;
  etiquette: string;
  mots: {
    etat: string;
    etape: (cle: string) => string;
    quand: (dateIso: string | null, estUnePrevision: boolean) => string;
    destination: string | null;
    /** R77.5 — où se suit l'arrivée en banque. `null` = on n'en parle pas. */
    arriveeEnBanque: string | null;
    /** R77.16 — la date, telle que l'état la fait lire. Titre d'une rangée enfant. */
    sousTitre: string | null;
  };
  /** `section` au premier rang de la page ; `enfant` DANS un repliable. */
  rang?: "section" | "enfant";
}) {
  const ton = tonDeLaLigne(ligne.state);
  const etapes = etapesDuVirement(ligne);
  /**
   * ⛔ `amountCents === null` n'affiche PAS « 0 € ». Le contrat le réserve à
   * `HELD`, où *rien n'est encore décidé* : un zéro affirmerait une décision.
   */
  const montant =
    ligne.amountCents === null
      ? null
      : formatMoneyFromCents(ligne.amountCents, etiquette, ligne.currencyCode);

  if (rang === "enfant") {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-100 px-3 py-2 dark:bg-slate-800/60">
        <div className="min-w-0">
          <p className="truncate text-corps font-semibold text-slate-900 dark:text-slate-100">
            {mots.sousTitre ?? mots.etat}
          </p>
          {mots.destination !== null && (
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">{mots.destination}</p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {montant !== null && (
            <span className="text-corps font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {montant}
            </span>
          )}
          <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${HABILLAGE[ton]}`}>
            {mots.etat}
          </span>
        </div>
      </div>
    );
  }

  return (
    <BlocRepliable titre={montant ?? mots.etat} resume={montant === null ? null : mots.etat}>
      {/* La pastille porte un LIBELLÉ, jamais la couleur seule (AA). */}
      <span className={`self-start rounded-md px-2 py-0.5 text-xs font-medium ${HABILLAGE[ton]}`}>
        {mots.etat}
      </span>

      <ol className="flex flex-col gap-2">
        {etapes.map((etape, rang) => (
          <li key={`${etape.cle}-${rang}`} className="flex items-start gap-2">
            <span
              aria-hidden
              className={`mt-1.5 size-2.5 shrink-0 rounded-full border-2 border-current ${
                etape.etat === "FAITE" ? "bg-current" : "bg-transparent"
              } text-teal-700 dark:text-teal-400`}
            />
            <span className="min-w-0 flex-1">
              <span className="block text-sm text-slate-900 dark:text-slate-100">
                {mots.etape(etape.cle)}
              </span>
              {/* R77.15 — la PRÉCISION se lit sous l'étape qu'elle précise :
                  deux textes de même taille se lisent comme deux informations
                  de même rang. Même geste que sur le téléphone. */}
              <span className="block text-xs text-slate-500 dark:text-slate-400">
                {mots.quand(etape.dateIso, etape.estUnePrevision)}
              </span>
            </span>
          </li>
        ))}
      </ol>

      {mots.destination !== null ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">{mots.destination}</p>
      ) : null}

      {/* ⛔ R77.5 — la suite de « Virement envoyé ». Le modèle refuse d'attacher
          l'arrivée bancaire à une ligne (Stripe agrège), mais *refuser
          d'inventer un fait n'autorise pas à laisser la question sans réponse* :
          une phrase dit OÙ elle se suit, et POURQUOI elle n'est pas ici. */}
      {ligne.state === "SENT" && mots.arriveeEnBanque !== null ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">{mots.arriveeEnBanque}</p>
      ) : null}
    </BlocRepliable>
  );
}
