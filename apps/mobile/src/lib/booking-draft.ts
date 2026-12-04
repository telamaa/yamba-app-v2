/**
 * booking-draft.ts — le brouillon de réservation, en mémoire de PROCESSUS.
 * ========================================================================
 * Le parcours de réservation est une PILE de pages poussées (sept étapes,
 * une décision par page). Une page poussée ne retourne pas de valeur à celle
 * qui l'a poussée : chaque étape écrit donc dans un brouillon partagé, et
 * les écrans s'y abonnent par `useSyncExternalStore`. C'est exactement le
 * motif de `search-draft.ts` (recherche) et d'`auth-flow-state.ts` (auth) —
 * un objet de module, un `Set` d'abonnés, zéro contexte React à traîner.
 *
 * Deux propriétés VOULUES :
 *   • le brouillon meurt avec le processus (app tuée = parcours perdu) —
 *     correct pour une réservation non payée, qui n'engage rien ;
 *   • il est lié à UN trajet (`tripId`) : ouvrir la réservation d'un autre
 *     trajet repart d'un brouillon neuf, jamais des miettes du précédent.
 *
 * Rien ici ne calcule ni ne valide : les règles pures vivent dans
 * `booking-rules.ts`, le serveur reste seul juge (RG-MOB-1).
 */
import { enregistrerUnOubli } from '@/lib/nettoyage-de-session';
import { useSyncExternalStore } from 'react';

import type { PublicTrip } from '@/lib/api/trip.api';
import { firstAcceptedFamily } from '@/lib/booking-rules';

/** Les 8 familles de risque (D14) — mêmes clés que l'API. */
export type ParcelFamily =
  | 'DOCUMENTS_PAPERS'
  | 'CLOTHES_TEXTILE'
  | 'FOOD_DRY_SEALED'
  | 'ELECTRONICS_DEVICES'
  | 'COSMETICS_CARE'
  | 'PARTS_TOOLS'
  | 'TOYS_CHILDCARE'
  | 'MISC_ACCESSORIES';

/** PRC-03 — classes de taille visuelles. */
export type SizeClass = 'S' | 'M' | 'L';

/** PRC-04 — ce qu'on envoie : un colis au kilo, ou un bagage entier forfaitaire. */
export type ParcelProduct = 'PARCEL' | 'CHECKED_BAG_23KG' | 'CABIN_BAG_12KG';

/** D22 — niveau de protection. Le mot « assurance » ne s'affiche nulle part (ANO-WEB-33). */
export type ProtectionTier = 'BASIC' | 'EXTENDED_500';

/**
 * Une photo déclarée : l'URI locale tant qu'elle n'est pas téléversée (A45).
 *
 * Le type MIME, le nom et la taille viennent du sélecteur et sont gardés tels
 * quels — `expo-image-picker` ne les garantit pas tous. Les DÉDUIRE plus tard
 * de l'extension marche la plupart du temps ; les mémoriser quand ils existent
 * évite de refuser une photo valable (ou d'en envoyer une trop lourde) au pire
 * moment, juste avant l'autorisation bancaire.
 */
export type BookingPhoto = {
  id: string;
  uri: string;
  context: 'DECLARED_CONTENT' | 'DECLARED_PACKAGED' | 'CUSTOM';
  mimeType: string | null;
  fileName: string | null;
  sizeBytes: number | null;
};

export type BookingRecipient = {
  firstName: string;
  lastName: string;
  phonePrefix: string;
  phoneNational: string;
  /** Facultatif — il ne sert qu'à prévenir le destinataire de l'arrivée du colis. */
  email: string;
};

export type BookingDraft = {
  /** Le trajet auquel ce brouillon appartient — change ⇒ brouillon neuf. */
  tripId: string | null;
  product: ParcelProduct;
  family: ParcelFamily;
  sizeClass: SizeClass;
  /** Saisi, donc TEXTE (« 2,5 ») : la conversion est une règle, pas un état. */
  weightKg: string;
  declaredValueEur: string;
  description: string;
  photos: BookingPhoto[];
  protection: ProtectionTier;
  /** Index dans `trip.pickupLocations` / `trip.deliveryLocations` (le DTO public n'a pas d'id). */
  pickupIndex: number | null;
  deliveryIndex: number | null;
  recipient: BookingRecipient;
  charterAccepted: boolean;
  termsAccepted: boolean;
};

const EMPTY: BookingDraft = {
  tripId: null,
  product: 'PARCEL',
  family: 'CLOTHES_TEXTILE',
  sizeClass: 'S',
  // D33 — sans rien de saisi, on part du colis de RÉFÉRENCE (2 kg) : la barre
  // de prix annonce tout de suite un vrai total, jamais un « 0 € » muet.
  weightKg: '2',
  declaredValueEur: '',
  description: '',
  photos: [],
  protection: 'BASIC',
  pickupIndex: null,
  deliveryIndex: null,
  recipient: { firstName: '', lastName: '', phonePrefix: '+33', phoneNational: '', email: '' },
  charterAccepted: false,
  termsAccepted: false,
};

let draft: BookingDraft = EMPTY;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

/** La MÊME référence tant que rien n'a changé — contrat de `useSyncExternalStore`. */
export function getBookingDraft(): BookingDraft {
  return draft;
}

export function subscribeBookingDraft(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setBookingDraft(patch: Partial<BookingDraft>): void {
  draft = { ...draft, ...patch };
  emit();
}

export function clearBookingDraft(): void {
  draft = EMPTY;
  emit();
}

/**
 * Ouvre (ou rouvre) un brouillon pour CE trajet. Même trajet ⇒ on reprend où
 * on en était (l'Expéditeur est juste revenu en arrière) ; autre trajet ⇒ tout
 * repart à zéro, avec les choix que le trajet impose déjà :
 *   • la première famille ACCEPTÉE par le Voyageur (jamais une refusée) ;
 *   • un seul lieu proposé ⇒ il est choisi d'office (rien à décider).
 */
/**
 * @param offeredProduct le premier produit REELLEMENT proposé par ce trajet.
 *   `EMPTY` part sur `PARCEL`, mais un trajet sans prix au kilo ne le propose
 *   pas — et le sélecteur de produit est masqué quand il n'y a qu'une option.
 *   Le brouillon restait alors sur un produit inexistant, et le devis échouait
 *   en « Prix indisponible » sans que rien ne l'explique. Le produit se dérive
 *   donc du trajet, exactement comme la famille et les lieux.
 */
export function startBookingDraft(trip: PublicTrip, offeredProduct?: ParcelProduct): void {
  if (draft.tripId === trip.id) return;
  draft = {
    ...EMPTY,
    tripId: trip.id,
    product: offeredProduct ?? EMPTY.product,
    family: firstAcceptedFamily(trip),
    pickupIndex: trip.pickupLocations.length === 1 ? 0 : null,
    deliveryIndex: trip.deliveryLocations.length === 1 ? 0 : null,
  };
  emit();
}

export function useBookingDraft(): BookingDraft {
  return useSyncExternalStore(subscribeBookingDraft, getBookingDraft, getBookingDraft);
}

/**
 * P0 — cette mémoire part avec la session : une réservation à demi écrite porte le colis et les ADRESSES de celui qui l'écrivait : reprise par un autre compte, ce ne serait pas une donnée perdue mais une donnée recopiée.
 * L'inscription se fait au CHARGEMENT du module, pas dans un composant : un
 * module jamais importé n'a aucun état à vider, et c'est l'invariant voulu.
 */
enregistrerUnOubli('booking-draft', clearBookingDraft);
