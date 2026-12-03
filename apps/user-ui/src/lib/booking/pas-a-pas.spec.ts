/**
 * pas-a-pas.spec.ts — une sortie, un compte, une source (D164)
 * =============================================================
 * Trois règles qui ne laissent aucune trace à l'écran quand on les défait, et qui se
 * défont donc en silence :
 *
 * ① **l'en-tête du tunnel ne porte qu'UNE sortie** — deux contrôles aux noms différents
 *    branchés sur le même geste, c'est le défaut que D164 corrige ;
 * ② **le compte des étapes existe pour un lecteur d'écran**, sur les DEUX fronts, et plus
 *    en triple à l'œil ;
 * ③ **l'ordre des étapes a une seule source** — il était recopié dans les deux pas-à-pas.
 *
 * ── UNE PRÉCAUTION QUI A ÉTÉ PAYÉE ONZE FOIS DANS CE DÉPÔT ──────────────────────────────
 * Les sources sont **dépouillées de leurs commentaires** avant toute recherche : l'en-tête
 * de `BookingHeader.tsx` EXPLIQUE pourquoi `onBackAction` a disparu, donc il cite le mot.
 * *Une assertion négative sur du texte ne distingue pas une promesse de sa citation* (D161).
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  ETAPES_DE_RESERVATION,
  NOMBRE_DETAPES,
  cleDEtape,
  etiquetteDuPasAPas,
} from "./pas-a-pas";

const lire = (chemin: string) => readFileSync(resolve(__dirname, chemin), "utf8");
/** La source SANS ses commentaires — voir l'en-tête de cette fiche. */
const sansProse = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

const COMPOSANTS = "../../components/booking";
const entete = sansProse(lire(`${COMPOSANTS}/BookingHeader.tsx`));
const mobile = sansProse(lire(`${COMPOSANTS}/BookingMobile.tsx`));
const pasAPasMobile = sansProse(lire(`${COMPOSANTS}/BookingStepperMobile.tsx`));
const pasAPasBureau = sansProse(lire(`${COMPOSANTS}/BookingStepperDesktop.tsx`));
const regles = lire("./pas-a-pas.ts");

describe("le module est pur, total et sans littéral de trop", () => {
  it("zéro import — sans quoi le harnais du site ne saurait pas le charger", () => {
    expect(regles).not.toMatch(/^\s*import /m);
  });

  it("les quatre étapes, dans l'ordre : l'ordre EST la règle", () => {
    expect([...ETAPES_DE_RESERVATION]).toEqual(["parcel", "recipient", "charter", "payment"]);
    expect(NOMBRE_DETAPES).toBe(4);
  });

  it("le nombre est DÉRIVÉ de la liste, jamais écrit en chiffre", () => {
    expect(regles).toMatch(/NOMBRE_DETAPES = ETAPES_DE_RESERVATION\.length/);
  });

  it("`cleDEtape` compte comme l'affichage : 1 est la première", () => {
    expect(cleDEtape(1)).toBe("parcel");
    expect(cleDEtape(4)).toBe("payment");
  });

  it("…et elle est TOTALE : un numéro absurde ne rend jamais `undefined`", () => {
    // Un `STEP_KEYS[current - 1]` hors plage rendait `undefined`, donc la clé i18n
    // `steps.undefined` — et le membre lisait le CHEMIN de la clé (défaut D83).
    for (const n of [0, -3, 5, 99, 2.7, Number.NaN]) {
      expect(ETAPES_DE_RESERVATION).toContain(cleDEtape(n));
    }
  });
});

describe("l'étiquette accessible joint, elle ne décore pas", () => {
  it("le nom, une virgule, le compte", () => {
    expect(etiquetteDuPasAPas("Colis", "étape 1 sur 4")).toBe("Colis, étape 1 sur 4");
  });

  it("une virgule, pas un point médian : elle fait marquer une pause", () => {
    expect(etiquetteDuPasAPas("Parcel", "step 1 of 4")).not.toContain("·");
  });

  it("une moitié absente ne laisse ni virgule orpheline ni espace de tête", () => {
    expect(etiquetteDuPasAPas("Colis", "")).toBe("Colis");
    expect(etiquetteDuPasAPas("", "étape 1 sur 4")).toBe("étape 1 sur 4");
    expect(etiquetteDuPasAPas("  ", "  ")).toBe("");
  });

  it("elle ne traduit RIEN — c'est ce qui la rend éprouvable ici", () => {
    expect(regles).not.toContain("useTranslations");
    expect(regles).not.toMatch(/'fr'|"fr"/);
  });
});

describe("① l'en-tête du tunnel ne porte qu'une sortie (D164 1A)", () => {
  it("le dépouillement a eu lieu — sinon la fiche est verte pour la pire raison", () => {
    expect(entete).toContain("export default function BookingHeader");
    expect(entete).not.toContain("une charte ne se défait pas"); // une phrase de commentaire
  });

  it("aucun prop de retour : ce qu'on ne peut pas passer ne peut pas revenir", () => {
    expect(entete).not.toContain("onBackAction");
  });

  it("une seule icône cliquable, et c'est la croix", () => {
    expect(entete.match(/<IconButton/g) ?? []).toHaveLength(1);
    expect(entete).toContain("ariaLabel={t(\"close\")}");
    expect(entete).not.toContain("ArrowLeft");
  });

  it("et l'écran du téléphone ne lui passe que la fermeture", () => {
    const appel = /<BookingHeader[\s\S]*?\/>/.exec(mobile)?.[0] ?? "";
    expect(appel).toContain("onCloseAction=");
    expect(appel).not.toContain("onBackAction=");
  });

  it("le retour d'étape existe toujours — dans la barre basse, pas dans l'en-tête", () => {
    // La règle n'est pas « moins de contrôles », elle est « un geste par contrôle ».
    expect(mobile).toMatch(/showBackButton=\{step > 1\}/);
    expect(mobile).toMatch(/onBackAction=\{prevStep\}/);
  });
});

describe("② le compte des étapes vit pour un lecteur d'écran, des DEUX côtés (D164 1B)", () => {
  for (const [nom, source] of [
    ["téléphone", pasAPasMobile],
    ["bureau", pasAPasBureau],
  ] as const) {
    it(`${nom} : une phrase \`sr-only\` construite par l'étiquette partagée`, () => {
      expect(source).toMatch(/className="sr-only"/);
      expect(source).toContain("etiquetteDuPasAPas(");
    });
  }

  it("le téléphone ne l'écrit PLUS à l'écran : son seul usage est l'étiquette", () => {
    // On vise l'USAGE, pas une orthographe : `indicator` ne doit être LU qu'une fois,
    // dans l'appel à l'étiquette. Épingler l'ancien ` · {indicator}` rougirait le jour
    // où quelqu'un réécrit la même faute autrement (onzième piège du mois, D163).
    //
    // Et le premier jet de CETTE fiche est tombé dans le piège d'à côté : la CLÉ i18n
    // s'appelle « steps.indicator », donc le mot apparaît aussi dans une chaîne. On
    // dépouille les littéraux avant de compter — *une variable se compte dans le code,
    // pas dans le texte.*
    const sansChaines = pasAPasMobile.replace(/"[^"]*"|'[^']*'|`[^`]*`/g, '""');
    const usages = sansChaines.match(/\bindicator\b/g) ?? [];
    expect(usages).toHaveLength(2); // sa déclaration, et l'étiquette
    expect(pasAPasMobile).toMatch(/etiquetteDuPasAPas\(currentLabel, indicator\)/);
  });

  it("les pastilles sont décoratives : annoncées une à une, elles ne diraient que « 1 2 3 4 »", () => {
    expect(pasAPasMobile).toMatch(/<div aria-hidden/);
  });

  it("la clé du compte existe dans les DEUX dictionnaires — elle est CALCULÉE côté React", () => {
    for (const langue of ["fr", "en"]) {
      const dico = JSON.parse(lire(`../../../messages/${langue}/booking.json`));
      expect(typeof dico.steps.indicator).toBe("string");
      expect(dico.steps.indicator).toContain("{current}");
      expect(dico.steps.indicator).toContain("{total}");
      for (const cle of ETAPES_DE_RESERVATION) expect(typeof dico.steps[cle]).toBe("string");
    }
  });
});

describe("③ l'ordre des étapes n'a qu'une source (D164 1C)", () => {
  for (const [nom, source] of [
    ["téléphone", pasAPasMobile],
    ["bureau", pasAPasBureau],
  ] as const) {
    it(`${nom} : la liste est importée, jamais redéclarée`, () => {
      expect(source).toMatch(/from "@\/lib\/booking\/pas-a-pas"/);
      expect(source).not.toContain("STEP_KEYS");
      // Un `[1, 2, 3, 4]` écrit à la main est la cinquième étape qui n'arrivera jamais.
      expect(source).not.toMatch(/\[1, 2, 3, 4\]/);
    });
  }
});
