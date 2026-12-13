"use client";

import { useId, useState } from "react";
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

type Face = "envoyer" | "voyager";

const ETAPES: Record<Face, readonly { id: string; icone: React.ReactNode }[]> = {
  envoyer: [
    { id: "trouver", icone: <Search size={20} aria-hidden /> },
    { id: "reserver", icone: <CreditCard size={20} aria-hidden /> },
    { id: "remettre", icone: <Handshake size={20} aria-hidden /> },
    { id: "livre", icone: <KeyRound size={20} aria-hidden /> },
  ],
  voyager: [
    { id: "publier", icone: <PlaneTakeoff size={20} aria-hidden /> },
    { id: "accepter", icone: <Inbox size={20} aria-hidden /> },
    { id: "livrer", icone: <PackageCheck size={20} aria-hidden /> },
    { id: "gagner", icone: <Wallet size={20} aria-hidden /> },
  ],
};

/**
 * Parcours.tsx — les deux faces, et un vrai groupe d'onglets (R33, D289)
 * =======================================================================
 * **CE BLOC EST LE MIEUX FAIT DE L'ANCIENNE PAGE, et il est repris presque tel
 * quel.** Ses huit étapes décrivent le vrai parcours produit — c'est D135 qui
 * l'avait obtenu, en remplaçant cinq étapes qui mélangeaient tutoiement et
 * vouvoiement et inventaient une étape « Signez un contrat ». *Un bloc qui ne
 * promet rien qu'on ne tienne ne se réécrit pas pour le plaisir.*
 *
 * Trois corrections seulement :
 *
 * **① UN VRAI GROUPE D'ONGLETS.** L'ancien portait `aria-pressed` sur deux
 * boutons : un lecteur d'écran annonçait « bouton, enfoncé », sans jamais dire
 * qu'il existe deux panneaux ni lequel est affiché. Ici `role="tablist"`,
 * `aria-selected`, `aria-controls` et un panneau nommé — *ce qui est implicite à
 * l'œil doit être explicite à l'oreille* (R31, D288, la veille).
 *
 * **② LE SUR-TITRE À 10 PX CAPITALES EST PARTI** (R33.5). Il disait « Comment ça
 * marche » au-dessus d'un titre qui dit « Simple des deux côtés » : deux titres
 * pour un bloc, dont un illisible. *Un sur-titre illisible n'introduit rien, il
 * décore.* Le titre porte maintenant l'information.
 *
 * **③ LE TITRE PASSE SOUS LA PROMESSE** : 22/30 px contre 30/48 px. L'ancien
 * montait à 24/36 px, soit exactement la taille du `h1` (R33.2).
 */
export default function Parcours() {
  const t = useTranslations("accueilV2.parcours");
  const [face, setFace] = useState<Face>("envoyer");
  const base = useId();

  return (
    <section className="bg-slate-50 py-12 dark:bg-slate-900 md:py-16">
      <div className="mx-auto max-w-6xl px-4">
        <h2 className="mx-auto mb-7 max-w-xl text-center text-grandTitre font-extrabold tracking-tight text-slate-900 dark:text-white md:text-3xl">
          {t("titre")}
        </h2>

        <div className="mb-7 flex justify-center">
          <div
            role="tablist"
            aria-label={t("titre")}
            className="inline-flex rounded-full border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-950"
          >
            {(["envoyer", "voyager"] as const).map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`${base}-onglet-${id}`}
                aria-selected={face === id}
                aria-controls={`${base}-panneau-${id}`}
                onClick={() => setFace(id)}
                className={`rounded-full px-5 py-2 text-corps font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mango ${
                  face === id
                    ? "bg-mango text-slate-950"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                }`}
              >
                {t(id === "envoyer" ? "ongletEnvoyer" : "ongletVoyager")}
              </button>
            ))}
          </div>
        </div>

        <div
          role="tabpanel"
          id={`${base}-panneau-${face}`}
          aria-labelledby={`${base}-onglet-${face}`}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 md:gap-4"
        >
          {ETAPES[face].map((etape, rang) => (
            <div
              key={etape.id}
              className="rounded-2xl border border-slate-100 bg-white p-5 dark:border-slate-800 dark:bg-slate-950"
            >
              <div className="mb-3 flex items-center justify-between">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-orange-50 text-mango-on-tint dark:text-mango-on-dark dark:bg-orange-950/40">
                  {etape.icone}
                </div>
                {/* Le rang est un REPÈRE, pas une phrase : il échappe au
                    plancher de 12 px, et c'est écrit dans la règle. */}
                <span className="text-xs font-bold tabular-nums text-mango-on-tint dark:text-mango-on-dark" aria-hidden>
                  {rang + 1}/4
                </span>
              </div>
              <h3 className="text-base font-bold tracking-tight text-slate-900 dark:text-white md:text-titreDeBloc">
                {t(`${face}.${etape.id}.titre`)}
              </h3>
              <p className="mt-1.5 text-corps leading-relaxed text-slate-600 dark:text-slate-400">
                {t(`${face}.${etape.id}.corps`)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
