/**
 * pret-a-etre-paye.spec.ts — R41.12 ① : un Voyageur est prêt quand il peut être PAYÉ.
 * ===================================================================================
 * La porte d'activation lisait `charges_enabled`. Or **le compte d'un Voyageur
 * n'encaisse JAMAIS** : Yamba est le marchand de référence — elle capture sur
 * SON compte, puis transfère. *C'était un drapeau emprunté*, vrai au même moment
 * que l'autre par coïncidence de parcours, et faux pour la question posée.
 *
 * ── CE QUE CELA COÛTAIT, ET CE QUE CELA BLOQUAIT ───────────────────────────
 * ① Stripe peut ouvrir l'**encaissement avant les versements** : le Voyageur
 * était activé, acceptait des demandes, et se **bloquait au versement**.
 * *Activer quelqu'un sur une capacité dont il ne se sert pas, c'est l'activer
 * sur rien.*
 *
 * ② Et cette porte **empêchait de retirer `card_payments`** des capacités
 * demandées à Stripe — l'allègement d'enrôlement visé par R41.12 : un compte qui
 * ne fait que RECEVOIR a des exigences bien plus légères qu'un compte marchand.
 * Le retirer rendait `charges_enabled` faux à jamais, donc **plus aucun Voyageur
 * activé**. *Un drapeau emprunté devient un verrou quand on veut déménager.*
 *
 * ── LA SOURCE EST LUE, PAS LE COMPORTEMENT ─────────────────────────────────
 * Cette porte vit dans un contrôleur qui appelle Stripe et Prisma : la tester
 * par sortie demanderait de monter les deux. *Une condition se lit* — même
 * doctrine que les fiches de position d'appel de R41.13.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const RACINE = resolve(__dirname, "../../../..");
const lire = (c: string) => readFileSync(resolve(RACINE, c), "utf8");

const CONTROLEUR = lire("apps/auth-service/src/controller/carrier.controller.ts");

describe("la porte d'activation lit la bonne capacité", () => {
  it("la fiche a bien lu le contrôleur", () => {
    expect(CONTROLEUR.length).toBeGreaterThan(5000);
    expect(sansCommentaires(CONTROLEUR)).toContain("onboardingStep");
  });

  it("elle exige de pouvoir être PAYÉ, et le dossier envoyé", () => {
    expect(sansCommentaires(CONTROLEUR)).toMatch(/detailsSubmitted && payoutsEnabled/);
  });

  /** *Un drapeau emprunté devient un verrou quand on veut déménager.* */
  it("elle ne lit plus la capacité d'ENCAISSEMENT", () => {
    const src = sansCommentaires(CONTROLEUR);
    const pos = src.indexOf("onboardingStep !==");
    expect(pos).toBeGreaterThan(-1);
    // la condition elle-même, en remontant jusqu'au `if`
    const debutIf = src.lastIndexOf("if (", pos);
    expect(debutIf).toBeGreaterThan(-1);
    expect(src.slice(debutIf, pos)).not.toMatch(/chargesEnabled/);
  });

  /**
   * `charges_enabled` reste LU et SERVI (le back-office l'affiche, et il dit
   * quelque chose de vrai sur le compte) — il ne DÉCIDE simplement plus de
   * l'activation. *Retirer une donnée et cesser de s'y fier sont deux gestes
   * différents.*
   */
  it("le drapeau reste servi, il ne décide plus", () => {
    expect(sansCommentaires(CONTROLEUR)).toMatch(/chargesEnabled/);
  });
});

describe("la dette qui reste, nommée plutôt que tentée", () => {
  /**
   * **`card_payments` est ENCORE demandé**, et ce lot ne le retire pas : son
   * effet ne s'observe que contre un vrai compte Stripe traversant l'enrôlement,
   * et une erreur y casserait l'activation de **tous** les Voyageurs.
   *
   * *Un changement dont l'effet ne s'observe que chez un tiers ne se livre pas à
   * l'aveugle.* La porte est corrigée pour que ce retrait devienne possible —
   * c'est le but de ce lot, et la fiche garde l'état intermédiaire explicite
   * plutôt que de le laisser deviner.
   */
  it("card_payments est encore demandé, et c'est inscrit", () => {
    expect(sansCommentaires(CONTROLEUR)).toMatch(/card_payments/);
  });

  it("transfers l'est aussi — c'est la capacité qui compte vraiment", () => {
    expect(sansCommentaires(CONTROLEUR)).toMatch(/transfers:\s*\{\s*requested:\s*true\s*\}/);
  });
});
