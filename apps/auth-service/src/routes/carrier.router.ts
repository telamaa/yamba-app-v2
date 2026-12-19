import express, { Router } from "express";
import {
  saveCarrierProfile,
  createStripeConnectLink,
  checkStripeStatus,
  completeCarrierOnboarding,
  createStripeDashboardLink,
  createCarrierAccountSession,
  replaceCarrierBankAccount,
} from "../controller/carrier.controller";
import isAuthenticated from "@packages/middleware/isAuthenticated";

const router: Router = express.Router();

// Onboarding étape 1 : profil
router.post("/carrier/onboarding/profile", isAuthenticated, saveCarrierProfile);

// Onboarding étape 2 : Stripe Connect
router.post("/carrier/onboarding/stripe", isAuthenticated, createStripeConnectLink);
router.get("/carrier/onboarding/stripe/status", isAuthenticated, checkStripeStatus);

// Finaliser (skip Stripe)
router.post("/carrier/onboarding/complete", isAuthenticated, completeCarrierOnboarding);

// Finances (A84) : tableau de bord Stripe Express (virements, RIB) — lien à usage unique
router.post("/carrier/stripe/dashboard-link", isAuthenticated, createStripeDashboardLink);

// R62 / D341 — le secret d'un composant Connect INTÉGRÉ. L'usage (`rib`, `activation`) est
// validé côté serveur ; `rib` exige en plus la fenêtre sudo, parce qu'il autorise le CHANGEMENT
// du compte bancaire. Le client n'envoie jamais une liste de composants.
router.post("/carrier/account-session", isAuthenticated, createCarrierAccountSession);
/**
 * R77.9 — le RIB se change DANS Yamba. La route ne reçoit qu'un JETON créé par
 * le SDK de Stripe sur l'appareil ; un corps portant un IBAN est REFUSÉ.
 * La fenêtre sudo est exigée dans le contrôleur (D65 1A).
 */
router.post("/carrier/bank-account", isAuthenticated, replaceCarrierBankAccount);

export default router;
