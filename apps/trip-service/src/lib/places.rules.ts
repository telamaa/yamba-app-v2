/**
 * places.rules.ts — ce qu'on garde de la réponse de Google (règles PURES)
 * =======================================================================
 * Google renvoie beaucoup ; la recherche Yamba n'a besoin que de deux
 * chaînes par proposition — la ville et son contexte. Le tri et le choix
 * restent à Google (il connaît la popularité des lieux), nous ne faisons
 * que PROJETER et PLAFONNER.
 *
 * Ces règles sont pures et testées seules : la panne du 13/10
 * (autocomplétion muette) venait de la clé, pas du mapping, mais le
 * mapping n'avait AUCUN test pour le prouver.
 */
import {
  PLACES_MAX_SUGGESTIONS,
  type PlaceDetails,
  type PlaceSuggestion,
} from "@packages/api-contracts";

/** La forme (partielle) de `places:autocomplete` — on ne déclare que ce qu'on lit. */
export type GoogleAutocompletePayload = {
  suggestions?: {
    placePrediction?: {
      placeId?: string;
      text?: { text?: string };
      structuredFormat?: {
        mainText?: { text?: string };
        secondaryText?: { text?: string };
      };
    };
  }[];
};

/**
 * `structuredFormat` d'abord (ville / contexte séparés), `text` en secours
 * (une seule chaîne : tout part dans `main`, le contexte reste vide — mieux
 * qu'une ligne vide). Une proposition sans nom est jetée.
 */
export function mapGoogleSuggestions(payload: GoogleAutocompletePayload): PlaceSuggestion[] {
  return (payload.suggestions ?? [])
    .map((suggestion) => {
      const prediction = suggestion.placePrediction;
      return {
        main:
          prediction?.structuredFormat?.mainText?.text ?? prediction?.text?.text ?? "",
        secondary: prediction?.structuredFormat?.secondaryText?.text ?? "",
        // D111 ter — l'identifiant qui permettra d'aller chercher le pays et
        // les coordonnées. Absent chez Google ⇒ chaîne vide : le client la
        // lit comme « pas de détail disponible » plutôt que d'appeler avec
        // un identifiant vide.
        placeId: prediction?.placeId ?? "",
      };
    })
    .filter((suggestion) => suggestion.main.length > 0)
    .slice(0, PLACES_MAX_SUGGESTIONS);
}

/**
 * Les types de lieux qu'on accepte, selon ce que l'écran demande.
 *
 * **`villes` existe pour le champ « ville » du profil (D178)** : la recherche de
 * trajets veut aussi les aéroports — on part d'un terminal — mais *un aéroport
 * n'est pas un lieu de vie*, et proposer « Roissy-CDG » comme domicile est le
 * genre de détail qui fait douter du reste de l'écran.
 *
 * Les valeurs sont celles de l'API Places (new), vérifiées dans sa
 * documentation le 04/12/2026 : `includedPrimaryTypes`.
 */
export const TYPES_DE_LIEUX = {
  villesEtAeroports: ["locality", "airport"],
  villes: ["locality"],
  /**
   * Les pays, pour le champ qui FILTRE la ville. Vérifié dans la doc des types
   * de lieux le 04/12/2026 : `country` appartient à la table A (« Geographical
   * Areas ») et est accepté par `includedPrimaryTypes`.
   *
   * **On n'emploie PAS la collection `(regions)`** : elle ramène aussi les
   * quartiers et les codes postaux, et la doc précise qu'une collection *« can't
   * be specified with any other type values »* — donc elle interdirait par
   * ailleurs tout mélange futur.
   */
  pays: ["country"],
  /**
   * D233 (3d) — LES LIEUX D'ÉCHANGE : une adresse, un bâtiment, un point
   * d'intérêt, une gare, un aéroport.
   *
   * **Vérifié dans la doc des types de lieux le 05/12/2026**, et chaque mot
   * compte : `point_of_interest` et `transit_station` appartiennent à la
   * table A, `street_address` et `premise` à la table B, `airport` à la
   * table A — toutes acceptées par `includedPrimaryTypes`.
   *
   * **ILS SONT CINQ, ET C'EST LE MAXIMUM** : la doc de l'autocomplétion dit
   * qu'au-delà de cinq types « la requête est rejetée avec INVALID_REQUEST ».
   * Un sixième type ne dégraderait pas le service, il le CASSERAIT — d'où la
   * fiche qui compte.
   *
   * On n'emploie toujours PAS de collection (`(regions)`, `(cities)`) : la doc
   * précise qu'une collection *« ne peut pas être spécifiée avec d'autres
   * valeurs de type »*.
   */
  adresses: ["street_address", "premise", "point_of_interest", "transit_station", "airport"],
} as const;

/** D233 (3d) — la borne de Google, pas la nôtre : au-delà, INVALID_REQUEST. */
export const MAX_TYPES_PAR_REQUETE = 5;

export type GenreDeLieu = keyof typeof TYPES_DE_LIEUX;

/**
 * La clé de cache : la MÊME saisie, dans la MÊME langue, avec les MÊMES FILTRES
 * donne la même liste.
 *
 * **CE DERNIER MOT EST LE SUJET, ET IL A ÉTÉ ÉCRIT AVANT LE FILTRE (D178 2A).**
 * La clé valait `places:ac:${langue}:${saisie}`. Lui ajouter un filtre de pays
 * sans l'ajouter ICI ferait servir à un membre les propositions filtrées d'un
 * autre : un Expéditeur à Brazzaville tapant « Pointe » recevrait les villes de
 * France parce qu'un autre membre a tapé la même chose une minute plus tôt.
 *
 * *Un cache dont la clé ignore un paramètre de la requête n'est pas un cache,
 * c'est un mélange* — et il serait indétectable à la relecture du code qui
 * ajoute le filtre, puisque ce code-là est juste.
 *
 * Insensible à la casse et aux espaces de bord — « paris », « Paris » et
 * « Paris » ne sont qu'une seule frappe pour Google. Le pays est normalisé en
 * majuscules pour la même raison : `fr` et `FR` sont un seul filtre.
 */
export function placesCacheKey(
  input: string,
  language: string,
  filtres: { readonly pays?: string | null; readonly genre?: GenreDeLieu } = {}
): string {
  const pays = (filtres.pays ?? "").trim().toUpperCase() || "tous";
  const genre = filtres.genre ?? "villesEtAeroports";
  return `places:ac:${language}:${genre}:${pays}:${input.trim().toLowerCase()}`;
}

/* ── Détail d'un lieu (D111 ter) ──────────────────────────────────────── */

/** La forme (partielle) de `places/{id}` — on ne déclare que ce qu'on lit. */
export type GooglePlaceDetailsPayload = {
  /** D233 (3d) — demandé par le masque, employé pour les lieux d'échange. */
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  displayName?: { text?: string };
  addressComponents?: {
    longText?: string;
    shortText?: string;
    types?: string[];
  }[];
};

/** Un composant d'adresse porte un TYPE : c'est par lui qu'on le retrouve. */
function composant(payload: GooglePlaceDetailsPayload, type: string) {
  return (payload.addressComponents ?? []).find((c) => (c.types ?? []).includes(type));
}

/**
 * Ce qu'on garde d'un lieu : sa ville, son pays, son code pays, ses
 * coordonnées. Rien d'autre ne sert au calcul de corridor.
 *
 * TROIS PRUDENCES, et chacune a sa raison :
 *   • la VILLE vient du composant `locality` quand il existe, du nom affiché
 *     sinon — une proposition d'AÉROPORT n'a pas toujours de `locality`, et
 *     « Aéroport de Paris-Charles-de-Gaulle » vaut mieux qu'une chaîne vide ;
 *   • le CODE PAYS est mis en MAJUSCULES et vérifié à deux lettres. Google
 *     rend bien « FR », mais le code voyage ensuite jusqu'à une table de
 *     zones : un « fr » minuscule y tomberait dans le repli sans que rien ne
 *     le dise ;
 *   • une COORDONNÉE non finie (absente, `null`, `NaN`) devient `null`. Un
 *     calcul de distance avec un `NaN` rend `NaN`, et `NaN` traverse toutes
 *     les comparaisons sans en déclencher une seule (la leçon d'A224 lot 3).
 */
export function mapGoogleDetails(payload: GooglePlaceDetailsPayload): PlaceDetails {
  /**
   * D239 — LA CHAÎNE DE REPLI PORTE DÉSORMAIS LES DEUX RAISONS.
   *
   * Le relais lisait `locality` puis le nom affiché ; le site, lui, lisait
   * `locality` puis `administrative_area_level_2`. **Deux fronts, deux villes
   * possibles pour le même lieu.** On garde les deux replis, dans l'ordre qui
   * respecte les deux raisons :
   *   · `locality` — la ville, quand Google la nomme ;
   *   · `administrative_area_level_2` — la commune, pour les lieux qui n'ont
   *     pas de `locality` (le repli du site) ;
   *   · le nom affiché — pour un AÉROPORT, qui n'en a souvent aucun des deux,
   *     et où « Aéroport de Paris-Charles-de-Gaulle » vaut mieux qu'une chaîne
   *     vide (le repli du relais).
   */
  const ville =
    composant(payload, "locality")?.longText ??
    composant(payload, "administrative_area_level_2")?.longText ??
    payload.displayName?.text ??
    "";
  /**
   * D233 (3d) — L'ADRESSE FORMATÉE, pour les lieux d'échange.
   *
   * **Vérifié dans la doc du 05/12/2026** : `formattedAddress` appartient au
   * palier *Essentials* et `displayName`, déjà dans le masque, au palier
   * *Pro*. La facturation retient le PLUS HAUT des deux : **ajouter ce champ
   * ne change pas le palier.** *Un champ de masque se vérifie au tarif avant
   * d'être ajouté, pas après la facture.*
   */
  const adresse = (payload.formattedAddress ?? "").trim();
  const pays = composant(payload, "country");
  const code = (pays?.shortText ?? "").trim().toUpperCase();
  const nombre = (valeur: number | undefined): number | null =>
    typeof valeur === "number" && Number.isFinite(valeur) ? valeur : null;

  /**
   * ── D239 — L'ADRESSE STRUCTURÉE, à partir de composants DÉJÀ DEMANDÉS ─────
   *
   * `addressComponents` figurait au masque depuis A211 : ces composants
   * traversaient le réseau à chaque appel et étaient **abandonnés ici**. Rien
   * à ajouter au masque, aucun palier de facturation à changer.
   *
   * *C'est le défaut de D102 un étage plus bas : un contrat tenu d'un seul
   * côté, où le lecteur sait lire moins que ce que l'émetteur envoie.*
   *
   * Les règles sont celles que le SITE appliquait déjà dans le navigateur
   * (`CityAutocomplete.extractPlaceDetails`) — on les déplace, on ne les
   * réinvente pas : *quand une règle existe, on la décalque au lieu d'en
   * inventer une seconde forme* (D232 3A).
   */
  const texte = (valeur: string | undefined): string | null => {
    const propre = (valeur ?? "").trim();
    return propre.length > 0 ? propre : null;
  };

  // Le numéro vient AVANT la rue, et la rue seule suffit : « boulevard
  // Diderot » est une adresse utile, « 20 » tout seul n'en est pas une.
  const numero = texte(composant(payload, "street_number")?.longText);
  const rue = texte(composant(payload, "route")?.longText);
  const streetLine1 = rue === null ? null : numero === null ? rue : `${numero} ${rue}`;

  const region = composant(payload, "administrative_area_level_1");
  const regionNue = texte(region?.shortText)?.toUpperCase() ?? null;
  /**
   * Google rend parfois le code NU (« IDF »), parfois déjà préfixé
   * (« FR-IDF »). On ne préfixe que s'il ne l'est pas — et **jamais sans code
   * pays** : un « -IDF » orphelin serait pire qu'une absence, parce qu'il a
   * l'air d'un code.
   */
  const regionCode =
    regionNue === null
      ? null
      : regionNue.includes("-")
        ? regionNue
        : code.length === 2
          ? `${code}-${regionNue}`
          : null;

  return {
    city: ville,
    country: pays?.longText?.trim() || null,
    countryCode: /^[A-Z]{2}$/.test(code) ? code : null,
    lat: nombre(payload.location?.latitude),
    lng: nombre(payload.location?.longitude),
    formattedAddress: adresse.length > 0 ? adresse : null,
    streetLine1,
    postalCode: texte(composant(payload, "postal_code")?.longText),
    region: texte(region?.longText),
    regionCode,
  };
}

/**
 * La clé de cache d'un détail.
 *
 * Elle inclut la LANGUE parce que la ville et le pays en dépendent
 * (« Allemagne » / « Germany »), mais pas le jeton de session : deux
 * sessions qui demandent le même lieu doivent partager la réponse — c'est
 * tout l'intérêt du cache, et Google facture la session, pas la lecture.
 */
export function placeDetailsCacheKey(placeId: string, language: string): string {
  return `places:det:${language}:${placeId.trim()}`;
}
