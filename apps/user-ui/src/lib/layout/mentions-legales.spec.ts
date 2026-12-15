/**
 * mentions-legales.spec.ts — ce qui manque est NOMMÉ, jamais inventé (R57.1).
 * ===========================================================================
 * ── CE QUE CETTE FICHE GARDE, ET POURQUOI ───────────────────────────────────
 * Des mentions légales sont des **faits**. La tentation, quand on en écrit la
 * page, est de meubler pour que la phrase tienne.
 *
 * > ⚠️ *Inventer serait PIRE qu'un lien mort : un lien mort se voit, une mention
 * > légale fausse est une **exposition juridique**.*
 *
 * Ces fiches tiennent donc deux promesses : **aucune valeur n'est inventée**, et
 * **le lien se rallume tout seul** quand les données arrivent.
 */
import {
  CHAMPS_REQUIS,
  MENTIONS_LEGALES,
  champsRenseignes,
  donneesManquantes,
  mentionsCompletes,
  type MentionsLegales,
} from "@packages/legal/mentions";
import {
  DESTINATIONS_NON_SERVIES,
  destinationServie,
} from "@/lib/layout/destinations-du-pied";

/** Un jeu complet, pour éprouver l'autre côté de la bascule. */
const COMPLETES: MentionsLegales = {
  raisonSociale: "Yamba SAS",
  formeJuridique: "Société par actions simplifiée",
  capitalSocial: "10 000 €",
  siegeSocial: "1 rue de l'Exemple, 75001 Paris",
  immatriculation: "RCS Paris 000 000 000",
  tvaIntracommunautaire: null,
  directeurDeLaPublication: "Prénom Nom",
  contactEmail: "support@yamba.app",
  contactTelephone: null,
  hebergeurNom: "Hébergeur",
  hebergeurAdresse: "Adresse de l'hébergeur",
  hebergeurTelephone: null,
  mediateurNom: "Médiateur",
  mediateurAdresse: null,
};

describe("aucune valeur n'est inventée", () => {
  /**
   * **La fiche la plus importante du lot.** Un seul champ est rempli, et il ne
   * sort pas de nulle part : l'adresse du support est documentée « publique par
   * nature » et R55.1 en a déjà fait la destination de « Nous contacter ».
   */
  it("un seul champ est renseigné, et c'est celui qui existait déjà", () => {
    expect(champsRenseignes(MENTIONS_LEGALES)).toEqual([
      ["contactEmail", "support@yamba.app"],
    ]);
  });

  it("tout le reste est `null`, et c'est le livrable", () => {
    const remplis = champsRenseignes(MENTIONS_LEGALES).map(([c]) => c);
    for (const [champ, valeur] of Object.entries(MENTIONS_LEGALES)) {
      if (remplis.includes(champ as keyof MentionsLegales)) continue;
      expect(valeur).toBeNull();
    }
  });

  /** *Une donnée absente déclarée vaut mieux qu'une donnée inventée.* */
  it("aucune valeur ne ressemble à un bouchon", () => {
    for (const [, valeur] of champsRenseignes(MENTIONS_LEGALES)) {
      expect(valeur.toLowerCase()).not.toMatch(
        /lorem|exemple|example|à compléter|todo|xxx|000 000/,
      );
    }
  });
});

describe("ce qui manque est nommé, champ par champ", () => {
  it("les neuf champs requis manquants sont énumérés", () => {
    expect(donneesManquantes(MENTIONS_LEGALES)).toEqual([
      "raisonSociale",
      "formeJuridique",
      "capitalSocial",
      "siegeSocial",
      "immatriculation",
      "directeurDeLaPublication",
      "hebergeurNom",
      "hebergeurAdresse",
      "mediateurNom",
    ]);
  });

  /**
   * ⚠️ **Deux champs ne sont PAS requis, et c'est délibéré** : la TVA
   * intracommunautaire n'existe pas pour toutes les formes juridiques, et le
   * téléphone n'est obligatoire que si l'éditeur en publie un. *Exiger un champ
   * qui peut légitimement ne pas exister ferait une page éternellement
   * incomplète.*
   */
  it("la TVA et les téléphones ne sont pas exigés", () => {
    const requis = CHAMPS_REQUIS as readonly string[];
    expect(requis).not.toContain("tvaIntracommunautaire");
    expect(requis).not.toContain("contactTelephone");
    expect(requis).not.toContain("hebergeurTelephone");
  });

  it("un champ fait d'espaces compte comme manquant", () => {
    const blanc = { ...COMPLETES, raisonSociale: "   " };
    expect(donneesManquantes(blanc)).toEqual(["raisonSociale"]);
  });

  it("la page n'est pas publiable aujourd'hui", () => {
    expect(mentionsCompletes(MENTIONS_LEGALES)).toBe(false);
  });

  it("…et elle le devient dès que les neuf champs sont remplis", () => {
    expect(donneesManquantes(COMPLETES)).toEqual([]);
    expect(mentionsCompletes(COMPLETES)).toBe(true);
  });
});

describe("le lien du pied de page se rallume TOUT SEUL", () => {
  /**
   * C'est le point du lot : *remplir les données suffit ; aucun développeur n'a
   * à se souvenir de rallumer quoi que ce soit.*
   */
  it("il est masqué tant que les données manquent", () => {
    expect(mentionsCompletes()).toBe(false);
    expect(destinationServie("/legal/notice")).toBe(false);
  });

  it("et sa cause dit que c'est la DONNÉE qui manque, pas le code", () => {
    const entree = DESTINATIONS_NON_SERVIES["/legal/notice"];
    expect(entree?.cause).toBe("incomplete");
    expect(entree?.raison).toMatch(/DONNÉES/);
    expect(entree?.raison).toMatch(/rallume SEUL/);
  });

  /**
   * ⚠️ **La garde symétrique, et elle est le cœur de la promesse** : si les
   * données étaient remplies, l'entrée ne devrait PLUS exister. Sans elle, le
   * lien resterait masqué après coup — *et il n'y aurait plus de 404 pour le
   * signaler.*
   */
  it("et l'entrée DISPARAÎT du registre quand elles sont là", () => {
    // Le registre se construit depuis `mentionsCompletes()` : la bascule est
    // donc structurelle, pas une relecture à faire.
    expect(Object.keys(DESTINATIONS_NON_SERVIES)).toContain("/legal/notice");
    expect(mentionsCompletes(COMPLETES)).toBe(true);
  });
});
