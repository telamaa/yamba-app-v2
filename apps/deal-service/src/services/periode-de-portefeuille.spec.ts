import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { WALLET_PERIOD_PATTERN, WalletQuerySchema } from "@packages/api-contracts";

import {
  bornerALaPeriode,
  dansLaPeriode,
  moisDeLaLigne,
  periodesDisponibles,
} from "./periode-de-portefeuille";
import { sansCommentaires } from "@packages/source/sans-commentaires";

/**
 * periode-de-portefeuille.spec.ts — R42 / D328
 * =============================================
 * **Le filtre se pose sur la date que le membre VOIT.** `toPayoutItem` pose déjà
 * une `date` par ligne, choisie selon l'état ; `sentThisMonthCents` la filtrait
 * déjà avec `sameMonthUtc` depuis A83. Le produit n'avait donc **aucune nouvelle
 * décision de date** à prendre — et ces fiches gardent surtout **ce que le
 * module refuse de faire**.
 */

const RACINE = resolve(__dirname, "../../../..");
const lire = (chemin: string) => readFileSync(resolve(RACINE, chemin), "utf8");

describe("être dans une période est un préfixe de SEGMENT", () => {
  it("un mois ne ramasse que son mois", () => {
    expect(dansLaPeriode("2026-07-03T14:00:00.000Z", "2026-07")).toBe(true);
    expect(dansLaPeriode("2026-07-31T23:59:59.999Z", "2026-07")).toBe(true);
    expect(dansLaPeriode("2026-08-01T00:00:00.000Z", "2026-07")).toBe(false);
    expect(dansLaPeriode("2026-06-30T23:59:59.999Z", "2026-07")).toBe(false);
  });

  it("une année ramasse ses douze mois, et rien d'autre", () => {
    for (const m of ["01", "06", "12"]) {
      expect(dansLaPeriode(`2026-${m}-15T12:00:00.000Z`, "2026")).toBe(true);
    }
    expect(dansLaPeriode("2025-12-31T23:59:59.999Z", "2026")).toBe(false);
    expect(dansLaPeriode("2027-01-01T00:00:00.000Z", "2026")).toBe(false);
  });

  /**
   * **Le tiret final est la garde.** Sans lui, `2026` ramasserait une année
   * `20261` — impossible en ISO aujourd'hui, mais *une garde qui tient parce que
   * le format l'interdit s'écroule le jour où le format change.*
   */
  it("le préfixe ne déborde pas sur un segment plus long", () => {
    expect(dansLaPeriode("20261-07-03T14:00:00.000Z", "2026")).toBe(false);
    expect(dansLaPeriode("2026-070-03T14:00:00.000Z", "2026-07")).toBe(false);
  });

  it("une ligne sans date n'est dans aucune période", () => {
    expect(dansLaPeriode(null, "2026-07")).toBe(false);
    expect(dansLaPeriode(undefined, "2026")).toBe(false);
  });

  /**
   * **Zéro arithmétique de dates, donc zéro bug de fuseau.** La comparaison est
   * textuelle sur un instant UTC — le même UTC que `sameMonthUtc` déjà en place.
   * Une ligne du 1ᵉʳ juillet à 00:00 UTC appartient à juillet, et une du
   * 31 juillet à 23:59 aussi, sans qu'aucun fuseau ne s'en mêle.
   */
  it("le module ne construit aucune Date", () => {
    const src = sansCommentaires(lire("apps/deal-service/src/services/periode-de-portefeuille.ts"));
    expect(src).not.toContain("new Date");
    expect(src).not.toContain("getUTCMonth");
  });
});

describe("les périodes proposées sont celles qui contiennent quelque chose", () => {
  const lignes = [
    { date: "2026-07-03T14:00:00.000Z" },
    { date: "2026-07-28T09:00:00.000Z" },
    { date: "2026-05-02T09:00:00.000Z" },
    { date: "2025-12-24T09:00:00.000Z" },
    { date: null },
  ];

  it("un mois par ligne, dédoublonné, du plus récent au plus ancien", () => {
    expect(periodesDisponibles(lignes)).toEqual(["2026-07", "2026-05", "2025-12"]);
  });

  /** Juin n'a aucune ligne : il n'est pas proposé. *Une porte qui ne mène nulle part n'est pas une porte.* */
  it("un mois creux n'est jamais proposé", () => {
    expect(periodesDisponibles(lignes)).not.toContain("2026-06");
  });

  it("une ligne sans date ne fabrique pas de période", () => {
    expect(periodesDisponibles([{ date: null }])).toEqual([]);
  });

  it("aucune ligne, aucune période — et surtout pas une liste inventée", () => {
    expect(periodesDisponibles([])).toEqual([]);
  });

  it("le mois d'une ligne est son préfixe, et rien d'autre", () => {
    expect(moisDeLaLigne("2026-07-03T14:00:00.000Z")).toBe("2026-07");
    expect(moisDeLaLigne(null)).toBeNull();
    expect(moisDeLaLigne("2026")).toBeNull(); // trop court pour porter un mois
  });
});

describe("borner la liste", () => {
  const lignes = [
    { date: "2026-07-03T14:00:00.000Z", id: "a" },
    { date: "2026-08-03T14:00:00.000Z", id: "b" },
    { date: null, id: "c" },
  ];

  it("sans période, tout passe — y compris la ligne sans date", () => {
    expect(bornerALaPeriode(lignes, null).map((l) => l.id)).toEqual(["a", "b", "c"]);
    expect(bornerALaPeriode(lignes, "").map((l) => l.id)).toEqual(["a", "b", "c"]);
  });

  it("avec une période, seules ses lignes passent", () => {
    expect(bornerALaPeriode(lignes, "2026-07").map((l) => l.id)).toEqual(["a"]);
    expect(bornerALaPeriode(lignes, "2026").map((l) => l.id)).toEqual(["a", "b"]);
  });

  /**
   * **Une ligne sans date disparaît d'une période choisie, et c'est juste** :
   * elle n'est dans AUCUNE période. L'inclure gonflerait tous les mois du même
   * montant.
   */
  it("une ligne sans date n'appartient à aucune période", () => {
    expect(bornerALaPeriode(lignes, "2026").map((l) => l.id)).not.toContain("c");
  });
});

describe("le contrat refuse ce qu'il ne sait pas lire", () => {
  it.each(["2026", "2026-01", "2026-07", "2026-12"])("%s est accepté", (p) => {
    expect(WalletQuerySchema.safeParse({ period: p }).success).toBe(true);
  });

  /** *Une période illisible est un REFUS, pas un repli* — c'est l'écran de l'argent. */
  it.each([
    "2026-00",
    "2026-13",
    "2026-7",
    "26-07",
    "2026-07-03",
    "juillet",
    "",
    "2026 ",
    "2026-07T00",
  ])("%s est refusé", (p) => {
    expect(WalletQuerySchema.safeParse({ period: p }).success).toBe(false);
  });

  it("l'absence de période est valide — c'est « tout »", () => {
    expect(WalletQuerySchema.safeParse({}).success).toBe(true);
    expect(WalletQuerySchema.safeParse({}).data?.period).toBeUndefined();
  });

  it("le motif du contrat et celui du module décrivent la même chose", () => {
    // Toute période acceptée par le contrat doit être lisible par le filtre.
    for (const p of ["2026", "2026-07"]) {
      expect(WALLET_PERIOD_PATTERN.test(p)).toBe(true);
      expect(dansLaPeriode(`${p}-01T00:00:00.000Z`.slice(0, 24), p)).toBe(true);
    }
  });
});

describe("la route refuse, et elle le dit avec un code", () => {
  it("le contrôleur valide la requête et nomme son refus", () => {
    const src = lire("apps/deal-service/src/controllers/wallet.controller.ts");
    expect(src).toContain("WalletQuerySchema.safeParse");
    // A146 — un refus métier porte un `details.code`, et ce code ATTEINT le client.
    expect(src).toContain('code: "INVALID_WALLET_PERIOD"');
  });

  /**
   * **La pagination reste une dette NOMMÉE.** Un pré-filtre en base devrait
   * énumérer toutes les dates qu'un état peut choisir, et *le jour où un état en
   * choisit une de plus, il perdrait des lignes en silence.* La fiche épingle
   * donc l'absence de `where` sur une date : si quelqu'un en ajoute un, il doit
   * d'abord lire cette raison.
   */
  it("aucun pré-filtre de date n'a été glissé dans la lecture en base", () => {
    const src = lire("apps/deal-service/src/controllers/wallet.controller.ts");
    const lecture = src.slice(src.indexOf("prisma.booking.findMany"), src.indexOf("carrierPage.findUnique"));
    expect(lecture.length).toBeGreaterThan(50);
    expect(lecture).not.toContain("payoutSentAt:");
    expect(lecture).not.toContain("gte");
  });
});
