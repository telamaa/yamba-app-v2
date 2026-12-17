/**
 * rib-du-webhook.spec.ts — ce qu'un événement de compte externe dit du RIB (R62 lot 4).
 * ======================================================================================
 * Ce que cette fiche garde :
 *
 *   ① **les cinq refus**, chacun avec son motif — une carte, un last4 illisible, un compte
 *      supprimé qui n'était pas celui affiché, un compte non désigné, un type étranger ;
 *   ② ⚠️ **LA DISTINCTION QUI PORTE LA SÉCURITÉ** : le tampon se pose même quand l'écran ne
 *      change pas. *Une protection qui doute doit se déclencher, pas se taire* ;
 *   ③ **le câblage** : la projection porte le compte externe, le contrôleur branche, et il
 *      cherche le Voyageur par le compte CONNECTÉ et non par l'identifiant du RIB ;
 *   ④ **les contre-essais**.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  EVENEMENTS_DE_COMPTE_EXTERNE,
  effetSurLeRib,
  estUnEvenementDeCompteExterne,
} from "./rib-du-webhook.rules";

const CREE = "account.external_account.created";
const MAJ = "account.external_account.updated";
const SUPPR = "account.external_account.deleted";
const BANQUE = { espece: "bank_account", last4: "4242", defaut: true };

const lire = (chemin: string) => readFileSync(join(__dirname, chemin), "utf-8");

/**
 * ⚠️ **LE CODE SANS SES COMMENTAIRES, ET CETTE FICHE A PAYÉ POUR L'APPRENDRE.**
 *
 * Son premier jet exigeait que la projection **ne contienne pas** `effetSurLeRib` — et elle a rougi
 * sur **son propre commentaire**, celui qui explique précisément *« la règle `effetSurLeRib`
 * décide »*. **Sixième fois ce mois-ci** (A224 lot 5 dans son propre détecteur, D110, R48.2 ②…).
 *
 * *On vise le code, jamais la prose qui l'entoure* — et le motif vise un **usage** : un commentaire
 * suit un blanc, un début de ligne ou une accolade (la correction de R48.2 ②, où `accept="image/*"`
 * avait fait manger la moitié d'un composant).
 */
function sansCommentaires(source: string): string {
  return source
    .replace(/(^|[\s{(])\/\*[\s\S]*?\*\//g, "$1")
    .replace(/^\s*\/\/.*$/gm, "");
}

/**
 * La BRANCHE du contrôleur, isolée.
 *
 * ⚠️ **Et l'ancre du premier jet était l'IMPORT**, pas la branche : `indexOf` trouvait la ligne
 * `import { effetSurLeRib, estUnEvenementDeCompteExterne } from …`, donc la tranche contenait tout
 * le contrôleur — et les trois gardes d'absence rougissaient sur le code des voisins.
 * *Un découpage par `indexOf` doit viser une ancre qui n'existe qu'une fois.*
 */
function brancheDuCompteExterne(controleur: string): string {
  const net = sansCommentaires(controleur);
  const debut = net.indexOf("estUnEvenementDeCompteExterne(event.type) && event.account");
  expect(debut).toBeGreaterThan(0);
  const reste = net.slice(debut);
  const fin = reste.indexOf('} else if (event.type === "transfer.reversed"');
  expect(fin).toBeGreaterThan(0);
  return reste.slice(0, fin);
}

describe("① les trois types écoutés, et rien d'autre", () => {
  it("les trois sont déclarés — une liste vide accepterait tout", () => {
    expect([...EVENEMENTS_DE_COMPTE_EXTERNE]).toEqual([CREE, MAJ, SUPPR]);
  });

  it.each([...EVENEMENTS_DE_COMPTE_EXTERNE])("%s est reconnu", (type) => {
    expect(estUnEvenementDeCompteExterne(type)).toBe(true);
  });

  it.each([
    "account.updated",
    "payout.paid",
    "payment_intent.canceled",
    "account.external_account", // le préfixe seul
    "",
  ])("%s ne décide de rien", (type) => {
    expect(estUnEvenementDeCompteExterne(type)).toBe(false);
    expect(effetSurLeRib(type, BANQUE, "1111")).toEqual({ quoi: "ignorer", pourquoi: "pas-un-evenement-de-rib" });
  });
});

describe("② une CARTE n'est pas un RIB (R58.1 ①)", () => {
  it.each([CREE, MAJ, SUPPR])("%s sur une carte est ignoré", (type) => {
    expect(effetSurLeRib(type, { espece: "card", last4: "4242", defaut: true }, "1111")).toEqual({
      quoi: "ignorer",
      pourquoi: "pas-un-compte-bancaire",
    });
  });

  /** *Un `object` absent n'est pas une preuve que c'en est un : on exige la valeur.* */
  it.each([
    ["espèce absente", { last4: "4242" }],
    ["espèce nulle", { espece: null, last4: "4242" }],
    ["espèce inconnue", { espece: "crypto_wallet", last4: "4242" }],
    ["objet nul", null],
    ["objet absent", undefined],
  ])("%s est ignoré", (_cas, compte) => {
    expect(effetSurLeRib(MAJ, compte as never, "1111").quoi).toBe("ignorer");
  });
});

describe("③ ⚠️ le TAMPON se pose même quand l'écran ne change pas", () => {
  /**
   * **C'est la décision la plus importante du lot.** `bankAccountChangedAt` est le signal de
   * protection des versements (D341 § 1G) ; `bankAccountLast4` est ce que l'écran montre. Les
   * confondre serait un défaut de sécurité : un compte bancaire qui bouge sans que l'écran change
   * **reste un compte bancaire qui bouge**.
   *
   * > *Une protection qui doute doit se déclencher, pas se taire.*
   */
  it("un last4 illisible ne remplace rien, mais NOTE le changement", () => {
    expect(effetSurLeRib(MAJ, { espece: "bank_account", last4: null, defaut: true }, "1111")).toEqual({
      quoi: "noter-le-changement",
      pourquoi: "last4-illisible",
    });
  });

  it.each([["trois chiffres", "123"], ["cinq chiffres", "12345"], ["des lettres", "42a2"], ["vide", ""]])(
    "un last4 %s est illisible",
    (_cas, last4) => {
      expect(effetSurLeRib(MAJ, { espece: "bank_account", last4, defaut: true }, "1111").quoi).toBe("noter-le-changement");
    },
  );

  /** *Un compte supprimé qui n'était pas celui qu'on montrait ne change rien à ce qu'on montre.* */
  it("supprimer un AUTRE compte ne vide pas l'écran", () => {
    expect(effetSurLeRib(SUPPR, { espece: "bank_account", last4: "9999", defaut: false }, "4242")).toEqual({
      quoi: "noter-le-changement",
      pourquoi: "supprime-mais-pas-celui-affiche",
    });
  });

  /** *On prend celui que Stripe désigne* — la règle de `ribDeStripe`, vue de l'autre côté. */
  it("un compte qui se déclare NON désigné ne remplace pas celui qu'on montre", () => {
    expect(effetSurLeRib(CREE, { espece: "bank_account", last4: "9999", defaut: false }, "4242")).toEqual({
      quoi: "noter-le-changement",
      pourquoi: "pas-le-compte-designe",
    });
  });

  it("…mais il est enregistré si l'on ne montrait RIEN", () => {
    expect(effetSurLeRib(CREE, { espece: "bank_account", last4: "9999", defaut: false }, null)).toEqual({
      quoi: "enregistrer",
      last4: "9999",
      pourquoi: "premier-compte-connu",
    });
  });

  it("…et s'il se déclare non désigné tout en étant CELUI qu'on montre, on le garde", () => {
    // Même last4 : il n'y a rien à remplacer, et l'écran reste juste.
    expect(effetSurLeRib(MAJ, { espece: "bank_account", last4: "4242", defaut: false }, "4242")).toEqual({
      quoi: "enregistrer",
      last4: "4242",
      pourquoi: "compte-designe",
    });
  });
});

describe("④ ce qui change vraiment l'écran", () => {
  it("un compte désigné est enregistré", () => {
    expect(effetSurLeRib(MAJ, BANQUE, "1111")).toEqual({ quoi: "enregistrer", last4: "4242", pourquoi: "compte-designe" });
  });

  it("`defaut` absent vaut « Stripe ne dit rien » — on enregistre", () => {
    expect(effetSurLeRib(CREE, { espece: "bank_account", last4: "4242" }, "1111").quoi).toBe("enregistrer");
    expect(effetSurLeRib(CREE, { espece: "bank_account", last4: "4242", defaut: null }, "1111").quoi).toBe("enregistrer");
  });

  it("le premier compte d'un Voyageur est enregistré, avec son motif", () => {
    expect(effetSurLeRib(CREE, BANQUE, null)).toEqual({ quoi: "enregistrer", last4: "4242", pourquoi: "premier-compte-connu" });
  });

  it("supprimer CELUI qu'on montrait vide l'écran", () => {
    expect(effetSurLeRib(SUPPR, BANQUE, "4242")).toEqual({ quoi: "oublier", pourquoi: "supprime-et-c-etait-celui-affiche" });
  });

  it("les espaces autour du last4 ne font pas un autre compte", () => {
    expect(effetSurLeRib(SUPPR, { espece: "bank_account", last4: " 4242 ", defaut: true }, "4242").quoi).toBe("oublier");
  });

  /** Un last4 enregistré abîmé ne doit pas faire croire à une correspondance. */
  it.each([["illisible", "abcd"], ["court", "42"], ["vide", ""]])(
    "un last4 ENREGISTRÉ %s n'est jamais « celui qu'on montre »",
    (_cas, enregistre) => {
      expect(effetSurLeRib(SUPPR, BANQUE, enregistre).quoi).toBe("noter-le-changement");
    },
  );
});

describe("⑤ le câblage : projeté, branché, et cherché par le bon identifiant", () => {
  const projection = readFileSync(join(__dirname, "../../../../packages/libs/payments/src/index.ts"), "utf-8");
  const controleur = lire("../controllers/stripe-webhook.controller.ts");

  it("la projection porte le compte externe, sans l'interpréter", () => {
    expect(projection).toContain("externalAccount:");
    expect(projection).toContain('object?.object === "bank_account" || object?.object === "card"');
    // *Une projection qui trie à la place de la règle cache la règle.* — et on dépouille les
    // commentaires, parce que l'un d'eux NOMME la règle pour expliquer qu'il ne l'appelle pas.
    expect(sansCommentaires(projection)).not.toContain("effetSurLeRib");
  });

  it("le contrôleur branche la règle", () => {
    expect(controleur).toContain("estUnEvenementDeCompteExterne(event.type)");
    expect(controleur).toContain("effetSurLeRib(event.type, event.externalAccount, page.bankAccountLast4)");
  });

  /**
   * ⚠️ **L'objet de l'événement est LE COMPTE BANCAIRE ; le compte CONNECTÉ est sur l'enveloppe.**
   * *Confondre les deux chercherait un Voyageur par l'identifiant de son RIB* — et ne trouverait
   * jamais personne, en silence.
   */
  it("le Voyageur est cherché par `event.account`, jamais par `event.objectId`", () => {
    const branche = brancheDuCompteExterne(controleur);
    expect(branche).toContain("stripeAccountId: event.account");
    expect(branche).not.toContain("stripeAccountId: event.objectId");
    // Et la branche a bien été isolée — *un découpage doit prouver qu'il a trouvé son bloc.*
    expect(branche.length).toBeGreaterThan(400);
    expect(branche).not.toContain("transfer.reversed");
  });

  it("le tampon est posé pour les TROIS effets qui ne sont pas « ignorer »", () => {
    const branche = brancheDuCompteExterne(controleur);
    expect(branche).toContain('effet.quoi !== "ignorer"');
    expect(branche).toContain("bankAccountChangedAt: new Date()");
    expect(branche).toContain('effet.quoi === "enregistrer" ? { bankAccountLast4: effet.last4 } : {}');
    expect(branche).toContain('effet.quoi === "oublier" ? { bankAccountLast4: null } : {}');
  });

  it("un compte inconnu ne fait pas échouer la livraison — il parle", () => {
    const branche = brancheDuCompteExterne(controleur);
    expect(branche).toContain("unknown carrier");
    // *Un 5xx ferait réessayer Stripe pour un compte qui n'existera jamais chez nous.*
    expect(branche).not.toContain("throw");
  });
});

describe("⑥ les contre-essais : la fiche sait rougir", () => {
  it("une règle qui accepterait les cartes serait prise", () => {
    const laxiste = (espece: string) => (espece === "card" ? { quoi: "enregistrer" } : { quoi: "ignorer" });
    expect(laxiste("card").quoi).not.toBe(effetSurLeRib(MAJ, { espece: "card", last4: "4242" }, null).quoi);
  });

  it("une règle qui se tairait sur un compte non affiché serait prise", () => {
    // *Une protection qui doute doit se déclencher, pas se taire.*
    expect(effetSurLeRib(SUPPR, { espece: "bank_account", last4: "9999" }, "4242").quoi).not.toBe("ignorer");
  });

  it("une règle qui écraserait le RIB affiché par un compte non désigné serait prise", () => {
    expect(effetSurLeRib(CREE, { espece: "bank_account", last4: "9999", defaut: false }, "4242")).not.toEqual(
      expect.objectContaining({ quoi: "enregistrer" }),
    );
  });

  it("les quatre branches sont toutes ATTEIGNABLES — une branche morte est une règle qui ment", () => {
    const atteintes = new Set(
      [
        effetSurLeRib("payout.paid", BANQUE, null),
        effetSurLeRib(MAJ, { espece: "bank_account", last4: null }, null),
        effetSurLeRib(MAJ, BANQUE, "1111"),
        effetSurLeRib(SUPPR, BANQUE, "4242"),
      ].map((e) => e.quoi),
    );
    expect([...atteintes].sort()).toEqual(["enregistrer", "ignorer", "noter-le-changement", "oublier"]);
  });
});
