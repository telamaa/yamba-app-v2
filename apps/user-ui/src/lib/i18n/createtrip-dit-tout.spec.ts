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
    const copy = buildCreateTripCopy(traducteurDeFiche("createTrip", langue) as never);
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

  /**
   * Les paramètres de chaque message, et surtout **ce qu'ils transportent**.
   *
   * `nombre: true` = l'appelant passe un **nombre brut** ; le gabarit doit alors
   * l'ANNONCER (`{kg, number}`), sinon ICU ne le met pas en forme du tout et
   * « 2.3 kg » s'affiche en plein français (D108). `nombre: false` = la valeur
   * arrive **déjà mise en forme** (un montant placé par `Intl`, un nom de ville) ;
   * l'annoncer comme un nombre la rendrait `NaN`.
   *
   * ⛔ **Les deux erreurs sont symétriques, et cette table est le seul endroit du
   * dépôt qui dise laquelle est laquelle pour ce domaine.** Le premier jet du lot
   * a commis la première sur sept clés ; la garde des deux fronts l'a dit.
   */
  const PARAMETRES: Record<string, Array<[string, boolean]>> = {
    docLimitReached: [["n", true]],
    priceAnchor: [["median", false], ["low", false], ["high", false]],
    applyAdvised: [["value", false]],
    shipperPays: [["kg", true], ["total", false]],
    surchargeInMoney: [["amount", false], ["kg", true]],
    surchargeShort: [["pct", true]],
    bagConsumes: [["kg", true]],
    factorBase: [["v", false]],
    factorBaseCorridor: [["v", false], ["corridor", false]],
    minParcelPrice: [["kg", true]],
    familiesAllAccepted: [["count", true]],
    bagNeedsCapacity: [["kg", true]],
    netGainTitle: [["kg", true]],
    availableKg: [["kg", true]],
    otherCity: [["city", false], ["expected", false]],
    flexRadius: [["km", true]],
  };

  it("⛔ les fonctions PARAMÉTRÉES déclarent bien leur paramètre dans le message", () => {
    // Un `{kg}` oublié dans la traduction rendrait une phrase sans son nombre —
    // vraie en apparence, fausse en information.
    const manquants: string[] = [];
    for (const langue of ["fr", "en"] as const) {
      const m = messagesDuDomaine("createTrip", langue) as Record<string, string>;
      for (const [cle, params] of Object.entries(PARAMETRES)) {
        for (const [p] of params) {
          if (!new RegExp(`\\{\\s*${p}\\s*(,|\\})`).test(m[cle] ?? "")) {
            manquants.push(`${langue}/${cle} → {${p}}`);
          }
        }
      }
    }
    expect(manquants).toEqual([]);
  });

  it("⛔ un NOMBRE BRUT est annoncé `{x, number}`, une chaîne déjà mise en forme ne l'est pas", () => {
    // D108, et les deux sens comptent : un nombre nu n'est pas mis en forme, une
    // chaîne annoncée comme nombre rend `NaN`.
    const fautes: string[] = [];
    for (const langue of ["fr", "en"] as const) {
      const m = messagesDuDomaine("createTrip", langue) as Record<string, string>;
      for (const [cle, params] of Object.entries(PARAMETRES)) {
        for (const [p, estUnNombre] of params) {
          const annonce = new RegExp(`\\{\\s*${p}\\s*,\\s*number\\s*\\}`).test(m[cle] ?? "");
          if (estUnNombre && !annonce) fautes.push(`${langue}/${cle} : {${p}} NU alors que l'appelant passe un nombre`);
          if (!estUnNombre && annonce) fautes.push(`${langue}/${cle} : {${p}, number} alors que la valeur arrive déjà mise en forme`);
        }
      }
    }
    expect(fautes).toEqual([]);
  });

  it("et le séparateur décimal suit bien la langue à travers ce traducteur", () => {
    // Contre-test du traducteur de fiche lui-même : sans lui, les deux fiches
    // ci-dessus pourraient être vertes sur un rendu que personne ne produit.
    const fr = traducteurDeFiche("createTrip", "fr");
    const en = traducteurDeFiche("createTrip", "en");
    expect(fr("availableKg", { kg: 2.3 })).toContain("2,3");
    expect(en("availableKg", { kg: 2.3 })).toContain("2.3");
    // Et le pourcentage : l'espace avant « % » est une convention FRANÇAISE.
    expect(fr("surchargeShort", { pct: 15 })).toBe("+15 %");
    expect(en("surchargeShort", { pct: 15 })).toBe("+15%");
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
