/**
 * build-legal-content.mjs — les documents légaux, du markdown au module
 * ======================================================================
 * **POURQUOI UN GÉNÉRATEUR PLUTÔT QUE DU TYPESCRIPT ÉCRIT À LA MAIN.** Ces
 * textes sont relus et corrigés par un juriste, pas par un développeur : la
 * source d'écriture reste du **markdown** (`packages/libs/legal/content/*.md`).
 *
 * Mais le téléphone ne peut pas lire un fichier au lancement — Metro empaquette
 * des modules, pas un système de fichiers. Les deux fronts lisent donc un module
 * TypeScript, généré depuis les markdown.
 *
 * Même motif que `npm run settings-doc` (D62), et la même garantie : **une fiche
 * compare le généré aux sources**, donc une correction juridique oubliée au
 * `npm run legal-content` fait rougir la CI au lieu de passer en silence.
 *
 *   npm run legal-content
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const RACINE = resolve(import.meta.dirname, "..");
const SOURCES = join(RACINE, "packages/libs/legal/content");
const CIBLE = join(RACINE, "packages/libs/legal/documents.generated.ts");

/**
 * Échappe ce qui casserait un gabarit de chaîne : l'accent grave et `${`.
 * Les documents contiennent du code en ligne (`` `terms` ``), donc ce n'est pas
 * théorique — c'est la première chose qui aurait cassé la génération.
 */
const echapper = (texte) => texte.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${");

const fichiers = readdirSync(SOURCES)
  .filter((f) => f.endsWith(".md"))
  .sort();

const entrees = fichiers.map((f) => {
  const cle = f.replace(/\.md$/, "").replace(/-/g, "_");
  const contenu = readFileSync(join(SOURCES, f), "utf8");
  return { f, cle, contenu };
});

const sortie = `/**
 * documents.generated.ts — GÉNÉRÉ, ne pas modifier à la main.
 * ===========================================================
 * Produit par \`npm run legal-content\` depuis \`packages/libs/legal/content/*.md\`,
 * qui reste la source d'écriture (un juriste relit du markdown).
 *
 * Les deux fronts lisent ce module : le site parce qu'une page serveur ne doit
 * pas dépendre d'un chemin de fichier à l'exécution, le téléphone parce que
 * Metro empaquette des modules et pas un système de fichiers.
 *
 * Une fiche compare ce fichier à ses sources : une correction juridique oubliée
 * au \`npm run legal-content\` fait rougir la CI.
 */

export const DOCUMENTS_LEGAUX = {
${entrees.map((e) => `  ${e.cle}: \`${echapper(e.contenu)}\`,`).join("\n")}
} as const;

export type CleDeDocumentLegal = keyof typeof DOCUMENTS_LEGAUX;
`;

writeFileSync(CIBLE, sortie, "utf8");
console.log(
  `✅ ${entrees.length} document(s) légal/légaux écrits dans packages/libs/legal/documents.generated.ts`
);
for (const e of entrees) console.log(`   · ${e.f} → ${e.cle} (${e.contenu.length} caractères)`);
