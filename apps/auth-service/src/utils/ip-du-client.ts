/**
 * ip-du-client.ts — quelle IP est celle de l'appelant (pur, sans Express)
 * =======================================================================
 * D158 1F. Un limiteur « par IP » n'a de sens que s'il voit la bonne IP, et dans ce dépôt
 * la bonne IP n'est PAS `req.ip` : auth-service est derrière le gateway, qui ouvre la
 * connexion TCP. Sans en-tête, tout le monde est `127.0.0.1` — et un limiteur par IP
 * devient un limiteur global, c'est-à-dire une panne pour le vingtième visiteur de
 * l'heure à cause des dix-neuf précédents.
 *
 * TROIS SOURCES, DANS CET ORDRE, ET L'ORDRE EST LA SÉCURITÉ :
 *
 * ① `x-client-ip` — **posé par notre gateway** (D80 pour trip-service, D158 1F pour
 *    auth-service), qui ÉCRASE ce que le client aurait mis. C'est donc la seule des trois
 *    qu'un appelant ne peut pas choisir, et elle passe en premier à ce titre.
 *
 * ② `x-forwarded-for` — présent quand le proxy Next relaie (D48). Falsifiable par un
 *    client qui parle directement au service : on ne s'en sert qu'à défaut, et on ne lit
 *    que le PREMIER maillon, celui que le proxy le plus proche a écrit.
 *
 * ③ `req.ip` — l'adresse de la socket. Juste en développement (appel direct sur :6001),
 *    l'adresse du gateway sinon.
 *
 * **Et si rien n'est lisible, on rend `null`, jamais une chaîne vide.** Une clé de
 * limitation vide rangerait TOUS les appelants anonymes dans le même seau : c'est
 * exactement le défaut que ce fichier existe pour empêcher. Au limiteur de décider ce
 * qu'il fait d'un `null` — et il le dit explicitement.
 */

/** Ce que ce module lit d'une requête. Un objet littéral suffit en fiche. */
export type RequeteObservee = {
  headers: Record<string, unknown>;
  ip?: string | null;
};

/** Une IP exploitable, ou `null`. Écarte le vide, les espaces et les en-têtes multiples. */
const propre = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t.length > 0 ? t : null;
};

/** Le premier maillon d'un `x-forwarded-for` (« client, proxy1, proxy2 »). */
const premierMaillon = (v: unknown): string | null => {
  const brut = Array.isArray(v) ? v[0] : v;
  return propre(typeof brut === "string" ? brut.split(",")[0] : null);
};

export function ipDuClient(req: RequeteObservee): string | null {
  return (
    propre(Array.isArray(req.headers["x-client-ip"]) ? (req.headers["x-client-ip"] as string[])[0] : req.headers["x-client-ip"]) ??
    premierMaillon(req.headers["x-forwarded-for"]) ??
    propre(req.ip)
  );
}
