/**
 * platform-settings.schema.ts — le CATALOGUE des paramètres de la plateforme (C-PR8a, D62)
 * ======================================================================================
 * Source unique : chaque clé porte sa règle métier, son unité, sa valeur par défaut
 * (= la valeur du code au moment de la gravure), ses bornes dures, sa portée et son
 * texte d'explication. Le même texte sert l'info-bulle de l'admin, la page
 * « Documentation des paramètres », l'OpenAPI et `context/YAMBA-PARAMETRES.md`.
 *
 * Trois classes (D62 2A) :
 *   A — réglable en ligne : c'est ce catalogue (`SETTINGS_CATALOG`).
 *   B — visible mais modifiable par déploiement : `FIXED_PARAMETERS` (invariants de sécurité).
 *   C — absente de la page tant que le code ne la lit pas : `PLANNED_PARAMETERS` (noms seulement).
 *
 * Deux portées (3A) : BUSINESS = SUPER_ADMIN seul · OPERATIONS = OPS ou SUPER_ADMIN.
 * Pur, sans dépendance : consommé par les services, les fronts (via l'API) et le script
 * qui génère la documentation. Aucune valeur monétaire en Float : tout ce qui est en
 * euros est en CENTS entiers.
 */
import { z } from "zod";
import { OUTBOX_MAX_RELAY_ATTEMPTS } from "./cron-catalogue";

export type SettingScope = "BUSINESS" | "OPERATIONS";
export type SettingUnit = "percent" | "cents" | "kg" | "coef" | "hours" | "days" | "months" | "minutes" | "count" | "rating" | "mb";
export type SettingGroup = "pricing" | "protection" | "cancellation" | "rating" | "dispute" | "reputation" | "messaging" | "alerts" | "savedroutes" | "documents" | "privacy" | "retention" | "trust";

export const SETTING_GROUP_LABEL: Record<SettingGroup, string> = {
  pricing: "Prix et commission",
  protection: "Garantie Yamba",
  cancellation: "Annulation",
  rating: "Notation",
  dispute: "Litiges",
  reputation: "Réputation",
  messaging: "Messagerie",
  alerts: "Alertes d'exploitation",
  // D216 — à ne pas confondre avec `alerts`, qui est l'exploitation (D59). Ici
  // ce sont les alertes TRAJET d'un membre, nommées « alerte » par D177.
  savedroutes: "Alertes trajet (membres)",
  documents: "Documents",
  privacy: "Données personnelles",
  retention: "Conservation",
  trust: "Confiance (TrustScore interne)",
};

export type SettingDefinition = {
  key: string;
  group: SettingGroup;
  label: string;
  /** Ce que fait le paramètre, en français, pour l'info-bulle et la documentation. */
  description: string;
  /** Règle métier / décision source (COM-02, D32, ANN-01…). */
  rule: string;
  unit: SettingUnit;
  default: number;
  min: number;
  max: number;
  step: number;
  scope: SettingScope;
  /** Figure dans les CGU : la page prévient qu'il faut mettre le texte à jour. */
  contractual?: boolean;
  /** Services qui lisent la clé (preuve qu'un curseur commande quelque chose). */
  consumers: readonly string[];
  /** Exemple lisible, calculé à la main, pour la documentation. */
  example?: string;
};

const NEW_BOOKINGS = " Ne change rien aux réservations déjà faites : leur prix est figé (COM-04, PRC-08).";

export const SETTINGS_CATALOG = [
  /* ── Prix et commission ── */
  { key: "pricing.commissionPct", group: "pricing", label: "Commission Yamba", description: "Pourcentage prélevé sur le transport, payé par l'Expéditeur ; les frais Stripe sont absorbés dedans." + NEW_BOOKINGS, rule: "D16 · COM-01", unit: "percent", default: 12, min: 5, max: 20, step: 0.5, scope: "BUSINESS", contractual: true, consumers: ["deal-service", "trip-service", "user-ui"], example: "Transport 20 € → commission 2,40 € (12 %)." },
  { key: "pricing.commissionFloorCents", group: "pricing", label: "Plancher de commission", description: "La commission ne descend jamais sous ce montant, même sur un petit colis." + NEW_BOOKINGS, rule: "D16 · COM-02", unit: "cents", default: 300, min: 100, max: 1000, step: 50, scope: "BUSINESS", contractual: true, consumers: ["deal-service", "trip-service", "user-ui"], example: "Transport 8 € → 12 % = 0,96 €, plancher 3 € appliqué." },
  { key: "pricing.billingFloorKg", group: "pricing", label: "Plancher de facturation", description: "Un colis est toujours facturé au moins ce poids. En kilos et non en euros : le plancher suit alors le tarif du Voyageur, donc le corridor." + NEW_BOOKINGS, rule: "D81 · PRC-06", unit: "kg", default: 2.3, min: 0.5, max: 5, step: 0.1, scope: "BUSINESS", contractual: true, consumers: ["deal-service", "trip-service", "user-ui"], example: "2,3 kg à 3,50 €/kg → 8,05 € minimum ; le même plancher à 12 €/kg → 27,60 €." },
  { key: "pricing.sizeMinKgS", group: "pricing", label: "Poids minimum — taille S", description: "Poids facturé minimum d'un petit colis. Vaut 0 par choix : S est le gabarit de référence, il ne paie que le poids et le plancher — sinon les petits objets de valeur seraient surtaxés." + NEW_BOOKINGS, rule: "D81 · PRC-03", unit: "kg", default: 0, min: 0, max: 10, step: 0.5, scope: "BUSINESS", contractual: true, consumers: ["deal-service", "trip-service", "user-ui"] },
  { key: "pricing.sizeMinKgM", group: "pricing", label: "Poids minimum — taille M", description: "Poids facturé minimum d'un colis moyen — la place qu'il prend dans le bagage, pré-calculée pour ne jamais demander de mesures." + NEW_BOOKINGS, rule: "D81 · PRC-03", unit: "kg", default: 3, min: 0, max: 10, step: 0.5, scope: "BUSINESS", contractual: true, consumers: ["deal-service", "trip-service", "user-ui"] },
  { key: "pricing.sizeMinKgL", group: "pricing", label: "Poids minimum — taille L", description: "Poids facturé minimum d'un grand colis. Doit rester ≥ M ≥ S." + NEW_BOOKINGS, rule: "D81 · PRC-03", unit: "kg", default: 6, min: 0, max: 10, step: 0.5, scope: "BUSINESS", contractual: true, consumers: ["deal-service", "trip-service", "user-ui"], example: "Un colis L d'1 kg est facturé 6 kg — et en réserve 6 dans le bagage (CAP-01)." },
  { key: "pricing.referenceKg", group: "pricing", label: "Colis de référence (comparabilité)", description: "Poids du colis de référence qui rend les offres comparables dans la recherche (tri par prix). Les trajets déjà publiés gardent leur valeur jusqu'au script de recalcul.", rule: "D33", unit: "kg", default: 2, min: 1, max: 10, step: 0.5, scope: "BUSINESS", consumers: ["trip-service"], example: "12 €/kg → prix comparable 24 €." },
  /* ── Garantie Yamba ── */
  { key: "protection.extendedPremiumCents", group: "protection", label: "Prime Garantie étendue", description: "Prix payé par l'Expéditeur pour la Garantie étendue, ajouté au total." + NEW_BOOKINGS, rule: "D22 · GAR-06", unit: "cents", default: 600, min: 0, max: 5000, step: 50, scope: "BUSINESS", contractual: true, consumers: ["deal-service", "user-ui"] },
  { key: "protection.extendedCapCents", group: "protection", label: "Plafond Garantie étendue", description: "Valeur maximale couverte par la Garantie étendue. Figure dans les CGU.", rule: "D22 · GAR-03", unit: "cents", default: 50000, min: 10000, max: 200000, step: 1000, scope: "BUSINESS", contractual: true, consumers: ["deal-service", "user-ui"] },
  /* ── Annulation ── */
  { key: "cancellation.fullRefundUntilHours", group: "cancellation", label: "Remboursement intégral jusqu'à", description: "Nombre d'heures avant le départ jusqu'auquel une annulation après acceptation est remboursée à 100 %. En deçà, la retenue s'applique.", rule: "ANN-01 · D21", unit: "hours", default: 48, min: 0, max: 168, step: 1, scope: "BUSINESS", contractual: true, consumers: ["deal-service"], example: "Départ samedi 10 h : intégral jusqu'à jeudi 10 h." },
  { key: "cancellation.lateRetentionPct", group: "cancellation", label: "Retenue d'annulation tardive", description: "Part du total retenue quand l'Expéditeur annule après la fenêtre ; le Voyageur en reçoit sa part nette au prorata.", rule: "ANN-01 · D39 · D50", unit: "percent", default: 50, min: 0, max: 100, step: 5, scope: "BUSINESS", contractual: true, consumers: ["deal-service"], example: "Total 30 € annulé la veille → 15 € rendus." },
  /* ── Notation ── */
  { key: "rating.windowDays", group: "rating", label: "Fenêtre de notation", description: "Jours pendant lesquels les deux parties peuvent se noter après la fin du deal ; les notes se révèlent à la fin de la fenêtre ou quand les deux ont noté.", rule: "D53 · RG-NOTE-01", unit: "days", default: 14, min: 1, max: 60, step: 1, scope: "BUSINESS", contractual: true, consumers: ["deal-service"] },
  /* ── Litiges ── */
  { key: "dispute.verificationWindowDays", group: "dispute", label: "Fenêtre de vérification avant versement", description: "Jours APRÈS LA REMISE pendant lesquels l'Expéditeur peut ouvrir un litige. Le versement du Voyageur attend la fin de cette fenêtre : c'est elle qui rend le séquestre utile. ⚠️ Jamais rétroactif — une réservation déjà remise garde l'échéance figée à sa remise.", rule: "B4 · D323", unit: "days", default: 4, min: 1, max: 30, step: 1, scope: "BUSINESS", consumers: ["deal-service"], example: "Remise le 2 à 14 h avec 4 jours → versement le 6 à 14 h." },
  { key: "dispute.responseDelayHours", group: "dispute", label: "Délai de réponse au litige", description: "Heures laissées au Voyageur pour donner sa version avant que le litige devienne décidable sans elle.", rule: "D55 1A · RG-MED-02", unit: "hours", default: 72, min: 12, max: 336, step: 12, scope: "BUSINESS", consumers: ["deal-service"], example: "Litige ouvert lundi 9 h → décidable jeudi 9 h." },
  /* ── Réputation ── */
  { key: "reputation.carrier.confirmedMinDeals", group: "reputation", label: "Voyageur confirmé : deals minimum", description: "Nombre de deals terminés à partir duquel un Voyageur passe de « nouveau » à « confirmé ».", rule: "D29① · REP-03", unit: "count", default: 3, min: 1, max: 50, step: 1, scope: "BUSINESS", consumers: ["deal-service"] },
  { key: "reputation.carrier.topMinDeals", group: "reputation", label: "Voyageur top : deals minimum", description: "Deals terminés nécessaires au niveau « top » (avec la note et les annulations ci-dessous).", rule: "REP-03", unit: "count", default: 10, min: 1, max: 200, step: 1, scope: "BUSINESS", consumers: ["deal-service"] },
  { key: "reputation.carrier.topMinRating", group: "reputation", label: "Voyageur top : note minimale", description: "Moyenne révélée minimale pour le niveau « top ».", rule: "REP-03", unit: "rating", default: 4.8, min: 3, max: 5, step: 0.1, scope: "BUSINESS", consumers: ["deal-service"] },
  { key: "reputation.carrier.topMaxLateCancellations", group: "reputation", label: "Voyageur top : annulations tolérées", description: "Annulations après acceptation tolérées pour rester « top ».", rule: "REP-03", unit: "count", default: 0, min: 0, max: 10, step: 1, scope: "BUSINESS", consumers: ["deal-service"] },
  { key: "reputation.shipper.confirmedMinDeals", group: "reputation", label: "Expéditeur fiable : deals minimum", description: "Deals terminés à partir desquels un Expéditeur est « confirmé ».", rule: "REP-03", unit: "count", default: 3, min: 1, max: 50, step: 1, scope: "BUSINESS", consumers: ["deal-service"] },
  { key: "reputation.shipper.topMinDeals", group: "reputation", label: "Expéditeur top : deals minimum", description: "Deals terminés nécessaires au niveau « top » côté Expéditeur.", rule: "REP-03", unit: "count", default: 5, min: 1, max: 200, step: 1, scope: "BUSINESS", consumers: ["deal-service"] },
  { key: "reputation.shipper.topMinRating", group: "reputation", label: "Expéditeur top : note minimale", description: "Moyenne révélée minimale pour le niveau « top » côté Expéditeur.", rule: "REP-03", unit: "rating", default: 4.8, min: 3, max: 5, step: 0.1, scope: "BUSINESS", consumers: ["deal-service"] },
  { key: "reputation.shipper.topMaxLateCancellations", group: "reputation", label: "Expéditeur top : annulations tardives tolérées", description: "Annulations tardives tolérées pour rester « top » côté Expéditeur.", rule: "REP-03", unit: "count", default: 0, min: 0, max: 10, step: 1, scope: "BUSINESS", consumers: ["deal-service"] },
  /* ── Messagerie ── */
  { key: "messaging.writeDaysAfterEnd", group: "messaging", label: "Fil ouvert après la fin du deal", description: "Jours pendant lesquels on peut encore écrire dans la conversation après la fin du deal ; ensuite lecture seule.", rule: "D61 2A · RG-FCH-07", unit: "days", default: 14, min: 0, max: 90, step: 1, scope: "BUSINESS", consumers: ["message-service"] },
  { key: "messaging.phoneRevealLeadHours", group: "messaging", label: "Numéro révélé avant le rendez-vous", description: "Heures avant le rendez-vous de remise (à défaut le départ) à partir desquelles le numéro de l'autre partie peut être affiché.", rule: "D61 4A", unit: "hours", default: 2, min: 0, max: 72, step: 1, scope: "BUSINESS", consumers: ["message-service"], example: "Remise à 14 h → numéro disponible dès 12 h." },
  { key: "messaging.directThreadsPerDay", group: "messaging", label: "Nouveaux fils directs par membre", description: "Combien de PREMIERS fils directs un membre peut ouvrir sur 24 h glissantes. Répondre dans un fil existant n'est jamais plafonné. 0 ferme l'ouverture de tout nouveau fil.", rule: "D338 1E ③ · R56.2", unit: "count", default: 10, min: 0, max: 100, step: 1, scope: "BUSINESS", consumers: ["message-service"], example: "10 → le onzième inconnu de la journée reçoit DAILY_LIMIT_REACHED ; la fenêtre glisse, elle ne se remet pas à zéro à minuit." },
  { key: "messaging.retentionDays", group: "messaging", label: "Conservation des conversations", description: "Jours après la fin du deal (ou la dernière activité) au bout desquels la conversation est purgée ; les signalements survivent.", rule: "D61 8A · RG-FCH-22", unit: "days", default: 365, min: 30, max: 1095, step: 1, scope: "OPERATIONS", consumers: ["message-service"] },
  { key: "messaging.reminderDelayMinutes", group: "messaging", label: "Relance email après", description: "Minutes pendant lesquelles un message doit rester non lu avant l'email de relance (le cron passe toutes les 5 min).", rule: "D61 6A · RG-FCH-17", unit: "minutes", default: 15, min: 1, max: 1440, step: 1, scope: "OPERATIONS", consumers: ["message-service"] },
  { key: "messaging.reminderMinIntervalMinutes", group: "messaging", label: "Au plus une relance toutes les", description: "Intervalle minimal entre deux emails de relance pour une même conversation et un même destinataire. Doit rester ≥ le délai de relance.", rule: "D61 6A · RG-FCH-17", unit: "minutes", default: 60, min: 5, max: 1440, step: 5, scope: "OPERATIONS", consumers: ["message-service"] },
  /* ── Alertes d'exploitation ── */
  /**
   * **D216 — LA PROLONGATION ET LE PRÉAVIS DEVIENNENT RÉGLABLES.**
   *
   * Les deux valeurs vivaient en constantes dans `@packages/alertes/cycle-de-vie`
   * (D198). D215 a d'abord rendu les trois surfaces capables de les DIRE ;
   * celles-ci les rendent réglables. *On ne règle pas une valeur qu'un texte
   * écrit encore en dur.*
   *
   * `extensionMonths` est **BUSINESS** : c'est une promesse faite au membre,
   * écrite dans l'e-mail qu'il reçoit. `expiryNoticeDays` est **OPERATIONS** :
   * c'est le moment où l'on prévient, pas ce qu'on promet.
   */
  { key: "savedroutes.extensionMonths", group: "savedroutes", label: "Durée d'une prolongation", description: "Durée ajoutée à une alerte trajet quand son propriétaire la prolonge, à partir du jour de la prolongation. Jamais rétroactif : les alertes déjà prolongées gardent leur échéance.", rule: "D198 · D216", unit: "months", default: 6, min: 1, max: 24, step: 1, scope: "BUSINESS", consumers: ["auth-service", "trip-service"], example: "Prolongée le 5 décembre avec 6 mois → expire le 5 juin." },
  { key: "savedroutes.expiryNoticeDays", group: "savedroutes", label: "Préavis avant expiration", description: "Nombre de jours avant l'échéance auquel l'e-mail « ton alerte expire bientôt » part. Un seul envoi par échéance ; une prolongation rouvre le droit à un nouvel avertissement.", rule: "D198 · D216", unit: "days", default: 7, min: 1, max: 60, step: 1, scope: "OPERATIONS", consumers: ["trip-service"], example: "Échéance le 12 janvier, préavis 7 jours → e-mail le 5 janvier." },
  { key: "alerts.payoutFailedHours", group: "alerts", label: "Deal terminé, versement toujours en échec depuis", description: "Heures APRÈS LA FIN DU DEAL au-delà desquelles un versement encore en échec devient une alerte. La mesure porte sur la fin du deal (l'argent dû au Voyageur est en retard), pas sur la date du premier échec (A198 c).", rule: "D59 3A · A198", unit: "hours", default: 48, min: 1, max: 336, step: 1, scope: "OPERATIONS", consumers: ["deal-service"] },
  { key: "alerts.disputeUndecidedHours", group: "alerts", label: "Litige décidable sans décision depuis", description: "Heures après lesquelles un litige décidable et non décidé devient une alerte.", rule: "D59 3A · A131", unit: "hours", default: 72, min: 1, max: 336, step: 1, scope: "OPERATIONS", consumers: ["deal-service"] },
  { key: "alerts.retentionHeldDays", group: "alerts", label: "Retenue non arbitrée depuis", description: "Jours après lesquels une retenue d'annulation non arbitrée devient une alerte.", rule: "D59 3A", unit: "days", default: 7, min: 1, max: 60, step: 1, scope: "OPERATIONS", consumers: ["deal-service"] },
  { key: "alerts.reversalOpenHours", group: "alerts", label: "Renversement ouvert depuis", description: "Heures après lesquelles un renversement de versement ouvert devient une alerte.", rule: "D59 3A", unit: "hours", default: 48, min: 1, max: 336, step: 1, scope: "OPERATIONS", consumers: ["deal-service"] },
  { key: "alerts.outboxParkedAttempts", group: "alerts", label: "Événement parqué après", description: "Nombre de tentatives de relais à partir duquel un événement de l'outbox est signalé parqué. Le relais abandonne à 10 tentatives (constante de déploiement) : le seuil peut alerter plus tôt, jamais plus tard.", rule: "D59 3A · A176", unit: "count", default: OUTBOX_MAX_RELAY_ATTEMPTS, min: 1, max: OUTBOX_MAX_RELAY_ATTEMPTS, step: 1, scope: "OPERATIONS", consumers: ["deal-service"] },
  { key: "alerts.outboxLagMinutes", group: "alerts", label: "Relais en retard depuis", description: "Minutes de retard du relais d'événements à partir desquelles une alerte est levée.", rule: "D59 3A", unit: "minutes", default: 15, min: 1, max: 1440, step: 1, scope: "OPERATIONS", consumers: ["deal-service", "auth-service"] },
  { key: "alerts.emailsFailedWindowHours", group: "alerts", label: "Emails en échec : fenêtre", description: "Fenêtre glissante (heures) dans laquelle un email en échec déclenche l'alerte.", rule: "D59 3A", unit: "hours", default: 24, min: 1, max: 168, step: 1, scope: "OPERATIONS", consumers: ["deal-service"] },
  { key: "alerts.noTripPublishedDays", group: "alerts", label: "Aucun trajet publié depuis", description: "Jours sans nouvelle publication de trajet avant l'alerte de liquidité.", rule: "D59 3A", unit: "days", default: 7, min: 1, max: 90, step: 1, scope: "OPERATIONS", consumers: ["deal-service"] },
  { key: "alerts.acceptanceRateWindowDays", group: "alerts", label: "Taux d'acceptation : fenêtre", description: "Jours sur lesquels le taux d'acceptation des demandes est calculé.", rule: "D59 3A", unit: "days", default: 7, min: 1, max: 90, step: 1, scope: "OPERATIONS", consumers: ["deal-service"] },
  { key: "alerts.acceptanceRateMinPct", group: "alerts", label: "Taux d'acceptation minimum", description: "En dessous de ce pourcentage sur la fenêtre, alerte.", rule: "D59 3A", unit: "percent", default: 30, min: 0, max: 100, step: 1, scope: "OPERATIONS", consumers: ["deal-service"] },
  { key: "alerts.acceptanceRateMinRequests", group: "alerts", label: "Taux d'acceptation : demandes minimum", description: "Nombre minimal de demandes sur la fenêtre pour que le taux soit significatif.", rule: "D59 3A", unit: "count", default: 5, min: 1, max: 1000, step: 1, scope: "OPERATIONS", consumers: ["deal-service"] },
  /* ── Documents ── */
  { key: "documents.maxDocsPerTrip", group: "documents", label: "Documents par trajet", description: "Nombre maximal de justificatifs (billets…) attachés à un trajet.", rule: "ex-SiteConfig", unit: "count", default: 5, min: 1, max: 20, step: 1, scope: "OPERATIONS", consumers: ["trip-service"] },
  { key: "documents.maxDocSizeMb", group: "documents", label: "Taille maximale d'un document", description: "Taille maximale (Mo) d'un justificatif de trajet, vérifiée côté serveur.", rule: "ex-SiteConfig", unit: "mb", default: 5, min: 1, max: 25, step: 1, scope: "OPERATIONS", consumers: ["trip-service"] },
  /* ── Données personnelles ── */
  // D71 — TrustScore interne : plafonds progressifs d'un compte neuf ou à risque (CNF-06)
  { key: "trust.newAccountDays", group: "trust", label: "Compte neuf pendant", description: "Âge du compte (jours) en dessous duquel un membre sans historique (moins de 3 deals terminés) est « neuf » : ses réservations sont plafonnées et sa vélocité est surveillée.", rule: "D71 · CNF-06 · REP-04", unit: "days", default: 30, min: 7, max: 180, step: 1, scope: "OPERATIONS", consumers: ["deal-service", "auth-service"] },
  { key: "trust.newAccount.maxDeclaredValueCents", group: "trust", label: "Compte neuf : valeur déclarée max par colis", description: "Au-delà, la réservation est refusée (409 NEW_ACCOUNT_CAP) tant que le compte est neuf ou à risque. Le membre lit le plafond dans le message.", rule: "D71 · CNF-06", unit: "cents", default: 30000, min: 5000, max: 500000, step: 1000, scope: "BUSINESS", consumers: ["deal-service"], example: "300 € : un colis de 450 € déclarés est refusé pour un compte de 10 jours" },
  { key: "trust.newAccount.maxWeightKg", group: "trust", label: "Compte neuf : poids max par colis", description: "Même refus 409 NEW_ACCOUNT_CAP au-delà, pour les colis PARCEL.", rule: "D71 · CNF-06", unit: "kg", default: 10, min: 1, max: 30, step: 1, scope: "BUSINESS", consumers: ["deal-service"] },
  { key: "trust.newAccount.maxShipmentsPerMonth", group: "trust", label: "Compte neuf : envois par mois civil", description: "Nombre de demandes de réservation créées depuis le 1er du mois à partir duquel une nouvelle demande est refusée.", rule: "D71 · CNF-06", unit: "count", default: 5, min: 1, max: 50, step: 1, scope: "OPERATIONS", consumers: ["deal-service"] },
  { key: "privacy.recipientRetentionDays", group: "privacy", label: "Effacement du destinataire après", description: "Jours après la fin d'un deal au bout desquels le nom, le téléphone et l'email du destinataire (un tiers sans compte) sont effacés de la réservation. Jamais avant : un litige ou une preuve de remise peut en avoir besoin.", rule: "D63 5A · RGP-02", unit: "days", default: 30, min: 7, max: 365, step: 1, scope: "OPERATIONS", consumers: ["deal-service"] },
  /* ── Conservation (D64 6A, RGP-01) ── */
  { key: "retention.notificationsDays", group: "retention", label: "Notifications in-app", description: "Jours après lesquels une notification du tableau de bord est supprimée (lue ou non).", rule: "D64 6A · RGP-01", unit: "days", default: 365, min: 30, max: 1095, step: 1, scope: "OPERATIONS", consumers: ["notification-service"] },
  { key: "retention.emailDeliveriesDays", group: "retention", label: "Traces d'envoi d'emails", description: "Jours de conservation des traces d'emails (statut, erreur) — jamais le contenu, qui n'est pas stocké.", rule: "D64 6A · RGP-01", unit: "days", default: 365, min: 30, max: 1095, step: 1, scope: "OPERATIONS", consumers: ["notification-service"] },
  { key: "retention.consumedEventsDays", group: "retention", label: "Registre des événements consommés", description: "Jours de conservation du registre d'idempotence des consumers (dédoublonnage) ; au-delà, un événement rejoué serait retraité.", rule: "D64 6A", unit: "days", default: 90, min: 7, max: 365, step: 1, scope: "OPERATIONS", consumers: ["notification-service"] },
  { key: "retention.outboxPublishedDays", group: "retention", label: "Événements d'outbox publiés", description: "Jours de conservation des événements déjà publiés sur Redpanda ; un événement jamais publié (parqué) n'est jamais supprimé.", rule: "D64 6A", unit: "days", default: 90, min: 7, max: 365, step: 1, scope: "OPERATIONS", consumers: ["deal-service", "message-service"] },
  { key: "retention.memberAuthEventsDays", group: "retention", label: "Journal d'authentification des membres", description: "Jours de conservation du journal d'authentification d'un membre (demande, succès, échec, blocage d'un code de connexion) — jamais le code ni son empreinte, qui ne sont pas stockés. La CNIL retient six mois pour un journal de connexion : le défaut est 180 jours, et le plafond d'un an est volontaire.", rule: "D158 1G · RGP-01", unit: "days", default: 180, min: 30, max: 365, step: 1, scope: "OPERATIONS", consumers: ["auth-service"] },
] as const satisfies readonly SettingDefinition[];

export type SettingKey = (typeof SETTINGS_CATALOG)[number]["key"];
export const SETTING_KEYS = SETTINGS_CATALOG.map((d) => d.key) as SettingKey[];
export type PlatformSettingsValues = Record<SettingKey, number>;

export const SETTINGS_DEFAULTS: PlatformSettingsValues = Object.fromEntries(SETTINGS_CATALOG.map((d) => [d.key, d.default])) as PlatformSettingsValues;

export function settingDefinition(key: string): SettingDefinition | undefined {
  return (SETTINGS_CATALOG as readonly SettingDefinition[]).find((d) => d.key === key);
}
export const isSettingKey = (key: string): key is SettingKey => SETTING_KEYS.includes(key as SettingKey);

/** Classe B (D62 2A) — visibles, modifiables par déploiement seulement. */
export const FIXED_PARAMETERS = [
  { key: "session.member.idleMinutes", label: "Session membre : inactivité", value: "60 min (7 j avec « rester connecté »)", rule: "D27 · RG-A-13" },
  { key: "session.member.maxDays", label: "Session membre : durée maximale", value: "7 j (30 j avec « rester connecté »)", rule: "D27 · RG-A-14" },
  { key: "session.admin", label: "Session admin", value: "accès 15 min · inactivité 45 min · 12 h de vie", rule: "D54 8A · RG-ADM-05" },
  { key: "otp.validityMinutes", label: "Code OTP : validité", value: "10 min", rule: "RG-A-01" },
  { key: "totp.lockout", label: "2FA admin : blocage", value: "5 échecs → 15 min", rule: "RG-ADM-04" },
  { key: "deliveryCode.lockout", label: "Code de livraison : blocage", value: "3 codes faux → 15 min", rule: "D4 · RG-P-06" },
  { key: "reasons.minLength", label: "Motifs au journal", value: "20 caractères (sanction, masquage, export) · 50 (décision de médiation, remboursement manuel)", rule: "D54 6A · D56 2A · D58 3A" },
  { key: "adminInvite.validityHours", label: "Invitation admin : validité", value: "48 h", rule: "D56 · RG-ADM-10" },
] as const;

/** Classe C (D62 2A) — nommées au §13 des règles métier, pas encore lues par le code. */
export const PLANNED_PARAMETERS = [
  { key: "WEIGHT_TOLERANCE_PCT", rule: "PRC-07 · RG-B-11" },
  { key: "SUGGESTION_EXPRESS_CAP_PCT", rule: "PRC-10" },
  { key: "IDENTITY_REQUIRED_FROM", rule: "CNF-05" },
  { key: "PROTECTION_BASIC_CAP / PROTECTION_PROVIDER", rule: "GAR-01/03" },
  { key: "REPORT_REVIEW_THRESHOLD", rule: "SIG-03" },
  { key: "BAG_FORFAIT_DISCOUNT", rule: "PRC-09" },
  { key: "CATEGORY_SURCHARGE_MAX_PCT", rule: "CAT-03" },
] as const;

/* ── Validation ─────────────────────────────────────────────────────────── */

/** Bornes du catalogue, clé par clé (un objet Zod plat : lisible en OpenAPI). */
export const PlatformSettingsValuesSchema = z
  .object(Object.fromEntries(SETTINGS_CATALOG.map((d) => [d.key, z.number().min(d.min).max(d.max).meta({ description: `${d.label} (${d.unit}) — ${d.rule}` })])) as Record<SettingKey, z.ZodNumber>)
  .meta({ id: "PlatformSettingsValues" });

/** Règles de cohérence entre clés (D62 5A) — refusées côté serveur quel que soit le rôle. */
export function settingsCoherenceIssues(v: PlatformSettingsValues): string[] {
  const issues: string[] = [];
  if (!(v["pricing.sizeMinKgS"] <= v["pricing.sizeMinKgM"] && v["pricing.sizeMinKgM"] <= v["pricing.sizeMinKgL"])) issues.push("Les poids minimum de taille doivent respecter S ≤ M ≤ L.");
  // Invariant défensif (arbitrage du 15/09) : avec les bornes actuelles (prime ≤ plafond minimal) il ne peut pas se déclencher,
  // mais les bornes du catalogue évolueront — la règle reste, testée directement sur cette fonction pure.
  if (v["protection.extendedCapCents"] < v["protection.extendedPremiumCents"]) issues.push("Le plafond de la Garantie étendue doit être supérieur à sa prime.");
  if (v["reputation.carrier.topMinDeals"] < v["reputation.carrier.confirmedMinDeals"]) issues.push("Voyageur : le niveau top exige au moins autant de deals que le niveau confirmé.");
  if (v["reputation.shipper.topMinDeals"] < v["reputation.shipper.confirmedMinDeals"]) issues.push("Expéditeur : le niveau top exige au moins autant de deals que le niveau confirmé.");
  if (v["messaging.reminderMinIntervalMinutes"] < v["messaging.reminderDelayMinutes"]) issues.push("L'intervalle entre deux relances doit être supérieur ou égal au délai de relance.");
  return issues;
}

/**
 * Fusionne des valeurs stockées avec les défauts : clé inconnue ignorée, valeur absente ou
 * non finie → défaut. Hors bornes : la valeur stockée est conservée (elle a été validée à
 * l'écriture ; si le catalogue a resserré ses bornes depuis, l'admin la voit signalée).
 */
export function mergeSettingsValues(stored: Record<string, unknown> | null | undefined): PlatformSettingsValues {
  const out = { ...SETTINGS_DEFAULTS };
  if (stored && typeof stored === "object") {
    for (const key of SETTING_KEYS) {
      const raw = (stored as Record<string, unknown>)[key];
      // A176 (recette § 5.22) — une valeur stockée hors bornes (bornes resserrées depuis, écriture manuelle) est ramenée
      // dans ses bornes : un consommateur ne lit jamais une valeur que l'écran refuserait d'enregistrer.
      if (typeof raw === "number" && Number.isFinite(raw)) {
        const def = settingDefinition(key)!;
        out[key] = Math.min(def.max, Math.max(def.min, raw));
      }
    }
  }
  return out;
}

/* ── Projections vers les consommateurs (pures) ─────────────────────────── */

export function pricingParamsFromSettings(v: PlatformSettingsValues) {
  return {
    billingFloorKg: v["pricing.billingFloorKg"],
    sizeMinKg: { S: v["pricing.sizeMinKgS"], M: v["pricing.sizeMinKgM"], L: v["pricing.sizeMinKgL"] },
    commissionPct: v["pricing.commissionPct"],
    commissionFloorCents: v["pricing.commissionFloorCents"],
    protectionExtendedPremiumCents: v["protection.extendedPremiumCents"],
    protectionExtendedCapCents: v["protection.extendedCapCents"],
    /** Classe C (D62 2A) : PRC-07 n'est pas encore lu par le code — constante tant qu'aucun consommateur n'existe. */
    weightTolerancePct: 10,
    referenceKg: v["pricing.referenceKg"],
  };
}
export type PricingParamsView = ReturnType<typeof pricingParamsFromSettings>;

export function alertThresholdsFromSettings(v: PlatformSettingsValues) {
  return {
    payoutFailedHours: v["alerts.payoutFailedHours"],
    disputeUndecidedHours: v["alerts.disputeUndecidedHours"],
    retentionHeldDays: v["alerts.retentionHeldDays"],
    reversalOpenHours: v["alerts.reversalOpenHours"],
    outboxParkedAttempts: v["alerts.outboxParkedAttempts"],
    outboxLagMinutes: v["alerts.outboxLagMinutes"],
    emailsFailedWindowHours: v["alerts.emailsFailedWindowHours"],
    noTripPublishedDays: v["alerts.noTripPublishedDays"],
    acceptanceRateWindowDays: v["alerts.acceptanceRateWindowDays"],
    acceptanceRateMinPct: v["alerts.acceptanceRateMinPct"],
    acceptanceRateMinRequests: v["alerts.acceptanceRateMinRequests"],
  };
}

export function reputationParamsFromSettings(v: PlatformSettingsValues) {
  return {
    carrier: { confirmedMinDeals: v["reputation.carrier.confirmedMinDeals"], topMinDeals: v["reputation.carrier.topMinDeals"], topMinRating: v["reputation.carrier.topMinRating"], topMaxLateCancellations: v["reputation.carrier.topMaxLateCancellations"] },
    shipper: { confirmedMinDeals: v["reputation.shipper.confirmedMinDeals"], topMinDeals: v["reputation.shipper.topMinDeals"], topMinRating: v["reputation.shipper.topMinRating"], topMaxLateCancellations: v["reputation.shipper.topMaxLateCancellations"] },
  };
}

/* ── Contrats HTTP ──────────────────────────────────────────────────────── */

export const SETTINGS_REASON_MIN_LENGTH = 20;

const SettingDefinitionSchema = z
  .object({
    key: z.string(),
    group: z.enum(["pricing", "protection", "cancellation", "rating", "dispute", "reputation", "messaging", "alerts", "savedroutes", "documents", "privacy", "retention", "trust"]),
    label: z.string(),
    description: z.string(),
    rule: z.string(),
    unit: z.enum(["percent", "cents", "kg", "coef", "hours", "days", "months", "minutes", "count", "rating", "mb"]),
    default: z.number(),
    min: z.number(),
    max: z.number(),
    step: z.number(),
    scope: z.enum(["BUSINESS", "OPERATIONS"]),
    contractual: z.boolean().optional(),
    consumers: z.array(z.string()),
    example: z.string().optional(),
  })
  .meta({ id: "SettingDefinition" });

export const SettingsLastChangeSchema = z
  .object({ at: z.string().datetime(), byName: z.string(), keys: z.array(z.string()) })
  .meta({ id: "SettingsLastChange", description: "Dernière modification (7 jours) — affichée sur l'accueil admin (D62 5A)" });

export const AdminSettingsResponseSchema = z
  .object({
    values: PlatformSettingsValuesSchema,
    defaults: PlatformSettingsValuesSchema,
    version: z.number().int(),
    updatedAt: z.string().datetime().nullable(),
    updatedBy: z.object({ id: z.string(), firstName: z.string(), lastName: z.string() }).nullable(),
    lastChange: SettingsLastChangeSchema.nullable(),
    catalog: z.array(SettingDefinitionSchema),
    fixed: z.array(z.object({ key: z.string(), label: z.string(), value: z.string(), rule: z.string() })),
    planned: z.array(z.object({ key: z.string(), rule: z.string() })),
  })
  .meta({ id: "AdminSettingsResponse" });
export type AdminSettingsResponse = z.infer<typeof AdminSettingsResponseSchema>;

export const UpdateSettingsRequestSchema = z
  .object({
    changes: z.record(z.string(), z.number()).meta({ description: "Clés du catalogue → nouvelle valeur (seules les clés modifiées)" }),
    reason: z.string().trim().min(SETTINGS_REASON_MIN_LENGTH).max(500),
    expectedVersion: z.number().int().min(0).meta({ description: "Verrou optimiste : la version lue ; 409 si elle a bougé" }),
  })
  .meta({ id: "UpdateSettingsRequest" });
export type UpdateSettingsRequest = z.infer<typeof UpdateSettingsRequestSchema>;

export const ResetSettingsRequestSchema = z
  .object({
    keys: z.array(z.string()).optional().meta({ description: "Clés à remettre par défaut ; absent ou vide = toutes" }),
    reason: z.string().trim().min(SETTINGS_REASON_MIN_LENGTH).max(500),
    expectedVersion: z.number().int().min(0),
  })
  .meta({ id: "ResetSettingsRequest" });
export type ResetSettingsRequest = z.infer<typeof ResetSettingsRequestSchema>;

export const SettingsWriteResponseSchema = z
  .object({
    version: z.number().int(),
    changed: z.array(z.object({ key: z.string(), before: z.number(), after: z.number() })),
    /** A173 — reset global : clés hors portée de l'acteur qui s'écartent du défaut, laissées telles quelles. */
    skipped: z.array(z.string()).optional(),
  })
  .meta({ id: "SettingsWriteResponse" });
export type SettingsWriteResponse = z.infer<typeof SettingsWriteResponseSchema>;

/** Public (D62 7A) — les paramètres de prix lus par le wizard. */
export const PricingParamsResponseSchema = z
  .object({
    /** D81 — plancher de facturation EN KILOS (il remplace minTransportCents). */
    billingFloorKg: z.number(),
    /** D81 — poids facturé minimum par taille (il remplace sizeCoef). */
    sizeMinKg: z.object({ S: z.number(), M: z.number(), L: z.number() }),
    commissionPct: z.number(),
    commissionFloorCents: z.number().int(),
    protectionExtendedPremiumCents: z.number().int(),
    protectionExtendedCapCents: z.number().int(),
    weightTolerancePct: z.number(),
    referenceKg: z.number(),
    version: z.number().int(),
  })
  .meta({ id: "PricingParamsResponse", description: "Server pricing parameters (D62 7A) — the wizard quotes with the single engine and these values" });
export type PricingParamsResponse = z.infer<typeof PricingParamsResponseSchema>;
