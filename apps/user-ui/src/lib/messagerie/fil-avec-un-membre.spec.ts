/**
 * fil-avec-un-membre.spec.ts — le bouton de discussion ne ment plus (R56.1).
 * ===========================================================================
 * Les trois états sont **exclusifs et couvrent tout** : c'est ce qui rend l'écran
 * incapable d'inventer un quatrième cas — et c'est précisément ce qu'il faisait,
 * en affichant « Bientôt disponible » dans les trois.
 */
import {
  etatDuBoutonDeDiscussion,
  filAvecUnMembre,
  lienVersLeFil,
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

describe("les trois états du bouton, exclusifs et exhaustifs", () => {
  it("visiteur anonyme → la porte d'identité, jamais un refus", () => {
    expect(etatDuBoutonDeDiscussion(false, [fil("f1", "m1")], "m1")).toEqual({ quoi: "connexion" });
  });

  it("connecté avec un fil → on y va", () => {
    expect(etatDuBoutonDeDiscussion(true, [fil("f1", "m1")], "m1")).toEqual({
      quoi: "ouvrir",
      lien: "/dashboard/messages?conversation=f1",
    });
  });

  /**
   * **Le cas qui portait le mensonge.** Il ne dit plus « bientôt » : il dit la
   * vraie condition. *Une indisponibilité qu'on explique se comprend ; une
   * indisponibilité qu'on date faussement se reproche.*
   */
  it("connecté sans fil → la vraie condition, et surtout pas « bientôt »", () => {
    expect(etatDuBoutonDeDiscussion(true, [], "m1")).toEqual({ quoi: "conditionne" });
  });

  it("…et pendant le chargement aussi, plutôt qu'une promesse", () => {
    expect(etatDuBoutonDeDiscussion(true, undefined, "m1")).toEqual({ quoi: "conditionne" });
  });

  it("les trois `quoi` sont les SEULS — un écran ne peut pas en inventer un quatrième", () => {
    const vus = new Set(
      [
        etatDuBoutonDeDiscussion(false, [], "m1"),
        etatDuBoutonDeDiscussion(true, [fil("f1", "m1")], "m1"),
        etatDuBoutonDeDiscussion(true, [], "m1"),
      ].map((e) => e.quoi),
    );
    expect([...vus].sort()).toEqual(["conditionne", "connexion", "ouvrir"]);
  });
});
