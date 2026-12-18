"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Search,
  CreditCard,
  Handshake,
  KeyRound,
  PlaneTakeoff,
  Inbox,
  PackageCheck,
  Wallet,
} from "lucide-react";
import {
  ANCRE_DU_PARCOURS,
  ETAPES_DU_PARCOURS,
  FACES_DU_PARCOURS,
  cleDeLaDescription,
  cleDuTitre,
  type FaceDuParcours,
} from "@/lib/marketing/parcours";

/**
 * « Comment ça marche » à deux onglets (refonte accueil 18/09) : remplace les
 * 5 étapes qui mélangeaient tutoiement/vouvoiement et inventaient une étape
 * « Signez un contrat ». Les étapes décrivent le VRAI parcours produit, et la
 * face Voyageur est enfin visible avant le pied de page.
 *
 * **R55.1 ⑤ (D346) — la LISTE des étapes a quitté ce fichier.** Une page dédiée
 * les affiche désormais aussi : la liste est devenue une source de vérité, et
 * *une règle écrite DANS le composant qui s'en sert ne protège qu'une page*
 * (D93). Seules les ICÔNES restent ici — un glyphe est du rendu, pas une règle.
 *
 * ⚠️ **La section gagne une ancre** (`ANCRE_DU_PARCOURS`) : elle n'en avait
 * aucune, donc ni le pied de page ni le menu ne pouvaient la citer.
 */
const ICONES: Record<FaceDuParcours, Record<string, React.ReactNode>> = {
  send: {
    find: <Search size={20} />,
    book: <CreditCard size={20} />,
    handoff: <Handshake size={20} />,
    delivered: <KeyRound size={20} />,
  },
  travel: {
    publish: <PlaneTakeoff size={20} />,
    accept: <Inbox size={20} />,
    deliver: <PackageCheck size={20} />,
    paid: <Wallet size={20} />,
  },
};

export default function HowItWorksSection() {
  const t = useTranslations("home.how");
  const [tab, setTab] = useState<FaceDuParcours>("send");

  return (
    <section id={ANCRE_DU_PARCOURS} className="scroll-mt-24 bg-slate-50 py-14 dark:bg-slate-900 md:py-20">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mx-auto mb-8 max-w-xl text-center">
          <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500 dark:text-slate-400">
            {t("label")}
          </span>
          <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white md:text-4xl">
            {t("title")}
          </h2>
        </div>

        {/* Onglets Expéditeur / Voyageur */}
        <div className="mb-8 flex justify-center">
          <div className="inline-flex rounded-full border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-950">
            {FACES_DU_PARCOURS.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                aria-pressed={tab === id}
                className={`rounded-full px-5 py-2 text-corps font-semibold transition-colors ${
                  tab === id
                    ? "bg-mango text-slate-950"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                {t(`tabs.${id}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 md:gap-4">
          {ETAPES_DU_PARCOURS[tab].map((etape, i) => (
            <div
              key={etape}
              className="rounded-2xl border border-slate-100 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-orange-50 to-orange-100 text-mango-on-tint dark:text-mango-on-dark dark:from-orange-950/40 dark:to-orange-900/40">
                  {ICONES[tab][etape]}
                </div>
                <span className="text-xs font-bold tracking-[0.15em] text-mango-on-tint dark:text-mango-on-dark">
                  0{i + 1}
                </span>
              </div>
              <h3 className="text-intertitre font-bold tracking-tight text-slate-900 dark:text-white">
                {t(cleDuTitre(tab, etape))}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                {t(cleDeLaDescription(tab, etape))}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
