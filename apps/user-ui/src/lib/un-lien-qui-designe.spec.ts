/**
 * un-lien-qui-designe.spec.ts — un lien désigne, il n'ouvre pas une liste (D214)
 * ===============================================================================
 * **DEUX LIENS, UNE SEULE DESTINATION.** L'e-mail d'avertissement d'expiration
 * porte un bouton « Tu veux la prolonger de 6 mois ? » et un lien « gérer mes
 * alertes ». Mesuré : `extendUrl` et `manageAlertsUrl` valaient **la même
 * chaîne**. *Un bouton qui promet de prolonger CETTE alerte et qui ouvre la
 * liste de toutes demande au membre de refaire le tri que l'e-mail venait de
 * faire pour lui.*
 *
 * **ET L'IDENTIFIANT ÉTAIT DÉJÀ LÀ.** Le cron passe `savedRoute: { id, … }`,
 * la signature le DÉCLARE — et les deux dernières lignes l'ignoraient. *Une
 * donnée qui traverse trois couches pour être abandonnée au dernier geste est
 * une fonction à moitié câblée* (D137).
 *
 * ── POURQUOI D198 AVAIT RAISON DE LE RETIRER ────────────────────────────────
 * Le paramètre existait avant D198, qui l'a supprimé : *« aucun front ne le
 * lisait […] le livrer vivant avec un paramètre décoratif en aurait fait un
 * mensonge de plus »*. **Le retirer était juste.** Ce lot le remet **par le
 * bon bout : le front d'abord.** *Un paramètre d'URL ne se livre pas avant son
 * lecteur* — et c'est l'ordre que cette fiche garde.
 *
 * ── POURQUOI `readFileSync` SUR LE SERVICE ──────────────────────────────────
 * D93 : un `import` à travers une frontière de projet Nx est une dépendance de
 * build. Le constructeur d'e-mail de `trip-service` est donc LU, jamais
 * importé.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const SITE = resolve(__dirname, "..");
const TRIP = resolve(SITE, "../../trip-service/src");
const lire = (chemin: string) => readFileSync(chemin, "utf8");
const sansCommentaires = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^[ \t]*\/\/.*$/gm, "");

const COURRIEL = sansCommentaires(lire(join(TRIP, "utils", "email", "trip-notifications.email.ts")));
const LISTE = sansCommentaires(
  lire(join(SITE, "components", "saved-routes", "SavedRoutesList.tsx"))
);

describe("① le lecteur existe — c'est lui qui autorise le paramètre", () => {
  it("la liste lit `?extend` dans l'URL", () => {
    expect(LISTE).toContain("useSearchParams()");
    expect(LISTE).toMatch(/get\("extend"\)/);
  });

  it("elle amène la carte sous l'œil", () => {
    expect(LISTE).toContain("scrollIntoView");
  });

  it("…et attend les DONNÉES, pas le montage", () => {
    // Une carte qu'on n'a pas encore rendue n'a pas de position à montrer :
    // l'effet dépend de la liste, sinon il s'exécute dans le vide.
    expect(LISTE).toMatch(/\[designee, savedRoutes\]/);
  });

  it("elle vérifie que l'alerte EXISTE avant de la désigner", () => {
    // Un identifiant périmé — alerte supprimée entre l'e-mail et le clic — ne
    // doit pas souligner une carte au hasard ni faire sauter la page.
    expect(LISTE).toMatch(/savedRoutes\.some\(\(r\) => r\.id === designee\)/);
  });

  it("le soulignement S'EFFACE", () => {
    // *Un signal toujours présent n'est pas un signal* (D100) : un état visuel
    // posé par une URL survivrait sinon à la raison qui l'a posé.
    expect(LISTE).toContain("setSoulignee(null)");
    expect(LISTE).toContain("clearTimeout");
  });

  it("elle NE PROLONGE PAS toute seule", () => {
    // Un lien d'e-mail qui agit sans confirmation est une action déclenchée
    // par un clic qu'on n'a pas forcément voulu. La carte porte son bouton.
    const effet = LISTE.slice(LISTE.indexOf("designee ="), LISTE.indexOf("[designee, savedRoutes]"));
    expect(effet).not.toMatch(/extendSavedRoute|mutate\(/);
  });
});

describe("② l'e-mail désigne, et ses deux liens mènent à deux endroits", () => {
  it("`extendUrl` porte l'identifiant", () => {
    expect(COURRIEL).toMatch(/extendUrl:[\s\S]{0,200}extend=\$\{encodeURIComponent\(/);
  });

  it("l'identifiant est ÉCHAPPÉ — une URL se construit, elle ne se concatène pas", () => {
    expect(COURRIEL).toContain("encodeURIComponent(");
  });

  it("`manageAlertsUrl` garde la liste nue : deux libellés, deux destinations", () => {
    const bloc = COURRIEL.slice(COURRIEL.indexOf("extendUrl:"));
    const extend = /extendUrl: `([^`]+)`/.exec(bloc)?.[1] ?? "";
    const manage = /manageAlertsUrl: `([^`]+)`/.exec(bloc)?.[1] ?? "";
    expect(extend).not.toBe("");
    expect(manage).not.toBe("");
    expect(`extend === manage ? ${extend === manage}`).toBe("extend === manage ? false");
  });

  it("et l'identifiant vient bien du payload, pas d'une invention", () => {
    expect(COURRIEL).toContain("payload.savedRoute.id");
  });
});

describe("③ le chemin de l'identifiant est complet, de bout en bout", () => {
  const CRON = sansCommentaires(lire(join(TRIP, "cron", "saved-route-expiry.cron.ts")));

  it("le cron passe l'id", () => {
    expect(CRON).toMatch(/savedRoute: \{\s*id: alerte\.id/);
  });

  it("la signature de l'e-mail le déclare REQUIS", () => {
    expect(COURRIEL).toMatch(/savedRoute: \{ id: string;/);
  });
});
