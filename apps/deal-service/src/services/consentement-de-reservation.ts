/**
 * consentement-de-reservation.ts — la preuve de ce que l'Expéditeur a accepté (R41.6 ③, D343)
 * ============================================================================================
 * Emplacement : apps/deal-service/src/services/consentement-de-reservation.ts
 *
 * **Tout est PUR ici** : aucune base, aucun Stripe. Le service d'écriture appelle
 * ces deux fonctions et insère le résultat dans la transaction qui crée le
 * `Booking` — jamais après, jamais « au mieux » (précédent `recordAdminAction`,
 * D54). *Une preuve écrite en best effort est une preuve qu'on découvre absente
 * le jour où elle sert.*
 *
 * ── CE QUE CE MODULE DÉCIDE ────────────────────────────────────────────────
 *   ① **ce qui est refusé** : une version que le serveur ne connaît pas ;
 *   ② **ce qui est écrit** : une ligne par document, avec la version que le
 *      CLIENT a affichée et l'horodatage du SERVEUR.
 *
 * **Pourquoi la version vient du client** (D343 1C) : une app mobile installée
 * peut avoir des mois. Un serveur qui écrirait la version qu'IL connaît
 * signerait un texte que le membre n'a pas vu. *Une preuve de consentement qui
 * nomme un texte que le membre n'a pas vu est pire qu'une absence de preuve :
 * elle est fausse, et elle est signée.*
 *
 * **Pourquoi une version inconnue est refusée** (D343 1D) : `LEGAL_VERSIONS` ne
 * garde **aucun historique** — il y a exactement une version connaissable par
 * document. *On ne valide pas ce qu'on ne conserve pas ; on refuse ce qu'on ne
 * connaît pas, et on le dit.*
 */

import { LEGAL_VERSIONS } from "@packages/legal/versions";
import type { AcceptedCarrierVersions, AcceptedLegalVersions } from "@packages/api-contracts";

/**
 * Les trois documents de la case du tunnel, et **l'ordre dans lequel elle les
 * nomme** : « la Charte Expéditeur, les CGV et le Contrat de transport ».
 *
 * La clé de `LEGAL_VERSIONS` est en `snake_case` parce qu'elle vaut le préfixe
 * du module généré ; le champ du contrat est en `camelCase` parce qu'il traverse
 * une API. La table tient les deux ensemble, **en un seul endroit**.
 */
export const DOCUMENTS_DE_LA_RESERVATION = [
  { champ: "shipperCharter", cleDeVersion: "shipper_charter", type: "SHIPPER_CHARTER" },
  { champ: "salesTerms", cleDeVersion: "sales_terms", type: "SALES_TERMS" },
  { champ: "transportContract", cleDeVersion: "transport_contract", type: "TRANSPORT_CONTRACT" },
] as const satisfies readonly {
  champ: keyof AcceptedLegalVersions;
  cleDeVersion: keyof typeof LEGAL_VERSIONS;
  type: "SHIPPER_CHARTER" | "SALES_TERMS" | "TRANSPORT_CONTRACT";
}[];

/**
 * Les documents que le **Voyageur** accepte en acceptant un Deal (R41.6 ⑥, D344).
 *
 * ⚠️ **DEUX, pas trois, et ce n'est pas une omission.** Le Voyageur accepte sa
 * charte et le contrat de transport, dont il est partie. Les **CGV** régissent
 * la vente du service de mise en relation **à l'Expéditeur** : les lui faire
 * accepter lui ferait signer un contrat auquel il n'est pas partie. Le
 * dictionnaire du bloc d'acceptation portait pourtant un libellé « CGV Yamba »
 * — *une clé morte ne se réveille pas par principe : on se demande d'abord si
 * elle disait vrai.*
 */
export const DOCUMENTS_DE_L_ACCEPTATION = [
  { champ: "carrierCharter", cleDeVersion: "carrier_charter", type: "CARRIER_CHARTER" },
  { champ: "transportContract", cleDeVersion: "transport_contract", type: "TRANSPORT_CONTRACT" },
] as const satisfies readonly {
  champ: keyof AcceptedCarrierVersions;
  cleDeVersion: keyof typeof LEGAL_VERSIONS;
  type: "CARRIER_CHARTER" | "TRANSPORT_CONTRACT";
}[];

/** Les documents dont la version envoyée n'est pas celle en vigueur. */
export function documentsPerimes(accepte: AcceptedLegalVersions): string[] {
  return DOCUMENTS_DE_LA_RESERVATION.filter(
    (d) => accepte[d.champ] !== LEGAL_VERSIONS[d.cleDeVersion]
  ).map((d) => d.champ);
}

/** Idem, pour l'acceptation du Voyageur. */
export function documentsPerimesVoyageur(accepte: AcceptedCarrierVersions): string[] {
  return DOCUMENTS_DE_L_ACCEPTATION.filter(
    (d) => accepte[d.champ] !== LEGAL_VERSIONS[d.cleDeVersion]
  ).map((d) => d.champ);
}

/**
 * Les lignes de consentement à écrire, dans la transaction de la réservation.
 *
 * ⚠️ `bookingId` est **toujours renseigné** ici : sur Mongo, *absent ≠ null*, et
 * un champ absent n'est rattrapé par aucun filtre (piège payé six fois). Les
 * lectures de ces lignes sont des égalités sur une valeur présente.
 *
 * `acceptedAt` vient de l'horloge du **serveur** : c'est la seule date qu'une
 * partie ne puisse pas choisir.
 */
/**
 * Les lignes de consentement du **Voyageur**, à écrire dans la transaction
 * d'acceptation (crochet `within` d'`applyBookingTransition`).
 *
 * Même forme, mêmes garanties, autre liste : c'est le *paramètre* qui change, et
 * non la règle — *deux règles qui se ressemblent et qui divergent coûtent plus
 * qu'une règle paramétrée.*
 */
export function lignesDeConsentementVoyageur(args: {
  userId: string;
  bookingId: string;
  accepte: AcceptedCarrierVersions;
  now: Date;
  ipAddress: string | null;
  userAgent: string | null;
  locale: string | null;
}): {
  userId: string;
  bookingId: string;
  type: "CARRIER_CHARTER" | "TRANSPORT_CONTRACT";
  version: string;
  acceptedAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
  locale: string | null;
}[] {
  return DOCUMENTS_DE_L_ACCEPTATION.map((d) => ({
    userId: args.userId,
    bookingId: args.bookingId,
    type: d.type,
    version: args.accepte[d.champ],
    acceptedAt: args.now,
    ipAddress: args.ipAddress,
    userAgent: args.userAgent,
    locale: args.locale,
  }));
}

export function lignesDeConsentement(args: {
  userId: string;
  bookingId: string;
  accepte: AcceptedLegalVersions;
  now: Date;
  ipAddress: string | null;
  userAgent: string | null;
  locale: string | null;
}): {
  userId: string;
  bookingId: string;
  type: "SHIPPER_CHARTER" | "SALES_TERMS" | "TRANSPORT_CONTRACT";
  version: string;
  acceptedAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
  locale: string | null;
}[] {
  return DOCUMENTS_DE_LA_RESERVATION.map((d) => ({
    userId: args.userId,
    bookingId: args.bookingId,
    type: d.type,
    version: args.accepte[d.champ],
    acceptedAt: args.now,
    ipAddress: args.ipAddress,
    userAgent: args.userAgent,
    locale: args.locale,
  }));
}
