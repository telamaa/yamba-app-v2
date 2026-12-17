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
import type { AcceptedLegalVersions } from "@packages/api-contracts";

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

/** Les documents dont la version envoyée n'est pas celle en vigueur. */
export function documentsPerimes(accepte: AcceptedLegalVersions): string[] {
  return DOCUMENTS_DE_LA_RESERVATION.filter(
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
