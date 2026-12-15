/**
 * fil-direct.rules.spec.ts — les trois verrous d'abus, joués sans base (D338, R56.2)
 * ==================================================================================
 * **Pourquoi ces fiches existent, et ce qu'elles valent.** Les verrous de D338 1E
 * sont la règle du lot : un plafond, une unicité, un blocage bidirectionnel.
 * Aucun des trois ne se vérifie à l'œil — *un garde-fou qui ne se déclenche
 * jamais quand tout va bien ne se vérifie que par une fiche* (D234).
 *
 * Elles épinglent des PROPRIÉTÉS, pas des valeurs du jour : le plafond vient
 * d'un paramètre de plateforme et changera ; ce qui ne doit pas changer, c'est
 * qu'une valeur abîmée ne le DÉSARME pas, et qu'un fil retrouvé ne le consomme pas.
 */
import {
  DIRECT_THREADS_PER_DAY,
  DIRECT_THREAD_WINDOW_HOURS,
  contrepartieDuFil,
  cotePourLeLecteur,
  debutDeLaFenetre,
  paireTriee,
  peutEcrire,
  verdictDOuverture,
  type EtatDOuverture,
} from "./fil-direct.rules";

const A = "64b0000000000000000000a1";
const B = "64b0000000000000000000b1";
const C = "64b0000000000000000000c1";
const T0 = new Date("2026-12-15T12:00:00.000Z");

/** Un état d'ouverture NOMINAL : chaque fiche ne change que ce qu'elle éprouve. */
const nominal = (patch: Partial<EtatDOuverture> = {}): EtatDOuverture => ({
  moi: A,
  cible: B,
  cibleJoignable: true,
  bloque: false,
  filExistant: false,
  ouvertsDansLaFenetre: 0,
  ...patch,
});

describe("paireTriee — l'unicité par paire est STRUCTURELLE, pas gardée par une relecture", () => {
  it("rend le même couple quel que soit l'ordre d'arrivée", () => {
    expect(paireTriee(A, B)).toEqual(paireTriee(B, A));
  });

  it("place toujours le plus petit identifiant en A", () => {
    expect(paireTriee(B, A)).toEqual({ participantAId: A, participantBId: B });
    expect(paireTriee(A, B)).toEqual({ participantAId: A, participantBId: B });
  });

  /**
   * ⚠️ LA FICHE QUI DIT POURQUOI LE TRI EXISTE, et elle est écrite À L'ENVERS
   * EXPRÈS : elle compare la clé composite du tri à celle qu'on obtiendrait
   * SANS trier. Sans le tri, `@@unique` laisserait passer (A,B) ET (B,A) — deux
   * documents valides, deux fils pour les mêmes personnes.
   *
   * *Une fiche qui compare une fonction à elle-même est verte par construction* :
   * le contre-exemple naïf doit donc figurer dans la fiche, sinon elle ne
   * mesure rien.
   */
  it("produit UNE seule clé composite là où le non-tri en produirait deux", () => {
    const cle = (p: { participantAId: string; participantBId: string }) => `${p.participantAId}|${p.participantBId}`;
    const sansTri = (un: string, deux: string) => ({ participantAId: un, participantBId: deux });

    expect(new Set([cle(paireTriee(A, B)), cle(paireTriee(B, A))]).size).toBe(1);
    expect(new Set([cle(sansTri(A, B)), cle(sansTri(B, A))]).size).toBe(2);
  });

  it("est stable sur plus de deux membres : chaque paire a sa clé", () => {
    const cles = new Set([paireTriee(A, B), paireTriee(B, C), paireTriee(A, C)].map((p) => JSON.stringify(p)));
    expect(cles.size).toBe(3);
  });

  /**
   * Le tri est LEXICOGRAPHIQUE et non `localeCompare` : l'ordre de ce dernier
   * dépend de l'environnement, donc deux instances du service pourraient trier
   * différemment et créer deux fils. Épinglé sur des chaînes où les deux
   * diffèrent (`localeCompare` ignore la casse et les accents par défaut).
   */
  it("ne dépend d'aucune locale : les majuscules passent avant les minuscules", () => {
    expect(paireTriee("Z", "a")).toEqual({ participantAId: "Z", participantBId: "a" });
  });
});

describe("cotePourLeLecteur / contrepartieDuFil — un tiers n'a AUCUN côté", () => {
  const fil = paireTriee(A, B);

  it("rend A ou B selon le lecteur", () => {
    expect(cotePourLeLecteur(fil, A)).toBe("A");
    expect(cotePourLeLecteur(fil, B)).toBe("B");
  });

  /**
   * `null` doit rester DISTINCT de « A ». Un tiers qui recevrait « A » écrirait
   * dans le marqueur de lecture de quelqu'un d'autre — et le service ne pourrait
   * plus répondre 403.
   */
  it("rend null pour un tiers, et null n'est pas A", () => {
    expect(cotePourLeLecteur(fil, C)).toBeNull();
    expect(cotePourLeLecteur(fil, "")).toBeNull();
  });

  it("rend l'AUTRE membre, et rien pour un tiers", () => {
    expect(contrepartieDuFil(fil, A)).toBe(B);
    expect(contrepartieDuFil(fil, B)).toBe(A);
    expect(contrepartieDuFil(fil, C)).toBeNull();
  });
});

describe("debutDeLaFenetre — 24 h GLISSANTES, et une valeur abîmée ne désarme pas le verrou", () => {
  it("recule de la fenêtre de référence", () => {
    expect(debutDeLaFenetre(T0).toISOString()).toBe("2026-12-14T12:00:00.000Z");
    expect(DIRECT_THREAD_WINDOW_HOURS).toBe(24);
  });

  /**
   * ⚠️ LA FICHE LA PLUS UTILE DU MODULE. Une fenêtre de zéro heure ne compterait
   * AUCUN fil : le plafond serait franchi par tout le monde sans qu'aucune
   * erreur n'apparaisse. *Un garde-fou qui se désarme sur une valeur abîmée est
   * pire qu'absent* — on éprouve donc les quatre formes d'abîmé.
   */
  it.each([
    ["zéro", 0],
    ["négatif", -5],
    ["NaN", Number.NaN],
    ["infini", Number.POSITIVE_INFINITY],
  ])("retombe sur 24 h quand la durée est %s", (_cas, heures) => {
    expect(debutDeLaFenetre(T0, heures as number).toISOString()).toBe("2026-12-14T12:00:00.000Z");
  });

  it("honore une fenêtre explicite valide", () => {
    expect(debutDeLaFenetre(T0, 1).toISOString()).toBe("2026-12-15T11:00:00.000Z");
  });
});

describe("verdictDOuverture — les trois verrous de D338 1E, et leur ORDRE", () => {
  it("laisse passer le cas nominal", () => {
    expect(verdictDOuverture(nominal())).toEqual({ ouvert: true });
  });

  it("refuse d'écrire à soi-même, et ne confond pas ce refus avec un identifiant vide", () => {
    expect(verdictDOuverture(nominal({ cible: A }))).toEqual({ ouvert: false, code: "SELF_TARGET" });
    expect(verdictDOuverture(nominal({ cible: "" }))).toEqual({ ouvert: false, code: "INVALID_TARGET" });
    expect(verdictDOuverture(nominal({ moi: "" }))).toEqual({ ouvert: false, code: "INVALID_TARGET" });
  });

  /**
   * ⚠️ VERROU ① — le blocage mord dans les DEUX sens avec le MÊME code. La fiche
   * ne peut pas distinguer les deux sens, et c'est exactement ce qu'elle prouve :
   * la règle reçoit un booléen, donc le service ne PEUT pas servir deux refus
   * différents. *Une différence de réponse est elle-même une information*
   * (SIG-04).
   */
  it("refuse un bloqué avec un code NEUTRE", () => {
    expect(verdictDOuverture(nominal({ bloque: true }))).toEqual({ ouvert: false, code: "BLOCKED" });
  });

  /**
   * ⚠️ ET LE BLOCAGE PASSE AVANT LA CIBLE INTROUVABLE. Répondre
   * `TARGET_NOT_FOUND` à un bloqué, et `BLOCKED` à un autre, apprendrait par
   * comparaison qu'un blocage existe. L'ordre est donc une mesure de sécurité.
   */
  it("répond BLOCKED plutôt que TARGET_NOT_FOUND quand les deux sont vrais", () => {
    expect(verdictDOuverture(nominal({ bloque: true, cibleJoignable: false }))).toEqual({ ouvert: false, code: "BLOCKED" });
  });

  it("refuse une cible effacée, suspendue ou inexistante", () => {
    expect(verdictDOuverture(nominal({ cibleJoignable: false }))).toEqual({ ouvert: false, code: "TARGET_NOT_FOUND" });
  });

  /** VERROU ③ — le plafond. */
  it("refuse au plafond, et pas avant", () => {
    expect(verdictDOuverture(nominal({ ouvertsDansLaFenetre: 9, plafond: 10 }))).toEqual({ ouvert: true });
    expect(verdictDOuverture(nominal({ ouvertsDansLaFenetre: 10, plafond: 10 }))).toEqual({ ouvert: false, code: "DAILY_LIMIT_REACHED" });
    expect(verdictDOuverture(nominal({ ouvertsDansLaFenetre: 42, plafond: 10 }))).toEqual({ ouvert: false, code: "DAILY_LIMIT_REACHED" });
  });

  it("applique le défaut du module quand le paramètre est absent ou abîmé", () => {
    expect(verdictDOuverture(nominal({ ouvertsDansLaFenetre: DIRECT_THREADS_PER_DAY }))).toEqual({ ouvert: false, code: "DAILY_LIMIT_REACHED" });
    expect(verdictDOuverture(nominal({ ouvertsDansLaFenetre: DIRECT_THREADS_PER_DAY, plafond: Number.NaN }))).toEqual({ ouvert: false, code: "DAILY_LIMIT_REACHED" });
    expect(verdictDOuverture(nominal({ ouvertsDansLaFenetre: DIRECT_THREADS_PER_DAY, plafond: -1 }))).toEqual({ ouvert: false, code: "DAILY_LIMIT_REACHED" });
  });

  /** Un plafond à zéro FERME l'ouverture — c'est la borne basse du paramètre, pas un bug. */
  it("ferme toute ouverture à plafond zéro, sans toucher aux fils existants", () => {
    expect(verdictDOuverture(nominal({ plafond: 0 }))).toEqual({ ouvert: false, code: "DAILY_LIMIT_REACHED" });
    expect(verdictDOuverture(nominal({ plafond: 0, filExistant: true }))).toEqual({ ouvert: true });
  });

  /**
   * ⚠️ LA FICHE QUI PORTE LE RAISONNEMENT DU LOT. **Retrouver un fil n'est pas
   * en ouvrir un.** Si le plafond mordait sur un fil existant, deux membres qui
   * discutent depuis des semaines se verraient refuser l'accès à leur propre
   * conversation parce que l'un a écrit à dix inconnus ce matin-là : *un plafond
   * d'ouverture qui ferme des fils ouverts est un plafond de lecture*, et
   * personne ne l'a décidé.
   */
  it("ne plafonne JAMAIS un fil déjà ouvert, même très au-delà du plafond", () => {
    expect(verdictDOuverture(nominal({ filExistant: true, ouvertsDansLaFenetre: 1_000, plafond: 1 }))).toEqual({ ouvert: true });
  });

  /**
   * ⚠️ MAIS LE BLOCAGE, LUI, PASSE AVANT LE FIL EXISTANT. Il vaut pour la SUITE
   * (BLO-01) : le fil reste lisible, l'ouverture et l'écriture se ferment. Les
   * deux fiches précédentes prises ensemble épinglent l'ordre exact — et c'est
   * l'ordre, pas chaque règle isolée, qui porte la décision.
   */
  it("refuse un bloqué même sur un fil déjà ouvert", () => {
    expect(verdictDOuverture(nominal({ filExistant: true, bloque: true }))).toEqual({ ouvert: false, code: "BLOCKED" });
  });
});

describe("peutEcrire — « la seule condition c'est d'être connecté », bornée par le blocage", () => {
  it("laisse écrire un participant non bloqué", () => {
    expect(peutEcrire({ estParticipant: true, bloque: false })).toEqual({ ouvert: true });
  });

  it("refuse un tiers avec son propre code, jamais celui de l'auto-ciblage", () => {
    expect(peutEcrire({ estParticipant: false, bloque: false })).toEqual({ ouvert: false, code: "NOT_A_PARTY" });
  });

  it("refuse un bloqué avec le code neutre", () => {
    expect(peutEcrire({ estParticipant: true, bloque: true })).toEqual({ ouvert: false, code: "BLOCKED" });
  });

  /**
   * ⚠️ CE QUE CETTE FONCTION NE DOIT **PAS** REGARDER, et c'est tout D338 1A :
   * ni fenêtre d'écriture, ni lecture seule, ni litige — ce sont des états du
   * DEAL. La fiche le prouve par la SIGNATURE : deux booléens entrent, rien
   * d'autre ne peut influer. *Un fil sans deal n'a ni remise à coordonner, ni
   * médiation à protéger.*
   */
  it("ne lit aucun fait du DEAL — ni statut, ni fenêtre, ni litige", () => {
    // On lit le CORPS de la fonction, pas un commentaire ni un nom de fichier :
    // c'est la seule façon de prouver une ABSENCE. Et on vise des usages, jamais
    // une orthographe — chacun de ces mots désigne un fait du deal, et aucun
    // n'a de raison d'apparaître dans une règle de fil direct.
    const corps = peutEcrire.toString();
    for (const faitDuDeal of ["booking", "status", "canWrite", "acceptedAt", "DISPUTED", "writeClosesAt"]) {
      expect(corps).not.toContain(faitDuDeal);
    }
    // Et la signature ne porte QU'UN argument : rien d'autre ne peut entrer.
    expect(peutEcrire.length).toBe(1);
  });
});
