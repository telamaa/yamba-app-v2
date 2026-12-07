import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * ordre-des-intergiciels.spec.ts — DANS EXPRESS, L'ORDRE EST LA RÈGLE (A227)
 * ============================================================================
 * **Une pile Express est une liste ordonnée, et déplacer une ligne change le
 * comportement sans changer une seule expression.** Rien ne gardait cet ordre,
 * alors que trois de ses contraintes ont chacune une raison écrite et un
 * incident derrière elles.
 *
 * ── POURQUOI LIRE LE FICHIER PLUTÔT QUE L'IMPORTER ──────────────────────────
 * `main.ts` **ouvre un port à l'import** (`app.listen`) et appelle
 * `verifierLaFraicheurDuClient`, qui touche Prisma. L'importer dans une fiche
 * démarrerait un vrai serveur à chaque exécution. On lit donc le SOURCE, forme
 * déjà employée ailleurs dans ce dépôt (`recherche-sans-les-bloques.spec.ts`,
 * les fiches de parité du mobile).
 *
 * **La limite est assumée et il faut la dire** : cette fiche garde l'ORDRE des
 * déclarations, pas leur effet. Un intergiciel qui ne ferait rien passerait.
 * C'est le prix d'un fichier non importable — et c'est beaucoup mieux que rien,
 * puisque les défauts connus de cette zone sont TOUS des défauts d'ordre.
 */
const SOURCE = readFileSync(resolve(__dirname, "main.ts"), "utf8");

/** La position de la PREMIÈRE occurrence, ou `-1`. On compare des positions, jamais des lignes. */
const ou = (motif: RegExp): number => SOURCE.search(motif);

/** Toutes les positions des montages de proxy, dans l'ordre du fichier. */
function montages(): Array<{ prefixe: string; position: number }> {
  return [...SOURCE.matchAll(/app\.use\(\s*"([^"]+)",\s*proxy\(/g)].map((m) => ({
    prefixe: m[1] as string,
    position: m.index ?? -1,
  }));
}

describe("la garde se garde", () => {
  it("le fichier a bien été lu, et il ressemble à une passerelle", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(SOURCE.length).toBeGreaterThan(5_000);
    expect(montages().length).toBeGreaterThanOrEqual(15);
  });
});

describe("① le refus d'origine passe AVANT `cors()`", () => {
  it("et donc avant tout ce qui lit le corps de la requête", () => {
    /**
     * Recette 01-WEB chapitre 7 (WEB-NRG-11) : une origine refusée levait une
     * `Error` dans le callback de `cors`, rendue en **500** par Express — une
     * panne apparente, comptée dans les 5xx, pour ce qui n'est qu'un REFUS.
     *
     * Le refus est maintenant posé AVANT, et il est FRANC : la requête
     * n'atteint jamais un service. Se contenter de ne pas poser
     * `Access-Control-Allow-Origin` laisserait un formulaire d'un site tiers
     * exécuter un POST côté serveur — le navigateur cacherait la RÉPONSE, pas
     * l'effet.
     */
    const refus = ou(/origineAutorisee\(req\.headers\.origin\)/);
    const cors = ou(/cors\(\{/);
    expect(refus).toBeGreaterThan(-1);
    expect(cors).toBeGreaterThan(-1);
    expect(refus).toBeLessThan(cors);
  });

  it("et le refus répond 403, jamais 500", () => {
    expect(SOURCE).toMatch(/res\.status\(403\)\.json\(REFUS_ORIGINE\)/);
  });
});

describe("② la sonde publique passe AVANT le limiteur de débit", () => {
  it("`GET /api/status` est déclaré avant `app.use(limiter)`", () => {
    /**
     * D70 1A — le moniteur externe interroge cette route en boucle : derrière
     * le limiteur, il finirait par être refusé, et **un moniteur refusé
     * annonce une panne qui n'existe pas**. Un cache de 10 s tient le rôle de
     * garde-fou à la place.
     */
    const sonde = ou(/app\.get\(\s*"\/api\/status"/);
    const limiteur = ou(/app\.use\(limiter\)/);
    expect(sonde).toBeGreaterThan(-1);
    expect(limiteur).toBeGreaterThan(-1);
    expect(sonde).toBeLessThan(limiteur);
  });

  it("et elle garde son cache : sans lui, chaque appel sonderait les cinq services", () => {
    expect(SOURCE).toMatch(/STATUS_CACHE_MS/);
    expect(SOURCE).toMatch(/Cache-Control["']?,\s*["']no-store/);
  });
});

describe("③ `trust proxy` est posé AVANT le limiteur", () => {
  it("sinon le limiteur compte tout le monde sur une seule IP", () => {
    /**
     * Le site passe par le proxy de Next (D48), donc la requête arrive au
     * gateway depuis `127.0.0.1` avec l'IP réelle dans `X-Forwarded-For`.
     * `req.ip` ne la lit QUE si `trust proxy` est posé — et il doit l'être
     * **avant** que le limiteur ne construise sa clé.
     *
     * La leçon est écrite deux fois dans ce fichier (D158 1F, pour auth) :
     * *un garde-fou qui confond tous ses sujets ne protège pas, il punit au
     * hasard* — le vingtième visiteur refusé à cause des dix-neuf précédents.
     */
    const trust = ou(/app\.set\(\s*["']trust proxy["']/);
    const limiteur = ou(/app\.use\(limiter\)/);
    expect(trust).toBeGreaterThan(-1);
    expect(trust).toBeLessThan(limiteur);
  });
});

describe("④ le catch-all `/` est le DERNIER montage", () => {
  it("tout préfixe déclaré après lui serait inatteignable", () => {
    /**
     * `app.use("/")` happe tout ce qui lui parvient et le renvoie à
     * auth-service. Un `/api/quelque-chose` déclaré APRÈS ne serait jamais
     * atteint — défaut nommé deux fois en commentaire dans ce fichier
     * (« ⚠️ Déclarés AVANT le catch-all auth »), et jamais gardé.
     */
    const liste = montages();
    const dernier = liste[liste.length - 1];
    expect(dernier?.prefixe).toBe("/");
    expect(liste.filter((m) => m.prefixe === "/")).toHaveLength(1);
  });

  it("et le rattrapage des services muets vient APRÈS lui", () => {
    /**
     * Recette 02-ADMIN § 5.23 : un service arrêté rendait « 500 » en HTML, et
     * le back-office ne pouvait pas distinguer « le service est tombé » d'« il
     * a répondu une erreur ». Un gestionnaire d'erreur Express n'attrape que ce
     * qui est déclaré AVANT lui : placé plus haut, il ne verrait aucun proxy.
     */
    const liste = montages();
    const catchAll = liste[liste.length - 1]?.position ?? -1;
    const rattrapage = ou(/UPSTREAM_UNREACHABLE/);
    expect(rattrapage).toBeGreaterThan(catchAll);
    expect(SOURCE).toMatch(/res\.status\(502\)/);
  });
});

describe("⑤ la vérification du client Prisma s'exécute avant tout le reste", () => {
  it("elle précède la création de l'application", () => {
    /**
     * D234 — le client Prisma est généré DANS `node_modules`, hors de git :
     * un changement de branche ne le met pas à jour. Périmé, il fait échouer la
     * première lecture sans jamais nommer la cause. La passerelle refuse donc
     * de démarrer — ce qui n'a de sens que si la vérification passe AVANT
     * qu'un port ne soit ouvert.
     */
    const garde = ou(/verifierLaFraicheurDuClient\(/);
    const creation = ou(/const app = express\(\)/);
    expect(garde).toBeGreaterThan(-1);
    expect(garde).toBeLessThan(creation);
  });
});
