/**
 * langue-de-lenvoi.ts — la langue d'un e-mail, en UNE fonction (R20, D273)
 * ================================================================================
 * **LA RÈGLE ÉTAIT ÉCRITE PARTOUT ET APPLIQUÉE NULLE PART.**
 *
 * D44 dit « une locale par UTILISATEUR, pas par appareil ». `resolveViewerLocale`
 * classe `preferredLocale` AVANT `x-locale`, avec quatre paragraphes de
 * justification. `CLAUDE.md` dit « Email language = the RECIPIENT's
 * `User.preferredLocale` ». Et **cinq appels lisaient l'en-tête** alors qu'ils
 * avaient le compte en main.
 *
 * Mesuré le 11/12/2026, e-mails capturés par Mailpit : compte `en` + requête
 * `fr` → e-mail **français** ; compte `fr` + requête `en` → e-mail **anglais**.
 * Les deux sens inversés.
 *
 * ── LA RÈGLE, ET ELLE EST CONDITIONNELLE ────────────────────────────────────
 * **Si un compte est en main, sa langue l'emporte ; sinon, et seulement sinon,
 * l'en-tête.**
 *
 * Les deux moitiés comptent. L'inscription et l'invitation d'un administrateur
 * n'ONT pas encore de compte : leur lecture de l'en-tête est **correcte**, et
 * c'est même elle qui initialise `preferredLocale`. Une correction qui
 * interdirait l'en-tête partout casserait l'inscription.
 *
 * ── POURQUOI UNE FONCTION ET PAS CINQ CORRECTIONS ───────────────────────────
 * La faute et l'usage correct **cohabitaient dans le même fichier** :
 * `auth.controller.ts` lit `pending.preferredLocale ?? localeFromHeaders(…)` à
 * un endroit et `localeFromHeaders(…)` seul à quatre autres. Aucun des cinq
 * n'est faux isolément — ils sont faux **par rapport au compte déjà chargé**.
 *
 * *Une source de vérité que l'on n'importe pas est un commentaire* (D110) : le
 * remède n'est donc pas de corriger cinq lignes mais de **supprimer le choix**.
 * `localeFromHeaders` n'a plus qu'UN appelant — celui-ci — et une fiche
 * l'exige. On passe `null` quand il n'y a pas de compte, explicitement.
 *
 * Module **pur** : aucun import d'infrastructure, donc éprouvable par le
 * harnais (frontière A223).
 */
import { resolveLocale, type SupportedLocale } from "@packages/api-contracts";

/** Ce qu'il faut d'un compte pour connaître sa langue — jamais le modèle entier. */
export type CompteAvecLangue = { preferredLocale?: string | null } | null | undefined;

/**
 * La langue dans laquelle un e-mail doit partir.
 *
 * @param compte  le destinataire s'il est connu, `null` s'il n'y en a pas encore
 *                (inscription, invitation). **Le passer explicitement est le
 *                point de la fonction** : un `null` se lit et se relit.
 * @param entetes les en-têtes de la requête, dernier recours seulement.
 */
export function langueDeLEnvoi(compte: CompteAvecLangue, entetes: Record<string, unknown>): SupportedLocale {
  const duCompte = compte?.preferredLocale;
  if (typeof duCompte === "string" && duCompte.trim().length > 0) {
    return resolveLocale(duCompte);
  }
  // Pas de compte, ou un compte dont le champ est absent (défaut de DONNÉES,
  // réparé par `repair-absent-scalars.ts`) : on retombe sur l'appareil.
  const x = entetes["x-locale"];
  if (typeof x === "string" && x) return resolveLocale(x);
  const accept = entetes["accept-language"];
  return resolveLocale(typeof accept === "string" ? accept : undefined);
}
