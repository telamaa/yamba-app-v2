"use client";

/**
 * GrilleDuCalendrier.tsx — UN MOIS NAVIGABLE, CÔTÉ SITE (R77.4).
 * ================================================================
 * Jumeau de `apps/mobile/src/components/versements/grille-du-calendrier.tsx`.
 * La grille vient de `lib/versements/mois-du-calendrier.ts` (dupliqué octet
 * pour octet, sous fiche) : **toujours six semaines**, en **UTC**, la semaine
 * commençant le lundi. Ce composant ne calcule aucune date.
 *
 * ── ⛔ LA GRILLE EST UN TABLEAU, ET C'EST UNE DÉCISION D'ACCESSIBILITÉ ─────
 * Un calendrier en `<div>` est une bouillie pour un lecteur d'écran. En
 * `<table>` avec ses en-têtes de colonnes, il s'annonce « colonne lundi, ligne
 * 3 » tout seul. *On n'imite pas une sémantique que le langage fournit.*
 */
import { ChevronLeft, ChevronRight } from "lucide-react";

import type { MoisDuCalendrier } from "@/lib/versements/mois-du-calendrier";

const CLES_DES_JOURS = ["lun", "mar", "mer", "jeu", "ven", "sam", "dim"] as const;

export default function GrilleDuCalendrier({
  mois,
  jourChoisi,
  onJour,
  onMois,
  mots,
}: {
  mois: MoisDuCalendrier;
  jourChoisi: string | null;
  onJour: (cle: string) => void;
  onMois: (pas: 1 | -1) => void;
  mots: {
    titreDuMois: string;
    jour: (cle: (typeof CLES_DES_JOURS)[number]) => string;
    moisPrecedent: string;
    moisSuivant: string;
    nomDuJour: (quantieme: number, nombre: number) => string;
  };
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => onMois(-1)}
          aria-label={mots.moisPrecedent}
          className="inline-flex size-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ChevronLeft size={18} aria-hidden />
        </button>
        <p className="font-medium text-slate-900 dark:text-slate-100">{mots.titreDuMois}</p>
        <button
          type="button"
          onClick={() => onMois(1)}
          aria-label={mots.moisSuivant}
          className="inline-flex size-11 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <ChevronRight size={18} aria-hidden />
        </button>
      </div>

      <table className="w-full table-fixed border-separate border-spacing-0.5">
        <caption className="sr-only">{mots.titreDuMois}</caption>
        <thead>
          <tr>
            {CLES_DES_JOURS.map((c) => (
              <th
                key={c}
                scope="col"
                className="pb-1 text-center text-xs font-normal text-slate-500 dark:text-slate-400"
              >
                {mots.jour(c)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {mois.semaines.map((semaine, rang) => (
            <tr key={`s${rang}`}>
              {semaine.map((jour) => {
                const porteur = jour.lignes.length > 0;
                const choisi = jour.cle === jourChoisi;
                return (
                  <td key={jour.cle} className="p-0">
                    <button
                      type="button"
                      disabled={!porteur}
                      onClick={() => onJour(jour.cle)}
                      aria-pressed={choisi}
                      aria-label={porteur ? mots.nomDuJour(jour.quantieme, jour.lignes.length) : undefined}
                      className={`flex min-h-[44px] w-full flex-col items-center justify-center gap-0.5 rounded-lg text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                        choisi ? "bg-slate-200 dark:bg-slate-700" : ""
                      } ${porteur ? "cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800" : "cursor-default"} ${
                        // Un jour hors mois reste lisible mais s'efface : il
                        // porte une date réelle, ce n'est pas un trou.
                        // ⛔ `slate-400` échoue AA sur fond clair, et ces cases
                        // portent un CHIFFRE réel — elles peuvent même porter un
                        // virement du mois voisin. La hiérarchie se fait donc par
                        // `slate-500` contre `slate-900`, pas en descendant sous
                        // le seuil. *Un jour hors mois s'efface, il ne disparaît
                        // pas.*
                        jour.dansLeMois
                          ? "text-slate-900 dark:text-slate-100"
                          : "text-slate-500 dark:text-slate-400"
                      }`}
                    >
                      {jour.quantieme}
                      {/* La pastille DOUBLE le nom accessible, elle ne le remplace pas. */}
                      <span
                        aria-hidden
                        className={`size-1.5 rounded-full ${porteur ? "bg-teal-700 dark:bg-teal-400" : "bg-transparent"}`}
                      />
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
