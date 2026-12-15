/**
 * rib-de-stripe.spec.ts — le RIB lu chez Stripe, et ses refus (R58.1).
 * =====================================================================
 * La règle existe parce que `bankAccountLast4` était **déclaré, lu trois fois,
 * servi à deux écrans, et écrit nulle part**. Ces fiches gardent les trois refus
 * qui font sa valeur — *une règle sans refus est une projection, pas une règle.*
 */
import {
  ribAChange,
  ribDeStripe,
  type ComptesExternesStripe,
} from "./rib-de-stripe.rules";

const compte = (
  objet: string,
  last4: string | null,
  defaut = false,
): NonNullable<NonNullable<ComptesExternesStripe["data"]>[number]> => ({
  object: objet,
  last4,
  default_for_currency: defaut,
});

describe("ribDeStripe — les quatre chiffres, ou rien", () => {
  it("lit le last4 d'un compte bancaire", () => {
    expect(ribDeStripe({ data: [compte("bank_account", "4242")] })).toBe("4242");
  });

  /**
   * ① **Une CARTE n'est pas un RIB.** `external_accounts` mélange les deux
   * espèces, et afficher le last4 d'une carte sous « Ton compte bancaire »
   * serait un mensonge poli.
   */
  it("refuse une carte, même seule et même valide", () => {
    expect(ribDeStripe({ data: [compte("card", "4242")] })).toBeNull();
  });

  it("…et ne se laisse pas distraire par une carte posée en premier", () => {
    expect(
      ribDeStripe({ data: [compte("card", "1111"), compte("bank_account", "2222")] }),
    ).toBe("2222");
  });

  /** Celui que Stripe DÉSIGNE l'emporte sur l'ordre du tableau. */
  it("prend le compte désigné par Stripe quand il y en a plusieurs", () => {
    expect(
      ribDeStripe({
        data: [compte("bank_account", "1111"), compte("bank_account", "9999", true)],
      }),
    ).toBe("9999");
  });

  it("…et à défaut de désignation, le premier de la bonne espèce", () => {
    expect(
      ribDeStripe({ data: [compte("bank_account", "1111"), compte("bank_account", "9999")] }),
    ).toBe("1111");
  });

  /**
   * ② **Un last4 qui n'est pas quatre chiffres n'est pas un last4.** Stripe peut
   * rendre `null`, et un champ renommé rendrait n'importe quoi.
   */
  it.each([
    ["null", null],
    ["trop court", "42"],
    ["trop long", "42424"],
    ["pas des chiffres", "42x2"],
    ["vide", ""],
  ])("refuse un last4 %s", (_cas, valeur) => {
    expect(ribDeStripe({ data: [compte("bank_account", valeur)] })).toBeNull();
  });

  it("tolère les espaces autour, parce qu'ils ne changent pas le nombre", () => {
    expect(ribDeStripe({ data: [compte("bank_account", " 4242 ")] })).toBe("4242");
  });

  /** *Une absence de compte n'est pas un compte en panne* (R43.1 / D333). */
  it.each([
    ["une réponse absente", undefined],
    ["une réponse nulle", null],
    ["un `data` absent", {}],
    ["un `data` nul", { data: null }],
    ["un `data` vide", { data: [] }],
    ["un `data` qui n'est pas un tableau", { data: "4242" } as unknown as ComptesExternesStripe],
    ["une entrée nulle", { data: [null] }],
    ["un objet inconnu", { data: [compte("mystere", "4242")] }],
  ])("rend null sur %s", (_cas, entree) => {
    expect(ribDeStripe(entree as ComptesExternesStripe | null | undefined)).toBeNull();
  });
});

describe("ribAChange — un changement, jamais une première fois ni un oubli", () => {
  it("voit un vrai changement", () => {
    expect(ribAChange("4242", "9999")).toBe(true);
  });

  it("ne voit rien quand c'est le même", () => {
    expect(ribAChange("4242", "4242")).toBe(false);
  });

  /**
   * ③ **Les deux faux changements, et c'est le cœur de cette fonction.**
   * Passer de « rien » à un premier RIB est une **première saisie** ; perdre la
   * lecture du last4 est un **oubli**. *« Je ne sais plus » n'est pas « ça a
   * changé »* — le piège du `null` payé six fois par ce dépôt.
   */
  it.each([
    ["aucun RIB enregistré", null, "4242"],
    ["un enregistré illisible", "abcd", "4242"],
    ["un enregistré absent", undefined, "4242"],
  ])("ne crie pas au changement sur %s", (_cas, avant, apres) => {
    expect(ribAChange(avant, apres)).toBe(false);
  });

  it("ne crie pas au changement quand on ne lit plus rien", () => {
    expect(ribAChange("4242", null)).toBe(false);
  });
});

describe("les deux règles ensemble, sur la forme que Stripe renvoie", () => {
  /** Le cas nominal complet : un compte Express avec son RIB vérifié. */
  it("un compte avec RIB rend son last4, et aucun changement la deuxième fois", () => {
    const reponse: ComptesExternesStripe = {
      data: [compte("bank_account", "4242", true), compte("card", "1111")],
    };
    const premier = ribDeStripe(reponse);
    expect(premier).toBe("4242");
    expect(ribAChange(null, premier)).toBe(false); // première saisie
    expect(ribAChange(premier, ribDeStripe(reponse))).toBe(false); // relecture
    expect(ribAChange(premier, "9999")).toBe(true); // vrai changement
  });
});
