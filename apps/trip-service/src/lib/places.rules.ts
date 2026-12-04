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
} as const;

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
  const ville = composant(payload, "locality")?.longText ?? payload.displayName?.text ?? "";
  const pays = composant(payload, "country");
  const code = (pays?.shortText ?? "").trim().toUpperCase();
  const nombre = (valeur: number | undefined): number | null =>
    typeof valeur === "number" && Number.isFinite(valeur) ? valeur : null;

  return {
    city: ville,
    country: pays?.longText?.trim() || null,
    countryCode: /^[A-Z]{2}$/.test(code) ? code : null,
    lat: nombre(payload.location?.latitude),
    lng: nombre(payload.location?.longitude),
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
