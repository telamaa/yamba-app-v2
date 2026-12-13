"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Package, Plane } from "lucide-react";

/**
 * Porte.tsx — deux portes de même poids, et aucun faux chargement (R33.3, D289)
 * ==============================================================================
 * **LE FAUX SQUELETTE EST PARTI.** L'ancien bloc portait
 * `const SKELETON_DURATION = 300` et un `setTimeout` : il affichait des
 * rectangles pulsés pendant 300 ms **sur un contenu entièrement statique**, à
 * chaque visite, sans rien attendre.
 *
 * *Un état de chargement qui ne charge rien apprend au visiteur à ne pas croire
 * les états de chargement* — et c'est la forme inverse du défaut que ce dépôt a
 * payé trois fois : « un signal toujours présent n'est pas un signal ».
 *
 * **LE TITRE REDESCEND SOUS LA PROMESSE.** Il montait à 30/48 px, c'est-à-dire
 * **+33 % au-dessus du `h1`** (R33.2) : le dernier bloc de la page criait plus
 * fort que ce qu'elle promet. Il est maintenant au cran « section » (22/30 px),
 * comme ses voisins.
 *
 * **LES DEUX FACES ONT LE MÊME POIDS, ici comme en haut.** C'était déjà vrai de
 * ce bloc dans l'ancienne page — deux cartes côte à côte — et c'est repris :
 * l'offre est l'actif rare d'une place de marché.
 */
export default function Porte() {
  const t = useTranslations("accueilV2.porte");

  const portes = [
    {
      id: "expediteur" as const,
      href: "/search",
      icone: <Package size={20} aria-hidden />,
      principal: true,
    },
    {
      id: "voyageur" as const,
      href: "/carrier/onboarding",
      icone: <Plane size={20} aria-hidden />,
      principal: false,
    },
  ];

  return (
    <section className="bg-gradient-to-b from-white to-mango-tint py-12 dark:from-slate-950 dark:to-slate-900 md:py-16">
      <div className="mx-auto max-w-4xl px-4">
        <h2 className="mb-8 text-center text-grandTitre font-extrabold tracking-tight text-slate-900 dark:text-white md:text-3xl">
          {t("titre")}
        </h2>

        <div className="grid gap-4 md:grid-cols-2">
          {portes.map((porte) => (
            <div
              key={porte.id}
              className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-white/10 dark:bg-white/5"
            >
              <div className="mb-3 flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-orange-50 text-mango-on-tint dark:text-mango-on-dark dark:bg-orange-950/40">
                  {porte.icone}
                </div>
                <h3 className="text-base font-bold tracking-tight text-slate-900 dark:text-white md:text-titreDeBloc">
                  {t(`${porte.id}.titre`)}
                </h3>
              </div>
              <p className="mb-5 flex-1 text-corps leading-relaxed text-slate-600 dark:text-slate-300">
                {t(`${porte.id}.corps`)}
              </p>
              <Link
                href={porte.href}
                className={`inline-flex items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold transition-transform hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mango ${
                  porte.principal
                    ? "bg-mango text-slate-950"
                    : "border border-slate-300 text-slate-800 dark:border-slate-600 dark:text-white"
                }`}
              >
                {t(`${porte.id}.action`)}
              </Link>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
