/**
 * lecture-orientee-du-blocage.spec.ts — ce qu'un écran a le DROIT de savoir (D245)
 * =================================================================================
 * D244 avait deux lectures, toutes deux BIDIRECTIONNELLES, et c'était juste :
 * elles servent à REFUSER, et le refus doit être identique des deux côtés
 * (BLO-02, doctrine SIG-04 — « la cible n'apprend jamais qui l'a signalée »).
 *
 * D245 en ajoute une troisième, ORIENTÉE, et la distinction est tout le sujet :
 * elle sert à **AFFICHER**. *Une lecture qui refuse et une lecture qui affiche
 * n'ont pas le même droit de savoir, et c'est pour cela qu'elles ont deux
 * fonctions.*
 *
 * Ce que ces fiches refusent, concrètement : qu'un DTO public se mette un jour
 * à servir « cette personne t'a bloqué », en passant par la lecture
 * bidirectionnelle qui est juste à côté dans le même paquet et dont le nom ne
 * dit pas qu'elle en sait trop.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { ouPourLaPaire, ouPourLeBlocagePose, ouPourLeMembre } from "@packages/libs/blocage";
import { blocagePose, type BlocageDb } from "@packages/libs/blocage/load";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const CONTROLEUR = readFileSync(join(__dirname, "../controllers/trip.controller.ts"), "utf8");
/** Le code SEUL : les commentaires de ce lot CITENT le sens interdit pour l'expliquer. */
const CODE_SEUL = sansCommentaires(CONTROLEUR);

/** Une base en mémoire : la lecture est pure, elle n'a besoin d'aucun Mongo. */
function baseAvec(lignes: Array<{ blockerUserId: string; blockedUserId: string }>): BlocageDb {
  return {
    userBlock: {
      findMany: async (args: Record<string, unknown>) => {
        const where = args.where as Record<string, unknown>;
        return lignes.filter((l) => {
          // On n'interprète QUE la forme orientée : si un jour la fonction
          // passait un `OR`, ce faux ne saurait pas y répondre et la fiche
          // rougirait — ce qui est exactement ce qu'on veut.
          if (typeof where.blockerUserId !== "string" || typeof where.blockedUserId !== "string") {
            throw new Error("la lecture d'affichage a cessé d'être orientée");
          }
          return l.blockerUserId === where.blockerUserId && l.blockedUserId === where.blockedUserId;
        }) as unknown as Record<string, unknown>[];
      },
    },
  };
}

describe("la lecture d'affichage est ORIENTÉE, et elle l'est vraiment", () => {
  it("elle voit le blocage que J'AI posé", async () => {
    const db = baseAvec([{ blockerUserId: "moi", blockedUserId: "lui" }]);
    expect(await blocagePose(db, "moi", "lui")).toBe(true);
  });

  it("**et elle ne voit PAS celui qu'on a posé sur moi** — c'est la règle, pas un hasard", async () => {
    /**
     * La fiche la plus importante du lot côté serveur. Si cette lecture
     * devenait bidirectionnelle, la page publique d'un membre révélerait à un
     * visiteur qu'il a été bloqué : *dire à quelqu'un qu'il a été bloqué
     * transforme une mise à distance en motif de représailles.*
     */
    const db = baseAvec([{ blockerUserId: "lui", blockedUserId: "moi" }]);
    expect(await blocagePose(db, "moi", "lui")).toBe(false);
  });

  it("un visiteur, un identifiant vide ou deux identifiants égaux rendent false SANS toucher la base", async () => {
    // Le faux ci-dessus jette si on l'interroge : une lecture inutile se verrait.
    const db: BlocageDb = {
      userBlock: {
        findMany: async () => {
          throw new Error("la base ne doit pas être lue");
        },
      },
    };
    expect(await blocagePose(db, null, "lui")).toBe(false);
    expect(await blocagePose(db, undefined, "lui")).toBe(false);
    expect(await blocagePose(db, "moi", "")).toBe(false);
    expect(await blocagePose(db, "moi", "moi")).toBe(false);
  });

  it("et son `where` n'a AUCUN `OR` — deux formes qui se ressemblent finiraient confondues", () => {
    const oriente = ouPourLeBlocagePose("a", "b");
    expect(oriente).toEqual({ blockerUserId: "a", blockedUserId: "b" });
    expect("OR" in oriente).toBe(false);
    // Les deux voisines, elles, en ont un — et c'est leur raison d'être.
    expect("OR" in ouPourLaPaire("a", "b")).toBe(true);
    expect("OR" in ouPourLeMembre("a")).toBe(true);
  });
});

describe("le DTO public d'un trajet n'utilise QUE la lecture orientée", () => {
  it("il appelle `blocagePose`", () => {
    expect(CODE_SEUL).toContain("blocagePose(");
  });

  it("et jamais une lecture bidirectionnelle — elle en sait trop pour un affichage", () => {
    /**
     * *Un paquet qui expose trois lectures dont deux en savent trop range le
     * piège à portée de main* : la garde ne peut donc pas être le nom de la
     * fonction, elle doit être une fiche.
     */
    expect(CODE_SEUL).not.toContain("affaireBloquee(");
    expect(CODE_SEUL).not.toContain("membresEcartesPour(");
  });

  it("le champ servi s'appelle `blockedByMe`, et aucun champ ne nomme le sens inverse", () => {
    expect(CODE_SEUL).toContain("blockedByMe");
    expect(/\b(blockedMe|hasBlockedMe|blockedByThem)\b/.test(CODE_SEUL)).toBe(false);
  });

  it("et la garde se garde : le contrôleur a bien été lu", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(CODE_SEUL.length).toBeGreaterThan(5_000);
    expect(CODE_SEUL).toContain("getPublicTrip");
  });
});
