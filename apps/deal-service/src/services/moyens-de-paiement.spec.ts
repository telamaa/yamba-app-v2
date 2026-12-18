import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";

/**
 * moyens-de-paiement.spec.ts — ce que l'audit R41.9 ③ a vraiment mesuré
 * =====================================================================
 * La demande appelait le tunnel « tunnel PayPal », les règles prévoient
 * **Stripe (Connect)**, et elle demandait de dire **si PayPal existe quelque
 * part dans le code ou est proposé comme moyen de paiement**.
 *
 * **Réponse mesurée : oui, PayPal est DÉJÀ PROPOSÉ** — par Stripe, depuis D82 /
 * D83. Le site l'ordonne (`WEB_METHOD_ORDER = ["card", "paypal"]`) et le
 * téléphone lui donne sa ligne, avec libellé et indice dans les deux langues.
 * Ce qui n'existe pas, c'est une **intégration PayPal** : aucun SDK, aucune
 * route, aucun appel direct. *PayPal passe par Stripe, ou ne passe pas.*
 *
 * ── MA PREMIÈRE MESURE ÉTAIT FAUSSE, ET LA RAISON EST ÉCRITE ───────────────
 * Le premier balayage a conclu « zéro occurrence dans le code produit ». Il
 * était tubé dans un `head -20`, et les vingt premières lignes étaient toutes
 * dans un handoff d'octobre. Mesure réelle : **94 occurrences** dans `apps/` et
 * `packages/`. *Un périmètre de grep est une hypothèse, pas une mesure* — la
 * leçon était déjà écrite au handoff, et payée une deuxième fois ici.
 *
 * ── CE QUE CETTE FICHE GARDE ───────────────────────────────────────────────
 * Non pas l'absence de PayPal — il est là, délibérément — mais **la façon dont
 * il est là** : par le fournisseur, jamais en direct. C'est cela que la consigne
 * « ne pas brancher PayPal sans accord » protège réellement.
 */

const RACINE = resolve(__dirname, "../../../..");

const SURFACES = ["apps", "packages"];
const IGNORES = new Set(["node_modules", "dist", "out-tsc", ".next", "build", "coverage"]);

function fichiersDeCode(dossier: string): string[] {
  return readdirSync(dossier).flatMap((entree) => {
    if (IGNORES.has(entree)) return [];
    const chemin = join(dossier, entree);
    if (statSync(chemin).isDirectory()) return fichiersDeCode(chemin);
    return /\.(ts|tsx|js|mjs)$/.test(entree) && !entree.endsWith(".spec.ts") ? [chemin] : [];
  });
}

const FICHIERS = SURFACES.flatMap((s) => fichiersDeCode(resolve(RACINE, s)));

describe("R41.9 ③ — PayPal passe par Stripe, ou ne passe pas", () => {
  it("le balayage couvre bien le code produit", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire raison.*
    expect(FICHIERS.length).toBeGreaterThan(500);
  });

  /**
   * **Aucune intégration DIRECTE.** C'est ce que la consigne protège : un SDK,
   * un appel à `paypal.com`, une route dédiée. Le mot « PayPal » dans un
   * commentaire qui EXPLIQUE les moyens à redirection n'est pas un branchement —
   * *on vise un usage, jamais une orthographe*, et ce dépôt l'a payé dix fois
   * ce mois-ci.
   */
  it("aucun SDK, aucune route, aucun appel direct à PayPal", () => {
    const coupables = FICHIERS.filter((f) => {
      // On dépouille les commentaires AVANT de chercher : « Klarna/PayPal » y
      // explique les moyens à redirection, et le premier jet rougissait dessus.
      const src = sansCommentaires(readFileSync(f, "utf8"));
      return (
        /from\s+["'][^"']*paypal/i.test(src) ||
        /require\(["'][^"']*paypal/i.test(src) ||
        /paypal\.com/i.test(src) ||
        /["'`]\/[a-z-]*paypal/i.test(src) // une ROUTE, pas « Klarna/PayPal » en prose
      );
    });
    expect(coupables.map((f) => f.slice(RACINE.length + 1))).toEqual([]);
  });

  it("le dépôt ne déclare aucune dépendance PayPal", () => {
    const racine = JSON.parse(readFileSync(resolve(RACINE, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    const noms = [...Object.keys(racine.dependencies ?? {}), ...Object.keys(racine.devDependencies ?? {})];
    expect(noms.filter((n) => /paypal/i.test(n))).toEqual([]);
  });

  /**
   * **Le modèle d'argent est ce qui REND les redirections possibles.** Les
   * *separate charges* (capture chez Yamba puis `transfers.create`) les laissent
   * passer ; les *destination charges* (`on_behalf_of`) les interdiraient. *Une
   * propriété que rien ne garde se fait défaire par quelqu'un de bien
   * intentionné.*
   */
  it("aucun `on_behalf_of` : les separate charges tiennent", () => {
    const coupables = FICHIERS.filter((f) => readFileSync(f, "utf8").includes("on_behalf_of"));
    expect(coupables.map((f) => f.slice(RACINE.length + 1))).toEqual([]);
  });

  it("la liste des moyens vient du fournisseur, pas d'une liste écrite ici", () => {
    const src = readFileSync(resolve(RACINE, "packages/libs/payments/src/index.ts"), "utf8");
    expect(src).toContain("automatic_payment_methods: { enabled: true }"); // le Dashboard décide
    expect(src).toContain("paymentMethodTypes"); // D83 — et on sert ce qu'il a résolu
    expect(src).toContain('capture_method: "manual"'); // D31 — la capture manuelle fait le séquestre
    // Une liste écrite à la main gèlerait le Dashboard : un moyen activé
    // n'arriverait jamais jusqu'au membre.
    expect(src).not.toMatch(/payment_method_types:\s*\[/);
  });

  /**
   * **PayPal est ORDONNÉ, pas subi** : le site le place après la carte, et le
   * téléphone lui donne sa ligne dans les deux langues. Si quelqu'un le retire,
   * cette fiche le dira — *un moyen de paiement ne disparaît pas par accident.*
   */
  it("le site ordonne PayPal après la carte", () => {
    const src = readFileSync(
      resolve(RACINE, "apps/user-ui/src/components/booking/payment-methods.ts"),
      "utf8"
    );
    expect(src).toContain('export const WEB_METHOD_ORDER = ["card", "paypal"] as const;');
  });

  it.each(["fr", "en"])("le téléphone nomme PayPal en %s", (langue) => {
    const dico = JSON.parse(
      readFileSync(resolve(RACINE, `apps/mobile/messages/${langue}/booking.json`), "utf8")
    ) as { payment?: { methods?: Record<string, { label?: string; hint?: string }> } };
    const paypal =
      dico.payment?.methods?.paypal ??
      (JSON.parse(
        readFileSync(resolve(RACINE, `apps/mobile/messages/${langue}/booking.json`), "utf8")
      ) as Record<string, { paypal?: { label?: string; hint?: string } }>).methods?.paypal;
    expect(paypal?.label).toBe("PayPal");
    expect((paypal?.hint ?? "").length).toBeGreaterThan(10);
  });
});
