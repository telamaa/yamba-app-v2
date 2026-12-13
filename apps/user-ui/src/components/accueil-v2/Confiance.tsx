"use client";

import { useTranslations } from "next-intl";
import { ShieldCheck, KeyRound, BadgeCheck, LifeBuoy } from "lucide-react";
import { MECANISMES_DE_CONFIANCE } from "@/lib/accueil/regles-de-l-accueil";

const ICONES: Record<string, React.ReactNode> = {
  escrow: <ShieldCheck size={22} aria-hidden />,
  code: <KeyRound size={22} aria-hidden />,
  verified: <BadgeCheck size={22} aria-hidden />,
  support: <LifeBuoy size={22} aria-hidden />,
};

/**
 * Confiance.tsx — quatre mécanismes, dits UNE fois chacun (R33.4, D289)
 * ======================================================================
 * **CE BLOC AUSSI EST GARDÉ, parce qu'il ne promet rien qu'on ne tienne.**
 * Séquestre Stripe, code à six chiffres, billets vérifiés, médiation : les
 * quatre existent dans le code. C'est rare sur une page d'accueil, et c'est
 * D135 qui l'avait obtenu en remplaçant des statistiques et des témoignages
 * inventés.
 *
 * **CE QUI CHANGE : L'ANCIENNE PAGE LES DISAIT DEUX FOIS.** Trois d'entre eux
 * (séquestre, code, vérification) apparaissaient d'abord en ligne sous la barre
 * de recherche, **avec les mêmes icônes**, puis ici en entier. *La page montre,
 * puis se ré-explique* — le défaut que D135 a mesuré sur le suivi de
 * réservation, où une consigne apparaissait cinq fois.
 *
 * La ligne du pli ne garde donc **qu'un** mécanisme (`PREUVE_DU_PLI`), celui
 * qui lève le frein du geste en cours : *et si ça se passe mal, mon argent ?*
 * Les quatre se lisent ici, à trois écrans de là — *une redite se mesure en
 * distance, pas en occurrences*, et un lecteur arrivé par le milieu de la page
 * doit trouver la carte d'identité entière.
 *
 * ── LA LISTE VIENT DE LA RÈGLE, PAS DU COMPOSANT ────────────────────────────
 * `MECANISMES_DE_CONFIANCE` est importée : ajouter un mécanisme ici sans
 * l'ajouter là ferait rougir la fiche, et inversement. *Une liste écrite dans
 * le composant qui l'affiche ne protège personne* (D110).
 */
export default function Confiance() {
  const t = useTranslations("accueilV2.confiance");

  return (
    <section className="bg-white py-12 dark:bg-slate-950 md:py-16">
      <div className="mx-auto max-w-5xl px-4">
        <div className="mx-auto mb-8 max-w-xl text-center">
          <h2 className="text-grandTitre font-extrabold tracking-tight text-slate-900 dark:text-white md:text-3xl">
            {t("titre")}
          </h2>
          <p className="mt-2 text-corps text-slate-600 dark:text-slate-400">{t("sousTitre")}</p>
        </div>

        <ul className="grid gap-3 sm:grid-cols-2 md:gap-4">
          {MECANISMES_DE_CONFIANCE.map((id) => (
            <li
              key={id}
              className="flex gap-4 rounded-2xl border border-slate-100 bg-slate-50/60 p-5 dark:border-slate-800 dark:bg-slate-900/60"
            >
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white text-teal-700 shadow-sm dark:bg-slate-950 dark:text-teal-400">
                {ICONES[id]}
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold tracking-tight text-slate-900 dark:text-white md:text-titreDeBloc">
                  {t(`${id}.titre`)}
                </h3>
                <p className="mt-1 text-corps leading-relaxed text-slate-600 dark:text-slate-400">
                  {t(`${id}.corps`)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
