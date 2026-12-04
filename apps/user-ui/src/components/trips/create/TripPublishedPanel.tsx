"use client";

/**
 * TripPublishedPanel.tsx — la fin du tunnel, et le retour en un geste (D111).
 * ============================================================================
 * Le formulaire proposait « Aller simple / Aller-retour ». Le choix partait au
 * serveur, mais le mapper envoie `returnDepartureAt: null` DANS LES DEUX CAS
 * et ne crée aucun second trajet : le Voyageur croyait avoir annoncé son
 * retour, et aucun Expéditeur ne pouvait le trouver — le mot n'apparaissait
 * que sur sa propre fiche. C'est le défaut de D100 : un contrôle qui AFFIRME
 * ce que le produit ne fait pas.
 *
 * Le choix a donc disparu de l'étape ①, et le retour est proposé ICI, au seul
 * moment où le Voyageur est à la fois convaincu et disponible : il vient de
 * publier, et il rentre. Un tap, et le brouillon du retour est prêt — villes
 * inversées, lieux d'échange avec elles, prix et conditions gardés. Il ne
 * reste que les dates.
 *
 * Ce panneau remplace l'ancienne fin : un toast puis une redirection
 * automatique au bout d'une seconde et demie. Une redirection qui part toute
 * seule ferme la seule porte qui valait la peine d'être ouverte.
 *
 * Le composant ne décide RIEN : la transformation du brouillon vit dans
 * `lib/trips/retour-de-trajet.ts`, pure et vérifiée par le harnais.
 *
 * ── D183 — LA COCHE DEVIENT UN MOMENT ───────────────────────────────────────
 * Elle était **statique** : une `CheckCircle2` teal dans un rond teal, posée là.
 * *C'est un état.* Le téléphone en a fait un moment il y a trois semaines
 * (D152) et le site ne l'avait jamais reçu — B2, nommé quatre fois.
 *
 * `MarqueDeReussite` porte le mouvement, et ses mesures viennent de
 * `@packages/reussite/mesures`, que le téléphone lit aussi.
 */
import type { CreateTripCopy } from "./create-trip.types";

import { MarqueDeReussite } from "@/components/ui/MarqueDeReussite";
import { MANGO } from "@/lib/charte-de-couleurs";


export function TripPublishedPanel({
  copy,
  canPublishReturn,
  onPublishReturnAction,
  onSeeTripsAction,
}: {
  copy: CreateTripCopy;
  /** Faux quand l'aller n'avait pas ses deux villes : rien à inverser. */
  canPublishReturn: boolean;
  onPublishReturnAction: () => void;
  onSeeTripsAction: () => void;
}) {
  return (
    <div className="py-6 text-center">
      <MarqueDeReussite annonce={copy.publishedTitle} />

      <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
        {copy.publishedTitle}
      </h2>

      {canPublishReturn && (
        <div className="mx-auto mt-6 max-w-md rounded-2xl border border-slate-200 p-5 text-left dark:border-slate-800">
          <p className="text-[15px] font-semibold text-slate-900 dark:text-white">
            {copy.publishedReturnTitle}
          </p>
          <p className="mt-1 text-[13px] text-slate-500 dark:text-slate-400">
            {copy.publishedReturnBody}
          </p>
          <button
            type="button"
            onClick={onPublishReturnAction}
            className="mt-4 h-11 w-full rounded-xl text-[15px] font-semibold text-slate-900 transition-opacity hover:opacity-90"
            style={{ backgroundColor: MANGO.repos }}
          >
            {copy.publishedReturnCta}
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={onSeeTripsAction}
        className="mx-auto mt-6 block h-11 rounded-xl border border-slate-200 px-6 text-[15px] font-semibold text-slate-900 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:text-white dark:hover:bg-slate-800"
      >
        {copy.publishedTripsCta}
      </button>
    </div>
  );
}
