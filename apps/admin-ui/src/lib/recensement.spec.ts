import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

/**
 * recensement.spec.ts — QUI, DANS LE BACK-OFFICE, NE REGARDE PERSONNE ? (R73.2)
 * =============================================================================
 * Le pendant exact de `apps/user-ui/src/lib/recensement.spec.ts` (A224 lot 5),
 * et la pièce qui empêche cette dette de revenir.
 *
 * ── CE QUE CE N'EST PAS : UN SEUIL DE COUVERTURE ────────────────────────────
 * Un seuil répond « combien de code tourne ». Celui-ci répond **« quel module
 * nobody watches »**, et c'est la seconde question qui a coûté cinq lots à
 * A224 — puis **un mois de plus** au back-office, qui portait **66 fichiers et
 * 6 419 lignes sans une seule fiche** jusqu'au 18/12/2026, sur la surface où un
 * opérateur rembourse, suspend et efface.
 *
 * *Un seuil de 80 % reste muet sur le fichier entier qu'on vient d'ajouter ;
 * une liste de modules oubliés, non.*
 *
 * ── TROIS DÉTAILS PORTENT LA CONCEPTION, TOUS VENUS D'A224 LOT 5 ────────────
 *   · **la raison d'une exception est obligatoire** et dépasse vingt
 *     caractères — *une exception sans raison est une omission déguisée* ;
 *   · **une exception qui nomme un fichier disparu ROUGIT** — sinon elle
 *     survit à son objet et devient un mensonge archivé ;
 *   · **le balayage se garde lui-même** : une boucle sur une liste vide est
 *     verte pour la pire des raisons.
 */

const LIB = resolve(__dirname);

/**
 * Les modules qu'aucune fiche n'éprouve, avec la raison — vérifiée, pas copiée.
 *
 * ⚠️ Ces deux-là ne sont pas des dettes : ce sont les deux seules formes que la
 * frontière du harnais (`testEnvironment: node`, aucun rendu) ne peut pas
 * franchir sans changer de nature.
 */
const SANS_FICHE: Record<string, string> = {
  "api.ts":
    "client HTTP : il n'y a aucune règle à éprouver sans réseau, et le rejouer demanderait un faux serveur — ce qu'il décide (le rafraîchissement de session) se voit en recette navigateur",
  "types.ts":
    "déclarations de types PURES : zéro ligne exécutable, donc rien à JOUER — mais leur CONTENU est confronté aux cinq contrats OpenAPI par `types-du-contrat.spec.ts`, qui a trouvé le champ `skipped` servi et non déclaré",
};

const modules = (): string[] =>
  readdirSync(LIB)
    .filter((f) => f.endsWith(".ts") && !f.endsWith(".spec.ts") && !f.endsWith(".d.ts"))
    .sort();

const aUneFiche = (module: string): boolean => {
  const fiche = module.replace(/\.ts$/, ".spec.ts");
  return readdirSync(LIB).includes(fiche);
};

describe("tout module pur du back-office est couvert, ou NOMMÉ", () => {
  it("le balayage a bien balayé — sinon tout ce qui suit est vert pour rien", () => {
    expect(modules().length).toBeGreaterThanOrEqual(5);
    expect(modules()).toContain("format.ts");
    expect(modules()).toContain("permissions.ts");
  });

  it("⛔ aucun module n'est oublié : couvert par une fiche, ou nommé avec sa raison", () => {
    const oublies = modules().filter((m) => !aUneFiche(m) && !(m in SANS_FICHE));
    expect(oublies).toEqual([]);
  });

  it("chaque raison dépasse vingt caractères", () => {
    const trop_courtes = Object.entries(SANS_FICHE)
      .filter(([, raison]) => raison.length <= 20)
      .map(([module]) => module);
    expect(trop_courtes).toEqual([]);
  });

  it("⛔ aucune exception ne nomme un fichier DISPARU", () => {
    // *Une exception qui survit à son objet devient un mensonge archivé.*
    const fantomes = Object.keys(SANS_FICHE).filter((m) => !modules().includes(m));
    expect(fantomes).toEqual([]);
  });

  it("⛔ et aucune exception ne masque une fiche qui EXISTE", () => {
    // Le défaut symétrique : un module couvert mais déclaré « sans fiche » fait
    // croire à un trou, et le prochain lot « comblera » un trou inexistant.
    const inutiles = Object.keys(SANS_FICHE).filter((m) => aUneFiche(m));
    expect(inutiles).toEqual([]);
  });
});

describe("la frontière du harnais est tenue dans les fiches elles-mêmes", () => {
  const fiches = (): string[] => readdirSync(LIB).filter((f) => f.endsWith(".spec.ts")).sort();

  it("il y a bien des fiches à examiner", () => {
    expect(fiches().length).toBeGreaterThanOrEqual(5);
  });

  it("⛔ aucune fiche n'importe un composant — le harnais n'en rend aucun", () => {
    // A223/A224 : rendre du React demanderait jsdom + @testing-library. Quand un
    // composant porte une règle qu'on veut éprouver, c'est la RÈGLE qui sort.
    const fautives: string[] = [];
    for (const f of fiches()) {
      const source = readFileSync(resolve(LIB, f), "utf8");
      for (const m of source.matchAll(/^import .* from ["']([^"']+)["']/gm)) {
        const cible = m[1];
        if (cible.startsWith("@/components") || cible === "react" || cible.startsWith("next/")) {
          fautives.push(`${f} → ${cible}`);
        }
      }
    }
    expect(fautives).toEqual([]);
  });

  it("⛔ et aucune fiche n'IMPORTE un `@packages` — on LIT le contrat, on ne le tire pas", () => {
    // *Un `import` au travers d'une frontière de projet est une dépendance de
    // BUILD* (D93, 53,6 s mesurées) : `nx test admin-ui` se mettrait à
    // construire les paquets avant de jouer une seule fiche. Les confrontations
    // au contrat passent donc par `readFileSync`.
    const fautives: string[] = [];
    for (const f of fiches()) {
      const source = readFileSync(resolve(LIB, f), "utf8");
      for (const m of source.matchAll(/^import .* from ["'](@packages[^"']*)["']/gm)) {
        fautives.push(`${f} → ${m[1]}`);
      }
    }
    expect(fautives).toEqual([]);
  });
});
