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
 *
 * ── D229 — L'ITINÉRAIRE PREND LA ROUTE, PUIS LA MAISON CÉLÈBRE ─────────────
 * Le panneau ne disait rien de ce qui venait d'être CRÉÉ : une marque et un
 * titre, alors que le produit tout entier est un itinéraire. La ligne se trace
 * d'abord, la marque se pose ensuite — elle n'est PAS remplacée.
 *
 * **Les durées ne sont pas écrites dans le CSS** : elles descendent du paquet
 * partagé par deux variables personnalisées. *Un nombre recopié dans une
 * feuille de style est un nombre que personne ne vient plus mettre à jour* —
 * et c'est ainsi que deux fronts cessent de célébrer au même rythme.
 */
import type { CreateTripCopy } from "./create-trip.types";

import { MarqueDeReussite } from "@/components/ui/MarqueDeReussite";
import { MANGO } from "@/lib/charte-de-couleurs";
import {
  DUREE_DES_VILLES_MS,
  DUREE_DE_LA_LIGNE_MS,
} from "@packages/reussite/mesures";


export function TripPublishedPanel({
  copy,
  canPublishReturn,
  route,
  onPublishReturnAction,
  onSeeTripsAction,
}: {
  copy: CreateTripCopy;
  /** Faux quand l'aller n'avait pas ses deux villes : rien à inverser. */
  canPublishReturn: boolean;
  /** D229 — les deux villes du trajet publié. `null` quand on ne les a pas. */
  route: { from: string; to: string } | null;
  onPublishReturnAction: () => void;
  onSeeTripsAction: () => void;
}) {
  return (
    <div className="py-6 text-center">
      {/* D229 — décoratif : les deux villes sont déjà dites par le titre et le
          récapitulatif. Un lecteur d'écran qui les entendrait ici aussi
          lirait un bégaiement. */}
      {route !== null && (
        <div aria-hidden className="mx-auto mb-5 flex items-center justify-center gap-3">
          <span className="text-corps font-semibold text-slate-500 dark:text-slate-400">
            {route.from}
          </span>
          <span className="h-[2px] w-[180px] overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
            <span
              className="yamba-trace block h-full w-full rounded-full"
              style={
                {
                  backgroundColor: MANGO.repos,
                  "--yamba-trace-duree": `${DUREE_DE_LA_LIGNE_MS}ms`,
                  "--yamba-trace-retard": `${DUREE_DES_VILLES_MS}ms`,
                } as React.CSSProperties
              }
            />
          </span>
          <span className="text-corps font-semibold text-slate-500 dark:text-slate-400">
            {route.to}
          </span>
        </div>
      )}

      <MarqueDeReussite annonce={copy.publishedTitle} />

      <h2 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">
        {copy.publishedTitle}
      </h2>

      {canPublishReturn && (
        <div className="mx-auto mt-6 max-w-md rounded-2xl border border-slate-200 p-5 text-left dark:border-slate-800">
          <p className="text-intertitre font-semibold text-slate-900 dark:text-white">
            {copy.publishedReturnTitle}
          </p>
          <p className="mt-1 text-corps text-slate-500 dark:text-slate-400">
            {copy.publishedReturnBody}
          </p>
          <button
            type="button"
            onClick={onPublishReturnAction}
            className="mt-4 h-11 w-full rounded-xl text-intertitre font-semibold text-slate-900 transition-opacity hover:opacity-90"
            style={{ backgroundColor: MANGO.repos }}
          >
            {copy.publishedReturnCta}
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={onSeeTripsAction}
        className="mx-auto mt-6 block h-11 rounded-xl border border-slate-200 px-6 text-intertitre font-semibold text-slate-900 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:text-white dark:hover:bg-slate-800"
      >
        {copy.publishedTripsCta}
      </button>
    </div>
  );
}
