/**
 * refus-du-fil-direct.spec.ts — ce que l'écran a le droit de DIRE (R56.3).
 * ========================================================================
 * **Cette fiche garde une mesure de sécurité, pas une tournure.** Le serveur
 * refuse un bloqué avec un code NEUTRE — `BLOCKED`, jamais « cette personne
 * vous a bloqué » — parce que *dire à quelqu'un qu'il est bloqué transforme une
 * mise à distance en motif de représailles* (SIG-04 / BLO-02).
 *
 * **Une interface bavarde annulerait cette mesure depuis le front** : le serveur
 * aurait beau se taire, l'écran parlerait. Deux choses sont donc épinglées ici :
 *  ① les refus qui ne doivent pas se distinguer **ne se distinguent pas** ;
 *  ② les clefs CALCULÉES existent dans **les deux dictionnaires** — angle mort
 *    que ni `tsc` (un gabarit se type toujours), ni le contrôle i18n de la CI
 *    (il compare FR et EN entre EUX), ni aucun rendu ne couvre. C'est le défaut
 *    D83 : *une clé absente fait lire le CHEMIN de la clé au membre.*
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  CODES_RECONNUS,
  REFUS_DU_FIL_DIRECT,
  refusDOuvertureDuFil,
} from "@/lib/messagerie/refus-du-fil-direct";

const RACINE = resolve(__dirname, "../../..");
const dictionnaire = (locale: string): Record<string, unknown> =>
  JSON.parse(readFileSync(resolve(RACINE, `messages/${locale}/messaging.json`), "utf8")) as Record<string, unknown>;

describe("① le refus neutre reste neutre", () => {
  /**
   * ⚠️ **LA FICHE CENTRALE.** `BLOCKED` et `SELF_TARGET` doivent tomber sur la
   * MÊME phrase : les distinguer apprendrait, *par comparaison entre deux
   * réponses*, lequel des deux cas on est. C'est le raisonnement du
   * 403-contre-404 appliqué à l'interface.
   */
  it("BLOCKED ne se distingue d'aucun des refus qui l'entourent", () => {
    const neutre = refusDOuvertureDuFil("BLOCKED");
    for (const code of ["SELF_TARGET", "INVALID_TARGET", "NOT_A_PARTY", "ACCOUNT_RESTRICTED"]) {
      expect(refusDOuvertureDuFil(code)).toBe(neutre);
    }
  });

  /**
   * **Et le plafond, LUI, se distingue** — parce que c'est le seul refus qui se
   * lève tout seul. Taire sa nature ferait croire à une panne, et quelqu'un
   * réessaierait trente fois. *Une neutralité appliquée à tout n'informe plus.*
   */
  it("le plafond a sa propre phrase, parce qu'il est temporaire", () => {
    expect(refusDOuvertureDuFil("DAILY_LIMIT_REACHED")).toBe("plafond");
    expect(refusDOuvertureDuFil("DAILY_LIMIT_REACHED")).not.toBe(refusDOuvertureDuFil("BLOCKED"));
  });

  it("un membre injoignable a la sienne aussi : ce n'est ni un refus ni une panne", () => {
    expect(refusDOuvertureDuFil("TARGET_NOT_FOUND")).toBe("membreIntrouvable");
  });

  /**
   * ⚠️ **AUCUNE PHRASE NE NOMME UN TIERS.** On lit les quatre textes des deux
   * dictionnaires et on refuse tout mot qui désignerait quelqu'un. *Le serveur
   * se tait ; si l'écran parle, la mesure n'existe plus.*
   */
  it.each(["fr", "en"])("aucune phrase de %s ne désigne une personne", (locale) => {
    const direct = dictionnaire(locale).direct as { refus: Record<string, string> };
    for (const [clef, phrase] of Object.entries(direct.refus)) {
      for (const mot of ["bloqu", "block", "a bloqué", "has blocked", "banni", "banned"]) {
        expect(`${locale}.${clef} · ${phrase}`.toLowerCase()).not.toContain(mot);
      }
    }
  });
});

describe("② la liste est FERMÉE — un code inconnu ne s'affiche jamais tel quel", () => {
  /**
   * Afficher un code non reconnu reviendrait à lire un identifiant technique au
   * membre : c'est le défaut **D83**, déjà payé. Tout ce qui n'est pas prévu
   * retombe sur une phrase générique.
   */
  it.each([
    ["un code inventé", "LICORNE"],
    ["une chaîne vide", ""],
    ["un nombre", 42],
    ["null", null],
    ["undefined", undefined],
    ["un objet", { code: "BLOCKED" }],
  ])("%s retombe sur la phrase générique", (_cas, entree) => {
    expect(refusDOuvertureDuFil(entree)).toBe("echec");
  });

  /** *Toute fiche qui compte doit prouver qu'elle a compté.* */
  it("le balayage voit bien des codes à vérifier", () => {
    expect(CODES_RECONNUS.length).toBeGreaterThanOrEqual(6);
    expect(REFUS_DU_FIL_DIRECT).toHaveLength(4);
  });

  it("chaque code reconnu rend un suffixe de la liste close", () => {
    for (const code of CODES_RECONNUS) {
      expect(REFUS_DU_FIL_DIRECT).toContain(refusDOuvertureDuFil(code));
    }
  });
});

describe("③ les clefs CALCULÉES existent dans les DEUX dictionnaires", () => {
  /**
   * ⚠️ **L'ANGLE MORT QUE RIEN D'AUTRE NE COUVRE** (D83, 58 fiches). La clef est
   * construite à l'exécution (`direct.refus.${…}`) : `tsc` ne la voit pas — un
   * gabarit se type toujours ; le contrôle i18n de la CI ne la voit pas — il
   * compare FR et EN **entre eux**, donc une clef absente **des deux** lui
   * paraît parfaitement symétrique ; et aucun rendu ne l'exerce.
   */
  it.each(["fr", "en"])("les quatre suffixes sont présents en %s", (locale) => {
    const direct = dictionnaire(locale).direct as { refus?: Record<string, string> } | undefined;
    expect(direct?.refus).toBeDefined();
    for (const suffixe of REFUS_DU_FIL_DIRECT) {
      expect(typeof direct?.refus?.[suffixe]).toBe("string");
      expect((direct?.refus?.[suffixe] ?? "").trim().length).toBeGreaterThan(0);
    }
  });

  /**
   * **Et aucune phrase EN TROP** : une clef restée après la disparition de son
   * cas est une phrase que personne n'affiche et que personne ne supprime.
   * *Une exception qui survit à son objet devient un mensonge silencieux.*
   */
  it.each(["fr", "en"])("et aucune phrase orpheline en %s", (locale) => {
    const direct = dictionnaire(locale).direct as { refus: Record<string, string> };
    expect(Object.keys(direct.refus).sort()).toEqual([...REFUS_DU_FIL_DIRECT].sort());
  });
});

describe("④ la frontière A224 tient", () => {
  it("aucun import dans le module", () => {
    const source = readFileSync(resolve(__dirname, "refus-du-fil-direct.ts"), "utf8");
    expect(/^\s*import\s/m.test(source)).toBe(false);
  });
});
