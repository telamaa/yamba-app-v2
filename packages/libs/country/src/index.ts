/**
 * @packages/country — le code ISO d'un pays, déduit de son nom (D140 1B).
 * ========================================================================
 * IL VIT DANS UN PAQUET, ET C'EST LA MÊME RAISON QUE `@packages/delivery-code` :
 * deux appelants le partagent — le chemin d'écriture de trip-service et le
 * script de réparation (`packages/libs/prisma/scripts/`), qui l'importe
 * relativement. Le laisser dans `apps/trip-service/src/lib/` faisait traverser
 * une frontière de projet au script, et `tsc` l'a dit sans ambiguïté (TS6307).
 * **La frontière n'était pas un obstacle : elle disait où le code devait
 * vivre.**
 * `Trip` stockait le pays DEUX FOIS : un nom d'affichage et un code ISO, tous
 * deux optionnels. Mesuré le 29/11 sur 45 trajets vivants : 12 avaient les
 * deux, 17 le nom seul, 13 le code seul, 3 aucun — et chaque front lisait une
 * colonne différente, donc chacun était aveugle sur un sous-ensemble
 * différent. **Le code devient la source ; le nom se recalcule à la lecture.**
 *
 * Cette règle sert DEUX appelants : le chemin d'écriture (un trajet qui arrive
 * avec un nom repart avec un code) et le script de réparation. Deux
 * implémentations divergeraient — c'est D110.
 *
 * ZÉRO DÉPENDANCE, et `Intl` seulement : embarquer une liste de 250 pays
 * serait une seconde source de vérité à tenir à jour.
 */

/** Les langues dans lesquelles un membre a pu saisir un nom de pays. */
const LANGUES = ["fr", "en"] as const;

/**
 * Deux noms « égaux » peuvent différer par trois choses sans rapport avec le
 * pays : la casse, les espaces, et **l'apostrophe**.
 *
 * MESURÉ : la donnée porte « Côte d'Ivoire » avec l'apostrophe DROITE (U+0027)
 * là où CLDR écrit « Côte d’Ivoire » avec la TYPOGRAPHIQUE (U+2019). Les deux
 * chaînes sont visuellement identiques et ne se comparent pas. On normalise
 * aussi le tiret entouré d'espaces (« Congo - Brazzaville » en anglais) et les
 * espaces insécables, qu'un copier-coller traîne souvent.
 */
export function normaliserNomDePays(nom: string): string {
  return nom
    .replace(/[‘’ʼ´`]/g, "'")
    .replace(/[   ]/g, " ")
    .replace(/\s*-\s*/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    // Les ACCENTS tombent aussi, et c'est une décision MESURÉE : un membre
    // écrit « Cote d'Ivoire » aussi souvent que « Côte d'Ivoire », et le
    // balayage des 439 noms CLDR (fr + en) ne produit AUCUNE collision entre
    // deux pays réels une fois les accents dépouillés — les 22 collisions
    // trouvées opposent toutes un code HISTORIQUE à son code courant, et
    // elles sont traitées par CODES_SUPERSEDES. Une fiche le vérifie, pour
    // que CLDR ne puisse pas en introduire une en silence.
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * LES NOMS D'USAGE, ET POURQUOI CETTE TABLE EXISTE.
 *
 * `Intl.DisplayNames` rend les noms CLDR. Pour les deux pays au cœur de ce
 * produit, ce ne sont PAS ceux que les membres écrivent :
 *   - CLDR dit « Congo-Brazzaville », le membre écrit « République du Congo » ;
 *   - CLDR dit « Congo-Kinshasa », le membre écrit « RDC » ou « République
 *     démocratique du Congo ».
 * Ce ne sont pas des fautes : ce sont les noms officiels et courants. Une
 * normalisation typographique ne les attrapera jamais, et **confondre les deux
 * problèmes fait passer un défaut de données pour un défaut de nommage**.
 *
 * Cette table grandira avec les corridors ouverts. C'est voulu : un alias est
 * une DÉCISION (« ce nom désigne ce pays »), pas une règle mécanisable.
 */
export const ALIAS_DE_PAYS: Readonly<Record<string, string>> = Object.freeze({
  "republique du congo": "CG",
  "rep. du congo": "CG",
  "republic of the congo": "CG",
  congo: "CG",
  "congo brazzaville": "CG",
  "republique democratique du congo": "CD",
  "democratic republic of the congo": "CD",
  rdc: "CD",
  drc: "CD",
  "congo kinshasa": "CD",
  zaire: "CD",
  "congo belge": "CD",
  "cote d'ivoire": "CI",
  "ivory coast": "CI",
  "etats unis": "US",
  usa: "US",
  "royaume uni": "GB",
  uk: "GB",
  angleterre: "GB",
});

/**
 * LES CODES SUPERSÉDÉS, ET POURQUOI ILS SONT NOMMÉS.
 *
 * `Intl` connaît aussi des codes HISTORIQUES, dont il rend le nom MODERNE :
 * `FX` (France métropolitaine) rend « France », `ZR` (Zaïre) rend
 * « Congo-Kinshasa », `SU` rend « Russie ». Sans cette liste, le dernier
 * balayé écrase le bon — et `codePaysDepuisLeNom("France")` rendait `FX`,
 * défaut attrapé par sa propre fiche à la première exécution.
 *
 * MESURÉ le 29/11 : 22 collisions sur 439 noms, et **toutes** opposent un code
 * périmé à son successeur. La liste est donc exhaustive pour CLDR d'aujourd'hui,
 * et une fiche interdit qu'une 23e apparaisse sans qu'on le sache.
 */
export const CODES_SUPERSEDES: readonly string[] = Object.freeze([
  "AN", // Antilles néerlandaises → CW et autres
  "BU", // Birmanie → MM
  "CS", // Serbie-et-Monténégro → RS
  "DD", // RDA → DE
  "DY", // Dahomey → BJ
  "FX", // France métropolitaine → FR
  "HV", // Haute-Volta → BF
  "NH", // Nouvelles-Hébrides → VU
  "RH", // Rhodésie → ZW
  "SU", // URSS → RU
  "TP", // Timor oriental (ancien) → TL
  "UK", // réservé à titre exceptionnel ; le code du Royaume-Uni est GB
  "VD", // Nord-Vietnam → VN
  "YD", // Yémen du Sud → YE
  "YU", // Yougoslavie → RS
  "ZR", // Zaïre → CD
]);

/** L'index des noms CLDR, construit une fois. */
let index: Map<string, string> | null = null;

function indexDesNoms(): Map<string, string> {
  if (index) return index;
  const carte = new Map<string, string>();
  // A..Z × A..Z : `Intl` ne rend un NOM que pour les régions réelles, donc le
  // balayage se filtre tout seul. Énumérer une liste serait la recopier.
  for (let a = 65; a <= 90; a += 1) {
    for (let b = 65; b <= 90; b += 1) {
      const code = String.fromCharCode(a) + String.fromCharCode(b);
      if (CODES_SUPERSEDES.includes(code)) continue;
      for (const langue of LANGUES) {
        let nom: string | undefined;
        try {
          nom = new Intl.DisplayNames([langue], { type: "region" }).of(code);
        } catch {
          nom = undefined;
        }
        // `.of()` rend le code tel quel quand la région lui est inconnue.
        if (nom && nom !== code) carte.set(normaliserNomDePays(nom), code);
      }
    }
  }
  index = carte;
  return carte;
}

/**
 * Le code ISO 3166-1 alpha-2 d'un nom de pays, ou `null` si on ne sait pas.
 *
 * On ne DEVINE pas : un nom non reconnu rend `null`, et l'appelant décide quoi
 * en faire. Rendre un code approximatif placerait un colis dans le mauvais pays.
 */
export function codePaysDepuisLeNom(nom: string | null | undefined): string | null {
  if (!nom) return null;
  const cle = normaliserNomDePays(nom);
  if (!cle) return null;
  // Les alias d'abord : ce sont des décisions, elles l'emportent sur CLDR.
  return ALIAS_DE_PAYS[cle] ?? indexDesNoms().get(cle) ?? null;
}

/**
 * Le code à écrire, à partir de ce que l'appelant a sous la main. Un code déjà
 * présent GAGNE toujours : il est la source, le nom n'est qu'un indice.
 */
export function codePaysAEcrire(entree: {
  code?: string | null;
  nom?: string | null;
}): string | null {
  const code = entree.code?.trim().toUpperCase();
  if (code && /^[A-Z]{2}$/.test(code)) return code;
  return codePaysDepuisLeNom(entree.nom);
}
