/**
 * garantie.rules.spec.ts — GAR-06, le plafond d'indemnisation (R41.10)
 * =====================================================================
 * **Ce que ces fiches épinglent, et pourquoi dans cet ordre** : d'abord les
 * cas où rien n'est dû (ils ferment un dossier, donc ils priment), ensuite le
 * minimum lui-même, enfin les PROPRIÉTÉS qui doivent survivre à n'importe quel
 * réglage des montants.
 *
 * *Les valeurs sont des paramètres serveur ajustables* (le plafond étendu va de
 * 100 € à 2 000 € au catalogue) : une fiche qui épinglerait 500 € épinglerait
 * un réglage du jour. On épingle donc des **propriétés** — c'est la méthode des
 * fiches de `pricing-corridors.ts` (A224 lot 2), dont l'en-tête dit que ses
 * valeurs sont des hypothèses de marché.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  computeIndemnityCeiling,
  isInShipperFavour,
  tierCapCents,
  type DisputeOutcome,
} from "./garantie.rules";

/** Un dossier type : colis déclaré à 400 €, Garantie étendue à 500 €. */
const DOSSIER = {
  outcome: "FULL_REFUND" as DisputeOutcome | null,
  tier: "EXTENDED_500" as const,
  declaredValueCents: 40_000,
  capCents: 50_000,
};

describe("GAR-06 — ce qui ferme un dossier avant tout calcul", () => {
  it("une saisie douanière d'un colis non conforme exclut, MÊME si le litige est gagné (GAR-05)", () => {
    const r = computeIndemnityCeiling({ ...DOSSIER, customsSeizureOfNonCompliantParcel: true });
    expect(r.blockedBy).toBe("EXCLUDED_CUSTOMS_SEIZURE");
    expect(r.ceilingCents).toBe(0);
    expect(r.payableCents).toBeNull();
    // L'exclusion passe AVANT l'issue : elle doit mordre sur une issue favorable.
    expect(DOSSIER.outcome).toBe("FULL_REFUND");
  });

  it("un litige REJETÉ ne doit rien — « versée uniquement […] en faveur de l'Expéditeur »", () => {
    const r = computeIndemnityCeiling({ ...DOSSIER, outcome: "REJECTED" });
    expect(r.blockedBy).toBe("OUTCOME_NOT_IN_SHIPPER_FAVOUR");
    expect(r.ceilingCents).toBe(0);
  });

  it("un litige NON TRANCHÉ n'est pas un refus : le plafond se calcule quand même", () => {
    // C'est le cas d'usage central : un médiateur a besoin du plafond AVANT de
    // décider. Rendre 0 ici lui cacherait l'information dont il a besoin.
    const r = computeIndemnityCeiling({ ...DOSSIER, outcome: null });
    expect(r.blockedBy).toBeNull();
    expect(r.ceilingCents).toBe(40_000);
  });

  it("un niveau sans plafond configuré rend NO_CAP_CONFIGURED, jamais un montant deviné", () => {
    const r = computeIndemnityCeiling({ ...DOSSIER, tier: "BASIC", capCents: null });
    expect(r.blockedBy).toBe("NO_CAP_CONFIGURED");
    expect(r.ceilingCents).toBe(0);
    // ⚠️ `payableCents` reste NULL et non 0 : « on ne sait pas » n'est pas
    // « rien n'est dû » (D277 ②). Un 0 ici se lirait comme une décision.
    expect(r.payableCents).toBeNull();
  });

  it("et BASIC — le niveau par DÉFAUT de toute réservation — n'a effectivement aucun plafond", () => {
    expect(tierCapCents("BASIC", { protectionExtendedCapCents: 50_000 })).toBeNull();
    expect(tierCapCents("EXTENDED_500", { protectionExtendedCapCents: 50_000 })).toBe(50_000);
    // Le jour où quelqu'un tranche la décision B, il suffit de le servir.
    expect(tierCapCents("BASIC", { protectionExtendedCapCents: 50_000, protectionBasicCapCents: 10_000 })).toBe(10_000);
  });
});

describe("GAR-06 — le minimum des trois, et LEQUEL a gagné", () => {
  it("la valeur déclarée gagne quand elle est sous le plafond du niveau", () => {
    const r = computeIndemnityCeiling(DOSSIER);
    expect(r.ceilingCents).toBe(40_000);
    expect(r.determinedBy).toBe("DECLARED_VALUE");
  });

  it("le plafond du niveau gagne quand la valeur déclarée le dépasse", () => {
    const r = computeIndemnityCeiling({ ...DOSSIER, declaredValueCents: 120_000 });
    expect(r.ceilingCents).toBe(50_000);
    expect(r.determinedBy).toBe("TIER_CAP");
  });

  it("la valeur justifiée gagne quand le médiateur établit moins que le plafond", () => {
    const r = computeIndemnityCeiling({ ...DOSSIER, justifiedValueCents: 15_000 });
    expect(r.payableCents).toBe(15_000);
    expect(r.determinedBy).toBe("JUSTIFIED_VALUE");
    // Le plafond, lui, ne bouge pas : ce sont deux chiffres distincts, et un
    // médiateur a besoin des deux.
    expect(r.ceilingCents).toBe(40_000);
  });

  it("une valeur justifiée SUPÉRIEURE au plafond ne le dépasse pas", () => {
    const r = computeIndemnityCeiling({ ...DOSSIER, justifiedValueCents: 999_999 });
    expect(r.payableCents).toBe(40_000);
    expect(r.determinedBy).toBe("DECLARED_VALUE");
  });

  it("tant que rien n'est justifié, le payable est NULL et non le plafond", () => {
    // *Une fonction qui ne sait pas le dit.* Rendre le plafond ici ferait
    // croire qu'il est dû, alors qu'il n'est qu'opposable.
    expect(computeIndemnityCeiling(DOSSIER).payableCents).toBeNull();
  });
});

describe("GAR-06 — les propriétés qui survivent à tout réglage", () => {
  const VALEURS = [0, 1, 999, 1_000, 40_000, 50_000, 200_000];

  it("le payable n'excède JAMAIS le plafond, sur un balayage complet", () => {
    let vus = 0;
    for (const declared of VALEURS) {
      for (const cap of VALEURS) {
        for (const justifie of VALEURS) {
          const r = computeIndemnityCeiling({
            outcome: "PARTIAL_REFUND",
            tier: "EXTENDED_500",
            declaredValueCents: declared,
            capCents: cap,
            justifiedValueCents: justifie,
          });
          expect(r.payableCents).not.toBeNull();
          expect(r.payableCents!).toBeLessThanOrEqual(r.ceilingCents);
          expect(r.payableCents!).toBeLessThanOrEqual(declared);
          expect(r.payableCents!).toBeLessThanOrEqual(cap);
          expect(r.payableCents!).toBeLessThanOrEqual(justifie);
          vus += 1;
        }
      }
    }
    // *Un balayage qui ne balaye rien est vert pour la pire des raisons.*
    expect(vus).toBe(VALEURS.length ** 3);
  });

  it("tout montant rendu est un ENTIER de centimes, jamais un flottant", () => {
    // Règle non négociable du dépôt : les montants sont des centimes entiers.
    const r = computeIndemnityCeiling({
      ...DOSSIER,
      declaredValueCents: 40_000.7,
      capCents: 50_000.9,
      justifiedValueCents: 15_000.4,
    });
    expect(Number.isInteger(r.ceilingCents)).toBe(true);
    expect(Number.isInteger(r.payableCents!)).toBe(true);
  });

  it("aucune entrée aberrante ne produit un montant négatif ou NaN", () => {
    for (const aberrant of [-1, -999_999, Number.NaN, Number.POSITIVE_INFINITY]) {
      const r = computeIndemnityCeiling({
        ...DOSSIER,
        declaredValueCents: aberrant,
        justifiedValueCents: aberrant,
      });
      expect(r.ceilingCents).toBeGreaterThanOrEqual(0);
      expect(Number.isNaN(r.ceilingCents)).toBe(false);
      if (r.payableCents !== null) {
        expect(r.payableCents).toBeGreaterThanOrEqual(0);
        expect(Number.isNaN(r.payableCents)).toBe(false);
      }
    }
  });

  it("les deux issues favorables le sont, la troisième ne l'est pas", () => {
    expect(isInShipperFavour("FULL_REFUND")).toBe(true);
    expect(isInShipperFavour("PARTIAL_REFUND")).toBe(true);
    expect(isInShipperFavour("REJECTED")).toBe(false);
    expect(isInShipperFavour(null)).toBe(false);
  });
});

describe("GAR-06 — la règle est citée, et le module dit ce qu'il ne fait pas", () => {
  const brut = readFileSync(resolve(__dirname, "garantie.rules.ts"), "utf8");
  /**
   * **Une citation est coupée par les retours à la ligne du commentaire.** Le
   * premier jet cherchait la phrase telle quelle et rougissait sur une
   * citation parfaitement exacte, simplement repliée sur deux lignes avec un
   * ` * > ` au milieu. *On vise la PHRASE, pas sa mise en page* — on ôte donc
   * les marqueurs de commentaire et on ramène toute suite d'espaces à une.
   */
  const source = brut.replace(/^\s*\*\s?>?/gm, " ").replace(/\s+/g, " ");

  it("la PHRASE NORMATIVE de GAR-06 est citée, pas seulement son nom", () => {
    // *On vise la phrase, jamais le mot* — le contre-essai de R40.5 avait
    // montré qu'une fiche cherchant le NOM d'une règle reste verte quand on
    // débaptise la règle.
    expect(source).toContain("Indemnisation plafonnée au minimum entre");
    expect(source).toContain("la valeur justifiée en médiation");
    expect(source).toContain("Versée uniquement à l'issue d'un litige tranché en faveur de");
  });

  it("l'exclusion de GAR-05 est citée avec son renvoi CNF", () => {
    expect(source).toContain("saisie douanière d'un colis non conforme");
    expect(source).toContain("CNF");
  });

  it("le module écrit noir sur blanc qu'il NE VERSE RIEN", () => {
    // La limite d'un module se lit dans son en-tête ou elle sera franchie :
    // quelqu'un finira par croire que ce fichier paie quelque chose.
    expect(source).toContain("CE MODULE NE VERSE RIEN");
    expect(source).toContain("IL N'INVENTE AUCUN MONTANT");
  });

  it("et il reste PUR : aucune importation d'infrastructure", () => {
    const imports = [...brut.matchAll(/^import .*/gm)].map((m) => m[0]);
    expect(imports).toEqual([]);
  });
});

/* ══ La chaîne complète : la règle, le contrat, le service, l'écran ═════════ */

describe("GAR-06 — ce que le service sert, l'écran le LIT", () => {
  /**
   * **C'est la garde contre le défaut que cet audit a trouvé.**
   * `protectionExtendedCapCents` (500 €) existait depuis D22 avec **deux
   * consommateurs, tous deux d'affichage dans l'argumentaire de vente**, et
   * aucun service ne le lisait. Le symétrique — un service qui sert une valeur
   * qu'aucun écran ne lit — est la même maladie dans l'autre sens (D102 : le
   * serveur rendait sept champs, le client en déclarait deux).
   *
   * Les fichiers d'autres projets sont lus avec `readFileSync`, **jamais
   * importés** : un `import` à travers une frontière de projet est une
   * dépendance de build, et `test.dependsOn = ["^build"]` ferait compiler
   * `admin-ui` pour jouer cette fiche (D93).
   */
  const RACINE = resolve(__dirname, "../../../..");
  const lire = (relatif: string): string => readFileSync(resolve(RACINE, relatif), "utf8");

  it("le contrat public porte le bloc, avec ses cinq champs", () => {
    const contrat = lire("packages/libs/api-contracts/src/admin/admin-dispute.schema.ts");
    const bloc = contrat.slice(contrat.indexOf("garantie: z.object("));
    expect(bloc.length).toBeGreaterThan(200);
    for (const champ of ["tier", "capCents", "ceilingCents", "determinedBy", "blockedBy"]) {
      expect(bloc).toContain(`${champ}:`);
    }
  });

  it("le service le remplit depuis la RÈGLE, et non d'un calcul recopié", () => {
    const service = lire("apps/deal-service/src/services/admin-dispute.service.ts");
    expect(service).toContain('from "./garantie.rules"');
    expect(service).toContain("computeIndemnityCeiling(");
    expect(service).toContain("tierCapCents(");
    // Le plafond vient des PARAMÈTRES de la plateforme, jamais d'un littéral :
    // *une source de vérité qu'on n'importe pas est un commentaire* (D110).
    expect(service).toContain('reglages["protection.extendedCapCents"]');
  });

  it("et l'écran du médiateur LIT les quatre valeurs servies", () => {
    const ecran = lire("apps/admin-ui/src/components/DisputeFileView.tsx");
    for (const champ of ["file.garantie.tier", "file.garantie.capCents", "file.garantie.ceilingCents", "file.garantie.blockedBy"]) {
      expect(ecran).toContain(champ);
    }
    // Aucun code technique à l'écran : chaque valeur passe par un libellé (D83).
    expect(ecran).toContain("GARANTIE_BLOCAGE_LABEL");
    expect(ecran).toContain("GARANTIE_TIER_LABEL");
  });

  it("et la carte NE TOMBE PAS si le serveur ne sert pas le bloc", () => {
    /**
     * **Trouvé À L'ÉCRAN, pas en relecture** : « Cannot read properties of
     * undefined (reading 'tier') », toute la page remplacée par l'écran
     * d'incident. La cause immédiate était un bundle serveur périmé — *un écran
     * mesuré prouve l'état du BUNDLE, pas celui du dépôt* — mais le défaut de
     * fond était le mien : un front déployé avant son serveur est un cas réel.
     * Même défaut qu'A224 lot 4, où un profil servi sans `shipperRating`
     * faisait tomber la page publique.
     */
    const ecran = lire("apps/admin-ui/src/components/DisputeFileView.tsx");
    expect(ecran).toContain("{file.garantie && (");
  });

  it("les trois motifs de blocage ont TOUS un libellé — aucun ne peut s'afficher en clé", () => {
    // *Une clé calculée qui n'existe pas fait lire le CHEMIN de la clé à
    // l'utilisateur* (D83, 58 fiches sur ce seul défaut). On compare les deux
    // listes, jamais leurs tailles (D164).
    const regle = readFileSync(resolve(__dirname, "garantie.rules.ts"), "utf8");
    const bloc = regle.slice(regle.indexOf("blockedBy:"), regle.indexOf("payableCents: number | null;"));
    expect(bloc.length).toBeGreaterThan(50);
    const motifs = [...bloc.matchAll(/"([A-Z_]{4,})"/g)].map((m) => m[1]);
    expect(motifs.length).toBeGreaterThanOrEqual(3);

    const libelles = lire("apps/admin-ui/src/lib/format.ts");
    const table = libelles.slice(libelles.indexOf("GARANTIE_BLOCAGE_LABEL"));
    for (const motif of motifs) expect(table).toContain(`${motif}:`);
  });
});
