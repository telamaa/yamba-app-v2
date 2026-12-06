/**
 * place-privacy.rules.ts — LE NOM EST PUBLIC, LA PRÉCISION NE L'EST PAS (D232).
 * ================================================================================
 * **Ce qui a été mesuré, et c'était une fuite.** La fiche publique d'un trajet
 * servait `pickupLocations` et `deliveryLocations` **tels quels**, `details`
 * compris — un champ de texte LIBRE de 120 caractères, dans lequel un Voyageur
 * peut écrire « 12 rue des Lilas, 3e étage ». Cette adresse était lisible par
 * **n'importe quel visiteur, sans compte, avant toute réservation.**
 *
 * ── POURQUOI ON NE RETIRE PAS SIMPLEMENT LE CHAMP ──────────────────────────
 * Retirer `details` du public appauvrirait l'annonce : « Aéroport · exact » ne
 * dit pas QUEL terminal, et c'est précisément ce qu'un Expéditeur a besoin de
 * savoir pour choisir. *Corriger une fuite en supprimant l'information que le
 * produit sert n'est pas une correction, c'est une amputation.*
 *
 * ── LA RÈGLE : DEUX CHAMPS, DEUX PORTÉES ───────────────────────────────────
 *
 * | champ | contenu | qui le voit |
 * |---|---|---|
 * | `label` | le NOM du lieu — « Gare de Lyon », « Terminal 2E » | **tout le monde** |
 * | `details` | la PRÉCISION — « devant le Relay », « porte 3 » | les deux parties, à partir d'`ACCEPTED` |
 *
 * Le Voyageur **veut** que « Gare de Lyon » soit lu : c'est l'intérêt de son
 * annonce. Ce qu'il ne veut pas publier, c'est sa rue. La règle distingue donc
 * **le nom du lieu et son adresse**, au lieu de tout montrer ou tout masquer.
 *
 * ── CE QUI RESTE PUBLIC, ET C'EST VOULU ────────────────────────────────────
 * La NATURE (`kind`), la SOUPLESSE et le RAYON : ils décrivent une **zone**,
 * jamais un point, et c'est exactement ce que le cadrage appelle « une zone
 * approximative ». Sans eux, l'Expéditeur ne pourrait pas savoir si le trajet
 * le concerne.
 *
 * Pur, sans dépendance : une règle de confidentialité qui ne se teste pas est
 * une intention.
 */

/** Un lieu tel que la base le porte. */
export type LieuStocke = {
  kind: string;
  label?: string | null;
  details?: string | null;
  flexibility: string;
  radiusKm?: number | null;
};

/** Un lieu tel que le PUBLIC le reçoit — sans la précision. */
export type LieuPublic = {
  kind: string;
  label: string | null;
  flexibility: string;
  radiusKm: number | null;
};

/**
 * Ce qui part dans une annonce publique.
 *
 * **La forme est TOUJOURS la même** : un `label` absent donne `null`, jamais un
 * champ manquant — *un client n'a pas à gérer deux formes pour le même champ*
 * (règle reprise de `recipient-minimisation.ts`, D-API-DEAL-06).
 *
 * Et c'est une CONSTRUCTION explicite, jamais un `delete` sur une copie : *un
 * DTO à portée restreinte se construit par liste blanche, jamais par
 * soustraction* — une soustraction oublie le champ ajouté demain.
 */
export function lieuPourLePublic(lieu: LieuStocke): LieuPublic {
  return {
    kind: lieu.kind,
    label: lieu.label ?? null,
    flexibility: lieu.flexibility,
    radiusKm: lieu.radiusKm ?? null,
  };
}

/** La liste entière, dans l'ordre — le premier reste le principal (D231). */
export function lieuxPourLePublic(
  lieux: readonly LieuStocke[] | null | undefined
): LieuPublic[] {
  return (lieux ?? []).map(lieuPourLePublic);
}

/**
 * CE QUE CE MODULE NE FAIT PAS.
 *
 * Il ne « nettoie » pas `details` : il ne le recopie simplement pas. Un
 * masquage (« 12 rue… » → « 12 rue… » tronqué) laisserait croire qu'il existe
 * une version publique réduite de la précision, et inviterait à la rallonger.
 * *Ce qui n'est pas public n'est pas abrégé, il est absent.*
 */
