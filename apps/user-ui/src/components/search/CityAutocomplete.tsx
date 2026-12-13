"use client";

/**
 * CityAutocomplete.tsx — LE SITE NE CHARGE PLUS GOOGLE DANS LE NAVIGATEUR (D247).
 * ================================================================================
 * **Dette ouverte par A211, fermée ici.** A211 avait mis l'autocomplétion de
 * lieux derrière un relais serveur — la clé Google y reste et n'en sort jamais
 * — **mais n'avait déplacé que le téléphone**. Ce composant chargeait encore la
 * bibliothèque Places dans la page, ce qui suppose une clé publiée au client.
 * D233 (lot 3d) a ouvert le relais côté site pour UN écran neuf, délibérément :
 * *un lot qui ferme une dette en ouvre une autre s'il remplace tout d'un coup.*
 *
 * Ce composant est l'unique feuille de la chaîne `googleMaps.ts` →
 * `googlePlaces.ts` → ici. En le portant, **les deux modules, la dépendance
 * `@googlemaps/js-api-loader` et la clé publique disparaissent du site.**
 *
 * ── CE QUE LE CHANGEMENT DE TRANSPORT A EMPORTÉ AVEC LUI ────────────────────
 * Le chargeur navigateur était configuré `region: "FR"`, et Google OMET alors
 * le pays des lieux français : « Kinshasa · RD Congo » mais « Paris » avec un
 * sous-titre VIDE. D'où un repli `|| "France"` et un libellé reconstruit en
 * deux temps. **Le relais n'envoie aucun biais de région** : le pays revient
 * dans le sous-titre, pour Paris comme pour Kinshasa.
 *
 * Le repli est donc SUPPRIMÉ, et pas conservé par prudence : *un repli dont la
 * raison est le TRANSPORT disparaît avec le transport — et s'il survit, il
 * devient un mensonge.* Après le port, un sous-titre vide ne veut plus dire
 * « c'est français », il veut dire « Google n'a rien donné ».
 *
 * ── ET « INDISPONIBLE » N'EST PLUS UNE LISTE VIDE ───────────────────────────
 * L'ancienne version avalait l'erreur dans un `console.warn` et affichait une
 * liste vide, donc « aucun lieu ne correspond » pour un réseau coupé. Le relais
 * distingue les deux (`ResultatDeSuggestion`), et l'écran le dit.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronRight, Loader2, MapPin, Pencil, X } from "lucide-react";
import { useOnClickOutside } from "@/hooks/useOnClickOutside";
import {
  MIN_CARACTERES,
  detailDuLieu,
  nouveauJetonDeSession,
  suggererDesLieux,
  type SuggestionDeLieu,
} from "@/lib/places-relay";
import SaisieManuelleDuLieu from "@/components/search/SaisieManuelleDuLieu";
import {
  mettreEnAvantLaSaisieManuelle,
  offrirLaSaisieManuelle,
  type AdresseSaisie,
  type EtatDeLAutocompletion,
  type GenreDeLieu,
} from "@/lib/adresse-saisie";
import { countryName } from "@/lib/country-name";

export type PlaceDetails = {
  formattedAddress: string;
  placeId: string;
  lat: number | null;
  lng: number | null;
  streetLine1: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  cityCode: string | null;
  regionCode: string | null;
  countryCode: string | null;
  postalCode: string | null;
};

/**
 * D247 — `extractPlaceDetails` a DISPARU, et c'est le cœur du lot.
 *
 * Elle analysait les `addressComponents` de Google dans le navigateur :
 * `street_number` + `route` recomposés, `administrative_area_level_1` complété
 * en ISO 3166-2, repli `locality` → `administrative_area_level_2` pour la
 * ville. **Le serveur fait exactement cela depuis D239** (`places.rules.ts`),
 * et le relais sert le résultat découpé.
 *
 * *Deux analyseurs d'un même format sont un endroit où ils vont diverger* — et
 * celui du client était le moins testé des deux.
 */
type Props = {
  value: string;
  action: (v: string) => void;
  placeholder: string;
  language?: "fr" | "en";
  /**
   * D247 — `regionBias` a été SUPPRIMÉ. Mesuré avant de le retirer :
   * `grep -rn "regionBias" apps/user-ui/src` ne trouvait **aucun appelant** —
   * une prop déclarée, câblée en cinq endroits, envoyée à Google, et qu'aucun
   * des dix montages ne renseignait. *Un paramètre qu'aucun appelant ne peut
   * atteindre n'est pas une option, c'est du code qui dort.*
   *
   * Le relais ne biaise d'ailleurs par région nulle part : seule la
   * RESTRICTION par pays existe (`restrictToCountry`), et elle, elle sert.
   */
  onSelect?: (v: string) => void;
  onPlaceSelect?: (details: PlaceDetails) => void;
  onClear?: () => void;
  showClearButton?: boolean;
  hideIcon?: boolean;
  autoFocus?: boolean;
  inputClassName?: string;
  dropdownInline?: boolean;
  ariaLabel?: string;
  /**
   * Si défini, le composant fait un fetch silencieux au mount et auto-sélectionne
   * la première suggestion qui matche exactement (case-insensitive).
   * Si pas de match exact, la dropdown s'ouvre normalement pour laisser choisir.
   */
  autoSelectIfPrefilled?: string | null;
  /**
   * D178 — **RESTREINT les propositions à ce pays** (ISO alpha-2) : une
   * recherche de trajet doit pouvoir sortir du pays, un champ « ta ville » non.
   *
   * D247 — c'est désormais le RELAIS qui l'applique (`countryCode`), et il ne
   * l'émettait pas avant D246 : le serveur validait ce paramètre depuis D178
   * sans qu'aucun client du site ne l'envoie.
   *
   * Le paramètre de l'API Places (new) est `includedRegionCodes` — doc
   * officielle consultée le 04/12/2026 : *« Array of up to 15 two-character
   * country codes »*, format ccTLD, donc en minuscules.
   */
  restrictToCountry?: string | null;
  /**
   * D178 — les types de lieux proposés. Défaut : villes et aéroports, ce que la
   * recherche de trajets veut. `villes` pour un lieu de VIE — *un aéroport n'est
   * pas un domicile* — et `pays` pour le champ qui filtre la ville.
   */
  /**
   * D250 — le type vient de `@/lib/adresse-saisie`, qui le déclare pour les
   * DEUX fronts. Celui écrit ici connaissait **trois** valeurs sur quatre :
   * `adresses` (le lieu d'échange, D233) n'y figurait pas, alors que le relais
   * et le téléphone le servent. *Deux unions littérales d'une même énumération
   * sont deux énumérations, et la seconde prend du retard sans le dire.*
   */
  genreDeLieu?: GenreDeLieu;
};

/**
 * D247 — **la table `TYPES_PAR_GENRE` est partie avec son dernier lecteur.**
 *
 * Elle recopiait côté client les listes de types de lieux du relais serveur
 * (`places.rules.ts`), avec un commentaire qui disait exactement pourquoi :
 * *« deux transports, un seul résultat attendu »*. Le transport est maintenant
 * UN seul, donc la recopie n'a plus d'objet : le composant envoie `genre` et
 * le serveur choisit les types.
 *
 * *Une table dupliquée pour faire converger deux chemins disparaît quand il
 * n'en reste qu'un* — sinon elle devient une seconde source de vérité pour une
 * règle qui n'a plus qu'un lieu.
 */

export default function CityAutocomplete({
                                           value,
                                           action,
                                           placeholder,
                                           language = "fr",
                                           onSelect,
                                           onPlaceSelect,
                                           onClear,
                                           showClearButton = true,
                                           hideIcon = false,
                                           autoFocus = false,
                                           inputClassName = "",
                                           dropdownInline = false,
                                           ariaLabel,
                                           autoSelectIfPrefilled = null,
                                           restrictToCountry = null,
                                           genreDeLieu = "villesEtAeroports",
                                         }: Props) {
  /**
   * D247 — le composant TRADUIT une phrase, et c'est la première. Elle n'est
   * pas une prop : les dix montages auraient eu à la passer, donc à la
   * recopier — *une chaîne passée par dix appelants est une chaîne qui va
   * diverger* (D241 4A). `ReportDialog` fait pareil depuis D68.
   */
  const tPlaces = useTranslations("common.places");

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<SuggestionDeLieu[]>([]);
  const [loading, setLoading] = useState(false);
  /**
   * D247 — « on n'a pas pu demander » n'est pas « aucun lieu ne correspond ».
   * L'ancienne version avalait l'erreur dans un `console.warn` et vidait la
   * liste : un réseau coupé se lisait comme une ville inexistante.
   */
  const [indisponible, setIndisponible] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  /** D250 — l'autre mode de saisie, dans la même liste déroulante. */
  const [modeManuel, setModeManuel] = useState(false);

  const hasSelectedRef = useRef(false);
  const hasInteractedRef = useRef(false);
  const hasAutoSelectedRef = useRef(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const outsideClickEnabled = open && !dropdownInline;
  useOnClickOutside(wrapRef, () => setOpen(false), outsideClickEnabled);

  const canQuery = useMemo(() => value.trim().length >= MIN_CARACTERES, [value]);
  /**
   * Le jeton de SESSION regroupe les frappes et le détail final en UNE session
   * facturée par Google. C'est l'appelant qui le tient, parce que lui seul sait
   * quand une saisie commence — et il MEURT au choix, pas avant.
   */
  const sessionTokenRef = useRef<string>(nouveauJetonDeSession());

  const select = useCallback(
    async (suggestion: SuggestionDeLieu) => {
      /*
       * Libellé normalisé « Ville, Pays », EN DEUX TEMPS — et le second temps
       * n'est plus une rustine, c'est un raffinement.
       *
       * AVANT (bibliothèque du navigateur, `region: "FR"`) : Google omettait le
       * pays des lieux français, donc le sous-titre de « Paris » était VIDE et
       * celui de « Paris-Beauvais » portait une LOCALITÉ (« …, Tillé »). Le
       * libellé provisoire devait deviner « France », et le libellé exact
       * venait de l'analyse des `addressComponents` dans la page.
       *
       * MAINTENANT (relais, aucun biais de région) : le sous-titre porte le
       * pays pour Paris comme pour Kinshasa. Le provisoire est donc VRAI, et le
       * détail ne sert plus qu'à préciser — plus à réparer.
       *
       * ① IMMÉDIAT : le champ et `onSelect` ne doivent pas attendre le réseau.
       * ② EXACT : le pays vient du relais, DÉJÀ découpé par le serveur (D239).
       *    Le champ est raffiné par `action(...)` SEUL — `onSelect` n'est pas
       *    rejoué (il a pu fermer un plein écran ou lancer une navigation).
       *
       * Le serveur de recherche, lui, ne lit que le premier segment avant la
       * virgule (`placeSearchTerm`, ANO-WEB-13) : les deux formes cherchent
       * pareil.
       */
      const main = suggestion.nom;
      const contexte = suggestion.contexte;
      // Le DERNIER segment du contexte est le pays quand Google en donne un
      // (« 75012 Paris, France », « Texas, États-Unis »). Vide, on n'invente
      // RIEN : plus de repli « France », qui n'avait de sens qu'avec le biais
      // de région du chargeur navigateur.
      const paysProvisoire = contexte.split(",").map((x) => x.trim()).filter(Boolean).pop() ?? "";
      const label = main ? (paysProvisoire && paysProvisoire !== main ? `${main}, ${paysProvisoire}` : main) : "";
      hasSelectedRef.current = true;

      action(label);
      onSelect?.(label);
      setOpen(false);
      setItems([]);
      setIndisponible(false);
      setHighlightedIndex(-1);

      // Le MÊME jeton que l'autocomplétion qui précède : sans lui, Google
      // facture deux requêtes au lieu d'une session. Il meurt juste après.
      const jetonDeCeChoix = sessionTokenRef.current;
      sessionTokenRef.current = nouveauJetonDeSession();

      const detail = await detailDuLieu(suggestion.placeId, {
        langue: language,
        jetonDeSession: jetonDeCeChoix,
      });

      if (detail === null) {
        /**
         * Un détail indisponible ne doit pas effacer ce que l'utilisateur vient
         * de choisir : on sert ce qu'on a — le libellé et le `placeId` —, et le
         * reste est `null`, ce qui est la vérité.
         */
        onPlaceSelect?.({
          formattedAddress: label,
          placeId: suggestion.placeId,
          lat: null,
          lng: null,
          streetLine1: null,
          city: main || null,
          region: null,
          country: null,
          cityCode: null,
          regionCode: null,
          countryCode: null,
          postalCode: null,
        });
        return;
      }

      const labelExact =
        main && detail.country && detail.country !== main ? `${main}, ${detail.country}` : label;
      if (labelExact !== label) action(labelExact);

      onPlaceSelect?.({
        formattedAddress: detail.formattedAddress ?? label,
        placeId: suggestion.placeId,
        lat: detail.lat,
        lng: detail.lng,
        streetLine1: detail.streetLine1,
        city: detail.city || null,
        region: detail.region,
        country: detail.country,
        /**
         * D247 — `cityCode` reste `null` ici, et c'est MESURÉ : il l'était déjà
         * avant ce lot (les deux branches de l'ancienne version l'écrivaient
         * `null`). Le relais ne le sert pas. Le champ est CONSERVÉ au type
         * parce qu'un AUTRE chemin le remplit pour de vrai — le
         * pré-remplissage depuis `primaryAddress` dans l'onboarding Voyageur,
         * qui copie une valeur venue de la base. *Un champ qu'une source
         * remplit et une autre non se documente, il ne se supprime pas.*
         */
        cityCode: null,
        regionCode: detail.regionCode,
        countryCode: detail.countryCode,
        postalCode: detail.postalCode,
      });
    },
    [action, onSelect, onPlaceSelect, language]
  );

  /**
   * **D250 — UNE ADRESSE TAPÉE SORT PAR LA MÊME PORTE QUE LES AUTRES.**
   *
   * Elle remplit un `PlaceDetails` : `placeId` vide, `lat`/`lng` nuls (on ne
   * géocode pas pour combler — le géocodage rendrait le centre de la ville,
   * c'est-à-dire une coordonnée plausible et fausse, D240 ①), et le code pays
   * CHOISI par le membre. Les dix montages n'ont donc rien à apprendre, et
   * `lieuComplet` (D197, les alertes) est satisfait : ville + nom du pays +
   * code. *Un nouveau chemin qui rend la forme existante ne coûte rien aux
   * appelants.*
   */
  const validerLaSaisieManuelle = useCallback(
    (adresse: AdresseSaisie, libelle: string) => {
      setModeManuel(false);
      setOpen(false);
      setItems([]);
      setIndisponible(false);
      setHighlightedIndex(-1);
      hasSelectedRef.current = true;
      action(libelle);
      onSelect?.(libelle);
      onPlaceSelect?.({
        formattedAddress: adresse.formattedAddress,
        placeId: "",
        lat: null,
        lng: null,
        streetLine1: adresse.streetLine1,
        city: adresse.city,
        region: null,
        // Le NOM, dans la langue du lecteur : `lieuComplet` l'exige non vide
        // à côté du code, et le code est la source (D140).
        country: adresse.countryCode === null ? null : countryName(adresse.countryCode, language),
        cityCode: null,
        regionCode: null,
        countryCode: adresse.countryCode,
        postalCode: adresse.postalCode,
      });
    },
    [action, onSelect, onPlaceSelect, language]
  );

  useEffect(() => {
    let alive = true;

    if (!canQuery) {
      setItems([]);
      setIndisponible(false);
      setLoading(false);
      setOpen(false);
      setHighlightedIndex(-1);
      hasSelectedRef.current = false;
      return () => {
        alive = false;
      };
    }

    if (hasSelectedRef.current) return;

    const timer = setTimeout(() => {
      (async () => {
        setLoading(true);
        const resultat = await suggererDesLieux(value, {
          langue: language,
          jetonDeSession: sessionTokenRef.current,
          genre: genreDeLieu,
          codePays: restrictToCountry,
        });

        if (!alive) return;
        setLoading(false);

        /**
         * D247 — « indisponible » n'est PAS une liste vide. L'ancienne version
         * attrapait l'erreur, vidait la liste et fermait : un réseau coupé se
         * lisait comme « aucune ville ne correspond », donc on faisait retaper
         * une saisie juste.
         *
         * Et le relais ne JETTE jamais : son échec est attendu (réseau, quota,
         * Google muet), donc il est modélisé et non exceptionnel.
         */
        if (resultat.statut === "indisponible") {
          setItems([]);
          setIndisponible(true);
          setHighlightedIndex(-1);
          if (hasInteractedRef.current) setOpen(true);
          return;
        }

        setIndisponible(false);
        // Le relais en rend huit au plus (`PLACES_MAX_SUGGESTIONS`), et le
        // garde ici serait une seconde source de vérité pour un même nombre.
        const top = resultat.items;
        setItems(top);
        setHighlightedIndex(-1);

        // ✨ AUTO-SELECT au mount si match exact avec valeur préremplie
        if (
          autoSelectIfPrefilled &&
          !hasAutoSelectedRef.current &&
          !hasInteractedRef.current &&
          top.length > 0
        ) {
          const target = autoSelectIfPrefilled.toLowerCase().trim();
          const exactMatch = top.find((item) => item.nom.toLowerCase().trim() === target);
          if (exactMatch) {
            hasAutoSelectedRef.current = true;
            select(exactMatch).catch(() => {});
            return; // Ne pas ouvrir la dropdown
          }
        }

        // Un brouillon hydraté (accueil → /search, puce corridor) n'est PAS une
        // interaction : la liste ne s'ouvre que si l'utilisateur a touché le champ
        // (focus ou saisie) — les suggestions restent prêtes pour son premier focus.
        if (hasInteractedRef.current) {
          setOpen(top.length > 0);
        }
      })().catch(() => {
        // Filet de dernier recours : `suggererDesLieux` ne jette pas, mais un
        // `setState` après démontage ne doit pas remonter en console.
        if (alive) setLoading(false);
      });
    }, 220);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
    // D178 — `restrictToCountry` et `genreDeLieu` sont dans les dépendances :
    // sans eux, changer de pays laisserait la liste de l'ancien pays à l'écran.
    // *Un filtre absent des dépendances est un filtre qui s'applique au
    // prochain caractère tapé*, ce qui se lit comme une lenteur et non comme un
    // défaut.
  }, [value, canQuery, language, restrictToCountry, genreDeLieu, autoSelectIfPrefilled, select]);

  const handleClear = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      e.preventDefault();
      setItems([]);
      setOpen(false);
      setHighlightedIndex(-1);
      hasSelectedRef.current = false;
      hasInteractedRef.current = false;
      hasAutoSelectedRef.current = false;

      if (onClear) onClear();
      else action("");
      inputRef.current?.focus();
    },
    [action, onClear]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (!open || items.length === 0) {
        if (e.key === "Escape") inputRef.current?.blur();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightedIndex((i) => (i < items.length - 1 ? i + 1 : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightedIndex((i) => (i > 0 ? i - 1 : items.length - 1));
      } else if (e.key === "Enter" && highlightedIndex >= 0) {
        e.preventDefault();
        select(items[highlightedIndex]);
      } else if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
        setHighlightedIndex(-1);
      }
    },
    [open, items, highlightedIndex, select]
  );

  const handleFocus = useCallback(() => {
    hasInteractedRef.current = true;
    if (canQuery && items.length > 0 && !hasSelectedRef.current) {
      setOpen(true);
    }
  }, [canQuery, items.length]);

  /**
   * D247 — la liste s'ouvre aussi pour DIRE qu'on n'a pas pu demander.
   *
   * Avant ce lot, un réseau coupé fermait la liste : l'écran se taisait, et la
   * saisie juste paraissait fausse. *Un écran qui confond « rien trouvé » et
   * « pas pu demander » fait retaper une saisie juste.*
   */
  /**
   * D250 — ce que le visiteur a sous les yeux, dit avec les mots de D240. Les
   * deux règles d'offre de la saisie manuelle ne sont pas réécrites ici : elles
   * sont APPELÉES, et le téléphone appelle les mêmes.
   */
  const etat: EtatDeLAutocompletion = !canQuery
    ? "repos"
    : loading
      ? "charge"
      : indisponible
        ? "indisponible"
        : items.length > 0
          ? "resultats"
          : "aucun";
  const misEnAvant = mettreEnAvantLaSaisieManuelle(etat);

  /**
   * **D250 — « AUCUN LIEU NE CORRESPOND » N'ÉTAIT JAMAIS AFFICHÉ.**
   *
   * La condition d'ouverture était `items.length > 0 || indisponible` : une
   * recherche qui ne rend rien FERMAIT la liste, donc une ville mal tapée
   * laissait l'écran muet. D247 a séparé « pas pu demander » de « rien trouvé »
   * et n'a donné de voix qu'au premier ; le téléphone a ses deux phrases depuis
   * D209. *Un écran qui se taît sur une recherche sans résultat laisse croire
   * que la saisie n'a pas été prise.*
   */
  const shouldShowDropdown =
    open && (items.length > 0 || indisponible || etat === "aucun" || modeManuel);

  const dropdown = shouldShowDropdown && (
    <div
      role="listbox"
      className={[
        dropdownInline
          ? "relative z-[400] mt-2 w-full"
          : "absolute left-0 right-0 top-full z-[400] mt-3",
        "max-h-72 overflow-auto rounded-2xl bg-white shadow-xl",
        "dark:bg-slate-950 dark:ring-1 dark:ring-slate-800",
      ].join(" ")}
    >
      {modeManuel ? (
        <SaisieManuelleDuLieu
          genre={genreDeLieu}
          langue={language}
          villeInitiale={value.trim()}
          paysImpose={restrictToCountry}
          onValiderAction={validerLaSaisieManuelle}
        />
      ) : null}
      {!modeManuel && indisponible ? (
        <p className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400" role="status">
          {tPlaces("unavailable")}
        </p>
      ) : null}
      {!modeManuel && !indisponible && etat === "aucun" ? (
        <p className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400" role="status">
          {tPlaces("noResult")}
        </p>
      ) : null}
      {items.map((item, idx) => {
        const title = item.nom;
        /**
         * D247 — **le repli `|| "France"` est SUPPRIMÉ.**
         *
         * Il existait parce que le chargeur navigateur était configué
         * `region: "FR"` et que Google omet alors le pays des lieux français :
         * le sous-titre de « Paris » était vide. Le relais n'envoie **aucun
         * biais de région**, donc le pays revient pour Paris comme pour
         * Kinshasa.
         *
         * *Un repli dont la raison est le TRANSPORT disparaît avec le
         * transport — et s'il survit, il devient un mensonge* : après le port,
         * un sous-titre vide ne veut plus dire « c'est français », il veut
         * dire « Google n'a rien donné ». Écrire « France » là serait étiqueter
         * un lieu inconnu d'un pays au hasard, dans un produit dont les
         * corridors sont africains.
         */
        const subtitle = item.contexte;
        const isHighlighted = idx === highlightedIndex;
        return (
          <button
            key={item.placeId || `${title}-${idx}`}
            type="button"
            role="option"
            aria-selected={isHighlighted}
            onClick={() => select(item)}
            onMouseEnter={() => setHighlightedIndex(idx)}
            className={[
              "flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors",
              isHighlighted ? "bg-slate-50 dark:bg-slate-900" : "hover:bg-slate-50 dark:hover:bg-slate-900",
              idx === 0 ? "rounded-t-2xl" : "",
              idx === items.length - 1 ? "rounded-b-2xl" : "",
            ].join(" ")}
          >
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">{title}</div>
              {subtitle && (
                <div className="truncate text-sm text-slate-500 dark:text-slate-400">{subtitle}</div>
              )}
            </div>
            <ChevronRight className="shrink-0 text-slate-600 dark:text-slate-300" size={18} />
          </button>
        );
      })}
      {/**
        * **D250 — LA PORTE DE LA SAISIE MANUELLE, EN PIED.**
        *
        * Elle doit exister SOUS des suggestions : la bonne adresse peut
        * manquer d'une liste qui n'est pas vide — c'est même le cas le plus
        * fréquent pour un lieu d'échange. Offerte en permanence sauf pendant
        * le chargement, MISE EN AVANT seulement quand la question vient d'être
        * posée : *une invitation permanente n'est plus une invitation, c'est un
        * deuxième bouton* (D240 ②).
        */}
      {!modeManuel && offrirLaSaisieManuelle(etat) ? (
        <div className="border-t border-slate-100 px-4 py-3 dark:border-slate-800">
          {misEnAvant ? (
            <p className="mb-1 text-sm font-semibold text-slate-900 dark:text-white">
              {tPlaces("notFound")}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => setModeManuel(true)}
            className={[
              "inline-flex items-center gap-2 rounded-lg text-left transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600",
              /* **D250 bis — LA PORTE SE LIT DANS LES DEUX RÉGIMES.**
                 Le téléphone a été corrigé d'abord, sur un constat de recette
                 (09/12) : au repos le libellé portait le poids d'un INDICE et
                 n'a pas été vu. Le site portait le MÊME défaut, écrit avec
                 d'autres mots (`text-slate-500` au lieu de `textSecondary`) —
                 *après avoir corrigé un écran, on COMPTE ses jumeaux* (D97,
                 D103, A224 lot 4). Le libellé prend donc le poids d'une
                 suggestion (`text-sm font-semibold`, cf. le titre d'une
                 proposition) dans les deux cas ; ce qui distingue les régimes
                 est la question au-dessus et la couleur d'accent, pas la
                 lisibilité du libellé. D240 ② tient. */
              misEnAvant
                ? "text-sm font-semibold text-teal-700 dark:text-teal-300"
                : "text-sm font-semibold text-slate-900 hover:text-teal-700 dark:text-white dark:hover:text-teal-300",
            ].join(" ")}
          >
            <Pencil size={14} aria-hidden />
            {tPlaces("manual")}
          </button>
        </div>
      ) : null}
    </div>
  );

  const showClear = showClearButton && value.length > 0;

  return (
    <div ref={wrapRef} className="relative z-[20]">
      <div className="flex items-center gap-3">
        {!hideIcon && (
          <MapPin className="shrink-0 text-slate-500 dark:text-slate-400" size={18} aria-hidden />
        )}
        <input
          ref={inputRef}
          value={value}
          autoFocus={autoFocus}
          onChange={(e) => {
            hasSelectedRef.current = false;
            hasInteractedRef.current = true;
            action(e.target.value);
          }}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          aria-label={ariaLabel ?? placeholder}
          aria-expanded={shouldShowDropdown}
          aria-autocomplete="list"
          role="combobox"
          className={[
            "w-full bg-transparent text-slate-900 outline-none placeholder:text-slate-400 dark:text-white dark:placeholder:text-slate-500",
            "text-base md:text-sm",
            inputClassName,
          ].join(" ")}
        />
        {loading && (
          <Loader2 className="shrink-0 animate-spin text-slate-500 dark:text-slate-400" size={16} aria-hidden />
        )}
        {showClear && !loading && (
          <button
            type="button"
            onClick={handleClear}
            onMouseDown={(e) => e.preventDefault()}
            /**
             * **D250 — « Effacer » était écrit EN DUR, dans un composant qui
             * traduit par ailleurs** (`tPlaces` est au-dessus). Le bouton
             * d'effacement se nommait donc en français pour un visiteur
             * anglophone — invisible à l'œil, puisque seul un lecteur d'écran
             * le lit. *Un nom accessible est un texte de l'interface : il
             * s'écrit dans la langue de celui qui le reçoit* (D108).
             */
            aria-label={tPlaces("clear")}
            className="group inline-flex h-9 w-9 shrink-0 items-center justify-center"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-colors group-hover:bg-slate-200 group-hover:text-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:group-hover:bg-slate-700 dark:group-hover:text-slate-200">
            <X size={12} strokeWidth={2.5} />
            </span>
          </button>
        )}
      </div>
      {dropdown}
    </div>
  );
}
