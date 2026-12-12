/**
 * plancher-de-lisibilite.spec.ts — la plus petite taille du site (R33.8, D298)
 * ============================================================================
 * Frontière A224 : aucun rendu. On lit les sources, et le DOM a été mesuré à
 * part (Chrome, 390 et 1440 px) — *deux points de mesure pour deux questions*
 * (D296) : le DOM dit ce que le visiteur subit, le code dit ce qu'on peut
 * garder.
 *
 * ── LES TROIS CHOSES TENUES ICI ─────────────────────────────────────────────
 *   ① la **règle** : un plancher à 12 px, un plancher des pastilles à 10 ;
 *   ② le **chrome partagé** est AU plancher — il est sur toutes les pages ;
 *   ③ les **381 littéraux restants** sont comptés **fichier par fichier**, avec
 *      une règle ASYMÉTRIQUE : aucun fichier ne peut en gagner, aucun fichier
 *      nouveau ne peut apparaître. *Une carte qui ne peut que décroître
 *      rembourse ; une liste plate se contente de constater.*
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";

import {
  CLASSE_DU_PLANCHER,
  estUnePastille,
  litterauxSousLePlancher,
  PLANCHER_DES_PASTILLES_PX,
  PLANCHER_DE_TEXTE_PX,
  tailleInterdite,
  tailleInterditeMemePourUnePastille,
  taillesSousLePlancher,
} from "@/lib/texte/plancher-de-lisibilite";

const SRC = resolve(__dirname, "../..");
const lire = (relatif: string) => readFileSync(join(SRC, relatif), "utf-8");

/** Tous les fichiers de produit de `src/`, fiches exclues. */
function sources(): string[] {
  const trouves: string[] = [];
  (function descendre(dossier: string) {
    for (const entree of readdirSync(dossier, { withFileTypes: true })) {
      const chemin = join(dossier, entree.name);
      if (entree.isDirectory()) {
        descendre(chemin);
        continue;
      }
      if (!/\.tsx?$/.test(entree.name) || /\.spec\./.test(entree.name)) continue;
      trouves.push(chemin.slice(SRC.length + 1));
    }
  })(SRC);
  return trouves.sort();
}

/* ══ ① LA RÈGLE ═══════════════════════════════════════════════════════════ */

describe("le plancher, et le plancher des pastilles", () => {
  it("12 px pour un texte à lire, et c’est `text-xs`", () => {
    expect(PLANCHER_DE_TEXTE_PX).toBe(12);
    expect(CLASSE_DU_PLANCHER).toBe("text-xs");
    expect(tailleInterdite(12)).toBe(false);
    expect(tailleInterdite(11.5)).toBe(true);
    expect(tailleInterdite(8)).toBe(true);
  });

  /**
   * *Une exception au plancher n'est pas une dispense de lisibilité* : une
   * pastille peut descendre sous 12 px, jamais sous 10.
   */
  it("10 px pour ce qui ne porte pas de phrase, et jamais moins", () => {
    expect(PLANCHER_DES_PASTILLES_PX).toBe(10);
    expect(tailleInterditeMemePourUnePastille(10)).toBe(false);
    expect(tailleInterditeMemePourUnePastille(9)).toBe(true);
    expect(tailleInterditeMemePourUnePastille(8)).toBe(true);
    // Et le plancher des pastilles reste SOUS celui des textes, sinon il ne
    // serait pas une exception mais une seconde règle.
    expect(PLANCHER_DES_PASTILLES_PX).toBeLessThan(PLANCHER_DE_TEXTE_PX);
  });

  it("la lecture des tailles est PARTAGÉE, pas recopiée", () => {
    // *Deux balayages d'une même règle finissent par compter deux choses
    // différentes* — d'où `taillesSousLePlancher`, employée par cette fiche ET
    // par les lots à venir.
    expect(taillesSousLePlancher('class="text-[9px] text-[12px] text-[11.5px]"')).toEqual([9, 11.5]);
    expect(taillesSousLePlancher("rien du tout")).toEqual([]);
  });

  /**
   * **LE DOMICILE EST NEUTRE, et l'ancien le RÉ-EXPORTE.** La règle vivait dans
   * le module de l'accueil et ne gardait que son dossier — *une source de vérité
   * que l'on n'importe pas est un commentaire* (D110).
   */
  it("le module de l’accueil ré-exporte le plancher au lieu de le redéfinir", () => {
    const accueil = lire("lib/accueil/regles-de-l-accueil.ts");
    expect(accueil).toContain('export { PLANCHER_DE_TEXTE_PX, tailleInterdite } from "@/lib/texte/plancher-de-lisibilite"');
    expect(accueil).not.toMatch(/export const PLANCHER_DE_TEXTE_PX\s*=/);
  });
});

/* ══ ② LE CHROME PARTAGÉ EST AU PLANCHER ══════════════════════════════════ */

describe("le chrome partagé est AU plancher — il est sur toutes les pages", () => {
  const CHROME = [
    "components/layout/Footer.tsx",
    "components/layout/header/HeaderLocaleSwitcher.tsx",
    "components/layout/header/HeaderMessageBubble.tsx",
    "components/layout/header/HeaderMobileBottomSheet.tsx",
    "components/layout/header/HeaderNotificationBell.tsx",
    "components/layout/header/HeaderUserAvatar.tsx",
    "components/layout/header/HeaderUserMenuContent.tsx",
    "components/search/MobileSearchExperience.tsx",
    "components/search/MobileSmartDatePicker.tsx",
    "components/ui/SmartDatePicker.tsx",
  ];

  it.each(CHROME)("%s ne descend plus sous le plancher", (fichier) => {
    expect(taillesSousLePlancher(lire(fichier))).toEqual([]);
  });

  it("le balayage a VU les dix", () => {
    // *Toute fiche qui compte doit prouver qu'elle a compté* (A224 lot 5).
    expect(CHROME).toHaveLength(10);
    for (const f of CHROME) expect(sources()).toContain(f);
  });

  /**
   * **LA SEULE EXCEPTION DU CHROME, ET ELLE EST NOMMÉE** : la pastille « BETA »
   * du logo. Elle ne porte pas de phrase, donc le plancher ne la régit pas —
   * mais elle était à **8 px** sur téléphone, et elle est passée à 10.
   */
  it("« BETA » est la seule exception, et elle est au plancher des pastilles", () => {
    const logo = lire("components/layout/header/HeaderLogo.tsx");
    expect(logo).toContain('const betaSize = "text-[10px]"');
    expect(logo).not.toContain("text-[8px]");
    // Une seule taille sous le plancher dans tout le chrome, et c'est celle-là.
    expect(taillesSousLePlancher(logo)).toEqual([10]);
    // Et plus de taille qui DÉPENDE du format : elle était à 8 sur téléphone.
    expect(logo).not.toMatch(/betaSize = mobile \?/);
  });
});

/* ══ ③ LA DETTE, COMPTÉE FICHIER PAR FICHIER ══════════════════════════════ */

/**
 * **CE QUE LE SITE PORTE ENCORE, AU 12/12/2026 — et la règle est ASYMÉTRIQUE.**
 *
 * Mesuré : **381 littéraux `text-[Npx]` sous 12 px dans 138 fichiers** (513 dans
 * 170 avant R33.8, 490 après le chrome, 461 après la recherche, 381 après
 * la fiche de trajet et les petites surfaces — *elle ne fait que décroître*). On ne les convertit pas ici : 160 fichiers,
 * aucun rendu possible dans ce harnais, une recette manuelle — *une conversion
 * de 490 littéraux qu'aucun contrôle ne peut voir à l'écran serait un pari, pas
 * un lot.*
 *
 * La carte autorise donc la **décroissance** et rien d'autre :
 *   · un fichier qui en gagne un → ROUGE ;
 *   · un fichier NOUVEAU → ROUGE ;
 *   · un fichier qui en perd → la carte est à mettre à jour, et la fiche le dit.
 *
 * **Trois surfaces sont faites** : le chrome partagé (R33.8), la page de recherche
 * (R37) et la **fiche publique d'un trajet** plus onze petites surfaces (R38).
 * Mesuré dans Chrome : la fiche de trajet passe de **21 à 1** texte sous 12 px à
 * 390 px, et ce qui reste est la pastille « BETA » nommée.
 *
 * **CE QUI RESTE EST CONCENTRÉ** : les deux tunnels d'un deal — `carrier/deal`
 * (101 littéraux, 42 fichiers) et `booking/booking-tracker` (95, 36) — font
 * **42 %** de la dette d'origine. Ils demandent une session connectée et un deal
 * vivant dans chaque état pour être mesurés à l'écran : dette **R38.3**.
 */
const DETTE_PAR_FICHIER: Readonly<Record<string, number>> = {
  "components/auth/shared/PasswordStrengthIndicator.tsx": 1,
  "components/booking/BookingBottomSheet.tsx": 7,
  "components/booking/BookingFormUi.tsx": 7,
  "components/booking/BookingHeader.tsx": 1,
  "components/booking/BookingStepperMobile.tsx": 2,
  "components/booking/BookingSummarySidebar.tsx": 6,
  "components/booking/booking-tracker/shared/BookingTrackingLinkCard.tsx": 2,
  "components/booking/booking-tracker/views/accepted/BookingAcceptedBanner.tsx": 1,
  "components/booking/booking-tracker/views/accepted/BookingAcceptedHeader.tsx": 1,
  "components/booking/booking-tracker/views/accepted/BookingAcceptedRecap.tsx": 4,
  "components/booking/booking-tracker/views/accepted/BookingCarrierCard.tsx": 3,
  "components/booking/booking-tracker/views/accepted/BookingDeliveryCodeCard.tsx": 2,
  "components/booking/booking-tracker/views/accepted/BookingParcelChecklist.tsx": 1,
  "components/booking/booking-tracker/views/accepted/BookingPaymentBlock.tsx": 2,
  "components/booking/booking-tracker/views/accepted/BookingTripSidebar.tsx": 1,
  "components/booking/booking-tracker/views/completed/CompletedCards.tsx": 3,
  "components/booking/booking-tracker/views/delivered/BookingDeliveredMobile.tsx": 1,
  "components/booking/booking-tracker/views/delivered/ConfirmAllGoodCard.tsx": 3,
  "components/booking/booking-tracker/views/delivered/DeliveredSideCards.tsx": 4,
  "components/booking/booking-tracker/views/delivered/DeliveryRecapCard.tsx": 10,
  "components/booking/booking-tracker/views/delivered/PayoutCountdownCard.tsx": 4,
  "components/booking/booking-tracker/views/disputed/DisputedCards.tsx": 8,
  "components/booking/booking-tracker/views/in-transit/BookingInTransitDesktop.tsx": 1,
  "components/booking/booking-tracker/views/in-transit/BookingInTransitMobile.tsx": 1,
  "components/booking/booking-tracker/views/in-transit/SenderCodeCard.tsx": 2,
  "components/booking/booking-tracker/views/in-transit/SenderCommunicationCards.tsx": 2,
  "components/booking/booking-tracker/views/in-transit/SenderTrackingBanner.tsx": 2,
  "components/booking/booking-tracker/views/in-transit/SenderTrackingSideCards.tsx": 5,
  "components/booking/booking-tracker/views/in-transit/SenderTrackingTimeline.tsx": 3,
  "components/booking/booking-tracker/views/picked-up/BookingCodeCard.tsx": 3,
  "components/booking/booking-tracker/views/picked-up/BookingPickedUpBanner.tsx": 1,
  "components/booking/booking-tracker/views/picked-up/BookingPickupPhotos.tsx": 1,
  "components/booking/booking-tracker/views/picked-up/BookingShareCode.tsx": 3,
  "components/booking/booking-tracker/views/picked-up/BookingTrackingSidebar.tsx": 1,
  "components/booking/booking-tracker/views/report/BookingReportDesktop.tsx": 5,
  "components/booking/booking-tracker/views/report/BookingReportMobile.tsx": 1,
  "components/booking/booking-tracker/views/report/ReportBlock.tsx": 3,
  "components/booking/booking-tracker/views/report/ReportDescriptionBlock.tsx": 2,
  "components/booking/booking-tracker/views/report/ReportFormBlocks.tsx": 2,
  "components/booking/booking-tracker/views/report/ReportInfoBlocks.tsx": 2,
  "components/booking/booking-tracker/views/report/ReportPhotosBlock.tsx": 4,
  "components/booking/booking-tracker/views/report/ReportSuccess.tsx": 1,
  "components/booking/steps/StepParcel.tsx": 2,
  "components/carrier/deal/shared/DealLocationsBlock.tsx": 4,
  "components/carrier/deal/shared/DealParcelDetails.tsx": 4,
  "components/carrier/deal/shared/DealParcelPhotos.tsx": 3,
  "components/carrier/deal/shared/DealShipperCard.tsx": 3,
  "components/carrier/deal/shared/DealStepper.tsx": 5,
  "components/carrier/deal/views/accepted/DealAcceptedBanner.tsx": 1,
  "components/carrier/deal/views/accepted/DealAcceptedHeader.tsx": 1,
  "components/carrier/deal/views/accepted/DealAcceptedRecap.tsx": 4,
  "components/carrier/deal/views/accepted/DealPaymentBlock.tsx": 2,
  "components/carrier/deal/views/accepted/DealTripSidebar.tsx": 1,
  "components/carrier/deal/views/deliver/DealDeliverDesktop.tsx": 4,
  "components/carrier/deal/views/deliver/DealDeliverMobile.tsx": 2,
  "components/carrier/deal/views/deliver/DeliverInfoBox.tsx": 1,
  "components/carrier/deal/views/deliver/DeliverOtpInput.tsx": 2,
  "components/carrier/deal/views/deliver/DeliverPhotosBlock.tsx": 4,
  "components/carrier/deal/views/pickup/DealPickupCta.tsx": 1,
  "components/carrier/deal/views/pickup/PickupBlock.tsx": 1,
  "components/carrier/deal/views/pickup/PickupConfirmCard.tsx": 1,
  "components/carrier/deal/views/pickup/PickupContactCard.tsx": 2,
  "components/carrier/deal/views/pickup/PickupDeclaredCard.tsx": 4,
  "components/carrier/deal/views/pickup/PickupFooter.tsx": 2,
  "components/carrier/deal/views/pickup/PickupHeader.tsx": 1,
  "components/carrier/deal/views/pickup/PickupNotes.tsx": 2,
  "components/carrier/deal/views/pickup/PickupPhotosGrid.tsx": 4,
  "components/carrier/deal/views/pickup/PickupRefuseDialog.tsx": 2,
  "components/carrier/deal/views/pickup/PickupWarningBanner.tsx": 1,
  "components/carrier/deal/views/request/DealAcceptTip.tsx": 1,
  "components/carrier/deal/views/request/DealActionsFooter.tsx": 1,
  "components/carrier/deal/views/request/DealCarrierCharter.tsx": 2,
  "components/carrier/deal/views/request/DealCoverageCard.tsx": 2,
  "components/carrier/deal/views/request/DealDeclineModal.tsx": 2,
  "components/carrier/deal/views/request/DealDeclineSheet.tsx": 2,
  "components/carrier/deal/views/request/DealEarningsBreakdown.tsx": 4,
  "components/carrier/deal/views/request/DealEarningsHero.tsx": 2,
  "components/carrier/deal/views/request/DealRequestHeader.tsx": 1,
  "components/carrier/deal/views/settled/DealSettledView.tsx": 5,
  "components/carrier/deal/views/settled/DisputeStatementCard.tsx": 4,
  "components/carrier/deal/views/tracking/DealTrackingMobile.tsx": 1,
  "components/carrier/deal/views/tracking/TrackingBanner.tsx": 2,
  "components/carrier/deal/views/tracking/TrackingRecipientCard.tsx": 1,
  "components/carrier/deal/views/tracking/TrackingSidebarCards.tsx": 5,
  "components/carrier/deal/views/tracking/TrackingTimeline.tsx": 4,
  "components/dashboard/DashboardUI.tsx": 3,
  "components/dashboard/desktop/DashboardSidebar.tsx": 2,
  "components/dashboard/finances/FinancesPreview.tsx": 1,
  "components/dashboard/home/HomeClient.tsx": 3,
  "components/dashboard/home/HomeQuickLinks.tsx": 1,
  "components/dashboard/messages/ConversationThread.tsx": 5,
  "components/dashboard/messages/ConversationsList.tsx": 3,
  "components/dashboard/messages/MeetupPanel.tsx": 3,
  "components/dashboard/messages/MessagesPreview.tsx": 3,
  "components/dashboard/mobile/DashboardMobileNav.tsx": 2,
  "components/dashboard/notifications/NotificationsPreview.tsx": 1,
  "components/dashboard/sections/MyDeals.tsx": 2,
  "components/dashboard/sections/Profile.tsx": 5,
  "components/dashboard/sections/SettingsSection.tsx": 1,
  "components/dashboard/shipments/CancelShipmentModal.tsx": 3,
  "components/dashboard/shipments/ShipmentRow.tsx": 2,
  "components/dashboard/shipments/ShipmentsClient.tsx": 2,
  "components/dashboard/trips/TripActionRow.tsx": 1,
  "components/dashboard/trips/TripCard.tsx": 3,
  "components/dashboard/trips/TripDealRow.tsx": 3,
  "components/dashboard/trips/TripDealsSection.tsx": 1,
  "components/dashboard/trips/TripsClient.tsx": 2,
  "components/favorites/FavoriteTripsList.tsx": 1,
  "components/following/FollowedTripperCard.tsx": 1,
  "components/layout/header/HeaderLogo.tsx": 1,
  "components/rating/RatingBlocks.tsx": 6,
  "components/rating/RatingComment.tsx": 6,
  "components/rating/RatingCriteria.tsx": 4,
  "components/rating/RatingMobile.tsx": 1,
  "components/rating/RatingStatusCard.tsx": 1,
  "components/saved-routes/CreateSavedRouteModal.tsx": 1,
  "components/saved-routes/SavedRouteCard.tsx": 3,
  "components/search/TransportModeTabs.tsx": 1,
  "components/search/TripResultCard.tsx": 9,
  "components/search/TripResultCardMobile.tsx": 5,
  "components/shared/StatusStepper.tsx": 3,
  "components/trips/create/AdresseDuLieu.tsx": 3,
  "components/trips/create/CreateTripMobile.tsx": 1,
  "components/trips/create/DocumentUpload.tsx": 5,
  "components/trips/create/LocationCard.tsx": 6,
  "components/trips/create/LocationsSection.tsx": 3,
  "components/trips/create/TripDocumentsManager.tsx": 5,
  "components/trips/create/TripFormUi.tsx": 4,
  "components/trips/create/TripPricingUi.tsx": 7,
  "components/trips/create/TripPublicPreview.tsx": 8,
  "components/trips/create/steps/StepConditions.tsx": 1,
  "components/trips/create/steps/StepReview.tsx": 6,
  "components/trips/detail/ItineraryCard.tsx": 4,
  "components/trips/detail/TripDetailView.tsx": 3,
  "components/users/profile/FollowSidebar.tsx": 1,
  "components/users/profile/ShipperBlock.tsx": 2,
  "components/users/profile/TripperBlock.tsx": 2,
  "components/users/profile/UserHero.tsx": 3,
} as const;

/** Les deux totaux du 12/12/2026 — *un chiffre porte sa date, ou il ment* (D225). */
const TOTAL_AU_12_12 = 381;
const NOMBRE_DE_FICHIERS_AU_12_12 = 138;

describe("la dette des petits textes ne peut que décroître", () => {
  function mesuree(): Record<string, number> {
    const carte: Record<string, number> = {};
    for (const fichier of sources()) {
      const n = taillesSousLePlancher(lire(fichier)).length;
      if (n > 0) carte[fichier] = n;
    }
    return carte;
  }

  it("aucun fichier NOUVEAU ne porte de texte sous le plancher", () => {
    const nouveaux = Object.keys(mesuree()).filter((f) => !(f in DETTE_PAR_FICHIER));
    expect(nouveaux).toEqual([]);
  });

  it("aucun fichier n’en GAGNE", () => {
    const aggraves = Object.entries(mesuree())
      .filter(([f, n]) => f in DETTE_PAR_FICHIER && n > DETTE_PAR_FICHIER[f])
      .map(([f, n]) => `${f} : ${DETTE_PAR_FICHIER[f]} → ${n}`);
    expect(aggraves).toEqual([]);
  });

  /**
   * **ET LA CARTE NE SURVIT PAS À SON OBJET** : un fichier qui a tout corrigé
   * doit SORTIR de la carte, sinon elle promet une dette qui n'existe plus.
   * *Une exception qui survit à son objet devient un mensonge silencieux*
   * (A224 lot 5, R35, D297).
   */
  it("aucun fichier de la carte n’est déjà réglé", () => {
    const carte = mesuree();
    const regles = Object.keys(DETTE_PAR_FICHIER).filter((f) => !(f in carte));
    expect(regles).toEqual([]);
  });

  /**
   * **R37 / D299 — LA RECHERCHE EST AU PLANCHER, ET SES PASTILLES SONT NOMMÉES.**
   *
   * Les cinq fichiers de la recherche portaient **44** littéraux sous 12 px ;
   * il en reste **14**, et ce sont des pastilles (fond, géométrie fixe ou classe
   * conditionnelle) ou l'indice de débordement. *La nature d'un texte se lit
   * dans sa forme CSS* — le critère est mécanique, donc rejouable par un
   * relecteur.
   */
  it("la recherche ne garde que des pastilles", () => {
    const RESTANT: Readonly<Record<string, number>> = {
      "components/search/TripResultCard.tsx": 9,
      "components/search/TripResultCardMobile.tsx": 5,
      "components/search/TransportModeTabs.tsx": 1,
    };
    const mesure = mesuree();
    const recherche = Object.fromEntries(
      Object.entries(mesure).filter(([f]) => f.startsWith("components/search/"))
    );
    expect(recherche).toEqual(RESTANT);
    // Et chacun de ces restants porte la forme d'une puce, ou est l'indice de
    // débordement nommé par D299 1C.
    // R38 / D301 — le critère est IMPORTÉ, plus recopié ici : *deux copies d'un
    // critère finissent par classer deux choses différentes.*
    for (const fichier of Object.keys(RESTANT)) {
      for (const { px, classes } of litterauxSousLePlancher(lire(fichier))) {
        const puce =
          estUnePastille(classes) ||
          classes.includes("px-1 text-[10px] font-semibold"); // l'indice « +2 », D299 1C
        expect({ fichier, classes: classes.slice(0, 70), puce }).toEqual({
          fichier,
          classes: classes.slice(0, 70),
          puce: true,
        });
        expect(px).toBeGreaterThanOrEqual(PLANCHER_DES_PASTILLES_PX);
      }
    }
  });

  /**
   * **R38 / D301 — LES SURFACES FAITES SONT NOMMÉES, et elles ne reviennent pas.**
   *
   * Une carte qui ne dit pas ce qui en est SORTI ne prouve pas qu'on en est
   * sorti (D297). Ces onze surfaces sont à zéro ; si l'une en regagne un, c'est
   * la fiche « aucun fichier nouveau » qui le dira — et celle-ci dit lesquelles
   * étaient censées être propres.
   */
  it("les surfaces faites ne gardent que des PUCES, jamais un texte à lire", () => {
    const FAITES = [
      "components/trips/detail",
      "components/trips/list",
      "components/home",
      "components/users/profile",
      "components/auth/forms",
      "components/auth/shared",
      "components/saved-routes",
      "components/following",
      "components/shared",
      "components/favorites",
      "components/layout",
    ];
    // Ce qui RESTE dans ces surfaces doit être une puce, et au-dessus de SON
    // plancher. Le critère est importé, pas recopié (D301).
    const fautifs: string[] = [];
    for (const fichier of sources()) {
      if (!FAITES.some((surface) => fichier.startsWith(`${surface}/`))) continue;
      for (const { px, classes } of litterauxSousLePlancher(lire(fichier))) {
        const puce = estUnePastille(classes) || fichier.endsWith("HeaderLogo.tsx");
        if (!puce || px < PLANCHER_DES_PASTILLES_PX) {
          fautifs.push(`${fichier} · ${px}px · ${classes.slice(0, 60)}`);
        }
      }
    }
    expect(fautifs).toEqual([]);
    expect(FAITES).toHaveLength(11);
    // *Toute fiche qui compte doit prouver qu'elle a compté* : ces surfaces
    // portent bien des puces, sinon la boucle ci-dessus ne verrait rien.
    const vues = sources()
      .filter((f) => FAITES.some((s2) => f.startsWith(`${s2}/`)))
      .flatMap((f) => litterauxSousLePlancher(lire(f)));
    expect(vues.length).toBeGreaterThan(20);
  });

  /**
   * **ET CE QUI RESTE EST CONCENTRÉ DANS LES DEUX TUNNELS** — la dette R38.3.
   * *Une dette dont on connaît la forme se planifie ; une dette en vrac se
   * reporte.*
   */
  it("les deux tunnels portent toujours leur part, et elle est chiffrée", () => {
    const mesure = mesuree();
    const part = (surface: string) =>
      Object.entries(mesure)
        .filter(([f]) => f.startsWith(`${surface}/`))
        .reduce((total, [, n]) => total + n, 0);
    expect(part("components/carrier/deal")).toBe(101);
    expect(part("components/booking/booking-tracker")).toBe(95);
    // Soit 196 des 381 restants : on sait où aller, et c'est écrit.
    expect(part("components/carrier/deal") + part("components/booking/booking-tracker")).toBe(196);
  });

  it("le balayage a VU la dette, et elle ne grossit pas", () => {
    const total = Object.values(mesuree()).reduce((a, b) => a + b, 0);
    const attendu = Object.values(DETTE_PAR_FICHIER).reduce((a, b) => a + b, 0);
    expect(attendu).toBe(TOTAL_AU_12_12);
    expect(total).toBeLessThanOrEqual(attendu);
    expect(Object.keys(DETTE_PAR_FICHIER).length).toBe(NOMBRE_DE_FICHIERS_AU_12_12);
  });
});
