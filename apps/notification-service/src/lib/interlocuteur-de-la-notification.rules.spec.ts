import { autrePartie } from "./interlocuteur-de-la-notification.rules";

/**
 * interlocuteur-de-la-notification.rules.spec.ts — de qui parle une notification (D340).
 * ======================================================================================
 * **Cette fiche existe parce qu'un CONTRE-ESSAI a refusé de rougir.**
 *
 * La règle vivait dans le contrôleur, et sa garde vérifiait que le texte `p.authorId` FIGURAIT
 * dans le fichier. Neutraliser la branche (`if (false && …)`) laissait la chaîne en place, donc
 * la fiche **verte sur du code cassé**. *Vérifier qu'un appel est écrit ne dit pas qu'il commande
 * quoi que ce soit* (D283 ⑤) — et c'est la raison, la seule, pour laquelle la règle est sortie.
 *
 * Ce qu'elle tient :
 *   ① un fil DIRECT nomme ses participants autrement qu'un deal, et l'auteur l'emporte ;
 *   ② le lecteur n'est jamais son propre interlocuteur ;
 *   ③ une charge abîmée rend `null` — jamais une phrase absurde.
 */
const MOI = "64b0000000000000000000a1";
const AUTRE = "64b0000000000000000000b1";

describe("① un fil DIRECT : l'auteur, parce qu'il n'y a ni Expéditeur ni Voyageur", () => {
  it("rend l'auteur quand ce n'est pas moi", () => {
    expect(autrePartie({ authorId: AUTRE, recipientId: MOI, threadId: "t" }, MOI)).toBe(AUTRE);
  });

  /**
   * ⚠️ **LE CAS QUI A MOTIVÉ L'EXTRACTION.** Sans cette branche, la jointure cherchait un
   * `shipperId`/`carrierId` absent, ne trouvait personne, et la notification annonçait
   * « Nouveau message » **de quelqu'un d'inconnu** — le défaut D102, servi par le serveur et
   * jeté par sa propre projection.
   */
  it("l'auteur l'emporte sur l'absence de rôles, et non l'inverse", () => {
    // Aucun `shipperId` ni `carrierId` : un deal n'aurait rien donné.
    const charge = { authorId: AUTRE, recipientId: MOI };
    expect(autrePartie(charge, MOI)).not.toBeNull();
  });

  /**
   * *Une donnée abîmée ne doit pas produire une phrase absurde, elle doit produire une phrase
   * générique* : « Nouveau message de moi-même » serait pire qu'un nom manquant.
   */
  it("rend null quand l'auteur, c'est moi", () => {
    expect(autrePartie({ authorId: MOI, recipientId: AUTRE }, MOI)).toBeNull();
  });
});

describe("② un DEAL : chacun lit l'autre", () => {
  it("l'Expéditeur lit le Voyageur", () => {
    expect(autrePartie({ shipperId: MOI, carrierId: AUTRE }, MOI)).toBe(AUTRE);
  });

  /**
   * ⚠️ **`TypeScript (fiches de test)` A ATTRAPÉ CETTE LIGNE, ET JEST ÉTAIT VERT.**
   *
   * Elle attendait `MOI === AUTRE ? MOI : AUTRE` — un ternaire entre deux littéraux sans
   * recouvrement, donc toujours `AUTRE`. Le résultat était juste **par accident**, et seul le
   * neuvième contrôle de la CI voit les fichiers `.spec.ts` (TS2367).
   *
   * *Une fiche verte n'est pas une fiche correcte* — et une attente écrite avec une condition
   * qui ne peut pas varier est une attente qu'on n'a pas réfléchie.
   */
  it("le Voyageur lit l'Expéditeur", () => {
    expect(autrePartie({ shipperId: AUTRE, carrierId: MOI }, MOI)).toBe(AUTRE);
  });

  it("un tiers qui ne figure dans aucun des deux rôles n'a pas d'interlocuteur", () => {
    expect(autrePartie({ shipperId: AUTRE, carrierId: "64b0000000000000000000c1" }, MOI)).toBeNull();
  });
});

describe("③ une charge abîmée rend null, jamais une phrase absurde", () => {
  it.each([
    ["une charge absente", undefined],
    ["une charge nulle", null],
    ["ce qui n'est pas un objet", "shipperId"],
    ["une charge vide", {}],
    ["un auteur qui n'est pas une chaîne", { authorId: 7 }],
    ["un auteur vide", { authorId: "" }],
    ["un rôle qui n'est pas une chaîne", { shipperId: MOI, carrierId: 7 }],
  ])("rend null sur %s", (_cas, charge) => {
    expect(autrePartie(charge, MOI)).toBeNull();
  });

  it.each([
    ["un lecteur absent", undefined],
    ["un lecteur nul", null],
    ["un lecteur vide", ""],
  ])("…et sur %s, parce que « l'autre » n'a pas de sens sans « moi »", (_cas, lecteur) => {
    expect(autrePartie({ authorId: AUTRE }, lecteur)).toBeNull();
  });
});

describe("④ et la règle est PURE — sinon le harnais ne pourrait pas la jouer", () => {
  it("elle ne mute pas la charge qu'on lui passe", () => {
    const charge = { authorId: AUTRE, recipientId: MOI };
    const copie = { ...charge };
    autrePartie(charge, MOI);
    expect(charge).toEqual(copie);
  });
});
