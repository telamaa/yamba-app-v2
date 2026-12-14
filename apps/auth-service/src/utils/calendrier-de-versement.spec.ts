import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { JOURS_DANCRAGE, RYTHMES_DE_VERSEMENT } from "@packages/api-contracts";

import { calendrierDeVersement } from "./calendrier-de-versement.rules";

/**
 * calendrier-de-versement.spec.ts — le segment du milieu (R41.14 ③ / D326)
 * ========================================================================
 * Yamba transfère vers le **solde Stripe** du Voyageur (`transfers.create`), pas
 * vers sa banque. Le virement vers la banque part ensuite selon le calendrier du
 * compte — **un segment que le produit n'annonçait nulle part**, alors que la
 * route de statut appelait déjà `accounts.retrieve` et jetait cette moitié de la
 * réponse.
 *
 * Ce que ces fiches gardent, ce n'est pas la phrase : c'est **ce que la règle
 * refuse de dire**. *Une règle qui devine est plus dangereuse qu'une règle
 * absente, parce qu'elle a l'air de savoir.*
 */

const RACINE = resolve(__dirname, "../../../..");
const lire = (chemin: string) => readFileSync(resolve(RACINE, chemin), "utf8");
const sansCommentaires = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/^[ \t]*\/\/.*$/gm, " ");

const CONTROLEUR = "apps/auth-service/src/controller/carrier.controller.ts";

describe("les quatre rythmes, et eux seuls", () => {
  it("le contrat en déclare quatre, nommés en français", () => {
    expect([...RYTHMES_DE_VERSEMENT]).toEqual(["QUOTIDIEN", "HEBDOMADAIRE", "MENSUEL", "MANUEL"]);
  });

  it("`daily` rend QUOTIDIEN et ses jours de battement", () => {
    expect(calendrierDeVersement({ interval: "daily", delay_days: 7 })).toEqual({
      rythme: "QUOTIDIEN",
      joursDeBattement: 7,
      jourDAncrage: null,
      quantiemeDAncrage: null,
    });
  });

  it("`weekly` rend HEBDOMADAIRE et son jour", () => {
    expect(calendrierDeVersement({ interval: "weekly", delay_days: 3, weekly_anchor: "friday" })).toEqual({
      rythme: "HEBDOMADAIRE",
      joursDeBattement: 3,
      jourDAncrage: "friday",
      quantiemeDAncrage: null,
    });
  });

  it("`monthly` rend MENSUEL et son quantième", () => {
    expect(calendrierDeVersement({ interval: "monthly", delay_days: 2, monthly_anchor: 5 })).toEqual({
      rythme: "MENSUEL",
      joursDeBattement: 2,
      jourDAncrage: null,
      quantiemeDAncrage: 5,
    });
  });

  /**
   * **`manual` n'est pas un rythme, c'est un arrêt.** Il n'a pas de battement :
   * rien n'est retenu « avant » un virement qui n'est pas programmé. Servir un
   * nombre ici ferait écrire à l'écran une attente qui n'existe pas.
   */
  it("`manual` rend MANUEL, et SANS battement même si Stripe en donne un", () => {
    expect(calendrierDeVersement({ interval: "manual", delay_days: 7 })).toEqual({
      rythme: "MANUEL",
      joursDeBattement: null,
      jourDAncrage: null,
      quantiemeDAncrage: null,
    });
  });

  it("la casse et les espaces de Stripe ne décident de rien", () => {
    expect(calendrierDeVersement({ interval: " Daily " })?.rythme).toBe("QUOTIDIEN");
    expect(
      calendrierDeVersement({ interval: "weekly", weekly_anchor: " MONDAY " })?.jourDAncrage
    ).toBe("monday");
  });

  it("les sept ancrages du contrat sont tous reconnus", () => {
    expect(JOURS_DANCRAGE).toHaveLength(7);
    for (const jour of JOURS_DANCRAGE) {
      expect(calendrierDeVersement({ interval: "weekly", weekly_anchor: jour })?.jourDAncrage).toBe(jour);
    }
  });
});

/**
 * **L'ABSENCE EST UN RÉSULTAT, PAS UN REPLI.** Un calendrier illisible rend
 * `null`, et l'écran ne dit **rien**. Supposer « tous les jours » parce que c'est
 * le cas le plus fréquent serait exactement le défaut que D323 puis D325 ont
 * corrigé : un front qui invente ce que le serveur n'a pas dit.
 */
describe("ce que la règle REFUSE de deviner", () => {
  it.each([
    ["absent", undefined],
    ["nul", null],
    ["vide", {}],
    ["un intervalle inconnu", { interval: "fortnightly" }],
    ["un intervalle non textuel", { interval: 4 as unknown as string }],
  ])("%s rend null", (_nom, schedule) => {
    expect(calendrierDeVersement(schedule as never)).toBeNull();
  });

  /**
   * **La phrase d'un rythme ancré EST son ancrage** — « chaque lundi », « le 5 de
   * chaque mois ». *Annoncer un rythme dont on ne peut pas nommer le jour, c'est
   * annoncer qu'on ne sait pas, avec l'air de savoir.* Stripe fournit toujours
   * l'ancrage pour ces deux rythmes : c'est une ceinture, pas un cas attendu.
   */
  it.each([
    ["hebdomadaire sans jour", { interval: "weekly" }],
    ["hebdomadaire avec un jour inconnu", { interval: "weekly", weekly_anchor: "lundi" }],
    ["mensuel sans quantième", { interval: "monthly" }],
    ["mensuel au quantième 0", { interval: "monthly", monthly_anchor: 0 }],
    ["mensuel au quantième 32", { interval: "monthly", monthly_anchor: 32 }],
    ["mensuel au quantième fractionnaire", { interval: "monthly", monthly_anchor: 1.5 }],
  ])("%s rend null", (_nom, schedule) => {
    expect(calendrierDeVersement(schedule as never)).toBeNull();
  });

  it.each([
    ["absent", undefined],
    ["nul", null],
    ["négatif", -1],
    ["fractionnaire", 2.5],
    ["textuel", "7"],
  ])("un battement %s n'empêche pas le rythme, mais n'est pas inventé", (_nom, delai) => {
    const lu = calendrierDeVersement({ interval: "daily", delay_days: delai as never });
    expect(lu?.rythme).toBe("QUOTIDIEN");
    expect(lu?.joursDeBattement).toBeNull();
  });

  /** Zéro est une valeur, pas une absence : la règle la rend, l'écran la tait. */
  it("un battement de zéro est rendu tel quel par la règle", () => {
    expect(calendrierDeVersement({ interval: "daily", delay_days: 0 })?.joursDeBattement).toBe(0);
  });
});

describe("la route sert le calendrier, sans un appel de plus", () => {
  it("elle le lit dans la réponse de `accounts.retrieve` déjà obtenue", () => {
    const src = sansCommentaires(lire(CONTROLEUR));
    expect(src).toContain("calendrierDeVersement(account.settings?.payouts?.schedule)");
    // Un seul `accounts.retrieve` dans la route : le calendrier ne coûte rien.
    expect(src.match(/stripe\.accounts\.retrieve/g)).toHaveLength(1);
  });

  /**
   * **Un même `undefined` qui voudrait dire « pas de compte » ici et
   * « illisible » là est le piège de D106.** La branche sans compte sert donc le
   * champ, à `null`.
   */
  it("la branche SANS COMPTE sert le champ, à null", () => {
    const src = sansCommentaires(lire(CONTROLEUR));
    expect(src).toMatch(/calendrier:\s*null/);
  });

  /**
   * **D326 (1F) — LA NON-DÉCISION EST GARDÉE.** `accounts.create` ne déclare
   * aucun calendrier : c'est le défaut de Stripe pour le pays qui s'applique.
   * En imposer un changerait **quand le Voyageur est payé**, et *un changement
   * dont l'effet ne s'observe que chez un tiers ne se livre pas à l'aveugle*
   * (#694). Le jour où ce sera décidé, cette fiche doit rougir et le registre
   * doit l'avoir dit d'abord.
   */
  it("la création de compte n'impose AUCUN calendrier", () => {
    const src = sansCommentaires(lire(CONTROLEUR));
    expect(src).toContain("stripe.accounts.create");
    /**
     * On vise l'ÉCRITURE, pas le mot. Une lecture s'écrit `payouts?.` (celle
     * ci-dessus) ; une écriture s'écrit `payouts: {`. Un premier jet découpait
     * le fichier entre la création et la lecture et rougissait sur le
     * `payouts_enabled` d'une fonction voisine — *viser une orthographe plutôt
     * qu'un usage*, pour la septième fois ce mois-ci.
     */
    expect(src).not.toMatch(/payouts\s*:\s*\{/);
    expect(src).not.toContain("weekly_anchor");
    expect(src).not.toContain("monthly_anchor");
  });
});
