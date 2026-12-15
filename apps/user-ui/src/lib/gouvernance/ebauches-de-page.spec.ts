/**
 * ebauches-de-page.spec.ts — plus aucune page ne reste un bouchon (R51.1).
 * =========================================================================
 * Trois gardes :
 *
 *   ① **aucune page de `src/app` ne porte `(UI only)`**, sauf celle qui attend
 *      un arbitrage de produit — et elle est nommée avec sa raison ;
 *   ② **la page réparée redirige là où le produit l'a déjà décidé** : pas vers
 *      une destination inventée par le lot, mais vers celle que `useShareTrip`
 *      donne au bouton « Partager un trajet » ;
 *   ③ **les contre-essais**, dont la contre-mesure du balayage.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

import {
  EBAUCHES_RESTANTES,
  MARQUE_DEBAUCHE,
  estUneEbauche,
} from "@/lib/gouvernance/ebauches-de-page";

const SRC = resolve(__dirname, "../..");
const APP = join(SRC, "app");
const lire = (c: string) => readFileSync(c, "utf-8");

function pages(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom);
    if (statSync(chemin).isDirectory()) return pages(chemin);
    return /page\.tsx$/.test(chemin) ? [chemin] : [];
  });
}

/** Le code SANS ses commentaires : trois d'entre eux CITENT la marque pour la raconter. */
const sansCommentaires = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("① aucune page ne reste un bouchon de migration", () => {
  const toutes = pages(APP);

  it("le balayage trouve les pages du site — sinon il est vert pour rien", () => {
    expect(toutes.length).toBeGreaterThan(20);
  });

  it("aucune ne porte la marque, sauf celle qui attend un arbitrage", () => {
    const bouchons = toutes
      .filter((f) => estUneEbauche(sansCommentaires(lire(f))))
      .map((f) => relative(APP, f).split("\\").join("/"));
    expect(bouchons.sort()).toEqual(Object.keys(EBAUCHES_RESTANTES).sort());
  });

  it("chaque ébauche restante existe encore, et porte une RAISON", () => {
    for (const [chemin, raison] of Object.entries(EBAUCHES_RESTANTES)) {
      expect(existsSync(join(APP, chemin))).toBe(true);
      expect(raison.length).toBeGreaterThan(20);
    }
  });

  /**
   * *Une exception dont la raison est un COÛT est une dette déguisée* (D109).
   * Celle de `/help` est une question de PRODUIT : la fiche vérifie qu'elle le
   * dit, plutôt que d'invoquer un délai.
   */
  it("et la raison restante invoque un arbitrage, jamais un délai", () => {
    for (const raison of Object.values(EBAUCHES_RESTANTES)) {
      expect(raison).toMatch(/arbitrage|propriétaire|produit/i);
      expect(raison.toLowerCase()).not.toMatch(/\btrop (long|cher|risqué)\b/);
    }
  });
});

describe("② la page réparée mène là où le produit l'avait déjà décidé", () => {
  const PAGE = join(APP, "[locale]/share/page.tsx");
  const HOOK = join(SRC, "hooks/useShareTrip.ts");

  it("`/share` redirige, et ne rend plus de texte", () => {
    const source = lire(PAGE);
    expect(source).toContain("redirect({");
    expect(sansCommentaires(source)).not.toContain(MARQUE_DEBAUCHE);
  });

  /**
   * La destination est **lue chez le produit**, jamais recopiée de tête : si le
   * bouton de l'en-tête change de cible un jour, cette fiche rougit et la porte
   * cesse de diverger en silence.
   */
  it("et sa destination est CELLE du bouton « Partager un trajet »", () => {
    const cibleDuBouton = /router\.push\("([^"]+)"\)/.exec(lire(HOOK));
    expect(cibleDuBouton).not.toBeNull();
    expect(lire(PAGE)).toContain(`href: "${cibleDuBouton?.[1]}"`);
  });

  it("le patron est celui d'ANO-WEB-11, et son précédent est toujours là", () => {
    const ancetre = lire(join(APP, "[locale]/become/carrier/page.tsx"));
    expect(ancetre).toContain("redirect({");
    expect(ancetre).toContain("ANO-WEB-11");
  });
});

describe("③ les contre-essais : la fiche sait rougir", () => {
  it("une page bouchon serait prise", () => {
    expect(estUneEbauche('return <div>Help (UI only)</div>;')).toBe(true);
    expect(estUneEbauche('return <div>Share your trip (UI only)</div>;')).toBe(true);
  });

  it("une page qui PARLE de la marque dans un commentaire ne rougit pas", () => {
    const commentee = `/* R51.1 — cette page rendait « (UI only) » */\nexport default function P() {}`;
    expect(estUneEbauche(sansCommentaires(commentee))).toBe(false);
  });

  it("une page ordinaire ne rougit pas", () => {
    expect(estUneEbauche('export default function P() { return <Vraie />; }')).toBe(false);
  });
});
