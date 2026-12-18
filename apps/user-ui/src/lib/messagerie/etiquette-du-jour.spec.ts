/**
 * etiquette-du-jour.spec.ts — la mise en phrase, et ce qu'elle refuse d'inventer (R74).
 * =====================================================================================
 * La DÉCISION est éprouvée par `paliers-du-jour.spec.ts` (22 fiches, quatre
 * frontières). Celle-ci éprouve la **mise en phrase** — et la distinction est
 * volontaire : *une règle qui porte son libellé force sa traduction à vivre avec
 * elle* (D274), donc les deux ne vivent pas dans le même fichier.
 */
import {
  dateComplete,
  etiquetteDuJour,
  heureDuMessage,
} from "@/lib/messagerie/etiquette-du-jour";

/** Un mercredi à 14 h 30 — pour que « lundi » existe dans la semaine en cours. */
const MERCREDI = new Date(2026, 11, 16, 14, 30).getTime();
const le = (a: number, m: number, j: number, h = 12, min = 0) =>
  new Date(a, m - 1, j, h, min).toISOString();

/** Un traducteur qui rend sa clé : on vérifie QUELLE clé est demandée. */
const t = (cle: string) => cle;

describe("① les deux paliers relatifs passent par une CLÉ, jamais par une date", () => {
  it("le jour même demande `thread.today`", () => {
    expect(etiquetteDuJour(le(2026, 12, 16, 9), MERCREDI, "fr", t)).toBe("thread.today");
  });

  it("la veille demande `thread.yesterday`", () => {
    expect(etiquetteDuJour(le(2026, 12, 15), MERCREDI, "fr", t)).toBe("thread.yesterday");
  });

  it("…et ces deux clés existent dans les DEUX dictionnaires du site", () => {
    // Le site n'en avait AUCUNE avant R74 : il n'a jamais dit « Aujourd'hui »,
    // là où le téléphone le disait. C'était la divergence que le lot a trouvée.
    const dico = (langue: string) =>
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      require(`../../../messages/${langue}/messaging.json`) as { thread: Record<string, string> };
    for (const langue of ["fr", "en"]) {
      expect(typeof dico(langue).thread.today).toBe("string");
      expect(typeof dico(langue).thread.yesterday).toBe("string");
    }
    expect(dico("fr").thread.today).not.toBe(dico("en").thread.today);
  });
});

describe("② les paliers datés sont mis en forme par la LOCALE", () => {
  it("un jour de la semaine en cours ne montre QUE le jour", () => {
    const rendu = etiquetteDuJour(le(2026, 12, 14), MERCREDI, "fr-FR", t);
    expect(rendu.toLowerCase()).toContain("lundi");
    // Ni quantième ni mois : c'est tout l'intérêt du palier.
    expect(rendu).not.toMatch(/\d/);
  });

  it("au-delà de la semaine, le quantième et le mois reviennent", () => {
    const rendu = etiquetteDuJour(le(2026, 12, 7), MERCREDI, "fr-FR", t);
    expect(rendu).toContain("7");
    expect(rendu.toLowerCase()).toContain("décembre");
    // Sans l'année : on est dans l'année civile en cours.
    expect(rendu).not.toContain("2026");
  });

  it("⛔ hors de l'année civile, l'année s'affiche — une date sans année est FAUSSE", () => {
    const rendu = etiquetteDuJour(le(2025, 12, 16), MERCREDI, "fr-FR", t);
    expect(rendu).toContain("2025");
  });

  it("la langue du lecteur décide des mots, pas le module", () => {
    const fr = etiquetteDuJour(le(2026, 12, 7), MERCREDI, "fr-FR", t);
    const en = etiquetteDuJour(le(2026, 12, 7), MERCREDI, "en-GB", t);
    expect(fr).not.toBe(en);
    expect(en.toLowerCase()).toContain("december");
  });
});

describe("③ ce qu'il refuse d'inventer", () => {
  it.each([
    ["une chaîne vide", ""],
    ["du charabia", "pas-une-date"],
  ])("%s rend une étiquette VIDE, pas « Aujourd'hui »", (_, iso) => {
    // *Un message mal daté reste dans le fil, il ne se fait pas passer pour
    // récent* : `grouperParJour` le rattache au groupe en cours, et un
    // séparateur vide ne s'affiche pas.
    expect(etiquetteDuJour(iso, MERCREDI, "fr", t)).toBe("");
  });

  it("une heure illisible rend une chaîne vide, pas « Invalid Date »", () => {
    expect(heureDuMessage("pas-une-date", "fr")).toBe("");
    expect(dateComplete("", "fr")).toBe("");
  });
});

describe("④ l'heure du message, et la date complète de l'infobulle", () => {
  it("l'heure est heures:minutes, sans secondes", () => {
    const rendu = heureDuMessage(le(2026, 12, 16, 18, 9), "fr-FR");
    expect(rendu).toMatch(/^\d{2}[:h ]\d{2}$/);
    expect(rendu).toContain("09");
  });

  it("la date complète porte TOUJOURS son année — c'est ce que le séparateur tait", () => {
    // Quand le groupe affiche « Aujourd'hui », la date exacte n'est nulle part
    // ailleurs : l'infobulle la porte. *Un geste, trois faits* (D206).
    const rendu = dateComplete(le(2026, 12, 16), "fr-FR");
    expect(rendu).toContain("2026");
    expect(rendu).toContain("16");
    expect(rendu.toLowerCase()).toContain("décembre");
  });

  it("…et elle ne répète plus l'heure, qui est désormais sous la bulle", () => {
    expect(dateComplete(le(2026, 12, 16, 18, 9), "fr-FR")).not.toContain("18");
  });
});
