/**
 * member-auth.schema.ts — contrats de la surface membre d'auth-service (A145)
 * ============================================================================
 * Inscription / connexion / mot de passe / Google, compte, onboarding Voyageur, alertes de route,
 * profil public et abonnement. Ces schémas DOCUMENTENT des contrôleurs qui gardent leurs validateurs
 * historiques : ils sont la source de l'OpenAPI 3.1 (D3), pas encore la garde d'entrée (porte : les
 * brancher en safeParse au chantier mobile D36). Les réponses sont décrites au réel du code.
 */
import { z } from "zod";
import { ObjectIdSchema } from "../common";
import { CarrierBankLegSchema } from "../booking/booking-wallet.schema"; // R43.1 / D333

const iso = z.string().datetime();
const okMessage = (id: string, description: string) => z.object({ success: z.boolean().optional(), message: z.string() }).meta({ id, description });

/* ── Inscription (OTP par email) ────────────────────────────────────────── */
export const MemberRegisterRequestSchema = z
  .object({
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    email: z.string().email(),
    password: z.string().min(8),
    termsAccepted: z.literal(true),
    termsVersion: z.string().min(1),
    privacyVersion: z.string().min(1),
  })
  .meta({ id: "MemberRegisterRequest", description: "Consent is mandatory (ConsentLog written at verification)" });
export const RegistrationStartedResponseSchema = z.object({ message: z.string(), verificationToken: z.string(), expiresAt: iso.optional().meta({ description: "D157 1E — when the code expires, in ISO UTC. The SERVER decides; the screen counts down from this date rather than from the device clock. Returned whether or not an account exists, so that its presence is never an oracle" }) }).meta({ id: "RegistrationStartedResponse", description: "OTP sent; the token identifies the pending registration (Redis, 10 min)" });
export const VerificationTokenRequestSchema = z.object({ verificationToken: z.string() }).meta({ id: "VerificationTokenRequest" });
export const VerifyRegistrationRequestSchema = z.object({ verificationToken: z.string(), otp: z.string().length(6) }).meta({ id: "VerifyRegistrationRequest" });
export const SuccessMessageResponseSchema = okMessage("SuccessMessageResponse", "Generic { success, message } acknowledgement");
export const CodeSentResponseSchema = z.object({ success: z.literal(true), message: z.string(), expiresAt: iso.optional().meta({ description: "D157 1E — when the code expires, in ISO UTC. The SERVER decides; the screen counts down from this date rather than from the device clock. Returned whether or not an account exists, so that its presence is never an oracle" }) }).meta({ id: "CodeSentResponse", description: "D157 1E — a code was sent; `expiresAt` says when it dies, decided by the server" });

/* ── Connexion / session ────────────────────────────────────────────────── */
export const MemberLoginRequestSchema = z.object({ email: z.string().email(), password: z.string(), rememberMe: z.boolean().optional() }).meta({ id: "MemberLoginRequest", description: "rememberMe = 30-day refresh cookie (A62)" });
export const SessionUserSchema = z.object({ id: ObjectIdSchema, email: z.string(), firstName: z.string(), lastName: z.string(), roles: z.array(z.string()) }).meta({ id: "SessionUser" });
export const SessionTokensSchema = z
  .object({ accessToken: z.string(), refreshToken: z.string(), accessTokenExpiresInSeconds: z.number().int() })
  .meta({ id: "SessionTokens", description: "Session tokens delivered in the body — only when the request carries `x-token-delivery: body` (A201, cookie-less clients such as the mobile app). No cookies are set in that mode; the refresh token rotates on every /auth/refresh" });
export const MemberLoginResponseSchema = z.object({ message: z.string(), user: SessionUserSchema, tokens: SessionTokensSchema.optional() }).meta({ id: "MemberLoginResponse", description: "Cookies access_token / refresh_token are set on the response — unless `x-token-delivery: body` was sent, in which case `tokens` is returned instead (A201)" });
export const RefreshedSessionResponseSchema = z.object({ success: z.literal(true), tokens: SessionTokensSchema.optional() }).meta({ id: "RefreshedSessionResponse", description: "Session rotated. `tokens` present only with `x-token-delivery: body` (A201)" });
/* ── Connexion par code e-mail (D158) ───────────────────────────────────── */
/**
 * **Ce chemin est de niveau AAL1 et le contrat le dit** (D158 0B) : il ne compte jamais
 * comme second facteur et n'ouvre aucune fenêtre sudo. La norme NIST SP 800-63B-4
 * interdit l'e-mail comme facteur HORS BANDE, c'est-à-dire comme SECOND facteur ; ici il
 * est le facteur unique d'un produit où « mot de passe oublié » (D45) et la fenêtre sudo
 * (D65) passent déjà par la boîte mail — ce mode n'abaisse donc aucun plancher, il rend
 * explicite ce qui existait en trois étapes.
 */
export const LoginCodeRequestSchema = z
  .object({ email: z.string().email() })
  .meta({ id: "LoginCodeRequest", description: "Always 200, whether or not the account exists: same body, same `expiresAt`, same response time. No account is ever created by this route (D158 1A), and an unknown address receives no email" });
export const LoginCodeVerifyRequestSchema = z
  .object({ email: z.string().email(), otp: z.string().length(6), rememberMe: z.boolean().optional() })
  .meta({ id: "LoginCodeVerifyRequest", description: "Opens the SAME session as a password login (same jti, same inactivity and absolute policy, same revocation, same new-device email). A suspended account answers 401 ACCOUNT_SUSPENDED — the same code as the password login; an erased account is treated exactly like an unknown address" });

export const GoogleSignInRequestSchema = z
  .object({ credential: z.string().min(1), rememberMe: z.boolean().optional(), consent: z.object({ termsVersion: z.string(), privacyVersion: z.string() }).optional() })
  .meta({ id: "GoogleSignInRequest", description: "Google ID token (D47). A new account needs consent, otherwise CONSENT_REQUIRED" });
export const GoogleSignInResponseSchema = z
  .object({ status: z.enum(["LOGGED_IN", "CONSENT_REQUIRED"]), created: z.boolean().optional(), linked: z.boolean().optional(), user: SessionUserSchema.optional() })
  .meta({ id: "GoogleSignInResponse" });
/**
 * D144 — Facebook et Apple partagent la FORME de Google : même corps, même réponse, et
 * un seul champ de plus. Les schémas sont distincts pour que l'OpenAPI nomme la route du
 * bon fournisseur, pas parce que le contrat diffère.
 *
 * `firstName` / `lastName` ne servent QU'À APPLE : son jeton d'identité ne porte pas le
 * nom, et la feuille système ne le donne au client qu'à la PREMIÈRE autorisation — il ne
 * le reverra jamais. Les ignorer ferait des comptes Apple nommés « Yamba » à vie. Le
 * serveur ne les préfère jamais à une donnée vérifiée du fournisseur.
 */
export const FacebookSignInRequestSchema = z
  .object({ credential: z.string().min(1), rememberMe: z.boolean().optional(), consent: z.object({ termsVersion: z.string(), privacyVersion: z.string() }).optional() })
  .meta({ id: "FacebookSignInRequest", description: "Facebook ACCESS token (D144) — not an id_token: Facebook issues none. The server checks the token belongs to this app (debug_token) before reading the profile" });
export const FacebookSignInResponseSchema = z
  .object({ status: z.enum(["LOGGED_IN", "CONSENT_REQUIRED"]), created: z.boolean().optional(), linked: z.boolean().optional(), user: SessionUserSchema.optional() })
  .meta({ id: "FacebookSignInResponse" });
export const AppleSignInRequestSchema = z
  .object({
    credential: z.string().min(1),
    rememberMe: z.boolean().optional(),
    consent: z.object({ termsVersion: z.string(), privacyVersion: z.string() }).optional(),
    firstName: z.string().optional().meta({ description: "D144 — Apple only: the identity token carries NO name, and the system sheet gives it to the client once, on first authorization" }),
    lastName: z.string().optional(),
  })
  .meta({ id: "AppleSignInRequest", description: "Apple identity token (D144). Verified against Apple's JWKS: signature, issuer and AUDIENCE (our app id). The email may be a @privaterelay.appleid.com alias, which is usable" });
export const AppleSignInResponseSchema = z
  .object({ status: z.enum(["LOGGED_IN", "CONSENT_REQUIRED"]), created: z.boolean().optional(), linked: z.boolean().optional(), user: SessionUserSchema.optional() })
  .meta({ id: "AppleSignInResponse" });
export const MeResponseSchema = z
  .object({
    success: z.literal(true),
    user: z
      .object({
        id: ObjectIdSchema,
        email: z.string(),
        firstName: z.string(),
        lastName: z.string(),
        roles: z.array(z.string()),
        preferredLocale: z.string().nullable().optional(),
        phoneE164: z.string().nullable().optional(),
        publicSlug: z.string().nullable().optional(),
        accountStatus: z.string().optional(),
        carrierStatus: z.string().nullable().optional(),
        analyticsOptIn: z.boolean().nullable().optional(),
        profilePublic: z.boolean().optional(),
        showCity: z.boolean().optional(),
        createdAt: iso.optional(),
      })
      .loose(),
    roles: z.array(z.string()),
  })
  .meta({ id: "MeResponse", description: "The User record without passwordHash (additional fields allowed)" });
export const UpdateLocaleRequestSchema = z.object({ locale: z.string() }).meta({ id: "UpdateLocaleRequest", description: "One of SUPPORTED_LOCALES (D44)" });
export const UpdateLocaleResponseSchema = z.object({ success: z.literal(true), preferredLocale: z.string() }).meta({ id: "UpdateLocaleResponse" });

/* ── Mot de passe oublié ────────────────────────────────────────────────── */
export const PasswordForgotRequestSchema = z.object({ email: z.string().email() }).meta({ id: "PasswordForgotRequest", description: "Always 200: never reveals whether the account exists" });
export const PasswordVerifyRequestSchema = z.object({ email: z.string().email(), otp: z.string().length(6) }).meta({ id: "PasswordVerifyRequest" });
export const PasswordVerifyResponseSchema = z.object({ message: z.string(), passwordResetToken: z.string() }).meta({ id: "PasswordVerifyResponse" });
export const PasswordResetRequestSchema = z.object({ passwordResetToken: z.string(), newPassword: z.string().min(8) }).meta({ id: "PasswordResetRequest" });
export const MessageResponseSchema = z.object({ message: z.string(), expiresAt: iso.optional().meta({ description: "D157 1E — when the code expires, in ISO UTC. The SERVER decides; the screen counts down from this date rather than from the device clock. Returned whether or not an account exists, so that its presence is never an oracle" }) }).meta({ id: "MessageResponse" });

/* ── Compte (D63 / D65) — compléments aux schémas admin/* ───────────────── */
export const SudoWindowResponseSchema = z.object({ active: z.literal(true), expiresAt: iso }).meta({ id: "SudoWindowResponse", description: "Sudo window opened for this session (15 min, D65)" });
export const RevokeSessionResponseSchema = z.object({ ok: z.literal(true), current: z.boolean().optional(), revoked: z.number().int().optional() }).meta({ id: "RevokeSessionResponse" });
export const PasswordChangedResponseSchema = z.object({ ok: z.literal(true), revokedSessions: z.number().int(), hadPassword: z.boolean() }).meta({ id: "PasswordChangedResponse" });
export const EmailChangeRequestedResponseSchema = z.object({ ok: z.literal(true), pendingEmail: z.string(), expiresInMinutes: z.number().int().meta({ description: "The CHANGE window (30 min) — not the code window" }), expiresAt: iso.optional().meta({ description: "D157 1E — when the code expires, in ISO UTC. The SERVER decides; the screen counts down from this date rather than from the device clock. Returned whether or not an account exists, so that its presence is never an oracle" }) }).meta({ id: "EmailChangeRequestedResponse" });
export const EmailChangeConfirmedResponseSchema = z.object({ ok: z.literal(true), email: z.string(), revokedSessions: z.number().int() }).meta({ id: "EmailChangeConfirmedResponse" });
export const PreferencesResponseSchema = z
  .object({ success: z.literal(true), preferences: z.object({ messagingReminderEmails: z.boolean(), preferredLocale: z.string().nullable(), analyticsOptIn: z.boolean().nullable() }) })
  .meta({ id: "PreferencesResponse" });
export const ErasedResponseSchema = z.object({ success: z.literal(true), erased: z.literal(true) }).meta({ id: "ErasedResponse" });

/* ── Clés d'accès / WebAuthn (D153, lot 1 ①) ────────────────────────────── */
/**
 * **Aucune donnée biométrique n'apparaît ici, et ce n'est pas un oubli.** Une
 * empreinte ou un visage ne quitte jamais l'enclave sécurisée de l'appareil :
 * Yamba ne reçoit qu'une clé PUBLIQUE et des signatures. Ces schémas décrivent
 * donc des objets d'appareil, pas des objets de personne.
 *
 * Les corps de cérémonie (`options`, `response`) sont décrits en `unknown` /
 * `loose()` **à dessein** : leur forme est fixée par la spécification WebAuthn
 * du W3C et par le navigateur, pas par Yamba. *Recopier ici une structure que
 * l'on ne contrôle pas, c'est s'engager à la maintenir à chaque version de
 * navigateur* — et c'est `@simplewebauthn/server` qui la valide, strictement.
 */
export const PasskeySchema = z
  .object({
    id: ObjectIdSchema,
    name: z.string().meta({ description: "Written BY the member; defaults to the device label (« Chrome · macOS »), never an AAGUID (D83)" }),
    deviceType: z.enum(["singleDevice", "multiDevice"]).meta({ description: "multiDevice = synced passkey (iCloud Keychain, Google Password Manager)" }),
    backedUp: z.boolean(),
    createdAt: iso,
    lastUsedAt: iso.nullable().meta({ description: "null = never used since registration" }),
  })
  .meta({ id: "Passkey", description: "A registered passkey as the member sees it. The public key, the signature counter and the credential id NEVER leave the server" });
export const PasskeyListResponseSchema = z.object({ items: z.array(PasskeySchema) }).meta({ id: "PasskeyListResponse", description: "Newest first" });
export const PasskeyResponseSchema = z.object({ passkey: PasskeySchema }).meta({ id: "PasskeyResponse" });
export const PasskeyRenameRequestSchema = z.object({ name: z.string().min(1).max(60) }).meta({ id: "PasskeyRenameRequest" });
export const PasskeyRegistrationOptionsResponseSchema = z
  .object({ options: z.unknown() })
  .meta({ id: "PasskeyRegistrationOptionsResponse", description: "PublicKeyCredentialCreationOptionsJSON (W3C WebAuthn), to pass to navigator.credentials.create(). residentKey and userVerification are both `required`: a successful biometric or device-code gesture is mandatory to register" });
export const PasskeyRegistrationVerifyRequestSchema = z
  .object({ response: z.unknown(), name: z.string().max(60).optional() })
  .meta({ id: "PasskeyRegistrationVerifyRequest", description: "RegistrationResponseJSON from @simplewebauthn/browser's startRegistration()" });
export const PasskeyAuthenticationOptionsResponseSchema = z
  .object({ ceremonyId: z.string(), options: z.unknown() })
  .meta({ id: "PasskeyAuthenticationOptionsResponse", description: "No email is asked and none is revealed: the passkey is discoverable, so the DEVICE offers the accounts it holds. `ceremonyId` carries the one-time challenge (5 min) and is echoed back on verify — it is not a secret, the signature is" });
export const PasskeyAuthenticationVerifyRequestSchema = z
  .object({ ceremonyId: z.string(), response: z.unknown(), rememberMe: z.boolean().optional() })
  .meta({ id: "PasskeyAuthenticationVerifyRequest", description: "AuthenticationResponseJSON from startAuthentication(). Opens the SAME session as a password login (same jti, same policy, same revocation)" });
export const PasskeyRevokedResponseSchema = z
  .object({ revoked: z.literal(true), noPasskeyLeft: z.boolean() })
  .meta({ id: "PasskeyRevokedResponse", description: "noPasskeyLeft is INFORMATION, not a refusal: removing the last passkey is allowed — password and email code remain open (D96, D97)" });

/* ── Onboarding Voyageur + Stripe Connect ───────────────────────────────── */
export const CarrierProfileRequestSchema = z
  .object({
    name: z.string().min(1),
    bio: z.string().nullable().optional(),
    phoneE164: z.string().nullable().optional(),
    address: z.object({ formattedAddress: z.string(), placeId: z.string().optional(), city: z.string().nullable().optional(), country: z.string().nullable().optional(), countryCode: z.string().nullable().optional(), lat: z.number().nullable().optional(), lng: z.number().nullable().optional() }).loose().optional(),
  })
  .meta({ id: "CarrierProfileRequest", description: "Step PROFILE of the carrier onboarding" });
export const CarrierPageDtoSchema = z
  .object({ id: ObjectIdSchema, userId: ObjectIdSchema, name: z.string(), bio: z.string().nullable(), phoneE164: z.string().nullable(), onboardingStep: z.string(), stripeOnboardingComplete: z.boolean(), stripeChargesEnabled: z.boolean(), stripePayoutsEnabled: z.boolean(), isVerified: z.boolean(), isSuperCarrier: z.boolean() })
  .loose()
  .meta({ id: "CarrierPageDto" });
export const CarrierProfileResponseSchema = z.object({ success: z.literal(true), message: z.string(), carrierPage: CarrierPageDtoSchema }).meta({ id: "CarrierProfileResponse" });
export const StripeLinkResponseSchema = z.object({ success: z.literal(true), url: z.string().url() }).meta({ id: "StripeLinkResponse", description: "Single-use Stripe URL (onboarding or Express dashboard), never stored" });

/**
 * **R62 / D341 — la session d'un composant Connect INTÉGRÉ.**
 *
 * Le client envoie un **usage**, jamais une liste de composants : le serveur décide quels
 * composants un usage autorise (`session-de-compte.rules.ts`). *Un secret de session est une
 * autorisation : elle se décide, elle ne se compose pas au fil de l'appel.*
 */
export const CarrierAccountSessionRequestSchema = z
  .object({ usage: z.enum(["rib", "activation"]) })
  .meta({ id: "CarrierAccountSessionRequest", description: "Which embedded Connect surface the secret is for — never a component list" });
/**
 * ⚠️ **Le secret, son expiration, et RIEN D'AUTRE.** Ni `account`, ni `livemode`, ni l'objet de
 * session — *une réponse qui sert ce qu'elle a sous la main apprend au client à s'en servir.*
 */
export const CarrierAccountSessionResponseSchema = z
  .object({ success: z.literal(true), clientSecret: z.string(), expiresAt: z.number().int() })
  .meta({ id: "CarrierAccountSessionResponse", description: "Short-lived AccountSession client secret for an embedded Connect component" });
/**
 * **R77.9 — LE RIB SE MODIFIE DANS YAMBA, ET LE CONTRAT DIT COMMENT.**
 *
 * Le membre saisit son IBAN **dans l'écran de Yamba**. Ce que Yamba reçoit, lui,
 * n'est **jamais** cet IBAN : le SDK de Stripe, sur l'appareil, l'échange contre
 * un jeton à usage unique (`btok_…`) et c'est le jeton qui traverse le réseau
 * jusqu'ici.
 *
 * ```
 *   l'écran ──IBAN──▶ SDK Stripe ──▶ api.stripe.com ──jeton──▶ serveur Yamba
 * ```
 *
 * > ⛔ **Un champ absent du contrat n'est pas un champ refusé.** Le contrôleur
 * > REFUSE explicitement tout corps portant `iban`, `accountNumber`, `bic`,
 * > `swift` ou `routingNumber` (`BANK_DETAILS_NOT_ACCEPTED`) — parce qu'un objet
 * > `.loose()` ou un client bavard les laisserait passer jusqu'aux journaux.
 * > *Ce qu'on promet de ne jamais recevoir se refuse, il ne s'omet pas.*
 */
export const CarrierBankAccountRequestSchema = z
  .object({ token: z.string().regex(/^btok_[A-Za-z0-9]+$/) })
  .meta({ id: "CarrierBankAccountRequest", description: "A single-use Stripe bank-account token created ON THE DEVICE by the Stripe SDK. Bank details (iban, accountNumber, bic, swift, routingNumber) are REFUSED by the controller, never merely ignored" });
/**
 * ⚠️ **Les quatre derniers chiffres, et rien d'autre.** Pas le titulaire, pas la
 * banque, pas l'identifiant Stripe du compte externe — *une réponse qui sert ce
 * qu'elle a sous la main apprend au client à s'en servir* (voir la session de
 * compte juste au-dessus).
 */
export const CarrierBankAccountResponseSchema = z
  .object({ success: z.literal(true), last4: z.string().length(4) })
  .meta({ id: "CarrierBankAccountResponse", description: "The new default external account's last 4 digits — the only part of a bank account Yamba ever stores (CarrierPage.bankAccountLast4)" });

/**
 * **R43.1 / D333 — `banque` ENTRE AU CONTRAT, et le reste du retard est NOMMÉ.**
 *
 * Cette réponse sert déjà `statut`, `exigences`, `calendrier` et
 * `motifDeDesactivation` (lot 1a, R41.16 ②, D326) — **aucun des quatre n'est
 * décrit ici**. Ce fichier DÉCRIT les contrôleurs hérités, il ne les garde pas
 * encore ; décrire moins que ce qu'on sert est un retard qui grandit tout seul.
 *
 * Seul `banque` est ajouté dans ce lot, parce que décrire les quatre autres
 * demande de déménager `STATUTS_DE_VERSEMENT` (aujourd'hui dans auth-service)
 * vers ce paquet — *un lot d'affichage ne déménage pas une énumération*. **Dette
 * nommée, pas glissée.**
 */
export const StripeStatusResponseSchema = z
  .object({ success: z.literal(true), status: z.enum(["not_started", "pending", "complete"]), chargesEnabled: z.boolean(), payoutsEnabled: z.boolean(), detailsSubmitted: z.boolean().optional(), banque: CarrierBankLegSchema.nullable() })
  .meta({ id: "StripeStatusResponse", description: "banque is the SAME bank leg as GET /me/wallet, from the same projection (D333): the screen named « compte de versement » must be able to name the account" });

/* ── Alertes de route ───────────────────────────────────────────────────── */
export const SavedRouteRequestSchema = z
  .object({
    originCity: z.string().min(1), originCountry: z.string().min(1), originCountryCode: z.string().length(2), originCityCode: z.string().nullable().optional(), originRegion: z.string().nullable().optional(), originRegionCode: z.string().nullable().optional(), originPlaceId: z.string().nullable().optional(), originLat: z.number().nullable().optional(), originLng: z.number().nullable().optional(),
    destinationCity: z.string().min(1), destinationCountry: z.string().min(1), destinationCountryCode: z.string().length(2), destinationCityCode: z.string().nullable().optional(), destinationRegion: z.string().nullable().optional(), destinationRegionCode: z.string().nullable().optional(), destinationPlaceId: z.string().nullable().optional(), destinationLat: z.number().nullable().optional(), destinationLng: z.number().nullable().optional(),
    earliestDate: iso.nullable().optional(), latestDate: iso.nullable().optional(),
    emailEnabled: z.boolean().optional(), inAppEnabled: z.boolean().optional(), includeNearby: z.boolean().optional(),
  })
  .meta({ id: "SavedRouteRequest", description: "Origin and destination are Google Places snapshots; same city+country on both sides is refused. Max 20 alerts per member" });
export const SavedRouteDtoSchema = SavedRouteRequestSchema.extend({ id: ObjectIdSchema, userId: ObjectIdSchema, expiresAt: iso, isActive: z.boolean(), lastNotifiedAt: iso.nullable().optional(), createdAt: iso, updatedAt: iso }).meta({ id: "SavedRouteDto" });
export const SavedRouteResponseSchema = z.object({ success: z.literal(true), message: z.string().optional(), savedRoute: SavedRouteDtoSchema }).meta({ id: "SavedRouteResponse" });
export const SavedRoutesResponseSchema = z.object({ success: z.literal(true), savedRoutes: z.array(SavedRouteDtoSchema), count: z.number().int() }).meta({ id: "SavedRoutesResponse" });

/* ── Profil public + abonnement ─────────────────────────────────────────── */
export const PublicReviewSchema = z
  .object({ id: ObjectIdSchema, rating: z.number(), comment: z.string().nullable(), criteria: z.record(z.string(), z.enum(["UP", "DOWN"])).nullable().optional(), createdAt: iso, author: z.object({ firstName: z.string(), lastInitial: z.string(), avatarUrl: z.string().nullable() }) })
  .meta({ id: "PublicReview" });
export const PublicTripPreviewSchema = z
  .object({ id: ObjectIdSchema, transportMode: z.string().nullable(), originCity: z.string().nullable(), destinationCity: z.string().nullable(), departureAt: iso.nullable(), flightType: z.string().nullable(), trainTripType: z.string().nullable(), carTripFlexibility: z.string().nullable(), minPriceCents: z.number().int().nullable(), currencyCode: z.string() })
  .meta({ id: "PublicTripPreview" });
export const PublicReputationSchema = z.object({ level: z.enum(["NEW", "CONFIRMED", "TOP"]), ratingsAvg: z.number(), ratingsCount: z.number().int(), completedDealsCount: z.number().int(), lateCancellationsCount: z.number().int() }).meta({ id: "PublicReputation" });
export type PublicReputation = z.infer<typeof PublicReputationSchema>;

/**
 * D327 — LA PROJECTION DE LA RÉPUTATION PUBLIQUE N'A QU'UN DOMICILE.
 *
 * Les faits sont dénormalisés par `reputation.service.ts` sur `CarrierPage`
 * (Voyageur) et sur `User` (Expéditeur, champs `shipper*`). Deux surfaces les
 * projettent maintenant : le **profil public** (auth-service) et la
 * **contrepartie d'un deal** (deal-service). *Deux copies d'une même projection
 * sont deux projections* — ce dépôt l'a payé six fois.
 *
 * Le `?? "NEW"` est la seule décision du module, et ce n'est pas un repli qui
 * devine : **`NEW` est le plancher de l'échelle**, et c'est exactement ce que
 * `computeReputationLevel` rend pour des faits à zéro. Les faits étant affichés
 * À CÔTÉ du niveau (D29 ①), un niveau incohérent se VOIT au lieu de se taire.
 */
export type FaitsDeReputation = {
  level?: string | null;
  ratingsAvg?: number | null;
  ratingsCount?: number | null;
  completedDealsCount?: number | null;
  lateCancellationsCount?: number | null;
};

/** Totale par construction : la NULLITÉ (compte purgé, pas de page Voyageur) se décide chez l'appelant. */
export function reputationPublique(faits: FaitsDeReputation): PublicReputation {
  const niveau = faits.level;
  return {
    level: niveau === "TOP" || niveau === "CONFIRMED" ? niveau : "NEW",
    ratingsAvg: faits.ratingsAvg ?? 0,
    ratingsCount: faits.ratingsCount ?? 0,
    completedDealsCount: faits.completedDealsCount ?? 0,
    lateCancellationsCount: faits.lateCancellationsCount ?? 0,
  };
}
export const PublicUserProfileSchema = z
  .object({
    publicSlug: z.string(), firstName: z.string(), lastInitial: z.string(), avatarUrl: z.string().nullable(), memberSince: iso,
    location: z.object({ city: z.string().nullable(), country: z.string().nullable(), countryCode: z.string().nullable() }),
    stats: z.object({ tripsPublishedCount: z.number().int(), parcelsCarriedCount: z.number().int(), parcelsSentCount: z.number().int() }),
    tripperRating: z.object({ average: z.number(), count: z.number().int() }).nullable(),
    shipperRating: z.object({ average: z.number(), count: z.number().int() }),
    reputation: z.object({ carrier: PublicReputationSchema.nullable(), shipper: PublicReputationSchema }).optional(),
    tripper: z.object({ bio: z.string().nullable(), badges: z.object({ isVerified: z.boolean(), isSuperCarrier: z.boolean() }), topRoutes: z.array(z.object({ originCity: z.string(), destinationCity: z.string(), count: z.number().int() })), availableTripsPreview: z.array(PublicTripPreviewSchema), availableTripsCount: z.number().int(), reviewsPreview: z.array(PublicReviewSchema), reviewsCount: z.number().int() }).nullable(),
    shipper: z.object({ reviewsPreview: z.array(PublicReviewSchema), reviewsCount: z.number().int() }),
    follow: z.object({ followersCount: z.number().int(), followingCount: z.number().int(), isFollowedByMe: z.boolean().nullable(), notifyNextTrip: z.boolean().nullable() }),
    isOwnProfile: z.boolean(),
    // D245 / BLO-02 — the viewer's OWN block on this member, never the reverse:
    // null for an anonymous visitor (no "me" to compare), boolean once signed in.
    // There is deliberately NO field for "this member blocked you": the server
    // never serves it, so no client can display it.
    blockedByMe: z.boolean().nullable(),
    isMe: z.boolean().optional(),
    hidden: z.boolean().optional(),
  })
  .meta({ id: "PublicUserProfile", description: "D28 / D29 / D67: location nulled when showCity is off; 404 to others when profilePublic is off (owner sees hidden: true). D245: blockedByMe is one-directional by design (BLO-02)" });
export const PublicUserResponseSchema = z.object({ success: z.literal(true), user: PublicUserProfileSchema }).meta({ id: "PublicUserResponse" });
export const PublicReviewsResponseSchema = z.object({ success: z.literal(true), reviews: z.array(PublicReviewSchema), nextCursor: z.string().nullable() }).meta({ id: "PublicReviewsResponse" });
export const PublicTripsResponseSchema = z.object({ success: z.literal(true), trips: z.array(PublicTripPreviewSchema), nextCursor: z.string().nullable() }).meta({ id: "PublicTripsResponse" });
export const FollowPreferencesRequestSchema = z.object({ notifyNextTrip: z.boolean() }).meta({ id: "FollowPreferencesRequest" });
export const FollowResponseSchema = z.object({ success: z.literal(true), message: z.string().optional(), follow: z.object({ notifyNextTrip: z.boolean() }) }).meta({ id: "FollowResponse" });
export const FollowingResponseSchema = z
  .object({ success: z.literal(true), count: z.number().int(), following: z.array(z.object({ user: z.object({ publicSlug: z.string(), firstName: z.string(), lastInitial: z.string(), avatarUrl: z.string().nullable(), carrierRatingAvg: z.number().nullable().optional(), carrierRatingCount: z.number().int(), totalTripsPublished: z.number().int(), nextUpcomingTrip: PublicTripPreviewSchema.nullable() }).loose(), followedAt: iso, notifyNextTrip: z.boolean() })) })
  .meta({ id: "FollowingResponse", description: "Members with an upcoming trip first" });

/* ── Admin : connexion à deux étapes (D54) et réponses sans schéma dédié ── */
export const AdminLoginRequestSchema = z.object({ email: z.string().email(), password: z.string() }).meta({ id: "AdminLoginRequest" });
export const AdminLoginResponseSchema = z.object({ next: z.enum(["TOTP", "SETUP"]) }).meta({ id: "AdminLoginResponse", description: "admin_preauth cookie set; then totp/verify (TOTP) or totp/setup + totp/enable (SETUP)" });
export const AdminTotpSetupResponseSchema = z.object({ secret: z.string(), otpauthUrl: z.string() }).meta({ id: "AdminTotpSetupResponse" });
export const AdminTotpCodeRequestSchema = z.object({ code: z.string() }).meta({ id: "AdminTotpCodeRequest", description: "6-digit TOTP or a backup code (verify)" });
export const AdminTotpEnableResponseSchema = z.object({ ok: z.literal(true), backupCodes: z.array(z.string()) }).meta({ id: "AdminTotpEnableResponse", description: "Backup codes shown ONCE" });
export const AdminTotpVerifyResponseSchema = z.object({ ok: z.literal(true), usedBackupCode: z.boolean(), remainingBackupCodes: z.number().int() }).meta({ id: "AdminTotpVerifyResponse", description: "admin_access_token / admin_refresh_token cookies set" });
export const OkResponseSchema = z.object({ ok: z.literal(true) }).meta({ id: "OkResponse" });
export const AdminMeResponseSchema = z.object({ id: ObjectIdSchema, email: z.string(), firstName: z.string(), lastName: z.string(), adminRole: z.string().nullable(), adminRoles: z.array(z.string()), remainingBackupCodes: z.number().int() }).meta({ id: "AdminMeResponse" });
export const AdminAuditItemSchema = z.object({ id: ObjectIdSchema, at: iso, admin: z.string(), adminUserId: ObjectIdSchema.meta({ description: "ANO-ADM-68 — author id, so the screen filters on the server" }), action: z.string(), targetType: z.string(), targetId: z.string().nullable(), before: z.unknown().nullable(), after: z.unknown().nullable(), ip: z.string().nullable() }).meta({ id: "AdminAuditItem" });
export const AdminAuditResponseSchema = z
  .object({ items: z.array(AdminAuditItemSchema), nextCursor: ObjectIdSchema.nullable(), appliedFilters: z.array(z.string()).optional().meta({ description: "A149 — filtres réellement appliqués (une valeur mal formée est ignorée)" }) })
  .meta({ id: "AdminAuditResponse" });
export const InviteAdminResponseSchema = z.object({ ok: z.literal(true), userId: ObjectIdSchema, existingAccount: z.boolean(), passwordRequired: z.boolean().meta({ description: "A185 — true when a password link was emailed (new account, or existing account without password)" }), expiresInHours: z.number().int().optional() }).meta({ id: "InviteAdminResponse" });
export const UpdateAdminRoleResponseSchema = z.object({ ok: z.literal(true), adminRoles: z.array(z.string()), adminRole: z.string().nullable() }).meta({ id: "UpdateAdminRoleResponse" });
export const SettingsHistoryItemSchema = z.object({ id: ObjectIdSchema, at: iso, admin: z.string(), action: z.string(), key: z.string().nullable(), before: z.number().nullable(), after: z.number().nullable(), reason: z.string().nullable(), version: z.number().int().nullable() }).meta({ id: "SettingsHistoryItem" });
export const SettingsHistoryResponseSchema = z.object({ items: z.array(SettingsHistoryItemSchema), nextCursor: ObjectIdSchema.nullable() }).meta({ id: "SettingsHistoryResponse" });
export const SuspensionProposedResponseSchema = z.object({ ok: z.literal(true), proposedAt: iso }).meta({ id: "SuspensionProposedResponse" });
export const SuspensionAppliedResponseSchema = z.object({ ok: z.literal(true), accountStatus: z.string(), at: iso.optional() }).meta({ id: "SuspensionAppliedResponse" });
