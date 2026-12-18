/**
 * groupes-par-jour.spec.ts — un fil se lit par journées (D173, R56.3).
 * ====================================================================
 * **Ce que cette fiche garde n'est pas une mise en page, c'est une VÉRITÉ.**
 * `23:23` affiché seul sur un message d'avant-hier n'est pas une information
 * incomplète : c'est une information **fausse**. Le fil de deal l'avait corrigé
 * (D173) et sa règle vivait dans son composant ; la vue du fil direct, écrite le
 * même jour, a repayé le défaut exact. La règle est sortie, et cette fiche
 * existe pour qu'une troisième vue ne le repaie pas une fois de plus.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { grouperParJour } from "@/lib/messagerie/groupes-par-jour";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const m = (id: string, createdAt: string) => ({ id, createdAt });
/** Une étiquette DÉTERMINISTE : la fiche n'éprouve pas `toLocaleDateString`. */
const jour = (iso: string) => iso.slice(0, 10);

describe("grouperParJour — le regroupement, et rien d'autre", () => {
  it("rassemble les messages d'une même journée", () => {
    const g = grouperParJour(
      [m("a", "2026-12-15T08:00:00Z"), m("b", "2026-12-15T23:00:00Z")],
      (x) => x.createdAt,
      jour,
    );
    expect(g).toHaveLength(1);
    expect(g[0].jour).toBe("2026-12-15");
    expect(g[0].items.map((x) => x.id)).toEqual(["a", "b"]);
  });

  it("ouvre un groupe au changement de journée", () => {
    const g = grouperParJour(
      [m("a", "2026-12-14T23:59:00Z"), m("b", "2026-12-15T00:01:00Z"), m("c", "2026-12-15T08:00:00Z")],
      (x) => x.createdAt,
      jour,
    );
    expect(g.map((x) => x.jour)).toEqual(["2026-12-14", "2026-12-15"]);
    expect(g[1].items.map((x) => x.id)).toEqual(["b", "c"]);
  });

  /**
   * ⚠️ **LE REGROUPEMENT EST SÉQUENTIEL, PAS UN TRI PAR CLEF.** Il ne réordonne
   * rien : deux journées qui se succèdent deux fois donnent deux groupes du même
   * jour — la lecture honnête d'une liste mal ordonnée. *Un regroupement par
   * clef CACHERAIT le désordre en le recollant*, et le fil paraîtrait cohérent
   * alors que le serveur aurait servi n'importe quoi.
   */
  it("ne recolle pas deux journées séparées par une autre", () => {
    const g = grouperParJour(
      [m("a", "2026-12-15T08:00:00Z"), m("b", "2026-12-14T08:00:00Z"), m("c", "2026-12-15T09:00:00Z")],
      (x) => x.createdAt,
      jour,
    );
    expect(g.map((x) => x.jour)).toEqual(["2026-12-15", "2026-12-14", "2026-12-15"]);
  });

  /**
   * Une date illisible **ne fait pas disparaître le message** : il rejoint le
   * groupe en cours. *Un message est toujours quelque part dans le fil*, et le
   * perdre serait pire que de le mal dater.
   */
  it("garde un message dont la date est illisible", () => {
    const g = grouperParJour(
      [m("a", "2026-12-15T08:00:00Z"), m("abime", "pas-une-date"), m("b", "2026-12-15T09:00:00Z")],
      (x) => x.createdAt,
      jour,
    );
    expect(g.flatMap((x) => x.items.map((i) => i.id))).toEqual(["a", "abime", "b"]);
  });

  it("…et en premier, il ouvre un groupe sans étiquette plutôt que de disparaître", () => {
    const g = grouperParJour([m("abime", "")], (x) => x.createdAt, jour);
    expect(g).toHaveLength(1);
    expect(g[0].items.map((x) => x.id)).toEqual(["abime"]);
  });

  it("rend une liste vide pour une entrée absente — le premier rendu", () => {
    expect(grouperParJour(null, (x: { createdAt: string }) => x.createdAt, jour)).toEqual([]);
    expect(grouperParJour(undefined, (x: { createdAt: string }) => x.createdAt, jour)).toEqual([]);
    expect(grouperParJour([], (x: { createdAt: string }) => x.createdAt, jour)).toEqual([]);
  });
});

describe("les DEUX vues traversent la règle — c'est tout l'objet du déménagement", () => {
  const COMPOSANTS = resolve(__dirname, "../../components/dashboard/messages");
  const lire = (f: string) => readFileSync(resolve(COMPOSANTS, f), "utf8");

  /**
   * ⚠️ **LA FICHE QUI EMPÊCHE LA RÉCIDIVE.** D173 avait raison et vivait dans un
   * seul composant ; R56.3 a écrit le second et a réintroduit le défaut en
   * quelques heures. *Une source de vérité qu'on n'importe pas est un
   * commentaire* (D110) — on vérifie donc l'IMPORT, qui est la seule preuve
   * qu'une page traverse bien la règle.
   */
  it.each(["ConversationThread.tsx", "DirectThreadView.tsx"])("%s importe le regroupement partagé", (fichier) => {
    expect(lire(fichier)).toContain("grouperParJour");
  });

  /**
   * **Et aucune des deux ne garde sa propre copie.** Le motif visé est le
   * regroupement à la main — `out.push({ day`, la forme exacte qui vivait dans
   * `ConversationThread`. *On vise un usage, jamais une orthographe* : ce motif
   * EST l'usage, puisqu'il n'a aucune autre raison d'être écrit.
   */
  it.each(["ConversationThread.tsx", "DirectThreadView.tsx"])("%s ne regroupe plus à la main", (fichier) => {
    const fichierNu = sansCommentaires(lire(fichier));
    expect(fichierNu).not.toMatch(/out\.push\(\{\s*day/);
  });

  it("le module reste PUR — sinon le harnais ne peut pas le charger (A224)", () => {
    expect(/^\s*import\s/m.test(readFileSync(resolve(__dirname, "groupes-par-jour.ts"), "utf8"))).toBe(false);
  });
});
