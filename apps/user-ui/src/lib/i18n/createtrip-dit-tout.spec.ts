import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { messagesDuDomaine, traducteurDeFiche } from "@/lib/i18n/traducteur-de-fiche";
import { buildCreateTripCopy, getCategoryOptions } from "@/components/trips/create/create-trip.copy";

/**
 * createtrip-dit-tout.spec.ts — LE CONTRAT DE L'ASSISTANT, ET LE PIÈGE POSITIONNEL (R72 ③).
 * =========================================================================================
 * Deux gardes, nées du même lot : celle du **contrat** (chaque propriété de
 * `CreateTripCopy` trouve son message) et celle de la **mécanique** qui sert
 * ces messages, dont R72 ③ a découvert qu'elle est **positionnelle**.
 */

const RACINE = resolve(__dirname, "../../..");

describe("⛔ chaque propriété de l'assistant trouve son message, dans les DEUX langues", () => {
  /**
   * `buildCreateTripCopy` jette si un message manque (`traducteurDeFiche` est
   * strict exprès). **Construire l'objet EST donc le test** : une clé absente
   * ne rendrait pas le chemin de la clé à l'écran — défaut D83 — elle ferait
   * échouer ici.
   */
  it.each([["fr"], ["en"]] as const)("%s : l'objet se construit en entier", (langue) => {
    const copy = buildCreateTripCopy(traducteurDeFiche("createTrip", langue) as never, langue === "fr" ? "fr-FR" : "en-GB");
    expect(Object.keys(copy).length).toBeGreaterThanOrEqual(130);
    // Et toute valeur simple est une chaîne NON VIDE : un message présent mais
    // vide passerait la construction et laisserait un trou à l'écran.
    const vides = Object.entries(copy)
      .filter(([, v]) => typeof v === "string" && v.trim() === "")
      .map(([k]) => k);
    expect(vides).toEqual([]);
  });

  it.each([["fr"], ["en"]] as const)("%s : les douze catégories aussi", (langue) => {
    const options = getCategoryOptions(traducteurDeFiche("createTrip", langue) as never);
    expect(options).toHaveLength(12);
    for (const o of options) expect(o.label.trim().length).toBeGreaterThan(1);
  });

  it("⛔ les fonctions PARAMÉTRÉES déclarent bien leur paramètre dans le message", () => {
    // Un `{kg}` oublié dans la traduction rendrait une phrase sans son nombre —
    // vraie en apparence, fausse en information.
    const attendus: Record<string, string[]> = {
      docLimitReached: ["n"], priceAnchor: ["median", "low", "high"], applyAdvised: ["value"],
      shipperPays: ["kg", "total"], surchargeInMoney: ["amount", "kg"], bagConsumes: ["kg"],
      factorBase: ["v"], factorBaseCorridor: ["v", "corridor"], minParcelPrice: ["kg"],
      familiesAllAccepted: ["count"], bagNeedsCapacity: ["kg"], netGainTitle: ["kg"],
      availableKg: ["kg"], otherCity: ["city", "expected"], flexRadius: ["km"],
    };
    const manquants: string[] = [];
    for (const langue of ["fr", "en"] as const) {
      const m = messagesDuDomaine("createTrip", langue) as Record<string, string>;
      for (const [cle, params] of Object.entries(attendus)) {
        for (const p of params) {
          if (!(m[cle] ?? "").includes(`{${p}}`)) manquants.push(`${langue}/${cle} → {${p}}`);
        }
      }
    }
    expect(manquants).toEqual([]);
  });

  it("⛔ aucune clé ne contient un POINT — next-intl refuse le namespace entier", () => {
    // Piège documenté du dépôt : une clé pointée fait échouer le rendu de TOUT
    // le domaine, pas seulement de la clé.
    const pointees: string[] = [];
    const parcourir = (noeud: Record<string, unknown>, prefixe: string) => {
      for (const [cle, valeur] of Object.entries(noeud)) {
        if (cle.includes(".")) pointees.push(`${prefixe}${cle}`);
        if (valeur && typeof valeur === "object") parcourir(valeur as Record<string, unknown>, `${prefixe}${cle}.`);
      }
    };
    for (const langue of ["fr", "en"] as const) parcourir(messagesDuDomaine("createTrip", langue), `${langue}/`);
    expect(pointees).toEqual([]);
  });
});

describe("⛔ LE PIÈGE POSITIONNEL DE `request.ts` — découvert par R72 ③", () => {
  /**
   * `i18n/request.ts` fait un `const [a, b, c] = await Promise.all([import(a),
   * import(b), import(c)])` sur **35 domaines**. Le lien entre un nom et son
   * fichier n'est donc **que la POSITION** : insérer un import sans insérer le
   * nom au même rang **servirait silencieusement le mauvais dictionnaire** à
   * tous les domaines suivants.
   *
   * Rien ne le dirait — ni `tsc` (tous les modules ont la même forme), ni le
   * miroir FR/EN (les fichiers seraient intacts), ni le harnais (aucun rendu).
   * *Un couplage par position sur trente-cinq entrées est une bombe à
   * retardement silencieuse.*
   */
  const source = () => readFileSync(resolve(RACINE, "src/i18n/request.ts"), "utf8");

  const normalise = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

  it("la lecture fonctionne — sinon le balayage est vert pour rien", () => {
    expect(source()).toContain("Promise.all");
    expect(source()).toContain("createTrip");
  });

  it("⛔ chaque nom destructuré correspond au fichier importé au MÊME rang", () => {
    const src = source();
    const bloc = src.slice(src.indexOf("const ["), src.indexOf("] = await"));
    const noms = [...bloc.matchAll(/^\s+([a-zA-Z][a-zA-Z0-9]*),/gm)].map((m) => m[1]);
    const fichiers = [...src.matchAll(/messages\/\$\{locale\}\/([a-zA-Z0-9-]+)\.json/g)].map((m) => m[1]);

    expect(noms.length).toBeGreaterThanOrEqual(30);
    expect(noms).toHaveLength(fichiers.length);

    const decalages: string[] = [];
    noms.forEach((nom, i) => {
      if (normalise(nom) !== normalise(fichiers[i])) {
        decalages.push(`rang ${i} : « ${nom} » ↔ « ${fichiers[i]}.json »`);
      }
    });
    expect(decalages).toEqual([]);
  });

  it("et chaque nom est RENDU sous le même nom dans l'objet `messages`", () => {
    // Troisième endroit où le nom doit figurer : destructuration, import, retour.
    const src = source();
    const bloc = src.slice(src.indexOf("const ["), src.indexOf("] = await"));
    const noms = [...bloc.matchAll(/^\s+([a-zA-Z][a-zA-Z0-9]*),/gm)].map((m) => m[1]);
    const absents = noms.filter((n) => !new RegExp(`\\b${n}:\\s*${n}\\.default`).test(src));
    expect(absents).toEqual([]);
  });
});
