import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";

/**
 * aucun-google-dans-le-navigateur.spec.ts — LA CLÉ NE REVIENT PAS (D247)
 * =======================================================================
 * A211 avait mis l'autocomplétion de lieux derrière un relais serveur, **et
 * n'avait déplacé que le téléphone**. D209 3A l'a mesuré et nommé comme dette :
 * le site chargeait encore la bibliothèque Places **dans la page**, avec une
 * clé publiée au client.
 *
 * D247 ferme cette dette. Cette fiche empêche qu'elle se rouvre, et c'est tout
 * son objet : *une dette fermée sans garde se rouvre au premier appelant
 * pressé* — le dépôt a déjà vu `max-w-7xl` recopié 51 fois à côté d'une source
 * de vérité que personne n'importait (D110).
 *
 * ── CE QU'ELLE VISE, ET CE QU'ELLE NE VISE PAS ──────────────────────────────
 * Elle vise des **usages** : une ligne d'`import`, un accès à
 * `process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`, une référence au type global
 * `google.maps`. Elle **dépouille les commentaires** avant de chercher, parce
 * que les fichiers de ce lot EXPLIQUENT la règle en citant ce qu'elle interdit
 * — *une fiche qui viserait le mot rougirait sur sa propre documentation*,
 * défaut payé six fois ce mois-ci dans ce dépôt.
 *
 * Elle ne dit rien du relais lui-même : son contrat est gardé par
 * `places-relay.spec.ts`, qui confronte les noms de champs des DEUX routes
 * (D246).
 */
const WEB = resolve(__dirname, "../..");
const RACINE = resolve(WEB, "../..");

/** Tous les `.ts`/`.tsx` du site, récursivement. */
function sources(dossier: string, acc: string[] = []): string[] {
  for (const entree of readdirSync(dossier)) {
    const chemin = join(dossier, entree);
    if (statSync(chemin).isDirectory()) {
      sources(chemin, acc);
    } else if (/\.tsx?$/.test(entree)) {
      acc.push(chemin);
    }
  }
  return acc;
}

/** Le code SEUL : commentaires de bloc et de ligne retirés. */
function codeSeul(chemin: string): string {
  return sansCommentaires(readFileSync(chemin, "utf8"));
}

/**
 * Les sources du site, **cette fiche exclue**.
 *
 * Premier jet : elle se trouvait elle-même, parce qu'elle NOMME ce qu'elle
 * interdit — dans ses noms de tests et dans ses motifs. Dépouiller les
 * commentaires ne suffit pas : un nom de test n'est pas un commentaire.
 *
 * L'exclusion est systématique, et pas seulement là où elle a rougi : les
 * autres balayages passaient par chance (leurs motifs sont échappés, donc ils
 * ne se reconnaissent pas eux-mêmes), et *une garde qui tient par chance tient
 * jusqu'au prochain motif écrit autrement.* C'est le défaut qu'A224 lot 5 a
 * trouvé dans son propre recensement, et D110 dans le sien.
 */
const FICHIERS = sources(join(WEB, "src")).filter((f) => f !== __filename);

describe("le site n'appelle plus Google depuis le navigateur", () => {
  it("la garde se garde : les sources du site ont bien été lues", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(FICHIERS.length).toBeGreaterThan(300);
    expect(FICHIERS.some((f) => f.endsWith("CityAutocomplete.tsx"))).toBe(true);
  });

  it("**aucun fichier ne lit `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`**", () => {
    /**
     * C'est le cœur du lot : une clé dans le bundle client est extractible,
     * donc facturable par n'importe qui. Le motif de A211, mot pour mot,
     * appliqué au navigateur.
     *
     * On vise l'ACCÈS (`process.env.…`), pas le nom : `.env.example` et les
     * documents de `context/` le citent pour expliquer son retrait.
     */
    const fautifs = FICHIERS.filter((f) =>
      /process\.env\.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY/.test(codeSeul(f))
    ).map((f) => f.replace(RACINE, ""));
    expect(fautifs).toEqual([]);
  });

  it("aucun fichier n'importe le chargeur de la bibliothèque Google", () => {
    const fautifs = FICHIERS.filter((f) => {
      const code = codeSeul(f);
      return (
        /from\s+["']@googlemaps\//.test(code) ||
        /from\s+["']@\/lib\/google(Maps|Places)["']/.test(code)
      );
    }).map((f) => f.replace(RACINE, ""));
    expect(fautifs).toEqual([]);
  });

  it("et les deux modules qui le chargeaient n'existent plus", () => {
    // *Supprimer plutôt que vider* : un module mort finit par être relu comme
    // une source possible (D178).
    for (const parti of ["src/lib/googleMaps.ts", "src/lib/googlePlaces.ts"]) {
      expect(() => statSync(join(WEB, parti))).toThrow();
    }
  });

  it("aucun fichier ne référence le type global `google.maps`", () => {
    /**
     * `@types/google.maps` est retiré des dépendances. Une référence
     * survivante ne casserait pas le typecheck tout de suite — TypeScript
     * traiterait `google` comme un global inconnu seulement là où il est
     * utilisé — donc la garde est ici plutôt que dans le compilateur.
     */
    const fautifs = FICHIERS.filter((f) => /\bgoogle\.maps\./.test(codeSeul(f))).map((f) =>
      f.replace(RACINE, "")
    );
    expect(fautifs).toEqual([]);
  });

  it("la dépendance et ses types ont quitté le `package.json`", () => {
    const manifeste = JSON.parse(readFileSync(join(RACINE, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };
    expect(manifeste.dependencies?.["@googlemaps/js-api-loader"]).toBeUndefined();
    expect(manifeste.devDependencies?.["@types/google.maps"]).toBeUndefined();
    // La garde se garde : le manifeste a bien été lu.
    expect(Object.keys(manifeste.dependencies ?? {}).length).toBeGreaterThan(20);
  });

  it("`.env.example` ne déclare plus la clé publique, et déclare toujours celle du serveur", () => {
    /**
     * `.env.example` est le seul endroit où un développeur apprend quelles
     * clés exister. Laisser la publique y figurer ferait recréer la dette au
     * prochain poste installé — *un exemple est une instruction.*
     */
    const exemple = readFileSync(join(RACINE, ".env.example"), "utf8");
    const declarations = exemple
      .split("\n")
      .filter((l) => /^[A-Z_]+=/.test(l.trim()))
      .map((l) => l.split("=")[0]);
    expect(declarations).not.toContain("NEXT_PUBLIC_GOOGLE_MAPS_API_KEY");
    expect(declarations).toContain("GOOGLE_MAPS_SERVER_API_KEY");
  });
});

describe("et le composant d'autocomplétion passe bien par le relais", () => {
  const COMPOSANT = join(WEB, "src/components/search/CityAutocomplete.tsx");

  it("il appelle les deux fonctions du relais", () => {
    // On vise l'APPEL, pas le nom : une ligne d'`import` suffirait à satisfaire
    // un `toContain`, et un contre-essai a pris une garde de ce dépôt en faute
    // exactement là (D245 5A).
    const code = codeSeul(COMPOSANT).replace(/^\s*import[\s\S]*?;\s*$/gm, "");
    expect(/\bsuggererDesLieux\s*\(/.test(code)).toBe(true);
    expect(/\bdetailDuLieu\s*\(/.test(code)).toBe(true);
    expect(/\bnouveauJetonDeSession\s*\(/.test(code)).toBe(true);
  });

  it("il distingue « indisponible » de « aucun résultat »", () => {
    // Avant ce lot, l'erreur était avalée dans un `console.warn` et la liste
    // vidée : un réseau coupé se lisait comme une ville inexistante.
    const code = codeSeul(COMPOSANT);
    expect(code).toContain('statut === "indisponible"');
    expect(code).toContain("setIndisponible");
  });

  it("**et le repli « France » a disparu**", () => {
    /**
     * Il existait parce que le chargeur navigateur était configuré
     * `region: "FR"` : Google omettait alors le pays des lieux français. Le
     * relais n'envoie aucun biais de région, donc le pays revient pour Paris
     * comme pour Kinshasa.
     *
     * *Un repli dont la raison est le TRANSPORT disparaît avec le transport —
     * et s'il survit, il devient un mensonge* : après le port, un sous-titre
     * vide ne veut plus dire « c'est français », il veut dire « Google n'a
     * rien donné ». Étiqueter un lieu inconnu « France » dans un produit dont
     * les corridors sont africains est le défaut que D240 a refusé.
     */
    const code = codeSeul(COMPOSANT);
    expect(code).not.toContain('|| "France"');
    expect(code).not.toContain('"France"');
  });

  it("et la prop morte `regionBias` n'est plus déclarée nulle part", () => {
    // Mesuré avant retrait : zéro appelant, pour une prop câblée en cinq
    // endroits. *Un paramètre qu'aucun appelant ne peut atteindre n'est pas une
    // option, c'est du code qui dort.*
    const fautifs = FICHIERS.filter((f) => /\bregionBias\b/.test(codeSeul(f))).map((f) =>
      f.replace(RACINE, "")
    );
    expect(fautifs).toEqual([]);
  });
});
