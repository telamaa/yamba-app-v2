/**
 * fil-direct.service.ts — ouvrir, retrouver, écrire : le fil DIRECT (D338, R56.2)
 * ==============================================================================
 * Le message-service POSSÈDE `DirectThread` et `DirectMessage`. Il LIT le `User`
 * et le `UserBlock` (base partagée, lectures croisées autorisées) et n'écrit
 * jamais dans le domaine d'un autre service (D54 2A) — le blocage, notamment,
 * se POSE dans auth-service et se LIT ici.
 *
 * ── CE QUE CE SERVICE NE FAIT PAS, ET CE N'EST PAS UN OUBLI ─────────────────
 * **Il n'écrit AUCUN événement outbox, contrairement à `conversation.service`,
 * et c'est une dérogation ASSUMÉE à D2** (« aucun changement d'état sans
 * événement outbox dans la MÊME transaction »). Trois mesures, et aucune des
 * trois n'autorisait à l'écrire :
 *
 *  ① **le relais de ce service ne draine QUE `aggregateType: "conversation"`**
 *    (`messaging-relay.ts:132`) et le cron de purge ne supprime que les
 *    événements PUBLIÉS : un événement `direct_thread` s'accumulerait **pour
 *    toujours**, sans lecteur et sans purge. *Un événement que personne ne
 *    draine n'est pas une trace, c'est une fuite* ;
 *  ② le ranger sous `aggregateType: "conversation"` demanderait de remplir
 *    `bookingId`, `shipperId` et `carrierId`, **tous requis** par
 *    `basePayload` : il faudrait MENTIR dans l'enveloppe pour satisfaire un
 *    filtre de relais — exactement les deux significations sous un même nom que
 *    D338 écarte ;
 *  ③ le consommateur de `messaging-events` parse au contrat et marque FAILED
 *    tout type inconnu : un `eventType` nouveau produirait **une ligne d'échec
 *    par message envoyé**.
 *
 * Étendre le relais, l'union d'événements et le consommateur, **c'est décider la
 * notification d'un premier message d'inconnu** — ce que D338 1F laisse
 * explicitement ouvert. *On ne décide pas une architecture par le chemin le plus
 * court vers une règle de forme.* La dérogation a donc été proposée au registre
 * plutôt qu'écrite en silence, et rien ici ne dépend d'elle : aucune projection
 * inter-services ne lit le fil direct aujourd'hui.
 *
 * ── ⚠️ D339 EST **ACCEPTÉE** DEPUIS LE 16/12/2026, ET SOUS CONDITION ─────────
 * L'arbitrage (R56.5) retient la dérogation, mais il a trouvé ce que le § 1D ne
 * voyait pas : l'entrée se déclarait tenable *« parce que aucune projection
 * inter-services ne lit le fil direct »* — **et ne disait rien du
 * DESTINATAIRE**. Or, sans événement, il n'y a **aucune notification** : sur le
 * site, écrire à un inconnu ne produisait strictement **aucun signal**. *Un fil
 * qu'on peut ouvrir vers n'importe qui, et dont le destinataire n'est averti par
 * rien, n'est pas une dérogation tenable : c'est une fonctionnalité qui échoue
 * en silence.*
 *
 * L'acceptation est donc **conditionnée à la pastille in-app**, payée par R56.5
 * sur les deux fronts. Et la dérogation meurt à **deux** déclencheurs : au
 * premier consommateur inter-services (on **ouvre un agrégat** `direct_thread`
 * avec son filtre, sa branche et sa purge dans le même lot), **et** le jour où
 * le signal doit sortir de l'app — une poussée, un e-mail. *Une pastille se
 * CALCULE à la lecture ; une notification s'ÉMET.*
 *
 * ── CE QUI EST TENU ICI ─────────────────────────────────────────────────────
 *  · la paire est TRIÉE avant écriture, donc l'unicité est vraie (D338 1C) ;
 *  · la collision `P2002` se RELIT, elle ne devient pas un 500 (A195) ;
 *  · les trois verrous d'abus de D338 1E, dont deux sont des lectures et un est
 *    structurel ;
 *  · 403 et non 404 quand le fil existe mais que l'appelant n'y est pas — on ne
 *    révèle pas l'existence d'une ressource, mais on ne la nie pas non plus à
 *    celui qui en connaît l'identifiant par un autre chemin.
 */
import prisma from "@packages/libs/prisma";
import { withWriteConflictRetry } from "@packages/libs/prisma/write-conflict-retry";
import { affaireBloquee, type BlocageDb } from "@packages/libs/blocage/load"; // D244
import { ForbiddenError, NotFoundError, ValidationError } from "@packages/error-handler";
import {
  DIRECT_MESSAGES_PAGE_SIZE,
  MESSAGING_PREVIEW_MAX,
  MessagingDomainEventSchema,
  type DirectMessage as DirectMessageDto,
  type DirectThreadListResponse,
  type DirectThreadResponse,
  type DirectThreadSummary,
} from "@packages/api-contracts";
import { platformSettings } from "@packages/libs/settings/default";
import type { SettingsReader } from "@packages/libs/settings";
import { detectContactInfo, normalizeBody } from "../lib/message-guard.rules";
import { nomDeLaContrepartie } from "../lib/counterpart-label";
import {
  contrepartieDuFil,
  cotePourLeLecteur,
  debutDeLaFenetre,
  paireTriee,
  peutEcrire,
  verdictDOuverture,
  type RefusDOuverture,
} from "../lib/fil-direct.rules";

/** Les champs du fil dont tous les gestes ont besoin : une seule définition, une seule vérité. */
const THREAD_SELECT = {
  id: true,
  participantAId: true,
  participantBId: true,
  openedById: true,
  participantALastReadAt: true,
  participantBLastReadAt: true,
  createdAt: true,
} as const;

type ThreadRow = {
  id: string;
  participantAId: string;
  participantBId: string;
  openedById: string;
  participantALastReadAt: Date | null;
  participantBLastReadAt: Date | null;
  createdAt: Date;
};

const COUNTERPART_SELECT = { id: true, isDeleted: true, firstName: true, avatar: { select: { url: true } } } as const;
type CounterpartRow = { id: string; isDeleted: boolean | null; firstName: string | null; avatar: { url: string | null } | null };

/**
 * La lecture des blocages prend un Prisma INJECTÉ, typé au minimum dont elle a
 * besoin, pour que ses fiches se jouent sans base. La conversion est donc
 * attendue — elle est écrite UNE fois ici plutôt qu'à chacun des trois appels
 * (les trois autres services la répètent sur place : `deal-request.service`,
 * `trip-search.controller`, `user-public.controller`).
 */
const blocages = prisma as unknown as BlocageDb;

/** A195 — « ce document existe déjà » : deux requêtes ont lu la MÊME absence, la base tranche. */
const estCollisionUnique = (e: unknown): boolean =>
  typeof e === "object" && e !== null && (e as { code?: string }).code === "P2002";

/**
 * Un refus de règle devient une erreur HTTP, **et le code arrive au client**
 * (A146). La correspondance est écrite UNE fois : un refus qui choisirait son
 * statut sur place finirait par en avoir deux.
 *
 * `BLOCKED` répond **403, pas 404** : un 404 apprendrait, par comparaison avec
 * la réponse d'un membre inexistant, qu'il n'y a pas de blocage ailleurs.
 */
function erreurPour(code: RefusDOuverture): Error {
  switch (code) {
    case "INVALID_TARGET":
      return new ValidationError("A member id is required.", { code });
    case "SELF_TARGET":
      return new ValidationError("You cannot open a thread with yourself.", { code });
    case "TARGET_NOT_FOUND":
      return new NotFoundError("Member not found.", { code });
    case "BLOCKED":
      // Refus NEUTRE, dans les deux sens (BLO-02 / SIG-04) : jamais « vous êtes bloqué ».
      return new ForbiddenError("This conversation is not available.", { code });
    case "DAILY_LIMIT_REACHED":
      return new ForbiddenError("You have opened too many new conversations recently.", { code });
    case "NOT_A_PARTY":
      return new ForbiddenError("You are not a party to this thread.", { code });
  }
}

export function makeFilDirectService(clock: () => Date = () => new Date(), settings: SettingsReader = platformSettings()) {
  /** Le fil par son identifiant, avec le côté de l'appelant — 403 s'il n'y est pas. */
  async function chargerLeFil(userId: string, threadId: string): Promise<{ fil: ThreadRow; cote: "A" | "B" }> {
    const fil = (await prisma.directThread.findUnique({ where: { id: threadId }, select: THREAD_SELECT })) as ThreadRow | null;
    if (!fil) throw new NotFoundError("Thread not found.", { code: "DIRECT_THREAD_NOT_FOUND" });
    const cote = cotePourLeLecteur(fil, userId);
    if (cote === null) throw erreurPour("NOT_A_PARTY");
    return { fil, cote };
  }

  /** Le marqueur de lecture de CE lecteur — la colonne dépend de son côté, jamais de son rôle. */
  const luPar = (fil: ThreadRow, cote: "A" | "B"): Date | null =>
    cote === "A" ? fil.participantALastReadAt : fil.participantBLastReadAt;

  async function resumeDuFil(fil: ThreadRow, userId: string, cote: "A" | "B"): Promise<DirectThreadSummary> {
    const autreId = contrepartieDuFil(fil, userId) as string;
    const monMarqueur = luPar(fil, cote);
    const [autre, dernier, nonLus, bloque] = await Promise.all([
      prisma.user.findUnique({ where: { id: autreId }, select: COUNTERPART_SELECT }) as Promise<CounterpartRow | null>,
      prisma.directMessage.findFirst({ where: { threadId: fil.id }, orderBy: { createdAt: "desc" }, select: { body: true, authorId: true, createdAt: true } }),
      prisma.directMessage.count({
        where: {
          threadId: fil.id,
          authorId: { not: userId },
          ...(monMarqueur ? { createdAt: { gt: monMarqueur } } : {}),
        },
      }),
      affaireBloquee(blocages, userId, autreId),
    ]);
    return {
      id: fil.id,
      counterpart: { id: autre?.id ?? autreId, firstName: nomDeLaContrepartie(autre), avatarUrl: autre?.avatar?.url ?? null },
      lastMessage: dernier ? { body: dernier.body, authorId: dernier.authorId, createdAt: dernier.createdAt.toISOString() } : null,
      unreadCount: nonLus,
      // Le marqueur de l'AUTRE : celui de son côté à lui, pas celui du mien.
      counterpartLastReadAt: (cote === "A" ? fil.participantBLastReadAt : fil.participantALastReadAt)?.toISOString() ?? null,
      // BLO-01 — le blocage vaut pour la SUITE : le fil reste lisible, l'écriture se ferme.
      canWrite: !bloque && !autre?.isDeleted,
      createdAt: fil.createdAt.toISOString(),
    };
  }

  const toDto = (m: { id: string; authorId: string; body: string; flaggedContact: boolean; createdAt: Date }): DirectMessageDto => ({
    id: m.id,
    authorId: m.authorId,
    body: m.body,
    flaggedContact: m.flaggedContact,
    createdAt: m.createdAt.toISOString(),
  });

  return {
    /**
     * OUVRIR — ou RETROUVER. Le geste est idempotent, et c'est ce qui permet au
     * bouton « Discuter avec X » de n'avoir qu'un seul comportement.
     *
     * ⚠️ **L'ordre des lectures suit l'ordre des refus**, pas l'inverse : on lit
     * le blocage et le fil existant AVANT de compter le plafond, parce qu'un fil
     * retrouvé ne consomme rien (D338 1E, § `verdictDOuverture`).
     */
    async ouvrir(userId: string, memberId: string): Promise<DirectThreadResponse> {
      const maintenant = clock();
      const paire = paireTriee(userId, memberId);
      const [bloque, existant, cible] = await Promise.all([
        affaireBloquee(blocages, userId, memberId),
        prisma.directThread.findUnique({
          where: { participantAId_participantBId: { participantAId: paire.participantAId, participantBId: paire.participantBId } },
          select: THREAD_SELECT,
        }) as Promise<ThreadRow | null>,
        prisma.user.findUnique({ where: { id: memberId }, select: { id: true, isDeleted: true, accountStatus: true } }),
      ]);

      // Le plafond ne se compte QUE si l'on s'apprête à ouvrir : compter d'abord
      // ferait une lecture de plus sur le chemin le plus fréquent (retrouver).
      const plafond = (await settings.get())["messaging.directThreadsPerDay"];
      const ouvertsDansLaFenetre = existant
        ? 0
        : await prisma.directThread.count({ where: { openedById: userId, createdAt: { gte: debutDeLaFenetre(maintenant) } } });

      const verdict = verdictDOuverture({
        moi: userId,
        cible: memberId,
        // Un compte effacé ou suspendu ne reçoit rien. `accountStatus` ABSENT se
        // lit comme ACTIVE : le champ est requis-à-défaut, et un document écrit
        // avant son ajout n'est matché par aucun filtre (piège §6.5).
        cibleJoignable: Boolean(cible) && !cible?.isDeleted && cible?.accountStatus !== "SUSPENDED",
        bloque,
        filExistant: existant !== null,
        ouvertsDansLaFenetre,
        plafond,
      });
      if (!verdict.ouvert) throw erreurPour(verdict.code);

      let fil = existant;
      if (!fil) {
        try {
          fil = (await prisma.directThread.create({
            data: {
              participantAId: paire.participantAId,
              participantBId: paire.participantBId,
              openedById: userId,
              // Piège §6.5 — les optionnels sont POSÉS, jamais omis : un champ
              // absent n'est matché par aucun filtre, `not` compris.
              lastMessageAt: null,
              lastMessageAuthorId: null,
              participantALastReadAt: null,
              participantBLastReadAt: null,
            },
            select: THREAD_SELECT,
          })) as ThreadRow;
        } catch (e) {
          // A195 — les deux membres cliquent à la même seconde : la paire est
          // UNIQUE, l'un crée, l'autre relit. Le fil est le même, personne ne
          // voit une erreur.
          if (!estCollisionUnique(e)) throw e;
          fil = (await prisma.directThread.findUniqueOrThrow({
            where: { participantAId_participantBId: { participantAId: paire.participantAId, participantBId: paire.participantBId } },
            select: THREAD_SELECT,
          })) as ThreadRow;
        }
      }

      const cote = cotePourLeLecteur(fil, userId) as "A" | "B";
      return { thread: await resumeDuFil(fil, userId, cote), messages: [], nextCursor: null };
    },

    /** Mes fils directs, le plus actif d'abord. Cette lecture n'écrit rien (CQS, D83). */
    async list(userId: string): Promise<DirectThreadListResponse> {
      const rows = (await prisma.directThread.findMany({
        where: { OR: [{ participantAId: userId }, { participantBId: userId }] },
        orderBy: [{ lastMessageAt: "desc" }, { createdAt: "desc" }],
        select: THREAD_SELECT,
      })) as ThreadRow[];
      const items = await Promise.all(
        rows.map((fil) => resumeDuFil(fil, userId, cotePourLeLecteur(fil, userId) as "A" | "B"))
      );
      return { items, totalUnread: items.reduce((n, i) => n + i.unreadCount, 0) };
    },

    /** Le fil paginé : du plus ancien au plus récent, le curseur remonte le temps. */
    async thread(userId: string, threadId: string, cursor?: string): Promise<DirectThreadResponse> {
      const { fil, cote } = await chargerLeFil(userId, threadId);
      const page = await prisma.directMessage.findMany({
        where: { threadId: fil.id },
        orderBy: { createdAt: "desc" },
        take: DIRECT_MESSAGES_PAGE_SIZE + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      const aSuivre = page.length > DIRECT_MESSAGES_PAGE_SIZE;
      const tranche = aSuivre ? page.slice(0, DIRECT_MESSAGES_PAGE_SIZE) : page;
      return {
        thread: await resumeDuFil(fil, userId, cote),
        messages: tranche.slice().reverse().map(toDto),
        nextCursor: aSuivre ? tranche[tranche.length - 1].id : null,
      };
    },

    /**
     * ÉCRIRE. La seule condition est d'être dans le fil et de ne pas être bloqué
     * — la demande d'origine de R56, bornée par le verrou ① de D338 1E.
     *
     * Le message et le `lastMessageAt` du fil tombent ou passent ENSEMBLE : sans
     * cela, un message existerait sans remonter la liste, donc sans exister pour
     * l'autre. Rejoué sur conflit d'écriture (A195) : le fil est le document que
     * deux messages simultanés se disputent.
     */
    async postMessage(userId: string, threadId: string, body: string): Promise<DirectMessageDto> {
      const maintenant = clock();
      const { fil } = await chargerLeFil(userId, threadId);
      const autreId = contrepartieDuFil(fil, userId) as string;
      const bloque = await affaireBloquee(blocages, userId, autreId);
      const verdict = peutEcrire({ estParticipant: true, bloque });
      if (!verdict.ouvert) throw erreurPour(verdict.code);

      const corps = normalizeBody(body);
      if (!corps) throw new ValidationError("A message body is required.", { code: "EMPTY_BODY" });
      // D61 5A réemployé : on AVERTIT sans bloquer. Le refus du code de livraison,
      // lui, est sans objet — il se compare au hash DU DEAL, et il n'y a pas de deal.
      const { flagged } = detectContactInfo(corps);

      const cree = await withWriteConflictRetry(() =>
        prisma.$transaction(async (tx) => {
          const message = await tx.directMessage.create({
            data: { threadId: fil.id, authorId: userId, body: corps, flaggedContact: flagged },
            select: { id: true, authorId: true, body: true, flaggedContact: true, createdAt: true },
          });
          await tx.directThread.update({ where: { id: fil.id }, data: { lastMessageAt: maintenant, lastMessageAuthorId: userId } });
          /**
           * **D340 — L'ÉVÉNEMENT, DANS LA MÊME TRANSACTION. LA DÉROGATION À D2 CESSE.**
           *
           * R56.2 n'en écrivait aucun, et c'était une dérogation assumée (D339, acceptée le 16/12
           * *sous condition*) : le relais ne drainait que `conversation`, l'enveloppe du deal
           * exigeait des champs qu'il aurait fallu inventer, et le consommateur marquait `FAILED`
           * tout type inconnu. **Les trois pièces sont posées dans ce lot** — filtre de relais,
           * branche de consommateur, purge —, donc l'événement peut exister.
           *
           * ⚠️ **Validé au contrat AVANT écriture**, comme le fil de deal : *un payload invalide
           * est un bug de writer*, et il doit tomber ici plutôt que d'empoisonner le relais.
           *
           * L'aperçu est borné par le contrat (140) ; on le coupe ici parce que *dépasser la
           * borne ferait échouer l'envoi du message entier pour un détail d'affichage.*
           */
          const evenement = MessagingDomainEventSchema.parse({
            aggregateType: "direct_thread",
            aggregateId: fil.id,
            occurredAt: maintenant.toISOString(),
            correlationId: null,
            schemaVersion: 1,
            eventType: "direct_thread.message_posted",
            payload: {
              threadId: fil.id,
              authorId: userId,
              // Le destinataire est l'AUTRE : l'auteur sait ce qu'il vient d'écrire.
              recipientId: autreId,
              messageId: message.id,
              preview: corps.slice(0, MESSAGING_PREVIEW_MAX),
            },
          });
          await tx.outboxEvent.create({
            data: {
              aggregateType: evenement.aggregateType,
              aggregateId: evenement.aggregateId,
              eventType: evenement.eventType,
              payload: evenement as never,
              correlationId: null,
              occurredAt: maintenant,
              publishedAt: null,
              attempts: 0,
            },
          });
          return message;
        })
      );
      return toDto(cree as { id: string; authorId: string; body: string; flaggedContact: boolean; createdAt: Date });
    },

    /**
     * Marquer lu. L'écriture n'AVANCE que (A195) : un appel rejoué est un no-op,
     * et « marquer lu » marque tous les précédents **par construction**, puisque
     * le marqueur est un instant et non un accusé par message (D181).
     */
    async markRead(userId: string, threadId: string): Promise<{ at: string }> {
      const maintenant = clock();
      const { fil, cote } = await chargerLeFil(userId, threadId);
      const champ = cote === "A" ? "participantALastReadAt" : "participantBLastReadAt";
      const actuel = luPar(fil, cote);
      if (actuel && actuel.getTime() >= maintenant.getTime()) return { at: actuel.toISOString() };
      await withWriteConflictRetry(() => prisma.directThread.update({ where: { id: fil.id }, data: { [champ]: maintenant } }));
      return { at: maintenant.toISOString() };
    },
  };
}

export type FilDirectService = ReturnType<typeof makeFilDirectService>;
