/**
 * aucun-appel-sans-cle.spec.ts — R41.13 ⑥ : la garde qui empêche le trou de revenir.
 * ==================================================================================
 * **Tout appel SORTANT qui écrit chez le fournisseur de paiement porte une clé
 * d'idempotence — ou figure ici avec sa raison.**
 *
 * Ce balayage existe parce que la leçon ne tient pas toute seule : *ce qui
 * prévient la répétition est la structure, pas la mémoire.* Les clés posées ce
 * soir (`capture`, `cancel`) auraient pu l'être sans lui ; c'est la **prochaine**
 * écriture, celle que personne n'aura relue, qu'il protège.
 *
 * ── CE QUI EST UNE ÉCRITURE, ET CE QUI N'EN EST PAS ────────────────────────
 * Une clé d'idempotence ne concerne QUE les écritures : `retrieve` et `list` ne
 * changent rien, et leur en donner une n'aurait aucun sens. Le balayage ne vise
 * donc que les appels qui CRÉENT ou MODIFIENT chez le fournisseur.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const SOURCE = readFileSync(
  resolve(__dirname, "../../../../packages/libs/payments/src/index.ts"),
  "utf8"
);
const sansCommentaires = SOURCE.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

/** Les appels sortants qui ÉCRIVENT chez Stripe, et la méthode qui les porte. */
const ECRITURES = [
  { appel: "paymentIntents.create", methode: "authorize" },
  { appel: "paymentIntents.capture", methode: "capture" },
  { appel: "paymentIntents.cancel", methode: "cancel" },
  { appel: "refunds.create", methode: "refund" },
  { appel: "transfers.create", methode: "transfer" },
] as const;

/**
 * **L'EXCEPTION, ET ELLE EST MESURÉE — pas une commodité.**
 *
 * Le backlog prescrivait une clé sur `authorize`. Vérifié avant d'écrire :
 * **ce serait pire que le défaut qu'elle soigne.**
 *
 * Le défaut : un double `POST /deals/payment-intents` crée deux empreintes, dont
 * le cron d'orphelines (D82) nettoie la seconde — l'Expéditeur voit deux
 * blocages sur son relevé le temps que ça passe. **Gênant, pas dangereux.**
 *
 * Ce qu'une clé introduirait : *un rejeu idempotent rend la RÉPONSE D'ORIGINE*
 * (c'est sa définition, et A165 l'écrit : « le même geste rejoué rend le MÊME
 * remboursement »). Si l'empreinte a été annulée entre-temps — par le cron, ou
 * par l'abandon du tunnel —, le rejeu renvoie le `clientSecret` d'une empreinte
 * **morte**, et le paiement échoue. La clé Stripe vivant **24 h** (le commentaire
 * d'A164 le dit : « la clé d'idempotence ne protège que 24 h »), l'Expéditeur
 * serait bloqué jusqu'à une journée pour le même colis.
 *
 * *Échanger deux blocages passagers contre un paiement impossible n'est pas une
 * correction.* Le vrai remède est celui d'A164 : **DEMANDER au fournisseur** si
 * une empreinte vivante existe déjà, au lieu de s'en remettre à une clé. C'est un
 * lot à part, inscrit au backlog.
 */
const EXCEPTIONS: Record<string, string> = {
  authorize:
    "Un rejeu idempotent rend la réponse d'origine : si l'empreinte a été annulée entre-temps " +
    "(cron d'orphelines D82, abandon du tunnel), le client reçoit le clientSecret d'une empreinte morte " +
    "et le paiement échoue — pendant les 24 h de vie de la clé. Le remède est le relevé côté fournisseur (A164), " +
    "pas une clé. Lot séparé.",
};

describe("R41.13 ⑥ — aucun appel sortant d'écriture sans clé d'idempotence", () => {
  it("le balayage a bien lu la source du fournisseur", () => {
    expect(SOURCE.length).toBeGreaterThan(5000);
    expect(sansCommentaires).toContain("class StripePaymentProvider");
  });

  /** Un balayage qui ne balaie rien est vert pour la pire des raisons. */
  it("il connaît les cinq écritures, et elles existent toutes dans la source", () => {
    expect(ECRITURES).toHaveLength(5);
    for (const { appel } of ECRITURES) {
      expect(sansCommentaires).toContain(appel);
    }
  });

  it.each(ECRITURES.filter((e) => !EXCEPTIONS[e.methode]).map((e) => [e.methode, e.appel]))(
    "%s transmet une clé venue de son APPELANT",
    (_methode, appel) => {
      /**
       * **On vise la PROPRIÉTÉ, pas une forme de signature.** Le premier jet
       * exigeait `methode(… idempotencyKey …)` et rougissait sur `transfer`,
       * qui porte sa clé **dans son input** (`TransferInput.idempotencyKey`) et
       * la transmet parfaitement. *Une fiche qui impose une orthographe de
       * signature mesure le style, pas le comportement* — sixième fois ce
       * mois-ci dans ce dépôt.
       *
       * Ce qui compte : la clé passée à Stripe vient d'un PARAMÈTRE
       * (`input.` ou `options?.`), jamais d'une valeur fabriquée sur place.
       */
      const pos = sansCommentaires.indexOf(appel);
      expect(pos).toBeGreaterThan(-1);
      /**
       * **On découpe sur une FRONTIÈRE, jamais sur un nombre d'octets.** Le
       * premier jet prenait `slice(pos, pos + 400)` et rougissait sur
       * `transfer`, dont la clé arrive au-delà de 400 caractères — *une fenêtre
       * arbitraire mesure la longueur du code, pas sa correction.* On prend donc
       * jusqu'à la méthode suivante, qui contient forcément tout l'appel.
       */
      const suivante = sansCommentaires.indexOf("\n  async ", pos);
      const bloc = sansCommentaires.slice(pos, suivante > pos ? suivante : sansCommentaires.length);
      expect(bloc.length).toBeGreaterThan(50);
      expect(bloc).toMatch(/(input|options\??)\.idempotencyKey/);
    }
  );

  /** *Une exception sans raison est une omission déguisée* (A224 lot 5). */
  it("toute exception porte une raison d'au moins cent caractères", () => {
    for (const [methode, raison] of Object.entries(EXCEPTIONS)) {
      expect(raison.length).toBeGreaterThan(100);
      expect(ECRITURES.map((e) => e.methode)).toContain(methode);
    }
  });

  /** Et une exception qui survit à son objet devient un mensonge silencieux. */
  it("aucune exception ne nomme une méthode disparue", () => {
    for (const methode of Object.keys(EXCEPTIONS)) {
      expect(sansCommentaires).toMatch(new RegExp(`${methode}\\(`));
    }
  });

  /**
   * Les clés doivent être STABLES, jamais tirées au hasard : c'est le défaut
   * exact corrigé par R41.13 ② dans les notifications. Le balayage interdit donc
   * tout aléatoire dans la construction d'une clé.
   */
  it("aucune clé n'est construite à partir d'un aléa ou d'une horloge", () => {
    for (const fichier of [
      "../services/deal-lifecycle.service.ts",
      "../services/deal-request.service.ts",
      "../services/orphan-holds.service.ts",
      "../services/deal-settlement.service.ts",
    ]) {
      const src = readFileSync(resolve(__dirname, fichier), "utf8")
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "");
      const cles = [...src.matchAll(/idempotencyKey:\s*([^,\n}]+)/g)].map((m) => m[1]);
      for (const cle of cles) {
        expect(cle).not.toMatch(/randomBytes|randomUUID|Date\.now|Math\.random|new Date/);
      }
    }
  });
});
