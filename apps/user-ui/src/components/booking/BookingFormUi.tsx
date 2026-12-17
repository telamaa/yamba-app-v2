"use client";

import {
  Briefcase,
  Bus,
  Camera,
  Check,
  CreditCard,
  Info,
  MapPin,
  Package,
  Plane,
  ShieldCheck,
  Train,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  type ChangeEvent,
  type ReactNode,
  useCallback,
  useId,
  useRef,
} from "react";
import type {
  LocationKind,
  LocationPoint,
  ParcelPhoto,
} from "./booking.types";
import { MANGO, NOTATION } from "@/lib/charte-de-couleurs";
import { CIBLE_TACTILE } from "@/lib/boutons/cible-tactile";
import { TuileDAjoutDePhoto } from "@/components/ui/TuileDAjoutDePhoto"; // R48.2
import { inviteDAjoutVisible } from "@/lib/photos/tuile-dajout"; // R48.2 ②

// ============================================================
// COLOR TOKENS
// ============================================================

export const MANGO_HOVER = "#E68A00";
export const TEAL = "#0F766E";
export const TEAL_DONE = "#0F6E56";
// Charte §3.4 : teal/slate — plus de bleu « info » hors palette
export const TIP_BG = "rgba(15,118,110,0.07)";
export const TIP_TEXT = "#334155";
export const TIP_TITLE = "#0F766E";
export const CHARTER_BG = MANGO.fondChaud;
export const CHARTER_BORDER = "#FAC775";
// D213 — le second usage de la teinte de notation : le fond de l’icône de
// charte, qui accompagne l’étoile. Deux usages d’UNE valeur, un seul domicile.
export const CHARTER_ICON_BG = NOTATION.etoile;
export const CHARTER_TEXT = MANGO.encreSurFondClair;
export const CHARTER_TITLE = "#633806";
export const PHOTO_GRADIENT_FROM = "#534AB7";
export const PHOTO_GRADIENT_TO = "#7F77DD";
export const BADGE_REQUIRED_BG = "#FCEBEB";
export const BADGE_REQUIRED_TEXT = "#791F1F";

// ============================================================
// RENDER MARKDOWN-LIKE BOLD (**word**)
// ============================================================

export function RenderBoldText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={i} className="font-medium">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <span key={i}>{part}</span>;
      })}
    </>
  );
}

// ============================================================
// FORM FIELD
// ============================================================

type FormFieldProps = {
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  badge?: ReactNode;
};

export function FormField({ label, hint, error, children, badge }: FormFieldProps) {
  return (
    <div className="mb-4">
      <label className="mb-1.5 flex items-center gap-1.5 text-corps font-medium text-slate-600 dark:text-slate-300">
        <span>{label}</span>
        {badge}
      </label>
      {children}
      {hint && !error && (
        <div className="mt-1.5 text-xs leading-5 text-slate-500 dark:text-slate-400">
          {hint}
        </div>
      )}
      {error && (
        <div className="mt-1.5 text-xs font-medium text-mango-on-tint dark:text-mango-on-dark" >
          {error}
        </div>
      )}
    </div>
  );
}

export function RequiredBadge({ label }: { label: string }) {
  return (
    <span
      className="ml-1 rounded-full px-2 py-[2px] text-xs font-medium"
      style={{ backgroundColor: BADGE_REQUIRED_BG, color: BADGE_REQUIRED_TEXT }}
    >
      {label}
    </span>
  );
}

// ============================================================
// INFO TOOLTIP
// ============================================================

export function InfoTooltip({ content }: { content: string }) {
  return (
    <span className="group ml-1 inline-flex items-center">
      <button
        type="button"
        className="inline-flex items-center text-slate-500 dark:text-slate-400 transition-colors hover:text-slate-600 focus:text-slate-600 focus:outline-none dark:hover:text-slate-300 dark:focus:text-slate-300"
        aria-label={content}
      >
        <Info size={13} />
      </button>
      {/* Elle s'ouvrait VERS LE HAUT : sur le premier champ d'une carte, elle
          sortait par le bord supérieur et se faisait rogner (capture du 17/10).
          Vers le bas, elle se pose sur le champ — jamais hors du cadre.
          Puis elle était CENTRÉE SUR SON ICÔNE (left-1/2 -translate-x-1/2) : sur
          un champ en demi-colonne de téléphone, 16 rem centrées sur une icône
          posée près du libellé dépassent par la GAUCHE, et le conteneur de
          défilement de BookingMobile les rogne (overflow-y-auto ramène aussi
          l'axe X à auto — un `visible` ne survit jamais seul). Elle s'ancre
          désormais sur le BORD GAUCHE DU CHAMP (le <label> porte `relative`) et
          ne dépasse jamais sa largeur : aucune position ne peut la tronquer. */}
      <span
        role="tooltip"
        className="pointer-events-none absolute top-full left-0 z-30 mt-1.5 w-[min(16rem,100%)] rounded-md bg-slate-900 px-2.5 py-1.5 text-badge font-normal leading-[1.5] text-white opacity-0 shadow-lg transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100 dark:bg-slate-100 dark:text-slate-900"
      >
        {content}
      </span>
    </span>
  );
}

// ============================================================
// FORM INPUTS
// ============================================================

type FormInputProps = {
  value: string;
  onChangeAction: (value: string) => void;
  placeholder?: string;
  type?: "text" | "tel" | "email" | "number";
  hasError?: boolean;
  inputMode?: "text" | "numeric" | "decimal" | "tel" | "email";
  autoComplete?: string;
};

export function FormInput({
                            value,
                            onChangeAction,
                            placeholder,
                            type = "text",
                            hasError,
                            inputMode,
                            autoComplete,
                          }: FormInputProps) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChangeAction(e.target.value)}
      placeholder={placeholder}
      inputMode={inputMode}
      autoComplete={autoComplete}
      className={[
        "w-full rounded-lg border bg-white px-3 py-2.5 text-corps text-slate-900 focus:outline-none dark:bg-slate-900 dark:text-white",
        hasError
          ? "border-mango"
          : "border-slate-200 focus:border-mango dark:border-slate-700",
      ].join(" ")}
    />
  );
}

type FormSelectProps<T extends string> = {
  value: T;
  onChangeAction: (value: T) => void;
  options: Array<{ value: T; label: string }>;
  hasError?: boolean;
};

export function FormSelect<T extends string>({
                                               value,
                                               onChangeAction,
                                               options,
                                               hasError,
                                             }: FormSelectProps<T>) {
  return (
    <select
      value={value}
      onChange={(e) => onChangeAction(e.target.value as T)}
      className={[
        "w-full rounded-lg border bg-white px-3 py-2.5 text-corps text-slate-900 focus:outline-none dark:bg-slate-900 dark:text-white",
        hasError
          ? "border-mango"
          : "border-slate-200 focus:border-mango dark:border-slate-700",
      ].join(" ")}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

type FormTextareaProps = {
  value: string;
  onChangeAction: (value: string) => void;
  placeholder?: string;
  rows?: number;
  hasError?: boolean;
};

export function FormTextarea({
                               value,
                               onChangeAction,
                               placeholder,
                               rows = 2,
                               hasError,
                             }: FormTextareaProps) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChangeAction(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      className={[
        "w-full resize-y rounded-lg border bg-white px-3 py-2.5 text-corps text-slate-900 focus:outline-none dark:bg-slate-900 dark:text-white",
        hasError
          ? "border-mango"
          : "border-slate-200 focus:border-mango dark:border-slate-700",
      ].join(" ")}
    />
  );
}

// ============================================================
// TIP BLOCK
// ============================================================

type TipBlockProps = {
  icon: ReactNode;
  title: string;
  items: string[];
  ordered?: boolean;
  extraLink?: { label: string; onClickAction: () => void };
};

export function TipBlock({ icon, title, items, ordered, extraLink }: TipBlockProps) {
  const ListTag = ordered ? "ol" : "ul";
  return (
    <div className="mb-5 rounded-lg p-4" style={{ backgroundColor: TIP_BG }}>
      <div
        className="mb-2.5 flex items-center gap-2 text-corps font-medium"
        style={{ color: TIP_TITLE }}
      >
        {icon}
        <span>{title}</span>
      </div>
      <ListTag
        className="m-0 list-disc pl-5 text-corps leading-[1.7]"
        style={{ color: TIP_TEXT, listStyleType: ordered ? "decimal" : "disc" }}
      >
        {items.map((item, i) => (
          <li key={i} className="mb-1 last:mb-0">
            <RenderBoldText text={item} />
            {i === items.length - 1 && extraLink && (
              <>
                {" "}
                <button
                  type="button"
                  onClick={extraLink.onClickAction}
                  className="underline underline-offset-2 hover:no-underline"
                  style={{ color: TIP_TITLE }}
                >
                  {extraLink.label}
                </button>
              </>
            )}
          </li>
        ))}
      </ListTag>
    </div>
  );
}

// ============================================================
// CHARTER BLOCK
// ============================================================

type CharterBlockProps = {
  title: string;
  subtitle: string;
  intro: string;
  items: string[];
  disclaimer: string;
  fullLinkLabel: string;
  onFullLinkClickAction: () => void;
};

export function CharterBlock({
                               title,
                               subtitle,
                               intro,
                               items,
                               disclaimer,
                               fullLinkLabel,
                               onFullLinkClickAction,
                             }: CharterBlockProps) {
  return (
    <div
      // Light : crème/ambre (charte historique) · Dark : mango translucide — un
      // bloc crème opaque en dark cassait la page (revue captures PR-C)
      className="mb-4 rounded-lg border p-5 bg-mango-tint-strong border-[#FAC775] dark:bg-mango/10 dark:border-mango/30"
    >
      <div className="mb-3 flex items-center gap-2.5">
        <div
          className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-white"
          style={{ backgroundColor: CHARTER_ICON_BG }}
        >
          <ShieldCheck size={18} />
        </div>
        <div>
          <div className="text-intertitre font-medium text-[#633806] dark:text-mango-on-dark">
            {title}
          </div>
          <div className="mt-0.5 text-xs text-mango-on-tint dark:text-slate-400">
            {subtitle}
          </div>
        </div>
      </div>
      <div className="text-corps leading-[1.65] text-mango-on-tint dark:text-slate-200">
        <p className="mb-2">{intro}</p>
        <ul className="mb-2 list-disc pl-5">
          {items.map((item, i) => (
            <li key={i} className="mb-1">
              <RenderBoldText text={item} />
            </li>
          ))}
        </ul>
        <p className="mb-3">{disclaimer}</p>
        <button
          type="button"
          onClick={onFullLinkClickAction}
          className={`${CIBLE_TACTILE} font-medium text-[#633806] underline-offset-2 hover:underline dark:text-mango-on-dark`}
        >
          {fullLinkLabel} →
        </button>
      </div>
    </div>
  );
}

// ============================================================
// CHARTER ACCEPTANCE CHECKBOX
// ============================================================

type DocumentAccepte = { label: string; href: string };

type CharterCheckboxProps = {
  checked: boolean;
  onChangeAction: (checked: boolean) => void;
  title: string;
  /** Ce que cocher ENGAGE, en une phrase. */
  engagement: string;
  /** Les documents acceptés, chacun consultable. */
  documents: readonly DocumentAccepte[];
  hasError?: boolean;
};

/**
 * La case d'acceptation du tunnel — R41.6 ②, D342 1F.
 *
 * ⛔ **Ce qu'elle faisait, mesuré le 13/12** : elle faisait accepter trois
 * documents dont **les trois liens rendaient 404**, et n'en montrait que deux.
 * *Une case qui fait accepter ce qu'on ne peut pas lire n'est pas un
 * consentement, c'est une signature à l'aveugle.*
 *
 * ── TROIS CHANGEMENTS, ET LE PREMIER EST LE PLUS IMPORTANT ───────────────────
 *   ① elle dit **ce qu'elle engage** (`engagement`) : certifier un contenu,
 *      acheter un service, conclure un contrat avec un tiers — trois actes, un
 *      seul geste, et le membre a le droit de savoir lesquels ;
 *   ② les documents sont une **liste**, plus des fragments de phrase. Le
 *      gabarit `descPrefix` + lien + `descJoin` + lien + `descSuffix` tenait à
 *      DEUX liens et imposait l'ordre des mots français au traducteur — *une
 *      phrase découpée en fragments n'est pas traduisible, elle est recopiable* ;
 *   ③ la case reste **unique** : trois cases pour un même geste n'ajoutent aucun
 *      consentement, elles ajoutent trois occasions d'abandonner. C'est le
 *      SERVEUR qui distingue, en enregistrant une ligne par document (lot ③).
 */
export function CharterCheckbox({
                                  checked,
                                  onChangeAction,
                                  title,
                                  engagement,
                                  documents,
                                  hasError,
                                }: CharterCheckboxProps) {
  const id = useId();

  // Les liens vers les documents vivent HORS du <label> : cliqués à l'intérieur,
  // ils cochaient la case en même temps qu'ils ouvraient le document — lire les CGV
  // revenait à les accepter. Ils s'ouvrent aussi dans un nouvel onglet, sinon quitter
  // le tunnel pour lire un document perd le brouillon (il vit en mémoire de page).
  return (
    <div
      className={[
        "rounded-lg border p-4 transition-colors",
        "bg-slate-50 dark:bg-slate-900",
        hasError
          ? "border-mango"
          : "border-transparent hover:border-slate-200 dark:hover:border-slate-700",
      ].join(" ")}
    >
      <label htmlFor={id} className="flex cursor-pointer items-start gap-3">
        <input
          id={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChangeAction(e.target.checked)}
          className="mt-0.5 h-[18px] w-[18px] flex-shrink-0 cursor-pointer accent-mango"
        />
        <span className="text-sm font-medium">{title}</span>
      </label>
      <p className="mt-1 pl-[30px] text-xs leading-[1.5] text-slate-500 dark:text-slate-400">
        {engagement}
      </p>
      <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 pl-[30px] text-xs leading-[1.5]">
        {documents.map((doc) => (
          <li key={doc.href}>
            <a
              href={doc.href}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:no-underline"
              style={{ color: TIP_TEXT }}
            >
              {doc.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ============================================================
// INSURANCE OPTION (div role="button", nested <button> allowed)
// ============================================================

type InsuranceOptionProps = {
  selected: boolean;
  onSelectAction: () => void;
  title: string;
  price: string;
  priceVariant?: "free" | "paid";
  description: ReactNode;
  extraLink?: { label: string; onClickAction: () => void };
};

export function InsuranceOption({
                                  selected,
                                  onSelectAction,
                                  title,
                                  price,
                                  priceVariant = "paid",
                                  description,
                                  extraLink,
                                }: InsuranceOptionProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onClick={onSelectAction}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelectAction();
        }
      }}
      className={[
        "mb-2.5 flex w-full cursor-pointer items-start gap-3 rounded-lg border p-4 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500",
        selected
          ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40"
          : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600",
      ].join(" ")}
    >
      <span
        className={[
          "mt-0.5 inline-flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-full border-2",
          selected ? "border-emerald-500" : "border-slate-300 dark:border-slate-600",
        ].join(" ")}
        aria-hidden="true"
      >
        {selected && <span className="h-[8px] w-[8px] rounded-full bg-emerald-500" />}
      </span>
      <div className="flex-1">
        <div className="mb-1 flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-slate-900 dark:text-white">
            {title}
          </span>
          <span
            className={[
              "shrink-0 whitespace-nowrap text-corps font-semibold",
              priceVariant === "free"
                ? "text-slate-500 dark:text-slate-400"
                : "text-teal-700 dark:text-teal-400",
            ].join(" ")}
          >
            {price}
          </span>
        </div>
        <div className="text-xs leading-[1.55] text-slate-600 dark:text-slate-400">
          {description}
          {extraLink && (
            <>
              {" "}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  extraLink.onClickAction();
                }}
                className="text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-400"
              >
                {extraLink.label}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// LOCATION (pickup / delivery)
// ============================================================

export function getLocationIcon(kind: LocationKind): LucideIcon {
  switch (kind) {
    case "AIRPORT":
      return Plane;
    case "TRAIN_STATION":
      return Train;
    case "BUS_STATION":
      return Bus;
    case "PARCEL_POINT":
      return Package;
    case "ADDRESS":
      return MapPin;
    default:
      return MapPin;
  }
}

type LocationOptionProps = {
  location: LocationPoint;
  selected: boolean;
  onSelectAction: () => void;
  hasError?: boolean;
};

/**
 * Les lieux de rendez-vous — une LISTE À PLAT, plus de cartes encadrées.
 * Revue UX du 17/10 : deux colonnes de rectangles bordés donnaient à un simple
 * choix de point de rencontre le poids visuel d'un formulaire. Ici : une ligne
 * par lieu, séparées par un filet, la sélection portée par la pastille mangue
 * (la couleur de décision du produit — le vert émeraude d'avant n'appartenait
 * à rien) et la souplesse du lieu renvoyée à droite, en retrait.
 */
export function LocationOption({
                                 location,
                                 selected,
                                 onSelectAction,
                                 hasError,
                               }: LocationOptionProps) {
  const Icon = getLocationIcon(location.kind);
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelectAction}
      className="flex w-full items-center gap-3 py-4 text-left transition-opacity hover:opacity-80"
    >
      <Icon
        size={17}
        strokeWidth={1.75}
        className={[
          "flex-shrink-0",
          selected ? "text-amber-700 dark:text-mango-on-dark" : "text-slate-500 dark:text-slate-400",
        ].join(" ")}
      />
      <span className="min-w-0 flex-1">
        <span
          className={[
            "block truncate text-corps",
            selected
              ? "font-semibold text-slate-900 dark:text-white"
              : "font-medium text-slate-700 dark:text-slate-300",
          ].join(" ")}
        >
          {location.label}
        </span>
        {location.subLabel && (
          <span className="mt-0.5 block truncate text-xs text-slate-500 dark:text-slate-400">
            {location.subLabel}
          </span>
        )}
      </span>
      {location.addressShort && (
        <span className="flex-shrink-0 text-xs text-slate-500 dark:text-slate-400">
          {location.addressShort}
        </span>
      )}
      {/* La pastille à DROITE — même grammaire que « Ton colis » et
          « Protection du colis » : le libellé se lit d'abord, le choix se pose
          au bout de la ligne, toujours au même endroit d'un bloc à l'autre. */}
      <span
        className={[
          "inline-flex h-[22px] w-[22px] flex-shrink-0 items-center justify-center rounded-full border-[1.5px]",
          selected
            ? "border-mango"
            : hasError
              ? "border-mango/60"
              : "border-slate-300 dark:border-slate-600",
        ].join(" ")}
        aria-hidden="true"
      >
        {selected && <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: MANGO.repos }} />}
      </span>
    </button>
  );
}

/**
 * Le conteneur des lignes de lieu : une CARTE bordée, un filet entre les lignes.
 * Même objet que « Ton colis » — un bloc de choix se reconnaît à sa forme, pas
 * à sa place dans la page.
 */
export function LocationList({ children }: { children: ReactNode }) {
  return (
    <div
      role="radiogroup"
      className="divide-y divide-slate-100 rounded-2xl border border-slate-200 px-4 dark:divide-slate-800/70 dark:border-slate-800"
    >
      {children}
    </div>
  );
}

type LocationDisplayProps = {
  location: LocationPoint | undefined;
  hint?: string;
};

/** Le Voyageur n'a pas précisé de lieu : la réservation reste possible, le lieu se convient au fil. */
export function LocationMissing({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-2.5 py-2.5 text-corps leading-relaxed text-slate-500 dark:text-slate-400">
      <MapPin size={16} className="mt-0.5 flex-shrink-0 text-slate-500 dark:text-slate-400" />
      <span>{text}</span>
    </div>
  );
}

/** Un seul lieu possible : rien à choisir, donc ni pastille ni cadre — une ligne. */
export function LocationDisplay({ location, hint }: LocationDisplayProps) {
  // Défense : un trajet publié sans lieu passait ici avec `undefined` et cassait l'écran.
  if (!location) return null;
  const Icon = getLocationIcon(location.kind);
  return (
    // Un seul lieu : pas de choix, donc pas de pastille — mais la même carte,
    // pour que la page ne change pas de grammaire selon le trajet.
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 px-4 py-4 dark:border-slate-800">
      <Icon size={17} strokeWidth={1.75} className="flex-shrink-0 text-slate-500 dark:text-slate-400" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-corps font-medium text-slate-800 dark:text-slate-100">
          {location.label}
        </div>
        {location.subLabel && (
          <div className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
            {location.subLabel}
          </div>
        )}
        {hint && (
          <div className="mt-0.5 text-xs italic text-slate-500 dark:text-slate-400">
            {hint}
          </div>
        )}
      </div>
      {location.addressShort && (
        <span className="flex-shrink-0 text-xs text-slate-500 dark:text-slate-400">
          {location.addressShort}
        </span>
      )}
    </div>
  );
}

// ============================================================
// PHOTO SLOT & GRID
// ============================================================

type PhotoSlotProps = {
  photo?: ParcelPhoto;
  onAddAction?: (files: File[]) => void;
  onRemoveAction?: () => void;
  addLabel: string;
  removeAriaLabel: string;
};

export function PhotoSlot({
                            photo,
                            onAddAction,
                            onRemoveAction,
                            addLabel,
                            removeAriaLabel,
                          }: PhotoSlotProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files ?? []);
      if (files.length > 0 && onAddAction) {
        onAddAction(files);
      }
      e.target.value = "";
    },
    [onAddAction]
  );

  if (photo) {
    return (
      <div
        className="relative aspect-square overflow-hidden rounded-lg text-white"
        style={{
          background: `linear-gradient(135deg, ${PHOTO_GRADIENT_FROM}, ${PHOTO_GRADIENT_TO})`,
        }}
      >
        {photo.previewUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo.previewUrl}
            alt={photo.label ?? ""}
            className="h-full w-full object-cover opacity-90"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <Camera size={28} />
          </div>
        )}
        {photo.label && (
          <div className="absolute bottom-1.5 left-1.5 right-1.5 rounded bg-black/55 px-1.5 py-0.5 text-center text-puce font-medium">
            {photo.label}
          </div>
        )}
        {onRemoveAction && (
          <button
            type="button"
            onClick={onRemoveAction}
            aria-label={removeAriaLabel}
            className="group absolute right-0 top-0 flex h-9 w-9 items-center justify-center"
          >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-black/45 text-white transition-colors group-hover:bg-black/70">
            <X size={12} />
                  </span>
                </button>
        )}
      </div>
    );
  }

  return (
    <>
      {/* R48.2 — la tuile est PARTAGÉE. Elle était écrite ici, et quatre autres
          surfaces en portaient leur propre copie : *une source de vérité qu'on
          n'importe pas est un commentaire* (D110). */}
      <TuileDAjoutDePhoto onClickAction={() => inputRef.current?.click()} libelle={addLabel} />
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png"
        multiple
        onChange={handleFileChange}
        className="hidden"
      />
    </>
  );
}

type PhotoGridProps = {
  photos: ParcelPhoto[];
  /**
   * **Le PLAFOND de l'écran, et non le nombre de cases à dessiner** (R48.2 ②).
   *
   * Il s'appelait `maxSlots` et l'appelant lui passait `Math.min(photos.length + 1, MAX_PHOTOS)` :
   * la bonne règle, écrite **dans l'appelant**. Un second appelant l'aurait re-décidée — c'est
   * exactement la forme que D110 corrige, et celle du `BackButton` sans prop `size` (D105) :
   * *un composant partagé qui accepte le résultat accepte aussi le mauvais résultat.*
   */
  maximum: number;
  onAddAction: (files: File[]) => void;
  onRemoveAction: (photoId: string) => void;
  cols?: 3 | 5;
  addLabel: string;
  removeAriaLabel: string;
};

export function PhotoGrid({
                            photos,
                            maximum,
                            onAddAction,
                            onRemoveAction,
                            cols,
                            addLabel,
                            removeAriaLabel,
                          }: PhotoGridProps) {
  // R48.2 ② — une seule invitation, et elle s'efface au plafond. Le `Math.max(0, …)` qui vivait
  // ici est parti avec le calcul : *un garde recopié dans l'appelant est un garde qui dérive.*
  const invite = inviteDAjoutVisible(photos.length, maximum);
  const gridCols =
    cols === 3
      ? "grid-cols-3"
      : cols === 5
        ? "grid-cols-5"
        : "grid-cols-3 md:grid-cols-5";

  // Cinq emplacements sur UNE ligne, et des vignettes qui ne mangent plus le
  // tiers de la colonne quand il n'y en a qu'une (capture du 17/10) : la grille
  // est plafonnée, pas étirée sur toute la largeur disponible.
  return (
    <div className={`mt-2 grid max-w-[520px] gap-2.5 ${gridCols}`}>
      {photos.map((p) => (
        <PhotoSlot
          key={p.id}
          photo={p}
          onRemoveAction={() => onRemoveAction(p.id)}
          addLabel={addLabel}
          removeAriaLabel={removeAriaLabel}
        />
      ))}
      {invite && (
        <PhotoSlot
          key="ajout"
          onAddAction={onAddAction}
          addLabel={addLabel}
          removeAriaLabel={removeAriaLabel}
        />
      )}
    </div>
  );
}

// ============================================================
// PAYMENT METHOD OPTION
// ============================================================

export function TrustBadge({ message }: { message: string }) {
  return (
    <div className="mt-3 flex items-center gap-2.5 rounded-lg bg-slate-50 px-4 py-3 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
      <ShieldCheck size={16} className="flex-shrink-0" style={{ color: TEAL_DONE }} />
      <span>{message}</span>
    </div>
  );
}

// ============================================================
// SECTION TITLE
// ============================================================

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="mb-2.5 mt-5 text-sm font-medium text-slate-900 first:mt-0 dark:text-white">
      {children}
    </h2>
  );
}

// ============================================================
// BUTTONS
// ============================================================

type ButtonProps = {
  children: ReactNode;
  onClickAction: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
};

export function PrimaryButton({ children, onClickAction, disabled, type = "button" }: ButtonProps) {
  return (
    <button
      type={type}
      onClick={onClickAction}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 rounded-lg px-6 py-2.5 text-sm font-medium text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50"
      style={{ backgroundColor: disabled ? "#A8A8A2" : MANGO.repos }}
    >
      {children}
    </button>
  );
}

export function SecondaryButton({ children, onClickAction, disabled, type = "button" }: ButtonProps) {
  return (
    <button
      type={type}
      onClick={onClickAction}
      disabled={disabled}
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-transparent px-5 py-2.5 text-sm text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
    >
      {children}
    </button>
  );
}

// ============================================================
// ICON BUTTON
// ============================================================

type IconButtonProps = {
  children: ReactNode;
  onClickAction: () => void;
  ariaLabel: string;
};

export function IconButton({ children, onClickAction, ariaLabel }: IconButtonProps) {
  return (
    <button
      type="button"
      onClick={onClickAction}
      aria-label={ariaLabel}
      className="flex h-9 w-9 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
    >
      {children}
    </button>
  );
}

export { Check, CreditCard, Briefcase };
