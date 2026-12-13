/**
 * ville-et-pays.spec.ts — « Ville, Pays » s'écrit pareil partout, et on le COMPTE (D127)
 * =====================================================================================
 * Ce que cette fiche garde, dans l'ordre d'importance :
 *
 *  1. **le recensement** — toute surface où un trajet est présenté comme un objet qu'on
 *     parcourt ou qu'on choisit affiche son pays, ou figure dans la liste d'exceptions AVEC
 *     SA RAISON. C'est le motif d'A224 lot 5 : une couverture dit « combien de code tourne »,
 *     un recensement dit **quelle surface personne ne surveille**. C'est la seconde question
 *     qui a coûté la remarque de l'utilisateur du 29/11 ;
 *  2. **le littéral n'existe qu'en un endroit** — la taille et la couleur du pays vivent dans
 *     `ville-et-pays.ts`, nulle part ailleurs (D110 : « une source de vérité que l'on
 *     n'importe pas est un commentaire ») ;
 *  3. **les mesures elles-mêmes** — le pays est plus petit que la ville, et la virgule ne reste
 *     jamais orpheline.
 *
 * **Le périmètre est nommé, et c'est une décision.** 41 fichiers du site citent une ville de
 * trajet ; la plupart (suivi d'une livraison, fil de discussion, lignes du portefeuille,
 * écrans de deal) montrent un corridor EN CONTEXTE — on sait déjà de quel envoi il s'agit, et
 * le pays y serait du bruit. Exiger une raison écrite pour les 36 produirait une liste qui
 * grossit, et une liste qui grossit est un contrôle qui meurt. La fiche garde donc les
 * surfaces d'IDENTITÉ : celles où le trajet est l'objet du regard.
 */
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { CLASSE_DU_PAYS, SEPARATEUR_VILLE_PAYS, libelleVilleEtPays } from "./ville-et-pays";
import { MOTIF_DE_TAILLE, pixelsDe, tailleEnPx } from "./texte/echelle-des-tailles";

const RACINE = join(__dirname, "..", "..");  /* = apps/user-ui, comme directive-client.spec.ts et alias.spec.ts */
const lire = (chemin: string) => readFileSync(join(RACINE, chemin), "utf-8");

/* ══ Les surfaces d'identité d'un trajet ══════════════════════════════════════════════════ */

/**
 * **Deux formes, et la distinction est le cœur de la fiche.**
 *
 * `composant` — le pays s'écrit EN LIGNE, derrière la ville (« Paris, France »). Ces surfaces
 * doivent monter `<VilleEtPays>` : la composition n'a qu'un domicile.
 *
 * `propre` — le pays s'écrit AUTREMENT, pour une raison de place écrite ici : sur sa propre
 * ligne en 10 px sur une carte de téléphone, ou en sous-ligne « Région, Pays » sur la page de
 * détail. Ces surfaces doivent au moins LOCALISER le pays (`countryName`), jamais afficher le
 * texte stocké seul — il est figé dans la langue du créateur du trajet.
 *
 * **Pourquoi deux critères et pas un seul `/VilleEtPays|countryName\(/`** : mesuré le 29/11, un
 * tel critère reste VERT quand on retire le pays de l'écran, parce que le fichier continue de
 * CALCULER le pays pour son `aria-label`. Neuvième détecteur trop permissif de ce dépôt ce
 * mois-ci. Un critère doit viser ce qu'on garde — ici l'AFFICHAGE — jamais ce qui l'accompagne.
 */
const MONTE_LE_COMPOSANT = /<VilleEtPays\b/;
const LOCALISE_LE_PAYS = /countryName\(/;

const SURFACES: ReadonlyArray<{ fichier: string; forme: "composant" | "propre"; raison?: string }> = [
  { fichier: "src/components/search/TripResultCard.tsx", forme: "composant" },
  { fichier: "src/components/trips/list/MyTripsList.tsx", forme: "composant" },
  // D131 — les deux surfaces des FAVORIS que D127 n'avait pas vues : son
  // recensement énumérait six fichiers à la main, donc un écran que personne
  // n'avait listé lui était invisible. Le balayage ci-dessous le corrige.
  { fichier: "src/components/following/FollowedTripperCard.tsx", forme: "composant" },
  { fichier: "src/components/saved-routes/SavedRouteCard.tsx", forme: "composant" },
  {
    fichier: "src/components/search/TripResultCardMobile.tsx",
    forme: "propre",
    raison: "Carte de téléphone : le pays passe sur SA PROPRE LIGNE en 10 px sous la ville, faute de place en ligne.",
  },
  {
    fichier: "src/components/trips/detail/TripDetails.tsx",
    forme: "propre",
    raison: "Page de détail : le pays est composé avec la RÉGION en sous-ligne (« Île-de-France, France »), ce que la forme en ligne ne sait pas rendre.",
  },
  {
    fichier: "src/components/trips/detail/ItineraryCard.tsx",
    forme: "propre",
    raison: "Bloc itinéraire : le lieu complet est une sous-ligne de 14 px sous l'heure, pas un suffixe de la ville.",
  },
  {
    fichier: "src/components/home/CorridorsSection.tsx",
    forme: "propre",
    raison: "Vignette de corridor sur l'accueil : le libellé est construit en CHAÎNE pour tenir dans une pastille, il n'y a pas de place pour deux rangs typographiques.",
  },
];

/**
 * Exceptions : une surface d'identité qui n'affiche PAS le pays, avec sa raison.
 * La raison est obligatoire et doit dépasser vingt caractères — une exception sans raison est
 * une omission déguisée (A224 lot 5).
 */
const EXCEPTIONS: ReadonlyArray<{ fichier: string; raison: string }> = [
  {
    fichier: "src/components/dashboard/trips/TripCard.tsx",
    raison:
      "Module d'APERÇU (route /dashboard/trips/preview) servi par un bouchon : ses trajets sont inventés et n'ont pas de code pays. La page réelle est MyTripsList. Dette nommée en D127 3A.",
  },
  // D131 — les quatre fichiers que le balayage des familles a fait sortir le
  // premier jour. Aucun n'est une surface de comparaison ; chacun dit pourquoi.
  {
    fichier: "src/components/search/SearchResultsView.tsx",
    raison:
      "Coquille de la page : elle passe les villes SAISIES (le brouillon de recherche) au CTA d'alerte et aux états vides. Les trajets, eux, sont rendus par les deux cartes, qui sont des surfaces recensées.",
  },
  {
    fichier: "src/components/search/TripPricingList.tsx",
    raison:
      "Liste des prix par catégorie d'un trajet DÉJÀ ouvert : le corridor y est un rappel de contexte sur une ligne unique (« Paris → Orléans · 14 mai »), pas un élément de choix entre trajets.",
  },
  {
    fichier: "src/components/saved-routes/CreateSavedRouteModal.tsx",
    raison:
      "Formulaire de création : le membre CHOISIT ses villes dans un sélecteur de lieux qui affiche déjà le pays à la sélection. Répéter le pays sous le champ qu'on vient de remplir n'ajoute rien.",
  },
  {
    fichier: "src/components/saved-routes/SavedRouteCTA.tsx",
    raison:
      "Appel à l'action après une recherche sans résultat : il reprend les villes que le membre VIENT de taper, dans une phrase traduite (« Être alerté pour Paris → Dakar »), et un gabarit i18n ne porte pas deux rangs typographiques.",
  },
  {
    fichier: "src/components/dashboard/trips/TripActionRow.tsx",
    raison:
      "Bande « À traiter » : le corridor est composé DANS un gabarit i18n (t(\"action.tripMeta\", { origin, destination, date })). Une chaîne traduite ne peut pas porter deux rangs typographiques, et la ligne identifie l'action par le prénom de la contrepartie, pas par le trajet. Mesuré le 29/11 sur la page réelle.",
  },
];

/**
 * D131 — LE RECENSEMENT BALAIE, IL N'ÉNUMÈRE PLUS.
 *
 * D127 listait six fichiers à la main : un écran que personne n'avait listé lui était
 * invisible, et c'est exactement ce qui est arrivé aux favoris (trois onglets, aucun pays).
 * **Une liste écrite à la main ne garde que ce qu'on a pensé à y mettre.**
 *
 * Le balayage ne peut pas deviner si « un trajet est l'objet du regard » — c'est un jugement.
 * Ce qui se mécanise, c'est le PÉRIMÈTRE : les familles d'écrans où l'on CHOISIT ou COMPARE un
 * trajet sont déclarées ici, avec leur raison, et **dans ces familles aucun fichier n'échappe**
 * au classement. Un nouveau fichier y entre rouge ; une famille de plus est un geste explicite.
 *
 * Hors de ces familles (suivi d'un colis, fil de messages, ligne d'argent), le corridor est un
 * CONTEXTE : on l'a déjà choisi, et le pays n'aide plus à décider.
 */
const FAMILLES: ReadonlyArray<{ dossier: string; raison: string }> = [
  { dossier: "src/components/search", raison: "Résultats de recherche : c'est l'écran où l'on compare des trajets entre eux." },
  { dossier: "src/components/trips", raison: "Mes trajets et la fiche d'un trajet : le trajet y est l'objet du regard." },
  { dossier: "src/components/following", raison: "Voyageurs suivis : le prochain trajet d'un Voyageur se lit comme une offre." },
  { dossier: "src/components/saved-routes", raison: "Souhaits : le corridor saisi par le membre, qu'il doit reconnaître parmi d'autres." },
];

function fichiersQuiRendentUnCorridor(dossier: string): string[] {
  const chemin = join(RACINE, dossier);
  if (!existsSync(chemin)) return [];
  const entrees = readdirSync(chemin, { withFileTypes: true });
  return entrees.flatMap((e) => {
    const relatif = `${dossier}/${e.name}`;
    if (e.isDirectory()) return fichiersQuiRendentUnCorridor(relatif);
    if (!e.name.endsWith(".tsx")) return [];
    const code = lire(relatif);
    // On vise le RENDU : les deux villes citées dans le même fichier de composant.
    const rend = /\boriginCity\b|\bfromCity\b/.test(code) && /\bdestinationCity\b|\btoCity\b/.test(code);
    return rend ? [relatif] : [];
  });
}

describe("D131 — le balayage des familles où un trajet se compare", () => {
  it("aucun fichier de ces familles n'échappe au classement", () => {
    const classes = new Set<string>([...SURFACES.map((s) => s.fichier), ...EXCEPTIONS.map((e) => e.fichier)]);
    const oublies = FAMILLES.flatMap((f) => fichiersQuiRendentUnCorridor(f.dossier)).filter((f) => !classes.has(f));
    expect(oublies).toEqual([]);
  });

  it("chaque famille porte sa raison, et le balayage a balayé", () => {
    for (const famille of FAMILLES) {
      expect(famille.raison.trim().length).toBeGreaterThan(20);
      expect(existsSync(join(RACINE, famille.dossier))).toBe(true);
    }
    // Un balayage qui ne trouve aucun fichier est vert pour la pire des raisons.
    expect(FAMILLES.flatMap((f) => fichiersQuiRendentUnCorridor(f.dossier)).length).toBeGreaterThanOrEqual(5);
  });
});

describe("D127 — recensement des surfaces qui écrivent « Ville, Pays »", () => {
  it("toute surface d'identité affiche le pays, ou figure en exception avec sa raison", () => {
    const nommees = new Set<string>([...SURFACES.map((s) => s.fichier), ...EXCEPTIONS.map((e) => e.fichier)]);
    /* On COLLECTE les manquements et on compare la liste au vide : le message d'échec nomme
       alors exactement la surface fautive, au lieu d'un « true attendu, false reçu ». */
    expect(SURFACES.filter((s) => !existsSync(join(RACINE, s.fichier))).map((s) => s.fichier)).toEqual([]);
    const sansComposant = SURFACES.filter((s) => s.forme === "composant" && !MONTE_LE_COMPOSANT.test(lire(s.fichier)));
    expect(sansComposant.map((s) => s.fichier)).toEqual([]); // doivent monter <VilleEtPays>
    const sansLocalisation = SURFACES.filter((s) => s.forme === "propre" && !LOCALISE_LE_PAYS.test(lire(s.fichier)));
    expect(sansLocalisation.map((s) => s.fichier)).toEqual([]); // doivent au moins localiser le pays
    /* Une forme propre se MÉRITE : sa raison est écrite, comme pour une exception. */
    expect(SURFACES.filter((s) => s.forme === "propre" && (s.raison ?? "").trim().length <= 20).map((s) => s.fichier)).toEqual([]);
    /* Le recensement se garde lui-même : un balayage qui ne balaie rien est vert pour la pire
       des raisons (A224 lot 5). */
    expect(nommees.size).toBeGreaterThanOrEqual(8);
  });

  it("une exception nomme un fichier qui EXISTE, et donne une raison", () => {
    /* Une exception qui survit à son objet devient un mensonge tranquille. */
    expect(EXCEPTIONS.filter((e) => !existsSync(join(RACINE, e.fichier))).map((e) => e.fichier)).toEqual([]);
    expect(EXCEPTIONS.filter((e) => e.raison.trim().length <= 20).map((e) => e.fichier)).toEqual([]);
    /* Et une exception qui affiche FINALEMENT le pays n'en est plus une : elle rejoint SURFACES. */
    expect(EXCEPTIONS.filter((e) => MONTE_LE_COMPOSANT.test(lire(e.fichier)) || LOCALISE_LE_PAYS.test(lire(e.fichier))).map((e) => e.fichier)).toEqual([]);
  });
});

describe("D127 — la mesure n'a qu'un domicile", () => {
  const MESURES = "src/lib/ville-et-pays.ts";

  it("le module des mesures n'importe rien", () => {
    /* Même frontière que `tunnel.ts` (D93), `search-facets.ts` (D100), `parcel-weight.ts`
       (D101) : une règle qu'on veut tester sort de l'écran, et sort SANS dépendance. */
    expect(lire(MESURES)).not.toMatch(/^import /m);
  });

  it("la classe du pays n'est écrite nulle part ailleurs", () => {
    const ailleurs = [...SURFACES.map((s) => s.fichier), ...EXCEPTIONS.map((e) => e.fichier)].filter((f) =>
      lire(f).includes(CLASSE_DU_PAYS)
    );
    expect(ailleurs).toEqual([]); // le littéral de style ne vit que dans lib/ville-et-pays.ts
  });

  it("le seul composant qui compose ville + pays consomme les deux mesures", () => {
    const src = lire("src/components/shared/VilleEtPays.tsx");
    expect(src).toContain("CLASSE_DU_PAYS");
    expect(src).toContain("SEPARATEUR_VILLE_PAYS");
    /* Et il part du CODE pays, jamais du texte stocké seul : celui-ci est figé dans la langue
       du créateur du trajet (`country-name.ts`). */
    expect(src).toContain("countryName(codePays");
  });
});

describe("D127 — le pays qualifie la ville, il ne la concurrence pas", () => {
  it("le pays est plus petit que la ville des surfaces qui l'affichent en ligne", () => {
    /* **R40 / D312 — ON LIT L'ÉCHELLE, PAS UNE ORTHOGRAPHE.** Cette fiche lisait
       `text-[Npx]` ; `CLASSE_DU_PAYS` est devenu `text-xs` (le jeton rend le même
       pixel) et la fiche est devenue aveugle. *Une garde qui ne comprend qu'une
       écriture punit celui qui adopte l'autre.* */
    const tailleDuPays = tailleEnPx(CLASSE_DU_PAYS) ?? 0;
    expect(tailleDuPays).toBeGreaterThan(0);
    /* D99 bis : « un pays écrit à la taille de la ville ne diffère d'elle que par la couleur,
       et une différence de couleur n'est pas une hiérarchie ». On lit la taille de la VILLE
       dans les deux surfaces en ligne, et on exige l'écart. */
    for (const surface of ["src/components/search/TripResultCard.tsx", "src/components/trips/list/MyTripsList.tsx"]) {
      const src = lire(surface);
      const avant = src.slice(0, src.indexOf("<VilleEtPays"));
      /* **ON EMPLOIE LE MOTIF DU MODULE, PAS UNE ÉNUMÉRATION À NOUS** : le mien
         listait les pas de Tailwind et a été aveugle aux RÔLES nommés par D313
         (`text-intertitre`…). *Deux copies d'un critère finissent par classer deux
         choses différentes* (D301). */
      const tailles = [...avant.matchAll(MOTIF_DE_TAILLE())].map((m) => pixelsDe(m));
      const tailleDeLaVille = tailles[tailles.length - 1];
      expect({ surface, tailleDeLaVille: tailleDeLaVille > 0 }).toEqual({ surface, tailleDeLaVille: true });
      expect({ surface, pays: tailleDuPays, ville: tailleDeLaVille, plusPetit: tailleDuPays < tailleDeLaVille })
        .toEqual({ surface, pays: tailleDuPays, ville: tailleDeLaVille, plusPetit: true });
    }
  });

  it("le pays est aussi plus clair, dans les deux thèmes", () => {
    expect(CLASSE_DU_PAYS).toMatch(/text-slate-400/);
    expect(CLASSE_DU_PAYS).toMatch(/dark:text-slate-/);
  });

  it("la virgule ne reste jamais orpheline", () => {
    /* D100 3B, mesuré sur « Thomas N. · » qui finissait dans le vide : un séparateur rendu
       sans condition avec une valeur optionnelle produit une ligne qui s'arrête sur rien. */
    expect(libelleVilleEtPays("Paris", "France")).toBe(`Paris${SEPARATEUR_VILLE_PAYS}France`);
    expect(libelleVilleEtPays("Paris", null)).toBe("Paris");
    expect(libelleVilleEtPays("Paris", undefined)).toBe("Paris");
    expect(libelleVilleEtPays("Paris", "   ")).toBe("Paris");
    expect(libelleVilleEtPays("  Paris  ", " France ")).toBe(`Paris${SEPARATEUR_VILLE_PAYS}France`);
  });
});
