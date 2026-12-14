/**
 * verification-differee.spec.ts — R41.16 ② : ce que Stripe demandera PLUS TARD.
 * =============================================================================
 * Mesuré le 13/12/2026 : `statut-de-versement.rules.ts` lisait `currently_due`,
 * `past_due` et `pending_verification` — **jamais `eventually_due`**.
 *
 * > *Le code lisait ce qui BLOQUE, jamais ce qui ATTEND.*
 *
 * Il ne pouvait donc pas dire « tu peux être payé, un justificatif te sera
 * demandé plus tard », alors que **Stripe le lui répondait déjà**. C'est le
 * mécanisme de la vérification **différée** — celui qui rend l'enrôlement
 * d'Airbnb et de BlaBlaCar si léger : *l'hôte n'échappe pas au KYC, il le
 * rencontre quand il a déjà gagné de l'argent.*
 */
import {
  justificatifsAVenir,
  statutDeVersement,
  type SignauxDeVersement,
} from "./statut-de-versement.rules";

const signaux = (over: Partial<SignauxDeVersement> = {}): SignauxDeVersement => ({
  compteExiste: true,
  detailsSoumis: true,
  encaissementsActifs: true,
  versementsActifs: true,
  dusMaintenant: [],
  dusEnRetard: [],
  enVerification: [],
  dusPlusTard: [],
  erreurs: [],
  motifDeDesactivation: null,
  ...over,
});

describe("justificatifsAVenir", () => {
  it("rien à venir quand Stripe ne demande rien", () => {
    expect(justificatifsAVenir(signaux())).toEqual([]);
  });

  it("rend ce qui est annoncé pour plus tard", () => {
    expect(justificatifsAVenir(signaux({ dusPlusTard: ["individual.id_number"] }))).toEqual([
      "individual.id_number",
    ]);
  });

  /**
   * **LE CŒUR DU CORRECTIF.** Chez Stripe, `eventually_due` est un **sur-ensemble**
   * de `currently_due` : la liste brute annoncerait comme « à venir » ce qui est
   * **déjà réclamé**. *Une liste qui en contient une autre n'est pas une liste de
   * plus : c'est un sur-ensemble, et l'afficher telle quelle dit deux fois la
   * même chose.*
   */
  it("soustrait ce qui est DÉJÀ réclamé maintenant", () => {
    const r = justificatifsAVenir(
      signaux({
        dusMaintenant: ["individual.verification.document"],
        dusPlusTard: ["individual.verification.document", "individual.id_number"],
      })
    );
    expect(r).toEqual(["individual.id_number"]);
  });

  it("soustrait aussi ce qui est en RETARD", () => {
    const r = justificatifsAVenir(
      signaux({
        dusEnRetard: ["company.tax_id"],
        dusPlusTard: ["company.tax_id", "individual.id_number"],
      })
    );
    expect(r).toEqual(["individual.id_number"]);
  });

  it("rien à venir quand tout est déjà réclamé", () => {
    const r = justificatifsAVenir(
      signaux({ dusMaintenant: ["a", "b"], dusPlusTard: ["a", "b"] })
    );
    expect(r).toEqual([]);
  });

  it("l'ordre annoncé par Stripe est préservé", () => {
    const r = justificatifsAVenir(signaux({ dusPlusTard: ["c", "a", "b"] }));
    expect(r).toEqual(["c", "a", "b"]);
  });
});

describe("un justificatif à venir ne BLOQUE rien", () => {
  /**
   * C'est la propriété la plus importante du lot, et le défaut inverse de celui
   * que D168 a corrigé : *mélanger un justificatif à venir aux exigences
   * actuelles transformerait une information en alarme.*
   */
  it("un compte actif qui a un justificatif à venir reste ACTIF", () => {
    expect(statutDeVersement(signaux({ dusPlusTard: ["individual.id_number"] }))).toBe("ACTIF");
  });

  it("et cela vaut pour TOUS les états : dusPlusTard ne change jamais le statut", () => {
    const cas: Array<Partial<SignauxDeVersement>> = [
      {},
      { compteExiste: false },
      { detailsSoumis: false },
      { dusMaintenant: ["x"] },
      { dusEnRetard: ["x"] },
      { enVerification: ["x"] },
      { erreurs: ["x"] },
      { motifDeDesactivation: "rejected.fraud" },
      { motifDeDesactivation: "requirements.pending_verification" },
    ];
    for (const cas_ of cas) {
      const sans = statutDeVersement(signaux(cas_));
      const avec = statutDeVersement(signaux({ ...cas_, dusPlusTard: ["individual.id_number", "x"] }));
      expect(avec).toBe(sans);
    }
    expect(cas).toHaveLength(9);
  });

  /** La règle doit rester PURE : aucune lecture, aucun appel. */
  it("la règle ne touche pas à Stripe ni à la base", () => {
    const src = require("node:fs").readFileSync(
      require("node:path").join(__dirname, "statut-de-versement.rules.ts"),
      "utf8"
    ) as string;
    expect(src).not.toMatch(/^\s*import\s/m);
  });
});
