/**
 * message.routes.ts — surface HTTP du chat (chantier F, D61)
 * ==========================================================
 * Monté sur /messages ; le gateway proxifie /api/messages/* (frontière stable : le jour où
 * ce service grossit, seul le proxy change, jamais les clients).
 *
 *  GET    /messages/conversations                       mes fils, non-lus, prochain rendez-vous
 *  GET    /messages/conversations/by-deal/:bookingId    le fil d'un deal (créé à la demande)
 *  GET    /messages/conversations/:id                   le fil paginé
 *  POST   /messages/conversations/:id/messages          écrire (gardes code et coordonnées)
 *  POST   /messages/conversations/:id/read              marquer lu
 *  POST   /messages/conversations/receipts              un LOT d'accusés (remise + lecture, D181)
 *  POST   /messages/conversations/:id/meetups           proposer un rendez-vous
 *  POST   /messages/conversations/:id/meetups/:mid/accept
 *  POST   /messages/conversations/:id/phone             révéler le numéro (2 h avant)
 *  POST   /messages/conversations/:id/messages/:mid/report   signaler un message (F-PR3)
 *  GET    /messages/quick-replies                       réponses rapides dans la langue du lecteur
 *
 * D338 (R56.2) — LE FIL DIRECT, sans deal, sous son PROPRE préfixe :
 *
 *  GET    /messages/direct                              mes fils directs
 *  POST   /messages/direct                              ouvrir — ou retrouver — le fil avec un membre
 *  GET    /messages/direct/:id                           le fil paginé
 *  POST   /messages/direct/:id/messages                 écrire
 *  POST   /messages/direct/:id/read                     marquer lu
 *
 * ⚠️ **`/direct` n'est PAS sous `/conversations`**, et ce n'est pas une question
 * de goût : un fil direct n'est pas une `Conversation` (D338). Le ranger sous le
 * même préfixe inviterait à lui appliquer les gardes du deal — *une URL est la
 * première documentation d'un modèle.*
 */
import { Router } from "express";
import isAuthenticated from "@packages/middleware/isAuthenticated";
// D56 2A — un compte RESTREINT ou SUSPENDU n'OUVRE ni n'ÉCRIT dans un fil
// direct. Il garde la LECTURE : lui retirer ses fils ouverts serait une
// sanction que personne n'a décidée (BLO-01, même esprit).
import requireActiveAccount from "@packages/middleware/requireActiveAccount";
import { makeMessageController } from "../controllers/message.controller";
import { makeConversationService } from "../services/conversation.service";
import { makeFilDirectController } from "../controllers/fil-direct.controller";
import { makeFilDirectService } from "../services/fil-direct.service";

const router = Router();
export const conversationService = makeConversationService();
const controller = makeMessageController(conversationService);
export const filDirectService = makeFilDirectService();
const filDirect = makeFilDirectController(filDirectService);

router.get("/quick-replies", isAuthenticated, controller.quickReplies);
router.get("/conversations", isAuthenticated, controller.list);
// Avant /conversations/:id — sinon « by-deal » serait pris pour un identifiant.
router.get("/conversations/by-deal/:bookingId", isAuthenticated, controller.byDeal);
router.get("/conversations/:id", isAuthenticated, controller.thread);
// D181 — AVANT les routes à paramètre, par discipline et non par nécessité : aucune
// route POST d'un seul segment n'existe aujourd'hui après /conversations, donc rien ne
// collisionne — mais le jour où l'une arrive, c'est ici que la règle doit déjà être
// écrite. Le précédent « by-deal » ci-dessus dit exactement pourquoi.
router.post("/conversations/receipts", isAuthenticated, controller.submitReceipts);
router.post("/conversations/:id/messages", isAuthenticated, controller.postMessage);
router.post("/conversations/:id/read", isAuthenticated, controller.markRead);
router.post("/conversations/:id/meetups", isAuthenticated, controller.proposeMeetup);
router.post("/conversations/:id/meetups/:meetupId/accept", isAuthenticated, controller.acceptMeetup);
router.post("/conversations/:id/phone", isAuthenticated, controller.revealPhone);
router.post("/conversations/:id/messages/:messageId/report", isAuthenticated, controller.reportMessage);

// D338 (R56.2) — le fil direct, sous son propre préfixe. Aucune route
// `/messages/:quelquechose` n'existe, donc « direct » ne peut aujourd'hui être
// pris pour un identifiant ; le jour où l'une arrive, elle se déclare APRÈS —
// c'est ce que « by-deal » a appris plus haut.
router.get("/direct", isAuthenticated, filDirect.list);
router.post("/direct", isAuthenticated, requireActiveAccount, filDirect.open);
router.get("/direct/:id", isAuthenticated, filDirect.thread);
router.post("/direct/:id/messages", isAuthenticated, requireActiveAccount, filDirect.postMessage);
router.post("/direct/:id/read", isAuthenticated, filDirect.markRead);

export default router;
