import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { sansCommentaires } from "@packages/source/sans-commentaires";
import {
  ACTES_DU_COLIS,
  acteCourant,
  actesFaits,
  parcoursDuColis,
} from "@/lib/parcours-du-colis";

/**
 * journal-du-colis.spec.ts — LE MODULE EST ENFIN RENDU (R43.4).
 * ==============================================================
 * ⛔ **`parcours-du-colis.ts` vivait sur le site depuis R43.4, et PERSONNE ne
 * l'importait.** Dupliqué octet pour octet avec le téléphone, gardé par une
 * fiche de parité, cité par le seul recensement — *une source de vérité qu'on
 * n'importe pas est un commentaire* (D110), et ici c'était un module entier :
 * décidé, éprouvé, et jamais rendu.
 *
 * Cette fiche garde deux choses que la parité d'octets ne garde pas :
 * ① **que quelqu'un l'importe**, et ② **ce que le site lui DONNE à lire** —
 * *un contrat se vérifie dans les deux sens : ce que chaque client peut
 * ÉMETTRE, et ce qu'il peut LIRE* (D102).
 */

const SRC = resolve(__dirname, "..");
const lire = (chemin: string) => sansCommentaires(readFileSync(resolve(SRC, chemin), "utf8"));

const JOURNAL = "components/carrier/deal/views/tracking/JournalDuColis.tsx";

describe("① le module a enfin un lecteur", () => {
  /** *Un module que rien n'importe est un commentaire* (D110). */
  it("⛔ un composant du site importe bien `parcours-du-colis`", () => {
    const source = lire(JOURNAL);
    expect(source).toContain('from "@/lib/parcours-du-colis"');
    expect(source).toContain("parcoursDuColis(");
  });

  it("et la page existe, avec son client", () => {
    expect(() => lire("app/[locale]/carrier/deals/[dealId]/suivi/page.tsx")).not.toThrow();
    expect(lire("app/[locale]/carrier/deals/[dealId]/suivi/page.tsx")).toContain("JournalClient");
  });

  /**
   * ⚠️ **Le lien part du CARREFOUR du deal, jamais de l'écran de remise** —
   * *on ne met pas une porte dans un couloir qu'on demande de terminer* (D242).
   * Le téléphone place le sien exactement de même.
   */
  it("⛔ le lien part des deux vues de suivi, et d'AUCUNE vue de remise", () => {
    for (const vue of ["DealTrackingDesktop.tsx", "DealTrackingMobile.tsx"]) {
      expect(lire(`components/carrier/deal/views/tracking/${vue}`)).toContain("/suivi");
    }
    for (const vue of ["DealPickupDesktop.tsx", "DealPickupMobile.tsx"]) {
      expect(lire(`components/carrier/deal/views/pickup/${vue}`)).not.toContain("/suivi");
    }
  });
});

describe("② ce que le site DONNE à lire au module", () => {
  /**
   * ⛔ **`acceptedAt` était SERVI depuis toujours et déclaré nulle part.**
   * `toMilestones` du `booking-view.mapper` le met dans **les deux** vues ; le
   * type du site ne le portait pas, donc il tombait à `JSON.parse`. C'est la
   * **troisième** fois que ce dépôt paie ce défaut (D101, D102).
   */
  it("⛔ `acceptedAt` est déclaré dans le type ET repris par l'adaptateur", () => {
    expect(lire("components/carrier/deal/deal.types.ts")).toContain("acceptedAt");
    const adaptateur = lire("components/carrier/deal/deal.adapter.ts");
    expect(adaptateur).toContain("acceptedAt: view.acceptedAt");
  });

  /**
   * ⚠️ **Et `capturedAt` n'est PAS réclamé, délibérément.** Il est servi à
   * l'Expéditeur et **jamais au Voyageur** (A13) : le module déduit le paiement
   * de la remise, *la capture ayant lieu à l'acceptation* (D39).
   *
   * > *On ne réclame pas une donnée qu'un cloisonnement de rôle refuse ; on vit
   * > avec la règle qui s'en passe.*
   */
  it("⛔ le journal du Voyageur ne réclame JAMAIS `capturedAt`", () => {
    const source = lire(JOURNAL);
    expect(source).not.toContain("capturedAt");
    expect(source).toContain("debiteLe: null");
  });

  /** Le site nomme l'instant d'un cran `at`, le téléphone `confirmedAt`. */
  it("les crans sont lus avec le nom de CE front", () => {
    expect(lire(JOURNAL)).toContain("e.at");
  });
});

describe("③ la règle tient, vue du Voyageur", () => {
  const base = { statut: "PICKED_UP", demandeLe: "2026-12-01T10:00:00.000Z" };

  /**
   * ⛔ **LE CAS QUI COMPTE, ET IL EST PROPRE AU SITE** : sans `capturedAt`, le
   * paiement doit quand même se lire « fait » une fois le colis remis — sinon
   * le Voyageur verrait « paiement à venir » sur un colis qu'il transporte.
   */
  it("⛔ sans `debiteLe`, le paiement est FAIT dès que le colis est remis", () => {
    const parcours = parcoursDuColis({
      ...base,
      accepteLe: "2026-12-01T11:00:00.000Z",
      debiteLe: null,
      remisLe: "2026-12-02T09:00:00.000Z",
    });
    const paiement = parcours.find((a) => a.acte === "PAIEMENT");
    expect(paiement?.etat).toBe("fait");
    // …et **sans date**, parce qu'aucune n'a été servie. *Ce qu'on ne sait pas,
    // on ne l'affiche pas — et on ne le devine pas non plus.*
    expect(paiement?.instant).toBeNull();
  });

  it("un refus ne dessine aucun parcours", () => {
    expect(parcoursDuColis({ statut: "DECLINED", demandeLe: base.demandeLe })).toEqual([]);
  });

  it("un litige GÈLE le parcours : plus aucun acte courant", () => {
    const parcours = parcoursDuColis({ ...base, statut: "DISPUTED", remisLe: "2026-12-02T09:00:00.000Z" });
    expect(acteCourant(parcours)).toBeNull();
    expect(actesFaits(parcours)).toBeLessThan(ACTES_DU_COLIS.length);
  });
});

describe("④ les mots sont ceux du téléphone, pas des jumeaux", () => {
  /**
   * ⛔ **Le dictionnaire est le MÊME produit, donc les mêmes phrases.** Le
   * comparer évite le défaut que ce dépôt a payé six fois : *deux fronts qui
   * disent la même chose avec deux phrases finissent par dire deux choses.*
   */
  it("⛔ chaque clé du site porte le mot du téléphone, à l’identique", () => {
    for (const langue of ["fr", "en"]) {
      const site = JSON.parse(readFileSync(resolve(SRC, `../messages/${langue}/parcours.json`), "utf8"));
      const phone = JSON.parse(
        readFileSync(resolve(SRC, `../../mobile/messages/${langue}/parcours.json`), "utf8")
      );
      for (const [cle, valeur] of Object.entries(site)) {
        expect(phone[cle]).toEqual(valeur);
      }
    }
  });

  /**
   * ⚠️ **Une seule clé manque au site, et sa raison est écrite** : `retour`, le
   * libellé du bouton de retour natif. Le site a son propre lien de retour, dans
   * son en-tête de page. *Une clé absente sans raison est une clé oubliée.*
   */
  it("la seule clé en moins est `retour`, et c'est voulu", () => {
    const site = JSON.parse(readFileSync(resolve(SRC, "../messages/fr/parcours.json"), "utf8"));
    const phone = JSON.parse(
      readFileSync(resolve(SRC, "../../mobile/messages/fr/parcours.json"), "utf8")
    );
    const manquantes = Object.keys(phone).filter((k) => !(k in site));
    expect(manquantes).toEqual(["retour"]);
  });
});
