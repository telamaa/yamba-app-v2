import { useTranslations } from "next-intl";
import type { ParcelCategory } from "@/components/booking/booking.types";
import { formatMoney as formatMoneyPartage } from "@/lib/pricing-example";
import { intlTagFor } from "@/lib/number-format";
import { poidsAvecUnite } from "@/lib/mesures/quantites";
import { heureDuJour, jourEtMois, jourSemaineEtJour } from "@/lib/temps/heures-et-dates";
// Réutilisé depuis le module shipments — à remonter dans un lib/ partagé
// si un 3e module en a besoin.
export { formatRemaining } from "@/components/dashboard/shipments/shipments.types";

export type Translator = ReturnType<typeof useTranslations>;

export function intlLocale(locale: string): string {
  return intlTagFor(locale);
}

/**
 * D123 — cette fonction portait le MÊME NOM que celle du module partagé, avec
 * une autre règle de décimales. Un homonyme est pire qu'une copie : on croit
 * importer la règle.
 */
export function formatMoney(locale: string, amount: number): string {
  return formatMoneyPartage(amount, intlLocale(locale));
}

/** Adaptateur : la règle vit dans `lib/mesures/quantites.ts` (R72 ⑦). */
export function formatWeight(locale: string, kg: number): string {
  return poidsAvecUnite(kg, locale);
}

/**
 * ⚠️ **CES TROIS FONCTIONS NE SONT PLUS QUE DES ADAPTATEURS** (R72 ⑦). Leur
 * règle vit dans `lib/temps/heures-et-dates.ts` ; il ne reste ici que l'ORDRE
 * DES ARGUMENTS, que leurs vingt-trois appels attendent — *on déplace une
 * règle sans déplacer vingt-trois appels.*
 */
export function formatDateShort(locale: string, iso: string): string {
  return jourSemaineEtJour(iso, locale);
}

export function formatDayMonth(locale: string, iso: string): string {
  return jourEtMois(iso, locale);
}

/**
 * ⛔ **ELLE RENDAIT « 2:00 PM » EN ANGLAIS, ET R72 ⑥ AVAIT DÉCIDÉ L'INVERSE.**
 * Son commentaire le disait en toutes lettres — `FR "14h00" / EN "2:00 PM"` —
 * et elle forçait `"en-US"` en dur, ce qui est exactement le défaut que R72 ⑤
 * avait nommé : *une locale se lit, elle ne se reconstruit pas.*
 *
 * Le produit affiche **24 h des deux côtés** : Yamba est logistique, sur des
 * corridors Europe ↔ Afrique, où « 23:45 » se lit sans décodage. Un anglophone
 * voyait donc « 2:00 PM » sur son tableau de bord de Voyageur et « 14:00 » sur
 * le suivi du même colis.
 *
 * > *Une décision de produit qui ne vaut que là où quelqu'un a pensé à
 * > l'appliquer n'est pas une décision.*
 */
export function formatTimeShort(locale: string, iso: string): string {
  return heureDuJour(iso, locale);
}

/** "il y a 3 h" / "hier" — relatif auto */
export function formatRelativePast(
  locale: string,
  iso: string,
  nowMs: number
): string {
  const rtf = new Intl.RelativeTimeFormat(intlLocale(locale), {
    numeric: "auto",
  });
  const diffMs = new Date(iso).getTime() - nowMs;
  const diffHours = Math.round(diffMs / 3_600_000);
  if (Math.abs(diffHours) < 24) return rtf.format(diffHours, "hour");
  return rtf.format(Math.round(diffHours / 24), "day");
}

export function isSameDay(iso: string, nowMs: number): boolean {
  const a = new Date(iso);
  const b = new Date(nowMs);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** Mapping statique (clés i18n dynamiques interdites — convention §4.5) */
export function categoryLabel(t: Translator, category: ParcelCategory): string {
  switch (category) {
    case "CLOTHES":
      return t("categories.CLOTHES");
    case "SHOES":
      return t("categories.SHOES");
    case "FASHION_ACCESSORIES":
      return t("categories.FASHION_ACCESSORIES");
    case "OTHER_ACCESSORIES":
      return t("categories.OTHER_ACCESSORIES");
    case "BOOKS":
      return t("categories.BOOKS");
    case "DOCUMENTS":
      return t("categories.DOCUMENTS");
    case "SMALL_TOYS":
      return t("categories.SMALL_TOYS");
    case "PHONE":
      return t("categories.PHONE");
    case "COMPUTER":
      return t("categories.COMPUTER");
    case "OTHER_ELECTRONICS":
      return t("categories.OTHER_ELECTRONICS");
    case "CHECKED_BAG_23KG":
      return t("categories.CHECKED_BAG_23KG");
    case "CABIN_BAG_12KG":
      return t("categories.CABIN_BAG_12KG");
  }
}
