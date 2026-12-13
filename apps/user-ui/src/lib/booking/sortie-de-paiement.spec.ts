/**
 * sortie-de-paiement.spec.ts — on ne revient pas sur un paiement déjà fait (R41.7)
 * =================================================================================
 * **Pourquoi un BALAYAGE et non un test de composant.** La règle porte sur un
 * geste de navigation (`router.replace` plutôt que `router.push`) et sur l'état
 * d'un bouton : rien de cela n'est une fonction pure, et le harnais du site est
 * `testEnvironment: node` sans rendu (frontière A224/A223). *Quand une règle
 * vit dans un écran, soit on la sort, soit on la LIT dans la source* — ici elle
 * ne peut pas sortir (c'est l'appel du routeur lui-même), donc on la lit.
 *
 * ── CE QUE LA DEMANDE EXIGE, MOT POUR MOT ───────────────────────────────────
 * « Après le paiement, la pile de navigation doit être remplacée (impossible de
 * revenir sur le tunnel de paiement par le bouton retour, le geste de balayage
 * ou l'historique du navigateur). Un retour mène à la réservation ou à
 * l'accueil. »
 *
 * ── ET LA PROTECTION CONTRE LE DOUBLE PAIEMENT EXISTE DÉJÀ, AILLEURS ────────
 * Trois gardes, et il est important de ne pas les confondre :
 *   ① le serveur refuse de rattacher deux fois la même empreinte
 *      (`PAYMENT_ALREADY_USED`, DANS la transaction de `createBooking`) — c'est
 *      la seule qui empêche vraiment une double réservation ;
 *   ② `submit` porte sa propre sortie précoce (`if (isSubmitting || !intent)`) ;
 *   ③ le bouton est grisé pendant l'envoi.
 * *Un double-clic n'a jamais pu doubler l'argent* : ce lot ne corrige pas un
 * débit, il corrige un écran qui réclamait un paiement déjà fait — ce qui, sur
 * de l'argent, est une inquiétude fabriquée.
 *
 * ── CE QUE CE FICHIER NE PRÉTEND PAS ────────────────────────────────────────
 * Il lit du TEXTE. Il prouve que l'appel écrit est `replace` ; il ne prouve pas
 * que le navigateur se comporte comme attendu — cela se joue au cahier
 * (`web-rsv`, geste du bouton Précédent). *Une fiche de source dit ce que le
 * code DEMANDE, jamais ce que la plateforme FAIT.*
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const RACINE = resolve(__dirname, "../../../../..");
const lire = (relatif: string): string => readFileSync(resolve(RACINE, relatif), "utf8");

const CHECKOUT = "apps/user-ui/src/components/booking/useBookingCheckout.ts";
const BUREAU = "apps/user-ui/src/components/booking/BookingWizard.tsx";
const TELEPHONE_WEB = "apps/user-ui/src/components/booking/BookingMobile.tsx";
/** Le jumeau natif, lu au FICHIER et jamais importé : un import franchirait la frontière de projet (D93). */
const NATIF = "apps/mobile/src/app/booking/payment/index.tsx";
const SERVEUR = "apps/deal-service/src/services/deal-request.service.ts";

/** Ôte les commentaires : un `router.push` CITÉ dans une explication n'est pas un appel. */
function sansCommentaires(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/\/\/[^\n]*/g, "");
}

/**
 * Le corps d'une fonction, depuis sa déclaration jusqu'à la fin de son `useCallback`.
 *
 * ⚠️ **`slice(indexOf(a), indexOf(b))` sans décalage de départ rend une chaîne
 * VIDE qui passe tous les `not.toContain`** (D98). D'où l'assertion de
 * non-vacuité, et elle n'est pas décorative : elle est la seule chose qui
 * distingue « la règle est tenue » de « je n'ai rien regardé ».
 */
function corpsDe(source: string, declaration: string): string {
  const debut = source.indexOf(declaration);
  if (debut === -1) return "";
  const fin = source.indexOf("  );", debut);
  return fin === -1 ? "" : source.slice(debut, fin);
}

describe("R41.7 — après le paiement, le tunnel est REMPLACÉ, jamais empilé", () => {
  it("① le site quitte le tunnel par `replace` et ne l'empile pas", () => {
    const source = sansCommentaires(lire(CHECKOUT));
    const corps = corpsDe(source, "const finishWithBooking = useCallback(");

    // Le plancher du balayage : sans lui, un renommage de `finishWithBooking`
    // rendrait cette fiche verte en ne lisant plus rien.
    expect(corps.length).toBeGreaterThan(80);
    expect(corps).toContain("router.replace(");
    expect(corps).not.toContain("router.push(");
  });

  it("② et aucun autre chemin du tunnel ne pousse la confirmation dans l'historique", () => {
    // On vise l'USAGE (« aller sur /bookings/<id> »), jamais une orthographe :
    // c'est le défaut payé cinq fois ce mois-ci dans ce dépôt.
    const source = sansCommentaires(lire(CHECKOUT));
    const pousses = [...source.matchAll(/router\.push\(([^)]*)\)/g)].map((m) => m[1]);
    expect(pousses).toEqual([]);
  });

  it("③ les DEUX mises en page du site grisent le bouton de la même façon", () => {
    // *Deux lignes voisines qui diffèrent sont soit une décision, soit un bug*
    // (A224 lot 4). D82 7A avait écrit `isResuming` sur le bureau seul — donc
    // pas sur la mise en page où les moyens à REDIRECTION servent le plus.
    const regle = /const isSubmitting = ([^;]+);/;
    const bureau = regle.exec(sansCommentaires(lire(BUREAU)))?.[1]?.trim();
    const telephone = regle.exec(sansCommentaires(lire(TELEPHONE_WEB)))?.[1]?.trim();

    expect(bureau).toBeTruthy();
    expect(telephone).toBe(bureau);
    expect(bureau).toContain("isResuming");
  });

  it("④ le téléphone natif démonte sa pile ET remplace — c'est lui le précédent", () => {
    // *On ne choisit pas un comportement, on reprend celui qui était déjà jugé
    // acceptable là où quelqu'un l'avait regardé.* Épinglé pour que le natif ne
    // régresse pas vers le défaut que le site vient de quitter.
    const natif = sansCommentaires(lire(NATIF));
    expect(natif).toContain("router.dismissAll()");
    expect(natif).toMatch(/router\.replace\(/);
  });

  it("⑤ et la garde qui empêche VRAIMENT la double réservation est côté serveur, dans la transaction", () => {
    // La fiche vise la garde, pas le message : un refus métier porte un
    // `details.code` qui atteint le client (règle non négociable du dépôt).
    const serveur = sansCommentaires(lire(SERVEUR));
    const transaction = serveur.slice(serveur.indexOf("prisma.$transaction"));
    expect(transaction.length).toBeGreaterThan(200);

    const garde = transaction.indexOf("PAYMENT_ALREADY_USED");
    const reservation = transaction.indexOf("capacityReservationWhere");
    expect(garde).toBeGreaterThan(-1);
    expect(reservation).toBeGreaterThan(-1);
    // **D'abord la présence, ENSUITE l'ordre** — `indexOf` rend `-1`, et
    // `-1 < n` est vrai : sans les deux assertions ci-dessus, un identifiant
    // absent aurait passé pour « placé avant » (D281 ①).
    expect(garde).toBeLessThan(reservation);
  });
});
