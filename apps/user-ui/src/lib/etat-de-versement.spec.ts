/**
 * etat-de-versement.spec.ts — la règle, éprouvée du côté du SITE (D168 lot 1b)
 * =============================================================================
 * Le module est dupliqué octet pour octet avec le téléphone, et une fiche du
 * téléphone le vérifie. **Cette fiche-ci existe quand même, et pour la raison
 * que le CLAUDE.md de ce dépôt énonce mot pour mot** : une comparaison octet
 * pour octet garde l'ÉGALITÉ de deux fichiers, jamais le COMPORTEMENT d'une
 * règle — *une règle fausse des deux côtés reste verte.* C'est ce qui a coûté
 * cinq lots avant A224.
 *
 * Elle éprouve donc la règle depuis le harnais du site, sur la copie du site,
 * sans rien emprunter au téléphone.
 */
import {
  APPARENCE_INCONNUE,
  GESTES_DE_VERSEMENT,
  STATUTS_DE_VERSEMENT,
  TONS_DE_VERSEMENT,
  apparenceDeVersement,
  cleDeLEtat,
  estUnStatutDeVersement,
  nombreDExigences,
} from "./etat-de-versement";

describe("les cinq états, et seulement eux", () => {
  it("la liste est celle du serveur, sans doublon", () => {
    expect([...STATUTS_DE_VERSEMENT]).toEqual([
      "NON_CONFIGURE",
      "INCOMPLET",
      "ACTION_REQUISE",
      "VERIFICATION_EN_COURS",
      "ACTIF",
    ]);
    expect(new Set(STATUTS_DE_VERSEMENT).size).toBe(STATUTS_DE_VERSEMENT.length);
  });

  it("chacun reçoit un ton et un geste pris dans les listes déclarées", () => {
    for (const statut of STATUTS_DE_VERSEMENT) {
      const a = apparenceDeVersement(statut);
      expect(TONS_DE_VERSEMENT).toContain(a.ton);
      expect(GESTES_DE_VERSEMENT).toContain(a.geste);
    }
  });

  it("les trois états qui PRESSENT offrent trois gestes DIFFÉRENTS", () => {
    /**
     * C'est l'arbitrage central du module : `INCOMPLET` veut dire *tu n'as
     * jamais fini* (on reprend), `ACTION_REQUISE` *Stripe réclame une pièce
     * précise* (on corrige), `NON_CONFIGURE` *rien n'existe encore* (on crée).
     * Un libellé unique pour les trois ferait relire tout le formulaire à
     * quelqu'un à qui il ne manque qu'une pièce d'identité.
     */
    expect(apparenceDeVersement("NON_CONFIGURE").geste).toBe("configurer");
    expect(apparenceDeVersement("INCOMPLET").geste).toBe("reprendre");
    expect(apparenceDeVersement("ACTION_REQUISE").geste).toBe("corriger");
  });

  it("les deux états où il n’y a RIEN à faire n’offrent AUCUN geste", () => {
    // Un bouton sur un compte en vérification ferait recommencer un parcours
    // déjà terminé. *Une carte sans bouton est une réponse ; un bouton qui ne
    // mène nulle part n'en est pas une* (A205).
    expect(apparenceDeVersement("VERIFICATION_EN_COURS").geste).toBe("aucun");
    expect(apparenceDeVersement("ACTIF").geste).toBe("aucun");
  });

  it("aucun des cinq n’est peint en `alerte`", () => {
    // Le ton rouge reste libre pour le `REFUSE` nommé en dette. Un compte non
    // configuré est un compte qui n'a pas commencé, pas un compte rejeté.
    for (const statut of STATUTS_DE_VERSEMENT) {
      expect(apparenceDeVersement(statut).ton).not.toBe("alerte");
    }
  });
});

describe("un état que ce front ne connaît pas", () => {
  it("ne propose jamais de geste — surtout pas « configurer »", () => {
    /**
     * **La fiche qui compte.** Le serveur servira un sixième état ; les
     * navigateurs en cache et les applications installées ne le connaîtront pas.
     * Retomber sur `configurer` enverrait dans un formulaire d'inscription
     * quelqu'un dont le compte vient d'être REFUSÉ. *Quand on ne sait pas, on ne
     * propose pas* — D83 appliqué à un geste et non à une phrase.
     */
    for (const inconnu of ["REFUSE", "SUSPENDU", "", "actif", null, undefined, 0, false, {}, []]) {
      expect(apparenceDeVersement(inconnu)).toEqual(APPARENCE_INCONNUE);
    }
  });

  it("reçoit une clé i18n réelle, jamais une chaîne vide", () => {
    // Une clé vide ferait rendre `versements.etats..titre` par next-intl, soit
    // le CHEMIN de la clé à l'écran : le défaut mesuré en recette (ANO-WEB-02).
    expect(cleDeLEtat("REFUSE")).toBe("inconnu");
    expect(cleDeLEtat(undefined)).toBe("inconnu");
    expect(cleDeLEtat("")).toBe("inconnu");
    expect(cleDeLEtat("inconnu")).toBe("inconnu");
  });

  it("n’est pas reconnu par une différence de casse ou d’espaces", () => {
    expect(estUnStatutDeVersement("ACTIF")).toBe(true);
    for (const presque of ["actif", "Actif", " ACTIF", "ACTIF ", "ACTIF\n"]) {
      expect(estUnStatutDeVersement(presque)).toBe(false);
    }
  });
});

describe("le nombre d’exigences, qui est tout ce que l’écran peut dire", () => {
  it("ne compte pas deux fois la même exigence", () => {
    // Stripe répète volontiers la même entrée dans `past_due` ET
    // `currently_due` : annoncer « 2 informations à fournir » pour une seule
    // pièce manquante ferait chercher une deuxième chose qui n'existe pas.
    expect(
      nombreDExigences({
        dusEnRetard: ["external_account"],
        dusMaintenant: ["external_account", "individual.verification.document"],
        erreurs: ["external_account"],
      })
    ).toBe(2);
  });

  it("tient un objet vide, des listes absentes et des chaînes blanches", () => {
    expect(nombreDExigences({})).toBe(0);
    expect(nombreDExigences({ dusMaintenant: undefined })).toBe(0);
    expect(nombreDExigences({ erreurs: ["", " ", "\t"] })).toBe(0);
  });

  it("rend zéro pour un compte qui réclame sans rien lister", () => {
    // `disabled_reason` sans `currently_due` : l'état PRESSE, la liste est vide,
    // et l'écran doit alors dire sa phrase générique plutôt que « 0 ».
    expect(nombreDExigences({ dusMaintenant: [], dusEnRetard: [], erreurs: [] })).toBe(0);
  });
});
