/**
 * familles-affichees.spec.ts — R41.2 : le repli des familles acceptées.
 * =====================================================================
 * Le bloc « Qu'est-ce que tu envoies ? » affichait **toutes** les familles
 * acceptées. Au-delà de trois, la liste demande un effort de lecture avant la
 * première décision : on en montre trois et on replie le reste **en annonçant
 * combien** — *un repli qui ne dit pas ce qu'il cache se lit comme une fin de
 * liste.*
 */
import { FAMILLES_VISIBLES_AVANT_REPLI, partagerLesFamilles } from "./familles-affichees";

const liste = (n: number) => Array.from({ length: n }, (_, i) => `F${i + 1}`);

describe("partagerLesFamilles", () => {
  it("ne replie rien tant que la liste tient", () => {
    for (const n of [0, 1, 2, 3]) {
      expect(partagerLesFamilles(liste(n))).toEqual({ visibles: liste(n), repliees: [] });
    }
  });

  /**
   * **LE CAS QUI JUSTIFIE LE SEUIL +1.** « Voir la 1 autre famille » coûte un
   * geste pour gagner une ligne : un repli pour une seule famille cachée est un
   * repli qui dessert. Quatre familles s'affichent donc en entier.
   */
  it("quatre familles s'affichent en ENTIER : on ne replie jamais pour une seule", () => {
    expect(partagerLesFamilles(liste(4))).toEqual({ visibles: liste(4), repliees: [] });
  });

  it("à cinq, trois restent visibles et deux se replient", () => {
    const { visibles, repliees } = partagerLesFamilles(liste(5));
    expect(visibles).toEqual(["F1", "F2", "F3"]);
    expect(repliees).toEqual(["F4", "F5"]);
  });

  /** L'ORDRE est celui de la liste reçue : il porte une intention (le contrat
   *  `PARCEL_FAMILIES`), et le repli ne doit pas le réarranger. */
  it("l'ordre reçu est préservé des deux côtés de la coupe", () => {
    const { visibles, repliees } = partagerLesFamilles(liste(7));
    expect([...visibles, ...repliees]).toEqual(liste(7));
  });

  /** Aucune famille ne doit disparaître ni apparaître deux fois. */
  it("la coupe ne perd ni ne duplique aucune famille", () => {
    for (const n of [0, 1, 3, 4, 5, 9, 20]) {
      const { visibles, repliees } = partagerLesFamilles(liste(n));
      expect(visibles.length + repliees.length).toBe(n);
      expect(new Set([...visibles, ...repliees]).size).toBe(n);
    }
  });

  /** Une entrée aberrante ne doit pas faire tomber un écran de réservation. */
  it("une valeur qui n'est pas une liste rend deux listes vides", () => {
    expect(partagerLesFamilles(undefined as never)).toEqual({ visibles: [], repliees: [] });
    expect(partagerLesFamilles(null as never)).toEqual({ visibles: [], repliees: [] });
  });

  /** La fonction ne doit pas muter ce qu'on lui donne. */
  it("elle ne modifie pas la liste reçue", () => {
    const source = liste(6);
    const copie = [...source];
    partagerLesFamilles(source);
    expect(source).toEqual(copie);
  });

  it("le seuil est celui que la demande fixe", () => {
    expect(FAMILLES_VISIBLES_AVANT_REPLI).toBe(3);
  });
});
