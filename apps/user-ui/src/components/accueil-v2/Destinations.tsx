"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BellPlus } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import useUser from "@/hooks/useUser";
import { searchTrips } from "@/services/trip.api";
import {
  TRIP_SEARCH_STORAGE_KEY,
  SEARCH_VERSION,
  type TripSearchValue,
} from "@/components/search/TripSearchBar";
import { seedPersistedFormState } from "@/hooks/usePersistedFormState";
import {
  POIDS_DE_REFERENCE_KG,
  corridorsAMontrer,
  etatDesDestinations,
  type Corridor,
} from "@/lib/accueil/regles-de-l-accueil";

/**
 * Destinations.tsx — montrer l'offre sans publier sa rareté (R33.1, D289)
 * ========================================================================
 * **LE DÉFAUT CORRIGÉ EST LE PLUS GRAVE DE L'ANCIENNE PAGE, et sa règle
 * existait déjà dans le dépôt.**
 *
 * L'accueil du 18/09 affiche le nombre de trajets par corridor. Mesuré sur la
 * pile locale le 11/12 : **8 trajets publiés, 8 corridors distincts** — donc la
 * page affiche **six fois « 1 trajet »**. Elle annonce au visiteur qu'il n'y a
 * rien.
 *
 * `lib/trip-signals.ts` édicte pourtant, mot pour mot, pour cette classe exacte
 * de défaut : *« Publier un compteur à 1, c'est publier l'impopularité d'une
 * offre »* (D100 4A, `MIN_SHOWN_VIEWS = 15`), et le téléphone tenait le bon
 * seuil depuis le début. *Une source de vérité que l'on n'importe pas est un
 * commentaire* (D110).
 *
 * Deux conséquences, toutes deux dans `regles-de-l-accueil.ts` :
 *   ① **aucun compte par corridor** — ni 1, ni 3. Le visiteur ne veut pas savoir
 *      combien il y a de trajets Nantes → Paris, il veut savoir si SA
 *      destination existe ;
 *   ② **sous trois destinations, la section ne se montre pas** : elle propose
 *      l'alerte, qui est l'action utile. *Un corridor qu'on ne peut pas remplir
 *      ne se montre pas, il se demande.*
 *
 * ── CE QUI EST GARDÉ DE L'ANCIENNE, ET POURQUOI ─────────────────────────────
 * Le préremplissage du brouillon de recherche (`seedPersistedFormState`, même
 * clé que la barre, WEB-ACC-9) : toucher une destination remplit la recherche
 * au lieu d'ouvrir une page vide. C'était juste, c'est repris tel quel.
 */
export default function Destinations() {
  const t = useTranslations("accueilV2.destinations");
  const router = useRouter();
  /* R34.1 (D290) — le brouillon s'écrit dans l'espace du MEMBRE. Le geste était
     MORT sur les deux pages d'accueil : l'écrivain posait la clé nue, le lecteur
     cherchait la clé cloisonnée. Trouvé en jouant la recette de R33. */
  const { user } = useUser();

  const { data, isSuccess, isError } = useQuery({
    queryKey: ["accueil-v2-offre", POIDS_DE_REFERENCE_KG],
    queryFn: () => searchTrips({ limit: 50, estimateKg: POIDS_DE_REFERENCE_KG }),
    staleTime: 5 * 60 * 1000,
  });

  const corridors = useMemo(
    () =>
      corridorsAMontrer(
        (data?.trips ?? []).map((trip) => ({ depart: trip.fromCity, arrivee: trip.toCity }))
      ),
    [data?.trips]
  );

  const ouvrir = (c: Corridor) => {
    seedPersistedFormState<TripSearchValue>(
      user?.id ?? null,
      TRIP_SEARCH_STORAGE_KEY,
      { from: c.depart, to: c.arrivee, dateValue: null },
      SEARCH_VERSION
    );
    router.push("/search");
  };

  /**
   * **TROIS ÉTATS, et le troisième est celui que mon premier jet n'avait pas.**
   * Mesuré dans le HTML servi : sans distinguer « pas encore répondu » de « rien
   * à montrer », le serveur rendait l'état vide à chaque première visite, puis
   * la page basculait sur les pastilles. *Un éclair d'état vide dit au visiteur
   * qu'il n'y a rien, puis se contredit* — le piège de D106.
   *
   * `isError` compte comme répondu : un refus du serveur ne doit pas laisser la
   * section en attente pour toujours, et l'alerte reste alors la seule action
   * utile.
   */
  const vue = etatDesDestinations(isSuccess || isError, corridors);

  // En attente, la section n'existe pas : elle n'annonce ni offre ni absence.
  if (vue.etat === 'attente') return null;

  return (
    <section className="bg-white py-12 dark:bg-slate-950 md:py-14">
      <div className="mx-auto max-w-5xl px-4 text-center">
        <h2 className="text-[22px] font-extrabold tracking-tight text-slate-900 dark:text-white md:text-3xl">
          {vue.etat === 'vide' ? t("vide") : t("titre")}
        </h2>

        {vue.etat === 'vide' ? (
          /**
           * **L'état vide PROPOSE au lieu de constater.** L'ancienne page
           * disparaissait en silence quand il n'y avait rien
           * (`if (corridors.length === 0) return null`) : honnête, mais muet.
           * Or c'est exactement le moment où l'alerte de trajet sert — le
           * backlog la nomme *« arme anti-liquidité »*. *Un état vide qui ne
           * propose rien est une page qui s'excuse.*
           */
          <Link
            href="/dashboard/saved-routes"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-mango px-5 py-2.5 text-[14px] font-semibold text-slate-950 transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mango"
          >
            <BellPlus size={16} aria-hidden />
            {t("videAction")}
          </Link>
        ) : (
          <>
            <p className="mt-2 text-[13px] text-slate-600 dark:text-slate-400">{t("sousTitre")}</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              {vue.corridors.map((c) => (
                <button
                  key={`${c.depart}→${c.arrivee}`}
                  type="button"
                  onClick={() => ouvrir(c)}
                  className="group flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:border-mango/60 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mango dark:border-slate-800 dark:bg-slate-900 dark:hover:border-mango/50"
                >
                  <span className="text-[14px] font-semibold text-slate-900 dark:text-white">
                    {c.depart}
                    <span className="mx-1.5 text-mango-on-tint dark:text-mango-on-dark">→</span>
                    {c.arrivee}
                  </span>
                  {/* Aucun compte ici : c'était le défaut R33.1. */}
                  <ArrowRight
                    size={14}
                    className="text-slate-600 transition-transform group-hover:translate-x-0.5 group-hover:text-mango dark:text-slate-300"
                    aria-hidden
                  />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
