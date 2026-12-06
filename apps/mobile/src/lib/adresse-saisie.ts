/**
 * adresse-saisie.ts — UNE ADRESSE, DEUX FAÇONS DE LA DONNER (D240).
 * ====================================================================
 * **Fichier DUPLIQUÉ À L'OCTET entre les deux fronts** — neuvième paire du
 * dépôt, après `pricing-example`, `search-facets`, `parcel-weight`,
 * `price-gauge`, `bag-products`, `exchange-radius`, `exchange-places` et
 * `sections-de-trajets`. Une fiche compare les deux copies ; zéro import, pour
 * que les harnais `node` des deux côtés puissent l'éprouver (A223 / A224).
 *
 * Ce module ne dessine rien. Il répond à quatre questions :
 *   ① quelle forme prend une adresse, quelle que soit la façon de l'avoir eue ;
 *   ② quand propose-t-on la saisie manuelle ;
 *   ③ qu'est-ce qui est OBLIGATOIRE, et dans quel pays ;
 *   ④ un code postal est-il recevable.
 *
 * ── ① UNE SEULE FORME, ET ELLE DIT D'OÙ ELLE VIENT ──────────────────────────
 * `source` n'est pas un confort de journalisation : une adresse **manuelle n'a
 * pas de coordonnées**, et tout ce qui en dépend doit pouvoir le savoir **sans
 * deviner**. *Un champ absent se lit de deux façons — « on ne sait pas » et
 * « il n'y en a pas » — et seule la source les distingue.*
 *
 * ── ② LA SAISIE MANUELLE EST TOUJOURS DISPONIBLE ────────────────────────────
 * Elle est **offerte en permanence**, et **mise en avant** quand
 * l'autocomplétion ne rend rien ou ne répond pas. La distinction compte :
 * *une porte qui n'apparaît qu'en cas de panne se cherche au mauvais moment*,
 * et « Adresse introuvable ? » n'a de sens que si la question vient d'être
 * posée.
 *
 * ── ③ CE QUI EST OBLIGATOIRE, ET LE CHALLENGE QUI VA AVEC ───────────────────
 * **Seuls la ville et le pays sont requis.** Ni la rue, ni le code postal.
 * Trois raisons, et la troisième est la plus forte :
 *   · l'adresse sert à **se retrouver** (un lieu d'échange) ou à **situer** (le
 *     domicile d'un Voyageur, dont le produit n'affiche que « ville, pays ») —
 *     jamais à coller une étiquette sur un colis ;
 *   · la cohérence de ville (D233 3A) ne lit que la **ville** ;
 *   · et surtout : **cinquante pays et territoires n'ont AUCUN code postal**,
 *     dont neuf des corridors les plus servis par Yamba. Exiger un code postal,
 *     c'est fermer la Côte d'Ivoire, les deux Congo, le Cameroun, le Gabon, le
 *     Mali, le Burkina, le Togo et le Bénin.
 *
 * *Une validation « adaptée au pays » qui ne connaît qu'un pays n'est pas une
 * validation, c'est un refus avec un accent.*
 *
 * ── ④ UN FORMAT QU'ON NE CONNAÎT PAS NE REFUSE RIEN ─────────────────────────
 * Dix formats sont épinglés, pour les pays que Yamba sert le plus. **Tout pays
 * absent de cette liste est permissif.** C'est l'inverse de ce que fait une
 * validation naïve, et c'est délibéré : *le coût d'un format inconnu mal deviné
 * est une adresse juste refusée, celui d'un format absent est un code postal
 * bancal — et seul le premier bloque quelqu'un.*
 */

/* ── ① La forme commune ──────────────────────────────────────────────────── */

/** D'où vient l'adresse. Lu, jamais déduit. */
export const SOURCES_DADRESSE = ['autocompletion', 'manuelle'] as const;
export type SourceDAdresse = (typeof SOURCES_DADRESSE)[number];

/** Les champs qu'un formulaire d'adresse peut porter. */
export const CHAMPS_DADRESSE = [
  'streetLine1',
  'complement',
  'postalCode',
  'city',
  'countryCode',
] as const;
export type ChampDAdresse = (typeof CHAMPS_DADRESSE)[number];

/**
 * Une adresse, quelle que soit la façon de l'avoir obtenue.
 *
 * `complement` (étage, porte, bâtiment, code d'accès) **n'existe pas chez
 * Google** : il est saisi dans les deux modes, et il suit le régime de
 * confidentialité de `details` (D232) — jamais public.
 */
export type AdresseSaisie = {
  source: SourceDAdresse;
  /** Ce qui s'affiche. Rendu par Google, ou recomposé à partir des champs. */
  formattedAddress: string;
  /** L'identifiant Google — `null` en saisie manuelle, par construction. */
  placeId: string | null;
  streetLine1: string | null;
  complement: string | null;
  postalCode: string | null;
  city: string | null;
  region: string | null;
  /**
   * ISO 3166-2 (« FR-IDF »), ou `null`.
   *
   * Il vient du relais et n'est jamais SAISI : aucun formulaire ne demande un
   * code de région. Il est gardé parce que le relais le rend — *un champ servi
   * et non déclaré traverse le réseau pour être abandonné au `JSON.parse`*
   * (D102) — et parce que `Trip` porte déjà `originRegionCode`.
   */
  regionCode: string | null;
  /** ISO 3166-1 alpha-2, en MAJUSCULES. */
  countryCode: string | null;
  /**
   * `null` en saisie manuelle, **et on ne géocode pas pour les combler**.
   * Une adresse est tapée parce que Google ne la connaît pas : le géocodage
   * rendrait le plus souvent le centre de la ville, c'est-à-dire une
   * coordonnée **plausible et fausse**. *Mieux vaut une absence qu'une valeur
   * qui a l'air juste.*
   */
  lat: number | null;
  lng: number | null;
};

/** Un texte propre, ou `null`. Jamais la chaîne vide : elle se lit comme une saisie. */
function texte(valeur: string | null | undefined): string | null {
  const propre = (valeur ?? '').trim().replace(/\s+/g, ' ');
  return propre.length > 0 ? propre : null;
}

/** Un code pays recevable : deux lettres, en majuscules. Sinon `null`. */
export function codePaysPropre(valeur: string | null | undefined): string | null {
  const brut = (valeur ?? '').trim().toUpperCase();
  return /^[A-Z]{2}$/.test(brut) ? brut : null;
}

/** Ce que le relais rend pour un lieu choisi (sous-ensemble de `PlaceDetails`). */
export type DetailDuRelais = {
  formattedAddress?: string | null;
  city?: string | null;
  region?: string | null;
  regionCode?: string | null;
  countryCode?: string | null;
  streetLine1?: string | null;
  postalCode?: string | null;
  lat?: number | null;
  lng?: number | null;
};

/** L'adresse d'un lieu CHOISI dans l'autocomplétion, plus le complément saisi. */
export function adresseDuLieuChoisi(
  placeId: string | null,
  detail: DetailDuRelais,
  complement?: string | null
): AdresseSaisie {
  const ville = texte(detail.city);
  const pays = codePaysPropre(detail.countryCode);
  return {
    source: 'autocompletion',
    formattedAddress: texte(detail.formattedAddress) ?? uneLigne(ville, null, null, pays),
    placeId: texte(placeId),
    streetLine1: texte(detail.streetLine1),
    complement: texte(complement),
    postalCode: texte(detail.postalCode),
    city: ville,
    region: texte(detail.region),
    regionCode: texte(detail.regionCode),
    countryCode: pays,
    lat: nombre(detail.lat),
    lng: nombre(detail.lng),
  };
}

function nombre(valeur: number | null | undefined): number | null {
  return typeof valeur === 'number' && Number.isFinite(valeur) ? valeur : null;
}

/** Ce qu'un formulaire manuel rend — tout en texte, rien de normalisé. */
export type SaisieManuelle = {
  streetLine1?: string | null;
  complement?: string | null;
  postalCode?: string | null;
  city?: string | null;
  countryCode?: string | null;
};

/**
 * L'adresse composée À LA MAIN.
 *
 * `formattedAddress` est **recomposée** : l'écran a besoin d'une ligne à
 * afficher, et la laisser vide obligerait chaque appelant à la fabriquer —
 * c'est-à-dire à la fabriquer différemment (D110).
 */
export function adresseManuelle(saisie: SaisieManuelle): AdresseSaisie {
  const rue = texte(saisie.streetLine1);
  const code = texte(saisie.postalCode);
  const ville = texte(saisie.city);
  const pays = codePaysPropre(saisie.countryCode);
  return {
    source: 'manuelle',
    formattedAddress: uneLigne(ville, rue, code, pays),
    placeId: null,
    streetLine1: rue,
    complement: texte(saisie.complement),
    postalCode: code,
    city: ville,
    region: null,
    // Aucun formulaire ne demande un code de région : il n'existe qu'en
    // autocomplétion, et le prétendre serait une valeur inventée.
    regionCode: null,
    countryCode: pays,
    lat: null,
    lng: null,
  };
}

/**
 * La ligne d'affichage : « 20 Boulevard Diderot, 75012 Paris, FR ».
 *
 * Le complément n'y figure PAS : il est privé (régime de `details`, D232) et
 * cette ligne est celle qu'on relit dans un formulaire.
 */
function uneLigne(
  ville: string | null,
  rue: string | null,
  code: string | null,
  pays: string | null
): string {
  const localite = [code, ville].filter((p) => p !== null).join(' ');
  return [rue, localite.length > 0 ? localite : null, pays].filter((p) => p !== null).join(', ');
}

/** La ligne d'affichage d'une adresse déjà construite. */
export function adresseEnUneLigne(adresse: AdresseSaisie): string {
  return adresse.formattedAddress.length > 0
    ? adresse.formattedAddress
    : uneLigne(adresse.city, adresse.streetLine1, adresse.postalCode, adresse.countryCode);
}

/* ── ② Quand proposer la saisie manuelle ─────────────────────────────────── */

/** Où en est l'autocomplétion, du point de vue de l'écran. */
export const ETATS_DE_LAUTOCOMPLETION = [
  'repos',
  'charge',
  'resultats',
  'aucun',
  'indisponible',
] as const;
export type EtatDeLAutocompletion = (typeof ETATS_DE_LAUTOCOMPLETION)[number];

/**
 * La porte est-elle OUVERTE ? Oui, toujours — sauf pendant le chargement, où
 * la réponse arrive dans un instant et où l'offrir serait inviter à abandonner.
 *
 * *Une porte qui n'apparaît qu'en cas de panne se cherche au mauvais moment.*
 */
export function offrirLaSaisieManuelle(etat: EtatDeLAutocompletion): boolean {
  return etat !== 'charge';
}

/**
 * Faut-il la METTRE EN AVANT, avec sa phrase (« Adresse introuvable ? ») ?
 *
 * Seulement quand la question vient d'être posée : une recherche sans résultat,
 * ou un relais muet. *Une invitation permanente n'est plus une invitation,
 * c'est un deuxième bouton.*
 */
export function mettreEnAvantLaSaisieManuelle(etat: EtatDeLAutocompletion): boolean {
  return etat === 'aucun' || etat === 'indisponible';
}

/* ── ③ Ce qui est obligatoire ────────────────────────────────────────────── */

/**
 * Les champs REQUIS — la ville et le pays, partout.
 *
 * Ni la rue ni le code postal : voir l'en-tête de ce fichier. La signature
 * prend quand même le pays, parce que *une règle qui prend le pays en argument
 * peut changer d'avis par pays sans changer ses appelants* — et que si un jour
 * un pays exige la rue, c'est ici que ça s'écrira.
 */
export function champsRequis(_countryCode: string | null): ChampDAdresse[] {
  void _countryCode;
  return ['city', 'countryCode'];
}

/** Ce qui manque à une saisie manuelle pour être acceptable. */
export function manquesDeLAdresse(saisie: SaisieManuelle): ChampDAdresse[] {
  const adresse = adresseManuelle(saisie);
  const manques: ChampDAdresse[] = [];
  for (const champ of champsRequis(adresse.countryCode)) {
    if (adresse[champ] === null) manques.push(champ);
  }
  // Un code postal DONNÉ doit être recevable ; absent, il ne manque pas.
  if (adresse.postalCode !== null && !codePostalValide(adresse.postalCode, adresse.countryCode)) {
    manques.push('postalCode');
  }
  return manques;
}

/* ── ④ Les codes postaux ─────────────────────────────────────────────────── */

/**
 * LES PAYS ET TERRITOIRES SANS AUCUN CODE POSTAL.
 *
 * **Vérifié le 06/12/2026** dans la liste des codes postaux par pays (mention
 * « no codes »). Cinquante entrées, et ce que cette liste sert est **l'écran** :
 * le champ n'est pas affiché, donc il ne peut pas être rempli, donc il n'a pas
 * à être validé.
 *
 * *Un champ qu'un pays n'a pas ne se valide pas : il se retire.*
 *
 * Neuf de ces pays sont parmi les corridors les plus servis par Yamba — CI, CG,
 * CD, CM, GA, ML, BF, TG, BJ. C'est ce qui rend la question non négociable.
 */
export const PAYS_SANS_CODE_POSTAL: readonly string[] = [
  // Afrique
  'AO', 'BJ', 'BF', 'BI', 'CM', 'CF', 'TD', 'KM', 'CG', 'CD', 'CI', 'DJ', 'GQ',
  'ER', 'GA', 'GM', 'LY', 'ML', 'MR', 'RW', 'SC', 'SL', 'SS', 'TG', 'UG',
  // Amériques et Caraïbes
  'AG', 'AW', 'BS', 'BZ', 'BO', 'BQ', 'DM', 'GD', 'GY', 'HT', 'SR',
  // Pacifique
  'CK', 'FJ', 'KI', 'NU', 'SB', 'TV', 'VU',
  // Asie
  'TL', 'HK', 'MO', 'KP', 'QA', 'AE', 'YE',
];

/** Ce pays a-t-il des codes postaux ? Un pays INCONNU est supposé en avoir. */
export function leCodePostalExiste(countryCode: string | null): boolean {
  const pays = codePaysPropre(countryCode);
  if (pays === null) return true; // on ne retire pas un champ sur un doute
  return !PAYS_SANS_CODE_POSTAL.includes(pays);
}

/**
 * LES FORMATS QUE L'ON CONNAÎT — et seulement ceux-là.
 *
 * Dix pays, choisis parce que Yamba les sert le plus. **Tout pays absent est
 * permissif**, y compris le Royaume-Uni : son format réel demande une
 * expression d'une centaine de caractères, et *un format qu'on ne maîtrise pas
 * se laisse passer plutôt que de refuser une adresse juste.*
 */
export const FORMATS_DE_CODE_POSTAL: Readonly<Record<string, RegExp>> = {
  FR: /^\d{5}$/,
  BE: /^\d{4}$/,
  CH: /^\d{4}$/,
  CA: /^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/,
  US: /^\d{5}(-\d{4})?$/,
  MA: /^\d{5}$/,
  DZ: /^\d{5}$/,
  TN: /^\d{4}$/,
  SN: /^\d{5}$/,
  NG: /^\d{6}$/,
};

/**
 * Ce code postal est-il recevable DANS CE PAYS ?
 *
 * Trois cas rendent `true`, et chacun a sa raison :
 *   · code absent — il n'est obligatoire nulle part (voir ③) ;
 *   · pays inconnu ou format non épinglé — *un format qu'on ne connaît pas ne
 *     refuse rien* ;
 *   · pays sans code postal — le champ ne devrait même pas être affiché ; s'il
 *     porte quelque chose malgré tout (une donnée ancienne, un collage), on ne
 *     bloque pas quelqu'un pour un champ qu'on s'apprête à retirer.
 */
export function codePostalValide(code: string | null, countryCode: string | null): boolean {
  const propre = texte(code);
  if (propre === null) return true;
  const pays = codePaysPropre(countryCode);
  if (pays === null || !leCodePostalExiste(pays)) return true;
  const format = FORMATS_DE_CODE_POSTAL[pays];
  return format === undefined ? true : format.test(propre);
}
