import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TicketRejectionReasonSchema } from "@packages/api-contracts";
import { MOTIFS_DE_REFUS, cleDuMotifDeRefus } from "./billet-refuse";

/**
 * D129 — un refus dit pourquoi, côté site.
 *
 * ② et ③ visent l'angle mort de D83 2A : une clé CALCULÉE
 * (`detail.ticketRefused.rejection.${code}`) n'est vue ni par `tsc` (un
 * gabarit se type toujours), ni par le contrôle i18n de la CI (il compare FR
 * et EN ENTRE EUX, donc deux absences se répondent), ni par le harnais
 * navigateur (aucun rendu). Une clé manquante ferait lire au Voyageur le
 * CHEMIN de la clé.
 */
const RACINE = join(__dirname, "../../../../..");
const dictionnaire = (langue: "fr" | "en") =>
  JSON.parse(readFileSync(join(RACINE, `apps/user-ui/messages/${langue}/myTrips.json`), "utf-8")) as {
    detail: { ticketRefused: Record<string, Record<string, string> | string> };
  };

describe("D129 ① — les codes du site sont ceux du contrat", () => {
  it("quatre motifs, dans l'ordre du contrat", () => {
    expect([...MOTIFS_DE_REFUS]).toEqual([...TicketRejectionReasonSchema.options]);
  });
});

describe("D129 ② — la clé est calculée, et son repli est un fourre-tout assumé", () => {
  it("un code connu donne sa phrase", () => {
    expect(cleDuMotifDeRefus("ILLEGIBLE")).toBe("detail.ticketRefused.rejection.ILLEGIBLE");
    expect(cleDuMotifDeRefus("SUSPICIOUS")).toBe("detail.ticketRefused.rejection.SUSPICIOUS");
  });

  it("tout le reste donne la phrase générique — jamais l'identifiant", () => {
    // `null` est le cas RÉEL : un billet refusé avant C-PR4 n'a pas de motif.
    for (const valeur of [null, undefined, "", "MOTIF_INVENTE", "illegible", 42, {}, []]) {
      expect(cleDuMotifDeRefus(valeur)).toBe("detail.ticketRefused.rejectionUnknown");
    }
  });

  it("la clé rendue ne contient jamais le code brut hors de sa place", () => {
    // Contre-épreuve du défaut D83 : si la fonction concaténait un code
    // inconnu, la clé le porterait.
    expect(cleDuMotifDeRefus("MOTIF_INVENTE")).not.toContain("MOTIF_INVENTE");
  });
});

describe("D129 ③ — les deux dictionnaires répondent à toutes les clés calculées", () => {
  const langues: ("fr" | "en")[] = ["fr", "en"];

  it.each(langues)("%s : une phrase par motif, et le repli", (langue) => {
    const bloc = dictionnaire(langue).detail.ticketRefused;
    const rejection = bloc.rejection as Record<string, string>;
    for (const code of MOTIFS_DE_REFUS) {
      expect(typeof rejection[code]).toBe("string");
      expect(rejection[code].length).toBeGreaterThan(20);
    }
    expect(Object.keys(rejection).sort()).toEqual([...MOTIFS_DE_REFUS].sort());
    for (const cle of ["title", "rejectionUnknown", "consequence", "howTo"]) {
      expect(typeof bloc[cle]).toBe("string");
      expect((bloc[cle] as string).length).toBeGreaterThan(10);
    }
  });

  it("aucune phrase n'est restée en français dans le dictionnaire anglais", () => {
    const fr = dictionnaire("fr").detail.ticketRefused;
    const en = dictionnaire("en").detail.ticketRefused;
    for (const code of MOTIFS_DE_REFUS) {
      expect((en.rejection as Record<string, string>)[code]).not.toBe(
        (fr.rejection as Record<string, string>)[code]
      );
    }
    for (const cle of ["title", "rejectionUnknown", "consequence", "howTo"]) {
      expect(en[cle]).not.toBe(fr[cle]);
    }
  });

  it("`SUSPICIOUS` reste VAGUE, et c'est une décision (D129 1C)", () => {
    // On n'apprend pas à un fraudeur ce qui l'a trahi.
    const fr = (dictionnaire("fr").detail.ticketRefused.rejection as Record<string, string>).SUSPICIOUS;
    const en = (dictionnaire("en").detail.ticketRefused.rejection as Record<string, string>).SUSPICIOUS;
    expect(fr).not.toMatch(/fraude|falsifi|faux|suspect/i);
    expect(en).not.toMatch(/fraud|forged|fake|suspicious/i);
  });
});

describe("D129 ④ — l'écran dit l'état, la sortie et la vérité", () => {
  const composant = () =>
    readFileSync(join(RACINE, "apps/user-ui/src/components/trips/detail/TripDetails.tsx"), "utf-8");

  it("le bloc se décide sur la SYNTHÈSE serveur, pas sur la présence d'un motif", () => {
    expect(composant()).toContain('trip.ticketVerificationStatus === "REJECTED"');
  });

  it("il passe par la règle extraite, et ne recopie pas la liste des codes", () => {
    const code = composant();
    expect(code).toContain("cleDuMotifDeRefus");
    expect(code).not.toContain('"DATES_MISMATCH"');
  });

  it("la sortie est NOMMÉE et elle est juste au-dessous", () => {
    // Déposer un nouveau billet remet la vérification en attente côté serveur.
    // Une sortie que l'écran ne montre pas n'est pas une sortie (D103).
    const code = composant();
    expect(code).toContain('t("detail.ticketRefused.howTo")');
    expect(code.indexOf("ticketRefused.title")).toBeLessThan(code.indexOf("detail.documentsTitle"));
  });

  it("la phrase de conséquence dit vrai : le trajet RESTE en ligne", () => {
    // MESURÉ le 29/11 : un refus coûte le badge public, 2 points de pertinence
    // (`feed-ranking.ts`) et le filtre « billet vérifié » — le trajet reste
    // PUBLISHED et réservable. Régime ② des fiches de recette (D126).
    expect((dictionnaire("fr").detail.ticketRefused.consequence as string)).toContain("reste en ligne");
    expect((dictionnaire("en").detail.ticketRefused.consequence as string)).toContain("stays online");
    for (const langue of langues()) {
      expect(dictionnaire(langue).detail.ticketRefused.consequence as string).not.toMatch(
        /supprim|retir|suspend|removed|deleted|offline|hors ligne/i
      );
    }
  });

  it("et les mots du STATUT n'ont plus qu'un domicile (D129 3A)", () => {
    // Le site les portait en deux endroits : le dictionnaire et trois
    // ternaires `isFr ? … : …` dans `TripDocumentsManager`, que la règle du
    // dépôt interdit mot pour mot.
    const manager = readFileSync(
      join(RACINE, "apps/user-ui/src/components/trips/create/TripDocumentsManager.tsx"),
      "utf-8"
    );
    expect(manager).toContain("detail.ticketStatus.${status}");
    for (const mot of ["En vérification", "Vérifié", "Rejeté", "Pending", "Verified", "Rejected"]) {
      expect(manager).not.toContain(`"${mot}"`);
    }
  });
});

function langues(): ("fr" | "en")[] {
  return ["fr", "en"];
}
