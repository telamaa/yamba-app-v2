/**
 * refus-du-fil-direct.ts — ce que l'écran a le droit de DIRE d'un refus (R56.3).
 * =============================================================================
 * **Pur, zéro import** : frontière A224.
 *
 * ── POURQUOI CETTE TABLE N'EST PAS DANS LE CROCHET QUI L'EMPLOIE ────────────
 * Parce qu'elle porte **une mesure de sécurité**, et qu'une mesure de sécurité
 * doit pouvoir être jouée par une fiche. Le serveur refuse un bloqué avec un code
 * **NEUTRE** — `BLOCKED`, jamais « cette personne vous a bloqué » — parce que
 * *dire à quelqu'un qu'il est bloqué transforme une mise à distance en motif de
 * représailles* (SIG-04 / BLO-02).
 *
 * **Une interface bavarde annulerait cette mesure depuis le front.** Le serveur
 * aurait beau se taire, l'écran parlerait. La table est donc ici, close, et une
 * fiche vérifie qu'aucune de ses phrases ne nomme un tiers.
 *
 * ── ET POURQUOI LA LISTE EST FERMÉE ─────────────────────────────────────────
 * Un code inconnu ne doit **jamais** être affiché tel quel : ce serait lire un
 * identifiant technique à l'Expéditeur — le défaut D83, déjà payé. Tout ce qui
 * n'est pas prévu retombe sur une phrase générique.
 */

/**
 * Les suffixes de clef i18n servis par ce module. **Ce sont des clefs
 * CALCULÉES** (`direct.refus.${…}`) : ni `tsc`, ni le contrôle i18n de la CI
 * (qui compare FR et EN entre EUX), ni aucun rendu ne verrait leur absence —
 * seule une fiche qui lit les deux dictionnaires le peut (défaut D83, 58 fiches).
 */
export const REFUS_DU_FIL_DIRECT = ["indisponible", "plafond", "membreIntrouvable", "echec"] as const;
export type RefusDuFilDirect = (typeof REFUS_DU_FIL_DIRECT)[number];

/**
 * Le code du serveur → ce que l'écran en dit.
 *
 * ⚠️ **`BLOCKED` et `SELF_TARGET` tombent sur la MÊME phrase**, et c'est
 * délibéré : « cette conversation n'est pas disponible ». Les distinguer
 * apprendrait, *par comparaison entre deux réponses*, lequel des deux cas on
 * est — c'est le raisonnement du 403-contre-404 appliqué à l'interface.
 *
 * `DAILY_LIMIT_REACHED` a sa propre phrase parce que c'est **le seul refus qui
 * se lève tout seul** : taire sa nature ferait croire à une panne, et quelqu'un
 * réessaierait trente fois.
 */
const TABLE: Readonly<Record<string, RefusDuFilDirect>> = {
  BLOCKED: "indisponible",
  SELF_TARGET: "indisponible",
  INVALID_TARGET: "indisponible",
  NOT_A_PARTY: "indisponible",
  DAILY_LIMIT_REACHED: "plafond",
  TARGET_NOT_FOUND: "membreIntrouvable",
  // Un compte restreint ou suspendu n'ouvre rien (D56 2A) ; la phrase reste la
  // générique, parce que le membre a déjà été informé de sa sanction par e-mail
  // et que la répéter ici n'ajoute rien.
  ACCOUNT_RESTRICTED: "indisponible",
};

/**
 * Le suffixe de clef à afficher pour ce code — `echec` pour tout le reste.
 *
 * Rend `echec` pour `undefined`, pour une valeur qui n'est pas une chaîne, et
 * pour un code inconnu : *un refus qu'on ne sait pas nommer se dit « ça n'a pas
 * marché », jamais par son identifiant.*
 */
export function refusDOuvertureDuFil(code: unknown): RefusDuFilDirect {
  if (typeof code !== "string") return "echec";
  return TABLE[code] ?? "echec";
}

/** Les codes serveur reconnus — exposé pour que les fiches puissent les balayer. */
export const CODES_RECONNUS = Object.keys(TABLE);
