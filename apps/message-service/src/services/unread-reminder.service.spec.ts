/** unread-reminder.service.spec.ts — D63 8A : la préférence « ne plus me relancer par email » et le compte effacé coupent l'envoi. */
const prismaMock = {
  conversation: { findMany: jest.fn(), updateMany: jest.fn() },
  // R61.2 — la SECONDE passe du même battement : les fils directs (D340).
  directThread: { findMany: jest.fn(), updateMany: jest.fn() },
  user: { findUnique: jest.fn() },
  booking: { findUnique: jest.fn() },
};
jest.mock("@packages/libs/prisma", () => ({ __esModule: true, default: prismaMock }));
jest.mock("@packages/libs/settings/default", () => ({ platformSettings: () => ({ get: async () => ({ "messaging.reminderDelayMinutes": 15, "messaging.reminderMinIntervalMinutes": 60 }) }) }));

import { makeUnreadReminderService } from "./unread-reminder.service";

const now = new Date("2026-09-05T12:00:00.000Z");
const min = (n: number) => new Date(now.getTime() - n * 60_000);
const conversation = { id: "c1", bookingId: "b1", shipperId: "s1", carrierId: "k1", lastMessageAt: min(20), lastMessageAuthorRole: "CARRIER", shipperLastReadAt: null, carrierLastReadAt: null, shipperRemindedAt: null, carrierRemindedAt: null };

function setup(recipient: Record<string, unknown>) {
  jest.clearAllMocks();
  prismaMock.conversation.findMany.mockResolvedValue([conversation]);
  prismaMock.conversation.updateMany.mockResolvedValue({ count: 1 });
  // Par défaut : aucun fil direct, pour que les fiches de la conversation ne
  // comptent QUE la conversation. *Un montage qui ajoute du bruit fait douter
  // du chiffre qu'on vérifie.*
  prismaMock.directThread.findMany.mockResolvedValue([]);
  prismaMock.directThread.updateMany.mockResolvedValue({ count: 1 });
  prismaMock.user.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => (where.id === "s1" ? recipient : { firstName: "Thomas" }));
  prismaMock.booking.findUnique.mockResolvedValue({ trip: { originCity: "Paris", destinationCity: "Dakar" } });
  const send = jest.fn().mockResolvedValue(undefined);
  return { send, svc: makeUnreadReminderService({ send, clock: () => now }) };
}

describe("unread-reminder.service — qui ne reçoit pas l'email", () => {
  it("destinataire qui a désactivé la relance (messagingReminderEmails=false) : verrou posé, aucun email", async () => {
    const { send, svc } = setup({ email: "s@x.com", firstName: "Pauline", preferredLocale: "fr", isDeleted: false, messagingReminderEmails: false });
    const r = await svc.runOnce(now);
    expect(send).not.toHaveBeenCalled();
    expect(prismaMock.conversation.updateMany).toHaveBeenCalledTimes(1); // le verrou évite une nouvelle tentative dans l'heure
    // ANO-CRON-04 — l'intention d'origine reste : ce n'est PAS une erreur. Mais ce n'est pas non
    // plus une relance envoyée : le battement annonçait « 1 relance(s) » pour zéro email. Les
    // trois issues sont désormais distinctes, et `skipped` dit exactement ce qui s'est passé.
    expect(r.sent).toBe(0);
    expect(r.skipped).toBe(1);
    expect(r.failed).toBe(0);
  });
  it("compte effacé (isDeleted) : aucun email, et compté comme ignoré", async () => {
    const { send, svc } = setup({ email: "erased+s1@anonymised.invalid", firstName: "Membre", preferredLocale: "fr", isDeleted: true, messagingReminderEmails: true });
    const r = await svc.runOnce(now);
    expect(send).not.toHaveBeenCalled();
    expect(r).toMatchObject({ sent: 0, skipped: 1, failed: 0 });
  });
  it("destinataire normal : un email dans sa langue, compté comme envoyé", async () => {
    const { send, svc } = setup({ email: "s@x.com", firstName: "Pauline", preferredLocale: "en", isDeleted: false, messagingReminderEmails: true });
    const r = await svc.runOnce(now);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][0]).toMatchObject({ to: "s@x.com", locale: "en" });
    expect(r).toMatchObject({ sent: 1, skipped: 0, failed: 0 });
  });
});

/**
 * R61.2 — LA SECONDE PASSE : LES FILS DIRECTS (D340 § 1D révisée).
 * ================================================================
 * Ces fiches **jouent** la relance du fil direct, elles ne la lisent pas. C'est la leçon du
 * contre-essai resté vert de #764 : *vérifier qu'un appel est écrit ne dit pas qu'il commande
 * quoi que ce soit* (D283 ⑤).
 *
 * Ce qu'elles tiennent, et surtout ce qu'elles REFUSENT :
 *   ① l'auteur ne se relance pas lui-même — **et un auteur inconnu non plus** ;
 *   ② `messagingReminderEmails` coupe l'e-mail du fil direct **comme celui du deal** : une seule
 *      préférence pour une seule famille (D340 § 1D révisée) ;
 *   ③ la lettre mène à `?direct=` et **jamais** à `?conversation=`, qui porte un `bookingId` ;
 *   ④ elle ne parle ni de trajet ni de code de livraison — *un avertissement sans objet apprend
 *      à ignorer les avertissements.*
 */
const filDirect = {
  id: "t1",
  participantAId: "s1",
  participantBId: "k1",
  lastMessageAt: min(20),
  lastMessageAuthorId: "k1",
  participantALastReadAt: null,
  participantBLastReadAt: null,
  participantARemindedAt: null,
  participantBRemindedAt: null,
};

const DESTINATAIRE = { email: "s@x.com", firstName: "Pauline", preferredLocale: "fr", isDeleted: false, messagingReminderEmails: true };

function setupDirect(destinataire: Record<string, unknown>, patch: Record<string, unknown> = {}) {
  jest.clearAllMocks();
  prismaMock.conversation.findMany.mockResolvedValue([]);
  prismaMock.conversation.updateMany.mockResolvedValue({ count: 1 });
  prismaMock.directThread.findMany.mockResolvedValue([{ ...filDirect, ...patch }]);
  prismaMock.directThread.updateMany.mockResolvedValue({ count: 1 });
  /**
   * ⚠️ **LES DEUX PARTICIPANTS ONT UNE ADRESSE, ET C'EST MON PREMIER JET QUI L'A EXIGÉ.**
   *
   * Il ne donnait d'e-mail qu'à `s1` et rendait `{ firstName: "Marc" }` pour l'autre. La fiche
   * « ne relance jamais l'auteur » a donc rougi en annonçant **zéro envoi** — alors que le code
   * était juste : il n'avait pas relancé l'auteur, et l'autre était `SKIPPED` **faute
   * d'adresse**, c'est-à-dire pour une raison que la fiche ne voulait pas éprouver.
   *
   * *Un montage qui crée un second refus masque celui qu'on cherche à prouver.* Les deux côtés
   * sont donc joignables, et c'est le DESTINATAIRE de la lettre qui tranche.
   */
  prismaMock.user.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) =>
    where.id === "s1" ? destinataire : { ...DESTINATAIRE, email: "k@x.com", firstName: "Marc" }
  );
  const send = jest.fn().mockResolvedValue(undefined);
  return { send, svc: makeUnreadReminderService({ send, clock: () => now }) };
}

describe("R61.2 — la relance d'un fil DIRECT", () => {
  it("part vers l'autre participant, dans sa langue, et compte comme envoyée", async () => {
    const { send, svc } = setupDirect(DESTINATAIRE);

    const r = await svc.runOnce(now);

    expect(send).toHaveBeenCalledTimes(1);
    expect(r.sent).toBe(1);
    // Le fil est compté dans le balayage : *un passage qui ne dit pas ce qu'il a regardé
    // ne se vérifie pas.*
    expect(r.scanned).toBe(1);
  });

  it("mène au fil DIRECT, et jamais au paramètre qui porte un bookingId", async () => {
    const { send, svc } = setupDirect(DESTINATAIRE);

    await svc.runOnce(now);

    const lettre = send.mock.calls[0][0] as { content: { cta: { url: string } } };
    expect(lettre.content.cta.url).toContain("?direct=t1");
    // ⚠️ `?conversation=` porte un `bookingId` (piège mesuré en R56.1, conservé pour ne pas
    // casser les liens des notifications). Y glisser un identifiant de fil direct ferait
    // chercher un deal qui n'existe pas.
    expect(lettre.content.cta.url).not.toContain("conversation=");
  });

  it("ne parle ni de trajet ni de code de livraison — il n'y en a pas", async () => {
    const { send, svc } = setupDirect(DESTINATAIRE);

    await svc.runOnce(now);

    const lettre = send.mock.calls[0][0] as { subject: string; content: { paragraphs: string[]; footnotes?: string[] } };
    const texte = `${lettre.subject} ${lettre.content.paragraphs.join(" ")} ${(lettre.content.footnotes ?? []).join(" ")}`;
    expect(texte).not.toContain("→");
    expect(texte.toLowerCase()).not.toContain("code de livraison");
    expect(texte.toLowerCase()).not.toContain("colis");
  });

  /**
   * ⚠️ **C'EST LA FICHE QUI TIENT D340 § 1D RÉVISÉE.** Le refus de l'e-mail reposait sur
   * *« un e-mail transactionnel ne se refuse pas »* — c'était faux, et la préférence est
   * la MÊME pour les deux espèces de fil. *En créer une seconde ferait deux bascules pour une
   * même famille.*
   */
  it("`messagingReminderEmails: false` coupe l'e-mail, et le verrou est quand même posé", async () => {
    const { send, svc } = setupDirect({ ...DESTINATAIRE, messagingReminderEmails: false });

    const r = await svc.runOnce(now);

    expect(send).not.toHaveBeenCalled();
    expect(prismaMock.directThread.updateMany).toHaveBeenCalledTimes(1);
    expect(r.sent).toBe(0);
    expect(r.skipped).toBe(1);
  });

  it.each([
    ["un compte effacé", { isDeleted: true }],
    ["une adresse supprimée par Stripe/Resend", { emailSuppressedAt: new Date() }],
    ["aucune adresse", { email: null }],
  ])("%s ne reçoit rien", async (_cas, patch) => {
    const { send, svc } = setupDirect({ ...DESTINATAIRE, ...patch });

    const r = await svc.runOnce(now);

    expect(send).not.toHaveBeenCalled();
    expect(r.skipped).toBe(1);
  });

  /**
   * ① — l'auteur ne se relance pas lui-même. **Et c'est ici que la règle déplacée se vérifie** :
   * la comparaison de rôles est sortie de `unreadReminderDue`, donc c'est le service qui doit
   * la tenir, par identifiant d'auteur.
   */
  it("ne relance JAMAIS l'auteur du dernier message", async () => {
    // Le dernier message est de « s1 » : c'est « k1 » qu'il faudrait relancer, pas « s1 ».
    const { send, svc } = setupDirect(DESTINATAIRE, { lastMessageAuthorId: "s1" });

    await svc.runOnce(now);

    // Une seule relance part, et elle va à l'AUTRE — pas à l'auteur.
    expect(send).toHaveBeenCalledTimes(1);
    expect((send.mock.calls[0][0] as { to: string }).to).toBe("k@x.com");
  });

  /**
   * ⚠️ **UN AUTEUR INCONNU NE RELANCE PERSONNE.** `lastMessageAuthorId` est optionnel au schéma,
   * donc `null` est un état réel. Sans ce refus, `null !== destinataireId` serait **vrai pour
   * les deux côtés**, et les DEUX participants recevraient un e-mail pour un message dont on ne
   * sait pas qui l'a écrit. *On ne relance pas sur une donnée qu'on ne sait pas lire.*
   */
  it("un dernier message sans auteur ne relance personne", async () => {
    const { send, svc } = setupDirect(DESTINATAIRE, { lastMessageAuthorId: null });

    const r = await svc.runOnce(now);

    expect(send).not.toHaveBeenCalled();
    expect(r.sent).toBe(0);
    expect(r.skipped).toBe(0);
  });

  it("un fil déjà lu après le message n'est pas relancé", async () => {
    const { send, svc } = setupDirect(DESTINATAIRE, { participantALastReadAt: min(10) });

    await svc.runOnce(now);

    // Seul « k1 » reste relançable… et son dernier message est le sien : personne.
    expect(send).not.toHaveBeenCalled();
  });

  /** ⚠️ Le verrou optimiste : si la réclamation échoue, rien ne part. */
  it("si une autre instance a déjà réclamé, aucun e-mail ne part", async () => {
    const { send, svc } = setupDirect(DESTINATAIRE);
    prismaMock.directThread.updateMany.mockResolvedValue({ count: 0 });

    const r = await svc.runOnce(now);

    expect(send).not.toHaveBeenCalled();
    expect(r.sent).toBe(0);
  });

  /**
   * ⚠️ **LE PIÈGE PRISMA+MONGO, PAYÉ SIX FOIS PAR CE DÉPÔT** : `null` ne matche pas un champ
   * ABSENT, et `participantARemindedAt` est optionnel — donc absent sur tous les fils créés
   * avant ce lot. Sans les DEUX formes dans le garde, aucune relance ne serait jamais réclamée.
   */
  it("réclame avec les DEUX formes quand le marqueur n'a jamais été posé", async () => {
    const { svc } = setupDirect(DESTINATAIRE);

    await svc.runOnce(now);

    const garde = prismaMock.directThread.updateMany.mock.calls[0][0] as { where: Record<string, unknown> };
    expect(JSON.stringify(garde.where)).toContain('"isSet":false');
  });
});
