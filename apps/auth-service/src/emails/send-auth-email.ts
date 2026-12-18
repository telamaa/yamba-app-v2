/**
 * send-auth-email.ts — envoi best-effort des emails de l'auth-service
 * ==================================================================
 * Remplace l'ancien `utils/sendMail` (Nodemailer + EJS locaux, sujets en
 * dur) par le gabarit partagé de `@packages/email` (D44 ④). Le transport
 * SMTP est celui du `.env` racine (`SMTP_*`), créé paresseusement.
 *
 * Best-effort au sens où **rien n'est jeté** : un échec SMTP est loggé et
 * REND `false`. Ce booléen n'est pas décoratif — `sendOtpScoped` s'en sert
 * pour n'écrire NI empreinte NI cooldown quand le code n'est pas parti.
 * *« Best-effort » décrit la façon de signaler l'échec, jamais la liberté de
 * l'ignorer* : pendant des semaines l'appelant jetait la valeur, et la
 * protection annoncée par son propre en-tête était inopérante.
 *
 * Le cas `!isEmailConfigured()` rend `false` lui aussi, et c'est voulu : sans
 * fournisseur, aucun code ne peut atteindre personne. Le fournisseur `fake`
 * compte comme configuré hors production (D35), donc un poste de
 * développement normal n'est pas concerné.
 */
import { isEmailConfigured, sendTransactionalEmail } from "@packages/email";
import { redactContacts, resolveLocale } from "@packages/api-contracts";
import type { AuthEmail } from "./auth-emails";

export async function sendAuthEmail(
  to: string,
  locale: string | null | undefined,
  email: AuthEmail
): Promise<boolean> {
  if (!isEmailConfigured()) {
    // ⛔ R73.3 ② — L'ADRESSE DU DESTINATAIRE PARTAIT EN CLAIR DANS LE JOURNAL.
    // Mesuré le 18/12/2026 : ces deux lignes imprimaient `${to}` tel quel, dans le
    // service qui envoie les codes de vérification. `redactContacts` existait déjà
    // (§ 5.12, utilisé par les lectures admin) — *la première question n'est pas
    // « comment » mais « où est-ce déjà fait ».*
    console.warn(redactContacts(`[auth-email] SMTP not configured — "${email.subject}" to ${to} skipped`));
    return false;
  }
  try {
    await sendTransactionalEmail({
      to,
      locale: resolveLocale(locale),
      subject: email.subject,
      content: email.content,
    });
    return true;
  } catch (error) {
    // ⚠️ Le MESSAGE de l'erreur est expurgé lui aussi : un refus SMTP cite très
    // souvent le destinataire (« 550 5.1.1 <a@b.c> unknown »). La pile n'est pas
    // imprimée — c'est Sentry qui la porte (`captureServerError`) ; *un journal
    // d'exploitation n'est pas un débogueur.*
    console.error(
      redactContacts(
        `[auth-email] Failed to send "${email.subject}" to ${to}: ${error instanceof Error ? error.message : String(error)}`
      )
    );
    return false;
  }
}
