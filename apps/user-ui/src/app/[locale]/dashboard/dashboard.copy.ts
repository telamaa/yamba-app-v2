import type { useTranslations } from "next-intl";

/**
 * Les textes de CONTENU du tableau de bord — D190.
 *
 * **CE FICHIER NE PORTE PLUS AUCUN TITRE DE SECTION**, et c'est la correction du
 * lot. Il en portait huit, recopiés du dictionnaire (`sections.*`), et le
 * comptage a trouvé pire que des doublons : `copy.settings.title` valait encore
 * « Paramètres » après que le dictionnaire eut été renommé « Préférences » —
 * donc la barre latérale et le titre de la page auraient dit deux mots
 * différents, à 400 px l'un de l'autre, sur le même écran.
 *
 * Il portait aussi **146 clés que personne ne lisait** (`privacy` 19,
 * `profilePage` 28, `securityPage` 37, `sudo` 9, et les objets `home`, `trips`,
 * `shipments`, `payouts`, `following`, `savedRoutes`, `wallet`, `payments`) :
 * ces pages sont passées à de vrais espaces de noms `messages/` et le fichier
 * n'a jamais été nettoyé. *Une chaîne morte n'est pas inerte : elle épelle un
 * mot périmé à qui vient lire ce que le produit dit.* 311 lignes → 81.
 *
 * Reste ici ce qui est du CONTENU et non le nom d'un lieu : les sous-titres des
 * sections, les états vides, les libellés partagés. Le titre, lui, se résout
 * dans `SectionHeader`, qui n'accepte plus qu'une `SectionKey`.
 *
 * ── R72 ④ — LES 141 TERNAIRES `isFr` SONT DEVENUS 141 MESSAGES ─────────────
 * **Même patron que R72 ③** (`create-trip.copy.ts`) et pour la même raison : cet
 * objet est passé en **prop** à vingt écrans du tableau de bord ; les faire tous
 * appeler `useTranslations` aurait réécrit vingt signatures. Ce module construit
 * donc le MÊME objet, à partir d'un traducteur reçu — *on déplace la source des
 * mots, pas la forme de l'écran.*
 *
 * ⛔ **Et ce qui compte n'est pas le déplacement, c'est l'ENTRÉE dans la zone
 * gardée** : le contexte REQUIS `i18n messages (parse + miroir FR/EN)` compare
 * les dictionnaires entre eux. Avant, les deux langues vivaient dans un ternaire
 * que **rien ne confrontait** — et ce fichier a déjà payé ce défaut une fois
 * (D190 : `copy.settings.title` disait « Paramètres » quand le dictionnaire
 * disait « Préférences », à 400 px l'un de l'autre sur le même écran).
 *
 * Les messages rejoignent `messages/{fr,en}/dashboard.json`, où vivaient déjà
 * `home`, `groups` et `sections` — **zéro collision de clé**, mesurée.
 */
type Traducteur = ReturnType<typeof useTranslations>;

export function buildDashboardCopy(t: Traducteur) {
  return {
    create: {
      sub: t("create.sub"),
    },
    messages: {
      sub: t("messages.sub"),
    },
    notifications: {
      sub: t("notifications.sub"),
    },
    profile: {
      sub: t("profile.sub"),
    },
    yamber: {
      sub: t("yamber.sub"),
    },
    security: {
      sub: t("security.sub"),
    },
    settings: {
      sub: t("settings.sub"),
    },
    deals: {
      sub: t("deals.sub"),
      emptyTitle: t("deals.emptyTitle"),
      emptyBody: t("deals.emptyBody"),
      error: t("deals.error"),
    },
    help: {
      sub: t("help.sub"),
    },
    profilePage: {
      firstName: t("profilePage.firstName"),
      lastName: t("profilePage.lastName"),
      birthDate: t("profilePage.birthDate"),
      birthDateHint: t("profilePage.birthDateHint"),
      country: t("profilePage.country"),
      countryPlaceholder: t("profilePage.countryPlaceholder"),
      city: t("profilePage.city"),
      cityPlaceholder: t("profilePage.cityPlaceholder"),
      cityNeedsCountry: t("profilePage.cityNeedsCountry"),
      locationHint: t("profilePage.locationHint"),
      locationClearHint: t("profilePage.locationClearHint"),
      displayName: t("profilePage.displayName"),
      bio: t("profilePage.bio"),
      save: t("profilePage.save"),
      saved: t("profilePage.saved"),
      nothingToSave: t("profilePage.nothingToSave"),
      fixFields: t("profilePage.fixFields"),
      error: t("profilePage.error"),
      avatarAdd: t("profilePage.avatarAdd"),
      avatarChange: t("profilePage.avatarChange"),
      avatarRemove: t("profilePage.avatarRemove"),
      avatarHint: t("profilePage.avatarHint"),
      avatarSaved: t("profilePage.avatarSaved"),
      avatarRemoved: t("profilePage.avatarRemoved"),
      avatarTooLarge: t("profilePage.avatarTooLarge"),
      avatarBadType: t("profilePage.avatarBadType"),
      viewPublic: t("profilePage.viewPublic"),
      publicProfileHint: t("profilePage.publicProfileHint"),
      errors: {
        INVALID_DATE: t("profilePage.errors.INVALID_DATE"),
        IN_THE_FUTURE: t("profilePage.errors.IN_THE_FUTURE"),
        TOO_YOUNG: t("profilePage.errors.TOO_YOUNG"),
        NO_CARRIER_PAGE: t("profilePage.errors.NO_CARRIER_PAGE"),
      } as Record<string, string>,
    },
    securityPage: {
      change: t("securityPage.change"),
      cancel: t("securityPage.cancel"),
      error: t("securityPage.error"),
      passwordSub: t("securityPage.passwordSub"),
      passwordTitle: t("securityPage.passwordTitle"),
      passwordExplain: t("securityPage.passwordExplain"),
      newPassword: t("securityPage.newPassword"),
      confirmPassword: t("securityPage.confirmPassword"),
      passwordMismatch: t("securityPage.passwordMismatch"),
      passwordConfirm: t("securityPage.passwordConfirm"),
      passwordDone: t("securityPage.passwordDone"),
      passwordDoneRevoked: (n: number) => t("securityPage.passwordDoneRevoked", { n }),
      email: t("securityPage.email"),
      emailTitle: t("securityPage.emailTitle"),
      emailExplain: t("securityPage.emailExplain"),
      newEmail: t("securityPage.newEmail"),
      emailSendCode: t("securityPage.emailSendCode"),
      emailCodeSent: (email: string) => t("securityPage.emailCodeSent", { email }),
      emailCodeLabel: t("securityPage.emailCodeLabel"),
      emailConfirm: t("securityPage.emailConfirm"),
      emailDone: (email: string) => t("securityPage.emailDone", { email }),
      emailDoneRevoked: (email: string, n: number) => t("securityPage.emailDoneRevoked", { email, n }),
      sessionsSub: t("securityPage.sessionsSub"),
      revokeOthers: t("securityPage.revokeOthers"),
      revokeAll: t("securityPage.revokeAll"),
      revokeAllHint: t("securityPage.revokeAllHint"),
      sessionsRevoked: (n: number) => t("securityPage.sessionsRevoked", { n }),
      sessionRevoked: t("securityPage.sessionRevoked"),
      thisDevice: t("securityPage.thisDevice"),
      lastActivity: t("securityPage.lastActivity"),
      remembered: t("securityPage.remembered"),
      revoke: t("securityPage.revoke"),
      logoutHere: t("securityPage.logoutHere"),
      logoutHereConfirm: t("securityPage.logoutHereConfirm"),
    },
    privacy: {
      title: t("privacy.title"),
      sub: t("privacy.sub"),
      reminders: t("privacy.reminders"),
      remindersSub: t("privacy.remindersSub"),
      analytics: t("privacy.analytics"),
      analyticsSub: t("privacy.analyticsSub"),
      export: t("privacy.export"),
      exportSub: t("privacy.exportSub"),
      exportAction: t("privacy.exportAction"),
      exportConfirm: t("privacy.exportConfirm"),
      exportDone: t("privacy.exportDone"),
      erase: t("privacy.erase"),
      eraseSub: t("privacy.eraseSub"),
      eraseAction: t("privacy.eraseAction"),
      eraseConfirm: t("privacy.eraseConfirm"),
      eraseExplain: t("privacy.eraseExplain"),
      blocked: t("privacy.blocked"),
      blockers: {
        ACTIVE_DEAL: t("privacy.blockers.ACTIVE_DEAL"),
        PENDING_REQUEST: t("privacy.blockers.PENDING_REQUEST"),
        PAYOUT_PENDING: t("privacy.blockers.PAYOUT_PENDING"),
        RETENTION_HELD: t("privacy.blockers.RETENTION_HELD"),
        PUBLISHED_TRIP: t("privacy.blockers.PUBLISHED_TRIP"),
        ADMIN_ACCOUNT: t("privacy.blockers.ADMIN_ACCOUNT"),
      } as Record<string, string>,
      codeExplain: t("privacy.codeExplain"),
      codeSend: t("privacy.codeSend"),
      codeResend: t("privacy.codeResend"),
      codeSent: t("privacy.codeSent"),
      codeLabel: t("privacy.codeLabel"),
      confirmLabel: t("privacy.confirmLabel"),
      exportRateLimited: t("privacy.exportRateLimited"),
      exportRateLimitedIn: (delai: string) => t("privacy.exportRateLimitedIn", { delai }),
      cancel: t("privacy.cancel"),
      error: t("privacy.error"),
    },
    sudo: {
      title: t("sudo.title"),
      explain: t("sudo.explain"),
      send: t("sudo.send"),
      resend: t("sudo.resend"),
      sent: t("sudo.sent"),
      codeLabel: t("sudo.codeLabel"),
      confirm: t("sudo.confirm"),
      cancel: t("sudo.cancel"),
      error: t("sudo.error"),
    },
    active: t("active"),
    edit: t("edit"),
    createTrip: t("createTrip"),
    newTrip: t("newTrip"),
    newTripDesc: t("newTripDesc"),
    password: t("password"),
    activeSessions: t("activeSessions"),
    publicProfile: t("publicProfile"),
    showCity: t("showCity"),
    showCitySub: t("showCitySub"),
    language: t("language"),
    theme: t("theme"),
    themeAuto: t("themeAuto"),
    themeLight: t("themeLight"),
    themeDark: t("themeDark"),
    themeAutoSub: t("themeAutoSub"),
    emailNotif: t("emailNotif"),
    emailNotifSub: t("emailNotifSub"),
    emailNotifError: t("emailNotifError"),
    pushNotif: t("pushNotif"),
    pushNotifSub: t("pushNotifSub"),
  };
}

export type DashboardCopy = ReturnType<typeof buildDashboardCopy>;
