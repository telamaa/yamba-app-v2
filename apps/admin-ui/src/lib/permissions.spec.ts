import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { ADMIN_ROLES, can, isSuperAdmin, ROLE_LABEL, type AdminPermission, type AdminRole } from "@/lib/permissions";

/**
 * permissions.spec.ts — LE MIROIR QUI DÉCIDE CE QU'UN OPÉRATEUR PEUT FAIRE (R73.2).
 * =================================================================================
 * `apps/admin-ui/src/lib/permissions.ts` porte, **en première ligne de son
 * en-tête**, l'aveu de ce qu'il est : *« Miroir de ADMIN_PERMISSIONS
 * (packages/libs/api-contracts/src/admin/admin-users.schema.ts) »*. **32
 * permissions, chacune avec sa liste de rôles, recopiées à la main — et rien
 * ne le vérifiait.**
 *
 * Confronté le 18/12/2026 : **32 contre 32, le miroir est EXACT.** C'est
 * exactement la forme du 47 contre 47 d'`ACTION_LABEL` (D356) : *juste
 * aujourd'hui, maintenu à la main, gardé par personne.*
 *
 * ── CE QUE COÛTE UNE DÉRIVE, ET POURQUOI ELLE EST SILENCIEUSE ───────────────
 * Elle casse dans **deux sens opposés**, et aucun ne lève d'erreur :
 *   · le front **montre** une action que le serveur refuse → l'opérateur clique
 *     et reçoit un 403 qu'il ne comprend pas ;
 *   · le front **cache** une action que le serveur autorise → **une capacité
 *     disparaît sans que personne ne s'en aperçoive**, et c'est le pire des
 *     deux : il n'y a ni erreur, ni plainte, ni trace.
 *
 * ── ON LIT LE CONTRAT, ON NE L'IMPORTE PAS ──────────────────────────────────
 * `readFileSync`, jamais un `import` : *un `import` au travers d'une frontière
 * de projet est une dépendance de BUILD* (D93, 53,6 s mesurées), et `admin-ui`
 * n'importe **aucun** `@packages`. Même forme que les cinq fiches de parité des
 * fronts.
 */

const CONTRAT = resolve(
  __dirname,
  "../../../../packages/libs/api-contracts/src/admin/admin-users.schema.ts"
);
const FRONT = resolve(__dirname, "permissions.ts");

/** Une table `"clé": ["RÔLE", …]` lue dans un fichier source, bornée à son bloc. */
function tableDesRoles(chemin: string, debut: string, fin: string): Record<string, string[]> {
  const source = readFileSync(chemin, "utf8");
  const i = source.indexOf(debut);
  if (i < 0) throw new Error(`ancre « ${debut} » introuvable dans ${chemin}`);
  const j = source.indexOf(fin, i);
  if (j < 0) throw new Error(`fin « ${fin} » introuvable dans ${chemin}`);
  const bloc = source.slice(i, j);
  const table: Record<string, string[]> = {};
  for (const m of bloc.matchAll(/"([a-z][a-zA-Z.]+)"\s*:\s*\[([^\]]*)\]/g)) {
    table[m[1]] = m[2]
      .split(",")
      .map((r) => r.trim().replace(/"/g, ""))
      .filter((r) => r !== "")
      .sort();
  }
  return table;
}

const serveur = () => tableDesRoles(CONTRAT, "export const ADMIN_PERMISSIONS = {", "\n} as const;");
const siteAdmin = () => tableDesRoles(FRONT, "const MATRIX", "\n};");

describe("⛔ le miroir des permissions est EXACT, dans les deux sens", () => {
  it("la lecture fonctionne — sinon tout ce qui suit est vert pour rien", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(Object.keys(serveur()).length).toBeGreaterThanOrEqual(30);
    expect(Object.keys(siteAdmin()).length).toBeGreaterThanOrEqual(30);
    expect(serveur()["disputes.decide"]).toEqual(["MEDIATOR"]);
  });

  it("⛔ les deux portent EXACTEMENT les mêmes permissions", () => {
    // On compare deux LISTES, jamais deux totaux (D164) : un nom ajouté d'un
    // côté et un autre retiré de l'autre donneraient le même compte.
    expect(Object.keys(siteAdmin()).sort()).toEqual(Object.keys(serveur()).sort());
  });

  it("⛔ et pour CHAQUE permission, la même liste de rôles", () => {
    const divergences: string[] = [];
    const s = serveur();
    const f = siteAdmin();
    for (const cle of Object.keys(s)) {
      if (JSON.stringify(f[cle]) !== JSON.stringify(s[cle])) {
        divergences.push(`${cle} — site ${JSON.stringify(f[cle])} contre serveur ${JSON.stringify(s[cle])}`);
      }
    }
    expect(divergences).toEqual([]);
  });

  it("le type `AdminPermission` du site couvre toutes les clés du contrat", () => {
    // `tsc` ne peut pas le voir : le type est écrit à la main, pas dérivé.
    const union = readFileSync(FRONT, "utf8");
    const manquantes = Object.keys(serveur()).filter((c) => !union.includes(`"${c}"`));
    expect(manquantes).toEqual([]);
  });

  it("les six profils du site sont ceux du contrat", () => {
    const source = readFileSync(CONTRAT, "utf8");
    const roles = [...new Set(Object.values(serveur()).flat())];
    for (const r of roles) expect(ADMIN_ROLES).toContain(r as AdminRole);
    // SUPER_ADMIN n'apparaît dans AUCUNE liste (il court-circuite) : il doit
    // quand même être connu du site, sinon la page des profils l'ignore.
    expect(ADMIN_ROLES).toContain("SUPER_ADMIN");
    expect(source).toContain("SUPER_ADMIN");
  });

  it("chaque profil porte un libellé — un identifiant technique ne s'affiche pas", () => {
    // Famille D83 : un code montré tel quel fait lire de la technique à un humain.
    for (const r of ADMIN_ROLES) {
      expect(typeof ROLE_LABEL[r]).toBe("string");
      expect(ROLE_LABEL[r].length).toBeGreaterThan(3);
      expect(ROLE_LABEL[r]).not.toBe(r);
    }
  });
});

describe("⛔ `can` — le court-circuit, le cumul, et le refus par défaut", () => {
  it("SUPER_ADMIN passe partout, y compris sur les permissions à liste VIDE", () => {
    // `admins.manage`, `refunds.manual.apply` et `settings.business.write` ont
    // une liste vide : elles sont réservées au SUPER_ADMIN, et c'est une RÈGLE,
    // pas un oubli de remplissage.
    const videsCotéServeur = Object.entries(serveur())
      .filter(([, roles]) => roles.length === 0)
      .map(([cle]) => cle);
    expect(videsCotéServeur.length).toBeGreaterThan(0);
    for (const cle of videsCotéServeur) {
      expect(can("SUPER_ADMIN", cle as AdminPermission)).toBe(true);
      for (const r of ADMIN_ROLES.filter((x) => x !== "SUPER_ADMIN")) {
        expect(can(r, cle as AdminPermission)).toBe(false);
      }
    }
  });

  it("le même court-circuit existe côté SERVEUR — sinon les deux divergent sur le cas le plus puissant", () => {
    const source = readFileSync(CONTRAT, "utf8");
    const corps = source.slice(source.indexOf("export function adminRoleAllows"));
    expect(corps).toContain('role === "SUPER_ADMIN"');
  });

  it("les profils CUMULÉS donnent l'UNION des permissions (C-PR3bis, D60 1A)", () => {
    expect(can(["SUPPORT", "FINANCE"], "finances.export")).toBe(true); // de FINANCE
    expect(can(["SUPPORT", "FINANCE"], "tickets.review")).toBe(true); // de SUPPORT
    expect(can(["SUPPORT", "FINANCE"], "disputes.decide")).toBe(false); // d'aucun des deux
  });

  it("accepte encore un profil SEUL — les anciens écrans passent un scalaire", () => {
    expect(can("MEDIATOR", "disputes.decide")).toBe(true);
    expect(can(["MEDIATOR"], "disputes.decide")).toBe(true);
  });

  it("⛔ refuse par DÉFAUT : aucun profil, liste vide, valeur absente", () => {
    // *Une barrière d'accès doit échouer du côté où l'erreur ne coûte rien.*
    for (const absent of [null, undefined, [] as AdminRole[]]) {
      expect(can(absent, "users.read")).toBe(false);
      expect(can(absent, "admins.manage")).toBe(false);
      expect(isSuperAdmin(absent)).toBe(false);
    }
  });

  it("`isSuperAdmin` ne dit oui qu'au SUPER_ADMIN", () => {
    expect(isSuperAdmin("SUPER_ADMIN")).toBe(true);
    expect(isSuperAdmin(["OPS", "SUPER_ADMIN"])).toBe(true);
    for (const r of ADMIN_ROLES.filter((x) => x !== "SUPER_ADMIN")) {
      expect(isSuperAdmin(r)).toBe(false);
    }
  });
});

describe("les permissions les plus lourdes sont épinglées NOMMÉMENT", () => {
  /**
   * Ces quatre-là décident de l'argent, de l'accès aux données personnelles et
   * de l'effacement d'un compte. Une fiche qui ne nomme personne garde une
   * forme ; celle-ci garde **des règles métier**, et elles doivent rougir si
   * quelqu'un les élargit — même par mégarde, même côté serveur.
   */
  it("effacer un compte : PRIVACY (ou SUPER_ADMIN), personne d'autre", () => {
    expect(serveur()["users.erase"]).toEqual(["PRIVACY"]);
    expect(can("MEDIATOR", "users.erase")).toBe(false);
    expect(can("SUPPORT", "users.erase")).toBe(false);
  });

  it("exporter des données NOMINATIVES : PRIVACY (ou SUPER_ADMIN) — A143", () => {
    expect(serveur()["exports.personal"]).toEqual(["PRIVACY"]);
    expect(can("FINANCE", "exports.personal")).toBe(false);
  });

  it("APPLIQUER un remboursement manuel : SUPER_ADMIN seul ; le PROPOSER : FINANCE ou SUPPORT", () => {
    // La séparation proposer / appliquer est la garde anti-fraude de C-PR5b.
    expect(serveur()["refunds.manual.apply"]).toEqual([]);
    expect(serveur()["refunds.manual.propose"].sort()).toEqual(["FINANCE", "SUPPORT"]);
    expect(can("FINANCE", "refunds.manual.apply")).toBe(false);
    expect(can("FINANCE", "refunds.manual.propose")).toBe(true);
  });

  it("écrire un réglage MÉTIER : SUPER_ADMIN seul ; un réglage d'EXPLOITATION : OPS — D62", () => {
    expect(serveur()["settings.business.write"]).toEqual([]);
    expect(serveur()["settings.operations.write"]).toEqual(["OPS"]);
    expect(can("OPS", "settings.business.write")).toBe(false);
  });
});
