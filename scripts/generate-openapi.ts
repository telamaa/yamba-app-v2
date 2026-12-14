/**
 * Génère les openapi.json des services sur disque.
 * ================================================
 * Usage : npm run generate:openapi
 * Sorties versionnées dans git : ce sont les artefacts consommés par
 * les générateurs de clients mobiles (D3). Toute PR qui modifie les
 * contrats doit régénérer ces fichiers (le job CI "Contrats OpenAPI"
 * diffe les documents et échoue s'ils divergent).
 *
 * PR3 : le deal-service rejoint le trip-service (spec passée de 1 à
 * 6 opérations — moment du gel). PR4bis : le notification-service
 * rejoint (3 documents, registre commun A22). Chaque nouveau service
 * ajoute son entrée dans TARGETS.
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildOpenApiDocument as buildTripDocument } from "../apps/trip-service/src/openapi/build-openapi";
import { buildOpenApiDocument as buildDealDocument } from "../apps/deal-service/src/openapi/build-openapi";
import { buildOpenApiDocument as buildNotificationDocument } from "../apps/notification-service/src/openapi/build-openapi";
import { buildOpenApiDocument as buildMessageDocument } from "../apps/message-service/src/openapi/build-openapi";
import { buildOpenApiDocument as buildAuthDocument } from "../apps/auth-service/src/openapi/build-openapi"; // A145
const TARGETS = [
  { name: "trip-service", out: "../apps/trip-service/openapi.json", build: buildTripDocument },
  { name: "deal-service", out: "../apps/deal-service/openapi.json", build: buildDealDocument },
  { name: "notification-service", out: "../apps/notification-service/openapi.json", build: buildNotificationDocument },
  { name: "message-service", out: "../apps/message-service/openapi.json", build: buildMessageDocument },
  { name: "auth-service", out: "../apps/auth-service/openapi.json", build: buildAuthDocument },
];
/**
 * D327 — `components.schemas` EST TRIÉ, ET C'EST UNE QUESTION DE DIFF.
 *
 * L'ordre des clés venait de l'ordre d'ENREGISTREMENT dans le registre Zod,
 * c'est-à-dire de l'ordre d'ÉVALUATION des modules. Ajouter un `import` entre
 * deux fichiers de contrats suffisait donc à **réordonner les 414 schémas** des
 * cinq documents : mesuré ce jour, **15 211 lignes ajoutées et 15 199 retirées
 * pour UN champ ajouté**, avec les 413 autres schémas identiques au caractère
 * près.
 *
 * *Du bruit dans un diff n'est pas inoffensif : c'est là qu'un vrai changement
 * va se cacher* (la leçon du 29/11, mesurée à une ligne perdue pendant toute
 * une session). L'ordre des clés d'un objet JSON n'ayant aucun sens pour un
 * lecteur d'API, on le rend **stable** : le fichier généré ne bouge plus que
 * lorsque son CONTENU bouge.
 */
function schemasTries(document: ReturnType<(typeof TARGETS)[number]["build"]>) {
  const schemas = document.components?.schemas as Record<string, unknown> | undefined;
  if (!schemas) return document;
  const tries: Record<string, unknown> = {};
  for (const cle of Object.keys(schemas).sort()) tries[cle] = schemas[cle];
  return { ...document, components: { ...document.components, schemas: tries } };
}

for (const t of TARGETS) {
  const outPath = resolve(__dirname, t.out);
  const document = schemasTries(t.build());
  writeFileSync(outPath, JSON.stringify(document, null, 2) + "\n", "utf-8");
  const schemaCount = Object.keys(
    (document.components?.schemas as object) ?? {}
  ).length;
  console.log(`✅ OpenAPI 3.1 écrit (${t.name}) : ${outPath}`);
  console.log(`   ${schemaCount} schémas dans components.schemas`);
}
