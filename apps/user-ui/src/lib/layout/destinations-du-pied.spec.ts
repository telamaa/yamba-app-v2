/**
 * destinations-du-pied.spec.ts — le registre est confronté au DISQUE (R55.1).
 * ============================================================================
 * ── CE QUI REND CETTE FICHE UTILE ───────────────────────────────────────────
 * Un registre de liens masqués se périme **dans les deux sens** :
 *
 *   · une destination **nommée absente** peut avoir été créée depuis → le lien
 *     reste masqué alors que la page existe, et *personne ne s'en aperçoit
 *     puisqu'il n'y a plus de 404 pour le dire* ;
 *   · une destination **montrée** peut disparaître → le 404 revient.
 *
 * La fiche lit donc `src/app/[locale]/**\/page.tsx` et compare. *Un registre
 * qu'on ne confronte pas à la réalité est une liste de vœux.*
 *
 * ── CE QU'ELLE NE PEUT PAS FAIRE, ET C'EST NOMMÉ ────────────────────────────
 * Elle ne dit pas si une page **rend quelque chose d'utile** : `/help` existait
 * et affichait « Help (UI only) ». C'est `ebauches-de-page.spec.ts` (R51.1) qui
 * garde cela — *deux questions différentes, deux fiches.*
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import {
  DESTINATIONS_NON_SERVIES,
  LIEN_DE_CONTACT,
  destinationServie,
  destinationsParCause,
} from "@/lib/layout/destinations-du-pied";

const SRC = resolve(__dirname, "../..");
const LOCALE = join(SRC, "app/[locale]");

/** Les routes servies, déduites de l'arborescence d'`app/[locale]`. */
function routesServies(dossier = LOCALE, prefixe = ""): string[] {
  const trouvees: string[] = [];
  for (const nom of readdirSync(dossier)) {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) {
      // Les dossiers entre parenthèses sont des GROUPES : ils ne font pas de segment.
      const segment = /^\(.*\)$/.test(nom) ? prefixe : `${prefixe}/${nom}`;
      trouvees.push(...routesServies(chemin, segment));
      continue;
    }
    if (nom === "page.tsx") trouvees.push(prefixe === "" ? "/" : prefixe);
  }
  return trouvees;
}

describe("le registre dit vrai sur ce que le site sert", () => {
  const servies = new Set(routesServies());

  it("l'arborescence est bien lue — un balayage qui ne trouve rien est vert pour rien", () => {
    expect(servies.size).toBeGreaterThan(15);
    // Deux témoins dont on sait qu'ils existent, mesurés dans Chrome le 15/12.
    expect(servies.has("/legal/terms")).toBe(true);
    expect(servies.has("/legal/privacy")).toBe(true);
  });

  /**
   * ⚠️ **Le sens qui se périme en silence** : si la page est créée, le lien doit
   * revenir. Sans cette garde, il resterait masqué pour toujours — et *il n'y a
   * plus de 404 pour le signaler.*
   */
  it("aucune destination dite ABSENTE n'est en réalité servie", () => {
    const ressuscitees = destinationsParCause("absente").filter((h) => servies.has(h));
    expect(ressuscitees).toEqual([]);
  });

  /**
   * ⚠️ **Et la garde symétrique, que le premier jet n'avait pas** : une `ebauche`
   * doit AVOIR sa page — sinon sa cause est fausse et elle devrait être `absente`.
   * *Un registre dont le nom ment sur la moitié de ses entrées ne peut pas être
   * confronté au disque* — c'est cette fiche qui a imposé la distinction.
   */
  it("chaque ÉBAUCHE a bien une page, sinon sa cause est fausse", () => {
    const sansPage = destinationsParCause("ebauche").filter((h) => !servies.has(h));
    expect(sansPage).toEqual([]);
    expect(destinationsParCause("ebauche")).toEqual(["/help"]);
  });

  it("chaque entrée porte une RAISON, et dit ce qu'il faudrait pour rallumer", () => {
    for (const [href, { raison }] of Object.entries(DESTINATIONS_NON_SERVIES)) {
      expect(href.startsWith("/")).toBe(true);
      expect(raison.length).toBeGreaterThan(40);
    }
  });

  /**
   * *Une exception dont la raison est un COÛT est une dette déguisée* (D109).
   * Celles-ci nomment ce qui MANQUE — un contenu, une donnée, un arbitrage.
   */
  it("et aucune raison n'invoque un délai", () => {
    for (const { raison } of Object.values(DESTINATIONS_NON_SERVIES)) {
      expect(raison.toLowerCase()).not.toMatch(/\btrop (long|cher|tard)\b|plus tard|un jour/);
    }
  });

  /** Les mentions légales sont le cas le plus grave, et leur raison doit le dire. */
  it("les mentions légales expliquent pourquoi les INVENTER serait pire", () => {
    const raison = DESTINATIONS_NON_SERVIES["/legal/notice"]?.raison;
    expect(raison).toBeDefined();
    expect(raison).toMatch(/pire/i);
    expect(raison).toMatch(/juridique/i);
  });
});

describe("`/contact` mène quelque part, et le reste est masqué", () => {
  it("le contact pointe sur l'adresse du support, en `mailto:`", () => {
    expect(LIEN_DE_CONTACT.startsWith("mailto:")).toBe(true);
    expect(LIEN_DE_CONTACT).toContain("@");
    // L'adresse vient du module partagé, jamais recopiée (D110).
    const aide = readFileSync(resolve(SRC, "lib/aide.ts"), "utf-8");
    const adresse = /ADRESSE_DU_SUPPORT = "([^"]+)"/.exec(aide)?.[1];
    expect(adresse).toBeDefined();
    expect(LIEN_DE_CONTACT).toBe(`mailto:${adresse}`);
  });

  /**
   * ⚠️ **CETTE FICHE ÉPINGLAIT UNE PHOTOGRAPHIE, PAS UNE RÈGLE.** Elle exigeait
   * que les **cinq** destinations mesurées mortes le 15/12 restent masquées — et
   * R55.1 écrit, trois paragraphes plus haut, que *« retirer une entrée du
   * registre rallume le lien »*. Elle contredisait donc le mécanisme qu'elle
   * gardait : le jour où une page naît, elle rougit **pour la bonne nouvelle**.
   *
   * *Une fiche qui fige un état interdit le changement ; une fiche qui porte la
   * règle le rend vérifiable.* Elle énonce désormais l'état **daté** du registre,
   * et la garde de fond (registre ↔ disque, plus bas) fait le travail de vérité.
   */
  it("état du registre au 18/12/2026 : trois rallumées, deux encore masquées", () => {
    // ✅ Rallumées par R55.1 ⑤ (D346) : les pages existent, avec leur contenu.
    for (const href of ["/about", "/blog", "/how-it-works"]) {
      expect(destinationServie(href)).toBe(true);
    }
    // ⛔ Toujours masquées, et pour des raisons qui n'appartiennent pas au code :
    // les mentions légales attendent les NEUF données société (R57.1), et `/help`
    // attend son arbitrage (R51.1).
    for (const href of ["/legal/notice", "/help"]) {
      expect(destinationServie(href)).toBe(false);
    }
  });

  it("…et celles qui rendaient 200 ne le sont pas", () => {
    for (const href of ["/legal/terms", "/legal/privacy", "/carrier/onboarding"]) {
      expect(destinationServie(href)).toBe(true);
    }
  });
});

describe("le pied de page et le menu appliquent le MÊME filtre", () => {
  const lire = (c: string) => readFileSync(resolve(SRC, c), "utf-8");

  /**
   * *Masquer un lien mort d'un côté en le laissant vivant de l'autre serait pire
   * que rien : un visiteur qui le trouve quand même apprend que le produit se
   * contredit.*
   */
  it.each([
    "components/layout/Footer.tsx",
    "components/layout/header/menu-items.ts",
  ])("%s filtre sur `destinationServie`", (fichier) => {
    expect(existsSync(resolve(SRC, fichier))).toBe(true);
    expect(lire(fichier)).toContain("destinationServie");
  });

  it("le centre d'aide des MEMBRES n'est pas masqué — il existe, mesuré à 200", () => {
    expect(destinationServie("/dashboard/help")).toBe(true);
    expect(lire("components/layout/header/menu-items.ts")).toContain('"/dashboard/help"');
  });
});
