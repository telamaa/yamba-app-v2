/**
 * JournalClient.tsx — l'orchestrateur du journal du colis (R43.4).
 * ================================================================
 * Charge le Deal, puis rend le journal. **Il ne tient aucun état de
 * formulaire** : ce journal MONTRE, il n'offre rien (D219).
 *
 * ⚠️ **Une lecture qui ÉCHOUE n'affiche pas un squelette perpétuel.** L'écran
 * dirait « je charge » pour toujours, sans sortie — défaut nommé par D115 bis ③
 * sur la prise en charge, et de la famille D100 : *un écran ne prétend pas
 * faire ce qu'il ne fait pas.*
 */

"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ChevronLeft } from "lucide-react";
import { conteneurDePage } from "@/lib/layout/largeur-de-page";
import { getDealRequest } from "../../deal.api";
import type { DealRequest } from "../../deal.types";
import DealSkeleton from "../../DealSkeleton";
import JournalDuColis from "./JournalDuColis";

type Etat =
  | { phase: "chargement" }
  | { phase: "erreur" }
  | { phase: "prete"; deal: DealRequest };

export default function JournalClient({ dealId }: { dealId: string }) {
  const t = useTranslations("parcours");
  const [etat, setEtat] = useState<Etat>({ phase: "chargement" });

  useEffect(() => {
    let vivant = true;
    setEtat({ phase: "chargement" });
    getDealRequest(dealId)
      .then((deal) => {
        if (vivant) setEtat({ phase: "prete", deal });
      })
      .catch(() => {
        if (vivant) setEtat({ phase: "erreur" });
      });
    return () => {
      vivant = false;
    };
  }, [dealId]);

  return (
    <div className={conteneurDePage("pb-16 pt-4 sm:pt-6")}>
      <Link
        href={`/carrier/deals/${dealId}`}
        className="mb-4 inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
      >
        <ChevronLeft size={16} aria-hidden />
        {t("titre")}
      </Link>

      {etat.phase === "chargement" ? (
        <DealSkeleton />
      ) : etat.phase === "erreur" ? (
        <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">{t("aucun")}</p>
      ) : (
        <JournalDuColis deal={etat.deal} />
      )}
    </div>
  );
}
