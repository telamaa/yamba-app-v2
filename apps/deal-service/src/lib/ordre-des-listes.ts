/**
 * ordre-des-listes.ts — L'ORDRE DES LISTES DE RÉSERVATIONS (D236).
 * ===================================================================
 * **Ce qui a été mesuré le 06/12, sur la base de recette.** Un Expéditeur à six
 * réservations voyait, de haut en bas, les dates `20/11, 21/11, 16/11, 20/11,
 * 26/11, 29/11`. Son écran annonce « il y a N jours » ; sa liste n'était pas
 * dans cet ordre.
 *
 * ── LA CAUSE : DEUX CLÉS POUR LE MÊME OBJET ─────────────────────────────────
 *   · `GET /me/bookings`      (Mes envois, Expéditeur) → `createdAt`
 *   · `GET /trips/:id/deals`  (demandes d'un trajet)   → `createdAt`
 *   · `GET /me/deals`         (Mes demandes, Voyageur) → `requestedAt`
 *
 * Et c'est `requestedAt` que les deux fronts AFFICHENT (`toMilestones`, puis
 * `ShipmentRow` : « il y a 3 heures »). Les deux dates sont presque toujours
 * voisines à la création… **presque** : mesuré, **23 réservations sur 27** ont
 * plus d'une minute d'écart entre les deux. Et sur un jeu d'essai, où tout est
 * créé d'un bloc, `createdAt` est identique à la seconde sur toute la liste :
 * l'ordre rendu est alors **l'ordre d'insertion Mongo**, c'est-à-dire aucun.
 *
 * *Un tri classe la valeur qu'il AFFICHE* (RG-TRI-01, D235). Deux listes du
 * même objet servies par deux clés différentes se contredisent à l'écran :
 * l'Expéditeur et le Voyageur ne voyaient pas le même ordre pour les mêmes
 * réservations.
 *
 * ── ET AUCUNE DES TROIS N'AVAIT DE DÉPARTAGE ────────────────────────────────
 * À valeur égale, MongoDB ne promet aucun ordre. Deux rafraîchissements
 * pouvaient donc rendre deux ordres — le symptôme le plus déroutant possible,
 * parce qu'il ne se reproduit pas à la demande.
 *
 * *Un tri sans départage n'est pas un tri instable, c'est un tri absent une
 * fois sur deux.*
 *
 * ── POURQUOI UNE CONSTANTE ET NON TROIS LITTÉRAUX ───────────────────────────
 * Les trois listes avaient chacune le leur, et c'est exactement ainsi qu'elles
 * ont divergé. *Une source de vérité que l'on n'importe pas est un
 * commentaire* (D110) : celle-ci est importée par les trois, et une fiche
 * balaie le contrôleur pour qu'une quatrième liste ne réécrive pas la sienne.
 */

/** La clé de tri des listes de réservations : celle que l'écran affiche. */
export const CLE_DES_RESERVATIONS = "requestedAt" as const;

/** Le départage : l'identifiant, pour que deux lectures rendent le même ordre. */
export const DEPARTAGE_DES_RESERVATIONS = "id" as const;

/**
 * L'ordre des trois listes de réservations servies à un membre.
 *
 * `desc` sur les deux : la plus récente d'abord — on suit le dernier colis
 * parti, on ne planifie rien. Le départage suit le MÊME sens que la clé, sinon
 * deux réservations du même instant s'inverseraient entre deux pages d'une
 * future pagination.
 */
export const ORDRE_DES_RESERVATIONS: { requestedAt?: "desc"; id?: "desc" }[] = [
  { [CLE_DES_RESERVATIONS]: "desc" },
  { [DEPARTAGE_DES_RESERVATIONS]: "desc" },
];
