/**
 * refus-de-l-api.ts — un refus de l'API devient une phrase, dans la langue du lecteur
 * =====================================================================================
 * **LE SEUL ENDROIT DU SITE QUI TRANSFORME UN CODE DE REFUS EN PHRASE.**
 *
 * Né du lot ①a (D166), qui avait compté **18 endroits du site et 3 du téléphone**
 * affichant le `message` ANGLAIS du serveur, par **quatre chemins** différents.
 * *Une règle écrite dans un module ne protège personne si rien n'oblige à s'en
 * servir* (D110) — d'où un domicile unique, et un recensement qui interdit d'en
 * créer un deuxième.
 *
 * ── POURQUOI CE FICHIER EXISTE PLUTÔT QUE `lib/auth/auth-error-codes.ts` ──────
 * Le lot ①a avait posé le mécanisme dans `auth-error-codes.ts`, ce qui tenait
 * tant que les codes venaient de l'auth-service. Le lot ①b y ajoute ceux de
 * **trip-service** (publication d'un trajet, documents) : un fichier nommé
 * « codes d'erreur de l'auth-service » qui porterait les refus de publication
 * serait *un nom qui ne dit plus ce que le fichier fait* — le défaut que D164
 * dénonce. Le mécanisme déménage donc, et `auth-error-codes.ts` redevient
 * exactement ce que son en-tête annonce : les familles de l'auth.
 *
 * ── CE QUE CE MODULE PEUT ET NE PEUT PAS ─────────────────────────────────────
 * La plateforme émet **227** codes distincts. On ne les traduit pas tous : on
 * traduit ceux que les écrans peuvent RÉELLEMENT recevoir, relevés **route par
 * route, handler par handler**. Tout le reste retombe sur la phrase générique
 * de l'appelant — *jamais* sur l'anglais du serveur.
 *
 * Et le relevé ne se fait pas en lisant les contrôleurs : le lot ①a a appris
 * qu'un appel réel rend `TOKEN_MISSING` là où les contrôleurs annoncent
 * `UNAUTHENTICATED`, parce que le code vient du **middleware**. *On n'inventorie
 * pas ce qu'on croit que l'écran reçoit, on inventorie ce qui lui PARVIENT.*
 *
 * **Zéro import de react, next, axios ou next-intl** : ce module est pur, donc
 * éprouvable par le harnais du site (frontière A224).
 */
import {
  OTP_SEND_FAILED,
  CODES_DE_SAISIE_OTP,
  estUnCodeDeMotDePasse,
  otpCodeMessage,
  otpSendFailedMessage,
  passwordCodeMessage,
  registerCodeMessage,
  type OtpErrorCode,
  type PasswordRuleCode,
} from "@/lib/auth/auth-error-codes";

/**
 * **Le `code` d'un refus, quelle que soit la place où il arrive.**
 *
 * Les deux places sont lues parce que le serveur en écrit deux : `details.code`
 * est la forme de référence, et le middleware recopie la même valeur au premier
 * niveau pour les clients historiques (dette D-5, documentée dans
 * `packages/error-handler/error-middleware.ts`). *Lire une seule des deux, c'est
 * dépendre d'un détail d'implémentation du serveur.*
 *
 * **On accepte l'erreur axios ELLE-MÊME autant que son corps.** Les appelants
 * tiennent une erreur ; exiger d'eux `getApiErrorData(e)` obligerait ce module
 * pur à connaître axios (frontière A224) ou chaque appelant à se souvenir d'un
 * déballage. *Un lecteur unique qui refuse la forme la plus courante de son
 * entrée se fait contourner.*
 */
export function lireLeCodeDErreur(entree: unknown): string | null {
  const data = corpsDuRefus(entree);
  if (data === null) return null;
  const details = (data as { details?: unknown }).details;
  const dansDetails =
    details && typeof details === "object" ? (details as { code?: unknown }).code : undefined;
  const code = typeof dansDetails === "string" ? dansDetails : (data as { code?: unknown }).code;
  return typeof code === "string" && code.length > 0 ? code : null;
}

/**
 * **Le corps d'un refus, qu'on tienne l'erreur ou son corps.**
 *
 * Extraite de `lireLeCodeDErreur` par D287, parce que `detailDuRefus` en avait
 * besoin mot pour mot. *Deux copies du même déballage dans le fichier qui
 * dénonce « quatre chemins pour un seul tort » auraient été une leçon à
 * l'envers.*
 */
function corpsDuRefus(entree: unknown): object | null {
  if (!entree || typeof entree !== "object") return null;
  const reponse = (entree as { response?: unknown }).response;
  const data =
    reponse && typeof reponse === "object" && (reponse as { data?: unknown }).data
      ? ((reponse as { data?: unknown }).data as unknown)
      : entree;
  return data && typeof data === "object" ? data : null;
}

/**
 * **CE QUI ACCOMPAGNE LE CODE — `details.<clef>`, brut (R30.1, D287).**
 *
 * Un refus métier porte son `code` et, parfois, de quoi l'EXPLIQUER :
 * `nextAt` pour un plafond, `activeDeals` pour un trajet qu'on ne peut pas
 * annuler, `expiresAt` pour une fenêtre. La règle non négociable du dépôt dit
 * que ce `details` **parvient au client en production** (A146) — et jusqu'ici
 * le site ne savait lire que le code, donc il **inventait** le reste : « tu
 * pourras en redemander un demain » là où le serveur disait l'heure.
 *
 * **Elle rend `unknown`, et c'est une décision.** Les détails n'ont pas tous la
 * même forme (un instant ISO, un nombre, une liste), et un lecteur qui
 * promettrait `string` mentirait une fois sur trois. L'appelant valide ce qu'il
 * attend — c'est exactement ce que fait `delaiAvant(nextAt: unknown, …)`, des
 * deux côtés. *Un type qui ne peut pas être vrai pour toutes les clés d'un
 * dictionnaire n'est pas un type, c'est un vœu.*
 *
 * Elle NE lit PAS le premier niveau : `details.code` est recopié à la racine
 * pour les clients historiques (dette D-5), **le reste ne l'est pas**. Chercher
 * `nextAt` à la racine donnerait à croire que le serveur l'y écrit.
 */
export function detailDuRefus(entree: unknown, clef: string): unknown {
  const data = corpsDuRefus(entree);
  if (data === null) return undefined;
  const details = (data as { details?: unknown }).details;
  if (!details || typeof details !== "object") return undefined;
  return (details as Record<string, unknown>)[clef];
}

type Phrase = (fr: boolean) => string;

/** Les quatre refus de jeton disent une seule chose : reconnecte-toi. */
function phraseDeSessionMorte(fr: boolean): string {
  return fr
    ? "Ta session a expiré. Reconnecte-toi pour continuer."
    : "Your session has expired. Sign in again to continue.";
}

/* ── LE COMPTE ET L'AUTHENTIFICATION (lot ①a) ─────────────────────────────── */

const PHRASES_DE_COMPTE: Record<string, Phrase> = {
  UNAUTHENTICATED: phraseDeSessionMorte,
  NO_SESSION: (fr) =>
    fr
      ? "Aucune session active sur cet appareil. Reconnecte-toi."
      : "No active session on this device. Sign in again.",
  PASSWORD_SAME_AS_CURRENT: (fr) =>
    fr
      ? "Ce mot de passe est déjà le tien. Choisis-en un autre."
      : "That is already your current password. Choose a different one.",
  EMAIL_SAME: (fr) =>
    fr ? "C'est déjà ton adresse actuelle." : "That is already your current email address.",
  EMAIL_CHANGE_EXPIRED: (fr) =>
    fr
      ? "Cette demande de changement d'adresse a expiré. Recommence."
      : "This email change request has expired. Start again.",
  EXPORT_RATE_LIMITED: (fr) =>
    fr
      ? "Un export a déjà été demandé récemment. Réessaie plus tard."
      : "An export was requested recently. Please try again later.",
  ERASURE_BLOCKED: (fr) =>
    fr
      ? "La suppression est impossible tant qu'une opération est en cours sur ton compte."
      : "Deletion is not possible while an operation is still live on your account.",
  NOTHING_TO_UPDATE: (fr) => (fr ? "Rien n'a changé." : "Nothing changed."),
  USER_NOT_FOUND: (fr) =>
    fr ? "Ce compte est introuvable. Reconnecte-toi." : "This account could not be found. Sign in again.",
  MISSING_FIELDS: (fr) =>
    fr ? "Il manque une information obligatoire." : "A required field is missing.",

  /* La famille de la SESSION MORTE — venue du MIDDLEWARE, donc devant TOUTES
   * les routes membres. Le relevé des contrôleurs ne pouvait pas la voir ;
   * c'est un appel réel à la pile qui l'a trouvée. */
  TOKEN_MISSING: phraseDeSessionMorte,
  TOKEN_EXPIRED: phraseDeSessionMorte,
  TOKEN_INVALID: phraseDeSessionMorte,
  SESSION_REVOKED: (fr) =>
    fr
      ? "Cette session a été fermée. Reconnecte-toi pour continuer."
      : "This session was closed. Sign in again to continue.",

  /* Les SANCTIONS. La phrase d'`ACCOUNT_SUSPENDED` est celle du dictionnaire de
   * la connexion, au caractère près, et une fiche compare les deux : *une même
   * phrase écrite à deux endroits dérive.* Ce module étant pur, il ne peut pas
   * lire l'i18n — alors on compare au lieu de supposer. */
  ACCOUNT_SUSPENDED: (fr) =>
    fr
      ? "Ton compte est suspendu. Consulte l'e-mail reçu ou écris au support pour contester."
      : "Your account is suspended. Check the email you received, or write to support to appeal.",
  ACCOUNT_RESTRICTED: (fr) =>
    fr
      ? "Ce geste est momentanément indisponible sur ton compte. Contacte le support."
      : "This action is temporarily unavailable on your account. Please contact support.",
};

/** Les refus d'une DEMANDE de code — frères d'`OTP_SEND_FAILED` (D165). */
const PHRASES_DE_DEMANDE: Record<string, Phrase> = {
  OTP_COOLDOWN: (fr) =>
    fr
      ? "Un code vient d'être envoyé. Patiente une minute avant d'en redemander un."
      : "A code was just sent. Wait a minute before requesting another one.",
  OTP_TOO_MANY: (fr) =>
    fr
      ? "Trop de codes demandés. Patiente une heure avant de réessayer."
      : "Too many codes requested. Please wait an hour before trying again.",
};

/* ── LE TRAJET (lot ①b) ───────────────────────────────────────────────────── */

/**
 * **Chaque refus de publication NOMME ce qui manque.** Les sept
 * `PUBLISH_*_REQUIRED` auraient pu partager une phrase (« ton trajet est
 * incomplet ») : ce serait plus court et strictement moins utile. *Un refus qui
 * ne dit pas QUOI corriger oblige à chercher, et chercher sur un formulaire de
 * publication, c'est abandonner.*
 *
 * Aucune phrase ne porte de CHIFFRE (taille de fichier, nombre de documents) :
 * les plafonds ont leur propre domicile, et les recopier ici en ferait une
 * seconde source qui dérive — défaut nommé par D130 ④.
 */
const PHRASES_DE_TRAJET: Record<string, Phrase> = {
  PUBLISH_ROUTE_REQUIRED: (fr) =>
    fr
      ? "Il manque l'itinéraire : indique la ville de départ et celle d'arrivée."
      : "The route is missing: set the departure and arrival cities.",
  PUBLISH_DEPARTURE_REQUIRED: (fr) =>
    fr ? "Il manque la date de départ." : "The departure date is missing.",
  PUBLISH_MODE_REQUIRED: (fr) =>
    fr ? "Il manque le moyen de transport." : "The travel mode is missing.",
  PUBLISH_CATEGORY_REQUIRED: (fr) =>
    fr
      ? "Il manque les familles de colis que tu acceptes."
      : "The parcel families you accept are missing.",
  PUBLISH_COUNTRY_REQUIRED: (fr) =>
    fr
      ? "Il manque le pays de l'une des deux villes."
      : "The country of one of the two cities is missing.",
  PUBLISH_PICKUP_REQUIRED: (fr) =>
    fr ? "Il manque le point de récupération du colis." : "The pickup point is missing.",
  PUBLISH_DELIVERY_REQUIRED: (fr) =>
    fr ? "Il manque le point de livraison." : "The delivery point is missing.",

  PRICING_INCOMPLETE: (fr) =>
    fr
      ? "Le prix n'est pas complet : renseigne ton tarif au kilo."
      : "The pricing is incomplete: set your price per kilo.",
  BAGGAGE_INVALID: (fr) =>
    fr
      ? "La capacité annoncée n'est pas valable : vérifie le poids et les dimensions."
      : "The declared capacity is invalid: check the weight and dimensions.",

  TRIP_NOT_EDITABLE: (fr) =>
    fr ? "Ce trajet ne peut plus être modifié." : "This trip can no longer be edited.",
  TRIP_NOT_PUBLISHABLE: (fr) =>
    fr
      ? "Ce trajet ne peut pas être publié en l'état."
      : "This trip cannot be published as it stands.",
  TRIP_TRANSITION_NOT_ALLOWED: (fr) =>
    fr
      ? "Ce geste n'est pas possible dans l'état actuel du trajet."
      : "This action is not possible in the trip's current state.",
  TRIP_NOT_FOUND: (fr) => (fr ? "Ce trajet est introuvable." : "This trip could not be found."),
  NOT_TRIP_OWNER: (fr) => (fr ? "Ce trajet n'est pas le tien." : "This trip is not yours."),
  /* D72 / ANN-02 — le Voyageur doit annuler chaque réservation d'abord, et la
   * phrase le DIT : un refus qui n'indique pas le geste suivant est une porte
   * sans sortie (D104). */
  TRIP_HAS_ACTIVE_DEALS: (fr) =>
    fr
      ? "Une réservation est encore en cours sur ce trajet : annule-la d'abord."
      : "A booking is still live on this trip: cancel it first.",

  DOCUMENT_REQUIRED: (fr) =>
    fr ? "Il faut joindre au moins un document." : "At least one document is required.",
  DOCUMENT_INCOMPLETE: (fr) =>
    fr ? "Ce document est incomplet." : "This document is incomplete.",
  DOCUMENT_TOO_LARGE: (fr) => (fr ? "Ce fichier est trop lourd." : "This file is too large."),
  DOCUMENT_LIMIT_REACHED: (fr) =>
    fr
      ? "Tu as atteint le nombre maximal de documents pour ce trajet."
      : "You have reached the maximum number of documents for this trip.",

  /* **Ces trois-là ont été trouvés par le balayage à double sens**, pas par une
   * relecture : ils sont émis par `trip.controller.ts` et `carrier.controller.ts`
   * sur les routes mêmes de ces écrans, et le site ne savait pas les dire. */
  TRIP_STATE_CHANGED: (fr) =>
    fr
      ? "Ce trajet a changé entre-temps. Recharge la page avant de réessayer."
      : "This trip changed in the meantime. Reload the page before trying again.",
  INVALID_ID: (fr) => (fr ? "Cette référence est invalide." : "This reference is invalid."),
};

/* ── DEVENIR VOYAGEUR (lot ①b) ────────────────────────────────────────────── */

const PHRASES_DE_VOYAGEUR: Record<string, Phrase> = {
  PROFILE_INCOMPLETE: (fr) =>
    fr ? "Ton profil Voyageur n'est pas complet." : "Your Traveler profile is not complete.",
  COUNTRY_REQUIRED: (fr) =>
    fr ? "Il manque ton pays de résidence." : "Your country of residence is missing.",
  BIO_TOO_LONG: (fr) => (fr ? "Ta présentation est trop longue." : "Your bio is too long."),
  STRIPE_ACCOUNT_MISSING: (fr) =>
    fr
      ? "Ton compte de paiement n'est pas encore créé. Reprends l'étape Stripe."
      : "Your payout account is not set up yet. Go back to the Stripe step.",
  /**
   * **R62 — ET CE CODE EST ARRIVÉ ICI PARCE QU'UNE FICHE L'AVAIT PRÉVU.**
   *
   * `refus-de-l-api.spec.ts` balaie les codes ÉMIS par les contrôleurs et exige que le site sache
   * les dire. Son commentaire annonçait le jour où un code *« légitimement hors de portée »*
   * apparaîtrait : *« c'est là, avec le cas réel sous les yeux, qu'on décidera de le traduire ou de
   * le nommer »*. Le voici, et **on le TRADUIT**.
   *
   * Pourquoi pas une exception : ① le code **peut** atteindre un membre — une page gardée en cache,
   * ou une version mobile publiée avant un renommage d'usage, enverrait un usage périmé ;
   * ② la fiche a **délibérément refusé** de construire une liste d'exceptions, et *une échappatoire
   * ouverte pour son premier cas devient la règle* ; ③ la phrase coûte deux lignes.
   *
   * Elle dit **quoi faire** plutôt que ce qui s'est passé : un usage invalide est un décalage de
   * version, pas une faute du Voyageur.
   */
  ACCOUNT_SESSION_USAGE_INVALID: (fr) =>
    fr
      ? "Cette action n'est pas disponible ici. Recharge la page, puis réessaie."
      : "This action is unavailable here. Reload the page and try again.",
};

/**
 * **Les dictionnaires, par domaine.** Séparés pour qu'on voie d'où vient chaque
 * refus, fusionnés à la lecture pour qu'il n'y ait qu'UN point d'entrée. Un
 * domaine supplémentaire s'ajoute ici et nulle part ailleurs.
 */
const DICTIONNAIRES: readonly Record<string, Phrase>[] = [
  PHRASES_DE_DEMANDE,
  PHRASES_DE_COMPTE,
  PHRASES_DE_TRAJET,
  PHRASES_DE_VOYAGEUR,
];

/** Tous les codes que le site sait dire — lu par les fiches, pas par les écrans. */
export const CODES_TRADUITS: readonly string[] = DICTIONNAIRES.flatMap((d) => Object.keys(d));

/**
 * **La phrase d'un refus, dans la langue du lecteur — ou la générique de
 * l'appelant.** Jamais `message`.
 *
 * `generique` reste à la charge de l'appelant parce que la bonne phrase
 * générique dépend de l'écran (« Inscription impossible pour le moment »,
 * « Erreur lors de la publication »…) : *une seule phrase générique pour tout
 * le site dirait moins que chacune des leurs.*
 */
export function messageDuRefus(fr: boolean, erreur: unknown, generique: string): string {
  const code = lireLeCodeDErreur(erreur);
  if (code === null) return generique;

  // Le front AGIT sur celui-là, il ne le dit pas : il ouvre `SudoGate` (D65).
  // *Un refus sur lequel on agit ne se raconte pas.*
  if (code === "SUDO_REQUIRED") return generique;

  // On DÉLÈGUE aux familles déjà traduites plutôt que de les réécrire : deux
  // messages pour un même refus, ce sont deux endroits où se tromper.
  if (estUnCodeDeMotDePasse(code)) return passwordCodeMessage(fr, code as PasswordRuleCode);
  if (code === OTP_SEND_FAILED) return otpSendFailedMessage(fr);
  if ((CODES_DE_SAISIE_OTP as readonly string[]).includes(code)) {
    return otpCodeMessage(fr, { type: "otp", code: code as OtpErrorCode });
  }
  if (code === "EMAIL_ALREADY_USED") return registerCodeMessage(fr, "EMAIL_ALREADY_USED");

  for (const dictionnaire of DICTIONNAIRES) {
    const phrase = dictionnaire[code];
    if (phrase !== undefined) return phrase(fr);
  }
  return generique;
}
