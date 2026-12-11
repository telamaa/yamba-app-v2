/**
 * auth-login-code.controller.ts — se connecter par code e-mail (D158, PR 1)
 * ==========================================================================
 * Trois routes : demander un code, le vérifier, en redemander un. **Aucun compte n'est
 * créé ici** (D158 1A) et **aucune session d'un autre genre n'est ouverte** (1I) : c'est
 * `issueSession` qui ouvre, comme pour le mot de passe, la connexion tierce et la clé
 * d'accès — même `jti`, même inactivité, même révocation, même e-mail de nouvel appareil.
 *
 * ── LE NIVEAU DE CE CHEMIN EST ÉCRIT, PAS SUPPOSÉ (D158 0B) ────────────────────────────
 * Ce mode est de niveau **AAL1**. Il ne compte jamais comme second facteur, il n'ouvre
 * **aucune fenêtre sudo** (les scopes OTP sont séparés : un geste sensible redemande son
 * propre code), et il ne remplace pas la clé d'accès là où elle existe. *Un mode d'entrée
 * dont on ne nomme pas le niveau finit par servir de preuve pour autre chose.*
 *
 * ── CE QUE LA RÉPONSE DE `request` NE DIT JAMAIS ───────────────────────────────────────
 * Une adresse inconnue reçoit **le même corps, le même statut, le même `expiresAt` et le
 * même temps de réponse** qu'une adresse connue (1B). Trois conséquences dans le code :
 *   · le travail part en arrière-plan (`envoyerSansRienReveler`, ANO-API-08) — la réponse
 *     ne dépend donc ni de l'envoi, ni d'un verrou, ni d'une panne du fournisseur ;
 *   · `expiresAt` est calculé indépendamment de l'envoi (D157 1E) : **la PRÉSENCE d'un
 *     champ est un canal d'information autant que sa valeur** ;
 *   · le parcours avance **quand même** vers l'écran de saisie — l'absence d'écran *est*
 *     la fuite.
 *
 * ── ET CE QUE `verify` REFUSE, DANS CET ORDRE ──────────────────────────────────────────
 * ① Le code (temps constant, barème d'échecs partagé — `otp-policy.ts`) ;
 * ② puis seulement, le compte : suspendu → **`ACCOUNT_SUSPENDED`, le même code que la
 *    connexion par mot de passe** (1C, ANO-ADM-09 — *on ne crée pas une sémantique de
 *    refus par porte d'entrée*) ; effacé → traité **exactement** comme une adresse
 *    inconnue.
 * Taire l'e-mail d'un compte suspendu révélerait la sanction à qui tape l'adresse : il
 * part donc, et c'est la session qui est refusée après.
 */
import type { Request, Response, NextFunction } from "express";
import prisma from "@packages/libs/prisma";
import { AuthError, ValidationError } from "@packages/error-handler";
import { effectiveAccountStatus, type SanctionState } from "@packages/middleware/account-status";
import redis from "@packages/libs/redis";

import {
  expirationDuCode,
  loginCodeLockSeconds,
  normalizeEmail,
  sendLoginCodeOtp,
  verifyLoginCodeOtp,
} from "../utils/auth.helper";
import { langueDeLEnvoi } from "../utils/langue-de-lenvoi";
import { verdictDeRenvoi } from "../utils/login-code-policy";
import { ipDuClient } from "../utils/ip-du-client";
import { enregistrerUnEnvoi, lireLEtatDesEnvois, oublierLesEnvois, premierBlocageDeLaFenetre } from "../services/login-code.store";
import { journaliserAuth } from "../services/member-auth-journal";
import { envoyerSansRienReveler, issueSession, sessionMetaOf } from "./auth.controller";
import { notifyNewSignIn } from "../utils/notify-sign-in"; // D78
import { describeUserAgent } from "../utils/session-device";
import { resolveTokenDelivery, sessionTokensBody } from "../utils/token-delivery"; // A201

/**
 * Le destinataire possible d'un code, ou `null`.
 *
 * **Trois exclusions, et chacune a déjà coûté quelque chose dans ce dépôt** : un compte
 * effacé (`isDeleted`) est traité exactement comme une adresse inconnue (D158 1C) ; une
 * adresse en liste de suppression après un rebond dur ou une plainte ne reçoit plus rien
 * (D35 — *tout résolveur de destinataire qui l'oublie est un bug*) ; et le filtre Mongo
 * est écrit en `OR` avec `isSet` parce qu'un champ **absent** n'est matché par aucun
 * filtre Prisma+Mongo, `not` compris (piège payé sept fois).
 */
async function destinatairePossible(emailKey: string) {
  return prisma.user.findFirst({
    where: {
      emailNormalized: emailKey,
      isDeleted: false,
      OR: [{ emailSuppressedAt: null }, { emailSuppressedAt: { isSet: false } }],
    },
  });
}

/**
 * Demander un code, ou en redemander un.
 *
 * **Les deux routes font la même chose, et ce n'est pas un oubli.** `/request` et
 * `/resend` existent parce que l'écran a deux gestes (« Envoyer le code » et « Renvoyer »)
 * et parce que la surface « mot de passe oublié » a déjà cette forme depuis D45 ; mais
 * côté serveur, distinguer les deux n'apporterait aucune garantie : un renvoi n'est qu'un
 * envoi de plus, et c'est le barème (`login-code-policy.ts`) qui en décide, pas le nom de
 * l'URL. *Deux routes qui se comporteraient DIFFÉREMMENT pour la même demande seraient
 * deux barèmes à maintenir, donc deux occasions de divergence.* Seul le libellé du
 * journal technique change, pour lire les traces.
 */
function demanderUnCode(contexte: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email } = req.body as { email?: string };
      if (!email) return next(new ValidationError("Email is required!", { code: "MISSING_FIELDS" }));

      const emailKey = normalizeEmail(String(email));
      const user = await destinatairePossible(emailKey);

      if (user) {
        // R20 / D273 — la langue du COMPTE, pas celle de l'appareil. Mesuré
        // inversé le 11/12 : un compte anglais recevait son code en français.
        const locale = langueDeLEnvoi(user, req.headers);
        const meta = sessionMetaOf(req);
        const ip = ipDuClient(req);
        envoyerSansRienReveler(async () => {
          // Un verrou de saisie est actif : un code de plus serait un e-mail que son
          // destinataire ne pourra pas saisir — payé par Yamba, et reçu par quelqu'un
          // qu'on vient précisément d'alerter.
          const verrou = await loginCodeLockSeconds(emailKey);
          if (verrou > 0) return;

          const maintenant = Date.now();
          const etat = await lireLEtatDesEnvois(redis, emailKey, maintenant);
          const verdict = verdictDeRenvoi(etat, maintenant);
          if (!verdict.autorise) {
            // Le plafond horaire est un blocage, et il se journalise — une fois par
            // fenêtre, sinon une boucle d'appels noierait les autres lignes.
            if (verdict.raison === "QUOTA" && (await premierBlocageDeLaFenetre(redis, emailKey, verdict.attendreSecondes))) {
              await journaliserAuth(prisma.memberAuthEvent, {
                userId: user.id,
                kind: "EMAIL_CODE_BLOCKED",
                ip,
                device: meta.device ?? null,
                lockSeconds: verdict.attendreSecondes,
              });
            }
            return;
          }

          // L'e-mail part AVANT que le compteur n'avance : une panne du fournisseur ne
          // doit pas consommer le quota de quelqu'un qui n'a rien reçu.
          await sendLoginCodeOtp(user.firstName, emailKey, locale);
          await enregistrerUnEnvoi(redis, emailKey, maintenant);
          await journaliserAuth(prisma.memberAuthEvent, {
            userId: user.id,
            kind: "EMAIL_CODE_REQUESTED",
            ip,
            device: meta.device ?? null,
            lockSeconds: null,
          });
        }, contexte);
      }

      return res.status(200).json({
        success: true,
        message: "If an account exists, a sign-in code has been sent to the email.",
        // Rendu que le compte existe ou NON (D157 1E).
        expiresAt: expirationDuCode(),
      });
    } catch (error) {
      return next(error);
    }
  };
}

export const requestLoginCode = demanderUnCode("login/code/request");
export const resendLoginCode = demanderUnCode("login/code/resend");

/** Le refus d'un code inconnu ou périmé — la MÊME réponse qu'une adresse sans compte. */
const codePerime = () =>
  new ValidationError("Code expired. Please request a new one.", {
    type: "otp",
    code: "OTP_EXPIRED",
    locked: false,
  });

export const verifyLoginCode = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, otp, rememberMe } = req.body as { email?: string; otp?: string; rememberMe?: boolean };
    if (!email || !otp) {
      return next(new ValidationError("Email and code are required!", { code: "MISSING_FIELDS" }));
    }

    const emailKey = normalizeEmail(String(email));
    // R20 — le compte n'est chargé qu'après ; la langue de l'APPEL ne sert ici
    // qu'aux messages d'erreur rendus à l'appelant, jamais à un e-mail.
    const locale = langueDeLEnvoi(null, req.headers);
    const meta = sessionMetaOf(req);
    const ip = ipDuClient(req);

    // La lecture du compte a lieu AVANT la vérification, et toujours : une adresse connue
    // et une adresse inconnue coûtent donc le même travail. C'est la forme de la connexion
    // par mot de passe (ANO-API-18), où l'écart de temps suffisait à énumérer les comptes.
    const user = await destinatairePossible(emailKey);

    try {
      await verifyLoginCodeOtp(emailKey, String(otp), locale);
    } catch (refus) {
      // Le refus part tel quel : il porte son `details.code`, ses essais restants et son
      // verrou (A146). On ne fait que l'inscrire au journal, quand il y a un titulaire.
      if (user) {
        const details = (refus as { details?: { code?: string; lockUntilSeconds?: number } }).details;
        const bloque = typeof details?.lockUntilSeconds === "number" && details.lockUntilSeconds > 0;
        await journaliserAuth(prisma.memberAuthEvent, {
          userId: user.id,
          kind: bloque ? "EMAIL_CODE_BLOCKED" : "EMAIL_CODE_FAILED",
          ip,
          device: meta.device ?? null,
          lockSeconds: bloque ? details?.lockUntilSeconds ?? null : null,
        });
      }
      return next(refus);
    }

    // Le code était bon. Reste le compte — et un compte disparu entre la demande et la
    // saisie se comporte comme une adresse inconnue, jamais comme une erreur interne.
    if (!user) return next(codePerime());
    // ANO-ADM-07 — statut EFFECTIF : une suspension échue n'empêche plus la connexion.
    if (effectiveAccountStatus(user as SanctionState) === "SUSPENDED") {
      return next(new AuthError("Account suspended", { code: "ACCOUNT_SUSPENDED" }));
    }

    // Le quota de codes n'a plus d'objet : la session est ouverte. (Le compteur d'ÉCHECS,
    // lui, est remis à zéro par `verifyOtpScoped` et par lui seul — D45.)
    await oublierLesEnvois(redis, emailKey);

    const shouldRemember = Boolean(rememberMe);
    const delivery = resolveTokenDelivery(req.headers["x-token-delivery"]); // A201
    const { jti, accessToken, refreshToken } = await issueSession(res, user, shouldRemember, meta, delivery);

    await journaliserAuth(prisma.memberAuthEvent, {
      userId: user.id,
      kind: "EMAIL_CODE_SUCCEEDED",
      ip,
      device: meta.device ?? null,
      lockSeconds: null,
    });

    // D78 — e-mail de nouvelle connexion, en tâche de fond : aucune latence sur la
    // réponse, échec silencieux (SMTP, géo) sans casser la connexion.
    void notifyNewSignIn({
      userId: user.id,
      email: user.email,
      firstName: user.firstName,
      locale: user.preferredLocale,
      device: meta.device ?? describeUserAgent(undefined),
      ip: meta.ip ?? null,
      currentJti: jti,
    }).catch(() => undefined);

    // **Le même corps que `/auth/login`**, au champ près : les deux fronts savent déjà le
    // lire (D96), et une porte d'entrée de plus ne doit pas être une réponse de plus à
    // comprendre.
    return res.status(200).json({
      message: "Login successful!",
      user: { id: user.id, email: user.email, firstName: user.firstName, lastName: user.lastName, roles: user.roles },
      ...(delivery === "body" ? { tokens: sessionTokensBody(accessToken, refreshToken) } : {}),
    });
  } catch (error) {
    return next(error);
  }
};
