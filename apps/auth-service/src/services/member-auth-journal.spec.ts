/**
 * member-auth-journal.spec.ts — ce que le journal écrit, et ce qu'il n'écrit jamais (D158 1G)
 * ============================================================================================
 * Trois propriétés, et la deuxième est celle qui distingue ce journal de l'audit admin :
 *
 *   ① le secret n'entre pas — vérifié **dans la source dépouillée de ses commentaires**,
 *      parce que l'en-tête du fichier NOMME tout ce qu'il s'interdit (viser une
 *      orthographe au lieu d'un usage est le piège payé neuf fois ce mois-ci) ;
 *   ② une panne du journal **n'échoue pas la connexion** — l'inverse d'`admin-audit`, qui
 *      écrit dans la transaction du geste ; ici le geste est une entrée, et refuser
 *      l'entrée faute de pouvoir écrire une ligne serait une panne déguisée en sécurité ;
 *   ③ les champs inconnus sont écrits **`null` explicitement** — un champ ABSENT n'est
 *      filtrable par aucune requête Prisma+Mongo, piège payé sept fois dans ce dépôt.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { journaliserAuth, type DepotDuJournal } from "./member-auth-journal";

const MEMBRE = "64b00000000000000000aa01";

function faireUnDepot(comportement?: () => never) {
  const lignes: Array<Record<string, unknown>> = [];
  const depot: DepotDuJournal = {
    async create(args) {
      if (comportement) comportement();
      lignes.push(args.data as unknown as Record<string, unknown>);
      return args.data;
    },
  };
  return { depot, lignes };
}

describe("journaliserAuth — la ligne écrite", () => {
  it("les quatre genres s'écrivent avec leur compte, leur IP et leur appareil", async () => {
    const { depot, lignes } = faireUnDepot();
    await journaliserAuth(depot, { userId: MEMBRE, kind: "EMAIL_CODE_REQUESTED", ip: "203.0.113.7", device: "Chrome · macOS" });
    await journaliserAuth(depot, { userId: MEMBRE, kind: "EMAIL_CODE_SUCCEEDED", ip: "203.0.113.7", device: "Chrome · macOS" });
    await journaliserAuth(depot, { userId: MEMBRE, kind: "EMAIL_CODE_FAILED", ip: "203.0.113.7", device: "Chrome · macOS" });
    await journaliserAuth(depot, { userId: MEMBRE, kind: "EMAIL_CODE_BLOCKED", ip: "203.0.113.7", device: "Chrome · macOS", lockSeconds: 1800 });
    expect(lignes.map((l) => l.kind)).toEqual(["EMAIL_CODE_REQUESTED", "EMAIL_CODE_SUCCEEDED", "EMAIL_CODE_FAILED", "EMAIL_CODE_BLOCKED"]);
    expect(lignes[3].lockSeconds).toBe(1800);
  });

  it("ce qu'on ne sait pas est écrit `null`, jamais absent (piège Prisma+Mongo)", async () => {
    const { depot, lignes } = faireUnDepot();
    await journaliserAuth(depot, { userId: MEMBRE, kind: "EMAIL_CODE_REQUESTED" });
    expect(lignes[0]).toEqual({ userId: MEMBRE, kind: "EMAIL_CODE_REQUESTED", ip: null, device: null, lockSeconds: null });
    // La propriété qui compte : les clés EXISTENT. Un champ absent ne serait matché par
    // aucun filtre, `not` compris, et le journal deviendrait partiellement illisible.
    expect(Object.keys(lignes[0]).sort()).toEqual(["device", "ip", "kind", "lockSeconds", "userId"]);
  });

  it("`undefined` est normalisé en `null` — un appelant qui omet un champ ne crée pas un trou", async () => {
    const { depot, lignes } = faireUnDepot();
    await journaliserAuth(depot, { userId: MEMBRE, kind: "EMAIL_CODE_FAILED", ip: undefined, device: undefined, lockSeconds: undefined });
    expect(lignes[0]).toMatchObject({ ip: null, device: null, lockSeconds: null });
  });
});

describe("journaliserAuth — une panne du journal n'échoue JAMAIS un parcours (②)", () => {
  it("Mongo refuse : la fonction rend false et ne jette pas", async () => {
    const erreurs = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const { depot } = faireUnDepot(() => {
      throw new Error("Pipeline length greater than 50");
    });
    await expect(journaliserAuth(depot, { userId: MEMBRE, kind: "EMAIL_CODE_SUCCEEDED" })).resolves.toBe(false);
    expect(erreurs).toHaveBeenCalled(); // l'échec est visible côté serveur, pas côté membre
    erreurs.mockRestore();
  });
  it("écriture réussie : true — le booléen est ce qui rend la propriété ② vérifiable", async () => {
    const { depot } = faireUnDepot();
    await expect(journaliserAuth(depot, { userId: MEMBRE, kind: "EMAIL_CODE_SUCCEEDED" })).resolves.toBe(true);
  });
});

describe("le secret n'entre pas dans le journal (①)", () => {
  /** La source SANS ses commentaires : l'en-tête nomme tout ce que le code s'interdit. */
  const codeSeul = (() => {
    const source = readFileSync(join(__dirname, "member-auth-journal.ts"), "utf-8");
    return source
      .replace(/\/\*[\s\S]*?\*\//g, "") // blocs /* … */ et /** … */
      .replace(/(^|[^:])\/\/.*$/gm, "$1") // lignes // …
      .trim();
  })();

  it("le dépouillement a vraiment eu lieu — sinon la fiche serait verte pour la pire raison", () => {
    // Garde-fou de la fiche elle-même : `slice`/`replace` qui ne retire rien passe tous
    // les `not.toContain` du monde. On prouve qu'il reste du code, et plus de prose.
    expect(codeSeul.length).toBeGreaterThan(200);
    expect(codeSeul).toContain("export async function journaliserAuth");
    expect(codeSeul).not.toContain("aggravation"); // un mot qui n'existe que dans l'en-tête
  });

  it("aucun nom du moteur de code n'apparaît dans le code écrit", () => {
    for (const interdit of ["otp", "empreint", "poivre", "hmac", "tirerUnCode", "deliveryCode", "passwordHash"]) {
      expect(codeSeul.toLowerCase()).not.toContain(interdit.toLowerCase());
    }
  });

  it("les champs écrits sont une LISTE FERMÉE : jamais un étalement de l'objet reçu", () => {
    // `...evenement` aurait suffi à faire entrer, un jour, un champ qu'on n'a pas voulu —
    // c'est la règle des DTO du dépôt : liste blanche, jamais spread+delete.
    expect(codeSeul).not.toMatch(/\.\.\.\s*evenement/);
    expect(codeSeul).toContain("userId: evenement.userId");
    expect(codeSeul).toContain("kind: evenement.kind");
  });
});
