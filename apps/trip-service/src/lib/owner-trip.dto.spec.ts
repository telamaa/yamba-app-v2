import { readFileSync } from "node:fs";
import { join } from "node:path";
import { TripSchema, TripWithActionsSchema, TripDocumentSchema } from "@packages/api-contracts";
import {
  CLES_DOCUMENT_PROPRIETAIRE,
  CLES_TRAJET_ENRICHI,
  CLES_TRAJET_PROPRIETAIRE,
  toOwnerTrip,
  toOwnerTripDocument,
} from "./owner-trip.dto";
import { sansCommentaires } from "@packages/source/sans-commentaires";

/**
 * D128 — ce qui sort d'un trajet vers son propriétaire.
 *
 * Quatre balayages, et ils ne posent pas la même question :
 *   ① la projection ne rend QUE ce que le contrat déclare ;
 *   ② tout champ des deux modèles Prisma est au contrat, ou excepté AVEC SA RAISON ;
 *   ③ tout champ que les deux fronts LISENT est déclaré (le contrat dans l'autre sens) ;
 *   ④ les réponses du contrôleur passent toutes par le DTO.
 *
 * ② et ③ sont la même frontière vue des deux côtés, et c'est exprès : D101 avait
 * gravé qu'un contrat se vérifie dans les deux sens — ce que le client peut ÉMETTRE
 * et ce qu'il peut LIRE. C'est ③ qui a trouvé `hiddenByAdminAt`, lu par le site
 * (`TripDetails.tsx`, le bandeau « masqué par Yamba ») et absent du contrat.
 *
 * Les fronts sont lus avec `readFileSync`, JAMAIS importés : un `import` qui
 * franchit la frontière de projet fait BÂTIR le front pour tester le service
 * (`targetDefaults.test.dependsOn = ["^build"]`, mesuré à 53,6 s par D93).
 */
const RACINE = join(__dirname, "../../../..");

const lire = (chemin: string) => readFileSync(join(RACINE, chemin), "utf-8");

/** Les champs d'un modèle Prisma, lus dans le schéma (jamais recopiés ici). */
function champsDuModele(modele: string): string[] {
  const schema = lire("prisma/schema.prisma");
  const bloc = schema.match(new RegExp(`^model ${modele} \\{[\\s\\S]*?^\\}`, "m"));
  if (!bloc) throw new Error(`modèle ${modele} introuvable dans prisma/schema.prisma`);
  return [...bloc[0].matchAll(/^\s{2}([a-z][A-Za-z0-9_]*)\s+\S/gm)].map((m) => m[1]);
}

/* ══ ① La projection ne rend que ce que le contrat déclare ═══════════════ */

describe("D128 ① — la réponse propriétaire est dérivée du contrat", () => {
  /**
   * Le trajet d'épreuve est CONSTRUIT depuis le modèle Prisma : un champ ajouté
   * demain entre dans le jeu d'essai sans que personne y pense, et c'est tout
   * l'intérêt — une fiche qui énumère à la main ne garde que le passé.
   */
  const trajetComplet = (): Record<string, unknown> => {
    const trajet: Record<string, unknown> = {};
    for (const champ of champsDuModele("Trip")) trajet[champ] = `valeur:${champ}`;
    trajet.id = "trip-1";
    trajet.documents = [
      Object.fromEntries(champsDuModele("TripDocument").map((c) => [c, `doc:${c}`])),
    ];
    trajet.user = { id: "u1", firstName: "Marven", lastName: "M.", avatar: { url: "x" }, passwordHash: "FUITE" };
    trajet.carrierPage = { id: "c1", name: "Marven", ratingsAvg: 4.8, ratingsCount: 3, isVerified: true, stripeAccountId: "acct_FUITE" };
    return trajet;
  };

  it("ne laisse sortir AUCUNE clé que le contrat ne déclare pas", () => {
    // Les DEUX dérivés sont passés : une fiche qui n'en passe aucun ne dit
    // rien de la surface enrichie, qui est celle des deux routes de lecture.
    const sortie = toOwnerTrip(trajetComplet(), {
      allowedActions: ["edit"],
      ticketRejectionReason: "ILLEGIBLE",
    });
    const declarees = new Set(CLES_TRAJET_ENRICHI);
    expect(Object.keys(sortie).filter((c) => !declarees.has(c))).toEqual([]);
    // Et la surface enrichie EST celle du contrat, dérivés compris.
    expect([...declarees].sort()).toEqual(Object.keys(TripWithActionsSchema.shape).sort());
    expect(declarees.has("ticketRejectionReason")).toBe(true);
  });

  it("retient nommément les cinq champs de la délibération de modération (D57)", () => {
    const sortie = toOwnerTrip(trajetComplet());
    // Ces cinq-là ne sont pas une question de style : ils révèlent au Voyageur
    // qu'une procédure est en cours sur son trajet, son motif et son auteur.
    for (const interdit of [
      "hideProposedReason",
      "hideProposedByAdminId",
      "hideProposedAt",
      "hiddenReason",
      "hiddenByAdminId",
    ]) {
      expect(sortie).not.toHaveProperty(interdit);
    }
  });

  it("sert en revanche le FAIT du masquage, que le site affiche déjà", () => {
    const sortie = toOwnerTrip({ id: "t", hiddenByAdminAt: "2026-11-29T10:00:00.000Z" });
    expect(sortie.hiddenByAdminAt).toBe("2026-11-29T10:00:00.000Z");
  });

  it("réduit les documents, et retient l'administrateur qui a statué", () => {
    const sortie = toOwnerTrip(trajetComplet());
    const document = (sortie.documents as Record<string, unknown>[])[0];
    expect(document.reviewedByAdminId).toBeUndefined();
    expect(document.expiredAt).toBeUndefined();
    expect(document.id).toBe("doc:id");
    expect(document.status).toBe("doc:status");
  });

  it("réduit aussi les deux relations, sans s'en remettre au select Prisma", () => {
    const sortie = toOwnerTrip(trajetComplet());
    expect(sortie.user).not.toHaveProperty("passwordHash");
    expect(sortie.carrierPage).not.toHaveProperty("stripeAccountId");
    expect((sortie.user as Record<string, unknown>).firstName).toBe("Marven");
  });

  it("ne matérialise pas ce que la base n'a pas", () => {
    // Sur Mongo, un champ ABSENT et un champ `null` ne sont pas la même chose :
    // la projection teste la PRÉSENCE (`in`), elle ne fabrique pas d'`undefined`.
    const sortie = toOwnerTrip({ id: "t", originCity: null });
    expect(Object.keys(sortie)).toEqual(["id", "originCity"]);
    expect("notes" in sortie).toBe(false);
  });

  it("n'ajoute un dérivé que si l'appelant en passe", () => {
    // Deux des six réponses n'en servent aucun, et le contrat le dit depuis
    // toujours (`TripMutationResponse` : « sans allowedActions »).
    const nu = toOwnerTrip({ id: "t" });
    expect("allowedActions" in nu).toBe(false);
    expect("ticketRejectionReason" in nu).toBe(false);
    expect(toOwnerTrip({ id: "t" }, { allowedActions: [] }).allowedActions).toEqual([]);
  });

  it("sert un motif NUL comme une valeur, pas comme une absence", () => {
    // « rejeté sans motif lisible » est un état que l'écran doit distinguer de
    // « pas de refus » : la clé est donc présente, à null.
    const sortie = toOwnerTrip({ id: "t" }, { ticketRejectionReason: null });
    expect("ticketRejectionReason" in sortie).toBe(true);
    expect(sortie.ticketRejectionReason).toBeNull();
  });

  it("ne projette JAMAIS un dérivé depuis le trajet lui-même", () => {
    // Un document de base qui porterait par accident une clé dérivée ne doit
    // pas la voir ressortir : seul l'appelant décide d'un dérivé.
    const sortie = toOwnerTrip({ id: "t", allowedActions: ["cancel"], ticketRejectionReason: "SUSPICIOUS" });
    expect("allowedActions" in sortie).toBe(false);
    expect("ticketRejectionReason" in sortie).toBe(false);
  });

  it("tient debout sur une liste de documents vide ou cabossée", () => {
    expect(toOwnerTrip({ id: "t", documents: [] }).documents).toEqual([]);
    expect(toOwnerTrip({ id: "t", documents: [null] }).documents).toEqual([{}]);
    expect(toOwnerTrip({ id: "t", documents: "pas une liste" })).not.toHaveProperty("documents");
    expect(toOwnerTripDocument({})).toEqual({});
  });

  it("gèle les deux listes de clés, qui sont partagées", () => {
    // Elles sont exportées : un appelant qui les trierait changerait l'ordre
    // des clés de toutes les réponses. Épingler l'ABSENCE de gel aurait été
    // une fiche qui garde un état de fait — on exige la propriété.
    expect(Object.isFrozen(CLES_TRAJET_PROPRIETAIRE)).toBe(true);
    expect(Object.isFrozen(CLES_DOCUMENT_PROPRIETAIRE)).toBe(true);
    // Les trois sous-objets sont projetés à part, jamais copiés tels quels.
    for (const imbriquee of ["documents", "user", "carrierPage"]) {
      expect(CLES_TRAJET_PROPRIETAIRE).not.toContain(imbriquee);
    }
    expect(CLES_DOCUMENT_PROPRIETAIRE).toContain("fileId");
  });
});

/* ══ ② Le recensement des deux modèles ══════════════════════════════════ */

/**
 * Tout champ Prisma est au contrat, ou ici AVEC SA RAISON.
 *
 * Motif d'A224 lot 5 : une couverture dit « combien de code tourne », un
 * recensement dit **quel champ personne ne surveille**. La raison est
 * obligatoire — une exception sans raison est une omission déguisée — et une
 * exception qui nomme un champ disparu rougit, sinon elle survit à son objet.
 */
const EXCEPTIONS_TRIP: Record<string, string> = {
  comparablePriceCents:
    "Clé de tri dénormalisée (D33), recalculée à chaque écriture pour comparer PER_KG et legacy : elle sert la recherche, et zéro fichier des deux fronts ne la lit.",
  hiddenReason:
    "Texte libre écrit par un administrateur pour le back-office (D57) : le propriétaire apprend le FAIT du masquage par hiddenByAdminAt, jamais le motif interne.",
  hiddenByAdminId:
    "Identifiant interne d'un administrateur — l'admin lui-même ne le lit que remplacé par un nom (adminNames, admin-trips.controller.ts).",
  hideProposedReason:
    "Délibération à quatre yeux de D57 : un masquage PROPOSÉ n'est pas décidé, et son motif ne sort pas du back-office.",
  hideProposedByAdminId:
    "Délibération à quatre yeux de D57 : l'auteur d'une proposition de masquage est un administrateur, jamais une donnée du Voyageur.",
  hideProposedAt:
    "Délibération à quatre yeux de D57 : servir la date révèle au Voyageur qu'une procédure de modération est ouverte sur son trajet.",
  favorites:
    "Relation TripFavorite — le signet est privé (D46) et n'est jamais chargé par une réponse propriétaire.",
};

const EXCEPTIONS_DOCUMENT: Record<string, string> = {
  trip: "Relation inverse vers le trajet — jamais chargée dans un document servi (elle le contiendrait lui-même).",
  reviewedByAdminId:
    "Identifiant interne de l'administrateur qui a statué sur le billet (C-PR4) : le Voyageur a droit au statut, pas au nom du vérificateur.",
  expiredAt:
    "Marque posée par le cron des billets ; le FAIT est déjà porté par `status`, et aucun écran du propriétaire ne rend cette date.",
};

describe("D128 ② — tout champ Prisma est au contrat ou excepté avec sa raison", () => {
  const cas: [string, Record<string, string>, Set<string>][] = [
    ["Trip", EXCEPTIONS_TRIP, new Set(Object.keys(TripSchema.shape))],
    ["TripDocument", EXCEPTIONS_DOCUMENT, new Set(Object.keys(TripDocumentSchema.shape))],
  ];

  it.each(cas)("%s : aucun champ oublié", (modele, exceptions, declarees) => {
    const oublies = champsDuModele(modele).filter(
      (champ) => !declarees.has(champ) && !(champ in exceptions)
    );
    expect(oublies).toEqual([]);
  });

  it.each(cas)("%s : aucune exception sans raison, et aucune raison expéditive", (_m, exceptions) => {
    for (const [champ, raison] of Object.entries(exceptions)) {
      expect(raison.length).toBeGreaterThan(20);
      expect(champ.length).toBeGreaterThan(0);
    }
  });

  it.each(cas)("%s : aucune exception ne survit à son champ", (modele, exceptions) => {
    const champs = new Set(champsDuModele(modele));
    expect(Object.keys(exceptions).filter((c) => !champs.has(c))).toEqual([]);
  });

  it("le balayage a bien balayé", () => {
    // Un recensement qui ne recense rien est vert pour la pire des raisons.
    expect(champsDuModele("Trip").length).toBeGreaterThanOrEqual(70);
    expect(champsDuModele("TripDocument").length).toBeGreaterThanOrEqual(15);
  });
});

/* ══ ③ Le contrat dans l'autre sens : ce que les fronts LISENT ═══════════ */

/**
 * Les sept fichiers des deux fronts qui lisent un trajet servi par
 * `GET /trips/my` ou `GET /trips/:id`, et le nom de la variable qu'ils lisent.
 */
const LECTEURS: [string, string][] = [
  ["apps/user-ui/src/components/trips/detail/TripDetails.tsx", "trip"],
  // Le même fichier relit la réponse brute sous un autre nom (`const o = res.data.trip`),
  // et `useDuplicateTrip` recopie vingt-deux champs d'un trajet pour en créer un autre :
  // une sonde braquée sur le seul nom « trip » aurait manqué 46 lectures.
  ["apps/user-ui/src/components/trips/detail/TripDetails.tsx", "o"],
  ["apps/user-ui/src/components/trips/list/my-trips.mutations.ts", "o"],
  ["apps/user-ui/src/components/trips/list/MyTripsList.tsx", "trip"],
  ["apps/user-ui/src/components/dashboard/trips/my-deals.adapter.ts", "trip"],
  ["apps/user-ui/src/lib/trip-local-dates.ts", "trip"],
  ["apps/mobile/src/lib/trip-local-dates.ts", "trip"],
  ["apps/mobile/src/lib/publish-reverse.ts", "trajet"],
  ["apps/mobile/src/lib/mes-trajets.ts", "trajet"],
];

/**
 * Noms lus sur la MÊME variable sans venir de l'API — avec leur raison.
 *
 * `mes-trajets.ts` projette le trajet brut dans son propre modèle de vue aux
 * noms FRANÇAIS (`statut`, `actions`) et relit ensuite cette projection : les
 * champs de l'API, dans ce fichier, sont lus en anglais (`trajet.status`,
 * `trajet.allowedActions`). Le critère est donc vérifiable, pas déclaratif.
 */
const HORS_API: Record<string, string> = {
  statut: "Champ du modèle de vue TrajetAffiche (mes-trajets.ts) — la lecture de l'API est `trajet.status`.",
  actions: "Champ du modèle de vue TrajetAffiche (mes-trajets.ts) — la lecture de l'API est `trajet.allowedActions`.",
};

describe("D128 ③ — tout champ qu'un front lit est déclaré au contrat", () => {
  /**
   * La surface à comparer est celle que les fronts REÇOIVENT des deux routes
   * de lecture, dérivés compris (`TripWithActions`). Le premier jet prenait
   * `TripSchema` + `allowedActions` : il a rougi dès que D129 a ajouté un
   * second dérivé, et il avait tort — la fiche définissait « déclaré » plus
   * étroitement que le contrat.
   */
  const declarees = new Set(CLES_TRAJET_ENRICHI);

  /**
   * Les commentaires et les imports sont DÉPOUILLÉS avant de chercher : un
   * `from "./trip.types"` se lit sinon comme une lecture de champ. C'est le
   * défaut qu'A224 lot 5 avait trouvé dans son propre détecteur, et D110 l'a
   * repayé — un faux positif dans un balayage coûte autant qu'un trou, parce
   * qu'on finit par le désactiver.
   */
  const lus = (chemin: string, variable: string): string[] => {
    const code = sansCommentaires(lire(chemin))
      .replace(/^\s*import[\s\S]*?;\s*$/gm, " ");
    const motif = new RegExp(`\\b${variable}\\.([a-zA-Z][A-Za-z0-9_]*)`, "g");
    return [...new Set([...code.matchAll(motif)].map((m) => m[1]))];
  };

  it.each(LECTEURS)("%s (%s.) ne lit aucun champ non déclaré", (chemin, variable) => {
    const champs = lus(chemin, variable);
    expect(champs.length).toBeGreaterThan(5); // la sonde a bien visé le fichier
    expect(champs.filter((c) => !declarees.has(c) && !(c in HORS_API))).toEqual([]);
  });

  it("le type déclaré par le site est inclus dans le contrat", () => {
    const code = lire("apps/user-ui/src/components/trips/list/my-trips.config.ts");
    const bloc = code.slice(
      code.indexOf("export type TripListItem"),
      code.indexOf("/* ── Colors")
    );
    expect(bloc.length).toBeGreaterThan(200);
    const champs = [...bloc.matchAll(/^\s{2}([a-zA-Z][A-Za-z0-9_]*)\??:/gm)].map((m) => m[1]);
    expect(champs.length).toBeGreaterThanOrEqual(25);
    expect(champs.filter((c) => !declarees.has(c))).toEqual([]);
  });

  it("aucune tolérance ne survit à son fichier", () => {
    const code = lire("apps/mobile/src/lib/mes-trajets.ts");
    for (const nom of Object.keys(HORS_API)) {
      expect(HORS_API[nom].length).toBeGreaterThan(20);
      expect(code).toContain(`${nom}:`);
    }
  });
});

/* ══ ④ Les réponses du contrôleur passent par le DTO ════════════════════ */

describe("D128 ④ — aucune réponse ne sert l'objet Prisma", () => {
  /** Les corps passés à `res.json` / `res.status(…).json`, par équilibrage des accolades. */
  const corpsDesReponses = (code: string): string[] => {
    const corps: string[] = [];
    const motif = /\.json\(/g;
    let trouve: RegExpExecArray | null;
    while ((trouve = motif.exec(code)) !== null) {
      let i = trouve.index + trouve[0].length;
      while (i < code.length && /\s/.test(code[i])) i += 1;
      if (code[i] !== "{") continue;
      let profondeur = 0;
      const debut = i;
      for (; i < code.length; i += 1) {
        if (code[i] === "{") profondeur += 1;
        else if (code[i] === "}") {
          profondeur -= 1;
          if (profondeur === 0) break;
        }
      }
      corps.push(code.slice(debut, i + 1));
    }
    return corps;
  };

  const code = () => lire("apps/trip-service/src/controllers/trip.controller.ts");

  /**
   * Le corps d'une réponse ne peut pas répondre tout seul : la liste sert une
   * variable (`trips: withActions`) construite trois lignes plus haut. L'unité
   * qui décide est donc le CONTRÔLEUR, pas l'objet littéral — D127 0D, « on
   * mesure l'unité qui décide, jamais son contenant ». Premier jet rouge pour
   * cette raison exacte, et c'était la fiche qui visait mal, pas le code.
   */
  const controleursServantUnTrajet = (source: string): Map<string, string> => {
    const bornes = [...source.matchAll(/^export const ([a-zA-Z]+)[^\n]*$/gm)];
    const trouves = new Map<string, string>();
    bornes.forEach((borne, rang) => {
      const debut = borne.index!;
      const fin = rang + 1 < bornes.length ? bornes[rang + 1].index! : source.length;
      const bloc = source.slice(debut, fin);
      if (corpsDesReponses(bloc).some((c) => /\btrips?:/.test(c))) {
        trouves.set(borne[1], bloc);
      }
    });
    return trouves;
  };

  it("chaque contrôleur qui sert un trajet nomme le DTO", () => {
    const servants = controleursServantUnTrajet(code());
    for (const [nom, bloc] of servants) {
      expect([nom, /toOwnerTrip|publicDto/.test(bloc)]).toEqual([nom, true]);
    }
  });

  it("et la liste de ces contrôleurs est CONNUE, pour qu'un septième se voie", () => {
    // Les six réponses du propriétaire (D128 0A) + la vue publique, dont le
    // DTO reste écrit à la main dans le contrôleur (dette nommée, D128 4A ③).
    expect([...controleursServantUnTrajet(code()).keys()].sort()).toEqual([
      "addTripDocuments",
      "createTrip",
      "getMyTrips",
      "getPublicTrip",
      "getTrip",
      "updateTrip",
    ]);
  });

  it("plus aucun trajet n'est étalé dans une réponse", () => {
    for (const corps of corpsDesReponses(code())) {
      expect(corps).not.toMatch(/\.\.\.(trip|updated|updatedTrip|t)\b/);
    }
  });

  it("la liste ne compte plus les réservations trajet par trajet", () => {
    // D128 3A : un `booking.count` par trajet sur l'écran le plus chaud du
    // Voyageur. La lecture groupée est la seule du balayage.
    const source = code();
    const liste = source.slice(
      source.indexOf("export const getMyTrips"),
      source.indexOf("export const publishTrip")
    );
    expect(liste.length).toBeGreaterThan(200);
    expect(liste).toContain("tripIdsWithActiveBookings");
    expect(liste).not.toContain("buildLifecycleCtx");
  });
});
