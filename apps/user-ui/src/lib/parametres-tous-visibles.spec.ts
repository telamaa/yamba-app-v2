/**
 * parametres-tous-visibles.spec.ts — A229 : un réglage déclaré réglable doit être ATTEIGNABLE.
 * ============================================================================================
 * `PlatformSettingsEditor` (admin-ui) parcourt `SETTING_GROUP_ORDER` puis filtre
 * le catalogue par groupe :
 *
 * ```ts
 * SETTING_GROUP_ORDER.map((g) => ({ group: g, defs: data.catalog.filter((d) => d.group === g) }))
 * ```
 *
 * **Un groupe absent de cette liste rend donc ses réglages invisibles — sans
 * aucune erreur.** Mesuré le 14/12/2026 : `savedroutes` manquait, et ses **deux**
 * clés (`savedroutes.extensionMonths`, `savedroutes.expiryNoticeDays`, D198/D216)
 * étaient **inéditables dans l'interface** alors que le catalogue les déclare
 * réglables en ligne — l'une en portée BUSINESS, l'autre en OPERATIONS.
 *
 * ── POURQUOI `tsc` NE POUVAIT PAS LE VOIR ──────────────────────────────────
 * `apps/admin-ui/tsconfig.json` redéclare `paths`, ce qui **écrase** celui de
 * `tsconfig.base.json` : cette application ne peut pas importer les contrats, et
 * **ses types sont des copies**. La copie de `SettingGroup` omettait
 * `savedroutes` — et comme elle est **self-cohérente**, un
 * `Record<SettingGroup, string>` était « complet » pour une liste incomplète.
 *
 * *Deux copies d'une liste fermée ne divergent pas par malveillance : elles
 * divergent parce que rien ne les confronte.* C'est le rôle de cette fiche —
 * même doctrine que `la-gouvernance-dit-vrai.spec.ts`, qui confronte `ci.yml` à
 * la table de `CLAUDE.md`.
 *
 * On LIT la source d'admin-ui (`readFileSync`) plutôt que de l'importer : *un
 * `import` à travers une frontière de projet est une dépendance de BUILD* (D93),
 * et admin-ui n'est pas une dépendance de user-ui.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { SETTINGS_CATALOG } from "@packages/api-contracts";

const RACINE = resolve(__dirname, "../../../..");
const FORMAT = resolve(RACINE, "apps/admin-ui/src/lib/settings-format.ts");
const TYPES = resolve(RACINE, "apps/admin-ui/src/lib/types.ts");

const lire = (chemin: string) => readFileSync(chemin, "utf8");

/** Les chaînes d'un tableau déclaré `const NOM: … = [ … ];`. */
function tableauDe(source: string, nom: string): string[] {
  const debut = source.indexOf(`${nom}: SettingGroup[] = [`);
  expect(debut).toBeGreaterThan(-1); // sans la garde, la tranche serait vide (D98)
  const fin = source.indexOf("];", debut);
  expect(fin).toBeGreaterThan(debut);
  return [...source.slice(debut, fin).matchAll(/"([a-z]+)"/g)].map((m) => m[1]);
}

/** Les membres d'une union de littéraux `export type NOM = "a" | "b" | …;`. */
function unionDe(source: string, nom: string): string[] {
  const debut = source.indexOf(`export type ${nom} =`);
  expect(debut).toBeGreaterThan(-1);
  const fin = source.indexOf(";", debut);
  expect(fin).toBeGreaterThan(debut);
  return [...source.slice(debut, fin).matchAll(/"([a-z]+)"/g)].map((m) => m[1]);
}

/** Les clés d'un `Record<SettingGroup, string>` littéral. */
function clesDuRecord(source: string, nom: string): string[] {
  const debut = source.indexOf(`${nom}: Record<SettingGroup, string> = {`);
  expect(debut).toBeGreaterThan(-1);
  const fin = source.indexOf("};", debut);
  expect(fin).toBeGreaterThan(debut);
  return [...source.slice(debut, fin).matchAll(/^\s*([a-z]+):/gm)].map((m) => m[1]);
}

const groupesDuCatalogue = [...new Set(SETTINGS_CATALOG.map((d) => d.group as string))].sort();

describe("A229 — tout groupe du catalogue est atteignable dans la page admin", () => {
  it("la fiche a bien lu un catalogue non vide", () => {
    expect(SETTINGS_CATALOG.length).toBeGreaterThan(20);
    expect(groupesDuCatalogue.length).toBeGreaterThan(10);
  });

  /**
   * **LE CŒUR DE LA FICHE.** Un réglage dont le groupe n'est pas dans l'ordre
   * n'est rendu nulle part : *un réglage déclaré réglable et introuvable est
   * pire qu'un réglage absent — on croit pouvoir le changer.*
   */
  it("aucun groupe du catalogue ne manque à SETTING_GROUP_ORDER", () => {
    const ordre = tableauDe(lire(FORMAT), "SETTING_GROUP_ORDER");
    const manquants = groupesDuCatalogue.filter((g) => !ordre.includes(g));
    expect(manquants).toEqual([]);
  });

  it("aucun groupe du catalogue ne manque à SETTING_GROUP_LABEL", () => {
    const etiquetes = clesDuRecord(lire(FORMAT), "SETTING_GROUP_LABEL");
    const manquants = groupesDuCatalogue.filter((g) => !etiquetes.includes(g));
    expect(manquants).toEqual([]);
  });

  it("aucun groupe du catalogue ne manque à la copie du type SettingGroup", () => {
    const copie = unionDe(lire(TYPES), "SettingGroup");
    const manquants = groupesDuCatalogue.filter((g) => !copie.includes(g));
    expect(manquants).toEqual([]);
  });

  /**
   * L'inverse compte aussi : un groupe nommé dans l'ordre mais que plus aucun
   * réglage ne porte afficherait une section vide — ou survivrait à son objet,
   * comme une exception qui nomme un fichier disparu (A224 lot 5).
   */
  it("et aucun groupe listé n'est orphelin du catalogue", () => {
    const ordre = tableauDe(lire(FORMAT), "SETTING_GROUP_ORDER");
    const orphelins = ordre.filter((g) => !groupesDuCatalogue.includes(g));
    expect(orphelins).toEqual([]);
  });

  /** Une fiche qui compte doit prouver qu'elle a compté. */
  it("les trois listes d'admin-ui ont été réellement lues", () => {
    expect(tableauDe(lire(FORMAT), "SETTING_GROUP_ORDER").length).toBeGreaterThan(10);
    expect(clesDuRecord(lire(FORMAT), "SETTING_GROUP_LABEL").length).toBeGreaterThan(10);
    expect(unionDe(lire(TYPES), "SettingGroup").length).toBeGreaterThan(10);
  });
});
