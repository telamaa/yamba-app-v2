/**
 * limite-par-ip.spec.ts — ce que borne un quota par réseau, et ce qu'il ne borne pas (D158 1F, D159)
 * ====================================================================================================
 * Trois choses sont éprouvées ici, et aucune ne se voit à la lecture du routeur :
 *
 *   ① **la clé sépare ses sujets.** Un quota qui confond deux visiteurs n'est pas un quota
 *      « approximatif », c'est une panne : il refuse le vingt-et-unième arrivant à cause
 *      des vingt premiers. Le défaut existait vraiment — le gateway ne transmettait pas
 *      l'IP du client au catch-all d'auth-service, donc `req.ip` valait `::1` pour tout le
 *      monde (mesuré, corrigé par ce lot).
 *
 *   ② **le routeur monte le quota là où il faut.** C'est un balayage de la source : la
 *      bibliothèque est configurée par un objet d'options, donc une option manquante ne
 *      casse rien et ne se voit pas. *Quand un contrôle ne peut pas être fait par le
 *      compilateur, il est fait par une fiche qui LIT.*
 *
 *   ③ **et `/auth/register` n'en a PAS, par décision mesurée** (D159). Ce garde-fou a été
 *      écrit, joué sur la pile réelle, puis retiré : une fois son compteur épuisé par vingt
 *      refus, l'inscription suivante — légitime — recevait `429`. La fiche garde la
 *      décision, pas seulement l'état, pour qu'on ne repaie pas la mesure.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cleDeLimite } from "./limite-par-ip";
import { LOGIN_CODE_IP_MAX_PER_WINDOW, LOGIN_CODE_WINDOW_SECONDS } from "./login-code-policy";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const requete = (headers: Record<string, unknown>, ip?: string | null) => ({ headers, ip });

describe("cleDeLimite — la clé sépare ses sujets (①)", () => {
  it("deux visiteurs derrière le gateway tombent dans DEUX seaux", () => {
    const a = cleDeLimite(requete({ "x-client-ip": "203.0.113.7" }, "127.0.0.1"));
    const b = cleDeLimite(requete({ "x-client-ip": "198.51.100.9" }, "127.0.0.1"));
    expect(a).not.toBe(b);
  });

  it("le même visiteur retombe dans le MÊME seau, requête après requête", () => {
    const une = cleDeLimite(requete({ "x-client-ip": "203.0.113.7" }, "127.0.0.1"));
    const deux = cleDeLimite(requete({ "x-client-ip": "203.0.113.7" }, "10.0.0.2"));
    expect(une).toBe(deux);
  });

  it("une IPv6 est regroupée par SOUS-RÉSEAU : deux adresses d'un même /64 partagent le seau", () => {
    // Sans ce regroupement, un abonné qui dispose d'un /64 — le cas courant — a autant de
    // seaux qu'il veut d'adresses, et le quota ne vaut plus rien.
    const a = cleDeLimite(requete({ "x-client-ip": "2001:db8:1234:5678::1" }));
    const b = cleDeLimite(requete({ "x-client-ip": "2001:db8:1234:5678::dead:beef" }));
    expect(a).toBe(b);
    // …et deux sous-réseaux différents restent séparés.
    expect(cleDeLimite(requete({ "x-client-ip": "2001:db8:9999:9999::1" }))).not.toBe(a);
  });

  it("aucune IP lisible : un seul seau NOMMÉ, jamais une chaîne vide", () => {
    // Une clé vide rangerait tous les appelants anonymes ensemble SANS qu'on l'ait voulu.
    // Ici c'est voulu, c'est nommé, et le plafond est le même.
    expect(cleDeLimite(requete({}))).toBe("ip-inconnue");
    expect(cleDeLimite(requete({ "x-client-ip": "   " }, ""))).toBe("ip-inconnue");
  });
});

describe("le routeur monte les quotas, et compte ce qu'il faut (②)", () => {
  const routeur = readFileSync(join(__dirname, "../routes/auth.router.ts"), "utf-8");
  /** La source SANS ses commentaires — ils citent tous `409` et `rateLimit` pour les expliquer. */
  const code = sansCommentaires(routeur);

  it("le dépouillement a eu lieu : sinon la fiche serait verte pour la pire raison", () => {
    expect(code).toContain("const router: Router = express.Router();");
    expect(code).not.toContain("instrument de sondage"); // une phrase qui n'existe qu'en commentaire
  });

  it("les deux routes qui ENVOIENT un e-mail portent le quota ; `verify` n'en a pas besoin", () => {
    expect(code).toMatch(/router\.post\("\/auth\/login\/code\/request",\s*limiteDemandesDeCodeParIp/);
    expect(code).toMatch(/router\.post\("\/auth\/login\/code\/resend",\s*limiteDemandesDeCodeParIp/);
    // `verify` n'envoie rien, et son abus est borné par adresse (cinq essais puis le code
    // est invalidé) : un quota réseau de plus y gênerait un foyer sans rien protéger.
    expect(code).toMatch(/router\.post\("\/auth\/login\/code\/verify",\s*verifyLoginCode\)/);
  });

  it("`/auth/register` n'a AUCUN quota, et c'est une décision (D159)", () => {
    // **Ce garde-fou a existé, a été mesuré, puis retiré.** Il comptait les refus `409`
    // d'une même IP en laissant passer les 200 — donc, croyait-on, sans gêner personne.
    // Mesure sur la pile réelle : une fois le compteur épuisé par vingt refus,
    // l'inscription suivante, légitime, reçoit `429`. `skipSuccessfulRequests` veut dire
    // « ne pas COMPTER ce qui a réussi », pas « ne jamais refuser ce qui réussirait ».
    // Mode de panne : plus personne de ce réseau ne peut créer de compte pendant une
    // heure — or le NAT d'un opérateur mobile met des milliers d'abonnés derrière une
    // IPv4, et « adresse déjà utilisée » est une erreur d'utilisateur ORDINAIRE.
    expect(code).toMatch(/router\.post\("\/auth\/register",\s*registerUser\)/);
    // La fiche garde la DÉCISION, pas seulement l'état : remonter un quota ici doit
    // d'abord faire changer D159. *Ce qui empêche une récidive n'est pas la mémoire,
    // c'est la structure.*
    expect(code).not.toMatch(/router\.post\("\/auth\/register",\s*limite/);
  });

  it("et la raison de cette absence est ÉCRITE dans le routeur, avec sa mesure", () => {
    // Une absence que rien n'explique se fait « combler » par le prochain lecteur, qui
    // repaiera la même mesure. Le commentaire est donc gardé par cette fiche.
    expect(routeur).toMatch(/D159/);
    expect(routeur).toMatch(/skipSuccessfulRequests/);
    expect(routeur).toMatch(/NON-OBJECTIF/);
  });

  it("le quota qui reste vient de la fabrique partagée : aucun `rateLimit(` en direct", () => {
    // La clé, le regroupement IPv6 et le passage par le middleware d'erreur n'existent
    // qu'à un seul endroit — et `cleDeLimite` en est exportée pour être éprouvée, ce qui
    // est la vraie raison d'être de ce module avec un seul appelant.
    expect(code).not.toMatch(/\brateLimit\s*\(/);
    expect((code.match(/creerLimiteParIp\(/g) ?? []).length).toBe(1);
  });
});

describe("les nombres sont lus dans la règle, jamais écrits dans le routeur", () => {
  it("le plafond vient de son module de règles, et il est plus bas que celui du gateway", () => {
    const routeur = readFileSync(join(__dirname, "../routes/auth.router.ts"), "utf-8");
    expect(routeur).toContain("max: LOGIN_CODE_IP_MAX_PER_WINDOW");
    expect(routeur).not.toMatch(/max:\s*\d/); // jamais un nombre écrit dans le routeur
    // Sinon il ne renchérit rien : le gateway laisse déjà passer 100 requêtes / 15 min,
    // soit 400 par heure et par IP (A147).
    expect(LOGIN_CODE_IP_MAX_PER_WINDOW).toBeLessThan(400);
    expect(LOGIN_CODE_WINDOW_SECONDS).toBe(3600);
  });
});
