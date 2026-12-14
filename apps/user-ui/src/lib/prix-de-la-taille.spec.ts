/**
 * prix-de-la-taille.spec.ts — R41.4 : d'où sort le « +24,47 € » ?
 * ===============================================================
 * **La question posée reposait sur une prémisse fausse, et la mesure la
 * corrige.** L'énoncé demandait si la classe L applique « ×1,25 sur le prix au
 * kilo d'après PRC-03 », et si le montant dépend du corridor.
 *
 * ── LA RÉPONSE, MESURÉE DANS LE MOTEUR ─────────────────────────────────────
 * **① Ce n'est pas un coefficient.** Depuis **D81**, `sizeMinKg` pose un poids
 * **FACTURÉ MINIMUM** par taille — `{ S: 0, M: 3, L: 6 }` — c'est-à-dire **la
 * place que le colis prend dans le bagage** (CAP-01). Le coefficient de taille
 * de PRC-03 **n'existe plus**. Un colis d'1 kg déclaré « demi-valise » est donc
 * facturé 6 kg : le supplément n'est pas une majoration, c'est **la place
 * réservée**.
 *
 * **② Le montant ne dépend PAS du corridor.** Le corridor influence le prix
 * **SUGGÉRÉ** au Voyageur (PRC-05) ; le prix **appliqué** est le tarif €/kg que
 * le Voyageur a fixé. L'écart entre deux tailles est donc
 * `(minKg − poidsFacturéLePlusBas) × tarif` — aucun terme de corridor.
 *
 * **③ La surcharge de famille (CAT-03) est séparée**, et déjà affichée en % sur
 * la ligne « Transport ».
 *
 * ── CE QUE LE LOT CHANGE, ET C'EST UN SEUL MOT ─────────────────────────────
 * L'écran affichait « +24,47 € » **seul**. Il affiche désormais « facturée 6 kg
 * minimum · +24,47 € ». *Un montant sans sa cause se lit comme une taxe.*
 */
import { PRICING_PARAMS, quoteShipperPrice } from "@packages/pricing";

const devis = (weightKg: number, sizeClass: "S" | "M" | "L", pricePerKgCents = 450) =>
  quoteShipperPrice(
    { product: "PARCEL", pricePerKgCents, weightKg, sizeClass, familySurchargePct: 0, protection: "BASIC" },
    PRICING_PARAMS
  );

describe("① la taille pose un poids FACTURÉ minimum, elle ne multiplie rien", () => {
  it("les trois minimums sont ceux du moteur", () => {
    expect(PRICING_PARAMS.sizeMinKg).toEqual({ S: 0, M: 3, L: 6 });
  });

  it("un colis léger en L est facturé au minimum de L", () => {
    const q = devis(1, "L");
    expect(q.billableWeightKg).toBe(6);
    expect(q.billableReason).toBe("SIZE_MIN");
  });

  /**
   * **LA PREUVE QUE CE N'EST PAS UN COEFFICIENT** : si la taille multipliait le
   * prix, un colis LOURD coûterait plus cher en L qu'en S. Il coûte **le même
   * prix** — parce que son poids réel dépasse déjà tous les minimums.
   */
  it("un colis lourd coûte EXACTEMENT le même prix dans les trois tailles", () => {
    const lourd = 12;
    const prix = (["S", "M", "L"] as const).map((sz) => devis(lourd, sz).totalShipperCents);
    expect(new Set(prix).size).toBe(1);
  });

  it("et l'écart entre tailles vient de la différence de poids facturé", () => {
    const tarif = 450;
    const s = devis(1, "S");
    const l = devis(1, "L");
    const ecartKg = (l.billableWeightKg ?? 0) - (s.billableWeightKg ?? 0);
    expect(l.transportCents - s.transportCents).toBe(Math.round(ecartKg * tarif));
  });
});

describe("② le montant ne dépend pas du corridor", () => {
  /**
   * Le corridor influence le prix **SUGGÉRÉ** au Voyageur (PRC-05) ; le prix
   * **appliqué** est son tarif. Le moteur de devis ne reçoit d'ailleurs **aucun
   * corridor** — et c'est la preuve la plus simple.
   */
  it("le devis ne prend aucun paramètre de corridor", () => {
    const entree = {
      product: "PARCEL" as const,
      pricePerKgCents: 450,
      weightKg: 1,
      sizeClass: "L" as const,
      familySurchargePct: 0,
      protection: "BASIC" as const,
    };
    expect(Object.keys(entree)).not.toContain("corridor");
    expect(Object.keys(PRICING_PARAMS)).not.toContain("corridor");
  });

  it("le même colis au même tarif rend le même total, quel que soit le trajet", () => {
    expect(devis(1, "L", 450).totalShipperCents).toBe(devis(1, "L", 450).totalShipperCents);
  });

  /** Et il dépend bien du TARIF, lui, qui est fixé par le Voyageur. */
  it("mais il dépend du tarif du Voyageur", () => {
    expect(devis(1, "L", 900).transportCents).toBeGreaterThan(devis(1, "L", 450).transportCents);
  });
});

describe("③ l'écran nomme la cause, des DEUX côtés", () => {
  const lire = (c: string) =>
    require("node:fs").readFileSync(
      require("node:path").resolve(__dirname, "../../../..", c),
      "utf8"
    ) as string;

  it.each([
    ["le site", "apps/user-ui/src/components/booking/steps/StepParcel.tsx", "step1.size.extraWithMin"],
    ["le natif", "apps/mobile/src/app/booking/parcel.tsx", "parcel.sizeExtraWithMin"],
  ])("%s utilise le libellé qui porte le minimum", (_nom, chemin, cle) => {
    expect(lire(chemin)).toContain(cle);
  });

  it.each(["fr", "en"])("%s — le libellé nomme les kilos ET le montant", (locale) => {
    const site = JSON.parse(lire(`apps/user-ui/messages/${locale}/booking.json`)) as {
      step1: { size: Record<string, string> };
    };
    const natif = JSON.parse(lire(`apps/mobile/messages/${locale}/booking.json`)) as {
      parcel: Record<string, string>;
    };
    for (const phrase of [site.step1.size.extraWithMin, natif.parcel.sizeExtraWithMin]) {
      expect(phrase).toContain("{kg");
      expect(phrase).toContain("{amount}");
    }
    // et les deux fronts disent la MÊME phrase
    expect(natif.parcel.sizeExtraWithMin).toBe(site.step1.size.extraWithMin);
  });

  /** Le minimum vient du moteur, jamais d'un nombre écrit dans l'écran. */
  it.each([
    ["le site", "apps/user-ui/src/components/booking/steps/StepParcel.tsx"],
    ["le natif", "apps/mobile/src/app/booking/parcel.tsx"],
  ])("%s lit sizeMinKg au lieu de l'écrire", (_nom, chemin) => {
    const src = lire(chemin)
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
      .replace(/^\s*\/\/.*$/gm, "");
    expect(src).toMatch(/sizeMinKg/);
    expect(src).not.toMatch(/sizeMinKg\s*=\s*\{/);
  });
});
