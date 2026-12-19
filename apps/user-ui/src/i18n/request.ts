import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { formats } from "./formats";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  /**
   * ⛔ **LA FRONTIÈRE — R72 ⑥.** C'est le seul endroit du site où une chaîne
   * devient une `Locale`, et il doit le dire au compilateur.
   *
   * La ligne précédente écrivait `!routing.locales.includes(locale as any)` :
   * elle validait **à l'exécution** et jetait le résultat **au typage**, donc
   * `locale` restait `string` et les 33 paramètres de route qui en descendent
   * aussi. *Un `as any` ne contourne pas un type, il efface une preuve.*
   *
   * `hasLocale` est un **garde de type** de next-intl, et le dépôt s'en servait
   * déjà — dans `app/[locale]/layout.tsx`, à un fichier d'ici. *Devant une classe
   * de défaut, la première question n'est pas « comment » mais « où est-ce déjà
   * corrigé ? »* (A224 lot 4).
   */
  const demandee = await requestLocale;
  const locale = hasLocale(routing.locales, demandee) ? demandee : routing.defaultLocale;
  const [
    common,
    home,
    accueilV2, // R33 (D289) — la seconde page d'accueil, à côté de l'ancienne
    auth,
    dashboard,
    carrier,
    search,
    interdits, // D259 — ce qui ne voyage pas, source unique
    tripDetail,
    createTrip, // R72 ③ — les 168 messages de l'assistant de création de trajet
    userProfile,
    savedRoutes,
    following,
    booking,
    carrierDealRequest,
    carrierDealAccepted, // ✨ Phase 2
    bookingTracker, // ✨ Phase 3
    carrierDealPickup, // ✨ pickup
    carrierDealTracking, // ✨ NEW tracking
    carrierDealDeliver, // ✨ NEW deliver
    rating, // ✨ NEW rating
    shipments, // ✨ NEW dashboard Mes envois
    myTrips, // ✨ NEW dashboard Mes trajets
    dashboardHome, // ✨ NEW dashboard home inbox
    notifications, // ✨ NEW dashboard notifications (PR5)
    favorites, // D46 — Mes favoris
    finances, // A83 — Finances (portefeuille + paiements)
    mediation, // C-PR2 (D55) — décision de médiation, version du Voyageur
    messaging, // F-PR2 (D61) — conversation, rendez-vous, numéro
    maintenance, // C-PR8c (D64) — annonce / lecture seule
    consent, // D66 — mesure d'audience
    tracking, // D69 — page destinataire
    errors, // pages d'erreur et page introuvable
    blocage, // D245 — ne plus faire affaire
    marketing, // R55.1 ⑤ (D346) — « Comment ça marche », « À propos », le blog
    banque, // R77.4 — les mots du compte bancaire, PARTAGÉS avec le téléphone
    parcours, // R43.4 — le journal du colis, les MÊMES mots que le téléphone
  ] = await Promise.all([
    import(`../../messages/${locale}/common.json`),
    import(`../../messages/${locale}/home.json`),
    import(`../../messages/${locale}/accueilV2.json`),
    import(`../../messages/${locale}/auth.json`),
    import(`../../messages/${locale}/dashboard.json`),
    import(`../../messages/${locale}/carrier.json`),
    import(`../../messages/${locale}/search.json`),
    import(`../../messages/${locale}/interdits.json`),
    import(`../../messages/${locale}/trip-detail.json`),
    import(`../../messages/${locale}/createTrip.json`),
    import(`../../messages/${locale}/user-profile.json`),
    import(`../../messages/${locale}/savedRoutes.json`),
    import(`../../messages/${locale}/following.json`),
    import(`../../messages/${locale}/booking.json`),
    import(`../../messages/${locale}/carrierDealRequest.json`),
    import(`../../messages/${locale}/carrierDealAccepted.json`), // ✨ Phase 2
    import(`../../messages/${locale}/bookingTracker.json`), // ✨ Phase 3
    import(`../../messages/${locale}/carrierDealPickup.json`), // ✨ pickup
    import(`../../messages/${locale}/carrierDealTracking.json`), // ✨ NEW tracking
    import(`../../messages/${locale}/carrierDealDeliver.json`), // ✨ NEW deliver
    import(`../../messages/${locale}/rating.json`), // ✨ NEW rating
    import(`../../messages/${locale}/shipments.json`), // ✨ NEW dashboard Mes envois
    import(`../../messages/${locale}/myTrips.json`), // ✨ NEW dashboard Mes trajets
    import(`../../messages/${locale}/dashboardHome.json`), // ✨ NEW dashboard home inbox
    import(`../../messages/${locale}/notifications.json`), // ✨ NEW dashboard notifications (PR5)
    import(`../../messages/${locale}/favorites.json`), // D46
    import(`../../messages/${locale}/finances.json`), // A83
    import(`../../messages/${locale}/mediation.json`), // C-PR2
    import(`../../messages/${locale}/messaging.json`), // F-PR2 (D61)
    import(`../../messages/${locale}/maintenance.json`), // C-PR8c (D64)
    import(`../../messages/${locale}/consent.json`), // D66
    import(`../../messages/${locale}/tracking.json`), // D69
    import(`../../messages/${locale}/errors.json`),
    import(`../../messages/${locale}/blocage.json`), // D245
    import(`../../messages/${locale}/marketing.json`), // R55.1 ⑤ (D346)
    import(`../../messages/${locale}/banque.json`), // R77.4
    import(`../../messages/${locale}/parcours.json`), // R43.4
  ]);
  return {
    locale,
    // R72 ⑦ — les formats de date NOMMÉS, pour que le 24 h ne dépende
    // plus de qui se souvient de l'écrire.
    formats,
    messages: {
      common: common.default,
      home: home.default,
      accueilV2: accueilV2.default,
      auth: auth.default,
      dashboard: dashboard.default,
      carrier: carrier.default,
      search: search.default,
      interdits: interdits.default,
      tripDetail: tripDetail.default,
      createTrip: createTrip.default,
      userProfile: userProfile.default,
      savedRoutes: savedRoutes.default,
      following: following.default,
      booking: booking.default,
      carrierDealRequest: carrierDealRequest.default,
      carrierDealAccepted: carrierDealAccepted.default, // ✨ Phase 2
      bookingTracker: bookingTracker.default, // ✨ Phase 3
      carrierDealPickup: carrierDealPickup.default, // ✨ pickup
      carrierDealTracking: carrierDealTracking.default, // ✨ NEW tracking
      carrierDealDeliver: carrierDealDeliver.default, // ✨ NEW deliver
      rating: rating.default, // ✨ NEW rating
      shipments: shipments.default, // ✨ NEW dashboard Mes envois
      myTrips: myTrips.default, // ✨ NEW dashboard Mes trajets
      dashboardHome: dashboardHome.default, // ✨ NEW dashboard home inbox
      notifications: notifications.default, // ✨ NEW dashboard notifications (PR5)
      favorites: favorites.default, // D46
      finances: finances.default, // A83
      mediation: mediation.default, // C-PR2
      messaging: messaging.default, // F-PR2 (D61)
      maintenance: maintenance.default, // C-PR8c (D64)
      consent: consent.default, // D66
      tracking: tracking.default, // D69
      errors: errors.default,
      blocage: blocage.default, // D245 — ne plus faire affaire
      marketing: marketing.default, // R55.1 ⑤ (D346)
      banque: banque.default, // R77.4
      parcours: parcours.default, // R43.4
    },
  };
});
