/**
 * sudo.ts — la fenêtre sudo liée à la session courante (D65 1A, SES-03)
 * =====================================================================
 * `sudo:<userId>:<jti>` en Redis, TTL 15 min, ouverte par un code email vérifié. Un geste
 * sensible sans fenêtre répond 403 `SUDO_REQUIRED` : le front ouvre la porte puis rejoue.
 * Le client Redis est injectable (un Map suffit en test).
 */
import jwt from "jsonwebtoken";
import type { Request } from "express";
import redisClient from "@packages/libs/redis";
import { SUDO_WINDOW_MINUTES } from "@packages/api-contracts";
import { ForbiddenError } from "@packages/error-handler";

export type SudoStore = { set(key: string, value: string, mode: "EX", seconds: number): Promise<unknown>; ttl(key: string): Promise<number>; del(key: string): Promise<unknown> };
export const sudoKey = (userId: string, jti: string) => `sudo:${userId}:${jti}`;

/**
 * Le `jti` de la session courante.
 *
 * **D200 — IL SE LISAIT DANS UN CANAL QUE LE TÉLÉPHONE N'EMPRUNTE PAS.**
 *
 * Cette fonction ne regardait que le cookie `refresh_token`. Le site en pose
 * un ; le téléphone, non — il porte un **Bearer** (A201, `client.ts` : « Bearer
 * au lieu des cookies »). Sans `jti`, `verifySudo` répond **401 `NO_SESSION`**
 * *avant même de regarder le code*, et les trois écrans sensibles du téléphone
 * — Versements, Sécurité, Suppression de compte — ne pouvaient pas ouvrir leur
 * fenêtre. Reproduit contre le serveur, session vivante à l'appui.
 *
 * ── CE QU'ON LIT MAINTENANT, ET POURQUOI C'EST LE BON JETON ─────────────────
 * Le jeton d'**accès** porte le `jti` de sa session depuis ANO-API-07 — c'est
 * ce qui permet à `isAuthenticated` de couper l'accès dès qu'une session est
 * révoquée (`refresh_jti:<userId>:<jti>`). C'est donc le MÊME identifiant que
 * celui du refresh, et il voyage par les deux canaux que la plateforme
 * accepte : cookie `access_token` ou en-tête `Bearer`. *Une donnée que l'on
 * possède déjà ne se redemande pas par un autre canal.*
 *
 * L'extraction est volontairement **la même que celle du middleware**
 * (`packages/middleware/isAuthenticated.ts`) : deux lectures de session qui
 * divergeraient d'un canal, c'est précisément le défaut que ce lot corrige.
 *
 * Le cookie refresh reste en **repli** : il ne coûte rien, il couvre un appel
 * qui arriverait sans jeton d'accès lisible, et il garantit que le site ne
 * change pas de comportement.
 */
export function currentMemberJti(req: Request): string | null {
  const porteur = req.headers?.authorization?.startsWith("Bearer ")
    ? req.headers.authorization.slice("Bearer ".length)
    : null;

  const candidats: ReadonlyArray<[string | undefined, string | undefined]> = [
    // ① l'accès — cookie (site) ou Bearer (téléphone), même secret.
    [req.cookies?.["access_token"], process.env.ACCESS_TOKEN_SECRET],
    [porteur ?? undefined, process.env.ACCESS_TOKEN_SECRET],
    // ② le refus de repli : le refresh en cookie, comme avant D200.
    [req.cookies?.["refresh_token"], process.env.REFRESH_TOKEN_SECRET],
  ];

  for (const [token, secret] of candidats) {
    if (!token || !secret) continue;
    try {
      const jti = (jwt.verify(token, secret) as { jti?: string }).jti;
      if (typeof jti === "string" && jti.length > 0) return jti;
    } catch {
      // Jeton illisible ou signé d'un autre secret : on essaie le suivant.
      // *Un candidat qui échoue n'est pas une absence de session.*
    }
  }

  return null;
}

export async function openSudoWindow(store: SudoStore, userId: string, jti: string, minutes: number = SUDO_WINDOW_MINUTES): Promise<Date> {
  await store.set(sudoKey(userId, jti), "1", "EX", minutes * 60);
  return new Date(Date.now() + minutes * 60_000);
}

export async function sudoStatus(store: SudoStore, userId: string, jti: string | null): Promise<{ active: boolean; expiresAt: string | null }> {
  if (!jti) return { active: false, expiresAt: null };
  const ttl = await store.ttl(sudoKey(userId, jti));
  return ttl > 0 ? { active: true, expiresAt: new Date(Date.now() + ttl * 1000).toISOString() } : { active: false, expiresAt: null };
}

export async function closeSudoWindow(store: SudoStore, userId: string, jti: string): Promise<void> {
  await store.del(sudoKey(userId, jti));
}

/** 403 typé si la fenêtre n'est pas ouverte pour CETTE session. */
export async function requireSudo(req: Request & { user?: { id: string } }, store: SudoStore = redisClient as unknown as SudoStore): Promise<string> {
  const userId = req.user?.id;
  const jti = currentMemberJti(req);
  if (!userId || !jti) throw new ForbiddenError("Sudo required: confirm with the code sent by email.", { code: "SUDO_REQUIRED" });
  const status = await sudoStatus(store, userId, jti);
  if (!status.active) {
    const err = new ForbiddenError("Sudo required: confirm with the code sent by email.", { code: "SUDO_REQUIRED" });
    (err as ForbiddenError & { details?: unknown }).details = { code: "SUDO_REQUIRED", windowMinutes: SUDO_WINDOW_MINUTES };
    throw err;
  }
  return jti;
}
