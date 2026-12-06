import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { transportForWeightCents, totalForWeightCents, sortByPriceForWeight, PRICING_PARAMS } from "./price-for-weight";
import {
  FENETRE_DE_TRI,
  classerParNoteVivante,
  curseurSuivant,
  noteAffichee,
  offsetDuCurseur,
  type TrajetNote,
} from "./tri-de-la-recherche";

/**
 * tri-de-la-recherche.spec.ts — LES TRIS DE LA RECHERCHE (D235).
 * ================================================================
 * Deux choses sont épinglées ici, et la seconde compte plus que la première.
 *
 * ① Les règles pures : l'offset, le curseur suivant, la note affichée, l'ordre.
 *
 * ② **LE BALAYAGE** (⑥) : aucun tri paginé PAR CURSEUR DE DOCUMENT ne doit
 *    porter en tête une clé qui puisse être absente. C'est la loi de D235, et
 *    elle est vérifiée contre `prisma/schema.prisma` + le code du contrôleur,
 *    jamais contre un souvenir — *ce qui empêche la répétition est la structure,
 *    pas la mémoire* (D104, D105).
 *
 * ⑤ rejoue le défaut EXACT du 06/12 : treize trajets dont sept portent une note
 * `null` et six un champ ABSENT. Avant ce lot, la liste s'arrêtait à la
 * frontière entre les deux populations — sept rendus, six inatteignables.
 */
const RACINE = resolve(__dirname, "../../../..");
const CONTROLEUR = readFileSync(
  resolve(__dirname, "../controllers/trip-search.controller.ts"),
  "utf8"
);

/** Un trajet minimal pour les tris : juste ce que les règles lisent. */
function trajet(id: string, note?: number | null, compte?: number | null): TrajetNote {
  if (note === undefined && compte === undefined) return { id };
  return { id, carrierPage: { ratingsAvg: note ?? null, ratingsCount: compte ?? null } };
}

describe("① l'offset d'un curseur — tout ce qui est douteux rend la PREMIÈRE page", () => {
  it("lit l'offset d'un curseur bien formé", () => {
    expect(offsetDuCurseur("o:20")).toBe(20);
  });

  it("un curseur absent, vide ou d'une autre forme vaut zéro", () => {
    // Un identifiant de document arrive ici quand on change de tri sans
    // réinitialiser : il doit rendre la première page, jamais une page vide.
    for (const entree of [undefined, null, "", "o:", "6b0b8a5c3e9e479efddb1e20", "offset=3"]) {
      expect(offsetDuCurseur(entree)).toBe(0);
    }
  });

  it("un offset négatif, fractionnaire ou monstrueux est ramené à quelque chose de sûr", () => {
    // *Une pagination qui rend le vide sur une entrée douteuse se lit comme une
    // fin de liste* — c'est le défaut même que ce lot corrige, côté client.
    expect(offsetDuCurseur("o:-5")).toBe(0);
    expect(offsetDuCurseur("o:0")).toBe(0);
    expect(offsetDuCurseur("o:3.7")).toBe(3);
    expect(offsetDuCurseur("o:abc")).toBe(0);
    expect(offsetDuCurseur("o:NaN")).toBe(0);
    expect(offsetDuCurseur("o:Infinity")).toBe(0);
  });
});

describe("② le curseur suivant se calcule sur ce que le tri a CLASSÉ", () => {
  it("il promet une page suivante tant qu'il reste des trajets classés", () => {
    expect(curseurSuivant(0, 10, 25)).toBe("o:10");
    expect(curseurSuivant(10, 10, 25)).toBe("o:20");
  });

  it("il s'arrête exactement à la fin — jamais une page vide", () => {
    // C'est LE défaut mesuré du 06/12, vu par l'autre bout : un `nextCursor`
    // servi alors que la page suivante ne peut rien rendre.
    expect(curseurSuivant(20, 10, 25)).toBeNull();
    expect(curseurSuivant(0, 10, 10)).toBeNull();
    expect(curseurSuivant(0, 10, 0)).toBeNull();
  });

  it("une limite qui dépasse la fenêtre ne promet rien", () => {
    expect(curseurSuivant(0, 50, 8)).toBeNull();
  });
});

describe("③ la note affichée est celle du MAPPEUR, pas une seconde lecture", () => {
  it("un Voyageur sans avis n'a pas de note — jamais 0", () => {
    // `trip-mappers.ts` : `rating = ratingsCount > 0 ? ratingsAvg : undefined`.
    // Un zéro classerait un Voyageur neuf comme un Voyageur mal noté.
    expect(noteAffichee(trajet("a", 4.8, 0))).toBeNull();
    expect(noteAffichee(trajet("b", null, null))).toBeNull();
    expect(noteAffichee(trajet("c"))).toBeNull();
  });

  it("une moyenne non finie ne devient pas une note", () => {
    expect(noteAffichee({ id: "d", carrierPage: { ratingsAvg: Number.NaN, ratingsCount: 3 } })).toBeNull();
  });

  it("elle rend la moyenne quand il y a des avis", () => {
    expect(noteAffichee(trajet("e", 4.25, 12))).toBe(4.25);
  });

  it("ET LA RÈGLE EST LA MÊME QUE CELLE DU MAPPEUR, lu sur le disque", () => {
    // D93 — jamais un `import` à travers une frontière pour comparer deux
    // règles : on lit le fichier. Ici les deux vivent dans le même projet, mais
    // la raison tient : c'est la RÈGLE qu'on compare, pas un type.
    const mappeur = readFileSync(resolve(__dirname, "./trip-mappers.ts"), "utf8");
    expect(mappeur).toMatch(/cp\.ratingsCount > 0 \? cp\.ratingsAvg : undefined/);
  });
});

describe("④ « Les mieux notés » — l'ordre, et son déterminisme", () => {
  it("la meilleure note d'abord", () => {
    const classe = classerParNoteVivante([
      trajet("b", 4.1, 5),
      trajet("a", 4.9, 2),
      trajet("c", 3.2, 40),
    ]);
    expect(classe.map((t) => t.id)).toEqual(["a", "b", "c"]);
  });

  it("un non-noté passe DERRIÈRE tout noté, même derrière une note faible", () => {
    const classe = classerParNoteVivante([trajet("sans"), trajet("faible", 1.1, 9)]);
    expect(classe.map((t) => t.id)).toEqual(["faible", "sans"]);
  });

  it("à note égale, l'identifiant départage — sans quoi l'offset de la page 2 ne désigne plus la même ligne", () => {
    const classe = classerParNoteVivante([trajet("z", 4.5, 3), trajet("a", 4.5, 80)]);
    expect(classe.map((t) => t.id)).toEqual(["a", "z"]);
  });

  it("DEUX APPELS, LE MÊME ORDRE, quel que soit l'ordre d'entrée", () => {
    // *Un tri sans départage n'est pas un tri instable, c'est un tri absent une
    // fois sur deux.* La fenêtre est relue à chaque page : deux ordres
    // différents feraient répéter ou sauter des trajets.
    const base = [trajet("c"), trajet("a", 4.5, 3), trajet("d"), trajet("b", 4.5, 9)];
    const attendu = ["a", "b", "c", "d"];
    expect(classerParNoteVivante(base).map((t) => t.id)).toEqual(attendu);
    expect(classerParNoteVivante([...base].reverse()).map((t) => t.id)).toEqual(attendu);
  });

  it("elle ne MODIFIE pas la liste reçue", () => {
    const entree = [trajet("b", 1, 1), trajet("a", 2, 1)];
    classerParNoteVivante(entree);
    expect(entree.map((t) => t.id)).toEqual(["b", "a"]);
  });
});

describe("⑤ LE DÉFAUT DU 06/12, REJOUÉ — treize trajets, deux populations", () => {
  /**
   * Sept notes `null` (les trajets du seed) et six champs ABSENTS (ceux écrits
   * par l'app). Prisma fabriquait la condition de curseur depuis la valeur de la
   * ligne-curseur, et `note == null AND id > curseur` ne matche pas un champ
   * absent : les deux populations étaient mutuellement inatteignables.
   *
   * Mesuré alors : `curseur 1e28 -> 0` avec six trajets derrière.
   */
  const LES_TREIZE: TrajetNote[] = [
    ...["1e20", "1e22", "1e23", "1e25", "1e26", "1e27", "1e28"].map((id) => trajet(id, null, null)),
    ...["3a28", "456f", "205f", "7603", "b6f7", "b6fb"].map((id) => trajet(id)),
  ];

  it("les treize sont classés — aucune frontière entre `null` et absent", () => {
    expect(classerParNoteVivante(LES_TREIZE)).toHaveLength(13);
  });

  it("ET LA PAGINATION LES REND TOUS, exactement une fois (pages de 2)", () => {
    // La non-régression du lot, dite comme l'utilisateur la vivrait : on fait
    // défiler jusqu'au bout et on compte ce qu'on a reçu.
    const classe = classerParNoteVivante(LES_TREIZE);
    const vus: string[] = [];
    let curseur: string | null = null;
    let gardeFou = 0;
    do {
      const offset = offsetDuCurseur(curseur);
      vus.push(...classe.slice(offset, offset + 2).map((t) => t.id));
      curseur = curseurSuivant(offset, 2, classe.length);
      gardeFou += 1;
    } while (curseur !== null && gardeFou < 50);

    expect(vus).toHaveLength(13);
    expect(new Set(vus).size).toBe(13);
    // Avant D235, la liste s'arrêtait à SEPT : la mesure est écrite pour qu'un
    // retour en arrière se lise comme un chiffre, pas comme une impression.
    expect(vus.length).toBeGreaterThan(7);
  });
});

describe("⑥ LE BALAYAGE — aucun curseur de document sur une clé qui peut manquer", () => {
  /**
   * Les champs OPTIONNELS du modèle `Trip`, lus au schéma. Lecture volontairement
   * grossière, comme celle de D234 : on ne cherche pas à comprendre le schéma,
   * seulement à répondre à « ce champ peut-il être absent ? ».
   */
  const champsOptionnelsDeTrip = (): Set<string> => {
    const schema = readFileSync(resolve(RACINE, "prisma/schema.prisma"), "utf8");
    const bloc = /^model Trip \{([\s\S]*?)^\}/m.exec(schema);
    expect(bloc).not.toBeNull();
    const optionnels = new Set<string>();
    for (const brute of (bloc as RegExpExecArray)[1].split("\n")) {
      const ligne = brute.trim();
      if (ligne.startsWith("//") || ligne.startsWith("@@")) continue;
      const champ = /^([A-Za-z_][A-Za-z0-9_]*)\s+([A-Za-z_][A-Za-z0-9_]*)(\?)?/.exec(ligne);
      if (champ && champ[3] === "?") optionnels.add(champ[1]);
    }
    return optionnels;
  };

  /**
   * Une clé de tête nullable est TOLÉRÉE si, et seulement si, le `where` de la
   * recherche garantit sa présence sur toute ligne paginée — et la raison est
   * écrite ici. Forme du recensement d'A224 lot 5 : *une exception sans raison
   * est une omission déguisée.*
   */
  const CLES_TOLEREES: Record<string, { raison: string; garantiePar: RegExp }> = {
    departureAt: {
      raison:
        "le `where` de la recherche exige departureAt >= now : la clé est toujours " +
        "présente sur les lignes paginées, et c'est la seule des trois à pouvoir être indexée",
      garantiePar: /where\.departureAt = departureAtFilter/,
    },
  };

  /** Les clés de tête des `orderBy` rendus par `buildOrderBy`. */
  const clesDeTeteDuTriPagine = (): string[] => {
    const corps = /function buildOrderBy\([\s\S]*?\n\}/.exec(CONTROLEUR);
    expect(corps).not.toBeNull();
    const retours = (corps as RegExpExecArray)[0].match(/return \[[\s\S]*?\];/g) ?? [];
    return retours.map((r) => {
      const premiere = /\{\s*([A-Za-z_][A-Za-z0-9_]*):\s*"(?:asc|desc)"/.exec(r);
      expect(premiere).not.toBeNull();
      return (premiere as RegExpExecArray)[1];
    });
  };

  it("le balayage balaie quelque chose", () => {
    // Une fiche qui compte doit prouver qu'elle a compté : sans ceci, un
    // `buildOrderBy` renommé rendrait zéro clé et la fiche suivante serait verte
    // sans rien vérifier.
    expect(clesDeTeteDuTriPagine().length).toBeGreaterThanOrEqual(1);
    expect(champsOptionnelsDeTrip().size).toBeGreaterThan(10);
  });

  it("chaque clé de tête est soit TOUJOURS présente, soit tolérée AVEC sa raison", () => {
    const optionnels = champsOptionnelsDeTrip();
    const fautives: string[] = [];
    for (const cle of clesDeTeteDuTriPagine()) {
      if (!optionnels.has(cle)) continue; // non nullable : rien à dire
      const toleree = CLES_TOLEREES[cle];
      if (!toleree) {
        fautives.push(cle);
        continue;
      }
      // La raison doit dire quelque chose, et la garantie doit EXISTER dans le code.
      expect(toleree.raison.length).toBeGreaterThan(20);
      expect(CONTROLEUR).toMatch(toleree.garantiePar);
    }
    // Le message porte les clés FAUTIVES : une assertion booléenne aurait dit
    // « false », et il aurait fallu les chercher une par une.
    expect(fautives).toEqual([]);
  });

  it("les deux clés du défaut ne servent PLUS à aucun ordre", () => {
    // `carrierRatingSnapshot` (quinze absents, trente-sept `null` mesurés) et
    // `comparablePriceCents` : les deux étaient des clés de tête nullables.
    for (const cle of ["carrierRatingSnapshot", "comparablePriceCents"]) {
      expect(CONTROLEUR).not.toMatch(new RegExp(`\\{\\s*${cle}:\\s*"(?:asc|desc)"`));
    }
  });

  it("et les deux tris concernés passent par la fenêtre bornée", () => {
    expect(CONTROLEUR).toMatch(/params\.sort === "lowestPrice" \|\| params\.sort === "bestRated"/);
    expect(CONTROLEUR).toMatch(/take: FENETRE_DE_TRI/);
    expect(FENETRE_DE_TRI).toBe(200);
  });

  it("LES DEUX FENÊTRES SONT ORDONNÉES — un curseur-offset relit la fenêtre", () => {
    // Si la fenêtre n'est pas déterministe, la page 2 peut répéter ou sauter des
    // trajets. L'ordre naturel de Mongo n'est pas une promesse.
    //
    // On vise la LIGNE de lecture (les deux appels tiennent sur une ligne) et non
    // une expression à travers des accolades imbriquées : un premier jet le
    // tentait et ramenait zéro ligne — *une fiche qui ne trouve rien est verte
    // pour la pire des raisons*, d'où le compte attendu juste en dessous.
    const lectures = CONTROLEUR.split("\n").filter(
      (l) => /take: (?:FENETRE_DE_TRI|FEED_PARAMS\.windowSize)/.test(l) && l.includes("prisma.trip.findMany")
    );
    expect(lectures).toHaveLength(2); // pertinence + (prix | notes)
    for (const lecture of lectures) expect(lecture).toContain('orderBy: { id: "asc" }');
  });
});

describe("⑥ bis — CETTE FICHE EST-ELLE SEULEMENT TYPÉE ?", () => {
  /**
   * **La garde de la garde.** `TypeScript (fiches de test)` est le seul des neuf
   * contrôles à voir les `.spec.ts`, mais il lance la cible `typecheck` de
   * chaque projet — ici INFÉRÉE par `@nx/js`, donc elle construit
   * `tsconfig.json` et ne voit que les programmes RÉFÉRENCÉS. Sans la référence
   * ci-dessous, les 430 fiches de ce service ne sont typées par RIEN : mesuré
   * le 06/12, **sept erreurs de typage dormaient dans trois fiches** et
   * `nx test` restait vert, parce que le préréglage Nx de ts-jest ne rend pas
   * les diagnostics.
   *
   * *Une fiche non typée est verte pour la pire des raisons : personne ne l'a
   * lue, pas même le compilateur.*
   *
   * Dette NOMMÉE et mesurée, non corrigée ici (ce serait mélanger deux sujets
   * dans une PR de tri) : `api-gateway`, `deal-service`, `notification-service`,
   * `message-service` et `admin-ui` sont dans le même cas. Seuls `auth-service`
   * — et, par une cible surchargée, `mobile` et `user-ui` — s'en sortaient.
   */
  it("le programme des fiches est RÉFÉRENCÉ par le tsconfig du projet", () => {
    const tsconfig = JSON.parse(
      readFileSync(resolve(__dirname, "../../tsconfig.json"), "utf8")
    ) as { references?: { path: string }[] };
    expect((tsconfig.references ?? []).map((r) => r.path)).toContain("./tsconfig.spec.json");
  });

  it("et il reste du JSON STRICT — aucun tsconfig du dépôt ne porte de commentaire", () => {
    // `tsc` lit du JSONC, mais un outil qui fait `JSON.parse` ne le lit pas :
    // la raison d'une référence vit dans une fiche et dans le registre, jamais
    // dans un fichier que quelqu'un d'autre analyse.
    expect(() =>
      JSON.parse(readFileSync(resolve(__dirname, "../../tsconfig.json"), "utf8"))
    ).not.toThrow();
  });
});

describe("⑦ « Prix le plus bas » classe bien le prix AFFICHÉ (preuve, pas hypothèse)", () => {
  /**
   * Le classement utilise la clé TRANSPORT (`sortByPriceForWeight`, éprouvée
   * depuis D33 V2) alors que la carte affiche le TOTAL (transport + service, où
   * le service a un plancher de 3 €). Les deux ordres sont-ils les mêmes ?
   *
   * On ne le suppose pas : on le balaie. *Une fiche qui PROUVE une propriété
   * vaut mieux qu'un commentaire qui l'affirme* — et c'est le plancher de
   * commission qui rendait la question légitime.
   */
  const PRIX_PAR_KILO = [0, 120, 250, 299, 300, 350, 650, 800, 950, 1000, 1150, 2400];

  it("pour chaque poids, l'ordre par transport et l'ordre par total sont IDENTIQUES", () => {
    for (const poids of [0.5, 1, 2, 2.3, 3, 7.5, 30]) {
      const trajets = PRIX_PAR_KILO.map((c, i) => ({ id: `t${String(i).padStart(2, "0")}`, pricePerKgCents: c }));
      const parTransport = sortByPriceForWeight(trajets, poids, PRICING_PARAMS).map((t) => t.id);
      const parTotal = [...trajets]
        .sort((a, b) => {
          const ta = totalForWeightCents(a, poids, PRICING_PARAMS) ?? Number.POSITIVE_INFINITY;
          const tb = totalForWeightCents(b, poids, PRICING_PARAMS) ?? Number.POSITIVE_INFINITY;
          return ta !== tb ? ta - tb : a.id < b.id ? -1 : 1;
        })
        .map((t) => t.id);
      expect(parTotal).toEqual(parTransport);
    }
  });

  it("un trajet SANS moteur de prix passe en dernier, jamais en premier", () => {
    const classe = sortByPriceForWeight(
      [{ id: "muet" }, { id: "cher", pricePerKgCents: 2400 }],
      2,
      PRICING_PARAMS
    );
    expect(classe.map((t) => t.id)).toEqual(["cher", "muet"]);
  });

  it("LE DÉFAUT MESURÉ : 11,50 €/kg coûte PLUS que 10,00 €/kg, et se classe après", () => {
    // Mesuré le 06/12 sur la pile : la liste rendait « … 29,62 · 26,00 », les
    // deux derniers inversés, parce que le tri lisait un prix comparable FIGÉ
    // (2300 pour les deux) et la carte un total recalculé.
    const onzeCinquante = { id: "a", pricePerKgCents: 1150 };
    const dixEuros = { id: "b", pricePerKgCents: 1000 };
    expect(totalForWeightCents(onzeCinquante, 2, PRICING_PARAMS)).toBe(2962);
    expect(totalForWeightCents(dixEuros, 2, PRICING_PARAMS)).toBe(2600);
    expect(sortByPriceForWeight([onzeCinquante, dixEuros], 2, PRICING_PARAMS).map((t) => t.id)).toEqual(["b", "a"]);
  });

  it("et le plancher D81 est bien appliqué au poids de référence", () => {
    // 11,50 €/kg × max(2 ; 2,3) = 26,45 € de transport — la valeur que le seed
    // et le script de backfill calculaient à 23,00 € (× 2, sans plancher).
    expect(transportForWeightCents({ pricePerKgCents: 1150 }, 2, PRICING_PARAMS)).toBe(2645);
  });
});
