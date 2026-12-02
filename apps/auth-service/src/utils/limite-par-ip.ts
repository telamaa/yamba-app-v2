/**
 * limite-par-ip.ts — borner une route par réseau, sans dépendance nouvelle (D158 1F, D159 1B)
 * =============================================================================================
 * Deux routes de ce service ont besoin d'un plafond par IP, et pour deux raisons différentes :
 *
 *   · `/auth/login/code/{request,resend}` — chaque appel **envoie un e-mail**, donc chaque
 *     appel coûte quelque chose à Yamba et arrive chez quelqu'un (D158 1F) ;
 *   · `/auth/register` — chaque refus `409` **révèle qu'une adresse a un compte**, en un
 *     seul appel et sans e-mail : c'est l'oracle d'énumération le moins cher du service,
 *     et il ne se ferme pas (D159 0C). On le rend donc **coûteux** (D159 1B).
 *
 * **POURQUOI UNE FABRIQUE PLUTÔT QUE DEUX COPIES.** Le second limiteur était une copie de
 * dix lignes du premier — et une règle recopiée est une règle qui divergera, le défaut que
 * D110 a payé cinquante et une fois sur une classe CSS. Ce qui doit rester identique l'est
 * ici une fois pour toutes : la **clé** (l'IP réelle du client, pas `req.ip`), le
 * regroupement IPv6, et le passage par le middleware d'erreur du dépôt.
 *
 * **CE QU'AUCUN QUOTA NE FAIT, ET QUI EST ÉCRIT POUR NE PAS L'OUBLIER** : il ne rend pas la
 * récolte impossible. Mille adresses IP coûtent quelques euros. Il la rend **vingt fois plus
 * chère par IP** que le plafond du gateway, et c'est tout ce qu'il prétend.
 */
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import type { Request, Response } from "express";
import { RateLimitError } from "@packages/error-handler";
import { ipDuClient } from "./ip-du-client";

export type LimiteParIp = {
  /** Nombre de requêtes comptées tolérées par fenêtre. */
  max: number;
  fenetreSecondes: number;
  /** `details.type` du refus — le front lit le couple type+code, jamais la phrase. */
  type: string;
  /** `details.code` du refus (A146 : il atteint le client en production). */
  code: string;
  /** Message anglais (surface publique), jamais affiché tel quel au membre (D83). */
  message: string;
  /**
   * **Ce qui COMPTE dans le quota.** Par défaut, toute requête.
   *
   * Pour `register`, seuls les refus `409` comptent : *le compteur compte exactement les
   * réponses qui révèlent quelque chose.* Un inscrit légitime (200) et quelqu'un qui se
   * trompe dans le formulaire (400) ne consomment donc rien — sans quoi le garde-fou
   * empêcherait de s'inscrire, ce qui serait plus grave que ce qu'il protège.
   */
  compte?: (req: Request, res: Response) => boolean;
};

/**
 * La clé du seau : l'IP réelle du client, regroupée par sous-réseau en IPv6.
 *
 * **Exportée pour être éprouvée directement.** Enfouie dans les options de la
 * bibliothèque, elle ne serait testable qu'en jouant le middleware entier — et c'est la
 * pièce qui décide si le quota sépare ses sujets ou les confond.
 *
 * `ipKeyGenerator` regroupe les adresses IPv6 **par sous-réseau** : sans lui, un abonné
 * qui dispose d'un /64 — le cas courant — a autant de seaux qu'il veut d'adresses, et le
 * quota ne vaut plus rien. C'est la bibliothèque elle-même qui le dit.
 */
export function cleDeLimite(req: { headers: Record<string, unknown>; ip?: string | null }): string {
  const ip = ipDuClient(req);
  // Aucune IP lisible : un seul seau partagé, avec le MÊME plafond. Jamais une chaîne
  // vide dispersée en clés distinctes, jamais un passe-droit.
  return ip ? ipKeyGenerator(ip) : "ip-inconnue";
}

export function creerLimiteParIp(limite: LimiteParIp) {
  const compte = limite.compte;
  return rateLimit({
    windowMs: limite.fenetreSecondes * 1000,
    limit: limite.max,
    keyGenerator: (req) => cleDeLimite(req),
    standardHeaders: true,
    validate: false,
    // `skipSuccessfulRequests` + `requestWasSuccessful` : la bibliothèque n'offre pas de
    // « ne compte que ceci », mais elle offre « ne compte pas ce qui a réussi » ET la
    // définition de « réussi ». On retourne donc la question — est « réussi » tout ce
    // qu'on ne veut PAS compter.
    ...(compte ? { skipSuccessfulRequests: true, requestWasSuccessful: (req: Request, res: Response) => !compte(req, res) } : {}),
    // Le refus emprunte le middleware d'erreur du dépôt : même forme, même `details.code`,
    // même capture Sentry qu'ailleurs. *Un middleware qui écrit sa propre réponse crée une
    // deuxième forme d'erreur à comprendre côté client* (ANO-API-05).
    handler: (_req, _res, next) => next(new RateLimitError(limite.message, { type: limite.type, code: limite.code })),
  });
}
