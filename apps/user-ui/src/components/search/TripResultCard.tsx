"use client";
import { billedKg, formatMoney } from "@/lib/pricing-example";

/**
 * D99 3A — en dessous de ce seuil, la place restante devient une CONTRAINTE et
 * mérite d'être dite ; au-dessus, c'est du décor. Un signal de rareté toujours
 * présent n'est pas un signal.
 */
const LOW_CAPACITY_KG = 5;

import Image from "next/image";
import { useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  Briefcase,
  ChevronRight,
  Cpu,
  FileText,
  Footprints,
  HelpCircle,
  Laptop,
  Package,
  Phone,
  Plane,
  Shirt,
  ShoppingBag,
  Star,
  Eye,
  ToyBrick,
  Train,
  Car,
  BadgeCheck,
  Award,
  Ticket,
} from "lucide-react";
import { useTranslations, useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import FavoriteButton from "@/components/favorites/FavoriteButton";
import { isPopular, showsViews } from "@/lib/trip-signals";
import {
  ParcelCategory,
  SearchFamily,
  TransportMode,
  YambaTripResult,
} from "./search-results.types";
import { SurchargePills } from "./SurchargePills";
import TripPricingPopover from "./TripPricingPopover";
import { formatRating, intlTagFor } from "@/lib/number-format";
import VilleEtPays from "@/components/shared/VilleEtPays";

import { dureeEnHeuresEtMinutes } from "@/lib/mesures/quantites";
type Props = {
  item: YambaTripResult;
  maxVisibleCategories?: number;
  highlightedCategories?: ParcelCategory[];
  /** D33 — familles filtrées : on affiche le supplément éventuel du Voyageur */
  highlightedFamilies?: SearchFamily[];
  /** D33 V2 — poids saisi : exemple pour CE poids et alerte capacité */
  weightKg?: number | null;
};

function TransportIcon({ mode, size = 13 }: { mode: TransportMode; size?: number }) {
  if (mode === "plane") return <Plane size={size} strokeWidth={2} />;
  if (mode === "train") return <Train size={size} strokeWidth={2} />;
  return <Car size={size} strokeWidth={2} />;
}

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

function getCategoryMeta(
  category: ParcelCategory,
  t: (k: string) => string
): { label: string; icon: React.ReactNode } {
  const map: Record<ParcelCategory, { label: string; icon: React.ReactNode }> = {
    clothes: { label: t("clothes"), icon: <Shirt size={12} /> },
    shoes: { label: t("shoes"), icon: <Footprints size={12} /> },
    "fashion-accessories": { label: t("fashion-accessories"), icon: <ShoppingBag size={12} /> },
    "other-accessories": { label: t("other-accessories"), icon: <Package size={12} /> },
    books: { label: t("books"), icon: <BookOpen size={12} /> },
    documents: { label: t("documents"), icon: <FileText size={12} /> },
    "small-toys": { label: t("small-toys"), icon: <ToyBrick size={12} /> },
    phone: { label: t("phone"), icon: <Phone size={12} /> },
    computer: { label: t("computer"), icon: <Laptop size={12} /> },
    "other-electronics": { label: t("other-electronics"), icon: <Cpu size={12} /> },
    "checked-bag-23kg": { label: t("checked-bag-23kg"), icon: <Briefcase size={12} /> },
    "cabin-bag-12kg": { label: t("cabin-bag-12kg"), icon: <Briefcase size={12} /> },
  };

  return map[category] ?? { label: category, icon: <Package size={12} /> };
}

export default function TripResultCard({
                                         item,
                                         maxVisibleCategories = 3,
                                         highlightedCategories = [],
                                         highlightedFamilies = [],
                                         weightKg = null,
                                       }: Props) {
  const t = useTranslations("search");
  const tCategories = useTranslations("search.categories");
  const tTransport = useTranslations("search.transportTabs");
  const locale = useLocale();
  const localeTag = intlTagFor(locale);

  const [avatarError, setAvatarError] = useState(false);
  const [pricingOpen, setPricingOpen] = useState(false);
  const showAvatarImage = !!item.travelerAvatarUrl && !avatarError;

  const pricingTriggerRef = useRef<HTMLButtonElement>(null);

  const travelerInitials =
    `${item.travelerFirstName?.slice(0, 1).toUpperCase() ?? "Y"}${
      item.travelerLastName?.slice(0, 1).toUpperCase() ?? ""
    }`;

  const travelerDisplayName = item.travelerFirstName
    ? `${item.travelerFirstName}${
      item.travelerLastName
        ? ` ${item.travelerLastName.slice(0, 1).toUpperCase()}.`
        : ""
    }`
    : "—";

  const times = useMemo(
    () => ({
      departure: item.departureTime,
      arrival: item.arrivalTime,
      duration:
        typeof item.durationMinutes === "number"
          ? dureeEnPhrase(item.durationMinutes, t)
          : null,
      nextDay: item.nextDay ?? false,
    }),
    [item.departureTime, item.arrivalTime, item.durationMinutes, item.nextDay]
  );

  /* D127 — le pays était composé ici, à la main : « , {pays} » dans un span 12 px gris. La règle
     (le pays qualifie la ville, donc plus petit et plus clair qu'elle ; et traduit pour le LECTEUR
     car le texte stocké est figé dans la langue du créateur — #353) vit maintenant dans
     `VilleEtPays`, que la liste « Mes trajets » consomme aussi. */

  const formattedDate = item.travelDate;

  const transportLabel =
    item.transportMode === "plane"
      ? tTransport("plane")
      : item.transportMode === "train"
        ? tTransport("train")
        : tTransport("car");

  const visibleCategories = item.allowedCategories.slice(0, maxVisibleCategories);
  const hiddenCount = Math.max(
    item.allowedCategories.length - maxVisibleCategories,
    0
  );

  // D123 — la règle partagée place le symbole, dont la position change avec la
  // langue (« 24,85 € » / « €24.85 »). Les trois chiffres de cette carte le
  // collaient derrière le nombre, et `item.currency` — un code ISO — servait de
  // caractère de repli.
  const formattedPrice = formatMoney(item.minPrice, localeTag, item.currency ?? undefined);

  const stopsLabel = useMemo(() => {
    if (item.stopovers === undefined || item.stopovers === null) return null;
    if (item.stopovers === 0) return t("direct");
    if (item.stopovers === 1 && item.stopoverCity) {
      return t("oneStopIn", { city: item.stopoverCity });
    }
    return t("stopsCount", { count: item.stopovers });
  }, [item.stopovers, item.stopoverCity, t]);

  const showLowCapacity =
    typeof item.remainingSlots === "number" &&
    item.remainingSlots > 0 &&
    item.remainingSlots < 3;

  // D13 — un trip PER_KG affiche son prix au kilo (le popover legacy n'a plus de sens)
  const isPerKg = typeof item.pricePerKg === "number" && item.pricePerKg > 0;
  const formattedPerKg = isPerKg
    ? formatMoney(item.pricePerKg as number, localeTag, item.currency ?? undefined)
    : null;

  /**
   * D99 3A/1A — ce que l'envoi coûte, pour le poids qui a servi au calcul.
   *
   * Le poids vient du DTO (`item.weightKg`), pas de la prop : le serveur y
   * renvoie celui qu'il a utilisé — le poids CHOISI par l'Expéditeur, ou le
   * colis SUPPOSÉ (`estimateKg`) quand il n'a encore rien choisi. La carte
   * n'a donc pas à savoir lequel des deux c'était.
   *
   * La mise en forme passe par la règle PARTAGÉE : deux décimales, toujours.
   * C'est elle qui manquait — le site arrondissait à l'euro là où le téléphone
   * donnait les centimes, pour le même trajet et le même colis.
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

  const hasPricesByCategory =
    !isPerKg && !!item.pricesByCategory && Object.keys(item.pricesByCategory).length > 0;

  return (
    <Link
      href={`/trips/${item.id}`}
      className="
        group block overflow-hidden rounded-2xl
        border border-slate-200 bg-white
        shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_16px_rgba(0,0,0,0.04)]
        transition-all duration-200
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mango focus-visible:ring-offset-2
        dark:focus-visible:ring-offset-slate-950
        hover:border-mango/40
        hover:shadow-[0_4px_24px_rgba(255,153,0,0.1),0_2px_8px_rgba(255,153,0,0.06)]
        dark:border-slate-800/80 dark:bg-slate-900
        dark:shadow-[0_1px_2px_rgba(0,0,0,0.3),0_4px_16px_rgba(0,0,0,0.2)]
        dark:hover:border-mango/30
        dark:hover:shadow-[0_4px_24px_rgba(255,153,0,0.15)]
      "
    >
      {/* ── En-tête : transport + date + capacité ──
          D99 4A — plus de bandeau peint ni de trait : la carte est UN objet
          (et un seul `<Link>`), les groupes se lisent par la proximité et la
          graisse. Le survol et le focus portent seuls le signal « cliquable ». */}
      <div className="flex min-h-[44px] items-center gap-3 px-4 pt-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-badge font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
          <TransportIcon mode={item.transportMode} />
          {transportLabel}
        </span>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {formattedDate}
        </span>

        <div className="flex-1" />

        {/* D46 — cœur : stopPropagation dans FavoriteButton (la carte est un lien) */}
        <FavoriteButton tripId={item.id} isFavorite={item.isFavorite} className="h-8 w-8" />

        {showLowCapacity && (
          <span className="inline-flex items-center gap-1 rounded-full border border-red-300/50 bg-red-50 px-2 py-0.5 text-puce font-semibold text-red-600 dark:border-red-500/30 dark:bg-red-950/30 dark:text-red-400">
            <AlertCircle size={10} strokeWidth={2.5} />
            {t("remainingSlots", { count: item.remainingSlots! })}
          </span>
        )}
      </div>

      {/* ── Horaires + prix ── */}
      <div className="grid items-center gap-4 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:gap-5">
        {/* Départ */}
        <div className="min-w-0">
          <div className="truncate text-intertitre font-semibold leading-tight text-slate-950 dark:text-white">
            <VilleEtPays ville={item.fromCity} codePays={item.fromCountryCode} paysStocke={item.fromCountry} locale={locale} />
          </div>
          {times.departure && (
            <div className="mt-0.5 text-corps font-semibold tabular-nums text-slate-700 dark:text-slate-200">
              {times.departure}
            </div>
          )}
        </div>

        {/* Route (durée + ligne + escales) */}
        <div className="flex flex-col items-center gap-1">
          {times.duration && (
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {times.duration}
            </div>
          )}
          <div className="relative flex w-full items-center gap-1.5">
            <div className="h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300 dark:bg-slate-600" />
            <div className="relative h-px flex-1 bg-slate-200 dark:bg-slate-800">
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white p-0.5 text-mango-on-tint dark:text-mango-on-dark dark:bg-slate-900">
                <TransportIcon mode={item.transportMode} size={12} />
              </div>
            </div>
            <div className="h-1.5 w-1.5 shrink-0 rounded-full bg-mango" />
          </div>
          {stopsLabel && (
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {stopsLabel}
            </div>
          )}
        </div>

        {/* Arrivée */}
        <div className="min-w-0 text-right">
          <div className="truncate text-intertitre font-semibold leading-tight text-slate-950 dark:text-white">
            <VilleEtPays ville={item.toCity} codePays={item.toCountryCode} paysStocke={item.toCountry} locale={locale} />
          </div>
          {times.arrival && (
            <div className="mt-0.5 inline-flex items-baseline gap-1">
              <span className="text-corps font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                {times.arrival}
              </span>
              {times.nextDay && (
                <sup className="inline-flex h-3.5 items-center rounded-[3px] bg-mango/15 px-1 text-puce font-bold text-amber-700 dark:text-mango-on-dark">
                  +1
                </sup>
              )}
            </div>
          )}
        </div>

        {/* Prix avec popover trigger sur "Starting from" */}
        {/* **R37 / D299 — LA COLONNE DU PRIX NE DICTE PAS LA LARGEUR DES VILLES.**
            La piste est en `auto`, donc aussi large que sa plus longue ligne, et
            la mention « Estimation pour 2,3 kg » remontée au plancher l'élargit.
            `whitespace-nowrap` reste pour le PRIX (un montant ne se coupe pas) ;
            la mention sous lui peut se replier — *ce qui ne doit pas fixer une
            piste `auto` doit pouvoir revenir à la ligne.*

            ⚠️ **ET CELA N'A PAS SUFFI À 768 px, c'est mesuré et c'est écrit** :
            « Bordeaux » (15 px) y reste tronqué de **5 px**, là où la mesure
            d'avant le lot n'en comptait aucun. La cause n'est donc pas (que)
            cette piste. Dette nommée dans R37.2 plutôt que corrigée au jugé :
            *une correction qu'on ne sait pas expliquer est une coïncidence qu'on
            vient de figer.* */}
        <div className="max-w-[160px] justify-self-end whitespace-nowrap text-right">
          {hasPricesByCategory ? (
            <button
              ref={pricingTriggerRef}
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setPricingOpen((v) => !v);
              }}
              aria-label={t("card.viewPricesByCategory")}
              aria-expanded={pricingOpen}
              className={[
                "group/price inline-flex items-center gap-1 rounded-md px-1 py-0.5 -mx-1",
                "text-xs font-medium text-slate-500 dark:text-slate-400",
                "transition-colors",
                "hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800/60 dark:hover:text-slate-300",
                pricingOpen
                  ? "bg-slate-100 text-slate-600 dark:bg-slate-800/60 dark:text-slate-300"
                  : "",
              ].join(" ")}
            >
              <span>{t("startingFrom")}</span>
              <HelpCircle size={11} strokeWidth={2} />
            </button>
          ) : (
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {/* D99 bis — quand la carte annonce un TOTAL, le libellé passe
                  SOUS le prix (ordre du téléphone) : on lit le chiffre, puis
                  pour quoi. Au-dessus, il ne reste que les cas legacy. */}
              {totalPourLePoids !== null ? null : isPerKg ? t("card.perKg") : t("startingFrom")}
            </div>
          )}

          {/* D99 3A — le GROS chiffre est ce que l'envoi coûte, pas le prix au
              kilo. Le prix au kilo compare des offres entre elles ; le total
              décide. Il passe donc en qualificatif, sous le total, et la ligne
              d'exemple disparaît — on remplace, on n'ajoute pas. */}
          <div className="text-grandTitre font-black leading-none tracking-tight text-slate-950 dark:text-white">
            {totalPourLePoids !== null ? (
              totalPourLePoids
            ) : isPerKg ? (
              <>
                {formattedPerKg}
                <span className="text-corps font-semibold text-slate-500 dark:text-slate-400">/kg</span>
              </>
            ) : (
              formattedPrice
            )}
          </div>
          {/* D99 bis — la mention dit une HYPOTHÈSE, jamais un seuil.
              « pour 2 kg, tout compris » se lisait comme une contrainte (« il
              faut 2 kg », « on ne peut pas envoyer moins ») alors que c'est le
              colis par défaut, que le curseur modifie. Le mot « estimation »
              le dit ; « ton colis » le dit quand l'Expéditeur a choisi. Le
              plancher de facturation (2,3 kg, D81) est expliqué dans le
              panneau de gauche — la carte n'a pas à le répéter, mais elle ne
              doit pas laisser croire à un minimum d'achat.
              « tout compris » sort d'ici : il est réaffirmé au tunnel et sur
              la page du trajet, et la ligne doit répondre à UNE question. */}
          {totalPourLePoids !== null && (
            <div className="mt-0.5 whitespace-normal text-xs font-medium text-slate-500 dark:text-slate-400">
              {poidsChoisi
                ? t("card.totalForMyWeight", { kg: poidsAffiche as number })
                : t("card.totalForWeight", { kg: poidsAffiche as number })}
            </div>
          )}
          {/* D99 3A (revu le 13/11 après revue d'écran) — DEUX lignes, pas quatre.
              Le prix au KILO quitte la carte : il servait à comparer les offres,
              mais toutes les cartes affichent désormais le total POUR LE MÊME
              COLIS — les totaux se comparent directement, et extrapoler vers un
              autre poids est le travail du curseur. Il reste sur la page du
              trajet, où l'on étudie une offre en détail.
              La CAPACITÉ restante ne s'affiche plus que quand elle CONTRAINT :
              « 23 kg dispo » sous un colis de 2 kg est du décor, et un signal de
              rareté toujours présent n'est pas un signal. Le mot « kg » voulait
              dire trois choses différentes dans la même colonne (le poids du
              colis, un prix unitaire, la place restante). */}
          {isPerKg && typeof item.remainingKg === "number" && item.remainingKg <= LOW_CAPACITY_KG && (
            <div className="mt-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400">
              {t("card.remainingKg", { kg: item.remainingKg })}
            </div>
          )}
          <SurchargePills conditions={item.familyConditions} highlightedFamilies={highlightedFamilies} />
          {isPerKg && weightKg && typeof item.remainingKg === "number" && item.remainingKg < weightKg && (
            <div className="mt-1 inline-flex rounded-md bg-slate-100 px-1.5 py-0.5 text-puce font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {t("card.notEnoughKg")}
            </div>
          )}

          {hasPricesByCategory && (
            <TripPricingPopover
              isOpen={pricingOpen}
              onCloseAction={() => setPricingOpen(false)}
              trip={item}
              triggerRef={pricingTriggerRef}
              highlightedCategories={highlightedCategories}
              align="bottom-right"
            />
          )}
        </div>
      </div>

      {/* ── Footer: tripper + catégories + chevron ── */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3 px-4 pb-3">
        {/* Tripper info */}
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="relative h-8 w-8 shrink-0">
            {item.superTripper && (
              <>
                <span className="absolute inset-0 rounded-full bg-[repeating-conic-gradient(#FF9900_0deg_14deg,transparent_14deg_28deg)] opacity-90" />
                <span className="absolute inset-[2px] rounded-full bg-white dark:bg-slate-900" />
              </>
            )}
            <div
              className={[
                "absolute overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800",
                item.superTripper ? "inset-[3px]" : "inset-0",
                item.profileVerified || item.superTripper
                  ? "border-2 border-mango"
                  : "border border-slate-300 dark:border-slate-700",
              ].join(" ")}
            >
              {showAvatarImage ? (
                <Image
                  src={item.travelerAvatarUrl!}
                  alt={item.travelerFirstName ?? "Traveler"}
                  fill
                  sizes="32px"
                  className="object-cover"
                  onError={() => setAvatarError(true)}
                />
              ) : (
                <div className="grid h-full w-full place-items-center bg-slate-100 text-puce font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                  {travelerInitials}
                </div>
              )}
            </div>
            {item.profileVerified && !item.superTripper && (
              <div className="absolute -bottom-0.5 -right-0.5 z-10 grid h-4 w-4 place-items-center rounded-full border-2 border-white bg-mango text-slate-950 dark:border-slate-900">
                <BadgeCheck size={9} strokeWidth={2.4} />
              </div>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <span className="font-semibold text-slate-900 dark:text-white">
                {travelerDisplayName}
              </span>
              {/* D99 2A — « Nouveau Voyageur » ne s'affiche plus ici. C'était la
                  branche `else` de « a une note » : sur une place de marché
                  jeune, c'était TOUTES les cartes, et la seule information
                  sociale de l'écran disait « aucun historique ». Un signal de
                  confiance absent est neutre ; un signal NÉGATIF affiché par
                  défaut travaille contre le produit. Ceux qui ONT une note
                  gardent leur étoile — la différence se voit d'elle-même. */}
              {typeof item.rating === "number" && (
                <span className="inline-flex items-center gap-0.5 text-xs">
                  <Star
                    size={11}
                    className="fill-mango-on-dark text-mango-on-dark"
                    strokeWidth={0}
                  />
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {formatRating(item.rating, intlTagFor(locale))}
                  </span>
                  {typeof item.reviewCount === "number" && (
                    <span className="text-slate-500 dark:text-slate-400">
                      ({item.reviewCount})
                    </span>
                  )}
                </span>
              )}
            </div>

            {(item.superTripper || item.verifiedTicket || showsViews(item.viewsCount)) && (
              <div className="mt-1 flex flex-wrap items-center gap-1">
                {/* D5 / C-PR6 — signal de popularité : pastille lisible, badge « Populaire » à partir de 20 vues */}
                {/* D100 4A — sous MIN_SHOWN_VIEWS, le compteur dessert le trajet. */}
                {showsViews(item.viewsCount) && (
                  <span className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-puce font-semibold ${isPopular(item.viewsCount) ? "bg-mango-tint text-amber-700 dark:bg-mango/15 dark:text-mango-on-dark" : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"}`} title={t("views", { count: item.viewsCount })}>
                    <Eye size={10} strokeWidth={2.5} />
                    {isPopular(item.viewsCount) ? t("badges.popular") : t("views", { count: item.viewsCount })}
                  </span>
                )}
                {item.superTripper && (
                  <span className="inline-flex items-center gap-0.5 rounded-md bg-mango-tint px-1.5 py-0.5 text-puce font-semibold text-amber-700 dark:bg-mango/15 dark:text-mango-on-dark">
                    <Award size={9} strokeWidth={2.5} />
                    {t("badges.superTripper")}
                  </span>
                )}
                {item.verifiedTicket && (
                  <span className="inline-flex items-center gap-0.5 rounded-md bg-teal-50 px-1.5 py-0.5 text-puce font-semibold text-teal-700 dark:bg-teal-950/40 dark:text-teal-400">
                    <Ticket size={9} strokeWidth={2.5} />
                    {t("badges.verifiedTicket")}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Catégories + chevron */}
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1">
            {visibleCategories.map((category) => {
              const meta = getCategoryMeta(category, tCategories);
              return (
                <span
                  key={category}
                  title={meta.label}
                  className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                >
                  {meta.icon}
                </span>
              );
            })}
            {hiddenCount > 0 && (
              <span
                className="inline-flex h-6 items-center justify-center rounded-full bg-slate-100 px-2 text-puce font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                title={t("moreCategoriesTooltip", { count: hiddenCount })}
              >
                +{hiddenCount}
              </span>
            )}
          </div>

          <ChevronRight
            size={16}
            className="shrink-0 text-slate-600 transition-transform group-hover:translate-x-0.5 dark:text-slate-400"
          />
        </div>
      </div>
    </Link>
  );
}
