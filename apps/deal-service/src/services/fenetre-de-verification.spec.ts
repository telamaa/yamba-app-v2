/**
 * fenetre-de-verification.spec.ts — R41.14 / D323 : le délai de versement.
 * ========================================================================
 * La fenêtre pendant laquelle l'Expéditeur peut contester — et que le versement
 * du Voyageur attend — valait **4 jours codés en dur**, dans `PAYOUT_DELAY_DAYS`
 * (`booking-state-machine.ts:90`), pendant que `alerts.payoutFailedHours` était,
 * lui, un paramètre réglable en ligne.
 *
 * *Le seuil qui déclenche une alerte était réglable ; celui qui retient
 * l'argent de quelqu'un ne l'était pas.*
 *
 * ── ET LE FRONT VOYAGEUR L'INVENTAIT ───────────────────────────────────────
 * `deal.adapter.ts` déclarait **sa propre copie** de `4` et l'affichait à
 * quatre endroits, dont `DeliverSuccess` qui en dérivait une DATE. Or
 * `payoutDueAt` est déjà servi aux deux vues (`toMilestones`, « jalons communs »)
 * — et **deux consommateurs sur trois faisaient déjà juste** : le suivi
 * Expéditeur (« la fin de fenêtre est SERVIE — jamais recalculée ici ») et
 * l'application native (`remise.ts` : « lu dans la réponse du serveur »).
 *
 * *La doctrine était écrite deux fois, avec sa raison ; le troisième écran n'a
 * jamais suivi.* C'est D97 à l'envers : le jumeau avait raison en premier.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  CarrierBookingViewSchema,
  SETTINGS_CATALOG,
  SETTINGS_DEFAULTS,
  ShipperBookingViewSchema,
  settingDefinition,
} from "@packages/api-contracts";

import { PAYOUT_DELAY_DAYS } from "./booking-state-machine";
import { DEFAULT_VIEW_PARAMS, viewParamsFromSettings } from "./booking-view.mapper";

const RACINE = resolve(__dirname, "../../../..");
const lire = (chemin: string) => readFileSync(resolve(RACINE, chemin), "utf8");
const sansCommentaires = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/^\s*\/\/.*$/gm, "");

const CLE = "dispute.verificationWindowDays";

describe("la fenêtre est un PARAMÈTRE, et son défaut reste la constante", () => {
  it("la clé existe au catalogue, en portée BUSINESS", () => {
    const def = settingDefinition(CLE);
    expect(def).toBeDefined();
    expect(def?.scope).toBe("BUSINESS");
    expect(def?.unit).toBe("days");
  });

  /**
   * *Une règle pure garde sa constante en ARGUMENT PAR DÉFAUT* (D62) : le
   * catalogue ne doit pas CHANGER le comportement, seulement le rendre
   * réglable. Un défaut différent de la constante serait un changement de règle
   * déguisé en paramétrage.
   */
  it("le défaut du catalogue est EXACTEMENT l'ancienne constante", () => {
    expect(SETTINGS_DEFAULTS[CLE]).toBe(PAYOUT_DELAY_DAYS);
    expect(PAYOUT_DELAY_DAYS).toBe(4);
  });

  it("les bornes interdisent une fenêtre absurde", () => {
    const def = settingDefinition(CLE);
    expect(def?.min).toBeGreaterThanOrEqual(1); // zéro jour supprimerait le séquestre
    expect(def?.max).toBeLessThanOrEqual(60); // au-delà, ce n'est plus une vérification
  });

  it("la clé déclare un consommateur réel — sinon elle serait de classe C", () => {
    expect(settingDefinition(CLE)?.consumers).toContain("deal-service");
  });

  it("les vues la lisent, et leur défaut vaut la constante", () => {
    expect(DEFAULT_VIEW_PARAMS.payoutDelayDays).toBe(PAYOUT_DELAY_DAYS);
    const params = viewParamsFromSettings({ ...SETTINGS_DEFAULTS, [CLE]: 9 });
    expect(params.payoutDelayDays).toBe(9);
  });

  /** Le catalogue est la source : la clé doit y être UNE fois, pas deux. */
  it("la clé n'est déclarée qu'une fois au catalogue", () => {
    expect(SETTINGS_CATALOG.filter((d) => d.key === CLE)).toHaveLength(1);
  });
});

describe("le serveur lit le paramètre, et fige l'échéance avec la remise", () => {
  const SERVICE = "apps/deal-service/src/services/deal-transport.service.ts";

  it("il lit la clé au lieu d'appliquer la constante en dur", () => {
    const src = sansCommentaires(lire(SERVICE));
    expect(src).toContain(`["${CLE}"]`);
  });

  /**
   * **NON RÉTROACTIF, et c'est la garde qui compte.** L'échéance est calculée
   * depuis `now` au moment de la remise, et figée dans la transition. Un
   * paramètre qui réécrirait des échéances déjà posées déplacerait de l'argent
   * sans qu'aucune transition ne l'ait décidé — même doctrine que le barème
   * d'annulation (A172) et le snapshot de prix (PRC-08).
   */
  it("l'échéance se calcule depuis l'instant de la remise, et est écrite avec elle", () => {
    const src = sansCommentaires(lire(SERVICE));
    const pos = src.indexOf("const payoutDueAt = new Date(now.getTime()");
    expect(pos).toBeGreaterThan(-1);
    const transition = src.indexOf("applyBookingTransition", pos);
    expect(transition).toBeGreaterThan(pos);
    expect(src.slice(pos, transition)).toMatch(/payoutDueAt/);
  });

  it("la constante reste le repli si la clé manque", () => {
    const src = sansCommentaires(lire(SERVICE));
    expect(src).toMatch(/\?\?\s*PAYOUT_DELAY_DAYS/);
  });
});

describe("le front Voyageur REÇOIT la fenêtre, il ne la déclare plus", () => {
  const ADAPTEUR = "apps/user-ui/src/components/carrier/deal/deal.adapter.ts";
  const SUCCES = "apps/user-ui/src/components/carrier/deal/views/deliver/DeliverSuccess.tsx";

  it("l'adaptateur ne déclare plus aucune constante de délai", () => {
    const src = sansCommentaires(lire(ADAPTEUR));
    expect(src).not.toMatch(/PAYOUT_DELAY_DAYS\s*=/);
    expect(src).toContain("view.payoutDelayDays");
  });

  /**
   * L'écran de succès dérivait la date de `deliveredAt + payoutDelayDays`. Le
   * serveur renvoie `payoutDueAt` dans la MÊME réponse que la remise : *seul le
   * serveur sait quelle fenêtre était en vigueur à cet instant.*
   */
  it("l'écran de succès lit la date SERVIE, sans aucun calcul", () => {
    const src = sansCommentaires(lire(SUCCES));
    expect(src).toContain("new Date(payoutDueAt)");
    expect(src).not.toMatch(/payoutDelayDays\s*\*/);
    expect(src).not.toMatch(/24\s*\*\s*3600/);
  });

  /**
   * Les deux consommateurs qui faisaient DÉJÀ juste restent justes : si l'un
   * d'eux se mettait à recalculer, la fiche le dirait. *On garde la doctrine,
   * pas seulement le correctif du jour.*
   */
  it.each([
    ["le suivi Expéditeur (site)", "apps/user-ui/src/components/booking/booking-tracker/views/report/BookingReportDesktop.tsx"],
    ["la remise (natif)", "apps/mobile/src/lib/remise.ts"],
  ])("%s lit toujours payoutDueAt", (_nom, chemin) => {
    expect(sansCommentaires(lire(chemin))).toContain("payoutDueAt");
  });
});

/**
 * D325 — LES DEUX CÔTÉS D'UN MÊME DEAL REÇOIVENT LE MÊME NOMBRE.
 *
 * D323 avait servi la fenêtre au Voyageur seul. La vue Expéditeur portait
 * `payoutDueAt` (la DATE, qui n'existe qu'après la remise) et pas la RÈGLE — or
 * les cinq écrans qui annonçaient « trois jours » sont les SIENS.
 *
 * *Servir un nombre à un seul des deux côtés d'un même deal, c'est garantir
 * qu'ils liront deux choses.*
 */
describe("la fenêtre est servie aux DEUX rôles", () => {
  it("les deux vues du contrat portent le champ", () => {
    expect(ShipperBookingViewSchema.shape.payoutDelayDays).toBeDefined();
    expect(CarrierBookingViewSchema.shape.payoutDelayDays).toBeDefined();
  });

  /**
   * Requis des deux côtés, sans valeur par défaut : *un repli qui recalculerait
   * serait le défaut de D323 qui revient.* Un champ optionnel obligerait chaque
   * écran à inventer un nombre quand il manque — c'est-à-dire à recommencer.
   */
  it.each([
    ["Expéditeur", ShipperBookingViewSchema],
    ["Voyageur", CarrierBookingViewSchema],
  ])("la vue %s le refuse absent", (_role, schema) => {
    const resultat = schema.safeParse({});
    expect(resultat.success).toBe(false);
    const chemins = resultat.success
      ? []
      : resultat.error.issues.map((i) => i.path.join("."));
    expect(chemins).toContain("payoutDelayDays");
  });

  it("les deux constructeurs de vue le posent depuis les MÊMES params", () => {
    const src = sansCommentaires(lire("apps/deal-service/src/services/booking-view.mapper.ts"));
    // Deux fois `params.payoutDelayDays` : une par rôle. Un seul des deux
    // serait exactement le défaut que ce lot corrige.
    expect(src.match(/payoutDelayDays:\s*params\.payoutDelayDays/g)).toHaveLength(2);
  });
});
