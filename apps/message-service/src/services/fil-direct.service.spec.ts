/**
 * fil-direct.service.spec.ts — ouvrir, retrouver, écrire, sans base (D338, R56.2)
 * ===============================================================================
 * Les règles pures sont déjà jouées (`lib/fil-direct.rules.spec.ts`). Ces fiches
 * éprouvent ce que les règles ne peuvent pas voir : **l'enchaînement des
 * lectures et des écritures**, là où ce dépôt a payé ses défauts les plus chers
 * (D104, D105, D124 — « le défaut vivait dans la COMPOSITION de deux fichiers
 * corrects »).
 *
 * Quatre choses sont épinglées ici et nulle part ailleurs :
 *  ① la paire écrite en base est TRIÉE, quel que soit l'ordre des arguments ;
 *  ② une collision `P2002` se RELIT au lieu de devenir un 500 (A195) ;
 *  ③ **retrouver un fil ne compte même pas le plafond** — c'est une lecture
 *    économisée, et surtout la preuve que le plafond ne peut pas fermer un fil
 *    ouvert ;
 *  ④ le marqueur de lecture n'AVANCE que : un appel rejoué est un no-op.
 *
 * Aucune horloge réelle, aucun hasard, aucune base.
 */
const prismaMock = {
  directThread: { findUnique: jest.fn(), findUniqueOrThrow: jest.fn(), findMany: jest.fn(), create: jest.fn(), update: jest.fn(), count: jest.fn() },
  directMessage: { create: jest.fn(), findMany: jest.fn(), findFirst: jest.fn(), count: jest.fn() },
  user: { findUnique: jest.fn() },
  userBlock: { findMany: jest.fn() },
  // D340 — l'événement outbox, écrit dans la MÊME transaction que le message.
  // R56.2 n'en écrivait aucun (dérogation D339) ; la dérogation a cessé.
  outboxEvent: { create: jest.fn() },
  $transaction: jest.fn(),
};
jest.mock("@packages/libs/prisma", () => ({ __esModule: true, default: prismaMock }));

import { MESSAGING_PREVIEW_MAX } from "@packages/api-contracts";
import { makeFilDirectService } from "./fil-direct.service";
import { paireTriee } from "../lib/fil-direct.rules";

const T0 = new Date("2026-12-15T12:00:00.000Z");
const MOI = "64b0000000000000000000a1";
const AUTRE = "64b0000000000000000000b1";
const TIERS = "64b0000000000000000000c1";
const FIL = "64b00000000000000000f001";
const MSG = "64b00000000000000000e001";

const settings = (plafond = 10) => ({ get: async () => ({ "messaging.directThreadsPerDay": plafond }) }) as never;
const service = (plafond = 10) => makeFilDirectService(() => T0, settings(plafond));

const collision = () => Object.assign(new Error("Unique constraint failed"), { code: "P2002" });

/** La colonne de lecture de MON côté — elle dépend du tri, pas de mon rôle. */
const MON_COTE = paireTriee(MOI, AUTRE).participantAId === MOI ? "participantALastReadAt" : "participantBLastReadAt";

/** Le fil tel que la base le rend : la paire est DÉJÀ triée en base. */
function filEnBase(patch: Record<string, unknown> = {}) {
  const paire = paireTriee(MOI, AUTRE);
  return {
    id: FIL,
    participantAId: paire.participantAId,
    participantBId: paire.participantBId,
    openedById: MOI,
    participantALastReadAt: null,
    participantBLastReadAt: null,
    createdAt: T0,
    ...patch,
  };
}

/** Le décor minimal d'une lecture de résumé (contrepartie, dernier message, non-lus, blocage). */
function decorDeResume({ bloque = false, isDeleted = false }: { bloque?: boolean; isDeleted?: boolean } = {}) {
  prismaMock.user.findUnique.mockResolvedValue({ id: AUTRE, isDeleted, firstName: "Marc", avatar: { url: null }, accountStatus: "ACTIVE" });
  prismaMock.directMessage.findFirst.mockResolvedValue(null);
  prismaMock.directMessage.count.mockResolvedValue(0);
  prismaMock.userBlock.findMany.mockResolvedValue(bloque ? [{ blockerUserId: AUTRE, blockedUserId: MOI }] : []);
}

beforeEach(() => {
  jest.clearAllMocks();
  prismaMock.$transaction.mockImplementation(async (fn: (tx: unknown) => unknown) => fn(prismaMock));
});

describe("ouvrir — la paire est TRIÉE avant écriture (D338 1C)", () => {
  /**
   * ⚠️ LA FICHE CENTRALE DU LOT. Elle regarde ce qui part EN BASE, pas ce que la
   * fonction rend : l'unicité par paire ne tient que si les deux sens écrivent
   * la même clé. Jouée **dans les deux sens** — une fiche qui n'en joue qu'un
   * laisserait passer un tri inversé.
   */
  it.each([
    ["moi vers l'autre", MOI, AUTRE],
    ["l'autre vers moi", AUTRE, MOI],
  ])("écrit la MÊME clé composite — %s", async (_cas, un, deux) => {
    prismaMock.directThread.findUnique.mockResolvedValue(null);
    prismaMock.directThread.count.mockResolvedValue(0);
    prismaMock.directThread.create.mockResolvedValue(filEnBase({ openedById: un }));
    prismaMock.user.findUnique.mockResolvedValue({ id: deux, isDeleted: false, firstName: "Marc", avatar: null, accountStatus: "ACTIVE" });
    prismaMock.directMessage.findFirst.mockResolvedValue(null);
    prismaMock.directMessage.count.mockResolvedValue(0);
    prismaMock.userBlock.findMany.mockResolvedValue([]);

    await service().ouvrir(un, deux);

    const paire = paireTriee(MOI, AUTRE);
    expect(prismaMock.directThread.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ participantAId: paire.participantAId, participantBId: paire.participantBId }) })
    );
    // La lecture d'existence emploie la même clé triée : sinon elle manquerait
    // le fil ouvert dans l'autre sens et en créerait un second.
    expect(prismaMock.directThread.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { participantAId_participantBId: { participantAId: paire.participantAId, participantBId: paire.participantBId } } })
    );
  });

  /**
   * Piège §6.5 — les optionnels sont POSÉS à `null`, jamais omis : un champ
   * ABSENT n'est matché par aucun filtre, `not` compris. Ce dépôt l'a payé six
   * fois ; la fiche le tient au writer, puisque c'est le writer qui faute.
   */
  it("pose explicitement les quatre marqueurs à null", async () => {
    prismaMock.directThread.findUnique.mockResolvedValue(null);
    prismaMock.directThread.count.mockResolvedValue(0);
    prismaMock.directThread.create.mockResolvedValue(filEnBase());
    decorDeResume();

    await service().ouvrir(MOI, AUTRE);

    const data = prismaMock.directThread.create.mock.calls[0][0].data;
    for (const champ of ["lastMessageAt", "lastMessageAuthorId", "participantALastReadAt", "participantBLastReadAt"]) {
      expect(Object.prototype.hasOwnProperty.call(data, champ)).toBe(true);
      expect(data[champ]).toBeNull();
    }
    expect(data.openedById).toBe(MOI);
  });

  it("retrouve le fil existant sans rien créer (idempotent)", async () => {
    prismaMock.directThread.findUnique.mockResolvedValue(filEnBase());
    decorDeResume();

    const res = await service().ouvrir(MOI, AUTRE);

    expect(res.thread.id).toBe(FIL);
    expect(prismaMock.directThread.create).not.toHaveBeenCalled();
  });

  /**
   * ⚠️ A195 — les deux membres cliquent à la même seconde. La paire est UNIQUE :
   * l'un crée, l'autre prend `P2002`. La perdante **relit** ce que l'autre vient
   * d'écrire, parce que le geste est idempotent — elle ne devient pas un 500.
   */
  it("relit au lieu d'échouer quand la création collisionne", async () => {
    prismaMock.directThread.findUnique.mockResolvedValue(null);
    prismaMock.directThread.count.mockResolvedValue(0);
    prismaMock.directThread.create.mockRejectedValue(collision());
    prismaMock.directThread.findUniqueOrThrow.mockResolvedValue(filEnBase());
    decorDeResume();

    const res = await service().ouvrir(MOI, AUTRE);

    expect(res.thread.id).toBe(FIL);
    expect(prismaMock.directThread.findUniqueOrThrow).toHaveBeenCalled();
  });

  /** Toute AUTRE erreur de base remonte : seule la collision est rattrapée. */
  it("ne masque pas une erreur de base qui n'est pas une collision", async () => {
    prismaMock.directThread.findUnique.mockResolvedValue(null);
    prismaMock.directThread.count.mockResolvedValue(0);
    prismaMock.directThread.create.mockRejectedValue(Object.assign(new Error("boom"), { code: "P2010" }));
    decorDeResume();

    await expect(service().ouvrir(MOI, AUTRE)).rejects.toThrow("boom");
  });
});

describe("ouvrir — les trois verrous mordent AVANT l'écriture", () => {
  it("refuse un bloqué sans créer, dans les deux sens du blocage", async () => {
    for (const blocage of [
      { blockerUserId: MOI, blockedUserId: AUTRE },
      { blockerUserId: AUTRE, blockedUserId: MOI },
    ]) {
      jest.clearAllMocks();
      prismaMock.directThread.findUnique.mockResolvedValue(null);
      prismaMock.directThread.count.mockResolvedValue(0);
      prismaMock.user.findUnique.mockResolvedValue({ id: AUTRE, isDeleted: false, accountStatus: "ACTIVE" });
      prismaMock.userBlock.findMany.mockResolvedValue([blocage]);

      await expect(service().ouvrir(MOI, AUTRE)).rejects.toMatchObject({ details: { code: "BLOCKED" } });
      expect(prismaMock.directThread.create).not.toHaveBeenCalled();
    }
  });

  it("refuse au plafond sans créer", async () => {
    prismaMock.directThread.findUnique.mockResolvedValue(null);
    prismaMock.directThread.count.mockResolvedValue(10);
    prismaMock.user.findUnique.mockResolvedValue({ id: AUTRE, isDeleted: false, accountStatus: "ACTIVE" });
    prismaMock.userBlock.findMany.mockResolvedValue([]);

    await expect(service(10).ouvrir(MOI, AUTRE)).rejects.toMatchObject({ details: { code: "DAILY_LIMIT_REACHED" } });
    expect(prismaMock.directThread.create).not.toHaveBeenCalled();
  });

  /** Le plafond se compte sur la FENÊTRE GLISSANTE, et sur MES ouvertures à moi. */
  it("compte les fils que J'AI ouverts dans les 24 h glissantes", async () => {
    prismaMock.directThread.findUnique.mockResolvedValue(null);
    prismaMock.directThread.count.mockResolvedValue(0);
    prismaMock.directThread.create.mockResolvedValue(filEnBase());
    decorDeResume();

    await service().ouvrir(MOI, AUTRE);

    expect(prismaMock.directThread.count).toHaveBeenCalledWith({
      where: { openedById: MOI, createdAt: { gte: new Date("2026-12-14T12:00:00.000Z") } },
    });
  });

  /**
   * ⚠️ LA FICHE QUI PROUVE QUE LE PLAFOND NE PEUT PAS FERMER UN FIL OUVERT.
   * Le compteur n'est même pas INTERROGÉ quand le fil existe : le verrou ne
   * peut donc pas se tromper de cible, quelle que soit la valeur du paramètre.
   * *Une garantie structurelle vaut mieux qu'une condition correcte.*
   */
  it("n'interroge même pas le compteur quand le fil existe déjà", async () => {
    prismaMock.directThread.findUnique.mockResolvedValue(filEnBase());
    decorDeResume();

    await service(0).ouvrir(MOI, AUTRE);

    expect(prismaMock.directThread.count).not.toHaveBeenCalled();
  });

  it("refuse d'ouvrir un fil avec soi-même", async () => {
    await expect(service().ouvrir(MOI, MOI)).rejects.toMatchObject({ details: { code: "SELF_TARGET" } });
    expect(prismaMock.directThread.create).not.toHaveBeenCalled();
  });

  it.each([
    ["inexistante", null],
    ["effacée", { id: AUTRE, isDeleted: true, accountStatus: "ACTIVE" }],
    ["suspendue", { id: AUTRE, isDeleted: false, accountStatus: "SUSPENDED" }],
  ])("refuse une cible %s", async (_cas, cible) => {
    prismaMock.directThread.findUnique.mockResolvedValue(null);
    prismaMock.directThread.count.mockResolvedValue(0);
    prismaMock.user.findUnique.mockResolvedValue(cible);
    prismaMock.userBlock.findMany.mockResolvedValue([]);

    await expect(service().ouvrir(MOI, AUTRE)).rejects.toMatchObject({ details: { code: "TARGET_NOT_FOUND" } });
  });

  /**
   * ⚠️ `accountStatus` ABSENT se lit comme ACTIVE. Le champ est requis-à-défaut :
   * un document écrit avant son ajout n'est matché par aucun filtre (piège §6.5),
   * et refuser sur son absence rendrait injoignables des comptes parfaitement
   * valides. *Un garde-fou qui refuse sur une donnée manquante punit l'ancienneté.*
   */
  it("accepte une cible dont accountStatus est absent", async () => {
    prismaMock.directThread.findUnique.mockResolvedValue(null);
    prismaMock.directThread.count.mockResolvedValue(0);
    prismaMock.user.findUnique.mockResolvedValue({ id: AUTRE, isDeleted: false, firstName: "Marc", avatar: null });
    prismaMock.directMessage.findFirst.mockResolvedValue(null);
    prismaMock.directMessage.count.mockResolvedValue(0);
    prismaMock.userBlock.findMany.mockResolvedValue([]);
    prismaMock.directThread.create.mockResolvedValue(filEnBase());

    await expect(service().ouvrir(MOI, AUTRE)).resolves.toMatchObject({ thread: { id: FIL } });
  });
});

describe("postMessage — une transaction, et les coordonnées signalées sans blocage", () => {
  function filCharge(patch: Record<string, unknown> = {}) {
    prismaMock.directThread.findUnique.mockResolvedValue(filEnBase(patch));
    prismaMock.userBlock.findMany.mockResolvedValue([]);
    prismaMock.directMessage.create.mockResolvedValue({ id: MSG, authorId: MOI, body: "bonjour", flaggedContact: false, createdAt: T0 });
  }

  it("écrit le message ET l'horodatage du fil dans la MÊME transaction", async () => {
    filCharge();

    await service().postMessage(MOI, FIL, "bonjour");

    expect(prismaMock.$transaction).toHaveBeenCalledTimes(1);
    expect(prismaMock.directMessage.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ threadId: FIL, authorId: MOI, body: "bonjour" }) })
    );
    expect(prismaMock.directThread.update).toHaveBeenCalledWith({ where: { id: FIL }, data: { lastMessageAt: T0, lastMessageAuthorId: MOI } });
    // D340 — **et l'ÉVÉNEMENT, dans la même transaction.** C'est la fin de la
    // dérogation D339 : *aucun changement d'état sans événement outbox dans la
    // MÊME transaction* (D2) vaut désormais aussi pour le fil direct.
    expect(prismaMock.outboxEvent.create).toHaveBeenCalledTimes(1);
  });

  /**
   * **D340 — L'ENVELOPPE DIT CE QU'ELLE EST, ET RIEN DE PLUS.**
   *
   * C'est la fiche qui tient la décision : un agrégat `direct_thread` à lui, et **surtout pas**
   * `conversation` — le ranger là exigerait de remplir `bookingId`, `shipperId`, `carrierId` et
   * `corridor`, c'est-à-dire *mentir dans l'enveloppe pour satisfaire un filtre de relais*
   * (D339 § 1B ②).
   */
  it("écrit un événement de l'agrégat `direct_thread`, et jamais `conversation`", async () => {
    filCharge();

    await service().postMessage(MOI, FIL, "bonjour");

    const ecrit = prismaMock.outboxEvent.create.mock.calls[0][0] as {
      data: { aggregateType: string; aggregateId: string; eventType: string; payload: Record<string, unknown>; publishedAt: unknown };
    };
    expect(ecrit.data.aggregateType).toBe("direct_thread");
    expect(ecrit.data.eventType).toBe("direct_thread.message_posted");
    expect(ecrit.data.aggregateId).toBe(FIL);
    // `publishedAt` EXPLICITEMENT null : sur Mongo, absent n'est pas null, et le
    // relais filtre sur ce champ (piège §6.5, payé six fois par ce dépôt).
    expect(ecrit.data.publishedAt).toBeNull();

    const charge = (ecrit.data.payload as { payload: Record<string, unknown> }).payload;
    // Le destinataire est l'AUTRE : l'auteur sait ce qu'il vient d'écrire.
    expect(charge.authorId).toBe(MOI);
    expect(charge.recipientId).toBe(AUTRE);
    expect(charge.recipientId).not.toBe(MOI);
    // Et rien du DEAL — le contrat l'interdit, la fiche le dit aussi, parce
    // qu'un lecteur n'a pas à ouvrir le schéma pour le savoir.
    for (const champ of ["bookingId", "shipperId", "carrierId", "corridor", "actorRole"]) {
      expect(charge).not.toHaveProperty(champ);
    }
  });

  /**
   * ⚠️ **L'APERÇU EST BORNÉ, ET IL VAUT MIEUX COUPER QU'ÉCHOUER.**
   *
   * *Un aperçu n'est pas le fil* : une base de notifications ne doit jamais permettre de
   * reconstituer un message. La borne vient du CONTRAT (`MESSAGING_PREVIEW_MAX`) et non d'un
   * nombre recopié — elle vivait en DEUX exemplaires avant D340, dans le schéma et dans
   * `conversation.service.ts`.
   *
   * Et on coupe plutôt que de laisser le contrat refuser : *dépasser la borne ferait échouer
   * l'envoi du message entier pour un détail d'affichage.*
   */
  it("coupe l'aperçu à la borne du contrat, au lieu de faire échouer l'envoi", async () => {
    filCharge();
    const long = "a".repeat(MESSAGING_PREVIEW_MAX + 50);
    prismaMock.directMessage.create.mockResolvedValue({ id: MSG, authorId: MOI, body: long, flaggedContact: false, createdAt: T0 });

    await expect(service().postMessage(MOI, FIL, long)).resolves.toBeDefined();

    const ecrit = prismaMock.outboxEvent.create.mock.calls[0][0] as { data: { payload: { payload: { preview: string } } } };
    expect(ecrit.data.payload.payload.preview).toHaveLength(MESSAGING_PREVIEW_MAX);
  });

  /**
   * D61 5A réemployé : on AVERTIT sans bloquer. Le message PASSE, le drapeau est
   * posé — c'est la modération qui le lira. Bloquer casserait des usages
   * légitimes et se contournerait en écrivant « zero six ».
   */
  it("signale les coordonnées et laisse passer le message", async () => {
    filCharge();
    prismaMock.directMessage.create.mockResolvedValue({ id: MSG, authorId: MOI, body: "0612345678", flaggedContact: true, createdAt: T0 });

    const res = await service().postMessage(MOI, FIL, "appelle-moi au 06 12 34 56 78");

    expect(res.flaggedContact).toBe(true);
    expect(prismaMock.directMessage.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ flaggedContact: true }) }));
  });

  /**
   * ⚠️ ET LE REFUS DU CODE DE LIVRAISON EST SANS OBJET ICI — D338 1A se vérifie
   * en l'écrivant. Six chiffres isolés passent : il n'y a pas de deal, donc
   * aucun hash auquel les comparer. *Une garde qui n'a pas d'objet ne doit pas
   * être imitée « au cas où » : elle refuserait des messages au hasard.*
   */
  it("laisse passer six chiffres isolés : il n'y a aucun code à protéger", async () => {
    filCharge();
    prismaMock.directMessage.create.mockResolvedValue({ id: MSG, authorId: MOI, body: "742891", flaggedContact: false, createdAt: T0 });

    await expect(service().postMessage(MOI, FIL, "742891")).resolves.toMatchObject({ id: MSG });
  });

  it("refuse un tiers avec NOT_A_PARTY, sans rien écrire", async () => {
    prismaMock.directThread.findUnique.mockResolvedValue(filEnBase());

    await expect(service().postMessage(TIERS, FIL, "bonjour")).rejects.toMatchObject({ details: { code: "NOT_A_PARTY" } });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  it("refuse un bloqué, alors même que le fil lui reste lisible (BLO-01)", async () => {
    prismaMock.directThread.findUnique.mockResolvedValue(filEnBase());
    prismaMock.userBlock.findMany.mockResolvedValue([{ blockerUserId: AUTRE, blockedUserId: MOI }]);

    await expect(service().postMessage(MOI, FIL, "bonjour")).rejects.toMatchObject({ details: { code: "BLOCKED" } });
    expect(prismaMock.$transaction).not.toHaveBeenCalled();
  });

  /** Un corps qui ne contient que des caractères de contrôle est VIDE après normalisation. */
  it("refuse un corps vide après normalisation", async () => {
    prismaMock.directThread.findUnique.mockResolvedValue(filEnBase());
    prismaMock.userBlock.findMany.mockResolvedValue([]);

    const controles = String.fromCharCode(0, 7, 31) + "   ";
    await expect(service().postMessage(MOI, FIL, controles)).rejects.toMatchObject({ details: { code: "EMPTY_BODY" } });
  });

  it("répond 404 sur un fil inconnu", async () => {
    prismaMock.directThread.findUnique.mockResolvedValue(null);

    await expect(service().postMessage(MOI, FIL, "bonjour")).rejects.toMatchObject({ details: { code: "DIRECT_THREAD_NOT_FOUND" } });
  });
});

describe("markRead — le marqueur n'AVANCE que (A195)", () => {
  it("écrit dans la colonne de MON côté, jamais celle de l'autre", async () => {
    prismaMock.directThread.findUnique.mockResolvedValue(filEnBase());

    await service().markRead(MOI, FIL);

    expect(prismaMock.directThread.update).toHaveBeenCalledWith({ where: { id: FIL }, data: { [MON_COTE]: T0 } });
  });

  /**
   * ⚠️ DEUX CLIENTS DU MÊME MEMBRE : le plus lent ne doit pas ramener le
   * marqueur EN ARRIÈRE. C'est le défaut exact qu'A195 a corrigé sur la
   * conversation de deal ; il est fermé ici dès la première ligne plutôt
   * qu'après coup.
   */
  it("ne recule pas sur un marqueur déjà plus récent", async () => {
    const futur = new Date(T0.getTime() + 60_000);
    prismaMock.directThread.findUnique.mockResolvedValue(filEnBase({ [MON_COTE]: futur }));

    const res = await service().markRead(MOI, FIL);

    expect(res.at).toBe(futur.toISOString());
    expect(prismaMock.directThread.update).not.toHaveBeenCalled();
  });

  it("refuse un tiers", async () => {
    prismaMock.directThread.findUnique.mockResolvedValue(filEnBase());

    await expect(service().markRead(TIERS, FIL)).rejects.toMatchObject({ details: { code: "NOT_A_PARTY" } });
  });
});

describe("thread et list — lectures seules, et elles n'écrivent RIEN (CQS, D83)", () => {
  it("rend les messages du plus ancien au plus récent et un curseur quand il reste du passé", async () => {
    prismaMock.directThread.findUnique.mockResolvedValue(filEnBase());
    decorDeResume();
    // 51 messages rendus par la base (PAGE + 1) : le 51e dit qu'il reste du passé.
    const page = Array.from({ length: 51 }, (_v, i) => ({
      id: `msg-${i}`,
      authorId: AUTRE,
      body: `m${i}`,
      flaggedContact: false,
      createdAt: new Date(T0.getTime() - i * 1000),
    }));
    prismaMock.directMessage.findMany.mockResolvedValue(page);

    const res = await service().thread(MOI, FIL);

    expect(res.messages).toHaveLength(50);
    expect(res.messages[0].id).toBe("msg-49");
    expect(res.messages[49].id).toBe("msg-0");
    expect(res.nextCursor).toBe("msg-49");
  });

  it("ne rend aucun curseur quand la page n'est pas pleine", async () => {
    prismaMock.directThread.findUnique.mockResolvedValue(filEnBase());
    decorDeResume();
    prismaMock.directMessage.findMany.mockResolvedValue([{ id: MSG, authorId: MOI, body: "un", flaggedContact: false, createdAt: T0 }]);

    const res = await service().thread(MOI, FIL);

    expect(res.nextCursor).toBeNull();
    expect(prismaMock.directThread.update).not.toHaveBeenCalled();
  });

  it("compte les non-lus de l'AUTRE seulement, après mon marqueur", async () => {
    const hier = new Date(T0.getTime() - 86_400_000);
    prismaMock.directThread.findUnique.mockResolvedValue(filEnBase({ [MON_COTE]: hier }));
    decorDeResume();
    prismaMock.directMessage.findMany.mockResolvedValue([]);
    prismaMock.directMessage.count.mockResolvedValue(3);

    const res = await service().thread(MOI, FIL);

    expect(res.thread.unreadCount).toBe(3);
    expect(prismaMock.directMessage.count).toHaveBeenCalledWith({
      where: { threadId: FIL, authorId: { not: MOI }, createdAt: { gt: hier } },
    });
  });

  /** Sans marqueur, TOUS les messages de l'autre sont non lus : aucun filtre de date. */
  it("ne filtre pas par date quand je n'ai jamais rien lu", async () => {
    prismaMock.directThread.findUnique.mockResolvedValue(filEnBase());
    decorDeResume();
    prismaMock.directMessage.findMany.mockResolvedValue([]);

    await service().thread(MOI, FIL);

    expect(prismaMock.directMessage.count).toHaveBeenCalledWith({ where: { threadId: FIL, authorId: { not: MOI } } });
  });

  it("ferme l'écriture d'un fil bloqué sans en fermer la lecture", async () => {
    prismaMock.directThread.findUnique.mockResolvedValue(filEnBase());
    decorDeResume({ bloque: true });
    prismaMock.directMessage.findMany.mockResolvedValue([]);

    const res = await service().thread(MOI, FIL);

    expect(res.thread.canWrite).toBe(false);
    expect(res.thread.id).toBe(FIL);
  });

  /** ANO-WEB-83 (D63) — un compte effacé garde ses messages, mais pas son prénom. */
  it("nomme « Membre supprimé » une contrepartie effacée, et ferme l'écriture", async () => {
    prismaMock.directThread.findUnique.mockResolvedValue(filEnBase());
    decorDeResume({ isDeleted: true });
    prismaMock.directMessage.findMany.mockResolvedValue([]);

    const res = await service().thread(MOI, FIL);

    expect(res.thread.counterpart.firstName).toBe("Membre supprimé");
    expect(res.thread.canWrite).toBe(false);
  });

  it("liste mes fils des deux côtés de la paire, le plus actif d'abord", async () => {
    prismaMock.directThread.findMany.mockResolvedValue([filEnBase(), filEnBase({ id: "autre-fil" })]);
    decorDeResume();
    prismaMock.directMessage.count.mockResolvedValue(2);

    const res = await service().list(MOI);

    expect(res.items).toHaveLength(2);
    expect(res.totalUnread).toBe(4);
    expect(prismaMock.directThread.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { OR: [{ participantAId: MOI }, { participantBId: MOI }] },
        orderBy: [{ lastMessageAt: "desc" }, { createdAt: "desc" }],
      })
    );
  });
});
