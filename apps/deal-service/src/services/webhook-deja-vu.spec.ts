/**
 * webhook-deja-vu.spec.ts — R41.13 ① : la garde générique des webhooks.
 * ====================================================================
 * Stripe redélivre **au moins une fois**. Le contrôleur journalisait `event.id`
 * **sans jamais s'en servir** — et c'est la garde qui protégera la **prochaine**
 * branche de webhook, celle que personne n'aura relue.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { estUnDoublon, faut_il_traiter, motifDuSaut, type Reclamation } from "./webhook-deja-vu";
import { sansCommentaires } from "@packages/source/sans-commentaires";

describe("faut_il_traiter", () => {
  it("un événement jamais vu se traite", () => {
    expect(faut_il_traiter({ deja: false })).toBe(true);
  });

  it("un événement DÉJÀ TRAITÉ se saute", () => {
    expect(faut_il_traiter({ deja: true, statut: "PROCESSED" })).toBe(false);
  });

  /**
   * **LE CAS QUI JUSTIFIE LES TROIS ÉTATS.** Marquer un événement « vu » avant
   * d'avoir réussi le rendrait définitivement perdu : Stripe réessaierait, on
   * sauterait, et personne n'apprendrait jamais le fait. *Un verrou qui ne sait
   * pas se relâcher est une perte de données.*
   *
   * C'est sûr parce que les traitements sont idempotents (clés stables R41.13 ⑤,
   * gardes d'état, verrou de notification ②) : **mieux vaut refaire que perdre.**
   */
  it.each(["PENDING", "FAILED"] as const)("un événement réclamé mais %s se RETRAITE", (statut) => {
    expect(faut_il_traiter({ deja: true, statut })).toBe(true);
  });

  /** Une redélivrance sautée doit se LIRE dans les journaux. */
  it("seul un saut porte un motif", () => {
    expect(motifDuSaut({ deja: false })).toBeNull();
    expect(motifDuSaut({ deja: true, statut: "PROCESSED" })).toBe("already-processed");
    expect(motifDuSaut({ deja: true, statut: "FAILED" })).toBeNull();
  });

  /** Un balayage : toute réclamation a une réponse, et une seule fait sauter. */
  it("une seule forme de réclamation fait sauter le traitement", () => {
    const toutes: Reclamation[] = [
      { deja: false },
      { deja: true, statut: "PROCESSED" },
      { deja: true, statut: "PENDING" },
      { deja: true, statut: "FAILED" },
    ];
    expect(toutes.filter((r) => !faut_il_traiter(r))).toHaveLength(1);
  });
});

describe("estUnDoublon", () => {
  it("reconnaît P2002 par son CODE", () => {
    expect(estUnDoublon({ code: "P2002" })).toBe(true);
  });

  /** *On vise un usage, jamais une orthographe* : le message d'une erreur
   *  Prisma n'est pas un contrat — il change de version en version. */
  it("ne se fie PAS au message", () => {
    expect(estUnDoublon(new Error("Unique constraint failed on the fields: (`eventId`)"))).toBe(false);
    expect(estUnDoublon({ code: "P2025" })).toBe(false);
  });

  it("ne tombe pas sur une valeur absente ou étrange", () => {
    expect(estUnDoublon(null)).toBe(false);
    expect(estUnDoublon(undefined)).toBe(false);
    expect(estUnDoublon("P2002")).toBe(false);
    expect(estUnDoublon(42)).toBe(false);
  });
});

describe("le contrôleur applique la garde, et au bon endroit", () => {
  /**
   * *Une position d'appel ne se teste pas par une sortie* : un essai dirait que
   * la garde existe, jamais qu'elle précède les traitements. On lit la source,
   * comme les fiches de parité lisent l'autre front (D93).
   */
  const SOURCE = readFileSync(
    join(__dirname, "../controllers/stripe-webhook.controller.ts"),
    "utf8"
  );
  const nu = sansCommentaires(SOURCE);

  it("la fiche a bien lu le contrôleur", () => {
    expect(SOURCE.length).toBeGreaterThan(4000);
  });

  it("la garde est posée AVANT le premier traitement", () => {
    const garde = nu.indexOf("reclamerLEvenement(event.id");
    const premier = nu.indexOf('event.type === "payment_intent.canceled"');
    expect(garde).toBeGreaterThan(-1);
    expect(premier).toBeGreaterThan(-1);
    expect(garde).toBeLessThan(premier);
  });

  it("et APRÈS la vérification de signature — on ne réclame pas un faux événement", () => {
    const signature = nu.indexOf("verifyWithAnySecret(");
    const garde = nu.indexOf("reclamerLEvenement(event.id");
    expect(signature).toBeGreaterThan(-1);
    expect(signature).toBeLessThan(garde);
  });

  it("le succès clôt la réclamation, l'échec la relâche", () => {
    expect(nu).toContain("marquerTraite(event.id)");
    expect(nu).toContain("marquerEchoue(event.id");
    expect(nu).toMatch(/status: "PROCESSED"/);
    expect(nu).toMatch(/status: "FAILED"/);
  });

  /**
   * Marquer le succès ne doit JAMAIS transformer un traitement réussi en 500 :
   * l'effet est déjà produit, et une erreur d'écriture de la trace ferait
   * REJOUER l'événement par Stripe.
   */
  it("le marquage est best effort — il ne peut pas faire échouer un succès", () => {
    const debut = nu.indexOf("async function marquerTraite");
    expect(debut).toBeGreaterThan(-1);
    const fin = nu.indexOf("async function marquerEchoue", debut);
    expect(fin).toBeGreaterThan(debut);
    expect(nu.slice(debut, fin)).toMatch(/\.catch\(/);
  });

  /** La réclamation porte le TYPE, utile au diagnostic — jamais à la décision. */
  it("la réclamation enregistre le type de l'événement", () => {
    expect(nu).toMatch(/create\(\{ data: \{ eventId, type \} \}\)/);
  });
});
