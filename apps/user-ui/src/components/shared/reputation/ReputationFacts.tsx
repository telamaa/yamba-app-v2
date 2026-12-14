"use client";

/**
 * ReputationFacts.tsx — les faits de réputation, à UN SEUL endroit (D327)
 * =======================================================================
 * D29 ① : *des faits explicables que le membre contrôle, jamais une note
 * opaque.* Le niveau seul serait le badge opaque que cette décision refuse ;
 * c'est pourquoi les quatre faits l'accompagnent toujours.
 *
 * ── POURQUOI CE FICHIER EXISTE ─────────────────────────────────────────────
 * Il existait en **deux copies identiques**, l'une dans `TripperBlock.tsx`,
 * l'autre dans `ShipperBlock.tsx`, ne différant que par le préfixe
 * `carrier.` / `shipper.` de la ligne « prochain niveau ». R41.14 ⑥ en voulait
 * une **troisième** sur la carte de confirmation — *une source de vérité que
 * l'on ne réutilise pas est un commentaire* (D110), et trois copies d'une même
 * phrase finissent par dire trois choses.
 *
 * Il ne porte **aucune phrase** : tout vient de `userProfile.reputation`, le
 * dictionnaire du profil public, qui est la seule surface où ces faits étaient
 * déjà rédigés et relus.
 */

import { useLocale, useTranslations } from "next-intl";
import type { PublicReputation } from "@/lib/public-user.types";
import { formatRating, intlTagFor } from "@/lib/number-format";

type Props = {
  reputation: PublicReputation;
  /** Le rôle dont on parle : il décide du préfixe de la ligne « prochain niveau ». */
  role: "carrier" | "shipper";
  /**
   * La ligne « prochain niveau » parle de la PROGRESSION du membre. Elle a sa
   * place sur son profil, pas sur un écran où quelqu'un d'autre prend une
   * décision à son sujet.
   */
  showNextLevelAction?: boolean;
  className?: string;
};

export default function ReputationFacts({
  reputation,
  role,
  showNextLevelAction = true,
  className = "mb-5",
}: Props) {
  const t = useTranslations("userProfile.reputation");
  const locale = useLocale();
  const nextKey =
    reputation.level === "NEW"
      ? "nextConfirmed"
      : reputation.level === "CONFIRMED"
        ? "nextTop"
        : null;

  return (
    <div className={`rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-800 ${className}`}>
      <p className="text-corps text-slate-700 dark:text-slate-300">
        {t("facts", {
          deals: reputation.completedDealsCount,
          // Pas d'avis : un tiret, jamais un « 0 » — une moyenne de zéro se lit
          // comme la pire note possible alors qu'elle n'existe pas.
          avg: reputation.ratingsCount > 0 ? formatRating(reputation.ratingsAvg, intlTagFor(locale)) : "—",
          count: reputation.ratingsCount,
          late: reputation.lateCancellationsCount,
        })}
      </p>
      {showNextLevelAction && nextKey && (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t(`${role}.${nextKey}`)}</p>
      )}
    </div>
  );
}
