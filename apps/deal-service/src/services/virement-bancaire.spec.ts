/**
 * virement-bancaire.spec.ts — R41.13 ③ : Yamba apprend enfin qu'un virement a RÉUSSI.
 * ====================================================================================
 * Mesuré le 13/12/2026 : le webhook écoutait `payout.failed` et **pas
 * `payout.paid`**. Yamba apprenait qu'un virement bancaire avait échoué,
 * **jamais qu'il avait réussi** — `payoutStatus` restait donc `SENT` à vie.
 *
 * Ces fiches lisent la SOURCE : brancher un événement est une question de
 * câblage, et un essai de sortie dirait qu'un traitement existe sans dire
 * **lequel des deux événements** il écoute.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const CONTROLEUR = readFileSync(join(__dirname, "../controllers/stripe-webhook.controller.ts"), "utf8");
const FOURNISSEUR = readFileSync(
  join(__dirname, "../../../../packages/libs/payments/src/index.ts"),
  "utf8"
);

describe("le webhook écoute les DEUX issues du virement bancaire", () => {
  it("la fiche a bien lu les deux sources", () => {
    expect(CONTROLEUR.length).toBeGreaterThan(3000);
    expect(FOURNISSEUR.length).toBeGreaterThan(5000);
  });

  it.each(["payout.paid", "payout.failed"])("%s est traité", (type) => {
    expect(sansCommentaires(CONTROLEUR)).toContain(`event.type === "${type}"`);
  });

  it("les deux écrivent l'axe B par la MÊME fonction", () => {
    const src = sansCommentaires(CONTROLEUR);
    const appels = src.match(/marquerVirementBancaire\(/g) ?? [];
    // une déclaration + deux appels
    expect(appels.length).toBeGreaterThanOrEqual(3);
  });

  /**
   * **LE PIÈGE QUI COÛTERAIT DEUX FOIS.** Quand la banque rejette, l'argent
   * **revient sur le solde Stripe du Voyageur** : le transfert, lui, a réussi.
   * Écrire `payoutStatus: "FAILED"` ferait croire à Yamba qu'elle doit
   * re-transférer — *et elle paierait deux fois.*
   */
  it("aucun des deux traitements ne touche payoutStatus", () => {
    const src = sansCommentaires(CONTROLEUR);
    const debut = src.indexOf('event.type === "payout.failed"');
    expect(debut).toBeGreaterThan(-1);
    const bloc = src.slice(debut);
    expect(bloc).not.toMatch(/payoutStatus/);
  });

  /** L'axe B vit sur le Voyageur, jamais sur la réservation : Stripe AGRÈGE. */
  it("l'axe B est écrit sur carrierPage, jamais sur booking", () => {
    const src = sansCommentaires(CONTROLEUR);
    const debut = src.indexOf("async function marquerVirementBancaire");
    expect(debut).toBeGreaterThan(-1);
    const fin = src.indexOf("export function makeStripeWebhookHandler", debut);
    expect(fin).toBeGreaterThan(debut);
    const corps = src.slice(debut, fin);
    expect(corps).toContain("prisma.carrierPage.update");
    expect(corps).not.toMatch(/prisma\.booking\./);
  });

  /**
   * Un succès lève le rejet précédent — sinon le Voyageur garderait un
   * avertissement périmé —, **mais ne lève pas les autres blocages** : un
   * dossier incomplet ou un compte restreint survit à un virement réussi.
   */
  it("un succès ne lève QUE le rejet bancaire", () => {
    const src = sansCommentaires(CONTROLEUR);
    const debut = src.indexOf("async function marquerVirementBancaire");
    const fin = src.indexOf("export function makeStripeWebhookHandler", debut);
    const corps = src.slice(debut, fin);
    expect(corps).toContain('"BANK_REJECTED"');
    expect(corps).toMatch(/payoutsBlockedReason/);
  });

  /**
   * *La date que la banque annonce, pas celle où nous l'apprenons.* Et un repli
   * existe, parce qu'un événement sans `arrival_date` ne doit pas laisser le
   * champ vide — une issue connue sans date se lirait comme « jamais arrivé ».
   */
  it("la date vient de arrival_date, avec un repli", () => {
    expect(sansCommentaires(FOURNISSEUR)).toContain("arrival_date");
    const src = sansCommentaires(CONTROLEUR);
    expect(src).toMatch(/arrivalAt \?\? new Date\(\)/);
  });

  it("le fournisseur ne fabrique une date que pour un objet payout", () => {
    const src = sansCommentaires(FOURNISSEUR);
    const debut = src.indexOf('object?.object === "payout"');
    expect(debut).toBeGreaterThan(-1);
    expect(src.slice(debut, debut + 400)).toContain("arrival_date");
  });
});
