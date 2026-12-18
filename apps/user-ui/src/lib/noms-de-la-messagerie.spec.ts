/**
 * noms-de-la-messagerie.spec.ts — le nom mis en forme À LA LECTURE (D176)
 * ========================================================================
 * **CE QUE LE RETOUR DE RECETTE DIT** : *« La convention première lettre du
 * prénom et du nom en majuscule n'est toujours pas corrigée dans Messages. »*
 *
 * D172 avait placé la règle à l'**écriture** après avoir compté 487 sites de
 * lecture — juste pour les comptes à venir, muet sur les comptes existants. La
 * messagerie affichait donc le nom tel qu'il avait été saisi, et la migration de
 * rattrapage n'avait jamais été jouée. *Un affichage qui dépend d'une migration
 * dépend de quelqu'un qui pense à la lancer.*
 *
 * Les deux couches cohabitent, et c'est l'**idempotence** de la règle qui le
 * permet : elle ne met jamais rien en minuscule, ne retire aucun caractère, et
 * l'appliquer deux fois donne le même résultat qu'une fois.
 */
import { nomMisEnForme } from "@packages/noms";

import {
  filAvecNomMisEnForme,
  listeAvecNomsMisEnForme,
  nomRevele,
} from "./noms-de-la-messagerie";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const fil = (firstName: string) => ({
  id: "c1",
  bookingId: "b1",
  counterpart: { id: "u1", firstName, avatarUrl: null },
  unreadCount: 2,
});

describe("① la mise en forme a lieu, et seulement sur le nom", () => {
  it("« enrique » devient « Enrique »", () => {
    expect(filAvecNomMisEnForme(fil("enrique")).counterpart.firstName).toBe("Enrique");
  });

  it("un prénom composé reçoit ses DEUX majuscules", () => {
    expect(filAvecNomMisEnForme(fil("jean-pierre")).counterpart.firstName).toBe("Jean-Pierre");
  });

  it("un nom déjà juste n’est JAMAIS abîmé", () => {
    /**
     * L'arbitrage central de D172 : on capitalise, on ne décapitalise jamais.
     * Un `toLowerCase()` de confort détruirait « McDonald » sans réparer
     * « jean-pierre ».
     */
    for (const nom of ["McDonald", "DiCaprio", "O’Brien", "Élodie", "LeBlanc"]) {
      expect(filAvecNomMisEnForme(fil(nom)).counterpart.firstName).toBe(nom);
    }
  });

  it("le reste de l’objet traverse INTACT", () => {
    /**
     * *Une fonction qui met en forme un nom ne touche à rien d'autre*, sans quoi
     * elle devient l'endroit où l'on ajoute des règles.
     */
    const avant = fil("enrique");
    const apres = filAvecNomMisEnForme(avant);
    expect(apres.id).toBe(avant.id);
    expect(apres.bookingId).toBe(avant.bookingId);
    expect(apres.unreadCount).toBe(avant.unreadCount);
    expect(apres.counterpart.id).toBe(avant.counterpart.id);
    expect(apres.counterpart.avatarUrl).toBeNull();
  });

  it("et rien n’est MUTÉ : la réponse d’origine est laissée telle quelle", () => {
    // La réponse d'API est aussi ce que le cache garde : muter une valeur
    // partagée se paie plus tard, ailleurs.
    const avant = fil("enrique");
    filAvecNomMisEnForme(avant);
    expect(avant.counterpart.firstName).toBe("enrique");
  });
});

describe("② la liste, et le nom servi avec un numéro", () => {
  it("chaque ligne de la liste est mise en forme", () => {
    const liste = listeAvecNomsMisEnForme([fil("loulou"), fil("evrard"), fil("McDonald")]);
    expect(liste.map((l) => l.counterpart.firstName)).toEqual([
      "Loulou",
      "Evrard",
      "McDonald",
    ]);
  });

  it("une liste vide reste une liste vide, et un tableau NEUF", () => {
    const source: ReturnType<typeof fil>[] = [];
    const liste = listeAvecNomsMisEnForme(source);
    expect(liste).toEqual([]);
    expect(liste).not.toBe(source);
  });

  it("`nomRevele` traite la forme à plat du numéro révélé", () => {
    /**
     * `POST …/phone` ne rend pas un interlocuteur mais un `firstName` à plat :
     * *deux formes différentes, deux fonctions, et aucune des deux ne devine.*
     */
    const r = nomRevele({ phoneE164: "+242060000000", firstName: "enrique", revealedAt: "x" });
    expect(r.firstName).toBe("Enrique");
    expect(r.phoneE164).toBe("+242060000000");
    expect(r.revealedAt).toBe("x");
  });
});

describe("③ les DEUX couches cohabitent sans se contredire", () => {
  it("appliquer la règle à l’écriture PUIS à la lecture ne change rien", () => {
    /**
     * C'est la propriété qui autorise la décision : la règle est idempotente.
     * Sans elle, deux couches donneraient deux résultats selon l'ordre — et
     * l'une des deux devrait partir.
     */
    for (const nom of ["enrique", "jean-pierre", "van der sar", "O’brien", "McDonald"]) {
      const uneFois = nomMisEnForme(nom);
      const deuxFois = filAvecNomMisEnForme(fil(uneFois)).counterpart.firstName;
      expect(deuxFois).toBe(uneFois);
    }
  });

  it("une particule en tête garde sa minuscule, comme à l’écriture", () => {
    // « van der Sar » et « de Sá » sont des noms de FAMILLE dont la particule
    // est en tête : la capitaliser abîmerait exactement les noms visés (D172 3B).
    expect(filAvecNomMisEnForme(fil("van der sar")).counterpart.firstName).toBe("van der Sar");
  });
});

describe("④ la couche API applique la règle à TOUS ses points d’entrée", () => {
  /**
   * Le harnais ne rend aucun composant : cette fiche LIT la couche API. Ce
   * qu'elle garde n'est pas le comportement (éprouvé au-dessus) mais
   * l'EXHAUSTIVITÉ — un point d'entrée oublié rendrait le défaut sur un seul
   * écran, c'est-à-dire la pire des formes.
   */
  const source = (): string =>
    sansCommentaires(
      require("node:fs").readFileSync(
        require("node:path").resolve(
          __dirname,
          "../components/dashboard/messages/messaging.api.ts"
        ),
        "utf8"
      )
    );

  it("les trois lectures de fil et le numéro révélé passent par la règle", () => {
    const s = source();
    // La liste.
    expect(s).toContain("listeAvecNomsMisEnForme(res.data.items)");
    // Le fil ouvert par son identifiant, et celui ouvert par le deal : un seul
    // chemin partagé, pour qu'on ne puisse pas en corriger un et oublier l'autre.
    expect(s.match(/filDeLApi\(res\.data\)/g)).toHaveLength(2);
    expect(s).toContain("nomRevele(res.data)");
  });

  it("et aucun `return res.data` nu ne subsiste sur une lecture de fil", () => {
    const s = source();
    for (const fonction of ["getConversations", "getThread", "getThreadByDeal", "revealPhone"]) {
      const debut = s.indexOf(`export async function ${fonction}`);
      expect(debut).toBeGreaterThan(0);
      const corps = s.slice(debut, s.indexOf("\n}", debut));
      expect(corps).not.toMatch(/return res\.data;/);
    }
  });
});
