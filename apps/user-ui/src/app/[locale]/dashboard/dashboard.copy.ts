export function getDashboardCopy(isFr: boolean) {
  return {
    // Home
    home: {
      title: isFr ? "Accueil" : "Home",
      sub: "",
    },

    // Section titles & subtitles
    trips: {
      title: isFr ? "Mes trajets" : "My trips",
      sub: isFr ? "Gère tes trajets publiés et en cours" : "Manage your published and active trips",
    },
    shipments: {
      title: isFr ? "Mes envois" : "My shipments",
      sub: isFr ? "Suis tes colis confiés aux Voyageurs" : "Track parcels entrusted to Travelers",
    },
    create: {
      title: isFr ? "Créer un trajet" : "Create a trip",
      sub: isFr ? "Publie un nouveau trajet et reçois des demandes" : "Publish a new trip and receive requests",
    },
    messages: {
      title: "Messages",
      sub: isFr ? "Tes conversations" : "Your conversations",
    },
    notifications: {
      title: "Notifications",
      sub: isFr ? "Alertes et mises à jour" : "Alerts and updates",
    },
    savedRoutes: {
      title: isFr ? "Mes alertes route" : "My route alerts",
      sub: isFr
        ? "Sois prévenu·e dès qu'un trajet correspondant est publié"
        : "Get notified when a matching trip is published",
    },
    following: {
      title: isFr ? "Voyageurs suivis" : "Followed Travelers",
      sub: isFr
        ? "Reste à l'affût des publications de tes Voyageurs favoris"
        : "Stay tuned for posts from your favorite Travelers",
    },
    payments: {
      title: isFr ? "Paiements" : "Payments",
      sub: isFr ? "Historique de toutes tes transactions" : "All your transaction history",
    },
    wallet: {
      title: isFr ? "Portefeuille" : "Wallet",
      sub: isFr ? "Ton compte Stripe Connect" : "Your Stripe Connect account",
    },
    /**
     * D168 lot 1b — **les deux lignes de cette entrée ne s'affichent PAS.**
     * `VersementsSection` prend son titre et son sous-titre de `versements.json`
     * (next-intl), pas de cet objet : une section nouvelle n'a aucune raison de
     * naître dans le patron historique en ternaires, et le contrôle i18n de la
     * CI ne voit pas ce fichier. Elles sont là parce que `DashboardCopy` est un
     * `Record` consommé ailleurs, et pour qu'un futur lecteur ne cherche pas
     * longtemps pourquoi la section manque à la liste.
     */
    payouts: {
      title: isFr ? "Versements" : "Payouts",
      sub: isFr
        ? "Le compte sur lequel Yamba t'envoie l'argent de tes livraisons"
        : "The account Yamba sends your delivery earnings to",
    },
    profile: {
      title: isFr ? "Profil" : "Profile",
      sub: isFr ? "Informations personnelles et vérifications" : "Personal info and verifications",
    },
    yamber: {
      title: isFr ? "Devenir Voyageur" : "Become a Traveler",
      sub: isFr ? "Rejoins la communauté des Voyageurs Yamba" : "Join the Yamba Travelers community",
    },
    security: {
      title: isFr ? "Sécurité" : "Security",
      sub: isFr ? "Mot de passe, sessions et confidentialité" : "Password, sessions and privacy",
    },
    settings: {
      title: isFr ? "Paramètres" : "Settings",
      sub: isFr ? "Langue, thème et préférences" : "Language, theme and preferences",
    },
    /**
     * D180 lot 4a — « Demandes reçues ». Le libellé de la PORTE vient du
     * dictionnaire (`sections.deals`) ; ces trois-ci sont les textes de la page.
     */
    deals: {
      sub: isFr
        ? "Ce que les Expéditeurs te demandent, sur tous tes trajets."
        : "What Shippers are asking you, across all your trips.",
      emptyTitle: isFr ? "Aucune demande" : "No request",
      emptyBody: isFr
        ? "Publie un trajet pour recevoir des demandes d'Expéditeurs."
        : "Publish a trip to receive requests from Shippers.",
      error: isFr
        ? "Impossible de charger tes demandes, réessaie."
        : "Could not load your requests, try again.",
    },

    help: {
      title: isFr ? "Aide" : "Help",
      sub: isFr ? "FAQ, guides et contact" : "FAQ, guides and contact",
    },

    // Quick actions (Home)
    qaCreateTrip: isFr ? "Créer un trajet" : "Create a trip",
    qaMessages: "Messages",
    qaPayments: isFr ? "Paiements" : "Payments",
    qaYamber: isFr ? "Devenir Voyageur" : "Become a Traveler",
    qaSecurity: isFr ? "Sécurité" : "Security",
    qaProfile: isFr ? "Mon profil" : "My profile",
    qaSettings: isFr ? "Paramètres" : "Settings",
    qaHelp: isFr ? "Aide" : "Help",

    // Shared labels
    active: isFr ? "Actif" : "Active",
    completed: isFr ? "Terminé" : "Completed",
    draft: isFr ? "Brouillon" : "Draft",
    pending: isFr ? "En attente" : "Pending",
    inTransit: isFr ? "En transit" : "In transit",
    delivered: isFr ? "Livré" : "Delivered",
    received: isFr ? "Reçu" : "Received",
    inProgress: isFr ? "En cours" : "In progress",
    revenue: isFr ? "Revenus" : "Revenue",
    spent: isFr ? "Dépensés" : "Spent",
    qaSavedRoutes: isFr ? "Créer une alerte" : "Create alert",
    edit: isFr ? "Modifier" : "Edit",
    manage: isFr ? "Gérer" : "Manage",
    change: isFr ? "Changer" : "Change",
    createTrip: isFr ? "Créer un trajet" : "Create a trip",
    newTrip: isFr ? "Nouveau trajet" : "New trip",
    newTripDesc: isFr
      ? "Publie ton prochain voyage et gagne de l'argent en transportant des colis"
      : "Publish your next trip and earn money carrying parcels",
    openStripe: isFr ? "Ouvrir Stripe Dashboard" : "Open Stripe Dashboard",
    stripeDesc: isFr
      ? "Gère tes virements et coordonnées bancaires"
      : "Manage your transfers and bank details",
    emailVerified: isFr ? "Email vérifié" : "Email verified",
    phoneVerified: isFr ? "Tél vérifié" : "Phone verified",
    onboardingDone: isFr ? "Onboarding terminé · Stripe Connect actif" : "Onboarding done · Stripe Connect active",
    password: isFr ? "Mot de passe" : "Password",
    passwordSub: isFr ? "Modifié il y a 3 mois" : "Changed 3 months ago",
    twoFa: isFr ? "Double authentification" : "Two-factor authentication",
    twoFaSub: isFr ? "Ajoute une couche de sécurité" : "Add an extra layer of security",
    activeSessions: isFr ? "Sessions actives" : "Active sessions",
    activeSessionsSub: isFr ? "2 appareils connectés" : "2 connected devices",
    publicProfile: isFr ? "Profil public" : "Public profile",
    publicProfileSub: isFr ? "Visible par les autres utilisateurs" : "Visible to other users",
    showCity: isFr ? "Afficher ma ville" : "Show my city",
    showCitySub: isFr ? "Ta ville apparaît sur ton profil" : "Your city appears on your profile",
    language: isFr ? "Langue" : "Language",
    theme: isFr ? "Thème" : "Theme",
    themeSub: isFr ? "Automatique" : "Automatic",
    // ANO-WEB-86 (recette 5.26) — l'écran promettait des réglages qui n'existaient pas. Les
    // libellés disent maintenant ce que la plateforme sait faire : trois choix de thème, la
    // seule préférence email réellement coupable (la relance des messages non lus, D61), et le
    // push annoncé pour ce qu'il est — absent.
    themeAuto: isFr ? "Automatique" : "Automatic",
    themeLight: isFr ? "Clair" : "Light",
    themeDark: isFr ? "Sombre" : "Dark",
    themeAutoSub: isFr ? "Automatique — suit le réglage de ton appareil" : "Automatic — follows your device setting",
    emailNotif: isFr ? "Notifications email" : "Email notifications",
    emailNotifSub: isFr
      ? "Relance des messages non lus. Les emails d'un Deal en cours (demande, paiement, livraison) ne se coupent pas."
      : "Unread message reminders. Emails about an ongoing deal (request, payment, delivery) can't be turned off.",
    emailNotifError: isFr ? "Réglage non enregistré, réessaie." : "Setting not saved, try again.",
    pushNotif: isFr ? "Notifications push" : "Push notifications",
    pushNotifSub: isFr
      ? "Indisponible pour l'instant : les alertes arrivent dans la cloche et par email."
      : "Not available yet: alerts arrive in the bell and by email.",
    thisMonth: isFr ? "ce mois" : "this month",
    // D67 — profil éditable
    profilePage: {
      firstName: isFr ? "Prénom" : "First name",
      lastName: isFr ? "Nom" : "Last name",
      birthDate: isFr ? "Date de naissance" : "Date of birth",
      birthDateHint: isFr ? "Jamais affichée ; sert à pré-remplir Stripe pour les Voyageurs." : "Never shown; pre-fills Stripe for Travelers.",
      /**
       * D178 — le lieu déclaré. **L'aide dit à quoi il sert ET ce qui est
       * public**, parce que c'est la seule donnée de cette page que l'autre
       * partie d'un deal verra. Pas de rue, pas de code postal : *la précision
       * qu'on ne demande pas est la fuite qu'on n'aura pas.*
       */
      country: isFr ? "Pays" : "Country",
      countryPlaceholder: isFr ? "Choisis ton pays" : "Choose your country",
      city: isFr ? "Ville" : "City",
      cityPlaceholder: isFr ? "Ta ville" : "Your city",
      cityNeedsCountry: isFr ? "Choisis d'abord ton pays." : "Choose your country first.",
      locationHint: isFr
        ? "Sert à situer ton profil pour l'autre partie d'un deal. Seule la ville est visible, et seulement si tu l'autorises ci-dessous."
        : "Used to situate your profile for the other party in a deal. Only the city is visible, and only if you allow it below.",
      locationClearHint: isFr
        ? "Vide le pays pour retirer ton lieu."
        : "Clear the country to remove your location.",
      displayName: isFr ? "Nom affiché sur ta page Voyageur" : "Name shown on your Traveler page",
      bio: isFr ? "Présentation" : "About you",
      save: isFr ? "Enregistrer" : "Save",
      saved: isFr ? "Profil enregistré." : "Profile saved.",
      nothingToSave: isFr ? "Rien à enregistrer." : "Nothing to save.",
      fixFields: isFr ? "Corrige les champs signalés." : "Fix the highlighted fields.",
      error: isFr ? "Impossible pour le moment, réessaie." : "Not possible right now, try again.",
      avatarAdd: isFr ? "Ajouter une photo" : "Add a photo",
      avatarChange: isFr ? "Changer la photo" : "Change the photo",
      avatarRemove: isFr ? "Retirer" : "Remove",
      avatarHint: isFr ? "JPEG, PNG ou WebP, 2 Mo au plus. Visible sur ta page publique et dans les deals." : "JPEG, PNG or WebP, up to 2 MB. Shown on your public page and in deals.",
      avatarSaved: isFr ? "Photo enregistrée." : "Photo saved.",
      avatarRemoved: isFr ? "Photo retirée." : "Photo removed.",
      avatarTooLarge: isFr ? "Photo trop lourde (2 Mo au plus)." : "Photo too large (2 MB max).",
      avatarBadType: isFr ? "Format non accepté (JPEG, PNG ou WebP)." : "Format not accepted (JPEG, PNG or WebP).",
      viewPublic: isFr ? "Voir mon profil public" : "View my public profile",
      publicProfileHint: isFr ? "Désactivé : ta page n'est plus visible des autres membres. Tes trajets publiés restent visibles avec ton prénom." : "Off: your page is no longer visible to other members. Your published trips stay visible with your first name.",
      errors: {
        INVALID_DATE: isFr ? "Date invalide." : "Invalid date.",
        IN_THE_FUTURE: isFr ? "La date est dans le futur." : "The date is in the future.",
        TOO_YOUNG: isFr ? "Il faut avoir 16 ans au moins." : "You must be at least 16.",
        NO_CARRIER_PAGE: isFr ? "Réservé aux Voyageurs." : "Travelers only.",
      } as Record<string, string>,
    },
    // D65 — porte sudo (SES-03) et page Sécurité
    sudo: {
      title: isFr ? "Confirme que c'est bien toi" : "Confirm it's you",
      explain: isFr ? "Pour ce geste sensible, on t'envoie un code à six chiffres par email. Il ouvre une fenêtre de 15 minutes sur cet appareil." : "For this sensitive action, we send you a six-digit code by email. It opens a 15-minute window on this device.",
      send: isFr ? "M'envoyer le code" : "Send me the code",
      resend: isFr ? "Renvoyer le code" : "Resend the code",
      sent: isFr ? "Code envoyé : regarde ta boîte mail (et les spams)." : "Code sent: check your inbox (and spam).",
      codeLabel: isFr ? "Code reçu par email" : "Code received by email",
      confirm: isFr ? "Confirmer" : "Confirm",
      cancel: isFr ? "Annuler" : "Cancel",
      error: isFr ? "Code refusé ou expiré, réessaie." : "Code refused or expired, try again.",
    },
    securityPage: {
      change: isFr ? "Changer" : "Change",
      cancel: isFr ? "Annuler" : "Cancel",
      error: isFr ? "Impossible pour le moment, réessaie." : "Not possible right now, try again.",
      passwordSub: isFr ? "Huit caractères au moins ; les autres appareils seront déconnectés" : "At least eight characters; other devices will be signed out",
      passwordTitle: isFr ? "Nouveau mot de passe" : "New password",
      passwordExplain: isFr ? "Après le changement, toutes tes autres sessions sont fermées et un email de confirmation t'est envoyé." : "After the change, all your other sessions are closed and a confirmation email is sent to you.",
      newPassword: isFr ? "Nouveau mot de passe" : "New password",
      confirmPassword: isFr ? "Confirme le mot de passe" : "Confirm the password",
      passwordMismatch: isFr ? "Les deux mots de passe ne correspondent pas." : "The two passwords do not match.",
      passwordConfirm: isFr ? "Changer le mot de passe" : "Change the password",
      passwordDone: isFr ? "Mot de passe changé." : "Password changed.",
      passwordDoneRevoked: isFr ? "Mot de passe changé, {n} autre(s) session(s) fermée(s)." : "Password changed, {n} other session(s) closed.",
      email: isFr ? "Adresse email" : "Email address",
      emailTitle: isFr ? "Nouvelle adresse email" : "New email address",
      emailExplain: isFr ? "Un code est envoyé à la nouvelle adresse pour la confirmer ; l'ancienne est prévenue et tes autres sessions sont fermées." : "A code is sent to the new address to confirm it; the old one is notified and your other sessions are closed.",
      newEmail: isFr ? "Nouvelle adresse" : "New address",
      emailSendCode: isFr ? "Envoyer le code à cette adresse" : "Send the code to this address",
      emailCodeSent: isFr ? "Code envoyé à {email}." : "Code sent to {email}.",
      emailCodeLabel: isFr ? "Code reçu sur la nouvelle adresse" : "Code received on the new address",
      emailConfirm: isFr ? "Confirmer la nouvelle adresse" : "Confirm the new address",
      emailDone: isFr ? "Adresse changée : {email}." : "Address changed: {email}.",
      sessionsSub: isFr ? "Les appareils connectés à ton compte ; déconnecte ceux que tu ne reconnais pas." : "The devices signed in to your account; sign out the ones you don't recognise.",
      revokeOthers: isFr ? "Déconnecter les autres appareils" : "Sign out other devices",
      revokeAll: isFr ? "Déconnecter tous les appareils" : "Sign out all devices",
      revokeAllHint: isFr ? "Ferme toutes les sessions, celle-ci comprise : tu devras te reconnecter." : "Closes every session, including this one; you will need to sign back in.",
      sessionsRevoked: isFr ? "{n} appareil(s) déconnecté(s)." : "{n} device(s) signed out.",
      sessionRevoked: isFr ? "Appareil déconnecté." : "Device signed out.",
      thisDevice: isFr ? "cet appareil" : "this device",
      lastActivity: isFr ? "Dernière activité" : "Last activity",
      remembered: isFr ? "connexion mémorisée" : "remembered sign-in",
      revoke: isFr ? "Déconnecter" : "Sign out",
      logoutHere: isFr ? "Me déconnecter ici" : "Sign me out here",
      logoutHereConfirm: isFr ? "Te déconnecter de cet appareil ? Tu devras te reconnecter." : "Sign out of this device? You will need to sign back in.",
    },
    // C-PR8b (D63) — mes données
    privacy: {
      title: isFr ? "Mes données" : "My data",
      sub: isFr ? "Ce que Yamba garde, ce que tu peux télécharger ou supprimer" : "What Yamba keeps, what you can download or delete",
      reminders: isFr ? "Relance par email des messages non lus" : "Email reminders for unread messages",
      remindersSub: isFr ? "Un email si un message reste sans lecture 15 minutes, au plus un par heure" : "An email if a message stays unread for 15 minutes, at most one per hour",
      analytics: isFr ? "Mesure d'audience" : "Audience measurement",
      analyticsSub: isFr ? "Pages vues, recherches, étapes de réservation — pour améliorer Yamba, jamais pour la publicité" : "Page views, searches, booking steps — to improve Yamba, never for advertising",
      export: isFr ? "Télécharger mes données" : "Download my data",
      exportSub: isFr ? "Un fichier JSON avec ton profil, tes trajets, tes réservations, tes messages… Une fois par 24 h." : "A JSON file with your profile, trips, bookings, messages… Once per 24 hours.",
      exportAction: isFr ? "Télécharger" : "Download",
      exportConfirm: isFr ? "Télécharger le fichier" : "Download the file",
      exportDone: isFr ? "Ton fichier est téléchargé." : "Your file has been downloaded.",
      erase: isFr ? "Supprimer mon compte" : "Delete my account",
      eraseSub: isFr ? "Immédiat et irréversible. Tes réservations et litiges restent, sans ton nom." : "Immediate and irreversible. Your bookings and disputes remain, without your name.",
      eraseAction: isFr ? "Supprimer" : "Delete",
      eraseConfirm: isFr ? "Supprimer définitivement mon compte" : "Permanently delete my account",
      eraseExplain: isFr
        ? "Ton identité, tes coordonnées, tes adresses, tes alertes, tes favoris et tes justificatifs seront effacés. L'historique de tes réservations et de tes litiges reste (obligations comptables), ainsi que les avis et les messages déjà échangés, sans ton nom. Ton compte Stripe n'est pas supprimé par Yamba."
        : "Your identity, contact details, addresses, alerts, favourites and documents will be erased. Your booking and dispute history remains (accounting obligations), as do reviews and messages already exchanged, without your name. Your Stripe account is not deleted by Yamba.",
      blocked: isFr ? "Impossible pour l'instant : termine d'abord ce qui est en cours." : "Not possible yet: finish what is in progress first.",
      blockers: {
        ACTIVE_DEAL: isFr ? "Un deal est en cours (accepté, en transit, livré ou en litige)." : "A deal is in progress (accepted, in transit, delivered or disputed).",
        PENDING_REQUEST: isFr ? "Une demande de réservation attend une réponse." : "A booking request is awaiting an answer.",
        PAYOUT_PENDING: isFr ? "Un versement t'est encore dû ou a échoué." : "A payout is still owed to you or has failed.",
        RETENTION_HELD: isFr ? "Une retenue d'annulation est en médiation." : "A cancellation retention is under mediation.",
        PUBLISHED_TRIP: isFr ? "Un trajet est encore publié ou en pause : annule-le d'abord." : "A trip is still published or paused: cancel it first.",
        ADMIN_ACCOUNT: isFr ? "Ce compte porte un profil administrateur : demande sa révocation." : "This account holds an admin profile: ask for it to be revoked.",
      } as Record<string, string>,
      codeExplain: isFr ? "Par sécurité, on t'envoie un code à six chiffres par email." : "For security, we send you a six-digit code by email.",
      codeSend: isFr ? "M'envoyer le code" : "Send me the code",
      codeResend: isFr ? "Renvoyer le code" : "Resend the code",
      codeSent: isFr ? "Code envoyé : regarde ta boîte mail (et les spams)." : "Code sent: check your inbox (and spam).",
      codeLabel: isFr ? "Code reçu par email" : "Code received by email",
      confirmLabel: isFr ? "Tape SUPPRIMER pour confirmer" : "Type SUPPRIMER to confirm",
      // ANO-WEB-84 (recette 5.25) : le refus arrivait en ANGLAIS (le `message` brut du serveur) — un refus métier
      // porte un `details.code`, et c'est le front qui le dit dans la langue du membre (A146).
      exportRateLimited: isFr
        ? "Un seul export par 24 heures : tu pourras en redemander un demain."
        : "One export per 24 hours: you can request another one tomorrow.",
      cancel: isFr ? "Annuler" : "Cancel",
      error: isFr ? "Impossible pour le moment, réessaie." : "Not possible right now, try again.",
    },
  };
}

export type DashboardCopy = ReturnType<typeof getDashboardCopy>;
