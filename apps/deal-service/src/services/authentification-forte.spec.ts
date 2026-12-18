/**
 * authentification-forte.spec.ts — R41.16 ③ : le 3-D Secure est DÉCIDÉ.
 * =====================================================================
 * Mesuré le 13/12/2026 : **aucune configuration 3-D Secure n'existait dans le
 * dépôt**. Le réglage par défaut de Stripe s'appliquait — *un défaut par défaut,
 * pas une décision.*
 *
 * ── POURQUOI C'EST LE REMÈDE LE MOINS CHER DU DOSSIER ──────────────────────
 * Le **rejet de débit** est le seul risque Expéditeur irréversible : capture à
 * l'acceptation, versement à J+4, contestation possible ~120 jours — Yamba paie
 * le Voyageur et peut être débitée des mois plus tard. **L'authentification
 * forte transfère la responsabilité de l'usage frauduleux à la banque
 * émettrice** dans l'EEE.
 *
 * C'est D322 : *CNF-05 avait choisi un instrument d'identité pour un risque de
 * paiement* — et les instruments de paiement y répondent mieux.
 *
 * ── CE QUE CETTE FICHE GARDE, ET CE QU'ELLE NE PRÉTEND PAS ─────────────────
 * Elle ne vérifie **pas** qu'une authentification a lieu : cela dépend de
 * l'émetteur, du pays et du montant, et ne se mesure que chez le fournisseur.
 * Elle garde **la décision** : le réglage est écrit, et il est `automatic`.
 *
 * *Une fiche qui prétendrait mesurer le comportement de Stripe mentirait sur ce
 * qu'elle sait.*
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const SOURCE = readFileSync(
  join(__dirname, "../../../../packages/libs/payments/src/index.ts"),
  "utf8"
);
const nu = sansCommentaires(SOURCE);

describe("R41.16 ③ — l'authentification forte est écrite, pas subie", () => {
  it("la fiche a bien lu le fournisseur", () => {
    expect(SOURCE.length).toBeGreaterThan(5000);
    expect(nu).toContain("paymentIntents.create");
  });

  it("le réglage est posé à la création de l'empreinte", () => {
    expect(nu).toMatch(/request_three_d_secure/);
    const pos = nu.indexOf("paymentIntents.create");
    const suivante = nu.indexOf("\n  async ", pos);
    const bloc = nu.slice(pos, suivante > pos ? suivante : nu.length);
    expect(bloc).toMatch(/request_three_d_secure/);
  });

  /**
   * **`any` forcerait l'authentification sur CHAQUE paiement**, y compris là où
   * la réglementation l'exempte : de la friction ajoutée sans responsabilité
   * transférée en plus. *Une sécurité qu'on applique où elle ne sert à rien se
   * paie en conversion et ne protège pas davantage.*
   */
  it("et il vaut « automatic », jamais « any »", () => {
    expect(nu).toMatch(/request_three_d_secure:\s*"automatic"/);
    expect(nu).not.toMatch(/request_three_d_secure:\s*"any"/);
  });

  /**
   * La raison du réglage doit rester LISIBLE à côté de lui : un réglage de
   * sécurité sans son motif se fait retirer par quelqu'un qui optimise la
   * conversion, en toute bonne foi.
   */
  it("la décision porte sa raison, dans le fichier", () => {
    expect(SOURCE).toMatch(/responsabilit/i);
    expect(SOURCE).toMatch(/3-D Secure|three_d_secure/);
  });

  /** La capture reste MANUELLE : c'est elle qui rend le séquestre possible. */
  it("le séquestre n'est pas affecté : la capture reste manuelle", () => {
    expect(nu).toMatch(/capture_method:\s*"manual"/);
  });
});
