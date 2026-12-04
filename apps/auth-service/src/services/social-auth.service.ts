/**
 * social-auth.service.ts — connexion / inscription par identité tierce (D47 · D144)
 * =================================================================================
 * Le front obtient un jeton du fournisseur et l'envoie à `POST /auth/<provider>`. Ici,
 * QUATRE étapes qui ne dépendent PAS du fournisseur :
 *  1. vérification du jeton (déléguée — c'est la SEULE part qui varie) ;
 *  2. identité connue (`provider` + `sub`) → connexion ;
 *  3. sinon, compte existant avec le même e-mail vérifié → rattachement puis connexion
 *     (un e-mail vérifié par le fournisseur vaut l'OTP) ;
 *  4. sinon, NOUVEAU compte : consentement CGU + confidentialité OBLIGATOIRE (journal
 *     `ConsentLog`, même transaction que le `User`) ; sans consentement, on répond
 *     CONSENT_REQUIRED avec le profil pré-rempli, jamais un compte.
 *
 * **D144 — POURQUOI UN SEUL FICHIER POUR TROIS FOURNISSEURS.** Ce service était écrit
 * pour Google (D47) et se trouvait déjà agnostique à 90 % : vérificateur INJECTÉ,
 * identité rangée par `provider + providerSub`. Trois copies de ces deux cents lignes,
 * c'est le défaut que ce dépôt poursuit depuis D105 et D110. *Les quatre étapes d'une
 * connexion tierce ne dépendent pas du fournisseur ; seule la vérification du jeton en
 * dépend* — elle vit donc dans `<provider>-token.verifier.ts`, un fichier par
 * fournisseur, et c'est le seul endroit qui parle au monde extérieur.
 *
 * **Les codes d'erreur sont CALCULÉS** (`${provider}_TOKEN_INVALID`), ce qui rend
 * `GOOGLE_TOKEN_INVALID` identique au caractère près : le site le lit en dur
 * (`GoogleSignInButton.tsx`), et une généralisation qui casserait le front existant
 * serait une régression déguisée en refactorisation.
 *
 * Logique PURE : vérificateur et Prisma injectés → testable sans réseau.
 */
import type { Prisma } from "@prisma/client";
import { AppError, AuthError, ForbiddenError } from "@packages/error-handler";
import { resolveLocale } from "@packages/api-contracts";
import { nomMisEnForme } from "@packages/noms";

export type SocialProfile = {
  sub: string;
  email: string;
  emailVerified: boolean;
  firstName: string;
  lastName: string;
  avatarUrl?: string;
};

export type TokenVerifier = (idToken: string) => Promise<SocialProfile | null>;

export type ConsentementRecu = { termsVersion: string; privacyVersion: string };

export type SocialSignInInput = {
  idToken: string;
  /**
   * **Le nom, quand le jeton ne le porte pas — c'est-à-dire APPLE.**
   *
   * Le jeton d'identité d'Apple ne contient le nom NULLE PART, et la feuille système ne
   * le donne au client qu'à la **première** autorisation : il ne le reverra jamais.
   * Sans ce repli, tout compte Apple s'appellerait « Yamba » à vie. Il n'est JAMAIS
   * préféré au profil du fournisseur quand celui-ci en a un — *une donnée fournie par
   * le client ne l'emporte pas sur une donnée vérifiée*.
   */
  nomDeSecours?: { firstName?: string; lastName?: string };
  consent?: ConsentementRecu;
  locale?: string | null;
  ip?: string;
  userAgent?: string;
};

export type SocialSignInResult =
  | { status: "LOGGED_IN"; user: UserLike; created: boolean; linked: boolean }
  | { status: "CONSENT_REQUIRED"; profile: { email: string; firstName: string; lastName: string; avatarUrl?: string } };

export type UserLike = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: string[];
  preferredLocale?: string;
};

/** Les fournisseurs servis. Ajouter une valeur suppose un vérificateur de jeton. */
export const FOURNISSEURS = ["GOOGLE", "FACEBOOK", "APPLE"] as const;
export type Fournisseur = (typeof FOURNISSEURS)[number];

/** Les trois motifs de refus, déclinés par fournisseur — `GOOGLE_TOKEN_INVALID`, etc. */
export type MotifDeRefus = "NOT_CONFIGURED" | "TOKEN_INVALID" | "EMAIL_UNVERIFIED";
export type SocialAuthErrorCode = `${Fournisseur}_${MotifDeRefus}`;

function oauthError(provider: Fournisseur, status: 401 | 403 | 503, motif: MotifDeRefus, message: string) {
  const details = { type: "oauth", provider, code: `${provider}_${motif}` satisfies SocialAuthErrorCode };
  // Dette D-4 : `details` passe par le constructeur depuis qu'un 403 sait le porter.
  if (status === 401) return new AuthError(message, details);
  if (status === 403) return new ForbiddenError(message, details);
  return new AppError(message, 503, true, details);
}

/** Dépendances injectées (Prisma réel en prod, mock en test). */
export type SocialAuthDeps = {
  verify: TokenVerifier | null;
  prisma: {
    authIdentity: {
      findUnique: (args: Prisma.AuthIdentityFindUniqueArgs) => Promise<{ userId: string } | null>;
      updateMany: (args: Prisma.AuthIdentityUpdateManyArgs) => Promise<{ count: number }>;
      create: (args: Prisma.AuthIdentityCreateArgs) => Promise<unknown>;
    };
    user: {
      findUnique: (args: Prisma.UserFindUniqueArgs) => Promise<UserLike | null>;
    };
    $transaction: <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>) => Promise<T>;
  };
  generatePublicSlug: (firstName: string, lastName: string) => Promise<string>;
  recordConsents: (
    tx: Prisma.TransactionClient,
    userId: string,
    consents: ConsentementRecu & { ipAddress?: string; userAgent?: string; locale?: string }
  ) => Promise<void>;
  normalizeEmail: (email: string) => string;
};

export async function socialSignIn(
  provider: Fournisseur,
  deps: SocialAuthDeps,
  input: SocialSignInInput
): Promise<SocialSignInResult> {
  if (!deps.verify) {
    throw oauthError(provider, 503, "NOT_CONFIGURED", `${provider} sign-in is not configured on this server.`);
  }
  const profile = await deps.verify(input.idToken);
  if (!profile) throw oauthError(provider, 401, "TOKEN_INVALID", `Invalid ${provider} token.`);
  if (!profile.emailVerified) {
    throw oauthError(provider, 403, "EMAIL_UNVERIFIED", `Your ${provider} email address is not verified.`);
  }

  // Le repli de nom ne comble que des trous : il ne remplace rien de vérifié.
  if (input.nomDeSecours) {
    if (!profile.firstName || profile.firstName === "Yamba") {
      profile.firstName = input.nomDeSecours.firstName?.trim() || profile.firstName;
    }
    if (!profile.lastName) profile.lastName = input.nomDeSecours.lastName?.trim() || profile.lastName;
  }

  /**
   * D196 — LA QUATRIÈME FRONTIÈRE D'ÉCRITURE, QUE D172 AVAIT MANQUÉE.
   *
   * D172 a normalisé les noms **à l'écriture** plutôt qu'à l'affichage — la
   * bonne décision : corriger 487 lectures aurait laissé dehors les e-mails,
   * les reçus et les notifications, qui ne passent par aucun composant. Mais
   * une architecture par frontières ne vaut que si on les a toutes, et
   * celle-ci écrivait le nom BRUT.
   *
   * Ce n'est pas la porte la moins exposée : chez Google le nom vient de
   * `given_name`, souvent propre ; chez **Apple** il vient du CLIENT
   * (`nomDeSecours`), donc de ce que le membre a tapé — et la feuille système
   * ne le donne qu'à la PREMIÈRE autorisation. Un « jean-pierre » saisi ce
   * jour-là resterait « jean-pierre » à vie.
   *
   * Placé ICI, avant `generatePublicSlug` : *deux valeurs dérivées d'une même
   * donnée doivent l'être du même état de cette donnée.* Et comme `profile`
   * sert aussi à la réponse `CONSENT_REQUIRED`, le formulaire pré-rempli montre
   * désormais le nom tel qu'il sera enregistré — le membre voit ce qu'il
   * accepte.
   *
   * `nomMisEnForme` ne met JAMAIS rien en minuscule : « McDonald » et
   * « DiCaprio » traversent intacts (D172).
   */
  profile.firstName = nomMisEnForme(profile.firstName);
  profile.lastName = nomMisEnForme(profile.lastName);

  const emailKey = deps.normalizeEmail(profile.email);

  // 2. Identité connue → connexion
  const identity = await deps.prisma.authIdentity.findUnique({
    where: { provider_providerSub: { provider, providerSub: profile.sub } },
    select: { userId: true },
  });
  if (identity) {
    const user = await deps.prisma.user.findUnique({ where: { id: identity.userId } });
    if (user) {
      // A195 — `updateMany` et non `update` : l'identité peut avoir été détachée entre la lecture et
      // l'écriture (effacement RGPD). La date de dernier usage n'est pas une raison de refuser la connexion.
      await deps.prisma.authIdentity.updateMany({
        where: { provider, providerSub: profile.sub },
        data: { lastUsedAt: new Date(), email: profile.email },
      });
      return { status: "LOGGED_IN", user, created: false, linked: false };
    }
  }

  // 3. Compte existant avec le même email vérifié → rattachement
  const existing = await deps.prisma.user.findUnique({ where: { emailNormalized: emailKey } });
  if (existing) {
    await lierIdentite(provider, deps, existing.id, profile);
    return { status: "LOGGED_IN", user: existing, created: false, linked: true };
  }

  // 4. Nouveau compte : consentement obligatoire
  if (!input.consent?.termsVersion || !input.consent?.privacyVersion) {
    return {
      status: "CONSENT_REQUIRED",
      profile: { email: profile.email, firstName: profile.firstName, lastName: profile.lastName, avatarUrl: profile.avatarUrl },
    };
  }

  const publicSlug = await deps.generatePublicSlug(profile.firstName, profile.lastName);
  const preferredLocale = resolveLocale(input.locale);
  const consent = input.consent;

  const creerLeCompte = () =>
    deps.prisma.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          firstName: profile.firstName,
          lastName: profile.lastName,
          email: profile.email,
          emailNormalized: emailKey,
          passwordHash: null,
          publicSlug,
          preferredLocale,
          identities: {
            create: { provider, providerSub: profile.sub, email: profile.email },
          },
        },
      });
      await deps.recordConsents(tx, created.id, {
        termsVersion: consent.termsVersion,
        privacyVersion: consent.privacyVersion,
        ipAddress: input.ip,
        userAgent: input.userAgent,
        locale: preferredLocale,
      });
      return created;
    });

  // A195 — deux onglets terminent le formulaire de consentement en même temps : les deux ont lu « aucun
  // compte avec cet email » et créent chacun le leur. `emailNormalized` est UNIQUE : la base tranche, et la
  // perdante n'a pas à rendre un 500 — le compte que l'autre vient de créer est le sien, elle s'y rattache.
  try {
    const user = await creerLeCompte();
    return { status: "LOGGED_IN", user, created: true, linked: false };
  } catch (e) {
    if (!estCollisionUnique(e)) throw e;
    const gagnant = await deps.prisma.user.findUnique({ where: { emailNormalized: emailKey } });
    if (!gagnant) throw e; // collision sur autre chose que l'email : ce n'est pas le cas traité, elle remonte
    await lierIdentite(provider, deps, gagnant.id, profile);
    return { status: "LOGGED_IN", user: gagnant, created: false, linked: true };
  }
}

/**
 * A195 — rattacher l'identité tierce à un compte. Deux connexions simultanées lisent toutes deux « aucune
 * identité » : la paire (fournisseur, `sub`) est UNIQUE, l'une crée, l'autre reçoit P2002. Le rattachement
 * est IDEMPOTENT — l'identité que l'autre vient d'écrire est exactement celle qu'on voulait —, donc la
 * collision est une non-nouvelle : on la laisse passer et on connecte.
 */
async function lierIdentite(provider: Fournisseur, deps: SocialAuthDeps, userId: string, profile: SocialProfile): Promise<void> {
  try {
    await deps.prisma.authIdentity.create({
      data: { userId, provider, providerSub: profile.sub, email: profile.email },
    });
  } catch (e) {
    if (!estCollisionUnique(e)) throw e;
  }
}

const estCollisionUnique = (e: unknown): boolean =>
  typeof e === "object" && e !== null && (e as { code?: string }).code === "P2002";
