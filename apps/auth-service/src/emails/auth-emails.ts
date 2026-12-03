/**
 * auth-emails.ts — les emails de l'auth-service, en DONNÉES, par langue (D44)
 * ==========================================================================
 * Un dictionnaire par locale supportée ; chaque entrée est une fonction
 * (paramètres → sujet + contenu) rendue par le gabarit partagé de
 * `@packages/email`. Ajouter une langue = ajouter une clé dans AUTH_EMAILS
 * (tsc casse si une entrée manque — `Record<SupportedLocale, …>`).
 *
 * Registre de marque (D45) : tutoiement, prénom réel, aucun emoji dans les
 * sujets. Le mot « Voyageur (A144 : un mot par rôle, partout — ex-« Voyageur ») » des emails carrier est conservé tel quel en
 * attendant la décision sur le nom du rôle (D45, ouvert).
 */
import type { EmailContent } from "@packages/email";
import {
  DEFAULT_LOCALE,
  resolveLocale,
  type SupportedLocale,
} from "@packages/api-contracts";

export type AuthEmail = { subject: string; content: EmailContent };

export type OtpEmailParams = { firstName: string; otp: string; expiresInMinutes: number };
export type PasswordChangedParams = {
  firstName?: string;
  changedAt?: string;
  ip?: string;
  userAgent?: string;
  securityUrl?: string;
  supportEmail: string;
};
export type AccountCreatedParams = { firstName?: string; loginUrl?: string; supportEmail: string };
/** D78 - email de nouvelle connexion (nouvel appareil/session). */
export type NewSignInParams = { firstName?: string; whenText: string; device: string; ip: string | null; location: string | null; manageUrl?: string; supportEmail: string };
export type SecurityAlertParams = {
  /**
   * D158 — `login_code` est DISTINCT de `login`, et ce n'est pas un doublon. `login`
   * est le verrou du mot de passe (D78) : il bloque LA CONNEXION. `login_code` est le
   * barème de saisie d'un code e-mail : il ne bloque QUE ce chemin — le mot de passe et
   * la clé d'accès restent ouverts. Écrire la même phrase pour les deux ferait mentir
   * l'e-mail à quelqu'un qui peut encore entrer.
   */
  scope: "register" | "forgot" | "sudo" | "email_change" | "login" | "login_code"; // sudo : D63 1A · email_change : D65 4A · login : D78 · login_code : D158
  attemptCount: number;
  /** Durée du verrou déclenché, en secondes (barème A50). */
  lockSeconds: number;
  supportEmail: string;
};
export type OnboardingCompleteParams = { name: string; city: string; stripeReady: boolean; appUrl: string };
/** `currentStep` = CarrierPage.onboardingStep (enum Prisma : PROFILE, puis paiement). */
export type OnboardingReminderParams = { name: string; step: 1 | 2 | 3; currentStep: string; appUrl: string };

export type AuthEmailDictionary = {
  verifyEmail(p: OtpEmailParams): AuthEmail;
  resetPassword(p: OtpEmailParams): AuthEmail;
  passwordChanged(p: PasswordChangedParams): AuthEmail;
  accountCreated(p: AccountCreatedParams): AuthEmail;
  securityAlert(p: SecurityAlertParams): AuthEmail;
  /** D78 - nouvelle connexion (nouvel appareil). */
  newSignIn(p: NewSignInParams): AuthEmail;
  carrierOnboardingComplete(p: OnboardingCompleteParams): AuthEmail;
  carrierOnboardingReminder(p: OnboardingReminderParams): AuthEmail;
  /** C-PR8b (D63 1A) — code sudo pour un geste sensible (export, effacement) */
  sudoCode(p: OtpEmailParams): AuthEmail;
  /** D158 — code de connexion sans mot de passe (PR 1 du lot ; l'objet porteur du code vient en PR 2) */
  loginCode(p: OtpEmailParams): AuthEmail;
  /** C-PR8b (D63 4A) — confirmation envoyée à l'ancienne adresse, sans lien ni code */
  accountErased(p: { firstName: string; supportEmail: string }): AuthEmail;
  /** D65 4A — code envoyé à la NOUVELLE adresse */
  verifyNewEmail(p: OtpEmailParams): AuthEmail;
  /** D65 4A — l'ANCIENNE adresse est prévenue, sans lien ni code */
  emailChanged(p: { firstName: string; newEmailMasked: string; supportEmail: string }): AuthEmail;
  /** D68 2A — accusé de réception d'un signalement : merci, on regarde ; jamais la suite */
  reportReceived(p: { firstName: string; supportEmail: string }): AuthEmail;
};

export const AUTH_EMAIL_KEYS = [
  "verifyEmail",
  "resetPassword",
  "passwordChanged",
  "accountCreated",
  "securityAlert",
  "newSignIn",
  "carrierOnboardingComplete",
  "carrierOnboardingReminder",
  "sudoCode",
  "loginCode",
  "accountErased",
  "verifyNewEmail",
  "emailChanged",
  "reportReceived",
] as const satisfies ReadonlyArray<keyof AuthEmailDictionary>;

/**
 * D160 1A — **L'OBJET D'UN E-MAIL QUI PORTE UN CODE COMMENCE PAR LE CODE.**
 *
 * Un e-mail de code n'est pas lu, il est **dépouillé** : le geste entier consiste à
 * recopier six chiffres. Les mettre en tête les rend lisibles **depuis la liste de la
 * boîte et depuis la notification**, sans ouvrir le message.
 *
 * **En tête, et pas en queue** : les listes et les notifications tronquent la FIN. Un code
 * en fin d'objet est un code qu'il faut ouvrir l'e-mail pour lire.
 *
 * **Et cela n'ajoute aucune exposition** — mesuré avant de décider : le préheader des dix
 * e-mails OTP contenait déjà le code, donc il s'affichait déjà dans l'aperçu de l'écran
 * verrouillé. Ce qui change est la trouvabilité, pas la confidentialité (D160 0B).
 *
 * **Un seul assembleur pour les cinq parcours** : cinq objets qui ne différeraient que par
 * accident sont la dérive que ce dépôt repaie (D110 : 51 copies d'une classe ; D105 :
 * quatre costumes pour un même retour). Une fiche dérive la liste des cinq de la table
 * `parScope` d'`auth.helper` — un sixième parcours y entrera tout seul.
 */
export function objetAvecCode(otp: string, suite: string): string {
  return `${otp} — ${suite}`;
}

function greet(firstName: string | undefined, fr: boolean): string {
  const name = firstName?.trim();
  if (fr) return name ? `Bonjour ${name},` : "Bonjour,";
  return name ? `Hi ${name},` : "Hi,";
}

export function formatLockDurationLocalized(seconds: number, locale: SupportedLocale): string {
  const fr = locale === "fr";
  if (seconds < 3600) {
    const min = Math.max(1, Math.ceil(seconds / 60));
    return fr ? `${min} minute${min > 1 ? "s" : ""}` : `${min} minute${min > 1 ? "s" : ""}`;
  }
  const hours = Math.ceil(seconds / 3600);
  return fr ? `${hours} heure${hours > 1 ? "s" : ""}` : `${hours} hour${hours > 1 ? "s" : ""}`;
}

/* ══ FR ═══════════════════════════════════════════════════════ */

const fr: AuthEmailDictionary = {
  verifyNewEmail: ({ firstName, otp, expiresInMinutes }) => ({
    subject: objetAvecCode(otp, "ton code pour ta nouvelle adresse Yamba"),
    content: {
      preheader: `Saisis-le pour confirmer ta nouvelle adresse. Valable ${expiresInMinutes} minutes.`,
      title: "Nouvelle adresse email",
      greeting: greet(firstName, true),
      paragraphs: ["Tu as demandé à utiliser cette adresse pour ton compte Yamba. Saisis le code ci-dessous pour la confirmer :"],
      code: { label: "Code de confirmation", value: otp },
      afterCode: `Ce code est valable ${expiresInMinutes} minutes.`,
      notice: { tone: "warning", text: "Si tu n'es pas à l'origine de cette demande, ignore cet email : rien ne change." },
      reason: "Tu reçois cet email car cette adresse a été proposée comme nouvelle adresse d'un compte Yamba.",
    },
  }),
  emailChanged: ({ firstName, newEmailMasked, supportEmail }) => ({
    subject: "L'adresse email de ton compte Yamba a changé",
    content: {
      preheader: "Ton adresse de connexion vient d'être remplacée.",
      title: "Adresse email modifiée",
      greeting: greet(firstName, true),
      paragraphs: [
        `L'adresse de ton compte Yamba vient d'être remplacée par ${newEmailMasked}. Cette ancienne adresse ne sert plus à te connecter.`,
        "Toutes tes autres sessions ont été fermées.",
      ],
      notice: { tone: "warning", text: `Si tu n'es pas à l'origine de ce changement, écris tout de suite à ${supportEmail} depuis cette adresse.` },
      reason: "Tu reçois cet email parce que l'adresse de ton compte Yamba vient de changer.",
    },
  }),
  sudoCode: ({ firstName, otp, expiresInMinutes }) => ({
    subject: objetAvecCode(otp, "ton code de confirmation Yamba"),
    content: {
      preheader: `Saisis-le pour confirmer une action sensible. Valable ${expiresInMinutes} minutes.`,
      title: "Confirme une action sensible",
      greeting: greet(firstName, true),
      paragraphs: ["Tu as demandé à télécharger tes données ou à supprimer ton compte. Saisis le code ci-dessous pour confirmer :"],
      code: { label: "Code de confirmation", value: otp },
      afterCode: `Ce code est valable ${expiresInMinutes} minutes.`,
      notice: { tone: "warning", text: "Si tu n'es pas à l'origine de cette demande, change ton mot de passe : quelqu'un a accès à ta session." },
      footnotes: ["Conseil sécurité : ne partage jamais ce code, même avec le support Yamba."],
      reason: "Tu reçois cet email car une action sensible a été demandée depuis ton compte Yamba.",
    },
  }),
  loginCode: ({ firstName, otp, expiresInMinutes }) => ({
    subject: objetAvecCode(otp, "ton code de connexion Yamba"),
    content: {
      preheader: `Saisis-le pour te connecter sans mot de passe. Valable ${expiresInMinutes} minutes.`,
      title: "Connecte-toi à Yamba",
      greeting: greet(firstName, true),
      paragraphs: ["Tu as demandé à te connecter sans mot de passe. Saisis le code ci-dessous :"],
      code: { label: "Code de connexion", value: otp },
      afterCode: `Ce code est valable ${expiresInMinutes} minutes.`,
      notice: {
        tone: "warning",
        text: "Si tu n'es pas à l'origine de cette demande, ignore cet e-mail : personne ne peut se connecter sans ce code.",
      },
      footnotes: ["Conseil sécurité : ne partage jamais ce code, même avec le support Yamba."],
      reason: "Tu reçois cet e-mail car une connexion par code a été demandée pour ce compte Yamba.",
    },
  }),
  accountErased: ({ firstName, supportEmail }) => ({
    subject: "Ton compte Yamba a été supprimé",
    content: {
      preheader: "Tes données personnelles ont été effacées.",
      title: "Compte supprimé",
      greeting: greet(firstName, true),
      paragraphs: [
        "Ton compte Yamba a été supprimé et tes données personnelles effacées : identité, coordonnées, adresses, alertes, favoris, justificatifs.",
        "Ce qui reste, sans ton nom : l'historique des réservations et des litiges (obligations comptables), les avis et les messages déjà échangés avec d'autres membres.",
        "Ton compte de versement Stripe n'est pas supprimé par Yamba : tu peux le clôturer depuis Stripe.",
      ],
      reason: `Tu reçois cet email parce qu'un compte Yamba lié à cette adresse vient d'être supprimé. Une question ? ${supportEmail}`,
    },
  }),
  verifyEmail: ({ firstName, otp, expiresInMinutes }) => ({
    subject: objetAvecCode(otp, "ton code d'activation Yamba"),
    content: {
      preheader: `Saisis-le pour activer ton compte. Valable ${expiresInMinutes} minutes.`,
      title: "Active ton compte Yamba",
      greeting: greet(firstName, true),
      paragraphs: [
        "Merci pour ton inscription. Saisis le code ci-dessous pour activer ton compte :",
      ],
      code: { label: "Code d'activation", value: otp },
      afterCode: `Ce code est valable ${expiresInMinutes} minutes.`,
      notice: {
        tone: "warning",
        text: "Si tu n'as pas créé de compte sur Yamba, ignore cet email.",
      },
      footnotes: ["Conseil sécurité : ne partage jamais ce code, même avec le support Yamba."],
      reason: "Tu reçois cet email car un compte a été créé sur Yamba avec cette adresse.",
    },
  }),
  resetPassword: ({ firstName, otp, expiresInMinutes }) => ({
    subject: objetAvecCode(otp, "ton code de réinitialisation Yamba"),
    content: {
      preheader: `Saisis-le pour choisir un nouveau mot de passe. Valable ${expiresInMinutes} minutes.`,
      title: "Réinitialise ton mot de passe",
      greeting: greet(firstName, true),
      paragraphs: ["Tu as demandé à réinitialiser ton mot de passe. Saisis le code ci-dessous pour continuer :"],
      code: { label: "Code de réinitialisation", value: otp },
      afterCode: `Ce code est valable ${expiresInMinutes} minutes.`,
      notice: {
        tone: "warning",
        text: "Si tu n'es pas à l'origine de cette demande, ignore cet email : ton compte reste sécurisé.",
      },
      footnotes: ["Conseil sécurité : ne partage jamais ce code, même avec le support Yamba."],
      reason: "Tu reçois cet email car une réinitialisation de mot de passe a été demandée pour ce compte Yamba.",
    },
  }),
  passwordChanged: ({ firstName, changedAt, ip, userAgent, securityUrl, supportEmail }) => ({
    subject: "Ton mot de passe Yamba a été modifié",
    content: {
      preheader: "Confirmation : ton mot de passe Yamba a été modifié.",
      title: "Mot de passe modifié",
      greeting: greet(firstName, true),
      paragraphs: [
        "Nous te confirmons que le mot de passe de ton compte Yamba a bien été modifié.",
        [changedAt ? `Date : ${changedAt}` : null, ip ? `Adresse IP : ${ip}` : null, userAgent ? `Appareil : ${userAgent}` : null]
          .filter(Boolean)
          .join(" · "),
      ].filter((p) => p.length > 0),
      notice: {
        tone: "warning",
        text: `Ce n'était pas toi ? Contacte immédiatement le support (${supportEmail}) pour sécuriser ton compte.`,
      },
      cta: securityUrl ? { label: "Vérifier la sécurité de mon compte", url: securityUrl } : undefined,
      footnotes: ["Si tu es à l'origine de cette modification, aucune action n'est nécessaire."],
      reason: "Tu reçois cet email car le mot de passe de ton compte Yamba vient d'être changé.",
      help: { label: "Besoin d'aide ?", url: `mailto:${supportEmail}` },
    },
  }),
  accountCreated: ({ firstName, loginUrl, supportEmail }) => ({
    subject: "Bienvenue sur Yamba",
    content: {
      preheader: "Ton compte Yamba est créé. Bienvenue !",
      title: "Bienvenue sur Yamba",
      greeting: greet(firstName, true),
      paragraphs: [
        "Ton compte Yamba a bien été créé. Tu fais maintenant partie d'une communauté qui rend le transport de colis plus simple et plus humain.",
        "Envoyer un colis : trouve un Voyageur sur un trajet qui te convient. Devenir Voyageur : publie tes trajets et gagne de l'argent en transportant des colis. Explorer : découvre les trajets disponibles près de chez toi.",
      ],
      notice: {
        tone: "info",
        text: "Astuce : complète ton profil (coordonnées, adresses) pour gagner du temps lors de tes prochaines étapes.",
      },
      cta: loginUrl ? { label: "Me connecter", url: loginUrl } : undefined,
      footnotes: ["Si tu n'es pas à l'origine de cette création de compte, contacte-nous rapidement."],
      reason: "Tu reçois cet email car un compte Yamba vient d'être créé avec cette adresse.",
      help: { label: "Besoin d'aide ?", url: `mailto:${supportEmail}` },
    },
  }),
  securityAlert: ({ scope, attemptCount, lockSeconds, supportEmail }) => {
    const isRegister = scope === "register";
    const isLogin = scope === "login";
    const isLoginCode = scope === "login_code"; // D158 — distinct de `login` : voir SecurityAlertParams
    const lock = formatLockDurationLocalized(lockSeconds, "fr");
    return {
      subject: isRegister
        ? "Activité suspecte sur ton inscription Yamba"
        : "Activité suspecte sur ton compte Yamba",
      content: {
        preheader: "Activité suspecte détectée sur ton compte Yamba.",
        title: "Activité suspecte détectée",
        greeting: "Bonjour,",
        paragraphs: [
          isLogin
            ? `Nous avons détecté ${attemptCount} tentatives de connexion incorrectes sur ton compte Yamba.`
            : isLoginCode
              ? `Nous avons détecté ${attemptCount} saisies incorrectes du code de connexion de ton compte Yamba.`
              : `Nous avons détecté ${attemptCount} saisies incorrectes du code de vérification lors de ${isRegister ? "ton inscription" : "la réinitialisation de ton mot de passe"} sur Yamba.`,
          isLogin
            ? `Par mesure de sécurité, les connexions à ce compte sont momentanément bloquées pendant ${lock}.`
            : isLoginCode
              // D158 — ce blocage ne ferme QUE la connexion par code. Écrire « les connexions
              // sont bloquées », comme pour le verrou du mot de passe, ferait mentir cet e-mail
              // à quelqu'un qui peut encore entrer : on ne laisse personne croire qu'il est
              // enfermé dehors quand il ne l'est pas.
              ? `Par mesure de sécurité, la connexion par code est bloquée pendant ${lock}. Ton mot de passe et tes clés d'accès, eux, fonctionnent toujours.`
              : `Par mesure de sécurité, la saisie est bloquée pendant ${lock}.`,
          "Si ce n'était pas toi : quelqu'un a peut-être tenté d'accéder à ton compte. Vérifie la sécurité de ta boîte e-mail, choisis un mot de passe unique et contacte-nous en cas de doute.",
          isLogin
            ? "Si c'était bien toi : aucune action n'est requise. Tu pourras réessayer à la fin du blocage."
            : "Si c'était bien toi : aucune action n'est requise. Tu pourras demander un nouveau code à la fin du blocage.",
        ],
        reason: "Cet email t'est envoyé automatiquement pour protéger ton compte Yamba.",
        help: { label: `Une question ? ${supportEmail}`, url: `mailto:${supportEmail}` },
      },
    };
  },
  carrierOnboardingComplete: ({ name, city, stripeReady, appUrl }) => ({
    subject: "Ton profil Voyageur est actif",
    content: {
      preheader: "Ton profil Voyageur est actif : tu peux recevoir des propositions de transport.",
      title: "Bienvenue chez les Voyageurs",
      greeting: greet(name, true),
      paragraphs: [
        "Ton profil de Voyageur est maintenant actif. Tu peux dès à présent recevoir des propositions de transport de colis sur tes trajets.",
        `Adresse principale : ${city}.`,
        "Prochaines étapes : publie ton premier trajet pour que les expéditeurs puissent te trouver, accepte des propositions, et configure Stripe pour recevoir tes paiements.",
      ],
      notice: stripeReady
        ? { tone: "success", text: "Paiements Stripe : connectés." }
        : { tone: "warning", text: "Stripe n'est pas encore configuré : tu pourras le faire plus tard depuis ton espace." },
      cta: { label: "Publier mon premier trajet", url: `${appUrl}/trips/create` },
      reason: "Tu reçois cet email car tu as créé un profil Voyageur sur Yamba.",
      help: { label: "Gérer mes notifications", url: `${appUrl}/settings/notifications` },
    },
  }),
  carrierOnboardingReminder: ({ name, step, currentStep, appUrl }) => {
    const titles = {
      1: "Plus qu'une étape pour devenir Voyageur",
      2: "Ton profil Voyageur t'attend",
      3: "Dernière chance de finaliser ton profil",
    } as const;
    const body = {
      1: [
        "Tu as commencé à créer ton profil Voyageur sur Yamba, mais tu n'as pas encore terminé. Ça ne prend que 2 minutes.",
        currentStep === "PROFILE"
          ? "Il te reste à remplir ton profil (bio, adresse, téléphone) pour être visible des expéditeurs."
          : "Ton profil est prêt : il ne reste plus qu'à connecter Stripe pour recevoir tes paiements.",
      ],
      2: [
        "Tu as commencé ton inscription comme Voyageur il y a quelques jours. Voici ce que tu rates : de l'argent gagné sur tes trajets quotidiens, un service rendu à ta communauté, un transport plus durable.",
      ],
      3: [
        "C'est notre dernier rappel. Ton profil Voyageur est toujours en attente de finalisation.",
        "Si tu changes d'avis, tu pourras toujours reprendre ton inscription depuis ton espace Yamba. On ne t'enverra plus de rappels à ce sujet.",
      ],
    } as const;
    return {
      subject: titles[step],
      content: {
        preheader: titles[step],
        title: titles[step],
        greeting: greet(name, true),
        paragraphs: [...body[step]],
        notice: {
          tone: "info",
          text: currentStep === "PROFILE" ? "Progression : étape 1/2 — Profil" : "Progression : étape 2/2 — Paiement",
        },
        cta: { label: step === 3 ? "Reprendre mon inscription" : "Terminer mon profil", url: `${appUrl}/carrier/onboarding` },
        reason:
          step === 3
            ? "Ceci est notre dernier rappel : tu ne recevras plus d'emails à ce sujet."
            : "Tu reçois cet email car tu as commencé l'inscription Voyageur sur Yamba.",
        help: { label: "Se désabonner", url: `${appUrl}/settings/notifications` },
      },
    };
  },
  reportReceived: ({ firstName, supportEmail }) => ({
    subject: "Ton signalement a bien été reçu",
    content: {
      preheader: "Merci : notre équipe regarde.",
      title: "Signalement reçu",
      greeting: greet(firstName, true),
      paragraphs: [
        "Merci d'avoir pris le temps de nous signaler ce qui ne va pas. Notre équipe va regarder et prendra les mesures qui s'imposent.",
        "Pour protéger tout le monde, nous ne communiquons pas la suite donnée à un signalement, et la personne concernée ne saura jamais qui l'a signalée.",
      ],
      reason: "Cet email confirme la réception d'un signalement envoyé depuis ton compte Yamba.",
      help: { label: `Une question ? ${supportEmail}`, url: `mailto:${supportEmail}` },
    },
  }),
  newSignIn: ({ firstName, whenText, device, ip, location, manageUrl, supportEmail }) => ({
    subject: "Nouvelle connexion à ton compte Yamba",
    content: {
      preheader: "Une nouvelle connexion vient d'avoir lieu sur ton compte.",
      title: "Nouvelle connexion",
      greeting: greet(firstName, true),
      paragraphs: [
        "Une connexion à ton compte Yamba vient d'avoir lieu depuis un appareil que nous ne reconnaissions pas :",
        `Quand : ${whenText}`,
        `Appareil : ${device}`,
        ...(ip ? [`Adresse IP : ${ip}`] : []),
        ...(location ? [`Localisation approximative : ${location}`] : []),
      ],
      notice: { tone: "warning", text: "Si ce n'était pas toi, sécurise ton compte tout de suite : change ton mot de passe et déconnecte les appareils que tu ne reconnais pas." },
      ...(manageUrl ? { cta: { label: "Voir mes appareils connectés", url: manageUrl } } : {}),
      reason: `Tu reçois cet email pour t'avertir d'une connexion à ton compte Yamba. Un doute ? ${supportEmail}`,
    },
  }),
};

/* ══ EN ═══════════════════════════════════════════════════════ */

const en: AuthEmailDictionary = {
  verifyNewEmail: ({ firstName, otp, expiresInMinutes }) => ({
    subject: objetAvecCode(otp, "your code for your new Yamba address"),
    content: {
      preheader: `Enter it to confirm your new address. Valid for ${expiresInMinutes} minutes.`,
      title: "New email address",
      greeting: greet(firstName, false),
      paragraphs: ["You asked to use this address for your Yamba account. Enter the code below to confirm it:"],
      code: { label: "Confirmation code", value: otp },
      afterCode: `This code is valid for ${expiresInMinutes} minutes.`,
      notice: { tone: "warning", text: "If you did not request this, ignore this email: nothing changes." },
      reason: "You receive this email because this address was proposed as the new address of a Yamba account.",
    },
  }),
  emailChanged: ({ firstName, newEmailMasked, supportEmail }) => ({
    subject: "The email address of your Yamba account has changed",
    content: {
      preheader: "Your sign-in address has just been replaced.",
      title: "Email address changed",
      greeting: greet(firstName, false),
      paragraphs: [
        `The address of your Yamba account has just been replaced by ${newEmailMasked}. This old address no longer signs you in.`,
        "All your other sessions have been closed.",
      ],
      notice: { tone: "warning", text: `If this was not you, write to ${supportEmail} right away from this address.` },
      reason: "You receive this email because the address of your Yamba account has just changed.",
    },
  }),
  sudoCode: ({ firstName, otp, expiresInMinutes }) => ({
    subject: objetAvecCode(otp, "your Yamba confirmation code"),
    content: {
      preheader: `Enter it to confirm a sensitive action. Valid for ${expiresInMinutes} minutes.`,
      title: "Confirm a sensitive action",
      greeting: greet(firstName, false),
      paragraphs: ["You asked to download your data or to delete your account. Enter the code below to confirm:"],
      code: { label: "Confirmation code", value: otp },
      afterCode: `This code is valid for ${expiresInMinutes} minutes.`,
      notice: { tone: "warning", text: "If you did not request this, change your password: someone has access to your session." },
      footnotes: ["Security tip: never share this code, not even with Yamba support."],
      reason: "You receive this email because a sensitive action was requested from your Yamba account.",
    },
  }),
  loginCode: ({ firstName, otp, expiresInMinutes }) => ({
    subject: objetAvecCode(otp, "your Yamba sign-in code"),
    content: {
      preheader: `Enter it to sign in without a password. Valid for ${expiresInMinutes} minutes.`,
      title: "Sign in to Yamba",
      greeting: greet(firstName, false),
      paragraphs: ["You asked to sign in without a password. Enter the code below:"],
      code: { label: "Sign-in code", value: otp },
      afterCode: `This code is valid for ${expiresInMinutes} minutes.`,
      notice: {
        tone: "warning",
        text: "If you did not request it, ignore this email: nobody can sign in without this code.",
      },
      footnotes: ["Security tip: never share this code, not even with Yamba support."],
      reason: "You are receiving this email because a sign-in by code was requested for this Yamba account.",
    },
  }),
  accountErased: ({ firstName, supportEmail }) => ({
    subject: "Your Yamba account has been deleted",
    content: {
      preheader: "Your personal data has been erased.",
      title: "Account deleted",
      greeting: greet(firstName, false),
      paragraphs: [
        "Your Yamba account has been deleted and your personal data erased: identity, contact details, addresses, alerts, favourites, documents.",
        "What remains, without your name: the history of bookings and disputes (accounting obligations), and the reviews and messages already exchanged with other members.",
        "Your Stripe payout account is not deleted by Yamba: you can close it from Stripe.",
      ],
      reason: `You receive this email because a Yamba account linked to this address has just been deleted. Questions? ${supportEmail}`,
    },
  }),
  verifyEmail: ({ firstName, otp, expiresInMinutes }) => ({
    subject: objetAvecCode(otp, "your Yamba activation code"),
    content: {
      preheader: `Enter it to activate your account. Valid for ${expiresInMinutes} minutes.`,
      title: "Activate your Yamba account",
      greeting: greet(firstName, false),
      paragraphs: ["Thanks for signing up. Enter the code below to activate your account:"],
      code: { label: "Activation code", value: otp },
      afterCode: `This code is valid for ${expiresInMinutes} minutes.`,
      notice: {
        tone: "warning",
        text: "If you did not create a Yamba account, ignore this email.",
      },
      footnotes: ["Security tip: never share this code, not even with Yamba support."],
      reason: "You are receiving this email because a Yamba account was created with this address.",
    },
  }),
  resetPassword: ({ firstName, otp, expiresInMinutes }) => ({
    subject: objetAvecCode(otp, "your Yamba password reset code"),
    content: {
      preheader: `Enter it to choose a new password. Valid for ${expiresInMinutes} minutes.`,
      title: "Reset your password",
      greeting: greet(firstName, false),
      paragraphs: ["You asked to reset your password. Enter the code below to continue:"],
      code: { label: "Reset code", value: otp },
      afterCode: `This code is valid for ${expiresInMinutes} minutes.`,
      notice: {
        tone: "warning",
        text: "If you did not request this, ignore this email: your account stays safe.",
      },
      footnotes: ["Security tip: never share this code, not even with Yamba support."],
      reason: "You are receiving this email because a password reset was requested for this Yamba account.",
    },
  }),
  passwordChanged: ({ firstName, changedAt, ip, userAgent, securityUrl, supportEmail }) => ({
    subject: "Your Yamba password was changed",
    content: {
      preheader: "Confirmation: your Yamba password was changed.",
      title: "Password changed",
      greeting: greet(firstName, false),
      paragraphs: [
        "This confirms that the password of your Yamba account was changed.",
        [changedAt ? `Date: ${changedAt}` : null, ip ? `IP address: ${ip}` : null, userAgent ? `Device: ${userAgent}` : null]
          .filter(Boolean)
          .join(" · "),
      ].filter((p) => p.length > 0),
      notice: {
        tone: "warning",
        text: `Wasn't you? Contact support right away (${supportEmail}) to secure your account.`,
      },
      cta: securityUrl ? { label: "Check my account security", url: securityUrl } : undefined,
      footnotes: ["If you made this change, no action is needed."],
      reason: "You are receiving this email because the password of your Yamba account was just changed.",
      help: { label: "Need help?", url: `mailto:${supportEmail}` },
    },
  }),
  accountCreated: ({ firstName, loginUrl, supportEmail }) => ({
    subject: "Welcome to Yamba",
    content: {
      preheader: "Your Yamba account is ready. Welcome!",
      title: "Welcome to Yamba",
      greeting: greet(firstName, false),
      paragraphs: [
        "Your Yamba account has been created. You are now part of a community that makes parcel delivery simpler and more human.",
        "Send a parcel: find a Traveler on a trip that suits you. Become a Traveler: publish your trips and earn money carrying parcels. Explore: discover trips available near you.",
      ],
      notice: {
        tone: "info",
        text: "Tip: complete your profile (contact details, addresses) to save time on your next steps.",
      },
      cta: loginUrl ? { label: "Sign in", url: loginUrl } : undefined,
      footnotes: ["If you did not create this account, contact us quickly."],
      reason: "You are receiving this email because a Yamba account was just created with this address.",
      help: { label: "Need help?", url: `mailto:${supportEmail}` },
    },
  }),
  securityAlert: ({ scope, attemptCount, lockSeconds, supportEmail }) => {
    const isRegister = scope === "register";
    const isLogin = scope === "login";
    const isLoginCode = scope === "login_code"; // D158 — distinct de `login` : voir SecurityAlertParams
    const lock = formatLockDurationLocalized(lockSeconds, "en");
    return {
      subject: isRegister
        ? "Suspicious activity on your Yamba sign-up"
        : "Suspicious activity on your Yamba account",
      content: {
        preheader: "Suspicious activity detected on your Yamba account.",
        title: "Suspicious activity detected",
        greeting: "Hi,",
        paragraphs: [
          isLogin
            ? `We detected ${attemptCount} incorrect sign-in attempts on your Yamba account.`
            : isLoginCode
              ? `We detected ${attemptCount} incorrect sign-in code entries on your Yamba account.`
              : `We detected ${attemptCount} incorrect verification code entries during ${isRegister ? "your sign-up" : "your password reset"} on Yamba.`,
          isLogin
            ? `For your security, sign-ins to this account are temporarily blocked for ${lock}.`
            : isLoginCode
              // D158 — see the French copy: this block closes the EMAIL CODE path only.
              ? `For your security, signing in by code is blocked for ${lock}. Your password and your passkeys still work.`
              : `For your security, code entry is blocked for ${lock}.`,
          "If this wasn't you: someone may have tried to access your account. Check the security of your mailbox, choose a unique password, and contact us if in doubt.",
          isLogin
            ? "If it was you: no action is needed. You can try again once the block ends."
            : "If it was you: no action is needed. You can request a new code once the block ends.",
        ],
        reason: "This email is sent automatically to protect your Yamba account.",
        help: { label: `Questions? ${supportEmail}`, url: `mailto:${supportEmail}` },
      },
    };
  },
  carrierOnboardingComplete: ({ name, city, stripeReady, appUrl }) => ({
    subject: "Your Traveler profile is live",
    content: {
      preheader: "Your Traveler profile is live: you can now receive transport requests.",
      title: "Welcome among the Travelers",
      greeting: greet(name, false),
      paragraphs: [
        "Your Traveler profile is now active. You can start receiving parcel transport requests on your trips.",
        `Primary address: ${city}.`,
        "Next steps: publish your first trip so shippers can find you, accept requests, and set up Stripe to receive your payouts.",
      ],
      notice: stripeReady
        ? { tone: "success", text: "Stripe payouts: connected." }
        : { tone: "warning", text: "Stripe is not set up yet: you can do it later from your dashboard." },
      cta: { label: "Publish my first trip", url: `${appUrl}/trips/create` },
      reason: "You are receiving this email because you created a Traveler profile on Yamba.",
      help: { label: "Manage my notifications", url: `${appUrl}/settings/notifications` },
    },
  }),
  carrierOnboardingReminder: ({ name, step, currentStep, appUrl }) => {
    const titles = {
      1: "One step left to become a Traveler",
      2: "Your Traveler profile is waiting",
      3: "Last chance to complete your profile",
    } as const;
    const body = {
      1: [
        "You started creating your Traveler profile on Yamba but did not finish. It only takes 2 minutes.",
        currentStep === "PROFILE"
          ? "You still need to fill in your profile (bio, address, phone) to be visible to shippers."
          : "Your profile is ready: all that is left is connecting Stripe to receive your payouts.",
      ],
      2: [
        "You started your Traveler sign-up a few days ago. Here is what you are missing: money earned on your everyday trips, a service to your community, more sustainable transport.",
      ],
      3: [
        "This is our last reminder. Your Traveler profile is still waiting to be completed.",
        "If you change your mind, you can always resume your sign-up from your Yamba dashboard. We will not send further reminders about this.",
      ],
    } as const;
    return {
      subject: titles[step],
      content: {
        preheader: titles[step],
        title: titles[step],
        greeting: greet(name, false),
        paragraphs: [...body[step]],
        notice: {
          tone: "info",
          text: currentStep === "PROFILE" ? "Progress: step 1/2 — Profile" : "Progress: step 2/2 — Payouts",
        },
        cta: { label: step === 3 ? "Resume my sign-up" : "Finish my profile", url: `${appUrl}/carrier/onboarding` },
        reason:
          step === 3
            ? "This is our last reminder: you will not receive further emails about this."
            : "You are receiving this email because you started the Traveler sign-up on Yamba.",
        help: { label: "Unsubscribe", url: `${appUrl}/settings/notifications` },
      },
    };
  },
  reportReceived: ({ firstName, supportEmail }) => ({
    subject: "We received your report",
    content: {
      preheader: "Thank you: our team is looking into it.",
      title: "Report received",
      greeting: greet(firstName, false),
      paragraphs: [
        "Thank you for taking the time to tell us what's wrong. Our team will look into it and take the appropriate action.",
        "To protect everyone, we don't share the outcome of a report, and the person concerned will never know who reported them.",
      ],
      reason: "This email confirms a report sent from your Yamba account.",
      help: { label: `A question? ${supportEmail}`, url: `mailto:${supportEmail}` },
    },
  }),
  newSignIn: ({ firstName, whenText, device, ip, location, manageUrl, supportEmail }) => ({
    subject: "New sign-in to your Yamba account",
    content: {
      preheader: "A new sign-in just happened on your account.",
      title: "New sign-in",
      greeting: greet(firstName, false),
      paragraphs: [
        "A sign-in to your Yamba account just happened from a device we didn't recognise:",
        `When: ${whenText}`,
        `Device: ${device}`,
        ...(ip ? [`IP address: ${ip}`] : []),
        ...(location ? [`Approximate location: ${location}`] : []),
      ],
      notice: { tone: "warning", text: "If this wasn't you, secure your account right away: change your password and sign out any devices you don't recognise." },
      ...(manageUrl ? { cta: { label: "See my connected devices", url: manageUrl } } : {}),
      reason: `You're receiving this email to alert you to a sign-in to your Yamba account. In doubt? ${supportEmail}`,
    },
  }),
};

export const AUTH_EMAILS: Record<SupportedLocale, AuthEmailDictionary> = { fr, en };

/** Dictionnaire pour une locale (déjà résolue ou brute) — repli DEFAULT_LOCALE. */
export function getAuthEmails(locale: string | null | undefined): AuthEmailDictionary {
  return AUTH_EMAILS[resolveLocale(locale)] ?? AUTH_EMAILS[DEFAULT_LOCALE];
}
