/**
 * paliers-du-jour.spec.ts — les quatre frontières, et la parité des deux fronts (R74).
 * ====================================================================================
 * ── CE QUE CES FICHES GARDENT ───────────────────────────────────────────────
 * Une cascade de dates se trompe **aux frontières**, jamais au milieu. Les
 * quatre qui comptent : **minuit**, **le lundi**, **la semaine S-1**, et le
 * **changement d'année**. Chacune est éprouvée des DEUX côtés.
 *
 * ⚠️ **Et la comparaison se fait par jour civil, pas par écart de
 * millisecondes.** C'est le défaut que ces fiches existent pour interdire :
 * `maintenant - 86 400 000` répond « hier » pour un message d'il y a 23 h — qui
 * peut être d'aujourd'hui — et rate celui d'il y a 25 h, qui est bien d'hier.
 * Deux fiches posent exactement ces deux cas.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { CHAMPS_DU_PALIER, palierDuJour } from "@/lib/messagerie/paliers-du-jour";

/** Un mercredi, à 14 h 30 — un milieu de semaine, pour que « lundi » existe. */
const MERCREDI_1430 = new Date(2026, 11, 16, 14, 30).getTime();

const le = (a: number, m: number, j: number, h = 12, min = 0) =>
  new Date(a, m - 1, j, h, min).toISOString();

describe("① les quatre paliers, un mercredi", () => {
  it.each([
    ["le jour même", le(2026, 12, 16, 9, 5), "aujourdhui"],
    ["la veille", le(2026, 12, 15, 23, 59), "hier"],
    ["lundi, dans la semaine en cours", le(2026, 12, 14), "jour-de-la-semaine"],
    ["dimanche, donc la semaine S-1", le(2026, 12, 13), "jour-et-date"],
    ["un mois plus tôt, même année", le(2026, 11, 2), "jour-et-date"],
    ["l'an dernier", le(2025, 12, 16), "jour-date-et-annee"],
  ])("%s → %s", (_, iso, attendu) => {
    expect(palierDuJour(iso, MERCREDI_1430)).toBe(attendu);
  });
});

describe("② minuit — le jour civil, jamais l'écart de millisecondes", () => {
  it("un message d'il y a 23 h peut être d'AUJOURD'HUI", () => {
    // 16/12 à 00 h 30, lu le 16/12 à 14 h 30 : 14 h d'écart, même jour.
    expect(palierDuJour(le(2026, 12, 16, 0, 30), MERCREDI_1430)).toBe("aujourdhui");
    // Et à l'inverse : 15/12 à 23 h 30, lu 15 h plus tard → HIER, pas aujourd'hui.
    expect(palierDuJour(le(2026, 12, 15, 23, 30), MERCREDI_1430)).toBe("hier");
  });

  it("un message d'il y a 25 h est bien d'HIER", () => {
    const hier1330 = le(2026, 12, 15, 13, 30);
    expect(palierDuJour(hier1330, MERCREDI_1430)).toBe("hier");
  });

  it("à une minute d'intervalle, de part et d'autre de minuit", () => {
    expect(palierDuJour(le(2026, 12, 16, 0, 0), MERCREDI_1430)).toBe("aujourdhui");
    expect(palierDuJour(le(2026, 12, 15, 23, 59), MERCREDI_1430)).toBe("hier");
  });
});

describe("③ le LUNDI — la frontière de semaine est écrite, pas devinée", () => {
  it("lue un LUNDI, la semaine en cours ne contient que ce lundi", () => {
    const lundi = new Date(2026, 11, 14, 10, 0).getTime();
    expect(palierDuJour(le(2026, 12, 14, 8), lundi)).toBe("aujourdhui");
    expect(palierDuJour(le(2026, 12, 13), lundi)).toBe("hier"); // dimanche
    // Samedi : avant le lundi de CETTE semaine → daté.
    expect(palierDuJour(le(2026, 12, 12), lundi)).toBe("jour-et-date");
  });

  it("lue un DIMANCHE, la semaine en cours remonte au lundi précédent", () => {
    // `getDay()` rend 0 le dimanche : il appartient à la semaine commencée six
    // jours plus tôt, pas à celle qui commence le lendemain.
    const dimanche = new Date(2026, 11, 20, 18, 0).getTime();
    expect(palierDuJour(le(2026, 12, 14), dimanche)).toBe("jour-de-la-semaine"); // lundi
    expect(palierDuJour(le(2026, 12, 15), dimanche)).toBe("jour-de-la-semaine"); // mardi
    expect(palierDuJour(le(2026, 12, 19), dimanche)).toBe("hier"); // samedi
    expect(palierDuJour(le(2026, 12, 13), dimanche)).toBe("jour-et-date"); // dimanche d'avant
  });
});

describe("④ l'année — une date sans année sur un fil ancien est FAUSSE", () => {
  it("le même quantième, un an plus tôt, porte son année", () => {
    expect(palierDuJour(le(2025, 12, 16), MERCREDI_1430)).toBe("jour-date-et-annee");
  });

  it("le 1er janvier bascule l'année, même à deux jours d'écart", () => {
    const deuxJanvier = new Date(2027, 0, 2, 10, 0).getTime();
    // 31 décembre = hier : le palier RELATIF l'emporte sur l'année.
    expect(palierDuJour(le(2027, 1, 1), deuxJanvier)).toBe("hier");
    // 30 décembre : avant-hier, et dans la semaine en cours (le 2 janvier 2027
    // est un samedi, son lundi est le 28 décembre 2026) → jour de la semaine.
    expect(palierDuJour(le(2026, 12, 30), deuxJanvier)).toBe("jour-de-la-semaine");
    // 20 décembre : avant ce lundi, et dans une AUTRE année civile.
    expect(palierDuJour(le(2026, 12, 20), deuxJanvier)).toBe("jour-date-et-annee");
  });
});

describe("⑤ ce que la règle refuse de deviner", () => {
  it.each([
    ["une date absente", null],
    ["une chaîne vide", ""],
    ["du charabia", "pas-une-date"],
    ["un nombre", 1_700_000_000],
  ])("%s rend null, et surtout pas « aujourd'hui »", (_, valeur) => {
    // *Un message mal daté ne doit pas se faire passer pour récent.*
    expect(palierDuJour(valeur, MERCREDI_1430)).toBeNull();
  });

  it("une horloge illisible rend null aussi", () => {
    expect(palierDuJour(le(2026, 12, 16), Number.NaN)).toBeNull();
  });
});

describe("⑥ les champs de chaque palier, et la parité des deux fronts", () => {
  it("les deux paliers relatifs ne portent AUCUN champ de date", () => {
    // « Aujourd'hui » et « Hier » sont des mots, pas des dates mises en forme.
    expect(CHAMPS_DU_PALIER.aujourdhui).toEqual({});
    expect(CHAMPS_DU_PALIER.hier).toEqual({});
  });

  it("le jour seul ne montre QUE le jour, et le daté ajoute quantième et mois", () => {
    expect(CHAMPS_DU_PALIER["jour-de-la-semaine"]).toEqual({ weekday: "long" });
    expect(CHAMPS_DU_PALIER["jour-et-date"]).toEqual({
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    expect(CHAMPS_DU_PALIER["jour-date-et-annee"]).toEqual({
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  });

  it("chaque palier a ses champs — aucun n'est oublié", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire raison* : la table
    // doit couvrir EXACTEMENT les paliers que la règle sait rendre.
    expect(Object.keys(CHAMPS_DU_PALIER).sort()).toEqual([
      "aujourdhui",
      "hier",
      "jour-date-et-annee",
      "jour-de-la-semaine",
      "jour-et-date",
    ]);
  });

  it("⛔ le téléphone porte la MÊME règle, octet pour octet", () => {
    /**
     * Duplication assumée, et GARDÉE — même doctrine qu'`instant-relatif.ts` :
     * *un `import` au travers d'une frontière de projet est une dépendance de
     * BUILD* (D93), et elle a coûté 53,6 s mesurées. On lit le fichier de
     * l'autre front avec `readFileSync`, JAMAIS par un import.
     */
    const ici = readFileSync(resolve(__dirname, "paliers-du-jour.ts"), "utf-8");
    const laBas = readFileSync(
      resolve(__dirname, "../../../../mobile/src/lib/messagerie/paliers-du-jour.ts"),
      "utf-8"
    );
    expect(laBas).toBe(ici);
  });
});
