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
  mots: { aRecevoir: string; enCours: string; aVenir: string; recusCeMois: string; explication: string };
}) {
  const argent = (cents: number) => formatMoneyFromCents(cents, etiquette, synthese.devise);

  return (
    <div className="flex flex-col gap-2">
      <div className="rounded-2xl bg-teal-800 p-4 text-white dark:bg-teal-900">
        <p className="text-sm opacity-90">{mots.aRecevoir}</p>
        {/* `tabular-nums` : des chiffres de largeur fixe ne dansent pas quand
            la valeur change. */}
        <p className="text-4xl font-bold tabular-nums">{argent(synthese.aRecevoirCents)}</p>
        <p className="mt-1 text-sm opacity-75">
          {/* ⛔ R77.12 — il y avait DEUX phrases pour dire zéro : « 0,00 € »
              puis « Rien à recevoir pour l'instant. ». Le montant le dit déjà ;
              ce que le membre ignore, c'est ce que « à recevoir » recouvre.
              *On garde la phrase qui apprend quelque chose* — et le téléphone
              fait le même geste dans le même lot. */}
          {mots.explication}
        </p>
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
