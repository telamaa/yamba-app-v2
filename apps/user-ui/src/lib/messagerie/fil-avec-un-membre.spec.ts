/**
 * fil-avec-un-membre.spec.ts — le bouton de discussion (R56.1, puis R56.3).
 * =========================================================================
 * **R56.1** : les états sont *exclusifs et couvrent tout*, ce qui rend l'écran
 * incapable d'en inventer un de plus — et c'est précisément ce qu'il faisait, en
 * affichant « Bientôt disponible » dans tous les cas.
 *
 * **R56.3** : ils passent de trois à quatre. `conditionne` disparaît (D338 a
 * décidé, #753 a livré) et `chargement` apparaît — parce que *« je ne sais pas
 * encore » n'est pas « il n'y en a pas »* a cessé d'être gratuit le jour où les
 * deux réponses ont mené à deux destinations différentes.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  etatDuBoutonDeDiscussion,
  filAvecUnMembre,
  lienVersLeFil,
  lienVersLeFilDirect,
  type FilConnu,
} from "@/lib/messagerie/fil-avec-un-membre";

const fil = (bookingId: string, membre: string): FilConnu => ({
  bookingId,
  counterpart: { id: membre },
});

/**
 * ⚠️ **Le cas que D124 impose, et que le premier jet ratait.** Un fil peut
 * exister **sans identifiant de conversation** — sa ligne n'est écrite qu'à la
 * première ouverture. S'appuyer sur `id` aurait annoncé « indisponible » pour un
 * fil parfaitement ouvrable : *« pas encore matérialisé » n'est pas « inexistant ».*
 */
const filJamaisOuvert = (bookingId: string, membre: string) =>
  ({ bookingId, id: null, counterpart: { id: membre } }) as unknown as FilConnu;

describe("filAvecUnMembre — une seule question, bien posée", () => {
  it("trouve le fil ouvert avec ce membre", () => {
    expect(filAvecUnMembre([fil("f1", "m1"), fil("f2", "m2")], "m2")).toBe("f2");
  });

  it("rend null quand aucun fil ne le concerne", () => {
    expect(filAvecUnMembre([fil("f1", "m1")], "m9")).toBeNull();
  });

  /**
   * ⚠️ *« Je ne sais pas encore » n'est pas « il n'y en a pas »* — le piège du
   * `null` payé six fois ici. Pendant le chargement, la liste est absente : la
   * confondre avec une liste vide ferait afficher la mauvaise phrase.
   */
  it.each([
    ["une liste absente", undefined],
    ["une liste nulle", null],
    ["ce qui n'est pas une liste", { id: "f1" } as unknown as FilConnu[]],
  ])("rend null sur %s", (_cas, entree) => {
    expect(filAvecUnMembre(entree as FilConnu[] | null | undefined, "m1")).toBeNull();
  });

  it.each([
    ["un membre absent", undefined],
    ["un membre nul", null],
    ["un membre vide", ""],
    ["un membre fait d'espaces", "   "],
  ])("…et sur %s", (_cas, membre) => {
    expect(filAvecUnMembre([fil("f1", "m1")], membre)).toBeNull();
  });

  it("ignore une entrée malformée plutôt que de faire tomber la fiche", () => {
    const abimee = [null, { bookingId: 7 }, fil("f1", "m1")] as unknown as FilConnu[];
    expect(filAvecUnMembre(abimee, "m1")).toBe("f1");
  });

  /** Le cas de D124 : sans `id`, le fil reste trouvable par son deal. */
  it("trouve un fil JAMAIS OUVERT — il n'a pas d'identifiant de conversation", () => {
    expect(filAvecUnMembre([filJamaisOuvert("d1", "m1")], "m1")).toBe("d1");
  });
});

describe("lienVersLeFil — la forme établie par ANO-WEB-06", () => {
  it("emploie le même paramètre que les notifications", () => {
    // ⚠️ Le paramètre s'appelle `conversation` et porte un `bookingId` : mesuré
    // dans `sections/Messages.tsx`, qui le verse dans le même `selectedId` qu'il
    // remplit avec `data.items[0].bookingId`.
    expect(lienVersLeFil("abc")).toBe("/dashboard/messages?conversation=abc");
  });
});

describe("lienVersLeFilDirect — son PROPRE paramètre, et jamais celui du deal", () => {
  it("n'emploie pas `?conversation=`, qui porte un bookingId", () => {
    expect(lienVersLeFilDirect("t1")).toBe("/dashboard/messages?direct=t1");
    // ⚠️ La fiche la plus utile du module : elle interdit la confusion plutôt
    // que de la décrire. Un identifiant de `DirectThread` passé en
    // `?conversation=` ferait chercher un deal qui n'existe pas.
    expect(lienVersLeFilDirect("t1")).not.toContain("conversation=");
    expect(lienVersLeFil("b1")).not.toContain("direct=");
  });
});

describe("les quatre états du bouton, exclusifs et exhaustifs", () => {
  it("visiteur anonyme → la porte d'identité, jamais un refus", () => {
    expect(etatDuBoutonDeDiscussion(false, [fil("f1", "m1")], "m1")).toEqual({ quoi: "connexion" });
  });

  /**
   * ⚠️ **R56.4 — L'ÉTAT PORTE L'IDENTIFIANT, PLUS LE LIEN.**
   *
   * Il rendait `lien: "/dashboard/messages?conversation=f1"`, une route **du
   * site**. Le téléphone navigue par `expo-router` : il aurait dû redécouper le
   * `bookingId` dans une chaîne que ce module venait de composer. *Un module pur
   * décide, l'écran navigue* — et c'est cela qui rend le fichier partageable à
   * l'octet, au lieu de partageable en apparence.
   *
   * La composition du lien reste éprouvée juste au-dessus (`lienVersLeFil`), et
   * un balayage vérifie que le composant l'appelle : *on déplace une règle, on
   * ne la perd pas.*
   */
  it("connecté avec un fil de deal → on y va, et l'état dit OÙ par son identifiant", () => {
    expect(etatDuBoutonDeDiscussion(true, [fil("f1", "m1")], "m1")).toEqual({
      quoi: "ouvrir",
      bookingId: "f1",
    });
  });

  it("…et aucun état ne porte d'adresse de SITE — sans quoi le téléphone ne peut pas le lire", () => {
    // *Un module partagé à l'octet ne peut pas connaître les routes d'un seul
    // des deux fronts.* La garde vise le SENS (une barre oblique de chemin),
    // pas l'orthographe d'une route.
    for (const etat of [
      etatDuBoutonDeDiscussion(true, [fil("f1", "m1")], "m1"),
      etatDuBoutonDeDiscussion(true, [], "m1"),
      etatDuBoutonDeDiscussion(true, null, "m1"),
      etatDuBoutonDeDiscussion(false, [], "m1"),
    ]) {
      expect(JSON.stringify(etat)).not.toContain("/");
    }
  });

  /**
   * **LE CAS QUI PORTAIT LE MENSONGE, ET QUI A CHANGÉ DEUX FOIS.**
   *
   * Il disait « Bientôt disponible » ; R56.1 l'a remplacé par la vraie condition
   * (`conditionne` : « la discussion s'ouvre dès qu'une demande est acceptée ») ;
   * **R56.3 le remplace par un GESTE**, parce que D338 a décidé et que #753 l'a
   * livré. *Nommer ce que le produit n'a pas décidé est juste ; continuer à le
   * nommer après la décision est un second mensonge.*
   *
   * Et l'état porte `membreId` : le geste a besoin de savoir à QUI écrire, et
   * l'écran ne doit pas avoir à le retrouver — *un état qui oblige son lecteur à
   * recomposer son argument n'est pas un état, c'est un drapeau.*
   */
  it("connecté sans fil de deal → on OUVRE un fil direct, et l'état dit à qui", () => {
    expect(etatDuBoutonDeDiscussion(true, [], "m1")).toEqual({ quoi: "ouvrirDirect", membreId: "m1" });
  });

  /**
   * ⚠️ **ET LE CHARGEMENT A CESSÉ D'ÊTRE LE MÊME CAS.** Avant R56.3, une liste
   * absente et une liste vide menaient au même écran inerte : les confondre ne
   * coûtait rien. **Elles mènent désormais à deux destinations différentes** —
   * le fil du deal, ou un fil direct tout neuf. Cliquer pendant le chargement
   * ouvrirait un fil direct avec quelqu'un dont on a déjà le fil de deal.
   *
   * *« Je ne sais pas encore » n'est pas « il n'y en a pas »* — le piège du
   * `null` payé six fois par ce dépôt, ici devenu un état à part entière.
   */
  it("pendant le chargement → on ATTEND, on ne promet aucune destination", () => {
    expect(etatDuBoutonDeDiscussion(true, undefined, "m1")).toEqual({ quoi: "chargement" });
    expect(etatDuBoutonDeDiscussion(true, null, "m1")).toEqual({ quoi: "chargement" });
  });

  it("…et un membre sans identifiant attend aussi, plutôt que d'offrir un geste qui échouerait", () => {
    expect(etatDuBoutonDeDiscussion(true, [], "")).toEqual({ quoi: "chargement" });
    expect(etatDuBoutonDeDiscussion(true, [], "   ")).toEqual({ quoi: "chargement" });
    expect(etatDuBoutonDeDiscussion(true, [], null)).toEqual({ quoi: "chargement" });
  });

  it("les quatre `quoi` sont les SEULS — un écran ne peut pas en inventer un cinquième", () => {
    const vus = new Set(
      [
        etatDuBoutonDeDiscussion(false, [], "m1"),
        etatDuBoutonDeDiscussion(true, undefined, "m1"),
        etatDuBoutonDeDiscussion(true, [fil("f1", "m1")], "m1"),
        etatDuBoutonDeDiscussion(true, [], "m1"),
      ].map((e) => e.quoi),
    );
    expect([...vus].sort()).toEqual(["chargement", "connexion", "ouvrir", "ouvrirDirect"]);
  });

  /**
   * ⚠️ **`conditionne` N'EXISTE PLUS, et la fiche l'épingle** : une clef i18n
   * restée dans un dictionnaire après la disparition de son état est une phrase
   * que personne n'affiche et que personne ne supprime. On vérifie l'ABSENCE
   * dans le code, puisque c'est la seule preuve possible.
   */
  it("l'état « conditionne » a bien disparu du module", () => {
    const source = readFileSync(resolve(__dirname, "fil-avec-un-membre.ts"), "utf8");
    const corps = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(corps).not.toContain("conditionne");
  });
});

/**
 * ⚠️ **CE QUE R56.4 A TROUVÉ EN MONTANT LE MÊME BOUTON SUR LE TÉLÉPHONE.**
 *
 * Le composant était partagé depuis #755 ; **sa CONDITION de montage ne l'était
 * pas.** `FollowSidebar` filtrait par `discussionProposable` (BLO-07), la carte
 * d'un trajet ne filtrait rien — le site proposait donc « Discuter avec X » sur
 * le trajet de quelqu'un que J'AI bloqué, et le masquait sur son profil.
 *
 * *Partager un composant ne partage pas la question de savoir s'il doit être là.*
 * Troisième forme du défaut de R56.1 : une copie gardée, une copie non.
 */
describe("les DEUX montages du bouton, et ce qu'ils doivent tous les deux faire", () => {
  const RACINE = resolve(__dirname, "../../..");
  const lire = (chemin: string) => readFileSync(resolve(RACINE, chemin), "utf8");

  const MONTAGES = [
    "src/components/trips/detail/ItineraryCard.tsx",
    "src/components/users/profile/FollowSidebar.tsx",
  ];

  it("les deux montages existent — un balayage qui ne balaie rien est vert pour la pire des raisons", () => {
    expect(MONTAGES.length).toBeGreaterThanOrEqual(2);
    for (const chemin of MONTAGES) expect(lire(chemin)).toContain("<BoutonDeDiscussion");
  });

  it("…et les DEUX filtrent par `discussionProposable` (BLO-07)", () => {
    // On vise l'USAGE de la règle, jamais une tournure : c'est son NOM qu'on
    // cherche, pas la forme de la condition qui l'emploie.
    for (const chemin of MONTAGES) expect(lire(chemin)).toContain("discussionProposable");
  });

  it("le composant compose le lien lui-même, puisque l'état ne le porte plus", () => {
    const source = lire("src/components/messagerie/BoutonDeDiscussion.tsx");
    expect(source).toContain("lienVersLeFil(");
    // Et jamais la route écrite à la main à côté de sa source de vérité :
    // *une source de vérité que l'on n'importe pas est un commentaire* (D110).
    const corps = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(corps).not.toContain("?conversation=");
  });
});
