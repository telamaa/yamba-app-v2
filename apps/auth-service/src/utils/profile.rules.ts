/**
 * profile.rules.ts — règles pures du profil éditable (D67 1A/2A)
 * ==============================================================
 * Une erreur par champ (le front les affiche sous le champ), jamais d'exception.
 */
import { PROFILE_MIN_AGE_YEARS, type UpdateMyProfileRequest } from "@packages/api-contracts";
import { nomMisEnForme } from "@packages/noms";

export type ProfileErrors = Partial<Record<keyof UpdateMyProfileRequest, string>>;

/**
 * Nettoie et MET EN FORME un nom (D172).
 *
 * **Le commentaire d'origine disait « première lettre gardée telle quelle (les
 * majuscules sont un choix) ».** C'était un arbitrage, et il est renversé : le
 * membre qui saisit « enrique » ne fait pas un choix typographique, il tape
 * vite. Ce qui RESTE un choix, et que `nomMisEnForme` respecte, c'est tout ce
 * qu'il a écrit en capitale — « McDonald », « van der Sar », « De Niro »
 * traversent sans une modification.
 */
export const cleanName = (s: string) => nomMisEnForme(s);

export function validateBirthDate(iso: string, now: Date = new Date()): string | null {
  const d = new Date(`${iso}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== iso) return "INVALID_DATE";
  if (d.getTime() > now.getTime()) return "IN_THE_FUTURE";
  const min = new Date(now); min.setUTCFullYear(min.getUTCFullYear() - PROFILE_MIN_AGE_YEARS);
  if (d.getTime() > min.getTime()) return "TOO_YOUNG";
  if (now.getUTCFullYear() - d.getUTCFullYear() > 120) return "INVALID_DATE";
  return null;
}

/** Valide et prépare l'écriture : `user` (User) et `carrier` (CarrierPage) séparés, erreurs par champ. */
export function normalizeProfileUpdate(input: UpdateMyProfileRequest, ctx: { hasCarrierPage: boolean; now?: Date }): { errors: ProfileErrors; user: Record<string, unknown>; carrier: Record<string, unknown> } {
  const errors: ProfileErrors = {};
  const user: Record<string, unknown> = {};
  const carrier: Record<string, unknown> = {};
  if (input.firstName !== undefined) user.firstName = cleanName(input.firstName);
  if (input.lastName !== undefined) user.lastName = cleanName(input.lastName);
  if (input.birthDate !== undefined) {
    if (input.birthDate === null) user.birthDate = null;
    else {
      const err = validateBirthDate(input.birthDate, ctx.now);
      if (err) errors.birthDate = err;
      else user.birthDate = new Date(`${input.birthDate}T00:00:00.000Z`);
    }
  }
  if (input.profilePublic !== undefined) user.profilePublic = input.profilePublic;
  if (input.showCity !== undefined) user.showCity = input.showCity;
  appliquerLeLieu(input, user, errors);
  if (input.displayName !== undefined) {
    if (!ctx.hasCarrierPage) errors.displayName = "NO_CARRIER_PAGE";
    else carrier.name = cleanName(input.displayName);
  }
  if (input.bio !== undefined) {
    if (!ctx.hasCarrierPage) errors.bio = "NO_CARRIER_PAGE";
    else carrier.bio = input.bio === null || input.bio.trim() === "" ? null : input.bio.trim();
  }
  return { errors, user, carrier };
}

/**
 * D178 — **LE LIEU EST UN TOUT, ET C'EST LA RÈGLE DE CETTE FONCTION.**
 *
 * Trois états, et trois seulement :
 *   ① aucun des quatre champs n'est envoyé → on ne touche à rien ;
 *   ② `countryCode: null` → le lieu entier est effacé ;
 *   ③ un pays ET une ville → les deux sont écrits, avec le `placeId` s'il y en a.
 *
 * **Pourquoi ce n'est pas « chaque champ indépendamment », comme les autres.**
 * Une ville sans son code pays ne se retraduit pas pour le lecteur (règle D131 :
 * le code est la source, le texte stocké n'est qu'un repli dans la langue de
 * celui qui a saisi) ; et un pays sans ville n'affiche rien, donc c'est un état
 * que l'écran ne peut pas montrer. *Un état qu'aucun écran ne peut montrer n'est
 * pas un état, c'est une donnée à moitié écrite.*
 *
 * Le code pays est normalisé en MAJUSCULES : c'est la forme ISO, celle que le
 * reste du dépôt stocke (`Address.countryCode`, `Trip.originCountryCode`), et
 * celle que `countryName()` attend pour retraduire.
 */
function appliquerLeLieu(
  input: UpdateMyProfileRequest,
  user: Record<string, unknown>,
  errors: ProfileErrors
): void {
  const touche =
    input.countryCode !== undefined ||
    input.country !== undefined ||
    input.city !== undefined ||
    input.cityPlaceId !== undefined;
  if (!touche) return;

  if (input.countryCode === null) {
    user.countryCode = null;
    user.country = null;
    user.city = null;
    user.cityPlaceId = null;
    return;
  }

  const code = (input.countryCode ?? "").trim().toUpperCase();
  const ville = (input.city ?? "").trim();
  if (code.length !== 2) {
    errors.countryCode = "COUNTRY_REQUIRED";
    return;
  }
  if (ville.length === 0) {
    errors.city = "CITY_REQUIRED";
    return;
  }
  user.countryCode = code;
  user.city = ville;
  // Le nom du pays est un REPLI d'affichage : vide, le code suffit à le
  // retraduire. On ne refuse donc pas pour son absence.
  user.country = (input.country ?? "").trim() || null;
  user.cityPlaceId = (input.cityPlaceId ?? "").trim() || null;
}

/** D42 — l'URL d'un fichier déclaré doit appartenir à notre compte ImageKit. */
export function isImageKitUrl(url: string, endpoint: string | undefined): boolean {
  if (!endpoint) return false;
  const base = endpoint.replace(/\/+$/, "");
  return url.startsWith(`${base}/`) && !url.includes("..");
}
