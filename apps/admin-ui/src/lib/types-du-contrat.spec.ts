import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";

/**
 * types-du-contrat.spec.ts — 397 LIGNES ÉCRITES À LA MAIN, CONFRONTÉES (R73.2).
 * =============================================================================
 * `apps/admin-ui/src/lib/types.ts` décrit à la main ce que les API servent,
 * alors que **les cinq contrats OpenAPI sont GÉNÉRÉS depuis Zod** et que le
 * contexte `Contrats OpenAPI (generate + diff)` est **REQUIS**. *Une source de
 * vérité que l'on n'importe pas est un commentaire* (D110) — et **un fichier
 * sur 66** d'`admin-ui` importe `@packages/api-contracts`.
 *
 * ── POURQUOI CONFRONTER PLUTÔT QUE GÉNÉRER ──────────────────────────────────
 * Générer les types demanderait une dépendance de plus et une étape de build,
 * sur un dépôt qui vient de prouver toute la journée que des gardes à **zéro
 * dépendance** suffisent. La confrontation attrape la **dérive**, qui est le
 * seul risque réel — un type faux est un type qui a cessé de correspondre.
 *
 * ── ⛔ ON DEMANDE À L'ANALYSEUR, JAMAIS À UNE EXPRESSION RÉGULIÈRE ───────────
 * **Payé le 18/12/2026, dans ce lot même.** Un premier jet découpait les types
 * avec `^export type X = \{(.*?)^\};` et a rendu **« 52 divergences sur 73 »**,
 * toutes attribuées au même service, avec des listes de champs identiques qui
 * se répétaient. La vérité, mesurée avec `ts.createSourceFile` : **UNE seule**.
 * La regex avalait plusieurs déclarations d'un coup.
 *
 * *Un outil de mesure qui échoue en silence rend un résultat qui ressemble à un
 * constat* — troisième morsure de la journée, et la plus grosse : j'ai failli
 * rapporter cinquante et une dérives inexistantes. Même leçon que R64, où le
 * dépouilleur de commentaires a dû apprendre à lire les littéraux plutôt qu'à
 * deviner.
 *
 * ── CE QUE LA CONFRONTATION A TROUVÉ ────────────────────────────────────────
 * `SettingsWriteResponse` : le serveur sert **`skipped`**, le site ne le
 * déclarait pas **et ne le lisait nulle part**. À la remise par défaut, les
 * clés hors du périmètre de l'opérateur sont **ignorées et nommées** —
 * l'écran annonçait « n paramètre(s) remis par défaut » et **taisait les
 * autres**. Corrigé dans ce lot.
 */

const RACINE = resolve(__dirname, "../../../..");
const SERVICES = ["trip-service", "deal-service", "notification-service", "message-service", "auth-service"] as const;

/** Les alias de type dont le corps est un littéral d'objet, lus par l'ANALYSEUR. */
function typesDuSite(): Map<string, string[]> {
  const src = readFileSync(resolve(__dirname, "types.ts"), "utf8");
  const sf = ts.createSourceFile("types.ts", src, ts.ScriptTarget.Latest, true);
  const out = new Map<string, string[]>();
  sf.forEachChild((n) => {
    if (!ts.isTypeAliasDeclaration(n) || !ts.isTypeLiteralNode(n.type)) return;
    const champs = n.type.members
      .filter(ts.isPropertySignature)
      .map((m) => (ts.isIdentifier(m.name) || ts.isStringLiteral(m.name) ? m.name.text : null))
      .filter((x): x is string => x !== null)
      .sort();
    out.set(n.name.text, champs);
  });
  return out;
}

/** Tous les schémas des cinq contrats, un nom pouvant exister dans plusieurs. */
function schemasDesContrats(): Map<string, { service: string; props: string[] }[]> {
  const out = new Map<string, { service: string; props: string[] }[]>();
  for (const service of SERVICES) {
    const doc = JSON.parse(readFileSync(resolve(RACINE, `apps/${service}/openapi.json`), "utf8")) as {
      components?: { schemas?: Record<string, { properties?: Record<string, unknown> }> };
    };
    for (const [nom, schema] of Object.entries(doc.components?.schemas ?? {})) {
      if (!out.has(nom)) out.set(nom, []);
      out.get(nom)!.push({ service, props: Object.keys(schema.properties ?? {}).sort() });
    }
  }
  return out;
}

/**
 * Un nom peut exister dans plusieurs contrats — comparer contre un HOMONYME
 * invente une dérive. On retient le schéma qui partage le plus de champs.
 */
function schemaLePlusProche(nom: string, champs: string[]) {
  const cands = schemasDesContrats().get(nom);
  if (!cands) return null;
  let meilleur: { service: string; props: string[]; commun: number } | null = null;
  for (const c of cands) {
    if (c.props.length === 0) continue;
    const commun = c.props.filter((p) => champs.includes(p)).length;
    if (!meilleur || commun > meilleur.commun) meilleur = { ...c, commun };
  }
  return meilleur;
}

/**
 * Les écarts ASSUMÉS, avec leur raison. ⚠️ Vide pour l'instant, **et c'est le
 * résultat de la mesure, pas une facilité** : les 57 types comparés
 * correspondent au champ près une fois `skipped` déclaré.
 */
const ECARTS_ASSUMES: Record<string, string> = {};

describe("⛔ les types du back-office correspondent aux contrats OpenAPI", () => {
  it("la lecture par l'ANALYSEUR fonctionne — sinon tout le reste est vert pour rien", () => {
    const sites = typesDuSite();
    expect(sites.size).toBeGreaterThanOrEqual(50);
    expect(sites.get("SettingsWriteResponse")).toContain("skipped");
    expect(schemasDesContrats().size).toBeGreaterThanOrEqual(300);
  });

  it("assez de types sont RÉELLEMENT comparés — un balayage vide est vert pour la pire des raisons", () => {
    const sites = typesDuSite();
    const compares = [...sites].filter(([nom, champs]) => schemaLePlusProche(nom, champs) !== null);
    expect(compares.length).toBeGreaterThanOrEqual(40);
  });

  it("⛔ aucun champ SERVI par un contrat n'est absent du type — sinon l'écran ne peut pas le voir", () => {
    // C'est le sens qui a trouvé `skipped` : le serveur dit quelque chose, et
    // le site est structurellement incapable de l'entendre.
    const manquants: string[] = [];
    for (const [nom, champs] of typesDuSite()) {
      if (nom in ECARTS_ASSUMES) continue;
      const s = schemaLePlusProche(nom, champs);
      if (!s) continue;
      const absents = s.props.filter((p) => !champs.includes(p));
      if (absents.length) manquants.push(`${nom} (${s.service}) → ${absents.join(", ")}`);
    }
    expect(manquants).toEqual([]);
  });

  it("⛔ et aucun champ DÉCLARÉ n'est absent du contrat — sinon l'écran lit un `undefined`", () => {
    const fantomes: string[] = [];
    for (const [nom, champs] of typesDuSite()) {
      if (nom in ECARTS_ASSUMES) continue;
      const s = schemaLePlusProche(nom, champs);
      if (!s) continue;
      const inventes = champs.filter((c) => !s.props.includes(c));
      if (inventes.length) fantomes.push(`${nom} (${s.service}) → ${inventes.join(", ")}`);
    }
    expect(fantomes).toEqual([]);
  });

  it("un écart assumé porte une RAISON, et son type existe encore", () => {
    // *Une exception sans raison est une omission déguisée*, et *une exception
    // qui survit à son objet est un mensonge archivé* (A224 lot 5).
    const sites = typesDuSite();
    for (const [nom, raison] of Object.entries(ECARTS_ASSUMES)) {
      expect(raison.length).toBeGreaterThan(20);
      expect(sites.has(nom)).toBe(true);
    }
  });
});
