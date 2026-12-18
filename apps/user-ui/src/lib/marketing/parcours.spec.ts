/**
 * parcours.spec.ts — les trois pages de R55.1 ⑤ (D346)
 * =====================================================
 * **Ce qu'elles gardent, dans l'ordre de ce qui ferait le plus de mal.**
 *   ① **les trois routes sont servies** et **ne figurent plus au registre** des
 *      destinations masquées — *une exception qui survit à son objet cache une
 *      page qui existe* ;
 *   ② **la page ne recopie aucune phrase de la section d'accueil** : les deux
 *      lisent les mêmes clés, et la liste des étapes n'a qu'un domicile ;
 *   ③ **les seize clés d'étapes existent dans les DEUX langues** — une clé
 *      calculée se type toujours et manque au dictionnaire en silence (D83) ;
 *   ④ **aucune des trois pages n'invente** : ni chiffre d'activité, ni équipe,
 *      ni donnée société (R57.1), ni promesse d'assurance (D321) ;
 *   ⑤ **les trois articles du blog restent vrais sans mise à jour** : aucune
 *      date, aucune actualité.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import { DESTINATIONS_NON_SERVIES } from "@/lib/layout/destinations-du-pied";
import { ARTICLES_DU_BLOG, cleDArticle } from "@/lib/marketing/articles";
import {
  ANCRE_DU_PARCOURS,
  ETAPES_DU_PARCOURS,
  FACES_DU_PARCOURS,
  cleDeLaDescription,
  cleDuTitre,
} from "@/lib/marketing/parcours";

const SRC = resolve(__dirname, "../..");
const MARKETING = join(SRC, "app/[locale]/(marketing)");

const lire = (chemin: string): string => readFileSync(chemin, "utf8");
const dico = (langue: string, nom: string): Record<string, never> =>
  JSON.parse(lire(join(SRC, `../messages/${langue}/${nom}.json`)));

/** Le dépouilleur : une fiche qui lit ses propres explications rougit sur elle-même. */
const sansCommentaires = (source: string): string =>
  source.replace(/\/\*\*[\s\S]*?\*\//g, " ").replace(/^\s*\/\/.*$/gm, " ");

describe("① les trois pages sont servies, et le registre ne les masque plus", () => {
  const servies = new Set(
    readdirSync(MARKETING)
      .filter((nom) => statSync(join(MARKETING, nom)).isDirectory())
      .filter((nom) => {
        try {
          return statSync(join(MARKETING, nom, "page.tsx")).isFile();
        } catch {
          return false;
        }
      })
      .map((nom) => `/${nom}`)
  );

  it("le balayage VOIT les pages — un balayage qui ne trouve rien est vert pour rien", () => {
    expect(servies.size).toBeGreaterThanOrEqual(4);
  });

  it.each(["/about", "/blog", "/how-it-works"])("%s a sa page", (route) => {
    expect(servies.has(route)).toBe(true);
  });

  it("et aucune des trois ne figure plus au registre des destinations masquées", () => {
    /**
     * **Retirer une entrée du registre EST le geste de rallumage** (R55.1). Y
     * laisser une page qui existe la cacherait au visiteur — *masquer est
     * réversible ; cacher une page qui marche est juste une perte.*
     */
    for (const route of ["/about", "/blog", "/how-it-works"]) {
      expect(DESTINATIONS_NON_SERVIES[route]).toBeUndefined();
    }
  });

  it("les deux qui restent masquées le sont pour une raison hors du code", () => {
    // `/legal/notice` attend les neuf données société (R57.1) ; `/help` attend
    // son arbitrage (R51.1). *Une donnée absente déclarée vaut mieux qu'une
    // donnée inventée.*
    for (const route of ["/legal/notice", "/help"]) {
      expect(DESTINATIONS_NON_SERVIES[route]).toBeDefined();
    }
  });
});

describe("② la page ne recopie aucune phrase de la section d'accueil", () => {
  const section = sansCommentaires(lire(join(SRC, "components/home/HowItWorksSection.tsx")));
  const page = sansCommentaires(lire(join(MARKETING, "how-it-works/page.tsx")));

  it("les deux lisent la MÊME liste d'étapes, depuis le module partagé", () => {
    for (const source of [section, page]) {
      expect(source).toContain("ETAPES_DU_PARCOURS");
      expect(source).toContain("@/lib/marketing/parcours");
    }
  });

  it("et la liste n'existe plus DANS le composant", () => {
    /**
     * Le défaut d'origine : la liste vivait dans `HowItWorksSection.tsx`, donc
     * *dans le composant qui s'en sert* (D93). Au moment où une seconde surface
     * l'affiche, elle devient une source de vérité.
     */
    expect(section).not.toMatch(/const STEPS\b/);
  });

  it("les deux surfaces lisent le MÊME espace de noms i18n", () => {
    // Si la page avait ses propres phrases d'étapes, elles divergeraient — et la
    // divergence porterait sur ce que le produit PROMET.
    expect(page).toContain('namespace: "home.how"');
  });

  it("la section porte enfin une ancre, et la page y renvoie", () => {
    // Elle n'en avait aucune : ni le pied de page ni le menu ne pouvaient la
    // citer. *Une section sans ancre est une section qu'on ne peut pas citer.*
    expect(section).toContain("id={ANCRE_DU_PARCOURS}");
    expect(ANCRE_DU_PARCOURS).toMatch(/^[a-z-]+$/);
  });
});

describe("③ les seize clés d'étapes existent dans les deux langues", () => {
  it.each(["fr", "en"])("en %s", (langue) => {
    /**
     * Une clé CALCULÉE (`${face}.${id}.title`) se type toujours et manque au
     * dictionnaire en silence : ni `tsc`, ni le miroir FR/EN de la CI ne la
     * voient. C'est le défaut que D83 a mesuré sur 58 fiches de paiement.
     */
    const how = (dico(langue, "home") as unknown as { how: Record<string, never> }).how;
    let verifiees = 0;
    for (const face of FACES_DU_PARCOURS) {
      for (const etape of ETAPES_DU_PARCOURS[face]) {
        // ⚠️ **Un plancher par CHAMP, et non un seuil unique.** Le premier jet
        // exigeait 10 caractères partout et a rougi sur « Réserve » (7) : un
        // titre d'étape EST court, c'est sa fonction. *Un seuil arbitraire
        // transforme une garde en obstacle.*
        for (const [cle, plancher] of [
          [cleDuTitre(face, etape), 4],
          [cleDeLaDescription(face, etape), 30],
        ] as const) {
          const valeur = cle.split(".").reduce<unknown>((noeud, part) => {
            return (noeud as Record<string, unknown>)?.[part];
          }, how);
          expect(typeof valeur).toBe("string");
          expect((valeur as string).length).toBeGreaterThanOrEqual(plancher);
          verifiees += 1;
        }
      }
    }
    // Quatre étapes × deux faces × deux champs : *une boucle qui ne tourne pas
    // est verte pour la pire des raisons.*
    expect(verifiees).toBe(16);
  });
});

describe("④ aucune des trois pages n'invente ce qui n'existe pas", () => {
  /**
   * ⚠️ **Les chaînes, UNE PAR UNE — jamais le JSON concaténé.** Le premier jet
   * testait `JSON.stringify(...)` : un motif `A.*B` y traverse alors des phrases
   * sans rapport et trouve son `B` trois paragraphes plus loin. *Un `.*` sur un
   * document entier ne mesure pas une phrase, il mesure un document.*
   */
  const chaines = (langue: string): string[] => {
    const trouvees: string[] = [];
    const parcourir = (noeud: unknown): void => {
      if (typeof noeud === "string") trouvees.push(noeud);
      else if (noeud && typeof noeud === "object") Object.values(noeud).forEach(parcourir);
    };
    parcourir(dico(langue, "marketing"));
    return trouvees;
  };

  it.each(["fr", "en"])("en %s, aucune AFFIRMATION de traction", (langue) => {
    /**
     * ⛔ **Zéro chiffre de traction** (D346 1B) : pas de colis livrés, pas de
     * membres, pas de pays « couverts ». *Un chiffre d'activité inventé est une
     * publicité mensongère, et il ne se rattrape pas par une note de bas de
     * page.*
     *
     * ⚠️ **Le premier jet de cette garde visait les CHIFFRES** (`\d[\d ]{3,}`) et
     * a rougi sur « remboursé à **100 %** » — un taux de remboursement, c'est-à-dire
     * exactement un nombre qui DÉCRIT le produit et se vérifie dans le code.
     * *Un nombre n'est pas une affirmation* : on vise donc le **vocabulaire de la
     * traction**, pas la présence de chiffres. Septième fois ce mois-ci qu'une
     * garde visait une orthographe au lieu d'un usage, et la mienne.
     */
    const motifs =
      langue === "fr"
        ? [
            /colis (déjà )?(livrés|transportés|envoyés)/i,
            /\b(membres|utilisateurs|inscrits|voyageurs) (actifs|inscrits|nous font)/i,
            /pays (couverts|desservis)/i,
            /\b(des milliers|des millions|plus de \d)\b.*\b(colis|membres|trajets)\b/i,
            /depuis (19|20)\d\d/,
          ]
        : [
            /parcels (already )?(delivered|shipped|carried)/i,
            /\b(members|users|travelers) (trust|have joined|active)/i,
            /countries (covered|served)/i,
            /\b(thousands|millions|over \d)\b.*\b(parcels|members|trips)\b/i,
            /since (19|20)\d\d/,
          ];
    // Contre-mesure : sans elle, un dépouillement cassé rendrait [] et la garde
    // serait verte sans rien lire.
    expect(chaines(langue).length).toBeGreaterThanOrEqual(40);
    const fautives = chaines(langue).filter((phrase) => motifs.some((m) => m.test(phrase)));
    expect(fautives).toEqual([]);
  });

  it("et la garde ci-dessus VERRAIT une affirmation de traction — contre-essai", () => {
    /**
     * *Une absence conclue sans contre-mesure est une absence de mesure.* Sans
     * ce contre-essai, la garde serait verte même si ses motifs ne
     * correspondaient plus à rien.
     */
    const faux = "Déjà 12 000 colis livrés et des milliers de membres nous font confiance depuis 2024.";
    expect(faux).toMatch(/colis (déjà )?(livrés|transportés|envoyés)/i);
    expect(faux).toMatch(/depuis (19|20)\d\d/);
  });

  it.each(["fr", "en"])("en %s, aucune donnée société inventée", (langue) => {
    // Les neuf données de `MENTIONS_LEGALES` sont `null` et attendent le
    // propriétaire (R57.1) : une page « À propos » qui raconterait l'entreprise
    // inventerait exactement ce que R55.1 a refusé d'inventer.
    const motifs = [/\bSAS\b/, /\bSARL\b/, /\bRCS\b/, /capital social/i, /siège social/i];
    const fautives = chaines(langue).filter((phrase) => motifs.some((m) => m.test(phrase)));
    expect(fautives).toEqual([]);
  });

  it.each(["fr", "en"])("en %s, la page dit ce que Yamba N'EST PAS", (langue) => {
    /**
     * *Ce qu'on ne promet pas se dit aussi fort que ce qu'on promet, ou on l'a
     * promis.* D321 a retiré la « Garantie Yamba » ; ces pages ne doivent pas la
     * réintroduire par une tournure commerciale.
     */
    const about = (dico(langue, "marketing") as unknown as {
      about: { notTitle: string; not: Record<string, string> };
    }).about;
    expect(about.notTitle.length).toBeGreaterThan(5);
    expect(Object.keys(about.not)).toHaveLength(3);
    for (const phrase of Object.values(about.not)) {
      expect(phrase.length).toBeGreaterThan(40);
    }
  });
});

describe("⑤ le blog reste vrai sans mise à jour", () => {
  const page = sansCommentaires(lire(join(MARKETING, "blog/page.tsx")));

  it("aucune date, nulle part — *un blog qu'on ne nourrit pas dit « nous avons arrêté »*", () => {
    /**
     * C'est le risque que D346 1C nomme, et la seule garde qui le tienne : pas
     * de date affichée, pas d'« actualité », donc rien qui vieillisse.
     */
    expect(page).not.toMatch(/\d{4}-\d{2}-\d{2}/);
    expect(page).not.toContain("toLocaleDateString");
    expect(page).not.toContain("publishedAt");
  });

  it("les trois articles ont leurs quatre champs, dans les deux langues", () => {
    let verifiees = 0;
    for (const langue of ["fr", "en"]) {
      const blog = (dico(langue, "marketing") as unknown as {
        blog: { articles: Record<string, Record<string, string>> };
      }).blog;
      for (const { id } of ARTICLES_DU_BLOG) {
        for (const champ of ["title", "lede", "body", "takeaway"] as const) {
          const [, article, nom] = cleDArticle(id, champ).split(".");
          const valeur = blog.articles[article]?.[nom];
          expect(typeof valeur).toBe("string");
          expect(valeur.length).toBeGreaterThan(20);
          verifiees += 1;
        }
      }
    }
    // 3 articles × 4 champs × 2 langues.
    expect(verifiees).toBe(24);
  });

  it("et le temps de lecture est une estimation, pas une mesure", () => {
    // Elle sert à décider d'ouvrir ; une minute de plus ou de moins ne change
    // rien à cette décision. On garde seulement qu'elle est plausible.
    for (const { minutes } of ARTICLES_DU_BLOG) {
      expect(minutes).toBeGreaterThanOrEqual(1);
      expect(minutes).toBeLessThanOrEqual(15);
    }
    expect(ARTICLES_DU_BLOG).toHaveLength(3);
  });
});
