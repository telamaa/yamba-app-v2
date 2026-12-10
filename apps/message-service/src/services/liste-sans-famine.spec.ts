/**
 * liste-sans-famine.spec.ts — un fil bavard n'efface plus les autres (D260)
 * ===========================================================================
 * **LE DÉFAUT QUE CES FICHES REJOUENT, et pourquoi c'était un défaut de TRI et
 * pas seulement d'aperçu.**
 *
 * La liste des conversations promet, en commentaire, « la plus active
 * d'abord ». Trois mécanismes individuellement corrects la contredisaient
 * ensemble :
 *
 *   ① le dernier message de CHAQUE fil était tiré d'**un seul**
 *      `message.findMany({ take: 200 })` portant sur **tous** les fils ;
 *   ② `activiteDuFil` **retombe sur la date du DEAL** quand ce dernier
 *      message manque ;
 *   ③ donc un fil dont le dernier message n'entrait pas dans les deux cents
 *      se classait à la date d'acceptation de sa réservation — **à cause de ce
 *      qu'un AUTRE fil avait consommé**.
 *
 * > **Un ordre qui dépend de ce que les autres lignes ont consommé n'est pas
 * > un ordre, c'est un tirage.**
 *
 * C'est la forme de D106 : *trois mécanismes individuellement CORRECTS
 * produisent le défaut par leur composition* — et aucun ne peut être accusé
 * seul.
 *
 * ── CE QUE CES FICHES VÉRIFIENT, ET DANS QUEL ORDRE D'IMPORTANCE ────────────
 * ① **l'ORDRE servi**, parce que c'est ce que l'utilisateur voit ;
 * ② **la forme de la lecture** — un dernier message PAR fil —, parce que c'est
 *    la seule chose qui rend l'ordre indépendant des voisins ;
 * ③ **la troncature des deals**, qui décide *quelles* conversations existent.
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
jest.mock('@packages/libs/prisma', () => ({ __esModule: true, default: prismaMock }));

import { makeConversationService } from './conversation.service';

const T0 = new Date('2026-12-10T12:00:00.000Z');
const MOI = '64b0000000000000000000a1';
const AUTRE_1 = '64b0000000000000000000b1';
const AUTRE_2 = '64b0000000000000000000b2';

const settings = {
  get: async () => ({ 'messaging.writeDaysAfterEnd': 14, 'messaging.phoneRevealLeadHours': 2 }),
} as never;
const service = makeConversationService(() => T0, settings);

/** Un deal accepté il y a `jours` jours — c'est le REPLI de tri. */
function deal(id: string, contrepartie: string, jours: number) {
  const quand = new Date(T0.getTime() - jours * 86_400_000);
  return {
    id,
    status: 'PICKED_UP',
    shipperId: MOI,
    carrierId: contrepartie,
    acceptedAt: quand,
    createdAt: quand,
    completedAt: null,
    closedAt: null,
    deliveryCodeHash: null,
    trip: { originCity: 'Paris', destinationCity: 'Brazzaville', departureAt: T0 },
  };
}

function fil(id: string, dealId: string, contrepartie: string) {
  return {
    id,
    bookingId: dealId,
    shipperId: MOI,
    carrierId: contrepartie,
    shipperLastReadAt: null,
    carrierLastReadAt: null,
    shipperLastDeliveredAt: null,
    carrierLastDeliveredAt: null,
  };
}

function message(conversationId: string, minutes: number, corps: string) {
  return {
    conversationId,
    body: corps,
    authorRole: 'CARRIER',
    createdAt: new Date(T0.getTime() - minutes * 60_000),
  };
}

/**
 * **LE DÉCOR EST CALCULÉ POUR QUE LE BUG CHANGE L'ORDRE, et le premier jet ne
 * l'était pas.** Rejoué contre le défaut d'origine, il rendait le BON ordre
 * par accident : le fil affamé retombait sur une date de deal qui le laissait
 * à sa place. *Une fiche dont le bon résultat est aussi le résultat du bug ne
 * prouve rien* (D181) — elle a donc été recalculée.
 *
 * Trois dates, et leur ordre relatif est tout :
 *
 *   · `d-ancien` — deal il y a **30 j**, dernier message il y a **36 h** → il
 *     doit être EN TÊTE. C'est le fil bavard, celui qui mangeait le budget :
 *     sous le bug, il GARDE son message.
 *   · `d-recent` — deal il y a **24 h**, dernier message il y a **48 h** → il
 *     doit être SECOND. C'est le fil affamé : sous le bug, il perd son message
 *     et retombe sur la date de son deal — **24 h, soit plus récent que les
 *     36 h du premier**, et il passe devant.
 *
 * L'inversion « le plus actif est celui dont le deal est le plus vieux » est
 * conservée : sans elle, un tri qui suivrait bêtement la date du deal rendrait
 * aussi le bon ordre.
 */
beforeEach(() => {
  jest.clearAllMocks();
  prismaMock.booking.findMany.mockResolvedValue([
    deal('d-recent', AUTRE_1, 1), // deal d'hier, fil peu bavard — LA VICTIME
    deal('d-ancien', AUTRE_2, 30), // deal d'il y a un mois, fil bavard
  ]);
  prismaMock.conversation.findMany.mockResolvedValue([
    fil('f-recent', 'd-recent', AUTRE_1),
    fil('f-ancien', 'd-ancien', AUTRE_2),
  ]);
  prismaMock.user.findMany.mockResolvedValue([
    { id: AUTRE_1, isDeleted: false, firstName: 'Awa', avatar: null },
    { id: AUTRE_2, isDeleted: false, firstName: 'Lukeni', avatar: null },
  ]);
  prismaMock.meetup.findMany.mockResolvedValue([]);
  prismaMock.message.count.mockResolvedValue(0);
  // 36 h pour le bavard, 48 h pour la victime — voir le décor ci-dessus.
  prismaMock.message.findFirst.mockImplementation(async (args: { where: { conversationId: string } }) =>
    args.where.conversationId === 'f-ancien'
      ? message('f-ancien', 36 * 60, 'je suis à l’aéroport')
      : message('f-recent', 48 * 60, 'bien reçu')
  );
});

describe('D260 ① l’ordre suit l’ACTIVITÉ, pas la date du deal', () => {
  it('le fil qui a parlé en dernier passe devant, même si son deal est le plus vieux', async () => {
    const lu = await service.list(MOI);
    expect(lu.items.map((i) => i.bookingId)).toEqual(['d-ancien', 'd-recent']);
    expect(lu.items[0].lastMessage?.body).toBe('je suis à l’aéroport');
  });

  it('**ET AUCUN FIL N’EST PRIVÉ DE SON DERNIER MESSAGE** — c’est tout le lot', async () => {
    /**
     * Avec le budget partagé, un seul fil bavard consommait les deux cents
     * messages et les autres rendaient `lastMessage: null` — puis se classaient
     * à la date de leur deal. Ici chaque fil a le sien, quoi que fassent les
     * voisins.
     */
    const lu = await service.list(MOI);
    for (const item of lu.items) expect(item.lastMessage).not.toBeNull();
  });

  it('une lecture est faite PAR FIL, jamais une pour tous', async () => {
    await service.list(MOI);
    // Deux fils → deux lectures ciblées, et AUCUNE lecture groupée de messages.
    expect(prismaMock.message.findFirst).toHaveBeenCalledTimes(2);
    const ciblees = prismaMock.message.findFirst.mock.calls.map(
      (c: [{ where: { conversationId: string } }]) => c[0].where.conversationId
    );
    expect(new Set(ciblees)).toEqual(new Set(['f-recent', 'f-ancien']));
    expect(prismaMock.message.findMany).not.toHaveBeenCalled();
  });

  it('chaque lecture demande bien le DERNIER message', async () => {
    await service.list(MOI);
    for (const appel of prismaMock.message.findFirst.mock.calls) {
      expect((appel[0] as { orderBy: unknown }).orderBy).toEqual({ createdAt: 'desc' });
    }
  });
});

describe('D260 ② la troncature des deals porte un ordre', () => {
  it('elle trie sur la clé du repli — `acceptedAt` puis `createdAt`, du plus récent', async () => {
    await service.list(MOI);
    const appel = prismaMock.booking.findMany.mock.calls[0][0] as {
      orderBy: unknown;
      take: number;
    };
    expect(appel.orderBy).toEqual([{ acceptedAt: 'desc' }, { createdAt: 'desc' }]);
    expect(appel.take).toBe(100);
  });
});

describe('D260 ③ ce que le lot n’a PAS cassé', () => {
  it('un fil jamais ouvert garde sa place, et prend l’activité de son deal (D124 2A)', async () => {
    // Pas de ligne `Conversation` : le fil n'est pas matérialisé, donc aucun
    // message — le repli doit s'appliquer, c'est lui qui est légitime ici.
    prismaMock.conversation.findMany.mockResolvedValue([fil('f-ancien', 'd-ancien', AUTRE_2)]);
    const lu = await service.list(MOI);
    const jamaisOuvert = lu.items.find((i) => i.bookingId === 'd-recent');
    expect(jamaisOuvert?.id).toBeNull();
    expect(jamaisOuvert?.lastMessage).toBeNull();
    /**
     * Et il passe **DEVANT**, parce que son deal a été accepté il y a 24 h
     * quand l'autre fil n'a plus parlé depuis 36 h. **C'est le comportement
     * juste** : un fil ouvert hier EST plus récemment actif qu'un fil
     * silencieux depuis hier matin.
     *
     * Le premier jet de cette fiche attendait l'inverse — j'avais recopié
     * l'ordre du cas précédent sans refaire l'arithmétique du nouveau décor.
     * *Quand une fiche et le code divergent, on recalcule avant de choisir
     * lequel a tort.*
     */
    expect(lu.items.map((i) => i.bookingId)).toEqual(['d-recent', 'd-ancien']);
  });

  it('une liste vide reste vide, sans lecture inutile', async () => {
    prismaMock.booking.findMany.mockResolvedValue([]);
    const lu = await service.list(MOI);
    expect(lu.items).toEqual([]);
    expect(prismaMock.message.findFirst).not.toHaveBeenCalled();
  });
});
