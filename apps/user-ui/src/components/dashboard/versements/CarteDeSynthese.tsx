"use client";

/**
 * CarteDeSynthese.tsx — LES QUATRE MONTANTS, CÔTÉ SITE (R77.4).
 * ===============================================================
 * **Jumeau de `apps/mobile/src/components/versements/carte-de-synthese.tsx`**,
 * et la RÈGLE est la même à l'octet près : `lib/versements/synthese-des-versements.ts`
 * est dupliqué entre les deux fronts, avec une fiche qui compare les copies.
 *
 * Ce composant **affiche**, il ne décide pas — en particulier il ne refait pas
 * l'addition « à recevoir », dont le piège (ne pas compter `blocked` deux fois)
 * est épinglé par une fiche côté mobile. *Deux fronts qui recalculent le même
 * total finissent par ne pas afficher le même.*
 */
import { useState } from "react";
import { Info } from "lucide-react";

import { formatMoneyFromCents } from "@/lib/pricing-example";
import { laSyntheseEstVide, type Synthese } from "@/lib/versements/synthese-des-versements";

export default function CarteDeSynthese({
  synthese,
  etiquette,
  mots,
}: {
  synthese: Synthese;
  /** Étiquette BCP 47 — elle vient d'`intlTagFor`, jamais reconstruite (D369). */
  etiquette: string;
  mots: { aRecevoir: string; enCours: string; aVenir: string; recusCeMois: string; explication: string; aide: string };
}) {
  const argent = (cents: number) => formatMoneyFromCents(cents, etiquette, synthese.devise);
  const [aideOuverte, setAideOuverte] = useState(false);

  return (
    <div className="flex flex-col gap-2">
      {/* ⛔ **R77.37 — L'APLAT DOMINANT EST MANGUE.** *« le cadre À recevoir
          est noir, il devrait être couleur mangue. »* Les maquettes le
          posaient en teal profond ; la mangue est la couleur PRIMAIRE de
          Yamba, celle de ses actions, et c'est elle qui porte le bloc que le
          Voyageur regarde en premier. Encre sombre fixe dans les deux thèmes
          (D178 lot 2b) : la mangue est une surface claire des deux côtés. */}
      <div className="rounded-2xl bg-mango p-4 text-mango-ink">
        {/* ⛔ **R77.15 — L'ÉTIQUETTE À GAUCHE, LE MONTANT À DROITE**, et
            l'explication derrière un ⓘ. Elle répond à une question qu'on se
            pose UNE fois, et elle la répondait à chaque visite, sous le chiffre
            venu pour être lu. *Une information rare n'est pas inutile : elle
            est mal placée.* Le téléphone fait le même geste dans le même lot —
            *deux fronts qui rangent différemment la même phrase divergeront sur
            la suivante.* */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-1.5">
            <p className="truncate text-sm opacity-90">{mots.aRecevoir}</p>
            <button
              type="button"
              onClick={() => setAideOuverte((v) => !v)}
              aria-expanded={aideOuverte}
              aria-label={mots.aide}
              className="inline-flex size-6 shrink-0 items-center justify-center rounded-full opacity-70 transition-opacity hover:opacity-100"
            >
              <Info size={14} aria-hidden="true" />
            </button>
          </div>
          {/* `tabular-nums` : des chiffres de largeur fixe ne dansent pas quand
              la valeur change. */}
          <p className="shrink-0 text-4xl font-bold tabular-nums">{argent(synthese.aRecevoirCents)}</p>
        </div>
        {aideOuverte && (
          <p className="mt-2 max-w-prose rounded-xl bg-white/35 px-3 py-2 text-xs">
            {mots.explication}
          </p>
        )}
      </div>

      {/* ⛔ **ET LA DÉCOMPOSITION D'UN VIDE EST UN VIDE EN DEUX MORCEAUX.**
          « En cours 0,00 € » et « À venir 0,00 € » sous un total de 0,00 € :
          la ligne n'apprend rien. Elle ne s'affiche que lorsqu'il y a quelque
          chose à décomposer — et c'est `laSyntheseEstVide` qui le dit, la règle
          pure qui existait déjà et que plus rien n'appliquait. Même geste sur
          le téléphone, dans le même lot. */}
      {laSyntheseEstVide(synthese) ? null : (
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
        {[
          { libelle: mots.enCours, valeur: synthese.enCoursCents },
          { libelle: mots.aVenir, valeur: synthese.aVenirCents },
        ].map((bloc) => (
          <div
            key={bloc.libelle}
            className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
          >
            <p className="truncate text-sm text-slate-500 dark:text-slate-400">{bloc.libelle}</p>
            <p className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {argent(bloc.valeur)}
            </p>
          </div>
        ))}
      </div>
      )}

      {/* ⛔ `null` ne veut pas dire zéro : il veut dire « une période est
          filtrée, la question n'a pas de sens ici » (D328). La carte s'efface
          donc, plutôt que d'afficher un tiret. */}
      {synthese.recusCeMoisCents !== null ? (
        <div className="flex items-center justify-between px-1 text-sm text-slate-500 dark:text-slate-400">
          <span>{mots.recusCeMois}</span>
          <span className="tabular-nums">{argent(synthese.recusCeMoisCents)}</span>
        </div>
      ) : null}
    </div>
  );
}
