/**
 * accuses-de-lecture.service.spec.ts — ce que le serveur sert, ce qu'il écrit (D181)
 * ==================================================================================
 * **CE QUE CES FICHES GARDENT, ET DANS QUEL ORDRE D'IMPORTANCE.**
 *
 * ① **L'INVERSION DES RÔLES**, qui est le seul endroit où ce lot peut se tromper
 *    en silence. Si je suis l'Expéditeur, « jusqu'où l'autre a lu » est le champ
 *    `carrierLastReadAt`. Servir le mien à sa place donnerait un indicateur
 *    plausible, cohérent, toujours allumé — et faux. Les fiches la jouent dans
 *    **les deux sens**, parce qu'un sens seul passe aussi bien avec le bug.
 *
 * ② **LE DÉFAUT RÉEL TROUVÉ EN ÉCRIVANT CE LOT** : le fil servait `unreadCount: 0`
 *    en dur, et `ConversationThread.tsx` en dépend pour décider s'il marque lu.
 *    **Le site n'a donc jamais marqué un fil comme lu** — pastille qui ne se vide
 *    pas, relances e-mail pour des messages déjà lus. Une fiche l'épingle au
 *    SERVEUR, parce que c'est là que la valeur naît.
 *
 * ③ **LE SILENCE SUR UN FIL CLOS**, qui est la seule mesure de confidentialité de
 *    ce lot qui cache vraiment un fait — et qui ne doit JAMAIS empêcher
 *    l'écriture.
 *
 * ④ **LA MONOTONIE ET LE PIÈGE MONGO**, qui ne sont pas des précautions mais la
 *    raison pour laquelle un lot rejoué est inoffensif.
 */
const prismaMock = {
  conversation: { findMany: jest.fn(), findUnique: jest.fn(), findUniqueOrThrow: jest.fn(), create: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
  booking: { findMany: jest.fn(), findFirst: jest.fn() },
  user: { findMany: jest.fn(), findUnique: jest.fn() },
  meetup: { findMany: jest.fn() },
  message: { findMany: jest.fn(), findFirst: jest.fn(), count: jest.fn() },
  phoneReveal: { findUnique: jest.fn() },
  outboxEvent: { create: jest.fn() },
  $transaction: jest.fn(),
};
jest.mock("@packages/libs/prisma", () => ({ __esModule: true, default: prismaMock }));

import { makeConversationService } from "./conversation.service";
import { accusesServis } from "../lib/conversation.rules";

const T0 = new Date("2026-12-04T12:00:00.000Z");
const EXPEDITEUR = "64b0000000000000000000a1";
const VOYAGEUR = "64b0000000000000000000b1";
const TIERS = "64b0000000000000000000c1";
const DEAL = "64b00000000000000000b001";
const FIL = "64b00000000000000000f001";

/** Deux instants distincts : une fiche qui les confond ne prouve rien. */
const LU_PAR_LE_VOYAGEUR = new Date("2026-12-04T11:35:00.000Z");
const RECU_PAR_LE_VOYAGEUR = new Date("2026-12-04T11:32:00.000Z");
const LU_PAR_L_EXPEDITEUR = new Date("2026-12-04T10:05:00.000Z");
const RECU_PAR_L_EXPEDITEUR = new Date("2026-12-04T10:02:00.000Z");

const settings = { get: async () => ({ "messaging.writeDaysAfterEnd": 14, "messaging.phoneRevealLeadHours": 2 }) } as never;
const service = makeConversationService(() => T0, settings);

function deal(extra: Record<string, unknown> = {}) {
  return {
    id: DEAL,
    status: "PICKED_UP",
    shipperId: EXPEDITEUR,
    carrierId: VOYAGEUR,
    acceptedAt: new Date("2026-11-20T08:00:00.000Z"),
    createdAt: new Date("2026-11-19T08:00:00.000Z"),
    completedAt: null,
    closedAt: null,
    deliveryCodeHash: null,
    trip: { originCity: "Paris", destinationCity: "Brazzaville", departureAt: new Date("2026-12-12T08:00:00.000Z") },
    ...extra,
  };
}

function fil(extra: Record<string, unknown> = {}) {
  return {
    id: FIL,
    bookingId: DEAL,
    shipperId: EXPEDITEUR,
    carrierId: VOYAGEUR,
    shipperLastReadAt: LU_PAR_L_EXPEDITEUR,
    carrierLastReadAt: LU_PAR_LE_VOYAGEUR,
    shipperLastDeliveredAt: RECU_PAR_L_EXPEDITEUR,
    carrierLastDeliveredAt: RECU_PAR_LE_VOYAGEUR,
    ...extra,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  prismaMock.user.findMany.mockResolvedValue([
    { id: EXPEDITEUR, isDeleted: false, firstName: "Aminata", avatar: null },
    { id: VOYAGEUR, isDeleted: false, firstName: "Thomas", avatar: null },
  ]);
  prismaMock.user.findUnique.mockResolvedValue({ id: VOYAGEUR, isDeleted: false, firstName: "Thomas", phoneE164: null, avatar: null });
  prismaMock.meetup.findMany.mockResolvedValue([]);
  prismaMock.message.findMany.mockResolvedValue([]);
  prismaMock.message.findFirst.mockResolvedValue(null);
  prismaMock.message.count.mockResolvedValue(0);
  prismaMock.phoneReveal.findUnique.mockResolvedValue(null);
  prismaMock.conversation.updateMany.mockResolvedValue({ count: 1 });
});

describe("① le marqueur servi est celui de L'AUTRE — et la fiche le joue dans les deux sens", () => {
  beforeEach(() => {
    prismaMock.booking.findMany.mockResolvedValue([deal()]);
    prismaMock.conversation.findMany.mockResolvedValue([fil()]);
  });

  it("l’Expéditeur reçoit les marqueurs du VOYAGEUR", async () => {
    const lu = await service.list(EXPEDITEUR);
    expect(lu.items[0].role).toBe("SHIPPER");
    expect(lu.items[0].counterpartLastReadAt).toBe(LU_PAR_LE_VOYAGEUR.toISOString());
    expect(lu.items[0].counterpartLastDeliveredAt).toBe(RECU_PAR_LE_VOYAGEUR.toISOString());
  });

  it("le Voyageur reçoit les marqueurs de L’EXPÉDITEUR", async () => {
    /**
     * **Cette fiche est la raison d'être du fichier.** Avec les deux champs
     * inversés dans le service, la précédente passerait encore sur la moitié des
     * comptes de test — *une fiche qui ne joue qu'un rôle valide un bug
     * symétrique.*
     */
    const lu = await service.list(VOYAGEUR);
    expect(lu.items[0].role).toBe("CARRIER");
    expect(lu.items[0].counterpartLastReadAt).toBe(LU_PAR_L_EXPEDITEUR.toISOString());
    expect(lu.items[0].counterpartLastDeliveredAt).toBe(RECU_PAR_L_EXPEDITEUR.toISOString());
  });

  it("et les quatre instants sont DISTINCTS : sans cela la fiche ne prouverait rien", () => {
    const tous = [LU_PAR_LE_VOYAGEUR, RECU_PAR_LE_VOYAGEUR, LU_PAR_L_EXPEDITEUR, RECU_PAR_L_EXPEDITEUR];
    expect(new Set(tous.map((d) => d.toISOString())).size).toBe(4);
  });

  it("un fil jamais ouvert ne prétend aucune remise", async () => {
    // Pas de ligne en base (D124) : aucun marqueur, et surtout pas « zéro ».
    prismaMock.conversation.findMany.mockResolvedValue([]);
    const lu = await service.list(EXPEDITEUR);
    expect(lu.items[0].id).toBeNull();
    expect(lu.items[0].counterpartLastReadAt).toBeNull();
    expect(lu.items[0].counterpartLastDeliveredAt).toBeNull();
  });

  it("un marqueur ABSENT en base est servi `null`, pas une date d’époque", async () => {
    /**
     * Les deux champs de remise sont absents de TOUS les fils existants : c'est
     * le cas normal au premier accusé, pas un cas limite. `new Date(undefined)`
     * donnerait `Invalid Date`, et `iso()` doit rendre `null`.
     */
    prismaMock.conversation.findMany.mockResolvedValue([fil({ carrierLastDeliveredAt: undefined, carrierLastReadAt: null })]);
    const lu = await service.list(EXPEDITEUR);
    expect(lu.items[0].counterpartLastDeliveredAt).toBeNull();
    expect(lu.items[0].counterpartLastReadAt).toBeNull();
  });
});

describe("② le fil servait DEUX constantes, et l’une avait désactivé le marquage du site", () => {
  beforeEach(() => {
    prismaMock.booking.findFirst.mockResolvedValue(deal());
    prismaMock.conversation.findUnique.mockResolvedValue(fil());
  });

  it("`unreadCount` du fil est COMPTÉ, il n’est plus écrit en dur", async () => {
    /**
     * **Le défaut, et sa conséquence mesurable.** `ConversationThread.tsx` fait
     * `if (fautIlMarquerLu(data.conversation)) markRead.mutate()`, et
     * `fautIlMarquerLu` lit `unreadCount > 0`. Avec un `0` constant la condition
     * était **toujours fausse** : le site n'a jamais marqué un fil comme lu,
     * donc la pastille ne se vidait pas et le cron de relance
     * (`unread-reminder.service.ts`) envoyait des e-mails pour des messages déjà
     * lus. *Une condition corrigée sur une valeur constante est une condition
     * désactivée.*
     */
    prismaMock.message.count.mockResolvedValue(3);
    const vu = await service.thread(EXPEDITEUR, FIL);
    expect(vu.conversation.unreadCount).toBe(3);
  });

  it("il compte les messages de L’AUTRE, depuis MA lecture", async () => {
    await service.thread(EXPEDITEUR, FIL);
    const where = prismaMock.message.count.mock.calls[0][0].where;
    expect(where.conversationId).toBe(FIL);
    // Mes propres messages ne sont jamais « non lus » pour moi.
    expect(where.authorRole).toEqual({ not: "SHIPPER" });
    expect(where.createdAt).toEqual({ gt: LU_PAR_L_EXPEDITEUR });
  });

  it("sans marqueur de lecture, TOUT message de l’autre est non lu", async () => {
    prismaMock.conversation.findUnique.mockResolvedValue(fil({ shipperLastReadAt: null }));
    await service.thread(EXPEDITEUR, FIL);
    // Pas de `createdAt: { gt: null }` — un filtre sur null ne matcherait rien.
    expect(prismaMock.message.count.mock.calls[0][0].where.createdAt).toBeUndefined();
  });

  it("`lastMessage` vient d’une lecture DÉDIÉE, jamais de la page courante", async () => {
    /**
     * Avec un curseur, la page porte les messages **anciens** : y prendre le
     * dernier aurait remplacé une constante fausse par une valeur fausse.
     */
    prismaMock.message.findFirst.mockResolvedValue({ body: "Je suis à la sortie B", authorRole: "CARRIER", createdAt: T0 });
    const vu = await service.thread(EXPEDITEUR, FIL);
    expect(vu.conversation.lastMessage).toEqual({ body: "Je suis à la sortie B", authorRole: "CARRIER", createdAt: T0.toISOString() });
    expect(prismaMock.message.findFirst.mock.calls[0][0].orderBy).toEqual({ createdAt: "desc" });
  });

  it("un fil sans aucun message sert `null`, pas un objet vide", async () => {
    const vu = await service.thread(EXPEDITEUR, FIL);
    expect(vu.conversation.lastMessage).toBeNull();
  });

  it("et le fil sert les marqueurs de l’autre, comme la liste", async () => {
    const vu = await service.thread(EXPEDITEUR, FIL);
    expect(vu.conversation.counterpartLastReadAt).toBe(LU_PAR_LE_VOYAGEUR.toISOString());
    expect(vu.conversation.counterpartLastDeliveredAt).toBe(RECU_PAR_LE_VOYAGEUR.toISOString());
  });
});

describe("③ un fil clos se TAIT — et continue d’enregistrer", () => {
  it("la règle est pure, et elle a un seul domicile", () => {
    expect(accusesServis({ canWrite: true })).toBe(true);
    expect(accusesServis({ canWrite: false })).toBe(false);
  });

  it("pendant un litige, les marqueurs ne sont plus servis", async () => {
    /**
     * D55 — chaque partie s'adresse à la médiation, pas à l'autre. Un accusé
     * n'y coordonne plus rien : il dirait seulement *quand l'autre était sur
     * son téléphone.*
     */
    prismaMock.booking.findMany.mockResolvedValue([deal({ status: "DISPUTED" })]);
    prismaMock.conversation.findMany.mockResolvedValue([fil()]);
    const lu = await service.list(EXPEDITEUR);
    expect(lu.items[0].access.canWrite).toBe(false);
    expect(lu.items[0].counterpartLastReadAt).toBeNull();
    expect(lu.items[0].counterpartLastDeliveredAt).toBeNull();
  });

  it("une fois la fenêtre d’écriture fermée, non plus", async () => {
    prismaMock.booking.findMany.mockResolvedValue([
      deal({ status: "COMPLETED", completedAt: new Date("2026-10-01T08:00:00.000Z") }),
    ]);
    prismaMock.conversation.findMany.mockResolvedValue([fil()]);
    const lu = await service.list(EXPEDITEUR);
    expect(lu.items[0].access.reason).toBe("WRITE_WINDOW_OVER");
    expect(lu.items[0].counterpartLastReadAt).toBeNull();
  });

  it("mais le compteur de non-lus, lui, reste servi : il est à MOI", async () => {
    /**
     * *Taire un fait à l'autre n'est pas une raison de me le cacher.* Un fil
     * clos peut porter un message que je n'ai pas lu, et la pastille doit le
     * dire.
     */
    prismaMock.booking.findMany.mockResolvedValue([deal({ status: "DISPUTED" })]);
    prismaMock.conversation.findMany.mockResolvedValue([fil()]);
    prismaMock.message.count.mockResolvedValue(2);
    const lu = await service.list(EXPEDITEUR);
    expect(lu.items[0].unreadCount).toBe(2);
  });

  it("et un accusé posé sur un fil clos est ÉCRIT quand même", async () => {
    prismaMock.conversation.findMany.mockResolvedValue([{ id: FIL, shipperId: EXPEDITEUR, carrierId: VOYAGEUR }]);
    const bilan = await service.submitReceipts(EXPEDITEUR, { read: [FIL] });
    // Le silence porte sur la PROJECTION, pas sur l'enregistrement : la lecture
    // efface la pastille de son auteur et arrête les relances.
    expect(bilan.read).toBe(1);
    expect(prismaMock.conversation.updateMany).toHaveBeenCalled();
  });
});

describe("④ le lot : monotone, groupé, rejouable, et il écarte sans échouer", () => {
  beforeEach(() => {
    prismaMock.conversation.findMany.mockResolvedValue([{ id: FIL, shipperId: EXPEDITEUR, carrierId: VOYAGEUR }]);
  });

  it("l’instant écrit est celui du SERVEUR, jamais celui du client", async () => {
    const bilan = await service.submitReceipts(EXPEDITEUR, { read: [FIL] });
    expect(bilan.at).toBe(T0.toISOString());
    expect(prismaMock.conversation.updateMany.mock.calls[0][0].data).toEqual({ shipperLastReadAt: T0 });
  });

  it("le champ écrit est celui de l’appelant — on n’accuse jamais pour l’autre", async () => {
    await service.submitReceipts(VOYAGEUR, { delivered: [FIL], read: [FIL] });
    const champs = prismaMock.conversation.updateMany.mock.calls.map((c) => Object.keys(c[0].data)[0]);
    expect(champs.sort()).toEqual(["carrierLastDeliveredAt", "carrierLastReadAt"]);
  });

  it("le garde MONOTONE est posé, avec l’alternative Mongo du champ ABSENT", async () => {
    /**
     * A195 : deux clients du même membre (un onglet et un téléphone) qui
     * accusent à une seconde d'écart ramenaient le marqueur en arrière, et des
     * messages déjà lus redevenaient non lus.
     *
     * Et le piège Mongo n'est pas théorique ici : les deux champs de remise sont
     * **absents de tous les fils existants**, donc c'est le cas NORMAL au
     * premier accusé. Un marqueur absent n'est vu par aucun filtre, `not`
     * compris.
     */
    await service.submitReceipts(EXPEDITEUR, { delivered: [FIL] });
    const where = prismaMock.conversation.updateMany.mock.calls[0][0].where;
    expect(where.id).toEqual({ in: [FIL] });
    expect(where.OR).toEqual([
      { shipperLastDeliveredAt: null },
      { shipperLastDeliveredAt: { isSet: false } },
      { shipperLastDeliveredAt: { lt: T0 } },
    ]);
  });

  it("QUATRE écritures au plus, quel que soit le nombre de fils", async () => {
    const fils = Array.from({ length: 40 }, (_, i) => `64b00000000000000000f0${String(i).padStart(2, "0")}`);
    prismaMock.conversation.findMany.mockResolvedValue(
      fils.map((id, i) => (i % 2 === 0 ? { id, shipperId: EXPEDITEUR, carrierId: TIERS } : { id, shipperId: TIERS, carrierId: EXPEDITEUR }))
    );
    await service.submitReceipts(EXPEDITEUR, { delivered: fils, read: fils });
    // Deux rôles × deux marqueurs. Quarante fils ne font pas quarante requêtes.
    expect(prismaMock.conversation.updateMany).toHaveBeenCalledTimes(4);
  });

  it("un fil répété dans le même lot n’est compté qu’une fois", async () => {
    await service.submitReceipts(EXPEDITEUR, { read: [FIL, FIL, FIL] });
    expect(prismaMock.conversation.updateMany.mock.calls[0][0].where.id).toEqual({ in: [FIL] });
  });

  it("un fil INCONNU est écarté, et le lot passe", async () => {
    const inconnu = "64b00000000000000000ffff";
    prismaMock.conversation.findMany.mockResolvedValue([{ id: FIL, shipperId: EXPEDITEUR, carrierId: VOYAGEUR }]);
    const bilan = await service.submitReceipts(EXPEDITEUR, { read: [FIL, inconnu] });
    // *Un accusé perdu est un détail ; un lot perdu est une interface qui mente.*
    expect(bilan.ignored).toEqual([inconnu]);
    expect(bilan.read).toBe(1);
  });

  it("un fil dont l’appelant n’est PAS participant est écarté — contrôle SERVEUR", async () => {
    /**
     * La liste vient du client : elle ne prouve rien. Et l'écart n'est pas
     * distingué de « inconnu », par la sémantique 403/404 du dépôt — on ne
     * révèle pas l'existence d'une ressource.
     */
    prismaMock.conversation.findMany.mockResolvedValue([{ id: FIL, shipperId: VOYAGEUR, carrierId: TIERS }]);
    const bilan = await service.submitReceipts(EXPEDITEUR, { read: [FIL] });
    expect(bilan.ignored).toEqual([FIL]);
    expect(bilan.read).toBe(0);
    expect(prismaMock.conversation.updateMany).not.toHaveBeenCalled();
  });

  it("un lot VIDE n’écrit rien et ne lit rien", async () => {
    const bilan = await service.submitReceipts(EXPEDITEUR, {});
    expect(bilan).toEqual({ at: T0.toISOString(), delivered: 0, read: 0, ignored: [] });
    expect(prismaMock.conversation.findMany).not.toHaveBeenCalled();
    expect(prismaMock.conversation.updateMany).not.toHaveBeenCalled();
  });

  it("REJOUER le même lot est inoffensif — c’est la raison de n’avoir aucune clé d’idempotence", async () => {
    /**
     * Le marqueur est l'instant du DERNIER et l'écriture n'avance que : une
     * reprise de réseau, un double envoi, une file hors-ligne vidée deux fois
     * tombent sur le même garde. Des accusés PAR MESSAGE auraient fait payer
     * cela en clé, en table et en purge.
     */
    await service.submitReceipts(EXPEDITEUR, { read: [FIL] });
    prismaMock.conversation.updateMany.mockResolvedValue({ count: 0 });
    const rejeu = await service.submitReceipts(EXPEDITEUR, { read: [FIL] });
    expect(rejeu.read).toBe(0);
    expect(rejeu.ignored).toEqual([]);
    const where = prismaMock.conversation.updateMany.mock.calls[1][0].where;
    expect(where.OR[2]).toEqual({ shipperLastReadAt: { lt: T0 } });
  });

  it("le lot n’ouvre AUCUNE transaction : quatre écritures indépendantes", async () => {
    /**
     * Un accusé n'est pas une transition d'état : rien à annuler si l'un des
     * quatre paniers échoue, et aucun événement d'outbox à écrire (motif A140,
     * comme le signalement d'un message).
     */
    await service.submitReceipts(EXPEDITEUR, { delivered: [FIL], read: [FIL] });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
    expect(prismaMock.outboxEvent.create).not.toHaveBeenCalled();
  });
});
