/**
 * notification-sans-doublon.spec.ts — R41.13 : une redélivrance Stripe ne
 * prévient pas deux fois.
 * =========================================================================
 * **Le contrat de Stripe est « AU MOINS une fois »** : le même événement peut
 * arriver deux fois, et il arrive alors avec **le même `event.id`**. Toute
 * action à effet visible déclenchée par un webhook doit donc porter une clé de
 * déduplication **déterministe**.
 *
 * ── LE DÉFAUT MESURÉ, ET IL ÉTAIT STRUCTUREL ───────────────────────────────
 * `notifyCarrierPayoutFailed` dédupliquait par `upsert` sur `eventId_userId`
 * avec un `randomBytes(12)` tiré **à chaque appel** — et tiré **deux fois**,
 * une fois dans le `where` et une fois dans le `create`. La ligne cherchée et
 * la ligne écrite ne portaient même pas la même clé.
 *
 * *Une clé aléatoire n'est pas une clé faible : c'est l'absence de clé, avec
 * l'apparence d'une clé.* Et la forme `upsert` rendait le défaut invisible à la
 * lecture — le mot « upsert » DIT « idempotent ».
 *
 * ── CE QUE CES FICHES GARDENT ──────────────────────────────────────────────
 * ① la clé est déterministe et dérive de l'identifiant d'événement Stripe ;
 * ② la clé n'est plus tirée au hasard, nulle part dans le fichier ;
 * ③ c'est le VERROU qui commande l'e-mail, et non l'inverse.
 *
 * Le ③ est le point le moins évident : un `upsert` ne dit pas s'il a créé ou
 * retrouvé, donc la notification cessait de doubler pendant que **l'e-mail
 * partait quand même deux fois**. *Une déduplication qui ne commande pas
 * l'effet ne déduplique que sa propre trace.*
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";

const SOURCE = readFileSync(join(__dirname, "ops-notify.service.ts"), "utf8");

/** Les commentaires EXPLIQUENT le défaut : ils citent donc `randomBytes`. */
const sansCommentaires = SOURCE.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

describe("R41.13 — la clé de déduplication des notifications d'exploitation", () => {
  it("la fiche a bien lu la source", () => {
    expect(SOURCE.length).toBeGreaterThan(2000);
    expect(sansCommentaires).toContain("notifyCarrierPayoutFailed");
  });

  it("plus aucun identifiant aléatoire ne sert de clé", () => {
    expect(sansCommentaires).not.toMatch(/randomBytes/);
    expect(sansCommentaires).not.toMatch(/syntheticEventId/);
  });

  /**
   * La clé juste était DÉJÀ dans la signature de la fonction. *Avant de
   * fabriquer une clé, regarde ce qu'on t'a passé.*
   */
  it("la clé dérive de l'identifiant d'événement Stripe, reçu en paramètre", () => {
    expect(sansCommentaires).toMatch(/payout-failed:\$\{stripeEventId\}/);
    expect(sansCommentaires).toMatch(/cleDeNotification\(stripeEventId\)/);
  });

  /**
   * Le voisin de trois fonctions faisait déjà juste, avec sa raison écrite.
   * On garde les DEUX clés déterministes ensemble : si l'une repassait à
   * l'aléatoire, la fiche le dirait.
   */
  it("l'autre notification garde sa clé déterministe", () => {
    expect(sansCommentaires).toMatch(/reversal-written-off:\$\{booking\.id\}/);
  });

  it("le verrou est un create dont le refus d'unicité vaut « déjà prévenu »", () => {
    expect(sansCommentaires).toMatch(/prisma\.notification\.create\(/);
    expect(sansCommentaires).toMatch(/estUnDoublon\(err\)/);
    expect(sansCommentaires).toMatch(/"P2002"/);
  });

  /**
   * **L'ORDRE EST LA RÈGLE.** Le verrou doit être posé AVANT l'envoi, sinon il
   * ne protège rien. Un essai de sortie ne le dirait pas : il faudrait deux
   * appels concurrents et une vraie base. On lit donc la source, comme les
   * fiches de parité lisent l'autre front (D93).
   */
  it("le verrou est posé AVANT l'e-mail, dans la fonction concernée", () => {
    const debut = sansCommentaires.indexOf("export async function notifyCarrierPayoutFailed");
    expect(debut).toBeGreaterThan(-1);
    const suite = sansCommentaires.indexOf("export async function", debut + 10);
    const corps = sansCommentaires.slice(debut, suite > debut ? suite : sansCommentaires.length);

    const posVerrou = corps.indexOf("prisma.notification.create(");
    const posEmail = corps.indexOf("sendTransactionalEmail(");
    expect(posVerrou).toBeGreaterThan(-1);
    expect(posEmail).toBeGreaterThan(-1);
    expect(posVerrou).toBeLessThan(posEmail);
  });

  /**
   * `upsert` ne dit pas s'il a créé : le réintroduire ici rendrait l'e-mail
   * non protégé tout en ayant l'air idempotent. La fiche interdit donc la
   * forme dans CETTE fonction — pas dans le fichier, où le voisin s'en sert
   * légitimement (sa décision est un clic d'admin, pas une redélivrance).
   */
  it("la fonction n'utilise plus upsert, dont le résultat ne dit rien", () => {
    const debut = sansCommentaires.indexOf("export async function notifyCarrierPayoutFailed");
    const suite = sansCommentaires.indexOf("export async function", debut + 10);
    const corps = sansCommentaires.slice(debut, suite > debut ? suite : sansCommentaires.length);
    expect(corps).not.toMatch(/notification\.upsert/);
  });
});
