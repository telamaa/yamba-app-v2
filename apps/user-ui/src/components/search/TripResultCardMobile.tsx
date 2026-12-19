"use client";

import { useTranslations, useLocale } from "next-intl";
import { ChevronRight, AlertCircle, HelpCircle, Eye } from "lucide-react";
import { isPopular, showsViews } from "@/lib/trip-signals";
import { billedKg, formatMoney } from "@/lib/pricing-example";

/** D99 3A — même seuil que la carte large : en dessous, la place CONTRAINT. */
const LOW_CAPACITY_KG = 5;
import { Link } from "@/i18n/navigation";
import FavoriteButton from "@/components/favorites/FavoriteButton";
import { useBottomSheet } from "@/hooks/useBottomSheet";
import TripPricingBottomSheet from "./TripPricingBottomSheet";
import { ParcelCategory, SearchFamily, YambaTripResult } from "./search-results.types";
import { SurchargePills } from "./SurchargePills";
import { countryName } from "@/lib/country-name";
import { formatRating, intlTagFor } from "@/lib/number-format";
import { MANGO } from "@/lib/charte-de-couleurs";
import { HAUTEUR_DE_CIBLE } from "@/lib/boutons/cible-tactile";

import { dureeEnHeuresEtMinutes } from "@/lib/mesures/quantites";
type Props = {
  item: YambaTripResult;
  highlightedCategories?: ParcelCategory[];
  /** D33 — familles filtrées : on affiche le supplément éventuel du Voyageur */
  highlightedFamilies?: SearchFamily[];
  /** D33 V2 — poids saisi : exemple pour CE poids et alerte capacité */
  weightKg?: number | null;
};

export default function YambaTripResultCardMobile({
                                                    item,
                                                    highlightedCategories = [],
                                         highlightedFamilies = [],
                                         weightKg = null,
                                                  }: Props) {
  const t = useTranslations("search");
  const locale = useLocale();
  const localeTag = intlTagFor(locale);
  const { isOpen, open, close } = useBottomSheet();

  /**
   * D99 3A/1A — ce que l'envoi coûte, pour le poids qui a servi au calcul.
   * Le poids vient du DTO : le serveur y renvoie celui qu'il a utilisé, choisi
   * par l'Expéditeur ou supposé (`estimateKg`). Même règle de mise en forme que
   * partout — deux décimales, toujours.
   */
  /* D100 2A — la mention nomme le poids que le prix FACTURE, pas celui que
     l'Expéditeur a posé sur le curseur. Sous le plancher (D81) les deux
     diffèrent et le montant ne bouge pas : nommer 1,5 kg à côté d'un prix de
     2,3 kg faisait passer un contrôle actif pour un contrôle inerte. */
  const poidsAffiche =
    typeof item.weightKg === "number" ? billedKg(item.weightKg) : null;
  /** L'Expéditeur a-t-il CHOISI ce poids, ou le lui suppose-t-on ? */
  const poidsChoisi = typeof weightKg === "number";
  const totalPourLePoids =
    poidsAffiche !== null && typeof item.totalForWeight === "number"
      ? formatMoney(item.totalForWeight, localeTag, item.currency ?? undefined)
      : null;

  const transportLabel = t(`transportTabs.${item.transportMode}`);
  const TransportIcon = getTransportIcon(item.transportMode);

  // Pays localisé pour le visiteur (le texte stocké est figé dans la locale du créateur)
  const fromCountry = countryName(item.fromCountryCode, locale, item.fromCountry);
  const toCountry = countryName(item.toCountryCode, locale, item.toCountry);

  const showRemainingAlert =
    typeof item.remainingSlots === "number" && item.remainingSlots <= 3;

  return (
    <>
      <Link
        href={`/trips/${item.id}`}
        className="
          block overflow-hidden rounded-2xl
          border border-slate-200 bg-white
          shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.04)]
          transition-all duration-200
          hover:border-mango/40
          hover:shadow-[0_4px_24px_rgba(255,153,0,0.1)]
          dark:border-slate-800/80 dark:bg-slate-900
          dark:shadow-[0_1px_2px_rgba(0,0,0,0.3),0_4px_16px_rgba(0,0,0,0.2)]
          dark:hover:border-mango/30
          dark:hover:shadow-[0_4px_24px_rgba(255,153,0,0.15)]
        "
      >
        {/* ── Header : transport + date + alerte ── */}
        <div className="flex items-center justify-between gap-2 px-3.5 pt-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-300">
              <TransportIcon size={12} strokeWidth={2} />
              {transportLabel}
            </span>
            <span className="truncate text-xs text-slate-500 dark:text-slate-400">
              {item.travelDate}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {showRemainingAlert && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-badge text-red-700 dark:bg-red-950/40 dark:text-red-400">
                <AlertCircle size={9} strokeWidth={2.5} />
                {t("card.remainingSlots", { count: item.remainingSlots! })}
              </span>
            )}
            {/* D46 — cœur (44 px de cible tactile via h-9 + marge) */}
            <FavoriteButton tripId={item.id} isFavorite={item.isFavorite} />
          </div>
        </div>

        {/* ── Body : horaires + prix ── */}
        <div className="px-3.5 py-3">
          {/* **R37 / D299 — `minmax(0,1fr)` ET NON `1fr`, et le dépôt avait déjà payé ce piège.**
              Avec `1fr`, le minimum d'une piste est le **min-content** de son contenu :
              agrandir « Direct » et la durée au plancher a élargi la colonne du milieu, qui
              a mangé celle des villes — mesuré à 390 px, « Brazzaville » et « Bordeaux »
              (14 px, INTOUCHÉS) sont devenus tronqués. `CLAUDE.md` nomme ce défaut depuis
              #175 : *« declare `grid-cols-[minmax(0,1fr)]` on mobile too and `min-w-0` on
              the cells »*. *Une correction de taille qui déborde sur la mise en page se
              corrige dans la mise en page, pas en baissant le plancher.* */}
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] items-start gap-2">
            {/* From — la VILLE d'abord : c'est l'info de décision de l'Expéditeur,
                l'heure est secondaire (le colis ne choisit pas son horaire).
                Le prix reste le seul élément en 18px de la carte. */}
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold leading-tight text-slate-900 dark:text-white">
                {item.fromCity}
              </div>
              {/* Le pays COLLE à la ville (il la qualifie) ; l'heure vient après.

                  **R37 / D299 — ET IL SE REPLIE, IL NE SE COUPE PAS.** D99 bis
                  avait FIXÉ le pays à 12 px (« un pays écrit à la taille de la
                  ville ne diffère que par la couleur ») ; la carte avait dérivé
                  à 10. Remis au plancher, « Congo-Brazzaville » ne tient pas
                  dans un tiers de 390 px — mesuré : 65 px de piste pour ~105 px
                  de texte. Alors il PASSE À LA LIGNE au lieu d'être tronqué :
                  *un nom coupé informe moins qu'un nom sur deux lignes*, et une
                  carte grandit d'une ligne quand il le faut (D286). */}
              {fromCountry && (
                <div className="mt-0.5 text-xs leading-snug text-slate-500 dark:text-slate-400">
                  {fromCountry}
                </div>
              )}
              <div className="mt-0.5 text-xs leading-snug tabular-nums text-slate-500 dark:text-slate-400">
                {item.departureTime}
              </div>
            </div>

            {/* Duration */}
            <div className="pt-1 text-center">
              {typeof item.durationMinutes === "number" && (
                <div className="mb-1 text-xs text-slate-500 dark:text-slate-400">
                  {dureeEnPhrase(item.durationMinutes, t)}
                </div>
              )}
              <div className="relative mx-1.5 h-px bg-slate-200 dark:bg-slate-700">
                <span className="absolute left-0 top-1/2 h-1 w-1 -translate-y-1/2 rounded-full bg-slate-400" />
                <span className="absolute right-0 top-1/2 h-1 w-1 -translate-y-1/2 rounded-full bg-mango" />
              </div>
              <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {item.stopovers && item.stopovers > 0
                  ? t("card.stopovers", { count: item.stopovers })
                  : t("card.direct")}
              </div>
            </div>

            {/* To */}
            <div className="min-w-0 text-right">
              <div className="truncate text-sm font-semibold leading-tight text-slate-900 dark:text-white">
                {item.toCity}
              </div>
              {/* R37 / D299 — même règle qu'au départ : le pays se replie. */}
              {toCountry && (
                <div className="mt-0.5 text-xs leading-snug text-slate-500 dark:text-slate-400">
                  {toCountry}
                </div>
              )}
              <div className="mt-0.5 text-xs leading-snug tabular-nums text-slate-500 dark:text-slate-400">
                {item.arrivalTime ?? ""}
                {item.nextDay && (
                  <sup className="ml-1 inline-block rounded bg-orange-100 px-1 py-px align-super text-puce font-medium text-orange-800 dark:bg-mango/20 dark:text-mango-on-dark">
                    +1
                  </sup>
                )}
              </div>
            </div>

            {/* Price — PER_KG (D13) ou legacy */}
            {/* **R37 / D299 — LA COLONNE DU PRIX NE DOIT PAS DICTER LA LARGEUR DES VILLES.**

                Mesuré à 390 px : la rangée fait 328 px et la piste `auto` du
                prix en prenait **125,7**, laissant **59 px** à chacune des trois
                colonnes de noms — de quoi tronquer « Congo-Brazzaville » de
                45 px. La cause n'est pas la grille (`minmax(0,1fr)` était déjà
                juste) mais le CONTENU de cette colonne : la mention
                « Estimation pour 2,3 kg », remontée de 9 à 12 px, fixe la
                largeur d'une piste `auto`.

                `max-w-[108px]` la laisse donc REVENIR À LA LIGNE au lieu
                d'élargir sa piste. *Une piste `auto` est aussi large que sa plus
                longue ligne : ce qui ne doit pas la fixer doit pouvoir se
                replier.* */}
            <div className="min-w-[50px] max-w-[96px] justify-self-end text-right">
              {typeof item.pricePerKg === "number" && item.pricePerKg > 0 ? (
                <>
                  {/* D99 3A — le gros chiffre est ce que l'envoi COÛTE ; le prix
                      au kilo descend en qualificatif. Mêmes règles que la carte
                      large, mot pour mot. */}
                  {/* D99 bis — le libellé passe SOUS le prix (ordre du
                      téléphone) : on lit le chiffre, puis pour quoi. */}
                  {totalPourLePoids === null && (
                    <div className="text-xs leading-none text-slate-500 dark:text-slate-400">
                      {t("card.perKg")}
                    </div>
                  )}
                  {/* D99 3A — deux lignes : le total, et pour quoi. Le prix au
                      kilo quitte la carte (voir la carte large), et la place
                      restante ne se dit que lorsqu'elle contraint. */}
                  {totalPourLePoids !== null ? (
                    <>
                      <div className="mt-1 text-lg font-semibold leading-tight text-slate-900 dark:text-white">
                        {totalPourLePoids}
                      </div>
                      {/* La mention dit une HYPOTHÈSE, jamais un seuil : « pour
                          2 kg » se lisait comme un minimum d'achat. */}
                      <div className="text-xs leading-none text-slate-500 dark:text-slate-400">
                        {poidsChoisi
                          ? t("card.totalForMyWeight", { kg: poidsAffiche as number })
                          : t("card.totalForWeight", { kg: poidsAffiche as number })}
                      </div>
                    </>
                  ) : (
                    <div className="mt-1 text-lg font-semibold leading-tight text-slate-900 dark:text-white">
                      {formatMoney(item.pricePerKg, localeTag, item.currency ?? undefined)}
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400">/kg</span>
                    </div>
                  )}
                  {typeof item.remainingKg === "number" && item.remainingKg <= LOW_CAPACITY_KG && (
                    <div className="text-xs font-medium text-teal-700 dark:text-teal-400">
                      {t("card.remainingKg", { kg: item.remainingKg })}
                    </div>
                  )}
                  <SurchargePills conditions={item.familyConditions} highlightedFamilies={highlightedFamilies} size="[9px]" />

                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      open();
                    }}
                    className={`${HAUTEUR_DE_CIBLE} inline-flex items-center justify-end gap-0.5 text-xs leading-none text-slate-500 transition-colors hover:text-slate-600 dark:text-slate-400 dark:hover:text-slate-300`}
                    aria-label={t("card.viewPricesByCategory")}
                  >
                    <HelpCircle size={9} strokeWidth={2} />
                    <span>{t("card.fromPrice")}</span>
                  </button>
                  <div className="mt-1 text-lg font-semibold leading-tight text-slate-900 dark:text-white">
                    {formatMoney(item.minPrice, localeTag, item.currency ?? undefined)}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* ── Footer : tripper + catégories ── */}
        <div className="mt-1.5 flex items-center justify-between gap-2 px-3.5 pb-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Avatar item={item} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-corps font-semibold leading-tight text-slate-900 dark:text-white">
                {item.travelerFirstName}{" "}
                {item.travelerLastName?.charAt(0)}.
              </div>
              <div className="truncate text-xs leading-tight text-slate-500 dark:text-slate-400">
                {/* D99 2A — plus de « Nouveau Voyageur » : c'était la branche
                    `else` de « a une note », donc toutes les cartes. */}
                {typeof item.rating === "number" && (
                  <>
                    <span className="text-mango-on-tint dark:text-mango-on-dark">★</span>{" "}
                    {formatRating(item.rating, intlTagFor(locale))}{" "}
                    {typeof item.reviewCount === "number" && (
                      <span className="text-slate-500 dark:text-slate-400">
                        ({item.reviewCount})
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            {/* D5 / C-PR6 — signal de popularité : pastille « n vues », « Populaire » à partir de 20 vues */}
            {/* D100 4A — même seuil que la carte large et que le téléphone. */}
            {showsViews(item.viewsCount) && (
              <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-puce font-semibold ${isPopular(item.viewsCount) ? "bg-mango-tint text-amber-700 dark:bg-mango/15 dark:text-mango-on-dark" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`}>
                <Eye size={10} strokeWidth={2.5} />
                {isPopular(item.viewsCount) ? t("badges.popular") : item.viewsCount}
              </span>
            )}
            <CategoryPreview categories={item.allowedCategories} />
            <ChevronRight
              size={14}
              strokeWidth={2}
              className="text-slate-500 dark:text-slate-400"
            />
          </div>
        </div>
      </Link>

      <TripPricingBottomSheet
        isOpen={isOpen}
        onClose={close}
        trip={item}
        highlightedCategories={highlightedCategories}
      />
    </>
  );
}

// ── Sub-components ──

function Avatar({ item }: { item: YambaTripResult }) {
  const initials = `${item.travelerFirstName?.charAt(0) ?? ""}${item.travelerLastName?.charAt(0) ?? ""}`;
  const isSuperTripper = item.superTripper;

  return (
    <div className="relative h-7 w-7 shrink-0">
      {isSuperTripper && (
        <div
          aria-hidden
          className="absolute -inset-[1.5px] rounded-full"
          style={{
            background:
              `conic-gradient(from 0deg, ${MANGO.repos}, ${MANGO.surSombre}, ${MANGO.repos})`,
          }}
        />
      )}
      <div className="relative flex h-7 w-7 items-center justify-center overflow-hidden rounded-full bg-orange-100 text-puce font-semibold text-orange-700 dark:bg-orange-900/40 dark:text-orange-300">
        {item.travelerAvatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.travelerAvatarUrl}
            alt={`${item.travelerFirstName ?? ""} ${item.travelerLastName ?? ""}`}
            className="h-full w-full object-cover"
          />
        ) : (
          initials
        )}
      </div>
    </div>
  );
}

function CategoryPreview({
                           categories,
                         }: {
  categories: ParcelCategory[];
}) {
  const previewCount = 2;
  const visible = categories.slice(0, previewCount);
  const overflow = categories.length - visible.length;

  return (
    <div className="flex items-center gap-1">
      {visible.map((cat) => (
        <div
          key={cat}
          className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
          aria-hidden
        >
          {renderCategoryMiniIcon(cat)}
        </div>
      ))}
      {overflow > 0 && (
        <span className="px-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
          +{overflow}
        </span>
      )}
    </div>
  );
}

// ── Helpers ──

/**
 * La durée, mise en phrase par le dictionnaire (R72 ⑦).
 *
 * ⛔ **Elle était écrite « 2 h 05 » dans les deux langues** : le « h » est un
 * **mot**, pas une mise en forme, et un anglophone ne lit pas le « h » détaché
 * du français. La règle rend des nombres (`lib/mesures/quantites.ts`), et
 * c'est ici que les mots se posent — *une règle qui porte son libellé force sa
 * traduction à vivre avec elle* (D274).
 */
function dureeEnPhrase(
  minutesTotal: number,
  t: ReturnType<typeof useTranslations>
): string {
  const { heures, minutes } = dureeEnHeuresEtMinutes(minutesTotal);
  return minutes === null
    ? t("card.durationHours", { h: heures })
    : t("card.durationHoursMinutes", { h: heures, m: minutes });
}

function getTransportIcon(mode: string) {
  return function TransportIconCmp({
                                     size = 14,
                                     strokeWidth = 2,
                                   }: {
    size?: number;
    strokeWidth?: number;
  }) {
    if (mode === "plane") {
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
          <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />
        </svg>
      );
    }
    if (mode === "train") {
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="3" width="16" height="16" rx="2" />
          <path d="M4 11h16" />
          <circle cx="8" cy="15" r="1" />
          <circle cx="16" cy="15" r="1" />
        </svg>
      );
    }
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 17h14M5 17l1-7h12l1 7M5 17v3M19 17v3M7 13h10" />
        <circle cx="7" cy="14.5" r="1" />
        <circle cx="17" cy="14.5" r="1" />
      </svg>
    );
  };
}

function renderCategoryMiniIcon(cat: ParcelCategory) {
  const props = {
    width: 11,
    height: 11,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  switch (cat) {
    case "clothes":
      return (
        <svg {...props}>
          <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" />
        </svg>
      );
    case "documents":
      return (
        <svg {...props}>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
        </svg>
      );
    case "books":
      return (
        <svg {...props}>
          <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
        </svg>
      );
    default:
      return (
        <svg {...props}>
          <rect x="3" y="3" width="18" height="18" rx="2" />
        </svg>
      );
  }
}
