/**
 * messages.ts — les dictionnaires du mobile, par espace de noms.
 * ==============================================================
 * Imports STATIQUES : Metro embarque les deux langues dans le bundle (quelques
 * Ko) — il ne sait pas charger `messages/${locale}/…` à la demande comme le
 * fait next-intl côté serveur. Le contrôle CI (scripts/check-i18n-messages.mjs)
 * lit CE fichier pour associer chaque fichier JSON à son espace de noms :
 * garder une ligne d'import par fichier et une liaison par espace, à
 * l'identique entre `fr` et `en`.
 */
import type { SupportedLocale } from '@packages/api-contracts/locale';

import authEn from '../../messages/en/auth.json';
import adresseEn from '../../messages/en/adresse.json'; // D250
import aideEn from '../../messages/en/aide.json'; // D179 lot 3b
import banqueEn from '../../messages/en/banque.json'; // R43.1 / D333
import bilanEn from '../../messages/en/bilan.json'; // D179 lot 3a
import blocageEn from '../../messages/en/blocage.json'; // D245
import bookingEn from '../../messages/en/booking.json';
import favoritesEn from '../../messages/en/favorites.json';
import myDealsEn from '../../messages/en/myDeals.json';
import publicProfileEn from '../../messages/en/publicProfile.json'; // D141
import messagingEn from '../../messages/en/messaging.json';
import notificationsEn from '../../messages/en/notifications.json';
import parcoursEn from '../../messages/en/parcours.json'; // R43.4 — le journal du colis
import myShipmentsEn from '../../messages/en/myShipments.json';
import deliverEn from '../../messages/en/deliver.json';
import donneesEn from '../../messages/en/donnees.json'; // D279
import interditsEn from '../../messages/en/interdits.json';
import pickupEn from '../../messages/en/pickup.json';
import myTripsEn from '../../messages/en/myTrips.json';
import publishEn from '../../messages/en/publish.json';
import searchEn from '../../messages/en/search.json';
import shipmentEn from '../../messages/en/shipment.json';
import maintenanceEn from '../../messages/en/maintenance.json';
import tabsEn from '../../messages/en/tabs.json';
import tripDetailEn from '../../messages/en/tripDetail.json';
import profilEn from '../../messages/en/profil.json'; // D178 lot 2b
import versementsEn from '../../messages/en/versements.json';
import voyageurEn from '../../messages/en/voyageur.json'; // D274
import welcomeEn from '../../messages/en/welcome.json';
import authFr from '../../messages/fr/auth.json';
import adresseFr from '../../messages/fr/adresse.json'; // D250
import aideFr from '../../messages/fr/aide.json'; // D179 lot 3b
import banqueFr from '../../messages/fr/banque.json'; // R43.1 / D333
import bilanFr from '../../messages/fr/bilan.json'; // D179 lot 3a
import blocageFr from '../../messages/fr/blocage.json'; // D245
import bookingFr from '../../messages/fr/booking.json';
import favoritesFr from '../../messages/fr/favorites.json';
import myDealsFr from '../../messages/fr/myDeals.json';
import publicProfileFr from '../../messages/fr/publicProfile.json'; // D141
import messagingFr from '../../messages/fr/messaging.json';
import notificationsFr from '../../messages/fr/notifications.json';
import parcoursFr from '../../messages/fr/parcours.json'; // R43.4 — le journal du colis
import myShipmentsFr from '../../messages/fr/myShipments.json';
import deliverFr from '../../messages/fr/deliver.json';
import donneesFr from '../../messages/fr/donnees.json'; // D279
import interditsFr from '../../messages/fr/interdits.json';
import pickupFr from '../../messages/fr/pickup.json';
import myTripsFr from '../../messages/fr/myTrips.json';
import publishFr from '../../messages/fr/publish.json';
import searchFr from '../../messages/fr/search.json';
import shipmentFr from '../../messages/fr/shipment.json';
import maintenanceFr from '../../messages/fr/maintenance.json';
import tabsFr from '../../messages/fr/tabs.json';
import tripDetailFr from '../../messages/fr/tripDetail.json';
import profilFr from '../../messages/fr/profil.json'; // D178 lot 2b
import versementsFr from '../../messages/fr/versements.json';
import voyageurFr from '../../messages/fr/voyageur.json'; // D274
import welcomeFr from '../../messages/fr/welcome.json';

export const MESSAGES = {
  fr: {
    auth: authFr,
    aide: aideFr,
    banque: banqueFr,
    bilan: bilanFr,
    adresse: adresseFr,
    blocage: blocageFr,
    booking: bookingFr,
    favorites: favoritesFr,
    myDeals: myDealsFr,
    publicProfile: publicProfileFr,
    messaging: messagingFr,
    notifications: notificationsFr,
    parcours: parcoursFr,
    myShipments: myShipmentsFr,
    deliver: deliverFr,
    interdits: interditsFr,
    pickup: pickupFr,
    myTrips: myTripsFr,
    publish: publishFr,
    search: searchFr,
    shipment: shipmentFr,
    tabs: tabsFr,
    maintenance: maintenanceFr,
    tripDetail: tripDetailFr,
    profil: profilFr,
    versements: versementsFr,
    voyageur: voyageurFr,
    donnees: donneesFr,
    welcome: welcomeFr,
  },
  en: {
    auth: authEn,
    aide: aideEn,
    banque: banqueEn,
    bilan: bilanEn,
    adresse: adresseEn,
    blocage: blocageEn,
    booking: bookingEn,
    favorites: favoritesEn,
    myDeals: myDealsEn,
    publicProfile: publicProfileEn,
    messaging: messagingEn,
    notifications: notificationsEn,
    parcours: parcoursEn,
    myShipments: myShipmentsEn,
    deliver: deliverEn,
    interdits: interditsEn,
    pickup: pickupEn,
    myTrips: myTripsEn,
    publish: publishEn,
    search: searchEn,
    shipment: shipmentEn,
    tabs: tabsEn,
    maintenance: maintenanceEn,
    tripDetail: tripDetailEn,
    profil: profilEn,
    versements: versementsEn,
    voyageur: voyageurEn,
    donnees: donneesEn,
    welcome: welcomeEn,
  },
} satisfies Record<SupportedLocale, Record<string, unknown>>;
