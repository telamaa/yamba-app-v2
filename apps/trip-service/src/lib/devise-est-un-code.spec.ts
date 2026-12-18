import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { YambaTripResultSchema } from "@packages/api-contracts";
import { sansCommentaires } from "@packages/source/sans-commentaires";

/**
 * D130 1A — LA DEVISE EST UN CODE, PAS UN CARACTÈRE.
 *
 * `GET /trips/search` servait `currency: "€"` ; les deux fronts passent ce
 * champ à `Intl` comme CODE devise. `Intl` refuse « € », tombe dans le repli,
 * et la carte affichait « 24.85 € » — point décimal anglais, symbole à la
 * française : juste dans AUCUNE des deux langues, en fr comme en en (mesuré
 * dans le DOM le 29/11, à 1440 px et à 390 px).
 *
 * Le contrat lui-même documentait le symbole (« Symbole, pas le code ISO »)
 * pendant que les deux fronts documentaient l'inverse dans un commentaire
 * chacun. Ces fiches tiennent la nouvelle loi dans les trois endroits.
 */
const RACINE = join(__dirname, "../../../..");
const lire = (chemin: string) => readFileSync(join(RACINE, chemin), "utf-8");

describe("D130 1A — le champ `currency` de la recherche", () => {
  it("le mappeur sert le code de la base, jamais un symbole", () => {
    const code = lire("apps/trip-service/src/lib/trip-mappers.ts");
    expect(code).toContain("currency: trip.currencyCode");
    expect(code).not.toContain("symbolFor");
  });

  it("la table devise → symbole n'existe plus dans le service", () => {
    // D123 dénonçait « deux tables devise→symbole à une seule entrée ». La
    // dernière disparaît : c'est `Intl` qui place le symbole, parce que lui
    // seul connaît la langue du lecteur.
    expect(existsSync(join(RACINE, "apps/trip-service/src/lib/currency.ts"))).toBe(false);
  });

  it("le contrat annonce un code ISO, et son exemple n'est pas un symbole", () => {
    const champ = (YambaTripResultSchema.shape as Record<string, { meta?: () => Record<string, unknown> }>).currency;
    const meta = (champ as unknown as { meta: () => Record<string, unknown> }).meta();
    expect(String(meta.example)).toMatch(/^[A-Z]{3}$/);
    expect(String(meta.description)).toMatch(/ISO 4217/);
  });

  it("aucun symbole monétaire ne subsiste dans les sources du service", () => {
    // Le balayage vise le SENS : un caractère de devise dans du code (pas dans
    // un commentaire) est une mise en forme faite au mauvais endroit.
    const code = sansCommentaires(lire("apps/trip-service/src/lib/trip-mappers.ts"));
    expect(code).not.toMatch(/["'`][€$£][ "'`]/);
  });
});
