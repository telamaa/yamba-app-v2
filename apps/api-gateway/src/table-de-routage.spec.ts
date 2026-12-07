import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * table-de-routage.spec.ts — UN PRÉFIXE, UN PORT, UN CHEMIN RÉÉCRIT (A227)
 * ==========================================================================
 * La passerelle n'a pas de logique métier : elle a une **table**, 19 lignes,
 * écrite à la main dans `main.ts`. Trois façons de s'y tromper, toutes déjà
 * rencontrées dans ce dépôt :
 *
 *   ① **l'ordre** — un préfixe général déclaré avant un préfixe précis rend le
 *      second inatteignable (le fichier porte deux « ⚠️ Déclarés AVANT le
 *      catch-all », donc le piège a déjà mordu) ;
 *   ② **le port** — une ligne copiée d'un bloc voisin garde SON port, et la
 *      route part vers le mauvais service ;
 *   ③ **la réécriture** — le service en aval ne connaît pas le préfixe `/api`.
 *      Oublier de le retirer donne un 404 que rien ne nomme.
 *
 * Aucun des 21 contrôles requis ne lisait cette table avant A227.
 */
const RACINE = resolve(__dirname, "../../..");
const SOURCE = readFileSync(resolve(__dirname, "main.ts"), "utf8");
const CHARTE = readFileSync(resolve(RACINE, "CLAUDE.md"), "utf8");

type Ligne = { prefixe: string; port: number; reecriture: string | null };

/** La table, DANS L'ORDRE de déclaration — c'est l'ordre qui décide, chez Express. */
function table(): Ligne[] {
  const lignes: Ligne[] = [];
  const bloc = /app\.use\(\s*"([^"]+)",\s*proxy\("http:\/\/localhost:(\d+)"([\s\S]*?)\n\)\;/g;
  for (const m of SOURCE.matchAll(bloc)) {
    const corps = m[3] ?? "";
    const rw = /proxyReqPathResolver:[^`]*`([^`]*)`/.exec(corps);
    lignes.push({
      prefixe: m[1] as string,
      port: Number(m[2]),
      reecriture: rw ? (rw[1] as string) : null,
    });
  }
  return lignes;
}

/** Les ports, tels que `CLAUDE.md` les déclare — jamais recopiés ici. */
const SERVICES: Record<number, string> = {
  6001: "auth-service",
  6002: "trip-service",
  6003: "deal-service",
  6004: "notification-service",
  6005: "message-service",
};

describe("la garde se garde", () => {
  it("la table a bien été lue", () => {
    const t = table();
    expect(t.length).toBeGreaterThanOrEqual(15);
    expect(t.every((l) => l.port >= 6001 && l.port <= 6005)).toBe(true);
    // Un seul montage sans réécriture : le catch-all, qui transmet tel quel.
    expect(t.filter((l) => l.reecriture === null)).toHaveLength(1);
  });
});

describe("① chaque ligne envoie vers un service CONNU", () => {
  it("et chaque port de la table est celui que `CLAUDE.md` annonce", () => {
    /**
     * *On vise un USAGE, jamais une orthographe* : la fiche n'exige aucune
     * tournure, seulement que le document associe le nom du service à son port
     * quelque part sur une même ligne. Reformuler la charte ne la fait pas
     * rougir ; déplacer un service de port, si.
     */
    const portsUtilises = [...new Set(table().map((l) => l.port))].sort();
    for (const port of portsUtilises) {
      const service = SERVICES[port];
      expect(service).toBeDefined();
      const ligneQuiLesAssocie = CHARTE.split("\n").some(
        (l) => l.includes(service as string) && l.includes(String(port))
      );
      expect(ligneQuiLesAssocie).toBe(true);
    }
  });
});

describe("② aucun préfixe n'en masque un autre", () => {
  it("un préfixe déclaré avant un préfixe plus précis le rendrait inatteignable", () => {
    /**
     * C'est le défaut ②-③ de la famille #151, et le seul qui ne se voit pas à
     * la lecture : chaque ligne est juste, c'est leur ORDRE qui ment. Express
     * sert le PREMIER `app.use` dont le préfixe correspond.
     *
     * Exemple concret que cette fiche interdit : déclarer `/api/admin` avant
     * `/api/admin/deals` enverrait toute l'administration des affaires vers le
     * service de `/api/admin`.
     */
    const t = table();
    const masques: string[] = [];
    t.forEach((ligne, i) => {
      const avant = t.slice(0, i);
      for (const p of avant) {
        if (p.prefixe === "/") continue; // le catch-all est traité par sa propre fiche
        if (ligne.prefixe.startsWith(`${p.prefixe}/`)) {
          masques.push(`${ligne.prefixe} est masqué par ${p.prefixe}`);
        }
      }
    });
    expect(masques).toEqual([]);
  });

  it("et aucun préfixe n'est déclaré deux fois", () => {
    const prefixes = table().map((l) => l.prefixe);
    expect(prefixes).toHaveLength(new Set(prefixes).size);
  });
});

describe("③ la réécriture retire `/api`, et rien d'autre", () => {
  it.each(table().filter((l) => l.reecriture !== null).map((l) => [l.prefixe, l]))(
    "%s",
    (_prefixe, ligne) => {
      /**
       * Le service en aval ne connaît pas le préfixe `/api` : il monte ses
       * routes sur `/trips`, `/deals`, `/me/bookings`… Une réécriture qui le
       * garderait (ou qui perdrait un segment) donne un **404 muet** — le
       * client voit « introuvable » là où la route existe.
       */
      const l = ligne as Ligne;
      const attendu = `${l.prefixe.replace(/^\/api/, "")}\${req.url}`;
      expect(l.reecriture).toBe(attendu);
    }
  );
});

/**
 * **LA TABLE ATTENDUE, LIGNE À LIGNE ET DANS L'ORDRE.**
 *
 * Elle est écrite ici en toutes lettres, et c'est délibéré : la table EST la
 * règle de ce service. Une route qui change de port, qui change de rang ou qui
 * apparaît sans être relue est précisément ce qu'on veut rendre visible.
 *
 * **Pourquoi la version précédente de cette fiche était fausse** : elle ne
 * vérifiait le port que des neuf préfixes nommés par `CLAUDE.md`. Le
 * contre-essai « détourner `/api/messages` vers :6003 » est resté **VERT** —
 * dix lignes sur dix-neuf n'avaient aucune assertion de port. *Une fiche verte
 * n'est pas une fiche correcte*, et seul un contre-essai le dit.
 *
 * Ajouter une route ici n'est pas une corvée : c'est le moment où quelqu'un
 * relit son port ET son rang.
 */
const TABLE_ATTENDUE: Array<[string, number]> = [
  ["/api/trips", 6002],
  ["/api/places", 6002],
  ["/api/uploads", 6002],
  ["/api/deals", 6003],
  ["/api/me/bookings", 6003],
  ["/api/me/deals", 6003],
  ["/api/track", 6003],
  ["/api/admin/disputes", 6003],
  ["/api/admin/alerts", 6003],
  ["/api/admin/finances", 6003],
  ["/api/admin/deals", 6003],
  ["/api/admin/trips", 6002],
  ["/api/admin/tickets", 6002],
  ["/api/admin/conversations", 6005],
  ["/api/messages", 6005],
  ["/api/me/wallet", 6003],
  ["/api/me/notifications", 6004],
  ["/api/webhooks/email", 6004],
  ["/", 6001],
];

describe("④ la table entière est épinglée — préfixe, port ET rang", () => {
  it("elle est exactement celle-ci", () => {
    expect(table().map((l) => [l.prefixe, l.port])).toEqual(TABLE_ATTENDUE);
  });
});

describe("⑤ les routes que `CLAUDE.md` nomme sont celles que la table sert", () => {
  /**
   * La charte est lue avant toute tâche non triviale : *une affirmation fausse
   * n'y coûte pas une relecture, elle oriente un travail entier* (D225). Elle
   * décrit explicitement ces préfixes-ci ; la fiche les confronte à la table.
   */
  it.each([
    ["/api/trips", 6002],
    ["/api/uploads", 6002],
    ["/api/admin/trips", 6002],
    ["/api/admin/tickets", 6002],
    ["/api/admin/disputes", 6003],
    ["/api/admin/finances", 6003],
    ["/api/admin/deals", 6003],
    ["/api/admin/alerts", 6003],
    ["/api/admin/conversations", 6005],
  ])("%s → :%i, et la charte le dit", (prefixe, port) => {
    const ligne = table().find((l) => l.prefixe === prefixe);
    expect(ligne).toBeDefined();
    expect(ligne?.port).toBe(port);
    expect(CHARTE).toContain(prefixe as string);
  });

  it("et le catch-all part bien vers auth-service", () => {
    // « everything else → auth-service (catch-all) », dit la charte.
    const t = table();
    const dernier = t[t.length - 1] as Ligne;
    expect(dernier.prefixe).toBe("/");
    expect(dernier.port).toBe(6001);
    expect(SERVICES[dernier.port]).toBe("auth-service");
  });
});
