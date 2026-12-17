/**
 * session-de-compte.spec.ts — ce qu'une session de compte autorise, et ce qu'elle refuse (R62/D341).
 * ====================================================================================================
 * Ce que cette fiche garde :
 *
 *   ① **l'usage est une LISTE FERMÉE** — un usage inconnu n'est pas « l'usage par défaut » ;
 *   ② **chaque usage n'ouvre QUE son composant**, et jamais un de plus ;
 *   ③ **les cinq drapeaux sont écrits**, aucun laissé au défaut de Stripe ;
 *   ④ **la fenêtre sudo suit le GESTE**, pas l'écran ;
 *   ⑤ **le câblage** — la route est montée, documentée, et le contrôleur appelle la règle ;
 *   ⑥ **les contre-essais** : une fiche qui interdit prouve qu'elle sait rougir.
 *
 * ⚠️ **Pourquoi ⑤ existe, et c'est la leçon de D340** : *vérifier qu'un appel est écrit ne dit pas
 * qu'il commande quoi que ce soit* (D283 ⑤). On ne peut pas JOUER le contrôleur sans monter
 * Express et un faux Stripe ; on garde donc la **structure** du câblage, en sachant que c'est la
 * garde du milieu de la hiérarchie — « la chaîne figure » < « la structure est là » < « la règle,
 * jouée ». La RÈGLE, elle, est jouée de bout en bout par ① à ④.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  USAGES_DE_SESSION,
  composantsDeLaSession,
  estUnUsageDeSession,
  exigeLaFenetreSudo,
  type UsageDeSession,
} from "./session-de-compte.rules";

const lire = (chemin: string) => readFileSync(join(__dirname, chemin), "utf-8");

describe("① l'usage est une liste fermée", () => {
  it("les deux usages du lot sont déclarés — une liste vide validerait tout", () => {
    expect([...USAGES_DE_SESSION]).toEqual(["rib", "activation"]);
  });

  it.each([...USAGES_DE_SESSION])("%s est reconnu", (usage) => {
    expect(estUnUsageDeSession(usage)).toBe(true);
  });

  /**
   * ⚠️ **LE REFUS EST LA RAISON D'ÊTRE DE LA RÈGLE.** Sans lui, `"ribs"` ou un corps vide
   * tomberaient dans la branche écrite en premier, et le serveur signerait une autorisation que
   * personne n'a demandée. *Un aiguillage sans refus est un aiguillage qui choisit pour vous.*
   */
  it.each([
    ["une faute de frappe", "ribs"],
    ["la casse", "RIB"],
    ["un espace", " rib"],
    ["un composant Stripe", "payouts"],
    ["un autre composant", "financial_account"],
    ["la chaîne vide", ""],
    ["absent", undefined],
    ["nul", null],
    ["un nombre", 1],
    ["un objet", { usage: "rib" }],
    ["un tableau", ["rib"]],
  ])("%s est refusé", (_cas, valeur) => {
    expect(estUnUsageDeSession(valeur)).toBe(false);
  });
});

describe("② chaque usage n'ouvre QUE son composant", () => {
  it("`rib` ouvre les virements, et rien d'autre", () => {
    expect(Object.keys(composantsDeLaSession("rib"))).toEqual(["payouts"]);
  });

  it("`activation` ouvre l'inscription, et rien d'autre", () => {
    expect(Object.keys(composantsDeLaSession("activation"))).toEqual(["account_onboarding"]);
  });

  /**
   * **LE BALAYAGE QUI COMPTE VRAIMENT.** Ce ne sont pas les composants présents qu'il faut
   * surveiller, ce sont ceux qui pourraient s'ajouter : `financial_account`, `issuing_card` ou
   * `documents` dans une session de page « mon RIB » donneraient au front un pouvoir que
   * personne n'a décidé. *Une autorisation se garde par ce qu'elle EXCLUT.*
   */
  const JAMAIS: ReadonlyArray<string> = [
    "financial_account",
    "financial_account_transactions",
    "issuing_card",
    "issuing_cards_list",
    "documents",
    "account_management",
    "balances",
    "disputes_list",
    "instant_payouts_promotion",
    "tax_registrations",
    "tax_settings",
    "payment_details",
    "payments",
    "notification_banner",
  ];

  it.each(USAGES_DE_SESSION.flatMap((u) => JAMAIS.map((c) => [u, c] as const)))(
    "`%s` n'ouvre jamais `%s`",
    (usage, composant) => {
      expect(composantsDeLaSession(usage as UsageDeSession)).not.toHaveProperty(composant);
    },
  );

  it("chaque composant ouvert est bien ACTIVÉ — un composant déclaré et éteint ne sert à rien", () => {
    for (const usage of USAGES_DE_SESSION) {
      for (const composant of Object.values(composantsDeLaSession(usage))) {
        expect(composant.enabled).toBe(true);
      }
    }
  });
});

describe("③ les drapeaux sont ÉCRITS, aucun laissé au défaut de Stripe", () => {
  /**
   * ⚠️ **ET C'EST LA CORRECTION QUE LA MESURE A APPORTÉE À L'AUDIT.** Il annonçait qu'il fallait
   * « activer `external_account_collection` ». Les types du SDK installé disent : *« The default
   * value for this feature is `true` »*. **Le drapeau était déjà levé ; ce qui manquait était le
   * COMPOSANT.** On l'écrit quand même : *un défaut écrit des deux côtés d'un contrat dérive*
   * (D100) — le jour où Stripe change une valeur par défaut, un drapeau implicite change de sens
   * en silence.
   */
  it("`rib` écrit ses CINQ drapeaux, sans en oublier un", () => {
    expect(composantsDeLaSession("rib").payouts.features).toEqual({
      external_account_collection: true,
      standard_payouts: true,
      edit_payout_schedule: true,
      instant_payouts: false,
      disable_stripe_user_authentication: false,
    });
  });

  it("`activation` écrit les DEUX siens", () => {
    expect(composantsDeLaSession("activation").account_onboarding.features).toEqual({
      external_account_collection: true,
      disable_stripe_user_authentication: false,
    });
  });

  /**
   * ⛔ **`disable_stripe_user_authentication` NE PEUT PAS valoir `true` ici**, et il faut que la
   * fiche le dise : *« This value can only be `true` for accounts where
   * `controller.requirement_collection` is `application` »* — or le dépôt crée `type: "express"`.
   * C'est la **seconde limite** de « tout dans Yamba », de la même famille que le Contrat
   * d'utilisation du service (D341 § 1E). *Une contrainte qu'on n'écrit pas se relira comme un
   * oubli.*
   */
  it("le compte créé par ce service est bien EXPRESS — la contrainte a une cause lisible", () => {
    const controleur = lire("../controller/carrier.controller.ts");
    expect(controleur).toContain('type: "express"');
    for (const usage of USAGES_DE_SESSION) {
      for (const composant of Object.values(composantsDeLaSession(usage))) {
        expect(composant.features.disable_stripe_user_authentication).toBe(false);
      }
    }
  });

  /** *Un virement instantané exige une CARTE, et la lecture du RIB refuse les cartes* (R58.1 ①). */
  it("le virement instantané reste fermé, et le refus des cartes est toujours là", () => {
    expect(composantsDeLaSession("rib").payouts.features.instant_payouts).toBe(false);
    expect(lire("./rib-de-stripe.rules.ts")).toContain("bank_account");
  });
});

describe("④ la fenêtre sudo suit le GESTE, pas l'écran", () => {
  it("`rib` l'exige — la session autorise le CHANGEMENT du compte bancaire", () => {
    expect(exigeLaFenetreSudo("rib")).toBe(true);
  });

  it("`activation` ne l'exige pas — c'est l'inscription, et le compte ne porte encore rien", () => {
    expect(exigeLaFenetreSudo("activation")).toBe(false);
  });

  /**
   * **LA COHÉRENCE QUI DONNE SON SENS AU GARDE.** Le lien vers le Dashboard Express exige déjà
   * sudo pour ce même geste. *Une seconde porte vers le même geste demande la même clé, sinon la
   * première n'était qu'un décor.*
   */
  it("l'autre porte vers le RIB exige la même clé", () => {
    const controleur = lire("../controller/carrier.controller.ts");
    const lien = controleur.slice(controleur.indexOf("export const createStripeDashboardLink"));
    expect(lien).toContain("await requireSudo(req)");
  });
});

describe("⑤ le câblage : montée, documentée, et la règle est appelée", () => {
  const routeur = lire("../routes/carrier.router.ts");
  const controleur = lire("../controller/carrier.controller.ts");
  const openapi = lire("../openapi/build-openapi.ts");

  it("la route est montée derrière l'authentification", () => {
    expect(routeur).toMatch(/router\.post\("\/carrier\/account-session",\s*isAuthenticated,\s*createCarrierAccountSession\)/);
  });

  /** Sans cela, `build-openapi.spec.ts` rougirait — *une route montée et non décrite est une dette qui grandit seule* (A145). */
  it("elle est décrite au document OpenAPI", () => {
    expect(openapi).toContain('"/carrier/account-session"');
    expect(openapi).toContain('operationId: "createCarrierAccountSession"');
  });

  it("le contrôleur passe par la règle, et ne recompose pas les composants", () => {
    const main = controleur.slice(controleur.indexOf("export const createCarrierAccountSession"));
    expect(main).toContain("estUnUsageDeSession(usage)");
    expect(main).toContain("exigeLaFenetreSudo(usage)");
    expect(main).toContain("composantsDeLaSession(usage)");
    // *Le client envoie un USAGE, jamais une liste de composants.*
    expect(main).not.toContain("req.body.components");
    expect(main).not.toContain("payouts:");
  });

  /**
   * ⚠️ **L'ORDRE, ET IL N'EST PAS INDIFFÉRENT.** L'usage est validé AVANT la fenêtre sudo :
   * autrement un appel mal formé ferait ouvrir une authentification pour une porte qu'on va
   * refuser. *On ne demande pas une preuve d'identité pour un refus déjà acquis.*
   */
  it("l'usage est validé AVANT la fenêtre sudo", () => {
    const main = controleur.slice(controleur.indexOf("export const createCarrierAccountSession"));
    expect(main.indexOf("estUnUsageDeSession")).toBeLessThan(main.indexOf("exigeLaFenetreSudo"));
  });

  /** *Une réponse qui sert ce qu'elle a sous la main apprend au client à s'en servir.* */
  it("la réponse ne porte que le secret et son expiration", () => {
    const main = controleur.slice(controleur.indexOf("export const createCarrierAccountSession"));
    const reponse = main.slice(main.indexOf("return res.status(200)"));
    expect(reponse).toContain("clientSecret");
    expect(reponse).toContain("expiresAt");
    expect(reponse).not.toContain("livemode");
    expect(reponse).not.toContain("session.account");
  });
});

describe("⑥ les contre-essais : la fiche sait rougir", () => {
  it("un troisième composant dans la session `rib` serait pris", () => {
    const abime = { ...composantsDeLaSession("rib"), documents: { enabled: true, features: {} } };
    expect(Object.keys(abime)).not.toEqual(["payouts"]);
    expect(abime).toHaveProperty("documents");
  });

  it("un drapeau oublié serait pris — `toEqual` refuse un objet incomplet", () => {
    const sansUn = { ...composantsDeLaSession("rib").payouts.features } as Record<string, boolean>;
    delete sansUn["instant_payouts"];
    expect(sansUn).not.toEqual(composantsDeLaSession("rib").payouts.features);
  });

  it("un garde sudo qui dirait toujours oui ferait échouer l'activation", () => {
    const toujours = (_u: UsageDeSession) => true;
    expect(toujours("activation")).not.toBe(exigeLaFenetreSudo("activation"));
  });

  /** *Une garde de câblage doit prouver qu'elle lit bien le bon bloc.* */
  it("le découpage par `indexOf` isole vraiment le contrôleur visé", () => {
    const controleur = lire("../controller/carrier.controller.ts");
    const main = controleur.slice(controleur.indexOf("export const createCarrierAccountSession"));
    expect(main.length).toBeGreaterThan(200);
    expect(main).not.toContain("export const createStripeDashboardLink");
  });
});
