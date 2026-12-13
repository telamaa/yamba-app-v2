/**
 * compte-de-paiement.spec.ts — R41.15 / D322 : le badge a enfin un écrivain.
 * ==========================================================================
 * `CarrierPage.isVerified` est lu sur le profil public, sur les cartes de
 * trajet, dans la fiche de réservation et dans la fiche de demande — **et il
 * donne +3 points de classement** dans le flux d'atterrissage
 * (`feed-ranking.ts`). Mesuré le 13/12/2026 : **rien, dans tout le dépôt, ne le
 * posait jamais à `true`.** Toutes les occurrences étaient des `select`.
 *
 * *Un badge sans écrivain est pire qu'un badge absent : il finira par être posé
 * à la main en base, sans règle.*
 *
 * ── LE CONTRASTE QUI SERT DE PREUVE ────────────────────────────────────────
 * Son jumeau de la ligne voisine, `isSuperCarrier`, **A** un écrivain
 * (`reputation.service.ts` : `level === "TOP"`), et il est lu par la même
 * fonction de classement, pour +5 points. Deux champs côte à côte, même usage,
 * un seul écrit : *lis les lignes voisines ensemble — toute différence est soit
 * une décision, soit un bug* (A224 lot 4).
 *
 * La question « le défaut est-il une FAMILLE ? » a donc été posée et **tranchée
 * par la mesure, négativement** : c'est un champ, pas une famille.
 *
 * ── CE QUE LE BADGE DIT ────────────────────────────────────────────────────
 * **Échelon 3** de l'échelle d'identité (D322) : Stripe accepte de verser de
 * l'argent sur ce compte. Jamais « identité vérifiée », qui est l'échelon 4 et
 * n'existe pas encore.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { comptePaiementVerifie, etatDuComptePaiement } from "@packages/api-contracts";

const SERVICES = __dirname;
const AUTH = resolve(SERVICES, "../../../auth-service/src/controller/carrier.controller.ts");
const WEBHOOK = join(SERVICES, "../controllers/stripe-webhook.controller.ts");

const lire = (p: string) => readFileSync(p, "utf8");
const sansCommentaires = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("comptePaiementVerifie — la conjonction, et pourquoi elle en est une", () => {
  /**
   * `payoutsEnabled` seul ne suffit PAS : Stripe autorise des versements avant
   * la fin des contrôles, jusqu'à certains seuils — c'est la vérification
   * DIFFÉRÉE, le mécanisme même que R41.12 veut exploiter. Un badge posé sur ce
   * seul drapeau dirait « vérifié » d'un dossier encore incomplet.
   */
  it("exige les DEUX drapeaux", () => {
    expect(comptePaiementVerifie({ chargesEnabled: true, payoutsEnabled: true, detailsSubmitted: true })).toBe(true);
    expect(comptePaiementVerifie({ chargesEnabled: true, payoutsEnabled: true, detailsSubmitted: false })).toBe(false);
    expect(comptePaiementVerifie({ chargesEnabled: true, payoutsEnabled: false, detailsSubmitted: true })).toBe(false);
    expect(comptePaiementVerifie({ chargesEnabled: false, payoutsEnabled: false, detailsSubmitted: false })).toBe(false);
  });

  /**
   * `charges_enabled` concerne l'ENCAISSEMENT, que le compte d'un Voyageur ne
   * fait jamais : il ne doit donc peser sur rien ici. (R41.12 propose même de
   * cesser de le demander à Stripe.)
   */
  it("ne dépend PAS de charges_enabled", () => {
    const sans = comptePaiementVerifie({ chargesEnabled: false, payoutsEnabled: true, detailsSubmitted: true });
    const avec = comptePaiementVerifie({ chargesEnabled: true, payoutsEnabled: true, detailsSubmitted: true });
    expect(sans).toBe(avec);
  });

  /** Une valeur absente ou aberrante n'est pas « vrai ». */
  it("ne prend pas une valeur douteuse pour un oui", () => {
    const douteux = { chargesEnabled: true, payoutsEnabled: undefined, detailsSubmitted: true };
    expect(comptePaiementVerifie(douteux as never)).toBe(false);
  });
});

describe("etatDuComptePaiement — les quatre champs écrits ensemble", () => {
  it("projette les trois drapeaux et ajoute le badge", () => {
    expect(etatDuComptePaiement({ chargesEnabled: true, payoutsEnabled: true, detailsSubmitted: true })).toEqual({
      stripeChargesEnabled: true,
      stripePayoutsEnabled: true,
      stripeOnboardingComplete: true,
      isVerified: true,
    });
  });

  it("un compte à moitié prêt n'obtient pas le badge, et ses drapeaux restent justes", () => {
    expect(etatDuComptePaiement({ chargesEnabled: true, payoutsEnabled: false, detailsSubmitted: true })).toEqual({
      stripeChargesEnabled: true,
      stripePayoutsEnabled: false,
      stripeOnboardingComplete: true,
      isVerified: false,
    });
  });

  /** Le badge n'est jamais rendu sans les drapeaux : une écriture partielle
   *  laisserait la projection en désaccord avec sa source. */
  it("rend TOUJOURS les quatre champs, jamais un sous-ensemble", () => {
    const cles = Object.keys(
      etatDuComptePaiement({ chargesEnabled: false, payoutsEnabled: false, detailsSubmitted: false })
    ).sort();
    expect(cles).toEqual(["isVerified", "stripeChargesEnabled", "stripeOnboardingComplete", "stripePayoutsEnabled"]);
  });
});

describe("les DEUX écrivains passent par la règle partagée", () => {
  /**
   * *Une source de vérité que l'on n'importe pas est un commentaire* (D110).
   * Les trois drapeaux étaient écrits à deux endroits avec deux copies du même
   * calcul ; le quatrième n'était écrit nulle part. On lit donc la source des
   * deux écrivains — un essai de sortie ne dirait pas QUI calcule.
   */
  it.each([
    ["le webhook account.updated (deal-service)", WEBHOOK],
    ["le rafraîchissement d'onboarding (auth-service)", AUTH],
  ])("%s appelle etatDuComptePaiement", (_nom, chemin) => {
    const src = sansCommentaires(lire(chemin));
    expect(src).toContain("etatDuComptePaiement(");
  });

  /**
   * Et aucun des deux ne réécrit la conjonction à la main : c'est ce qui
   * empêche la divergence de revenir.
   */
  it.each([
    ["le webhook", WEBHOOK],
    ["auth-service", AUTH],
  ])("%s n'écrit plus isVerified à la main", (_nom, chemin) => {
    const src = sansCommentaires(lire(chemin));
    expect(src).not.toMatch(/isVerified\s*:/);
  });

  /** La fiche a bien lu deux fichiers réels, et non deux chaînes vides. */
  it("la fiche a lu les deux sources", () => {
    expect(lire(WEBHOOK).length).toBeGreaterThan(2000);
    expect(lire(AUTH).length).toBeGreaterThan(2000);
  });
});
