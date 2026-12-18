/**
 * une-prolongation-reglee.spec.ts — une règle, un calcul, un réglage (D216)
 * ==========================================================================
 * **LA RÈGLE DE D198 AVAIT ZÉRO APPELANT DE PRODUCTION.**
 *
 * `echeanceApresProlongation` vit dans `@packages/alertes/cycle-de-vie`, tout
 * en UTC, avec un commentaire qui explique pourquoi : *« `setMonth` et
 * `getMonth` travaillent en heure LOCALE, et les mélanger coûte un jour deux
 * fois par an »*. Balayé le 05/12 : **elle n'était appelée que par sa propre
 * fiche.** L'endpoint réel appelait `computeExtendedExpiresAt`, qui
 * recalculait en heure locale avec une **seconde constante**.
 *
 * *Une source de vérité qu'on n'importe pas est un commentaire* (D110) — et
 * celle-ci avouait elle-même être « recopiée » de l'autre.
 *
 * ── L'ORDRE DU LOT ──────────────────────────────────────────────────────────
 * On rend la valeur **correcte**, puis **partagée** (D215), puis **réglable**.
 * Brancher un paramètre sur un calcul faux n'aurait fait que rendre l'erreur
 * configurable.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { PREAVIS_EN_JOURS, PROLONGATION_EN_MOIS, echeanceApresProlongation } from "@packages/alertes/cycle-de-vie";
import { SETTINGS_CATALOG } from "@packages/api-contracts";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const RACINE = resolve(__dirname, "../../../..");
const lire = (chemin: string) => readFileSync(join(RACINE, chemin), "utf8");

const HELPER = sansCommentaires(lire("apps/auth-service/src/utils/saved-route.helper.ts"));
const CONTROLEUR = sansCommentaires(lire("apps/auth-service/src/controller/saved-route.controller.ts"));

describe("① un seul calcul d'échéance, et c'est le partagé", () => {
  it("le helper n'a plus de constante à lui", () => {
    expect(HELPER).not.toMatch(/DEFAULT_TTL_MONTHS/);
  });

  it("il appelle la règle partagée", () => {
    expect(HELPER).toContain("@packages/alertes/cycle-de-vie");
    expect(HELPER).toContain("echeanceApresProlongation(");
  });

  it("et plus AUCUN accesseur de date en heure locale", () => {
    // `setMonth`, `getMonth`, `setDate`, `getDate` : les mélanger avec leurs
    // jumeaux UTC coûte un jour deux fois par an (D197).
    expect(HELPER).not.toMatch(/\.setMonth\(|\.getMonth\(|\.setDate\(|\.getDate\(/);
  });

  it("la règle partagée reste tout en UTC", () => {
    const regle = sansCommentaires(lire("packages/libs/alertes/cycle-de-vie.ts"));
    const corps = regle.slice(regle.indexOf("export function echeanceApresProlongation"));
    expect(corps.slice(0, 400)).toMatch(/setUTCMonth|getUTCMonth/);
    expect(corps.slice(0, 400)).not.toMatch(/\.setMonth\(|\.getMonth\(/);
  });
});

describe("② le recâblage D62, à la lettre de sa règle", () => {
  const cle = (k: string) => SETTINGS_CATALOG.find((d) => d.key === k);

  it.each([
    ["savedroutes.extensionMonths", "BUSINESS", PROLONGATION_EN_MOIS],
    ["savedroutes.expiryNoticeDays", "OPERATIONS", PREAVIS_EN_JOURS],
  ])("« %s » est au catalogue, portée %s, défaut = la constante", (k, scope, valeur) => {
    const d = cle(k);
    expect(`${k} → ${d === undefined ? "ABSENTE" : "présente"}`).toBe(`${k} → présente`);
    expect(d!.scope).toBe(scope);
    // *La constante du module pur EST le défaut* — D62 : « une règle pure garde
    // sa constante comme argument par défaut ».
    expect(d!.default).toBe(valeur);
  });

  it("chaque clé a un consommateur réel — sinon elle est de classe C", () => {
    for (const k of ["savedroutes.extensionMonths", "savedroutes.expiryNoticeDays"]) {
      expect(cle(k)!.consumers.length).toBeGreaterThan(0);
    }
  });

  it("la règle pure prend la valeur en ARGUMENT PAR DÉFAUT, elle ne la lit pas", () => {
    // Un module pur qui lirait `platformSettings` cesserait d'être pur et ne
    // pourrait plus être joué par le harnais `node` d'A223.
    const regle = lire("packages/libs/alertes/cycle-de-vie.ts");
    expect(regle).not.toMatch(/platformSettings|settings\.get/);
    expect(regle).toMatch(/prolongationEnMois: number = PROLONGATION_EN_MOIS/);
    expect(regle).toMatch(/preavisEnJours: number = PREAVIS_EN_JOURS/);
  });

  it("…et le préavis se TRANSMET jusqu'à la décision", () => {
    // `expireBientot` avait déjà la bonne forme ; `doitEtrePrevenue` ne lui
    // passait rien, donc aucun réglage n'aurait pu l'atteindre.
    const regle = sansCommentaires(lire("packages/libs/alertes/cycle-de-vie.ts"));
    expect(regle).toContain("expireBientot(alerte, maintenant, preavisEnJours)");
  });
});

describe("③ le serveur applique, et il DIT ce qu'il a appliqué", () => {
  it("l'endpoint lit le réglage", () => {
    expect(CONTROLEUR).toContain("platformSettings()");
    expect(CONTROLEUR).toContain('"savedroutes.extensionMonths"');
  });

  it("la réponse porte la durée appliquée", () => {
    expect(CONTROLEUR).toContain("extendedByMonths: prolongationEnMois");
  });

  it("et son message ne réécrit plus le nombre", () => {
    expect(CONTROLEUR).not.toMatch(/extended by 6 months/);
  });
});

describe("④ l'alias de paquet est déclaré là où il est importé", () => {
  it("`auth-service` a l'alias explicite dans son webpack", () => {
    /**
     * Le joker `@packages` rendrait `packages/alertes/…`, pas
     * `packages/libs/alertes/…` : l'import **compile** et le service **plante
     * au démarrage**. trip-service le porte depuis D198 ; celui-ci l'a reçu.
     * *Un typecheck vert n'est pas un service qui démarre.*
     */
    const webpack = lire("apps/auth-service/webpack.config.js");
    expect(webpack).toContain('"@packages/alertes/cycle-de-vie"');
  });
});

describe("⑤ la règle partagée calcule juste", () => {
  it("six mois depuis décembre tombent en juin, à la même heure UTC", () => {
    const depuis = new Date("2026-12-05T12:00:00.000Z");
    expect(echeanceApresProlongation(depuis).toISOString()).toBe("2027-06-05T12:00:00.000Z");
  });

  it("et la durée réglée est respectée", () => {
    const depuis = new Date("2026-12-05T12:00:00.000Z");
    expect(echeanceApresProlongation(depuis, 12).toISOString()).toBe("2027-12-05T12:00:00.000Z");
  });
});
