import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TicketRejectionReasonSchema } from "@packages/api-contracts";
import { TICKET_REJECTION_LABELS } from "./admin-trips.rules";
import { TICKET_REJECTION_REASONS } from "./ticket-status.rules";

/**
 * D129 3A — LES MOTS DIFFÈRENT PAR REGISTRE, LES CODES JAMAIS.
 *
 * Un code de refus vit dans CINQ domiciles : l'énumération Zod (la source),
 * les libellés de l'email (des FRAGMENTS de phrase — « document illisible »),
 * les deux dictionnaires du site et les deux du téléphone (des PHRASES, qui
 * disent quoi refaire). Ces registres sont différents **à dessein** : une
 * phrase d'écran n'est pas un fragment d'email, et vouloir les unifier
 * appauvrirait les deux.
 *
 * Ce qui ne doit JAMAIS diverger, c'est la liste des codes. Un cinquième motif
 * ajouté au contrat sans sa phrase ferait lire au Voyageur le chemin d'une clé
 * i18n (D83) ou un email amputé. Ce recensement compte donc les domiciles —
 * motif d'A224 lot 5 : une couverture dit « combien de code tourne », un
 * recensement dit **quel endroit personne ne surveille**.
 *
 * Les deux fronts sont lus avec `readFileSync`, jamais importés (D93).
 */
const RACINE = join(__dirname, "../../../..");
const lire = (chemin: string) => readFileSync(join(RACINE, chemin), "utf-8");
const json = (chemin: string) => JSON.parse(lire(chemin)) as Record<string, any>;

const CODES = [...TicketRejectionReasonSchema.options].sort();

describe("D129 — les cinq domiciles d'un code de refus", () => {
  it("la copie du service est celle du contrat", () => {
    // `ticket-status.rules.ts` recopie les quatre codes pour pouvoir rester
    // PUR (aucun import de contrat dans une règle appelée à chaud).
    expect([...TICKET_REJECTION_REASONS].sort()).toEqual(CODES);
  });

  it("l'email a un fragment par code, dans les deux langues", () => {
    for (const langue of ["fr", "en"] as const) {
      expect(Object.keys(TICKET_REJECTION_LABELS[langue]).sort()).toEqual(CODES);
      for (const code of CODES) {
        const fragment = TICKET_REJECTION_LABELS[langue][code as keyof typeof TICKET_REJECTION_LABELS["fr"]];
        expect(fragment.length).toBeGreaterThan(5);
        // Un FRAGMENT : il s'insère dans une phrase, il ne la termine pas.
        expect(fragment).not.toMatch(/[.!]$/);
      }
    }
  });

  it("le site a une phrase par code, dans les deux langues", () => {
    for (const langue of ["fr", "en"] as const) {
      const bloc = json(`apps/user-ui/messages/${langue}/myTrips.json`).detail.ticketRefused;
      expect(Object.keys(bloc.rejection).sort()).toEqual(CODES);
      for (const code of CODES) expect(bloc.rejection[code]).toMatch(/[.!]$/);
    }
  });

  it("le téléphone a une phrase par code, dans les deux langues", () => {
    for (const langue of ["fr", "en"] as const) {
      const bloc = json(`apps/mobile/messages/${langue}/myTrips.json`).ticket;
      expect(Object.keys(bloc.rejection).sort()).toEqual(CODES);
      for (const code of CODES) expect(bloc.rejection[code]).toMatch(/[.!]$/);
    }
  });

  it("et les deux fronts disent la MÊME chose, parce que c'est le même refus", () => {
    // Deux fronts corrigés dans la même passe avaient déjà divergé (D99 bis) :
    // la parité se vérifie, elle ne se suppose pas.
    for (const langue of ["fr", "en"] as const) {
      const site = json(`apps/user-ui/messages/${langue}/myTrips.json`).detail.ticketRefused;
      const phone = json(`apps/mobile/messages/${langue}/myTrips.json`).ticket;
      for (const code of CODES) expect(phone.rejection[code]).toBe(site.rejection[code]);
      expect(phone.rejectionUnknown).toBe(site.rejectionUnknown);
      expect(phone.consequence).toBe(site.consequence);
    }
  });

  it("le recensement a bien recensé", () => {
    // Une fiche qui compte doit prouver qu'elle a compté : quatre codes, cinq
    // domiciles. Un recensement vide serait vert pour la pire des raisons.
    expect(CODES).toHaveLength(4);
    const domiciles = [
      "packages/libs/api-contracts/src/trip/trip.enums.ts",
      "apps/trip-service/src/lib/admin-trips.rules.ts",
      "apps/user-ui/messages/fr/myTrips.json",
      "apps/user-ui/messages/en/myTrips.json",
      "apps/mobile/messages/fr/myTrips.json",
    ];
    for (const domicile of domiciles) expect(lire(domicile)).toContain("NAME_MISMATCH");
  });
});
