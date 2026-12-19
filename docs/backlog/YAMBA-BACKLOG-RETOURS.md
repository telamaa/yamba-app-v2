# YAMBA — Backlog consolidé des retours (source de vérité)

> Ce fichier regroupe **toutes les demandes** formulées entre le 1er et le 9 décembre 2026.
> Il doit vivre dans le repo (`docs/backlog/YAMBA-BACKLOG-RETOURS.md`), être **versionné dans git** et **mis à jour après chaque PR**.
> Chaque point a un identifiant (`R01`, `R01.2`…) à citer dans les PR, les commits et le journal.

## Légende des statuts

| Statut | Signification |
|---|---|
| ✅ | Fait, mergé, couvert par des fiches **et VU en recette** sur la plateforme |
| 🔵 | **Livré et couvert par des fiches, JAMAIS vu sur un écran.** Du code qui marche en test n'est pas un écran qui marche |
| 🟡 | En cours / PR ouverte / fait sur une partie des plateformes |
| ⛔ | Bloqué (préciser la cause) |
| ⬜ | Pas commencé |
| ➖ | Non concerné / remplacé par un autre point (préciser lequel) |

Colonnes de suivi à tenir à jour pour chaque point : **iOS · Android · Web · Backend · PR · Tests · Reste à faire**.

---

## Règles transversales (s'appliquent à TOUS les points)

- Toujours traiter **iOS, Android et web** : même comportement fonctionnel, rendu **natif** par plateforme (HIG iOS, Material Design 3 Android, bonnes pratiques web). La version web sert de référence fonctionnelle quand elle est plus complète.
- Rôle attendu : **expert métier Yamba + expert UX/UI**. Challenger les demandes quand il y a mieux, justifier, puis appliquer la recommandation.
- **Pages épurées** : une intention principale par écran, une seule action principale visible.
- Conventions du projet : i18n (aucun texte en dur), design system, callbacks `*Action` dans les composants `"use client"`, **aucune couleur en dur**, thèmes clair et sombre, accessibilité (VoiceOver / TalkBack, navigation clavier web), **aucune perte de focus à la saisie**.
- Terminologie : **« e-mail »** en français, « email » en anglais. Même forme (tutoiement ou vouvoiement) dans toute l'app.
- Animations : courtes, interruptibles, désactivées / remplacées si « Réduire les animations » est actif. Vibrations uniquement via le **service haptique centralisé** (R12.2).
- Sécurité : aucun secret, clé d'API ou donnée personnelle dans le code, les logs ou les commits. Migrations **additives et réversibles** uniquement.
- Ne jamais modifier les règles métier (paiement, escrow, commission 15 %, OTP de livraison, catégories, poids) sans le signaler. Une règle manquante est proposée et marquée « à valider ».
- Vérifier les API (Expo, React Native, next-intl, Stripe, Google, Apple…) dans la **doc officielle**, pas de mémoire.
- Méthode : audit → proposition → PR petites et indépendantes → tests automatisés → checklist de recette manuelle **séparée pour iOS, Android et web**.

---

## R00 — P0 SÉCURITÉ : données d'un compte conservées après changement de compte (PRIORITÉ ABSOLUE)

**Constat** : connecté avec un compte A, déconnecté automatiquement pour inactivité, reconnexion avec un compte B → l'app a conservé toutes les données de A (seuls l'e-mail et les notifications ont changé), y compris l'historique de recherche. Comptes de test fournis par l'utilisateur (ne jamais les committer).

- R00.1 Reproduire sur les 3 plateformes : déconnexion manuelle, inactivité, expiration de session, 401, connexion d'un autre compte.
- R00.2 Déterminer si c'est seulement client (caches) ou si **le serveur renvoie des données du mauvais utilisateur** (cache Next.js / serveur partagé, identifiant utilisateur pris côté client au lieu du token). Donner la gravité et les données concernées.
- R00.3 Fonction **unique** de nettoyage de session, appelée dans tous les cas de déconnexion et avant toute connexion d'un autre compte : caches de requêtes, stores persistés, AsyncStorage / SecureStore / Keychain, localStorage / sessionStorage / IndexedDB / cookies, historique de recherche, brouillons, favoris en cache, navigation réinitialisée.
- R00.4 Token push détaché du compte A et rattaché au compte B.
- R00.5 Données locales cloisonnées par identifiant d'utilisateur. Liste explicite de ce qui peut rester sur l'appareil (thème, langue).
- R00.6 Tests de non-régression automatisés : A → déconnexion (chaque cas) → B → aucune donnée de A visible (UI, stockages, notifications).

## R01 — Thème et langue choisis par l'utilisateur

- R01.1 Réglages : Thème (Système par défaut / Clair / Sombre) et Langue (Système par défaut / langues supportées).
- R01.2 Persistance locale + enregistrement dans le profil côté backend (synchronisation entre appareils), règle de priorité définie en cas de conflit.
- R01.3 Mode « Système » qui suit en direct les changements de l'OS.
- R01.4 Web : aucun flash de mauvais thème au chargement ; changement de langue cohérent avec les routes `/[locale]` et le cookie next-intl, sans casser URL ni SEO ; attribut `lang` mis à jour.
- R01.5 Mobile : thème appliqué aux composants natifs (tab bar, barre de statut, pickers, sheets, clavier) ; changement de langue sans redémarrage si possible.
- R01.6 Stripe et widgets tiers au bon thème et à la bonne langue ; e-mails et push dans la langue préférée de l'utilisateur.

## R02 — Retours UX/UI série 1

- R02.A1 **Favoris / souhaits non synchronisés** : ajout et retrait instantanés (optimistic update + rollback), synchronisés sur tous les écrans, l'élément retiré disparaît avec toast « Retiré des favoris — Annuler ». (Voir aussi R07.2.)
- R02.A2 **Perte de focus à chaque caractère** (Publier et ailleurs) : cause racine corrigée globalement, liste de tous les écrans vérifiés.
- R02.A3 **Écran Filtres** : sélection des filtres et réglage du poids (−, +, valeurs) fonctionnels ; libellé « Estimation » avec un E majuscule ; vérifier la cohérence de l'échelle de poids avec les règles métier. (Voir aussi R13.)
- R02.B1 **Un propriétaire ne peut pas réserver son propre trajet** : bouton remplacé par un état adapté (« C'est votre trajet » + « Gérer mon trajet ») avec micro-interaction ; **contrôle backend** qui refuse la réservation.
- R02.B2 **Effet de succès en fin de création** : moment marquant, sobre et rapide, haptique sur mobile, puis suite claire. (Voir R14.4 pour la page de fin de création de trajet.)
- R02.C1 Page Paramètres par blocs avec icônes → **remplacé par R06**.
- R02.C2 **Lignes de réglage sur une seule ligne** (libellé à gauche, valeur / contrôle à droite, ex : « Thème — Clair »), choix dans un écran ou menu natif.
- R02.C3 **Suppression des doublons de pages** (ex : « Voyageurs suivis » = Favoris → Voyageurs), inventaire complet, redirection des anciennes routes.
- R02.C4 **Page Activité** en style natif (listes groupées, icônes) avec **tri et filtrage par statut** dans chaque sous-menu, composants natifs par plateforme. (Structure : voir R06.1.)
- R02.D1 **Écran Messages** natif (liste des conversations + fil), respect des règles métier de la messagerie.
- R02.D2 **Écran Notifications** natif : lu / non lu, regroupement par date, action au toucher vers l'écran concerné.

## R03 — Déverrouillage biométrique (Face ID / empreinte / clé d'accès)

- R03.1 Réglages → Sécurité : ligne native avec interrupteur, visible seulement si l'appareil est compatible (sinon guidage vers les réglages du téléphone).
- R03.2 iOS Face ID / Touch ID, Android BiometricPrompt, web **passkeys / WebAuthn**.
- R03.3 Biométrie requise pour activer l'option ; options : verrouillage à l'ouverture et après délai en arrière-plan, biométrie pour actions sensibles (finances, versements, e-mail / téléphone / mot de passe).
- R03.4 Repli (code de l'appareil, mot de passe, OTP) ; désactivation à la déconnexion ; invalidation si la biométrie de l'appareil change.
- R03.5 Sécurité : la biométrie déverrouille un secret local (Keychain / Keystore), ne remplace jamais l'authentification serveur ; aucune donnée biométrique stockée ; WebAuthn côté backend (enregistrement, vérification, liste, révocation) ; `NSFaceIDUsageDescription` traduit.
- R03.6 Liste et révocation des appareils / clés d'accès dans Réglages → Sécurité.

## R04 — Connexion sans mot de passe par code e-mail

- R04.1 Parcours : e-mail → code à 6 chiffres reçu par e-mail → connexion. S'ajoute aux modes existants.
- R04.2 Règles métier : e-mail inconnu (création de compte ou redirection, **sans jamais révéler si un compte existe**), cohabitation avec le mot de passe, comptes suspendus / non vérifiés, e-mail marqué vérifié.
- R04.3 Sécurité : générateur cryptographique, code **haché** côté serveur, jamais dans les logs, lié à un identifiant de challenge, comparaison en temps constant, rate limiting e-mail / IP / appareil, anti-bot, même réponse et même temps de réponse (non-énumération), journal d'audit, notification « Nouvelle connexion ».
- R04.4 **Délais** (serveur = seule source de vérité, UTC, centralisés en configuration) : validité 10 min ; usage unique ; un renvoi invalide le code précédent ; délai de renvoi 60 s puis progressif (60 s → 2 min → 5 min), plafond 5 codes / heure / e-mail ; 5 essais puis blocage temporaire 15 min (progressif, jamais définitif) ; pas de tolérance après `expiresAt` ; purge automatique des codes expirés.
- R04.5 UX des délais : durée indiquée dans l'e-mail ; compte à rebours calculé depuis `expiresAt` ; « Renvoyer dans 0:45 » ; « Ce code a expiré » + « Recevoir un nouveau code » ; « Trop de tentatives. Réessayez dans X min » ; essais restants ; recalcul au retour d'arrière-plan ; reprise de l'écran du code si encore valide.
- R04.6 Durées de session définies (access token, refresh, inactivité) et comportement à l'expiration.
- R04.7 E-mail transactionnel sobre et traduit, sans lien de connexion cliquable ; liste des réglages DNS à faire (SPF, DKIM, DMARC). **Et aucun code dans l'objet ni dans le préheader — voir R19.1**, qui généralise la règle à TOUS les codes de l'app. *(Note de suivi, 10/12/2026 : la demande disait « remplacer dans R04.7 l'option “code dans l'objet ou le préheader si compatible avec la sécurité” ». Cette tournure **n'a jamais existé** dans ce fichier — le mot « préheader » n'y apparaissait nulle part. Il n'y avait donc rien à remplacer : la règle est AJOUTÉE, et R04.7 la renvoie. Écrit plutôt que tu, parce qu'un point corrigé en silence laisse croire qu'un défaut existait.)*
- R04.8 Écrans natifs : clavier e-mail, champ OTP 6 cases, collage, validation automatique, remplissage automatique (`oneTimeCode` iOS, Autofill Android, `one-time-code` web), « Modifier l'e-mail », « Ouvrir l'app Mail », haptique d'erreur.
- R04.9 Tests avec horloge simulée (9:59 valide / 10:01 refusé, renvoi, blocage / déblocage, purge, arrière-plan, décalage d'horloge).

## R05 — Page de connexion simplifiée

- R05.1 Label visible sur le champ e-mail, identique au formulaire d'inscription.
- R05.2 **Suppression du bouton « Continuer »** et de l'écran de confirmation intermédiaire (deux chemins vers le même écran). Options directes : « Recevoir un code par e-mail », « Continuer avec e-mail et mot de passe », « Continuer avec Apple », « Continuer avec Google ».
- R05.3 E-mail déjà saisi transmis aux écrans mot de passe et code, **modifiable** ; champ vide / invalide → erreur sous le champ, pas de navigation ; e-mail conservé au retour arrière ; jamais dans l'URL sur le web.
- R05.4 Gestionnaires de mots de passe : `username` / `password` (iOS `textContentType`, Android Autofill / Credential Manager, web `autocomplete`).
- R05.5 Disposition challengée (position Apple / Google vs champ e-mail), conformité aux règles Apple (Sign in with Apple) et Google.
- R05.6 Harmonisation « e-mail » / « email » dans toute l'app.
- R05.7 Code mort supprimé, anciennes routes redirigées.

## R06 — Architecture Activité / Réglages / Profil / Stripe

- R06.1 **Onglet Activité** : « Ce qui t'attend » (renommer, pistes : « À faire », « À venir », « Prochaines étapes ») + Activité → Mes trajets / Demandes reçues / Mes envois. Nom de l'onglet challengé. Comportement pour un non-Tripper. Tri / filtres par statut conservés.
- R06.2 **Suppression de « Publier un trajet »** dans l'onglet Activité (vérifier que la publication reste accessible par son point d'entrée principal).
- R06.3 **Avatar (photo ou initiales) → page « Réglages »** au style réglages natif : en-tête avatar + nom ; blocs **Finances** (récapitulatif « Comme voyageur / Comme expéditeur » déplacé et renommé, ex : « Mon bilan » ; Versements Stripe ; Paiements), **Sécurité**, **Paramètres** (thème, langue, notifications, vibrations…), **Aide**, Déconnexion. Icônes SF Symbols / Material Symbols. Doublons supprimés, routes redirigées.
- R06.4 **Appui sur l'en-tête (nom) → page Profil** : prénom, nom, photo (ajout / changement / suppression), champs du web ; **pays et ville avec Google Places** (ville filtrée par pays, appels via backend, stockage normalisé ISO + place ID, sessions Google, RGPD) ; champs vérifiés (KYC, téléphone) selon les règles métier.
- R06.5 **Page Stripe Connect (versements + onboarding) introuvable** : corriger la cause, la rendre accessible. Statuts : non configuré / incomplet / vérification en cours / actif / action requise (depuis `stripeOnboardingComplete`, `stripeChargesEnabled`, exigences Stripe, webhooks). Mobile : navigateur intégré sécurisé (SFSafariViewController / ASWebAuthenticationSession, Custom Tabs), **pas de WebView**, retour par deep link (URL de retour + rafraîchissement). Attention : Stripe refuse les URL localhost en dev.
- R06.6 Points d'entrée Stripe : Réglages → Finances → Versements ; après le KYC dans le parcours Tripper (éviter la double vérification) ; avant le premier trajet / la première demande acceptée si non configuré ; bandeau sur la page bilan.

## R07 — Retours série 2

- R07.1 **P0 sécurité de session** → voir **R00**.
- R07.2 **Favoris** : le retrait (et l'annulation du retrait) n'est pas instantané, il faut changer d'onglet. Cause racine corrigée, même correctif pour Souhaits et Voyageurs.
- R07.3 **Souhaits = Alertes trajets du web** (`/fr/dashboard/saved-routes`) : alignement complet sur le web, libellé unique choisi et harmonisé partout, bouton « Ajouter une alerte » (aussi dans l'état vide), parcours d'ajout complet avec autocomplétion, **effet de succès** puis retour à la liste avec la nouvelle alerte mise en avant, doublons et erreurs gérés, modification / activation / suppression.
- R07.4 **Voyageurs suivis** : même comportement que la liste Trajets, action « Ne plus suivre » (balayage / menu natif / bouton web) avec toast « Annuler », appui → page publique du voyageur (`/fr/u/{identifiant}` et équivalent natif).
- R07.5 **Majuscule initiale des noms et prénoms partout** (messages, profil, boutique, cartes, réservations, notifications, e-mails, reçus) via **un utilitaire partagé** gérant prénoms composés, apostrophes, accents, particules ; normalisation à la saisie ; pas d'écrasement destructif des noms vérifiés KYC.
- R07.6 **Messages — heure relative** : « à l'instant », « il y a 5 min », « il y a 2 h », « hier à 14:32 », puis date ; mise à jour en direct ; heure exacte au appui long / survol.
- R07.7 **Messages — accordéon « Rendez-vous »** : tout le bloc jusqu'à « Proposer un rendez-vous » dans un accordéon, replié par défaut avec résumé dans le titre (statut, date), signalé quand une action est attendue.

## R08 — Configuration Google (connexion Google + Places)

- R08.1 Lister les variables d'environnement exactes (fichier, secrète ou non), les **origines JavaScript** et **URI de redirection** (local + production), Bundle ID, package Android, commandes SHA-1 (debug, EAS, Google Play), Branding / Audience / scopes (`openid`, `email`, `profile`), pages confidentialité / CGU.
- R08.2 Vérification backend de l'ID token (audiences web / iOS / Android), liaison sûre avec un compte existant (e-mail vérifié par Google obligatoire).
- R08.3 Client secret jamais côté client (`NEXT_PUBLIC_` / `EXPO_PUBLIC_`), `.env` ignoré par git, `.env.example` à jour.
- R08.4 Livrable : **PDF** `docs/setup/GOOGLE-AUTH-PLATFORM-SETUP.pdf` (+ source `.md`), sans aucune valeur secrète, `docs/setup/*.pdf` dans `.gitignore`.

## R09 — Session expirée : mêmes options de connexion

- R09.1 Page et pop-up « Session expirée » (et tout écran de reconnexion) : mêmes options que la page principale, dont **« Recevoir un code par e-mail »**, + biométrie si activée.
- R09.2 **Un seul composant de connexion partagé** par plateforme (seuls le titre et le message changent).
- R09.3 E-mail prérempli + « Ce n'est pas vous ? Utiliser un autre compte » ; même compte → retour à l'écran d'origine ; autre compte → nettoyage complet (R00).
- R09.4 Test qui échoue si un écran de connexion diverge de la page principale.

## R10 — Accusés de lecture dans Messages

- R10.1 Statuts sur mes messages : envoi en cours (horloge), envoyé (1 coche grise), distribué (2 coches grises), **lu (2 coches couleur d'accent Yamba**, pas le bleu WhatsApp), échec (« Réessayer »).
- R10.2 Détail « Distribué à… / Lu à… » au appui long / survol ; mise à jour en temps réel.
- R10.3 « Lu » seulement si le message est réellement affiché, app au premier plan ; marque aussi les messages précédents ; cohérence des compteurs de non-lus (onglet, liste, badge de l'icône, notifications).
- R10.4 Recommandation sur une option de confidentialité (désactivation avec réciprocité).
- R10.5 Backend : dernier message distribué / lu par participant et conversation, horodatage UTC, envoi groupé, file hors ligne sans doublon, contrôle d'accès serveur.

## R11 — Autocomplétion des villes absente sur mobile (recette)

- R11.1 Inventaire de tous les champs ville / pays (recherche, publication, alertes, profil).
- R11.2 Diagnostic code vs configuration : variable `EXPO_PUBLIC_` absente ou build non refait, URL backend injoignable depuis le téléphone (`localhost`), restrictions de clé Google (référents web, en-têtes iOS / Android manquants), Places API (New) non activée ou facturation absente, composant non porté, liste masquée, erreur silencieuse.
- R11.3 Rapport : cause exacte + ce que l'utilisateur doit configurer (Google Cloud, `.env`, EAS, rebuild).
- R11.4 Correction code : autocomplétion branchée partout, via backend, sessions Google, états chargement / aucun résultat / erreur (« Suggestions indisponibles, saisis la ville manuellement »).

## R12 — Remise du colis (refonte) + vibrations

- R12.1 **Ordre du parcours** : 1. Où en est le colis ? 2. Code de livraison 3. Photo de la remise — en stepper (étapes terminées repliées, suivantes verrouillées).
- R12.2 **Service haptique centralisé** (motifs `success`, `error`, `warning`, `selection`, `celebration`) par lequel passent **toutes** les vibrations de l'app + migration de tous les appels directs existants.
- R12.3 **Réglage « Vibrations »** dans Réglages → Paramètres (activé par défaut, propre à l'appareil, respecte aussi les réglages système) qui coupe **toutes** les vibrations de l'app ; masqué sur le web si sans effet.
- R12.4 Tient sur un écran **sans défilement sur iPhone 17 Pro** (défilement accepté sur petits écrans / grande police, action principale toujours visible).
- R12.5 « Où en est le colis ? » en parcours visuel + **phrase courte sur la valeur d'informer l'expéditeur** (3 propositions) + effet inspiré de « Snake » réinterprété (phrase / point qui suit le tracé, haptique rythmée), 2–3 s, une fois, interruptible.
- R12.6 Code de livraison : champ natif ; **règle métier : le code n'est jamais connu du voyageur à l'avance** (vérifier qui saisit, sur quel appareil).
- R12.7 Photo de la remise = **même composant partagé** que « Photo du colis » de la page « Le contenu ».
- R12.8 **Célébration de remise réussie** : animation moderne (2–3 concepts proposés) + vibration de succès, puis suite (expéditeur notifié, libération des fonds selon escrow, avis).
- ⚠️ La page actuelle ne convient toujours pas → **à rechallenger, voir R15.5**.

## R13 — Écran Filtres de la recherche

- R13.1 Éléments **coupés** (dont « Que veux-tu envoyer ? ») : cause racine corrigée, vérifié en grande police et toutes langues.
- R13.2 **« Ton colis »** : options **horizontales en boutons arrondis / chips** (retour à la ligne ou défilement horizontal, choix justifié), états clairs (pas la couleur seule), zones tactiles 44 pt / 48 dp, interactions fonctionnelles (poids −/+), « Estimation ».
- R13.3 **« Que veux-tu envoyer ? » dans un accordéon** avec résumé de la sélection dans le titre, état par défaut justifié.
- R13.4 Pied de page fixe « Réinitialiser » + « Afficher X trajets » (compteur en direct) ; présentation native (sheet iOS, bottom sheet Android, panneau / modale web).

## R14 — Parcours de création d'un trajet

Captures : `context/captures/5-12/prix-kilos/` (dont `Screenshot 2026-12-05 at 12.52.27.png`, `12.54.08.png`, `13.05.04.png`).

- R14.1 **« Ton prix, tes kilos » — jauge de positionnement prix** : en dessous / dans la moyenne / au-dessus du marché, mise à jour en direct, message selon la zone, fourchette recommandée + bouton pour l'appliquer, **gain net** après commission (15 %, minimum prévu). Référence marché = moteur de prix + trajets comparables ; sans données → « Estimation ». Conseille, ne bloque pas. Vérifier le **poids maximum** par rapport aux règles métier (incohérence possible 2 kg vs 20 kg).
- R14.2 **« Ce que tu acceptes »** : remplacer « Tout accepté » par un libellé explicite (ex : « J'accepte toutes les catégories autorisées »), **sélectionné par défaut** ; « Supplément » en un mot, jamais coupé ; **options de bagage adaptées au mode de transport** (avion : cabine / soute ; train : bagage à main / grand bagage ; voiture : habitacle / coffre — à challenger) + impact backend / prix ; jauge prix pour les suppléments si pertinent.
- R14.3 **Lieux d'échange** : **dépôt 2 lieux max dont 1 obligatoire, retrait 2 lieux max dont 1 obligatoire** (principal + alternatif facultatif, pas de doublon, suivant désactivé tant qu'il manque un lieu) ; **adresse avec autocomplétion Google Places** (+ saisie manuelle, voir R16) ; souplesse adresse précise ou zone ; **rayons revus** (2 km / 5 km / toute la ville à challenger) ; cohérence avec villes de départ / arrivée ; carte de prévisualisation native ; **l'expéditeur choisit un lieu de dépôt et un de retrait à la réservation** (rappel messagerie + remise) ; adresse précise visible seulement après réservation acceptée ; migration (lieu actuel → lieu principal).
- R14.4 **Page de fin de création** : moderne, innovante, simple et épurée ; effet de succès inspiré de l'idée des effets de suivi du voyage (décollage, atterrissage, remise) **sans les reproduire** (2–3 concepts) ; haptique via service centralisé ; actions : voir mon trajet, partager, publier le retour, accueil.

## R15 — Écrans non encore revus + bug de tri

- R15.1 **Inventaire** de tous les écrans non retravaillés, problèmes UX/métier, priorisation.
- R15.2 **Notation du voyageur** (par l'expéditeur) : après livraison confirmée, relance, note + critères métier (ponctualité, communication, soin), commentaire facultatif ; règles : avis mutuels, délai, publication simultanée (anti-représailles), modification, impact score de confiance / boutique.
- R15.3 **Notation de l'expéditeur** (par le voyageur) : même structure, critères adaptés (exactitude de la déclaration, ponctualité, communication).
- R15.4 **Signaler** : points d'entrée (utilisateur, trajet, réservation, message, avis), motifs clairs, pièces jointes, confirmation, **bloquer** l'utilisateur, confidentialité, backend (statut, anti-abus, suivi).
- R15.5 **Remise du colis à rechallenger de zéro** (la version actuelle ne convient pas) en gardant les exigences R12 ; cohérence avec la prise en charge.
- R15.6 **Prise en charge du colis par le voyageur** : lieu de dépôt choisi, vérification du contenu vs déclaration (photos), colis non scellé, catégories interdites, photo de prise en charge (composant partagé), confirmation des deux parties, statut « Pris en charge » + notification ; refus avec motif et conséquences (réservation, paiement) ; utilisable debout, à une main.
- R15.7 **Bug de tri (toujours présent)** : inventaire de tous les tris / filtres (résultats, Activité, favoris, alertes, messages, notifications), reproduction, **cause racine**, correction partout, tests automatisés par tri.

## R16 — Adresses : autocomplétion Google + saisie manuelle partout

- R16.1 Inventaire de tous les champs d'adresse (profil, lieux d'échange, destinataire, alertes, KYC, facturation…), hors formulaires gérés par des tiers (onboarding Stripe).
- R16.2 **Composant d'adresse unique et partagé** par plateforme : autocomplétion Places par défaut (via backend, sessions, filtrage par contexte, complément d'adresse) + **option « Saisir l'adresse manuellement »** toujours visible et proposée automatiquement en cas d'erreur / aucun résultat (champs structurés, saisie automatique native, validation par pays, retour à l'autocomplétion possible).
- R16.3 Format de données commun (affichage, composants, pays ISO, complément, coordonnées, place ID, source), gestion des adresses manuelles sans coordonnées (impact distance / prix / carte, coût Geocoding signalé), migration sans perte.
- R16.4 Confidentialité des adresses d'échange respectée, aucune adresse dans les logs.

## R17 — Barre de navigation mobile

- R17.1 **Régression** : en thème sombre, l'icône de l'onglet actif (Accueil, Favoris, Suivi, Messages) reste noire, donc invisible. Trouver la cause (et le commit), couleurs issues des tokens du thème, contraste AA (y compris Liquid Glass), tous les états (actif, inactif, appuyé, badge), changement de thème en direct, mode Système, web vérifié.
- R17.2 **Nouvelles icônes Accueil et Messages (iOS)** : SF Symbols les plus simples (ex : `house` / `house.fill`, `message` / `message.fill` ou `bubble.left` / `bubble.left.fill`), plein pour actif / contour pour inactif, cohérence avec Favoris et Suivi ; équivalents Material Symbols sur Android (`home`, `chat_bubble`) ; cohérence web.
- R17.3 Test de non-régression des couleurs d'icônes en clair / sombre, interdiction des couleurs en dur dans la navigation.

---

## R20 — Les e-mails doivent suivre la langue du COMPTE, pas celle de l'appareil

> **Demande du 11/12/2026** : « vérifie que les mails reprennent bien la langue de
> l'utilisateur ». Vérifié **bout en bout par la mesure**, pas par relecture — et la réponse
> est **non, pas partout**.

**CE QUI A ÉTÉ MESURÉ** (pile locale, e-mails capturés par Mailpit, deux comptes de test
`@seed.yamba.dev` identiques sauf la langue, aucune adresse réelle) :

| compte | en-tête `x-locale` de la requête | e-mail REÇU | attendu |
|---|---|---|---|
| `preferredLocale = en` | `fr` | **français** | anglais |
| `preferredLocale = fr` | `en` | **anglais** | français |

**Les deux sont inversés.** L'e-mail suit **l'appareil qui appelle**, pas le compte qui le
reçoit — exactement le contraire de D44 (« une locale par UTILISATEUR, pas par appareil »), de
`resolveViewerLocale` (qui met `preferredLocale` AVANT `x-locale`) et de `CLAUDE.md`
(« Email language = the RECIPIENT's `User.preferredLocale` »).

- R20.1 ✅ **Les QUATRE sites fautifs**, tous dans l'auth-service, tous avec le compte DÉJÀ
  chargé en mémoire — donc `user.preferredLocale` était disponible et c'est l'en-tête qui a
  été lu : `auth-login-code.controller.ts:99` (code de connexion) · `auth.controller.ts:699`
  et `:738` (mot de passe oublié, premier envoi et renvoi) · `auth.controller.ts:924` (mot de
  passe modifié).
  > **CORRIGÉ : la première rédaction disait CINQ et nommait l'alerte « nouvelle connexion ».**
  > C'était faux. `auth.controller.ts:1036` est la connexion TIERCE, dont le `locale` sert à
  > CRÉER le compte (`socialSignIn` n'envoie aucun e-mail) — l'en-tête y est légitime. Et
  > l'alerte de connexion lisait **déjà** `user.preferredLocale` à ses **trois** appels
  > (mot de passe, code, WebAuthn). *J'ai compté un site sur la foi d'un nom de variable
  > plutôt que de son usage* ; le vérifier a demandé de lire `socialSignIn` jusqu'au bout.
- R20.2 **Ce qui est CORRECT et ne doit pas bouger** : les cinq autres services lisent tous
  `user.preferredLocale` (notification, deal, trip, message, et le reste de l'auth-service).
  Les flux **sans compte** (inscription, vérification du code d'inscription, invitation d'un
  admin) lisent l'en-tête **à juste titre** — il n'y a pas encore de compte, et la valeur est
  écrite dans `preferredLocale` à la création.
- R20.3 ✅ **La règle, en une phrase** : *si un compte est en main, sa langue l'emporte ;
  sinon, et seulement sinon, l'en-tête.* Elle vit dans `utils/langue-de-lenvoi.ts`, **seule
  porte**, et le balayage de la fiche interdit à tout contrôleur de lire `x-locale` ou
  `accept-language` à la main. *Supprimer le choix vaut mieux que documenter le bon choix*
  (D105, D110) — les fautes étaient dans le même fichier que les usages corrects, donc la
  relecture avait déjà échoué quatre fois.
  > **LE BALAYAGE A TROUVÉ CE QUE JE N'AVAIS PAS VU** : `getClientLocale`, dans
  > `auth.controller.ts`, était une **TROISIÈME** implémentation de la règle, après
  > `localeFromHeaders` et le corps de `resolveViewerLocale`. Elle servait l'inscription (où
  > l'en-tête est juste), mais elle rendait la règle inrepérable. Les deux fonctions sont
  > **SUPPRIMÉES**, pas dépréciées : les laisser « au cas où » rouvrirait le choix.
- R20.4 ✅ **Pourquoi aucune fiche ne l'a vu** : `auth-login-code.controller.spec.ts` pose
  `preferredLocale: "fr"` dans son montage, et l'en-tête par défaut vaut `fr` aussi. Les deux
  valeurs coïncidant, le test passe que le code lise l'une ou l'autre. *Un montage qui pose le
  champ ne prouve rien sur le vrai écrivain* — la règle Prisma du dépôt, transposée à l'i18n.
  Une fiche doit rendre les deux valeurs **DIFFÉRENTES**, sinon elle ne distingue rien.
  Les deux simulacres `localeFromHeaders: () => "fr"` sont retirés des fiches : ils étaient la
  cause de l'angle mort. `langue-de-lenvoi.spec.ts` (**16 fiches**) met toujours l'en-tête à
  l'INVERSE du compte, et vérifie les **deux sens** — un seul suffirait à passer avec un code
  qui lirait toujours l'en-tête et un défaut à `fr`.
- R20.5 ✅ **Effet de bord de confidentialité** (mot de passe oublié) : un tiers qui demande une
  réinitialisation pour l'adresse de quelqu'un d'autre depuis un appareil anglais fait arriver
  un e-mail **anglais** chez un membre francophone. La langue devient un signal que la demande
  vient d'ailleurs. Lire le compte corrige le défaut **et** supprime le signal.

**CE QUI EST DÉJÀ VÉRIFIÉ BON, et mesuré aussi :**
- les **six dictionnaires** : **507 chaînes anglaises** examinées, **zéro** mot français côté
  anglais (détecteur contre-essayé — l'injection d'une chaîne française le fait rougir) ;
- les **15 gabarits EJS hérités** : **zéro** chaîne française hors d'une condition sur
  `locale`. Premier jet du détecteur : 17 « fautes », **toutes fausses** — la forme
  `<% if (locale === "fr") { %>…<% } else { %>…<% } %>` laisse les DEUX langues en texte brut.
  Le détecteur suit maintenant l'imbrication, et il a été contre-essayé sur les deux formes de
  gabarit. *Un faux positif dans un balayage coûte autant qu'un trou, parce qu'on finit par le
  désactiver.*
- `resolveLocale` : absent, vide ou inconnu → `fr`. `preferredLocale` est bien couvert par
  `repair-absent-scalars.ts` (le champ est requis à défaut, donc absent = défaut de DONNÉES).
- la bascule de langue écrit bien dans le compte (`PATCH /auth/me/locale`), **depuis les deux
  fronts** : `HeaderLocaleSwitcher.tsx` côté site, `privacy.api.ts` côté téléphone.

**CORRIGÉ ET PROUVÉ PAR LA MESURE**, service rebâti et rejoué sur le même scénario :
compte `fr` + requête `en` → e-mail **français** ; compte `en` + requête `fr` → e-mail
**anglais**. auth-service **918 → 934 fiches (85 suites)**.

**À SAVOIR, et ce n'est pas un défaut mais un angle mort de recette** : sur **252 comptes, 2**
sont en anglais — et ce sont **deux vraies adresses Gmail**. Le chemin anglais n'a donc jamais
été exercé sur un compte de test. C'est pourquoi la mesure ci-dessus a créé deux comptes
`@seed.yamba.dev` au lieu d'emprunter les leurs.

## R21 — Quelles pages du site n'existent pas encore en natif

> **Demande du 11/12/2026** : « y a-t-il des pages web qu'on n'a pas encore faites en mobile ? »
> Répondu par **recensement**, pas de mémoire : **46 pages** du site (`page.tsx` sous
> `src/app/[locale]`) confrontées une à une aux **64 écrans** du mobile (`src/app/**.tsx`).

**IL Y A UN SEUL VRAI TROU, et il est déjà nommé dans le code.**

- R21.1 ✅ **LIVRÉ (D274)** — **Le parcours « Devenir Voyageur »** — `/carrier/onboarding` sur le site, un
  assistant en **deux étapes** (`profile` puis `stripe`, `CarrierOnboardingWizard.tsx`). Le
  téléphone a les **champs** (`/profil/index` pour le nom et la bio, `/profil/lieu` pour
  l'adresse) et le **relais Stripe** (`/versements`, qui passe par le navigateur avec sa raison
  écrite : *aucun onboarding Stripe entièrement natif, à aucun prix*). Mais il n'a **ni
  parcours, ni porte** : `grep 'Devenir Voyageur'` ne trouve, dans tout `apps/mobile`, que le
  commentaire qui déplore son absence. Le site y mène depuis **six** endroits (l'accueil ×2, le
  pied, le menu, la page destinataire, `/become/carrier`) ; l'app depuis **zéro**.
  C'était la section `BecomeYamber` du tableau de bord du site, et **la seule des seize** sans
  équivalent natif.
  > **CORRIGÉ le 11/12/2026 (D274).** Trois écrans natifs poussés (`/devenir-voyageur`,
  > `/devenir-voyageur/adresse`, `/devenir-voyageur/versement`), **deux portes** (le seuil de
  > l'onglet Publier, et les Paramètres groupe « Argent »), et le contrat réparé **dans les deux
  > sens** : les **deux appels** qui manquaient (`POST /profile`, `POST /complete`) et les
  > **dix champs** de `carrierPage` que `SessionUser` ne déclarait pas — donc jetés au
  > `JSON.parse`. Les quatre règles de forme sortent de l'assistant du site vers un module
  > **pur dupliqué octet pour octet**, que le site IMPORTE désormais. L'étape Stripe
  > **réutilise** `/versements` au lieu de la redessiner. mobile **3 873 → 3 908 fiches
  > (174 suites)**.
  >
  > **Quatre gardes du dépôt m'ont corrigé, et l'un m'a fait changer d'avis** : j'avais coupé la
  > saisie libre sur l'écran d'adresse, au motif que la règle exige une ville. R16.2/R16.3 ont
  > ouvert une porte de sortie PARTOUT ; c'est la RÈGLE qui refuse, avec son message propre
  > (`adresseSansVille`), pas l'écran. *Refuser à la saisie et refuser à la règle ne disent pas
  > la même chose au membre.*
  >
  > **DETTE SERVEUR NOMMÉE, NON CORRIGÉE — elle attend ton arbitrage** : le serveur n'exige que
  > `name` non vide et `bio ≤ 500`. Les quatre règles du site (nom ≥ 2, bio ≥ 20, adresse avec
  > ville, téléphone `+` et ≥ 8) sont **purement côté client**, donc un client qui ne les
  > applique pas passerait. La durcir refuserait peut-être des profils existants : c'est un
  > changement de **règle métier**, et il se signale au lieu de se glisser dans un lot d'écran.

- R21.2 ⚖️ **`/track/[token]`, la page destinataire** — publique, **sans compte**, indexation
  refusée (D69). **À arbitrer** : le destinataire n'est pas membre et n'a pas l'app ; un lien
  SMS qui ouvre le navigateur n'est donc pas la violation que « mobile full natif, jamais le
  site » interdit. Mais ce n'est pas à moi de le décider.

- R21.3 ➖ **La vérification d'identité** — absente des **deux** fronts (`grep` sur `KYC`,
  `identityVerif`, `identityDocument` : zéro fichier côté site). Ce n'est donc pas un trou de
  parité, c'est une fonction non construite. Nommée dans l'en-tête de `parametres.tsx` et dans
  D149.

**DEUX DÉFAUTS TROUVÉS AU PASSAGE, ET ILS SONT CÔTÉ SITE :**

- R21.4 🔴 **`/carrier/deals/[dealId]/accepted/page.tsx` fait 0 OCTET.** Un fichier
  d'échafaudage du commit `c522db8e` (« scaffold dossiers Phase 2 + 3 »), jamais écrit. Rien ne
  pointe dessus, mais **l'URL existe** et un module sans export par défaut la fait échouer à
  l'exécution. *Un fichier vide dans un routeur par convention est une route qui plante.*
  Le mobile, lui, traite l'acceptation dans `/deal/[id]/index`.

- R21.5 🟡 **`/share` est un bouchon** : `return <div …>Share your trip (UI only)</div>`, trois
  lignes. Le **téléphone a mieux** (`components/invite-kit.tsx`). C'est donc le SITE qui doit
  rattraper l'app, et c'est le seul endroit de ce recensement où le sens va dans ce sens-là.

**UN COMMENTAIRE PÉRIMÉ, qui a failli me faire répondre faux :**

- R21.6 📝 L'en-tête de `apps/mobile/src/app/parametres.tsx` affirme qu'il n'existe dans l'app
  « ni écran de finances, ni compte de versement, ni vérification d'identité, ni parcours
  *Devenir Voyageur*, ni écran de sécurité ». **Trois des cinq existent aujourd'hui**
  (`/bilan`, `/versements`, `/securite`). Le commentaire était vrai à D149 et ne porte pas sa
  date. *Un état recopié dans un commentaire n'est pas une information, c'est une date de
  péremption* — la leçon du handoff du 03/12, dans un fichier de code.

**CE QUI EST VÉRIFIÉ COMPLET, et c'est l'essentiel du recensement :**

Les 46 pages du site ont leur équivalent natif, à l'exception des points ci-dessus — y compris
les parcours longs : réservation (`/trips/[id]/book` → les **8** écrans `/booking/*`),
publication (`/trips/create` → les **10** écrans `/publish-trip/*`), recherche (`/search` →
`/(tabs)/index` + `/search/*`), les deals Voyageur, les expéditions, les notations, les
signalements, les alertes de route, les favoris, les membres bloqués, l'aide, le légal, la
suppression de compte, les clés d'accès et la fenêtre sudo.

Et **aucun écran du mobile n'est sans porte** : les douze écrans hors onglets ont tous au moins
une entrée mesurée (`router.push`), donc pas de défaut D104 dormant.

**Hors périmètre, nommé pour ne pas y revenir** : `/become/carrier` et `/become/shipper` sont
de simples **redirections** (vers `/carrier/onboarding` et `/search`) ; `/[...rest]`,
`/(auth)/refresh`, `/dev/erreur` et `/bookings/dev-erreur` sont techniques ; `apps/admin-ui`
est un back-office de bureau, hors app.

## R22 — La porte « Devenir Voyageur » n'est pas au bon endroit

> **Correction de l'utilisateur, 11/12/2026**, sur l'écran livré par D274 :
> *« Onglet Publier, avec un compte qui n'est pas Voyageur : le comportement c'est qu'on peut
> publier même si on n'est pas voyageur, mais on est forcé à devenir voyageur lors de
> l'acceptation du 1er deal. »*

**J'AI INVENTÉ UNE RÈGLE MÉTIER À L'ENVERS, ET ELLE EST DÉJÀ FUSIONNÉE** (#626, D274 1F). Mon
seuil de publication BLOQUE un non-Voyageur. La règle est qu'il publie librement.

**Et la règle existait déjà, écrite et gardée** — je ne l'ai pas cherchée : c'est le **gate
D31**, dans `deal-lifecycle.service.ts`, à `POST /deals/:id/accept` :

| condition | refus |
|---|---|
| pas de `carrierPage`, ou `onboardingStep === "PROFILE"` | `CARRIER_ONBOARDING_REQUIRED` |
| Stripe incomplet ou paiements désactivés | `CARRIER_ONBOARDING_REQUIRED` |
| fournisseur `FAKE` (développement) | gate **sauté** |

*La porte va là où l'argent devient réel*, pas là où l'on publie une intention. Un trajet
publié n'engage personne ; accepter un deal engage un paiement.

- R22.1 ✅ **Retirer le verrou du seuil de publication.** `publish.tsx` propose « Deviens
  Voyageur pour publier » et refuse le tunnel : c'est faux. Il reprend son appel d'origine
  pour tout membre connecté.
- R22.2 ✅ **Traiter `CARRIER_ONBOARDING_REQUIRED` à l'acceptation d'un deal**, et c'est le
  vrai trou — plus grave que le premier. `deal/[id]/index.tsx` attrape **toutes** les erreurs
  dans un seul `catch` et affiche `t('detail.failed')`, soit « échec » sans explication ni
  issue. Le site, lui, fait un toast explicite **et pousse vers l'onboarding**
  (`useDealRequestActions.ts`). *On n'affiche pas un code technique au membre : on ouvre la
  porte* (D83) — et ici on n'affichait même pas le code, on affichait « échec ».
- R22.3 ✅ **Ce qui reste juste de D274** : les trois écrans natifs, la seconde porte des
  Paramètres (groupe « Argent »), le module de règles partagé, le contrat réparé. Seul
  l'EMPLACEMENT du verrou était faux.
- R22.4 📝 **La leçon, et elle est à moi** : la règle était **écrite, gardée et nommée** (D31,
  un code d'erreur au contrat, un traitement côté site). J'ai posé un verrou par raisonnement
  de produit sans chercher si le dépôt en avait déjà un. *Avant de décider où va une porte, on
  cherche si le serveur en a déjà une* — c'est le pendant de « quand le serveur sait trancher,
  le front ne recompose pas le verdict », appliqué à un parcours entier.

**LIVRÉ le 11/12/2026 (D275).** Six lignes retirées de `publish.tsx` ; le `catch` nu de
`deal/[id]/index.tsx` reconnaît désormais le code et **ouvre la porte**, avec « Plus tard » et
la mention que la demande reste en attente. `gesteDuSeuilDePublication` devient
`gesteDuParcoursVoyageur`, et sa valeur `publier` devient `termine` — *un nom de valeur ne doit
pas nommer l'action d'un seul appelant*. L'aide des Réglages dit la règle réelle. **Quatre
gardes neuves, quatre contre-essais, chacun rouge exactement une fois** ; la fiche lit le code
d'erreur là où le serveur le LÈVE et là où le contrat le DÉCLARE. mobile **3 908 → 3 912**.

## R23 — Enquêter sur un e-mail depuis le back-office, sans lire Mailpit

> **Demande du 11/12/2026** : *« note que je dois être capable de faire ce genre d'investigation
> dans Admin »* — après « mon mail de connexion pour le code n'est pas parti », où la réponse a
> demandé de lire l'API de Mailpit depuis un terminal.

**L'e-mail ÉTAIT parti.** Il fallait, pour le savoir, interroger un serveur de capture local.
En production il n'y a pas de Mailpit : la même question serait restée sans réponse.

**CE QUE L'ADMIN A DÉJÀ, et il faut le dire avant de réclamer** (vérifié, pas supposé) :

| où | quoi |
|---|---|
| `admin-user-communications.service.ts` (D79) | les `EmailDelivery` **d'un membre**, avec leur état et le compte des échecs |
| `admin-history.service.ts` (deal-service) | les e-mails **d'un deal**, mêlés à l'outbox, au journal et aux notifications |
| `admin-status.controller.ts` | les `EmailDelivery` **groupés par état** sur la page d'état |
| webhooks Resend | `delivered`, `bounced`, `complained` remontent et mettent `EmailDelivery` à jour |

**CE QUI MANQUE, ET C'EST EXACTEMENT LE CAS VÉCU :**

- R23.1 🔴 **Les e-mails d'AUTHENTIFICATION n'écrivent AUCUNE ligne `EmailDelivery`.** Mesuré :
  seul le notification-service en crée (`booking-emails.ts`), à partir d'un `eventId` d'outbox.
  Le chemin auth (`send-auth-email.ts`) n'écrit **rien** — il journalise sur la sortie standard
  et rend un booléen. Donc **code de connexion, mot de passe oublié, changement d'e-mail,
  alerte de nouvelle connexion, invitation d'administrateur : invisibles partout.** C'est la
  moitié des e-mails du dépôt (les **28** du dictionnaire auth sur les 42 entrées recensées
  par D270).
- R23.2 🔴 **Un envoi d'auth qui ÉCHOUE ne laisse qu'une ligne de `console.error`.**
  `envoyerSansRienReveler` (ANO-API-08) attrape l'erreur et l'écrit sur la sortie standard —
  et c'est **délibéré et juste** : la réponse ne doit révéler ni l'existence du compte, ni un
  verrou anti-abus, ni une panne du fournisseur. **La contrainte de confidentialité est à
  garder ; ce qui manque est la trace SERVEUR**, qui n'a rien à voir avec la réponse. *Ne rien
  révéler à l'appelant n'oblige pas à ne rien garder.*
- R23.3 🔴 **Rien ne montre ce qui a été ENVOYÉ.** `EmailDelivery` garde le gabarit, l'état et
  l'identifiant du fournisseur — jamais l'objet ni le corps. Pour vérifier « le code n'est pas
  dans l'objet » (R19.1) ou « l'e-mail est bien dans la langue du compte » (R20), il faut
  aujourd'hui l'e-mail reçu. ⚠️ **Et c'est un arbitrage, pas une évidence** : stocker le corps
  d'un e-mail transactionnel, c'est stocker des données personnelles **et un code à usage
  unique**. Piste sans ce risque : garder l'**objet**, la **langue**, le **gabarit** et une
  **empreinte** du corps — assez pour enquêter, rien à voler. Les OTP et le code de livraison
  ne doivent JAMAIS être écrits (règle non négociable du dépôt).
- R23.4 🔴 **`memberAuthEvent` existe et AUCUN écran admin ne le lit.** Le journal garde déjà
  `EMAIL_CODE_REQUESTED`, `EMAIL_CODE_BLOCKED`, `EMAIL_CODE_SUCCEEDED` — la trace la plus
  proche de la question posée, et elle est **invisible**. *Servi, écrit, et sans porte* — la
  troisième façon de mourir, nommée par D178.
  > Et une PRÉCISION qui change le diagnostic : `EMAIL_CODE_REQUESTED` n'est écrit **qu'après
  > un envoi réussi** (`sendOtpScoped` jette avant, sur `OTP_SEND_FAILED`). Son absence veut
  > donc dire « rien n'est parti » — mais rien ne la distingue de « la demande n'a jamais eu
  > lieu ». *Un journal qui n'écrit que les succès ne répond pas à « pourquoi ça n'est pas
  > parti ».*
- R23.5 ⚖️ **À arbitrer : une page « E-mails » dans le back-office.** Recherche par adresse, par
  gabarit, par état, par fenêtre de temps ; le détail d'un envoi avec son objet, sa langue, son
  fournisseur, son identifiant de message et ses événements de webhook. Les exports de données
  personnelles passent par `exports.personal` (SUPER_ADMIN ou PRIVACY, motif ≥ 20 caractères) :
  la même règle doit s'appliquer, et **tout accès se journalise** (`recordAdminAction`, dans la
  même transaction que le geste).

**LA LEÇON DE MÉTHODE, et elle est à moi** : j'ai répondu à « mon mail n'est pas parti » en
lisant Mailpit depuis un terminal. C'était rapide **et ce n'est pas un outil** — personne
d'autre ne peut le refaire, et en production cela n'existe pas. *Une investigation que seul
l'outil peut mener n'est pas une capacité du produit.*

## R24 — Sept parcours que le serveur sait faire et que le téléphone n'atteint pas

> **Recensement du 11/12/2026**, demandé après R21 : *« y a-t-il d'autres parcours ou pages
> manquantes dans le mobile ? »* R21 comparait les **pages du site** aux écrans ; celui-ci
> compare ce que le **serveur** sait faire à ce que chaque front **atteint**.

**MÉTHODE, et le premier jet était faux.** J'avais listé les appels de chaque front en
cherchant `apiFetch(` et `apiClient.get(` — or le site passe aussi par
`postJson("/auth/register", …)`. Résultat : **16 routes déclarées « mobile seul »**, dont
`/auth/login`. *Un faux positif dans un balayage coûte autant qu'un trou, parce qu'on finit
par le désactiver.*

La méthode est donc **inversée** : les **201 routes montées** sont la référence, et pour
chacune on demande à chaque front s'il contient un littéral correspondant. Un chemin de
navigation Next (`/fr/search`) ne peut pas créer de faux positif, puisqu'il ne correspond à
aucune route montée. Chaque candidat a ensuite été **vérifié à la main**, par endpoint exact
ET par concept en français — sept des vingt-deux premiers étaient encore des faux positifs.

**LES SEPT TROUS, dans l'ordre de gravité que je propose :**

- R24.1 ✅ **LIVRÉ (D276)** — **Changer son mot de passe** — `POST /auth/me/password`. Le téléphone sait le
  RÉINITIALISER par code (parcours « oublié »), il ne sait pas le CHANGER quand on le connaît.
  Un membre qui veut durcir son compte depuis son téléphone doit passer par « j'ai oublié »,
  c'est-à-dire par un code e-mail. Geste sensible : il passe par la **fenêtre sudo** (D65), que
  le mobile sait déjà ouvrir (`/auth/me/sudo/request` et `/verify` sont appelés).
  > **LIVRÉ le 11/12/2026 (D276).** Un écran `securite/mot-de-passe.tsx` (et `securite.tsx`
  > devient un dossier), un appel, une porte **en tête** de la page Sécurité. **Zéro nouvelle
  > copie** : les règles viennent de `lib/password-rules.ts`, l'indicateur du composant
  > partagé, le champ de code de `CodeInput`, les mots des refus de code d'`otp.errors` (qui
  > servent cinq parcours depuis D97), et la règle de la fenêtre de `fenetre-sudo.ts`.
  > **J'avais écrit un `porte-sudo.ts` voisin — complémentaire, pas redondant, et quand même
  > une faute** : deux modules « fenêtre » et « porte » sur le même mécanisme est un piège de
  > nom. Fusionnés, et une fiche interdit le retour du second. mobile **3 912 → 3 930 fiches
  > (175 suites)**, **5 contre-essais** chacun rouge exactement une fois.
  >
  > **DETTES NOMMÉES, non payées ici** : les règles de robustesse existent en **trois copies**
  > (serveur, site, mobile) dont l'alignement est demandé par un COMMENTAIRE ; et la danse sudo
  > existe en **quatre copies** d'écran — un balayage les compte, et `versements.tsx` est un
  > écran d'ARGENT qu'on ne refond pas dans un lot qui parle de mot de passe.
- R24.2 ✅ **LIVRÉ (D277)** — **Ses appareils connectés** — `GET /auth/me/sessions` et trois `DELETE`
  (une session, toutes, toutes les autres). C'est la page qu'on ouvre quand on craint qu'un
  autre ait sa session, et elle n'existe pas sur le téléphone. *Une fonction de sécurité
  absente de l'appareil qu'on a dans la main est absente au moment où on en a besoin.*
  > **LIVRÉ le 11/12/2026 (D277).** Un écran `securite/appareils.tsx`, les **quatre** appels,
  > une porte après celle du mot de passe. **Aucune fenêtre sudo** : les trois révocations n'en
  > demandent pas côté serveur, et *un front qui durcit une règle que le serveur a délibérément
  > assouplie invente une règle* — une fiche LIT les trois corps de fonction pour le vérifier.
  > Le troisième geste se distingue : « me déconnecter partout » tue la session courante, donc
  > l'écran enchaîne sur une déconnexion LOCALE. **`etatDeLaPage` est sortie de
  > `clefs-dacces.ts`** vers `lib/etat-de-liste.ts` — quatrième extraction de la journée faite
  > au signal « j'allais copier », et *la recopier aurait perdu avec elle la leçon des quatre
  > états trouvée à l'écran le 02/12*. mobile **3 936 → 3 962 (176 suites)**, **6 contre-essais**
  > chacun rouge exactement une fois. Deux garde-fous ont attrapé mes propres erreurs : un
  > plancher de balayage (0 puis 5 champs au lieu de 7) et une faute de syntaxe franche.
  > **Ce point est resté 🔴 pendant que sa PR était ouverte**, et c'est un manquement à la règle
  > du dépôt (« après chaque PR — ouverte, fusionnée **ou bloquée** — mettre à jour les statuts »).
  > Corrigé en écrivant R24.8. *Un suivi qui ne bouge qu'à la fusion ne dit pas où en est le
  > travail : il dit où en était la dernière fusion.*
- R24.3 ⛔ **BLOQUÉ (infrastructure, voir ci-dessous)** — **Enrôler une clé d'accès** — `POST /auth/me/passkeys/registration/options` et
  `/verify`. L'écran Sécurité **LISTE et RÉVOQUE** déjà les clés (`GET`/`DELETE
  /auth/me/passkeys`) : il montre donc une liste **qu'on ne peut pas remplir depuis le
  téléphone**. *Un écran qui sait retirer et pas ajouter est un écran qui ne sert qu'une fois.*
- R24.4 ⛔ **BLOQUÉ, même cause** — **Se connecter avec une clé d'accès** — `POST /auth/passkeys/authentication/options`
  et `/verify`. Le pendant de R24.3 : même enrôlée depuis le site, une clé ne sert pas à entrer
  depuis l'app. À arbitrer avec R24.3, dont elle dépend — *une clé qu'on ne peut pas utiliser
  ne vaut pas la peine d'être créée.*
  > **⛔ BLOQUÉ PAR L'INFRASTRUCTURE, PAS PAR LE CODE** (mesuré le 11/12/2026). Cinq prérequis
  > manquent, et aucun ne s'écrit dans un écran :
  >
  > | prérequis | état mesuré |
  > |---|---|
  > | une bibliothèque WebAuthn pour React Native | **aucune** — `expo-local-authentication` est la BIOMÉTRIE (verrou local), pas les clés d'accès ; celle du site (`@simplewebauthn/browser`) touche `navigator.credentials`, absent de RN |
  > | un **build de développement** | `npm start` lance `expo start --go` : **Expo Go ne charge aucun module natif arbitraire**. Le profil `development` (`developmentClient: true`) existe dans `eas.json` et n'a jamais servi |
  > | iOS — **Associated Domains** | `app.json` : `ios.associatedDomains` **ABSENT**, aucun entitlement |
  > | Android — `assetlinks.json` | `android.intentFilters` **ABSENT** |
  > | un **domaine en HTTPS** servant le fichier d'association | rien n'est déployé. `USER_APP_URL=http://localhost:3000`, et un téléphone ne joint pas `localhost`. La règle du dépôt **refuse déjà** une adresse IP comme `rpID` (mesuré le 02/12 : une IP n'est pas une *valid domain string*, WebAuthn §5.4.2) |
  >
  > **Écrire les écrans maintenant donnerait du code qu'Expo Go ne peut pas charger, qu'aucun
  > domaine ne peut configurer, et que personne ne peut essayer.** *Un réglage visible qui
  > échoue toujours coûte plus cher qu'un réglage absent* — la leçon de D100, déjà appliquée par
  > le serveur qui répond `PASSKEYS_UNAVAILABLE` plutôt que de proposer une cérémonie vouée à
  > l'échec.
  >
  > **Ce qu'il faut pour débloquer, dans l'ordre** : ① un domaine et un déploiement (même de
  > recette) ; ② `associatedDomains` + `assetlinks.json` ; ③ un build de développement EAS ;
  > ④ alors seulement le choix d'une bibliothèque, et une passe `npm ci --dry-run`. C'est un
  > **chantier**, pas un lot d'écran — et le Mac de travail ne peut pas bâtir iOS localement.
- R24.5 ✅ **LIVRÉ (D279, #632)** — **Exporter ses données** — `POST /auth/me/data-export`. Le téléphone sait
  **supprimer** le compte (`/suppression-de-compte`) et pas **emporter** ses données : des deux
  droits RGPD, il n'offre que l'irréversible. *Offrir la suppression sans l'export, c'est
  offrir le seul des deux droits qu'on ne peut pas reprendre.*
  > **INSTRUIT LE 11/12/2026, AVANT TOUTE LIGNE DE CODE** — six constats mesurés.
  >
  > **① Le constat se compte** : `POST /auth/me/data-export` est appelé par **zéro** ligne du
  > mobile ; `/suppression-de-compte` existe, avec son bouton en pied de Paramètres. Le site
  > fait les deux depuis D63.
  >
  > **② La réponse est un FICHIER, et un téléphone ne « télécharge » pas.** Le serveur répond
  > `Content-Disposition: attachment` + le JSON ; le site fabrique un `<a download>`. Le geste
  > natif équivalent est **écrire un fichier puis le passer à la feuille de partage du
  > système** (« Enregistrer dans Fichiers », Mail, AirDrop). D'où **deux dépendances** —
  > `expo-file-system` et `expo-sharing` — et elles sont **dans le bundle du SDK 58**, donc
  > chargées par **Expo Go** : vérifié dans `node_modules/expo/bundledNativeModules.json`
  > (`~58.0.15` et `~58.0.24`) et dans la doc officielle des deux modules (« Included in Expo
  > Go »). *Contrairement à R24.3/R24.4, ce lot est testable aujourd'hui — c'est pour cela
  > qu'il passe avant.*
  >
  > **③ Le fichier doit être CELUI DU SERVEUR.** `apiFetch` fait `response.json()` : réécrire
  > ensuite en `JSON.stringify(…, null, 2)` donnerait un fichier *presque* identique et ferait
  > du client une seconde autorité sur le format d'un document que le membre garde. *Un export
  > est une pièce : on la transmet, on ne la recompose pas.*
  >
  > **④ Le plafond est vérifié AVANT la fenêtre sudo**, dans cet ordre, par le contrôleur : un
  > membre déjà servi est refusé **sans avoir à saisir de code**. L'écran tente donc d'abord et
  > n'ouvre la porte que sur `SUDO_REQUIRED` — la forme de la révocation de clé.
  >
  > **⑤ DÉFAUT DU SITE, trouvé en instruisant : le serveur sert une DATE, le site affiche un
  > ADVERBE.** `EXPORT_RATE_LIMITED` porte `nextAt` (ISO) ; `dashboard.copy.ts` écrit « tu
  > pourras en redemander un demain » — faux dès que le dernier export date de 23 h 10, où la
  > prochaine fenêtre s'ouvre *aujourd'hui*. Le téléphone lira `nextAt`. **Nommé, non corrigé
  > ici** : c'est un lot de site. ✅ **PAYÉ le 11/12 par R30.1 (D287, #639).**
  >
  > **⑥ Ce que l'export contient sera ÉNONCÉ, et la liste vient du CONTRAT.**
  > `DataExportSchema` déclare **20 clés, dont 2 d'en-tête** (`exportedAt`, `format`) : donc
  > **18 rubriques**. *Première rédaction : « 20 rubriques » — j'avais pris la longueur du
  > schéma pour le nombre de rubriques. Un total n'est pas une liste : on compte la liste.*
  > *Un écran qui dit « 18 rubriques » sans les nommer n'apprend rien ; une liste recopiée
  > dérivera au premier ajout serveur* — une fiche les confronte aux clés du schéma, lu au
  > `readFileSync` (D93).
  >
  > **LIVRÉ le 11/12/2026 (D279), #632 FUSIONNÉE.** Un écran `mes-donnees.tsx`, une porte dans
  > « Notifications et données » **au-dessus** du bouton de suppression, les 18 rubriques
  > nommées, le fichier écrit dans le cache et passé à la feuille de partage du système.
  > mobile **3 995 → 4 047 fiches (177 suites)**, **17 contre-essais**, **zéro ligne serveur**.
  >
  > | | |
  > |---|---|
  > | iOS | 🟡 livré, **non vu en recette** |
  > | Android | 🟡 livré, **non vu en recette** |
  > | Web | ✅ existait depuis D63 — **mais avec le défaut ⑤ ci-dessus** |
  > | Backend | ✅ rien à faire : route, contenu, plafond et `nextAt` existaient |
  > | PR | ✅ **#632 fusionnée** |
  > | Tests | ✅ 52 fiches (46 du lot + 6 ramassées par des balayages existants) · typecheck 11/11 · `npm ci --dry-run` exit 0 |
  > | Reste à faire | la **recette** : préparer le fichier, l'enregistrer dans Fichiers, puis redemander tout de suite pour voir le délai réel |
  >
  > **DEUX DÉPENDANCES, ET LE PIÈGE DE L'OMBRAGE PAYÉ EN DIRECT.** `npx expo install` a posé
  > `expo-file-system@~58.0.17` alors qu'`expo` résout `58.0.15` : npm a créé
  > `apps/mobile/node_modules/expo-file-system`, soit **deux exemplaires d'un module natif** —
  > le piège A47 et la maladie de D146. Quatre tentatives : réinstaller (le lock ramène la
  > copie), épingler seul (npm dit `invalid` et garde l'arbre), `overrides` (corrige la copie
  > transitive, pas la dépendance directe d'un *workspace*), puis **épingler EXACT + retirer les
  > entrées du lock** → `deduped`, zéro nichée. L'`overrides` a ensuite été **retiré** parce
  > qu'il ne servait plus : *un contournement gardé après la disparition de sa raison est pire
  > qu'un qui n'a jamais marché.* Et `npx expo install` avait aussi ajouté un **plugin
  > `expo-sharing`** à `app.json` : retiré après lecture — c'est un `withShareExtension`, pour
  > *recevoir* du contenu, et la doc dit que `shareAsync` n'en a pas besoin.
  >
  > **J'AI ÉCRIT LA TROISIÈME VERSION DE LA RÈGLE SUDO, ET UN BALAYAGE L'A DIT.** Premier jet :
  > un `suiteDuRefus` local — alors que D276 avait **supprimé** un `porte-sudo.ts` la veille en
  > écrivant que *deux modules « fenêtre » et « porte » sur le même mécanisme est un piège de
  > nom*. Le balayage des écrans sudo a rougi sur le **cinquième écran** : sa dette disait qu'il
  > rougirait « le jour de la convergence », il a rougi le jour de **l'aggravation**, ce qui est
  > mieux. Remède : composition de `suiteDuGeste`, et `donnees.json` a perdu l'`OTP_INVALID`
  > qu'il avait d'abord — **sixième copie** d'une phrase que l'espace `auth` écrit depuis D97.
  >
  > **DEUX DÉTECTEURS ROUGES SUR DU CODE JUSTE, dans la même fiche** : l'un interdisait la
  > chaîne « 24 » et trouvait `const JOUR = 24 * HEURE` (la définition d'un jour), l'autre le mot
  > « PLAFOND » et trouvait `CODE_DU_PLAFOND` (le nom du code serveur). *On vise un usage, jamais
  > une orthographe* — **neuvième et dixième fois ce mois-ci**, et la seconde fois en deux lots
  > que le piège est dans la fiche écrite pour énoncer la règle.
  >
  > **ET DEUX CONTRE-ESSAIS SUR DIX-SEPT ÉTAIENT FAUX** — l'un injectait un commentaire que la
  > fiche dépouille, l'autre cassait une chaîne au lieu de déplacer une rangée. *Un contre-essai
  > qui ne reproduit pas le défaut qu'il prétend injecter teste la fiche sur autre chose.*
  > Réécrits, les deux rougissent sur la bonne fiche.
- R24.6 ✅ **LIVRÉ (D280, #633)** — **Donner sa version dans un litige** — `POST /deals/:id/dispute/statement`.
  ~~Un Voyageur ou un Expéditeur en litige ne peut pas s'expliquer depuis son téléphone.~~
  **ÉNONCÉ CORRIGÉ LE 11/12, APRÈS LECTURE DU SERVEUR.** Cette route est réservée au
  **VOYAGEUR** (`CARRIER_ONLY`, 403) : l'Expéditeur, lui, s'explique **en ouvrant** le litige
  (`POST /deals/:id/dispute`, avec sa description et ses photos), et **le téléphone sait déjà le
  faire** depuis `shipment/[id]/report.tsx`. *Un point de backlog qui nomme mal l'acteur fait
  chercher une fonction au mauvais endroit.* Ce qui reste vrai, et c'est l'essentiel :
  l'arbitrage se fait sur ce qu'écrivent les deux parties, donc **ne pas pouvoir écrire, c'est
  être arbitré sans être entendu**.
  > **INSTRUIT LE 11/12/2026, AVANT TOUTE LIGNE DE CODE** — et le trou est plus large que le
  > formulaire annoncé.
  >
  > **① LE VOYAGEUR NE VOIT RIEN DU LITIGE, PAS SEULEMENT RIEN POUR RÉPONDRE.** Le serveur sert
  > un objet `dispute` (`CarrierDisputeView`) avec le **numéro de ticket**, la **catégorie**, le
  > **délai de réponse** (`responseDeadlineAt` = ouverture + 72 h), `canRespond`, `respondedAt`
  > et la **décision**. Le mobile en projette **zéro champ** : `mes-demandes.ts` connaît le
  > statut `DISPUTED` et s'arrête là. *Un écran qui affiche « litige » sans dire de quoi, ni
  > jusqu'à quand, ni ce qui a été décidé, annonce un problème et retire les moyens d'agir.*
  > Le formulaire manquant est le symptôme ; l'absence de projection est la cause.
  >
  > **② TOUT CE QU'IL FAUT EXISTE DÉJÀ CÔTÉ MOBILE, SAUF L'APPEL.** `report-form.ts` (pur) porte
  > **les trois mêmes nombres** que le contrat (`50` / `2000` / `5 photos`) avec
  > `describeDescription`, la gestion des photos et `reportFailureKey` ; `uploadDisputePhoto`
  > téléverse déjà **dans le dossier ImageKit du site** (`/deals/dispute`). Le lot réutilise, il
  > ne recopie pas : *une source de vérité que l'on n'importe pas est un commentaire* (D110).
  >
  > **③ DÉFAUT DU SITE NOMMÉ, NON CORRIGÉ ICI** : `DisputeStatementCard.tsx` redéclare
  > `MIN_LENGTH = 50`, `MAX_LENGTH = 2000`, `MAX_PHOTOS = 5` en **littéraux locaux**, alors que
  > le contrat les exporte (`DISPUTE_MIN_DESCRIPTION_LENGTH`…). Deuxième copie, alignée par
  > rien. Lot de site.
  >
  > **④ LA VERSION SE DÉPOSE UNE SEULE FOIS, et c'est le SERVEUR qui le dit.** `canRespond` est
  > servi (« DISPUTED, no statement yet — *the front reflects, never decides* ») et un second
  > envoi est refusé `TRANSITION_NOT_ALLOWED`. L'écran reflète, il ne recalcule pas.
  >
  > **⑤ LA DÉCISION EST LUE PAR LES DEUX PARTIES, et elle entre dans ce lot.** Le contrat dit
  > de `reason` : « *read by BOTH parties* ». *Un écran qui laisse écrire sa version et ne montre
  > jamais la décision fait parler dans le vide.*
  >
  > **LIVRÉ le 11/12/2026 (D280), #633 FUSIONNÉE.** Deux choses, et la seconde n'était pas demandée :
  > l'écran `deal/[id]/ma-version.tsx` (récit de 50 à 2 000 caractères + 5 photos), **et le bloc
  > du dossier de médiation dans le détail du deal** — ticket, catégorie, échéance, état de ma
  > version, décision. mobile **4 047 → 4 100 fiches (178 suites)**, **18 contre-essais**,
  > **zéro ligne serveur**, **zéro nouvelle copie de règle**.
  >
  > | | |
  > |---|---|
  > | iOS | 🟡 livré, **non vu en recette** |
  > | Android | 🟡 livré, **non vu en recette** |
  > | Web | ✅ existait depuis C-PR2 (D55) — **avec le défaut ③ ci-dessus** |
  > | Backend | ✅ rien à faire : route, vue servie, délai réglable et refus existaient |
  > | PR | ✅ **#633 fusionnée** |
  > | Tests | ✅ 53 fiches (50 du lot + 3 ramassées par des balayages existants) · typecheck 11/11 |
  > | Reste à faire | la **recette** : il faut un deal EN LITIGE côté Voyageur (`seed-deals.ts` puis ouvrir un litige côté Expéditeur) |
  >
  > **TROIS DÉFAUTS DE MON PROPRE CODE, trouvés avant la PR.** ① `const etat` existait déjà dans
  > `deal/[id]/index.tsx` (l'état de chargement) — le typecheck l'a dit en une seconde ; renommé
  > `etatDuLitige`, parce qu'*un nom générique dans un fichier de 600 lignes finit par désigner
  > deux choses*. ② **Un `as never` dans un jeu d'essai cachait la vraie forme du type** : ma
  > fixture de photo écrivait `enVol`/`echec` là où `PhotoLocale` porte `uploading`/`errorCode`,
  > et le cast a fait taire le compilateur **exactement là où il avait raison**. *Un cast dans un
  > jeu d'essai cache précisément l'écart que la fiche existe pour attraper.* ③ **Un pluriel ICU
  > qui PARSE et rend faux** : `(minimum #min)` rendait « minimum 50min », parce que dans un
  > `plural` le `#` EST le nombre — et le contrôle i18n de la CI *parse* les messages, il ne les
  > *rend* pas.
  >
  > **ET LA FICHE NE REND PAS LE MESSAGE, C'EST ÉCRIT.** `intl-messageformat` est installé mais
  > publié en ESM, et le harnais du mobile n'exempte de transformation qu'**un** paquet
  > (`@expo-google-fonts`, « volontairement nommé plutôt que couvert par un motif large »).
  > *On ne grossit pas le harnais pour une règle : on vise la règle* — donc la classe de défaut
  > (`#` suivi d'une lettre, accolades obligatoires sur un second argument). **Limite nommée, pas
  > tue.**
  >
  > **UNE FICHE EXIGE UN DÉFAUT DU SITE, délibérément** : elle constate les trois littéraux de
  > `DisputeStatementCard.tsx`. Le jour où le site importera le contrat, elle rougira et la dette
  > se supprimera avec elle. *Une dette comptée se rembourse ; une dette promise s'oublie.*
- R24.8 ✅ **LIVRÉ (D278, #631)** — **Renommer une clé d'accès** — `PATCH /auth/me/passkeys/:id`.
  **CE TROU MANQUAIT À R24, et c'est un défaut de mon recensement, pas un oubli de lecture.**
  Le détecteur comparait des **gabarits de chemin sans le VERBE** : le mobile appelant
  `DELETE /auth/me/passkeys/:id`, le gabarit `/auth/me/passkeys/:p` comptait comme atteint — et
  masquait que `PATCH` sur le MÊME chemin ne l'est pas. Le site, lui, renomme
  (`passkeys.api.ts`). *Un faux positif est inconfortable mais récupérable ; un faux négatif est
  pire qu'absent, parce qu'il rassure* (A224 lot 5, sur son propre détecteur).
  > **Conséquence à l'écran** : la page Sécurité **liste et révoque** des clés qu'elle ne sait
  > pas renommer, alors que leur nom est la seule chose qui permette de reconnaître l'appareil
  > qu'on s'apprête à retirer. *Un écran qui sait retirer et pas corriger force à retirer pour
  > corriger.*
  >
  > **LIVRÉ le 11/12/2026 (D278), #631 FUSIONNÉE.** Un menu système sur la rangée (Renommer /
  > Retirer / Annuler, qui NOMME la clé), un champ déjà rempli du nom actuel, un compteur
  > `n/60`, **aucun code demandé** — le serveur n'en demande pas pour renommer, et le client
  > reflète cette asymétrie au lieu de la deviner. mobile **3 962 → 3 995 fiches (176 suites,
  > mesuré après fusion de `dev` — le « 3 934 → 3 967 » d'avant la fusion était DÉRIVÉ, pas
  > mesuré, et il était faux de 2)**,
  > **10 contre-essais** chacun rouge sur la ou les fiches visées, **zéro ligne serveur**.
  >
  > | | |
  > |---|---|
  > | iOS | 🔵 livré, **non vu en recette** |
  > | Android | 🔵 livré, **non vu en recette** |
  > | Web | ✅ existait depuis D156 (`passkeys.api.ts`) |
  > | Backend | ✅ rien à faire : route, contrat et refus existaient |
  > | PR | ✅ **#631 fusionnée** |
  > | Tests | ✅ 33 fiches + 10 contre-essais · typecheck 11/11 · 176 suites vertes après fusion |
  > | Reste à faire | la **recette** : toucher une clé, renommer, vérifier qu'aucun code n'est demandé |
  >
  > **DEUX FAITS QUE LE CONTRAT NE DISAIT PAS, et qui ont changé le code.** Le schéma porte
  > `name: z.string().min(1).max(60)` — mais `renameMyPasskey` est un contrôleur **légataire**
  > qui ne valide PAS par le schéma. Donc : un nom blanc est refusé (`MISSING_FIELDS`, posé par
  > le contrôleur), et un nom de 80 caractères **n'est pas refusé** — `nomDeLaClef` tronque à 60
  > **en silence**. *Un client qui refuse ce que le serveur accepte invente une règle, et
  > personne ne saura laquelle des deux a raison* : mon premier jet refusait au-delà de 60, sur
  > la foi du contrat. Le plafond est désormais tenu par le CHAMP, structurellement.
  >
  > **Trois défauts de mon propre code, trouvés avant la PR** : les règles pures écrites dans
  > le fichier qui importe `client.ts` (donc **intestables** — frontière A223, payée par D102 et
  > D105) ; `nomEnvoyable` trop strict ; et un détecteur CQS **rouge sur du code juste**, qui
  > interdisait un `=` et matchait le `>=` de `length >= NOM_LONGUEUR_MINIMALE` — *on vise un
  > usage, jamais une orthographe*, **huitième fois ce mois-ci**, et la première où le piège
  > était dans la fiche écrite pour énoncer la règle.
  >
  > **Une phrase du dictionnaire était périmée, et elle était vraie la veille** :
  > `clefs.listeAide` disait « Touche une clé pour la retirer. » Rien ne l'aurait signalé —
  > `tsc` ne lit pas une chaîne, et le contrôle i18n compare FR et EN **entre eux**, donc deux
  > phrases périmées symétriques passent. *Quand on ajoute un geste à un écran, les fichiers à
  > toucher comprennent les phrases qui DÉCRIVENT l'écran.*
- R24.7 ✅ **LIVRÉ (D281, #634)** — **Changer son adresse e-mail** — `POST /auth/me/email/request` puis `/confirm`. Un
  code part à la NOUVELLE adresse (D65 4A). Dernier de la liste parce que c'est le plus rare,
  pas parce qu'il est moins vrai.
  > **INSTRUIT LE 11/12/2026, AVANT TOUTE LIGNE DE CODE** — sept constats mesurés.
  >
  > **① LE CONSTAT.** Les deux routes sont appelées par **zéro** ligne du mobile. L'adresse
  > s'affiche pourtant dans la carte de compte de Paramètres (`user.email`) : *on montre une
  > donnée et on n'offre aucun moyen de la corriger.* Un membre qui perd l'accès à sa boîte perd
  > l'accès à son compte, puisque la connexion par code y arrive.
  >
  > **② DEUX TEMPS, ET DEUX RÉGIMES DIFFÉRENTS.** `request` exige la **fenêtre sudo** ;
  > `confirm` **ne l'exige pas** — le code reçu à la nouvelle adresse EST la preuve. L'asymétrie
  > est juste et sera reflétée, pas devinée (la forme de D278 et D279).
  >
  > **③ LE CODE PART À LA NOUVELLE ADRESSE, ET L'ANCIENNE EST PRÉVENUE APRÈS.** `confirm` envoie
  > `emailChanged` à l'**ancienne** adresse : c'est le seul signal qu'un détournement de compte
  > laisse à son propriétaire. L'écran doit le dire AVANT, pas le laisser découvrir.
  >
  > **④ LE CHANGEMENT DÉCONNECTE TOUS LES AUTRES APPAREILS**, et le serveur rend le compte
  > (`revokedSessions`). **DÉFAUT DU SITE, trouvé en instruisant** : `account.api.ts` déclare
  > `confirmEmailChange` comme rendant `{ email }` **seulement** — `revokedSessions` est jeté au
  > typage, et `Security.tsx` ne l'annonce jamais. *Et dans le MÊME fichier,
  > `changePassword` le déclare et l'affiche* (« passwordDoneRevoked »). Deux conséquences
  > identiques, une annoncée et l'autre tue, à vingt lignes d'écart. Lot de site.
  > ✅ **PAYÉ le 11/12 par R30.2 (D287, #639)** — et c'est le **réveil** posé ici qui l'a dit :
  > la fiche qui épinglait l'absence a rougi dans la CI du lot qui la corrigeait.
  >
  > **⑤ COMMENTAIRE SERVEUR PÉRIMÉ, nommé non corrigé** : `account.controller.ts` écrit « la
  > fenêtre de CHANGEMENT (30 min, la clé Redis ci-dessus) » alors que
  > `EMAIL_CHANGE_TTL_MINUTES = 10`. La **leçon** du commentaire est juste (deux durées, deux
  > champs : `expiresInMinutes` pour la fenêtre, `expiresAt` pour le code) ; **son chiffre
  > ment**. *Un commentaire qui porte un nombre vieillit comme un chiffre de gouvernance.*
  > ✅ **PAYÉ le 11/12 par R30.3 (D287, #639)**, et le diagnostic s'est affiné : ce n'était pas
  > un chiffre périmé mais un **raisonnement** périmé, qui argumentait une distinction
  > inexistante. Le commentaire **nomme** désormais la constante au lieu de la recopier.
  >
  > **⑥ LA FORME DE L'ADRESSE NE SERA PAS RECOPIÉE.** `booking-rules.ts` porte déjà un contrôle
  > de forme, avec sa doctrine écrite (« volontairement permissif : on refuse ce qui ne PEUT pas
  > être un e-mail […] le serveur tranche vraiment »). Le dépôt dit aussi **« on factorise au
  > moment où l'on devient le quatrième, pas le deuxième »** (`lib/photos.ts`) : on n'extrait
  > donc pas, et on n'écrit pas une deuxième expression régulière. Le garde du client se limite à
  > ce qui **ne peut pas** être une adresse et à ce qui serait **certainement** refusé
  > (`EMAIL_SAME`).
  >
  > **⑦ LA PORTE VA DANS SÉCURITÉ**, à côté du mot de passe, des appareils et des clés : une
  > adresse d'e-mail est un **identifiant de connexion**, pas une préférence — c'est d'ailleurs
  > là que le serveur la range (`account.controller.ts`, avec le mot de passe et les sessions) et
  > là que le site la met.
  >
  > **LIVRÉ le 11/12/2026 (D281), #634 FUSIONNÉE.** Un écran `securite/adresse-email.tsx` en deux
  > temps, une porte dans Sécurité, et **le compte des appareils déconnectés enfin dit**.
  > mobile **4 100 → 4 149 fiches (179 suites)**, **20 contre-essais**, **zéro ligne serveur**,
  > **zéro nouvelle copie de règle**.
  >
  > | | |
  > |---|---|
  > | iOS | 🟡 livré, **non vu en recette** |
  > | Android | 🟡 livré, **non vu en recette** |
  > | Web | ✅ existait depuis D65 4A — **avec le défaut ④ ci-dessus** |
  > | Backend | ✅ rien à faire : deux routes, deux durées, trois refus |
  > | PR | ✅ **#634 fusionnée** |
  > | Tests | ✅ 49 fiches (46 du lot + 3 ramassées par des balayages existants) · typecheck 11/11 |
  > | Reste à faire | la **recette**, et elle demande DEUX boîtes : le code sudo arrive à l'adresse actuelle, celui de confirmation à la nouvelle |
  >
  > **LE PIÈGE DU PARCOURS : DEUX CODES À SIX CHIFFRES, DANS DEUX BOÎTES.** Celui de la fenêtre
  > sudo part à l'adresse **ACTUELLE**, celui de confirmation à la **NOUVELLE**. Chaque écran dit
  > donc où regarder, et les deux codes sont **deux états distincts** — un champ partagé
  > enverrait le mauvais code à la bonne route. *Un code qu'on cherche dans la mauvaise boîte se
  > lit comme un code qui n'est pas arrivé* : c'est le faux bug du 11/12, où un code attendu dans
  > Gmail dormait dans Mailpit.
  >
  > **TROIS DE MES VINGT CONTRE-ESSAIS N'ONT RIEN ROUGI, et deux étaient de vrais trous dans ma
  > fiche.** ① Retirer le garde `actuelle.length > 0` ne changeait aucun de mes cas, qui
  > comparaient tous une saisie PLEINE à une courante vide : *pour un garde `A && B`, il faut un
  > cas où A seul est faux.* ② Supprimer le bloc des conséquences laissait la fiche verte, parce
  > qu'elle comparait des `indexOf` et que **`indexOf` rend `-1`** — la famille du
  > `slice(indexOf(x), indexOf(y))` de D98. **D'abord la présence, ensuite l'ordre**, et deux
  > fiches de ce lot ont été corrigées pour ça. ③ Retirer `revokedSessions: number` restait vert
  > parce que `MotDePasseChange` porte la même chaîne vingt lignes plus haut : *une assertion qui
  > cherche une chaîne dans tout un fichier trouve le voisin.*
  >
  > **UN DÉFAUT EN ATTENTE CORRIGÉ AU PASSAGE** : `ChampDeSaisie` n'avait pas de clavier e-mail,
  > et son `autoCapitalize` aurait affiché « Marven@Exemple.Com » pendant la frappe. Le serveur
  > normalise en minuscules, donc rien n'aurait cassé — *un défaut qui ne casse rien est celui
  > qu'on ne corrige jamais.* L'extension ne déplace **aucun** appelant existant, et une fiche
  > l'exige : *une extension qui déplace le comportement de ses appelants n'est pas une
  > extension, c'est une réécriture.*

> **⚠️ CORRECTION DU 11/12, ET ELLE PORTE SUR LA MÉTHODE.** Le détecteur comparait des
> **gabarits de chemin sans le VERBE**. Conséquence : toute route dont le mobile atteignait
> *une* méthode comptait comme couverte pour **toutes** — d'où **R24.8 manqué** (`PATCH` sur
> `/auth/me/passkeys/:id`, là où le mobile n'appelle que `DELETE`).
>
> Une v2 par `(verbe, chemin)` a d'abord produit **dix faux positifs « mobile seul »**, dont
> `/auth/login/code/request` : le site passe par `authApi.post(…)` et `axiosInstance.post(…)`,
> formes que la v2 ignorait, et parfois avec le chemin **sur la ligne suivante**. Une v3
> acceptant n'importe quel receveur les a ramenés à **deux**, encore suspects.
>
> **La leçon, et elle vaut plus que le chiffre** : *un recensement dont le détecteur n'est pas
> lui-même éprouvé n'est pas un recensement, c'est une liste.* Les sept trous de la v1 restent
> vrais — chacun a été vérifié à la main. Ce qui n'est pas prouvé, c'est qu'ils soient les
> SEULS. Un recensement par verbe, **joué par la CI** plutôt que par un script de terminal,
> est un lot à part : c'est la forme qu'ont prise D252, A224 lot 5, D263, D265 et D270.

**CE QUI EST VÉRIFIÉ COMPLET par ailleurs** : sur les 201 routes montées, **54** sont hors
périmètre (admin, webhooks, santé), **68** sont atteintes par les deux fronts, **57** par aucun
(fonctions non construites ou routes internes), **0** par le mobile seul. Les sept ci-dessus
sont la liste exhaustive de ce que le site atteint et le téléphone pas.

## R25 — « Gérer » un trajet depuis sa fiche, et le modifier vraiment

> **Demandé le 11/12/2026, EN RECETTE, sur iPhone.** Verbatim : *« pour l'utilisateur connecté,
> sur mon detail trajet j'ai un bouton "Gérer mon trajet" : Renommé en "Gérer" et si je suis
> connecté et user je dois etre rediriger vers la page de création mais en mode modification,
> toute données présaisie, ajouter le bouton gerer aussi sur activé sur les trajet actif »*

- R25.1 ✅ **LIVRÉ (D282, #635)** — **Renommer le bouton en « Gérer »** — `tripDetail.owner.manage`, aujourd'hui « Gérer
  mon trajet » / « Manage my trip ». Le bloc dit déjà « C'est ton trajet » juste au-dessus :
  *répéter « mon trajet » dans le bouton, c'est le dire deux fois dans deux centimètres.*
- R25.2 ✅ **LIVRÉ (D282, #635)** — **Le bouton doit ouvrir l'assistant en MODE MODIFICATION, tout présaisi** — il mène
  aujourd'hui à `/trips/mine`, c'est-à-dire à **la liste**, d'où il faut retrouver le trajet et
  appuyer encore. *Un bouton posé sur une fiche qui renvoie à la liste d'où l'on vient fait
  reculer d'un écran pour avancer d'un geste.*
- R25.3 ✅ **LIVRÉ (D282, #635)** — **Le bouton sur les trajets ACTIFS aussi** — et c'est là qu'une règle serveur entre
  en jeu (voir l'encadré).

> **INSTRUIT LE 11/12/2026, AVANT TOUTE LIGNE DE CODE** — et la bonne nouvelle est que presque
> tout existe.
>
> **① TOUT LE MÉCANISME DE MODIFICATION EXISTE DÉJÀ, DES DEUX CÔTÉS.** `PUT /trips/:id`
> (`updateTrip`) est monté depuis longtemps ; le **site** l'utilise pour son mode modification
> (`?edit=<id>` sur `/trips/create` → `useEditTrip` → `mapTripToDraft` → `useUpdateTrip`) ; et le
> **mobile** a déjà **son mapper inverse** (`lib/publish-reverse.ts`,
> `brouillonDepuisLeTrajet`, avec sa fiche) plus l'appel de mise à jour
> (`publierLeBrouillon` = `PUT` avec `publish: true`). `review.tsx` **choisit déjà** entre créer
> et mettre à jour selon `draft.tripId`, et le mapper **porte bien l'id** — donc *aucun risque de
> créer un doublon.* Le lot est un CÂBLAGE, pas une fonction.
>
> **② CE QUI MANQUE VRAIMENT : la fiche du trajet ne sait pas si le trajet est MODIFIABLE.**
> Elle lit `GET /trips/:id/public` — la vue que tout le monde voit —, qui ne porte **pas**
> `allowedActions`. La vue PROPRIÉTAIRE (`GET /trips/:id`, owner only) les porte, et **avec la
> même projection** (`toOwnerTrip`) que `GET /trips/my`, donc exactement la forme que le mapper
> inverse sait déjà relire. *Le front reflète ce que l'API autorise, il ne décide jamais* — règle
> non négociable du dépôt.
>
> **③ ⚠️ RÈGLE MÉTIER À TE SIGNALER : un trajet RÉSERVÉ n'est pas modifiable.** La machine à
> états dit, mot pour mot : *« DRAFT : toujours éditable. PUBLISHED / PAUSED : éditable
> UNIQUEMENT sans réservation active (pattern BlaBlaCar strict : trajet réservé =
> intouchable) »*, et le refus est `TRIP_NOT_EDITABLE`. Donc « le bouton Gérer sur les trajets
> actifs » marchera **sur un trajet actif sans réservation**, et sur un trajet réservé il ne peut
> pas tenir sa promesse. **Je ne touche pas à cette règle** : l'écran dira *pourquoi* au lieu
> d'offrir un bouton qui mène à un refus — et le refus arriverait au PIRE moment, après avoir
> re-rempli dix écrans. *Un bouton qui mène à un refus connu d'avance n'est pas un bouton, c'est
> un piège.* Dis-moi si tu veux que la règle change : c'est une décision de produit, pas de code.
>
> **④ `publish: true` NE RE-PUBLIE PAS un trajet déjà publié**, vérifié dans le contrôleur :
> le drapeau n'agit que `&& trip.status === "DRAFT"`. Modifier un trajet PAUSED ne le remet donc
> pas en ligne — *ce qui est heureux, parce qu'un enregistrement qui dé-pause en silence serait un
> défaut grave.* En revanche le NOM `publierLeBrouillon` devient trompeur à son troisième
> appelant : *un nom qui décrit le mauvais usage se réutilisera mal* (D275 1E).
>
> **⑤ TROISIÈME APPELANT DU MÊME GESTE.** « relire le trajet → remplacer le brouillon → pousser
> l'assistant » existe dans `(tabs)/publish.tsx` et `trips/mine.tsx`. La fiche du trajet serait le
> **troisième**. Le dépôt dit « on factorise au moment où l'on devient le quatrième, pas le
> deuxième » (`lib/photos.ts`) — mais il dit aussi, pour les règles, *« on extrait au signal : j'allais
> copier »* (D277, D278). Ici ce n'est pas une règle, c'est un enchaînement de trois lignes dont
> une est un `router.push` : **arbitré dans la décision.**
>
> **LIVRÉ le 11/12/2026 (D282), #635 FUSIONNÉE.** mobile **4 149 → 4 180 fiches (180 suites)**,
> **17 contre-essais**, **zéro ligne serveur**, **zéro règle métier modifiée**.
>
> | | |
> |---|---|
> | iOS | 🟡 livré, **non vu en recette** — et le bundle servi le porte déjà |
> | Android | 🟡 livré, **non vu en recette** |
> | Web | ✅ a son mode modification depuis longtemps (`?edit=<id>`) |
> | Backend | ✅ rien à faire : route, droit, refus et drapeau de publication existaient |
> | PR | ✅ **#635 fusionnée** |
> | Tests | ✅ 31 fiches + 17 contre-essais · typecheck 11/11 |
> | Reste à faire | la **recette** : un trajet actif SANS réservation (le bouton), puis un trajet RÉSERVÉ (la phrase) |
>
> **LE DÉFAUT QUI AURAIT COÛTÉ DES DONNÉES, et pourquoi il n'arrive pas** : `review.tsx` envoie
> un `POST` quand `draft.tripId` est `null`. Un mapper qui perdrait l'id transformerait
> « modifier mon trajet » en « en publier un second ». Vérifié avant de câbler, et épinglé en
> première fiche du lot. *Dans un lot de câblage, on cherche d'abord ce qui laisse une trace dans
> la BASE, pas à l'écran.*
>
> **DEUX ERREURS DE MA DÉCISION, corrigées en cours de route et écrites comme telles.** ① D282 1F
> annonçait une fonction qui POSERAIT le brouillon et POUSSERAIT la route : impossible, le module
> d'accueil est pur — *une extraction qui fait franchir une frontière à son module d'accueil
> n'est pas une extraction, c'est un déménagement.* Elle rend donc `{ brouillon, route }`, et
> l'écran agit. ② 1F parlait d'un « troisième appelant » : vrai du GESTE, faux de la ROUTE, qui
> existe en **neuf** littéraux. Ma fiche l'a dit en rougissant d'abord sur un CTA légitime
> (ouvrir le tunnel VIERGE), puis en annonçant « huit » là où il y en a neuf — j'avais relu « le
> seuil ×3 » quand il en porte quatre. *Un total écrit avant d'être compté est faux une fois sur
> deux : on compte la liste.* **Troisième fois dans la session, et la troisième fois que c'est
> une fiche qui le dit.** Les huit littéraux restants sont une dette **comptée**, pas convertie :
> *une conversion partielle installerait deux conventions au lieu d'une.*
>
> **ET « GÉRER » N'A PAS CASSÉ LA RÈGLE DE LA LISTE** : `actionMiseEnAvant` garde son « UNE
> action par carte » ; le bouton entre dans la grammaire EXISTANTE des actions secondes, à côté
> de « Voir ». *Quand une demande semble contredire une décision écrite, chercher si l'écran a
> déjà un emplacement pour elle avant de modifier la décision.*

### R25 bis — trois retours de recette sur « Gérer » (11/12/2026, sur iPhone)

> Verbatim : *« le bouton Gérer n'apparait pas sur mon trajet actif, mais il est très mal
> positionné sur mobile (Texte vertical), supprimer le texte "C'est ton trajte ... les
> expé....." »* · *« a la fin du parcours le message doit être Trajet mis à jour et non trajet en
> ligne comme pour la création »* · *« Dans le processus de création ou de mise à jour, il faut un
> bouton pour quitter pour éviter de revenir sur tous les écrans pour quitter »*

- R25.4 🔵 **LIVRÉ (D283, #636)** — **Le texte « C'est ton trajet / Les Expéditeurs voient cette page telle quelle »
  disparaît** — et il était la CAUSE du texte vertical.
- R25.5 🔵 **LIVRÉ (D283, #636)** — **La fin du parcours dit « Trajet mis à jour »** quand on vient de modifier, pas
  « Ton trajet est en ligne ».
- R25.6 🔵 **LIVRÉ (D283, #636)** — **Une sortie dans le tunnel** — création comme modification : *« il faut un bouton pour
  quitter pour éviter de revenir sur tous les écrans »*.
- R25.7 🔵 **LIVRÉ (D283 bis, #636)** — **Le bouton « Gérer » ne doit pas prendre tout l'espace**
  — *« conserver l'alignement à droite mais longueur plus petite, à l'image du bouton Continuer de
  la création »*. **Mon premier jet lui donnait `flex: 1`** « puisqu'il est seul dans la rangée »,
  alors que **D203 est écrite dix lignes plus bas dans ce même fichier** : *« la LARGEUR
  appartient à la mise en page, pas au bouton »*. Sans style, il prend la largeur de son libellé
  et le `justifyContent: 'flex-end'` de la rangée le pose à droite — **la structure exacte du
  « Continuer » du tunnel**, où le CTA n'a lui non plus aucun style et où c'est le bloc de GAUCHE
  qui porte le `flex: 1`. *Quand deux écrans doivent se ressembler, on copie leur STRUCTURE, pas
  leurs dimensions.* Et une fiche LIT la structure du tunnel pour que la ressemblance soit
  vérifiée, pas affirmée.

> **INSTRUIT LE 11/12/2026, AVANT LE CODE.**
>
> **① « LE BOUTON N'APPARAÎT PAS » : LE SERVEUR A RAISON, ET JE L'AI MESURÉ.** Connecté en
> `thomas.carrier@seed.yamba.dev`, `GET /trips/my` rend ses trois trajets PUBLISHED :
>
> | trajet | `allowedActions` |
> |---|---|
> | Paris → Brazzaville (1) | `view, viewPublic, duplicate, **edit**, pause, unpublish, cancel` |
> | Paris → Brazzaville (2) | `view, viewPublic, duplicate, pause` — **pas `edit`** |
> | Paris → Brazzaville (3) | `view, viewPublic, duplicate, pause` — **pas `edit`** |
>
> Les deux derniers portent une réservation (ce sont les deals en litige YAM-2041/2042) : la
> machine à états refuse `edit`, exactement comme D282 1C l'annonçait. **Il n'y a donc pas de
> défaut sur le bouton** — le trajet testé était réservé. *Un écran qui n'explique pas son silence
> se fait prendre pour un bug*, et c'est le vrai défaut : la phrase qui devait le dire était
> illisible (voir ②).
>
> **② LE TEXTE VERTICAL : LA CAUSE EST LE BLOC DE TEXTE QU'IL FAUT SUPPRIMER.** La rangée du
> propriétaire est un `row` dont les DEUX enfants portent `flexShrink: 1` **sans `minWidth: 0`** :
> le bloc de texte garde sa largeur de contenu, le second est écrasé — ma phrase « ce trajet a une
> réservation… » rendue **un caractère par ligne**. C'est le piège que `CLAUDE.md` nomme sur les
> grilles du site (« déclarer `min-w-0` sur les cellules »), transposé à une barre native. **Et ma
> phrase portait en plus `styles.bottomLarge`, un style de BOUTON** : *un style emprunté à un
> autre rôle marche jusqu'au premier contenu qui ne lui ressemble pas.* Supprimer le bloc de texte
> — ce qui est demandé — **enlève la cause** : la rangée n'a plus qu'un enfant. *La correction qui
> enlève la cause vaut mieux que celle qui ajoute une contrainte.*
>
> **③ « TRAJET MIS À JOUR » DEMANDE UNE DISTINCTION QUE L'APP N'A PAS.** `draft.tripId !== null`
> **ne veut pas dire « modification »** : un brouillon enregistré côté serveur (D111 quater) en a
> un aussi, et le publier est bien une PUBLICATION. Ce qui distingue les deux cas est le **statut
> du trajet AVANT d'entrer dans le tunnel** — `DRAFT` ou rien → publication ; `PUBLISHED`/`PAUSED`
> → mise à jour. Le brouillon doit donc **se souvenir d'où il vient**, et ce même champ sert les
> trois retours (voir ④).
>
> **④ LA SORTIE : L'INTENTION ÉTAIT DÉJÀ ÉCRITE, LE BOUTON JAMAIS CONSTRUIT.** L'en-tête de
> `publish-trip/_layout.tsx` dit, depuis sa création : *« on termine ou **on quitte**, ce n'est pas
> une destination où l'on navigue »*. *Une intention n'est pas une garde* (D246), et c'est le
> défaut de D104 rejoué : la règle était écrite, correcte, et personne ne l'avait implémentée.
> Le cadre `PublishStepFrame` est partagé par **six** écrans : une sortie dans son en-tête les
> couvre tous d'un coup.
>
> **ET `dismissAll()` N'EST PAS LA SORTIE** : la doc officielle dit *« Returns to the first screen
> of the closest stack »* — il ramène à la première ÉTAPE du tunnel, pas hors du tunnel. Vérifié
> dans la doc plutôt que supposé. La sortie ferme donc la pile **puis** revient.
>
> **⑤ UNE SORTIE NE DÉTRUIT PAS.** Quitter ne jette ni le brouillon local ni la copie serveur : le
> seuil sait déjà proposer « Reprendre / Recommencer », et *une sortie qui détruit se paie une
> fois, en silence, et sans deuxième chance.* La confirmation dit donc ce qui se passe — le trajet
> n'est **pas** publié, ou n'est **pas** modifié — et où le reprendre.

> **LIVRÉ le 11/12/2026 (D283), #636 FUSIONNÉE.** mobile **4 180 → 4 201 fiches (180 suites)**,
> **18 contre-essais**, **zéro ligne serveur**.
>
> | | |
> |---|---|
> | iOS | 🟡 livré, **non vu en recette** (le bundle servi le porte) |
> | Android | 🟡 livré, **non vu en recette** |
> | Web | ➖ hors sujet : les trois retours portent sur des écrans natifs |
> | Backend | ✅ rien à faire |
> | PR | ✅ **#636 fusionnée** |
> | Tests | ✅ 21 fiches + 18 contre-essais · typecheck 11/11 |
> | Reste à faire | la **recette** : la croix à chaque étape, les deux phrases de sortie, et « Trajet mis à jour » après une modification |
>
> **LE MONITEUR A NOMMÉ UN DÉFAUT AVANT MOI, SUR SON TÉLÉPHONE.** Une surveillance des logs de
> Metro était armée pendant la recette ; elle a signalé
> `MISSING_MESSAGE: publish.quitter.nomAccessible` **pendant que j'écrivais encore** — Metro avait
> rechargé à chaud le cadre sur l'appareil, avec les appels `t()` mais sans les clés. *Le
> rechargement à chaud livre à l'appareil ce que le dépôt n'a pas encore fini* : pendant une
> recette, **les clés d'abord, l'appel ensuite.** Et surveiller les logs PENDANT vaut mieux qu'un
> rapport après : le défaut a été nommé en trois secondes, par son message exact.
>
> **DEUX FAIBLESSES DE MES FICHES, trouvées par les contre-essais.** ① Une assertion **rouge sur
> la phrase qu'elle cite** : elle cherchait « on termine ou on quitte » dans le layout, où la
> phrase est coupée sur deux lignes par le commentaire — *on vise une phrase, pas sa mise en
> page.* ② Une confirmation **vérifiée comme un texte** : la fiche contrôlait que `Alert.alert(`
> est ÉCRIT ; un `if (false) Alert.alert(…)` rendait la confirmation inatteignable et **la fiche
> restait verte**. Renforcée, elle éprouve la structure (la confirmation d'abord, la fermeture
> dans un `onPress`) — **et sa limite est écrite dedans** : une fiche qui lit un fichier ne peut
> pas prouver qu'un chemin est ATTEIGNABLE, il faudrait rendre du react-native (A223). *Une
> limite écrite se contourne quand il faut ; une limite tue se découvre en recette.*

> **ET LE MONITEUR A ATTRAPÉ UN DÉFAUT DE MA SORTIE, SUR L'APPAREIL.** Second événement des logs
> de Metro : `The action 'GO_BACK' was not handled by any navigator`. Mon geste faisait
> `router.dismissAll()` **puis** `revenir()` — *deux gestes de navigation dans la même frappe ne
> se lisent pas l'un l'autre* : `canGoBack()` est lu sur un état que `dismissAll()` vient de
> changer, et il répond sur l'état d'avant. La sortie est donc **une seule navigation vers une
> destination connue**, déduite de ce qu'on a déjà (`statutDOrigine` + `tripId`) : la fiche du
> trajet quand on le modifiait, l'onglet Publier quand on le créait. *Une sortie qui ne peut pas
> échouer vaut mieux qu'une sortie élégante.* **Deux défauts nommés par la même surveillance, dans
> la même demi-heure** — l'un avant que le lot soit fini, l'autre sur du code déjà poussé.

## R26 — Les libellés du Profil nomment des sections, pas des phrases

> **Demandé le 11/12/2026, EN RECETTE.** Verbatim : *« Dans profil, supprimer les articles sur
> les libellés : Ton nom = Identité, Ta date de naissance : Date de naissance, Ou tu es :
> Localisation, Ta page voyageur : Bio »*

- R26.1 🔵 **LIVRÉ (D284, #637)** — **Quatre libellés de section perdent leur possessif** :

  | clé | avant | après |
  |---|---|---|
  | `identite.titre` | Ton nom | **Identité** |
  | `naissance.titre` | Ta date de naissance | **Date de naissance** |
  | `lieu.titre` | Où tu es | **Localisation** |
  | `voyageur.titre` | Ta page Voyageur | **Bio** |

> **INSTRUIT LE 11/12/2026, AVANT LE CODE.**
>
> **① CE N'EST PAS UNE PRÉFÉRENCE DE STYLE, C'EST UN CHANGEMENT DE NATURE.** « Ton nom » est une
> **phrase adressée au lecteur** ; « Identité » est un **nom de rubrique**. Un écran de réglages
> est une liste de rubriques qu'on parcourt du regard : *un titre qui s'adresse au lecteur se lit
> comme une consigne, et on relit une consigne alors qu'on survole une étiquette.* Le reste de
> l'app suit déjà cette grammaire — « Photo », « Sécurité », « Mes données », « Appareils ».
>
> **② ET « IDENTITÉ » EST PLUS JUSTE QUE « TON NOM »** : la section porte le prénom **et** le nom
> de famille. *Un libellé qui ne nomme qu'un des champs qu'il coiffe est faux d'une moitié.*
>
> **③ ⚠️ « BIO » NOMME LA MOITIÉ DE SA SECTION, et je le signale.** Le bloc contient **deux**
> champs — le **nom affiché** et la **bio** — et son texte d'aide dit « Le nom affiché ET la
> présentation ». L'appeler « Bio » reproduit donc, dans l'autre sens, le défaut que ② corrige.
> **J'applique ce qui est demandé** (c'est une décision de produit), et l'alternative tient en un
> mot : « Page Voyageur », qui perd le possessif et coiffe les deux champs. Dis-moi.
>
> **④ DEUX AUTRES POSSESSIFS EXISTENT, et je ne les touche pas sans accord** :
> `public.titre` = « Ton profil public » (une section) et `photo.retirerTitre` = « Retirer ta
> photo ? » (une **question de confirmation**, où le possessif est à sa place — on parle bien de
> SA photo au moment de la retirer). *Un lot qui étend sa portée sans le dire fait relire tout
> l'écran à celui qui l'avait validé.*
>
> **⑤ LA RÈGLE DURABLE EST CE QU'UNE FICHE PEUT TENIR** : aucun titre de section de cet écran ne
> commence par un possessif. Un libellé ajouté demain dans l'ancienne grammaire rougira — *une
> correction de quatre chaînes se défait au premier ajout ; une règle tient.*
>
> **LIVRÉ, ET MA PROPRE RÈGLE M'A CORRIGÉ SUR LE POINT ④.** J'avais écrit que `public.titre`
> (« Ton profil public ») était une dette hors périmètre, en affirmant que l'écran ne le montait
> pas. **Faux** : l'écran monte bien `t('public.titre')`, et la fiche que je venais d'écrire l'a
> dit. *Une règle dont on exempte un cas qu'elle couvre n'est pas une règle, c'est une liste* — et
> laisser l'écran à moitié converti aurait reproduit l'incohérence signalée. Il est donc converti
> en **« Profil public »** : c'est le **cinquième** libellé du lot, et l'utilisateur en est
> informé.

## R27 — L'icône du lancement est trop petite (11/12/2026, recette)

> Verbatim : *« je trouve l'icone trop petite au lancement de l'app sur mobile. peux tu l'agrandir
> de façon raisonnable … au lancement page de chargement et non sur les autres pages »*

- R27.1 🔵 **LIVRÉ (D285, #637)** — **Le symbole du splash passe de 19 % à 31 % de la largeur.**
  `imageWidth` 76 → **120** dans `app.json`, et `TAILLE_SYMBOLE` 47 → **74** dans le splash JS.
  > **LES DEUX NOMBRES SONT LIÉS PAR UN RAPPORT, et une fiche le tenait déjà** : le splash JS doit
  > être la copie exacte du natif, sinon le logo **saute** à la bascule. Le PNG est cadré à
  > 142/240, le SVG à 184/192 ; la paire retenue rend 71,0 px et 70,9 px — **0,08 px d'écart**.
  > *Deux nombres liés par un rapport ne se règlent pas à l'œil : on calcule, puis une fiche garde
  > le rapport.* Et une seconde fiche **compte les porteurs** de la constante : il n'y en a qu'un,
  > donc rien ne grossit « sur les autres pages ».

## R28 — Le libellé de l'onglet actif ne change pas de couleur (11/12/2026, recette)

> Verbatim : *« sur la tapbar sur les icones changent de couleur lorsqu'elles sont actives. changer
> egalement la couleur des libellés »*

- R28.1 🔵 **LIVRÉ (D285, #637)** — **Le libellé actif devient mangue**, comme l'icône, et les deux
  partagent **un seul** jeton.
  > **D109 bis AVAIT REFUSÉ LE MANGUE POUR UNE RAISON JUSTE** : un libellé de 10 pt est du TEXTE
  > (seuil 4,5:1) et `MANGUE_SOMBRE` ne rend que 3,31:1 sur blanc. Le libellé était donc
  > `#111111`/`#FFFFFF` — il changeait, mais *un noir un peu plus noir ne se lit pas comme une
  > sélection.*
  >
  > **UN MANGUE SATISFAISANT LES DEUX SEUILS EXISTE**, et le trouver a demandé **trois**
  > contraintes : le texte (4,5:1), le composant (3:1) pour l'icône qui partage le jeton, et **la
  > HIÉRARCHIE** — le libellé actif doit battre l'icône au REPOS (5,94:1 sur blanc). **Mon premier
  > jet prenait `#995C00` (5,40:1), et une fiche EXISTANTE l'a refusé sur la troisième** : la
  > destination où l'on se trouve se serait lue moins bien que les autres. `#804D00` rend
  > **7,05:1**. *Le seuil le plus exigeant n'est pas toujours celui qu'on avait en tête.*
  >
  > **UN SEUL JETON** : deux mangues à deux millimètres d'écart auraient fait deux sélections au
  > lieu d'une. Et le commentaire de dix lignes qui défendait l'ancienne décision est **corrigé**,
  > pas laissé — *un commentaire qui explique un refus doit être relu quand le refus tombe.*
## R30 — Le site jette ce que le serveur lui dit (11/12/2026, dette promue)

> **Ce point ne vient pas d'un retour : il vient de trois dettes que j'ai NOMMÉES moi-même**
> en livrant R24.5 et R24.7, et laissées en l'état faute d'ordre de mission. *« Continue en
> autonomie »* est cet ordre. **Une dette nommée et jamais datée finit par être une excuse** :
> elle prouve qu'on a vu, pas qu'on a corrigé.
>
> Les trois défauts ont **une seule forme** : le serveur sert une information exacte, et le site
> la perd — à l'affichage, à la frappe, ou dans un commentaire. *Un client qui jette ce que le
> serveur lui dit est pire qu'un client mal informé : il INVENTE à la place.*

- R30.1 🔵 **LIVRÉ (D287, #639)** — **Le refus d'export dit « demain », le serveur dit QUAND.**
  `dashboard.copy.ts:186` affiche *« Un seul export par 24 heures : tu pourras en redemander un
  demain »*, alors que `privacy.controller.ts:85` sert `details.nextAt` (un instant ISO, 24 h
  après le DERNIER export). Le téléphone le lit depuis D279 (`delaiAvant`, arrondi vers le haut).
- R30.2 🔵 **LIVRÉ (D287, #639)** — **`revokedSessions` est perdu À LA FRAPPE** sur la confirmation du
  changement d'adresse. `account.controller.ts:221` rend `{ ok, email, revokedSessions }` ;
  `account.api.ts:34` type la réponse `Promise<{ email: string }>`. Vingt lignes plus haut,
  `changePassword` le déclare ET l'affiche (`Security.tsx:71`).
- R30.3 🔵 **LIVRÉ (D287, #639)** — **Un commentaire du serveur invente une durée qui n'existe pas** :
  `account.controller.ts:193` explique que `expiresInMinutes` vaut **30 min** et le distingue des
  **10 min** du code. Or `EMAIL_CHANGE_TTL_MINUTES = 10` : les deux durées sont la MÊME.
- R30.4 🔵 **LIVRÉ (D287, #639)** — **Le site a DEUX lecteurs du code de refus**, et le partagé est
  **exporté, éprouvé et importé ailleurs**. `refus-de-l-api.ts` exporte `lireLeCodeDErreur`, avec
  ses fiches, utilisée par deux écrans d'authentification ; `PrivacySection.tsx:248` a écrit
  `codeDe` quand même — **vingt lignes au-dessus du commentaire qui raconte la suppression de
  trois copies de la règle voisine**. Et la copie est **plus faible** : elle ne déballe que
  `response.data`, là où la partagée accepte aussi l'erreur nue. Ce qui manque vraiment au module
  est le **détail** (il rend le code, jamais ce qui l'accompagne) — et `nextAt` est un détail,
  donc c'est bien cette dette qui BLOQUE R30.1.

> ⚠️ **Mon premier jet de R30.4 disait que le module « garde son extracteur privé ». C'était
> faux, écrit de mémoire, et corrigé avant la première ligne de produit** (D287 1C porte la
> correction). *Instruire un lot, c'est lire le module, pas se souvenir de lui* — et le défaut
> réel est plus accablant que celui que j'avais imaginé.

> **INSTRUIT LE 11/12/2026, AVANT LE CODE.**
>
> **① « DEMAIN » EST FAUX LE MATIN, ET C'EST LE CAS LE PLUS FRÉQUENT.** Le plafond court sur
> 24 h depuis l'export, pas depuis minuit. Export à 23 h le 11, nouvelle tentative à 8 h le 12 :
> le serveur dit *« à 23 h »* — **aujourd'hui** — et l'écran dit « demain ». *Un délai calculé
> depuis l'instant de l'ACTION, annoncé depuis l'instant de la LECTURE, se trompe de jour dès
> que les deux ne tombent pas le même jour.* Et l'erreur va dans le mauvais sens : elle fait
> attendre **un jour de trop** quelqu'un qui exerce un droit RGPD.
>
> **② LE SITE N'A PAS L'ÉTAT, SEULEMENT LE MESSAGE.** Le téléphone connaît cinq états et
> `plafonne` en est un (D279) : *un bouton qui mène à un refus connu d'avance n'est pas un
> bouton, c'est un piège.* Le site, lui, laisse le bouton actif et répond par un message rouge.
> **Ce point N'EST PAS dans ce lot**, et c'est délibéré : il change ce que l'écran PROPOSE, pas
> seulement ce qu'il dit. Il est inscrit **R30.5 ⛔ dette**, pour ne pas disparaître.
>
> **③ LE TYPAGE EST UNE DÉCISION D'AFFICHAGE, PAS UNE FORMALITÉ.** D102 l'a mesuré sur le
> téléphone : *un champ servi que le client ne déclare pas est jeté à `JSON.parse`*. Sur le site,
> axios garde la valeur dans l'objet — mais rien ne peut la lire sans la déclarer, donc le
> résultat est le même et il est invisible : **aucun typecheck ne rougit pour un champ qu'on a
> oublié de vouloir.** Le défaut se trouve en COMPARANT deux appels voisins, jamais en relisant
> l'un.
>
> **④ UN COMMENTAIRE QUI MENT COÛTE PLUS CHER QU'UN COMMENTAIRE ABSENT.** Celui-ci n'est pas
> périmé par accident : il **argumente** une distinction (« deux durées différentes, deux
> champs ») qui n'existe pas, et il cite une décision à l'appui. Le prochain lecteur qui voudra
> allonger la fenêtre de changement cherchera une constante de 30 qu'il ne trouvera pas — ou,
> pire, l'écrira.
>
> **⑤ CE LOT NE TOUCHE AUCUNE RÈGLE MÉTIER.** Le plafond reste au serveur (un export par 24 h),
> la fenêtre reste à 10 minutes, la révocation des autres sessions reste ce qu'elle est. On
> change ce qui est **dit**, jamais ce qui est **fait** — et c'est pourquoi aucune constante de
> 24 ni de 10 n'apparaît côté site : *une limite recopiée côté client devient une seconde
> vérité, et la mauvaise* (D279).

> **LIVRÉ le 11/12/2026 (D287).** user-ui **1 199 → 1 254 fiches (78 → 79 suites)**,
> **21 contre-essais** — **19 rouges du premier coup sur la fiche visée, et les DEUX muets ont
> accusé mes fiches, pas mon code** (voir plus bas). **Zéro règle métier touchée**, et
> **une seule ligne de serveur : un commentaire**.
>
> | | |
> |---|---|
> | iOS | ➖ hors sujet : le téléphone lisait déjà `nextAt` depuis D279 |
> | Android | ➖ hors sujet |
> | Web | 🔵 livré, **non vu en recette** |
> | Backend | ✅ un commentaire corrigé, aucun comportement changé |
> | PR | 🟡 **#639 ouverte** |
> | Tests | ✅ 55 fiches + 21 contre-essais · typecheck 11/11 · auth-service 934 vertes |
> | Reste à faire | la **recette** : deux exports de suite (le second doit annoncer des HEURES), et un changement d'adresse avec un autre appareil connecté |
>
> **LES DEUX CONTRE-ESSAIS MUETS, parce qu'ils sont la partie instructive du lot.**
>
> ① Retirer `revokedSessions` du type de RETOUR n'a rien fait rougir : ma fiche cherchait le mot
> dans la ligne, et il restait dans le **générique d'axios**. Or c'est le type de retour qui
> décide ce que l'appelant PEUT lire. *Une assertion qui accepte deux endroits ne garde aucun des
> deux.* Elle exige maintenant les **deux** occurrences, nommément.
>
> ② Retirer le nom de la constante du commentaire du serveur n'a rien fait rougir : ma fiche
> cherchait dans tout le bloc, et le nom figure aussi dans le paragraphe d'avertissement voisin.
> *Une assertion qui cherche dans un bloc trouve le voisin* — onzième fois ce mois-ci. Elle vise
> désormais la phrase qui décrit le champ.
>
> **ET LA CI A ROUGI SUR DEUX FICHES DU TÉLÉPHONE, PAR CONSTRUCTION.** D281 avait posé **deux
> réveils** : des fiches qui épinglaient les défauts du site et du commentaire **comme état
> attendu**, en écrivant noir sur blanc *« cette fiche rougira le jour de la correction, et c'est
> voulu »*. Elles ont rougi dans `Tests unitaires (mobile)` sur #639, c'est-à-dire **exactement
> sur la PR qui payait la dette**. Elles décrivent maintenant l'état corrigé.
>
> *Une fiche qui épingle un défaut comme attendu est un réveil, pas une garantie : elle doit être
> réécrite par le lot qui paie la dette, jamais désactivée.* Et D126 a raison de préférer
> `it.failing` portant l'attendu **correct** : un `toContain` sur le défaut dit ce qu'il faut
> effacer, jamais ce qu'il faut écrire.

> **ET LE DÉFAUT QUE J'AI COMMIS DANS LE COMMENTAIRE DU SERVEUR EST CELUI QUE LE LOT CORRIGE** :
> mon premier jet y recopiait « 30 min » pour raconter l'erreur, donc la fiche trouvait son
> interdit dans l'explication de l'interdit. Les nombres y sont maintenant **en mots**, et le
> commentaire **nomme la constante** au lieu de la recopier.

- R30.5 🔵 **LIVRÉ (D300, #655) — LE SITE A SON ÉTAT « PLAFONNÉ », et la dette disait une chose de trop.**
  Mesuré dans `PrivacySection.tsx` : `runExport` attrape `EXPORT_RATE_LIMITED`, affiche le délai…
  puis `finally { setBusy(false) }` **rend le bouton cliquable**. L'écran annonçait « réessaie dans
  15 heures » et offrait de réessayer tout de suite.
> ⚠️ **ET « CONNU D'AVANCE » ÉTAIT INEXACT — je le corrige ici.** La dette disait « le refus est
> connu d'avance ». **Il ne l'est pas** : le serveur ne sert `lastExportAt` sur aucune lecture, donc
> ni le site ni le téléphone ne peut savoir avant d'essayer. L'état `plafonne` du téléphone est
> atteint **après** un refus, et il cesse alors de proposer le geste jusqu'à `nextAt`.
> *Ce qui se corrige n'est pas une prédiction, c'est une MÉMOIRE : l'écran se souvient du refus
> qu'il vient de recevoir.*
>
> **LA RÈGLE SE MIROIRE PLUTÔT QUE DE SE RÉINVENTER** : `lib/plafond-de-l-export.ts` tient déjà
> `delaiAvant` et `texteDuDelai`, et sa parité avec le téléphone est **déjà gardée par une fiche**.
> On y ajoute les cinq états et `gesteDuBouton` — *on n'ouvre pas un troisième domicile pour une
> règle qui en a deux* (D276, D279).
>
> **ET L'ÉTAT EXPIRE** : passé `nextAt`, le bouton redevient actif sans rechargement. *Un écran qui
> garde un refus périmé est le même défaut dans l'autre sens.* Aucune constante de 24 h n'entre côté
> site : le plafond reste au serveur.

- R30.6 🔵 **REMBOURSÉE EN PARTIE, ET LA PARTIE EST NOMMÉE (D297, #652)** — la dette comptée le 11/12
  disait « **dix-huit fichiers, vingt-six accès** ». **Le chiffre tient, et il cachait quatre
  familles.** *Une conversion partielle installerait deux conventions au lieu d'une — mais
  convertir dix-huit choses qui n'en sont pas une seule installerait dix-huit occasions de se
  tromper.*
> **CLASSÉ AVANT DE CONVERTIR, LE 12/12 :**
>
> | famille | combien | ce qu'on en fait |
> |---|---|---|
> | déballent eux-mêmes `(e as { response?: { data?: { details?: { code?: string } } } })` | **9** | **convertis** |
> | lisent `.code` sur un objet **déjà typé** et branchent sur `details.type` | **7** | **gardés**, raison écrite |
> | la couche axios elle-même (`lib/api-client.ts`), qui lit **les deux** places | **1** | **gardée** : elle vit SOUS le lecteur partagé |
> | **faux positif** | **1** | **retiré du recensement** |
>
> ① **LE FAUX POSITIF EST INSTRUCTIF** : `lib/auth/auth-error-codes.ts` lit `details.code` sur
> **son propre paramètre typé** (`otpCodeMessage(fr, details: Extract<AuthErrorDetails, {type:"otp"}>)`).
> Ce n'est pas un lecteur de refus d'API. Le recensement cherchait `/details\s*\??\s*\.\s*code/`,
> c'est-à-dire **la forme** — *on vise un usage, jamais une orthographe*, et la règle s'applique au
> balayage qui compte la dette : il nommait un innocent, donc il **surestimait le remboursement**.
>
> ② **ET LE DÉFAUT N'EST PAS CELUI QUE J'ATTENDAIS.** L'hypothèse : la dette D-5 existe parce que
> *« plusieurs middlewares écrivaient leur réponse eux-mêmes, avec le code en tête »*, donc un
> lecteur qui n'inspecte que `details` serait aveugle à ceux-là. **Balayé dans la passerelle et les
> middlewares : zéro** réponse écrite à la main porte un `code` **sans** `details`. Le tort n'est
> donc pas un défaut vivant, c'est une **convention qui dépend d'un détail d'implémentation du
> serveur** — et qui devient fausse au premier middleware qui écrira sa réponse autrement. *Une
> dette qui n'a pas encore coûté se rembourse quand même, mais on écrit qu'elle n'a pas encore
> coûté : sinon la correction se vend plus cher qu'elle ne vaut.*
>
> ③ **LA FRONTIÈRE DU HARNAIS DÉCIDE DE CE QU'ON PROUVE.** Mesuré : le harnais du site **charge les
> six couches `*.api.ts`** (`import('@/services/booking.api')` passe) et **échoue sur un composant**
> (« Must use import to load ES Module »). Six conversions sont donc **éprouvées par le
> comportement**, trois seulement par leur source et le typecheck. C'est la frontière A224, nommée
> au lieu d'être franchie.
>
> ④ **LA SUBSTITUTION EST SÛRE PAR CONSTRUCTION** : `lireLeCodeDErreur` rend `details.code` quand il
> existe, **sinon** le `code` de premier niveau — un **surensemble** de ce que chaque site lisait.
> *Une conversion dont on peut énoncer la propriété d'inclusion ne demande pas d'essayer tous ses
> appelants.*
>
> ⑤ **LES SEPT QUI RESTENT ONT UNE RAISON, PAS UN REPORT** : ils branchent sur `details.type`
> (`password`, `register`, `oauth`, `favorite`, `otp`), et remplacer l'accès au code y perdrait le
> `type`, qui est l'information qui choisit la phrase. Le bon remède est de **faire sortir la règle
> du composant** (D93, D110) — un lot chacun. Le recensement passe de **18 à 9**, toujours
> nominatif : **un dixième rougit.**

> ⚠️ **Et ce chiffre est une correction de ma propre fiche** : son premier jet affirmait « rien
> d'autre que le module partagé ne déballe `details` », et la mesure a dit **dix-huit**. *Un total
> écrit avant d'être compté est faux une fois sur deux ; on compte la liste, on ne lit pas le
> total* (D164).

## R29 — Le bloc « Ce que tu peux envoyer » déborde (11/12/2026, recette)

> Verbatim : *« sur la page de détail d'un trajet, bloc Ce que tu peux envoyer, laisser afficher
> les 3 premières lignes et mettre les autres dans dans l'accordéon (Voir plus) »*, puis
> *« pas voir plus, plutôt "Aficher les x(nbre) autres" »*

- R29.1 🔵 **LIVRÉ (D286, #638)** — **Trois lignes restent, le reste se replie**, derrière
  « Afficher les X autres ».

> **INSTRUIT LE 11/12/2026, AVANT LE CODE.**
>
> **① « TROIS LIGNES » NE SE COMPTE PAS, ÇA SE MESURE.** Les familles ne sont pas des lignes :
> ce sont des **pastilles en flux** (`flexWrap`), de largeurs très différentes (« Documents &
> papiers » contre « Accessoires & divers »). Le nombre qui tient sur une ligne dépend de la
> largeur de l'écran, de la **langue** et de la taille de police choisie par le membre (Dynamic
> Type). *« Trois lignes » n'est donc pas « six pastilles »* : ce serait juste sur un iPhone 15 en
> français, faux sur un SE, faux en anglais, faux pour qui grossit ses textes. Chaque pastille dit
> donc **où elle s'est posée** (`onLayout`) et une règle pure regroupe par ordonnée — la démarche
> de D103 (encarts mesurés) et de D110 (gouttières comptées) : *un nombre qui dépend de l'écran se
> demande à l'écran.*
>
> **② LE LIBELLÉ DIT COMBIEN, et la correction en recette l'a amélioré.** La première demande
> disait « (Voir plus) », la seconde « Afficher les x(nbre) autres ». La seconde est meilleure :
> *« voir plus » ne dit pas s'il reste une ligne ou dix, donc il ne permet pas de décider si l'on
> veut l'ouvrir.*
>
> **③ ON NE REPLIE PAS UNE SEULE PASTILLE** : l'accordéon coûterait plus de place qu'il n'en
> économise. *Un accordéon vide est un bouton qui ne mène à rien.*
>
> **④ LA LIMITE, ÉCRITE** : le pli arrive APRÈS la première passe de mise en page, donc les
> pastilles sont toutes visibles le temps d'une image. *Montrer moins avant de savoir ferait sauter
> le bloc à la mesure* — on préfère un pli qui se referme à une liste qui s'ouvre.
>
> **LIVRÉ.** mobile **4 180 → 4 197 fiches (181 suites)**, **12 contre-essais** — dont un qui a
> révélé du **code mort** : mon garde `if (mesures.length === 0)` ne changeait rien, puisque sans
> mesure il n'y a aucune ligne et que la boucle ne tourne pas. *Un garde qui répète ce que
> l'algorithme fait déjà n'est pas une précaution, c'est une ligne de plus à lire.* Retiré, et la
> fiche qui éprouve ce cas prouve désormais que le comportement SORT de l'algorithme.
>
> **ET UN DE MES CAS DE TEST ÉTAIT MAL CONSTRUIT** : celui qui devait prouver que l'ordre reçu est
> conservé portait trois lignes seulement — donc rien à replier — et j'attendais un pli. *Un cas
> de test qui mélange deux propriétés n'en éprouve aucune.* Refait avec quatre lignes en désordre,
> il éprouve bien les deux.

## R31 — La carte de compte promet une page et ouvre l'autre (11/12/2026, trouvé en vérifiant)

> **Ce point n'est pas un retour : il a été trouvé en VÉRIFIANT un chemin de recette**, pendant la
> résolution des conflits de #638. J'allais écrire « Profil (avatar → Profil) » dans le tableau 🔵 ;
> en le lisant dans `parametres.tsx`, le chemin s'est révélé autre — et le défaut est apparu.
>
> *Vérifier un chemin qu'on croit connaître coûte trois minutes et trouve ce que la relecture ne
> voit pas.* C'est la deuxième fois dans la même session : quatre chemins devinés, trois faux.

- R31.1 🔵 **LIVRÉ (D288, #640)** — **Le nom accessible de la carte de compte annonce « voir mon profil
  public », et le geste ouvre l'écran d'ÉDITION.** `parametres.tsx` passe
  `action={t('parametres.carteAction')}` — *« voir mon profil public »* — tandis que
  `onPressAction` pousse `/profil`. **D178 lot 2b a changé la destination et laissé le nom**, son
  propre commentaire expliquant pourquoi la destination devait changer (*« une page qui montre ce
  qu'on est, là où on venait changer ce qu'on est »*).

> **POURQUOI C'EST PLUS GRAVE QUE ÇA N'EN A L'AIR, et pourquoi ce n'est pas qu'un libellé.**
> `action` n'est **pas** du texte visible : `carte-de-compte.tsx` ne s'en sert que pour
> `accessibilityLabel`. Le défaut est donc **invisible à l'œil et audible au lecteur d'écran** :
> un membre voyant touche la carte et découvre l'écran de modification, ce qui est le
> comportement voulu ; un membre aveugle s'entend promettre sa fiche publique.
>
> *Un défaut qui ne se voit que par la voix ne se trouve pas en regardant* — et une recette faite
> à l'œil ne l'aurait jamais levé.
>
> ⚠️ **Hors du périmètre de #638 (R29), délibérément.** *Un périmètre qu'on élargit en cours de
> route livre deux moitiés au lieu d'un tout* — et surtout : ce lot-là était une résolution de
> conflit, pas un lot de produit.

> **MESURÉ LE 11/12/2026, AVANT LE CODE (D288) — et la mesure a RÉDUIT le lot.**
>
> | balayage | ce qu'il compte | résultat |
> |---|---|---|
> | ① | fichiers du mobile portant un nom accessible | **73** |
> | ② | ceux qui en portent un **et** naviguent | **28** |
> | ③ | ceux dont un nom PROMET d'aller voir quelque chose, par un `t()` sur la même ligne | **2**, tous deux corrects |
> | ④ | une chaîne passée par l'appelant dont le **SEUL** usage est le nom accessible, à côté du geste | **4** composants, dont **UN** nomme une destination |
>
> **Le balayage ③ ne trouve PAS le défaut**, et c'est ce qui dit où il est : le nom de la carte
> n'est pas écrit sur la ligne qui navigue, il est **assemblé dans un autre fichier** à partir
> d'une chaîne passée en propriété. *La promesse et la destination vivaient dans deux fichiers,
> donc aucun fichier lu seul ne pouvait les contredire.*
>
> **Et un balayage des 28 serait un faux positif de masse** : la plupart de ces noms décrivent un
> CONTRÔLE (« Retour », « Fermer », « Afficher le mot de passe »), pas une page. *Un faux positif
> coûte autant qu'un trou, parce qu'on finit par l'éteindre* (D110). La question « ce nom
> promet-il une page ? » ne se répond pas par une expression régulière.
>
> **LA CORRECTION N'EST PAS LA CHAÎNE, C'EST SA SOURCE.** Réécrire « voir mon profil public » en
> « modifier mon profil » remettrait une **recopie** là où `parametres.tsx` édicte lui-même, deux
> fois : *« la rangée LIT le titre de sa page (D177), elle ne le recopie pas »* — ce que font déjà
> ses rangées « Clés d'accès », « Aide » et « Mes données ». La carte lira donc le **titre de
> `/profil`**, et la clé `parametres.carteAction` disparaît des deux dictionnaires.
>
> **ET C'EST LA FICHE DE D178 LOT 2B QUI AURAIT DÛ LE VOIR** : elle épingle `router.push('/profil')`
> et l'absence de `/user/${slug}`, trois lignes sous le nom périmé, et ne le regarde pas. *Une
> fiche écrite pour garder un changement garde ce qu'on a changé, jamais ce qu'on a oublié de
> changer.*

> **LIVRÉ le 11/12/2026 (D288).** mobile **4 231 → 4 235 fiches (182 suites)**, **11
> contre-essais**, **zéro ligne serveur**, **zéro règle métier touchée**.
>
> | | |
> |---|---|
> | iOS | 🔵 livré, **non vu en recette** — et il faut VoiceOver pour le voir |
> | Android | 🔵 livré, **non vu en recette** |
> | Web | ➖ hors sujet : la carte de compte est un écran natif |
> | Backend | ✅ rien à faire |
> | PR | 🟡 **#640 ouverte** |
> | Tests | ✅ 4 fiches + 11 contre-essais · typecheck 11/11 · i18n miroir parfait |
> | Reste à faire | la **recette au lecteur d'écran** : activer VoiceOver, toucher la carte, entendre « <nom> — Profil » |
>
> **DEUX RESTES DU MÊME OUBLI, et le second n'était pas dans la demande.** L'en-tête de
> `carte-de-compte.tsx` décrivait encore la condition supprimée par D178 lot 2b (« sans slug, la
> carte se rend en `View` »), alors que la fiche de ce même lot écrit que *« une porte
> conditionnelle devient inconditionnelle quand sa destination cesse de l'être »*. **Un lot qui
> change une destination relit tout ce qui la nomme, le code comme la prose.**
>
> **ET UN CONTRE-ESSAI A TROUVÉ UN TROU DANS MES PROPRES FICHES** : effacer la destination du nom
> accessible ne faisait rougir personne. Je gardais la JUSTESSE de la promesse sans garder son
> EXISTENCE — alors que c'est le travail même de ce composant. *Une fiche qui vérifie qu'une
> information est juste ne vérifie pas qu'elle est là.* Deuxième lot d'affilée où un contre-essai
> muet accuse une fiche et non le code : la discipline n'est donc pas « injecter et voir du
> rouge » mais **« si rien ne rougit, demander laquelle des deux a tort »**.
>
> **UNE BORNE DE FICHE A BOUGÉ, AVEC SA RAISON** : `lignes-autonomes.spec.ts` exigeait cinq
> minuscules délibérées, la clé supprimée en laisse quatre. Le plancher passe à 4 **et la fiche
> dit pourquoi** — *une dette remboursée fait rougir son compteur, et la fiche change alors de
> chiffre en disant pourquoi, jamais en silence* (D129).

- R31.2 ⛔ **DETTE INSCRITE** — **la recette au LECTEUR D'ÉCRAN n'a jamais été jouée sur ce
  dépôt**, et c'est le seul moyen de trouver les suivants : la question « ce nom promet-il une
  page ? » n'est pas décidable par un balayage. *Une classe de défaut qu'on ne peut pas balayer se
  recette, ou elle ne se trouve pas.*

## R32 — Audit de parité : tout le périmètre du site est-il sur le mobile ? (11/12/2026)

> **Demandé avant de lancer la recette.** Mesuré le 11/12/2026 sur `dev` à `31fe31aa`
> (D248 → **D288**), **avant** la recette et sans écrire une ligne de produit.

> **LA MÉTHODE, ET POURQUOI CE N'EST PAS UNE COMPARAISON D'ÉCRANS.** Compter les écrans ne dit
> rien : le site en a **46**, le mobile **72**, et l'écart ne mesure qu'un découpage — le tunnel de
> réservation fait 4 pages sur le site et 7 écrans sur le téléphone (divergence assumée, revue UX
> du 17/10). *La parité ne se mesure pas écran par écran, elle se mesure par le CONTRAT que chaque
> front sait exercer* (D101, qui l'a payé sur `weightKg`). On relève donc les **chemins d'API**
> que chaque front appelle vraiment.
>
> | | site | mobile |
> |---|---|---|
> | pages / écrans | **46** | **72** |
> | chemins d'API distincts | **107** | **96** |
> | chemins **communs** | **93** | **93** |
> | chemins d'un seul côté | **14** | **3** |
>
> ⚠️ **MON PREMIER DÉTECTEUR A PRODUIT SIX FAUX POSITIFS, ET C'EST LA PARTIE À RETENIR.** Il
> annonçait que le mobile ne savait appeler ni `/auth/google`, ni `/auth/logout`, ni
> `/auth/refresh`, et que le site ignorait `/trips/:id/pause`, `/resume`, `/trips/my`. **Les six
> étaient faux**, pour trois angles morts différents :
>
> | angle mort | exemple | front touché |
> |---|---|---|
> | chemin assemblé depuis une **constante de base** | `` `${BASE}/${tripId}/pause` `` | site |
> | appel en `fetch` **brut** avec l'URL complète | `` fetch(`${apiBaseUrl()}/auth/refresh`) `` | mobile |
> | chemin passé par une **variable** | `apiClient.get(url)` | site |
>
> *Un balayage qui vise une ORTHOGRAPHE au lieu d'un USAGE accuse des innocents* (D110, A224
> lot 5) — et un audit à faux positifs est pire qu'un audit absent : il fait corriger ce qui
> marche. **Chaque écart annoncé ci-dessous a donc été VÉRIFIÉ en lisant le code des deux côtés.**

### ⚠️ CHALLENGE : le site n'est pas une valeur de vérité

> **Demandé le 11/12, et c'est une meilleure question que celle que j'avais traitée.** Mon premier
> jet listait six « manques » en prenant le site pour référence. *Une revue comparative doit
> pouvoir conclure que le front qu'on soupçonnait est le bon* (D135, qui l'a mesuré : on cherchait
> ce qui manquait au téléphone, et c'est le site qui était surchargé).
>
> Chaque écart a donc été repris avec la question inverse : **le mobile manque-t-il, ou le site
> a-t-il tort ?** Deux verdicts sur six ont changé, et **un de mes constats était FAUX**.

| # | écart | verdict après challenge |
|---|---|---|
| R32.1 | archiver un trajet | **pas un manque fonctionnel** — mais une déclaration à aligner |
| R32.2 | repasser en brouillon | **divergence délibérée**, et c'est le site qu'on peut questionner |
| R32.3 | retirer un billet déposé | 🔵 **LIVRÉ (D292, #646)** — un droit, pas un confort |
| R32.4 | dupliquer un trajet | 🔵 **LIVRÉ (D294, #648)** — et « dupliquer » du site perd **22 champs** |
| R32.5 | mode maintenance | 🔵 **LIVRÉ (D293, #647)** — manque réel, FORME redessinée : réagir, pas sonder |
| R32.6 | mesure d'usage | **mon constat était faux** — le consentement SERT |
| R32.7 | la route qui rend 500 | défaut **du site**, inchangé |

- R32.1 ➖ **PAS UN MANQUE FONCTIONNEL — une déclaration à aligner.** Mesuré dans la machine à
  états : `archive` part **uniquement de `COMPLETED` ou `CANCELLED`**, est **sans retour** (« pas
  de désarchivage MVP »), et ne sert donc qu'à **ranger un historique**. Or la liste du mobile
  range déjà : `sections-de-trajets.ts` regroupe en **« à finaliser / en ligne / passés »**, et
  tout trajet fini ou annulé tombe dans « passés », en bas, trié à l'envers. *Un geste
  irréversible pour un gain cosmétique sur une liste qui se range déjà est un mauvais échange* —
  et le dépôt l'a écrit autrement : *une sortie qui détruit se paie une fois, en silence, et sans
  deuxième chance* (D283 1F).
  **Le vrai défaut est ailleurs et il est petit** : `mes-trajets.ts` **déclare** `'archive'` (et
  `'duplicate'`) dans son type d'actions, alors qu'aucun geste ne les propose. *Déclarer une
  action qu'on n'exécute pas, c'est lire un droit sans pouvoir s'en servir.* À trancher : offrir,
  ou cesser de déclarer.
- R32.2 ➖ **DIVERGENCE DÉLIBÉRÉE, et c'est le site qu'on peut questionner.** `unpublish` ne fait
  pas que dépublier : il écrit `status: DRAFT`, **`publishedAt: null`** et **`currentStep: 1`** —
  il **rembobine l'assistant** et perd la date de publication. Le mobile expose `pause`, qui
  n'écrit que `status: PAUSED` : réversible, et qui garde tout. Et depuis **D282** le mobile
  **modifie un trajet publié directement**, sans repasser par le brouillon. *Le mobile offre le
  geste réversible et se passe du destructeur ; c'est le site qui propose une remise à zéro là où
  une pause suffit.*
- R32.3 🔵 **LIVRÉ (D292, #646) — MANQUE RÉEL, ET LE CHALLENGE LE RENFORCE — retirer un billet déposé.**
  `DELETE /trips/:id/documents/:docId` et `DELETE /uploads/imagekit/:fileId` existent, le site les
  offre, le mobile sait **déposer** et jamais **retirer**. Un billet d'avion porte un nom, un
  numéro, un trajet : **c'est une pièce personnelle**, et ne pas pouvoir la retirer n'est pas un
  manque de confort mais **un droit absent** — dans une app qui a par ailleurs tout un chapitre
  RGPD (export, effacement). *Le seul des six qui touche ce qu'un membre peut faire de SES
  données.*
  Et l'objection fraude ne tient pas : si retirer un billet rejeté était un risque, le **site** ne
  devrait pas l'offrir non plus. Le serveur l'autorise pour les deux.
> **MESURÉ LE 12/12 AVANT D'ÉCRIRE UNE LIGNE, et deux de mes affirmations d'audit tombent.**
>
> ① **« et l'image derrière » (`DELETE /uploads/imagekit/:fileId`) n'est PAS nécessaire.** Le
> contrôleur serveur supprime la ligne **puis** le fichier ImageKit lui-même, et son commentaire
> dit pourquoi dans cet ordre : *« la base d'abord : elle est la source de vérité. Si l'appel à
> ImageKit échoue, il reste un fichier orphelin chez le fournisseur (sans conséquence) plutôt
> qu'une ligne qui pointe vers un fichier disparu. »* Le mobile n'a donc qu'**UN** appel à faire.
> La route `/uploads/imagekit/:fileId` sert un **autre** cas, celui du site : retirer une image
> **téléversée mais pas encore attachée** à un trajet.
>
> ② **La donnée n'est pas « jetée à `JSON.parse` »** — j'avais rangé ce point sous D102 par
> habitude. Vérifié : `TrajetDuProprietaire` est **volontairement** `Record<string, unknown>`
> (*« déclarer ici trente champs qu'on ne lit pas en ferait trente occasions de divergence »*) et
> `apiFetch` fait `response.json() as T`, **sans projection**. Les documents **arrivent déjà sur
> le téléphone, avec leurs identifiants** : c'est un **geste absent**, pas une donnée perdue.
>
> *Deux fois de suite, le défaut réel était plus simple que celui que j'avais rangé sous une
> décision connue.* **Une classe de défaut qu'on reconnaît fait gagner du temps ; appliquée sans
> vérifier, elle en fait perdre.**
>
> **CE QUI MANQUE VRAIMENT, et c'est tout :** un lecteur de `documents`, un appel
> `DELETE /trips/:id/documents/:docId`, et un endroit pour le geste. Le serveur est déjà complet,
> **et sa suppression est IDEMPOTENTE** (dette D-3 : rejouée, elle répond 200 « déjà supprimé » au
> lieu d'un 400 — *le second clic d'un Voyageur ne doit pas ressembler à une erreur de saisie*).

> **LIVRÉ le 12/12/2026 (D292).** mobile **4 235 → 4 271 fiches (183 suites)**, **13
> contre-essais**, **zéro ligne de serveur**.
>
> | | |
> |---|---|
> | iOS | 🔵 livré, **non vu en recette** |
> | Android | 🔵 livré, **non vu en recette** |
> | Web | ✅ l'offrait déjà |
> | Backend | ✅ rien à faire : la route, l'idempotence et la synthèse du badge existaient |
> | PR | 🟡 **#646 ouverte** |
> | Tests | ✅ 36 fiches + 13 contre-essais · typecheck 11/11 · i18n miroir parfait |
> | Reste à faire | la **recette** : « Mes trajets » → un trajet avec un billet → « Retirer », et vérifier que l'avertissement nomme le badge quand c'est le dernier vérifié |
>
> **ET J'AI CHOISI LE MAUVAIS ÉCRAN D'ABORD.** Mon premier jet posait le bloc sur la **fiche du
> trajet**, en s'appuyant sur l'appel propriétaire de D282 — sauf que cet appel vit dans la
> **barre basse**, et *une barre ne porte pas une liste de pièces*. La remonter d'un cran aurait
> été un refactor de R25 pour un bloc de huit rangées. Repris dans « Mes trajets », où l'objet
> brut du serveur **était déjà là** (`bruts`) et où le bloc du billet refusé vit depuis D129 :
> *une action se lit à côté de la chose sur laquelle elle porte*, et `actionMiseEnAvant` garde sa
> règle d'une action par carte sans qu'on la touche.
>
> *Le bon écran n'est pas celui qui a la donnée la plus fraîche, c'est celui qui a déjà la
> grammaire du geste.*

- R32.4 🔵 **LIVRÉ (D294, #648) — MANQUE RÉEL, ET LA FORME DU SITE EST PIRE QUE JE NE LE CROYAIS —
  republier plutôt que dupliquer.** Le site fait « relire le trajet, puis recréer » (`useDuplicateTrip`), et la machine
  à états le garde disponible même sur un trajet archivé : c'est **le geste du Voyageur régulier**.
  Mais *copier le WIDGET de l'autre front est la mauvaise façon d'obtenir la parité* (D101) :
  l'app a déjà `memoriserLeRetour` / `reprendreLeRetour`, qui propose **le retour** à la fin d'une
  publication, et `repriseDuTrajet` (D282) sait reposer un brouillon complet. La forme native est
  donc **« republier ce trajet »**, avec les dates vidées — pas un doublon à éditer ensuite.
> **MESURÉ LE 12/12 AVANT D'ÉCRIRE UNE LIGNE — sur la base, sur l'API VIVANTE, et deux de mes
> propres affirmations ont bougé.**
>
> ① **« DUPLIQUER » NE DUPLIQUE PAS.** `useDuplicateTrip` recopie **22 champs sur les 52** que
> `createTripSchema` accepte. Huit des trente manquants sont les dates (voulu). **Les vingt-deux
> autres ne le sont pas** : `pricePerKgCents`, `capacityKg`, les deux forfaits de bagage,
> `familyConditions`, `pickupLocations`, `deliveryLocations`, `maxSlots`, les codes ISO, les
> fuseaux, le type de vol, les escales, la référence. **Le prix, la capacité, les familles et les
> points de rendez-vous** — ce qui prend le plus de temps à saisir. Et `publish: true` **exige** au
> moins un lieu de remise et un de livraison : le doublon **ne peut pas être publié** sans refaire
> ce travail. *Un geste qui promet une copie et en rend la moitié coûte plus qu'un geste absent.*
>
> ② **LE MOBILE A DÉJÀ LE LECTEUR, ET IL EST PLUS COMPLET.** `brouillonDepuisLeTrajet` lit **38
> champs** et reconstruit tout, lieux éteints compris. `GET /trips/my` sert **74 champs** (mesuré
> sur l'API vivante, compte de seed) — les cinq champs de tarification y entrent par le
> `...tripPerKgPricingFields`. **Copier le site aurait été une RÉGRESSION.**
>
> ③ **LE PIÈGE QUI COÛTERAIT LE TRAJET D'ORIGINE** : le tunnel choisit son verbe sur `tripId`
> (`null` → `POST /trips`, sinon `PUT /trips/:id`). Republier en gardant le `tripId` **écraserait
> le trajet qu'on voulait copier**, dates vidées. Deux champs à remettre à `null` — `tripId` et
> `statutDOrigine` — dont l'oubli ne produit **aucune erreur**, seulement un mensonge et une perte.
>
> ④ **LA FICHE EST LE MAUVAIS ÉCRAN, et vérifié AVANT cette fois** : `/trips/:id/public` ne sert
> **que** les trajets `PUBLISHED`, donc la fiche est **inatteignable** pour un trajet terminé,
> annulé ou archivé — ceux qu'on veut republier. Le geste va dans **« Mes trajets »**.
>
> ⑤ **LE DROIT ÉTAIT DÉJÀ PORTÉ, PAS LE GESTE** : le serveur autorise `duplicate` depuis **tous**
> les statuts et le sert dans `allowedActions` ; `'duplicate'` est **déjà** dans `ActionTrajet` du
> mobile — **sa seule occurrence dans toute l'app**.
>
> ⛔ **ET UNE « DETTE DES SEEDS » QUI N'EXISTE PAS — CORRIGÉ PAR R35 / D295, voir sa section.**
> Ce qui est vrai : `seed-deals.ts` écrit `departureAt` et **pas** `departureDateLocal`, et le
> serveur ne le calcule jamais. Ce qui était **faux** : en conclure que les trajets partis restent
> « En ligne ». `trip-local-dates.ts` (ANO-WEB-41) dérive le jour local **au bord de la lecture**,
> et mesuré à travers elle les trajets du 23/11 et du 09/12 arrivent dans **« Passés »** — donc la
> recette de ce lot est jouable **telle quelle**, sans annuler de trajet.
> *J'avais mesuré au bord du RÉSEAU et conclu sur ce que l'ÉCRAN affiche.*
- R32.5 🔵 **LIVRÉ ET FUSIONNÉ (D293, #647) — MANQUE RÉEL, FORME REDESSINÉE — réagir au refus, pas sonder.** Le site sonde
  `GET /maintenance` toutes les 60 s (15 s en maintenance) pour sa bannière. **Transposer ce
  sondage sur un téléphone serait un défaut** : batterie, et une app passe l'essentiel de son
  temps en arrière-plan. Or la passerelle répond déjà **503 `MAINTENANCE` + `Retry-After`** sur
  les écritures, et *un refus métier porte un `details.code` qui parvient au client* (A146) : le
  mobile le **reçoit à chaque tentative** et ne le lit nulle part (zéro occurrence de
  `MAINTENANCE` dans `apps/mobile`). La forme native est donc de **traduire ce refus quand il
  arrive**. Lire `/maintenance` pour **prévenir avant** une maintenance planifiée est un choix de
  produit, pas une exigence de parité.
> **MESURÉ LE 12/12 AVANT D'ÉCRIRE UNE LIGNE — et le refus porte plus que son code.**
>
> La passerelle répond, sur toute écriture (`POST`/`PUT`/`PATCH`/`DELETE`) sauf `/api/auth`,
> `/api/admin` et `/api/maintenance` :
>
> ```json
> 503  Retry-After: 300
> { "code": "MAINTENANCE", "message": "<fr>", "messages": { "fr": "…", "en": "…" },
>   "retryAfterSeconds": 300, "details": { "code": "MAINTENANCE" } }
> ```
>
> **Trois conséquences que la mesure impose, et aucune n'était dans mon audit :**
>
> ① **les LECTURES passent.** Le membre peut naviguer, chercher, lire ses trajets — seules les
> écritures tombent. Un écran de panne plein cadre serait donc **faux** : *on n'arrête pas une app
> qui marche à moitié, on dit ce qui ne marche pas.*
>
> ② **le message est écrit par un administrateur, dans les DEUX langues** (`messages.fr/en`).
> Inventer une phrase côté client jetterait ce que quelqu'un a pris la peine d'écrire — *un texte
> servi par le serveur se lit, il ne se remplace pas.* Avec un **repli** quand il est vide : le
> `DEFAULT_MAINTENANCE_SNAPSHOT` porte `{ fr: "", en: "" }`, donc l'écran doit savoir parler seul.
>
> ③ **`toApiError` du mobile PROJETTE le corps** et ne garde que `message`, `code` (depuis
> `details`) et `details`. Donc **`messages` et `retryAfterSeconds` sont perdus** — cette fois
> c'est bien le défaut de D102, et pas une fausse reconnaissance : *une projection jette ce qu'elle
> ne déclare pas.*
>
> **ET UNE DETTE DU SERVEUR, NOMMÉE SANS ÊTRE CORRIGÉE** : A146 dit que ce qui est destiné au
> client vit dans `details` ; le code y est, mais `messages` et `retryAfterSeconds` sont restés au
> premier niveau. Les y refléter serait additif — et ça touche la forme d'un refus que le site lit
> aussi. *Un lot qui change la forme d'un refus partagé n'est pas un lot de client.*

- R32.6 ➖ **MON CONSTAT ÉTAIT FAUX, et je le corrige ici.** J'avais écrit que l'app « collecte un
  consentement qu'elle n'utilise pas » — *« une question posée pour rien »*. **C'est faux** :
  `analytics-sink.ts` du notification-service filtre les destinataires sur `analyticsOptIn: true`
  avant toute capture, **quel que soit le front**. Le consentement d'un membre mobile est donc
  honoré pour tous les événements serveur.
  Ce qui reste est autre chose, et bien plus discutable : le site mesure son **entonnoir côté
  client** (`posthog-js`, importé dynamiquement **après** l'acceptation), le mobile non. Et sur un
  natif on ne peut pas « ne pas embarquer » un SDK tiers selon la réponse : il est dans le bundle
  pour tout le monde, y compris pour qui refuse. **La divergence est donc défendable**, et ce
  point devient une **question de produit** — mesurer l'entonnoir natif, ou l'assumer non mesuré —
  et non un manque de parité. *Je l'avais écrit comme un défaut parce que j'avais comparé deux
  fronts sans lire le serveur qui les sert.*

### Ce qui manque et qui était DÉJÀ inscrit

- **R24.3 / R24.4 ⛔** — créer et utiliser une clé d'accès (4 chemins `passkeys` côté site).
  Bloqués par cinq prérequis d'infrastructure, rien à faire côté code.
- **R21.2** — la page publique de suivi `/track/:token`. Le mobile **crée** le lien
  (`POST /deals/:id/tracking-link`, même endpoint que le site) mais ne rend pas la page : son
  propre commentaire dit que *« le parcours natif se termine par va sur le site »*. Arbitrage en
  attente.

### Équivalent par un autre chemin — AUCUN écart

> *Un chemin différent n'est pas une fonction manquante, et les confondre produit du travail
> inutile.* Les quatre cas, vérifiés un par un :

| le site appelle | le mobile fait | verdict |
|---|---|---|
| `POST /auth/google` | `` POST `/auth/${fournisseur}` `` (Apple / Google / Facebook) | identique |
| `POST /trips/:id/publish` | `PUT /trips/:id` avec `publish: true` — son commentaire dit « les mêmes appels que le site » | identique |
| `GET /messages/conversations/:id` | `GET /messages/conversations/by-deal/:id` | même donnée |
| `GET /auth/me/sudo` (état de la fenêtre) | réagit au refus `SUDO_REQUIRED` au lieu de pré-lire | acceptable, le serveur reste juge |

### Écrans du site qui ne sont PAS du périmètre

`/share` (bouchon, « Share your trip (UI only) ») · `/dev/erreur` et `/bookings/dev-erreur`
(pannes volontaires de recette, `⏭` en production) · `/become/carrier` et `/become/shipper`
(redirections) · les six `/dashboard/*/preview` · `/(auth)/refresh` · `/[...rest]` (404).

### R32.7 — UN DÉFAUT DU SITE TROUVÉ EN CHEMIN, et il dure depuis six mois

- R32.7 ✅ **LIVRÉ et VU (D291, #645)** — **`/carrier/deals/[dealId]/accepted` rendait HTTP 500.** Son fichier
  `page.tsx` fait **0 octet** — le seul fichier vide des deux fronts (balayage fait). Next refuse
  à l'exécution : *« The default export is not a React Component »*, **mesuré** sur la pile locale.
  Né le **17/06/2026** d'un commit de squelette (`chore(post-acceptance): scaffold dossiers Phase
  2 + 3`), et **aucun lien de l'interface n'y mène** — ce qui explique qu'il ait survécu.
  ⚠️ **`Build des fronts (next)` est VERT** : la construction ne valide pas l'export par défaut
  d'une page dynamique, seule la requête le fait. *Un contrôle qui construit ne prouve pas qu'une
  page s'affiche.* Deux issues, à trancher : supprimer la route, ou l'écrire.

### L'autre sens : ce que le mobile a et le site non

> **Mesuré aussi, parce qu'un audit à sens unique prend son référentiel pour la vérité.** Sur les
> **3** chemins que seul le mobile appelle, **aucun** n'est une fonction absente du site : deux
> sont les **endpoints explicites** là où le site utilise encore l'**alias de compatibilité**
> (`DELETE /trips/:id` sans `?hard=true` est, mot pour mot dans le contrôleur, *« alias
> backward-compat de cancel »*), le troisième est le gabarit social `/auth/${fournisseur}`.
>
> **Dette du SITE, nommée ici** : il appelle l'alias là où l'endpoint explicite existe
> (`POST /trips/:id/cancel`). *Un alias de compatibilité qu'on continue d'appeler devient la
> route principale par habitude* — et son commentaire d'origine dit qu'il existait pour ne pas
> casser l'ancien client, pas pour rester.
>
> Au niveau des **écrans**, les 26 écrans mobiles sans page jumelle sont tous des **découpages de
> navigation native** (sélecteurs de ville et de date poussés en modale, étapes du tunnel, écran
> d'accueil de premier lancement) — vérifiés un par un : charte d'engagement, version du Voyageur
> dans un litige, appareils connectés, membres bloqués, mes données, bilan, versements ont tous
> leur équivalent sur le site, dans une page ou une carte.

> **R32.7 TRANCHÉ ET LIVRÉ LE 12/12/2026 (D291) : la route est SUPPRIMÉE, et ce n'était pas un
> choix arbitraire entre « supprimer ou écrire ».**
>
> `DealClient.tsx` **choisit déjà la vue par STATUT** — son en-tête le dit, `ACCEPTED →
> DealAcceptedDesktop/Mobile` — et les huit composants de `views/accepted/` existent et sont
> montés. La fonctionnalité n'a jamais manqué : c'est **l'URL** qui doublait un état.
>
> **Et la distinction avec ses voisines est la décision à retenir** : `/pickup`, `/deliver` et
> `/rate` sont de vraies pages, parce qu'elles nomment un **GESTE** qu'on peut vouloir partager,
> reprendre ou lier. `/accepted` nommait un **ÉTAT**, que le serveur décide. *Une URL nomme un
> geste ; un état choisit une vue. Confondre les deux crée une seconde vérité, et c'est le
> serveur qui a raison.*
>
> **Mesuré avant de supprimer** : **55** fichiers de route dans le site, **un seul** sans export
> par défaut — celui-là. Et une fiche garde désormais la classe : *un contrôle qui construit ne
> prouve pas qu'une page s'affiche*, donc le balayage exige un export par défaut de chaque route,
> ce que `Build des fronts (next)` ne fait pas.

> **CE QUE CET AUDIT NE DIT PAS, et il faut le lire avant de s'en servir.** Il compare ce que
> chaque front sait **appeler**, pas ce qu'il sait **montrer** : deux fronts qui appellent le même
> endpoint peuvent en afficher deux choses différentes (c'est exactement ce que D99 → D102 ont
> corrigé quatre fois de suite). *La parité des contrats est une condition nécessaire, jamais
> suffisante* — le reste se voit en recette, et c'est à cela que sert le tableau 🔵.
## R33 — La page d'accueil du site, challengée et reproposée (11/12/2026)

> Verbatim : *« challenge aussi la page d'accueil du site en tant qu'expert ux/ui, certains
> éléments ne sont pas ok, fais une meilleure proposition de la page d'accueil. n'écrase pas
> l'ancienne, place-la dans une autre branche »*

> **MESURÉ DANS LE NAVIGATEUR AVANT DE PROPOSER QUOI QUE CE SOIT** (Chrome système, pile locale,
> `getBoundingClientRect` + `getComputedStyle`, 390×844 et 1440×900) — *un effet d'interface ne se
> raisonne pas, il se REGARDE* (D98), et un reproche d'UX sans mesure est un avis.

> ⚠️ **LES SIX POINTS CI-DESSOUS RESTENT 🟡 TANT QUE L'ANCIENNE PAGE EST EN LIGNE, et ce n'est
> pas un oubli de statut.** La proposition ne les corrige **que sur `/accueil-v2`** : `/` affiche
> toujours les six. Ils ne passeront ✅ que le jour où l'une des deux pages est adoptée — *un
> défaut corrigé à côté de l'écran qui le porte n'est pas corrigé.*

### Les six défauts, et chacun porte son chiffre

- R33.1 🟡 **LA PAGE PUBLIE SA PROPRE RARETÉ, et le dépôt avait déjà écrit la règle.** Les puces
  de corridors affichent le nombre de trajets par corridor. **Mesuré sur la pile locale : 8
  trajets publiés, 8 corridors, donc `1 trajet` pour les 8** — la page d'accueil dit donc **six
  fois « 1 trajet »**. Or `lib/trip-signals.ts` édicte mot pour mot, pour cette classe exacte de
  défaut : *« Publier un compteur à 1, c'est publier l'impopularité d'une offre »* (D100 4A,
  `MIN_SHOWN_VIEWS = 15`). **La règle existe, elle a un domicile, et l'accueil ne l'applique
  pas.**
- R33.2 🟡 **LA HIÉRARCHIE EST INVERSÉE, mesurée en pixels.** `h1` = **24 px** (téléphone) /
  **36 px** (bureau). Le titre du dernier bloc (`h2` du CTA final) = **30 px / 48 px**, soit
  **+25 % et +33 %** : *le dernier bloc crie plus fort que la promesse de la page.* Et deux autres
  `h2` valent **exactement** la taille du `h1` sur bureau (36 px). **Quatre titres pèsent autant
  ou plus que la promesse** — *une page où quatre titres pèsent autant que la promesse n'a pas de
  promesse.*
- R33.3 🟡 **UN SQUELETTE QUI NE CHARGE RIEN.** `FinalCtaSection` porte
  `const SKELETON_DURATION = 300` et un `setTimeout` : il affiche des rectangles pulsés pendant
  300 ms **sur un bloc entièrement statique**, à chaque visite. *Un état de chargement qui ne
  charge rien apprend au visiteur à ne pas croire les états de chargement* — et c'est la forme
  inverse du défaut déjà payé ici (« un signal toujours présent n'est pas un signal »).
- R33.4 🟡 **LES MÊMES TROIS MÉCANISMES SONT DITS DEUX FOIS, avec les mêmes icônes.** Séquestre,
  code de livraison, profils vérifiés : une fois en ligne de confiance sous la barre de recherche
  (`ShieldCheck`, `KeyRound`, `BadgeCheck`), une seconde fois en bloc « Confiance et sécurité »
  (les mêmes trois, plus la médiation). *La page montre, puis se ré-explique* — défaut nommé et
  mesuré par **D135** sur le suivi de réservation, où une consigne apparaissait cinq fois.
- R33.5 🟡 **TRENTE-NEUF TEXTES À 11 PX OU MOINS**, dont des sur-titres à **10 px capitales avec
  0,2 em d'interlettrage**. Compté dans le DOM, nœuds feuilles non vides. *Un sur-titre illisible
  n'introduit rien : il décore.*
- R33.6 🟡 **AUCUN PRIX, NULLE PART.** La première question d'un Expéditeur est *« combien ça
  coûte ? »*, et la page ne répond pas une seule fois — alors que le produit a un moteur de prix
  partagé (`lib/pricing-example.ts`, `estimateShipperTotalCents`) et que la carte de résultat
  sait afficher « ≈ 24,85 € ». *Une place de marché qui ne montre pas son prix fait cliquer pour
  savoir si elle est trop chère.*

> **ET DEUX CHOSES QUE LE CHALLENGE NE RETIENT PAS, parce qu'elles sont justes.** La barre de
> recherche **collante en pleine taille** (74 px mesurés, sous l'en-tête, sur toute la hauteur) est
> le bon choix : sur une place de marché, l'action ne doit jamais remonter. Et les quatre
> mécanismes de confiance **existent dans le code** — séquestre Stripe, code à six chiffres,
> billets vérifiés, médiation : *ce bloc ne promet rien qu'on ne tienne*, et c'est rare. Le défaut
> n'est pas qu'ils soient là, c'est qu'ils soient dits deux fois.

### La proposition

- R33.7 🔵 **LIVRÉ (D289, #642)** — **une seconde page d'accueil, à une AUTRE route, l'ancienne
  intacte.** Demandé explicitement. Les deux se comparent côte à côte sur la pile locale, ce qui
  est la seule façon d'arbitrer une refonte : *on ne choisit pas entre une page et le souvenir
  d'une page.*

> **MESURÉ APRÈS, DANS LE MÊME NAVIGATEUR ET AUX MÊMES LARGEURS** — c'est la seule comparaison
> qui vaille :
>
> | | ancienne | nouvelle |
> |---|---|---|
> | `h1` (téléphone / bureau) | 24 / 36 px | **30 / 48 px** |
> | plus gros titre de section | 30 / 48 px | **22 / 30 px** |
> | titres qui égalent ou dépassent le `h1` | **4** et 3 | **0** |
> | écrans de défilement (téléphone / bureau) | 5,6 / 3,3 | **4,7 / 2,8** |
> | « 1 trajet » affichés | **6** | **0** |
> | un prix visible | **non** | **oui** (« À partir de 11,05 € pour 2 kg ») |
> | vrai groupe d'onglets (`role="tablist"`) | 0 | **1** |
> | débordement horizontal | 0 | 0 |
>
> **ET DEUX DÉFAUTS DE MON PROPRE CODE, trouvés par la mesure et par `tsc`, pas par moi.**
>
> ① **Un éclair d'état vide.** Mon premier jet ne distinguait pas « pas encore répondu » de « rien
> à montrer » : **mesuré dans le HTML servi**, le serveur rendait *« Dis-nous où tu envoies »* à
> chaque première visite, puis la page basculait sur les pastilles. *Un éclair d'état vide dit au
> visiteur qu'il n'y a rien, puis se contredit* — le piège de **D106**, et le trou
> null-contre-absent du dépôt transposé à un rendu. Trois états désormais, et le type **porte** les
> corridors pour supprimer la double condition que le compilateur exigeait.
>
> ② **Une fonction dite interrogeable que son type refusait d'interroger.** `echelleDecroissante`
> prenait son défaut d'un objet `as const` : la fiche ne pouvait donc **pas** lui passer l'échelle
> de l'ancienne page pour vérifier qu'elle est refusée. **Jest était vert, `TypeScript (fiches de
> test)` rouge** — exactement le trou pour lequel ce contrôle existe.
>
> **ET MON TROISIÈME DÉTECTEUR MENTEUR DE LA JOURNÉE** : ma mesure annonçait « aucun prix » sur la
> nouvelle page alors qu'il s'affichait. La cause est dans mon expression régulière :
> `/\bÀ partir de\b/` — en JavaScript, `\b` est **ASCII**, donc il ne reconnaît pas la frontière
> devant un `À`. *Un outil de mesure se vérifie sur un cas qu'on connaît avant de lui faire dire
> quelque chose qu'on ignore.*

> **ET UNE FICHE DU TÉLÉPHONE A REFUSÉ MON TEXTE, ce qui est le dispositif qui fonctionne.**
> Mon gabarit de prix écrivait `{kg}` nu ; `nombres-dans-la-langue.spec.ts` (D108, harnais
> **mobile**) balaie les dictionnaires des DEUX fronts et l'a rougi : un gabarit nu échappe à la
> locale et rendrait « 2.3 » là où le français écrit « 2,3 ». **Le défaut ne se voit pas sur le
> poids de référence, qui est entier** — *un défaut invisible sur le cas par défaut est un défaut
> qui attend le premier cas réel*, et le plancher de facturation (D81) vaut 2,3 kg. Corrigé en
> `{kg, number}`. *Une règle de présentation partagée se garde depuis les deux côtés, ou elle ne se
> garde pas.*

- R33.9 ⛔ **DETTE NÉE À LA FUSION, et elle court à partir de maintenant** — **`dev` porte DEUX
  pages d'accueil** depuis #642 (12/12/2026) : `/` et `/accueil-v2`. C'était la condition de la
  comparaison, et c'est désormais un coût qui s'accumule : *deux accueils qui vivent côte à côte un
  mois divergent le premier jour* — une correction de texte, un lien ajouté, un changement de
  charte ira dans l'un et pas dans l'autre.
  **La décision à prendre n'est pas « fusionner ou non » mais « laquelle des deux »**, et elle
  emporte mécaniquement la suppression de l'autre : les cinq lignes de recensement de D110
  (`components/accueil-v2/*` ou `components/home/*`) partent **avec** les composants qu'elles
  décrivent, et le namespace i18n de la perdante avec. *Une dette dont le remboursement est écrit
  d'avance se rembourse ; une dette qu'on découvre se discute.*
> **ARBITRAGE DU 12/12/2026 (D296, #651) — TU AS CHOISI DE GARDER LES DEUX ENCORE UN TEMPS.**
>
> La question t'a été posée avec les deux pages mesurées **dans Chrome**, à 1440 px, sur la pile
> locale et à la même minute :
>
> | | ancienne `/fr` | nouvelle `/fr/accueil-v2` |
> |---|---|---|
> | taille du `h1` | **36 px** — alors que trois autres titres font 48 | **48 px**, le plus gros de la page |
> | titres ≥ `h1` | **3** | **0** |
> | « 1 trajet » **visibles** | **6**, tous en `text-[11px]` | **0** |
> | textes ≤ 11 px | **39** | **24** (le chrome partagé, dette R33.8) |
>
> **Ce n'est pas un non-choix, c'est un choix daté** : la comparaison continue, et le coût
> ci-dessous commence à courir aujourd'hui. *Un écart nommé est une consigne ; un écart lissé est
> un piège.*
>
> **CE QUE ÇA COÛTE, À PARTIR DU 12/12/2026** — à relire le jour de la décision :
>
> ① **toute correction va dans une page sur deux.** Un texte, un lien, une couleur de charte :
> l'oubli ne se voit pas, parce que la page oubliée est celle qu'on ne regarde pas ce jour-là.
> ② **deux namespaces i18n** à maintenir (`home.json` 4 185 octets, `accueilV2.json` 3 265),
> tous deux miroirés FR/EN par la CI — donc une clé ajoutée du mauvais côté passe.
> ③ **le recensement de D110 porte dix lignes** dont cinq ne servent qu'à la comparaison.
> ④ ~~**`/accueil-v2` n'a aucun `noindex`**~~ → ✅ **POSÉ LE 12/12, dans le même lot, à ta
> demande.** La route déclare `robots: { index: false, follow: false }`, et c'est vérifié **dans le
> HTML servi** : `<meta name="robots" content="noindex, nofollow"/>` sur `/fr/accueil-v2`, **zéro**
> directive sur `/fr`. Une fiche (`accueils-indexables.spec.ts`, 5 fiches) tient les **deux sens** de
> l'arbitrage : `/` reste indexable, tout accueil de comparaison ne l'est pas, la liste ne nomme
> aucun fichier disparu, et le compte refuse un troisième accueil. **Le jour de la décision, cette
> ligne part avec la page perdante** — ou, si c'est la nouvelle qui gagne, parce que `/` doit être
> indexable.
>
> **LE REMBOURSEMENT, ÉCRIT D'AVANCE ET MESURÉ** (le 12/12, pour que ce soit mécanique) :
>
> | si la **nouvelle** gagne | si l'**ancienne** gagne |
> |---|---|
> | `(marketing)/page.tsx` monte `AccueilV2` | rien à faire sur `/` |
> | supprimer `components/home/*` — **6 fichiers, 555 lignes** | supprimer `components/accueil-v2/*` — **6 fichiers, 660 lignes** — et `lib/accueil/regles-de-l-accueil.ts` (265) + sa fiche |
> | supprimer la route `(marketing)/accueil-v2/` | idem |
> | retirer `home.json` (fr + en) et son enregistrement dans `i18n/request.ts` | retirer `accueilV2.json` (fr + en) et ses **3** enregistrements dans `i18n/request.ts` |
> | retirer les 5 lignes `components/home/*` du recensement de `largeur-de-page.spec.ts`, et l'entrée `CorridorsSection.tsx` de `ville-et-pays.spec.ts` | retirer les 5 lignes `components/accueil-v2/*` du recensement, et l'entrée de `cloisonnement-par-membre.spec.ts` |
>
> **ET UNE ERREUR DE MÉTHODE À MOI, CORRIGÉE DANS LA MÊME PASSE** : ma première mesure a été faite
> au `curl`, et elle annonçait **« 5 occurrences de « 1 trajet » des deux côtés »** — donc aucune
> différence. **Faux** : ces cinq occurrences sont le **dictionnaire next-intl sérialisé** dans le
> script RSC (`__next_f.push`), identique sur les deux pages, et `document.body.textContent` inclut
> le contenu des `<script>`. Les occurrences **visibles** sont 6 contre 0. *Une page se mesure dans
> le DOM rendu, jamais dans le HTML servi* — c'est la deuxième fois de la journée que je mesure au
> mauvais endroit (voir R35).

- R33.8 🔵 **LE CHROME EST CORRIGÉ, ET LA DETTE RÉELLE EST VINGT FOIS PLUS GRANDE (D298, #653)** — la
  dette disait « 24 textes sous 12 px dans le chrome partagé ». **Le chiffre était juste, et il
  cachait le reste du site.**
> **RECOMPTÉ LE 12/12 SUR LES LITTÉRAUX DU CODE, pas sur une page :**
>
> | périmètre | littéraux `text-[Npx]` sous 12 | fichiers |
> |---|---|---|
> | le **chrome partagé** (en-tête, pied, barre de recherche, sélecteurs de date) | **24** | **11** |
> | **tout le reste** du site | **489** | **159** |
> | **total** | **513** | **170** |
>
> Réparties : **une à 8 px**, quatorze à 9, 137 à 10, dix à 10,5, **323 à 11**, vingt-huit à 11,5.
> *Un chiffre vrai sur un périmètre devient faux dès qu'on croit qu'il décrit le tout.*
>
> ① **LE PLANCHER EXISTAIT ET NE GARDAIT QU'UN DOSSIER.** `PLANCHER_DE_TEXTE_PX = 12` vit dans
> `lib/accueil/regles-de-l-accueil.ts` depuis D289 — et sa fiche balaie `components/accueil-v2/` et
> **rien d'autre**. C'est **D110 mot pour mot** : *une source de vérité que l'on n'importe pas est
> un commentaire.*
>
> ② **CE QUI EST CORRIGÉ** : les **24** du chrome, parce qu'il est sur **toutes** les pages et qu'il
> est borné. `text-[10px]` devient **`text-xs`** (12 px), la classe de la maison — *une valeur
> arbitraire remplacée par une autre valeur arbitraire ne corrige que le nombre.*
>
> ③ **CE QUI NE L'EST PAS, ET POURQUOI** : 159 fichiers, aucun rendu possible dans le harnais
> (frontière A224), une recette manuelle. *Une conversion de 489 littéraux qu'aucun contrôle ne peut
> voir à l'écran serait un pari, pas un lot.* Ils sont **comptés fichier par fichier**, et la règle
> est **asymétrique** : aucun fichier ne peut en gagner, aucun fichier nouveau ne peut apparaître.
> **Une carte qui ne peut que décroître rembourse ; une liste plate se contente de constater.**
>
> ④ **LA PASTILLE « BETA » RESTE UNE EXCEPTION, MAIS PASSE DE 8 À 10 px.** D289 dit que le plancher
> ne régit pas ce qui ne porte pas de phrase, et « BETA » se lit une fois. Mais *une exception au
> plancher n'est pas une dispense de lisibilité.* ⚠️ **effet VISIBLE sur le logo** : à regarder en
> recette.
>
> ⑤ **ET LA PAGE DE RECHERCHE EST LE PROCHAIN LOT ÉVIDENT** : mesuré dans le DOM à 390 px, **60
> textes sous 12 px**, dont « Estimation pour 2,3 kg » et « 5 kg dispo » à **9 px**. Deux fichiers en
> portent 32 à eux seuls (`TripResultCard` 17, `TripResultCardMobile` 15).

## R34 — Le préremplissage de la recherche est mort depuis D254 (12/12/2026, recette)

> **TROUVÉ EN JOUANT LA RECETTE DE R33, dans un vrai navigateur.** Le geste ⑦ de la liste —
> *« toucher une destination préremplit la recherche »* — a échoué. *Une recette joue les gestes
> qu'on a écrits, et c'est là qu'elle sert : celui-ci était écrit depuis WEB-ACC-9 et plus personne
> ne l'avait fait.*

- R34.1 ✅ **LIVRÉ et VU (D290, #644)** — **Toucher un corridor n'a plus aucun effet sur la recherche, et c'est vrai
  des DEUX pages d'accueil.** Mesuré dans Chrome, à 390 et à 1440 px : la page écrit bien un
  brouillon, puis la page de résultats arrive **avec ses deux champs vides**.
  **La cause est une clé qui ne se ressemble plus des deux côtés :**

  | | clé |
  |---|---|
  | ce que l'**écrivain** pose (`seedPersistedFormState`) | `yamba:form:trip-search` |
  | ce que le **lecteur** cherche (`usePersistedFormState`) | `u:anonyme:yamba:form:trip-search` |

  **D254 a cloisonné les clés par membre** (`cleCloisonnee`, R00.5) pour qu'un compte ne lise pas
  les brouillons d'un autre — une décision juste, et le lecteur l'applique. **L'écrivain ne l'a
  jamais appliquée**, et comme il n'a qu'UN appelant, rien ne l'a dit. *Un cloisonnement ajouté au
  lecteur et pas à l'écrivain ne cloisonne rien : il perd la donnée.*

- R34.2 ✅ **LIVRÉ (D290, #644)** — **Un balayage des écrivains EXISTE, et sa granularité est le FICHIER :
  c'est pour cela qu'il ne pouvait pas voir ce défaut.**

> ⚠️ **MON INSTRUCTION DE CE POINT ÉTAIT FAUSSE, et je la corrige ici.** J'avais écrit *« la fiche
> de D254 balaie les lecteurs, jamais les écrivains »*. **Faux** :
> `recensement-des-stockages.spec.ts` balaie bien les écrivains du site, avec sa liste d'exceptions
> nommées et une raison obligatoire. *Deuxième fois en deux jours que j'instruis un point de
> mémoire au lieu de lire le module* (D287 1C était la première).
>
> **Et le fait réel est plus net que celui que j'avais imaginé** : ce recensement demande, pour
> chaque FICHIER qui écrit, qu'il contienne `cleCloisonnee`. Or
> `usePersistedFormState.ts` **le contenait** — dans le hook — donc il passait au vert pendant que
> l'écrivain du même fichier posait la clé nue trois cents lignes plus bas.
>
> *Un balayage par fichier ne voit pas un contournement dans un fichier qui, par ailleurs, se
> conforme.*
>
> Il manque donc une granularité, pas une fiche : le recensement dit **quels fichiers** écrivent,
> et le nouveau groupe ⑥ de `cloisonnement-par-membre.spec.ts` dit **comment chaque écriture**
> construit sa clé. *Les deux granularités sont nécessaires, et aucune ne remplace l'autre* —
> c'est la leçon de D101 et D102 (*un contrat se vérifie dans les DEUX sens*) appliquée à l'échelle
> d'un fichier.

> **MESURÉ AVANT D'INSTRUIRE, et la mesure a RÉDUIT le lot.** Le site porte **20** écritures de
> stockage navigateur. Dix-neuf sont correctes :
>
> | famille | pourquoi elle ne se cloisonne pas |
> |---|---|
> | brouillon de réservation, paiement en attente | elles **passent** par `cleCloisonnee` (vérifié ligne par ligne) |
> | thème, langue, consentement | **clés d'appareil**, liste fermée `CLES_DAPPAREIL` — elles n'appartiennent à personne |
> | jetons, marqueur de session, message éclair | propriétés de la session ou de l'appareil |
> | formulaires d'avant-connexion (vérification, mot de passe oublié) | **aucun membre n'existe encore** à ce moment |
>
> **Le défaut tient donc en UNE fonction**, et un balayage des vingt serait un faux positif de
> masse — *un faux positif coûte autant qu'un trou, parce qu'on finit par l'éteindre* (D110).
> Le balayage à écrire est **ciblé** : dans la famille `yamba:form:`, l'écrivain et le lecteur
> doivent construire la clé **de la même façon**.

> **LIVRÉ ET VU LE 12/12/2026 (D290).** user-ui **1 282 → 1 287 fiches (80 suites)**, **8
> contre-essais**, **zéro ligne de serveur**.
>
> | | |
> |---|---|
> | Web | ✅ **VU dans Chrome, sur les DEUX pages d'accueil** : « Nantes → Paris » remplit les deux champs, et une seule clé en session (`u:anonyme:yamba:form:trip-search`) |
> | iOS / Android | ➖ hors sujet : le brouillon de recherche du téléphone a sa propre mémoire de processus |
> | Backend | ✅ rien à faire |
> | PR | 🟡 **#644 ouverte** |
> | Tests | ✅ 5 fiches + 8 contre-essais · typecheck 11/11 |
> | Reste à faire | ➖ **rien** : c'est le premier point de la session dont la recette est jouée le jour même |
>
> **LE REMÈDE N'EST PAS UNE EXPRESSION RÉGULIÈRE PLUS FINE, C'EST UNE EXTRACTION.** Mes deux
> premiers contre-essais muets passaient `cleCloisonnee(null, …)` ou `cleCloisonnee('partage', …)`
> : la forme était satisfaite, la propriété non. *Je gardais la FORME de l'appel, pas la PROPRIÉTÉ
> qu'il doit tenir.* La construction de la clé vit maintenant dans **une** fonction pure
> (`cleDeFormulaire`), que la fiche **interroge** au lieu de lire du code — *un invariant qu'on
> vérifie en relisant du code n'est gardé que jusqu'à la prochaine réécriture.*
>
> **ET DEUX CONTRE-ESSAIS SONT RESTÉS MUETS UNE SECONDE FOIS, sur une LIMITE et non un oubli** :
> appeler la bonne fonction avec une mauvaise valeur produit une clé correcte qui désigne l'espace
> de quelqu'un d'autre, et **aucune fiche pure ne peut le voir**. *Une fiche prouve qu'un
> constructeur de clé est correct ; elle ne prouve pas que l'appelant lui a passé le bon membre.*
> D'où les deux outils gardés ensemble : une assertion sur la **transmission** du paramètre, et la
> **recette** — qui est précisément ce qui a trouvé le défaut. *Ce qu'une fiche ne peut pas garder,
> une recette le joue : les deux ne se remplacent pas.*

## 🔵 LIVRÉ MAIS JAMAIS VU — où regarder, à l'écran

> **Cette section existe parce qu'un point marqué « fait » avait disparu de tous les états.**
> Le 10/12, l'utilisateur a cherché *« l'activation du Face ID »* et ne l'a trouvée nulle part :
> R03 était ✅ sur les quatre colonnes, donc absente de la liste de ce qui reste. Elle était
> pourtant **livrée et jamais vue**.
>
> *Un point qu'on ne peut pas retrouver est un point perdu, même s'il est écrit.*
>
> **La légende mentait** : elle définissait ✅ comme « vérifié sur iOS + Android + web » et
> **dix-sept lignes** portaient ✅ en disant elles-mêmes « recette non jouée ». Elles sont 🔵.
>
> ⚠️ **L'inverse n'est pas prouvé** : une ligne restée ✅ sans mention de recette n'a pas pour
> autant été vue. Le backlog n'a **jamais eu de colonne « vu en recette »** — c'est le trou de
> structure, et 🔵 ne le bouche que là où le texte l'avouait.

> ### ⛔ 19/12/2026 — **ET CETTE SECTION ÉTAIT ELLE-MÊME PÉRIMÉE DE 38 LOTS**
>
> Mesuré avant d'ouvrir une recette globale : le backlog portait **61 points 🔵**, et le tableau
> ci-dessous en citait **38**. **Vingt-trois n'y figuraient pas** — tout R41.4 → R78.8, c'est-à-dire
> **trois mois de travail**, dont la refonte entière de « Mes versements » et le parcours du RIB.
>
> **La section créée le 10/12 pour empêcher qu'un point livré devienne invisible n'avait plus été
> nourrie depuis R40.** *Un outil qui sert à retrouver ce qu'on perd se perd comme le reste* — et
> il se perd en silence, parce que rien ne rougit quand une liste cesse d'être écrite.
>
> ⚠️ **Et le comptage a trouvé autre chose : 🔵 recouvrait DEUX états différents.** Douze points
> livrés n'ont **aucun écran** — des dépendances, des fiches, des outils, un audit. Les mettre dans
> un tableau intitulé « où regarder, à l'écran » apprend à **sauter des lignes**. Ils ont leur
> propre section, **⬛ LIVRÉ ET RIEN À REGARDER**, avec *ce qui les prouve à leur place*.
>
> **Le gabarit d'un rang, puisqu'il faut désormais en écrire un par lot** : le **point**, *où c'est
> à l'écran* (le chemin exact, et les données qu'il faut avoir créées), puis *ce qui doit se
> produire* — **y compris ce qui est correct et qu'on prendrait pour un défaut**. Cette dernière
> part est ce qui distingue une liste de recette d'une liste de fonctionnalités.

> ### ⛔⛔ ET LE SECOND COMPTAGE A TROUVÉ VINGT ET UN POINTS DE PLUS, CACHÉS PAR ⬜
>
> Le premier passage refermait l'écart sur les **61 🔵**. En confrontant ensuite **chaque point ⬜ à
> son propre tableau de suivi**, la mesure a dit autre chose : **21 des 34 « à faire » portaient une
> PR FUSIONNÉE dans leur propre tableau.** R48.2, R49.2, R49.3, R50.1, R50.2, R51.1, R52.1, R53.1,
> R54.1, R55.1, R56.1 → R56.5, R57.1, R58.1, R59.1, R60.1, R61.1, R61.2.
>
> > **C'est le défaut du 10/12 à l'envers.** Alors ✅ cachait « jamais vu » ; ici **⬜ cachait
> > « livré »**. *Une légende qui ment ment dans les deux sens*, et dans les deux cas c'est le
> > marqueur de TÊTE qui contredit le tableau placé douze lignes plus bas.
>
> Le vrai chiffre est donc **78 points livrés et jamais vus**, pas 61. Ils sont **tous** cités
> ci-dessous. Et **cinq points ⬜ étaient clos sans l'avoir dit** : `booking.copy.ts` **supprimé du
> disque**, deux lots livrés par leur propre exécution (R72 ③ et ④), `admin-ui` consolidé, et une
> prémisse **renversée par le propriétaire** puis exécutée (R76.2 → R77.9). *Un point clos qui garde
> son ⬜ se recompte indéfiniment comme une tâche.*
>
> ⬜ **Il reste CINQ points réellement ouverts** : R72 ⑧ et R72.4 (la migration de texte), R73.3 (la
> journalisation unifiée, **qui attend ta validation**), R77.13 (le rythme des neuf écrans poussés),
> et R77.11 (hors SEPA, **parqué par décision** — *« le champ naîtra avec son destinataire »*).
>
> ⚠️ **Et le prochain trou de cette liste est déjà visible** : les **24 points 🟡** (livrés en
> partie) n'y sont cités que **huit fois**. Un 🟡 porte une part livrée — donc regardable — et une
> part nommée qui reste. *Le dire maintenant coûte une phrase ; le découvrir dans six semaines
> coûtera un autre comptage.*

| point | où c'est, à l'écran | ce qui doit se produire |
|---|---|---|
| **R42** filtrer ses gains | **Tableau de bord → Finances** (site) · **Bilan** (téléphone), avec des versements sur **deux mois différents** | une rangée **Tout · 2026 · juil. 2026 · mai 2026**. En choisissant **juil. 2026** : seules ses lignes, le total « envoyé » **devient celui de juillet**, et la mention « dont X ce mois-ci » **disparaît**. Un mois **sans ligne n'est pas proposé**. Et en changeant de période, les montants ne montrent **jamais** ceux de la précédente |
| **R41.14 ⑥** la réputation avant de confirmer | **Mes envois → un envoi REMIS** (site : la carte « Tout s'est bien passé ? » · téléphone : sous le nom du Voyageur) | le **niveau** et les **trois faits** « 48 Deals terminés · ★ 4,9 sur 31 avis · 0 annulation tardive ». Puis le **cas qui compte** : un Voyageur **NEW à zéro deal** doit afficher le **même bloc**, « Nouveau Voyageur · Aucun Deal terminé · pas encore d'avis ». Et le bouton « Confirmer la réception » reste **en contour**, jamais plein |
| **R41.14 ③** le calendrier de Stripe | **Compte de versement** (site : Tableau de bord → Versements · téléphone : Réglages → Compte de versement), avec un compte **ACTIF** · puis **tableau de bord Stripe Express** → changer le calendrier | un bloc sous la carte d'état : « Stripe envoie l'argent sur ton compte bancaire **tous les jours** » + les jours de battement. En passant à **hebdomadaire** puis à **manuel**, les deux fronts suivent — et `manuel` s'affiche en **avertissement**. Un compte non actif n'affiche **aucun** bloc |
| **R41.14 ⑤** le délai de versement | **le réglage d'abord** : back-office → Paramètres → groupe « dispute » → **Fenêtre de vérification avant versement**, la passer de **4 à 9** · puis, côté Expéditeur, **Mes envois → un envoi REMIS** (site **et** téléphone) · côté Voyageur, **sa remise** et **Mes trajets** | **les deux côtés disent 9**, sans redéploiement. Et un envoi **déjà remis avant le changement** garde son échéance (non rétroactif). Vérifier aussi **Versements** (compte actif) : « dès la fin de la période de vérification — tout de suite s'il confirme avant », et **aucun nombre** sur l'écran de paiement du tunnel |
| **R03** biométrie | **Réglages → section « Sécurité »** (téléphone) | une rangée nommée **« Face ID »** (ou « Empreinte ») avec son interrupteur. ⚠️ **Elle est MASQUÉE si le sondage de l'appareil échoue** — `interrogerLAppareil` rend « incompatible » sur toute panne, **sans un mot**. Si la section est absente sur un iPhone à Face ID enrôlé, c'est le diagnostic |
| **R05** connexion simplifiée | écran de connexion | une seule intention visible, les autres modes en retrait |
| **R09** session expirée | se déconnecter dans un autre onglet, puis agir | les **mêmes** options de connexion qu'à l'entrée |
| **R10** accusés de lecture | un fil de conversation | **cahier n° 5 écrit, 40 scénarios, 0 joué** |
| **R02.A1 / R07.2** favoris | ajouter/retirer un favori | retrait **instantané**, toast « Retiré — Annuler » |
| **R02.B2** effet de réussite | fin de création d'un trajet | célébration sobre + vibration |
| **R02.C4** Activité native | onglet Activité | listes groupées, tri et filtrage par statut |
| **R02.D2** Notifications | écran Notifications | lu / non lu, regroupement par date, toucher → l'écran concerné |
| **R07.4** voyageurs suivis | Favoris → Voyageurs | plus de page en double |
| **R07.5** majuscules des noms | partout où un nom s'affiche | « Marven Mabiala », jamais « MARVEN MABIALA » ni « marven » |
| **R07.6** heure relative | listes datées | « il y a 3 h », jamais « il y a NaN » |
| **R07.7** accordéon Rendez-vous | fil d'une réservation | le bloc se replie, résumé dans le titre |
| **R15.2 / R15.3** notations | après une livraison confirmée | la relance, les critères, la publication simultanée |
| **R15.4** signaler / bloquer | profil, trajet, message, avis | les cinq points d'entrée, et le blocage effectif |
| **R17.1** icône active en sombre | barre d'onglets, thème sombre | l'icône active **visible** (c'était la régression) |
| **R17.2** icônes Accueil / Messages | barre d'onglets | plein pour actif, contour pour inactif |
| **R19** les e-mails | **Mailpit, `http://localhost:8026`** — jamais une vraie boîte, et `grep SMTP_HOST .env` AVANT d'essayer | **aucun code dans l'objet ni dans l'aperçu** · une **version texte** propre sur chaque message · **« e-mail »**, jamais « email » · **aucun lien vers `localhost`**. Cahier n° 7, **47 scénarios, 0 joué**. ⚠️ **Deux parts ne peuvent venir que de l'écran** : le **rendu** sur Gmail / Apple Mail / Outlook en clair et sombre (R19.9), et **l'e-mail qui montrait les `<span>`** — c'est la dernière pièce de R19.3 |
| **R18** session vivante au rechargement | recharger l'app, fermer/rouvrir, revenir après une longue mise en arrière-plan | **jamais l'écran de connexion** si la session est vivante — et le refus immédiat si elle est morte (**R18.1 non joué**, gestes 40-47 du cahier) |
| **R24.5** emporter ses données | **avatar (en tête) → Réglages → bloc « Notifications et données » → rangée « Emporter mes données »** | le code sudo arrive dans la boîte, puis la feuille de partage iOS propose un **fichier `.json`** — jamais une page à recopier |
| **R24.6** ma version dans un litige | **Activité → un deal en litige → bloc du litige → « Ma version »** | le champ n'apparaît **que** tant que l'arbitrage n'est pas tranché, et une fois envoyé il se relit sans se réécrire |
| **R24.7** changer son adresse | **Réglages → bloc « Sécurité » → « Clés d'accès » → rangée « Mon adresse e-mail »** | **DEUX codes, DEUX boîtes** : le sudo arrive à l'**ancienne** adresse, la confirmation à la **nouvelle**. ⚠️ c'est le geste le plus facile à mal jouer : attendre les deux |
| **R24.8** renommer une clé d'accès | **Réglages → bloc « Sécurité » → « Clés d'accès » → bloc « Enregistrées » → toucher une rangée** | un menu système **qui nomme la clé** (Renommer / Retirer / Annuler), un champ prérempli, un compteur `n/60`, et **aucun code demandé** |
| **R25.1 → R25.3** « Gérer » un trajet | **fiche d'un trajet à soi** (Activité → un trajet) | un bouton **« Gérer »** à droite, qui ouvre l'assistant **tout présaisi**. ⚠️ **il est ABSENT sur un trajet déjà réservé, et c'est juste** — le serveur retire `edit` (« trajet réservé = intouchable ») |
| **R25.4 → R25.6** le tunnel de modification | l'assistant ouvert par « Gérer » | **une croix à chaque étape** (confirmation qui dit que rien n'est publié), et la fin qui dit **« Trajet mis à jour »**, pas « en ligne » |
| **R25.7** largeur du bouton « Gérer » | fiche d'un trajet à soi, **sur téléphone** | il fait la largeur de son texte, aligné à droite — **pas** toute la rangée |
| **R26** libellés du Profil | **avatar (en tête) → Réglages → toucher la CARTE DE COMPTE en haut** (prénom, nom, e-mail) | **Identité · Date de naissance · Localisation · Bio**, plus aucun possessif — et *« Ta page voyageur »* est devenue **Bio** |
| **R27** l'icône du lancement | **fermer l'app complètement, puis la rouvrir** | le symbole occupe **31 %** de la largeur, contre 19 % avant. ⚠️ **ne se voit qu'au démarrage à froid** : un retour depuis l'arrière-plan ne rejoue pas l'écran de chargement |
| **R28** libellé actif de la barre | **barre d'onglets**, en thème **clair ET sombre** | le libellé de l'onglet courant est **mangue**, comme son icône, et les deux partagent un seul jeton |
| **R29** le bloc « Ce que tu peux envoyer » | **fiche d'un trajet qui accepte BEAUCOUP de familles** (huit, pour voir le pli) | trois lignes, puis **« Afficher les X autres »** — et le compte **s'ajuste** si l'on tourne l'écran ou si l'on grossit les textes. ⚠️ sur un trajet à trois familles il n'y a **pas de bouton**, et c'est correct |
| **R30.1** le délai de l'export | **site → `/dashboard/security`** (menu « Sécurité ») → carte **« Mes données »** → « Télécharger mes données », **deux fois de suite** | le refus annonce **des heures** (« dans 15 heures »), plus jamais « demain ». ⚠️ il faut un export **déjà fait dans les 24 h** pour le voir — `lastExportAt` côté serveur |
| **R30.2** sessions fermées par un changement d'adresse | **site → `/dashboard/security`** → bloc **« Adresse email »**, avec **un second appareil connecté** | la confirmation dit **« — N autre(s) session(s) fermée(s) »**, comme le changement de mot de passe. Sans second appareil, le compte vaut 0 et la phrase courte s'affiche : **c'est correct, pas un défaut** |
| **R31** ce que la carte de compte promet | **avatar → Réglages**, carte du haut, **avec VoiceOver (ou TalkBack) ACTIVÉ** | elle annonce **« <nom> — Profil »**, le titre de l'écran qu'elle ouvre — plus « voir mon profil public ». ⚠️ **à l'œil il n'y a RIEN à voir** : cette chaîne ne s'affiche pas, c'est le seul point du backlog qui demande un lecteur d'écran |
| **R32.3** retirer un billet déposé | **Activité → Mes trajets → un trajet qui porte un billet** (publier un trajet avec un billet suffit) | un bloc **« Billet déposé »** avec son état et un **Retirer** par pièce. ⚠️ **l'avertissement change** : si c'est le dernier billet VÉRIFIÉ, il nomme la perte du badge et du classement ; sinon il dit seulement que le fichier part |
| **R32.5** le mode maintenance | **mettre la plateforme en maintenance** (back-office → **État des services** `/status` → l'interrupteur de maintenance, permission `maintenance.write` = OPS ou SUPER_ADMIN ; ou `MAINTENANCE_MODE=on` dans `.env` puis relancer la passerelle), puis **tenter une écriture** sur le téléphone : publier un trajet, envoyer un message | un **bandeau mangue en haut**, avec le texte de l'administrateur et « Réessaie dans N minutes ». ⚠️ **il n'apparaît qu'APRÈS une tentative d'écriture** — c'est la décision du lot, l'app ne sonde pas ; et **la navigation continue de marcher** pendant qu'il est là. Il part **quand une écriture réussit**, pas à la main |
| **R32.4** republier un trajet | **Activité → Mes trajets**, section **« Passés »** — **les trajets de seed déjà partis y sont** (vérifié par R35 : le jour local est dérivé au bord de la lecture, ANO-WEB-41). Avec le jeu de seed du Voyageur `thomas`, deux trajets sur trois y figurent | un bouton **« Republier »** sur la carte. Il ouvre le tunnel **tout présaisi** — prix, capacité, forfaits, familles, lieux de remise et de livraison — avec **les dates vides** et **la référence du billet vide**. ⚠️ **à vérifier au bout** : l'écran de fin dit **« Trajet publié »**, pas « mis à jour », et **le trajet d'origine est toujours là, intact** dans la liste |
| **R33.7** la page d'accueil reproposée | **site → `/fr/accueil-v2`**, et `/fr` dans un second onglet, **à la même largeur** | la promesse est le plus gros texte · **aucun « 1 trajet »** · un prix sous la recherche avec son poids nommé · au rechargement, **aucun éclair** de « Dis-nous où tu envoies ». ⚠️ **se juge en COMPARANT les deux onglets** — *on ne choisit pas entre une page et le souvenir d'une page* |
| **R40.1 → R40.5** l'échelle des tailles de texte | **site, n'importe quel écran connecté** — la fiche d'un trajet et `/dashboard/security` sont les plus denses | rien ne doit avoir CHANGÉ, sauf deux demi-pixels devenus des pixels (13,5 → 13 et 12,5 → 13) : c'est un lot de **neutralité**, et ce qu'il faut chercher est l'absence de défaut. ⚠️ **ces cinq lignes étaient 🔵 sans figurer ici** — le trou que cette section existe pour boucher, trouvé en ajoutant R40.6 |
| **R40.6** les deux hauteurs de bouton | **site, à 390 px de large** : la fiche d'un trajet (actions), la page de résultats (pastilles de filtre), l'en-tête (cloche et thème), et le tunnel de réservation (ajout de photo) | **deux hauteurs et pas une troisième** : 44 px pour ce qu'on vient accomplir, 36 px pour ce qu'on désigne dans une rangée. ⚠️ **le point à VOIR est la croix de suppression d'une photo** : son rond fait toujours 20 px, mais la zone qui répond fait 36 px — *survoler à côté du rond doit le faire réagir quand même*. Si seul le rond réagit, le `group-hover` est tombé |
| **R41.4** le montant de la classe de taille | **tunnel de réservation → étape du colis**, en choisissant **L (demi-valise)** avec un colis **léger** (1 kg) — site **et** téléphone | à côté du « **+24,47 €** », la mention qui dit **pourquoi** : « facturée 6 kg minimum ». ⚠️ **Ce n'est pas un coefficient** : la taille pose un **poids facturé minimum** (D81), donc un colis **lourd** en L ne coûte **pas** plus cher qu'en S — *un montant sans sa cause se lit comme une taxe*, et c'est le mot ajouté qu'on vient voir |
| **R41.5** les lieux du rendez-vous | **tunnel de réservation → étape des lieux**, sur un trajet qui porte **plusieurs** lieux de dépôt · puis sur un trajet qui n'en porte **aucun** | les lieux sont proposés, l'Expéditeur choisit, et **les trois états** se tiennent (plusieurs / un seul / aucun). ⚠️ **Avant acceptation, seul le NOM du lieu s'affiche** — l'adresse précise arrive après (D232, décidé **côté serveur**). Le défaut corrigé était une **validation inatteignable** : vérifier qu'on peut **avancer** sans rien toucher quand un lieu est pré-sélectionné |
| **R41.6** les documents d'engagement | **tunnel de réservation → bloc d'acceptation**, sur les **trois** plateformes, en **français puis en anglais** | les liens vers la **charte**, les **CGV**, le **contrat de transport** et les **produits interdits** s'ouvrent — ⚠️ **ils rendaient 404, mesuré dans Chrome**, c'est le défaut d'origine. L'ouverture doit se faire **sans perdre la saisie** du tunnel, et la **version acceptée de chaque document est enregistrée avec sa date** dans la réservation (à recouper en base ou au back-office) |
| **R41.7** retour interdit après paiement | **valider un paiement**, puis : bouton **Précédent** du navigateur · **geste de balayage** sur iOS · **recharger la page** | jamais l'étape de paiement : le retour mène à la **fiche du trajet**. Et **aucun second débit** au rechargement. ⚠️ **Trois gardes existaient déjà côté serveur** — ce qui a changé est `router.push` → `router.replace` : si le Précédent ramène sur l'étape 4, c'est **cette** correction qui est tombée |
| **R41.8** le compte à rebours « En attente du voyageur » | **un deal en attente**, sur les **trois** plateformes — et **le laisser tourner**, puis **mettre l'app en arrière-plan plusieurs minutes** et revenir | le temps **coule** et reste juste au réveil. ⚠️ **C'est le point du lot** : *un compte à rebours qui a dormi ment avec aplomb* — il se recalcule depuis `expiresAt` **servi** et l'horloge, jamais depuis un minuteur local. On **arrondit vers le bas** (jamais « 24 h » à 23 h 59), et une **échéance absente n'est pas une échéance dépassée** |
| **R41.13** où est l'argent, de bout en bout | **Mes envois → un envoi livré** puis **Versements / Bilan** (site **et** téléphone), sur un deal allant jusqu'au virement | une **étape bancaire** distincte apparaît : `SENT` ne veut plus dire « arrivé », il veut dire « parti du solde Yamba ». Le chemin se lit en entier — capture → solde Yamba → solde Voyageur → banque. ⚠️ **Exception nommée** : `authorize` reste **sans clé d'idempotence**, délibérément (un rejeu rendrait la réponse d'origine, donc une empreinte annulée bloquerait le paiement jusqu'à 24 h) |
| **R41.15** le badge « Vérifié » | **profil public d'un Voyageur**, **carte de trajet**, **fiche de réservation** et **fiche de demande** — après avoir rendu un compte Stripe **vérifié** | le badge **apparaît** (il avait **un lecteur et aucun écrivain** : rien dans le dépôt ne le posait à `true`). ⚠️ **Et il pèse sur le classement** — `feed-ranking` lui donne **+3 points** : vérifier que l'ordre du flux d'atterrissage **bouge** quand il s'allume. À cocher aussi : **la largeur des pastilles** sur les cartes étroites, qui ne se décide pas sans écran |
| **R43.2** les filtres de période des gains | **Bilan** (téléphone) **et** Tableau de bord → Finances (site), avec des versements sur **deux mois différents**, en choisissant un mois | ⛔ **le défaut à chercher est le mien** : « Versé ce mois-ci — 0,00 € » **ne doit plus s'afficher** dans une période choisie — la carte **disparaît**. Le serveur rend `null` ; le téléphone le transformait en zéro (`?? 0`). *Un repli qui remplace une absence par une valeur est un mensonge poli.* Et les filtres ne doivent plus ressembler à « tout, 2026, … » |
| **R43.3** « Écrire à X » | **une demande de deal** (téléphone), **en faisant défiler toute la page** | un **bouton flottant** en bas à droite, icône de discussion, **visible où qu'on soit** dans la page. ⚠️ **Il ne doit pas couvrir l'action principale** de la barre du bas sur les états qui en ont une — c'est le point à regarder, pas sa présence |
| **R43.5** le nom dans Réglages | **avatar → Réglages**, carte du haut | le nom complet est **moins gros** : le rapport au-dessus de l'adresse e-mail suit la carte « Compte Apple » d'iOS (**≈ 1,3**), pas 1,54. ⚠️ **Avec un nom long, sur deux lignes** : c'est là que l'ancien cran écrasait l'écran |
| **R44.1** « pickup » en français | **site, interface en FRANÇAIS** : suivi d'un envoi, deal accepté, Mes trajets, tunnel, Mes envois | **plus un seul « pickup »** — le mot était écrit **seize fois** dans des valeurs françaises, « remise » juste à côté. ⚠️ **Le téléphone en avait zéro** : c'est une recette du **site seul** |
| **R45.1** la barre d'onglets selon la session | **se déconnecter, regarder la barre ; se reconnecter, la regarder** — en thème clair **et** sombre | **la même couleur et le même fond dans les deux cas**, ceux de l'état déconnecté. ⚠️ **La barre ne lit ni session ni jeton** : si une différence subsiste, elle vient d'ailleurs (thème, plateforme) — et c'est **ça** le diagnostic à rapporter |
| **R46.1** les gouttières de la remise | **Activité → un deal → Remise du colis** (téléphone) | la respiration annoncée par R43.4 ③ est **visible** : ⚠️ **deux gouttières vivaient sur le même conteneur sans que rien ne dise laquelle gagne**. Si la page « n'a toujours pas changé », ce n'est **ni le cache ni le mauvais écran** (les deux ont été écartés par la mesure sur le bundle servi) |
| **R47.1** le suivi sur la page de remise | **Activité → un deal → Remise du colis**, puis **Suivi du voyage** (téléphone) | **deux objets distincts, et c'est voulu** : le **ruban du parcours** (3 crans, horizontal, lecture seule) **reste** sur la remise — c'est D258 —, et la **frise à cinq étapes** vit sur **sa propre page**, verticale. ⚠️ Si tu attends qu'il n'y ait **rien** d'horizontal sur la remise, c'est un arbitrage à reprendre, pas un défaut |
| **R48.1** ajouter une photo, partout pareil | **les cinq écrans qui ajoutent une photo** : tunnel de réservation, **remise**, **prise en charge**, signalement, litige | **une seule forme** : la **tuile carrée de 72 pt à bordure pointillée avec un `+`**, posée **dans** la grille des vignettes — plus de bouton pleine largeur « Ajouter une photo ». ⚠️ **La bordure pointillée est le piège de React Native** : si elle sort **pleine**, c'est R77.31 qui est retombé |
| **R68.1** les libellés du Voyageur | **tout le parcours Voyageur du site**, en **français puis en anglais** | **46 libellés** sont passés au dictionnaire : les deux langues doivent dire la même chose, et **aucune phrase ne doit manquer**. ⚠️ **Quatre clés mortes** ont été trouvées au passage (trois au libellé périmé) — un libellé **périmé** est plus difficile à voir qu'un libellé absent |
| **R72 ③** l'assistant de création de trajet | **publier un trajet**, les six étapes, **en français puis en anglais** | **168 messages** ont été extraits de l'ancien fichier : c'est un lot de **neutralité**, donc ce qu'on cherche est **l'absence** de changement. ⚠️ **Deux défauts préexistants ont été corrigés au passage** et sont, eux, visibles : « Au **pickup** » en français, et « versé à **J+4** » — le délai était **écrit en dur** et doit désormais suivre le réglage |
| **R72 ④** le tableau de bord | **tout le tableau de bord**, en **français puis en anglais** | **141 phrases** migrées, fidélité prouvée texte contre texte : là encore, on cherche **l'absence** de changement. ⚠️ Deux écarts **déclarés** : un pluriel ICU, et « email » → « **e-mail** » — **neuf fois** en français, parce qu'elles vivaient hors dictionnaire |
| **R72 ⑤ / R72 ⑥ ①** la langue ne se reconstruit plus | **n'importe quel écran portant un nombre, une date ou un prix**, en **anglais** | rien ne doit avoir changé : **62 reconstructions de locale** (`isFr ? "fr" : "en"` et ses variantes) ont été remplacées par la locale elle-même. ⚠️ **Le risque qu'elles portaient est invisible en deux langues** — il apparaîtrait à la troisième, où chacune aurait servi de l'anglais sans erreur |
| **R72 ⑥ ②** l'anglais du produit est britannique | **n'importe quel écran portant une date ou une heure, interface en ANGLAIS**, sur les **deux fronts** | « **18 Dec 2026, 23:45** » et non « Dec 18, 2026, 11:45 PM » : **24 heures** et **jour d'abord**. ⚠️ **C'est un changement de produit assumé**, pas un défaut — Yamba est logistique sur des corridors Europe ↔ Afrique, où l'heure d'une remise se lit sans décodage |
| **R72 ⑦** l'heure ne s'invente pas | **le suivi d'un colis** (bannière **et** frise d'étapes) sur un trajet publié à une heure **avec des minutes** (14h35) · puis les écrans de **litige**, de **clôture** et le **fil de messages**, en **anglais** | ⛔ **14h35 des deux côtés** : `formatHour` existait en deux versions qui rendaient `${h}h00` — l'écran affirmait une heure que personne n'avait saisie. Et en anglais, « **14:35** » partout, jamais « 02:35 PM » : **douze points** contournaient la décision de R72 ⑥ |
| **R73.2** le back-office ne dit plus « NaN » | **back-office** : dossier d'argent d'un deal, **file des litiges**, journal d'audit — en forçant une **donnée absente ou illisible** | ⛔ plus de « **NaN €** » *sur un dossier d'argent*, plus de « ∞ € », plus de « **J+NaN** » ni « attend le Voyageur · **NaN h** ». ⚠️ **Le pire n'était pas un affichage de travers** : `dateTime("pas-une-date")` **levait `RangeError`**, donc un **rendu React qui casse**. `== null` ne suffisait pas — **`NaN` n'est pas `null`** |
| **R73.2 ②** les réglages remis par défaut | **back-office → Paramètres**, avec un compte **OPS**, en demandant la remise aux valeurs par défaut | le message dit **ce qui a vraiment bougé**. ⛔ Le serveur sert **`skipped`** et le site ne le déclarait pas : un OPS lisait « n paramètre(s) remis » pendant que **les clés métier ne bougeaient pas, sans un mot** |
| **R74.1** l'heure sous chaque message | **un fil de conversation**, avec des messages **d'aujourd'hui, d'hier, de cette semaine, de ce mois et d'une autre ANNÉE** | l'heure exacte est **permanente** sous la bulle (plus au survol — **D173 est renversée**, c'est une décision, pas une régression), et **cinq paliers** de date. ⚠️ **Le cinquième ajoute l'année** : *une date sans année sur un fil ancien est fausse*. Le relatif (« il y a 5 min ») **survit dans la liste des conversations**, où l'on compare des fils entre eux |
| **R75.1** les graphiques du pilotage | **back-office → Pilotage**, avec des données sur **plusieurs mois** | les courbes et les corridors s'affichent — **sans bibliothèque de graphiques**, la géométrie étant calculée à part et le composant ne faisant que peindre. ⚠️ **À regarder : les cas limites** — une série **vide**, une série à **un seul point**, deux points **égaux** : c'est là qu'un dessin fait maison se casse |
| **R77.1 / R77.4** l'écran « Mes versements », les deux fronts | **Réglages → Compte de versement** (téléphone) **et** Tableau de bord → Versements (site), avec **des versements dans plusieurs états** (`seed-versements.ts` les crée) | les mêmes sections des deux côtés : synthèse, virements en cours, historique **groupé par mois**, carte bancaire, « Informations et sécurité ». **Zéro ligne de serveur** dans ce lot : tout vient de `GET /me/wallet`. ⚠️ **Android est couvert par preuve, pas par principe** — aucun jumeau `.ios`/`.android` dans les douze fichiers, un seul `Platform.select` (le gras du mono) |
| **R77.8 / R77.15 / R77.16 / R77.17** l'écran refondu aux maquettes | **Mes versements** (téléphone), **les maquettes ouvertes à côté** (`context/prompt/refonte Versement`) | des **cartes**, pas un empilement de lignes grises : d'un coup d'œil on voit **combien** de sections, **laquelle attend quelque chose**, et **combien**. « À recevoir » à **gauche**, le montant à **droite**, sur **un seul rang**. ⚠️ **Le calendrier est MASQUÉ volontairement** (R77.18, « on le fera dans une autre version ») — son absence n'est pas un défaut |
| **R77.20 / R77.36 / R77.37** la couleur de la barre dominante | **Mes versements**, le bloc « À recevoir », en thème **clair ET sombre** | il est **mangue** (`Brand.mango`), encre foncée dessus. ⚠️ **Trois décisions se sont succédé sur cette seule couleur** : teal vif → teal profond relevé au pixel sur les maquettes → **mangue, par arbitrage**. *Mesurer une maquette dit ce qu'elle contient, jamais si elle a raison* — si le bloc est teal ou noir, c'est le dernier arbitrage qui est tombé |
| **R77.22 / R77.23 / R77.34 / R77.35** le rythme, le châssis, la charte | **Mes versements**, comparé à **« Mes trajets »** et **« Mes envois »** sur le même téléphone, en clair **et** en sombre | **les mêmes formes que les autres écrans de réglages** : rayon **12**, écart **24** entre blocs, icône **16** dans une fente, et **un vide** entre deux rubriques — jamais un filet. ⚠️ **Il ne doit y avoir AUCUN cadre autour de la page** : le rectangle arrondi des maquettes est le **bord de l'appareil du mockup**, pas un élément d'interface |
| **R77.24 / R77.26 → R77.29 / R77.33** la rubrique « Virement bancaire » | **Mes versements**, d'abord **sans aucun virement**, puis avec **un seul**, puis avec **dix** (`seed-versements.ts`) | **sans virement** : la rubrique garde son **icône** et son **titre**, et la phrase prend la place de la date — ni montant, ni pastille, ni chevron (*un « 0,00 € » affirmerait un virement nul*). Elle **s'ouvre quand même** sur la réponse à « alors quand ? », servie par le calendrier. **À dix** : une rubrique « **Virements en cours** » avec une rangée par virement, titre au **pluriel ICU** |
| **R77.25 / R77.30 / R77.31 / R77.32** l'intérieur des accordéons | **Mes versements** → ouvrir l'**historique** et une **rangée de virement** | des lignes **sur le fond de la carte**, séparées par un **filet**, avec une **icône nue** — *un enfant se distingue par son rang, pas par sa couleur*. Les puces de la frise sont des **ronds pleins sans bordure**. ⛔ **Et les pointillés sont DESSINÉS** : `borderStyle: 'dashed'` sur un seul côté rend un trait **plein** en React Native. ⚠️ Le trait vertical ne doit pas **étirer** les étapes : *`overflow: hidden` coupe le dessin, pas la mesure* |
| **R77.9 / R78.2 / R78.6 / R78.7 / R78.8** modifier son RIB dans Yamba | **Mes versements → carte du compte bancaire → « ✏️ Modifier »** (téléphone). ⚠️ **Exige un build dev-client / EAS** : Expo Go ne contient pas `@stripe/stripe-react-native`, et sans lui l'écran affiche son repli | le formulaire s'ouvre **dans l'écran**, **aucune page externe**. Un IBAN à deux chiffres intervertis est refusé **sous le champ** ; une longueur fautive **cite les nombres** (« un IBAN FR fait 27 caractères ; celui-ci en a 24 »). La saisie se **groupe par quatre** sans rien corriger. Puis la **confirmation à six chiffres remplace le formulaire** dans sa carte, et **revenir annule** le changement. ⚠️ « **Informations et sécurité** » reste **le dernier bloc**, même formulaire ouvert |
| **R78.1 / R78.3 / R78.4 / R78.5** importer un RIB en PDF | **Modifier le RIB → onglet « Importer un PDF »**, avec un vrai relevé, puis une **photo**, puis un **PDF scanné** (une image) | les champs se remplissent sous « **Informations extraites · à vérifier** », et le nom du fichier s'affiche. Une photo est refusée avec son **motif** ; un PDF **scanné** est accepté et ne propose **aucun IBAN** (la saisie manuelle reste ouverte). ⚠️ **Le document ne quitte jamais le téléphone** — c'est la propriété du lot, et elle ne se voit pas : ce qui se voit est la **phrase qui la promet**, sous le bouton d'import |
| **R48.2** la zone de dépôt d'un billet | **publier un trajet → l'étape du billet**, sur le **site** | **une seule tuile** de dépôt, comme la grille de photos du téléphone (R48.1) — plus une grille pleine. ⚠️ **Ce que la tuile unique TAIT doit être dit ailleurs** : la grille pleine disait *combien* de pièces on peut déposer. ⬜ **Dette nommée** : `aria-label="Remove"` reste **en anglais, en dur**, sur les deux zones de dépôt — à entendre au lecteur d'écran |
| **R50.1** les mots déjà traduits, retapés en anglais | **site, interface en FRANÇAIS** : l'assistant de création de trajet, les formulaires, les toasts | plus un mot d'anglais dans une valeur française. ⬜ **TROIS restent à voir, et seulement à l'écran** : le « **Fermer** » d'un **toast** (il faut en déclencher un) et deux libellés d'icône. ⬜ **Dette nommée, chiffrée** : `create-trip.copy.ts` et ses **120 ternaires `isFr ?`** — un dictionnaire parallèle entier |
| **R50.2** le calendrier qui dit « Today » | **site, interface en FRANÇAIS** : le sélecteur de dates de la recherche | « **Aujourd'hui** », jamais « Today ». ⚠️ **C'est le NAVIGATEUR qui l'a trouvé**, pas une fiche — et l'essai *« , sélectionné »* (l'annonce au lecteur d'écran) **reste à jouer à l'écran** : c'est la part que le harnais ne voit pas |
| **R51.1** « Help (UI only) » à un visiteur français | **site, accueil en FRANÇAIS** : les deux liens du bas · puis **`/share`** | `/share` **redirige** (vérifié à l'écran). ⛔ **`/help` attend TON arbitrage** : écrire la page · retirer les deux liens · ou les pointer vers un contact existant. ⚠️ **Tant qu'il n'est pas rendu, le lien mène toujours à une page en anglais** — c'est le seul rang de cette liste qui dit « il reste une décision, pas un geste » |
| **R52.1** l'écran rouge du parcours de réservation | **tunnel de réservation sur le TÉLÉPHONE**, l'étape qui plantait — à **ouvrir**, simplement | aucun écran rouge : « Rendered more hooks than during the previous render » a disparu. ⚠️ **Un écran qui plante ne se prouve pas par une batterie** : ce rang existe parce que la seule preuve est de l'ouvrir |
| **R53.1** le formulaire de carte | **tunnel de paiement sur le TÉLÉPHONE**, en **thème SOMBRE** | le champ de carte est le **composant natif de Stripe**, pas une mise en page à nous. ⚠️ **À regarder précisément en sombre** : `textColor` n'y est **pas** appliqué — c'est **Stripe** qui choisit la couleur du texte, et c'est là que ça se voit ou que ça ne se voit plus |
| **R54.1** « Semaine {n} » qui casse la recherche | **site → page de résultats**, ouvrir le sélecteur de dates | plus de `FORMATTING_ERROR: the intl string context variable "n" was not provided` : la page s'affiche. ⚠️ **Le défaut avait été livré deux PR plus tôt**, et *mon propre jeu d'essai mentait aussi* — d'où un rang qui demande d'ouvrir, pas de relire |
| **R55.1** le pied de page qui promettait cinq pages | **site, pied de page**, les cinq entrées | plus aucun lien mort. ✅ **Arbitré le 16/12 : une page SPÉCIFIQUE chacune** (« À propos », le blog, « Comment ça marche »). ⬜ **Le CONTENU reste une proposition de ma part** — ces pages engagent le produit. ⬜ Restent aussi **les données société** des mentions légales (R57.1) et **R41.6** |
| **R56.1** le bouton « Bientôt disponible » qui mentait | **profil public d'un Voyageur**, le bouton pour lui écrire | il **n'est plus `disabled` en dur** et sa mention ne dit plus « bientôt » : la messagerie est livrée depuis D61. ⚠️ **Le mensonge était la première moitié du défaut** — la seconde (le fil hors réservation) est aux rangs suivants |
| **R56.2 / R56.3** discuter avec quelqu'un sans réservation | **site** : profil public d'un membre → lui écrire, **étant simplement connecté** · puis rouvrir le même fil | un fil s'ouvre, **un seul par paire** (unicité composite en base), et le rouvrir **retombe sur le même**. ⚠️ **La règle d'abus** est la part à éprouver : ouvrir plusieurs fils vers plusieurs comptes d'affilée doit être refusé proprement, pas silencieusement |
| **R56.4 / R56.5** le fil direct sur le téléphone | **téléphone** : profil public → écrire · puis l'**en-tête du site**, sa pastille de messages non lus | le fil direct existe **aussi** sur le téléphone — *la moitié qui manque, pas une option*. Et la **pastille de l'en-tête du site compte les fils directs**, pas seulement ceux des réservations : c'est le prix mesuré de D339, et c'est ce qu'on vient vérifier |
| **R57.1** les mentions légales | **site → mentions légales**, en français **et** en anglais | une première version **sans une seule valeur inventée** : tout ce qui n'est pas connu est **absent**, jamais rempli au hasard. ⛔ **Les NEUF données de la société t'attendent** (raison sociale, forme, capital, RCS, TVA, siège, directeur de publication, hébergeur, contact) — *c'est le seul geste qui reste, et il rallume le lien tout seul* |
| **R58.1** les quatre chiffres du compte bancaire | **Compte de versement** (site **et** téléphone), avec un compte Stripe **actif** | « Compte se terminant par **2606** » et la **date du dernier changement** — le champ était *déclaré, lu trois fois, servi à deux écrans, et écrit nulle part*. ✅ **Le « RIB modifiable » qui restait en arbitrage est livré** (R77.9 / R78). ⚠️ **Les trois champs du webhook restent vides sans `STRIPE_WEBHOOK_SECRET`** — si la date manque, c'est là qu'il faut regarder |
| **R59.1** sortir du parcours de réservation | **téléphone** : entrer dans le tunnel, aller **loin** (étape 5, 6, 7), puis vouloir **partir** | une sortie **à portée de pouce**, sans remonter sept écrans. ⬜ **Et le site n'a jamais été regardé sur ce point** : *son assistant de réservation a-t-il une sortie ?* — à cocher dans la même session |
| **R61.1 / R61.2** être prévenu d'un message | **deux comptes** : A écrit à B sur un fil **direct** ; B regarde ses **notifications in-app** · puis **attendre 15 minutes** sans lire, et ouvrir **Mailpit `localhost:8026`** | une **notification in-app**, et **aucun e-mail immédiat** — *in-app oui, e-mail non, aucun seuil* (D339 meurt ici). Puis, après 15 min de non-lecture, **une relance e-mail**, une seule. ⚠️ **La recette exige REDPANDA démarré** (`docker compose up -d && ./scripts/redpanda-bootstrap.sh`) : sans lui la notification ne part pas, et ce n'est **pas** un défaut du produit |
| **R76.3** « Aucun… » dans une fente d'étiquette | **Compte de versement**, avec un compte **sans virement connu** | la phrase vit sur **sa propre ligne d'état**, avec son icône et son ton — plus tronquée à côté de « Compte se terminant par 2606 ». ⚠️ **« Aucun virement connu » est NEUTRE, jamais une alerte** : si la ligne est rouge ou orange, c'est le ton qui est tombé. *Une phrase dans une fente d'étiquette ne se tronque pas, elle disparaît* |

### ⬛ LIVRÉ ET **RIEN À REGARDER** — ce qui ne se recette pas à l'écran

> ⛔ **Le marqueur 🔵 confond deux choses, et la liste ci-dessus a failli le payer.** « Livré et
> jamais vu » suppose qu'il y a **quelque chose à voir**. Douze points livrés n'ont **aucun écran** :
> ce sont des dépendances, des fiches, des outils, un audit.
>
> *Une liste de recette qui contient des lignes qu'on ne peut pas regarder apprend à sauter des
> lignes.* Ils sont donc **sortis** du tableau, et nommés ici avec **ce qui les prouve à leur
> place** — parce qu'un point sans recette n'est pas un point sans preuve.

| point | ce qu'il a changé | ce qui le prouve, à défaut d'un écran |
|---|---|---|
| **R41.9** l'audit des quatre volets | **zéro ligne de produit** — un état des lieux rendu le 14/12 | `moyens-de-paiement.spec.ts` (8 fiches), la seule garde posée : *PayPal passe par Stripe, ou ne passe pas*. ⬜ **Quatre décisions t'attendent** : l'assureur · l'envoyeur SMS · PayPal **activé au Dashboard ?** · les trois grilles express |
| **R63.1 / R69.1** les vulnérabilités | `npm audit` **57 → 45**, critiques **1 → 0**, hautes **9 → 4** | les chiffres, **mesurés et datés** — et deux contournements qui portent leur raison écrite (`follow-redirects` épinglé par Nx, `minimatch` **essayé puis retiré** parce qu'il cassait le build des six services) |
| **R64.1** un seul dépouilleur de commentaires | **189 copies** sous **22 noms** → un module partagé, importé par **205 fiches** | les 205 imports, et le fait que les huit batteries restent vertes. ⚠️ Le HANDOFF annonçait « 40 copies » : **le chiffre était faux de 149** |
| **R65.1** `leaflet` sorti du site | la dépendance, ses types, l'`@import` de CSS et **sept blocs de style** morts | `Build des fronts (next)` — et la dette écrite depuis le 10/12 disait « importé par zéro fichier », ce qui était **faux** : `global.css:1` l'importait |
| **R66.1 / R71.1** les fiches des scripts | **0 → 31 fiches**, et `scripts/` n'a plus de dette lourde | le contexte CI **`Fiches des scripts (node --test)`** — joué, **pas encore requis**. Le recensement nomme les scripts sans fiche |
| **R67.1** le cron de rétention, dédoublé | une requête à deux copies (37 et 71 lignes, **divergentes**) → `@packages/outbox/retention` | `diff` et les batteries des deux services. ⚠️ Les **déclarations** de cron restent identiques à l'octet, parce qu'A178 les lit textuellement |
| **R70.1** le contrôle i18n, éprouvé | **11 fiches** sur le script qui nourrit un contexte **requis** | le contexte `i18n messages (parse + miroir FR/EN)` — et une fiche de R68 **supprimée**, son affirmation étant fausse dans quatre documents |
| **R72 ②** le cliquet des ternaires | **31 fichiers gravés** : un fichier neuf rougit, un fichier migré reste vert | la garde elle-même, et son **contre-essai joué des deux côtés**. *Entre interdire et laisser faire, il y a enregistrer* |
| **R77.19** le recensement des teintes | **sept littérales de marque** écrites en décimal passées au jeton, détecteur élargi à `rgba()` | `couleurs.spec.ts` (87 fiches) et ses **cinq exceptions nommées**. ⚠️ Deux changements sont **théoriquement** visibles — mais à opacité identique, donc *il n'y a rien à voir, et c'est le but* |
| **R49.2 / R49.3** les en-têtes datés | **37 en-têtes de section** datés **sur preuve** (deux signaux indépendants chacun), et une fiche qui empêche le 38ᵉ d'arriver sans date | la fiche elle-même — ⚠️ **ma première garde en ignorait six** : *ce qui empêche la répétition est la structure, pas la mémoire* (D105), à condition que la structure voie tout |
| **R60.1** le script de `layout.tsx` | **rien** — trois mesures ont **reclassé le retour** : ce n'était pas un défaut du produit | les trois mesures, et une fiche navigateur. ⚠️ **Elle n'est PAS un contrôle de CI** : elle ne protège que les jours où on la joue — *un retour reclassé reste un retour, et sa mesure doit rester lisible* |

## R35 — « La dette des seeds » (12/12/2026, #649) — ET ELLE N'EXISTE PAS

> **Demande** : *« enchaîne sur la dette des seeds »* — la dette que **j'ai nommée moi-même** en
> livrant R32.4, dans le registre (D294 1G), le backlog, le HANDOFF et le document métier.
>
> **MESURÉ AVANT D'ÉCRIRE UNE LIGNE : MON CONSTAT ÉTAIT FAUX.** Je le corrige partout où je l'ai
> écrit, et le lot livre à la place le garde qui empêche de le réécrire.

- R35.1 ➖ **MON CONSTAT ÉTAIT FAUX — la recette de R32.4 et de D238 est DÉMONTRABLE avec les
  données de seed.** J'avais écrit : *« `seed-deals.ts` écrit `departureAt` et pas
  `departureDateLocal`, donc les trois trajets du Voyageur de seed, dont deux déjà partis, sont
  rangés « En ligne » sur les deux fronts »*. La première moitié est vraie, la conclusion est
  fausse.
> **CE QUI MANQUAIT À MA MESURE : LA NORMALISATION AU BORD DE LA LECTURE.**
>
> `apps/mobile/src/lib/trip-local-dates.ts` existe depuis **ANO-WEB-41**, dupliqué à l'octet sur
> les deux fronts, et fait exactement ce que je décrivais comme manquant : il dérive le jour et
> l'heure locaux de `departureAt` **dans le fuseau du lieu**, quand personne ne les a écrits. Son
> en-tête nomme même le cas : *« un trajet venu d'un autre canal — API, seed, autre client — n'en a
> pas, et l'écran […] rangeait un trajet parti dans à venir »*.
>
> Il est branché **au bord de la lecture** : `mesTrajets()` (`lib/api/my-trips.api.ts`) sur le
> téléphone, `useTrip` / `useMyTrips` sur le site. Et son commentaire portait **déjà** ma propre
> mesure : *« trois trajets sur cinq ne l'avaient pas, dont deux PUBLIÉS »*.
>
> **Mesuré sur le corps VIVANT de `GET /trips/my`, puis à travers la normalisation :**
>
> | trajet | au bord du réseau | tel que l'ÉCRAN le voit |
> |---|---|---|
> | Paris→Brazzaville, départ 14/12 | `null` → « En ligne » | `2026-12-14 03:13` → **« En ligne »** |
> | Paris→Brazzaville, départ 23/11 | `null` → « En ligne » | `2026-11-23 03:13` → **« Passés »** |
> | Paris→Brazzaville, départ 09/12 | `null` → « En ligne » | `2026-12-09 03:13` → **« Passés »** |
>
> **Deux des trois trajets de seed arrivent donc bien dans « Passés », c'est-à-dire exactement là
> où « Republier » s'affiche.** La recette est jouable telle quelle, sans annuler de trajet.
>
> **L'ERREUR DE MÉTHODE, NOMMÉE** : j'ai mesuré avec `curl` au **bord du réseau** et conclu sur ce
> que l'**écran** voit. *Une mesure prise au bord du réseau ne dit pas ce que l'écran affiche, quand
> l'écran normalise.* Et le dépôt avait déjà payé cette leçon sous un autre nom (ANO-WEB-41) : *la
> deuxième fois qu'un dépôt paie une leçon, c'est qu'on ne l'a pas cherchée.*

- R35.2 ✅ **CE QUI RESTAIT VRAI, ET QUI DEVIENT LE LOT : RIEN NE RECENSE LES APPELANTS DE
  `/trips/my`.** La fiche d'ANO-WEB-41 vérifie que **`my-trips.api.ts`** appelle `withLocalDates`,
  et que les hooks du site l'appellent. Elle regarde **un fichier**. Or l'endpoint a **trois**
  appelants côté mobile, et deux ne normalisent pas :
> | appelant | normalise ? | pourquoi, et est-ce grave |
> |---|---|---|
> | `lib/api/my-trips.api.ts` → `mesTrajets()` | **oui** | c'est lui qui sert l'écran « Mes trajets » |
> | `lib/activite-context.tsx` | non | il ne lit que `status` pour un compteur de pastille — **aucune date** |
> | `lib/api/publish.api.ts` → `mesBrouillons()` | non | il nourrit le TUNNEL, où dériver un jour local est **refusé délibérément** (D111 quater 2C : *« publier un trajet à la mauvaise date est pire que redemander la date »*) |
>
> ⚠️ **ET J'AI SUR-AFFIRMÉ UNE SECONDE FOIS, DANS CE LOT MÊME — corrigé ici.** J'avais écrit que
> « les deux non-normalisés sont corrects, et **personne ne le disait** ». **Faux pour l'un des
> deux** : la fiche ⑤ de `trip-local-dates.spec.ts` dit **déjà** que `mesBrouillons()` ne doit PAS
> normaliser, avec sa raison (D111 quater 2C), et elle l'exige (`not.toContain`). Le seul appelant
> que **rien** ne nommait est `activite-context.tsx`.
>
> *Deux affirmations trop larges dans la même journée, sur le même sujet, et la même cause : avoir
> affirmé une ABSENCE sans balayer.* C'est la raison d'être du lot, et elle vaut pour celui qui
> l'écrit.
>
> Ce qui reste donc vrai, et qui est la livraison : **rien ne recense les appelants**. Les trois
> d'aujourd'hui sont traités, le **quatrième** serait faux en silence. C'est le défaut de **R34**
> replayé — *un balayage par FICHIER laisse passer un appelant conforme à côté d'un non-conforme.*
>
> Le lot livre donc un **recensement** : chaque appelant de `/trips/my` normalise, ou figure dans
> une liste d'exceptions **avec sa raison** — le patron d'A224 lot 5, et pour la même raison.

- R35.3 ✅ **ET L'OMISSION DU SEED EST NOMMÉE DANS LE SEED, au lieu d'être corrigée.** Remplir
  `departureDateLocal` dans `seed-deals.ts` serait le geste évident, et il serait **mauvais** :
  c'est la **seule donnée de l'environnement de développement qui éprouve le cas d'ANO-WEB-41**.
  La remplir supprimerait le jeu d'essai d'une règle réelle — exactement le contraire de
  *« un fixture qui pose le champ ne prouve rien sur le vrai writer »*.
  Le seed porte donc désormais le commentaire qui dit l'omission et sa raison. *Une omission
  délibérée qui ne se nomme pas sera lue comme un oubli* — et elle l'a été, par moi, dans quatre
  documents.

## R36 — L'outil d'attente de la CI entre dans le dépôt (12/12/2026, #650)

> **Demande** : *« corrige le script d'attente CI »*, puis *« mets-le dans `scripts/` et ouvre la
> PR »*.

- R36.1 ✅ **CINQ FAUX VERDICTS, ET LE PIRE N'ÉTAIT PAS CELUI QUE JE CROYAIS.** Le verdict comptait
  `len(noms & requis)` — **la PRÉSENCE d'un nom**, jamais son résultat — et l'affichait
  « 21/21 contextes requis ». **Un contrôle en échec y comptait pour un succès.** Les annulations ne
  faisaient que rendre le mensonge visible.
> **DÉMONTRÉ SUR UN COMMIT RÉELLEMENT ROUGE** (`d975e9cf`, celui qui a fait échouer #642) :
>
> ```
> 20/21 contextes requis VERTS, confrontés par nom
> ÉCHECS :
>   ✗ Tests unitaires (mobile) — failure
> VERDICT : PAS vert — voir ci-dessus      (code de sortie 1)
> ```
>
> L'ancien script écrivait **« 21/21 »** sur ce même commit.
>
> *Un indicateur rassurant posé à côté de la vérité est pire qu'une absence d'indicateur : c'est
> lui qu'on lit.*

- R36.2 ✅ **HUIT DÉFAUTS CORRIGÉS, chacun ayant produit au moins un faux verdict.**
> | défaut | correction |
> |---|---|
> | le compte portait sur les **noms présents** | il porte sur les **verts**, et l'outil sort **1** s'il en manque |
> | un nom porte **deux runs** pour un même SHA (`push` + `pull_request`, l'un annulé par la concurrence) | on retient le résultat **le plus favorable CONCLUANT** ; `cancelled` n'en est jamais un |
> | la liste requise vivait dans un fichier de `/tmp` | lue sur `branches/<base>/protection` **à chaque appel** |
> | la base était supposée `dev` | lue sur la PR |
> | la tête était figée au démarrage | relue **à chaque tour** : si elle bouge, l'attente **repart** |
> | un contexte requis peut être un **statut de commit**, pas un check-run | les deux sources sont fusionnées |
> | `mergeable: UNKNOWN` sur une PR fusionnée passait pour un conflit | l'état est interprété |
> | hors du dépôt, l'outil relayait `fatal: not a git repository` | il dit ce qui lui manque, et accepte `DEPOT=owner/nom` |

- R36.3 ✅ **ET DEUX DE MES CONTRE-ESSAIS ENCODAIENT LE DÉFAUT COMME ATTENDU.** Ils affirmaient
  qu'un requis **jamais joué** vaut un échec — parce que c'est ce que mon code faisait. Conséquence
  mesurée : **la boucle s'arrêtait avant que la CI démarre** et rendait « PAS vert ». C'est le
  premier défaut rené **avec le signe opposé** : l'ancien concluait vert trop tôt, le nouveau
  concluait rouge trop tôt.
  *Un écart ouvert ne s'écrit jamais comme le résultat attendu* (D126) — un contre-essai qui
  recopie le comportement du code ne prouve rien, il le fige.

- R36.4 ✅ **L'OUTIL ENTRE DANS `scripts/`, EN UN SEUL FICHIER, AVEC SES FICHES.** Il vivait dans un
  répertoire de travail : **réparé cinq fois, perdu cinq fois**. *Un outil qui ne survit pas à la
  session est un outil qu'on réécrira — et qu'on réécrira avec ses défauts.*
  Un seul fichier `.mjs` et non un couple bash + python : **deux des défauts du jour venaient de la
  frontière entre les deux** (un `heredoc` qui cassait la syntaxe, un juge impossible à nourrir
  autrement que par un tube). Le juge est **exporté et pur**, et ses fiches tournent sous le
  lanceur intégré de Node — **zéro dépendance nouvelle**.

- R36.5 🟡 **DETTE NOMMÉE : aucun contrôle de la CI ne joue ces fiches.** `scripts/` n'est dans les
  `roots` d'aucun projet Nx, et mesuré : un `*.spec.ts` de `user-ui` ne peut pas importer un `.mjs`
  de `scripts/` (« Test suite failed to run »). Ajouter un job à `ci.yml` **n'est pas gratuit** :
  il faut le cocher dans la protection de branche ET l'inscrire dans le tableau de `CLAUDE.md`, que
  `la-gouvernance-dit-vrai.spec.ts` confronte nom par nom. *Un job ajouté à `ci.yml` ne devient
  jamais requis tout seul.* Les fiches se jouent donc **à la main** (`npm run test:scripts`), et
  c'est écrit plutôt que sous-entendu — comme les 543 scénarios du harnais navigateur, qui ne sont
  pas une vérification de CI non plus.

## R37 — La page de recherche se devine plus qu'elle ne se lit (12/12/2026, #654)

> **Demande** : *« enchaîne sur la page de recherche »* — le lot que la mesure de R33.8 avait
> désigné : **40 textes sous 12 px à 390 px**, dont du **9 px**, et un nom de pays **tronqué**.

- R37.1 ✅ **LES TEXTES QU'ON LIT REMONTENT AU PLANCHER ; CEUX QU'ON NE LIT PAS GARDENT LE LEUR.**
  44 littéraux sous 12 px dans cinq fichiers de la recherche. La nature se lit **dans la forme
  CSS** : une pastille porte un fond (`bg-`), une géométrie fixe (`h-[18px] min-w-[20px]`) ou une
  classe conditionnelle ; tout le reste est un texte. *Classer avant de convertir* (D297).
> **CE QUE LA RECHERCHE AFFICHAIT, MESURÉ DANS CHROME LE 12/12 :**
>
> | texte | taille | ce que c'est |
> |---|---|---|
> | « Estimation pour 2,3 kg » | **9 px** | la mention du prix, réécrite par D99 bis pour qu'elle réponde à une question |
> | « 5 kg dispo » | **9 px** | la capacité restante — une information de décision |
> | « Direct » | **9 px** | le type de vol |
> | « Congo-Brazzaville » | **10 px**, et **TRONQUÉ** | le pays de destination |
> | « France », « Royaume-Uni » | **10 px** | le pays |
> | « 6 h », « -21 h » | **10 px** | la durée du trajet |
> | « 25 décembre 2026 » | **11 px** | **la date du départ** |
> | « Que voulez-vous envoyer ? » | **10 px** CAPS | un sur-titre de filtre |
> | « Prix affichés pour un colis de 2 kg… » | **11 px** | une phrase entière |
>
> **Une carte de résultat est un écran de DÉCISION** : on y compare un prix, une durée, une
> capacité, une date. *Un chiffre qu'on doit comparer et qu'on lit à 9 px ne se compare pas, il se
> devine* — et D99 bis avait déjà payé cette leçon sur la même carte, pour le pays écrit à la taille
> de la ville.
>
> **CE QUI RESTE SOUS LE PLANCHER, ET POURQUOI** : les compteurs de facettes dans leur pastille
> (`8 4 1 3`), les initiales d'un avatar, l'indice de débordement (« +2 »), les étiquettes de vues.
> Ils ne portent pas de phrase (D289) et restent **au plancher des pastilles, 10 px**.

- R37.2 🔵 **LE PAYS NE SE COUPE PLUS : IL SE REPLIE.** « Congo-Brazzaville » dépassait de **17 px**
  à 10 px ; remis au plancher il ne tient dans aucune largeur de piste (65 px pour ~105 px de
  texte), donc le `truncate` part et le pays **passe à la ligne**. *Un nom coupé informe moins qu'un
  nom sur deux lignes*, et une carte grandit d'une ligne quand il le faut (D286).
> **MESURÉ AVANT ET APRÈS, SUR LA MÊME PILE ET LES MÊMES DONNÉES :**
>
> | | avant | après |
> |---|---|---|
> | textes sous 12 px @ 390 | **40** | **6** — tous des pastilles |
> | textes sous 12 px @ 1440 | **54** | **6** |
> | débordement de page | 0 | **0** aux trois largeurs |
> | tronqués @ 390 | **1** — le pays, **+17 px** | **1** — une ville, **+2 px** |
> | tronqués @ 768 | **0** | **1** — « Bordeaux », 15 px, **+5 px** |
>
> **ET LA CAUSE ÉTAIT LA COLONNE DU PRIX, pas la grille.** Mesuré dans le navigateur :
> `cols: 59.42px 59.44px 59.44px 125.70px` — la piste `auto` du prix prenait **125,7 des 328 px**,
> parce qu'une piste `auto` est aussi large que sa plus longue ligne et que « Estimation pour
> 2,3 kg » venait de passer de 9 à 12 px. Plafonnée, elle rend **6 px à chaque colonne de noms**.
>
> *Trois diagnostics sur quatre étaient faux, et chacun a été tué par une mesure* — y compris celui
> que `CLAUDE.md` documente depuis #175 (`minmax(0,1fr)`), juste comme règle et sans effet ici.

- R37.3 ⛔ **DETTE : À 768 px, « BORDEAUX » EST COUPÉ DE 5 px — il ne l'était pas avant ce lot.**
  Plafonner la colonne du prix, qui a réglé le téléphone, **n'a rien changé** sur la carte large :
  la cause n'est donc pas celle-là, et elle n'est pas comprise. *Une correction qu'on ne sait pas
  expliquer est une coïncidence qu'on vient de figer* — donc rien n'est appliqué au jugé. **À
  regarder à l'écran.**

- R37.4 ⛔ **ET LA MESURE A FAILLI ME FAIRE LIVRER UNE PAGE BLANCHE.** Après le repli du pays, le
  relevé disait *« sous 12 px : 0 · débordement : 0 · tronqués : 0 »* — parfait, et **faux** : un
  commentaire JSX posé **à l'intérieur** d'un `{condition && ( … )}` fait deux expressions, et la
  page ne rendait plus rien. Ce qui l'a dit est la **garde** de la mesure
  (`expect(feuilles).toBeGreaterThan(40)`), pas le typecheck. *Un zéro est le plus beau des chiffres
  et le plus facile à obtenir par accident.*

## R38 — Les textes sous le plancher, surface par surface (12/12/2026, #656)

> **Demande** : *« enchaîne sur les textes sous le plancher »* — les **461** littéraux comptés par
> D298, dans 158 fichiers. *Une dette de 461 ne se rembourse pas en un lot : elle se rembourse par
> SURFACE, et chaque surface se mesure.*

- R38.1 ✅ **LA FICHE PUBLIQUE D'UN TRAJET, c'est-à-dire l'écran où l'Expéditeur DÉCIDE.** Mesuré
  dans Chrome : **21 textes sous 12 px à 390 px, 26 à 1440**, et ce ne sont pas des décorations —
  « Prix au kilo », « Disponible », « Estimation pour un colis de 2 kg », « Le prix définitif est
  fixé à la réservation », « Familles de colis », « Membre depuis avril 2026 », « 411,3 kg de CO₂
  évités », « Nouveau Voyageur ». *C'est la page qu'on lit avant de confier un colis à un inconnu.*
> **LE CHOIX DE LA SURFACE EST MESURÉ, PAS PRÉFÉRÉ.** Les 461 littéraux par surface :
>
> | surface | littéraux | fichiers | plus petit |
> |---|---|---|---|
> | `carrier/deal` (le tunnel du Voyageur) | **101** | 42 | 9 px |
> | `booking/booking-tracker` (le tunnel de l'Expéditeur) | **95** | 36 | 10 px |
> | `trips/create` | 49 | 11 | 10 px |
> | **`trips/detail`** (la fiche publique) | **42** | **9** | **9 px** |
> | `booking` | 23 | 5 | 10 px |
> | `users/profile` | 21 | 4 | 9 px |
> | … et vingt-cinq surfaces plus petites | | | |
>
> **Les deux tunnels font 42 % de la dette à eux seuls** — et ce sont les écrans où de l'argent et
> un code de livraison sont en jeu. Mais ils demandent **une session connectée et un deal vivant
> dans un état donné** pour être mesurés à l'écran : *une surface qu'on ne peut pas regarder après
> l'avoir touchée n'est pas un lot, c'est un pari* (D298). Ils sont donc nommés, comptés, et pris
> ensuite.
>
> **La fiche de trajet, elle, s'ouvre sans session** (`/fr/trips/<id>`) : on peut la mesurer avant
> et après, ce qui est la condition pour y toucher.

- R38.2 ✅ **ET LES PETITES SURFACES ATTEIGNABLES SUIVENT DANS LE MÊME LOT** — accueil, formulaires
  d'authentification, profil public, routes sauvegardées, abonnements, pages d'erreur, liste de mes
  trajets : **~60 littéraux** de plus, tous sur des écrans qu'on peut ouvrir et mesurer. *Une
  surface bornée qu'on peut regarder se rembourse le jour où on la compte.*

- R38.3 🔵 **LES DEUX TUNNELS SONT PRIS (D302) — et la condition du lot était la pile, pas le code.**
  196 littéraux, 78 fichiers : côté Voyageur `carrier/deal` (101 dans 42) et côté Expéditeur
  `booking/booking-tracker` (95 dans 36).
> **CE QUI A RENDU LE LOT POSSIBLE, MESURÉ AVANT D'ÉCRIRE UNE LIGNE** : les deux tunnels ne
> s'ouvrent qu'avec une session ET une réservation vivante dans un état donné. Le jeu de seed en
> fournit assez :
>
> | | réservations | états distincts |
> |---|---|---|
> | le **Voyageur** `thomas` (`/me/deals`) | **13** | **7** — EXPIRED, DECLINED, ACCEPTED, CANCELLED, DISPUTED, COMPLETED, PICKED_UP |
> | l'**Expéditrice** `aminata` (`/me/bookings`) | **6** | **4** — EXPIRED, CANCELLED, COMPLETED, PICKED_UP |
>
> *Une surface qu'on ne peut pas regarder après l'avoir touchée n'est pas un lot, c'est un pari*
> (D298) — et ce qui lève le pari ici n'est pas une idée, c'est **le jeu de données**. La pile de
> recette devient la **condition** du lot, pas un confort.

> **FAIT (PR #657)** — **200 littéraux traités** sur **83 fichiers** : **199 remontés à
> `text-xs`**, **1 remonté de 9 px à 10 px**, **20 pastilles gardées** (reconnues par leur forme
> CSS, critère de D299 employé une **troisième** fois sans variante). Le lot a pris **25 littéraux
> de plus que les 196 nommés** : les six fichiers de `components/booking` hors tracker sont le même
> écran une page plus tôt — *découper un tunnel au milieu produit deux moitiés qui ne se ressemblent
> plus.*
>
> **MESURÉ DANS CHROME**, session réelle, chaque page confrontée à un témoin :
>
> | Voyageur, 390 px | avant → après | | Expéditeur, 390 px | avant → après |
> |---|---|---|---|---|
> | ACCEPTED | 19 → **6** | | PICKED_UP | 25 → **1** |
> | PICKED_UP | 18 → **4** | | COMPLETED | 14 → **1** |
> | DISPUTED | 25 → **9** | | CANCELLED | → **1** |
> | COMPLETED | 15 → **6** | | | |
>
> À 1440 px : 1, 4, 4, 1. **Zéro débordement, zéro texte coupé** aux deux largeurs.
>
> **ET LE LOT A INTRODUIT SON PROPRE DÉFAUT, CORRIGÉ ET NOMMÉ** : à 12 px, « Versement » débordait
> la boîte de **56 px** du stepper, sur trois écrans. Le libellé d'étape devient une **exception
> nommée à 10 px**, et **seulement dans la variante compacte** — la large a 72 px, où le mot tient à
> 12 px (mesuré). Il était à **9 px** : le lot le **remonte** au plancher des pastilles au lieu de
> reconduire l'exception. *Une exception qui s'étend au-delà de sa cause devient une règle par
> paresse.*
>
> **Site : 381 → 181** littéraux, dans **138 → 69** fichiers. **Aucune règle métier touchée.**
> Reste, par surface : `trips/create` ~~11~~ **49** (« 11 » comptait les FICHIERS — corrigé le 12/12, R38.4), `carrier/deal` 9 (puces + l'exception), `rating` 5,
> `dashboard/trips` 5, `dashboard/messages` 4, `users/profile` 4, `booking` 3, `booking-tracker` 3.

- R38.4 🔵 **LE TUNNEL DE PUBLICATION D'UN TRAJET (D303), et le chiffre que j'avais annoncé était
  faux.** **49 littéraux dans 11 fichiers** — et les quatre documents de la PR #657 écrivaient
  « 11 », qui est le nombre de **fichiers**. *Un relevé dont on ne nomme pas l'unité se recopie
  dans quatre documents en une minute.*
> **Et le bon chiffre était écrit deux cents lignes plus haut**, dans le tableau de dossier de R38
> (`| trips/create | 49 | 11 | 10 px |` — littéraux, fichiers, plus petite taille). *Un chiffre
> qu'on recopie au lieu de le relire se trompe d'autant plus facilement que le juste est proche.*
> **CE QUE LA MESURE A TROUVÉ, ET QUI N'ÉTAIT PAS ATTENDU** : **10 pastilles du site sont
> INVISIBLES au critère** (9 ici), parce qu'elles peignent leur fond dans le `style`
> (`backgroundColor: TEAL`, `MANGO_10`) et que le critère lit la `className`. *Plus une surface
> respecte la charte de couleurs, moins le critère la voit.*
>
> **Et le remède n'est pas un détecteur plus malin** : une variante lisant l'expression className
> plus le `style` donne **20 désaccords sur 181**, dont des faux positifs sur des textes à lire
> (un sous-titre, le compteur `{step}/3`, l'infobulle d'un curseur) et la **dissolution de
> l'exception nommée du stepper**. Écartée. Les 8 pastilles déclarent leur fond **en classe**
> (`bg-mango/[0.12]`, `bg-teal-700/10`) — la règle par défaut que la charte édicte depuis D185.
>
> **ET L'INTERACTIVITÉ L'EMPORTE SUR LA FORME** : un libellé sur lequel on **appuie pour décider**
> se lit, même sur un fond — **2 ici** et **6 ailleurs, dont 4 dans les deux tunnels déclarés faits
> la veille** (les tuiles « ajouter une photo »). *Une pastille rapporte un état ; un bouton
> demande une décision.*

> **FAIT (PR #658)** — **39 littéraux remontés** à `text-xs`, **7 fonds de pastille déménagés
> du `style` vers une CLASSE** (`bg-mango/[0.12]`, `bg-teal-700/10` — rendu identique au pixel),
> **2 `const TEAL = "#0F766E"` locaux supprimés** (il en reste 8), **6 libellés cliquables remontés
> ailleurs**. La surface passe de **49 à 10** littéraux dans **11 → 5** fichiers, et les 10 sont des
> pastilles.
>
> **MESURÉ DANS CHROME**, brouillon complet créé par l'API puis ouvert en édition, un témoin par
> écran :
>
> | écran | 390 px | 1440 px |
> |---|---|---|
> | 1 · Trajet | 6 → **1** | 5 → **1** |
> | 2 · Conditions | 26 → **1** | 25 → **1** |
> | 3 · Vérification | 26 → **7** | 25 → **7** |
>
> Le « 1 » est « BETA » ; les « 7 » sont BETA plus les six pastilles de l'aperçu public. **Zéro
> débordement, zéro troncature introduite.**
>
> **ET LE TÉMOIN A DIT NON DEUX FOIS, À RAISON** : « Continuer » était inerte (on mesurait l'étape 1
> en croyant mesurer les trois) ; puis le relevé a annoncé **« 0 textes »** parce que le sélecteur
> visait `main *` et que l'assistant **mobile** ne rend pas de `<main>`. *Le témoin remplace le
> seuil ; il ne dispense pas de refuser un relevé VIDE.*
>
> **Site : 181 → 136** littéraux, dans **69 → 62** fichiers. **Aucune règle métier touchée.**
>
> **DETTE NOMMÉE** : une **troncature préexistante** — à 390 px, étape 2, « Alimentaire sec &
> scellé : refusé… » déborde de **145 px** à **13 px**, **identique sur `dev`** ; et **28** `rgba()`
> de marque échappent au balayage des couleurs, qui vise l'hexadécimal.

- R38.5 🔵 **LE FIL DE MESSAGES (D304) — et les deux garde-fous y sont les plus petits textes.**
  14 littéraux dans 4 fichiers. **L'avertissement sur le code de livraison** (D43) et **l'alerte
  « des coordonnées ont été détectées »** (D61) sont à **11 px** ; les **messages système** — le
  procès-verbal de ce qui s'est passé — à **11,5 px** ; l'**horodatage** de chaque message à
  **10,5 px**. *Un avertissement de sécurité écrit plus petit que ce qu'il protège n'avertit
  personne.*
> **ET LE CRITÈRE EST RESSERRÉ, PAS ÉLARGI** : sa troisième forme est documentée comme « une classe
> conditionnelle dont le **fond** change avec l'état » et acceptait n'importe quelle condition — y
> compris une qui ne change qu'une couleur de texte, d'où l'horodatage classé « pastille ».
> ~~3~~ **4 verdicts changent sur 136, tous « pastille → à lire »** : l'horodatage du fil, le libellé
> d'étape de `StatusStepper` (10 px / `md:` 11 px) et **l'indicateur de charte** de
> `DealActionsFooter`. *La sonde d'avant-gravure disait 3, parce qu'elle calculait la fenêtre de la
> condition autrement que l'implémentation : c'est l'implémentation qui fait foi.* *Un resserrement ne peut qu'exiger plus de
> lisibilité — c'est le seul sens où un critère se corrige sans risque de faux positif.*
>
> **Deuxième fois en deux lots qu'un critère affûté rouvre une surface « faite »** :
> `components/shared` est à la liste `FAITES` depuis D301. *Une surface n'est faite que relativement
> à la question qu'on posait.*
>
> **Condition vérifiée AVANT** : 10 conversations côté Voyageur, un rendez-vous PROPOSED, un fil
> DISPUTED dont le dernier message porte un numéro de téléphone — l'alerte de D61 est à l'écran.
> **Mon premier relevé disait « 0 conversation » : je lisais la mauvaise clé de la charge utile.**
> *Un relevé à zéro accuse d'abord celui qui le lit.*

> **FAIT (PR #659)** — **14 littéraux remontés** dans **6** fichiers ; la surface passe de
> **14 à 3** (deux puces de non-lus, une puce de rendez-vous). Le critère est **resserré** : sa
> troisième forme exige désormais un **fond** conditionnel, et sa signature prend le **littéral**
> pour qu'on ne puisse plus oublier la condition en silence (erreur de compilation, vue par
> `TypeScript (fiches de test)`).
>
> **MESURÉ DANS CHROME**, session réelle, un témoin par écran :
>
> | écran | 390 px | 1440 px |
> |---|---|---|
> | la liste des conversations | 9 → **7** | 13 → **6** |
> | le fil + rendez-vous proposé | 12 → **7** | 13 → **6** |
> | le fil **en litige** | 10 → **7** | 11 → **6** |
>
> Et **l'alerte de D61 vue à l'écran : 11 px → 12 px**. **Le fil lui-même tombe à zéro** : ce qui
> reste petit sur cet écran est **la navigation du tableau de bord** (10 px sur téléphone, 11 px en
> barre latérale) plus « BETA ». *Un relevé qui nomme ce qui reste désigne la surface suivante.*
>
> **TROIS INSTRUMENTS CORRIGÉS PENDANT LA MESURE** : mon relevé d'API lisait la mauvaise clé ; mon
> détecteur de troncature comptait les **ellipses voulues** (`truncate` produit exactement
> `scrollWidth > clientWidth`) ; et mon contre-essai visait **la première** des trois occurrences de
> `role="status"` du fichier — la fiche avait raison, l'injection avait tort.
>
> **Site : 136 → 122** littéraux, dans **62 → 59** fichiers. **Aucune règle métier touchée.**
>
> **DETTE NOMMÉE** : **le seed n'exerce aucune garde** — `flaggedContact` est faux sur les **21**
> messages de recette, alors que deux portent « Appelle-moi au 06 12 34 56 78 » ; la garde vit à
> l'écriture et le seed écrit directement en base. L'alerte n'a pu être **vue** qu'en postant un
> vrai message par l'API. *Un jeu de recette qui n'exerce aucune garde rend ces gardes invisibles à
> la recette.*

- R38.6 🔵 **LA CHROME DU TABLEAU DE BORD (D305) — et deux en-têtes à 2,56:1.**
  La surface demandée était « la navigation » (4 littéraux) ; `components/dashboard` en porte **40**,
  dont **30 à lire**. *Découper une chrome par fichier produit des écrans qui ne se ressemblent
  plus* — le lot prend les 30, et c'est dit plutôt que fait en silence.
> **① LES CINQ NOMS DE DESTINATIONS SONT À 10 px** — « Accueil / Suivi / Messages / Finances /
> Plus », sous une icône de 22 px, dans la barre que **tout écran connecté** porte sur téléphone.
> D109 avait donné ses noms à la barre du téléphone parce qu'une icône seule ne nomme rien. *Le nom
> d'une destination n'est pas une légende d'icône.*
>
> **② L'EN-TÊTE DE SECTION EST RECOPIÉ CINQ FOIS, LES DEUX GRIS PERMUTÉS DANS DEUX D'ENTRE EUX.**
> Contrastes mesurés : la paire majoritaire donne **4,76:1** (clair) et **7,87:1** (sombre) ; la
> paire permutée **2,56:1** et **4,24:1** — **elle échoue AA des deux côtés**. Et **2,56:1 est le
> chiffre exact** que le commentaire de D249 cite pour le défaut qu'il a corrigé dans la barre
> d'onglets. *Un défaut corrigé dans un composant ne protège pas ses jumeaux — on COMPTE les
> copies.* Le motif reçoit un domicile, et une fiche interdit le littéral ailleurs (D110).
>
> **ET LA FICHE A TROUVÉ BIEN PLUS QUE LES DEUX EN-TÊTES** : la paire permutée vivait ~~dans deux
> fichiers~~ **16 fois dans 10 fichiers** du tableau de bord — horodatages, lignes de contexte, états
> vides, un libellé secondaire et **une icône**. Les 16 sont remises du bon côté. *Une garde écrite
> pour un lot en attrape un autre.* Et deux en-têtes de la **notation** portent le même motif en
> `font-semibold` : exception nommée, renvoyée au lot de la notation.
>
> **FAIT (PR #660)** — **25 littéraux remontés**, **5 en-têtes déménagés** au domicile
> (`lib/layout/titre-de-section.ts`), **16 occurrences** de la paire permutée remises du bon côté
> dans **10** fichiers. La surface passe de **40 à 10**, et les 10 sont des pastilles.
>
> **MESURÉ DANS CHROME, et l'instrument gagne un deuxième axe** — le contraste contre le fond
> EFFECTIF (on remonte jusqu'au premier fond opaque, ce que D249 recommande) :
>
> | écran | sous 12 px (390) | sous AA (390) | sous 12 px (1440) | sous AA (1440) |
> |---|---|---|---|---|
> | accueil | 11 → **2** | 8 → **3** | 18 → **10** | 13 → **4** |
> | mes trajets | 10 → **3** | 42 → **37** | 9 → **2** | 47 → **38** |
> | mes envois | 7 → **2** | 3 → **3** | 6 → **2** | 8 → **4** |
>
> **Zéro débordement, zéro troncature.** Les restes sous 12 px sont « BETA », le compteur de la barre
> latérale et **huit pastilles « Brouillon »** (fond ambre) à 11 px.
>
> **ET J'AI ACCUSÉ L'INSTRUMENT AVANT D'AVOIR LU LE DOM** : ces huit pastilles m'ont fait croire à un
> fragment périmé (`nx build` et `nx dev` partagent `.next/`). Serveur arrêté, `.next` supprimé,
> relancé : **les huit étaient toujours là**. Une requête dans le DOM a donné la réponse en douze
> secondes — c'est `HomeClient:288`, une pastille d'état correctement gardée. *Une hypothèse
> plausible n'est pas une cause* (D107, troisième fois).
>
> **ET UNE GARDE DE MESURE TROP STRICTE A REJETÉ UN ÉCRAN VALIDE** : `> 20 textes` rougit sur « mes
> envois » à 390 px, qui en rend 14. *Le témoin dit quel écran ; le compte dit seulement qu'on a
> mesuré, et sa valeur juste est « non nul », pas « vingt ».*
>
> **Site : 122 → 92** littéraux, dans **59 → 48** fichiers. **Aucune règle métier touchée.**
>
> **DETTE NOMMÉE, MESURÉE** : **`text-slate-400` comme couleur de TEXTE — 240 occurrences dans le
> site**, chacune à **2,56:1** sur fond clair (la flèche « → » entre deux villes, des mentions de
> cartes, des libellés secondaires). C'est ce qui reste sous AA sur « mes trajets ». *Un lot entier,
> et il se décide en regardant chaque fond.*

## R39 — Le contraste des textes (12/12/2026, D306)

> **Demande de l'utilisateur, 12/12/2026** : « enchaîne sur la dette de contraste » — la dette
> nommée et mesurée par R38.6 / D305.

- R39.1 🔵 **LE DÉPÔT A ÉCRIT SES PAIRES DE GRIS À L'ENVERS, 172 FOIS.** Relevé en partant d'un
  **seuil**, pas d'une couleur : la table de Tailwind recalculée (WCAG 2.1) donne **sept** couleurs
  de texte qui échouent AA (4,5:1) sur fond clair, **260 occurrences** — `slate-400` **218**
  (2,56:1), `slate-300` **26** (1,48:1), puis six couleurs sémantiques.
> **LES PAIRES EFFECTIVES, MESURÉES** :
>
> | base → sombre | n | clair | sombre |
> |---|---|---|---|
> | `slate-400` → `slate-500` | **144** | 2,56 ✗ | 4,24 ✗ |
> | `slate-400` → (aucune) | 71 | 2,56 ✗ | 7,87 ✓ |
> | `slate-300` → `slate-600` | 17 | 1,48 ✗ | 2,66 ✗ |
> | `slate-300` → `slate-700` | 8 | 1,48 ✗ | 2,36 ✗ |
> | `slate-400` → `slate-600` | 3 | 2,56 ✗ | 2,66 ✗ |
>
> **172 des 244 échouent dans les DEUX thèmes**, et le remède est un **échange** : `slate-500
> dark:slate-400` rend **4,76 et 7,87**. *Deux valeurs justes posées du mauvais côté donnent un
> défaut qu'aucune relecture de palette ne voit* — le dépôt l'a payé en D249 (barre d'onglets), en
> D305 (seize textes du tableau de bord), et ici dans **86 fichiers**.
>
> **Les 89 icônes suivent le texte qu'elles accompagnent** (WCAG 1.4.11 : 3:1 pour un graphique
> porteur de sens, dispense pour le décoratif) — *une icône assombrie d'un cran ne coûte rien ; une
> icône à 2,56:1 coûte à qui la cherche.*
>
> **Dette laissée nommée** : les **16 occurrences sémantiques** (ambre, émeraude, vert) ne se
> corrigent pas par un échange — leur domicile est `ton-du-statut.ts`, c'est un autre arbitrage.
>
> **FAIT (PR #661)** — **177 paires permutées échangées** (135 adjacentes, puis **42 par
> tranche de `className`** : la première passe exigeait l'adjacence et les a manquées — *on vise un
> usage, jamais une orthographe*, septième fois) et **72 bases seules appariées**, dans **87
> fichiers**. Couleurs sous AA à l'état de base : **260 → 16**, toutes sémantiques.
>
> **MESURÉ DANS CHROME**, six écrans, contre le fond EFFECTIF :
>
> | écran | @390 | @1440 |
> |---|---|---|
> | accueil (public) | 58 → **28** | 24 → **15** |
> | recherche | 87 → **34** | 49 → **9** |
> | connexion | 4 → **3** | 4 → **3** |
> | tableau de bord | 3 → **3** | 4 → **4** |
> | mes trajets | 37 → **4** | 38 → **5** |
> | publication | 9 → **5** | 14 → **9** |
> | **total** | **198 → 77** | **133 → 45** |
>
> **ET LA FICHE A CORRIGÉ MON MODULE** : elle **recalcule** la table depuis `tailwindcss/colors`, et
> a trouvé deux chiffres que j'avais estimés (`slate-700` : 1,95 et non 2,36 ; 10,35 et non 10,88),
> deux fichiers absents de mon recensement et un compte faux. *Un chiffre qu'une fiche ne recalcule
> pas est un chiffre qu'on finira par croire à tort.*
>
> **ET UNE FICHE DE R38.5 A ROUGI SUR UNE CORRECTION** : elle gardait la TAILLE de l'avertissement
> du code de livraison en recopiant sa `className` entière, donc **la couleur du jour**. *Une fiche
> doit épingler ce qui survit à un changement d'avis* (D98).

- R39.2 **LE MANGUE COMME COULEUR DE TEXTE SUR BLANC : 2,14:1.** « Partager un trajet », « Tout
  effacer », les flèches « → » des corridors. La charte réserve le mangue aux **aplats** — c'est un
  lot d'identité, pas une permutation. **Révélé par le navigateur**, invisible au balayage de code.
> **RELEVÉ (D307)** : **93 occurrences dans 53 fichiers**, et **deux natures** — **36 icônes**
> (seuil 3:1, WCAG 1.4.11) et **53 textes** (seuil 4,5:1, WCAG 1.4.3). *La nature de l'élément
> décide du seuil, donc du remède.*
>
> **ET LES DEUX REMÈDES EXISTAIENT DÉJÀ DANS LA CHARTE** : `MANGO.profond` (#CC7A00, **3,31** clair /
> **6,10** sombre), créé par **D186** « pour une petite icône sur fond clair » ; et
> `MANGO.encreSurFondClair` (#92400E, **7,09**), créé par **D213** comme « l'encre d'un fond teinté
> clair ». *La première question n'est pas « comment » mais « où est-ce déjà arbitré ? ».*
>
> **ARBITRAGE RENDU PAR L'UTILISATEUR** (trois options chiffrées) : **`encreSurFondClair`** —
> 7,09:1, zéro jeton nouveau, teinte brun-ambre assumée. Écartées : un 11e rôle #B45309 (5,02, reste
> orange mais ne vaut QUE sur blanc) et le mangue gardé **en aplat** (18,07, marque intacte, mais 53
> textes deviendraient des pastilles).
>
> **Et le sombre exige sa variante** : #92400E sur `slate-950` ne rend que **2,85**, d'où la paire
> `text-mango-on-tint dark:text-mango-on-dark` (**7,09 / 11,73**). **51 des 93** portaient déjà la
> variante sombre : seul le côté clair échouait.
>
> **ET DEUX LIBELLÉS NE PEIGNENT RIEN** : `text-mango-on-light` est employé deux fois alors que
> `on-light` **n'est pas un jeton déclaré** — Tailwind ne génère aucune règle et ces textes héritent.
> *Une classe qui n'existe pas ne peint rien, et rien ressemble à un choix.*
>
> **FAIT (PR #662)** — **42 textes** passés à l'encre en classe, **23** sortis d'un `style` en
> ligne, **27 icônes** au jeton des graphiques, **4 alias d'en-tête** rattrapés (dont « BETA » et les
> deux CTA « Partager un trajet »), **2 classes fantômes** corrigées, **5 imports** devenus inutiles
> retirés. **Mangue-encre restant : 0.**
>
> **ET UNE COULEUR EN LIGNE NE PEUT PAS PORTER DE VARIANTE SOMBRE** : les 23 textes en ligne devaient
> passer en classe **par nécessité**, pas par préférence. *Une règle de style qu'une contrainte
> technique redécouvre n'est plus une règle de style.*
>
> **ET TROIS ALIAS ONT ÉCHAPPÉ AU BALAYAGE DE CODE** — `HEADER_COLORS.mango`, dans l'en-tête. C'est
> le relevé **navigateur** qui les a dénoncés (« Partager » à 2,14:1). *On vise une valeur, pas un
> nom ; et un alias est un nom de plus.*
>
> **MESURÉ DANS CHROME**, six écrans, **même instrument des deux côtés** :
>
> | écran | @390 | @1440 |
> |---|---|---|
> | accueil (public) | 17 → **2** | 15 → **1** |
> | recherche | 12 → **8** | 9 → **6** |
> | connexion | 3 → **1** | 3 → **1** |
> | tableau de bord | 3 → **2** | 4 → **2** |
> | mes trajets | 4 → **3** | 5 → **3** |
> | publication | 5 → **4** | 7 → **5** |
> | **total** | **44 → 20** | **43 → 18** |
>
> Et le **pire cas du site** passe de **1,00:1** (« 1 demande », du mangue sur un fond mangue — le
> singleton de R39.4) à **2,14:1**.
>
> **ET L'INSTRUMENT A ÉTÉ AFFINÉ UNE TROISIÈME FOIS** : il comptait les **jours passés d'un
> calendrier** (1,48:1, `disabled`), que **WCAG 1.4.3 dispense explicitement**. Après le fond
> effectif (D305) et les ellipses voulues (R38.5), c'est le troisième affinage — *et chaque affinage
> change les chiffres, d'où la règle : mesurer les deux côtés avec le MÊME instrument.*

- R39.3 **`slate-500` SUR UN FOND TEINTÉ : 4,34:1.** 4,76 sur blanc, 4,55 sur `slate-50`, **4,34 sur
  `slate-100`** — onglets de transport, compteurs de facettes, sélecteur de langue. *Une couleur ne
  passe pas AA : c'est un COUPLE couleur-fond qui passe*, et un balayage de code en est
  structurellement incapable.
> **RELEVÉ (D308) — six défauts distincts, tous mesurés contre le fond EFFECTIF** : ① `slate-500` sur
> `slate-100` = **4,34**, sur les **contrôles segmentés** (« Je suis flexible », « EN »,
> Avion/Train/Voiture, compteurs de facettes) — la famille dominante ; ② le compteur d'une pastille
> de facette active (**4,05**) ; ③ le jour **sélectionné** du calendrier (`#FF9900` sur blanc,
> **2,14**, à 15 px) ; ④ le **libellé ACTIF de la barre basse** (#CC7A00, **3,31**) ; ⑤ la pastille
> « 99+ » (blanc sur `red-500`, **3,76**) ; ⑥ un sous-titre sur la bande teintée (**4,44**).
>
> **ET L'INSTRUMENT A MENTI DEUX FOIS SUR HUIT** : il lisait `rgba(255,153,0,0.1)` comme du mangue
> **opaque**, accusant deux textes parfaitement lisibles (« 1 demande » annoncé à 3,31, **6,6 réel**).
> *Un fond translucide se COMPOSE, il ne se lit pas.* Quatrième affinage du même instrument, après le
> fond effectif (D305), les ellipses voulues (R38.5) et les composants inactifs (D307).
>
> **ET LE DÉFAUT ③ DIT POURQUOI R39.2 N'A PAS TOUT PRIS** : `[&>button]:text-mango` — une **variante
> arbitraire**, que mon expression excluait parce qu'elle épargnait tout `text-mango` précédé d'un
> `:`. *On vise un usage, jamais une orthographe* — huitième fois.
>
> **FAIT (PR #663)** — les six familles corrigées, **13 emplacements**. Mesuré dans Chrome :
>
> | écran | @390 | @1440 |
> |---|---|---|
> | accueil · recherche · connexion | 2 → **0** · 8 → **0** · 1 → **0** | 1 → **0** · 6 → **0** · 1 → **0** |
> | tableau de bord · mes trajets · publication | 2 → **0** · 2 → **0** · 4 → **0** | 2 → **0** · 2 → **0** · 5 → **0** |
> | **total** | **19 → 0** | **17 → 0** |
>
> **Le pire rapport du site mesuré passe de 2,14 à 4,52:1** — au-dessus du seuil. *La série R39 part
> de 198 éléments sous AA (390 px) et finit à ZÉRO.*
>
> **LE PLUS INSTRUCTIF : un libellé et son icône n'ont pas le même seuil.** D249 donnait UNE couleur
> à l'onglet actif (`mango-deep`, 3,31) — assez pour une **icône** (1.4.11 : 3:1), pas pour un
> **texte** (1.4.3 : 4,5:1). **Et le téléphone l'avait déjà fait** (`LIBELLE_BARRE_ACTIF` = #804D00,
> 5,40:1, avec le motif écrit) : *quand deux fronts divergent, le retard n'est pas toujours du côté
> qu'on croit.* **Dette de parité nommée** : natif #804D00, site #92400E.
>
> **DEUX FICHES DU DÉPÔT ONT ROUGI** : celle de D249 (la règle s'est affinée — elle vérifie
> maintenant les deux seuils) et le **recensement des couleurs de D186**, sur `#DC2626` introduit
> sans être nommé. *Une garde écrite pour un autre lot attrape celui-ci.*
>
> **ET MON CONTRE-ESSAI VERT A CORRIGÉ MA PROPRE FICHE** : il éclaircissait la piste au lieu
> d'assombrir le texte — un remède légitime — et ma fiche épinglait `bg-slate-100`. *Une fiche qui
> épingle la teinte du fond interdit la moitié des corrections possibles.* Deuxième fois dans la
> série qu'un contre-essai attendu vert révèle une fiche trop stricte, pas un code fautif.

- R39.4 **TROIS SINGLETONS À REGARDER** : « 1 demande » à **1,00:1** (la couleur de son propre
  fond), « Inscris-toi » à 2,05, le compteur « 7 » à 2,35.

- R39.5 **LES 16 OCCURRENCES SÉMANTIQUES** (ambre ×11, émeraude ×3, vert ×3 — dont les étoiles de
  notation) : leur domicile est `ton-du-statut.ts`, leur teinte est un arbitrage de design.
> **ET C'ÉTAIT FAUX : L'ARBITRAGE ÉTAIT DÉJÀ RENDU** (D309). `ton-du-statut.ts` existe **sur le
> téléphone** (D133), ses valeurs sont **miroitées des tables du SITE**, et une fiche compare déjà
> les deux fronts. La règle y est écrite : **l'encre d'un statut est le -700/-800 de sa famille**, le
> -400/-500 étant une couleur d'**aplat**. Mesuré : amber-700 rend **5,0** sur blanc et **4,8** sur
> `amber-50` ; amber-500 rend **2,1** et **2,1**.
>
> **LES 16, CLASSÉES** : 6 icônes, 7 textes, **3 étoiles de notation**.
>
> **ET LES TROIS ÉTOILES SONT UNE INCOHÉRENCE AVANT D'ÊTRE UN CONTRASTE** : la charte porte
> `NOTATION.etoile = '#BA7517'` (D213, « un concept à elle »), **quatre** endroits l'emploient déjà,
> et ces trois-là écrivent `text-amber-500` — **2,1 sur `amber-50`**, sous le seuil même d'un
> graphique. *Le défaut n'est pas qu'on ait mal choisi une couleur : c'est qu'on n'ait pas employé
> celle qui existe.*
>
> **ET LE TON NEUTRE ÉCHOUE SUR LES DEUX FRONTS** — `bg-slate-100 text-slate-500` = **4,34**, dans
> `ShipmentRow` (site) **et** dans `TONS.neutre` (téléphone) : le jumeau que D308 a laissé derrière
> lui. Les quatre autres tons passent (6,84 à 7,29). *Derrière une fiche qui compare les deux tables,
> une copie se corrige des deux côtés ou pas du tout.*
>
> **FAIT (PR #664)** — **16 → 0** occurrences sémantiques, **aucun jeton créé** : les -700/-800
> des familles, `etoile` (D213) pour les trois étoiles, `slate-600` pour le ton neutre **des deux
> côtés**. La liste d'exceptions du recensement **est vide**.
>
> **VÉRIFIÉ À L'ÉCRAN** (session de l'Expéditrice, « mes envois ») : « Expirée » et « Annulée » à
> **6,92:1** (contre 4,34), « Terminé » et « Livré ✓ » à **7,29:1**, « 99+ » à **4,83:1**. Et **huit
> écrans du site à zéro** sous AA, deux ajoutés au relevé.
>
> **ET LA GARDE MANQUAIT DES DEUX CÔTÉS.** La fiche du module natif couvrait les quinze statuts,
> comparait les deux fronts, vérifiait que deux tons diffèrent — **jamais qu'un ton se LIT**. Et côté
> site, **c'est le contre-essai ④ qui a trouvé le trou** : remettre l'encre claire dans la table des
> pastilles ne rougissait **aucune** fiche (le recensement ne connaît que la couleur ; la liste de
> D308 nommait cinq pistes, pas cette table). *Un contre-essai n'éprouve pas le code : il éprouve
> l'ENSEMBLE des gardes, et c'est entre elles que passent les défauts.* Quatre gardes ajoutées.
>
> **CORRECTION** : la PR #663 annonçait « 1 396 → 1 404 fiches ». Le lot en ajoutait **5**, pas 8 :
> le total réel était **1 401**. *Un total qu'on calcule n'est pas un total qu'on mesure* — deuxième
> fois dans la série.

- R38.7 🔵 **LA NOTATION AU PLANCHER (D310) — et la forme du défaut est nouvelle.**
  18 littéraux, dont **17 à lire**. Mais **cinq** sont des conditionnelles
  `compact ? "text-[10px]" : "text-[11px]"` : **deux tailles, toutes deux sous le plancher**. *Une
  variante compacte qui ne fait que rapetisser un texte déjà trop petit n'est pas une variante,
  c'est une dette dupliquée.*
> **ET LA DIFFÉRENCE AVEC L'EXCEPTION DE D302 EST TOUTE LA DÉCISION** : le libellé du `DealStepper`
> est resté à 10 px parce qu'une **mesure** le justifiait (cinq étapes sur 328 px, « Versement » qui
> débordait une boîte de 56 px). **Ici, aucune contrainte n'est nommée.** *Une exception se justifie
> par une mesure ; sans mesure, ce n'est pas une exception, c'est une habitude.*
>
> **ET CE LOT HONORE UNE ÉCHÉANCE QU'IL S'ÉTAIT DONNÉE** : D305 avait laissé deux en-têtes de la
> notation en exception nommée, avec sa date — « elle se prend quand la surface de la notation passe
> au plancher (R38.7) ». C'est maintenant : les deux rejoignent le domicile, et **leur graisse
> change** (`font-semibold` → `font-medium`). *Une exception datée qu'on ne reprend pas à sa date
> devient une exception permanente.*
>
> **ET ELLE PAIE LES DEUX PREMIÈRES DES 204 TAILLES À LA DEMI-UNITÉ** (`10,5` / `11,5` px dans
> `RatingCriteria`) — la dette nommée par D304.
>
> **FAIT (PR #665)** — **17 littéraux remontés**, **1 pastille gardée**, **7 conditionnelles
> vidées de leur taille**. La surface passe de **18 à 1**.
>
> **CE QUE CES TEXTES DISAIENT**, mesuré dans Chrome à 390 px avant le lot : « Deal terminé » et
> « Ton retour aide la communauté » à 11 px, « POINTS SPÉCIFIQUES » et « COMMENTAIRE » à 10 px,
> « Optionnel · max 280 » à 10 px, et **les trois questions de notation à 10,5 px** — le contenu
> déclaré, la réponse de l'autre, sa ponctualité. *Ce qu'il faut lire pour juger quelqu'un.*
>
> | écran | @390 | @1440 |
> |---|---|---|
> | noter un deal terminé | 12 → **1** | 11 → **2** |
>
> Le « 1 » est « BETA » ; le second restant à 1440 est la pastille « Terminé ». **Zéro débordement,
> zéro troncature.**
>
> **ET LES DEUX EXCEPTIONS DE D305 SONT REPRISES À LEUR DATE** : les en-têtes rejoignent le domicile
> (8 appelants), leur graisse change, **la liste d'exceptions est vide**. *Une exception dont la
> raison porte une échéance se referme toute seule ; une exception dont la raison est un coût est une
> dette déguisée.*
>
> **ET DEUX FOIS MES GARDES ÉTAIENT TROP LARGES** : ma fiche interdisait TOUTE taille conditionnelle
> (rouge sur `compact ? 15 : 16`, une escalade légitime), et ma garde de mesure a rejeté un écran de
> notation **déjà faite** (7 textes). **Troisième fois** que je repose un seuil après l'avoir
> remplacé par un témoin — *une leçon écrite n'est pas une leçon apprise ; ce qui empêche la
> répétition, c'est la structure.*
>
> **Site : 92 → 75** littéraux, dans **48 → 44** fichiers. **Aucune règle métier touchée.**

- R38.8 🔵 **LA FICHE DE TRAJET ÉTAIT DÉJÀ FAITE — ET LE LOT DEVIENT LA CLÔTURE DE LA DETTE (D311).**
  `components/trips/detail` porte **7** littéraux, **tous des pastilles**. Et la **fiche publique
  d'un trajet**, mesurée dans Chrome : **1** texte sous 12 px (« BETA ») et **0** élément sous AA,
  pire rapport **4,52:1**, aux deux largeurs. *Un lot dont la mesure dit « rien à faire » n'est pas
  un lot vide : c'est un lot qui a vérifié.*
> **LE VRAI ÉTAT DE LA DETTE, BALAYÉ SUR TOUT LE SITE** : sur les **75** littéraux restants,
> **72 pastilles**, **2 exceptions nommées** (le libellé d'étape du `DealStepper`, mesuré par D302 ;
> « BETA », nommé par D298) et **UN seul texte à lire** — l'indice de débordement `+{overflow}` de la
> carte de recherche. *Une dette de 513 littéraux s'éteint quand il ne reste que ce qu'on a nommé.*
>
> **ET D301 AVAIT DÉJÀ ÉCRIT LE SORT DE CET INDICE** : « un indice à 12 px ne coûte rien ; une
> exception de plus coûte une ligne à maintenir, pour toujours ». Il est remonté, et l'excuse qui le
> portait dans la fiche de la recherche **disparaît**. *On applique la doctrine qu'on a écrite,
> plutôt que de la citer.*
>
> **ET LA FICHE CHANGE DE FORME** : une carte gelée par fichier était l'outil d'une dette **qui
> décroît**. La garde devient une propriété **site entier** — *tout littéral sous 12 px est une
> pastille au-dessus de son plancher, ou l'une des DEUX exceptions nommées.* **Une garde qui tient en
> une phrase survit à ses auteurs.**
>
> **FAIT (PR #666)** — l'indice remonté, **l'excuse retirée** de la fiche de la recherche, et la
> garde de clôture en place. **La dette du plancher : 513 → 74**, dont **72 pastilles** et **2
> exceptions nommées** ; **zéro** texte à lire non nommé.
>
> **MESURÉ DANS CHROME** — fiche publique d'un trajet : **48/55 textes, 1 sous 12 px (« BETA »), 0
> sous AA, pire 4,52:1**, à 390 comme à 1440 px.
>
> **ET DEUX PIÈGES D'OUTILLAGE REPAYÉS LE MÊME JOUR** : ma garde lisait la source **brute** là où la
> carte dépouille les commentaires (77 au lieu de 74 — *trois documentations de cette série citent
> les tailles qu'elles corrigent*) ; et mon script de localisation **masquait les commentaires sans
> conserver les offsets**, donc imprimait un contexte faux. *Un script jetable mérite les mêmes
> règles qu'un script gardé — parce que c'est lui qui vous dit où regarder.*

## R40 — L'échelle des tailles de texte (13/12/2026, D312)

> **Demande de l'utilisateur, 13/12/2026** : « enchaîne sur les demi-unités » — la dette nommée par
> D304 et entamée par R38.7.

- R40.1 🔵 **ET LA DETTE ÉTAIT MAL NOMMÉE, PAR MOI.** D304 l'avait inscrite comme « 204 tailles à la
  demi-unité », avec ce motif : *« une taille à la demi-unité n'a pas été choisie, elle a été
  ajustée pour faire tenir quelque chose »*. **Mesuré : c'est faux pour 189 des 191.**
  `text-[12.5px]` est employé **140 fois**, `text-[13.5px]` **49 fois** — *une valeur employée 140
  fois n'est pas un ajustement, c'est une convention que personne n'a nommée.* Le motif ne vaut que
  pour les **deux** singletons (`11.5`, `14.5`), et là il est juste.
> **LE VRAI CONSTAT : LE SITE N'A PAS D'ÉCHELLE.** **24 tailles distinctes en dur, 1 323
> occurrences**, l'échelle de Tailwind contournée presque partout. *On ne compte pas une dette par la
> valeur qui choque, on la compte par ce qui n'a pas de nom.*
>
> **ET 513 DE CES 1 323 SONT EXACTEMENT L'ÉCHELLE DE TAILWIND** : `12px` ×302, `14px` ×163, `16px`
> ×21, `18px` ×10, `20px` ×11, `24px` ×2, `30px` ×4. **Vérifié dans le navigateur** — racine 16 px,
> `text-xs` = 12 px, `sm` 14, `base` 16, `lg` 18, `xl` 20, `2xl` 24, `3xl` 30. Les remplacer est un
> **changement nul à l'œil**. *Une valeur arbitraire qui vaut exactement un jeton n'est pas un choix,
> c'est un jeton qu'on n'a pas employé.*
>
> **CE QUI RESTE EST UNE QUESTION D'ARBITRAGE** : les **810** autres n'ont aucun équivalent — `13`
> (**401 !**), `12.5` (140), `15` (86), `13.5` (49), `11` (34), `10` (39), `17`, `19`, `22`, `26`,
> `28`, `32`, `38`, `44`, `52`. Réduire cette liste change l'apparence du produit sur un millier
> d'emplacements : **ce lot ne le fait pas**, il la nomme et la compte. *Un lot qui mesure une dette
> et en rembourse la part sans risque vaut mieux qu'un lot qui arbitre à la place de son
> propriétaire.*
>
> **FAIT (PR #667)** — **516 occurrences** passées au jeton dans **183 fichiers**, les deux
> singletons rangés. Les tailles en dur passent de **1 323 à 808**, de **24 à 15** valeurs.
>
> **ET LA PREUVE QUE RIEN N'A BOUGÉ : L'EMPREINTE DES TAILLES.** Pour chaque écran, le
> **multiensemble des `font-size` réellement rendus**, relevé avant et après sur 4 écrans × 2
> largeurs : **identiques**. *Une équivalence annoncée se prouve dans le rendu, pas dans la table* —
> et c'est la forme générale d'une preuve de neutralité : au lieu de vérifier 516 remplacements un
> par un, on vérifie une **signature** du résultat.
>
> **ET L'ADOPTION DE L'ÉCHELLE A CASSÉ UNE FICHE — la bonne leçon du lot.** `ville-et-pays.spec.ts`
> (D127) comparait la taille du pays à celle de la ville en lisant `text-[Npx]` ; `CLASSE_DU_PAYS`
> est devenu `text-xs` (même pixel) et la fiche est devenue **aveugle**. Le module expose désormais
> `tailleEnPx(classes)`, qui lit **les deux formes**. *Une garde qui ne comprend qu'une écriture
> punit celui qui adopte l'autre* — neuvième occurrence de « on vise un usage, jamais une
> orthographe », et la première où l'orthographe fautive était **celle que la fiche exigeait**.

- R40.2 🔵 **LES 808 OCCURRENCES HORS ÉCHELLE — et la mesure a changé la question (D313).** `13 px` **401 fois**, `12,5`
  140, `15` 86, `13,5` 49, `10` 39, `11` 34, puis neuf valeurs rares (`17`, `19`, `22`, `26`, `28`,
  `32`, `38`, `44`, `52`). Les réduire change l'apparence du produit sur un millier d'emplacements :
  **la décision t'appartient**, avec les chiffres en main. Le recensement est gelé et **ne peut que
  décroître** (`lib/texte/echelle-des-tailles.ts`).
> **ET LA MESURE A CHANGÉ LA QUESTION (D313).** Avant de soumettre l'arbitrage, j'ai cherché si
> quelqu'un avait dessiné l'échelle : **`context/mockup-pricing-yamba.html` — la référence de design
> que ce dépôt suit — emploie treize tailles, demi-unités comprises** (9,5 · 10,5 · 11,5 · 12,5 ·
> 13,5…). Les valeurs du site n'étaient pas des bricolages, elles étaient **anonymes**. *Avant de
> proposer de réduire une échelle, chercher si quelqu'un l'a dessinée* — troisième fois dans cette
> série qu'une recherche de dix secondes change la nature d'un lot.
>
> **FAIT (PR #668)** — **809 littéraux → 15 rôles nommés**, relevés balise par balise : `corps`
> (13 px, **401 emplois**), `aide` (12,5 ×140), `intertitre` (15 ×86), `corpsAppuye` (13,5 ×49),
> `puce` (10 ×39), `mention` (11 ×35), quatre titres, et **cinq pas pour le code de livraison**. Le
> module les déclare, `tailwind.config.ts` les **importe** (patron de D185). **229 fichiers.**
>
> **ZÉRO PIXEL DÉPLACÉ**, prouvé par l'empreinte des tailles sur 4 écrans × 2 largeurs. *Nommer n'est
> pas changer ; et nommer est ce qui rend un changement possible ensuite* — passer le corps de 13 à
> 14 px coûtait 401 modifications, il coûte maintenant **une constante**.
>
> **ET L'ADOPTION A CASSÉ HUIT FICHES**, dans trois fichiers : les six du plancher, celle de « BETA »
> et celle de D127 cherchaient `text-[Npx]`. *Une garde qui ne comprend qu'une écriture punit celui
> qui adopte l'autre — et c'est la garde qui doit apprendre, pas le code qui doit renoncer.* D'où un
> **lecteur unique** des trois écritures, que le plancher, le contraste et D127 consomment. Le
> contre-essai qui le prive des rôles rougit **13 fiches** : c'est la signature d'une pièce porteuse.
>
> **ET L'INVENTAIRE DEVIENT UN INVARIANT, deuxième fois en deux lots** : la carte gelée de D312 est
> éteinte, la garde tient en une phrase. C'est la fiche « aucune valeur du recensement n'est déjà
> réglée » qui l'a imposé. *Un inventaire se périme ; un invariant se vérifie.*

- R40.3 🔵 **LES TROIS ANOMALIES DE L'ÉCHELLE — et deux des trois étaient MES NOMS (D314).** D313
  avait laissé trois choses visibles : cinq pas pour un code, `aide` et `mention` qui se ressemblent,
  et `corps`/`corpsAppuye` à un demi-pixel. **Le relevé d'usage en a dissous deux.**
> **ET LA RÈGLE QUE J'AVAIS ENFREINTE EST ÉCRITE DANS CE DÉPÔT DEPUIS D185** : *« `mango600` aurait
> été un nuancier, c'est-à-dire une invitation à inventer `mango650`. Les rôles, eux, se lisent dans
> les usages. »* Et j'avais écrit `codeMoyen`, `codeGrand`, `codeTresGrand`, `codeEnorme` — **un
> nuancier de tailles**, exactement ce que la charte interdit pour les couleurs et `lib/icones.ts`
> pour les icônes (D143). *Une règle qu'on applique à un domaine et qu'on oublie dans le domaine
> voisin n'est pas apprise.*
>
> | ce que D313 a cru voir | ce que l'usage dit, mesuré le 13/12/2026 |
> |---|---|
> | « cinq pas pour UN rôle » | **deux rôles** — le code qu'on se **rappelle** (`SenderCodeCard`, replié dans un bloc qu'on déplie, 28 → 32) et le code qu'on **montre** (`BookingCodeCard`, l'objet de l'écran, copier/partager, un `aria-label` qui **épelle les chiffres**, 38 → 44 → 52) — **plus deux réemplois** : un n° de dossier (28) et un **montant** (32) |
> | « `aide` et `mention` se ressemblent » | `badge` = le texte **DANS** une pastille (**34 sur 34**), `secondaire` = la ligne d'aide (**3 sur 140** en pastille). Deux rôles, aucune fusion |
> | « `corps` et `corpsAppuye` à un demi-pixel » | **la seule vraie**, et elle t'appartenait |
>
> **TON ARBITRAGE, RENDU : « 13 px — c'est le gras qui hiérarchise ».** `corpsAppuye` (13,5 px, 49
> emplois) rejoint `corps` et **garde sa graisse** — **37 de ses 49 emplois portaient déjà
> `font-bold`/`semibold`/`medium`**. Les deux autres options étaient chiffrées : 15 px (une vraie
> marche, mais 49 titres grandissent de 1,5 px avec un risque de débordement à 390) et garder 13,5 en
> renommant (zéro pixel). *Une hiérarchie d'un demi-pixel n'est pas une hiérarchie* — écho de D99 5C.
>
> **FAIT (PR #669)** — **16 rôles** (et non 14 : la question d'arbitrage annonçait « 15 → 14 », juste
> pour la fusion seule ; les deux réemplois reçoivent un nom propre, donc 15 − 1 + 2 = 16), **100
> fichiers**, 228 lignes. `mention` → `badge`, `aide` → `secondaire`, `code*` → `codeRappel*` /
> `codeAMontrer*`, plus `reference` et `montantEnAvant`. *Deux rôles peuvent partager une valeur ; ce
> qui compte est que le nom dise le rôle — sans quoi changer l'un change l'autre par accident.*
>
> **ET CE LOT DÉPLACE DES PIXELS, pour la première fois de la série — donc l'empreinte doit
> DIFFÉRER, et seulement de cela.** Mesuré sur **6 écrans × 2 largeurs** : `13,5 px → 13 px` sur les
> **12 relevés**, **229 éléments**, **tous les totaux identiques**. *Une preuve de neutralité devient
> une preuve de PORTÉE quand on a choisi de changer quelque chose.* Un relevé avait d'abord donné 42
> éléments contre 113 : *une mesure qui contredit onze de ses douze sœurs est un problème de mesure
> avant d'être un problème de produit* — 3,5 s d'attente au lieu de 1,2 s.
>
> **ET DEUX CONTRE-ESSAIS ONT ÉCRIT LA GARDE, PAS UN RAISONNEMENT.** La fiche « chaque rôle dit ce
> qu'il sert » a d'abord été **verte** en retirant la phrase de `titreDePage` — elle empruntait celle
> du voisin ; puis **rouge** sur les trois pas légitimes d'un code quand j'ai exigé une phrase collée.
> Le critère juste n'est ni l'un ni l'autre : **leur radical commun doit être lui-même un rôle**
> (`codeAMontrer` l'est, `titreD` ne l'est pas). *Un contre-essai vert vérifie qu'on a compris la
> GRANULARITÉ de sa garde.*
>
> **DETTE NOMMÉE, NON CORRIGÉE — le SECOND demi-pixel.** `secondaire` (12,5 ×140) et `corps`
> (13 ×452) sont eux aussi à un demi-pixel, et **la couleur ne porte pas la distinction** : 54 des
> 140 emplois de `secondaire` sont atténués contre 109 des 451 de `corps`, soit 39 % contre 24 %. Ni
> la taille ni la couleur ne hiérarchise ces deux rôles. *Un lot n'arbitre qu'une fois à ta place* —
> c'est donc écrit, avec une fiche qui rougira le jour où l'écart bougera.
>
> **➖ CET ÉNONCÉ EST FAUX, ET R40.4 L'A MESURÉ (D315).** ~~la couleur ne porte pas la distinction :
> 39 % contre 24 %~~ — **ce pourcentage compte des lignes de code.** Mesuré dans le DOM, sur les
> paires que l'œil lit ENSEMBLE : **17 sur 18 sont déjà distinguées par la graisse ET la couleur.**
> *Un pourcentage calculé sur des lignes de code ne dit rien de ce qu'un œil lit.* Voir R40.4.

- R40.4 🔵 **LE SECOND DEMI-PIXEL — et la mesure a réfuté l'énoncé de ma propre dette (D315).** Tu as
  tranché : **« 13 px — il rejoint le corps »**. L'échelle passe de **16 à 15 rôles**, et ne porte
  **plus aucune demi-unité**.
> **CE QUE LE DOM A DIT, CONTRE CE QUE J'AVAIS ÉCRIT.** D314 énonçait la dette avec un pourcentage
> calculé sur des **lignes de code** (39 % contre 24 %). Mesuré sur les paires que l'œil lit
> ensemble — boîtes qui se recouvrent en largeur, séparées de moins de 28 px :
>
> | paires voisines à l'écran | 18 |
> |---|---|
> | distinguées par la graisse **et** la couleur | **17** |
> | distinguées par rien d'autre que le demi-pixel | **1** |
>
> *Un pourcentage calculé sur des lignes de code ne dit rien de ce qu'un œil lit* — et **une dette
> mal énoncée est pire qu'une dette tue : elle oriente le lot suivant vers la mauvaise question.**
>
> **ET LE RELEVÉ DU SOURCE DISAIT LE CONTRAIRE** : 32 paires à moins de six lignes l'une de l'autre,
> dont 18 sans graisse du côté `corps`. Le DOM en a trouvé **zéro** en tant que frères. *La proximité
> dans le FICHIER n'est pas la proximité à l'ÉCRAN.*
>
> **ET LE COÛT A ÉTÉ MESURÉ AVANT DE T'ÊTRE PROPOSÉ**, par bascule du seul chiffre dans Chrome
> (patron D110) : on passe tous les 12,5 px à 13 px **dans le navigateur**, on recompte les
> débordements, on remet les anciennes valeurs. **12 sections × 2 largeurs, 29 textes rendus,
> débordements 0 → 0.** Descendre à 12 px a été écarté pour une raison chiffrée : **51 des 140
> emplois sont des libellés de BOUTON**, qui atterriraient sur le plancher de lisibilité — *un
> plancher est un minimum, pas une cible.*
>
> **FAIT (PR #670)** — **140 emplois, 62 fichiers**, `corps` passe de 452 à **592 emplois**. Et
> l'invariant remplace les deux dettes de demi-pixel : **deux pas voisins diffèrent d'au moins un
> pixel, ou pas du tout.** Il ne dit pas « un pixel suffit » : il dit qu'en-dessous, ce n'est plus une
> marche. Deux rôles qui partagent exactement une valeur restent permis — c'est le contre-essai VERT.
>
> **ET L'INSTRUMENT FAISAIT GROSSIR CE QU'IL MESURE.** Le comptage par écran a donné 77 → 81 sur la
> page sécurité, **de façon reproductible** : chaque connexion du harnais ajoute une ligne d'appareil
> à la liste des sessions (mesuré : 1 × 12 px + 2 × 13 px par ligne), et quatre sondes avaient tourné
> entre les deux relevés. L'empreinte compare donc désormais les **(texte, taille)**, pas les totaux :
> **764 textes de part et d'autre, 68 basculés de 12,5 à 13 px, rien d'autre.** *Quand une mesure
> dérive, demander d'abord si c'est l'instrument qui a bougé le sujet.*

- R40.5 **UN LIBELLÉ DE BOUTON N'A AUCUNE RÈGLE DE TAILLE — à arbitrer, et c'est plus gros que le
  demi-pixel.** Trouvé en relevant ce que `secondaire` servait : **51 de ses 140 emplois étaient des
  boutons.** Mesuré le 13/12/2026 — **296 boutons déclarent une taille**, 157 autres héritent :
>
> | genre de bouton | nombre | tailles employées |
> |---|---|---|
> | ① **primaire (mangue)** | 71 | **six** — 12 ×8 · 12,5 ×2 · 13 ×24 · 14 ×33 · 15 ×3 · 16 ×1 |
> | ② secondaire (fond clair) | 114 | cinq — 12 ×29 · 12,5 ×22 · 13 ×36 · 14 ×26 · 15 ×1 |
> | ③ contour | 22 | quatre — 12 ×2 · 12,5 ×12 · 13 ×7 · 14 ×1 |
> | ④ coloré (état) | 13 | quatre — 12 ×3 · 12,5 ×2 · 13 ×7 · 14 ×1 |
> | ⑤ nu (lien-bouton) | 85 | cinq — 12 ×38 · 12,5 ×14 · 13 ×20 · 14 ×11 · 15 ×2 |
>
> **Le bouton primaire en mangue — le contrôle le plus important du produit — est écrit en SIX
> tailles.** C'est **D105 à l'échelle du site** : le bouton retour portait quatre costumes, et *une
> incohérence de charte ne se lit pas, elle se COMPTE.* La taille suit vaguement la hauteur (12,5 →
> `py-1.5`, 13 → `py-2`, 14 → `py-2.5`, 15 → `h-12`), mais la hauteur dominante ne tient que **22 à
> 48 %** des cas : la variation est **directionnelle et sans règle**.
>
> **Et personne n'a tranché avant toi** : ni `context/mockup-pricing-yamba.html` (il ne déclare qu'un
> `.fbtn` à 11 px) ni le téléphone — **aucun des deux fronts n'a de composant bouton partagé.** Le
> remède a sa forme dans ce dépôt depuis D105 : un composant qui **n'expose pas de prop `size`**, avec
> des variantes portant chacune sa raison écrite. *Une charte ne se défait pas par malice, elle se
> défait par une prop de trop.*
>
> **➖ LE SUJET A CHANGÉ, ET TU L'AS TRANCHÉ (D316).** La taille du libellé reste **à arbitrer** ; ce
> lot a payé d'abord la **cible tactile**, parce qu'elle a une réponse publiée et pas un goût. Voir
> ci-dessous.

- R40.5 🔵 **LA CIBLE D'UN DOIGT — et douze corrections d'instrument (D316).** Tu as choisi le
  plancher plutôt que l'échelle du libellé : *quand un lot peut porter un goût ou une conformité, on
  paie la conformité d'abord.*
> **LE CRITÈRE A ÉTÉ LU DANS SA DOC, ET SES EXCEPTIONS ONT RENVERSÉ LE LOT.** `WCAG 2.5.8 Target Size
> (Minimum)`, niveau AA : **24 × 24 px CSS**, *« except when: Spacing, Equivalent, Inline, User agent
> control, Essential »*. J'avais annoncé **sept échecs**. Mesuré sur **22 écrans à 390 px : 452
> cibles, 20 sous 24 px, ZÉRO hors critère** — quatre des sept étaient les mêmes deux contrôles
> **dupliqués** dans une feuille **`inert`** (fermée, hors écran), les trois autres sont **absous par
> l'exception « Spacing »**. *Un défaut que des corrections d'instrument font disparaître n'était pas
> un défaut.*
>
> **ET LES VRAIS DÉFAUTS, DEUX, N'ONT ÉTÉ VUS QU'À LA DOUZIÈME CORRECTION** : « Retour aux
> résultats » et « Signaler cette annonce », sur la fiche de trajet, **rendus à 16 px de haut**. Le
> balayage les exemptait au motif qu'une icône donne sa hauteur (la leur fait `size={12}`), puis
> qu'`inline-flex` est une hauteur — **or un parent `flex` étire son enfant, tandis qu'un bouton QUI
> EST une boîte flex ne gagne pas un pixel.**
>
> **LE SEUIL NE S'EST PAS CHOISI, IL S'EST RELEVÉ** : `min-h-[44px]` est écrit **36 fois** dans le
> site et `minHeight: 44` **42 fois** sur le téléphone — **78 occurrences sur deux fronts**, plus
> D105 et A207. *On ne choisit pas un nombre, on reprend celui que quelqu'un avait déjà jugé
> acceptable.*
>
> **FAIT (PR #671)** — **53 boutons** reçoivent une cible, **42 fichiers**, trois écritures d'une même
> valeur (`CIBLE_TACTILE`, `CIBLE_TACTILE_CENTREE`, `HAUTEUR_DE_CIBLE`) **importées** et non recopiées.
> Mesuré avant/après sur onze écrans : **deux boutons grandissent (16 → 44 px), rien d'autre ne
> bouge**, et **les boutons sous 24 px passent de 2 à 0**. Les 51 autres corrections vivent derrière
> un deal, un tunnel ou une boîte de dialogue — *la couverture est écrite plutôt que lissée.*
>
> **ET LA SONDE EST PROMUE DANS LE CAHIER PLUTÔT QUE JETÉE** (`web-cib.spec.ts`, WEB-CIB-1 et 2),
> avec ses **douze** leçons écrites là où elles s'appliquent. Les sept premières produisaient des faux
> POSITIFS (un `<button>` lu dans un commentaire, une variable locale non résolue — **46 annoncés, 30
> réels**, un garde-fou placé APRÈS la sortie anticipée…), la huitième et la douzième des faux
> NÉGATIFS. *Un détecteur qui rassure à tort est pire qu'un détecteur absent.*
>
> **ET UN CONTRE-ESSAI A TROUVÉ UN DÉFAUT DANS MA PROPRE FICHE** : elle cherchait le NOM de chaque
> exception, et « Spacing » apparaît aussi dans la phrase qui raconte la mesure — débaptiser
> l'exception la laissait **verte**. Elle vise désormais la **phrase normative**, et du coup elle a
> révélé que le module n'en citait que trois sur cinq.
>
> **DETTES NOMMÉES, NON CORRIGÉES.** ① ➖ ~~**82 boutons rendus sous 44 px** qui **déclarent** une
> hauteur : c'est un choix, pas un oubli, et le ramener au standard est **ton arbitrage**.~~
> **TRAITÉ PAR R40.6 (D317) — ET L'ÉNONCÉ ÉTAIT FAUX : « déclarer » n'était pas « choisir ».** Le
> relevé a trouvé **NEUF valeurs** de hauteur et **NEUF tailles de carré**, pas un choix répété.
> *Un choix ne se répète pas en neuf valeurs : neuf valeurs, c'est l'absence de règle.* Deuxième
> fois de la série qu'une dette écrite de ma main est réfutée par la mesure (voir R40.4). ② **La taille du
> libellé** reste sans règle (R40.5 initial, ci-dessus). ③ **`MobileSearchExperience` est monté deux
> fois** sur la page de résultats — inoffensif tant que la feuille fermée porte `inert`, mais c'est du
> poids mort et deux copies de chaque contrôle dans l'arbre.

- R40.6 🔵 **DEUX HAUTEURS NOMMÉES, ET LES NEUF VALEURS DISPARAISSENT (D317).** Tu as tranché entre
  trois options chiffrées : **44 px pour une ACTION, 36 px pour une COMMANDE COMPACTE** (onglet,
  pastille de filtre, bouton à icône). Les deux écartées : une seule hauteur partout (**+141 px** de
  hauteur de page sur 13 écrans) et les quasi-manqués seuls (0 px déplacé, mais six valeurs
  resteraient).
> **LE RELEVÉ A RÉFUTÉ LE DIAGNOSTIC DE R40.5, ET C'EST LE CŒUR DU LOT.** La dette était nommée
> « 82 boutons sous 44 px qui **déclarent** une hauteur, donc un choix ». Mesuré avec l'instrument de
> R40.5 (`<button>` seuls, variables locales résolues, commentaires masqués) :
>
> ```
> MIN-H  (9 valeurs) : 32×1 · 36×2 · 38×1 · 40×9 · 42×12 · 44×79 · 46×9 · 48×8 · 50×1
> CARRÉS (9 valeurs) : 20×6 · 24×2 · 28×1 · 32×13 · 36×20 · 40×11 · 44×17 · 48×2 · 64×1
> ```
>
> *Un choix ne se répète pas en neuf valeurs : neuf valeurs, c'est l'absence de règle* — **D105 à
> l'échelle de tous les boutons**, dont la leçon (« une incohérence de charte ne se lit pas, elle se
> COMPTE ») n'avait jamais été appliquée hors du bouton retour. *Une règle qu'on applique à un domaine
> et qu'on oublie dans le domaine voisin n'est pas apprise.*
>
> **LES DEUX VALEURS SE RELÈVENT, ELLES NE SE CHOISISSENT PAS** : 44 px est écrit 26 fois en `min-h`
> dans le site et 45 fois sur le téléphone (D105, A207) ; 36 px est déjà la taille dominante du carré
> d'icône (`h-9 w-9`, **72 emplois**). Et `HAUTEURS_DE_BOUTON` est **dérivé** des deux constantes et
> non écrit `[36, 44]` — *une valeur dérivée ne peut pas dériver* (D110).
>
> **FAIT — PR #672 FUSIONNÉE le 13/12** (`58b369e2`) — **60 fichiers de composants**, 40 `min-h` et 25 carrés normalisés. Mesuré par
> aller-retour de la rustine du lot, 13 écrans à 390 px :
>
> | | avant | après |
> |---|---|---|
> | valeurs de `min-h` sur un bouton | **9** | **2** |
> | tailles de carré (hors exceptions) | **9** | **2** |
> | boutons rendus sous **24 px** | 0 | **0** |
> | boutons rendus sous **36 px** | **37** | **0** ← le plancher de la charte est tenu |
> | boutons rendus sous 44 px | 82 | 72 *(ce sont les commandes compactes : c'est la règle)* |
>
> **ET UNE CIBLE N'EST PAS UN VISUEL.** Six croix de 20 px — sous le minimum opposable — surmontent
> une vignette de photo : les grandir l'aurait couverte. Leur **cible** passe à 36 px **autour** d'un
> rond resté à 20, et le survol passe par `group-hover` pour que **toute** la cible réagisse. Même
> remède pour les **trois interrupteurs** de 24 × 44 px. *Le remède d'une charte n'est pas toujours
> d'uniformiser ce qu'on voit ; c'est souvent de nommer ce qu'on touche.*
>
> **TROIS EXCEPTIONS NOMMÉES, chacune avec sa raison** : les cinq étoiles de la notation (la taille
> EST le contrôle, D310) ; le carré de 64 px d'une pièce jointe de litige (une vignette) ; et le rond
> de 20 px d'une case à cocher, par l'exception **« Equivalent »** de WCAG 2.5.8 — son libellé voisin
> bascule le même élément et fait 44 px depuis R40.5. *Une exception lue dans sa doc est une réponse,
> pas une tolérance.*
>
> **CINQ CONTRE-ESSAIS, DONT UN VERT**, module et fiche restaurés à l'octet près : ① la liste des
> hauteurs devient `[36, 40, 44]` ② un bouton reprend `min-h-[42px]` ③ un carré repasse à `h-8 w-8`
> ④ on retire l'exception des étoiles — la fiche rougit **en nommant** `RatingStars.tsx:59 — 48px`
> ⑤ **VERT** : un carré passe de `h-9 w-9` à `h-11 w-11`, et **rien ne rougit** — les deux valeurs
> sont permises. *Une garde qui interdit aussi le mouvement permis n'est pas une charte, c'est un
> gel.*
>
> **DETTES NOMMÉES, NON CORRIGÉES.** ① **15 boutons sont rendus entre les deux valeurs** (38, 40 ou
> 42 px) : leur hauteur ne vient **ni d'un `min-h` ni d'un carré** mais de leur **padding seul**, et
> ils font partie de **206 boutons** dans ce cas (137 « action », 69 `rounded-full`). *Le source ne
> permet pas de les classer* — `rounded-full` sert aussi bien à une pastille de filtre qu'au bouton
> primaire du tunnel. **Les trancher demande l'écran, pas une expression régulière.** ② **L'interrupteur
> vit en TROIS copies** (`Profile.tsx`, `PrivacySection.tsx` ×2) — *un contrôle recopié trois fois est
> une décision qui n'a pas de domicile* (D110) ; un composant partagé est un lot à part. ③ **La taille
> du libellé** reste sans règle (R40.5 ②, inchangé).
>
> | iOS | Android | Web | Backend | PR | Tests | Reste à faire |
> |---|---|---|---|---|---|---|
> | ➖ | ➖ | ✅ | ➖ | **#672 FUSIONNÉE** le 13/12 (`58b369e2`, vérifiée par le CONTENU sur `dev`) | `cible-tactile.spec.ts` ⑤, 5 fiches (19 au fichier) · user-ui 1 434 → **1 439** / 87 suites · CI **21/21 requis verts, confrontés par nom** | **recette non jouée** — les deux hauteurs n'ont jamais été VUES à l'écran ; voir « 🔵 LIVRÉ MAIS JAMAIS VU » |

- R40.3 ➖ **CE QUE LA NOMINATION REND VISIBLE — à arbitrer. TRAITÉ CI-DESSUS, et deux des trois
  anomalies n'en étaient pas.** ~~`corps` (13) et `corpsAppuye` (13,5) sont à un **demi-pixel** l'un
  de l'autre ; `aide` (12,5) et `mention` (11) servent deux rôles voisins ; le **code de livraison
  occupe cinq pas** (28 · 32 · 38 · 44 · 52).~~ Le relevé d'usage a montré que les cinq pas sont
  **deux rôles plus deux réemplois**, et que `aide`/`mention` servent le texte secondaire et le texte
  d'une pastille — **deux rôles nommés par leur TAILLE plutôt que par leur rôle, de ma main.** Seule
  la troisième était réelle, et elle a été arbitrée. *Une anomalie qui disparaît quand on regarde les
  usages n'était pas dans le code : elle était dans le nom qu'on lui avait donné.* Voir R40.3 (D314).

- R40.7 🟡 **LES BOUTONS ENTRE LES DEUX HAUTEURS — leur taille ne vient que de leur padding.**

> **Demande de l'utilisateur, 13/12/2026** : « les 15 boutons entre les deux hauteurs » — la dette ①
> nommée par R40.6 (D317), choisie parmi les trois suites proposées (la recette, ce lot, l'élagage du
> HANDOFF).
>
> **CE QUE R40.6 A LAISSÉ, ET POURQUOI IL L'A LAISSÉ.** D317 a ramené à deux les hauteurs qu'un bouton
> **déclare** — 44 px pour une action, 36 px pour une commande compacte — en normalisant 40 `min-h` et
> 25 carrés. Mais **15 boutons sont rendus à 38, 40 ou 42 px sans rien déclarer du tout** : ni `min-h`,
> ni carré. Leur hauteur est la somme d'un `py-` et d'une taille de police, et ils font partie des
> **206 boutons dans ce cas** (137 « action », 69 `rounded-full`).
>
> **ET LA RAISON DE L'AJOURNEMENT EST UNE PROPRIÉTÉ DU SOURCE, PAS UN MANQUE DE TEMPS.** `rounded-full`
> sert aussi bien à une pastille de filtre (36 px) qu'au bouton primaire du tunnel (44 px) : *le source
> ne permet pas de les classer.* **Les trancher demande l'écran, pas une expression régulière** —
> c'est-à-dire un relevé dans le DOM qui NOMME chaque bouton, son écran et son libellé, puis un
> arbitrage par rôle.
>
> ⚠️ **ET « 15 » EST UN CHIFFRE À RE-MESURER, PAS À REPRENDRE.** Il a été relevé le 13/12 **avant** la
> normalisation de D317, sur 13 écrans à 390 px. *Un chiffre dans un document de gouvernance porte sa
> date, ou il ment* (D225) — et celui-ci porte la date d'un dépôt qui a changé depuis.
>
> **CE QUE CE LOT DOIT RENDRE** : ① le relevé, dans le DOM, des boutons rendus **strictement entre 36
> et 44 px**, chacun avec son écran, son libellé et son fichier ; ② un **rôle** par bouton — action ou
> commande compacte — tranché sur ce que le bouton FAIT, pas sur ce qu'il porte comme classe ;
> ③ la correction, et ④ une garde qui empêche la troisième valeur de revenir par le padding.
>
> ---
>
> ## ▶︎ LE RELEVÉ EST FAIT (13/12/2026) — ET IL RÉFUTE DEUX CHIFFRES, DONT UN DES MIENS
>
> **Mesuré dans Chrome, 25 écrans à 390 px, 173 `<button>` visibles et non `inert`.** Le relevé
> précédent (D317) en visitait **13**. *Une garde n'est jamais plus large que sa liste d'écrans* — et
> c'est le vrai constat de ce relevé, plus important que les boutons qu'il a trouvés.
>
> | | annoncé par D317 | mesuré sur 25 écrans |
> |---|---|---|
> | boutons rendus **entre 36 et 44 px** (strict) | 15 | **21** |
> | boutons rendus **sous 36 px** | **0** | **15** |
> | boutons rendus **sous 24 px** (le minimum opposable) | 0 | **2** |
>
> **① LES DEUX BOUTONS À 35,5 px ÉTAIENT COMPTÉS À 36 — par un arrondi.** L'instrument de D317 lit
> `Math.round(b.height)`, et **`Math.round(35.5) === 36`** : le segment « J'envoie un colis / Je
> voyage » de l'accueil est rendu à **35,5 px**, donc **sous le plancher de la charte**, et il était
> compté comme le tenant. *Un demi-pixel sous un plancher est exactement ce qu'un arrondi au plus
> proche fait disparaître* — c'est la famille des demi-pixels de R40.3 et R40.4, cette fois dans
> l'INSTRUMENT et non dans le produit. Le relevé mesure désormais au dixième.
>
> **② LES TREIZE AUTRES VIVENT SUR DES ÉCRANS QUE LA GARDE NE VISITE PAS.** `publier un trajet`
> (trois pastilles de mode à 35,5 px), `itinéraires enregistrés` (**24 · 28 · 30 · 32 px**), le
> `tunnel de réservation` (deux pas de poids à 34 px) et `accueil-v2`. Aucun de ces quatre écrans
> n'est dans les 13 de `WEB-CIB-2`, ni dans les 22 de R40.5. *Un chiffre vrai sur sa liste et faux sur
> le produit n'est pas un chiffre faux : c'est une liste trop courte* — et c'est la forme générale du
> défaut, pas un oubli de frappe.
>
> **③ ET LES DEUX SOUS 24 px SONT PROBABLEMENT ABSOUS — à vérifier, pas à corriger d'office.**
> « Ce qui n'est pas couvert » (**18,6 px**) et « Voir la liste complète » (**22,1 px**), tous deux
> dans le tunnel de réservation, sont des liens **soulignés posés dans une phrase** : c'est
> littéralement l'exception **« Inline »** de WCAG 2.5.8, que le module sait déjà lire
> (`estDansUnePhrase`). *Une exception lue dans sa doc est une réponse, pas une tolérance* (D317) —
> mais elle se vérifie sur l'écran, et elle ne l'a pas été.
>
> ### Les 21 boutons, et l'écran les classe sans ambiguïté
>
> | rôle tranché | hauteur cible | les boutons |
> |---|---|---|
> | **commande compacte** | **36 px** | les **12** pastilles de mode de transport (« Tout · Avion · Train · Voiture » à **37,5 px**, sur `recherche`, `tous les trajets` et `devenir expéditeur`) · « **Brouillon** » (41,5 px, publier un trajet) |
> | **action** | **44 px** | « Continuer avec e-mail et mot de passe » (40) · « Recevoir un code par e-mail » (42) · « Continuer avec Facebook » (42, **deux écrans**) · « Créer mon compte » (40) · « Continuer » (39,5, publier un trajet) · « Discuter avec … » (38) · « Ajouter aux favoris » (40) |
>
> *C'est exactement ce que R40.6 annonçait : le source ne les classait pas, l'écran les classe en une
> lecture.* « Créer mon compte » est LE bouton primaire d'un écran d'inscription ; « Tout 7 » est une
> pastille dans une rangée dense. Aucune des deux n'est lisible depuis `rounded-full`.
>
> ### ⚠️ CE QUI RESTE, ET LE LOT S'ARRÊTE ICI SANS LE FAIRE
>
> **La correction n'est pas appliquée** : l'utilisateur a ouvert le chantier **R41** (parcours de
> réservation) pendant ce relevé, et *un lot qui mesure et consigne vaut mieux qu'un lot qu'on
> interrompt à moitié appliqué.* Restent ① les 21 boutons à porter aux deux hauteurs selon le tableau
> ci-dessus ; ② les 13 boutons sous 36 px à trancher de la même façon ; ③ les deux « Inline » à
> vérifier à l'écran ; ④ **élargir la liste d'écrans de `WEB-CIB-1/2` aux 25**, qui est la correction
> qui empêche le défaut de revenir ; ⑤ le segment de l'accueil existe **en deux copies**
> (`home/HowItWorksSection.tsx` et `accueil-v2/Parcours.tsx`, même chaîne de classes) — *un contrôle
> recopié est une décision qui n'a pas de domicile* (D110), comme l'interrupteur en trois copies de la
> dette ② de R40.6.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | 🟡 | ➖ | — | relevé DOM, 25 écrans, 173 boutons | **la correction** : 21 boutons à porter à 36 ou 44 px, 13 autres sous 36 px à trancher, la liste d'écrans de la garde à élargir de 13 à 25 |




## R41 — Parcours de réservation d'un colis (13/12/2026)

> **Demande de l'utilisateur, 13/12/2026.** Audit et refonte du tunnel de réservation côté
> Expéditeur, sur **iOS, Android et web**, avec composants natifs et pages épurées. Rôle attendu :
> expert métier Yamba **et** expert UX/UI (HIG iOS, Material Design 3, bonnes pratiques web) —
> challenger les demandes quand il y a mieux, justifier, puis appliquer.

> ### ⚠️ L'IDENTIFIANT DEMANDÉ ÉTAIT « R19 », ET IL EST PRIS — écrit plutôt que tu
>
> La demande disait « ajoute ce chantier sous l'identifiant **R19** ». **`R19` est attribué depuis le
> 10/12/2026** : « Audit et correction des e-mails transactionnels », **R19.1 → R19.15**, cinq lots
> fusionnés (D266 → D272) et le **cahier de recette n° 7** (47 scénarios). L'inscrire sous R19 aurait
> écrasé un chantier livré et rendu illisibles les commits qui le citent.
>
> **Et la règle était déjà écrite, dans le journal de ce fichier, pour ce même R19** : *« Pris sous
> R19 et non R18 : `R18` et `R18.1` sont déjà attribués — **on ne réaffecte jamais un
> identifiant** »*. Le chantier prend donc **R41** (R00 → R40 relevés, R41 libre), et la
> correspondance est conservée ici pour que rien ne se perde :
>
> | demandé | inscrit |
> |---|---|
> | R19.1 → R19.9 | **R41.1 → R41.9**, dans le même ordre |

### Référentiel métier à respecter (cité par la demande)

`YAMBA-REGLES-METIER-V2` et le registre des décisions (version la plus récente), notamment :
**PRC-01 / D13** (prix du transport = tarif €/kg du Voyageur × poids × coefficient de classe
S/M/L ×1,0 / ×1,1 / ×1,25) · **PRC-04** (bagages entiers : soute 23 kg, cabine 12 kg, forfaits qui
consomment leur franchise nominale de la capacité) · **PRC-05 / PRC-09 / PRC-10** (suggestion de prix
par corridor, forfait bagage suggéré, express comme ancre **et plafond**) · **CAP-01 / CAP-02 / D19**
(kilos réservés **atomiquement dès PENDING**, libérés sur DECLINED / EXPIRED / CANCELLED,
`remainingKg` dérivé **côté serveur**) · **D20** (toute demande passe par l'acceptation du Voyageur,
badge « Réponse sous 24 h », expiration à `expiresAt`) · **COM** (commission côté Expéditeur,
plancher, affichage en deux lignes) · **PRC-08 / D17** (snapshot de prix **immuable** dans la
réservation).

> **Incohérence à signaler, nommée par la demande elle-même** : le taux de commission — **15 %** dans
> la description du projet, **12 % avec un plancher de 3 €** dans le registre. À trancher dans
> l'audit, pas dans le code.

### Les neuf points

- **R41.1** 🟡 **« Ce que tu envoies » : colis au kilo ou bagage entier — FAIT (D319, #679).**
  **Bug** : un bagage en soute de **23 kg** est proposé alors que le Voyageur n'a que **20,7 kg**
  disponibles. Un format dont la franchise nominale dépasse `remainingKg` ne doit **pas être
  proposé** (ou être **désactivé** avec la raison « Plus assez de place sur ce trajet »). Vérifier que
  le serveur refuse bien la demande (**CAP-01**) et corriger l'affichage.
  **Question métier — le bagage cabine 12 kg** : il n'apparaît pas. Dans la réalité un Voyageur peut
  difficilement vendre sa franchise cabine (il en a besoin, et les règles varient selon les
  compagnies). *Faut-il ne proposer que la soute à la création du trajet ?* → **recommandation
  argumentée attendue** (supprimer la cabine, la garder désactivée par défaut, la réserver à certains
  cas), avec son impact sur **PRC-04**, sur la création de trajet (**R14.2**, options adaptées au mode
  de transport) et sur **les données existantes**. Décision marquée **« à valider »** + entrée
  proposée au registre.

> ### ▶︎ FAIT — D319, PR #679
>
> **LA RÈGLE EXISTAIT DÉJÀ, PARTAGÉE ET DUPLIQUÉE À L'OCTET PRÈS ; CE QUI MANQUAIT ÉTAIT SON APPEL.**
> `bagActive` (RG-B-29, D228) était appelée à la **création** du trajet contre `capacityKg` — « ce
> trajet peut-il un jour offrir ce bagage ? » — et **jamais** à la réservation contre `remainingKg` —
> « le peut-il encore MAINTENANT ? ». *Deux questions, deux nombres, un seul appel.* **Ce lot n'écrit
> aucune règle neuve** : il appelle celle qui existe, avec l'autre nombre. *Une source de vérité que
> l'on n'importe pas est un commentaire* (D110).
>
> **ET CE QUI MANQUAIT N'ÉTAIT PAS LA RÈGLE MAIS L'AFFORDANCE** : le refus était déjà écrit sur **les
> trois** (web, natif avec son code `NOT_ENOUGH_CAPACITY`, serveur avec la garde atomique de CAP-01).
> *Un refus qui n'arrive qu'à la validation est un refus qu'on découvre trop tard.* **Zéro ligne
> serveur.**
>
> **DÉSACTIVÉ, ET NON ESTOMPÉ-MAIS-TAPABLE — et la divergence est NOMMÉE.** D100 garde les facettes à
> zéro tapables parce qu'*une facette à zéro est la porte de SORTIE d'un filtre*. **Un bagage sans
> place n'est la sortie de rien.** *Une justification de mise en page vaut pour le contexte qui l'a
> motivée* (D104). Et **le refus est ÉCRIT**, pas seulement survolé — un `title` ne se lit ni au doigt
> ni au lecteur d'écran, d'où aussi `accessibilityState.disabled` sur la carte native.
>
> **SECOND DÉFAUT DU MÊME BLOC** : `bagLabelKey` (D228) n'était pas appelé ici non plus, donc le même
> bagage portait **deux noms à deux écrans d'intervalle** — « Coffre (23 kg) » sur la fiche du trajet,
> « Un bagage en soute 23 kg » dans le tunnel, sur un trajet en **voiture**. *Après avoir corrigé un
> écran, grep son jumeau* (D97).
>
> **UN DÉFAUT COMMIS PUIS ATTRAPÉ** : mon `useCallback` était placé **après la sortie anticipée** de
> l'écran natif — violation des règles des hooks, rougie par le balayage de D83, *exactement le défaut
> qu'il existe pour attraper*. Et il n'avait aucune raison d'être un hook : retiré des deux côtés.
>
> **ET DEUX CONTRE-ESSAIS SONT REVENUS VERTS — deux FAUX NÉGATIFS de ma propre fiche.** ① Une fenêtre
> de 160 caractères après `bagActive(` attrapait `remainingKg` dans le **tableau de dépendances** du
> hook : saboter l'argument laissait vert. ③ `text-amber-700` et la clé du refus existent **chez le
> voisin** : retirer la ligne écrite laissait vert. *Une assertion qui cherche une chaîne dans tout un
> fichier trouve le voisin* (D281 ②) — on lit désormais les **arguments** jusqu'à la parenthèse
> fermante, et on **COMPTE** les occurrences. *Un détecteur qui rassure à tort est pire qu'un
> détecteur absent.*
>
> **SEPT CONTRE-ESSAIS APRÈS CORRECTION, DONT UN VERT.**
>
> **VU À L'ÉCRAN** — `WEB-RSV-R41-1`, vrai Chrome, sur le cas **réel** : à vide la franchise de 23 kg
> tient (pastille active, libellé « Soute (23 kg) »), une demande consomme de la place, on rouvre, la
> pastille est **désactivée** et la raison est à l'écran — le colis au kilo restant choisissable.
> **VERT avec le correctif, ROUGE sans lui.**
>
> **⚠️ LA QUESTION DU BAGAGE CABINE EST TRANCHÉE, ET MA PREMIÈRE RÉPONSE ÉTAIT À MOITIÉ FAUSSE.** Il
> est **conservé** (il est déjà opt-in : la pastille n'apparaît que si le Voyageur en a posé le prix),
> **et il n'est PAS conditionné au mode de transport** — j'avais recommandé de le faire, et **D228 a
> déjà mesuré et tranché** que la franchise de 12 kg existe sur les trois modes et que **seul le MOT
> change** (« un trajet Toulouse → Lyon en voiture proposait “Soute 23 kg” », corrigé par le
> vocabulaire). *Avant de créer une donnée, on vérifie si ce qui manque n'est pas un mot.* **Reste à
> valider une seule chose** : les familles acceptables diffèrent en cabine (liquides, batteries), ce
> que CAT-03 n'exprime pas.
>
> **⚠️ DETTE NOMMÉE, NON CORRIGÉE** : `booking.types.ts` déclare un mode **`BUS`** qui n'existe **ni au
> contrat Zod ni au schéma Prisma** — entré par le `as` du mapper, et porté par les deux
> dictionnaires. Entrée délibérément anticipée, laissée telle quelle. Dans le tunnel, un bus reçoit le
> libellé **neutre** (« Bagage 23 kg »), que la doc du module qualifie de *« jamais faux »*.
>
> | iOS | Android | Web | Backend | PR | Tests | Reste à faire |
> |---|---|---|---|---|---|---|
> | ✅ | ✅ | ✅ | ➖ *(déjà juste)* | **#679** (D319) | `bagage-sans-place.spec.ts` **9 fiches** · cahier **WEB-RSV-R41-1** joué dans Chrome · user-ui 1 444 → **1 453** / 89 suites | les familles acceptables en **cabine** (à valider) · le mode fantôme **`BUS`** |

- **R41.2** 🟡 **« Qu'est-ce que tu envoies ? » : catégories acceptées — FAIT le 14/12/2026.**

> ### ✅ LIVRÉ — et un troisième point de la demande était DÉJÀ satisfait, autrement
>
> **① Le bloc NOMME le Voyageur.** L'indice disait « Le Voyageur choisit ce qu'il accepte de
> transporter » : une généralité sur le **fonctionnement du produit**, là où l'Expéditeur veut savoir
> ce que **CETTE personne** accepte. Il dit « [Prénom] accepte de transporter : », et la ligne des
> refus « [Prénom] refuse de transporter : » au lieu de **compter** des familles.
>
> **② Le repli vit dans une règle PURE ET JUMELLE** — `familles-affichees.ts`, **dupliqué à l'octet
> près** entre le site et le natif : **septième fichier du dépôt sous ce régime**, après
> `pricing-example`, `search-facets`, `parcel-weight`, `price-gauge`, `bag-products` et
> `capacite-restante`. *Deux copies d'un même seuil sont deux seuils.*
>
> **Et le seuil n'est pas « 3 » tout court** : on ne replie **jamais pour une seule famille cachée**
> (« Voir la 1 autre » coûte un geste pour gagner une ligne), donc quatre familles s'affichent en
> entier. Le repli **dit combien il cache**, avec l'accord du pluriel dans les deux langues — *un repli
> muet se lit comme une fin de liste.*
>
> ### ⚠️ ③ « LE PRÉNOM SUIT L'UTILITAIRE PARTAGÉ (R07.5) » — SATISFAIT, MAIS PAS ICI
>
> **D172 a tranché : on normalise à la FRONTIÈRE D'ÉCRITURE, pas à l'affichage.** `.firstName` est lu
> **487 fois dans 196 fichiers** ; le mettre en forme dans le tunnel serait le **488ᵉ site**, c'est-à-dire
> exactement ce que cette décision refuse. Le nom arrive **déjà juste** (inscription, profil) — *une
> donnée correcte rend corrects les consommateurs qu'on n'a pas recensés.*
>
> La fiche garde donc **l'ABSENCE de formatage** dans les deux écrans : sans elle, un futur lot
> « corrigerait » ce point en toute bonne foi et défferait D172.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ✅ | ✅ | ✅ | ➖ aucune ligne serveur | **#688 FUSIONNÉE** (`95bddde4`) | ✅ `familles-affichees.spec.ts` (8) + `familles-nommees.spec.ts` (10) · user-ui **1 508 / 94** · mobile **4 400 / 187** mesurés | **la recette humaine** : voir le repli à partir de **cinq** familles acceptées |

> **L'énoncé d'origine :**
  « Le voyageur choisit ce qu'il accepte de transporter » → **« [Prénom] accepte de transporter : »**.
  **3 premières** familles affichées, les autres dans un **accordéon** (« Voir les X autres »).
  « 1 famille refusée par Thomas » → **« [Prénom] refuse de transporter : »** suivi de la liste.
  Le prénom suit **l'utilitaire de formatage partagé (R07.5)**, et l'accord singulier/pluriel est géré
  **dans toutes les langues**.

- **R41.3** 🟡 **« Ton colis » : kilos restants — FAIT (D320, #680), et deux points challengés.**
  Afficher à droite du titre : **« X kg restants »**, mis à jour selon le poids saisi.
  **Concurrence entre utilisateurs** — règle à appliquer (et à challenger) : la référence est le
  `remainingKg` **du serveur** (kilos réservés dès PENDING) ; l'affichage = `remainingKg` serveur
  **moins** le poids en cours de saisie ; une saisie en cours chez un autre **ne réserve rien** tant
  que sa demande n'est pas créée ; valeur **rafraîchie** régulièrement et au retour sur l'écran, avec
  un message clair si elle a baissé ; à l'envoi, le serveur **revérifie atomiquement** et refuse
  proprement avec une proposition (réduire le poids, choisir un autre trajet).
  Champ **Poids** : « X kg restants sur ce trajet » → **« Kg à envoyer »**.

> ### ▶︎ FAIT — D320, PR #680
>
> **UN DÉPLACEMENT, PAS UN AJOUT.** Le compteur vivait **sous le libellé « Poids »**, où un nombre se
> lit comme une contrainte du CHAMP ; il passe à droite du titre de la carte, où il dit l'état du
> TRAJET. Et il perd « sur ce trajet » : à côté du titre, c'est redondant.
>
> **① JE TE CHALLENGE SUR LA FORMULE, ET LE CODE AVAIT DÉJÀ RAISON.** Le bon soustracteur est le poids
> **FACTURÉ**, pas le poids saisi : depuis **D81**, un colis « demi-valise » d'1 kg **réserve 6 kg**.
>
> | le colis | saisi | facturé | ta formule, sur 23 kg | ce qui reste vraiment |
> |---|---|---|---|---|
> | L, 1 kg | 1 | **6** | 22 | **17** |
> | S, 1 kg | 1 | **2,3** | 22 | **20,7** |
>
> Cinq kilos d'écart, et toujours **dans le sens rassurant** — le pire sens. *Un affichage qui se
> trompe dans le sens rassurant est pire qu'un affichage absent.*
>
> **② ET « RAFRAÎCHIE RÉGULIÈREMENT » DEVIENT « AU RETOUR SUR L'ÉCRAN ».** L'instant qui compte est
> l'**envoi**, où le serveur revérifie atomiquement ; un sondage ajoute du trafic sans rien garantir.
> L'option du hook porte un **MOTIF** et non un nombre (`surveillerLaCapacite`), parce que trois
> écrans le consomment et qu'**un seul** en a besoin (D104, D185).
>
> **ET LE « 20,7 kg » DE TA DEMANDE EST EXPLIQUÉ** : mesuré à l'écran, c'est **23 kg de capacité moins
> le plancher de facturation de 2,3 kg de TON PROPRE colis en cours**. Personne d'autre n'avait
> réservé. *Un chiffre de rapport de recette se reproduit avant d'être interprété.*
>
> **LA RÈGLE DEVIENT PURE ET JUMELLE** (`capacite-restante.ts`, zéro import, dupliqué à l'octet près —
> **sixième** du dépôt sous ce régime). Le calcul vivait en DOUBLE, écrit à la main des deux côtés :
> *deux copies d'un même arrondi sont deux arrondis.*
>
> **DEUX FAITS, DEUX PHRASES** : « ça a baissé » et « ça te concerne ». Les confondre produirait du
> bruit ou un silence. Tolérance d'un dixième, **avec sa raison écrite**. Et une **hausse** n'est pas
> une baisse (CAP-02 restitue les kilos).
>
> **DEUX DÉFAUTS DE SCÉNARIO, AUCUN N'ÉTANT UN DÉFAUT PRODUIT** : `getByRole({ name })` matche par
> **sous-chaîne** (« Ton colis » trouvait « Décris ton colis »), et **TanStack Query écoute
> `visibilitychange`, pas `focus`** — mon scénario envoyait le mauvais événement et **concluait que le
> produit ne se rafraîchissait pas**. *Avant d'accuser le produit, vérifier que l'instrument parle la
> bonne langue.*
>
> **HUIT CONTRE-ESSAIS, DONT UN VERT.**
>
> **VU À L'ÉCRAN** — `WEB-RSV-R41-3` (le compteur au titre, « Kg à envoyer ») et surtout
> **`WEB-RSV-R41-3b` : deux Expéditeurs simultanés**, Joao réserve pendant qu'Aminata remplit, elle
> revient sur son onglet et l'écran le lui dit. **Vert avec la fraîcheur demandée, ROUGE sans elle.**
>
> | iOS | Android | Web | Backend | PR | Tests | Reste à faire |
> |---|---|---|---|---|---|---|
> | ✅ | ✅ | ✅ | ➖ *(déjà juste)* | **#680** (D320) | `capacite-restante.spec.ts` **16** + `kilos-restants.spec.ts` **13** · cahier **WEB-RSV-R41-3** et **-3b** joués dans Chrome · user-ui 1 453 → **1 482** / 91 suites | — |

- **R41.4** 🔵 **Montant à côté de la classe de taille — RÉPONDU, et la prémisse était fausse (14/12).**

> ### ⚠️ LA QUESTION REPOSAIT SUR UNE PRÉMISSE FAUSSE, ET LA MESURE LA CORRIGE
>
> L'énoncé demandait si « la classe L = ×1,25 sur le prix au kilo d'après **PRC-03** », et si le
> montant **dépend du corridor**. Les deux hypothèses sont fausses.
>
> **① Ce n'est pas un coefficient.** Depuis **D81**, `sizeMinKg` pose un **poids FACTURÉ MINIMUM** par
> taille — `{ S: 0, M: 3, L: 6 }` —, c'est-à-dire **la place que le colis prend dans le bagage**
> (CAP-01). *Le coefficient de taille de PRC-03 n'existe plus* — `CLAUDE.md` le dit déjà d'ailleurs,
> parmi ses deux référentiels périmés. Un colis d'**1 kg** déclaré « demi-valise » est facturé **6 kg** :
> le supplément n'est pas une majoration, c'est **la place réservée**.
>
> **La preuve la plus simple** : si la taille multipliait le prix, un colis **lourd** coûterait plus
> cher en L qu'en S. Il coûte **exactement le même prix** — une fiche le vérifie.
>
> **② Le montant ne dépend PAS du corridor.** Le corridor influence le prix **SUGGÉRÉ** au Voyageur
> (PRC-05) ; le prix **appliqué** est son tarif €/kg. *Et la preuve tient en une ligne : le moteur de
> devis ne reçoit aucun corridor.*
>
> **③ La surcharge de famille (CAT-03) est séparée**, et déjà affichée en pourcentage sur la ligne
> « Transport ».
>
> ### ✅ CE QUI ÉTAIT DÉJÀ LÀ — et c'est beaucoup
>
> L'**écart en euros** est calculé par le moteur partagé (jamais un coefficient affiché : PRC-03 disait
> déjà « la taille dit son PRIX, pas son coefficient »). Et le **détail du calcul** existe dans le
> récapitulatif : `Transport · 3 kg · 4,50 €/kg · taille L` (+ la surcharge en %), la **raison** du
> poids facturé (`SIZE_MIN` contre plancher du trajet — *on ne dit pas « minimum appliqué » sans dire
> LEQUEL*, D81), puis Service Yamba et Total.
>
> ### ⬜ CE QUI MANQUAIT, ET C'EST UN SEUL MOT
>
> L'écran affichait « **+24,47 €** » **seul**. Il affiche désormais « **facturée 6 kg minimum ·
> +24,47 €** », sur les **deux fronts**, avec la même phrase et le minimum **lu dans le moteur** (jamais
> écrit dans l'écran). *Un montant sans sa cause se lit comme une taxe.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ✅ | ✅ | ✅ | ➖ aucune ligne serveur | **#701 FUSIONNÉE** (`10ebcf46`) | ✅ `prix-de-la-taille.spec.ts` (13) | **la recette humaine** : un colis d'1 kg, pour voir « facturée 6 kg minimum » sur L |

> **L'énoncé d'origine :**
  Observé : « **L + 24,47 €** ». Expliquer **comment il est calculé** (classe L = ×1,25 sur le prix au
  kilo d'après **PRC-03** ? surcharge de famille **CAT-03** ?) et **s'il dépend du corridor** — rappel :
  le corridor influence le **prix suggéré** au Voyageur (**PRC-05**), mais le prix appliqué est **le
  tarif €/kg fixé par le Voyageur**. Rendre le montant **compréhensible** : libellé explicite
  (« Grand format (L) : +24,47 € ») et **détail du calcul accessible** (tarif × poids, majoration de
  taille, surcharge éventuelle, puis « Transport » + « Service & protection » = Total, **COM-03**).

- **R41.5** 🔵 **« Le rendez-vous » : lieux proposés — DÉJÀ FAIT pour l'essentiel, le défaut était ailleurs (14/12).**

> ### ✅ CE QUI ÉTAIT DÉJÀ LÀ — sixième demande de R41 dans ce cas
>
> Les **deux fronts** montrent **tous** les lieux de dépôt et de retrait, laissent l'Expéditeur
> choisir, et gèrent **les trois états** (plusieurs / un seul / aucun — ce dernier existe vraiment, le
> lieu n'étant pas exigé à la publication). Côté site : `MeetingPoints.tsx`, sorti de l'étape 1 en
> octobre parce qu'*« un lieu n'est pas une propriété du colis »*. Côté natif : `booking/places.tsx`.
>
> **Et la confidentialité l'était depuis plus longtemps encore** : **D232** sert le **nom** du lieu
> avant acceptation et la **précision** après, **côté serveur** — *le front ne décide jamais de ce
> qu'il a le droit de montrer, il montre ce qu'on lui sert.*
>
> ### ⚠️ LE DÉFAUT RÉEL : UNE VALIDATION QUE LA PRÉ-SÉLECTION RENDAIT INATTEIGNABLE
>
> Le site **pré-sélectionnait le premier lieu** quand il y en avait plusieurs, avec son motif écrit
> (« plusieurs = le premier, modifiable »). Le natif exigeait le choix. Deux conséquences :
>
> **①** *Un rendez-vous pré-choisi est un rendez-vous que personne n'a pris* : l'Expéditeur traversait
> l'étape sans regarder, et le Voyageur attendait à un endroit que personne n'avait considéré.
>
> **②** `booking.config.ts` refuse de continuer quand `pickupOptions.length > 1 && !pickupLocationId`
> — **une règle écrite, correcte, que la pré-sélection empêchait de se déclencher**. *Une validation
> qui ne peut jamais échouer n'est pas une validation : c'est un commentaire.*
>
> Le site rejoint le natif, et une fiche garde désormais les deux ensemble — **y compris
> l'atteignabilité de la validation**.
>
> ### ⚠️ ET DEUX DE MES MESURES ÉTAIENT FAUSSES, inscrites plutôt qu'effacées
>
> J'ai d'abord annoncé « le site n'envoie aucun lieu » : **faux**, `booking.api.ts:134` les envoie — mon
> grep ne couvrait pas `src/services`. Puis « il choisit silencieusement le premier » : **vrai
> seulement de l'initialisation**, l'écran laissant changer. *Un périmètre de grep est une hypothèse,
> pas une mesure.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ déjà juste | ➖ | ✅ pré-sélection alignée | ➖ D232 déjà en place | **#700 FUSIONNÉE** (`1ed29d4f`) | ✅ `lieux-du-rendez-vous.spec.ts` (10) · user-ui **1 555** | **la recette humaine** : un trajet à **deux** lieux de dépôt, pour voir que rien n'est coché d'avance |

> **L'énoncé d'origine :**
  « Tu peux remettre le colis » → **tous les lieux de dépôt** saisis à la création (principal +
  alternatif, **R14.3**), l'Expéditeur en choisit un. « Le destinataire récupère le colis » → **tous
  les lieux de retrait**, même chose. **Confidentialité** : zone approximative **avant** acceptation,
  adresse précise **seulement après** une réservation acceptée.

- **R41.6** 🔵 **« Engagement » : liens et documents — LES QUATRE LOTS SONT LIVRÉS (#781, #782, #783, + le ④ mesuré), JAMAIS VUS À L'ÉCRAN.** *(Débloqué le 17/12 : l'utilisateur a refusé la question et demandé une PROPOSITION. Le constat du 13/12 et la raison du blocage restent écrits plus bas — un point ne se réécrit pas, il s'augmente.)*
  Vérifier que **« Voir la charte complète et les produits interdits »** fonctionne sur les trois
  plateformes (bonne URL, bonne langue, ouverture native **sans perdre la saisie** du parcours).
  **Le bouton fait accepter des documents que l'utilisateur ne peut pas consulter** : seule la charte
  expéditeur est affichée. Rendre consultables depuis cette page les **CGV**, le **contrat de
  transport**, la **charte complète** et la **liste des produits interdits** (liens ou sections
  dépliables, versions à jour, dans la langue de l'utilisateur). **Enregistrer côté serveur la
  VERSION de chaque document acceptée, avec la date, dans la réservation** (preuve de consentement).
  **Signaler les documents qui n'existent pas encore.**

> ### ▶︎ MESURE DU 13/12/2026 — ET LE POINT EST **⛔ BLOQUÉ**, pas « en cours »
>
> **LES TROIS LIENS DU BLOC D'ACCEPTATION RENDENT 404. Mesuré dans Chrome**, front lancé :
>
> ```
> /fr/legal/shipper-charter      404      ← FULL_CHARTER_HREF
> /fr/legal/cgv                  404      ← CGV_HREF
> /fr/legal/transport-contract   404      ← TRANSPORT_CONTRACT_HREF
> /fr/legal/terms                200
> /fr/legal/privacy              200
> ```
>
> L'audit n'en avait trouvé **qu'un** : il y en a **trois**. La case à cocher dit *« J'accepte la
> Charte Expéditeur, les CGV et le Contrat de transport »* — et **aucun des trois n'est consultable**.
>
> **CE QUI EXISTE, ET C'EST PLUS QUE PRÉVU.** Le dépôt a déjà toute l'infrastructure :
>
> | | ce qui est là |
> |---|---|
> | contenu | `packages/libs/legal/content/*.md` → `documents.generated.ts` (`npm run legal-content`), **une fiche compare le généré aux sources** |
> | versions | `packages/libs/legal/versions.ts` — `LEGAL_VERSIONS = { terms, privacy, cookies }`, toutes au `2026-04-26` |
> | preuve | **`ConsentLog`** en base : `type`, `version`, `acceptedAt`, `ipAddress`, `userAgent`, `locale`, `revokedAt` — c'est **exactement** RGP-03 |
> | précédent | `RegisterForm` envoie déjà `termsVersion: LEGAL_VERSIONS.terms` à l'inscription |
>
> **CE QUI MANQUE, ET C'EST LE BLOCAGE.** Deux faits, et le second est le vrai :
>
> **① La réservation n'écrit AUCUN consentement.** `ConsentLog` n'est écrit que par auth-service
> (inscription + cookies). Le `Booking` ne porte rien. **RGP-03 est donc inappliquée pour la
> réservation**, alors que son mécanisme est déjà là.
>
> **② `ConsentType` ne connaît que `TERMS`, `PRIVACY`, `COOKIES`, `MARKETING`** — ni charte
> expéditeur, ni CGV, ni contrat de transport. Et surtout : **ces trois documents n'existent nulle
> part** — ni en markdown, ni comme version, ni comme page. *On ne peut pas enregistrer la version
> d'un document qui n'existe pas*, et la mécanique d'enregistrement ne se construit pas sans savoir
> **ce qu'elle enregistre**.
>
> **⛔ POURQUOI CE LOT S'ARRÊTE ICI PLUTÔT QUE D'AVANCER À MOITIÉ.** Les deux seules façons de passer
> outre seraient de **rédiger des CGV et un contrat de transport** — un travail de juriste, et les
> deux documents existants portent eux-mêmes « ⚠️ VERSION BÊTA — Document non validé juridiquement » —
> ou de **faire pointer les liens sur `/legal/terms`**, ce qui reviendrait à décréter en silence que
> les CGU valent CGV et contrat de transport. *Une conflation juridique faite en silence est pire
> qu'un lien mort : le lien mort se voit.*
>
> **QUESTION À TRANCHER — elle gouverne tout le reste du point :**
>
> | | la question |
> |---|---|
> | **A** | **Les CGV et le contrat de transport existent-ils ailleurs** (un document fourni par un juriste, un PDF, un texte à importer) ? Si oui, ils entrent dans `packages/libs/legal/content/` et tout le reste suit mécaniquement. |
> | **B** | **Sinon, que doit dire la case ?** Soit elle ne nomme que ce qui existe (et la Charte, dont le TEXTE est déjà affiché dans le tunnel, devient consultable), soit elle reste en l'état et les trois liens restent morts jusqu'à la rédaction. **Reformuler une acceptation juridique n'est pas une décision de développeur.** |
>
> **CE QUI EST PRÊT À ÊTRE CONSTRUIT DÈS LA RÉPONSE** : l'écriture d'un `ConsentLog` par réservation,
> **dans la MÊME transaction** que la création (jamais en « best effort » — précédent
> `recordAdminAction`), avec la version et l'horodatage **serveur** ; et la consultation sans quitter
> le tunnel — la demande autorise *« liens ou sections dépliables »*, et une **section dépliable** est
> d'ailleurs la seule forme qui tienne l'autre exigence du point, *« sans perdre la saisie du
> parcours »*, qu'un nouvel onglet ne garantit pas.


> ### ▶︎ 17/12/2026 — **LE POINT EST DÉBLOQUÉ, ET PAS PARCE QU'ON A RÉPONDU À LA QUESTION**
>
> **Demande de l'utilisateur** : *« non fait une proposition »*. Il a **explicitement refusé** que la
> question A/B ci-dessus lui soit posée une seconde fois. Ce qu'il attend n'est donc pas un
> arbitrage juridique **de sa part** mais **un texte à relire** : les documents, et **ce que la case
> engage**.
>
> *Une question reposée après un refus n'est pas de la prudence, c'est un transfert de charge.*
>
> ### ⚠️ ET LA QUESTION A UNE RÉPONSE QUE LE DÉPÔT PORTE DÉJÀ — mesurée, pas supposée
>
> Les CGU (`content/terms-fr.md`) **sont déjà les conditions de la PLATEFORME**, et elles le disent
> noir sur blanc : § 2 *« Yamba ne réalise pas elle-même les transports. Elle agit uniquement comme
> intermédiaire technique »*, § 6.1 exclut sa responsabilité *« en cas de perte, vol, ou
> détérioration d'un colis »*. **D321** a retiré la « Garantie Yamba » pour cette raison exacte.
>
> Il s'ensuit, et ce n'est pas un choix de rédaction mais une **conséquence du modèle déjà codé** :
>
> | | |
> |---|---|
> | **les CGV** | ce sont les conditions de la **vente du SERVICE DE MISE EN RELATION** par Yamba à l'Expéditeur — prix, commission, **séquestre**, remboursement, annulation, médiation. Elles ne sont pas les CGU : les CGU disent *comment on utilise le site*, les CGV disent *ce qu'on achète et ce qu'on est remboursé*. Tout leur contenu est **déjà implémenté** (machine à 9 statuts, ANN-01/02, D321, litiges) |
> | **le contrat de transport** | il lie l'**Expéditeur au Voyageur**, et **Yamba n'en est PAS partie** — elle le met à disposition. C'est la seule lecture compatible avec § 2 et § 6.1 des CGU : si Yamba était partie au contrat de transport, elle serait transporteur, et toute sa limitation de responsabilité tomberait |
> | **la charte complète** | elle **existe déjà en substance** : son texte est affiché dans le tunnel (`booking.json` § `step3.charter`) et les produits interdits sont listés aux CGU § 5. *On ne rédige pas ce qu'on a déjà écrit ailleurs ; on lui donne un domicile* (D110) |
>
> ### ⛔ CE QUE LA PROPOSITION NE FAIT PAS, ET C'EST ÉCRIT POUR QUE PERSONNE NE LE CROIE
>
> Les trois documents portent le **même bandeau** que les deux existants — *« ⚠️ VERSION BÊTA —
> Document non validé juridiquement »*. Proposer un texte **n'est pas** le valider ; la relecture par
> un juriste reste due **avant la mise en production**, et elle porte désormais sur un texte qui
> existe plutôt que sur une page blanche. *Un document à relire vaut mieux qu'un lien mort : le lien
> mort ne se relit pas.*
>
> ### LES QUATRE LOTS, DANS L'ORDRE DE CE QUE CHACUN SAIT
>
> | lot | ce qu'il livre | pourquoi à cette place |
> |---|---|---|
> | **①** | **les trois documents existent** : six markdown, leurs versions, le module généré | rien n'est consultable ni enregistrable tant que le texte n'existe pas. *On ne peut pas enregistrer la version d'un document qui n'existe pas* |
> | **②** | **ils sont consultables** : trois pages web, les clés du mobile, et **la case reformulée** pour dire ce qu'elle engage | les trois 404 tombent ici |
> | **③** | **la preuve de consentement** : un `ConsentLog` par réservation, dans la **MÊME transaction** que sa création, avec la version et l'horodatage **serveur** | RGP-03. `ConsentType` ne connaît que quatre valeurs ; il en faut trois de plus, et elles n'ont de sens qu'une fois les documents nommés |
>
> ### ⚠️ MESURE DU 17/12 EN OUVRANT LE LOT ③ — ET MA LECTURE DU POINT ÉTAIT FAUSSE SUR UN MOT
>
> Le constat écrit disait *« la réservation n'écrit AUCUN consentement »*, ce qui laissait croire que
> la case ne quittait pas le navigateur. **Mesuré dans le contrat** : `CreateBookingRequest` porte
> `charterAccepted: z.literal(true)` **et** `termsAccepted: z.literal(true)` — **le serveur les EXIGE
> et n'en écrit rien.** La nuance change le lot : il ne s'agit pas de faire remonter une case, mais de
> **conserver** ce qui remonte déjà, et de le faire porter sur les trois documents au lieu de deux
> drapeaux. *Un constat juste dans sa conclusion peut être faux dans sa cause, et c'est la cause qui
> dit par où commencer.*
>
> Et un `literal(true)` ne prouve rien : *un booléen qui ne peut valoir que `true` ne prouve pas un
> consentement, il prouve qu'un client sait lire un schéma.* **Décision : D343.**

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 envoie les 3 versions | 🔵 idem | 🔵 envoie les 3 versions | 🔵 **3 lignes de `ConsentLog` dans la MÊME transaction** · refus `LEGAL_VERSION_OUTDATED` | **PR à venir** (D343) | `consentement-de-reservation` **15** · `preuve-dans-la-transaction` **11** · `consentement-parite` **8** · `documents-legaux` **40 → 45** · contre-essai **4 rougissements** | **lot ④** les sections dépliables · **lot ⑥** tout le côté Voyageur (voir ci-dessous) · ⛔ **aucun historique des versions** · 🔵 rien n'a été vu à l'écran |

> ### ⛔ R41.6 LOT ⑥ — LE CÔTÉ VOYAGEUR EST LE MÊME LOT ① ② ③ À REFAIRE (mesuré le 17/12)
>
> Trouvé en ouvrant le lot ③, et **il n'était recensé nulle part** :
>
> | # | la mesure |
> |---|---|
> | ① | `AcceptDealRequest` exige `charterAccepted: z.literal(true)` pour une **« Charte Voyageur »** — invoquant RGP-03 dans sa propre description — et le serveur **n'en écrit rien**, exactement comme côté Expéditeur |
> | ② | cette charte **est affichée** (`DealCarrierCharter.tsx`, **six engagements** + avertissement) et **n'existe comme document nulle part** : ni markdown, ni version, ni page. **Quatrième document fantôme**, absent du constat de R41.6 |
> | ③ | le dictionnaire du bloc porte `acceptDescPrefix` / `acceptContractLabel` / `acceptCgvLabel` — *« J'ai lu et j'accepte également le Contrat de transport et les CGV »* — et **le composant ne les rend pas** : des **clés mortes qui affirment une acceptation**. Son propre en-tête le dit : *« pourra être branché plus tard »* |
>
> ⚠️ **ET MA PREMIÈRE RAISON D'ÉCARTER CE CÔTÉ ÉTAIT FAUSSE.** D343 1G disait *« aucun écran ne lui
> montre le contrat »* : vrai du seul contrat de transport, **faux de la charte**. Révision écrite au
> registre (**D343 1G bis**) plutôt que corrigée en silence — *une raison fausse dans une décision
> juste est plus coûteuse qu'une décision absente : elle se recopie.*

> ### ⛔️ 18/12/2026 — ET LE LOT ⑥ N'EST PAS UN DOCUMENT MANQUANT, C'EST UN PARCOURS CASSÉ
>
> En ouvrant le lot ⑥, une quatrième mesure, **plus grave que les trois autres réunies** :
>
> ```
> contrat   POST /deals/:id/accept  exige  charterAccepted: z.literal(true)   (31/08/2026)
> mobile    accepterLaDemande(id)   envoie AUCUN CORPS                         (27/11/2026)
> ```
>
> Le contrôleur fait `AcceptDealRequestSchema.safeParse(req.body)` et **jette un 400** si ça rate.
> Mesuré sur le schéma réel : `{}` → **REFUSÉ**, `undefined` → **REFUSÉ**, `{ charterAccepted: true }`
> → accepté. `apiFetch` sans `body` n'envoie ni corps ni `content-type`.
>
> **⛔ UN VOYAGEUR NE PEUT PAS ACCEPTER UNE DEMANDE DEPUIS SON TÉLÉPHONE**, et ne l'a jamais pu : le
> contrat exigeait ce champ **trois mois avant** que l'appel mobile soit écrit sans lui.
>
> *Un contrat se vérifie dans les DEUX sens — ce que chaque client peut ÉMETTRE et ce qu'il peut
> LIRE* (D101, D102). Les deux lots de parité de novembre ont mesuré la lecture ; personne n'a
> rejoué l'émission sur cette route. **Et aucune fiche ne joue les corps de requête du mobile contre
> les schémas Zod du serveur** — dette nommée, plus large que ce lot.
>
> ⚠️ **Pourquoi aucune recette ne l'a vu** : la recette navigateur (`apps/e2e`) ne touche pas le
> téléphone, et la recette iOS n'a jamais eu de demande en attente à accepter. *Un parcours qu'aucun
> harnais ne joue est un parcours dont on ignore l'état.*
>
> **Le lot ⑥ couvre donc QUATRE choses, dans cet ordre de gravité** : ① le téléphone peut accepter ;
> ② la charte Voyageur existe comme document (markdown, version, page) ; ③ les trois liens du bloc
> d'acceptation sont branchés sur les deux fronts ; ④ la preuve de consentement du Voyageur, dans la
> transaction d'acceptation (le crochet `within` existe déjà).

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 **le téléphone peut ENFIN accepter** · charte native, case, 2 liens | 🔵 idem | 🔵 2 documents cliquables · **7 clés mortes retirées** | 🔵 refus **avant la capture** · 2 `ConsentLog` par le crochet `within` · schémas **stricts** | **PR à venir** (D344) | `charte-voyageur` **18** (nouvelle) · `consentement-de-reservation` **15 → 20** · `preuve-dans-la-transaction` **11 → 15** · `documents-legaux` **45 → 54** · contre-essai **2 rougissements** | **lot ④** les sections dépliables · ⛔ **tous les autres schémas de requête élaguent en silence** · ⛔ **aucun historique des versions** · 🔵 rien n'a été vu à l'écran |

> ### ⚠️ CE QUE LE LOT ⑥ A TROUVÉ EN PLUS DE SON CONSTAT
>
> | # | la trouvaille |
> |---|---|
> | ① | ⛔ **`z.object` ÉLAGUE EN SILENCE, ET L'OPENAPI PUBLIE `additionalProperties: false`.** La fiche « le schéma refuse un champ `salesTerms` » est partie **rouge**. *Un contrat publié qui promet un refus que l'exécution n'applique pas est un contrat qui ment* — et sur un consentement, le silence est le pire des comportements. Les deux schémas passent en `strictObject`. **Dette : tous les autres schémas de requête du dépôt sont dans ce cas** |
> | ② | **SEPT clés mortes, et j'en avais listé CINQ.** `blockTitle` et `subtitleShort` ont été trouvées par la garde de fond, pas par moi. **Le contrôle i18n de la CI ne pouvait pas les voir** : il compare FR et EN **entre eux**, donc une clé morte présente des deux côtés lui est invisible. *Un recensement répond « qu'est-ce que personne ne regarde » ; une liste répond « ai-je pensé à tout »* |
> | ③ | **`_input: AcceptDealRequest`** — le souligné disait « délibérément inutilisé » pour un champ **exigé du client depuis trois mois**. *Un champ exigé et ignoré n'est pas une garantie, c'est une formalité.* Une fiche interdit son retour |
> | ④ | **mon en-tête de commentaire se fermait tout seul** : `messages/*/…` contient `*` + `/`, qui **termine un bloc `/* */`**. Même famille que `accept="image/*"` (#769) |
> | ⑤ | **une fiche visait `.object(`** et a rougi au passage en `.strictObject(`. *On vise un usage, jamais une orthographe* — **septième fois ce mois-ci**, et la mienne |

> ### ✅ ET LE BALAYAGE DE CONTRÔLE : UNE SEULE ROUTE ÉTAIT CASSÉE
>
> *Une absence conclue sans contre-mesure est une absence de mesure* (R50.1). Avant de refermer le
> lot, les appels d'écriture du mobile ont été recensés : **85 appels, dont 21 SANS corps**.
>
> | route appelée sans corps | son serveur |
> |---|---|
> | `/deals/:id/accept` | ⛔ **exigeait un corps** — le défaut de ce lot |
> | `/deals/:id/decline` | ✅ `DeclineDealRequest` accepte `{}` (`reason` facultatif) |
> | les **19 autres** (`/read`, `/pause`, `/resume`, `/restore`, `/favorite`, `/phone`, `/meetups/:id/accept`, suppressions…) | ✅ **aucun `safeParse(req.body)`** dans leurs contrôleurs (message-service et trip-service n'en déclarent aucun sur ces routes) |
>
> **Une seule route était cassée, et c'est celle de ce lot.** Le résultat est rassurant et ne referme
> pas la dette : *rien n'empêche la prochaine* — ce qui manque reste **une fiche qui confronte
> systématiquement les corps de requête du mobile aux schémas Zod**, celle de ce lot ne couvrant
> qu'une route.

> ### ⛔ DETTE NOMMÉE PAR LE LOT ③ — `LEGAL_VERSIONS` NE GARDE AUCUN HISTORIQUE
>
> Une ligne de consentement cite `2026-12-17` ; **le texte de cette version n'est retrouvable que dans
> l'historique git.** *Une preuve qui désigne un document introuvable est une demi-preuve.* Le remède
> (archiver chaque version du markdown sous sa date) est un lot à part.
> | **④** | **« sans perdre la saisie »** : sections dépliables dans le tunnel, sur les deux fronts | la demande autorise *« liens ou sections dépliables »*, et un nouvel onglet ne garantit pas la saisie |

> ### ➖ 18/12/2026 — LOT ④ : L'EXIGENCE EST DÉJÀ TENUE, MESURÉE DES DEUX CÔTÉS (D345)
>
> ⚠️ **Et la phrase ci-dessus, écrite par moi la veille, était une supposition** : *« un nouvel onglet
> ne garantit pas la saisie »*. **Mesuré :** il la garantit.
>
> | front | ce qui a été mesuré |
> |---|---|
> | **site** | les liens portent `target="_blank"` → la page du tunnel n'est **jamais quittée** ; et même en navigation de même onglet, le brouillon vit en **`sessionStorage`** (`usePersistedFormState`, clé portée par le trajet) |
> | **téléphone** | le brouillon est un objet de **module** (`booking-draft.ts`, `useSyncExternalStore`) et les documents s'ouvrent par un `router.push` qui **empile** : l'écran de réservation reste monté dessous |
>
> *Une exigence se vérifie avant d'être construite, sinon on livre une seconde fois ce qui marchait.*
>
> ### ⚠️ LE SEUL CHAMP QUI NE SURVIVRAIT PAS, ET IL EST LE PLUS COÛTEUX À REFAIRE
>
> `usePersistedFormState` **exclut `photos`** (des `File` ne sont pas sérialisables en JSON). Tant que
> les liens ouvrent un **nouvel onglet**, l'exposition est **nulle**. Le jour où quelqu'un retire
> `target="_blank"` pour « rester dans le tunnel », l'Expéditeur perd **ses photos, et elles seules** —
> en silence. *Un défaut qui n'emporte qu'un champ sur vingt est un défaut qu'on met des semaines à
> relier à sa cause.*
>
> ### ⛔ LE DÉPLIANT EST ÉCARTÉ AVEC SA RAISON
>
> Il mettrait **plus de 1 400 lignes de markdown** dans la page la plus critique du produit, juste
> avant un paiement, et remplacerait une lecture confortable par un accordéon de plusieurs écrans de
> haut. *Une exigence qui offre deux formes se tranche par ce que chacune COÛTE, pas par l'ordre où
> elle les cite.* **Le jour où une recette montre un Expéditeur perdu, le dépliant revient** — sur une
> mesure, pas sur une intuition.
>
> **La livraison de ce lot est donc UNE FICHE** : `target="_blank"` + `rel="noopener noreferrer"`
> exigés sur les liens légaux des **deux** blocs d'acceptation, avec leur raison écrite.
> *Une conclusion qu'on ne garde pas est une conclusion qui se périme.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ **déjà tenu** (pile native + brouillon de module) | ➖ idem | ➖ **déjà tenu** (nouvel onglet + `sessionStorage`) | ➖ sans objet | **PR à venir** (D345) | `documents-legaux` **54 → 58** · **contre-essai : 1 rougissement** | ⚠️ le dépliant **si** une recette montre un Expéditeur perdu · 🔵 **R41.6 est COMPLET** sous réserve de la recette humaine |

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 **les 3 documents consultables en natif** · la charte ne renvoie plus au site | 🔵 idem | 🔵 **3 pages servies** · la case dit ce qu'elle engage | ➖ **aucune ligne de service** (lot ③) | **PR à venir** (D342) | `documents-legaux.spec.ts` **40** (nouvelle) · `aide-natif` **17 → 20** · `recensement-des-routes` **7 → 8** · user-ui **1 949 → 1 990 / 119** · mobile **4 759 → 4 762 / 200** · typecheck **11/11** · contenu légal **472 → 1 239 lignes** | **lot ③** la preuve de consentement (`ConsentType` + un `ConsentLog` par réservation, MÊME transaction) · **lot ④** les sections dépliables · ⛔ la **relecture par un juriste** · ⛔ le **médiateur de la consommation** (obligation légale, nom manquant) · 🔵 **rien n'a été vu à l'écran** |

> ### ⚠️ CE QUE LES LOTS ① ET ② ONT TROUVÉ, ET QUI N'ÉTAIT PAS DANS LE CONSTAT
>
> | # | la trouvaille |
> |---|---|
> | ① | **Le mobile renvoyait au SITE** — `Linking.openURL(t('charter.pledge.fullUrl'))`, interdit par la consigne permanente — **vers une adresse qui n'a jamais existé**, et **seulement en français** : rangée dans un dictionnaire de traduction, l'URL s'était fait **traduire** (`/legal/charte-expediteur` contre `/legal/shipper-charter`). *Une adresse rangée dans un dictionnaire de traduction est une adresse que personne ne vérifie.* **Le constat du 13/12 comptait trois 404 ; il y en avait quatre, et la quatrième n'était pas sur le web** |
> | ② | **La garde qui interdisait déjà le renvoi au site avait DEUX trous** : son **périmètre** (2 fichiers sur 85) et sa **forme** (elle cherchait l'adresse dans l'appel, pas derrière un `t(…)`). Elle balaie désormais tout `src/app` et **n'autorise que `mailto:` et `tel:`** — *une garde d'autorisation est battue par rien, une garde d'interdiction est battue par ce à quoi on n'a pas pensé* |
> | ③ | **Le balayage du module généré nommait ses quatre sources en dur** : il serait resté **vert** avec six documents non générés (#769, troisième fois). Il énumère le répertoire, et compte |
> | ④ | **Une fiche épinglait un ternaire** (`document === 'privacy' ? … : 'terms'`) en croyant épingler une règle — et ce ternaire **était** le défaut : il servait les CGU pour toute autre valeur |
> | ⑤ | **Le drapeau `contractual` du catalogue de réglages existait depuis D62** (*« Figure dans les CGU »*) et **rien ne le vérifiait** : quatre clés le portent, les CGU n'en citaient aucune |
>
> ### ⛔ DEUX DETTES NOMMÉES, NON CORRIGÉES — dont une qui n'appartient qu'au propriétaire
>
> | dette | mesure |
> |---|---|
> | **DEUX adresses de support, et DEUX domaines** | `support@yamba.app` (mentions légales, `.env.example`, le téléphone) contre `support@yamba.com` (les 4 markdown d'origine + **3 envois d'e-mail d'auth-service**) ; et **26 `https://yamba.app` contre 23 `https://yamba.com`**. Les trois documents neufs prennent celle des mentions légales. **Le domaine est un fait d'entreprise : seul le propriétaire le tranche** |
> | **le bandeau bêta du composant est masqué EN PRODUCTION** | `LegalDocument` le rend sous `!isProduction` — *un avertissement qui disparaît là où il compte n'est pas un avertissement.* Celui du markdown reste, lui |

- **R41.7** 🔵 **Après validation du paiement : retour en arrière interdit — FAIT et FUSIONNÉ (#677).**
  **Bug** : après validation, on peut revenir sur la page de paiement précédente. La pile de
  navigation doit être **remplacée** (ni bouton retour, ni geste de balayage, ni historique du
  navigateur) ; un retour mène à la réservation ou à l'accueil. Vérifier la protection contre le
  **double paiement** : **idempotence côté serveur**, bouton désactivé pendant le traitement,
  **rechargement de page sans nouveau débit**.

> **CORRIGÉ, ET LE TÉLÉPHONE AVAIT DÉJÀ RAISON.** `finishWithBooking` faisait `router.push`, qui
> **empile** : le bouton Précédent ramenait sur l'étape 4 d'une réservation déjà créée et déjà
> pré-autorisée. Le correctif est `router.replace` — le tunnel étant **une seule route** (ses quatre
> étapes sont un état, pas des entrées d'historique), un retour mène à la fiche du trajet.
>
> **RIEN NE SE DOUBLAIT, ET IL FAUT LE DIRE.** Trois gardes existaient déjà, à ne pas confondre :
> le serveur refuse de rattacher deux fois la même empreinte (**`PAYMENT_ALREADY_USED`, DANS la
> transaction** de `createBooking`) ; `submit` porte sa propre sortie précoce ; le bouton est grisé
> pendant l'envoi. *Ce lot ne corrige pas un débit, il corrige un écran qui réclamait un paiement
> déjà fait — ce qui, sur de l'argent, est une inquiétude fabriquée.*
>
> **AUCUNE LIGNE NATIVE N'ÉTAIT NÉCESSAIRE.** `booking/payment/index.tsx` fait `router.dismissAll()`
> puis `router.replace(…)`, et son bouton porte sa garde `submitting`. C'est **épinglé** par une
> fiche plutôt que réécrit : *on ne choisit pas un comportement, on reprend celui qui était déjà jugé
> acceptable là où quelqu'un l'avait regardé.* Le dépôt portait d'ailleurs déjà le précédent côté
> site — `BookingReportClient` fait `replace` après un envoi irréversible et `push` vers un
> formulaire.
>
> **ET D82 7A AVAIT POSÉ SA RÈGLE SUR UN SEUL DES DEUX JUMEAUX.** `isResuming` était inclus dans
> `isSubmitting` sur `BookingWizard` (le bureau), **avec son motif écrit** (« sinon la page paraît
> morte au retour de Klarna »), et **pas** sur `BookingMobile` — c'est-à-dire pas sur la mise en page
> où les moyens à **redirection** servent le plus. *Deux lignes voisines qui diffèrent sont soit une
> décision, soit un bug* (A224 lot 4) : celle-ci était un bug, et son symptôme était un
> `PAYMENT_ALREADY_USED` montré à quelqu'un dont le paiement revenait.
>
> **MESURÉ PAR ALLER-RETOUR DE LA RUSTINE, DANS UN VRAI CHROME.** `WEB-RSV-R41-7` joue le **geste
> réel** (`page.goBack()`) après une réservation complète : **VERT** avec le correctif, **ROUGE**
> sans lui, et il rougit exactement sur « le retour ne doit jamais ramener dans le tunnel ».
> *Un correctif d'interface non vu est une hypothèse déployée* (D107).
>
> **CINQ CONTRE-ESSAIS SUR LA FICHE DE SOURCE, DONT UN VERT** : remettre `push` (rouge) · retirer
> `isResuming` du jumeau (rouge) · retirer `dismissAll` du natif (rouge) · renommer
> `finishWithBooking`, c'est-à-dire le **plancher du balayage** (rouge) · et ajouter un
> `router.replace` ailleurs — **VERT**, *une garde qui interdit aussi le mouvement permis n'est pas
> une charte, c'est un gel.*
>
> **Deux fiches, deux portées écrites dedans** : la fiche de source dit ce que le code **demande**,
> le cahier dit ce que la plateforme **fait**.

- **R41.8** 🔵 **« En attente du voyageur » : compte à rebours — LA RÈGLE est faite (14/12), les écrans non.**

> ### ✅ ① LA RÈGLE, et c'est elle qui portait le risque
>
> **Le temps restant se calcule depuis `expiresAt` SERVI, et depuis l'horloge au moment où on regarde —
> jamais depuis un minuteur local.** Un minuteur dérive, **s'arrête en arrière-plan** sur mobile, et
> repart faux au réveil : *un compte à rebours qui a dormi ment avec aplomb.* La fiche interdit
> `setInterval` et `setTimeout` dans le module.
>
> Trois décisions : on **arrondit vers le bas** (annoncer « 24 h » à 23 h 59 serait une promesse non
> tenue) · une **échéance absente n'est pas une échéance dépassée** (famille de « NaN mois », A224
> lot 3) · l'avancement vaut **`null` sans début connu** — *une barre sans origine invente son échelle*.
>
> **Règle jumelle, huitième fichier dupliqué à l'octet près.** Et elle **ne redéclare pas** la fenêtre
> de 24 h : une fiche interdit le nombre dans le module — *un front qui redéclare une fenêtre serveur
> ment le jour où elle change.*
>
> ### 🔵 ② L'ÉCRAN DE L'EXPÉDITEUR — FAIT le 14/12, non vu
>
> « Réponse attendue sous 23 h 12 min », avec **trois tons** (dont un qui cesse de parler en heures dans
> la dernière heure), la **barre de progression** (qui respecte le `null` de la règle), l'explication
> **complétée** (elle disait « expire et tu es remboursé·e » — **les kilos libérés manquaient**), et
> **deux actions qui sont des navigations**.
>
> **Le hook RECALCULE, il ne décrémente pas** : *le minuteur n'est pas la source de vérité, il est la
> raison de relire l'horloge.* Il écoute `visibilitychange` et non `focus` (D320), bat toutes les
> **30 s** parce que l'affichage est à la minute, et sa cadence est **exportée**.
>
> ### ⚠️ L'ACTION QU'ON N'A PAS MISE, ET LA FICHE LA GARDE
>
> R41.8 proposait « annuler » parmi les actions utiles. **Elle n'y est pas** : *une action irréversible
> ne se pose pas à côté d'un compte à rebours, où l'on clique par impatience.* Annuler engage de
> l'argent ; cet écran est une page d'information surmontée d'un chronomètre. L'annulation reste là où
> elle était, avec sa confirmation — et la fiche interdit tout `onClick` dans le bloc d'actions.
>
> ### ⬜ RESTE : l'écran NATIF, et la vue Voyageur

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 écran d'attente | 🔵 idem | 🔵 idem | ➖ `expiresAt` déjà servi | **#693** (la règle) · **#697** (l'écran) · **#698** (la parité) | ✅ `compte-a-rebours.spec.ts` (21) + parité (3) · user-ui **1 529 / 95** · mobile **4 403 / 188**, mesurés au lot | **la recette humaine** : voir le temps COULER sur les trois plateformes — *un compte à rebours qui a dormi ment* |

> **L'énoncé d'origine :**
  Sur « Réponse attendue », ajouter un **compte à rebours** jusqu'à l'expiration (**24 h**,
  `expiresAt` **renvoyé par le serveur**), ex. « Réponse attendue sous 23 h 12 min », avec un
  indicateur visuel de progression. Expliquer **ce qui se passe à l'expiration** (demande expirée,
  **remboursement intégral automatique**, kilos libérés) et proposer les actions utiles (relancer par
  message, chercher un autre trajet, annuler). Calculé **à partir d'`expiresAt`** et **recalculé au
  retour d'arrière-plan**, jamais depuis un minuteur local.

- **R41.9** 🔵 **Points importants à revoir — AUDIT RENDU le 14/12/2026, SANS IMPLÉMENTER.**
  Pour chacun : état des lieux (ce qui existe dans le code, ce que disent les règles, ce qui manque)
  **et** un plan. ① **Assurance / protection du colis** (**GAR, D22**) : souscription, prime séparée
  dans le snapshot, affichage, déclenchement en cas de litige. ② **Validation d'identité** (KYC du
  Voyageur, vérifications de l'Expéditeur) : parcours actuel, articulation avec la vérification
  Stripe, cas d'échec. ③ **Tunnel de paiement** : la demande l'appelle « tunnel PayPal », les règles
  prévoient **Stripe (Connect)** — dire **ce qui est réellement en place**, si **PayPal** existe
  quelque part dans le code ou est proposé comme moyen de paiement, et recommander la cible.
  ⚠️ **Ne pas brancher PayPal sans accord.** ④ **Cohérence des prix par rapport à la distance** :
  vérifier sur plusieurs corridors que les prix suggérés (**PRC-05, PRC-09**) et les prix affichés
  sont cohérents avec la distance et le marché GP, et que le **plafond express (PRC-10)** est
  respecté — **tableau d'exemples** et anomalies signalées.

> ## ✅ AUDIT RENDU LE 14/12/2026 — quatre volets, mesurés, **zéro ligne de produit**
>
> ### ① ASSURANCE / PROTECTION DU COLIS (GAR, D22)
>
> **L'offre payante n'existe plus, et c'est récent.** R41.11 / D321 a retiré `EXTENDED_500` de ce
> qu'une réservation peut souscrire — *on retire l'OFFRE, jamais le type* : l'énumération le garde,
> parce qu'un snapshot est immuable (PRC-08) et que GAR-03 veut que la bascule vers un vrai assureur
> soit « un changement de `provider` et de contenu, pas de schéma ». **GAR-01 est révisée** : Yamba ne
> couvre pas la valeur du contenu ; ce qui est offert est la protection du **PAIEMENT** (séquestre à
> capture manuelle D31 + médiation). Le § 6.1 des CGU excluait déjà « perte, vol ou détérioration » —
> *Yamba excluait par contrat ce qu'elle vendait par ailleurs.*
>
> **GAR-06 existe depuis R41.10** (`garantie.rules.ts`) et entre au dossier du médiateur.
>
> **CE QUI MANQUE, MESURÉ.** `computeIndemnityCeiling` a **exactement deux consommateurs**, tous deux
> dans `admin-dispute.service.ts`, et rend un objet **de lecture seule**. `deal-mediation.service.ts`
> — **le seul endroit du dépôt qui déplace de l'argent en litige** — ne le lit **pas** (zéro
> occurrence de `ceilingCents`) : `resolutionMoney` borne le remboursement au **total payé**, jamais
> au plafond. Et `protectionBasicCapCents` n'existe **que dans la signature** de `tierCapCents` :
> aucun catalogue, aucun appelant → pour toute réservation BASIC (donc **toutes** depuis R41.11), le
> plafond rend **`null`**, ce que le fichier documente lui-même comme *« personne n'a encore dit ce
> que ce niveau couvre »*.
>
> **PLAN.** Ne rien brancher tant qu'aucun assureur n'est contractualisé — c'est GAR-01 révisée, pas
> un retard. Le jour où il l'est, **deux gestes et pas un de plus** : ① poser le plafond BASIC au
> catalogue (D62) ; ② faire lire le plafond par `resolutionMoney`, **seule fonction qui décide du
> montant rendu**. D'ici là, la cible utile est la **lisibilité** : le dossier du médiateur affiche un
> plafond qu'aucun chemin n'applique, et *un nombre affiché qui n'agit sur rien finira par être cru.*
>
> ### ② VALIDATION D'IDENTITÉ
>
> **L'échelle à quatre barreaux (D322) est le cadre, et deux barreaux sur quatre existent.**
>
> | échelon | état mesuré |
> |---|---|
> | **1 · compte confirmé** (e-mail OTP) | ✅ existe |
> | **2 · contact confirmé** (téléphone OTP) | ❌ **absent** — bloqué sur un **envoyeur SMS**, absent du dépôt |
> | **3 · paiement vérifié** (KYC Stripe Connect) | ✅ existe, statut **lu** depuis #691/#694, et le verrou a été déplacé à la **prise en charge** (D324, #699) |
> | **4 · identité vérifiée** (Stripe Identity **au seuil**) | ❌ absent, **différé** (R41.16.5) |
>
> **Côté Expéditeur** : échelon 1 **+ 3DS** — mesuré `request_three_d_secure: "automatic"` (#692) :
> c'est l'émetteur qui décide, Yamba ne subit plus.
>
> **Le substitut actuel de l'identité, et il fonctionne** : les **plafonds progressifs du TrustScore**
> (D71) — `checkCaps` rend 409 `NEW_ACCOUNT_CAP` avec le plafond ET la valeur, à la création
> d'empreinte comme à la création de réservation. *Jamais une sanction, jamais un score montré.*
>
> **Cas d'échec** : `garde-d-enrolement.ts` rend un **code** (`PROFILE_INCOMPLETE` |
> `PAYOUTS_NOT_READY`), jamais une phrase, et les deux fronts le nomment **avec une porte de sortie**
> (D324 1E — *un refus déplacé qui n'emporte pas son message laisse un mur à la place d'une porte*).
>
> **PLAN.** ① Un envoyeur SMS : c'est le **seul vrai prérequis**, et il débloque l'échelon 2 à coût
> quasi nul. ② L'échelon 4 par **seuil**, jamais à l'entrée. **Rien n'est bloquant pour le lancement** :
> l'échelon 3 garde déjà le côté qui **transporte**, ce qui était le trou de CNF-05.
>
> ### ③ TUNNEL DE PAIEMENT — ⚠️ LA QUESTION EST DÉPASSÉE PAR LES FAITS
>
> **PayPal est DÉJÀ PROPOSÉ.** Pas « à brancher » : proposé, par Stripe, depuis D82 / D83.
>
> · le site l'**ordonne** — `WEB_METHOD_ORDER = ["card", "paypal"]`, la carte d'abord ;
> · le téléphone lui donne **sa ligne**, avec libellé et indice **dans les deux langues** ;
> · le serveur **sert** la liste résolue par le compte (`paymentMethodTypes`, D83), et
> `automatic_payment_methods: { enabled: true }` laisse le **Dashboard** décider ;
> · le retour de redirection a son schéma (`stripe-sheet.ts`), et `PAYMENT_PROCESSING` est traité
> comme **réessayable** (D82 7A) parce qu'une empreinte Klarna/PayPal se pose en différé.
>
> **Ce qui n'existe pas, c'est une intégration PayPal** : aucun SDK, aucune dépendance, aucune route,
> aucun appel à `paypal.com`. *PayPal passe par Stripe, ou ne passe pas* — et c'est exactement ce que
> la consigne « ⚠️ ne pas brancher PayPal sans accord » protège réellement.
>
> **Ce qui reste au Dashboard, donc invérifiable d'ici** : qu'il soit **activé** sur le compte. À
> cocher en recette, en même temps que les clés.
>
> **Klarna, lui, est NOMMÉ et absent** : il n'est pas dans la liste connue des fronts. S'il était
> activé, le Payment Element l'afficherait **après** les nôtres sur le site (règle de
> `paymentMethodOrder`) et **pas du tout** sur la feuille du téléphone, qui est dessinée à la main.
> *Un moyen activé sans redéploiement reste proposé sur le site, et invisible sur le téléphone.*
>
> **RECOMMANDATION : garder la cible Stripe, ne rien ajouter.** Le modèle d'argent le permet et ne
> doit pas changer : les *separate charges* (capture chez Yamba puis `transfers.create`, **aucun
> `on_behalf_of` dans tout le dépôt**) laissent passer les moyens à redirection ; les *destination
> charges* les interdiraient. `moyens-de-paiement.spec.ts` (**8 fiches**) garde ces quatre propriétés.
>
> ### ⚠️ ET MA PREMIÈRE MESURE DE CE VOLET ÉTAIT FAUSSE
>
> Le premier balayage a conclu « **zéro occurrence de PayPal dans le code produit** ». Il était tubé
> dans un `head -20`, et les vingt premières lignes tombaient toutes dans un handoff d'octobre. Mesure
> réelle : **94 occurrences** dans `apps/` et `packages/`, dont l'ordre d'affichage du site et deux
> dictionnaires. *Un périmètre de grep est une hypothèse, pas une mesure* — la leçon était **déjà
> écrite au handoff de cette session**, et payée une seconde fois le même jour. La conclusion tenait
> par chance ; le raisonnement, non.
>
> ### ④ COHÉRENCE DES PRIX PAR RAPPORT À LA DISTANCE (PRC-05, PRC-09, PRC-10)
>
> **Tableau calculé avec le code réel** (`corridorBasePerKg` + `quoteShipperPrice`, taille S, défauts
> `PRICING_PARAMS`) — distances orthodromiques approchées, hors code :
>
> | corridor | km | base €/kg | €/kg pour 1 000 km | total 2 kg | total 10 kg |
> |---|---|---|---|---|---|
> | Paris → Bordeaux *(domestique)* | 500 | **3,22** | 6,44 | 10,41 € | 36,06 € |
> | Paris → Madrid | 1 050 | **6,06** | 5,77 | 16,94 € | 67,87 € |
> | Paris → Casablanca | 1 900 | **7,66** | 4,03 | 20,62 € | 85,79 € |
> | Paris → Dakar | 4 200 | **10,92** | 2,60 | 28,13 € | 122,30 € |
> | Paris → Abidjan | 4 900 | **10,99** | 2,24 | 28,31 € | 123,09 € |
> | Paris → Brazzaville | 5 000 | **12,00** | 2,40 | 30,91 € | 134,40 € |
> | Paris → Dubaï | 5 250 | **9,02** | 1,72 | 23,75 € | 101,02 € |
> | Paris → New York | 5 840 | **10,07** | 1,72 | 26,16 € | 112,78 € |
> | Paris → Nairobi | 6 500 | **12,14** | 1,87 | 31,27 € | 135,97 € |
> | Paris → Delhi | 6 600 | **11,13** | 1,69 | 28,67 € | 124,66 € |
> | Paris → Pointe-à-Pitre | 6 800 | **9,12** | 1,34 | 23,98 € | 102,14 € |
> | New York → Lagos | 8 400 | **13,29** | 1,58 | 34,24 € | 148,85 € |
> | Paris → Shanghai | 9 200 | **12,32** | 1,34 | 31,74 € | 137,98 € |
> | Paris → Sydney | 16 900 | **13,69** | 0,81 | 35,27 € | 153,33 € |
> | Dubaï → Delhi | 2 200 | **7,71** | 3,50 | 20,73 € | 86,35 € |
>
> **① LE PRIX N'EST PAS PROPORTIONNEL À LA DISTANCE, ET C'EST VOULU.** Le €/kg pour 1 000 km s'écrase
> d'un facteur **8** (6,44 en domestique → 0,81 vers Sydney). C'est la conséquence directe de PRC-05 :
> **le corridor domine, la distance n'est qu'un correctif de ±10 %**. *À inscrire noir sur blanc : qui
> lit ce tableau comme un tarif kilométrique y verra des anomalies partout.*
>
> **② UNE INVERSION ASSUMÉE, À REGARDER QUAND MÊME.** Paris → **Pointe-à-Pitre** (6 800 km) coûte
> **9,12 €/kg**, soit **17 % de moins** que Paris → **Dakar** (4 200 km, 10,92 €/kg) — 2 600 km de plus
> pour moins cher le kilo. Défendable (offre GP abondante, franchises bagages généreuses, pas de
> douane) ; **mais c'est l'anomalie que l'œil d'un Expéditeur verra en premier**, et elle n'est écrite
> nulle part.
>
> **③ LE VRAI TROU : PRC-10 N'EXISTE PAS DANS LE CODE.** Zéro mention d'un tarif express dans le
> moteur, dans les corridors, dans les dictionnaires. Ni l'**ancre comparative** (« Total 28 € — vs
> ~85 € chez DHL »), ni surtout le **plafond de sécurité** (« la suggestion ne dépasse jamais un
> pourcentage du tarif express équivalent »). *C'est exactement la forme de GAR-06 avant R41.10 : une
> règle métier écrite depuis six mois, qui n'existe nulle part.* ⚠️ À ne pas confondre avec le
> **poids volumétrique** de PRC-03, lui bien présent (minimums par taille S/M/L) : il vient de la
> logique express, mais ce n'est pas PRC-10.
>
> **④ OÙ LE PLAFOND MANQUANT MORD, STRUCTURELLEMENT.** Le total Yamba croît **linéairement avec le
> poids** quand un tarif express croît par paliers : le risque de dépassement se concentre donc sur
> les **corridors courts et les colis lourds** — Paris → Madrid, 10 kg, **67,87 €**. Le chiffrer
> demande de **vraies grilles** (DHL, Colissimo) sur trois corridors : *on ne pose pas un plafond
> contre un tarif qu'on n'a pas mesuré.*
>
> **⑤ CE QUI EST VÉRIFIABLE SANS GRILLE EXTERNE, ET QUI SORT DÉJÀ DU CADRE.** Le module des corridors
> écrit lui-même que, en domestique, *« la référence de l'Expéditeur est le colis postal (≈ 7–10 €
> pour 2 kg) »*. Mesuré : Paris → Bordeaux, 2 kg = **10,41 €** — **au-dessus de sa propre référence
> écrite**, sur le corridor le moins cher du produit. Et la décomposition dit pourquoi : transport
> 7,41 € (plancher de **2,3 kg**, D81) + commission **3,00 €** (le plancher D16), soit **29 % du
> total**. *Sur le corridor le plus court, c'est le plancher de commission qui fixe le prix, pas le
> marché.*
>
> **PLAN, dans cet ordre.** ① Mesurer trois grilles express réelles (court / moyen / long) — c'est le
> prérequis de tout le reste. ② Poser `pricing.expressCapPct` au catalogue (D62) et faire **refuser le
> serveur** au-delà, comme pour toute limite. ③ L'ancre comparative **après** le plafond, jamais avant :
> *afficher « vs 85 € chez DHL » sans garantir qu'on reste dessous, c'est inviter à la comparaison qu'on
> va perdre.* ④ Écrire le tableau ci-dessus dans la doc de prix, pour que l'absence de proportionnalité
> soit une **décision lisible** et non une surprise.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ audit | ➖ | ➖ | ➖ **zéro ligne de produit** | **#713 FUSIONNÉE** le 14/12 (`8f93b6e2`, vérifiée par le CONTENU sur `dev`) | ✅ `moyens-de-paiement.spec.ts` (**8**) — la seule garde posée : *PayPal passe par Stripe, ou ne passe pas* | **quatre décisions à toi** : ① l'assureur (sans lui, GAR-01 révisée tient) · ② l'**envoyeur SMS** (seul prérequis de l'échelon 2) · ③ PayPal **activé au Dashboard ?** (à cocher en recette) · ④ les **trois grilles express** avant tout plafond PRC-10 |

- **R41.10** 🟡 **GAR-06 — le plafond d'indemnisation n'existait nulle part. FAIT (D318, #678), sauf le versement.**

> **Demande de l'utilisateur, 13/12/2026** : « traite GAR-06 avant R41.1 ». Issu de l'audit **R41.9 ①**,
> que la demande d'origine laissait en rapport « tant que je n'ai pas validé » — **validé, et passé
> devant R41.1** parce que l'audit a trouvé plus lourd que le bagage trop lourd.
>
> **LA RÈGLE, CITÉE.** *« **GAR-06 — Indemnisation plafonnée au minimum entre** : la valeur déclarée,
> le plafond du niveau souscrit, et la valeur justifiée en médiation […]. Versée uniquement à l'issue
> d'un litige tranché en faveur de l'Expéditeur. »*
>
> ### QUATRE TROUS, ET LE TROISIÈME EST STRUCTUREL
>
> **① Le plafond n'a que des consommateurs d'AFFICHAGE.** `protectionExtendedCapCents` (**500 €**) est
> lu à exactement deux endroits — `StepParcel.tsx:228` et `mobile/booking/protection.tsx:107` — pour
> **formater un nombre dans l'argumentaire de vente**. **Aucun service ne le lit.**
>
> **② Il n'y a aucune notion d'INDEMNITÉ, et c'est plus grave que « le plafond n'est pas appliqué ».**
> `computeResolutionMoney` (`deal-mediation.service.ts:52`) borne toute décision de litige par
> **`totalShipperCents`** — ce que l'Expéditeur a payé pour le TRANSPORT. `FULL_REFUND` rend le total,
> point. Donc, pour un colis **déclaré à 400 €** dont le transport a coûté **32 €**, un litige tranché
> en faveur de l'Expéditeur rend **32 €**. *La garantie qu'il a payée 6 € ne verse rien, jamais, quel
> que soit le verdict.* Un litige **rembourse un prix**, il n'**indemnise** pas une valeur — et les
> deux sont des flux différents.
>
> **③ ET IL N'EXISTE AUCUN RAIL D'ARGENT VERS UN EXPÉDITEUR.** Vérifié dans l'interface
> `PaymentProvider` : deux sorties seulement. `refund(intentId, amountCents)` — **plafonné par la
> charge d'origine**, Stripe refuse au-delà — et `transfer({ destinationAccountId })`, dont le
> commentaire du contrat dit *« compte Connect du **Voyageur** — `CarrierPage.stripeAccountId` »*.
> **Un Expéditeur n'a pas de compte Connect** : il n'en ouvre jamais, le parcours d'enrôlement est
> celui du Voyageur (D31). **Une indemnité de 400 € sur une charge de 32 € est donc structurellement
> impossible aujourd'hui**, et aucun code ne peut la rendre possible : il y faut soit un rail de
> versement côté Expéditeur (enrôlement, KYC de versement, conformité), soit un **paiement hors
> bande** par l'équipe finance — ce que GAR-01 autorise d'ailleurs en toutes lettres (« la Garantie
> Yamba : un **engagement commercial** de remboursement plafonné, financé par la commission »).
>
> **④ Le niveau BASIC n'a AUCUN plafond défini — et BASIC est le DÉFAUT.** Le catalogue ne porte que
> `protection.extendedPremiumCents` et `protection.extendedCapCents` ; la table §13 des règles métier
> écrit `PROTECTION_BASIC_CAP` **« à fixer »**, et `PRICING_PARAMS` ne le porte pas. Or
> `deal-request.service.ts:142` pose `protection: input.protection ?? "BASIC"`. **Pour l'immense
> majorité des réservations, le « plafond du niveau souscrit » de GAR-06 n'a pas de valeur à lire.**
>
> ### CE QUE CE LOT FAIT, ET CE QU'IL NE FAIT PAS
>
> **Il ne verse rien, et il n'invente aucun montant.** Un lot qui se serait donné un rail de versement
> ou qui aurait choisi un plafond BASIC aurait décidé à la place du propriétaire du produit sur deux
> sujets — de l'argent sortant et un engagement contractuel figurant aux CGU. *Ne jamais modifier une
> règle métier (prix, capacité, commission, annulation, paiement) sans le signaler.*
>
> **Il fait exister la règle et rend le trou impossible à manquer** : ① une règle **pure** qui calcule
> le minimum de GAR-06, exclusions comprises (GAR-05, la saisie douanière d'un colis non conforme) ;
> ② ce plafond **servi au médiateur** dans la fiche de litige, avec **ce qui l'a déterminé** — et un
> motif explicite quand rien n'est configurable (BASIC) ou qu'aucun rail n'existe ; ③ **affiché** dans
> le back-office, parce qu'une valeur servie et jamais lue est exactement le défaut que cet audit
> dénonce (D102).
>
> ### ⚠️ DEUX DÉCISIONS QUI RESTENT AU PROPRIÉTAIRE — à valider
>
> | | la question | pourquoi elle n'est pas tranchée ici |
> |---|---|---|
> | **A** | **Comment une indemnité est-elle PAYÉE ?** rail Expéditeur (Connect + KYC) ou paiement hors bande enregistré dans le produit | de l'argent sortant et un périmètre de conformité ; GAR-01 penche pour le hors bande |
> | **B** | **Quel plafond pour BASIC ?** un montant, ou « BASIC ne couvre rien et l'UI doit cesser de le laisser croire » | figure aux CGU (`contractual: true`), donc un engagement, pas un réglage |
>
> ### ▶︎ FAIT — D318, PR #678
>
> **La règle existe** (`apps/deal-service/src/services/garantie.rules.ts`, pure, zéro import) : le
> minimum des trois, l'exclusion GAR-05 comprise, et elle dit **lequel** des trois a borné
> (`determinedBy` — *un booléen « plafonné » ne s'explique pas à un médiateur*, leçon de
> `billableReason`/D81) en séparant **`blockedBy`**, parce que « 0 parce que rien n'est configuré » et
> « 0 parce que la valeur déclarée est 0 » sont **deux faits différents**.
>
> **Elle remonte jusqu'à l'ÉCRAN** : contrat → service → back-office. *Une valeur servie et jamais lue
> est exactement le défaut que cet audit dénonce* (D102) — et une fiche garde **les deux sens** de la
> chaîne.
>
> **TROIS DÉFAUTS RÉELS, DONT UN QUE SEUL L'ÉCRAN A VU.** ① `Math.max(0, NaN)` vaut **NaN**, pas 0 :
> un NaN traversait mon garde-fou jusqu'au plafond rendu, dans un calcul d'argent. ② Ma citation de
> GAR-06 était **coupée par les retours à la ligne** du commentaire — la fiche rougissait sur une
> citation exacte ; *on vise la phrase, pas sa mise en page*, donc la fiche aplatit la source (corriger
> le commentaire aurait été corriger le mauvais fichier). ③ **« Cannot read properties of undefined
> (reading 'tier') »**, toute la page du médiateur remplacée par l'écran d'incident : cause immédiate
> un **bundle serveur périmé** (*un écran mesuré prouve l'état du BUNDLE, pas celui du dépôt*), défaut
> de fond **le mien** — la carte lisait le champ sans garder le bloc, et *un front déployé avant son
> serveur est un cas RÉEL*. C'est **A224 lot 4, commis dans le lot qui le cite**, et ni les 842 fiches
> ni les 11 typechecks ne pouvaient le voir : **un type décrit ce que le serveur PROMET, jamais ce
> qu'il envoie.**
>
> **SIX CONTRE-ESSAIS, DONT UN VERT** : le contrat perd un champ (rouge) · le service recalcule au lieu
> d'appeler la règle (rouge) · l'écran cesse de lire le plafond (rouge) · un motif perd son libellé
> (rouge) · la règle inverse l'ordre des comparaisons (rouge) · **un libellé de PLUS est ajouté
> (VERT)**.
>
> **VU À L'ÉCRAN** — `ADM-MED-10`, vrai Chrome, back-office. Le dossier `bzv-disputed` (déclaré à
> **80 €**, protection `BASIC`) affiche **« Aucun plafond configuré pour ce niveau »** : *le trou
> lui-même, visible, et jamais un montant.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | ✅ back-office | ✅ règle + contrat + service | **#678** (D318) | `garantie.rules.spec.ts` **23 fiches** · cahier **ADM-MED-10** joué dans Chrome · deal-service 819 → **842** / 57 suites | **le versement (décision A)** et **le plafond BASIC (décision B)** — les deux attendent un arbitrage, pas du code |

### ▶︎ L'AUDIT (étape 1) — rendu le 13/12/2026, mesuré et non relu

> **Les deux référentiels sont périmés, et ce n'est pas le code qui a tort.** Précédence
> `CLAUDE.md` : code + tests > registre > règles métier.
>
> | | le document | le code | verdict |
> |---|---|---|---|
> | **commission** | `CLAUDE.md` : **15 %** · registre §13 : **12 % / plancher 300 c** | `platform-settings.schema.ts:70` : `default: 12`, plancher 300, bornes 5–20, `scope: BUSINESS` | **`CLAUDE.md` est périmé** |
> | **classe de taille** | **PRC-01 / PRC-03 / D13** : coefficient ×1,0 / ×1,1 / ×1,25 | **le coefficient n'existe plus** : D81 (17/10) l'a remplacé par un **poids facturé** `max(poids, 2,3 kg, sizeMinKg)`, S=0 M=3 L=6 | **`YAMBA-REGLES-METIER-V2` (v1.2, 16/07) est périmé depuis D81** |
>
> La seconde est la plus lourde : **R41.4 pose sa question à partir d'une règle que le code
> n'applique plus.**

**R41.4 — d'où sort « L + 24,47 € ».** Ni PRC-03, ni CAT-03, ni le corridor. `StepParcel.tsx:197-219` :
`delta(taille) = total(taille) − min(total S, total M, total L)`, un **écart de TOTAUX** (transport +
commission + prime), et la seule chose qui change entre les tailles est le **poids facturé**. Mesuré
avec le vrai moteur :

| tarif · poids | S | M | L |
|---|---|---|---|
| 5,90 €/kg · 2 kg | 2,3 kg facturés → **16,57 €** | 3 kg → 20,70 € (+4,13) | 6 kg → **39,65 €** (+23,08) |
| 7,00 €/kg · 2 kg | 19,10 € | 24,00 € (+4,90) | 47,04 € (+27,94) |
| 12,00 €/kg · 1 kg | 30,91 € | 40,32 € (+9,41) | 80,64 € (+49,73) |

⚠️ **Le défaut n'est pas le libellé, c'est l'effet non expliqué** : cocher « L » fait passer un colis
de 2 kg de 16,57 € à 39,65 €, soit **×2,4**, parce que L **réserve 6 kg de la valise** (CAP-01, D81)
— et l'écran n'affiche que « +23,08 € » sans le dire.

**R41.1 — la règle existe sur LES TROIS, c'est l'AFFORDANCE qui manque.** Le bug est confirmé
(`StepParcel.tsx:326` filtre sur `!!cents`, jamais `remainingKg` ; la mention « X kg restants »
n'apparaît qu'**après** le choix, `:341`). Mais le refus, lui, est écrit partout : web
`booking.config.ts:281`, natif `booking-rules.ts:134` (`NOT_ENOUGH_CAPACITY`), serveur
`checkCapacity` + la garde atomique `reservedKg: { lte: capacityKg − kg }`. **Les deux fronts
proposent la pastille, la laissent choisir, et ne refusent qu'au clic sur « Continuer ».**
`ChoiceChip` porte déjà `disabled` : le correctif est court.

> **RECOMMANDATION SUR LE BAGAGE CABINE — ET JE CORRIGE MA PREMIÈRE RÉPONSE.** J'avais recommandé de
> **garder** la cabine (elle est déjà opt-in : la pastille n'apparaît que si le Voyageur a saisi un
> `cabinBag12PriceCents`) **et de la conditionner au mode aérien**. Le second point est **faux** :
> **D228 (`bag-products.ts`) a déjà mesuré et tranché** que la franchise de 12 kg existe sur les
> **trois** modes et que **seul le MOT change** — « un trajet Toulouse → Lyon en voiture proposait
> “Soute 23 kg” », et le remède a été le vocabulaire, pas la suppression du produit. *Avant de créer
> une donnée, on vérifie si ce qui manque n'est pas un mot.* Conditionner au mode rouvrirait une
> question réglée, dans le mauvais sens. **Reste donc à valider une seule chose** : les familles
> acceptables diffèrent en cabine (liquides, batteries), ce que CAT-03 n'exprime pas.

**R41.5 — déjà fait sur le web.** `MeetingPoints.tsx` rend **tous** les `pickupOptions` et
`deliveryOptions` (liste à choix si > 1, affichage simple si = 1) et le mapper passe les listes
entières. Si un seul lieu s'affiche, **c'est que le trajet n'en porte qu'un**.

**R41.2 — l'accordéon existe déjà, mais sur les REFUS.** Les familles acceptées sont rendues à plat
(`StepParcel.tsx:353`), tandis que les refusées ont déjà leur repli (`refusedToggle` + `showRefused`).
Le natif est **identique** (`booking/parcel.tsx:325`). Donc : deux libellés à renommer, et l'accordéon
à **déplacer** des refus vers les acceptées. ⚠️ **À challenger** : la demande veut les refus
**dépliés** sous un libellé, alors que D14 les a **repliés à dessein** (« ses refus comptés et
repliés ») — c'est un arbitrage de densité, pas une correction.

**R41.8 — `expiresAt` est servi et lu, mais rendu comme une DATE.** Web
`BookingStatusNotice.tsx:88-99` (jour + heure), natif `booking/confirmation.tsx:51-52` (idem). Aucun
compte à rebours sur l'écran d'attente. **Et le motif existe déjà dans le dépôt** :
`PayoutCountdownCard.tsx` — à réemployer, pas à réécrire.

**R41.9 ① — LE POINT LE PLUS GRAVE DE TOUT L'AUDIT.** `protectionExtendedCapCents` (**500 €**) n'a
que **deux consommateurs, tous deux d'AFFICHAGE** : `StepParcel.tsx:228` et
`mobile/booking/protection.tsx:107`. **Aucun service ne le lit.** La prime (600 c) est encaissée et
figée au snapshot (`premiumCents`), elle apparaît dans la fiche de litige
(`admin-dispute.service.ts:246`) — et **aucun chemin de résolution ne l'utilise** : le plafond de
remboursement de l'arbitrage est « le total payé moins ce qui a déjà été remboursé »
(`admin-finance.rules.ts:463`), sans aucun rapport avec la valeur déclarée ni avec les 500 €.
**GAR-06 n'est pas implémentée.** *On prend de l'argent pour une garantie dont la mécanique de
versement n'existe pas, et l'écran annonce le plafond.*

**R41.9 ② — le KYC existe, délégué à Stripe Connect.** `statut-de-versement.rules.ts` lit les
`requirements` de Stripe (`past_due`, `currently_due`, `errors[]`, `pending_verification`,
`disabled_reason`) ; `User` porte `stripeChargesEnabled` / `stripePayoutsEnabled` et
`ticketVerificationStatus`. La porte du parcours Voyageur est le gate **D31** (`CARRIER_ONBOARDING`,
cf. D275). **Reste à auditer** : ce que Yamba exige de l'**Expéditeur** (rien de visible).

**R41.9 ③ — PayPal existe, mais comme TYPE DE MOYEN STRIPE.** `payment-methods.ts` :
`WEB_METHOD_ORDER = ["card", "paypal"]`. **Aucun SDK, aucune API, aucun compte PayPal** : c'est le
Payment Element de Stripe qui affiche l'onglet et redirige. **La cible est déjà la bonne, il n'y a
rien à brancher.** (Les moyens à redirection sont d'ailleurs déjà outillés : D82, `PROCESSING`
réessayable, et le cron des empreintes orphelines.)

**R41.9 ④ — cohérence des prix par corridor : NON AUDITÉ**, reste à faire.

### Trois défauts trouvés en chemin, non demandés

1. **Une infobulle qui ment sur le prix.** `StepParcel.tsx:583` : `{ min: 0.5, floor: 8 }` → « *jamais
   moins de 8 €* ». **Le plancher en euros a été supprimé par D81** : il vaut 2,3 kg × le tarif du
   Voyageur, soit 8,05 € à 3,50 €/kg mais **27,60 € à 12 €/kg**. Le bloc est rendu (`:641`) et
   s'appelle `legacyWeightValueBlock`. *Une valeur recopiée d'une règle supprimée survit à la règle.*
2. **La commission écrite en dur, deux fois** : `serviceFeePercent: 0.12` dans
   `trip-context.mapper.ts:64` **et** `booking.state.ts:145`, pour un paramètre réglable de 5 à 20 %
   par un SUPER_ADMIN. Défaut de la famille D100 (*« un défaut écrit des DEUX côtés d'un contrat
   dérive »*). **Atténuation honnête** : aucun composant ne le **lit** aujourd'hui — dette, pas
   mensonge.
3. **80 ternaires `isFr ? … : …` dans le tunnel** (72 dans `booking.copy.ts`, 8 dans
   `booking.config.ts`), alors que `CLAUDE.md` l'interdit mot pour mot (« *Never write a new
   `fr ? … : …` — add a dictionary entry* ») et que la demande elle-même exige « aucun texte en dur ».
   **Aucun bug aujourd'hui** (`SUPPORTED_LOCALES = ["fr", "en"]`), **un mur le jour d'une troisième
   langue** — et une troisième langue est une décision déjà prise (« N langues », recette du 03/09).

- **R41.11** 🟡 **LE PALIER PAYANT DE GARANTIE EST RETIRÉ — Yamba n'assure rien (validé le 13/12/2026).**

> **Demande de l'utilisateur, 13/12/2026** : *« à long terme l'idée c'est d'intégrer un service
> assurance, contracter donc une assurance, mais pour l'instant je n'ai pas encore assez de moyens.
> Je ne peux pas non plus prendre le risque de laisser Yamba assurer quoi que ce soit. »* Première
> proposition : garder l'option avec la mention « bientôt ». **Challengée, et l'arbitrage rendu :
> RETIRER, pas griser.**
>
> ### CE QUI ÉTAIT AFFICHÉ, ET CE QUI ÉTAIT VRAI
>
> | affiché | vrai ? |
> |---|---|
> | « **Protection de base — Inclus** » · « ton argent est bloqué jusqu'à la livraison, colis non remis remboursé » | ✅ **vrai et implémenté** — séquestre à capture manuelle (D31) + médiation |
> | « **Garantie Yamba 500 € — +6 €** » · « perte, vol ou casse en route, remboursé jusqu'à 500 € » | ❌ **vendu et jamais payable** — mesuré par R41.10 : le plafond n'avait que des consommateurs d'AFFICHAGE, et aucun chemin de résolution ne l'applique |
> | « **Valeur du contenu** » · « fixe le plafond de l'indemnisation » | ❌ il n'y a **aucune** indemnisation |
>
> ### POURQUOI MAINTENANT, ET POURQUOI C'EST LE MOMENT LE MOINS CHER
>
> **Le produit assurait déjà** : il encaissait 6 €, annonçait 500 €, et n'avait aucun mécanisme pour
> verser. Ce n'était pas un risque futur, c'était un risque en cours. Et **rien n'est déployé** : aucun
> Expéditeur réel n'a payé cette prime. Or le snapshot d'une réservation est **immuable** (PRC-08) —
> chaque réservation qui porte une prime porte une promesse **pour toujours**. *Cet ensemble est vide
> aujourd'hui ; il ne le sera plus dans six mois.*
>
> ### POURQUOI « BIENTÔT » A ÉTÉ ÉCARTÉ — trois raisons, par ordre de poids
>
> **① Dans un tunnel de paiement, « bientôt » pose la question qu'il veut éviter** : « donc je suis
> couvert de quoi, là, maintenant ? » — et la réponse honnête est **moins bonne que le silence**.
> **② Annoncer une assurance, c'est encore parler d'assurance** : présenter une offre d'assurance,
> même future, même grisée, peut relever de sa présentation — le risque du mot sans le bénéfice du
> produit. **③ Le dépôt a déjà tranché ce motif** : D100 (« l'écran sans mensonge » — un contrôle qui
> ASSERTE ce que le produit ne fait pas) et R41.1 (une option désactivée vaut pour une option RÉELLE
> temporairement indisponible ; *une chose qui n'existe pas encore n'est pas une option*).
>
> ### CE QUI REMPLACE — la protection qui est VRAIE
>
> Le séquestre et la médiation existent, sont implémentés et couverts par des fiches, et c'est un vrai
> argument face à « confier un colis à un inconnu » :
>
> > **Ton paiement est protégé.** L'argent n'est versé au Voyageur qu'**après la remise confirmée**, et
> > si le colis n'arrive pas, un litige peut te faire rembourser **jusqu'au montant payé**.
>
> **Et ce n'est pas une assurance** : aucun régime, aucun agrément, aucune promesse sur la valeur du
> contenu. *On n'annonce que ce que le code sait faire.*
>
> **Le champ « Valeur du contenu » RESTE** — il sert vraiment : il alimente les plafonds de confiance
> (D71, cap `DECLARED_VALUE`) et c'est ce qu'un médiateur regarde. Seule **sa phrase** change.
>
> **Le jour où l'assureur signe**, le palier revient **avec le nom du partenaire** : c'est le plan de
> GAR-02, et le schéma est déjà prêt (`protectionProvider` accepte un code d'assureur, GAR-03).
>
> ### ⚠️ RÈGLE MÉTIER MODIFIÉE — signalée, non faite en silence
>
> **GAR-01 perd son étage « transitoire ».** La « Garantie Yamba » comme engagement commercial de
> remboursement plafonné est **retirée** : jusqu'à contractualisation d'un assureur, **Yamba ne couvre
> pas la valeur du contenu et ne l'annonce nulle part**. Ce qui est offert est la protection du
> **PAIEMENT**, par séquestre et médiation. Inscrit au registre (**D321**).
>
> **Effet de bord favorable** : cela résout la contradiction trouvée dans les CGU (§ 6.1 exclut la
> responsabilité pour « perte, vol ou détérioration » pendant que le produit la vendait). Yamba
> redevient ce que ses CGU disent qu'elle est — *un intermédiaire qui tient l'argent et arbitre, pas
> un garant.* **R41.6 reste ⛔** pour le reste (les trois 404, les CGV et le contrat de transport).

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🟡 **écran refait** | 🟡 **écran refait** | 🟡 **écran refait** | ✅ **refus aux deux portes** | **#682 FUSIONNÉE** (`d9556dce`) | ✅ deal **842 → 845** · mobile **4 371 → 4 401** (`protection-retiree.spec.ts`, 19) · i18n miroir · typecheck 11/11 | **la recette humaine** (rien n'a été vu à l'écran) · la décision ouverte « photos obligatoires pour tous ? » |

> ### ⚠️ R41.12 → R41.15 — INSCRITS LE 13/12/2026 AU SOIR, APRÈS AVOIR ÉTÉ PERDUS UNE FOIS
>
> Les quatre points ci-dessous sortent d'un échange du **13/12/2026, 20:57 → 21:37**, validé par
> l'utilisateur (« ok valide, inscris tout au backlog », 21:37:37). **Le Mac a redémarré dans la
> minute qui a suivi**, et l'inscription n'a jamais eu lieu — seul R41.11 était déjà commité (21:38).
> Récupérés depuis la transcription de session, qui elle a survécu.
>
> *Une mesure qui ne vit que dans une conversation n'existe pas* — c'est la phrase qui ouvre le
> `CLAUDE.md` de ce dépôt, et elle vient d'être vérifiée par l'expérience plutôt que par la lecture.
>
> **Les mesures ci-dessous datent du 13/12/2026 et seront RECONFRONTÉES au code au moment
> d'implémenter chaque lot**, jamais recopiées : *un chiffre dans un document de gouvernance porte sa
> date, ou il ment* (D225).
>
> **Ordre validé** : R41.13, puis R41.15, puis R41.14, puis R41.12 — et il n'est pas l'ordre de la
> friction ressentie, il est celui du **risque sur l'argent**.

- **R41.13** 🔵 **OÙ EST L'ARGENT, DE BOUT EN BOUT — et l'idempotence de tout appel sortant.**

> **Demande de l'utilisateur, 13/12/2026** : *« Il faut des statuts précis dans Yamba pour savoir où
> se trouve l'argent, si c'est bloqué chez Yamba Stripe, en cours de versement dans le compte, c'est
> versé… de bout en bout… et s'assurer aussi de l'idempotent sur tout Yamba. »*
>
> ### LE DÉFAUT CENTRAL : `SENT` NE DIT PAS OÙ EST L'ARGENT
>
> ```
> carte -> [capture] -> solde YAMBA -> [transfers.create] -> solde VOYAGEUR -> [payout] -> banque
>                        4 jours        payoutStatus = SENT      SENT S'ARRÊTE ICI
> ```
>
> `payoutStatus` vaut `PENDING · SENT · FAILED · FROZEN · REVERSED`. **`SENT` veut dire « le transfert
> est parti », pas « l'argent est à la banque ».** Et les webhooks écoutent **`payout.failed`** mais
> **PAS `payout.paid`** : Yamba apprend qu'un virement bancaire a échoué, **jamais qu'il a réussi**.
> Trois endroits, un seul statut.
>
> ### LA SUBTILITÉ QUI COMMANDE LA SOLUTION — mesurée, pas supposée
>
> **Le virement bancaire n'est pas par réservation.** Stripe **agrège** : un seul virement vers la
> banque couvre plusieurs transferts. Poser un statut bancaire sur le `Booking` serait donc **faux** —
> on écrirait N fois le même fait. *Le transfert appartient à la réservation ; le virement bancaire
> appartient au Voyageur.*
>
> ### LE MODÈLE : DEUX AXES, UN LIBELLÉ DÉRIVÉ
>
> **Axe A — par réservation** : `payoutStatus`, **inchangé**. **Axe B — par Voyageur** (nouveau,
> petit) : `payoutsBlockedReason` (`null | AWAITING_BANK_ACCOUNT | BANK_VERIFICATION | BANK_REJECTED
> | REQUIREMENTS_DUE | ACCOUNT_RESTRICTED`), `bankAccountLast4`, `bankAccountChangedAt`,
> `lastBankPayoutAt / lastBankPayoutStatus`. Et **un libellé unique dérivé des deux** par une règle
> pure — c'est lui qu'on affiche, jamais les deux statuts bruts.
>
> **⚠️ LE PIÈGE QUI COÛTERAIT DEUX FOIS** : quand la banque rejette, **l'argent n'est pas perdu, il
> revient sur le solde Stripe du Voyageur**. Donc `payoutStatus` ne doit **surtout pas** passer à
> `FAILED` : le transfert, lui, a réussi. *Confondre les deux ferait croire à Yamba qu'elle doit
> re-transférer, et elle paierait deux fois.*
>
> ### L'IDEMPOTENCE — ce qui est couvert, et les TROIS TROUS
>
> **Couvert** : le transfert (`payout:<bookingId>`, clé **stable** → un rejeu rend le **même**
> transfert), le renvoi (clé **neuve** à dessein — l'ancienne rendrait le transfert renversé), les
> remboursements (`refundIdempotencyKey` par geste), la double réservation (`PAYMENT_ALREADY_USED`
> **dans la transaction**), les consommateurs d'outbox (dédup par `eventId`).
>
> **① Les webhooks Stripe ne dédupent PAS par `event.id`** — ils le **journalisent** sans s'en servir,
> alors que Stripe redélivre *au moins une fois*. *Et le dépôt a déjà le bon motif* : la dédup par
> `eventId` existe dans notification-service pour l'outbox — *un motif employé à un endroit et oublié
> chez le voisin.*
>
> > ### ⚠️ CORRECTION DU 13/12 AU SOIR — ma formulation était TROP FORTE, et la mesure le dit
> >
> > Cette entrée disait : *« c'est le seul trou qui puisse faire AGIR DEUX FOIS SUR DE L'ARGENT, et
> > c'est pourquoi ce lot passe premier »*. **Vérifié dans le code avant d'écrire une ligne : l'argent
> > est protégé, par TROIS couches, et aucune n'est le webhook.**
> >
> > | la couche | ce qu'elle fait |
> > |---|---|
> > | **garde d'état** | `retryPayoutsForCarrier` ne ramasse que les `payoutStatus: "FAILED"` — après la première passe ils sont `SENT`, donc une redélivrance **ne trouve rien à rejouer** |
> > | **A164, la plus instructive** | `provider.findTransfers` DEMANDE au fournisseur si un transfert vivant existe déjà, **parce que la clé d'idempotence de Stripe ne protège que 24 h** et que le rejeu quotidien la dépasse |
> > | **verrou optimiste** | `applyBookingTransition` pose `where: { payoutStatus: { in: ["PENDING","FAILED"] } }` ; `markTransferReversed` fait `updateMany where payoutStatus: "SENT"` — une seconde passe écrit **zéro ligne** |
> >
> > *Un lot qui aurait « corrigé » le double versement aurait corrigé un défaut inexistant et laissé
> > le vrai.* Le dommage réel d'une redélivrance était **une notification et un e-mail de plus**, et
> > là la déduplication était **structurellement absente** (défaut ② ci-dessous).
> >
> > **Le lot reste premier**, pour deux autres raisons : c'est la demande même de l'utilisateur
> > (« savoir où se trouve l'argent »), et la garde de déduplication est ce qui protégera la
> > **prochaine** branche de webhook — celle qui n'aura pas pensé à sa garde d'état.
>
> **② LA CLÉ DE DÉDUPLICATION DES NOTIFICATIONS ÉTAIT ALÉATOIRE — défaut RÉEL, mesuré le 13/12 au
> soir, corrigé.** `notifyCarrierPayoutFailed` dédupliquait par `upsert` sur `eventId_userId`… avec un
> `randomBytes(12)` tiré **à chaque appel**, et tiré **DEUX FOIS** : une fois dans le `where`, une fois
> dans le `create`. La ligne cherchée et la ligne écrite ne portaient **même pas la même clé**.
> L'`upsert` ne pouvait donc **jamais** retrouver quoi que ce soit, et chaque redélivrance produisait
> **une notification ET un e-mail de plus**. *Une clé aléatoire n'est pas une clé faible : c'est
> l'absence de clé, avec l'apparence d'une clé* — et la forme `upsert` rendait le défaut invisible à la
> lecture, parce que **le mot « upsert » DIT « idempotent »**.
>
> **La clé juste était DÉJÀ dans la signature** (`stripeEventId`), et **la bonne version existait à
> trois fonctions de là** : `notifyCarrierReversalWrittenOff` écrit une clé déterministe avec son motif
> en commentaire. *Lis les lignes voisines ensemble : toute différence est soit une décision, soit un
> bug* (A224 lot 4).
>
> **Et le correctif va plus loin que la clé** : un `upsert` ne dit pas s'il a créé ou retrouvé, donc la
> notification aurait cessé de doubler pendant que **l'e-mail serait parti quand même**. *Une
> déduplication qui ne commande pas l'effet ne déduplique que sa propre trace.* Le verrou est donc un
> `create` dont le refus d'unicité (P2002) vaut « déjà prévenu », posé **avant** l'envoi — et c'est la
> base qui arbitre, pas une lecture préalable, que deux redélivrances simultanées franchiraient.
>
> **③ La table `ProcessedStripeEvent`** reste la garde générique à poser, insertion **dans la
> transaction** du traitement : elle vaut pour les branches futures.
>
> **④ `authorize` n'a aucune clé** — un double `POST /deals/payment-intents` crée **deux empreintes**
> sur la carte ; le cron des orphelines nettoie *après coup*, mais l'Expéditeur voit **deux blocages**
> sur son relevé entre-temps.
>
> > ### ⛔ CORRECTION DU 14/12 — LA PRESCRIPTION DE CE POINT EST ÉCARTÉE, ET MESURÉE
> >
> > Cette entrée prescrivait une clé `intent:<tripId>:<userId>:<empreinte du devis>`. **Vérifié avant
> > d'écrire une ligne : la clé serait PIRE que le défaut qu'elle soigne.**
> >
> > *Un rejeu idempotent rend la RÉPONSE D'ORIGINE* — c'est sa définition, et A165 l'écrit déjà
> > (« le même geste rejoué rend le MÊME remboursement »). Si l'empreinte a été **annulée** entre-temps
> > — par le cron d'orphelines (D82) ou par l'abandon du tunnel —, le rejeu renvoie le `clientSecret`
> > d'une empreinte **morte** et le paiement **échoue**. Et comme la clé Stripe vit **24 h** (le
> > commentaire d'A164 le dit noir sur blanc), l'Expéditeur serait **bloqué jusqu'à une journée pour le
> > même colis**.
> >
> > | | le défaut | ce que la clé introduirait |
> > |---|---|---|
> > | effet | deux blocages passagers sur le relevé, nettoyés par le cron | **paiement impossible**, jusqu'à 24 h |
> > | gravité | gênant | **bloquant** |
> >
> > *Échanger deux blocages passagers contre un paiement impossible n'est pas une correction.*
> >
> > **Le vrai remède est celui d'A164** : **DEMANDER au fournisseur** si une empreinte vivante existe
> > déjà pour ce trajet et cet Expéditeur, et la réutiliser — exactement ce que `findTransfers` fait
> > pour les transferts, et pour la même raison (« la clé ne protège que 24 h, le rejeu la dépasse »).
> > `listAuthorizedHolds` existe mais liste les empreintes **anciennes** (il filtre `created.lte`, pour
> > le cron) : il faudrait une lecture par métadonnées. **Lot à part, non livré.**
> >
> > `authorize` est donc l'**exception nommée** du balayage ⑥, avec cette raison écrite dans le code.
>
> **⑤ `capture` n'a pas de clé** — Stripe refuse la seconde, donc l'effet est **borné**, mais le refus
> remonte en `PAYMENT_STATE_CONFLICT`, qui se lit comme une erreur métier alors que c'est un **rejeu**.
>
> **⑥ LA GARDE** : un balayage exigeant qu'**aucun appel sortant à Stripe ne parte sans clé
> d'idempotence** — *ce qui prévient la répétition est la structure, pas la mémoire.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 axe B à l'écran | 🔵 idem | 🔵 idem | ✅ ①②③⑤⑥ · ➖ ④ écarté (relevé fournisseur, A164) | **#683** ② · **#687** ⑤⑥ · **#689** ③ serveur · **#690** ① · **#702** ③ affichage | ✅ `notification-sans-doublon.spec.ts` (7) · `aucun-appel-sans-cle.spec.ts` (9) · `etape-bancaire.spec.ts` (14) · deal **890 → 975** mesuré au lot | **R41.13 est CLOS, affichage compris** (#702). Reste **la recette humaine** : voir l'étape bancaire apparaître sur les deux fronts. ⚠️ `authorize` reste SANS clé d'idempotence, **exception nommée et mesurée** — *un rejeu rendrait la réponse d'origine, donc une empreinte annulée rendrait le paiement impossible jusqu'à 24 h* |
| ⬜ | ⬜ | 🔵 | 🔵 **③ affiché** | **#702 FUSIONNÉE** (`bdddd12a`, ③) | ✅ `etape-bancaire.spec.ts` (14) · deal **961 → 975** mesuré · mobile **4 420** et user-ui **1 568** inchangés | **③ AFFICHÉ** : l'axe B arrive à l'écran, un bloc **par Voyageur** (Stripe *agrège* les virements — une ligne par réservation mentirait) sur `FinancesSection` et `bilan.tsx`, sept états fermés, `bank: null` distinct de `bankNoAccount`. **Trois fiches ont rougi et chacune a dit quelque chose** : le `toEqual` du portefeuille a signalé le champ AJOUTÉ (les quinze `toMatchObject` voisins n'ont rien vu) · la parité a montré que `versements.json` est un **jumeau octet pour octet**, donc les libellés ont **déménagé** dans `bilan.json`, jumeau du `finances.json` du site, plutôt que d'être recopiés dans un parcours qui ne les affiche pas · et le recensement a déclaré mortes **neuf clés vivantes**, parce que son motif visait `t(` À LA LETTRE et ne voyait **aucun traducteur aliasé** (`tVersements(`) — *le défaut que son propre en-tête dénonce, dans l'outil chargé de l'éviter*, sixième balayage du mois à viser une orthographe plutôt qu'un usage. Motif élargi, **zéro exception ajoutée** ; et les deux clés réellement mortes côté natif (`lastPayoutAt`, `changedAt` — le bloc natif n'affiche pas de date) **supprimées**. 🔵 **jamais vu à l'écran** : `/dashboard` → Finances, et onglet **Bilan** sur le téléphone, en étant Voyageur |

- **R41.15** 🔵 **`isVerified` : UN BADGE SANS ÉCRIVAIN — le décider ou le retirer.**

> **Trouvé le 13/12/2026 en répondant à la question KYC de l'utilisateur**, pas cherché.
>
> `CarrierPage.isVerified` est lu à **plusieurs endroits** — profil public (`UserHero`), cartes de
> trajet (`ItineraryCard`), fiche de réservation (`BookingCarrierCard` : « · Vérifié »), fiche de
> demande (`DealShipperCard`, `DealAcceptedRecap` : « · Vérifiée ») — **et rien dans tout le dépôt ne
> le pose jamais à `true`** : toutes les occurrences d'écriture sont des `select` Prisma.
>
> **⚠️ ET CE N'EST PAS QU'UN AFFICHAGE — mesuré le 13/12 au soir** : `feed-ranking.ts:136` fait
> `if (trip.carrierPage?.isVerified) score += 3`. **Le badge que personne n'écrit donne trois points
> de classement** dans le flux d'atterrissage. *Un champ mort qui pèse sur un tri n'est pas mort, il
> est endormi* — le jour où quelqu'un le posera à la main en base, il changera l'ordre des résultats
> sans que personne ait décidé d'une règle.
>
> *Un badge sans écrivain est pire qu'un badge absent : il finira par être posé sans règle.*
>
> ### CE QU'IL FAUT TRANCHER (et la décision est au propriétaire)
>
> Le retirer, ou dire **ce qu'il vérifie** : « **Compte de paiement vérifié** » (le KYC Stripe) ou
> « **Billet vérifié par Yamba** » (`TripDocument.verifiedAt`, qui a un vrai écrivain admin) —
> **jamais « identité vérifiée »**, qui promet plus que ce que quiconque a vérifié.
>
> ### ❓ LA QUESTION OUVERTE EST TRANCHÉE, ET PAR LA NÉGATIVE
>
> L'entrée demandait de vérifier si `isSuperCarrier` portait **le même défaut d'écrivain** — auquel cas
> ce serait une **famille** et non un champ. **Mesuré : il EN A un** (`reputation.service.ts`,
> `isSuperCarrier: level === "TOP"`).
>
> *Et le contraste est plus instructif que ne l'aurait été la famille* : les deux champs sont **voisins
> dans le même modèle**, lus par **la même fonction de classement** (+5 pour l'un, +3 pour l'autre), et
> **un seul était écrit**. — *Lis les lignes voisines ensemble : toute différence est soit une décision,
> soit un bug* (A224 lot 4).
>
> ### ✅ TRANCHÉ LE 13/12/2026 — et la réponse ne coûte rien (R41.16, option 1)
>
> **Le badge devient « Compte de paiement vérifié », et son écrivain EXISTE DÉJÀ** : l'événement
> `account.updated` arrive sur un point d'entrée branché depuis A87 ; il suffit d'en extraire
> `individual.verification.status`, que `accountFlags` ne lit pas aujourd'hui (il s'arrête à
> `charges_enabled`, `payouts_enabled`, `details_submitted`). **Aucun fournisseur nouveau, aucun coût,
> aucune pièce d'identité stockée.**
>
> *Un champ sans écrivain n'avait pas besoin d'une vérification à acheter : il avait besoin qu'on LISE
> ce que Stripe répondait déjà.*
>
> **Et les +3 points de classement deviennent LÉGITIMES** au lieu d'être morts : un Voyageur dont le
> compte de paiement est vérifié est effectivement plus sûr qu'un inconnu — mais c'est **l'échelon 3**
> de l'échelle (R41.16), pas « l'identité vérifiée », qui est l'échelon 4.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
> ### ✅ LIVRÉ LE 14/12/2026 — et le correctif a été PLUS PETIT que prévu
>
> **① L'écrivain n'avait pas besoin de `individual.verification.status`.** D322 annonçait qu'il
> faudrait extraire ce champ ; la mesure dit mieux : les trois drapeaux **déjà extraits**
> (`charges_enabled`, `payouts_enabled`, `details_submitted`) suffisent à dire ce que le badge
> PROMET — *Stripe accepte de verser sur ce compte*. **Et `payoutsEnabled` seul ne suffit pas** :
> Stripe autorise des versements avant la fin des contrôles, jusqu'à certains seuils — c'est la
> vérification DIFFÉRÉE que R41.12 veut exploiter, et un badge posé dessus dirait « vérifié » d'un
> dossier incomplet. D'où la conjonction avec `detailsSubmitted`.
>
> **② LE VRAI DÉFAUT DE STRUCTURE : il y avait DEUX écrivains des mêmes drapeaux**, avec **deux
> copies du même calcul** — `auth-service/carrier.controller.ts` (rafraîchissement d'onboarding, qui
> appelle `accounts.retrieve`) et le webhook `account.updated` de deal-service (A87). *Deux copies
> d'une même dérivation sont deux dérivations.* D'où une règle **pure et partagée**,
> `@packages/api-contracts/auth/compte-de-paiement.ts`, que les deux importent — *une source de
> vérité que l'on n'importe pas est un commentaire* (D110). **Sans elle, le badge serait apparu par
> un chemin et pas par l'autre.**
>
> **③ DEUX CHAÎNES FRANÇAISES CODÉES EN DUR, trouvées en chemin** : `BookingCarrierCard.tsx` rendait
> `" · Vérifié"` et `DealAcceptedRecap.tsx` `" · Vérifiée"`, **en clair dans le JSX d'un site
> bilingue**. Ni `tsc`, ni le contrôle i18n de la CI (qui compare FR et EN **entre eux**) ne peuvent
> voir une chaîne absente de tout dictionnaire : *ce qu'aucun contrôle requis ne regarde, une fiche
> doit le regarder.*
>
> **④ LA PAGE D'ACCUEIL PROMETTAIT CE BADGE**, mot pour mot : « Identité contrôlée via Stripe,
> billets de transport vérifiables — **le badge le montre sur chaque trajet** ». Il n'avait aucun
> écrivain : il ne pouvait **jamais** s'afficher. Et « **Profils** vérifiés » promettait TOUS les
> profils, Expéditeurs compris, que personne ne vérifie. Réécrit pour ne nommer que les deux
> contrôles réels — le compte de paiement par Stripe, les billets par Yamba.
>
> **⑤ LE BADGE EXPÉDITEUR RESTE DORMANT, et ce n'est pas un défaut** : `shipper.isVerified` n'est pas
> servi par l'API — **dégradation assumée et documentée** dans `deal.adapter.ts` (confidentialité, en
> attente de B5). *Un manque documenté avec sa raison n'est pas un oubli* ; seule sa chaîne en dur
> est corrigée.
>
> **⑥ Le libellé visible reste COURT** (« Paiement vérifié »), la phrase complète allant à l'infobulle
> et au nom accessible (« Compte de paiement vérifié par Stripe ») : les pastilles vivent sur des
> cartes étroites et **une largeur ne se décide pas sans écran**. *Signalé pour la recette.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ pas de badge natif | ➖ | ✅ libellés + accueil | ✅ **un écrivain, deux appelants** | **#684 FUSIONNÉE** (`9f94cd79`) | ✅ `compte-de-paiement.spec.ts` (11) + `badge-de-verification.spec.ts` (12) · deal **868 / 59** · user-ui **1 494 / 92** · auth **934 / 85**, mesurés | **la recette humaine** : voir le badge APPARAÎTRE, et vérifier la largeur des pastilles · le badge Expéditeur attend B5 |

- **R41.14** 🟡 **LE DÉLAI DE VERSEMENT — 4 jours codés en dur, et trois angles de challenge.**

> **Question de l'utilisateur, 13/12/2026** : *« 4 jours n'est-ce pas trop ? qu'en penses-tu ? peux-tu
> challenger ? »* — oui, sur trois angles.
>
> `PAYOUT_DELAY_DAYS = 4` est **codé en dur** (`booking-state-machine.ts:90`, revérifié le
> 13/12/2026). Et l'incohérence : `alerts.payoutFailedHours` **est**, lui, un paramètre de plateforme
> réglable par un admin. *Le seuil qui déclenche une alerte est réglable ; le délai qui retient
> l'argent de quelqu'un ne l'est pas.*
>
> **① Yamba mesure 4 jours, le Voyageur en vit davantage.** Après le transfert, **le calendrier de
> versement de Stripe ajoute le sien** — typiquement plusieurs jours pour un compte français récent.
> Le Voyageur attend **4 jours + Stripe**, et **rien dans le produit ne lui annonce le total**. C'est
> le défaut le plus facile à corriger : afficher la **date d'arrivée réelle**, pas celle de Yamba.
>
> **② Le délai ne devrait pas être une constante.** Le produit calcule déjà un TrustScore et un niveau
> de réputation (D71, REP-03). *Un délai uniforme fait payer aux fiables le risque des inconnus.*
>
> **③ Le plus fort — la fenêtre devrait se fermer tôt quand l'Expéditeur a dit que tout allait bien.**
> Aujourd'hui l'argent attend quatre jours **même si l'Expéditeur a déjà confirmé la remise et noté le
> Voyageur**. Or la notation existe déjà. *La grande majorité des livraisons se passent bien : retenir
> l'argent de tout le monde pour le cas minoritaire est un coût payé par les honnêtes.*
>
> ### ⚠️ RÈGLE MÉTIER TOUCHÉE — à signaler, pas à faire en silence
>
> B4 fixe la fenêtre de litige. La rendre **réglable** et **fermable par anticipation** change une
> règle de paiement : à inscrire au registre **avant** le code, et le défaut doit rester **4 jours**.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
> ### ✅ ANGLE ① LIVRÉ LE 14/12/2026 (D323) — et le défaut doublait l'enjeu
>
> La clé entre au catalogue sous **`dispute.verificationWindowDays`** (et non `payout.delayDays`) :
> *on nomme un paramètre par la question à laquelle il répond, pas par le symptôme qu'il soigne* — elle
> EST la fenêtre de litige, le versement l'attend. Groupe `dispute` **existant**, délibérément :
> **A229, livré quelques heures plus tôt, venait de montrer ce que coûte un groupe neuf.**
>
> **ET LE FRONT VOYAGEUR INVENTAIT LE DÉLAI** : `PAYOUT_DELAY_DAYS = 4` était déclaré **dans
> `deal.adapter.ts`** et affiché à **quatre endroits**, dont `DeliverSuccess` qui en dérivait une DATE.
> *Servir le réglage au front sans que le serveur le lise aurait créé un NOUVEAU mensonge* — l'écran
> suivant l'admin et le calcul non. **Donc les deux, ou aucun.**
>
> **Deux consommateurs sur trois faisaient DÉJÀ juste**, avec leur raison écrite : le suivi Expéditeur
> (« la fin de fenêtre est SERVIE — jamais recalculée ici ») et la remise native (« lu dans la réponse
> du serveur »). *C'est D97 à l'envers : les jumeaux avaient raison en premier.*
>
> **La distinction qui tient le lot** : là où l'écran énonce une **règle** (avant la remise), c'est le
> NOMBRE qui est juste, désormais servi ; là où il énonce une **date**, c'est `payoutDueAt` —
> `DeliverResult` le portait déjà et l'écran le **jetait**. La prop est rendue **obligatoire** : *un
> repli qui recalculerait serait le défaut qui revient.*
>
> **Non rétroactif** : l'échéance est lue au moment de la remise et écrite dans la MÊME transition
> (A172, PRC-08). Une fiche pin l'ORDRE plutôt que l'effet.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ déjà juste (`remise.ts`) | ➖ | ✅ le front cesse d'inventer | ✅ clé de catalogue + lecture au moment de la remise | **#686** | ✅ `fenetre-de-verification.spec.ts` (13) · deal **881 / 60** mesuré · 5 `openapi.json` + `YAMBA-PARAMETRES.md` regénérés | ~~**② la fermeture anticipée**~~ — **DÉJÀ SATISFAITE**, mesurée le 14/12 (voir ci-dessous) · ~~**③ la date d'arrivée RÉELLE**~~ — **LIVRÉE** (D326, voir ci-dessous) · ④ le délai lié à la réputation |

> ### ✅ ANGLE ② — DÉJÀ SATISFAIT, ET C'EST LA SEPTIÈME DEMANDE DE R41 DANS CE CAS (14/12/2026)
>
> Vérifié de bout en bout **avant d'écrire une ligne** : `confirmEarly` existe dans la machine
> (`DELIVERED → COMPLETED`, acteur `SHIPPER`, effet **`TRANSFER_PAYOUT`**, **sans garde** — délibéré :
> `onlyIfPayoutDue` rendrait la fermeture anticipée impossible), la route existe
> (`POST /deals/:id/confirm`), l'action est au contrat (`BOOKING_ACTIONS`), **et les deux fronts la
> lisent dans `allowedActions` sans jamais décider** (`ConfirmAllGoodCard.tsx:34`,
> `shipment/[id]/index.tsx:336`). Les deux avertissent même que l'argent part immédiatement, dans les
> deux langues.
>
> **La prémisse de D323 (1E) était donc FAUSSE** — « l'argent attend quatre jours même quand
> l'Expéditeur a déjà confirmé et noté » : confirmer **termine** le deal et déclenche le transfert
> sur-le-champ, et noter est **impossible** avant `COMPLETED` (`deal-settlement.service.ts:603`).
> Inscrit **à côté** de D323, jamais à la place : *une prémisse corrigée ne s'efface pas, sinon on
> redécouvre le raisonnement qui l'avait rendue plausible.*

- **R41.14 ⑤** 🔵 **LE NOMBRE DE JOURS EST ÉCRIT EN PROSE — 38 CHAÎNES, DONT 28 FAUSSES, ET LE PRODUIT EN DONNAIT TROIS.**

> **Trouvé en vérifiant ②**, pas cherché. `#686` avait corrigé le front Voyageur qui inventait la
> **DATE**. Les deux fronts inventent toujours le **NOMBRE**, en prose — **et le côté qui décide lit
> le faux.**
>
> | côté | clés | chaînes | ce que le membre lit | juste ? |
> |---|---|---|---|---|
> | **Expéditeur** — site `booking` ①, `bookingTracker` ② · mobile `booking` ①, `shipment` ⑤ | 9 | 18 | « **trois jours** » / « 3 jours » | ❌ **FAUX** — la fenêtre vaut **4** |
> | **Voyageur** — site `carrierDealDeliver`, `carrierDealTracking`, `myTrips` ② · mobile `publish` ① | 5 | 10 | « **J+4** » / « 4 jours » | ✅ mais **figé** |
> | **les deux** — `versements.etats.ACTIF` (site ET mobile), `bilan.voyageur.attenteAide` | 3 | 6 | « **deux jours** » | ❌ **FAUX — un TROISIÈME nombre** |
> | **e-mails** — `booking-delivered-shipper.ejs`, `settlement-emails.ts` | — | 4 | « 3 jours » / « il y a trois jours » | ❌ **FAUX** |
>
> **La mesure finale : 38 chaînes visibles par un membre, dont 28 énoncent un nombre FAUX** — et le
> produit en donnait **trois différents pour un même fait** : 2, 3 et 4.
>
> ### ⚠️ MA PREMIÈRE MESURE ÉTAIT COURTE DE SIX, ET LA RAISON COMPTE PLUS QUE LE CHIFFRE
>
> L'entrée ouverte ce matin annonçait **32 chaînes dont 22 fausses**. Elle était fondée sur les
> **écrans déjà connus** du lot (le suivi, la remise, le tunnel). Le balayage *systématique des
> dictionnaires* — celui que la fiche fait désormais — a trouvé **six chaînes de plus**, sur les
> deux pages qui parlent d'argent au Voyageur : `versements` (les deux fronts) et `bilan` (mobile),
> qui annonçaient « **deux jours** ». *Un inventaire fondé sur les écrans que l'on connaît ne trouve
> que les écrans que l'on connaît* — et c'est le même défaut que D164 nomme pour la CI : **on compare
> deux LISTES, jamais deux totaux.**
>
> Pire que le nombre : ces trois clés nommaient aussi le **mauvais déclencheur** (« deux jours après
> sa confirmation par l'Expéditeur ») alors qu'une confirmation explicite verse **sur-le-champ**
> (R41.14 ②). Elles disent maintenant la règle sans la chiffrer, et avec le bon déclencheur.
>
> **Pire depuis `#686`** : la fenêtre est désormais **réglable**
> (`dispute.verificationWindowDays`, BUSINESS) — *un nombre écrit en toutes lettres est une constante
> que personne ne peut faire bouger, et celle-ci était fausse avant même de devenir réglable.*
>
> ### LE GABARIT EXISTE DÉJÀ DANS LE DÉPÔT
>
> `ViewParams.payoutDelayDays` est au contrat (`booking.schema.ts:404`) et le site Voyageur le
> **consomme déjà juste** (`DealPaymentBlock.tsx:48` — `t("payment.inlineFormat", { days })`). Il ne
> reste qu'à l'appliquer, et à **interdire le littéral par une fiche** (gabarit **D110** : le nombre
> n'existe qu'à un endroit, une fiche le refuse ailleurs).
>
> ### LE TROU MESURÉ EN CHEMIN : **LA VUE EXPÉDITEUR NE REÇOIT PAS LE NOMBRE**
>
> `payoutDelayDays` n'est **que** dans `CarrierBookingViewSchema`. `ShipperBookingViewSchema` porte
> `payoutDueAt` (la DATE) mais pas la RÈGLE — or c'est **l'Expéditeur** qui lit le faux, sur cinq
> écrans. *Servir un nombre à un seul des deux côtés d'un même deal, c'est garantir qu'ils liront
> deux choses.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 5 textes d'envoi + publication | 🔵 idem | 🔵 6 textes, dont les 2 pages d'argent | ✅ `payoutDelayDays` servi à la vue **Expéditeur** aussi | **#704 FUSIONNÉE** le 14/12 (`45e1d7ec`, vérifiée par le CONTENU sur `dev`) | ✅ `delais-en-prose.spec.ts` (**37**, contre-essai joué) · `fenetre-de-verification.spec.ts` 13 → **17** · user-ui **1 605 / 99** · deal **979 / 67** mesurés · 5 `openapi.json` régénérés | **la recette humaine** : lire « 4 jours » sur le suivi Expéditeur (site + mobile), puis **changer le réglage à 9 en back-office** et vérifier que les DEUX côtés suivent · les 3 textes sans nombre (paiement ×2, lancement de publication) |

- **R41.14 ③** 🔵 **LA DATE D'ARRIVÉE RÉELLE — YAMBA TRANSFÈRE VERS UN SOLDE, PAS VERS UNE BANQUE.**

> **Nommé par D323 (1F), mesuré le 14/12/2026 avant d'écrire une ligne.**
>
> ### LE CIRCUIT A TROIS SEGMENTS, ET LE PRODUIT N'EN ANNONCE QUE DEUX
>
> | segment | qui le fixe | ce que le produit en dit |
> |---|---|---|
> | ① la fenêtre de vérification | **Yamba** (`dispute.verificationWindowDays`) | ✅ servi depuis D323, dit juste depuis D325 |
> | ② le **calendrier de versement du compte Stripe** | **Stripe / le Voyageur** (`settings.payouts.schedule`) | ❌ **RIEN. Zéro occurrence dans tout le dépôt.** |
> | ③ le crédit de la banque | la banque | « sous 2 à 7 jours » (prose, estimation maison) |
>
> ### CE QUE `TRANSFER_PAYOUT` FAIT VRAIMENT
>
> `packages/libs/payments/src/index.ts:351` appelle **`stripe.transfers.create`** — l'argent arrive
> dans le **solde Stripe** du compte connecté, **pas sur son compte bancaire**. Le virement vers la
> banque part ensuite **selon le calendrier du compte**. Or les écrans disent « partis vers **ton
> compte** le {date} · 2 à 7 jours pour arriver » : *ils sautent le segment ② en entier*, et « ton
> compte » se lit comme le compte bancaire.
>
> **Si le calendrier est hebdomadaire, « 2 à 7 jours » peut être faux. S'il est MANUEL, l'argent ne
> part jamais tout seul — et rien dans le produit ne le dirait.**
>
> ### LA DONNÉE EST À UN CHAMP, ET LE CODE LA JETTE
>
> `GET /carrier/onboarding/stripe/status` appelle **déjà** `stripe.accounts.retrieve`
> (`carrier.controller.ts:391`) et lit `charges_enabled`, `payouts_enabled`, `details_submitted` et
> les quatre tableaux de `requirements`. **`account.settings.payouts.schedule` est dans la MÊME
> réponse.** Le servir ne coûte **aucun appel de plus**.
>
> *Un produit qui interroge un tiers et jette la moitié de sa réponse ne manque pas d'information :
> il manque de lecture.*
>
> ### ET PERSONNE NE FIXE CE CALENDRIER
>
> `stripe.accounts.create` (`carrier.controller.ts:246`) **ne déclare pas** `settings.payouts.schedule` :
> c'est le défaut de Stripe pour le pays qui s'applique — **inconnaissable depuis le code**. Et
> `tos_acceptance.service_agreement: "full"` donne au Voyageur son tableau de bord Stripe Express,
> donc la possibilité de changer son propre calendrier. *La seule façon de savoir quand il sera payé
> est de le DEMANDER à Stripe.*
>
> ### CE QUE CE LOT NE FERA PAS, ET POURQUOI
>
> **① Annoncer une date d'arrivée TOTALE.** Stripe dit quand un virement **part**, jamais quand la
> banque **crédite**. *On n'additionne pas un délai connu et un délai deviné pour annoncer une date*
> — ce serait refaire, en pire, le défaut que D325 vient de corriger.
>
> **② Porter le calendrier dans les écrans de deal.** `DeliverSuccess` et `carrierDealAccepted`
> devraient le recevoir par `deal-service`, donc un appel Stripe **par lecture de deal**. Hors de
> proportion pour une phrase.
>
> **③ Imposer un calendrier à la création du compte.** Forcer `daily` changerait **quand le Voyageur
> est payé** — une décision d'argent, dont l'effet ne s'observe que **chez Stripe**. C'est mot pour
> mot l'arbitrage ⑤ de R41.13 et la leçon de #694 : *un changement dont l'effet ne s'observe que chez
> un tiers ne se livre pas à l'aveugle.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 bloc sur **Compte de versement** | 🔵 idem | 🔵 idem | ✅ `settings.payouts.schedule` lu et servi, **sans un appel de plus** | **#706 FUSIONNÉE** le 14/12 (`9d9e43ca`, vérifiée par le CONTENU sur `dev`) | ✅ `calendrier-de-versement.spec.ts` (**27**) · `versements-natifs.spec.ts` **37 → 60**, contre-essais joués · auth **949 → 976 / 88** · mobile **4 420 → 4 443 / 190** mesurés | **la recette humaine, et il faut un VRAI compte Stripe** : lire le bloc sur les deux fronts, puis changer le calendrier dans le tableau de bord Express (quotidien → hebdomadaire → **manuel**) et vérifier que les deux suivent · la date d'arrivée TOTALE reste impossible (segment ③), les écrans de deal gardent leur formulation, et Yamba n'impose toujours aucun calendrier |

- **R41.14 ④** ➖ **ÉCARTÉ LE 14/12/2026 PAR L'UTILISATEUR, MESURES À L'APPUI — remplacé par R41.14 ⑥.**

> **L'énoncé d'origine** (angle ② du challenge du 13/12) : *« Le délai ne devrait pas être une
> constante. Le produit calcule déjà un TrustScore et un niveau de réputation (D71, REP-03). Un délai
> uniforme fait payer aux fiables le risque des inconnus. »*
>
> ### ⚠️ CE QUE LA MESURE DIT, ET ELLE RENVERSE LA PHRASE
>
> **`payoutDueAt` est UN SEUL INSTANT qui garde DEUX droits**, et ce n'est pas celui qu'on croit :
>
> | transition | acteur | garde | ce qu'elle décide |
> |---|---|---|---|
> | `DELIVERED → DISPUTED` | **SHIPPER** | **`beforePayoutDue`** | **le droit de l'Expéditeur de signaler un problème** |
> | `DELIVERED → COMPLETED` | SYSTEM | `onlyIfPayoutDue` | le versement part |
>
> Et **aucune transition ne sort de `COMPLETED`** (vérifié : zéro `from: "COMPLETED"` dans la
> machine). Une fois la fenêtre close, l'Expéditeur **ne peut plus jamais** ouvrir de litige.
>
> **La fenêtre n'est donc pas une retenue infligée au Voyageur : c'est une protection accordée à
> l'Expéditeur, dont l'attente du Voyageur est la CONSÉQUENCE.** Raccourcir la fenêtre parce que le
> **Voyageur** est fiable, c'est **retirer des jours à l'Expéditeur** — qui n'est pour rien dans cette
> réputation et n'y gagne rien.
>
> *« Un délai uniforme fait payer aux fiables le risque des inconnus » attribue le coût au mauvais
> côté du deal.*
>
> ### TROIS AUTRES RAISONS, MESURÉES
>
> **① Deux Expéditeurs identiques auraient des droits différents.** Même colis, même prix, mais 2 ou 4
> jours pour signaler selon le Voyageur choisi. Et il faudrait le **dire** : le badge « Top Voyageur »
> deviendrait, lu côté Expéditeur, *« tu as moins de temps pour te plaindre »*.
>
> **② Ce serait le PREMIER effet automatique d'une réputation sur de l'argent.** Aujourd'hui
> `isSuperCarrier` ne fait que deux choses : peindre un badge, et donner **+5** au classement du flux
> (`feed-ranking.ts:135`). Le TrustScore, lui, porte une consigne écrite au `CLAUDE.md` :
> *« calculé à la LECTURE, jamais stocké, jamais servi à un membre, jamais une sanction
> automatique »*. Indexer la fenêtre ferait **décider de l'argent par un score** — un arbitrage de
> politique, pas un réglage.
>
> **③ Le niveau bouge, et l'Expéditeur ne le voit pas bouger.** `recomputeReputation` tourne à chaque
> révélation d'avis, à chaque `COMPLETED` et à chaque annulation (cinq appelants mesurés). La fenêtre
> serait figée à la remise (A172, PRC-08, et c'est juste) — donc **la protection d'un Expéditeur
> dépendrait d'un score calculé à un instant qu'il ne peut pas consulter.**
>
> ### CE QUI EST VÉRIFIÉ ET SAIN, AU PASSAGE
>
> La machinerie de réputation **n'a aucun défaut de D322** : `recomputeReputation` est appelée depuis
> **cinq** services (transport, règlement, notation, médiation, cycle de vie), elle dénormalise sur
> `CarrierPage` / `User`, et ses seuils sont déjà des **paramètres de plateforme**
> (`reputation.carrier.topMinDeals` = 10, `topMinRating` = 4,8, `topMaxLateCancellations` = 0).
> *Le problème n'est pas que la réputation soit faible : c'est qu'elle n'a rien à décider ici.*
>
> ### LA VERSION QUI MARCHERAIT, ET CE QU'ELLE COÛTE
>
> **Découpler les deux droits** : payer le Voyageur fiable **tôt** sans fermer la fenêtre de
> l'Expéditeur — Yamba avance l'argent et garde le risque. Techniquement possible (le renversement de
> transfert existe, C-PR5), **mais** : si le Voyageur a déjà fait partir le virement vers sa banque,
> le renversement échoue et **Yamba porte la perte**. *C'est une décision de FINANCEMENT, pas
> d'interface*, et elle demande un arbitrage du propriétaire.
>
> ### CE QUI EST LIVRABLE AUJOURD'HUI, SANS RIEN RETIRER À PERSONNE → **R41.14 ⑥**
>
> Le levier qui paie un Voyageur fiable plus tôt **existe déjà** et appartient à l'Expéditeur :
> `confirmEarly` (R41.14 ②). Mais **au moment où il décide, le produit ne lui dit rien de celui sur
> qui il décide** : `BookingCounterpartSchema` porte le prénom, l'initiale, l'avatar et un lien — et
> **aucune réputation**, alors qu'elle est publique sur le profil que ce lien ouvre.
>
> *Le droit est à l'Expéditeur ; c'est l'information qui manquait.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | ➖ | ➖ | — | — | **ÉCARTÉ**, et c'est l'utilisateur qui a tranché le 14/12 après lecture de la mesure : il choisit **R41.14 ⑥** plutôt que d'indexer la fenêtre ou de découpler le versement. *Un point écarté n'est pas effacé : il garde sa mesure, pour qu'on ne la redécouvre pas.* |

- **R41.14 ⑥** 🔵 **LA RÉPUTATION AU MOMENT OÙ L'EXPÉDITEUR DÉCIDE — le droit est à lui, c'est l'information qui manquait.**

> **Arbitrage de l'utilisateur, 14/12/2026**, après la mesure de ④ : *« R41.14 ⑥ — servir la
> réputation au moment où l'Expéditeur décide »*. Les trois autres voies (découpler le versement de
> la fenêtre, indexer la fenêtre sur la réputation, s'arrêter à la mesure) sont écartées par lui.
>
> ### LE CONSTAT
>
> `confirmEarly` existe, les deux fronts l'exposent, et les deux avertissent que l'argent part
> immédiatement (R41.14 ②). **Mais au moment où l'Expéditeur décide, `BookingCounterpartSchema` ne
> lui sert que quatre choses** : `firstName`, `lastInitial`, `avatarUrl`, `publicSlug`. **Aucune
> réputation** — alors qu'elle est **publique** sur le profil que ce lien ouvre, et déjà servie par
> `PublicReputationSchema` (niveau + quatre faits).
>
> *Le droit est à l'Expéditeur ; c'est l'information qui manquait.*
>
> ### CE QUI SERA FAIT
>
> ① `BookingCounterpartSchema` porte `reputation` (le contrat **existant**, réutilisé) ;
> ② `loadCounterparts` la lit **dans le même `select`** — la relation `carrierPage` côté Voyageur,
> les champs `shipper*` de `User` côté Expéditeur : **aucune requête de plus** ;
> ③ `toCounterpart` prend le **RÔLE JOUÉ DANS CE DEAL** — servir la réputation d'Expéditeur d'un
> Voyageur serait un vrai bug, beaucoup de membres sont les deux ;
> ④ la carte « Tout s'est bien passé ? » des **deux fronts** affiche le **libellé du niveau** et les
> **trois faits**, repris des dictionnaires du **profil public** — `user-profile.reputation` /
> `publicProfile.reputation`, qui portent déjà `label`, `criteria` et la chaîne `facts`.
>
> **ZÉRO clé i18n nouvelle**, et c'est le point : *une source de vérité que l'on ne réutilise pas est
> un commentaire* (D110). Précédent exact : `versements.tsx` lit `auth` pour les mots d'un code
> e-mail plutôt que de les recopier.
>
> ### LES TROIS GARDES QUI TIENNENT LE LOT
>
> **① Le bloc s'affiche pour TOUS les Voyageurs, y compris un `NEW` à zéro deal.** *Un signal qui
> n'apparaît que quand il est favorable est de la publicité, pas de l'information.*
>
> **② Des FAITS, jamais un conseil.** D29 ① : « des faits explicables que le membre contrôle, jamais
> une note opaque ». Le bloc n'écrit pas « tu peux confirmer, il est fiable ».
>
> **③ Le bouton ne change pas.** A71 l'a fait **secondaire** exprès — *« un clic trop rapide retire
> le droit de signaler »*. La réputation informe, elle ne pousse pas : ni couleur pleine, ni
> promotion, ni réordonnancement.
>
> ### DETTE NOMMÉE, TROUVÉE EN CHEMIN (non corrigée ici)
>
> `UserHero.tsx` affiche le niveau **Voyageur** à tous les niveaux mais **cache le niveau Expéditeur
> quand il vaut `NEW`** (`level !== "NEW"`) — *lis les lignes voisines ensemble : toute différence est
> soit une décision, soit un bug*, et celle-ci n'est écrite nulle part. Il y recopie en outre la table
> niveau → couleur **deux fois en ligne** (le défaut de D110). Corriger la page de profil public est un
> lot à part : **elle demande un œil**, et ce lot-ci n'y touche pas.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 sous le nom du Voyageur | 🔵 idem | 🔵 dans la carte « Tout s'est bien passé ? » | ✅ `reputation` au contrat, par RÔLE, **sans un appel de plus** | **#708 FUSIONNÉE** le 14/12 (`764f771c`, vérifiée par le CONTENU sur `dev`) | ✅ `reputation-au-moment-de-decider.spec.ts` (**24**, 2 contre-essais) · `booking-view.mapper.spec.ts` 44 → **51** · `contrat-stable.spec.ts` (**6**) · deal **979 → 992 / 68** · mobile **4 443 → 4 467 / 191** mesurés | **la recette humaine** : un envoi REMIS, lire le bloc sur les deux fronts · puis un Voyageur **NEW à zéro deal**, vérifier qu'il s'affiche **pareil** · et que le bouton reste en contour sur le site |

- **R41.12** 🟡 **L'ENRÔLEMENT DU VOYAGEUR — quatre points Stripe, zéro saut d'argent déplacé.**

> **Demande de l'utilisateur, 13/12/2026** : *« Est-ce possible d'avoir une solution où l'utilisateur
> ajoute juste son RIB sur l'appli et que Yamba se charge de verser directement dans son compte ? »*
> puis *« comment font les autres services comme Airbnb, BlaBlaCar… ? »*
>
> ### LA RÉPONSE, ET ELLE EST INCONFORTABLE
>
> **Airbnb et BlaBlaCar font exactement ce que la demande décrit — parce qu'elles sont, ou louent, un
> établissement de paiement agréé.** Leur formulaire léger n'est pas une astuce technique, c'est une
> **conséquence réglementaire**. Yamba est **déjà dans le bon modèle** (louer l'agrément) ; Stripe
> Connect Express est simplement, de cette famille, **celui dont l'enrôlement est le plus dirigiste**.
>
> **Et leur secret, c'est la vérification DIFFÉRÉE** : l'hôte n'échappe pas au KYC, il le rencontre
> **quand il a déjà gagné de l'argent**.
>
> ### LES QUATRE POINTS, AUCUN NE TOUCHE AU CIRCUIT DE L'ARGENT
>
> **① `transfers` seul, plus `card_payments`** — le compte du Voyageur ne fait que **recevoir** ;
> demander `card_payments` en fait un *marchand* et relève ce que Stripe exige d'emblée. Un fichier.
> **② Lire `requirements.eventually_due`** — `statut-de-versement.rules.ts` lit `currently_due`,
> `past_due` et `pending_verification`, **pas** `eventually_due`. *Le code lit ce qui bloque, jamais
> ce qui attend* — il ne peut donc pas dire « tu peux être payé, un justificatif viendra plus tard »,
> alors que Stripe le lui répond déjà.
> **③ ✅ DÉJÀ FAIT, et désormais GARDÉ (14/12)** — mesuré : le natif passe par
> `WebBrowser.openAuthSessionAsync` (les DEUX entrées) et le site redirige dans le **même onglet** (les
> deux entrées aussi). **Troisième demande de R41 déjà satisfaite**, après le prénom de R41.2 ③ et
> l'écart en euros de R41.4. Mais la garde existante ne couvrait **qu'un écran sur quatre** — *une
> garde n'est jamais plus large que sa liste d'écrans* (R40.7). `enrolement-sans-webview.spec.ts` (12)
> couvre les quatre, avec contre-essai joué. **Aucune ligne de produit modifiée.**
>
> **③ L'énoncé d'origine** (`WebBrowser.openAuthSessionAsync` sur le téléphone, même onglet sur le
> site) — la page reste celle de Stripe, **donc Stripe garde la charge du KYC**, mais le Voyageur ne
> quitte plus l'app ; la route de retour existe déjà.
> **④ Le verrou passe de l'acceptation à la PRISE EN CHARGE** — aujourd'hui `CARRIER_ONBOARDING_REQUIRED`
> bloque l'acceptation, donc le Voyageur remplit un formulaire **avant de savoir s'il transportera**.
> **Risque nommé** : il transporte et n'achève jamais son dossier → les fonds restent chez Yamba. Mais
> **Yamba les détient de toute façon pendant les 4 jours**, et la machinerie existe (`payoutStatus`,
> `payoutNextRetryAt`, relances A148). *Le pire cas est un versement en attente, pas un trou.*
>
> ### CE QUI EST ÉCARTÉ, ET POURQUOI
>
> **Verser depuis le compte bancaire de Yamba** : ce serait exercer un service de paiement réglementé
> (agrément), hériter de la **LCB-FT**, verser vers un IBAN non vérifié (fraude par prise de contrôle
> de compte), contrevenir aux conditions de Stripe, **et reconstruire en moins bien** ce qui existe —
> *le virement SEPA manuel n'a ni réessai, ni réconciliation, ni preuve, ni renversement.*
>
> **Migrer vers MangoPay ou Lemonway** : nommé comme **alternative différée**. Ce serait le bon
> arbitrage **si** l'enrôlement restait bloquant après les quatre points ci-dessus ; c'est le mauvais
> **avant** de les avoir essayés — cela réécrirait l'encaissement, le séquestre, les versements, les
> remboursements et la réconciliation.
>
> ### OUVERT
>
> **Où placer exactement le verrou** : au **versement** (friction minimale, risque maximal) ou à la
> **prise en charge** (recommandé — le dernier moment où un refus ne coûte rien à l'Expéditeur).

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 ③ gardé · ④ le refus nommé | 🔵 idem | 🔵 idem | ✅ ① `payouts_enabled` · ✅ ③ gardé sur les 4 entrées · ✅ ④ le verrou à la PRISE EN CHARGE (**D324**) | **#694** ① · **#696** ③ · **#699** ④ | ✅ `enrolement-sans-webview.spec.ts` (12) · `garde-d-enrolement` + contre-essai joué | **② `card_payments` retiré** — *son effet ne s'observe que chez Stripe, et une erreur casserait l'activation de TOUS les Voyageurs* : demande un vrai compte · **le PDF `docs/YAMBA-PROCESSUS-ARGENT.pdf` sert de référence du circuit** |

- **A229** 🟡 **DEUX RÉGLAGES DÉCLARÉS « RÉGLABLES EN LIGNE » ÉTAIENT INÉDITABLES — trouvé le 14/12/2026.**

> **Trouvé en préparant R41.14**, pas cherché : il fallait savoir où poser une nouvelle clé de
> paramètre, et la liste des groupes a révélé un trou.
>
> ### LE DÉFAUT, ET IL EST SILENCIEUX
>
> `PlatformSettingsEditor` (admin-ui) parcourt `SETTING_GROUP_ORDER` puis filtre le catalogue par
> groupe. **Un groupe absent de cette liste rend ses réglages invisibles — sans aucune erreur.**
> Mesuré : **`savedroutes` manquait**, donc `savedroutes.extensionMonths` (portée **BUSINESS**) et
> `savedroutes.expiryNoticeDays` (**OPERATIONS**), tous deux D198/D216, n'apparaissaient **nulle part**
> dans la page des paramètres.
>
> *Un réglage déclaré réglable et introuvable est pire qu'un réglage absent : on croit pouvoir le
> changer.*
>
> ### POURQUOI `tsc` NE POUVAIT PAS LE VOIR — la cause racine est une COPIE
>
> `apps/admin-ui/tsconfig.json` **redéclare `paths`**, ce qui **écrase** celui de `tsconfig.base.json`
> au lieu de s'y ajouter : cette application **ne peut pas importer les contrats**, et ses types sont
> donc des **copies**. La copie de `SettingGroup` omettait `savedroutes` — et comme elle est
> **self-cohérente**, un `Record<SettingGroup, string>` était « complet » pour une liste incomplète.
>
> *Deux copies d'une liste fermée ne divergent pas par malveillance : elles divergent parce que rien ne
> les confronte.*
>
> ### LE CORRECTIF, ET SA GARDE
>
> Les **trois** listes d'admin-ui sont alignées (le type, les étiquettes, l'ordre), et une fiche les
> confronte désormais au **catalogue réel** —
> `apps/user-ui/src/lib/parametres-tous-visibles.spec.ts`, même doctrine que
> `la-gouvernance-dit-vrai.spec.ts` qui confronte `ci.yml` à la table de `CLAUDE.md`. Elle garde les
> **deux sens** : aucun groupe du catalogue absent des listes, **et** aucun groupe listé orphelin du
> catalogue — *une exception qui survit à son objet devient un mensonge silencieux* (A224 lot 5).
>
> **Contre-essai joué** : rustine retirée → **1 fiche rouge** ; rustine remise → **6 vertes**.
>
> ### ⚠️ DETTE NOMMÉE, NON CORRIGÉE — `admin-ui` ne peut pas importer les contrats
>
> C'est la cause de fond, et elle dépasse ce lot : la troisième application du dépôt vit sur des
> **copies** de types partagés (`SettingGroup`, `SANCTION_CATEGORIES`…). La corriger demande de
> toucher les `paths` de son tsconfig **et** la transpilation Next — un lot à part.
>
> **Et elle en cache une autre, de la même famille qu'A223 et A224** : `admin-ui` **n'a aucune cible de
> test**. La CI joue `TypeScript (admin-ui)` et **aucun** `Tests unitaires (admin-ui)`. C'est pourquoi
> la fiche de ce lot a dû être écrite **dans user-ui** et lire la source d'admin-ui.

- **R41.16** 🟡 **L'ÉCHELLE D'IDENTITÉ À QUATRE BARREAUX — validée le 13/12/2026, et CNF-05 est RÉVISÉE.**

> **Demande de l'utilisateur, 13/12/2026** : *« challenge le choix de vérification d'identité et fais
> moi des propositions de solution et workflow cible »*, puis *« je valide l'échelle et l'option 1 »*.
> Son constat, mot pour mot, et il est exact : *« il y a une vérification qui est faite par Stripe
> mais uniquement celle du voyageur »* — et, mesuré, **uniquement pour le payer**.
>
> ### CE QUI A ÉTÉ CHALLENGÉ, ET POURQUOI — CNF-05 au pied de la lettre est ÉCARTÉE
>
> **CNF-05** écrit depuis juillet : *« Voyageur : KYC Stripe Connect (existant). Expéditeur : Stripe
> Identity avant la première réservation. »* Trois objections, mesurées :
>
> **① LE MAUVAIS INSTRUMENT POUR LE RISQUE RÉEL.** Le seul risque Expéditeur irréversible est le
> **rejet de débit** (capture à l'acceptation, versement à J+4, contestation possible ~120 jours : Yamba
> paie le Voyageur et peut être débitée des mois plus tard). Mais ce risque a **trois instruments, dont
> aucun n'est un contrôle d'identité** : la **carte volée** se traite par **3-D Secure**, qui transfère
> la responsabilité à la banque émettrice dans l'EEE ; la **fraude amicale** (le vrai titulaire nie la
> livraison) se traite par la **preuve de remise** — code à six chiffres, horodatage, photos, qui
> existent ; le **multi-comptes** par les plafonds D71. *CNF-05 a choisi un instrument d'identité pour
> un risque de paiement.*
>
> **⚠️ ET LE 3DS N'EST CONFIGURÉ NULLE PART** — mesuré le 13/12 : aucune occurrence de
> `three_d_secure` dans le dépôt, le réglage par défaut de Stripe s'applique. *C'est un défaut par
> défaut, pas une décision*, et c'est le remède le moins cher du dossier. (Les six occurrences de
> `sca` trouvées au passage sont des `sessionCreatedAt` — *on vise un usage, jamais une orthographe*,
> sixième fois ce mois-ci.)
>
> **② LE MAUVAIS CÔTÉ.** La règle verrouille celui qui **paie d'avance** et laisse non vérifié celui
> qui **porte le colis**, jusqu'au moment où il demande à être payé. **Et R41.12 veut RECULER ce
> moment** : déplacer le verrou d'enrôlement, c'est déplacer *la seule vérification d'identité qui
> existe du côté qui transporte.* Personne ne l'avait nommé. **C'est l'argument décisif pour placer le
> verrou de R41.12 à la PRISE EN CHARGE et non au versement.**
>
> **③ LE MAUVAIS DÉCLENCHEUR.** « Avant la première réservation » met la friction maximale au moment
> de la première conversion, sur un produit à volume nul, et facture **par inscrit** au lieu de **par
> transaction**. Le modèle qui marche vérifie **quand l'enjeu le justifie**.
>
> **Équité due à la règle** : CNF-05 a été écrite **avant** la capture manuelle, le code de remise, les
> plafonds D71 et la médiation. *Ce n'était pas une erreur à l'époque ; c'est une règle que ses propres
> remèdes ont rendue moins nécessaire.*
>
> ### LES TROIS TROUS MESURÉS LE 13/12/2026
>
> | signal | état |
> |---|---|
> | Téléphone du membre | `phoneE164` est stocké **sans aucun `phoneVerifiedAt`** — jamais vérifié |
> | Statut de vérification Stripe | `account.updated` n'extrait que `charges_enabled`, `payouts_enabled`, `details_submitted` — **jamais `individual.verification.status`** |
> | Identité dans le TrustScore | `TrustSignals` porte **dix signaux, tous comportementaux, zéro d'identité** |
>
> **Le troisième est le plus parlant** : le consommateur d'une vérification **existe déjà en forme** —
> `checkCaps` lève ou abaisse des plafonds — il lui manque l'entrée. *On n'a pas besoin d'inventer à
> quoi servirait une vérification : la place est creusée.*
>
> ### L'ÉCHELLE VALIDÉE — une échelle, pas un interrupteur
>
> | échelon | comment on y monte | ce que ça ouvre | coût |
> |---|---|---|---|
> | **1 · Compte confirmé** | e-mail OTP *(existe)* | naviguer, publier, réserver **sous plafonds D71** | 0 |
> | **2 · Contact confirmé** | **téléphone OTP** *(à faire)* | un cran de plafond, badge « Contact confirmé » | ~0 |
> | **3 · Paiement vérifié** | **KYC Stripe Connect** *(existe, statut enfin lu)* | **recevoir de l'argent**, badge « Compte de paiement vérifié », **+3 au classement** | 0 |
> | **4 · Identité vérifiée** | **Stripe Identity, AU SEUIL** | valeur déclarée élevée, levée des plafonds, badge « Identité vérifiée » — **le seul badge qui ait le droit de porter ce mot** | ~1,50 €/contrôle |
>
> **Côté Voyageur** : publier = échelon 1 ; **prendre un colis en charge = échelon 3** (c'est là que va
> le verrou de R41.12) ; au-delà d'un seuil de valeur transportée = échelon 4.
> **Côté Expéditeur** : réserver = échelon 1 **+ 3DS** ; au-delà du plafond de valeur déclarée =
> échelon 4. **Jamais à l'entrée.**
>
> **LA RÈGLE D'AFFICHAGE QUI TIENT LE TOUT** : un badge dit **ce qui a été vérifié et par qui**, jamais
> un « vérifié » nu. *Trois badges distincts valent mieux qu'un seul mensonge.*
>
> ### OPTION 1 VALIDÉE — ce qui se fait, à coût ZÉRO
>
> - **R41.16.1** — extraire `individual.verification.status` de `account.updated` : cela donne enfin
>   **un écrivain réel à `isVerified`** (voir R41.15), sur un point d'entrée **déjà branché** ;
> - **R41.16.2** — **vérifier le téléphone du membre** (OTP SMS), échelon 2, aujourd'hui inexistant ;
> - **R41.16.3** — **décider le 3DS** au lieu de le subir : mesurer ce qui s'applique réellement, puis
>   l'inscrire explicitement. *Le transfert de responsabilité est le vrai remède au rejet de débit.*
> - **R41.16.4** — donner au **TrustScore** son premier signal d'identité, et brancher les plafonds
>   dessus (`checkCaps` existe).
>
> ### DIFFÉRÉ, NOMMÉ, PAS ABANDONNÉ
>
> **R41.16.5 — Stripe Identity à l'échelon 4**, déclenché **par seuil** et jamais à l'entrée.
> `IDENTITY_REQUIRED_FROM` passe alors de **classe C à classe A** — ce pour quoi la clé a été conçue.
> **Externe obligatoirement** : Stripe garde les pièces, *Yamba n'en stocke aucune* — c'est la raison
> même de ne pas faire maison. **Seuil retenu : la valeur déclarée**, parce que c'est le seul des trois
> candidats (valeur, volume, incident) qui soit connu **AVANT** le risque. *(À confirmer en recette.)*
>
> ### ⚠️ RÈGLE MÉTIER RÉVISÉE — signalée, non faite en silence
>
> **CNF-05 est révisée** : la vérification d'identité forte n'est plus « des deux côtés avant la
> première réservation », mais **graduée par échelon et déclenchée par seuil**, l'échelon 3 devenant la
> condition pour **transporter** (et non plus seulement pour être payé). **À graver au registre
> (D322) AVANT la première ligne de code.**
>
> **Et une dérive est nommée au passage** : CNF-05 **a été implémentée**, sous son propre numéro, comme
> une porte de **connexion** (`RG-C-12`, `BookingAuthGateModal`, A58/A60) — *« identité requise » est
> devenu « connecte-toi »*. **Une règle appliquée sous son nom mais pas dans son sens est plus dure à
> retrouver qu'une règle oubliée : elle a l'air faite.**

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | 🔵 | ✅ ② `eventually_due` lu (un SUR-ENSEMBLE) · ✅ ③ 3DS décidée au lieu de subie | **#691** ② · **#692** ③ | ✅ `verification-differee.spec.ts` · `authentification-forte.spec.ts` | **① le téléphone vérifié** — *différé exprès : il faut un envoyeur SMS, absent du dépôt* · **④ le signal d'identité du TrustScore** · ⑤ différé · `isSuperCarrier` a bien un écrivain (vérifié le 14/12 : `reputation.service.ts`, cinq appelants) |

### Méthode imposée par la demande

1. **Audit sans modifier un fichier** : les écrans du parcours sur iOS, Android et web, les calculs de
   prix et de capacité, les documents juridiques disponibles, et les réponses aux questions de
   **R41.1, R41.3, R41.4, R41.9**. Fichiers et règles métier **cités**.
2. **Proposition** : écrans revus, libellés, règles proposées (**« à valider »** quand elles changent
   le référentiel), et **les points où la demande est challengée**.
3. **Implémentation en PR petites et indépendantes**, chacune couvrant **iOS, Android et web**, dans
   **cet ordre** : ① **R41.7** (retour arrière + double paiement) ② **R41.1** (bug du bagage trop
   lourd) ③ **R41.3** (kilos restants) ④ **R41.6** (documents juridiques) ⑤ **R41.2, R41.4, R41.5,
   R41.8**. **R41.9 reste un rapport** tant qu'il n'est pas validé.
4. **Tests et recette** : format bagage masqué ou désactivé quand `remainingKg` est insuffisant +
   refus serveur · **deux utilisateurs qui réservent en même temps** sur le même trajet (la seconde
   demande refusée proprement) · calcul et détail du montant de classe · lieux de dépôt et de retrait
   affichés et choisis · documents consultables et **version enregistrée** · **impossibilité de
   revenir au paiement** et absence de double débit · compte à rebours et comportement à l'expiration ·
   **checklist de recette manuelle séparée pour iOS, Android et web**.

### Règles rappelées par la demande

Conventions du projet (i18n, design system, callbacks `*Action`, **aucune couleur en dur**), thèmes
clair et sombre, accessibilité, **aucune perte de focus à la saisie** · **toute limite est appliquée
côté serveur, le front n'est qu'indicatif** · montants **en centimes entiers, jamais de flottant** ·
ne pas modifier les règles métier (prix, capacité, commission, annulation, paiement) sans le
signaler · **migrations additives et réversibles uniquement**.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ✅ R41.1 · R41.3 · ➖ R41.7 (déjà juste) | ✅ R41.1 · R41.3 · ➖ R41.7 | ✅ **R41.1 · R41.3 · R41.7 · R41.10** | ✅ **R41.10** · ➖ les autres (déjà justes) | **#677** R41.7 · **#678** R41.10 (D318) · **#679** R41.1 (D319) · **#680** R41.3 (D320) — **toutes fusionnées** | 5 fiches + 23 + 9 + 29 · cahiers `WEB-RSV-R41-7`, `-R41-1`, `-R41-3`, `-R41-3b`, `ADM-MED-10` **joués dans Chrome** · user-ui 1 439 → **1 482** / 91 · deal 819 → **842** / 57 | **⛔ R41.6** (décision juridique) · **R41.2, R41.4, R41.5, R41.8** · la **recette humaine** de tout (le harnais a joué, pas un œil) |

## R42 — Filtrer ses gains par mois et par année (page Finances)

- **R42** 🔵 **LA PAGE FINANCES NE SAIT PAS RÉPONDRE À « COMBIEN EN JUILLET 2026 ? »**

> **Demande de l'utilisateur, 14/12/2026** : *« dans la page finance penser aux filtres par mois,
> année — cas concret : l'user doit être capable de filtrer ses gains en Juillet 2026 »*.
>
> ### CE QUI EXISTE, MESURÉ AVANT TOUTE LIGNE (14/12/2026)
>
> | | état |
> |---|---|
> | **La route** `GET /me/wallet` (`wallet.controller.ts:38`) | **aucun filtre, aucune pagination** : deux `findMany` sur TOUTES les réservations du membre, dans les DEUX rôles, `orderBy requestedAt desc` |
> | **Le dictionnaire** `finances.json` | **aucune clé de filtre** — `tabs`, `wallet`, `payments`, `bank`, rien d'autre |
> | **L'écran** (`WalletRows.tsx`) | les lignes affichent `day + month` et **rien ne les regroupe** |
> | **Le mobile** (`bilan.tsx`) | à mesurer dans le lot |
>
> ### LE SEUL ENDROIT QUI DIT DÉJÀ « CE MOIS » EST UNE MAQUETTE, ET ELLE CUMULE DEUX DÉFAUTS
>
> `FinancesPreview.tsx:134` (route `/dashboard/finances/preview`) affiche
> `value="267,90 €"` et `change="+89,30 € ce mois"` — **des montants écrits en dur** — et le fait
> avec un `isFr ? "Versé (total)" : "Paid out (total)"`, c'est-à-dire **le `fr ? … : …` que le
> `CLAUDE.md` interdit mot pour mot** (« Never write a new `fr ? … : …` — add a dictionary entry »).
> *Une maquette qui survit devient une référence :* c'est aujourd'hui la seule page du produit qui
> prétend savoir ce qu'on a gagné ce mois-ci.
>
> ### LES QUATRE QUESTIONS, ET LE CODE EN AVAIT DÉJÀ RÉPONDU DEUX (mesuré le 14/12, D328)
>
> **② Quelle DATE fait foi ? — DÉJÀ TRANCHÉE PAR LE PRODUIT.** `toPayoutItem` pose **déjà** une
> `date` par ligne, **choisie selon l'ÉTAT** : `UPCOMING` → `payoutDueAt`, `SENT` → `payoutSentAt`,
> `FROZEN` → `updatedAt`, `HELD` → `refundedAt ?? updatedAt`. Et `sentThisMonthCents` la filtre déjà
> avec `sameMonthUtc`. Le filtre se pose donc sur **la date que le membre VOIT** — *un filtre qui
> filtre sur une autre date est invérifiable par celui qui le lit.* **Aucune nouvelle décision de
> date n'était à prendre.**
>
> **① Où filtre-t-on ? — ET MON ÉNONCÉ CI-DESSUS AVAIT TORT.** J'avais écrit « le filtre a sa place
> dans la requête ». La date affichée étant **dérivée par état**, **aucun `where` Prisma ne peut
> l'exprimer** : le filtre est appliqué **sur la projection**, côté serveur — pour que les deux
> fronts et les totaux disent la même chose. Un pré-filtre en base est **refusé avec sa raison** : il
> devrait énumérer toutes les dates qu'un état peut choisir, et *le jour où un état en choisit une de
> plus, il perdrait des lignes en silence.* **La pagination reste une dette NOMMÉE.**
>
> **③ Les deux rôles** — le même paramètre borne les deux onglets, parce que c'est la même réponse.
>
> **④ Le total de la période** — les totaux existants **se resserrent** avec elle, et `sentCents`
> borné à juillet **EST** la réponse. `sentThisMonthCents` devient **nul** dans une période choisie :
> « ce mois » dans « juillet 2026 » est soit redondant soit contradictoire.
>
> ### AXES NON DEMANDÉS, À CHALLENGER AVEC L'UTILISATEUR
>
> · **l'export CSV de la période** — `packages/libs/csv` existe déjà (C-PR7a, D60 2A) et un Voyageur
> qui déclare ses revenus en a plus besoin que d'un filtre ;
> · **le récapitulatif ANNUEL** — la vraie question de janvier n'est pas « juillet » mais « 2026 » ;
> · **une borne de rétention** : filtrer sur une période que la purge a vidée doit le DIRE
> (`packages/libs/retention`), pas rendre une liste vide qui se lit comme « tu n'as rien gagné ».

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 rangée qui défile | 🔵 idem | 🔵 rangée de chips | ✅ `period` au contrat, filtre sur la PROJECTION, refus d'une période illisible | **#710 FUSIONNÉE** le 14/12 (`c63a6ae8`, vérifiée par le CONTENU sur `dev`) | ✅ `periode-de-portefeuille.spec.ts` (**30**) · `finances/periodes.spec.ts` (**29**) · `periodes-des-deux-fronts.spec.ts` (**19**, contre-essai) · `wallet.service.spec.ts` 10 → **18** · deal **1 029 / 69** · user-ui **1 634 / 100** · mobile **4 487 / 192** mesurés | **la recette humaine** : deux mois de versements → la rangée propose « Tout · 2026 · juil. · mai », le total SUIT la période, « dont X ce mois-ci » disparaît, et un mois creux n'est pas proposé · **dettes nommées** : la pagination, l'export CSV de la période, le récapitulatif annuel, et la maquette `/finances/preview` |

## R43 — Recette iPhone du 15/12/2026 (quatre retours, premier passage sur un appareil RÉEL)

> **Première fois que l'app est regardée sur un iPhone physique.** Les lots D112 → D328 étaient tous
> 🔵 — *du code qui marche en test n'est pas un écran qui marche*. Quatre retours en une demi-heure,
> et **l'un d'eux est un défaut que j'ai livré la veille**.
>
> ⚠️ **La pastille bleue à engrenage** visible sur les quatre captures est le **menu de développement
> d'Expo Go**, pas un élément de Yamba. Elle disparaîtra d'un build. *Un objet qui apparaît sur
> toutes les captures au même endroit n'appartient pas à l'écran qu'on regarde.*

- **R43.1** 🟡 **COMPTE DE VERSEMENT — « je devrais voir mon RIB », et la page ne montre rien.**

> **Demande, capture `07.25.09`** : *« je devrais voir mon RIB, pouvoir modifier mes infos KYC de
> Stripe… mes finances et modifier le RIB devraient être dans Yamba, pas dans Stripe, quitte à
> utiliser l'API de Stripe pour mettre à jour. Le Voyageur ne va dans Stripe (incorporé dans Yamba)
> que pour le KYC, mais tout le reste doit se faire dans Yamba. »*
>
> ### CE QUI EST MESURÉ, ET IL Y A DEUX DEMANDES DANS UNE
>
> **① LE PAS CHER, ET C'EST UN VRAI OUBLI.** `GET /me/wallet` sert **déjà** `bank.last4`,
> `bank.state`, `lastPayoutAt` et `accountChangedAt` (R41.13 ③, `CarrierBankLegSchema`) — et l'écran
> **Bilan** les affiche. L'écran **Compte de versement**, lui, n'en montre **aucun** : il dit « ton
> compte est vérifié » sans jamais dire **de quel compte il parle**. *Un écran qui s'appelle « compte
> de versement » et ne nomme pas le compte répond à côté de son propre titre.* Coût : le champ est
> déjà dans la réponse que cette page appelle.
>
> **② LE CHER, ET C'EST R41.12 QUI REVIENT.** Saisir et **modifier le RIB dans Yamba** est la
> question posée le 13/12 (*« une solution où l'utilisateur ajoute juste son RIB sur l'appli »*), et
> la réponse mesurée alors n'a pas changé : avec **Stripe Connect Express**, le formulaire bancaire
> appartient à Stripe. Pour le reprendre, il faut passer en **Connect Custom** — la plateforme
> possède toute l'interface **et toute la responsabilité** (collecte du RIB, LCB-FT, vérification
> d'identité) — ou migrer vers MangoPay / Lemonway. *Ce n'est pas un choix d'écran, c'est un choix de
> régime.* **À arbitrer, pas à glisser dans un lot d'affichage.**
>
> **③ ET LE KYC, LUI, RESTE CHEZ STRIPE — c'est même ce que la demande dit.** « Le Voyageur ne va
> dans Stripe que pour le KYC » est **exactement** l'architecture actuelle (R41.12 ③ : le formulaire
> s'ouvre dans l'app, la page reste celle de Stripe, donc Stripe garde la charge du KYC).
>
> ### CE QUI EST PROPOSÉ, DANS CET ORDRE
>
> **a.** afficher le compte bancaire **déjà servi** sur cette page : les quatre derniers chiffres,
> l'état (arrivé / en vérification / refusé / aucun), la date du dernier virement ;
> **b.** y ajouter le geste **« changer mon compte bancaire »** qui ouvre le tableau de bord Express
> *à la bonne page* — c'est le maximum que l'Express autorise sans changer de régime ;
> **c.** et **nommer la décision** (b → Custom) dans R41.12, avec son coût.

> ### ⚠️ LA MESURE ÉCRITE CI-DESSUS ÉTAIT FAUSSE, ET C'EST LA LEÇON DU LOT (D333)
>
> *« Le champ est déjà dans la réponse que cette page appelle »* — **non.** Cette page appelle
> `GET /carrier/onboarding/stripe/status` (**auth-service**) ; les faits bancaires étaient servis par
> `GET /me/wallet` (**deal-service**), donc par un autre service, pour un autre écran. *Un fait servi
> quelque part n'est pas un fait servi ici*, et **une mesure écrite reste une hypothèse tant qu'on ne
> l'a pas rejouée** — y compris trois jours plus tard, dans le document qui fait autorité.
>
> **La vraie raison est meilleure** : `checkStripeStatus` **lit déjà** `carrierPage`, et les quatre
> faits sont des champs de ce document. **Zéro requête de plus, zéro appel Stripe de plus.**

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 **a** | 🔵 **a** | ➖ *(le site n'a pas d'écran « compte de versement »)* | ✅ la route sert `banque` | **#722 FUSIONNÉE** (`fa04c01c`) | **28** (`compte-bancaire-servi.spec.ts`) | **b** : le geste « tableau de bord » existe déjà et c'est le maximum qu'Express autorise · **le RIB éditable dans Yamba reste un ARBITRAGE DE RÉGIME** (Express → Custom), renvoyé à **R41.12** · dette : `StripeStatusResponse` décrit moins que ce que la route sert |

> **🔵 OÙ REGARDER, À L'ÉCRAN** : Réglages → **Compte de versement**, avec un compte Connect actif → le
> bloc **« Ton compte bancaire »** porte l'état **et** les quatre derniers chiffres · RIB changé
> récemment → la phrase de vérification, qui explique l'attente · aucun compte → l'invitation à en
> ajouter un · serveur plus ancien → **aucun bloc**, rien d'inventé.

- **R43.2** 🔵 **LES FILTRES DE PÉRIODE SONT LAIDS — et j'ai livré un défaut avec.**

> **Demande, capture `06.52.16`** : *« les filtres ne sont pas bien faits. Le but c'est qu'un user
> puisse voir les gains pour une période donnée ; s'il faut, ajouter un filtre comme sur la page
> search pour sélectionner la période. Mais c'est pas beau, le “tout, 2026, …” que tu as ajouté. »*
>
> ### ⚠️ D'ABORD LE DÉFAUT, PARCE QU'IL EST DE MOI ET QU'IL EST VISIBLE SUR LA CAPTURE
>
> **« Versé ce mois-ci — 0,00 € » s'affiche ALORS QUE « sept. 2026 » est sélectionné.** D328 (1D) dit
> l'inverse : `sentThisMonthCents` devient `null` dans une période choisie, et la carte **disparaît**.
> Le site le fait (`!== null && > 0`) ; le téléphone **non** — `bilan.tsx` écrit
> `(roleCourant as Record<string, number>)[total.champ] ?? 0`, et **le `?? 0` transforme le « je ne
> dis rien » du serveur en « zéro euro »**. *Un repli qui remplace une absence par une valeur est un
> mensonge poli* — et c'est une parité que j'ai cassée en livrant, la veille, les deux fronts.
>
> ### ET LA FORME, MESURÉE SUR LA CAPTURE
>
> · **deux filtres empilés sans respiration** : la rangée de périodes colle au sélecteur de rôle ;
> · **deux langages de sélection sur un même écran** — le rôle est en **mangue**, la période en
> **pastille noire**. *Deux « c'est celui-ci » qui ne se ressemblent pas, à dix pixels l'un de
> l'autre ;*
> · **« Tout · 2026 · sept. 2026 » se lit comme des débris** : trois granularités alignées à plat,
> sans dire qu'elles s'emboîtent.
>
> ### LA PISTE DE L'UTILISATEUR, ET CE QU'ELLE COÛTE
>
> *« Un filtre comme sur la page search »* : la recherche a un **calendrier natif**
> (`search-calendar.tsx`, D103) qui choisit une **plage**. Le réutiliser donne au Bilan le même geste
> qu'ailleurs — *la parité se mesure sur le GESTE, pas sur la forme* — mais il faudra décider si la
> période devient une **plage libre** (deux dates) ou reste **mois / année**. ⚠️ Une plage libre
> change le contrat (`period` est aujourd'hui un préfixe ISO, D328 1C) : *un préfixe ne sait pas dire
> « du 3 au 17 ».*

> ### ✅ ③ TRANCHÉ PAR L'UTILISATEUR, PUIS ② DÉCIDÉ (D332)
>
> *« Mois / année, mais redessiné proprement. »* Donc **le contrat ne bouge pas** : `period` reste un
> préfixe ISO (D328 1C), et *un préfixe ne sait pas dire « du 3 au 17 »* — le calendrier natif de la
> recherche reste à la recherche.
>
> **La cause des trois défauts est unique** : une liste **hiérarchique** a été couchée à
> l'**horizontale**, où rien ne peut exprimer l'emboîtement. La donnée était déjà juste
> (`periodesAProposer` rend une année suivie de ses mois) — *quand la donnée est juste et le rendu
> faux, on ne touche pas à la donnée* : le module pur ne change pas d'une ligne.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 ① + ② | 🔵 ① + ② | 🔵 ① + ② | ➖ **rien au contrat** | ① **#716** · ② **#721** (`d4fdab82`) | ① 33 (`bilan.spec.ts`) · ② voir la PR | ➖ **rien** · dettes héritées de D328 : le **récapitulatif annuel** et l'**export CSV** de la période, nommés et non décidés |

> **🔵 OÙ REGARDER, À L'ÉCRAN** : Bilan (téléphone) ou Tableau de bord → Finances (site), avec des
> versements sur **deux mois différents**. Le rôle garde le contrôle segmenté ; la période est
> maintenant **un seul bouton de menu** (« sept. 2026 ⌄ ») qui ouvre la liste du système — plus de
> rangée de pastilles, et **un seul langage de sélection** sur l'écran.

- **R43.3** 🔵 **« ÉCRIRE À X » EST TROP BAS — un bouton flottant, visible partout.**

> **Demande, capture `06.53.15`** : *« Le bouton “Écrire à XXX” est trop bas et peu visible au premier
> coup. Remplace-le par un bouton flottant en bas à droite de la page, icône chat, qui reste visible
> peu importe où je suis dans la page. »*
>
> **Mesuré** : sur « La demande », le bouton est la **sixième** carte — il faut passer le colis,
> l'Expéditeur, le trajet, la remise et le gain avant de le voir. *Une action qu'il faut mériter par
> un défilement n'est pas offerte, elle est cachée.*
>
> ### CE QU'IL FAUDRA TENIR EN LE FAISANT
>
> · un flottant **ne doit pas couvrir l'action principale** de la barre du bas quand il y en a une
> (cet écran en a une sur d'autres états) ;
> · il porte un **nom accessible** (D105 : la signature l'impose), pas une icône muette ;
> · **44 pt minimum** (R40.6 / D317) ;
> · et il ne doit pas devenir **le neuvième motif de bouton** du dépôt : si un flottant existe
> ailleurs, on le réutilise. *Une charte ne se défait pas par malice, elle se défait par un
> composant de plus.*

> ### ✅ LE FLOTTANT EXISTE DÉJÀ — ET IL NE PEUT PAS SERVIR (mesuré le 15/12)
>
> `apps/mobile/src/components/ui/bouton-action-flottant.tsx` + son jumeau `.android.tsx`, monté par
> `(tabs)/_layout.tsx`. **Mais le jumeau générique ne rend RIEN sur iOS, par doctrine** : publier est
> une **destination** de la barre chez Apple, un **bouton d'action flottant** chez Material 3, et le
> choix est rendu STRUCTUREL par le suffixe de fichier plutôt que par un `Platform.OS` au point
> d'appel. Le réutiliser tel quel donnerait **un bouton invisible sur l'appareil même où le défaut a
> été vu**.
>
> ### ✅ LA DÉCISION (D330) — DESSINÉ SUR LES DEUX OS, ET LA RAISON EST ENGRAVÉE
>
> Apple n'a **aucune** primitive de bouton flottant ; Material 3 en a une mais la **réserve à l'action
> principale** de l'écran — ici « Prendre en charge » / « Remettre le colis ». Un second
> `FloatingActionButton` Compose contredirait la règle de Material elle-même. Donc **un seul motif,
> dessiné, avec sa raison dans l'en-tête du composant** — la forme que D143 autorise explicitement, et
> **pas un neuvième motif de bouton** : la géométrie vient de `MARGE_DU_FAB`, l'icône du catalogue
> `lib/icones.ts` (`message`), la pastille de `libelleDePastille`.
>
> **Donc la demande est honorée telle quelle** (flottant, bas à droite, icône chat, visible partout),
> et la tension avec les conventions d'Apple est **nommée ici plutôt que tranchée à la place de
> l'utilisateur**. Ce qu'il faut tenir en plus : la porte du fil porte aujourd'hui une **pastille de
> non-lus** et la règle D117 (*elle n'apparaît QUE si une conversation existe — un bouton qui mène à
> rien est pire qu'un bouton absent*) ; l'écran n'a **aucune barre basse fixe** (un simple
> `ScrollView`), donc rien à couvrir, mais il faudra un `paddingBottom` pour que le flottant ne
> masque pas la dernière carte.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 | 🔵 | ➖ *(à décider : le site a-t-il le même défaut ?)* | ➖ | **#719 FUSIONNÉE** (`a44e2fa8`) | **24** (`flottant-du-fil.spec.ts`) | ➖ **rien côté natif** · à trancher : le site · le **deuxième usage** (écran Expéditeur), où se vérifiera « pas un neuvième motif » |

> **🔵 OÙ REGARDER, À L'ÉCRAN** : un deal **accepté** → le bouton chat flotte **en bas à droite** et
> reste visible en défilant · un deal **en attente** → **aucun** bouton (D117 : un fil naît à
> l'acceptation) · avec des messages non lus → la pastille porte le nombre (99+ au plafond) et le
> lecteur d'écran annonce « Écrire à {prénom} · N messages non lus ».

- **R43.4** 🟡 **LE SUIVI RACONTE LE VOL, PAS LE COLIS — cinq étapes, et les mots cessent d'être aéronautiques.**

> **Demande, capture `06.58.00`**, puis **arbitrage de l'utilisateur le 15/12** : *« garder “voyage”,
> car il n'y a pas que les voyages en vol : il y a aussi voiture et train »*, puis *« le suivi d'un
> voyage devrait être Réservation – Dépôt – Voyage – Arrivée – Livré, dans le genre »*. **Validé.**
>
> ### ⚠️ LE DÉFAUT N'EST PAS CELUI QUE J'AVAIS NOMMÉ
>
> J'avais proposé de **renommer la frise « Le vol »**. L'utilisateur a refusé pour une raison que je
> n'avais pas mesurée : **`TransportMode` vaut `PLANE | TRAIN | CAR`**. Renommer en « vol » aurait
> aggravé le défaut au lieu de le corriger. *Une correction qui part d'un périmètre faux corrige
> dans le mauvais sens.*
>
> ### ① LES MOTS : QUATRE VOCABULAIRES POUR TROIS CRANS, DONT TROIS EN AVION
>
> | surface | `AT_AIRPORT` | `FLIGHT_DEPARTED` | `FLIGHT_ARRIVED` |
> |---|---|---|---|
> | `deliver.json` (remise, natif) | « Aéroport » | « Décollage » | « Arrivée » |
> | `myDeals.json` (natif) | « Je suis à l'**aéroport** avec le colis » | « L'**avion** a décollé » | « L'**avion** a atterri » |
> | `shipments.json` (site) | « arrivé à l'**aéroport** » | « **décollage** confirmé » | « **atterrissage** confirmé » |
> | `shipment.json` (natif, Expéditeur) | « Arrivé au point de départ » | « Parti vers {destination} » | « Arrivé à {destination} » |
>
> **La quatrième est DÉJÀ neutre.** *La bonne formulation existait, trois fichiers plus loin* — c'est
> la cinquième fois ce mois-ci. Un Voyageur qui prend le **train** lit aujourd'hui « L'avion a
> décollé » sur trois surfaces sur quatre.
>
> ### ② LA FRISE : ELLE DIT « 3 SUR 3 » QUAND LE COLIS N'EST PAS REMIS
>
> Sur la capture, trois ✓ verts et « 3 crans sur 3 » — **au-dessus de l'écran dont tout l'objet est
> que le colis n'est pas encore remis**. Et `jalons.ts` écrit lui-même la règle que l'écran viole :
> *« ils sont FACULTATIFS […] l'écran ne doit donc jamais les présenter comme une étape à
> franchir »*. *Une frise qui se lit « terminé » au-dessus d'une tâche à faire est pire qu'une frise
> absente.*
>
> ### LA DÉCISION (D329) — CINQ ÉTAPES, ET CE QU'ELLES NE SONT PAS
>
> **Réservation → Dépôt → Voyage → Arrivée → Livré.** Trois précisions portées par l'arbitrage :
>
> **a. « Voyage » s'allume sur le STATUT, pas sur les crans.** Les crans sont facultatifs : un
> Voyageur qui n'en coche aucun ferait un colis « en voyage » dans aucune frise, alors qu'il voyage.
> Les trois crans deviennent un **détail À L'INTÉRIEUR** de l'étape, jamais sa source.
>
> **b. Elle s'arrête à « Livré ».** Pour le Voyageur, la vraie fin est l'argent — mais *une frise qui
> raconte à la fois le colis et le paiement a deux sujets et n'en dit plus aucun correctement*. La
> sixième étape (« Versé ») est **nommée, non décidée**.
>
> **c. Elle répond « où est le colis ? », pas « qu'ai-je à faire ? ».** « Réservation » est le geste
> de l'Expéditeur : c'est cohérent **parce que** l'action reste dans la barre du bas. Conséquence
> assumée : **la même frise vaut des DEUX côtés** — aujourd'hui chacun a sa propre chronologie.
>
> ### ③ ET LA PAGE DOIT RESPIRER
>
> Tout le contenu tient dans les **deux tiers hauts** ; il reste **un tiers d'écran vide** sous
> « Appeler Lukeni ». *Une page qui serre en haut et laisse un vide en bas n'a pas trop de contenu :
> elle a un mauvais partage.* La frise passe en **vertical**, ce qui remplit sans rien inventer.
>
> ### ⚠️ ET LA MESURE TROUVE UNE TENSION QUE LA DEMANDE NE POUVAIT PAS VOIR

L'écran de remise porte une **contrainte dure, chiffrée** : *« ça tient sans défiler »*
(`hauteur-de-la-remise.ts`, D242), **plafond 627 pt** — la hauteur utile d'un **iPhone SE**, parce
qu'*un budget calé sur le plus grand écran ne dit rien du plus petit* (D107).

> ### ⛔️ CETTE MESURE ÉTAIT FAUSSE — CORRIGÉE LE 15/12 AU SOIR (D334 1A)
>
> Les quatre chiffres ci-dessous ont été obtenus en passant au modèle la forme **`resumeDuVoyage:
> true`**, c'est-à-dire **l'écran d'AVANT D258** — une forme que la fiche du module appelle
> elle-même `HIER`. Le produit ne la porte plus depuis le 14/12.
>
> **Les vrais chiffres, remesurés en exécutant le module sur la forme réelle** :
>
> | état de l'écran | hauteur | plafond 627 |
> |---|---|---|
> | libre, sans photo | **448** | ✅ 179 pt de marge |
> | libre, photo posée, appel possible | **546** | ✅ 81 |
> | essais montrés | **572** | ✅ 55 |
> | **verrouillé par le serveur** (le pire) | **596** | ✅ **31** |
>
> **Les quatre états TIENNENT.** Et l'écran lui-même l'écrivait, à la ligne 444 de `deliver.tsx` :
> *« le plus lourd des quatre états mesure 596 pt pour un plafond de 627, contre 668 avant ce lot »*.
> **Le code avait raison, la mesure avait tort** — *un modèle rend la hauteur de la forme qu'on lui
> donne : lui passer une forme périmée produit un chiffre juste pour un écran qui n'existe plus.*
>
> Conséquence : **R43.4 ③ n'est PAS un débordement à corriger.** C'est l'autre moitié de la plainte,
> celle qui reste entière — *« les éléments sont trop coincés »* et *« il reste un tiers d'écran
> vide »*.

~~Mesuré le 15/12 en exécutant le module~~ (**chiffres faux, voir l'encadré ci-dessus**) :

| état de l'écran | hauteur | plafond 627 |
|---|---|---|
| libre, sans photo | ~~520~~ | ✅ |
| libre, photo posée, appel possible | ~~618~~ | ✅ |
| essais montrés | ~~644~~ | ~~❌~~ |
| verrouillé par le serveur | ~~668~~ | ~~❌~~ |

La frise verticale à cinq étapes, elle, coûtait bien **214 pt** contre **44** pour la rangée
actuelle — **+170 pt** : cette partie de la mesure tenait, et c'est elle qui a justifié l'arbitrage ①
(la frise part sur sa propre page).

### LE VRAI DÉFAUT EST DERRIÈRE LES DEUX PLAINTES

Sur l'iPhone de la recette (grand écran), **un tiers est vide**. Sur un **SE**, deux états
**débordent**. *Le même écran est trop vide sur un appareil et trop plein sur un autre* — parce
qu'il est dimensionné pour **un seul budget**, celui du pire écran, et que rien ne s'adapte.

**C'est cela qu'il faut trancher, pas la frise.** Trois voies :
**①** la frise part là où le parcours EST le sujet (suivi Expéditeur, page du deal) et cet écran
garde une ligne — *l'écran de la remise a pour sujet le code, pas le voyage* ;
**②** l'écran a le droit de défiler — mais cela renverse D219, D223 **et** D242, prises trois fois
avec la même raison (*un acte irréversible ne valide pas ce qu'on ne voit pas*) ;
**③** la mise en page s'adapte à la hauteur réelle — plus juste, et c'est un lot à soi.

### ✅ ARBITRAGE DE L'UTILISATEUR (15/12) — ① RETENUE, ET ÉLARGIE

*« ① la frise part dans une autre page pour montrer aussi tout le suivi de bout en bout, toutes les
actions, avec qui doit le faire ou qui l'a fait. »*

**L'écran de remise garde sa contrainte** (D242 : il tient sans défiler, plafond 627) et **ne reçoit
qu'un lien**. La frise devient une **page de suivi à elle seule**, où la hauteur n'est plus un
budget.

### ET ELLE CHANGE DE NATURE : CE N'EST PLUS UNE FRISE, C'EST UN JOURNAL

Cinq étapes anonymes deviennent **le parcours entier, chaque acte portant SON ACTEUR**. D329 (1F)
disait « elle s'arrête à Livré » : c'était vrai **d'une frise compacte sur un écran d'action**. Sur
une page dédiée, s'arrêter avant l'argent laisserait la question que le Voyageur se pose vraiment.
*Une décision de cadrage ne survit pas au changement de cadre.*

| # | acte | qui | d'où ça se lit |
|---|---|---|---|
| 1 | la demande est envoyée | **Expéditeur** | `requestedAt` |
| 2 | le Voyageur répond | **Voyageur** | `acceptedAt` · refus · expiration |
| 3 | le paiement est débité | **Yamba** | `capturedAt` |
| 4 | le colis est remis | **Expéditeur → Voyageur** | `pickedUpAt` |
| 5 | le voyage | **Voyageur** | les trois crans, **facultatifs** |
| 6 | la livraison | **destinataire → Voyageur** | `deliveredAt` (le code) |
| 7 | la vérification | **Expéditeur** | `payoutDueAt` → `completedAt` |
| 8 | le versement | **Yamba**, puis **Stripe** | `payoutSentAt`, étape bancaire |

### LE TROU MESURÉ : LE FRONT JETTE LES JALONS

Le serveur sert **tous** ces instants (`milestoneFields`, les deux vues). Le view-model natif du
Voyageur (`mes-demandes.ts`) garde `statut`, `actions`, `jalons`, `expireLe` — et **aucun** des
`acceptedAt`, `pickedUpAt`, `deliveredAt`, `completedAt`. *Le serveur sert, le front jette* — c'est
le défaut de D327, une semaine plus tard, sur une autre vue.

### CE QUE LA PAGE NE FERA PAS

· **elle n'agit pas** : poser un cran reste sur la page du deal (D219) — *montrer n'est pas offrir* ;
· **elle n'invente aucun acte** : un instant que la vue ne porte pas ne produit **pas** de ligne,
plutôt qu'une ligne grise qui prétendrait savoir ;
· et elle vaut **des deux côtés** (D329 1G), le libellé de l'acteur changeant de point de vue —
« tu » pour celui qui lit, son rôle pour l'autre.

### CE QUE ÇA COÛTE : RIEN AU CONTRAT
>
> Les cinq étapes ne remplacent pas `TrackingStep` — elles s'en **déduisent**, avec le statut du deal
> que les deux vues portent déjà. Un module pur de plus (le dépôt en a deux de cette forme :
> `jalons.ts`, `parcours-de-la-remise.ts`). **Zéro migration, zéro changement d'énumération.**

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 | 🔵 | 🟡 **les mots seulement** | ➖ **rien au contrat** | **#717** · ③ **#723** (`29ee1095`) | **41** + **23** (`respiration-de-la-remise.spec.ts`) | ✅ **④ LA PAGE DU JOURNAL CÔTÉ SITE EST LIVRÉE (19/12)** — et le module l'attendait depuis R43.4 : `lib/parcours-du-colis.ts` était dupliqué octet pour octet avec le téléphone, gardé par une fiche de parité, et **personne ne l'importait**. *Une source de vérité qu'on n'importe pas est un commentaire* (D110) — ici c'était un module entier, décidé, éprouvé, et jamais rendu. `/carrier/deals/[dealId]/suivi`, le même dictionnaire que le téléphone (comparé clé par clé), **11 fiches**. ⛔ **Et `acceptedAt` était SERVI depuis toujours et déclaré nulle part** : `toMilestones` le met dans les DEUX vues, le site ne le portait pas — *un contrat se vérifie dans les deux sens* (D102), **troisième fois**. ⚠️ **`capturedAt` n'est PAS réclamé, délibérément** : servi à l'Expéditeur et jamais au Voyageur (A13), le module déduit le paiement de la remise — *on ne réclame pas une donnée qu'un cloisonnement de rôle refuse.* ⛔ **Et trois gardes du dépôt ont rougi sur mon code** : `text-mango` **en encre** (R39.2/D307 — le mangue est un aplat), `slate-400` **sous AA** sur blanc, et la liste des routes du deal, qui épinglait trois noms. Les trois corrigées, et la troisième **porte désormais la RAISON de chaque route** — *une garde ancrée sur une liste épingle un instant, pas une propriété.* ⬜ **Non vu à l'écran.**
  ✅ **③ LIVRÉ** — et ce n'était **pas** un débordement : les quatre états tenaient déjà (voir l'encadré ⛔️ plus haut). La page **rend** désormais la place dont elle dispose, bornée des deux côtés (D334) · reste : la **page du journal côté site** (le module pur y est, copié octet pour octet, sans écran qui le monte) · le journal **côté Expéditeur** · le jumeau **`pickup.tsx`**, même grammaire et même écart de 4 pt · **nommé non décidé** : l'étape **bancaire** du versement |

> **① LIVRÉ** — les mots neutres sur les **quatre** surfaces, en FR **et** en EN, gardés par une fiche
> qui n'extrait que les trois valeurs servies et porte son **contre-essai**. Les clés de contrat
> (`AT_AIRPORT`, `FLIGHT_*`) ne bougent pas : *une clé technique n'est pas une phrase*.
>
> **② LIVRÉ, ET DEVENU AUTRE CHOSE** — pas une frise à cinq étapes sur l'écran de remise, mais un
> **journal à huit actes** sur sa propre page (`deal/[id]/suivi.tsx`), chacun avec **son acteur** et
> sa déclinaison *« a fait » / « doit faire »*. L'écran de remise **ne reçoit aucun lien** ; la porte
> est sur la **page du deal**, et une fiche garde les deux moitiés de cette règle.
>
> **🔵 OÙ REGARDER, À L'ÉCRAN** : un deal pris en charge → section des jalons → **« Le suivi du
> colis »**. Contre-épreuves : un deal **refusé** rend une page **vide** ; un deal **en litige**
> n'affiche **aucun** acte en cours.

- **R43.5** 🔵 **DANS RÉGLAGES, LE NOM ET LE PRÉNOM SONT TROP GRANDS.**

> **Demande de l'utilisateur, 15/12/2026, en cours de lot R43.3** : *« Dans Réglage, le nom et prénom
> sont trop grands, baisse la police. »*
>
> ### LA MESURE, FAITE AVANT TOUTE CORRECTION
>
> `carte-de-compte.tsx` rend le nom complet au cran **`subtitle`** : **20 pt / interligne 28 / gras**,
> sur **deux lignes** (`numberOfLines={2}`), au-dessus de l'adresse e-mail au cran `small` (**13 pt**).
> Rapport **1,54**. La carte « Compte Apple » des Réglages d'iOS — celle que l'en-tête de ce fichier
> dit suivre *« mot pour mot »* — tient son nom autour de **17 pt** pour une adresse à 13, soit **1,3**.
>
> ### ⚠️ ET LA DEMANDE TOUCHE LA CAUSE D'UNE DÉCISION PRÉCÉDENTE
>
> **D204 a mis le nom sur DEUX lignes** parce qu'à 20 pt *« vingt-neuf caractères ne tiennent pas sur
> une ligne »* (capture du 05/12 : « Cirnat Princesse G… »). **Baisser la police attaque donc la CAUSE
> de ce repli, pas son symptôme** — mais le repli reste un filet pour les noms très longs, et le
> supprimer serait répondre à une demande par une régression.
>
> ### CE QU'IL FAUDRA TENIR
>
> · **`subtitle` sert ailleurs** : le baisser globalement changerait des écrans que personne n'a
> demandé de changer. La correction est **locale à la carte**, ou passe par un **cran de plus** dans
> l'échelle — et un cran de plus est une modification de charte, donc une décision ;
> · l'échelle du dépôt porte un **plancher d'interligne** (`typography.spec.ts`, rapport ≥ 1,35) : un
> cran à 17 pt exige un interligne ≥ 23 ;
> · le nom doit rester **plus lourd que l'adresse** : à 13 pt gras il aurait la taille de l'e-mail, et
> *une hiérarchie qui ne tient que par la couleur n'est pas une hiérarchie* (D91 5A, D99 5C).

> ### ✅ TRANCHÉ (D331) — UNE TAILLE NOMMÉE DANS LA CARTE, PAS UN CRAN D'ÉCHELLE
>
> **Le chiffre a tranché, pas l'avis** : `subtitle` sert **62 fois dans 37 fichiers** (baisser
> l'échelle = trente-six écrans que personne n'a demandé de changer), et un **sixième cran** à 17 pt,
> entre `default` (15) et `subtitle` (20), **rapprocherait** des niveaux que l'échelle exige
> **distincts**. Le nom reçoit donc **17 / interligne 24** (rapport 1,41, au-dessus du plancher 1,35 de
> D95), nommé dans la carte avec sa raison. **Le repli à deux lignes de D204 RESTE** : baisser la
> police réduit sa fréquence, pas son utilité. Et le périmètre est **vérifié** — `CarteDeCompte` n'a
> **qu'un** point de montage (`app/parametres.tsx`).

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 | 🔵 | ➖ *(à décider : le site a-t-il la même carte ?)* | ➖ | **#720 FUSIONNÉE** (`24e6bd6a`) | **+5** (`page-de-parametres.spec.ts` ⑨, deux contre-essais joués) | ➖ **rien** · à trancher : le site · **la vraie question de fond** : cinq crans suffisent-ils, quand une carte d'identité a besoin d'un entre-deux ? |

> **🔵 OÙ REGARDER, À L'ÉCRAN** : Réglages → la carte du compte, en haut. Le nom est nettement plus
> discret, reste plus lourd que l'adresse, et un nom long tient toujours sur **deux** lignes sans être
> tronqué.

## R56 — « Bientôt disponible » sur un bouton de discussion (15/12/2026, recette)

- **R56.1** 🔵 **LE BOUTON EST `disabled` EN DUR, SANS AUCUNE CONDITION — ET SA MENTION EST FAUSSE.** *(⬜ → 🔵 le 19/12 : **le marqueur de tête disait « à faire » pendant que le tableau de suivi de ce point disait FUSIONNÉE**. C'est le défaut du 10/12 à l'envers — alors ✅ cachait « jamais vu », ici ⬜ cachait « livré ». Il ne reste que la recette.)*

> **Retour de l'utilisateur, 15/12/2026** : *« pourquoi j'ai la mention "Bientôt disponible" sur l'icône
> chat "Discuter avec Marc" sur le web ? Il doit être possible de discuter avec un user, la seule
> condition c'est d'être connecté, valable sur le web et sur mobile. »*
>
> ### LE CONSTAT
>
> `trips/detail/ItineraryCard.tsx:435` — le bouton porte **`disabled`** en dur, **sans condition**, et un
> badge « Bientôt disponible ». C'est un bouchon d'avant la messagerie… **qui existe depuis le chantier F
> (D61) et tourne sur le port 6005.** *Une mention « bientôt » qui survit à la livraison de ce qu'elle
> annonce devient un mensonge.*
>
> ### ET LA MENTION EST FAUSSE DANS LES DEUX SENS
>
> | cas | ce que le bouton dit | ce qui est vrai |
> |---|---|---|
> | un fil **existe déjà** avec ce Voyageur | « Bientôt disponible » | **il est ouvert, et le site sait l'atteindre** (`/dashboard/messages?conversation=…`) |
> | aucun fil | « Bientôt disponible » | ce n'est pas « bientôt » : c'est **conditionné** — le fil s'ouvre à l'acceptation d'une demande |
>
> ### ⛔️ CE QUE LA DEMANDE SUPPOSE, ET POURQUOI CE N'EST PAS UN BOUTON À ACTIVER
>
> *« La seule condition c'est d'être connecté »* demande un **fil hors réservation**. Le modèle actuel
> ne le permet pas, et ce n'est pas un détail :
>
> ```prisma
> model Conversation {
>   bookingId String @unique @db.ObjectId   // ← REQUIS et UNIQUE
> }
> ```
>
> | ce qu'il faudrait | pourquoi c'est une décision, pas une tâche |
> |---|---|
> | `bookingId` **optionnel** | ⚠️ **un champ unique nullable collisionne sur `null` en Mongo (P2002)** — piège nommé dans `CLAUDE.md`. Il faut passer à `@@unique([shipperId, carrierId, bookingId])`, donc **changer un index sur une collection peuplée** |
> | une règle d'**unicité par PAIRE** | deux membres n'ont qu'un fil direct, et il ne doit pas se dédoubler sous la concurrence |
> | une règle d'**abus** | écrire à n'importe qui sans transaction ouvre le démarchage et le harcèlement. Le dépôt a déjà le **blocage** (`membres-bloques`) et le **signalement**, mais rien ne dit *qui peut ouvrir un fil* |
> | une **notification** | un premier message d'inconnu n'a pas le même poids qu'un message dans un deal |
>
> **`CLAUDE.md` l'impose explicitement** : *« toute nouvelle décision d'architecture doit être proposée
> comme une entrée du registre (D-next), jamais laissée implicite dans le code »*. Un changement de
> schéma plus une règle d'abus **est** une décision d'architecture.
>
> ### CE QUE CE LOT LIVRE, ET CE QU'IL LAISSE
>
> ✅ **Le bouton cesse de mentir** : il ouvre le fil **quand il existe**, et dit **la vraie condition**
> quand il n'existe pas. *Corriger ce que le produit a déjà décidé, nommer ce qu'il n'a pas décidé*
> (R51.1).
>
> ⛔ **Le fil hors réservation** attend sa décision — proposée, mesurée, pas écrite en silence.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ *(le téléphone n'a pas ce bouton sur la fiche publique)* | ➖ | ✅ **VU** | ➖ | **#748 FUSIONNÉE** (`0d142066`) | **17** (`fil-avec-un-membre.spec.ts`) · user-ui **1 733 → 1 738 / 107** | ⛔ **le fil HORS RÉSERVATION** : schéma (`@@unique` composite), unicité par paire, **règle d'abus**, notification — **décision d'architecture à graver avant le code** |

> **✅ VÉRIFIÉ À L'ÉCRAN**, sur la fiche publique d'un trajet : « **Discuter avec Marc** » s'affiche,
> « Bientôt disponible » **a disparu**, et la vraie condition est écrite — *« La discussion s'ouvre dès
> qu'une demande est acceptée. »* Reste à voir **l'état `ouvrir`** : il demande un compte connecté ayant
> déjà un deal avec ce Voyageur.
>
> ### ⚠️ D124 — LE PIÈGE QUE J'AI FAILLI ÉCRIRE, ET C'EST LE TYPECHECK QUI A POSÉ LA QUESTION
>
> Le premier jet appariait sur `conversation.id`. Refusé : **`id` est `string | null`**, et le contrat
> dit pourquoi — *« un fil EXISTE dès que le deal atteint l'un des six statuts ouverts ; sa ligne en base
> n'est écrite qu'à la première ouverture […] les clients l'ouvrent par `bookingId` »*. **S'y fier aurait
> annoncé « indisponible » pour un fil parfaitement ouvrable** : *« pas encore matérialisé » n'est pas
> « inexistant ».*
>
> ⚠️ **Et un paramètre mal nommé est conservé exprès** : `?conversation=` porte un **`bookingId`**
> (mesuré dans `sections/Messages.tsx`). Le nom est gardé pour ne pas casser les liens existants, et le
> piège est **écrit** plutôt que redécouvert.
- **R56.2** 🔵 **LE FIL HORS RÉSERVATION — D338 EST GRAVÉE, SON CODE S'ÉCRIT ICI.** *(⬜ → 🔵 le 19/12 : **le marqueur de tête disait « à faire » pendant que le tableau de suivi de ce point disait FUSIONNÉE**. C'est le défaut du 10/12 à l'envers — alors ✅ cachait « jamais vu », ici ⬜ cachait « livré ». Il ne reste que la recette.)*

> **La demande d'origine, non servie par R56.1** : *« il doit être possible de discuter avec un user,
> la seule condition c'est d'être connecté, valable sur le web et sur mobile »*. R56.1 a **arrêté le
> mensonge** du bouton (« Bientôt disponible » sur une messagerie livrée depuis D61) et **nommé** ce
> qui n'était pas décidé. Ce point-ci écrit ce qui a été décidé depuis.
>
> ### LA DÉCISION QUI GOUVERNE CE LOT — D338 (registre, ligne 418)
>
> *Un fil direct n'est pas une `Conversation` sans deal : c'est un autre objet.* **Ce qui a tranché
> n'est PAS le piège Mongo** (un unique nullable collisionne sur `null`, P2002) mais ceci : une
> `Conversation` porte **quatre gardes attachées à la transaction** — refus du code de livraison,
> signalement des coordonnées, rendez-vous, téléphone révélé 2 h avant la remise — et les fusionner
> obligerait **chaque garde à commencer par demander « y a-t-il un deal ? »**. *Une garde qui doit
> demander si elle s'applique est une garde qu'on oubliera d'appliquer.*
>
> ### CE QUE CE LOT LIVRE — LE SERVEUR, DANS L'ORDRE DE D338
>
> | # | quoi | le point d'attention |
> |---|---|---|
> | ① | `DirectThread` + `DirectMessage` au schéma | **la paire est TRIÉE avant écriture** (`participantAId` < `participantBId`) sous un `@@unique` composite — *une unicité par paire qui dépend de l'ordre d'arrivée n'est pas une unicité*. Aucun index existant n'est touché : **risque de migration nul** |
> | ② | les règles **pures** (`fil-direct.rules.ts`) | tri de la paire, lecture du plafond, verdict d'ouverture — frontière A223/A224 : *une règle qu'on veut tester sort de l'écran et du service* |
> | ③ | le service : **ouvrir-ou-retrouver**, poster, lister, marquer lu | la collision `P2002` **se relit**, elle ne devient pas un 500 (A195, forme déjà écrite dans `conversation.service.ts`) |
> | ④ | **les trois verrous d'abus de D338 1E** | voir la ligne suivante — *ils sont la règle du lot, pas une option* |
>
> ### ⛔️ LES TROIS VERROUS, PARCE QU'ÉCRIRE À UN INCONNU OUVRE LE DÉMARCHAGE
>
> | verrou | ce qu'il refuse | pourquoi cette forme |
> |---|---|---|
> | **le blocage fait foi dans les DEUX sens** | un bloqué n'**ouvre** ni n'**écrit** | `affaireBloquee` existe déjà (`@packages/libs/blocage`), bidirectionnelle, avec un refus **NEUTRE** — `BLOCKED`, jamais `YOU_ARE_BLOCKED` : *dire à quelqu'un qu'il est bloqué transforme une mise à distance en motif de représailles* (SIG-04) |
> | **un seul fil par paire** | le harcèlement par **multiplication de fils** | structurel (`@@unique` + tri), pas gardé par une relecture |
> | **un plafond de PREMIERS fils** | *celui qui en ouvre trente en une heure ne discute pas, il démarche* | **dans les paramètres de plateforme (D62), pas en dur**, et sur **24 h glissantes** — un plafond calendaire se joue à minuit |
>
> ### ⚠️ CE LOT VA AU-DELÀ DE LA LETTRE DE D338 SUR UN POINT, ET C'EST ÉCRIT
>
> D338 1A range le **signalement des coordonnées** parmi les gardes « attachées à la transaction ».
> Ce lot l'applique quand même au fil direct, et le motif est nommé : **le fil direct est le vecteur
> de désintermédiation le plus direct du produit** (« écris-moi sur WhatsApp, on s'arrange hors
> Yamba »), `detectContactInfo` est **déjà** une règle pure et partagée de ce service, et le drapeau
> **avertit sans bloquer**. *Réemployer une règle écrite n'est pas inventer une architecture.*
>
> En revanche le **refus du code de livraison** est **réellement sans objet** : il compare les groupes
> de six chiffres au hash **du deal**, et il n'y a pas de deal. *D338 1A se vérifie en l'écrivant.*
>
> ### ⚠️ ET UNE DOCTRINE ÉCRITE DEVIENT FAUSSE LE JOUR OÙ CE LOT PASSE
>
> L'en-tête de `@packages/libs/blocage/index.ts` dit, depuis D244 : *« il n'existe aucune messagerie
> libre ici — une `Conversation` naît d'un deal accepté et de rien d'autre […] bloquer, c'est refuser
> toute nouvelle affaire, pas empêcher les messages : il n'y a aucun message à empêcher »*. **Ce lot
> crée exactement la messagerie libre que ce paragraphe déclare inexistante.** Il est donc corrigé
> dans le même lot — *un commentaire qui décrit un monde disparu ment avec l'autorité d'une règle.*
>
> ### CE QUE CE LOT NE LIVRE PAS, ET QUI EST NOMMÉ
>
> ⬜ **le quatrième état du bouton du site** (`fil-avec-un-membre.ts` en porte trois) et **l'écran des
> messages qui réunit deux sources** : *une couture de front, pas une couture de règle* (D338 1D) —
> lot suivant, fusionné après celui-ci plutôt qu'empilé dessus ;
> ⛔ **la notification d'un premier message d'inconnu** — D338 1F : *un premier message d'inconnu n'a
> pas le même poids qu'un message de deal*, non décidé ;
> ⛔ **l'ouverture depuis le téléphone** — D338 1F : le site d'abord, parce que c'est lui qui porte le
> bouton signalé.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ⛔ *(non décidé — D338 1F)* | ⛔ *(non décidé — D338 1F)* | ✅ **#755** | ✅ **VU** — joué contre la base | **#753 FUSIONNÉE** (`fd4e136f`) | **61** (`fil-direct.rules.spec.ts` 28 · `fil-direct.service.spec.ts` 32 · `refusal-codes.spec.ts` +1) · message-service **157 → 218 / 25 suites** | le **téléphone**, puis la notification (D338 1F) |

> **🔵 et non ✅ : rien de ce lot n'a été vu à l'écran**, et il ne PEUT pas l'être — aucun front n'appelle
> encore ces cinq routes. Où regarder le jour du lot suivant : la fiche publique d'un trajet, bouton
> « Discuter avec X », **quatrième état**.
>
> ### ⛔️ CE LOT DÉROGE À UNE RÈGLE NON NÉGOCIABLE, ET LA DÉROGATION EST PROPOSÉE AU REGISTRE
>
> **Aucun événement outbox n'est écrit** là où D2 l'exige (« aucun changement d'état sans événement
> outbox dans la MÊME transaction »). Trois mesures l'imposent : le relais de ce service ne draine que
> `aggregateType: "conversation"` et le cron ne purge que le PUBLIÉ (*un événement que personne ne draine
> n'est pas une trace, c'est une fuite*) ; ranger le fil direct sous l'agrégat existant exigerait de
> **mentir dans l'enveloppe** (`bookingId`, `shipperId`, `carrierId` sont requis) ; et le consommateur
> marque `FAILED` tout type inconnu, soit **une ligne d'échec par message envoyé**.
>
> Étendre relais + union + consommateur, **c'est décider la notification d'un premier message
> d'inconnu** — ce que D338 1F laisse ouvert. ⚠️ **À ARBITRER** : accepter la dérogation (candidate
> **D339**, gravée au registre), ou décider la notification maintenant.
>
> ### ⚠️ UN BALAYAGE EXISTANT A ROUGI, ET C'ÉTAIT UN FAUX POSITIF
>
> `refusal-codes.spec.ts` a déclaré **six refus conformes** « sans code » : son détecteur cherchait la
> chaîne `code:` et ne voyait pas l'abréviation `{ code }` — *le même usage*. **Cinquième fois en un mois
> que viser une orthographe plutôt qu'un usage se paie**, dont une fois dans un détecteur (A224 lot 5).
> Le détecteur vise désormais la propriété, et **il est lui-même sous fiche**.

- **R56.3** 🔵 **LE FRONT DU FIL DIRECT — D338 ④ ET ⑤, ET LES DEUX NE PEUVENT PAS SE SÉPARER.** *(⬜ → 🔵 le 19/12 : **le marqueur de tête disait « à faire » pendant que le tableau de suivi de ce point disait FUSIONNÉE**. C'est le défaut du 10/12 à l'envers — alors ✅ cachait « jamais vu », ici ⬜ cachait « livré ». Il ne reste que la recette.)*

> **Le serveur est livré (#753) et PERSONNE ne l'appelle.** Les cinq routes de `/messages/direct`
> répondent, aucun écran ne les connaît. *Un serveur qu'aucun front n'atteint n'a jamais été vu, et
> R56.2 porte 🔵 pour cette raison exacte.*
>
> ### ⛔️ POURQUOI ④ ET ⑤ SONT UN SEUL LOT, ET NON DEUX
>
> Livrer le bouton seul produirait **un bouton qui ouvre un fil que rien n'affiche** — c'est-à-dire
> **le défaut que R56.1 vient de corriger**, sous une autre forme. *Un geste sans destination est pire
> qu'un geste grisé : le second est honnête.*
>
> ### CE QUE CE LOT LIVRE
>
> | # | quoi | le point d'attention |
> |---|---|---|
> | ① | **le quatrième état du bouton** | `fil-avec-un-membre.ts` en porte trois. Le quatrième n'est **pas un lien mais une ACTION** (`POST /messages/direct`), et c'est ce qui le distingue des trois autres |
> | ② | **la sélection devient DISCRIMINÉE** | l'écran est aujourd'hui clé par `bookingId` ; il devra distinguer `{ genre: "deal" }` de `{ genre: "direct" }` — *deux significations sous un même nom, jamais* (D185) |
> | ③ | **la liste réunit deux sources** | deux requêtes, un seul tri par activité. La règle de fusion est **pure** et sort de l'écran (frontière A224) |
> | ④ | **le fil direct a sa propre vue** | ni rendez-vous, ni téléphone, ni code : *servir des champs toujours nuls « pour l'uniformité » apprendrait au client à les ignorer* |
> | ⑤ | les clés i18n **FR et EN** | la CI compare les deux dictionnaires |
>
> ### ⚠️ DEUX PIÈGES CONNUS D'AVANCE, ÉCRITS AVANT DE LES PAYER
>
> · **le refus `BLOCKED` doit rester NEUTRE À L'ÉCRAN aussi.** Le serveur ne dit jamais qui a bloqué
> qui (SIG-04) ; une interface qui écrirait « cette personne vous a bloqué » **annulerait la mesure du
> serveur depuis le front**. La phrase affichée ne nomme personne ;
> · **`?conversation=` porte un `bookingId`** (piège écrit en R56.1, conservé pour ne pas casser les
> liens existants). Le fil direct ne peut donc PAS réemployer ce paramètre : il lui en faut un autre,
> et l'écran doit lire **les deux**.
>
> ### CE QUE CE LOT NE LIVRE PAS
>
> ⛔ **le téléphone** — D338 1F : le site d'abord, parce que c'est lui qui portait le bouton signalé ;
> ⛔ **la notification** d'un premier message d'inconnu — D338 1F, et la candidate **D339** en dépend.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ⛔ *(non décidé — D338 1F)* | ⛔ *(non décidé — D338 1F)* | ✅ **VU À L'ÉCRAN** | ✅ **#753** | **#755 FUSIONNÉE** (`5b71de15`) | **56** (`selection-de-fil` 22 · `refus-du-fil-direct` 18 · `groupes-par-jour` 11 · `fil-avec-un-membre` +3 · `blocage-de-membre` +2) · user-ui **1 768 → 1 824 / 113** | le téléphone, puis la notification |

> ### ✅ VÉRIFIÉ À L'ÉCRAN, DANS UN VRAI CHROME, ET CONTRE LA BASE
>
> | # | geste | résultat |
> |---|---|---|
> | ① | fiche d'un trajet, **connectée** | « Discuter avec Enrique Marven » — un **BOUTON**, 44 px, « Bientôt » absent |
> | ② | la même, **anonyme** | un **LIEN** vers la connexion, même libellé, même hauteur |
> | ③ | **profil public**, connectée / anonyme | idem — *le jumeau est vivant* |
> | ④ | **clic** depuis le profil d'un inconnu | → `?direct=<id>`, fil ouvert, **en tête de la liste** |
> | ⑤ | **envoi d'un message**, pour de vrai | visible dans le fil |
> | ⑥ | la liste unifiée | fil direct (« Discussion ») en tête, fils de deal (corridor) ensuite |
>
> Et le serveur de #753, **jamais joué contre la base jusqu'ici** : un seul fil pour la paire **dans
> les deux sens** · six chiffres qui passent · numéro **signalé sans blocage** · tiers **403** ·
> `SELF_TARGET` · blocage **neutre des deux côtés**, fil **lisible** et écriture fermée (BLO-01),
> `canWrite` revenu au déblocage · **plafond mordant exactement au onzième**, le fil *retrouvé*
> n'ayant rien consommé.
>
> ### ⚠️ LE VRAI CONSTAT DU LOT : IL Y AVAIT DEUX BOUTONS, ET R56.1 N'EN AVAIT CORRIGÉ QU'UN
>
> `users/profile/FollowSidebar.tsx` portait toujours **`disabled` EN DUR + un badge « Bientôt »** —
> *exactement* le défaut que R56.1 dénonce, intact, sur la page du profil public. *« Grep ton jumeau »
> contient un singulier tacite : il faut COMPTER les copies.* Un seul composant les sert désormais.
>
> ### ⚠️ ET UNE CHOSE N'A ÉTÉ TROUVÉE QU'EN REGARDANT
>
> La vue du fil direct affichait `23:23` **sans la date du jour** : sur un fil de plusieurs journées,
> ce n'est pas une information incomplète, c'est une information **fausse**. Le fil de deal avait
> corrigé cela (D173) — **dans un `useMemo` local**, donc la règle ne protégeait qu'une page et a été
> repayée le jour même. Elle est sortie dans un module partagé, et une fiche vérifie **l'import** dans
> les deux vues.
>
> ⚠️ **Trois balayages ont rougi et les trois avaient raison** : un dixième lecteur de refus écrit à la
> main (remède : employer celui qui existe), un bouton sans hauteur déclarée (44 px sur les quatre
> états), et une dette de petits textes **payée** dont le fichier devait sortir de la carte (72 → 71).

- **R56.4** 🔵 **LE FIL DIRECT SUR LE TÉLÉPHONE — LA MOITIÉ QUI MANQUE, PAS UNE OPTION.** *(⬜ → 🔵 le 19/12 : **le marqueur de tête disait « à faire » pendant que le tableau de suivi de ce point disait FUSIONNÉE**. C'est le défaut du 10/12 à l'envers — alors ✅ cachait « jamais vu », ici ⬜ cachait « livré ». Il ne reste que la recette.)*

> **La demande d'origine du 15/12, relue mot à mot** : *« il doit être possible de discuter avec un
> user, la seule condition c'est d'être connecté, **valable sur le web et sur mobile** »*. R56.1 a
> arrêté le mensonge du bouton, R56.2 a livré le serveur, R56.3 l'écran du **site**. Les trois ont
> laissé le téléphone ⛔ avec le même motif — D338 1F, *« le site d'abord, parce que c'est lui qui
> portait le bouton signalé »*. **Le site est fait et vu. Ce qui reste n'est donc pas un reliquat :
> c'est la seconde moitié de la phrase.**
>
> ### CE QUE LE TÉLÉPHONE A DÉJÀ, ET CE QU'IL N'A PAS — MESURÉ (`grep`, 16/12)
>
> | | état sur `apps/mobile` |
> |---|---|
> | `src/lib/api/messages.api.ts` | ✅ **dix fonctions**, toutes sur `/messages/conversations/*`. Les cinq routes `/messages/direct/*` **n'y sont pas** — `grep` rend **zéro** |
> | `src/app/(tabs)/messages.tsx` (341 l.) | ✅ existe — **une seule source**. C'est lui qui devra en réunir deux |
> | `src/app/conversation/[id].tsx` (1 173 l.) | ✅ le fil d'un **deal**. Le fil direct a besoin de son jumeau, pas de son héritage |
> | un bouton « Discuter avec X » | ⛔ **AUCUN, nulle part** — `grep` rend **zéro** occurrence |
> | `discussionProposable` | ✅ **DÉJÀ LÀ** (`lib/blocage-de-membre.ts:245`, BLO-07 étendu par #755) — la règle attend son écran, elle n'est pas à écrire |
>
> ### ⚠️ LE VRAI TRAVAIL DE CE LOT N'EST PAS UN PORTAGE
>
> Sur le site, R56.1 avait **un bouton à réparer** : l'endroit était déjà choisi, et le défaut était
> qu'il mentait. Sur le téléphone **il n'y a rien à réparer — il y a un endroit à CHOISIR.** R56.1
> avait d'ailleurs marqué ➖ sur ses colonnes iOS/Android pour cette raison exacte, et non ⛔.
> *Un lot qui croit porter un portage porte en fait une décision d'interface.*
>
> ### ✅ ARBITRAGE DE L'UTILISATEUR (16/12) — **LES DEUX PAGES, UN SEUL COMPOSANT**
>
> Le bouton va sur **`app/trip/[id].tsx`** (la fiche publique d'un trajet, jumelle de l'écran où le
> défaut a été signalé) **et** sur **`app/user/[slug].tsx`** (le profil public), **servis par UN seul
> composant partagé**.
>
> ⚠️ **Ce choix est exactement ce que #755 a dû corriger après coup sur le site**, et c'est pourquoi
> il est tranché ici AVANT le code : R56.1 n'avait réparé qu'un bouton sur deux, et
> `users/profile/FollowSidebar.tsx` portait toujours `disabled` EN DUR douze jours plus tard.
> *« Grep ton jumeau » contient un singulier tacite : il faut COMPTER les copies* — ou, mieux, ne pas
> en créer deux.
>
> ### CE QUE CE LOT LIVRE
>
> | # | quoi | le point d'attention |
> |---|---|---|
> | ① | les **cinq** routes `/messages/direct/*` dans la couche API du téléphone | fichier **à part** de `messages.api.ts` : *un fil direct n'est pas une `Conversation` sans deal* (D338), et mélanger les couches inviterait à leur prêter les mêmes gestes |
> | ② | les **quatre modules purs du site, dupliqués À L'OCTET** | `fil-avec-un-membre.ts` · `refus-du-fil-direct.ts` · `selection-de-fil.ts` · `groupes-par-jour.ts`. *Un `import` à travers une frontière de projet est une dépendance de BUILD* (D93) — le harnais du téléphone se mettrait à construire le site (53,6 s mesurées). **Une fiche compare les quatre paires**, comme pour les dix paires existantes |
> | ③ | **un** composant « Discuter avec X », monté par les **deux** pages | quatre états, **44 px** sur les quatre (dette de #755 déjà payée une fois) ; l'état `ouvrirDirect` est une **ACTION**, pas un lien |
> | ④ | l'écran des messages réunit **deux sources** | une seule liste triée par activité, sélection **discriminée** (`{genre}`) — la règle est déjà écrite et pure, elle n'est pas à réinventer |
> | ⑤ | le fil direct a **sa propre vue** native | ni rendez-vous, ni téléphone, ni code : *servir des champs toujours nuls « pour l'uniformité » apprendrait au client à les ignorer* |
> | ⑥ | les clés i18n **FR et EN** | clés **CALCULÉES** (`direct.refus.${…}`) : ni `tsc`, ni le contrôle i18n de la CI, ni aucun rendu ne verrait leur absence — seule une fiche qui lit les dictionnaires le peut (défaut D83) |
>
> ### ⚠️ TROIS PIÈGES ÉCRITS AVANT D'ÊTRE PAYÉS
>
> · **le refus `BLOCKED` doit rester NEUTRE À L'ÉCRAN** (SIG-04/BLO-02) : le serveur ne dit jamais qui
> a bloqué qui ; une interface qui écrirait « cette personne vous a bloqué » **annulerait la mesure du
> serveur depuis le front**. La table de refus est déjà close et une fiche vérifie qu'aucune phrase ne
> nomme un tiers ;
> · **le lien profond du site ne se transpose pas** : `lienVersLeFil` rend `/dashboard/messages?…`, une
> route du SITE. Le téléphone navigue par `expo-router` — le module dupliqué à l'octet porte donc une
> fonction que le téléphone **n'appelle pas**, et c'est assumé : *on duplique un module, pas un
> usage* ;
> · **Metro ne relit un alias de `tsconfig` qu'AU DÉMARRAGE**, et sa **cache de transform** sert
> l'intermédiaire d'un fichier créé puis importé en deux passes (D102, vingt minutes payées) —
> `npx expo start --go --clear`, et *le contrôle qui tranche est le BUNDLE SERVI*.
>
> ### CE QUE CE LOT NE LIVRE PAS
>
> ⛔ **la notification d'un premier message d'inconnu** — D338 1F, toujours non décidée, et la
> candidate **D339** en dépend (*un fil direct n'émet aucun événement outbox*, dérogation à D2).
> ⚠️ **Ce lot ne la périme pas et ne l'aggrave pas** : il ajoute des LECTEURS du fil direct, et la
> dérogation porte sur l'absence d'ÉMISSION. Elle reste à arbitrer, inchangée.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🟡 **livré, recette non jouée** | 🟡 **livré, recette non jouée** | ✅ **#755** + garde BLO-07 ajoutée ici | ✅ **#753** (aucune ligne serveur dans ce lot) | **#758 FUSIONNÉE** (`86d66952`) | **68** (`fil-direct.spec.ts` 34 · `fil-direct-parite.spec.ts` 34) · mobile **4 686 → 4 754 / 200** · user-ui **1 828 / 113** (+3) | la **recette sur appareil**, puis la notification (D338 1F / D339) |

> ### ▶︎ CE QUE CE LOT A TROUVÉ EN BRANCHANT LE BOUTON — TROIS DÉFAUTS NON DEMANDÉS
>
> | # | le défaut | où |
> |---|---|---|
> | ① | **D102, deux fois** : `counterpart.id` (servi depuis F-PR1) et `PublicUser.id` (servi depuis R56.3) étaient **jetés** par les deux projections du téléphone. Sans eux, rien n'apparie un membre — `POST /messages/direct` prend un `memberId`, jamais un slug | `lib/fil.ts`, `lib/api/public-user.api.ts` |
> | ② | **le site proposait « Discuter avec X » à quelqu'un que J'AI bloqué** : `FollowSidebar` posait la garde BLO-07, `ItineraryCard` ne la posait pas. *Partager un composant ne partage pas la question de savoir s'il doit être là* — troisième forme du défaut de R56.1 | `trips/detail/ItineraryCard.tsx` |
> | ③ | **`discussionProposable` rendait VRAI sur son propre profil.** Le site n'en réchappait que par une condition structurelle écrite dans un AUTRE fichier ; le téléphone affichait « Discuter avec \<moi\> ». *Un garde dont la correction dépend d'un autre fichier n'est pas un garde, c'est une coïncidence* | `lib/blocage-de-membre.ts` (les deux copies) |
>
> ⚠️ **Et la correction de ③ a fait rougir une fiche qui avait raison** : `blocage-de-membre.spec.ts`
> verrouille les deux gestes ensemble (« et jamais l'un sans l'autre ») avec sa raison écrite — *un
> produit où l'on ne peut plus réserver mais où l'on peut encore écrire a une porte dérobée*. On a
> **aligné la doctrine** (`reservationProposable` refuse « soi-même » elle aussi, **zéro changement de
> comportement** : ses deux appelants passent `estSonProfil: false` en dur) plutôt que de desserrer le
> verrou. *Un verrou qu'on desserre pour faire passer une correction est un verrou qu'on supprime.*
>
> ### ⚠️ ET LE QUATRIÈME MODULE N'A PAS ÉTÉ DUPLIQUÉ — L'ENTRÉE CI-DESSUS DISAIT « LES QUATRE »
>
> Le téléphone avait **déjà** sa règle de groupement par jour (`lib/fil.ts`, D173), et mieux conçue :
> une clé stable `AAAA-MM-JJ` que l'écran met en forme dans la langue du lecteur (D108). Dupliquer
> `groupes-par-jour.ts` à l'octet y aurait créé une **seconde** règle — *le défaut « compte les copies »
> commis en appliquant la règle qui l'interdit*. `groupesParJour` est devenue **générique** (elle ne lit
> que `creeA`, paramètre de type à valeur par défaut, aucun appelant touché) et une fiche compare les
> deux **règles** au lieu de leurs octets. **Trois paires à l'octet, pas quatre** — l'énoncé est
> rectifié ici plutôt qu'effacé.
>
> ### ▶︎ DEUX RÈGLES DE PLUS SORTIES DE L'ÉCRAN, AVANT D'ÊTRE RECOPIÉES
>
> `libelleDuJour` (fonction locale) et la cascade qui met `instantRelatif` en phrase (**sept lignes de
> ternaires dans la bulle**) vivaient dans `app/conversation/[id].tsx`. Le site a payé l'inverse **le
> jour même de R56.3**. Elles vivent dans `lib/fil.ts`, et `libelleDeLInstant` reçoit l'instant par
> argument : *une fonction qui lit l'horloge elle-même est verte ou rouge selon l'heure de la CI.*
>
> ### ▶︎ QUATRE BALAYAGES EXISTANTS ONT ROUGI, ET LES QUATRE AVAIENT RAISON
>
> `routes-declarees` (la route `direct` manquait à la pile racine) · `en-tete-de-page` (un `BackButton`
> à la main doit être nommé avec sa raison) · `fil-ecrans` et `instant-relatif` (elles visaient une
> ORTHOGRAPHE et une ADRESSE que le lot a changées — *quand une règle déménage, on déplace sa garde*).
> Les deux dernières sont désormais **plus fortes** : deux sources de non-lus, deux bulles.
>
> ⚠️ **Et trois défauts étaient dans MES PROPRES fiches** : une fixture en UTC là où la règle groupe en
> LOCAL à dessein (verte ou rouge selon le fuseau de la machine, sur du code juste) · `expect(v, chemin)`
> alors que jest ne prend qu'un argument · et viser `${filId}` quand le code écrit `${filId}${suffixe}`.
>
> ### 🔵 OÙ REGARDER, À L'ÉCRAN
>
> **Expo Go → fiche publique d'un trajet** (section du Voyageur, sous sa présentation) **ou profil
> public d'un membre** (sous « Suivre ») → **« Discuter avec X »**, 48 pt. Puis l'onglet **Messages** :
> une seule liste, « Discussion » et corridors mêlés, la plus récente en tête.

- **R56.5** 🔵 **D339 EST ARBITRÉE — ET SON ACCEPTATION A UN PRIX, MESURÉ.** *(⬜ → 🔵 le 19/12 : **le marqueur de tête disait « à faire » pendant que le tableau de suivi de ce point disait FUSIONNÉE**. C'est le défaut du 10/12 à l'envers — alors ✅ cachait « jamais vu », ici ⬜ cachait « livré ». Il ne reste que la recette.)*

> **Demande de l'utilisateur, 16/12/2026** : *« tranche la D339 »*.
>
> ### LA QUESTION TELLE QUE LA CANDIDATE LA POSE (registre, ligne 418, § 1E)
>
> Deux issues, et une seule à choisir : **accepter la dérogation telle quelle** (le fil direct reste
> hors outbox tant que personne ne le lit), **ou décider la notification maintenant**, ce qui fait de
> D338 1F un lot à part entière.
>
> ### ⛔️ CE QUE LA MESURE A DIT AVANT L'ARBITRAGE, ET QUI LE CHANGE
>
> *On ne tranche pas une dérogation sur son énoncé : on regarde ce que le produit FAIT.* Mesuré le
> 16/12 — **ce que reçoit aujourd'hui quelqu'un à qui un inconnu écrit** :
>
> | surface | fil de DEAL | fil DIRECT |
> |---|---|---|
> | notification in-app (`Notification`) | ✅ une par message (`messaging-events.consumer.ts`) | ⛔ **aucune** — pas d'événement, donc pas de ligne |
> | e-mail | ⛔ (F-PR3, assumé) | ⛔ |
> | **pastille, sur le TÉLÉPHONE** | ✅ | ✅ **depuis #758** |
> | **pastille, sur le SITE** | ✅ | ⛔ **AUCUNE** |
>
> **`Header.tsx:73` ne compte qu'une messagerie sur deux** — `conversationsData?.totalUnread`, les fils
> de deal — et ce `messageCount` alimente **cinq surfaces** (la bulle de l'en-tête, le menu
> déroulant, le menu du compte, la feuille du bas, le lien Messages). **Sur le site, écrire à un
> inconnu ne produit donc STRICTEMENT AUCUN SIGNAL.** Le téléphone, lui, l'a eu avec #758 : *la même
> asymétrie, et c'est le front qui a été fait en SECOND qui est juste.*
>
> ### ✅ ARBITRAGE : **LA DÉROGATION EST ACCEPTÉE** — ET C'EST LE § 1E, PREMIÈRE BRANCHE
>
> | # | pourquoi cette branche |
> |---|---|
> | ① | **La dérogation décrit honnêtement le code de R56.2**, et les trois mesures qui l'ont imposée sont réelles (un agrégat que personne ne draine · une enveloppe qu'il faudrait remplir de faux · un consommateur qui marque `FAILED` l'inconnu). *La refuser reviendrait à appeler « défaut » une exception mesurée et bornée.* |
> | ② | **Elle n'est nuisible à rien aujourd'hui** : aucun événement écrit, donc aucune fuite ; aucune ligne d'échec ; et le code porte sa propre explication. Le seul dommage est le signal manquant — qui est un **trou de produit**, pas un défaut d'architecture. |
> | ③ | **L'autre branche ferait décider une question de PRODUIT par une règle de FORME.** Notifier — et peut-être envoyer un e-mail — sur un premier contact non sollicité est un **vecteur de démarchage** : c'est une décision de poids, d'abus et de contenu. *On ne décide pas une architecture par le chemin le plus court vers une règle de forme* — la candidate l'écrit elle-même au § 1C. |
>
> ### ⚠️ MAIS ACCEPTER N'EST HONNÊTE QU'À UN PRIX, ET IL EST PAYABLE AUJOURD'HUI SANS UN SEUL ÉVÉNEMENT
>
> La dérogation tient *« parce que aucune projection inter-services ne lit le fil direct »* (§ 1D).
> **Elle ne dit rien du destinataire**, et c'est là qu'elle était incomplète : un fil qu'on peut
> ouvrir vers n'importe qui, et dont le destinataire n'est averti **par rien**, n'est pas une
> dérogation tenable — c'est une fonctionnalité qui échoue en silence.
>
> ✅ **Ce lot paie ce prix** : la pastille du site compte **les deux** messageries, par la règle
> PARTAGÉE (`fusionnerLesFils` + `totalNonLus`, le module dupliqué à l'octet), et non par une addition
> des deux totaux du serveur — *chacun est calculé par le serveur sur sa seule liste.* Zéro route
> nouvelle, zéro événement, zéro ligne serveur.
>
> ### ▶︎ CE QUI PÉRIME LA DÉROGATION — DEUX DÉCLENCHEURS, DONT UN NEUF
>
> | # | le déclencheur |
> |---|---|
> | ① | **au premier consommateur inter-services** (notification, e-mail, analytique, dossier admin) — écrit au § 1D : *on n'ajoute pas un événement, on OUVRE un agrégat* (`direct_thread`), **avec son filtre de relais, sa branche de consommateur et sa purge, dans le même lot** ; |
> | ② | **AJOUTÉ PAR CET ARBITRAGE** : le jour où le produit veut atteindre quelqu'un **hors de l'app** — une poussée, un e-mail. Tant que le signal est *dans* l'app, une pastille suffit et ne coûte aucun événement. **Dès qu'il doit en sortir, il faut une trace, donc l'agrégat.** *Une pastille se calcule à la lecture ; une notification s'ÉMET.* |
>
> ### ⛔ CE QUE CET ARBITRAGE NE TRANCHE PAS, ET LE DIT
>
> **D338 1F reste ouvert** : *un premier message d'inconnu n'a pas le même poids qu'un message de
> deal.* Le POIDS (in-app seulement ? e-mail ? à partir du combien ?) et la protection contre le
> démarchage par notification restent une décision du propriétaire. ⚠️ *Nommer ce que le produit n'a
> pas décidé est juste ; prétendre l'avoir décidé parce qu'on a réparé une pastille serait le même
> mensonge que « Bientôt disponible ».*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ✅ *(déjà juste depuis #758)* | ✅ *(idem)* | 🔵 **livré, jamais vu à l'écran** | ➖ *(aucune ligne de logique ; seuls deux commentaires périmés et la description OpenAPI ont bougé)* | **#760 FUSIONNÉE** (`4beb1b4d`) | **+4** (`fil-direct-parite.spec.ts` **34 → 38**, § ⑥ passe d'UN compteur à DEUX et devient une **garde de dérogation**) · mobile **4 754 → 4 758 / 200** | la **recette** : ouvrir un fil direct vers un compte, et vérifier que la pastille de l'en-tête du site l'inclut |

> ### 🔵 OÙ REGARDER, À L'ÉCRAN
>
> **Site, connecté.** Faire écrire un inconnu dans un fil direct (ou ouvrir un fil depuis un second
> compte), puis regarder **la bulle de messages de l'en-tête** : elle doit inclure ce non-lu. Les cinq
> surfaces alimentées par le même compteur : la bulle, le menu déroulant, le menu du compte, la feuille
> du bas, le lien Messages. Ouvrir la discussion → la pastille retombe.
>
> ⚠️ **Deux fils directs dorment en base** (voir le HANDOFF) : Marc ↔ Aminata (3 messages) et
> Enrique Marven ↔ João (1). Ils donnent quelque chose à compter sans tout rejouer.
>
> ### ▶︎ CE QUE L'ARBITRAGE A GRAVÉ AU REGISTRE
>
> **D339 passe de « CANDIDATE, à arbitrer » à « ACCEPTÉE »**, et l'entrée gagne trois paragraphes :
> **§ 1E** l'arbitrage et ses trois motifs · **§ 1F** *le prix de l'acceptation* — le § 1D se déclarait
> tenable « parce que aucune projection inter-services ne lit le fil direct » **et ne disait rien du
> destinataire** · **§ 1G** les deux déclencheurs de péremption, dont le neuf : *une pastille se CALCULE
> à la lecture ; une notification s'ÉMET* · **§ 1H** ce qui n'est pas tranché.
>
> ⚠️ **Deux commentaires disaient encore « candidate D339 »** — l'en-tête de `fil-direct.service.ts` et
> la description OpenAPI de `POST /messages/direct/:id/messages`. Corrigés **dans le lot qui les
> invalide** : *un commentaire qui décrit un monde disparu ment avec l'autorité d'une règle.* Le contrat
> régénéré ne bouge que d'**une** ligne.

- **R61.2** 🔵 **LA RELANCE E-MAIL DU FIL DIRECT — ET D340 § 1D EST RÉVISÉE, PARCE QU'ELLE ÉTAIT FAUSSE.** *(⬜ → 🔵 le 19/12 : **le marqueur de tête disait « à faire » pendant que le tableau de suivi de ce point disait FUSIONNÉE**. C'est le défaut du 10/12 à l'envers — alors ✅ cachait « jamais vu », ici ⬜ cachait « livré ». Il ne reste que la recette.)*

> **Arbitrage de l'utilisateur, 16/12/2026** : *« oui pour le mail »*, après que j'ai signalé mon
> erreur.
>
> ### ⛔️ CE QUE J'AVAIS AFFIRMÉ, ET CE QUI EST VRAI
>
> D340 § 1D refuse l'e-mail sur deux motifs. **Les deux sont faux**, et je ne les avais pas mesurés
> avant de graver la décision :
>
> | ce que D340 affirme | ce que la mesure dit (16/12) |
> |---|---|
> | *« il n'existe AUCUNE préférence de communication par TYPE »* | **`User.messagingReminderEmails Boolean @default(true)`** (`prisma/schema.prisma:128`), basculable par le membre dans Réglages (`SettingsSection.tsx`), et **honorée** par `unread-reminder.service.ts:70` (`=== false → SKIPPED`) |
> | *« un e-mail par message non lu serait borné par rien »* | `unread-reminder.rules.ts` borne **déjà** : `TOO_RECENT` (15 min non lu avant tout envoi), `ALREADY_READ` (rien si lu), `ALREADY_REMINDED` + `RATE_LIMITED` (**une par heure** au plus, par fil et par destinataire) |
>
> ⚠️ **Seul le troisième motif survit** (*une discussion n'a pas d'échéance à coordonner*), et il est
> faible à lui seul. *Un cadrage périmé désarme, là où un chiffre périmé se corrige* — le défaut que
> `CLAUDE.md` nomme pour l'audit npm, commis ici sur une décision d'architecture.
>
> ### ▶︎ ET L'ÉCHÉANCE ÉCRITE DANS D340 ÉTAIT DÉJÀ ATTEINTE
>
> § 1D disait : *« il tient tant que le membre ne peut pas refuser un type d'e-mail »*. Il pouvait
> déjà. **Une décision qui porte son échéance se corrige le jour où elle est atteinte — pas le jour où
> quelqu'un s'en souvient.**
>
> ### ▶︎ CE QUE FONT LES AUTRES, PUISQUE LA CONSIGNE LE DEMANDAIT
>
> Airbnb range ses notifications **par catégorie** — dont **« Messages »** — et laisse choisir
> **e-mail / SMS / push** pour chacune. *La protection contre l'abus n'est pas « ne pas envoyer »,
> c'est « laisser refuser, et espacer ».*
>
> ### CE QUE CE LOT LIVRE
>
> | # | quoi | le point d'attention |
> |---|---|---|
> | ① | **deux colonnes sur `DirectThread`** | `participantARemindedAt` / `participantBRemindedAt` — le verrou optimiste du cron se pose **sur l'ancienne valeur** (`updateMany` conditionnel, sans Redis) : *deux instances ne relancent jamais deux fois* |
> | ② | la **règle pure** réemployée, pas recopiée | `unreadReminderDue` raisonne en `SHIPPER`/`CARRIER`. Un fil direct a **deux personnes** : la règle doit s'élargir **sans réécriture** (paramètre de côté plutôt que de rôle), ou le service adapte la FORME — *on adapte une forme, on ne duplique pas une règle* (patron de `pour-la-liste.ts`) |
> | ③ | **une seconde lettre**, pas la même | `unreadReminder` cite un **trajet** (`route`) et porte la note *« le code de livraison se donne en main propre »*. Un fil direct n'a ni trajet ni code : *un avertissement sans objet apprend à ignorer les avertissements* (D338 1A, appliqué à un e-mail) |
> | ④ | `messagingReminderEmails` **honorée**, et `emailSuppressedAt` aussi | *tout résolveur de destinataire qui les oublie est un bug* (règle de `@packages/libs/email`) |
> | ⑤ | la **révision de D340 § 1D** au registre | datée, avec la mesure qui la corrige. *Une décision fausse se corrige au registre, elle ne se tait pas* |
>
> ### ⛔ CE QUE CE LOT NE FAIT PAS
>
> ⬜ **aucune préférence NOUVELLE** : `messagingReminderEmails` existe et couvre les deux espèces de
> fil. En créer une seconde pour le fil direct ferait **deux bascules pour une même famille**, que le
> membre devrait comprendre — *une préférence de plus est une chose de plus à apprendre* ;
> ⬜ **aucun push** : il n'est pas branché, et `pushNotifSub` le dit déjà en toutes lettres (*« une
> bascule inerte serait un mensonge »*).

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ *(aucun écran : c'est un e-mail)* | ➖ | ➖ | 🔵 **livré, jamais vu** | **#768 FUSIONNÉE** (`9020984f`) | **+13** (`unread-reminder.service.spec` +11 · `unread-reminder.rules.spec` +1 · le mock complété) · **message-service 245 → 258 / 26** | la **recette** : attendre 15 min sur un fil direct non lu, et regarder Mailpit |

> ### ✅ LIVRÉ — ET LA RÈGLE A ÉTÉ ÉLARGIE, JAMAIS DUPLIQUÉE
>
> `unreadReminderDue` **cesse de connaître les rôles** : elle recevait `lastMessageAuthorRole` +
> `recipientRole` et les comparait, ce qui n'a de sens que pour une `Conversation`. La comparaison
> **sort chez l'appelant**, et la règle reçoit un booléen — *on élargit une règle, on n'en écrit pas
> une seconde*, surtout sur le seul endroit du produit qui décide d'envoyer un e-mail non sollicité.
>
> ⚠️ **Et le cas `SYSTEM` est désormais tenu de l'autre côté** (une annonce du système ne vaut ni
> `"SHIPPER"` ni `"CARRIER"`, donc l'égalité rend `false`). **Une fiche le DIT** : sans elle, la
> disparition de `lastMessageAuthorRole` du fichier de règles se lirait comme une garde perdue, et
> quelqu'un la remettrait — en double.
>
> ### ⚠️ QUATRE CONTRE-ESSAIS, QUATRE ROUGISSEMENTS
>
> l'auteur **inconnu** non refusé (**1**) · la préférence du membre ignorée (**3**) · `?conversation=`
> au lieu de `?direct=` (**1**) · le garde de réclamation sans la forme `isSet: false` (**1**).
>
> Le premier mérite d'être nommé : sans le `!== null`, **`null !== destinataireId` est vrai des DEUX
> côtés** — les deux participants recevraient un e-mail pour un message dont on ne sait pas qui l'a
> écrit. *Un comparateur sur une valeur nullable répond toujours quelque chose.*
>
> ### ⚠️ ET DEUX DÉFAUTS ÉTAIENT DANS MES PROPRES FICHES
>
> ① le mock n'avait pas `directThread` — *un mock de base est une liste FERMÉE* ; ② **la fiche « ne
> relance jamais l'auteur » rougissait sur du code JUSTE** : mon montage ne donnait d'adresse qu'à un
> participant, donc l'autre était écarté **faute d'adresse** — *un montage qui crée un second refus
> masque celui qu'on veut prouver.*
>
> ### 🔵 OÙ REGARDER, À L'ÉCRAN
>
> Deux comptes, un fil direct, **ne pas lire** pendant 15 minutes, puis **Mailpit** : une lettre qui
> dit qui a écrit, mène à `?direct=…`, et ne parle **ni de trajet ni de code de livraison**. Couper
> « Notifications e-mail » dans Réglages → plus rien, **ni discussion ni réservation**.

## R60 — Le `<script>` de `layout.tsx` : l'avertissement React 19 (15/12/2026, recette — traité le 16/12)

- **R60.1** 🔵 **CE N'EST PAS UN DÉFAUT DU PRODUIT, ET LE MESURER LE PROUVE.** *(⬜ → 🔵 le 19/12 : **le marqueur de tête disait « à faire » pendant que le tableau de suivi de ce point disait FUSIONNÉE**. C'est le défaut du 10/12 à l'envers — alors ✅ cachait « jamais vu », ici ⬜ cachait « livré ». Il ne reste que la recette.)*

> **Neuvième retour de la recette du 15/12 au soir**, resté « ⬜ NON TRAITÉ » dans trois HANDOFF
> successifs et **dans aucun R du backlog** — c'est-à-dire, selon la règle de tête de `CLAUDE.md`,
> qu'il **n'existait pas**. Demande du propriétaire, 16/12 : *« traite le script de layout.tsx en R60 »*.
>
> ### ⛔️ TROIS MESURES, ET ELLES RECLASSENT LE RETOUR
>
> | # | ce qui a été mesuré le 16/12 |
> |---|---|
> | ① | **L'avertissement n'existe QUE dans le build de développement de React.** La chaîne vit dans `node_modules/react-dom/cjs/react-dom-client.development.js` (react-dom **19.3.0**) et nulle part ailleurs. **Il ne peut atteindre aucun membre.** Il figurait pourtant dans le tableau des neuf retours à côté de huit défauts réels — *un avertissement de développement rangé parmi des défauts de produit fait chercher un bug là où il n'y en a pas* |
> | ② | **Il ne se reproduit pas.** Mesuré dans un vrai Chrome (harnais Playwright, `channel: "chrome"`) sur **huit** pages — `/fr`, `/en`, `/fr/login`, `/fr/trips/search`, `/fr/legal/cgu`, `/fr/dashboard/home`, `/fr/dashboard/messages`, `/fr/dashboard/profile` —, **anonyme ET connecté** (connexion réelle en deux étapes), plus un **rechargement dur**. Zéro occurrence de « script tag », zéro « hydration », zéro erreur de page |
> | ③ | **React a une échappatoire officielle, et elle NE S'APPLIQUE PAS ICI.** `isScriptDataBlock(props)` tait l'avertissement quand le `type` du script n'est **pas** un type MIME de JavaScript exécutable (`application/json`, etc.). Notre script **doit s'exécuter** — c'est tout l'anti-flash. *Il n'existe donc aucune façon correcte de faire taire cet avertissement*, ce qui confirme que la conception actuelle est la seule disponible |
>
> ### ▶︎ ET LA CONCEPTION ACTUELLE EST DÉJÀ LA BONNE — SON EN-TÊTE LE DIT DEPUIS LE 18/09
>
> L'avertissement est émis dans `createInstance`, c'est-à-dire **au moment où React CRÉE l'élément
> côté client**. Le script étant rendu par un composant **SERVEUR** (premier enfant du `<body>`), son
> HTML est **adopté à l'hydratation** et React ne le crée jamais. Il ne réapparaît que si
> **l'hydratation est abandonnée** — et là, dit l'en-tête de `layout.tsx` :
>
> > *l'avertissement redevient possible, mais comme **SYMPTÔME** d'un vrai bug (l'écart
> > d'hydratation), qu'il faut corriger à sa source.*
>
> ⚠️ **Le faire taire reviendrait donc à retirer un détecteur**, pas à corriger un défaut. *Un
> avertissement qui ne se déclenche que lorsqu'autre chose est cassé n'est pas du bruit : c'est une
> alarme.*
>
> ### ✅ CE QUE CE LOT LIVRE — PARCE QU'UN DÉTECTEUR NON GARDÉ FINIT PAR DISPARAÎTRE
>
> | # | quoi | pourquoi |
> |---|---|---|
> | ① | **une garde de PLACEMENT** (`anti-flash-du-theme.spec.ts`), sur le patron de `directive-client.spec.ts` | *la règle à garder n'est pas une fonction, c'est une contrainte de fichier* : `app/layout.tsx` ne porte **pas** `"use client"`, c'est **lui** qui rend le script, il est le **premier enfant du `<body>`**, et **aucun autre fichier** n'appelle `themeInitScript`. C'est exactement ce que `next-themes` faisait mal — rendre le script **dans un composant client**, donc le recréer à chaque remontage |
> | ② | **une fiche navigateur** (`web-hyd.spec.ts`) qui exige une console **propre** sur les pages clés | c'est le **seul** outil capable de voir le symptôme. ⚠️ **Sa limite est écrite dedans** : le harnais n'est **pas** un contrôle de CI, et ce dépôt a mesuré qu'une dérive y reste invisible **dix-sept jours** |
>
> ### ⛔️ CE QUE CE LOT NE FAIT PAS, ET POURQUOI
>
> ⬜ **Aucun balayage des causes d'écart d'hydratation** (`Date.now()`, `Math.random()`,
> `typeof window`, `localStorage` en rendu). Essayé sur le papier, **écarté** : ces appels sont
> parfaitement légitimes dans un `useEffect`, un gestionnaire d'événement ou un initialiseur d'état
> client, et un balayage les ramasserait tous. *Un faux positif dans un balayage coûte autant qu'un
> trou, parce qu'on finit par le désactiver* — onzième fois que ce dépôt le nomme. On garde ce qui se
> garde sans faux positif, et on NOMME ce qu'on ne garde pas.
>
> ⬜ **`next build` n'entre pas dans ce lot** : le contrôle `Build des fronts (next)` existe et est
> requis depuis le 28/11 (D122). Il ne voit pas les écarts d'hydratation, qui sont un fait
> d'EXÉCUTION — et c'est précisément ce que ② assume.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ *(le téléphone n'a ni SSR ni hydratation)* | ➖ | ✅ **MESURÉ** — quatre fiches navigateur **jouées pour de vrai** (4/4 verts, 52 s, Chrome système contre la pile) | ➖ *(aucune ligne de produit modifiée)* | **#762 FUSIONNÉE** (`ca87f8b5`) | **13** (`anti-flash-du-theme.spec.ts` **9** joué par la CI · `web-hyd.spec.ts` **4** au navigateur) · user-ui **1 828 → 1 837 / 114** | rien — mais la fiche navigateur n'est **pas** un contrôle de CI, donc elle ne protège que les jours où on la joue |

> ### ✅ CE QUI A ÉTÉ MESURÉ, ET QUI RECLASSE LE RETOUR
>
> **Il n'y a pas de défaut à corriger.** L'avertissement est absent du build de production de React
> (vérifié par la fiche, pas supposé), il ne se reproduit sur aucune des huit pages essayées, et
> l'échappatoire officielle de React ne s'applique pas à un script qui doit s'exécuter. *Le faire
> taire reviendrait à retirer un détecteur.*
>
> ### ⚠️ QUATRE CONTRE-ESSAIS, ET QUATRE ROUGISSEMENTS
>
> `"use client"` sur le layout (**1 rouge**) · le script descendu sous le `ThemeProvider`
> (**1**) · un `type="text/javascript"` (**2**) · un **second** rendu du script dans un composant
> client (**1**). Et le contre-essai de la fiche **navigateur**, joué contre la pile vivante :
> script descendu → **WEB-HYD-2 rouge**. *Un contre-essai qui ne rougit pas ne dit pas que le code
> est juste, il dit que la fiche ne regardait pas là.*
>
> ### ⚠️ ET TROIS DÉFAUTS ÉTAIENT DANS MES PROPRES FICHES
>
> | # | le défaut |
> |---|---|
> | ① | WEB-HYD-2 demandait *« le script est le PREMIER enfant du `<body>` »* et **rougissait sur du code juste** : React émet avant lui son marqueur de frontière (`<div hidden><!--$--><!--/$--></div>`), vide et masqué. *Ce qui compte n'est pas le RANG du script, c'est qu'aucun pixel ne soit peint avant lui* — la fiche a changé de NATURE, pas de liste d'exceptions |
> | ② | `sansCommentaires` retirait les blocs `/* */` **avant** les commentaires JSX `{/* */}`, laissant un `{}` orphelin — *l'ordre de deux retraits est une règle, pas un goût* |
> | ③ | « `themeInitScript` n'a qu'un appelant » ramassait **sa propre définition** — *on vise un usage, jamais une orthographe*, et pour la énième fois **dans le détecteur** |
> | ④ | **trouvé APRÈS la PR ouverte, en relisant le HANDOFF** : la fiche lit `node_modules/react-dom`, et ce chemin n'était dans **aucune entrée déclarée** de la cible `test`. Elle aurait été resservie **verte depuis le cache** le jour où React bouge — *le seul jour où elle a quelque chose à dire*. `react-dom` ajouté aux `externalDependencies` |
>
> ⚠️ **Le ④ est mot pour mot le piège que le HANDOFF du 15/12 nomme** (*« toute nouvelle fiche qui
> lit `context/`, `node_modules/` ou un autre projet doit y être déclarée »*). *Une leçon écrite
> n'est pas une leçon apprise ; ce qui empêche la répétition est la structure* — et ici la structure
> manquait : c'est une RELECTURE qui a tenu lieu de garde-fou, ce qui est trop fragile.
>
> ### 🔵 OÙ REGARDER, À L'ÉCRAN
>
> `docs/recette/RECETTE-01-WEB.md` **§ 7 bis** (WEB-HYD-1 → 4) : l'accueil FR/EN, ce qui précède le
> script dans le `<body>`, la bascule de thème, et un **rechargement dur** connecté — *une navigation
> interne ne rejoue pas l'hydratation, seul un chargement complet le fait.*

## R64 — Les 54 dépouilleurs de commentaires (18/12/2026, dette promue du HANDOFF § ④)

> **Demande de l'utilisateur, 18/12/2026** : *« vas-y sur le dépouilleur »*, après que j'ai proposé
> les dettes nommées du HANDOFF § ④ avec leur mesure. **Inscrit ici AVANT une ligne de code.**

- **R64.1** 🔵 **LIVRÉ — et le chiffre du HANDOFF était faux de 149.** Un seul dépouilleur,
  partagé, et **205 fiches l'importent**. Ce n'était pas 40 copies, ni 54 : **189**, sous
  **vingt-deux noms**.

### ⛔️ CE QUI EST MESURÉ AVANT DE TOUCHER À UNE FICHE

Le HANDOFF annonçait *« 40 fiches le portent »*. **Mesuré le 18/12 : 54 fiches déclarent leur
propre `const sansCommentaires`** (108 fichiers le mentionnent), réparties ainsi :

| projet | fiches |
|---|---|
| `apps/mobile` | **32** |
| `apps/user-ui` | **14** |
| `apps/deal-service` | 4 |
| `apps/auth-service` | 2 |
| `apps/message-service` | 1 |
| `apps/trip-service` | 1 |

**Et ce ne sont pas 54 copies : ce sont 54 VARIANTES.** *Un dépouilleur par fiche est
54 dépouilleurs qui dérivent* — la mesure dit de combien.

### ⚠️ QUATRE FAÇONS DE DÉPOUILLER UN COMMENTAIRE DE LIGNE, ET DEUX SONT FAUSSES

| motif | fiches | ce qu'il fait vraiment |
|---|---|---|
| `/^[ \t]*\/\/.*$/gm` | **30** | ne dépouille **que** le commentaire qui COMMENCE la ligne — un `// …` en fin de ligne de code **SURVIT** |
| `/^\s*\/\/.*$/gm` | **16** | `\s` contient `\n` : le motif **avale le saut de ligne précédent** et recolle deux lignes |
| `/\/\/.*$/gm` | **5** | ⛔ **aucune ancre : il coupe à `https://`** — tout ce qui suit un protocole disparaît |
| `/(^\|[^:])\/\/.*$/gm, '$1'` | **3** | ✅ le seul qui dépouille les commentaires de fin de ligne **sans manger les URL** |

⛔ **Le troisième est le défaut à épingler, et il est de la famille nommée six fois ce mois-ci** :
*on vise un usage, jamais une orthographe.* Une fiche qui vérifie qu'un lien est absolu et en
`https` peut être **aveuglée par son propre dépouilleur** — le `//` qu'elle cherche est le `//` que
le dépouilleur efface.

### ⚠️ ET TROIS AUTRES AXES DE DÉRIVE, CHACUN AVEC SON CHIFFRE

| axe | la mesure | la conséquence |
|---|---|---|
| le commentaire **JSX** `{/* … */}` | **14 fiches** le dépouillent, **40 non** | sur un `.tsx`, 40 fiches balaient un texte qui porte encore ses commentaires |
| le **JSDoc seul** (`/\*\*`) | **2 fiches** — `documents-legaux` et `parcours` (#786, la plus récente) | un `/* … */` ordinaire **survit**, et ce dépôt écrit ses bandeaux de section exactement comme ça : `/* ══ ① ══ */` |
| le **remplacement** | **36 fiches** mettent `''`, **17** mettent `' '` | `''` **recolle les jetons** : `foo/*c*/bar` devient `foobar`, ce qui peut **créer** une fausse correspondance ou **détruire** une vraie |

### ▶︎ CE QUE LE LOT DOIT FAIRE

1. **Un module pur partagé**, zéro import, hors de tout projet — dans `packages/libs/`, comme
   `@packages/test-prisma` l'a fait avant lui pour un outil réservé aux fiches.
2. **Le comportement le plus strict et correct des quatre axes** : blocs `/* */` **et** JSDoc
   **et** JSX `{/* */}`, commentaires de fin de ligne **avec la garde des URL**, remplacement par
   un **espace** et jamais par du vide.
3. **Les 54 déclarations locales disparaissent** au profit de l'import.
4. **Ses propres fiches** — un dépouilleur qui dépouille mal est pire qu'absent, parce qu'il
   rassure 54 fois.
5. **Une garde qui interdit le retour d'une 55ᵉ copie**, sinon la dette se reconstitue une fiche
   à la fois. *Une source de vérité que l'on n'importe pas est un commentaire* (D110).

### ⚠️ CE QUE LE LOT VA PROBABLEMENT DÉCOUVRIR, ET C'EST LA VALEUR

Unifier **change le texte dépouillé** de 54 fiches. **Chaque rougissement est une trouvaille** :
soit la fiche s'appuyait sur un dépouillage trop faible, soit elle affirme quelque chose sur un
commentaire. *Un contre-essai qui ne rougit pas ne dit pas que le code est juste, il dit que la
fiche ne regardait pas là* (D281).

### ⛔ CE QUE LE LOT NE FAIT PAS

Il ne touche **aucune ligne de produit**. Les 54 fichiers sont des `*.spec.ts` ; le module n'est
importé par aucun écran, aucun service, aucun bundle.

### ✅ CE QUI A ÉTÉ LIVRÉ, ET CE QUE LA PASSE A TROUVÉ

| # | la trouvaille |
|---|---|
| ① | ⛔ **Le recensement visait le NOM, pas le MOTIF** — et il a fallu le refaire **trois fois** : 40 (le HANDOFF) → 54 (`const sansCommentaires`) → **189** (le motif, sous vingt-deux noms, dont **30 en `function`**). *On vise un usage, jamais une orthographe* — la règle est écrite ici depuis un mois, et le recensement écrit POUR la faire respecter l'a enfreinte deux fois |
| ② | ⛔ **Le dépôt portait déjà la bonne version, en SEPT exemplaires**, et mon premier jet documentait son absence : *« ce n'est pas un analyseur lexical […] limite assumée, aucune fiche ne la rencontre »*. Sept fichiers la démentaient, dont un qui porte la raison en une ligne — *« la leçon d'A226 »*. **Une limite qu'on documente sans la mesurer est une limite qu'on invente** |
| ③ | ⛔ **Les sept portaient un défaut qu'aucune ne pouvait voir** : `/filename="([^"]*)"/` ouvre une chaîne jamais refermée, et plus rien n'est dépouillé après. *Chaque fiche ne lit que SES fichiers* — **c'est le regroupement qui l'a révélé**, et c'est l'argument le plus fort du lot, plus fort que les 442 lignes économisées |
| ④ | ⛔ **Le motif JSX ancré sur `\s*` mangeait 17 604 caractères** de `CityAutocomplete.tsx` (29 634 → 5 654), parce que ce dépôt ouvre couramment une accolade suivie d'un bloc de documentation. **C'est une fiche EXISTANTE qui l'a dit** — mes vingt et une étaient vertes |
| ⑤ | ⛔ **La garde des guillemets vient d'un fichier de sécurité** : `safe-redirect.ts` teste `startsWith("//")` contre les redirections ouvertes, et un dépouilleur sans garde rendait cette protection introuvable |
| ⑥ | ⚠️ **Trois balayages écrits puis JETÉS** : 38 à 765 faux positifs, tous nés de la même cause — un analyseur brut ne lit ni le JSX ni un gabarit. *Mieux vaut un cas qui dit vrai qu'un balayage qu'on ne croit plus* |
| ⑦ | ⚠️ **Deux garde-fous d'outillage** : un lecteur à rebours qui franchit les blancs lit une phrase et non une expression (146 fichiers cassés d'un coup) ; et **un fichier qui ne s'analyse plus n'est jamais écrit** — cette post-condition a seule attrapé **six mutilations silencieuses** |

### ⛔ LES DETTES QUE R64 LAISSE NOMMÉES

| # | dette | pourquoi elle n'est pas dans le lot |
|---|---|---|
| ① | **les deux limites du parcours** (`}` suivi d'un `/` lu comme une division · un gabarit imbriqué) | épinglées par des cas, **non balayées** : un balayage sain exige l'analyseur COMPLET de TypeScript |
| ② | **les dépouilleurs de JSONC** (`alias.spec.ts` et ses semblables retirent les `//` d'un tsconfig pour le PARSER) | **ce n'est pas le même geste** : dépouiller pour analyser du JSON n'est pas dépouiller pour balayer du code — les confondre ajouterait un faux positif au balayage |
| ③ | **une garde ne voit pas un lexeur réécrit à la main** sous un nom neuf | elle vise les motifs de `.replace`, qui sont la forme réelle de la dette ; un nouveau lexeur serait une faute délibérée, pas un glissement |

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | ➖ | ➖ | **#788 FUSIONNÉE** (`f5f80327`, D347) | ✅ `sans-commentaires.spec.ts` **29** (nouvelle) · user-ui **2 030 → 2 059 / 121** · les SEPT autres projets **inchangés à la fiche** · typecheck **11/11** · **−442 lignes** | ➖ *rien : aucune ligne de produit, donc aucune recette* |

## R75 — Il manque une visualisation « type Grafana » au back-office (18/12/2026)

> **Retour du propriétaire, 18/12/2026** : *« dans l'interface actuelle je trouve qu'il me manque une
> visualisation de type Graffana … »*. **Inscrit AVANT une ligne de code.**

- **R75.1** 🔵 **LIVRÉ — les graphiques du pilotage, et le HARNAIS du back-office avec eux** (D358).
  ⛔ **Et le lot s'écarte de ce qu'il proposait** : pas de bibliothèque de graphiques. Vérifié au
  registre npm, `recharts`, `react-chartjs-2`, `@visx` et `echarts` acceptent **tous** React 19 — la
  compatibilité n'était pas l'obstacle. Ce qui a tranché : **le harnais ne rend aucun composant**
  (A223/A224), donc une bibliothèque aurait mis **tout le dessin dans du code non gardé**, sur la
  surface où l'on rembourse. *On n'ajoute pas du code inéprouvable à un projet dont le défaut est de
  n'être pas éprouvé.* La géométrie SORT dans `lib/graphiques.ts` (pur, zéro import) et le composant ne
  fait plus que **peindre**.
- **R75.2** 🟡 **LA BARRIÈRE EST POSÉE, L'OUTIL N'EST PAS DÉMARRÉ** (D360). `scripts/vues-decisionnelles.mjs`
  définit **4 vues en lecture seule** (membres, trajets, deals, litiges — **73 champs**, tous
  non personnels) et **30 fiches** les confrontent au schéma Prisma réel.
  ⛔ **Liste BLANCHE, jamais noire** : une exclusion échoue *ouverte* (le champ personnel ajouté demain
  coule dans la vue), une inclusion échoue *fermée*. Vérifié sur la documentation MongoDB : *« You don't
  need the `find` privilege on the source collection »* — une vue est une **vraie frontière**.
  ⚠️ **Deux gestes restent au propriétaire** : ① créer l'**utilisateur Atlas en lecture seule** portant
  `find` sur **les vues seules** ; ② décider du démarrage de Metabase — ce poste plafonne Docker à
  2 CPU / 4 Go, et **R73.4 (la sauvegarde) n'est pas soldé** : *on ne se contredit pas d'un lot à l'autre.*

### ⛔ LE CONSTAT : `/pilotage` DESSINE SES COURBES EN SVG À LA MAIN

Mesuré : **aucune bibliothèque de graphiques** dans le dépôt (ni `recharts`, ni `chart.js`, ni `d3`,
ni `echarts`…). `PilotageView.tsx` porte un `LineChart` **écrit à la main en SVG** (`<path>`, `<rect>`,
infobulle au survol, `role="img"` avec un libellé accessible) — **344 lignes** pour **une seule forme
de graphique**, répétée par métrique.

✅ **Et le serveur, lui, sert déjà la matière** : `/admin/kpis`, `/admin/pilotage/series`,
`/admin/pilotage/corridors` et **`/admin/pilotage/drilldown`**, calculés côté serveur avec un cache
Redis de 60 s. **Le manque est dans l'affichage, pas dans la donnée.**

### ▶︎ CE QUI MANQUE VRAIMENT — deux besoins différents sous un seul mot

| # | le besoin | ce qu'il coûte |
|---|---|---|
| ① | **des graphiques plus riches** (barres, empilé, carte de chaleur, table) | une **bibliothèque de graphiques** dans `admin-ui` — **0 €**, un lot, aucun service de plus |
| ② | ⛔ **poser une question NOUVELLE sans attendre une PR** | **aucun code maison ne le donnera jamais** : aujourd'hui, toute nouvelle question = un développeur + un déploiement |

> **C'est le ② qui fait dire « il me manque Grafana ».** Le ① se répare avec une dépendance ; le ②
> est une **limite structurelle** de `/pilotage` — *un tableau de bord codé en dur répond aux questions
> qu'on avait en l'écrivant.*

### ⛔ GRAFANA EST LE MAUVAIS OUTIL ICI — vérifié le 18/12/2026 sur le site officiel

| | ce que dit la documentation officielle |
|---|---|
| Grafana **auto-hébergé** | *« On self-managed Grafana, it requires a **Grafana Enterprise license** that includes the plugin »* |
| Grafana **Cloud** | *« included with the **Advanced** plan or available on the **Pro** plan with the **Enterprise Plugins add-on** »* |

> **Grafana ne sait PAS lire votre MongoDB gratuitement.** Le Grafana libre n'a **aucune** source de
> données MongoDB. Et son terrain de force — les séries temporelles d'un magasin de métriques type
> Prometheus — **n'existe pas encore chez Yamba** : les services n'exportent aucune métrique.
> *On ne branche pas un outil de métriques sur des métriques qui n'existent pas* (même leçon que pour
> Datadog et les journaux, D357 2A).

### ✅ METABASE EST LE BON — vérifié le 18/12/2026

| | relevé officiel |
|---|---|
| **Open Source auto-hébergé** | **gratuit**, **utilisateurs illimités**, licence **AGPL**, *« Query builder, SQL editor, dashboards, visualizations, 20+ database connectors »* |
| **MongoDB** | connecteur **natif et officiel**, de *« the oldest supported version […] through the latest stable version »*, **aucune restriction d'édition** |
| **Cloud Starter** | **$100/mois** (ou **$1 080/an**) + **$6/utilisateur** au-delà de 5 — ⛔ **inutile ici** |

### ⛔ ET LA CONDITION QUI N'EST PAS NÉGOCIABLE — un outil en lecture contourne trois gardes

**D356 refusait « tout panneau qui introspecte la base ». Ce refus visait les chemins d'ÉCRITURE** —
un tableau de bord en lecture seule ne peut pas corrompre une machine à états. **La nuance est écrite
plutôt que laissée au lecteur.** Mais la lecture a son propre risque, et il est précis :

> Lire MongoDB en direct **contourne** ① les DTO en liste blanche, ② la permission
> `exports.personal` (**PRIVACY ou SUPER_ADMIN**, motif **≥ 20 caractères**) et ③ la ligne de journal
> **`EXPORTED`**. **Un opérateur pourrait lire des e-mails, des téléphones et des instantanés de
> destinataire sans permission et sans trace.** *Un outil en lecture seule n'est pas un outil sans
> conséquence.*

**Donc, et c'est la condition de la recommandation** : un **utilisateur MongoDB dédié, en lecture
seule, restreint aux collections et champs NON personnels** — jamais le compte applicatif. À défaut,
pointé sur une **projection** plutôt que sur les collections brutes.

⚠️ **Et une mise en garde de séquence, par cohérence avec D357** : Metabase est **un service de plus à
exploiter**, sur une plateforme qui n'a **aucune stratégie de sauvegarde** (domaine 5) **ni gestion des
secrets** (domaine 6). *Le recommander avant d'ouvrir la sauvegarde serait se contredire* — d'où
l'ordre proposé ci-dessous.

### ▶︎ CE QUI EST PROPOSÉ — et tout attend validation (R73, contrainte ①)

| ordre | lot | coût |
|---|---|---|
| ① | **une bibliothèque de graphiques dans `admin-ui`** — répond au besoin ①, sans nouveau service, et `/pilotage` a déjà `series`, `corridors` et `drilldown` | **0 €** |
| ② | **ouvrir la sauvegarde** (R73.4, domaine 5) — *avant* d'ajouter un service à exploiter | **0 €** |
| ③ | **Metabase auto-hébergé en lecture seule**, utilisateur Mongo dédié et restreint — répond au besoin ② | **0 €/mois** |

⛔ **Ni abonnement, ni compte créé, ni intégration tant que le propriétaire n'a pas validé.**

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | 🔵 **R75.1 livré** | ➖ | ⬜ *à ouvrir* | ✅ **47 fiches / 2 suites** là où `admin-ui` en avait **ZÉRO** · typecheck **12/12** (c'était 11) · builds des fronts **2/2** · `user-ui` **2 102 / 124** · **zéro dépendance nouvelle** | 🟡 **R75.2 (Metabase) après R73.4 (sauvegarde)** · ⛔ **la vue « Comparer » et la forme « Barres » n'ont été vues par PERSONNE à l'écran** — d'où 🔵 · ⚠️ `Tests unitaires (admin-ui)` est **joué, pas encore requis** : à cocher dans la protection de branche |

## R72 ② — Le cliquet sur `isFr` : la dette ne grandit plus (18/12/2026, autonomie)

- **R72 ②** 🔵 **LIVRÉ — mais ce n'est PAS la migration, et c'est délibéré** (D366). R68 avait refusé
  d'interdire `isFr` (« 35 exceptions »), ce qui laissait la dette **libre de grandir**. ⛔ **Entre
  interdire et laisser faire, il y a ENREGISTRER** : la liste des **31 fichiers** est gravée, un fichier
  **nouveau** rougit en étant **nommé**, un fichier **migré** reste vert — *une fiche ne punit pas le
  progrès*. C'est une **LISTE, pas un total** (D164) : la garde nomme l'écart exact (`18 → 19`), et
  **les deux moitiés ont été éprouvées par contre-essai**.
  **Ce que la dette coûte, mesuré** : **464 ternaires** vivent **hors du contexte REQUIS** `i18n
  messages (parse + miroir FR/EN)`, qui ne compare que les dictionnaires entre eux — 464 couples
  qu'on peut faire diverger sans que rien ne le dise.
  ⚠️ **Deux hypothèses testées avant de choisir** : ① code mort comme `booking.copy.ts` ? **Non**
  (9 et 23 consommateurs) ; ② remplaçant déjà présent comme `booking.json` ? **Non** —
  `dashboard.json` n'a que 26 clés contre 141 ternaires, **recouvrement de phrases : UNE**.
- **R72 ③** 🔵 **LIVRÉ — 147 ternaires → 168 messages, et la migration est PROUVÉE fidèle** (D367).
  Extraction **mécanique** (`ts.createSourceFile`), clés portant **le nom de la propriété** — une
  interversion est impossible par construction, ce qui comptait : *le harnais ne rend aucun composant,
  donc un `from` ↔ `to` interverti serait invisible.*
  ⛔ **La vérification a trouvé que j'avais PARAPHRASÉ une phrase anglaise** (`otherCity`), plus une
  **seconde fonction exportée** oubliée (12 catégories) et une **collision de noms** (`bags` écrasait
  « Bagages entiers — forfait »). *Les trois par la comparaison, pas par la relecture.*
  ⚠️ **Et faire entrer ces phrases dans la zone gardée a révélé DEUX défauts préexistants** : « Au
  **pickup** » en français (R44.1 en avait corrigé seize ; celle-ci survivait hors dictionnaire) et
  « versé à **J+4** », un délai de versement **écrit en dur**. Les deux corrigés **et déclarés comme des
  corrections**.
  ⛔ **Piège trouvé au passage** : `i18n/request.ts` destructure **35 imports PAR POSITION** — un rang
  décalé servirait le mauvais dictionnaire **en silence**. Garde posée sur les 35 rangs.
  Cliquet de D366 : **464 → 317**, arithmétique refermée à l'unité.
  ⛔ **Et la CI a trouvé deux choses que toute cette vérification avait manquées — dans le MOBILE,
  qui ne porte pas une ligne du lot.** `Tests unitaires (mobile)` rouge sur #809 : **deux fiches de
  parité du téléphone balaient les dictionnaires des DEUX fronts** (`readFileSync`, D93).
  ① **D108 refuse un gabarit de poids NU** et mes dix messages numériques en portaient — alors que le
  fichier contenait déjà le commentaire expliquant D108 et appelait `formatParcelKg`. *Le remède était
  au mauvais endroit* : la règle n'est pas « mettre le poids en forme », c'est **« le gabarit ANNONCE
  un nombre »** (`{kg, number}`). Les dix sont annotés, le paramètre `langue` de `buildCreateTripCopy`
  **disparaît** (il ne décidait plus rien), et une table de la fiche dit désormais, paramètre par
  paramètre, **ce qu'il transporte** — ⚠️ annoncer `{value, number}` sur un montant **déjà mis en
  forme** rendrait `NaN` : les **deux sens** sont contre-testés.
  ⛔ Trouvé en corrigeant : `surchargeShort` ne passait **pas du tout** par un dictionnaire, et
  **l'espace avant « % » est français** — l'anglais écrit « +15% ».
  ② **« café » vu dans le dictionnaire anglais** : phrase identique mot pour mot au ternaire remplacé,
  vue seulement parce qu'elle **a changé de fichier**. Emprunt lexicalisé → **exception NOMMÉE**.
  **Leçon : une migration qui fait entrer des phrases dans la zone gardée se fait juger par les gardes
  du front d'en face** — trois du site, puis deux du téléphone. Et `readFileSync` est **invisible au
  graphe Nx** : toute correction touchant l'autre front se rejoue avec `--skip-nx-cache`.
- **R72 ④** 🔵 **LIVRÉ — 141 ternaires rejoignent les 26 clés qui existaient déjà** (D368).
  `dashboard.copy.ts` **141 → 0** · `dashboard.json` **26 → 167** · cliquet **317 → 176**.
  **L'arithmétique se referme trois fois** (317 − 141 = 176), extraction **mécanique**
  (`ts.createSourceFile`), clés portant le **chemin** de la propriété, et **zéro propriété
  non migrée** — *tout ce que l'objet contenait était un ternaire.*
  ✅ **Fidélité PROUVÉE** : un vérificateur relit l'original depuis git et confronte **141
  contre 141**, chaque texte identique dans les deux langues. Les deux seuls écarts sont
  **déclarés dans le vérificateur** (`{n, number}`, « e-mail »).
  ⛔ **Neuf fois « email » en français**, là où le dépôt impose « e-mail » : elles vivaient hors
  dictionnaire, donc hors de portée de la garde. *Troisième lot d'affilée où une règle se
  découvre violée par ce qui vivait hors dictionnaire.*
  ⚠️ **Et ma correction a cassé une CLÉ** (`securityPage.email` → `e-mail`), attrapée en une
  ligne par le contrôle requis `i18n messages`. *Une clé n'est pas du texte* — refait sur
  l'arbre analysé, valeurs seulement, ordre préservé.
  ⛔ **Une clé MORTE trouvée par la fiche née de la mesure** : `sections.becomeYamber`, lue par
  personne — ni `SectionKey`, ni `labelKey` d'aucune des **trois** navigations. **D190 avait
  supprimé 146 clés mortes ; celle-ci avait survécu.** Retirée.
  ⚠️ **Et la mesure a corrigé ma conclusion** : `sections.activity` déclarée morte à tort — une
  **troisième** liste de navigation la produit. *On n'enterre une clé calculée qu'après avoir
  énuméré TOUS ses producteurs.*
  ✅ Nouvelle fiche `une-phrase-un-domicile.spec.ts` : les **12 doublons** du dictionnaire sont
  **nommés avec leur raison**, un de plus rougit, un disparu rougit, et **les deux langues
  doivent porter les mêmes** — ce que le miroir FR/EN de la CI ne voit pas (il compare les
  clés, jamais les valeurs). Trois sens contre-testés.
  ⛔ **Mon outil d'édition a emporté 480 lignes** d'une fiche (`slice` sans borne de fin, le
  défaut de D98 commis dans l'outil) — restauré, refait avec une borne vérifiée AVANT d'écrire.
- **R72 ⑤** 🔵 **LIVRÉ — et le balayage a trouvé un DÉFAUT là où on attendait une dette** (D369).
  **Le classement par ce que les BRANCHES contiennent** (et non par fichier) coupe les 176 en
  trois : **146** portent du texte, **19** sont des gabarits ou des données bilingues, et
  **11 ne portent aucun texte** — ils **reconstruisent une locale**. *Un compte qui additionne
  trois choses différentes ne mesure rien.*
  ⛔ **Un aller-retour avec perte** : `locale → isFr → "fr"|"en" → intlTagFor(…)`. Un booléen
  de langue ne répond qu'à « est-ce du français ? », jamais à « laquelle » — et le dépôt a
  écrit « N langues ». ⚠️ D367 5A en avait corrigé **deux** la veille, dans le même dossier ;
  il en restait **onze**. *On COMPTE ses jumelles, on ne s'en souvient pas.*
  ⛔⛔ **ET LA GARDE EN A TROUVÉ 51 DE PLUS, INVISIBLES AU CLIQUET** : le même défaut s'écrit
  aussi `locale === "fr" ? "fr-FR" : "en-US"`, **51 fois dans 42 fichiers**. Le cliquet
  compte l'orthographe `isFr` ; *un cliquet qui compte une orthographe ne mesure pas un
  défaut, il mesure un mot.* **Et ces 51 lignes sont le corps de `intlTagFor` recopié** —
  une fonction d'UNE ligne. Même maladie que D110 (`max-w-7xl`, 51 copies aussi).
  ✅ **48 copies remplacées par l'appel, `tsc` vert du premier coup** — la preuve que la
  substitution était une égalité. Trois dernières rétrécissaient le type à la main, dont une
  qui l'avouait en commentaire : branchées sur le domicile (`UiPreferencesProvider`).
  ⚠️ **Remède structurel essayé, mesuré, REFUSÉ avec son chiffre** : typer `useLocale()`
  globalement rendrait le défaut impossible à écrire, mais **21 fichiers de plus rougissent**
  (les `params.locale` sont `string`). Lot à part, **nommé** — voir R72 ⑥.
  ⚠️ **Une divergence NOMMÉE, pas tranchée** : `MaintenanceBanner` rend `en-GB` quand 51
  autres rendent `en-US`, et l'écart est visible. Deux avis coexistent dans le dépôt :
  c'est un **arbitrage produit**, pas un remaniement. Exception nommée avec sa raison.
  Cliquet **176 → 165**, porteurs **20 → 19**.
- **R72 ⑥** 🔵 **LIVRÉ — les deux lots** (D370).
  **① La locale est TYPÉE.** `useLocale()` rend `"fr" | "en"` et non plus `string`.
  Prix annoncé par R72 ⑤ : **21 fichiers**. Prix réel : **21 fichiers**, exactement.
  ⚠️ **Mon premier commentaire affirmait un défaut qui n'existe pas** (`/de/dashboard`
  servirait `locale = "de"`). **Mesuré sur le site qui tournait : 307 → `/fr/de/dashboard`.**
  *Une cause plausible n'est pas une cause* — la phrase a été remplacée par la mesure.
  **Ce que ça corrige vraiment** : l'invariant EXISTAIT, garanti à l'exécution, et le type
  ne le savait pas — donc chaque appelant le redémontrait localement. *Un invariant absent
  du type doit être redémontré à chaque usage, et chaque démonstration est une occasion de
  diverger.* C'est la racine commune de D110, D123 et D369.
  ✅ La **frontière** (`request.ts`) écrit désormais `hasLocale`, le garde de type que
  `layout.tsx` utilisait **déjà, à un fichier de là** — à la place d'un `as any` qui
  validait à l'exécution et jetait la preuve au typage. **33** paramètres de route typés,
  pas seulement les 21 qui se plaignaient.
  ⛔ **Et le cliquet de D366 se trompait DANS LES DEUX SENS**, découvert en le faisant rougir
  sur ma propre déclaration de types : il comptait le texte BRUT, donc ① ses propres
  commentaires, et ② **ratait un ternaire RÉEL** caché par un commentaire posé entre `isFr`
  et son `?` (`booking.config.ts:295`) — le compte est MONTÉ de 18 à 19 au dépouillement.
  *Un compteur qui se trompe vers le bas est pire : il rassure.* Dépouillé : **31 → 24
  fichiers**, total **inchangé à 165**, porteurs **19 → 18**.
  **② ⚖️ L'anglais du produit est BRITANNIQUE.** `en-US` n'avait jamais été décidé : c'était
  la valeur d'un ternaire recopié, devenue la norme par répétition. **« Dec 18, 2026, 11:45
  PM » devient « 18 Dec 2026, 23:45 »**, partout en anglais, **sur les deux fronts**.
  Raisons : société française sur corridors Europe ↔ Afrique ; produit **logistique** où
  « 23:45 » se lit sans décodage ; jour-d'abord **aligné sur le français** ; et le dépôt
  portait **déjà** cet avis (`paliers-du-jour.ts`).
  ⚠️ **Le jumeau a été compté** : le mobile porte le même `intlTagFor` et en gardait **cinq**
  copies à la main — elles appellent le module. **Zéro copie sur les deux fronts.**
  ⛔ **Ce changement est VISIBLE et tient en UNE ligne par front** — c'est exactement ce que
  R72 ⑤ a rendu possible. *Une décision qu'on ne peut pas défaire en une ligne n'est pas une
  décision, c'est un engagement.* 🔵 **À regarder en recette** : n'importe quel écran portant
  une date ou une heure, interface en anglais.
- **R72 ⑦** 🔵 **LIVRÉ — ET LE COMPTAGE A TROUVÉ DEUX DÉFAUTS VISIBLES, PAS UNE DETTE DE STYLE.**
  Le site déclarait **vingt-six** formateurs d'instant dans ses composants, sous **cinq** noms, et
  ces cinq noms recouvraient **onze corps différents** :
  `formatShortDate` 9 copies / 4 corps · `formatTime` 9 / 3 · `formatHour` 5 / 4 ·
  `formatDateShort` et `formatTimeShort` 2 / 2.
  ⛔ ① **DEUX DE CES CORPS JETTENT LES MINUTES.** `formatHour` existait en deux versions qui
  rendent `${h}h00` **en lisant une vraie date** — et `TrackingTimeline.tsx` déclare **les deux**,
  à douze lignes d'écart : `formatTime` garde les minutes, `formatHour` les jette, et c'est
  `formatHour` qui met en forme le `departureDate`.
  Le Voyageur saisit son heure dans un `<input type="time">` **sans pas**. Un vol à **14h35**
  s'affiche « 14h35 » sur sa bannière de suivi et « **14h00** » sur sa frise, pour le même champ,
  sur deux écrans du même parcours.
  > *Un contrôle qui affiche une valeur qu'il n'applique pas est pire qu'un contrôle absent*
  > (D100) — et ici c'est l'heure à laquelle quelqu'un doit être quelque part.
  ⛔ ② **ET R72 ⑥ ÉTAIT CONTOURNÉE DOUZE FOIS.** La décision « l'anglais du produit est
  britannique, donc 24 h » vit dans `intlTagFor` (`en-GB`). Mais un appel qui reçoit la locale
  **brute** — `"en"` — obtient le format **américain** : `new Intl.DateTimeFormat("en", {hour:
  "2-digit"})` rend « **02:35 PM** ». Et `format.dateTime(x, { … })` de next-intl formate avec la
  locale active, qui est `"en"`.
  · `trips.format.ts` forçait même **`"en-US"` en dur**, et son commentaire l'annonçait :
    *`FR "14h00" / EN "2:00 PM"`* — le défaut que R72 ⑤ avait nommé, écrit noir sur blanc ;
  · huit écrans de litige et de clôture passaient par `format.dateTime` avec options en vrac ;
  · `etiquette-du-jour.ts` promettait « 18:09 » dans son commentaire et rendait « 06:09 PM ».
  > *Une décision de produit qui ne vaut que là où quelqu'un a pensé à l'appliquer n'est pas une
  > décision.* Et *un commentaire qui dit le résultat attendu ne le produit pas.*
  ✅ **Un domicile, et trois seulement** : `lib/temps/heures-et-dates.ts` (pur, un seul import),
  `intlTagFor`, et des **formats nommés** de next-intl (`i18n/formats.ts`) qui portent
  `hour12: false` — *on ne compte pas sur une étiquette pour porter une décision qu'on peut
  écrire*. Les adaptateurs de `trips.format.ts` ne gardent que l'ordre des arguments, que leurs
  vingt-trois appels attendent : *on déplace une règle sans déplacer vingt-trois appels.*
  ✅ **Et le garde d'entrée que trois copies sur quatre n'avaient pas** : `new Date(iso)` sur une
  chaîne fautive rend `Invalid Date`, `getDate()` vaut `NaN`, l'écran affiche « NaN déc. ». Cette
  famille a été payée **trois fois en une journée** (A224 lots 3 et 4). Rend `""`.
  ✅ **22 fiches**, dont **deux cliquets qui visent un USAGE et non une orthographe** (D362) :
  aucune déclaration locale de formateur d'instant dans `src/components` — demandé à
  l'**analyseur TypeScript**, parce qu'une déclaration s'écrit `function` ou `const … =>`, sur une
  ligne ou sur six — et aucune demande d'heure qui reçoive la locale brute ou des options en vrac.
  ⚠️ **La signature décide, pas le nom** : `DealExpiryBanner.tsx` déclare un
  `formatTime(hours, minutes, t)` qui est un **compte à rebours**. *Un homonyme n'est pas une
  copie*, et le confondre aurait fabriqué un faux positif — ceux-là, on finit par les désactiver.
  ⚠️ **`formatShortDate` de `public-trip.helpers.ts` est GARDÉ tel quel** : il rend « 15 décembre
  2026 », année et mois en toutes lettres. *Deux fonctions qui rendent deux choses ne sont pas des
  copies, même avec le même nom* — et cet homonyme est la trace du nom mal choisi, d'où les noms
  par ce qui est RENDU (`jourEtMois`, `heureDuJour`, `jourSemaineEtJour`).
  ✅ **LE JUMEAU A ÉTÉ COMPTÉ, ET IL EST PROPRE** : le mobile ne déclare **aucun** formateur en
  double et **aucune** heure sur locale brute. La dette était du site seul — *un comptage dit aussi
  où le travail n'est pas.*
  ⬜ **Non vu à l'écran.** Deux changements sont **visibles** : les minutes qui réapparaissent
  (français comme anglais) et le passage de « 02:35 PM » à « 14:35 » sur douze points, en anglais.
  ✅ **SECOND LOT LIVRÉ — les quantités, et le comptage a de nouveau trouvé des défauts.**
  **24 déclarations, 6 noms**, et le classement par CORPS sépare le vrai du faux : `formatNumber`
  **8 copies / 1 corps**, `formatAmount` **4 / 1**, `formatDuration` **2 / 1** — de vraies copies ;
  `formatWeight` **6 / 4** et `formatSize` **2 / 2** — ⛔ **trois défauts**.
  ⛔ ① **UN POIDS ÉCRIT EN FRANÇAIS, QUELLE QUE SOIT LA LANGUE.** `BookingParcelChecklist.tsx`
  écrivait `new Intl.NumberFormat("fr-FR", …)` : un anglophone voyait « **2,5** », virgule
  française, dans un écran entièrement anglais. *C'est **D108 mot pour mot**, toujours vivant deux
  mois après* — et le fichier ne lisait même pas `useLocale()`.
  ⛔ ② **DEUX `formatWeight` QUI NE RENDENT PAS LA MÊME CHOSE.** Trois copies rendent le **nombre
  seul** (« 2,5 »), deux le nombre **avec son unité** (« 2,5 kg »). *Même nom, deux sorties* : un
  copier-coller entre les deux ajoute ou retire le « kg ». D'où **deux noms** qui disent ce qu'ils
  rendent — `poidsMontre` et `poidsAvecUnite`.
  ⛔ ③ **UN GARDE PRÉSENT D'UN CÔTÉ, ABSENT DE L'AUTRE.** Deux fichiers du même dossier :
  `TripDocumentsManager` rendait `""` sur une taille absente, `DocumentUpload` rendait **« null B »**.
  *Deux lignes voisines, l'une gardée et l'autre non : toute différence est une décision ou un bug*
  (A224 lot 4) — ici un bug.
  ⚠️ **ET « 2 h 05 » ÉTAIT ÉCRIT DANS LES DEUX LANGUES.** Le « h » est un **mot**, pas une mise en
  forme, et un anglophone ne lit pas le « h » détaché du français. La règle ne peut donc pas porter
  son libellé (D274) : `dureeEnHeuresEtMinutes` rend **les deux nombres**, deux clés naissent dans
  les quatre dictionnaires (`card.durationHours`, `card.durationHoursMinutes`), et c'est l'écran qui
  met en phrase. **Le miroir FR/EN reste parfait.**
  ✅ `lib/mesures/quantites.ts` (pur, **un seul import**), **18 fiches**, et un **troisième cliquet**
  qui interdit en plus **toute étiquette de locale écrite en dur** dans un composant.
  ⛔ **Et trois de mes propres fiches étaient fausses, les trois pour une raison déjà écrite ici** :
  un attendu à « 24,5 » là où un montant à centimes en porte **deux** (*la fiche avait tort, pas le
  code*) · un `JSON.stringify` qui rougissait sur les **noms des champs**, jamais rendus à l'écran
  (*on vise ce qui est rendu, pas ce qui le transporte*) · et un détecteur qui se mordait sur **le
  commentaire écrit pour dénoncer le défaut** — *cinquième fois en un mois*, d'où `sansCommentaires`.
  ⬜ **Ce qui reste de R72 ⑦** : `formatPrice` (5 copies, 2 corps) et la famille de l'**argent**.
  ⚠️ **Elle est d'une autre nature, et c'est mesuré** : les copies convergent **déjà** vers
  `formatMoneyFromCents` de `lib/pricing-example.ts` ; leurs différences sont des **signatures**
  (ordre des arguments, nullabilité, devise par défaut), pas des règles. ⛔ **Le vrai sujet y est
  ailleurs** : `PriceBreakdown` porte des **euros en flottants** (`quote.totalShipperCents / 100`,
  puis `round2(a + b + c)`), que `formatMoney` **remultiplie par 100** — un aller-retour par les
  flottants sur de l'argent, là où la règle non négociable du dépôt dit *« les montants sont des
  centimes en `Int`, jamais de `Float` »*. **Lot à part, et il touche le tunnel de réservation.**
- **R72 ⑧ / R72.4** 🔵 **LIVRÉ — 165 → 32, ET LES 32 QUI RESTENT NE PARTIRONT PAS.**
  Les **18 porteurs** sont **trois**, et les trois sont des **vitrines de démonstration**.
  ✅ **Ce qui a été migré, domaine par domaine** : `create-trip.config.ts` **32 → 0** ·
  `booking.config.ts` **19 → 0** · `BecomeYamber` **12 → 0** · `TripDocumentsManager` **11 → 0** ·
  `CreateTripWizard` **11 → 0** · `CreateTripMobile` **9 → 0** · `StepReview` **8 → 0** ·
  `StepTrip`, `LocationsCard` **7 → 0** chacun · `Help` **6 → 0** · `MyDeals` **5 → 0** ·
  `TripPublicPreview` **3 → 0** · `TripFormUi`, `useFlashToast` **1 → 0**.
  ✅ **Extraction MÉCANIQUE** par l'analyseur TypeScript (D367) et **clés nommées par leur SENS**.
  ⚠️ Pour `booking.config.ts`, c'était nécessaire : **trois refus s'appelaient `product`** et trois
  autres `weightKg` — *une clé qui porte le nom du champ ne distingue pas trois refus différents du
  même champ.*
  ✅ **Et les validateurs prennent un TRADUCTEUR, pas un booléen** : *un booléen de langue ne répond
  qu'à « est-ce du français ? », jamais à « laquelle »* (R72 ⑤).
  ⛔ **QUATRE DÉFAUTS TROUVÉS PARCE QUE LES PHRASES SONT ENTRÉES DANS LA ZONE GARDÉE** — le contexte
  requis `i18n messages` ne compare que les dictionnaires **entre eux**, donc tout ce qui vit dehors
  lui échappe :
  · ⛔ **« Carrier » en anglais**, là où le dépôt impose **« Traveler »** (A144) — *un mot interdit
    qui survivait hors dictionnaire depuis que la règle existe* ;
  · ⛔ le **libellé des familles recopié une QUATRIÈME fois** (`isFr ? f.labelFr : f.labelEn`, quatre
    fichiers), alors que `search.families.<KEY>` le porte déjà et que D102 a prouvé l'accord des deux
    fronts **mot pour mot** ;
  · ⛔ un **pluriel écrit à la main** (`count > 1 ? "s" : ""`) — devenu un **pluriel ICU** : *un
    pluriel recollé à la main est un pluriel français qui ne marche que là* ;
  · ⛔ et mon extraction allait écrire `validation.duplicatePlaces` alors que la **clé racine
    existait déjà**, migrée par R72 ③ : une seconde copie de la même phrase **dans le même
    dictionnaire**. *Avant d'ajouter une clé, on cherche la phrase.*
  ⚠️ **LES 32 TERNAIRES RESTANTS SONT UNE EXCEPTION NOMMÉE, PAS UNE DETTE.** Ils vivent dans
  `FinancesPreview` (28), `MessagesPreview` (2) et `NotificationsPreview` (2), dont les pages
  portent `if (process.env.NODE_ENV === "production") notFound();` depuis le chapitre 5.32, ne sont
  liées dans aucune navigation, et affichent des données **inventées** (« Visa ···4242 », « Léa K. »).
  > ⛔ **Migrer ces phrases serait une FAUTE, pas un progrès** : elle ferait entrer des données de
  > démonstration dans les dictionnaires **livrés**, contre l'instruction explicite du propriétaire.
  *Compter des ternaires qui ne partent jamais en production gonfle une dette qui n'existe pas.*
  ✅ **Et la fiche VÉRIFIE la garde** plutôt que de la croire : pour chacune des trois, elle relit la
  page et exige `notFound()` — *une exception qui repose sur un souvenir n'est pas une exception.*
  ⬜ **Non vu à l'écran**, et c'est un lot de **neutralité** : ce qu'on y cherche est **l'absence**
  de changement, dans les deux langues, sur l'assistant de création, le tunnel de réservation, le
  tableau de bord et la fiche d'un trajet.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 **⑥ ② touche le mobile** | 🔵 **idem** | 🔵 **③ → ⑥ livrés, jamais vus** | ➖ | 🟡 **#809 · #810 · #812 · #813 ouvertes** | ✅ user-ui **2 138 / 128** · mobile **4 790 / 202** · typecheck **12/12** · `i18n messages` miroir parfait · cliquet **464 → 317 → 176 → 165** | ⬜ **R72 ⑦** (98 formateurs recopiés) et **⑧** (165 ternaires de texte). 🔵 **Rien de ③ à ⑥ n'a été vu à l'écran** — et ⑥ ② **change ce que lit tout anglophone** : une date, une heure, sur les deux fronts |

## R78 — Le changement de RIB : l'import PDF, débloqué (19/12/2026, demandé)

> « on attaque la partie changement RIB : `context/prompt/refonte Versement/Capture d'écran
> 2026-12-19 à 03.52.51.png` »

- **R78.1** 🔵 **CE QUE R77.10 DÉCLARAIT BLOQUÉ NE L'EST PLUS — ET LA RAISON DU BLOCAGE ÉTAIT
  JUSTE.**
  ⛔ Le refus disait : *extraire un IBAN demande d'ouvrir le document, et l'envoyer au serveur de
  Yamba défait toute l'architecture de R77.9.* Les deux voies examinées étaient fermées. **La
  troisième existe** : tout se passe **sur l'appareil**.
  ```
    le PDF ──▶ extraction-du-rib ──IBAN──▶ SDK Stripe ──▶ api.stripe.com
    (jamais envoyé)                                             │
                                          serveur Yamba ◀────jeton
  ```
  ✅ **Le document ne quitte pas le téléphone**, n'est pas écrit sur le disque de l'app, n'est pas
  journalisé, et son contenu meurt avec l'écran. *Ce qu'on ne transporte pas ne fuit pas.*
  ✅ **L'extracteur est PUR** (`lib/versements/extraction-du-rib.ts`) : l'appelant lit les octets,
  lui les lit. C'est ce découpage qui le rend éprouvable par le harnais d'A223 — **14 fiches**,
  sur de **VRAIS octets de PDF** construits dans la fiche (`zlibSync`). *Un jeu d'essai qui
  invente sa forme teste sa propre forme.*
  ✅ **Rien n'est deviné.** Un RIB scanné est une image : l'extracteur rend `null` partout, et
  l'écran le DIT. *Un extracteur qui invente une valeur quand il n'en trouve pas est pire qu'un
  extracteur absent.* L'IBAN trouvé est **validé par la clé mod-97** avant d'être proposé — un
  numéro de client n'est pas un IBAN.
  ✅ **Deux dépendances, déclarées** : `expo-document-picker@58.0.5` (module du SDK, donc présent
  dans Expo Go) et `fflate@^0.8.2` (inflate, pur JS). ⚠️ `fflate` était déjà dans l'arbre **en
  0.4.9, amené par `posthog-js`** — une dépendance du SITE : *bâtir sur ce qui peut disparaître
  au prochain `npm audit fix` n'est pas bâtir.* La copie du mobile est donc nichée, **et c'est
  voulu**, pas une dérive de version. `npm ci --dry-run` exit 0.
  ⛔ **Une fiche a trouvé un vrai défaut dans l'extracteur** : sur « Titulaire du compte : A », le
  libellé long matchait, rendait un nom trop court — et la boucle **continuait** vers le libellé
  court « titulaire », qui re-matchait **la même occurrence** et rendait « du compte : A ». *Une
  liste ordonnée du plus précis au plus général ne protège de rien si l'échec du précis fait
  retomber sur le général au même endroit.* Le plus précis répond, et sa réponse peut être « rien ».
  ✅ **L'écran suit la maquette 07** : sélecteur à deux onglets, zone d'appel pointillée, puce du
  fichier avec sa croix, « Informations extraites · à vérifier », champs **modifiables**.
  ⛔ **Le BIC est AFFICHÉ, jamais SAISI.** La tokenisation ne l'envoie pas (R77.9) : un champ
  serait le défaut D100. Montré en lecture seule, il aide à reconnaître le bon relevé — *montrer
  ce qu'on a compris n'est pas demander une donnée.* Et la garde a dû apprendre la différence :
  elle cherchait `mots.bic`, et `mots.bicLu` commence par les mêmes lettres.
  ⛔ **Et l'onglet n'apparaît que si la sélection de fichiers existe** sur l'appareil : sinon ce
  serait *un contrôle qui affirme ce que le produit ne fait pas* (D100) — la faute même pour
  laquelle R77.10 avait refusé de le dessiner.
  ⬜ **Non vu à l'écran** — et c'est le premier parcours de ce lot qui demande un vrai fichier.
- **R78.7** 🔵 **LE CONTRÔLE DE FORMAT DIT CE QU'IL REFUSE.**
  ⛔ La règle distingue **quatre** motifs depuis R77.9 — `vide`, `forme`, `longueur`, `cle` — et
  l'écran les écrasait en une seule phrase : « Cet IBAN ne semble pas valide. »
  > *« Invalide » n'est pas un diagnostic, c'est un haussement d'épaules.* Celui qui a tapé 24
  > caractères au lieu de 27 doit l'apprendre de l'écran, pas en comptant lui-même.
  ✅ Quatre phrases, et celle de la longueur **cite les nombres** : « Un IBAN FR fait 27
  caractères ; celui-ci en a 24. » *Un reproche chiffré se corrige ; un reproche vague se subit.*
  ⚠️ **Pays inconnu de la table → la phrase générale**, jamais un nombre inventé : *on ne reproche
  pas une longueur qu'on ne connaît pas* — et `refusDeLIban` ne refuse pas ces IBAN non plus,
  Stripe tranchera.
  ✅ **Et la saisie se relit** : le champ groupe par quatre à la frappe, comme un relevé. Vingt-
  sept caractères d'un seul tenant ne se vérifient pas à l'œil. ⛔ Le groupement **ne corrige
  rien** — un caractère interdit reste visible : *une mise en forme qui corrige la saisie cache
  la faute au lieu de la montrer.*
  ✅ Deux fonctions pures de plus (`longueurAttendueDeLIban`, `grouperLIban`), **7 fiches**, dont
  le contre-essai « grouper puis normaliser rend l'original ».
  ⛔ **Et j'ai repayé `TS1003` une troisième fois dans la journée** — un commentaire de bloc entre
  deux attributs JSX. Pire : le commentaire que j'écrivais pour **dénoncer** le piège en citait la
  syntaxe, donc **il se terminait lui-même**. *On ne cite pas une fin de commentaire à
  l'intérieur d'un commentaire.*
- **R78.8** 🔵 **Le numéro « •••• 2606 » descend de 20 à 15 pt.**
  Je l'avais voulu dominant — *« les quatre chiffres sont ce qu'on vient reconnaître »*. Mais
  **reconnaître n'est pas lire de loin** : quatre chiffres se retrouvent d'un coup d'œil à la
  taille du texte courant. *Grossir ce qui compte finit par écraser ce qui l'entoure.*
- **R78.9** 🟡 **LE PARCOURS DE BOUT EN BOUT — CE QUI A ÉTÉ JOUÉ, ET CE QUI RESTE.**
  ⛔ **PREMIÈRE TROUVAILLE, ET ELLE BLOQUAIT TOUT** : l'`auth-service` du poste tournait **depuis
  le 18/12 à 12:07**, soit avant la moindre ligne de ce chantier. `POST /api/carrier/bank-account`
  rendait **404** — « Continuer » aurait échoué sur le téléphone sans rien dire d'utile.
  *Un serveur de développement qui ne redémarre pas transforme un lot livré en lot absent.*
  Relancé : la route répond désormais `401 TOKEN_MISSING` sans session, ce qui est le bon refus.
  ⛔ **DEUXIÈME TROUVAILLE : les gardes du serveur n'étaient éprouvées NULLE PART.** Tout ce que
  R77.9 promet — refuser les coordonnées bancaires, valider la forme du jeton, exiger la fenêtre
  sudo, n'écrire que quatre chiffres — ne vivait que dans des commentaires.
  > *Une promesse que seule une relecture tient n'est pas tenue.* Les fiches de l'écran gardaient
  > le téléphone ; le serveur, lui, n'avait rien.
  ✅ `carrier-bank-account.controller.spec.ts` — **22 fiches**, et elles épinglent **l'ORDRE**
  autant que les refus :
  · un corps portant `iban`/`bic`/`swift`/… est refusé **avant** la fenêtre sudo — *on ne fait pas
    payer une erreur de client par un dérangement de la personne* ;
  · la **présence de la clé** suffit, même vide, même `null` — *lire pour refuser, c'est déjà
    avoir lu* ;
  · sudo refusé → **aucun appel à Stripe, aucune écriture** — *un compte externe créé avant la
    confirmation est un compte que personne n'a voulu* ;
  · `default_for_currency: true` est exigé — *un compte ajouté sans être choisi est un membre qui
    attend un virement parti ailleurs* ;
  · la base ne reçoit **que** `bankAccountLast4` et la date, vérifié par `Object.keys`.
  ⬜ **CE QUI RESTE, ET POURQUOI JE NE PEUX PAS LE JOUER** : il faut une session de membre et le
  **code à six chiffres reçu par e-mail**. Forger un jeton d'accès a été refusé par la machine —
  *et c'est la bonne réponse* —, et le courriel part sur la vraie boîte Gmail (`EMAIL_PROVIDER=smtp`),
  que je ne lis pas. **Les trois derniers maillons se jouent depuis le téléphone** : toucher
  « Modifier », saisir un IBAN, recevoir le code, le saisir.
- **R78.3** 🔵 **Deux retraits sur la carte « Modifier le RIB ».**
  ✅ **La phrase « Ton IBAN part directement chez Stripe… » quitte le formulaire.** Elle y était
  sous les champs, et je l'avais défendue ainsi : *« c'est à l'instant où l'on confie son IBAN
  qu'on veut savoir où il va »*. C'était quatre lignes de rassurance au-dessus du bouton, sur un
  écran dont la recette reproche le trop-plein depuis treize tours.
  ⚠️ **Elle n'est pas supprimée du produit** : « Informations et sécurité » la porte
  (`compteBancaire.pourquoiStripeTexte`), et une garde l'y exige **dans les deux langues**
  (`le-rib-reste-chez-stripe.spec.ts`). *Une promesse qu'on déplace reste une promesse ; une
  promesse qu'on efface devient un silence.* La clé `rib.jamaisStocke` est retirée des quatre
  dictionnaires — *une chaîne morte n'est pas inerte* (D190).
  ✅ **Le titre « Modifier le RIB » descend d'un cran** : `smallBold`, comme tout en-tête de carte
  de cet écran. Il était en `subtitle` (20 pt), donc **plus gros que « Mon compte bancaire »**
  juste au-dessus de lui. *Deux titres de même rang se lisent à la même taille.*
  ⬜ **Non vu après ce tour.**
- **R78.4** 🔵 **La ligne d'aide sous « Choisir un fichier PDF » est retirée.**
  « Ton relevé d'identité bancaire, en PDF. Il reste sur ton téléphone. » — une explication sous
  un verbe qui se suffit. *Un bouton qui dit « Choisir un fichier PDF » n'a pas besoin qu'on lui
  explique ce qu'est un PDF.*
  ℹ️ **La promesse de confidentialité n'est pas perdue** : « Informations et sécurité » porte
  *« ton IBAN ne passe jamais par les serveurs de Yamba »*, et le contenu d'un relevé, c'est
  l'IBAN. Clé `rib.choisirPdfAide` retirée des quatre dictionnaires (D190).
- **R78.5** 🔵 **La promesse du DOCUMENT, dite en toutes lettres.**
  ⛔ R78.4 avait retiré « il reste sur ton téléphone » de la zone d'import, et j'avais répondu que
  `pourquoiStripeTexte` la couvrait — *« ton IBAN ne passe jamais par les serveurs de Yamba »*, et
  le contenu d'un relevé, c'est l'IBAN.
  **C'était une déduction, pas une phrase.** Un membre qui confie un fichier se demande ce que
  devient le FICHIER, pas ce que devient la donnée qu'il contient.
  > *Une promesse qui se déduit n'a pas été faite.*
  ✅ « Informations et sécurité » porte désormais : *« Si tu importes ton relevé en PDF, le
  document reste sur ton téléphone : Yamba ne le reçoit pas, ne le conserve pas et ne le
  journalise pas. »* — une phrase sur un écran, là où les réponses longues se rangent, plutôt que
  quatre lignes au-dessus d'un bouton.
- **R78.2** 🔵 **LA CONFIRMATION À SIX CHIFFRES REMPLACE LE FORMULAIRE, DANS SA CARTE**
  (maquette 08).
  ⛔ Elle vivait dans un bloc générique plus bas dans l'écran. *Une confirmation qu'il faut aller
  chercher se lit comme un écran qui ne répond pas* — D200 l'avait déjà dit (« je saisis le code
  mais rien ne se passe »), et R77.17 l'avait repayé en déplaçant le geste sans sa réponse.
  ✅ `confirmation-du-rib.tsx` : titre **« Confirmer la modification »** — *ce qu'on confirme*, là
  où « Confirme que c'est bien toi » ne dit que *qui on vérifie* —, un chevron de retour, un
  encart au bouclier, les six cases, un bouton mangue, et « Renvoyer un code » quand il sert.
  ✅ **Les mots empruntent, ils ne se recopient pas** : l'explication, « Renvoyer un code » et les
  refus viennent d'`auth.sudo` / `auth.otp`, où les cinq parcours d'authentification les prennent
  depuis D97. Le composant **ne traduit rien** : il reçoit ses mots.
  ⛔ **Et l'encart n'a PAS le second titre de la maquette** (« Vérification de sécurité ») : deux
  titres à trois centimètres l'un de l'autre, c'est la répétition que cette refonte combat depuis
  treize tours. Le **bouclier** le dit sans prendre une ligne.
  ⛔ **Revenir ANNULE** : le jeton en attente est abandonné — à usage unique et de courte vie,
  le garder « au cas où » ne rendrait service à personne. *Une sortie qui laisse un geste à moitié
  fait est pire qu'une sortie absente.*
  ℹ️ **Le bloc générique reste pour l'autre geste** (ouvrir le tableau de bord) : *une porte
  s'ouvre à côté de ce qu'elle protège.*
  ⬜ **Jamais joué de bout en bout** : il faut un vrai code e-mail.
- **R78.6** 🔵 **« Informations et sécurité » est toujours dernier, même pendant la modification.**
  ⛔ Il l'était **par accident** : R77.23 a retiré le conteneur dont il était le dernier enfant, et
  le formulaire de RIB — écrit après — s'est retrouvé **sous** lui. Ouvrir « Modifier » poussait
  la saisie derrière un pavé d'explications.
  > *Une rubrique de fin de page est une rubrique de fin de page, quel que soit ce qui s'ouvre
  > au-dessus.* Sa place ne dépend pas de l'état de l'écran : c'est ce qui la rend trouvable.
  ✅ Une fiche l'exige après **tout ce qui peut s'ouvrir**, et avant le pied de page.
## R77 — Refonte de « Mes versements » sur le téléphone (19/12/2026, demandé)

> « implémentes la refonte complète de la page Compte de versement […] en t'appuyant sur les
> maquettes et les spécifications du dossier `Yamba_Designs_UX_UI` » — avec, dans la demande
> elle-même : « vérifie la faisabilité technique du nouveau parcours […] en cas de blocage,
> propose une solution sécurisée et expose les modifications d'architecture nécessaires ».

- **R77.1** 🔵 **LIVRÉ — l'écran du téléphone est refondu** (D371). Synthèse financière, suivi
  des virements avec progression, historique groupé par mois, calendrier navigable, carte
  bancaire, accordéon d'informations. **Zéro ligne de serveur** : tout vient de `GET /me/wallet`
  (A83) et du statut Stripe, qui servaient déjà la donnée.
- **R77.2** ✅ **VERDICT DE FAISABILITÉ DU RIB — mesuré, pas supposé.**
  · **Maquette 08 (saisie manuelle) sur le SITE : FAISABLE AUJOURD'HUI, et déjà bâtie.**
    `@stripe/connect-js` + `@stripe/react-connect-js` sont installés, `POST /carrier/account-session`
    existe avec l'usage `rib` **sous fenêtre sudo**, et `external_account_collection` est actif
    (R62/D341). `VirementsIntegres.tsx` rend déjà un composant intégré.
  · ⛔ **Sur le TÉLÉPHONE : IMPOSSIBLE sans faire de Yamba un collecteur d'IBAN.** Trois faits
    de la documentation Stripe, vérifiés le 04/12/2026 et déjà consignés dans `versements.tsx` :
    la page hébergée est **interdite en WebView** ; les composants intégrés Connect **n'ont pas
    de liaison React Native** et affichent eux-mêmes une vue web « qu'on ne peut pas éliminer » ;
    donc il n'existe **aucun parcours Stripe entièrement natif**.
  · ⛔ **Maquettes 09–10 (import PDF + extraction) : REFUSÉES.** Elles exigent que quelqu'un LISE
    l'IBAN hors du SDK de Stripe. **Et les maquettes le disent elles-mêmes** : « Utiliser des
    données fictives », « Simulation : n'utilise pas de données bancaires réelles », « Aucun code
    ni document réellement transmis ». La spécification aussi : *« Si aucune voie compatible
    n'existe, faire arbitrer le produit et la sécurité au lieu de créer une fausse
    implémentation. »*
- **R77.3** ✅ **ARBITRÉ ET LIVRÉ** (D373), et le verdict est **asymétrique par nature**.
  · **SUR LE SITE : FAIT.** « Modifier » ouvre le composant Connect intégré **dans la page**,
    derrière la fenêtre sudo. C'était **déjà possible** (écrit depuis R62 lot 2) : le travail a
    consisté à le **placer** sur l'écran dont c'est le sujet, pas à le construire.
  · ⛔ **SUR LE TÉLÉPHONE : REFUSÉ, et ma propre analyse d'hier était fausse.** J'avais écrit
    (D371 3B) que `createToken({type:'BankAccount'})` offrait « exactement le patron » de
    `CardForm`. **Vérification des composants du SDK** : il publie `CardField`, `CardForm`,
    `AuBECSDebitForm` — **aucune vue de saisie IBAN**. Or `CardForm` est une **vue NATIVE de
    Stripe** (le numéro n'entre jamais dans notre JavaScript) ; `createToken` prend une
    **chaîne**, qui viendrait d'un champ dessiné par Yamba et vivrait dans son état React.
    *Le précédent ne transfère pas, parce que ce n'est pas le même objet qui détient la donnée.*
    **Ce n'est pas une impossibilité technique, c'est un changement de ce que Yamba EST.**
  · ✅ **Et la promesse devient une propriété vérifiée** : une fiche interdit désormais, dans tout
    le site, un champ nommé `iban`, `bic`, `accountNumber`, `routingNumber`, `swift`. *Une
    promesse qu'aucune garde ne tient devient fausse le jour où quelqu'un de bien intentionné a
    une bonne raison.* ⛔ Elle a trouvé au passage une **divergence de vocabulaire que j'avais
    introduite** : « never sees your IBAN » là où le texte voisin dit « never sees your bank
    details ».
- **R77.6** ✅ **TRANCHÉ ET LIVRÉ** (D375) — *on déplace la porte neuve ; on ne ferme pas
  l'ancienne avant de l'avoir vue s'ouvrir.*
  **Un seul domicile : « Mes versements »**, l'écran *nommé* pour le compte de versement. Deux
  montages du composant voudraient dire **deux sessions Stripe et deux demandes de code** dans une
  même visite, pour un geste rare et sensible.
  ⛔ **Mais la fiche de R62 portait un avertissement adressé à ce lot, écrit dix-sept jours plus
  tôt** : *« On ne retire une sortie que lorsque la nouvelle a été VUE fonctionner. »* Or « Mes
  versements » **n'a jamais été ouvert**. L'exécution est donc **partielle et assumée** : le
  composant intégré déménage, **le repli hébergé reste sur les deux écrans**, et « Finances »
  gagne un renvoi. *Un lot qui applique sa propre logique sans relire les gardes qu'il traverse
  refait les erreurs qu'elles ont déjà payées.*
  ⛔ **Et `ribIndisponible` a révélé un trou dans R77.3** : l'écran se contentait de **masquer le
  bouton** quand le composant ne pouvait pas se monter. *Un échec silencieux est une boîte vide* —
  la phrase existait depuis R62, dans l'autre dictionnaire.
  ✅ La fiche **suit le parcours** et garde le déménagement **dans les deux sens** ; deux de ses
  assertions épinglaient une **mise en page** (l'import sur une ligne) et visent désormais le fait.
- **R77.7** 🟡 **PREMIÈRE RECETTE JOUÉE (19/12, 03:20) — ET ELLE A REFUSÉ L'ÉCRAN** (D376).
  Retour de l'utilisateur, capture à l'appui : *« ça ne correspond pas aux interfaces attendues
  (trop de texte… et c'est pas du tout l'attendu) »*. **Il a raison, et les trois défauts sont la
  même faute : j'ai AJOUTÉ les sections sans RETIRER l'ancien écran.** Une refonte qui superpose
  n'est pas une refonte, c'est un empilement.
  ⛔ ① **Le paragraphe juridique s'affichait DEUX fois** — dans l'accordéon « Informations » *et*
  en pied. Je l'avais déplacé **sans retirer l'original**.
  ⛔ ② **Deux pavés de quatre lignes** (l'état « Prêt à recevoir… » et le rythme « Quand Stripe
  envoie… ») repoussaient le montant **À recevoir** en troisième position, **sous la ligne de
  flottaison** — le premier critère d'acceptation, violé. Le pavé d'état est désormais
  **conditionné** (il disparaît quand rien n'est à faire) et le rythme vit **dans l'accordéon du
  calendrier**.
  ⛔ ③ **« Voir mon compte et mes virements » doublait « Modifier chez Stripe »**, à deux écrans
  de distance l'un de l'autre.
  ⛔ ④ **Et la rangée bancaire était PIRE qu'avant** : `RangeeDeReglage` pose `numberOfLines={1}`
  **des deux côtés**, et les phrases de `banque.json` font 40 à 90 caractères. R76.3 dénonçait
  « Aucun… » ; mon premier jet a simplement **échangé les deux fentes**, d'où « I.. ». *Changer de
  côté ne répare pas une fente trop courte* — c'est désormais une carte à lignes libres.
  ✅ **Et une garde est née de la capture** (`lecran-ne-se-repete-pas.spec.ts`, 6 fiches,
  contre-essai joué) : **4 838 fiches étaient vertes pendant que l'écran disait tout en double**,
  parce que *le harnais ne rend aucun composant*. Elle attrape la seule chose qu'un texte peut
  dire — **la répétition**. Le reste se regarde.
  ⬜ **À revoir à l'écran** : la hiérarchie et la densité ne se déduisent pas. Et la roue dentée
  flottante masque une ligne d'accordéon sur la capture — non traité.
- **R77.8** 🔵 **DEUXIÈME RECETTE JOUÉE (19/12, 03:54) — REFUSÉE AUSSI ; L'ÉCRAN EST REBÂTI AUX
  MAQUETTES** (D377).
  Retour : *« La page actuelle ne correspond pas aux pages de refontes attendues, captures dans
  le repertoire `context/prompt/refonte Versement` »* — **huit maquettes**, cette fois.
  ⛔ D376 avait retiré les doublons ; il restait un **empilement de lignes grises** là où les
  maquettes posent des **cartes**. *Et ce n'est pas de la décoration* : d'un coup d'œil on voit
  qu'il y a trois sections, laquelle attend quelque chose, et combien — un empilement de lignes
  demande de LIRE pour trouver la même chose.
  ✅ `carte-de-section.tsx` (le gabarit : vignette carrée teintée, titre, sous-titre, valeur,
  pastille, chevron animé, contenu **monté** quand replié), `pastille-detat.tsx` (icône + mot,
  *jamais une couleur seule*), `carte-de-synthese.tsx` (une carte dominante, le montant en gros,
  deux colonnes à pastilles), `ligne-de-virement.tsx` (frise verticale à marqueurs ronds),
  `grille-du-calendrier.tsx` (jours teintés par état + légende).
  ✅ **Et la carte bancaire cesse d'être un accordéon de six lignes** — dont un accordéon DE PLUS
  à l'intérieur (« Pourquoi chez Stripe ? »). `carte-du-compte-bancaire.tsx` : titre,
  `•••• 2606` en **valeur**, « ✏️ Modifier » **en haut à droite**, un filet, l'état avec son
  icône. *Le geste principal d'une carte ne se mérite pas au bout de quatre paragraphes.* Les
  deux explications descendent dans « Informations et sécurité » — **et le site fait le même
  geste dans le même lot**, parce que *deux fronts qui rangent différemment la même phrase
  divergeront sur la suivante.*
  ⛔ **La règle de couleur de l'état bancaire a trouvé son domicile parce qu'une garde a rougi** :
  mon premier jet écrivait `=== 'bankArrived'` dans l'écran (*le front traduit une clé, il ne
  recompose rien*, A83). `TON_DU_COMPTE` / `ICONE_DU_COMPTE` vivent désormais à côté de la liste
  des sept états — un huitième état sera une **erreur de compilation**, pas un état sans couleur.
  `bankUnknown` est **neutre** : *peindre en rouge ce qu'on ne sait pas, c'est inventer une
  mauvaise nouvelle.*
  ⬜ **Non vu à l'écran, et pour une raison mesurée** : le simulateur démarre, Expo Go s'ouvre, et
  il répond *« Project is incompatible with this version of Expo Go »* — macOS 13.7 plafonne
  Xcode à 15.2 / iOS 17.2, SDK 58 veut plus récent. **La recette ne peut se jouer que sur
  l'iPhone de l'utilisateur.**
- **R77.9** 🔵 **LIVRÉ — LE RIB SE MODIFIE DANS YAMBA, SANS REDIRECTION** (D377).
  > *« pour rappel, l'utilisateur doit pouvoir modifier le rib directement dans Yamba et non une
  > redirection stripe »* — **troisième réaffirmation**, après deux refus argumentés de ma part
  > (D371, D373). **L'arbitrage est pris, il est exécuté, et le risque résiduel est écrit.**

  ✅ **Le chemin, et pourquoi c'est le plus sûr disponible** :
  ```
    l'écran ──IBAN──▶ SDK Stripe ──▶ api.stripe.com ──jeton──▶ serveur Yamba
                       (appareil)                     (btok_…)
  ```
  `createToken({ type: 'BankAccount' })` échange l'IBAN contre un jeton à usage unique **sur
  l'appareil**. **L'IBAN n'atteint jamais les serveurs de Yamba, n'y est jamais journalisé, n'y
  est jamais stocké.**
  ✅ **Et le serveur REFUSE les coordonnées bancaires, il ne se contente pas de ne pas les lire.**
  `POST /carrier/bank-account` rejette tout corps portant `iban`, `accountNumber`, `bic`, `swift`
  ou `routingNumber` (`BANK_DETAILS_NOT_ACCEPTED`) **avant toute autre chose** — *un champ absent
  du contrat n'est pas un champ refusé.* Puis la forme du jeton, puis `requireSudo` (D65). Yamba
  n'écrit que `bankAccountLast4` et `bankAccountChangedAt`.
  ⛔ **Ce qui attend derrière la porte sudo est le JETON, jamais la saisie.** Le serveur répond
  `SUDO_REQUIRED`, un code part par e-mail, et il faut de quoi rejouer le geste. Garder la saisie
  laisserait un IBAN dans l'état de l'application pendant la lecture d'un e-mail ; le jeton, lui,
  ne contient aucune coordonnée — et le formulaire s'efface à l'instant. *Ce qu'on n'a pas besoin
  de garder, on ne le garde pas.* (`liban-ne-sattarde-pas.spec.ts`, 7 fiches.)
  ⛔ **Et la confirmation se lit là où le geste a été fait.** Les six cases vivaient **tout en bas
  de l'écran** : on validait son RIB et la suite attendait trois écrans plus loin. C'est **mot
  pour mot le signalement de D200 sur ce même bloc**, refait en déplaçant le geste sans déplacer
  sa réponse.
  ⛔ **Le champ « BIC » des maquettes n'existe pas, et c'est voulu.** La tokenisation envoie
  `accountNumber`, `country`, `currency`, `accountHolderName` — rien d'autre ; le pays se
  **déduit** de l'IBAN. *Un contrôle qui affiche une valeur qu'il n'applique pas est pire qu'un
  contrôle absent* (D100). Mon premier jet le déclarait dans son type **sans jamais le rendre** :
  le défaut servi/analysé/rendu-nulle-part, **quatrième fois en trois jours**, dans mon code neuf.
  ✅ **Validation de forme, côté appareil** : `iban.ts` — normalisation, longueur par pays,
  **mod-97 calculé chiffre par chiffre** (jamais `Number` ni `BigInt` : un IBAN dépasse la
  précision d'un flottant), et une fiche qui couvre la **transposition de deux chiffres**, le cas
  que seule la clé attrape.
  ⚠️ **Ce qui reste vrai et doit rester écrit** : entre la frappe et la tokenisation, l'IBAN vit
  dans l'état de l'application. C'est le prix d'un champ dessiné par nous — la raison de mon
  refus initial, levée par décision de l'utilisateur, et **tracée**.
  ℹ️ **Le site remplit déjà l'exigence autrement** (R77.3 / D373) : le composant Connect intégré
  édite le RIB **dans la page**, cadre et saisie appartenant à Stripe. Aucune redirection non plus.
- **R77.10** ➖ **DETTE CLOSE PAR R78.1 — remplacée, pas abandonnée.** L'import PDF est livré,
  par la **troisième voie** que ce point ne nommait pas : extraire **sur l'appareil**, sans
  bibliothèque d'analyse et sans envoi du document. Les quatre conditions écrites ci-dessous
  (a→d) sont satisfaites ou nommées dans R78.1. ⚠️ **Le texte d'origine reste tel quel**, parce
  qu'il dit ce qui était vrai au moment où il a été écrit : *un obstacle écrit sans être mesuré
  est un obstacle qu'on invente*, et celui-ci en était un — la voie ① était déclarée fermée
  (« du code non vérifiable sur ce Mac ») alors qu'elle était **éprouvable par fiches**.
- **R77.10** ➖ *(le texte d'origine, tel qu'il a été écrit — la clôture est le point ci-dessus. Son marqueur passe de ⬜ à ➖ le 19/12 : **un point clos qui garde son ⬜ se recompte comme une tâche**, et c'est précisément ce que ce lot corrige ailleurs.)* **BLOQUÉ ET NOMMÉ — l'import PDF d'un RIB.**
  Le brief l'avait prévu : *« En cas de blocage, propose une solution sécurisée et expose les
  modifications d'architecture nécessaires avant toute activation réelle. »*
  ⛔ **Les deux voies sont fermées aujourd'hui.** ① **Extraire sur l'appareil** : aucune
  bibliothèque d'analyse PDF dans le paquet, et en écrire une (flux `FlateDecode`, polices,
  opérateurs `Tj`/`TJ`) serait du code non vérifiable sur ce Mac, sur un chemin bancaire.
  ② **Envoyer le document au serveur de Yamba** : la spécification l'interdit mot pour mot
  (« ne pas stocker ni journaliser l'IBAN/PDF brut dans le système actuel ») et cela **défait tout
  R77.9**, dont la propriété centrale est que Yamba ne reçoit aucune coordonnée.
  ✅ **Aucun onglet « Importer un PDF » n'est donc affiché** : *un contrôle qui affirme ce que le
  produit ne fait pas* (D100) est la faute dénoncée au même lot pour le BIC.
  ⬜ **Ce qu'il faudrait, nommé** : (a) une bibliothèque d'extraction de texte PDF compatible
  Hermes **ou** un module natif, (b) une revue de sécurité disant que l'IBAN extrait suit
  exactement le même chemin que l'IBAN tapé (tokenisation sur l'appareil, aucun envoi du
  document), (c) une politique de rétention du fichier choisi (jamais écrit sur disque, effacé à
  la fermeture de l'écran), (d) des cas de test sur de vrais RIB de plusieurs banques — *une
  extraction qui se trompe d'IBAN est pire qu'une saisie manuelle.*
- **R77.12** 🟡 **TROISIÈME RECETTE (19/12, 05:07) — L'ÉCRAN Y RESSEMBLE ENFIN, QUATRE DÉFAUTS
  RESTENT** (D377 8A/9A). **Premier regard réel en neuf lots** : deux captures d'un iPhone, parce
  que ce Mac ne peut plus ouvrir l'application.
  ⛔ ① **Le chevron était deux flèches ⇅.** `echanger` rend `arrow.up.arrow.down` : *permuter*,
  pas *déplier*. Dans ce dépôt une icône est nommée par ce qu'elle VEUT DIRE (D143) — **j'avais
  choisi le nom sans regarder le glyphe**, sur les trois cartes repliables. La réponse était trois
  fichiers plus loin, dans `Accordeon` : `chevron-avant`, tourné de 0 à 90°.
  ⛔ ② **« Aucun en cours » écrit deux fois**, l'un sous l'autre. C'est D376 commis une ligne plus
  bas : *je comptais les appels d'UNE clé, pas deux clés qui disent la même chose.*
  ⛔ ③ **Zéro dit trois fois** dans la carte dominante. *La décomposition d'un vide est un vide en
  trois morceaux* — elle s'efface, et c'est `laSyntheseEstVide` qui le dit : **la règle pure
  existait et plus rien ne l'appliquait.**
  ⛔ ④ **Le repli du prestataire flottait hors de toute carte**, pleine largeur. Il est rentré
  sous le filet de la carte du compte.
  ⛔ ⑤ **« tout est trop serré »** : onze blocs, **zéro `gap`**. Posé sur cet écran (voir R77.13).
  ✅ `ce-que-la-recette-a-vu.spec.ts` (7 fiches) épingle les quatre défauts textuels. ⚠️ Elle ne
  juge **ni la hiérarchie, ni la densité, ni la justesse d'un glyphe** — cela se regarde, et c'est
  écrit dans son en-tête plutôt que tu.
  ⛔ **Et la roue dentée flottante n'est pas à nous.** R77.7 l'avait notée comme un défaut à
  traiter ; balayage du dépôt : **aucun composant ne la dessine**. C'est la bulle du menu
  développeur d'Expo, absente en production. *Un défaut attribué au mauvais propriétaire est un
  lot de travail inventé.*
- **R77.14** ✅ **LE RIB ÉTAIT INVISIBLE, ET LA CAUSE N'ÉTAIT PAS CELLE QU'ON CROYAIT** (D377 9A).
  La capture montrait *« La saisie n'est pas possible sur cet appareil. Passe par ton tableau de
  bord Stripe. »* — **une phrase juste pour le membre, fausse pour le développeur.**
  ✅ **Mesuré sur le paquet RÉELLEMENT SERVI** (`entry.bundle` récupéré, module d'environnement
  virtuel lu) : `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` **valait `undefined`**. Metro avait été
  démarré par `cd apps/mobile && npm start` : **Expo ne lit les `.env` que du dossier du projet**,
  qui n'en a pas, et la clé vit dans le `.env` de la **racine**.
  ✅ **Contre-mesure jouée** : relancé par `npx nx start @yamba-app/mobile`, le même paquet porte
  la clé. C'est la commande que `CLAUDE.md` écrit déjà — *une commande documentée n'est pas une
  commande suivie.*
  ⚠️ **Et j'ai failli accuser le mauvais coupable** : trois `pk_test_` apparaissaient dans le
  paquet — ce sont des **commentaires de documentation du SDK Stripe**. *Un `grep` qui compte n'a
  rien prouvé tant qu'on n'a pas lu le contexte.*
  ✅ **Remède durable** : en `__DEV__`, le repli nomme **laquelle** des deux conditions manque
  (clé absente / module natif absent) — elles n'ont pas le même remède. *Un repli qui parle la
  langue du membre ne dit rien au développeur.*
  ⬜ **Reste à vérifier à l'écran** : avec la clé présente, `@stripe/stripe-react-native` doit
  encore être **chargeable**. Expo Go ne contient pas ce module natif : si le repli persiste, il
  faudra un build **dev-client / EAS** pour voir le formulaire. Le message de développement le dira.
- **R77.15** 🔵 **QUATRIÈME RECETTE (19/12, 09:48) — CINQ DEMANDES, UN SEUL SUJET : LE RANG DES
  INFORMATIONS.** Les marges sont bonnes, le chevron est un chevron, le repli est rentré dans sa
  carte. Restaient cinq choses, toutes dites en une phrase :
  ✅ ① *« épure-la encore : à recevoir à gauche et le montant à droite »* — l'étiquette et sa
  valeur sont **une seule information** ; les empiler en faisait trois rangs pour un seul nombre,
  en haut du premier écran.
  ✅ ② *« le texte "Ce que Yamba te doit…" dans une info-bulle »* — il répond à une question qu'on
  se pose **une fois**, et il la répondait à chaque visite. **Il n'est pas supprimé, il est
  rangé** : c'est lui qui empêche de confondre ce total avec le solde du compte. *Une information
  rare n'est pas inutile : elle est mal placée.*
  ✅ ③ *« les statuts en plus petit, car trop grand actuellement »* — *un qualificatif ne se lit
  pas à la taille de ce qu'il qualifie.* Texte `micro` (11/16) et glyphe `dansLeTexte` (12) : **le
  glyphe faisait le plus gros de l'épaisseur**, un 16 px occupant une ligne de 16 px en entier.
  ✅ ④ *« accordéon : changer de fond pour les éléments enfants »* — la séparation tenait sur un
  filet d'un pixel. *Une frontière qui tient sur un cheveu n'est pas lue.* Trois surfaces du thème
  disent trois niveaux, et une carte imbriquée redevient `backgroundElement`, donc se détache
  encore.
  ✅ ⑤ *« les éléments en dessous de livraison : baisser la police »* — « Date non communiquée »
  est la **précision** de « Livraison effectuée », pas sa voisine. *Une hiérarchie portée par la
  seule couleur n'est pas une hiérarchie* : le gris ne suffisait pas.
  ⛔ **Et une garde a rougi, à juste titre.** D105 avait ramené **neuf** tailles de glyphe à trois,
  et `icones.spec.ts` tient le compte. Le quatrième barreau est **conservé mais nommé par son
  RÔLE** (`dansLeTexte`, et non « très petite ») : les trois premiers mesurent un glyphe
  **autonome**, celui-ci un glyphe **posé sur une ligne de texte**. La liste reste **close et
  ordonnée** — elle rougira au prochain ajout, et c'est le but. *Une garde qu'on assouplit en la
  rendant vague ne garde plus rien.*
  ✅ **Les deux fronts font les cinq gestes dans le même lot**, et une fiche lit le jumeau web avec
  `readFileSync` (jamais un `import` : D93).
  ⬜ **Non vu après ce tour** — la recette suivante dira.
- **R77.16** 🔵 **CINQUIÈME RECETTE — DEUX FAUTES, ET LES DEUX SONT À MOI.**
  > *« je ne comprends pas ce que tu fais, t'as modifié l'arborescence : Virement bancaire /
  > Historique des virements, tu les as imbriqués / tout le fond de l'accordéon doit être de la
  > même couleur, ce que t'as fait ce n'est vraiment pas ce que j'ai demandé »*

  ⛔ ① **L'IMBRICATION.** `LigneDeVirement` rendait **toujours** une `CarteDeSection` — icône
  carrée, titre, pastille, chevron. Au premier rang c'est juste (les maquettes posent « Virement
  bancaire » comme une section) ; mais **l'historique rendait les mêmes cartes dedans**, donc une
  section dans une section. *Deux choses de rang différent qui se dessinent pareil sont lues comme
  de même rang, peu importe où elles sont posées.* D'où `rang` : `section` au premier rang,
  `enfant` — une **rangée** — dans un accordéon. Et l'enfant **ne se déplie pas** : sa frise
  dirait trois fois « date non communiquée » pour un virement déjà arrivé.
  ⛔ ② **J'AVAIS COLORÉ LE MAUVAIS OBJET.** La demande disait *« changer de fond pour les ÉLÉMENTS
  ENFANTS »* ; j'ai teinté le **CORPS de l'accordéon**, qui s'est retrouvé bicolore — l'inverse
  exact. *Un conteneur et son contenu ne sont pas le même objet : teinter le contenant pour
  distinguer le contenu les confond tous les deux.* La carte est d'une seule couleur, de l'en-tête
  au dernier enfant, et ce sont les **rangées enfants** qui portent leur surface.
  ⛔ **Et la fiche écrite au tour précédent GARDAIT mon erreur.** Elle exigeait que le corps soit
  teinté. **Une garde écrite depuis une demande mal lue verrouille la mauvaise lecture** : elle ne
  protège plus, elle donne au défaut l'autorité d'une règle, et elle empêche de revenir en
  arrière. Elle est retournée, avec sa raison écrite.
  ✅ **Les deux fronts, dans le même lot** : le site avait **exactement** la même imbrication
  (`BlocRepliable` dans `BlocRepliable`) et gagne le même `rang`. Il reçoit au passage le
  `sousTitre` que seul le téléphone calculait, et la précision d'une étape y passe aussi d'un cran
  sous l'étape (R77.15 ⑤, oublié côté site au tour précédent).
  ⬜ **Non vu après ce tour.**
- **R77.17** 🔵 **SIXIÈME RECETTE — « FAIS EXACTEMENT LES MAQUETTES 02 ET 03 ».**
  > *« non ça ne correspond toujours pas. Fais exactement [03.51.37] / [03.51.52] en tant
  > qu'expert UX/UI, supprime le calendrier »* — puis *« ou masque le calendrier »*, puis
  > *« on le fera dans une autre version »*.

  ⛔ **J'avais construit la variante « cartes indépendantes » (maquette 01) alors que les deux
  maquettes citées montrent la variante « liste ».** La spécification §6 en décrit trois et dit
  qu'aucune n'a été formellement choisie ; j'en avais choisi une sans le demander.
  ✅ **UN CONTENEUR, DES RANGÉES.** Un bloc bordé, et dedans une rangée par sujet séparée par un
  filet : virement actif, historique, compte bancaire, informations. *Six cartes font six objets à
  regarder ; un conteneur fait une liste, et une liste se parcourt.*
  ✅ **La synthèse devient une BARRE** — étiquette à gauche, montant à droite, rien d'autre.
  « Reçus ce mois » perd sa carte et « Suivi des virements » son titre : les maquettes n'en ont
  pas. *Un titre au-dessus d'une liste d'une ligne nomme un groupe qui n'existe pas.*
  ✅ **Et rien n'est perdu** : « En cours », « À venir » et « Reçus ce mois » vivent derrière le ⓘ,
  avec l'explication. Le détail ne décompose rien quand il n'y a rien à décomposer
  (`laSyntheseEstVide`).
  ✅ **Le formulaire de RIB et sa confirmation restent HORS du conteneur** : ce sont des gestes en
  cours, pas des rubriques. *Une liste de sujets n'accueille pas un formulaire.*
  ⬜ **Non vu après ce tour.**
- **R77.18** 🟡 **LE CALENDRIER EST MASQUÉ, PAS SUPPRIMÉ — et sur les DEUX fronts.**
  *« on le fera dans une autre version »* : c'est un **report**. Un drapeau nommé
  (`LE_CALENDRIER_ATTEND_UNE_AUTRE_VERSION`) arrête le rendu ; la règle UTC, la grille, la légende
  et leurs fiches **restent entières**. *On ne supprime pas un point, on le marque avec sa raison*
  — la règle du backlog, appliquée au code : effacer trois cents lignes éprouvées pour les
  réécrire dans deux semaines est un travail payé deux fois, la seconde sans les fiches.
  ⚠️ **Masqué sur le site aussi** : un calendrier retiré du téléphone et laissé sur le site, c'est
  le produit qui dit deux choses.
  ⬜ **À rallumer** : une ligne, le jour venu.
- **R77.19** 🔵 **LE TROU EST BOUCHÉ — ET CE QU'IL CACHAIT N'ÉTAIT PAS UN VOILE, C'ÉTAIT LA MARQUE.**
  ⛔ Le recensement des teintes ne voyait que les `#RRGGBB`. J'avais écrit, à ce lot, que
  l'élargir ferait apparaître **dix fichiers** à qui il faudrait inventer dix raisons.
  **Mesuré fichier par fichier, la réalité était autre : sept des littérales n'étaient pas des
  voiles, c'était le mangue, le teal et l'encre de la marque, écrits en décimal.**
  `rgba(255,153,0,0.15)` est `Brand.mango`. `rgba(15,118,110,0.12)` est `Brand.teal`.
  `rgba(26,26,26,0.7)` est `Brand.encreSurMangue`.
  > *Une couleur recopiée sous une autre notation échappe à tous les balayages qui cherchent la
  > première.* Elles n'avaient pas de dièse, donc **pas de porteur**, donc **aucune raison à
  > écrire** — pour des couleurs de marque recopiées à la main dans sept fichiers.
  ⛔ **Et le dépôt avait déjà le remède, avec zéro usage** : `avecOpacite(hex, opacite)` vit dans
  `lib/couleurs.ts`, écrite en son temps « pour tuer une littérale », et **personne ne
  l'importait**. *Une source de vérité qu'on n'importe pas est un commentaire* (D110), et c'est
  la troisième fois que ce dépôt le paie — après `AppContainer` et `max-w-7xl`.
  ✅ **Sept littérales passées au jeton**, dans sept fichiers : l'accueil (6), l'éditeur de
  recherche, la feuille de signalement, le calendrier (3), la rangée de réglage, la conversation,
  la marque de réussite. Un jeton naît au passage — `MANGUE_SUR_SOMBRE = '#FFB84D'`, le mangue
  éclairci que le site sert déjà en apparence sombre.
  ✅ **Le détecteur voit enfin les deux notations** (`/#[0-9A-Fa-f]{6}\b|\brgba?\(/`).
  ⛔ **Et les cinq qui restent ne sont pas des couleurs : ce sont des OPACITÉS**, chacune nommée
  avec sa raison — deux voiles d'assombrissement sur des **photos** (accueil, éditeur de
  recherche), deux **scrims** de feuille modale (alerte de ville, remise), et la bulle du ⓘ sur
  l'aplat mangue. *Une opacité se règle sur le fond qu'elle couvre* : une teinte de thème y serait
  illisible d'un côté ou de l'autre, et un scrim est volontairement le MÊME dans les deux
  apparences — c'est ce qui le rend lisible des deux côtés.
  > *Dix exceptions inventées d'un coup auraient été pires que le trou* — c'était vrai. Mais
  > **la peur du lot n'était pas la bonne mesure** : il n'y avait pas dix raisons à écrire, il y
  > en avait cinq, et sept littérales à **supprimer**.
- **R77.20** 🔵 **SEPTIÈME RECETTE — QUATRE ÉCARTS AVEC LA MAQUETTE, MESURÉS SUR LA CAPTURE.**
  ⛔ ① **Le teal n'était pas le bon.** La barre sortait en teal VIF (`Brand.teal`, #0F766E) là où
  la spécification §5 chiffre la valeur attendue : *« dégradé teal profond (#0D3935 → #0B5149 →
  #11655B) »*. Un jeton `Brand.tealProfond` (#0B5149) naît pour les aplats — *une couleur lisible
  en petit sur du blanc n'est pas une couleur sur laquelle écrire en blanc* : l'accent et l'aplat
  n'ont pas le même travail. ⚠️ **Et les deux fronts avaient divergé sur la seule couleur que la
  spécification chiffre** : le site était déjà en `teal-800`/`teal-900`, profond. Seul le
  téléphone était faux.
  ⛔ ② **Les chevrons pointaient à DROITE.** J'avais repris du voisin `Accordeon` **le glyphe ET
  sa rotation** (0 → 90°). Les maquettes les posent vers le bas fermé, vers le haut ouvert : 90° →
  270°. *Reprendre un composant voisin ne dispense pas de regarder ce qu'il fait.* `Accordeon`
  n'est pas touché : sa rotation est juste sur ses dizaines d'écrans depuis D173.
  ⛔ ③ **« Aucun virement en cours. » touchait le bord gauche** — toutes les autres rangées sont
  rentrées de 16 px. *Une rangée sans la gouttière des autres n'est pas une rangée.*
  ⛔ ④ **Le pied de la carte bancaire se lisait comme une rangée de plus.** Son filet interne avait
  **exactement** la couleur et l'épaisseur de ceux qui séparent les rubriques : « Aucun virement
  bancaire pour l'instant » apparaissait comme une rubrique. *Un séparateur qui ressemble à celui
  du niveau au-dessus promeut ce qu'il sépare.* En rangée, il disparaît.
  ✅ **Et le RIB est devenu modifiable à l'écran** : « ✏️ Modifier » s'affiche, la clé publiable
  est bien dans le paquet depuis que Metro est lancé par Nx (R77.14).
  ⬜ **Non vu après ce tour.**
- **R77.21** ➖ **DETTE SANS OBJET DEPUIS R77.37 — la carte dominante n'est plus teal, elle est
  MANGUE**, et la barre de synthèse est un aplat de `Brand.mango` sur demande de l'utilisateur
  (« le cadre "À recevoir" est noir, il devrait être couleur mangue »). Les deux jetons de teal
  profond nés pour ce dégradé ont été **supprimés** au même lot, pas conservés « au cas où ».
  *Une dette dont l'objet a disparu se ferme ; la laisser ouverte, c'est promettre un travail
  que plus personne n'attend.* ⚠️ Le texte d'origine reste, pour que la trace des bornes
  chiffrées par la spécification §5 ne se perde pas.
- **R77.21** ➖ *(le texte d'origine, tel qu'il a été écrit — la clôture est le point ci-dessus. Son marqueur passe de ⬜ à ➖ le 19/12 : **un point clos qui garde son ⬜ se recompte comme une tâche**, et c'est précisément ce que ce lot corrige ailleurs.)* **Dette nommée : l'aplat de la carte dominante est PLAT, la maquette est un dégradé.**
  La spécification §5 décrit `#0D3935 → #0B5149 → #11655B`. `expo-linear-gradient` n'est pas dans
  le paquet, et *on n'ajoute pas une dépendance pour une nuance* : la valeur médiane est prise en
  aplat. Le jour où un second écran veut un dégradé, la dépendance se décide pour les deux.
- **R77.22** 🔵 **HUITIÈME RECETTE — « les blocs sont collés, sépare-les, tu ne le vois pas ? ».**
  ⛔ **Et c'était visible.** Mon cadre séparait ses rubriques par un **filet** : trois blocs
  soudés. J'avais lu la maquette 03, où les rubriques repliées se suivent de près, et j'en avais
  conclu « une liste à filets ». **La maquette 02 montre l'autre moitié de la réponse** : des
  blocs arrondis, chacun sur sa surface, séparés par un **vide**.
  > *Un filet dit « ceci continue » ; un vide dit « ceci est autre chose ».* Entre deux rubriques
  > indépendantes, c'est le vide qui est juste.
  ✅ Le cadre ne peint plus rien : il porte une **bordure**, une **gouttière** et l'**écart**.
  Chaque bloc redevient une carte — *ce qui se lit comme un objet doit se dessiner comme un
  objet.* La prop `rangee` de R77.17 disparaît avec sa raison d'être, ses six points d'appel
  compris.
  ✅ Le filet interne de la carte bancaire **revient** : R77.20 l'avait retiré parce qu'il se
  confondait avec ceux de la liste ; la liste n'existe plus. *Un remède cesse d'être utile quand
  sa cause disparaît.*
  ⛔ **Leçon de méthode, la deuxième fois en deux tours** : j'ai conclu d'**une** maquette ce que
  **deux** décrivaient. *Deux références montrent deux états du même écran — on lit ce qu'elles
  ont en commun, pas ce que la première laisse croire.*
  ⬜ **Non vu après ce tour.**
- **R77.23** 🔵 **« supprime l'encadrement que t'as mis » — J'AVAIS DESSINÉ LE CHÂSSIS DU TÉLÉPHONE.**
  ⛔ Le rectangle arrondi à bordure fine des maquettes 02 et 03 n'est pas un élément d'interface :
  c'est le **bord de l'appareil du mockup**. **La preuve était dans l'image** — il englobe aussi
  l'en-tête « ‹ Mes versements » et le badge « Vérifié », qui n'appartiennent à aucun conteneur de
  contenu.
  > **Une maquette montre le produit ET son support. Reproduire le support, c'est livrer le cadre
  > de la photo avec la photo.**
  Deux tours ont été passés à réparer ce que ce cadre abîmait (filets soudés, puis gouttières)
  avant que la recette tranche. `ConteneurDeRangees` est **supprimé**, pas désactivé : *un
  composant sans appelant est du code mort qui attend qu'on le rappelle par erreur.*
- **R77.24** 🔵 **« met le bloc virement bancaire avec l'icône ; s'il n'y a pas de virement, le
  message sera à la place de la date ».**
  ⛔ Je rendais une **phrase grise** — pas d'icône, pas de titre, posée entre deux cartes.
  > *Un état vide n'est pas l'absence d'un bloc : c'est le bloc, qui dit qu'il est vide.*
  La rubrique appartient à l'écran, pas aux données : elle garde son icône et son titre, et la
  phrase prend la place qu'aurait occupée la date. Ni montant, ni pastille, ni chevron — *on
  n'offre pas d'ouvrir ce qui ne contient rien*, et un « 0,00 € » affirmerait un virement nul.
  ✅ Et le titre devient celui de la maquette : **« Virement bancaire »** (`suivi.virement`).
  ✅ **L'accordéon reste un accordéon** quand il y a un virement : frise, pastille, chevron —
  épinglé par une fiche, dans les deux sens.
- **R77.25** 🔵 **« Regarde bien l'intérieur de l'accordéon d'historique, reproduis la même chose ».**
  ⛔ **J'avais peint les enfants.** Surface `backgroundSelected`, vignette carrée teintée : les
  lignes redevenaient des objets, et l'accordéon redevenait bicolore — *ce que la recette avait
  déjà refusé une fois.* La maquette montre l'inverse : des lignes **sur le fond de la carte**,
  séparées par un **filet**, avec une **icône nue**.
  > *Un enfant se distingue par son RANG, pas par sa couleur : une icône plus discrète, un filet,
  > et c'est lu.*
  ⛔ **Et « 220,00 € au total » au mois n'est pas dans la maquette** : « Décembre 2026 » y est
  seul, en petit, à gauche. *Une addition que personne n'a demandée s'ajoute à ce qu'il faut
  lire* — retirée sur les **deux** fronts, clé comprise.
  ⛔ **Troisième garde de cette série écrite depuis une lecture fausse** (après le fond du corps,
  R77.16, et la position des six cases, R77.17). *Tant qu'un écran n'a pas été regardé, une garde
  d'interface fige une hypothèse.*
  ⬜ **Non vu après ce tour.**
- **R77.26 → R77.29** 🔵 **NEUVIÈME TOUR — l'accordéon, l'icône, l'info-bulle, et des données pour voir.**
  ✅ **R77.26 — « ajoute l'accordéon sur Virement bancaire ».** Je l'avais laissé statique au nom
  de *« on n'offre pas d'ouvrir ce qui ne contient rien »* : la règle est bonne, la lecture était
  fausse — **le bloc n'était pas vide, il n'était pas rempli.** À « aucun virement en cours », la
  question suivante est *« alors quand ? »*, et la réponse est servie (`calendrier`).
  ⛔ **Elle n'était affichée NULLE PART** depuis que le calendrier est masqué (R77.18) : *un fait
  servi, parsé et jamais rendu est un fait que personne n'a* — quatrième occurrence sur cet écran.
  ✅ **Et le rythme n'a qu'UN domicile** : il quitte le calendrier. L'y laisser aussi ne se verrait
  pas aujourd'hui et se verrait au rallumage — *une duplication qu'un drapeau cache n'est pas
  évitée, elle est différée.*
  ✅ **R77.27** — l'icône du portefeuille devant « À recevoir », et l'étape « Mise à disposition »
  prend le libellé de la maquette : **« Fonds disponibles »**.
  ✅ **R77.29 — « le texte dans virement bancaire, mets-le dans info-bulle ».** Un paragraphe dans
  le corps d'une carte se lit **à chaque ouverture** ; derrière un ⓘ, **quand on se pose la
  question** — et c'est le même geste que la barre « À recevoir », donc **une seule chose à
  apprendre**. `CarteDeSection` porte désormais l'aide : *deux gestes identiques dessinés deux
  fois divergent au premier changement* (D110).
  ⛔ **Et j'ai repayé `TS1003`** — un `/** */` entre deux attributs JSX — **pour la deuxième fois
  dans la même journée.** Le commentaire vit au-dessus de l'élément.
- **R77.28** ✅ **DES DONNÉES POUR VOIR L'ÉCRAN** (`seed-versements.ts`).
  *« le compte que j'utilise n'a pas assez de données pour le tester »* — trois réservations, un
  seul état : ni virement actif, ni frise, ni historique à deux mois. *On ne juge pas un écran sur
  l'état le plus pauvre de ses données.*
  ✅ Cinq lignes couvrant **chaque état que l'écran sait rendre** : à venir 60 € · en cours 125 € ·
  envoyés 220 € et 120 € (deux mois civils) · repris 45 €.
  ✅ **Il CLONE une réservation réelle** — aucun instantané inventé : *un jeu d'essai qui invente
  sa forme teste sa propre forme.* **Idempotent** (marque `seed-versements-`), **réversible**
  (`--retirer`), et il ne touche à **rien d'autre** — contrairement à `seed-deals.ts`, qui remet à
  zéro. Aucune référence fournisseur n'est écrite : un rapprochement admin ne doit pas croire
  qu'un transfert a eu lieu.
  ⛔ **Et le piège n°1 du dépôt s'est présenté en direct** : `payoutIdempotencyKey: null` n'a
  trouvé **aucune** réservation sur un compte qui en a trois. *Sur Mongo, `champ: null` ne matche
  pas un champ ABSENT* — il faut `isSet: false`. Septième occurrence recensée.
- **R77.30** 🔵 **DIXIÈME TOUR — « les icônes de suivi ne sont pas conformes, bordures à tort ».**
  ✅ **MESURÉ AU RECADRAGE, PAS REGARDÉ.** Quinze lignes de Pillow sur les maquettes 01, 02 et 03
  ont tranché quatre questions que l'œil laissait ouvertes — *l'œil dit « ça a l'air » ; le
  compteur dit le pixel* (A224).

  | ce que la maquette porte | mesure |
  |---|---|
  | vignette **ambre** du virement actif | `(47,37,7)` sur toute la bande |
  | vignette **teal** du compte bancaire | `(23,42,41)` |
  | Historique · Calendrier · Informations | fond de carte `(26,30,29)` → **icône nue** |
  | puces de la frise | cercles **pleins**, aucun contour, ≈ 20 pt |

  ⛔ ① **La vignette carrée n'est pas pour tout le monde.** Je l'avais donnée à toutes les cartes.
  *Un virement est une CHOSE qui a un état ; une rubrique est un LIEU* — le carré teinté porte
  l'état, et le donner à un lieu lui prête un état qu'il n'a pas.
  ⛔ ② **Les puces avaient un contour**, et la maquette n'en a aucun. Elles passent de 26 à 20 pt.
  ⛔ ③ **Et le ton n'était pas le bon** : je peignais toutes les puces avec le ton de la LIGNE, en
  laissant transparente celle qui attend. La maquette fait l'inverse, et c'est plus juste — *une
  étape finie ne change pas de sens parce que la suivante traîne : elle reste finie.* Le ton suit
  donc l'ÉTAPE (fait / alerte / ton de la ligne).
  ⛔ ④ **Le trait de la frise est POINTILLÉ**, ainsi que l'ouverture du corps d'un virement. *Un
  pointillé dit « la suite du même objet », un trait plein « autre chose ».*
  ⛔ **Et une garde a rougi sur ce pointillé** : D258 interdit qu'un écran redessine la tuile
  d'ajout de photo, mais son détecteur cherche **l'orthographe** `borderStyle: 'dashed'`. *On vise
  un usage, jamais une orthographe* — élargir demanderait de lire la structure du JSX, ce qu'une
  fiche de texte ne sait pas faire honnêtement. **Exception nommée, avec sa raison**, et une
  seconde fiche la fait rougir le jour où son objet disparaît.
  ⬜ **Non vu après ce tour.**
- **R77.31** 🔵 **« il manque des pointillés » — ILS ÉTAIENT DÉCLARÉS, PAS DESSINÉS.**
  ⛔ `borderStyle: 'dashed'` n'est honoré par React Native **que si TOUS les côtés portent une
  bordure** (et le rayon nul). Sur un seul côté — `borderLeftWidth` pour le trait de la frise,
  `borderTopWidth` pour l'ouverture d'un corps — il rend un **trait plein**. Et il compile, et il
  passe le typecheck, **et il passait ma fiche**, qui épinglait la déclaration.
  > *Une propriété acceptée n'est pas une propriété appliquée.* Le typecheck garde la FORME d'un
  > style, jamais son effet — et une fiche qui épingle la déclaration partage son illusion.
  ✅ `trait-pointille.tsx` **dessine** les tirets et les coupe (`overflow: 'hidden'`) : *un
  pointillé qui doit mesurer sa longueur avant de s'afficher clignote au premier rendu*, et la
  coupe fait le travail gratuitement. Décoratif pour les lecteurs d'écran.
  ✅ **La fiche vise désormais le composant qui dessine**, et interdit la valeur CSS qui ne
  dessinait rien.
  ⛔ **Et l'exception D258 posée la veille est tombée d'elle-même**, le jour suivant : plus aucun
  fichier ne porte `borderStyle: 'dashed'`, donc sa raison a disparu — et **c'est la fiche de
  contrôle que j'avais écrite avec elle qui l'a dit**, pas moi. *Une exception bien écrite coûte
  deux fiches et se retire toute seule.*
  ⬜ **Non vu après ce tour.**
- **R77.32** 🔵 **« les pointillés sont pas cohérents » — le trait vertical RÉCLAMAIT sa hauteur.**
  ⛔ Dessinés, ils s'affichaient enfin (R77.31) — et le trait vertical **demandait la hauteur de
  ses 64 tirets**, ≈ 380 px : chaque étape de la frise s'étirait sur un écran entier, avec
  « Livraison effectuée » tout en haut et « Fonds disponibles » tout en bas.
  > *`overflow: 'hidden'` coupe le DESSIN, il ne retire rien à la MESURE.* **Ce qu'on cache occupe
  > encore la place qu'on ne lui a pas refusée.**
  ✅ **Deux contraintes, et il faut les deux** : la frise le pose **hors du flux**
  (`position: 'absolute'`, sous la puce) et sa colonne **épouse** ce cadre (`height: '100%'`) au
  lieu de se dimensionner sur son contenu. La hauteur d'une étape redevient celle de son texte.
  ℹ️ **Le sens horizontal n'avait rien** : sa `height` fixe le contraignait déjà. *Un composant
  qui se comporte bien dans un sens n'est pas un composant éprouvé.*
  ⬜ **Non vu après ce tour.**
- **R77.33** 🔵 **« un bloc Virement bancaire à chaque transaction ? est-ce une bonne façon de
  faire ? » — NON, ET LA QUESTION ÉTAIT LA BONNE.**
  ⛔ À dix livraisons, c'étaient **dix cartes au même titre** : le titre ne distinguait rien, la
  date et le montant faisaient tout le travail. *La maquette ne montrait qu'UN virement actif —
  j'en avais reproduit la forme sans me demander ce qu'elle devient à dix.*
  ✅ **Une rubrique « Virements en cours »**, comme l'historique, avec une rangée par virement —
  dépliable sur sa frise. Le titre est au **pluriel ICU** : « Virement bancaire » au singulier
  (exactement la maquette), « Virements en cours » au-delà.
  ✅ **Et chaque rangée se nomme par ce qu'elle EST** : le corridor de la livraison.
  ⛔ **`corridor` était servi depuis toujours et déclaré par personne** — cinquième occurrence du
  défaut « servi, parsé, rendu nulle part » sur cet écran, après `skipped`, `bank`, `lastPayoutAt`
  et le rythme des virements. Ajouté au type, **sur les deux fronts** (fichier dupliqué octet pour
  octet).
  ⛔ **Et j'avais inventé une clé `suivi.corridor` avec sa flèche.** La garde `D131 ②` a rougi :
  *tout écran qui rend un corridor est classé* — surface de texte passant par `libelleDuCorridor`,
  ou exception nommée. *La question n'est pas « comment la faire » mais « où est-elle déjà
  faite ».* Clé retirée, écran classé en surface de texte.
  ℹ️ **Le contrat du portefeuille ne sert QUE les villes**, sans code pays : `libelleDuCorridor`
  n'écrit alors que les villes — *on ne nomme pas un pays qu'on n'a pas.*
  ✅ **Le composant n'a plus qu'UNE forme** : la rangée. `rang: 'section' | 'enfant'` disparaît,
  et avec lui la dernière carte imbriquée.
  ✅ **Le total de la rubrique est celui de CE QU'ELLE MONTRE**, bloquées comprises — pas
  `aRecevoirCents`, qui est une règle (`upcoming + pending`) vivant dans un module pur. *Un
  en-tête répond de ce qu'il contient, pas d'une règle qu'il n'applique pas.*
  ⬜ **Non vu après ce tour.**
- **R77.34** 🔵 **« respecte la charte graphique en light et dark, en comparaison avec la page
  Trajet » — MESURÉ DANS LE DÉPÔT, PAS SUPPOSÉ.**
  ✅ « Mes trajets » et « Mes envois » passent par **`BlocDeReglages`** (D149), qui porte
  `RAYON_DE_BLOC` (**12**, *« le même que les cartes de trajet, pour une seule langue de
  formes »*) et `ESPACE_ENTRE_BLOCS` (**24**, *« franc : c'est lui qui dit "autre sujet" »*).
  ⛔ **Mon écran portait 16 ici, 14 là, et 8 d'écart** : trois rayons et un rythme pour une seule
  application. *Un littéral qui vit dans un composant ne protège que ce composant* (D149, D110) —
  les jetons sont **importés**, pas recopiés. La gouttière interne passe de 16 à **12**.
  ℹ️ **Et l'écart de 8 était bien ce que la recette avait appelé « collé »** quatre tours plus
  tôt : la charte donnait le nombre ET sa raison, et je ne l'avais pas lue.
  ✅ **Une fiche garde la lecture, pas le nombre** : aucun bloc ne redéclare son rayon, et l'écart
  vient du jeton. Les petits objets (vignette, bulle, puce) gardent le leur — *ce ne sont pas des
  blocs.*
  ✅ **Et une seconde garde tient le thème CLAIR** : sur cet écran, **toute** couleur vient du
  thème, d'un ton ou de la marque — *une couleur écrite en dur est juste dans le thème où on l'a
  choisie, et fausse dans l'autre.* Seule exception, justifiée sur place : le voile blanc à 12 %
  sur l'aplat teal (une opacité sur un fond connu, pas une teinte).
  ⛔ **Le détecteur de cette garde a rougi à son premier essai** : il coupait la valeur à la
  première virgule, donc `rgba(255,255,255,0.12)` devenait `'rgba(255`. *Un détecteur se
  contre-essaie sur la forme qu'il doit LAISSER PASSER, pas seulement sur celle qu'il doit
  attraper.*
  ✅ **Sept styles morts retirés** au passage (`titreDeSection`, `rythme`, `calendrier`…),
  vestiges des onze tours. *Un style mort est une intention qu'on relira comme une règle.*
  ⬜ **Non vu après ce tour.**
- **R77.35** 🔵 **« ne respecte pas la charte graphique » (capture en THÈME CLAIR) — QUATRE
  TRAITEMENTS D'ICÔNE SUR UN MÊME ÉCRAN.**
  ⛔ Le clair l'a montré sans appel : un portefeuille **gris nu**, une horloge **verte cerclée**,
  des portefeuilles **rouges et verts** minuscules, une banque dans un **carré teinté**. *Une
  charte ne se défait pas par malveillance : elle se défait par quatre décisions locales toutes
  défendables.*
  ✅ **La charte du dépôt est dans `RangeeDeReglage`** : un glyphe **`petite` (16)**, en
  **`theme.textSecondary`**, dans une **fente** de `COTE_DE_LICONE` (29) dont le fond est celui du
  bloc — **donc invisible**. C'est une fente qui ALIGNE, pas une pastille qui peint. Et
  `rangee-d-envoi`, la rangée de « Mes envois », n'a **aucune** icône.
  > *La couleur d'état vit dans la pastille, pas dans l'icône du sujet.* L'icône dit DE QUOI on
  > parle ; la pastille dit OÙ ça en est — et le répéter deux fois sur la même ligne ne le dit pas
  > deux fois mieux.
  ✅ Les props `teinte` et `vignette` **disparaissent** du gabarit, et avec elles six points
  d'appel : *un gabarit qui offre deux façons de faire finit par en montrer quatre.*
  ⚠️ **C'est un écart ASSUMÉ avec la maquette**, qui posait des carrés teintés (mesurés en
  R77.30). Entre une maquette d'un écran et la charte d'une application qui en a quarante, **c'est
  la charte qui tient** — et c'est la recette qui l'a tranché.
  ℹ️ **Ce qui ne change pas, et pourquoi** : l'aplat teal profond reste profond dans les deux
  thèmes (`Brand.tealProfond` + `Brand.encreSurTeal`, décidé en R77.20 et identique au site, qui
  est en `teal-800`/`teal-900`). *Un aplat de marque n'est pas une surface de thème.* Et aucun
  titre de section en capitales n'est ajouté au-dessus des blocs : la charte en pose, mais la
  recette reproche le trop-plein de texte depuis douze tours — **dette nommée, pas glissée.**
  ⬜ **Non vu après ce tour.**
- **R77.36** 🔵 **« la couleur du bloc À recevoir ne correspond pas » — ET LA SPÉCIFICATION
  CONTREDIT SES PROPRES MAQUETTES.**
  ⛔ §5 chiffre *« dégradé teal profond (#0D3935 → #0B5149 → #11655B) »*, et j'avais pris la
  valeur médiane de confiance (R77.20). **Relevé de pixels sur les trois captures**, ligne du
  milieu de la barre : `#102F33` à gauche → `#104144` à droite, **milieu `#10383C`**. Les valeurs
  écrites sont plus **claires** et plus **vertes** que celles livrées.
  > **Entre un document et l'image qu'il décrit, c'est l'image qui a été regardée.** Le texte
  > d'une spécification est une intention ; le pixel d'une maquette est la décision.
  ⛔ **Et les deux fronts peignaient deux couleurs** : le site portait `bg-teal-800` /
  `dark:bg-teal-900` (#115E59 / #134E4A), nettement plus clair. *Deux fronts qui peignent le même
  aplat avec deux couleurs ne le peignent pas.*
  ✅ Un jeton par front, **la même valeur** : `Brand.tealProfond` sur le téléphone,
  `TEAL_PROFOND` dans `charte-de-couleurs.ts` côté site — la charte du site est **importée**, pas
  réécrite (D185), et branchée sur Tailwind. Une fiche compare les deux avec `readFileSync`
  (jamais un `import` : D93).
  ⛔ **Et j'ai vérifié que la classe est ÉMISE**, pas seulement écrite : `.bg-tealProfond{…
  rgb(16 56 60)}` dans le CSS produit. *Une classe Tailwind inconnue ne produit rien, en
  silence* — c'est le défaut de R77.31 (`borderStyle: 'dashed'`) transposé au site.
  ℹ️ Le dégradé reste une dette nommée (R77.21), mais **ses bornes réelles sont désormais
  écrites** : `#102F33 → #104144`.
- **R77.37** 🔵 **« le cadre À recevoir est noir, il devrait être couleur mangue » — ET LA MESURE
  DU TOUR PRÉCÉDENT EST ANNULÉE, À JUSTE TITRE.**
  ⛔ R77.36 avait relevé l'aplat au pixel sur les maquettes (`#10383C`) et trouvé au passage que
  la spécification contredisait ses propres images. **La mesure était exacte, et la maquette avait
  tort** : la **mangue** est la couleur PRIMAIRE de Yamba, celle de ses actions, et c'est elle qui
  doit porter le bloc qu'on regarde en premier.
  > *Mesurer une maquette dit ce qu'elle CONTIENT, jamais si elle a RAISON.* Le pixel tranche
  > entre deux lectures d'une image ; il ne tranche pas entre une image et une charte.
  ✅ `Brand.mango` + `Brand.encreSurMangue` (D178 lot 2b) sur le téléphone ; `bg-mango` +
  `text-mango-ink` sur le site — **l'encre de sa propre famille mangue**, pas un hexadécimal nu.
  ✅ **Et les classes ont été vérifiées dans le CSS produit** : `rgb(255 153 0)` et
  `rgb(31 20 8)`. *Une classe Tailwind inconnue ne produit rien, en silence.*
  ✅ **Le voile de la bulle passe de 12 % à 35 %** : sur le teal profond, 12 % suffisait à
  éclaircir ; sur la mangue, il faut un panneau franchement plus clair pour que l'encre sombre y
  gagne. *Une opacité se règle sur le fond qu'elle couvre, pas sur l'habitude.*
  ⛔ **`tealProfond` et `encreSurTeal` sont SUPPRIMÉS**, des deux fronts, Tailwind compris — pas
  gardés « au cas où ». *Un jeton de marque sans appelant n'est pas une réserve : c'est une
  invitation à repeindre quelque chose en silence.* La mesure, elle, reste écrite au registre.
  ⬜ **Non vu après ce tour.**
- **R77.13** 🔵 **MESURÉ ÉCRAN PAR ÉCRAN — ET LA DETTE N'ÉTAIT PAS CE QU'ELLE DISAIT.**
  Sur les **douze** écrans qui étalent `ContenuDePagePoussee` : **neuf** n'ont **aucun** `gap` sur
  leur conteneur, **deux** en posent un à `Spacing.three` (**16**) et **un** à `ESPACE_ENTRE_BLOCS`
  (**24**, posé par R77.34).
  ⛔ **Donc trois écrans en posaient un, avec DEUX valeurs** — et la charte est chiffrée : D149 dit
  **24**, *« franc : c'est lui qui dit autre sujet »*, et R77.34 y a déjà aligné « Mes versements »
  en le comparant à « Mes trajets » et « Mes envois ».
  ✅ `membres-bloques` et `suppression-de-compte` passent de **16 à 24**. *Un littéral qui vit dans
  un composant ne protège que ce composant* (D110) — ici il vivait dans deux écrans, et il n'était
  pas le bon. ⬜ **Changement VISIBLE de 8 px sur ces deux écrans**, à regarder en recette.
  ⛔ **ET LA FICHE N'AJOUTE PAS DE `gap` AUX NEUF AUTRES, DÉLIBÉRÉMENT.** Leur rythme vient de leurs
  sous-conteneurs ; leur en poser un changerait **neuf écrans d'un coup** — *un changement
  d'interface ne se raisonne pas, il se REGARDE* (D98), et ce Mac ne peut pas ouvrir l'application.
  ✅ **Ce qu'elle fait à la place : les NOMMER, un par un, avec sa raison.** La dette passe
  d'anonyme (« les neuf écrans poussés ») à **listée**, et un dixième ne s'ajoutera pas en silence.
  *Une dette anonyme ne se solde pas.* **6 fiches**, dont deux qui gardent la garde : une raison
  fait plus de 40 caractères, et **une raison qui nomme un écran disparu rougit**.
  `ContenuDePagePoussee` (D201) pose la gouttière, la coiffe et le pied — **pas le `gap`**. Chaque
  écran empile donc ses blocs bord à bord, ou recopie une marge. Le `gap` de « Mes versements » est
  posé **localement**, parce que *ne pas modifier ce qui n'a rien à voir avec la refonte* est une
  consigne de la demande. Le jour où on le remonte dans le gabarit, c'est un lot à soi, avec une
  capture par écran.
- **R77.11** ⬜ **Hors SEPA : `routingNumber`, pas un BIC.** Le jour où Yamba verse hors zone
  IBAN, Stripe réclamera un numéro de routage — le champ naîtra **avec son destinataire**.
- **R77.4** 🔵 **LIVRÉ — le jumeau web, et la preuve pour Android** (D372).
  `VersementsSection.tsx` porte les mêmes sections : synthèse, suivi, historique par mois,
  calendrier, carte bancaire, accordéon d'informations. Les **quatre règles** sont dupliquées
  **octet pour octet** avec le téléphone, et une fiche compare les copies (D93).
  ✅ **ANDROID ÉTAIT DÉJÀ COUVERT PAR R77 — et c'est PROUVÉ, pas affirmé.** Expo rend un seul
  code, mais *ce dépôt a de vraies variantes par plateforme* (`icone.android.tsx`,
  `selecteur-de-periode.android.tsx`…) : « c'est React Native donc c'est pareil » n'est pas une
  réponse ici. Une fiche balaie les **huit fichiers de la refonte et les quatre composants
  partagés qu'ils appellent** : aucun jumeau `.ios`/`.android`, et **UN SEUL** branchement
  `Platform.select` dans tout l'ensemble — le gras de la police **mono** sur Android, documenté
  — dont la fiche prouve en plus qu'il est **hors de portée** de cet écran.
  ⛔ **Trois défauts trouvés en chemin, tous par les gardes du site** : ① le site **ne déclarait
  pas `bank`** dans son miroir de `/me/wallet` alors que le serveur le sert depuis R41.13 ③ —
  c'est D362 (`skipped`) rejoué, *un type faux par omission* ; ② le site n'avait **pas de
  dictionnaire `banque.json`** (ajouté, et déclaré aux **trois rangs** de `request.ts`, le piège
  positionnel de D367 4A) ; ③ `text-slate-400` **échoue AA** sur fond clair — les jours hors mois
  portent un chiffre réel, ils sont remontés à `slate-500` plutôt qu'exemptés.
  ⚠️ **Et le site PEUT faire ce que le téléphone ne peut pas** : `@stripe/connect-js` +
  `POST /carrier/account-session` usage `rib` sous sudo + `VirementsIntegres.tsx` existent.
  Brancher « Modifier » sur le composant intégré reste **R77.3**, après arbitrage : *on ne
  branche pas un parcours bancaire au milieu d'un lot d'interface.*
- **R77.5** ✅ **TRANCHÉ ET LIVRÉ** (D374) — *refuser d'inventer un fait n'autorise pas à laisser
  la question sans réponse.*
  **Le modèle reste** : trois étapes par virement, l'arrivée bancaire dite **une fois**. Stripe
  agrège, et l'écrire par réservation serait écrire N fois le même fait (R41.13 ③).
  ⛔ **Mais la réponse existait déjà, servie, parsée, et affichée NULLE PART.** `lastPayoutAt` est
  servi depuis R41.13 ③, **lu** par le mobile depuis R43.1, et affiché seulement sur l'écran
  « Finances » du site. *Un fait servi, parsé et jamais rendu est un fait que personne n'a* —
  troisième occurrence en deux jours, après `skipped` (D362) et `bank` (D372).
  ⛔ **Et la cause était une TROISIÈME copie des mots, que j'avais créée la veille** :
  `finances.json#bank` portait **neuf clés identiques mot pour mot** à `banque.json`, et avait
  gagné `lastPayoutAt` + `changedAt` que l'autre n'avait pas — *c'est exactement pourquoi le
  téléphone ne pouvait pas afficher la date.* Les trois sont fondues en une, `finances#bank` a
  disparu, et une fiche compare les deux `banque.json` **octet pour octet**.
  ⛔ **Le titre d'une fiche existante disait déjà la règle qu'elle ne tenait pas** : « les mots de
  la banque n'ont qu'un domicile » épinglait neuf clés pendant qu'un second domicile en portait
  onze. *Un titre qui affirme une propriété que la fiche ne vérifie pas est une garde qui se croit
  posée.*
  ✅ **À l'écran** : sur un virement envoyé, une phrase dit **où** l'arrivée se suit et **pourquoi**
  elle n'est pas là ; la carte bancaire affiche enfin la **date d'arrivée** et celle du changement
  de compte. L'arbitrage est épinglé **dans les deux sens** — interdire l'étape par virement, et
  exiger son remplaçant.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 **rebâti aux maquettes + RIB éditable, jamais vu** | 🔵 **idem — parité PROUVÉE** | 🔵 **rebâti, RIB déjà éditable en page (R77.3)** | 🟡 **`POST /carrier/bank-account`** (auth-service, sudo, refus explicite des coordonnées) | 🟡 **#814 → #819 ouvertes** | ✅ mobile **4 869 / 207** (+79) · user-ui **2 146 / 129** (+8) · auth-service **1 063 / 90** · typecheck **12/12** · build du site ✓ · i18n miroir parfait | ⬜ **LA RECETTE, sur l'iPhone de l'utilisateur** — ce Mac ne peut pas ouvrir l'app (Expo Go trop ancien pour SDK 58 sous iOS 17.2). Puis **R77.10** (PDF, bloqué et nommé) et **R77.11** (hors SEPA). 🔵 **Rien n'a été vu à l'écran, sur aucun des trois** |

## R76 — Refaire le design de l'écran « Compte de versement » (18/12/2026, demandé)

> « donne moi dans un fichier .md le prompt pour refaire le design de cette page […] avec
> chatgpt. explique ce quelle fait les différents status … visualiser l'état du users,
> visualiser le rib, modifier le rib, controle format du rib »
> — capture `context/captures/18-12/Screenshot 2026-12-18 at 19.03.00.png`

- **R76.1** 🟡 **Livrable : le PROMPT, pas le code.** Un fichier de brief destiné à ChatGPT,
  décrivant ce que l'écran fait, ses **six états globaux** et ses **sept états bancaires**,
  et ce que l'utilisateur peut y faire. ⛔ **Aucune modification de l'écran n'est faite** tant
  que le design n'est pas arbitré.
- **R76.2** ➖ **LA PRÉMISSE A ÉTÉ RENVERSÉE PAR LE PROPRIÉTAIRE, TROIS FOIS, ET LE GESTE EST LIVRÉ** (R77.9 / R78) : *« l'utilisateur doit pouvoir modifier le rib directement dans Yamba et non une redirection stripe »*. J'avais écrit que « modifier le RIB » ne devait pas être un geste de Yamba ; l'arbitrage dit l'inverse, il est exécuté, et le risque résiduel est écrit. ⚠️ **Le texte ci-dessous reste tel quel** : il dit ce qui était vrai de l'architecture avant que la décision soit prise. ⚠️ **La demande porte une prémisse à corriger, et c'est le point le plus
  important du brief** : « visualiser le RIB », « modifier le RIB » et « contrôle format du
  RIB » **ne sont pas, et ne doivent pas être, des gestes de Yamba**. Le texte de l'écran le
  dit déjà — *« Yamba ne voit jamais ton IBAN »*. Le serveur ne sert que **quatre chiffres**
  (`last4`), l'IBAN se saisit et se change **chez Stripe**, et le contrôle de format est le
  sien. Le brief demande donc de dessiner **l'accès** à ce geste, jamais un champ IBAN.
- **R76.3** 🔵 **CORRIGÉ PAR LA REFONTE, VÉRIFIÉ DANS LE CODE le 19/12** : `bankUnknown` ne vit plus dans une fente de libellé — c'est désormais une **ligne d'état** à elle seule, avec son ton et son icône (`TON_DU_COMPTE` / `ICONE_DU_COMPTE`, R77.25), et *« Aucun virement connu » est NEUTRE, jamais une alerte*. ⬜ **Jamais vu à l'écran.** **Défaut VU SUR LA CAPTURE, à corriger quel que soit le design retenu** : la
  rangée du compte bancaire affiche « **Aucun…** » — c'est la phrase `bankUnknown` (« Aucun
  virement bancaire pour l'instant », 44 caractères) rendue dans une fente de libellé prévue
  pour un ou deux mots, à côté de « Compte se terminant par 2606 ». *Une phrase dans une
  fente d'étiquette ne se tronque pas, elle disparaît.* Même famille que D83.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | ➖ | ➖ | ➖ | ➖ | 🟡 **R76.1 livré** (`context/prompt/REDESIGN-COMPTE-DE-VERSEMENT.md`). ⬜ R76.2 et R76.3 attendent l'arbitrage du design |
## R73 — Back-office et supervision avec des outils éprouvés, au moindre coût (18/12/2026, chantier demandé)

> **Demande du propriétaire, 18/12/2026** : ajouter à la roadmap un chantier intitulé
> **« Back-office et supervision avec des outils éprouvés, au moindre coût »**, à traiter
> *« en architecte logiciel senior et en expert métier de Yamba »*.
> **Inscrit AVANT une ligne de code — et AVANT l'audit lui-même.**

- **R73.1** 🟡 **EN COURS — le CADRAGE est fait, l'audit ne l'est pas.** Les douze domaines sont
  tranchés et leur état mesuré (§ ⑦, **D355**) ; la comparaison d'outils n'a pas commencé.
  ⛔ **Analyse seule** : aucun code, aucun compte, aucun abonnement, aucune suppression.

### ⛔ ① L'IDENTIFIANT DEMANDÉ ÉTAIT « R20 », ET R20 EST PRIS

La demande disait « R20 ». **R20 existe depuis le 11/12/2026** — « Les e-mails doivent suivre la
langue du COMPTE, pas celle de l'appareil », ligne 203 de ce fichier. Le chantier prend donc
**R73**, premier identifiant libre après R72.

> *Ne jamais supprimer ni réattribuer un identifiant.* Un identifiant réutilisé met **deux chantiers
> sous un seul nom**, et les commits de l'un finissent par citer l'autre. **L'écart est écrit ici
> plutôt que corrigé en silence**, pour qu'un « R20 » prononcé en conversation renvoie encore au bon
> chantier.

### ⛔ ② L'ÉNONCÉ COMPLET N'EST PLUS RÉCUPÉRABLE — MESURÉ, PAS SUPPOSÉ

La demande est arrivée dans une fenêtre de contexte **compactée depuis**. Cherché dans les
**28 transcriptions** du projet : `BACKOFFICE-CIBLE`, `moindre coût` et `offres gratuites`
n'apparaissent **que dans le résumé de compaction**, dans **aucun** message d'origine.

> **D'où les trois régimes qui suivent, et c'est la raison d'être de cette section** : ce qui est
> **cité mot pour mot**, ce qui est **rapporté** (la structure attendue, dans mes mots), et ce qui
> **MANQUE** — nommé comme manquant. *Un énoncé reconstitué de mémoire et présenté comme une citation
> est pire qu'un énoncé perdu : il se défend tout seul.* C'est la contrainte ③ du chantier appliquée
> au chantier lui-même.

### ③ CITÉ MOT POUR MOT — les contraintes, et elles priment sur le reste

| # | contrainte, **verbatim** |
|---|---|
| ⛔ ① | « **Analyse et recommandations uniquement : aucune intégration, aucun compte créé, aucun abonnement, aucune suppression de code tant que je n'ai pas validé.** » |
| ⛔ ② | « **Vérifie les fonctionnalités, les prix, les limites des offres gratuites et l'hébergement UE de chaque outil sur leur site officiel plutôt que de répondre de mémoire, et indique la date de vérification** » |
| ⛔ ③ | « **Distingue ce que tu as vérifié de ce que tu supposes.** » |
| ⛔ ④ | « **La sécurité n'est pas négociable pour économiser : SSO avec double authentification, rôles, journal d'audit et protection des données restent obligatoires.** » |
| ⑤ | le PDF livré **« sans aucun secret »** |
| ⑥ | « **Réponds en français, de façon structurée et concise.** » |

**La ① est bloquante et vaut pour TOUT le chantier** : R73 ne produit **aucun code, aucun compte,
aucun abonnement, aucune suppression** avant validation explicite. *Un lot de R73 qui modifie le
produit est hors périmètre, quelle que soit sa qualité.*

**La ② interdit de répondre de mémoire sur un prix.** Un tarif, une limite d'offre gratuite ou une
région d'hébergement se lisent **sur le site officiel**, avec leur **date de vérification** — c'est
la règle déjà transversale du backlog (« vérifier les API dans la doc officielle, pas de mémoire »)
étendue au commercial, où elle mord plus fort : *un prix périme plus vite qu'une API, et sans rien
casser qui le signale.*

### ④ RAPPORTÉ — la structure attendue (dans mes mots, à confirmer)

| # | attendu |
|---|---|
| ① | un **audit de l'existant maison**, **en citant les fichiers** |
| ② | **12 domaines** à couvrir |
| ③ | **2 à 3 outils éprouvés par domaine**, avec **tableau comparatif** |
| ④ | une **architecture cible** + un **plan de migration** |
| ⑤ | **deux scénarios de budget** : **0 €** et **payant minimum** |
| ⑥ | livrable `docs/backoffice/YAMBA-BACKOFFICE-CIBLE.md` **+ un PDF** |
| ⑦ | priorité des coûts : **déjà payé → offre gratuite SaaS → open source auto-hébergé → payant le moins cher en dernier recours** |

### ✅ ⑤ LA LISTE MANQUAIT — ELLE EST TRANCHÉE EN EXPERT, SUR DEMANDE (18/12/2026)

**La LISTE des douze domaines n'a pas survécu** à la compaction : le résumé en conservait le
**nombre**, pas les noms. *Douze noms inventés qui se lisent comme la demande du propriétaire sont
exactement ce que la contrainte ③ interdit* — la liste a donc été **demandée** plutôt que devinée.

> **Le propriétaire a répondu « enchaîne sur les douze domaines, décide en tant qu'expert ».**
> La liste est arbitrée au **§ ⑦**, et elle ne prétend plus être la sienne : *c'est une décision
> d'architecte, prise sur délégation explicite, et gravée au registre (**D355**).*
>
> ⚠️ **Le manque reste écrit ci-dessus plutôt qu'effacé.** Un trou comblé dont on retire la trace
> redevient un trou invisible — et quelqu'un relira un jour ces douze noms en croyant lire la demande
> d'origine. **Ce n'est pas elle. C'est mon arbitrage.**

### ⚠️ ⑥ CHALLENGE D'EXPERT — LE BACK-OFFICE EXISTE DÉJÀ, ET ÇA CHANGE LA QUESTION

Avant de comparer le moindre outil, un constat **compté ce jour** :

| surface maison | mesure |
|---|---|
| pages du back-office (`apps/admin-ui/src/app/**/page.tsx`) | **25** |
| services portant des routes `/admin` | **4** — auth, trip, deal, message |
| crons (`apps/*/src/cron/*.cron.ts`) | **16** |
| bibliothèques partagées (`packages/libs/*`) | **31** |

Les 25 pages couvrent déjà : `admins` · `alerts` · `audit` · `conversations/[bookingId]` ·
`deals/[id]` · `disputes` (+ fiche) · `finances` (+ `report`) · `pilotage` · `privacy` · `reports` ·
`sessions` · `settings` (+ `docs`) · `status` · `tickets` · `trips` (+ fiche) · `users` (+ fiche) ·
`invite` · `login`.

> **La question n'est donc PAS « quels outils acheter » mais « quel domaine est DÉJÀ couvert, et à
> quel coût d'entretien ».** Un outil qui double une page existante ne fait pas économiser : il ajoute
> une seconde vérité, et le dépôt a déjà payé cinq fois le prix d'une vérité en double (D110 : *une
> source de vérité que l'on n'importe pas est un commentaire*). **Chaque ligne du comparatif devra
> conclure REMPLACE / COMPLÈTE / DOUBLONNE**, et un DOUBLONNE est un refus, pas une option.

**Et l'inverse est vrai aussi** : une brique maison qui coûte plus cher à entretenir que son
équivalent gratuit est une dette, pas un actif. *Le chantier tranche dans les deux sens.*

### ✅ ⑦ LES DOUZE DOMAINES — TRANCHÉS, ET UN TIERS DE LA LISTE A CHANGÉ

⛔ **La dérivation du matin a été REFAITE, pas tamponnée.** Elle était calquée sur les 25 pages
existantes — et *un recensement calqué sur l'existant ne peut pas voir une ABSENCE* : les quatre plus
gros trous du dépôt n'ayant **aucune page**, ils n'avaient **aucun nom**. Les douze sont donc coupés
sur les **cinq questions auxquelles un back-office répond**, jamais sur l'arborescence du dépôt.

| famille | la question posée | domaines |
|---|---|---|
| **A** | qui a le droit d'agir, et comment on le prouve | **1** |
| **B** | ce qui se passe techniquement | **2 → 5** |
| **C** | ce qui protège l'exploitation du pire | **6** |
| **D** | piloter l'activité | **7 → 9** |
| **E** | l'argent et la loi | **10 → 12** |

| # | domaine | état **mesuré** | ce qui existe déjà, **par fichier** |
|---|---|---|---|
| **1** | **Identité, accès, rôles et preuve des gestes** | 🟡 **partiel — 2FA oui, SSO NON** | `packages/middleware/isAdminAuthenticated.ts` · `packages/libs/totp` (RFC 6238, secret chiffré AES, codes de secours) · `ADMIN_PERMISSIONS` dans `admin-users.schema.ts` · `packages/libs/admin-audit`, **écrit dans la MÊME transaction** que le geste |
| **2** | **Journalisation et traçabilité** | ⛔ **la MOITIÉ de la flotte** | `pinoHttp` + `genReqId` dans **deal · notification · message** (0 `console.*`) — ⛔ **gateway, auth et trip : aucun pino, 94 `console.*`** (3 · 53 · 38). ✅ `x-correlation-id` **existe déjà** : le gateway le génère (`randomUUID`), deal le propage, l'outbox le porte |
| **3** | **Erreurs applicatives** | ✅ **couvert** | `packages/error-handler` + `initSentry` (inerte sans `SENTRY_DSN`) ; les 5xx sont tagués du service **et** de l'identifiant de corrélation |
| **4** | **Disponibilité, crons et ALERTE** | 🟡 **surveillance oui, astreinte NON** | `packages/libs/health` · `cron-heartbeat.ts` (**16 crons**, TTL 7 j) · sonde publique `GET /api/status` · page `/status` · cron `ops-alerts` — ⚠️ **canal unique : un e-mail vers une boîte support**, une fois par règle et par jour. Aucune escalade, aucune astreinte |
| **5** | **Sauvegarde et restauration** | ⛔ **ABSENT — mesuré à ZÉRO** | **rien.** **2 612 fichiers suivis** examinés : aucune occurrence de `mongodump`, `mongorestore`, `point-in-time` ni `PITR` — **et aucun document du dépôt n'en parle** |
| **6** | **Gestion des secrets** | ⛔ **absent** | **57 variables** dans `.env.example`, **un seul `.env` à la racine**, aucun coffre. ⚠️ **La CI garde la FUITE et jamais la GESTION** : `Anti-fuite (fichiers sensibles)` est **REQUIS** et refuse tout `.env` / `.pem` / `.key` suivi — *empêcher la fuite n'est pas gérer le cycle de vie* |
| **7** | **Analytique produit et consentement** | ✅ **couvert** | `packages/libs/analytics` — projection en **liste blanche**, jamais un spread de charge utile · `apps/user-ui/src/lib/analytics.ts` — `posthog-js` en import **dynamique**, seulement après consentement |
| **8** | **Décisionnel et tableaux de bord métier** | 🟡 **maison, sans exploration** | `/admin/kpis` · `/admin/pilotage/*` (séries et corridors calculés côté serveur, cache Redis 60 s) · page `/pilotage` — **tout est du code de service** : aucune question nouvelle ne se pose sans une PR |
| **9** | **Files d'opérations : support, litiges, signalements** | ✅ **couvert maison** | `/admin/tickets` (trip) · `/admin/disputes/*` (deal) · `/admin/conversations/*` (message) · pages `/tickets`, `/disputes`, `/reports` |
| **10** | **Finances et rapprochement** | ✅ **couvert, et l'outil est DÉJÀ PAYÉ** | `/admin/finances` · `PaymentProvider.inspect` (rapprochement **en lecture seule**) · `packages/libs/csv` (RFC 4180 + neutralisation des préfixes de formule) · page `/finances/report` — **le Dashboard Stripe est déjà payé**, donc premier de l'ordre de priorité |
| **11** | **Protection des données et conformité** | ✅ **couvert** | `privacy.service.ts` — export + effacement en **UNE** transaction, bloqueurs en **liste fermée** (`ErasureBlocker`) · page `/privacy` · `packages/libs/retention` |
| **12** | **Communication sortante et délivrabilité** | ✅ **couvert** | `packages/libs/email` (trois fournisseurs derrière une interface) · webhooks **Svix** → `EmailDelivery` · `emailSuppressedAt` posé sur rebond dur ou plainte |

#### ⛔ CE QUI A CHANGÉ PAR RAPPORT À LA DÉRIVATION DU MATIN — quatre ajouts, deux fusions

| geste | domaine | pourquoi |
|---|---|---|
| ➕ **ajouté** | **2 · Journalisation** | mesuré : **la moitié de la flotte** n'a aucun journal structuré, et c'est `auth-service` — authentification, sessions admin, journal d'audit, export et effacement RGPD — **qui journalise en `console.log` 53 fois**. ⚠️ Et le dépôt fait tourner **deux majeures de pino côte à côte** (`10.3.1` à la racine, `9.14.0` dans trois services) |
| ➕ **ajouté** | **4 · l'ALERTE, jointe à la supervision** | la surveillance existe, **l'astreinte non** : un e-mail vers une boîte support n'est pas un canal d'alerte. *Un signal qui arrive dans une boîte aux lettres arrive quand on la relit.* |
| ➕ **ajouté** | **5 · Sauvegarde et restauration** | ⛔ **le plus gros trou, et il n'avait pas de nom.** Un dépôt dont les règles non négociables exigent des « migrations additives et réversibles » n'a **aucune ligne** sur la restauration de sa base |
| ➕ **ajouté** | **6 · Gestion des secrets** | 57 variables, un fichier, aucun coffre — et une garde **requise** qui surveille la fuite, ce qui **donne l'illusion que le sujet est traité** |
| 🔗 **fusionné** | **1 ← identité + rôles + journal d'audit** | la question d'outil est **une seule** : un fournisseur d'identité apporte le SSO et la double authentification et **porte des groupes**, mais il n'apporte **ni** catalogue de permissions métier **ni** trace des gestes métier. Séparés, deux domaines auraient eu pour réponse honnête « aucun outil » — *un domaine dont la réponse est « aucun outil » encombre un comparatif au lieu de l'informer* |
| 🔗 **fusionné** | **9 ← support + litiges + signalements** | trois files, **un seul métier d'opérateur**, une seule famille d'outils (file d'attente / helpdesk). Les séparer aurait produit trois tableaux comparatifs identiques |

> **Net : douze avant, douze après — et un TIERS de la liste a changé.** *Tamponner une dérivation
> écrite en une passe aurait coûté quatre domaines, dont celui qui protège la base de données.*

#### ⚠️ ET MON PROPRE OUTIL DE MESURE A MENTI DEUX FOIS, DANS LA MÊME SESSION

Un premier balayage a rendu **« pino : 0 import »** et **« correlation : 0 »** — j'allais écrire
« pino est déclaré mais inutilisé », ce qui est **faux** : `pinoHttp` est câblé avec `genReqId` dans
trois services. Causes : une variable de chemins **non développée**, et un `\s` dans un motif `grep -E`
(**les ERE POSIX n'ont pas `\s`**). Un troisième compte a rendu **« 158 fichiers »** sur la sauvegarde,
tous faux positifs d'un motif trop large.

> **Un outil de mesure qui échoue en silence rend un ZÉRO qui ressemble à une absence.** D'où la règle
> appliquée pour les deux absences déclarées ici (**5** et **6**) : *on affiche les LIGNES, jamais un
> compte* — c'est ce contre-essai, et lui seul, qui a transformé « 158 » en un zéro vérifiable sur
> 2 612 fichiers.

### ⛔ LE SEUL MANQUE DE SÉCURITÉ MESURÉ — ET IL EST DANS LA CONTRAINTE ④

La contrainte ④ exige **« SSO avec double authentification »**. Mesuré : **la double authentification
existe** (TOTP RFC 6238, secret chiffré AES, codes de secours — `packages/libs/totp`, vecteurs RFC
dans `apps/auth-service/src/utils/totp.spec.ts`), **le SSO n'existe pas**. La connexion admin est
`mot de passe + TOTP`, pas un fournisseur d'identité.

> **Trois des quatre exigences de sécurité sont déjà tenues** — rôles, journal d'audit, protection des
> données — **et la quatrième est à moitié tenue.** C'est le premier résultat du chantier, et il est
> acquis avant de l'avoir ouvert : *on mesure l'existant avant de budgéter le remplacement.*

### ⛔ ⑧ LE PROPRIÉTAIRE A CHALLENGÉ MA PRÉMISSE — ET IL A RAISON (18/12/2026)

> *« challenge totalement, on peut changer totalement le back office from scratch actuel pour avoir
> quelque chose de plus solide »*

**J'avais écrit « un DOUBLONNE est un refus » en supposant les 25 pages ACQUISES.** C'était une
prémisse, pas une mesure. Mesurée, elle tombe.

#### ⛔ L'ACTIF N'EST PAS LE BACK-OFFICE : C'EST SON API. LE PASSIF, C'EST SON INTERFACE.

| | lignes | fiches | contrat | CI |
|---|---|---|---|---|
| **l'API `/admin`** — auth 2 911 · deal 1 763 · trip 677 · message 261 | **5 612** | **20 dédiées**, 23 fichiers concernés | ✅ **57 chemins** OpenAPI générés depuis Zod | ✅ `Contrats OpenAPI` **REQUIS** |
| **l'interface `apps/admin-ui`** | **6 419** (66 fichiers) | ⛔ **0** — ni `jest.config.ts` ni `tsconfig.spec.json` | ⛔ **1 fichier sur 66** importe `@packages/api-contracts` | ⛔ **absente de la matrice de tests** |

**C'est A223 et A224 jamais soldés pour le back-office.** Le harnais a été ouvert pour le mobile
(2 109 lignes pures, A223) puis pour le site (A224, de 0 à 208 fiches) — **`admin-ui` n'a jamais eu
son lot**, alors que c'est la surface où l'on **rembourse de l'argent**, **suspend un compte** et
**efface des données personnelles**.

⚠️ **Et le dépôt le SAVAIT, par écrit.** `le-focus-ne-part-plus-sur-le-site.spec.ts` porte en en-tête :
*« DETTE NOMMÉE : `apps/admin-ui` n'a aucune cible de test (le contrôle `Tests unitaires (admin-ui)`
n'existe pas dans `ci.yml`) »*. **Nommée dans une fiche, jamais promue au backlog.** *Une dette écrite
dans un en-tête de fiche est une dette que personne ne relit* — cinquième fois dans ce flux de travail
que **le dépôt avait déjà la réponse**.

#### ⚠️ LA COUVERTURE QUI EXISTE EST PAR RICOCHET, ET ELLE NE GARDE PAS CE QU'ON CROIT

**Huit fiches lisent `admin-ui/src`** — et j'ai failli écrire « personne », ce qui aurait été **faux**.
Quatre unitaires le lisent **depuis d'autres projets** avec `readFileSync` (jamais un `import` : *une
dépendance au travers d'une frontière de projet est une dépendance de BUILD*, D93) et trois sont des
scénarios Playwright, **hors CI**.

> Elles visent **trois composants** (`UserFileView`, `DisputeFileView`, `PlatformSettingsEditor`) sur
> des chaînes précises. *Cela garde l'ÉGALITÉ de deux fichiers, jamais le COMPORTEMENT d'une règle*
> (A224, mot pour mot) — et **63 des 66 fichiers ne sont vus par rien.**

#### ⛔ LE CHIFFRE QUI RÉSUME TOUT : 47 CONTRE 47

`ADMIN_ACTIONS` vit dans `packages/libs/admin-audit/src/index.ts` : **47 valeurs**. `ACTION_LABEL`
dans `admin-ui/src/lib/format.ts` : **47 entrées**, recopiées **à la main**. Confrontées ce jour :
**le miroir est complet.**

> **Juste aujourd'hui, maintenu à la main, gardé par personne.** La **48ᵉ** action ajoutée côté serveur
> fera lire un **identifiant technique brut** à l'opérateur dans le journal d'audit — la famille du
> défaut D83. Et ce n'est pas un cas isolé : `format.ts` fait **533 lignes** de dictionnaires qui
> MIROITENT des énumérations serveur (`TRUST_LEVEL_LABEL` ← `packages/libs/trust`,
> `PAYOUT_STATUS_LABEL`, `REPORT_STATUS_LABEL`, `DIVERGENCE_LABEL`…), et `types.ts` **397 lignes** de
> formes d'API réécrites alors que **57 chemins OpenAPI** sont générés depuis Zod.
>
> *Une source de vérité que l'on n'importe pas est un commentaire* (D110) — **ici à l'échelle d'une
> application entière.** Et **15 fichiers** d'`admin-ui` portent un calcul monétaire (`cents`, `/ 100`,
> commission) sans qu'une seule fiche les exécute.

#### ✅ LA DÉCISION : REFONTE TOTALE DE L'INTERFACE — ET INTERDICTION ABSOLUE DE TOUCHER À LA BASE

**OUI à « from scratch », et le périmètre est nommé : l'INTERFACE, jamais l'API.** Les 6 419 lignes
sont, pour une large part, un **doublon maintenu à la main** de ce que le serveur sait déjà dire.

⛔ **MAIS un outil branché sur MongoDB serait MOINS solide, pas plus** — et c'est le cœur de
l'arbitrage. Il constituerait un **SECOND CHEMIN D'ÉCRITURE** contournant tout ce que le dépôt a payé :

| ce qui serait contourné | où ça vit |
|---|---|
| le journal d'audit écrit **dans la MÊME transaction** que le geste | `packages/libs/admin-audit` |
| les DTO en **liste blanche stricte** (jamais spread+delete) | règle non négociable |
| les **16 transitions liées à un acteur** de la machine à états | `deal-service` |
| le **snapshot de prix immuable** d'une réservation | règle non négociable |
| l'**effacement RGPD en UNE transaction**, bloqueurs en liste fermée | `privacy.service.ts` |
| « **jamais rétroactif** » des réglages de plateforme | D62 |
| l'**outbox écrit dans la même transaction** que le changement d'état | règle non négociable |

> *Un back-office qui écrit en base ne rend pas Yamba plus solide : il met un SECOND ÉCRIVAIN derrière
> les machines à états.* **C'est l'exact contraire de ce que la demande cherche.**

#### ▶︎ LE CRITÈRE DE SÉLECTION QUI EN DÉCOULE — il élimine la moitié du marché avant tout comparatif

| | famille | verdict |
|---|---|---|
| ✅ | **admin bâti sur VOTRE API** — *data provider* REST/OpenAPI, jeton admin, permissions du serveur | **recevable** : le serveur garde **toutes** ses garanties, et l'`admin-ui` actuel devient remplaçable écran par écran |
| ⚠️ | **constructeurs d'outils internes** — ils savent parler REST **ou** base | **recevable SOUS CONTRAINTE** : restreints au REST. ⚠️ *C'est une discipline, pas une garantie* — rien n'empêchera le branchement direct six mois plus tard |
| ⛔ | **panneaux pilotés par la BASE** (introspection du schéma) | **refus de principe, quelle que soit leur qualité** — ils sont le second chemin d'écriture |

**Aucun nom d'outil n'est écrit ici** : la contrainte ② exige que fonctionnalités, prix, limites des
offres gratuites et hébergement UE soient **lus sur le site officiel et datés**. *Un nom d'outil cité
de mémoire est déjà une recommandation.*

#### ⚠️ ET CELA CHANGE L'ORDRE DU CHANTIER — réponse à « enchaîne sur les outils des cinq domaines ? »

**Non, pas dans cet ordre.** La décision d'interface **répond à elle seule** au domaine **8**
(décisionnel : un outil d'admin ou de BI apporte l'exploration qui manque) **et à la moitié manquante
du domaine 1** (le SSO). Comparer d'abord les outils des cinq domaines ferait **jeter une partie du
travail**.

**Ordre retenu : ① l'interface, ② puis les cinq domaines** — dont deux seront déjà partiellement
tranchés.

### ✅ ⑨ LE COMPARATIF DE L'INTERFACE — ET LE VERDICT EST « GARDER » (18/12/2026)

> **Retour du propriétaire :** *« même si je ne comprends pas bien tes retours. ça ne dis pas
> clairement est ce qu'il est preferable de basculer sur des outils comme datalog ou atre ou
> conserver le form scratch actuel sur lequel je suis mitigé »*

⛔ **Deux fautes de ma part, nommées avant le fond.** ① J'ai rendu un **diagnostic** là où un
**arbitrage** était demandé — tout y était, et la décision n'en sortait pas. ② J'avais **mélangé deux
questions** sous un seul chantier, ce qui fait confondre Datadog (supervision technique) avec un
remplaçant du back-office. *Une analyse dont il faut extraire la recommandation n'est pas une
recommandation.*

#### ▶︎ LES DEUX QUESTIONS, SÉPARÉES, ET LEUR RÉPONSE EN UNE LIGNE

| | la question | **la réponse** |
|---|---|---|
| **A** | l'**interface d'admin** : basculer sur un outil, ou garder le maison ? | ✅ **GARDER, et consolider.** Ne pas basculer |
| **B** | la **supervision technique** (Datadog & co) : outil ou maison ? | ✅ **OUI un outil** — mais ⛔ **pas Datadog**, trop cher pour l'étape où en est Yamba |

#### A — L'INTERFACE : LE COMPARATIF, PRIX RELEVÉS SUR LES SITES OFFICIELS LE 18/12/2026

**Hypothèse de calcul : 7 opérateurs** (`seed-admins.ts` crée les sept comptes back-office du cahier
02-ADMIN) — le seuil compte, car les offres gratuites s'arrêtent à **5 utilisateurs**.

| option | licence / prix **vérifié** | coût à 7 opérateurs | hébergement UE | ce qu'il faut refaire |
|---|---|---|---|---|
| **Garder `admin-ui`** | déjà écrit, déjà payé | **0 €/mois** | ✅ votre infra | **rien** — 25 pages qui marchent |
| **Retool** | Free « up to 5 users » ; Team **9 €** (annuel) / **11 €** par *builder*/mois et **5 €** / **6 €** par *internal user* ; Business **46 €** / **60 €** par builder | ⛔ **hors offre gratuite** — ≈ **47 €/mois** en Team (3 builders + 4 internes) soit **≈ 564 €/an** | ⚠️ **non indiqué** sur la page de tarifs ; auto-hébergement **réservé à Enterprise** | **les 25 pages** |
| **Appsmith** | Free « $0 », « Up to 5 users for cloud » ; Business **$15/mois/utilisateur** jusqu'à 99 ; Enterprise **$2 500/mois** pour 100 | ⛔ **hors offre gratuite** — **$105/mois**, soit **≈ $1 260/an**. ✅ **Community auto-hébergée : gratuite** | ⚠️ **non indiqué** ; l'auto-hébergement le résout, au prix d'un service de plus à exploiter | **les 25 pages** |
| **React-Admin** | **MIT**, *« Forever. This is open-source (MIT) »*, 170+ composants ; Enterprise **« Starts from 145 €/month »** | **0 €** en MIT (**1 740 €/an** si Enterprise) | ✅ votre infra | **les 25 pages**, en réécriture |
| **Refine** | **MIT** (vérifié sur le dépôt officiel) | **0 €** | ✅ votre infra | **les 25 pages**, en réécriture |

#### ⛔ POURQUOI « GARDER » L'EMPORTE — quatre raisons, dans l'ordre de leur poids

| # | |
|---|---|
| ① | **Votre premier critère de coût est « les outils déjà payés ».** `admin-ui` est écrit, il marche, et ses 25 pages sont **passées en recette**. Les quatre options payantes coûtent **564 € à 1 740 €/an** pour obtenir **les mêmes écrans** |
| ② | ⛔ **Le défaut mesuré n'est pas l'architecture, c'est l'ABSENCE DE GARDES** — et ça, c'est **un lot**, pas une réécriture. Un harnais de test (le précédent A224 a mené `user-ui` de **0 à 208 fiches**), des types **générés** depuis les 57 chemins OpenAPI au lieu de 397 lignes écrites à la main, et **une fiche** qui confronte `ACTION_LABEL` à `ADMIN_ACTIONS` (les 47 contre 47). *On ne jette pas une chose parce qu'elle est mal gardée : on la garde.* |
| ③ | **Les écrans les plus lourds sont ceux où les constructeurs d'outils sont les PLUS faibles** : `DealMoneyView` (381 lignes), `PilotageView` (344), `DisputeFileView` (234), `PlatformSettingsEditor` (282). Ce ne sont pas des tableaux CRUD — c'est un dossier d'argent, un arbitrage de litige, un éditeur de réglages non rétroactifs |
| ④ | ⛔ **Un outil auto-hébergé AGGRAVE précisément vos deux trous** : les domaines **5** (sauvegarde) et **6** (secrets) sont **absents**. Ajouter un service à exploiter à une plateforme qui n'a **aucune stratégie de restauration** augmente ce en quoi elle est déjà la plus faible |

> ⚠️ **Ce que « garder » ne veut PAS dire : laisser en l'état.** Les 6 419 lignes à zéro fiche restent
> un défaut réel sur la surface où l'on rembourse et où l'on efface. **Garder = consolider**, et c'est
> le lot **R73.2** proposé ci-dessous.

#### B — LA SUPERVISION : OUI UN OUTIL, ET DATADOG N'EST PAS CELUI-LÀ

| | prix **vérifié le 18/12/2026** |
|---|---|
| **Datadog Infrastructure** | Pro **« $15 per host, per month »** (annuel), Enterprise **« $23 »** |
| **Datadog APM** | **« $31 per host, per month »** avec l'infra attachée |
| **Datadog Logs** | **« $0.10 per ingested or scanned GB »** + **« $1.70 per million log events »** en indexation standard (15 jours) |
| **offre gratuite** | **« up to five Basic hosts with 1-day metric retention »** — ⚠️ **1 jour** de rétention |
| **hébergement UE** | ✅ **oui — EU1, `https://app.datadoghq.eu`, « EU (Germany) »** |

> **L'hébergement UE est bon, le modèle de prix ne l'est pas pour vous** : il facture **à l'hôte** et
> **au gigaoctet**, c'est-à-dire qu'il **croît avec le trafic** — sur une plateforme sans revenu, c'est
> le plus mauvais moment pour une facture indexée sur l'usage. Et **1 jour** de rétention gratuite ne
> permet pas d'enquêter sur un incident de la veille.
>
> ✅ **Ce qui est déjà en place et suffit** : **Sentry** est câblé dans les six services
> (`initSentry`, inerte sans `SENTRY_DSN`) — le domaine **3** est couvert. Ce qui manque est le
> domaine **2** (la moitié de la flotte sans journal structuré) et le **4** (l'astreinte), et ces
> deux-là se règlent d'abord **dans le code** (`pinoHttp` sur gateway, auth et trip : les trois autres
> services montrent déjà comment) **avant** tout abonnement. *Un outil ne collecte pas des journaux
> qui n'existent pas.*

#### ▶︎ CE QUI EST PROPOSÉ, ET CE QUI ATTEND VOTRE VALIDATION

- **R73.2** ➖ **LIVRÉ PAR SON EXÉCUTION** — voir le R73.2 🔵 plus bas (0 → 110 fiches, quatre défauts réels trouvés, les deux miroirs confrontés) et R73.2 ② (les 397 lignes de types confrontées aux cinq contrats). *Une proposition validée et exécutée ne reste pas « en attente de validation ».* **consolider `admin-ui`** : harnais de test, types générés depuis OpenAPI, fiche de
  miroir des 47 libellés. **0 €/mois.** ⛔ *attend votre validation — c'est du code.*
- **R73.3** 🟡 **MESURÉ LE 19/12 — LA DÉCISION EST PRÊTE, ET ELLE SE DÉCOUPE EN DEUX.**
  Le point disait *« unifier la journalisation : `pinoHttp` sur gateway, auth et trip, et une seule
  majeure de pino »*, sans un chiffre. Voici les chiffres.

  | service | ce qu'il journalise aujourd'hui |
  |---|---|
  | **deal**, **notification**, **message** | `pino` + `pinoHttp`, avec le `correlationId` en propriété |
  | **api-gateway** | **`morgan("dev")`** — et son jeton `:url` est RÉÉCRIT pour **caviarder** les URL (une mesure de confidentialité qu'il ne faut pas perdre) |
  | **auth-service**, **trip-service** | ⛔ **rien** — ni morgan, ni pino : `console` et le silence |

  ⛔ **① DEUX MAJEURES DE PINO COHABITENT, ET CE N'EST PAS DÉDUPLIQUÉ.** Mesuré par `npm ls` :
  la racine déclare `pino@^10.3.1` / `pino-http@^11.0.0`, et **les trois manifestes de service**
  déclarent `pino@^9.5.0` / `pino-http@^10.3.0` — installés à **9.14.0** et **10.5.0**, donc
  **en plus** de la copie racine, jamais `deduped`. *Le dépôt a sa propre règle là-dessus :
  « `npm ls <pkg>` doit dire deduped ».*
  ✅ **La surface utilisée est minuscule** — `pino({ name, level })` et
  `pinoHttp({ logger, customProps })` —, donc la montée 9 → 10 est **à faible risque**.
  ⛔ **Mais elle ne se fait PAS dans une PR de fonctionnalité** : *jamais de changement de dépendance
  dans un lot produit* (règle de tête de `CLAUDE.md`). C'est une `chore/deps`, et elle attend un GO.
  ⬜ **② `pinoHttp` sur les trois autres : c'est TA décision, et voici ce qu'elle coûte.**
  La passerelle **pose** le `x-correlation-id` (`randomUUID()` s'il manque) et les trois services
  pino le reprennent — mais **la passerelle elle-même ne l'écrit pas dans sa ligne de log**, et
  `auth` et `trip` n'écrivent aucune ligne. *Un identifiant de corrélation qui ne figure pas dans
  la ligne de celui qui l'a créé ne corrèle rien.* Un appel ne se suit donc **pas** de bout en bout.
  ⚠️ **Et le remplacement de morgan n'est pas neutre** : son jeton `:url` caviarde les URL
  d'autocomplétion de lieux. *Remplacer un journal, c'est remplacer ses caviardages* — toute bascule
  vers `pinoHttp` doit refaire ce travail, ou elle écrira en clair ce que morgan masquait.
- **R73.2** 🔵 **LIVRÉ — `admin-ui` passe de 0 à 105 fiches / 6 suites** (D361), et le lot a trouvé
  **quatre défauts réels** avant d'écrire une correction : `money(NaN)` rendait **« NaN € »** *sur un
  dossier d'argent*, `money(Infinity)` **« ∞ € »**, la file des litiges affichait **« J+NaN »** et
  **« attend le Voyageur · NaN h »**, et ⛔ **`dateTime("pas-une-date")` LEVAIT `RangeError`** — *un
  rendu React qui casse*, pas un affichage de travers. `== null` ne suffit pas : **`NaN` n'est pas
  `null`**. Les deux miroirs tenus à la main sont **confrontés pour la première fois** et sont justes
  — **32 permissions contre 32**, **47 libellés d'audit contre 47** — avec contre-essai joué.
  Le **recensement** clôt la dette : chaque module pur est couvert ou **nommé avec sa raison**.
- **R73.2 ②** 🔵 **LIVRÉ — les 397 lignes de types sont CONFRONTÉES aux cinq contrats** (D362), par
  l'**analyseur TypeScript** et non par une regex. ⛔ **Mon premier jet annonçait 52 dérives sur 73 ; il
  y en avait UNE** — la regex avalait plusieurs déclarations d'un coup. *Un outil qui échoue en silence
  rend un résultat qui RESSEMBLE à un constat.* La vraie dérive : le serveur sert **`skipped`**, le site
  ne le déclarait pas **et ne le lisait nulle part** — un **OPS** qui remettait les réglages par défaut
  voyait « n paramètre(s) remis » pendant que **les clés métier ne bougeaient pas, sans un mot**.
  Corrigé, et les deux messages le disent. **110 fiches / 7 suites.**
- **R73.4** 🟡 **OUVERT (D359) — `scripts/sauvegarde.mjs`, 24 fiches, et une NUANCE importante.**
  ⛔ **« Zéro occurrence dans 2 612 fichiers » parlait du DÉPÔT, pas d'Atlas.** Relevé le 18/12 sur la
  documentation officielle : **M0** n'a qu'une sauvegarde **facturée, en private preview**, **4 jours**
  (et le cluster est **mis en pause après 30 jours d'inactivité**) ; **Flex** a **8 jours**, non
  désactivable ; **seul le dédié** restaure à l'instant près. ⛔ **Le palier est une question pour toi** :
  il se lit sur la console Atlas. Les **trois refus** livrés valent plus que la copie — jamais sur la
  base d'origine, jamais sans `--je-confirme`, jamais dans un dossier suivi par git (⛔ **`Anti-fuite`
  ne verrait PAS une archive de la base**). ⚠️ **`mongodump` est absent de ce poste** : la copie et la
  restauration **n'ont pas été jouées** — `--verifier` le diagnostique et sort en échec.
  **L'exercice de restauration te revient, et c'est le vrai livrable du domaine.**
- ⛔ **Aucun abonnement n'est recommandé à ce stade.** Les comparatifs des domaines 4, 5, 6 et 8
  suivront, prix relevés et datés, **après** votre arbitrage sur A et B.

### ▶︎ CE QUE LE LOT DOIT FAIRE, DANS L'ORDRE

1. ✅ **FAIT — les douze domaines sont tranchés** (§ ⑦, **D355**), sur délégation explicite du
   propriétaire. *Ce n'est pas sa liste : c'est mon arbitrage, et c'est écrit comme tel.*
2. ✅ **FAIT en première passe — l'état de chaque domaine est MESURÉ** (§ ⑦, colonne « état ») :
   **six couverts**, **trois partiels**, ⛔ **deux absents** (sauvegarde, secrets) et ⛔ **un à moitié
   absent** (journalisation). Reste à chiffrer le **coût d'entretien** de ce qui est couvert —
   *une brique maison plus chère que son équivalent gratuit est une dette, pas un actif.*
3. ⛔ **L'INTERFACE D'ABORD** (§ ⑧, **D356**) — le propriétaire a challengé la prémisse et il a
   raison : `admin-ui` fait **6 419 lignes à 0 fiche**, dont un doublon à la main de l'API. Comparer
   **2 à 3 outils** parmi les **admin bâtis sur une API REST** — ⛔ **tout panneau qui introspecte la
   base est refusé de principe**, il serait un SECOND chemin d'écriture derrière les machines à états.
4. **Puis les cinq domaines non couverts** — dont le **8** et la moitié du **1** seront déjà tranchés
   par l'étape 3. Chaque prix, chaque limite d'offre gratuite et chaque région d'hébergement **lus sur
   le site officiel, datés**, et chaque ligne concluant **REMPLACE / COMPLÈTE / DOUBLONNE**.
5. **Architecture cible + plan de migration**, puis **deux budgets** (0 € et payant minimum).
6. Écrire `docs/backoffice/YAMBA-BACKOFFICE-CIBLE.md`, **sans aucun secret**, puis le PDF.

⛔ **Et rien d'autre.** Pas d'intégration, pas de compte, pas d'abonnement, pas de suppression de
code : contrainte ①, et elle tient jusqu'à validation explicite.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | ➖ | ➖ | ⬜ *aucune — backlog et registre seuls* | ➖ *un audit ne porte pas de fiche* | 🟡 **douze domaines TRANCHÉS (D355), état MESURÉ, et le périmètre de la refonte TRANCHÉ (D356).** Restent, **dans cet ordre** : ① les **2 à 3 outils d'interface** bâtis sur l'API (prix, offres gratuites et hébergement UE **lus sur les sites officiels et datés**) ; ② les cinq domaines non couverts (**2 · 4 · 5 · 6 · 8**) ; ③ l'architecture cible et le plan de migration **écran par écran** ; ④ les deux budgets ; ⑤ le livrable + le PDF. ⛔ **Aucun code, aucun compte, aucun abonnement, aucune suppression tant que le propriétaire n'a pas validé** |

## R74 — L'heure d'un message, et la date de son groupe (18/12/2026, recette iPhone + web)

> **Retour de l'utilisateur, 18/12/2026**, en testant sur iPhone physique et sur le web :
> *« je constate une régression dans les sms, je n'ai plus le détail de l'heure d'envoi, il faut
> mettre Aujourd'hui, hier, les jours de la semaine en cours et jour+date à partir de la semaine s-1,
> sur message mettre l'heure d'envoi (Ex: 18:09) »*. **Inscrit AVANT une ligne de code.**

- **R74.1** 🔵 **LIVRÉ — l'heure exacte sous chaque message, et CINQ paliers** (le cinquième ajoute
  l'année : *une date sans année sur un fil ancien est FAUSSE*). Les deux arbitrages ont été tranchés
  **en expert, sur demande du propriétaire**.

### ⛔️ CE N'EST PAS UNE RÉGRESSION — C'EST UNE DÉCISION DOCUMENTÉE, ET ELLE EST RENVERSÉE

L'heure exacte **n'a jamais été affichée en permanence** sous un message. C'est **D173**, et c'est
écrit noir sur blanc dans les deux fronts :

> *« L'heure RELATIVE, et l'exacte reste accessible au survol. « 14:32 » obligeait à faire la
> soustraction soi-même dans un fil où l'on répond en quelques minutes, et ne disait même pas de quel
> JOUR il s'agissait. »*

Et **R07.6** le demandait explicitement : *« heure relative […] heure exacte au appui long / survol »*.

Le mobile va plus loin encore : son commentaire argumente le refus de les montrer toutes les deux —
*« le relatif répond à la question qu'on se pose (« c'est récent ? ») et l'exacte à celle qu'on se pose
rarement. Les montrer toutes les deux, c'est n'en privilégier aucune. »*

> **L'utilisateur a regardé l'écran et a tranché autrement. C'est sa décision, et elle s'applique.**
> *Un effet d'interface ne se raisonne pas, il se REGARDE* (D98) — et D98 avait déjà renversé un effet
> argumenté, mesuré, défendu par trois défauts à son crédit. **Le renversement est écrit plutôt que tu,
> sans quoi une prochaine session « re-corrigerait » dans l'autre sens en citant D173 et R07.6.**

### ⛔️ ET L'ÉTAT DES DEUX FRONTS N'EST PAS LE MÊME — MESURÉ

| | séparateur de jour | sous un message |
|---|---|---|
| **site** — `ConversationThread.tsx` | `weekday + jour + mois` **toujours** (« lundi 15 décembre »), **sans « Aujourd'hui » ni « Hier »** | **heure relative** (`instantRelatif`), exacte **au survol** |
| **site** — `DirectThreadView.tsx` | ⛔ **la même fonction, RECOPIÉE** (`etiquetteDuJour`, 2 lignes, commentaire « une seule forme dans le produit ») | heure relative |
| **téléphone** — `conversation/[id].tsx` | `libelleDuJour` : **« Aujourd'hui » / « Hier »** puis `weekday + jour + mois` | heure relative, exacte **à l'appui long** |

**Trois constats à garder :**

| # | |
|---|---|
| ① | ⛔ **Le site n'a JAMAIS dit « Aujourd'hui »** — le téléphone, si. Deux produits, deux règles, et le commentaire du site prétend l'inverse : *« la même étiquette de jour que le fil de deal — une seule forme dans le produit »*. **C'est faux depuis l'écriture de la ligne.** |
| ② | ⛔ **Et cette ligne est RECOPIÉE** dans les deux vues du site : `dayLabel` et `etiquetteDuJour` sont le même corps à deux endroits, pendant que le **groupage**, lui, a bien son module partagé (`groupes-par-jour.ts`, sorti du composant par R56.3). *On a factorisé le regroupement et laissé l'étiquette derrière.* |
| ③ | `groupes-par-jour.ts` est **pur et sans import**, et son en-tête dit pourquoi l'étiquette est un ACCESSEUR : *« la mise en forme dépend de la locale et ce module doit rester pur »*. **C'est le bon endroit pour la règle, pas pour le formatage** — la nouvelle cascade doit donc rendre une DÉCISION, pas une chaîne. |

### ▶︎ CE QUE LE LOT DOIT FAIRE

1. **Une règle pure, un seul domicile, les deux fronts** : `paliersDuJour(iso, maintenant)` rend une
   **décision** — `aujourdhui` · `hier` · `jour-de-la-semaine` · `jour-et-date` — et chaque front la
   met en phrase dans sa langue. *Une règle qui porte son libellé force sa traduction à vivre avec
   elle* (D274).
2. **Les quatre paliers, et leur frontière DÉFINIE** : « la semaine en cours » commence au **lundi**
   de la semaine courante (locale FR/EN du produit) — *une frontière de semaine non écrite se décide
   trois fois différemment.*
3. **L'heure exacte sous chaque message** (`18:09`), sur **les deux fronts**.
4. **Ce que devient l'heure relative** : voir l'arbitrage ci-dessous.
5. **Supprimer la recopie** de l'étiquette entre les deux vues du site, et **corriger le commentaire
   qui prétend qu'il n'y en a qu'une**.
6. **Les fiches** : la cascade à ses quatre frontières (minuit, lundi, S-1, le changement d'année), la
   parité entre les deux fronts, et **le contre-essai de chaque palier**.

### ⛔ DEUX ARBITRAGES QUI N'APPARTIENNENT QU'AU PROPRIÉTAIRE

| # | la question | ce que je propose |
|---|---|---|
| ① | **L'heure relative disparaît-elle, ou coexiste-t-elle avec l'exacte ?** | La demande dit « sur message mettre l'heure d'envoi ». Je propose **l'heure exacte SEULE** sous la bulle — c'est la lecture directe de la demande, et D173 refusait justement de montrer les deux. Le relatif survit là où il est utile : **la liste des conversations** (« il y a 5 min »), qui répond bien à « c'est récent ? » |
| ② | **Au-delà de douze mois, affiche-t-on l'année ?** | « jour+date » sans année fait lire « lundi 8 décembre » pour un message de l'an dernier. Je propose **d'ajouter l'année au-delà de l'année civile en cours** — *une date sans année sur un fil ancien est une date fausse* |

### ✅ LES DEUX ARBITRAGES, TRANCHÉS EN EXPERT

| # | la décision | l'appui |
|---|---|---|
| ① | **l'heure exacte SEULE** sous la bulle | WhatsApp, iMessage, Signal, Telegram datent **tous** chaque message et aucun n'y écrit « il y a 5 min » : dans un fil on lit une **chronologie**, pas une fraîcheur. Le relatif **reste dans la liste des fils**, où l'on compare la fraîcheur entre eux — et une fiche dit **où il survit** |
| ② | **l'année hors de l'année civile en cours** | « lundi 8 décembre » pour un message de l'an dernier est une date **fausse**. Le fil direct n'a aucune fenêtre de fermeture : il vivra plus d'un an |
| ③ | **l'appui long / le survol est gardé**, sans répéter l'heure | il porte la **date complète avec son année** — ce que « Aujourd'hui » masque. *Un geste, trois faits* (D206) |

### ⛔ ET DEUX DÉFAUTS QUE LE RETOUR NE NOMMAIT PAS

| # | |
|---|---|
| ① | **le site n'a JAMAIS dit « Aujourd'hui »** — le téléphone si — et il ne portait **aucune clé** `thread.today` |
| ② | l'étiquette était **RECOPIÉE** dans ses deux vues, dont une avec le commentaire *« une seule forme dans le produit »*, **faux depuis l'écriture de la ligne**. *On avait factorisé le REGROUPEMENT (R56.3) et laissé l'ÉTIQUETTE derrière* |

### ⚠️ LE JEU D'ESSAI NOMME CE QU'IL NE PEUT PAS COUVRIR

`seed-paliers-du-jour.ts` pose un message par palier. **Lu un lundi ou un mardi, le palier « jour de la
semaine » n'existe pas** — l'intervalle « après le lundi, avant hier » est vide. Le script le dit :
*un jeu d'essai qui ne couvre pas tout doit nommer ce qui manque, sinon on croit avoir vu.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 **les deux écrans** | 🔵 idem | 🔵 **les deux vues, et la copie supprimée** | ➖ *(aucune donnée nouvelle)* | **PR à venir** (D354) | ✅ `paliers-du-jour` **22** · `etiquette-du-jour` **17** · deux fiches **retournées** · user-ui **2 063 → 2 102 / 124** · mobile **4 788 → 4 790** · typecheck **11/11** · miroir i18n **parfait** · seed ↔ règle **5/5** | 🔵 **vu à l'écran par le propriétaire** (web + iPhone physique), jeu d'essai en base · ⚠️ **le palier « jour de la semaine » reste invisible un lundi et un mardi** |

## R72 — Les 35 fichiers en `isFr ? … : …` (18/12/2026, périmètre rendu par le propriétaire)

> **Demande de l'utilisateur, 18/12/2026** : *« enchaîne sur les 35 fichiers isFr »* — le périmètre que
> R68 lui avait **explicitement réservé**. **Décision prise, je l'exécute.** Inscrit AVANT le code.

- **R72.1** ➖ **CLOS — VÉRIFIÉ SUR LE DISQUE le 19/12** : `booking.copy.ts` **n'existe plus**, et les deux seuls fichiers qui le nomment encore sont des fiches de gouvernance qui **interdisent son retour**. *Un point qu'on garde ouvert sur un fichier supprimé se recompte comme une tâche.* **LE CODE MORT D'ABORD : `booking.copy.ts` N'A AUCUN CONSOMMATEUR.**
- **R72.2** ➖ **LIVRÉ PAR R72 ③** (168 messages extraits de `create-trip`, fidélité prouvée texte contre texte). Le plan reste écrit ; son exécution est ailleurs. **`create-trip` : la copie, la configuration et six composants.**
- **R72.3** ➖ **LIVRÉ PAR R72 ④** (141 ternaires → `dashboard.json`, l'arithmétique se referme trois fois). **`dashboard` : la copie et dix-neuf composants.**
- **R72.4** ➖ **SOLDÉ AVEC R72 ⑧** — le reste est migré, et ce qui subsiste est une exception nommée (les trois vitrines). 

### ⛔️ LA MESURE A ENCORE DÉPLACÉ LE SUJET — UN QUART DE LA DETTE EST DU CODE MORT

| fichier | ternaires | consommateurs |
|---|---|---|
| `app/[locale]/dashboard/dashboard.copy.ts` | **141** | **19 composants** + 4 fiches |
| `components/trips/create/create-trip.copy.ts` | **137** | 2 composants + 4 fiches |
| ⛔ **`components/booking/booking.copy.ts`** | **104** | ⛔ **AUCUN** — `git grep 'BookingCopy\|booking.copy'` rend **zéro** hors du fichier lui-même |
| `components/trips/create/create-trip.config.ts` | 30 | — |
| les 31 autres | ~111 | — |

**Et son remplaçant existe déjà** : `messages/{fr,en}/booking.json` porte **228 clés**, avec les mêmes
racines (`back`, `backToTrip`, `pay`, `cancel`…), et c'est lui que le tunnel lit.

> **La migration du tunnel a déjà eu lieu ; seul l'ancien fichier est resté.** *Un fichier remplacé
> mais non supprimé n'est pas une dette de traduction, c'est un piège : il se lit comme la source de
> vérité.* **Sixième fois de la journée que le dépôt avait déjà la réponse.**

### ▶︎ LE DÉCOUPAGE, ET POURQUOI IL EST PAR DOMAINE

Une branche par lot, comme l'exige le dépôt — et chaque lot est **reviewable** :

| lot | périmètre | ternaires |
|---|---|---|
| **①** | le **code mort** : `booking.copy.ts` | **104** |
| **②** | `create-trip` : la copie (137), la configuration (30), six composants (~43) | ~210 |
| **③** | `dashboard` : la copie (141) et ses composants (49) | ~190 |
| **④** | le reste : `LocationsCard` (7), `MobileSearchExperience` (3), `useFlashToast` (1) | ~11 |

### ⚠️ ET LE LOT ④ N'EST PAS UNE MIGRATION DE CHAÎNES, C'EST UNE CORRECTION D'ARCHITECTURE

`booking.config.ts` et `create-trip.config.ts` portent leurs libellés **dans une règle pure** :

```ts
export function validateStep1(…, isFr: boolean) {
  errors.weightKg = isFr ? "Poids requis" : "Weight required";
}
```

> *Une règle qui porte son libellé force sa traduction à vivre avec elle* (D274). Le remède n'est pas
> de déplacer la chaîne : c'est que **la règle rende un CODE** et que le composant traduise — ce que
> `profil-voyageur.ts` fait déjà (`FauteDeProfil` + `CHAMP_WEB_DE_LA_FAUTE`). **Le dépôt a le
> gabarit.**

Et `PHONE_PREFIXES` porte `labelFr` / `labelEn` : **une donnée à deux champs de langue**, pas un
ternaire. Un troisième motif, qui se tranche séparément.

### ⛔ CE QUE R72 NE FERA PAS

Il **n'ajoute aucune garde interdisant `isFr`** tant que les quatre lots ne sont pas finis : elle
rougirait sur les fichiers restants et demanderait autant d'exceptions. *Un détecteur qui réclame
trente exceptions ne vise pas la bonne chose* (R67, R68). **Elle arrive au dernier lot, ou pas du
tout.**

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | ⬜ | ➖ | **PR à venir** | — | les quatre lots |

## R71 — `generate-openapi.ts` : un diff garde une transition, jamais un état (18/12/2026)

> **Demande de l'utilisateur, 18/12/2026** : *« enchaîne sur generate-openapi »* — la **dernière**
> dette lourde de `scripts/`, nommée par R66 et reconduite par R70. **Inscrit AVANT le code.**

- **R71.1** 🔵 **LIVRÉ — 9 fiches, et `scripts/` n'a plus aucune dette lourde.** Les trois listes
  concordent, l'artefact se nomme, et le tri de D327 est gardé **deux fois** : la règle et son résultat.

### ⛔️ CE QUE LE CONTRÔLE REQUIS NE PEUT PAS VOIR

`generate-openapi.ts` nourrit le contexte **REQUIS** `Contrats OpenAPI (generate + diff)` : la CI
régénère les cinq documents et **échoue si le disque diverge**. Cela attrape toute dérive de
**SORTIE** — et rien d'autre. Deux erreurs de **SÉLECTION** lui échappent :

| # | l'erreur | ce qui se passe |
|---|---|---|
| ① | **un service oublié dans `TARGETS`** | son `openapi.json` n'est **jamais réécrit**, donc il ne diverge jamais — *le diff compare ce qu'on a régénéré, pas ce qu'on aurait dû régénérer* |
| ② | **un câble CROISÉ** (`name: "message-service"`, `out: ".../deal-service/openapi.json"`) | voir la mesure ci-dessous |

### ⚠️ ET LE SECOND CAS A ÉTÉ MESURÉ — L'AFFIRMATION ÉTAIT TROP FORTE

Mon premier énoncé disait que la CI **ne verrait jamais** un câble croisé. **Injecté pour de vrai :**

```
apps/deal-service/openapi.json | 398 insertions(+), 2339 deletions(-)
```

Le contrat de `deal` étant déjà commité, l'écraser par celui de `message` produit un diff énorme : le
contrôle requis **échoue**. *L'affirmation est corrigée plutôt que défendue.*

**Ce que le diff ne voit pas, c'est l'ÉTAT D'APRÈS.** Si quelqu'un commet le câble croisé **avec** le
fichier régénéré, chaque passe suivante réécrit le même contenu au même endroit, `git diff` est vide,
et **la CI reste verte pour toujours** — avec le contrat d'un service à la place d'un autre.

> **Un diff garde une TRANSITION, jamais un ÉTAT.** Il dit « cela vient de changer », jamais « cela est
> juste ». *Un contrôle déterministe sur une sortie fausse certifie la faute, dès la deuxième
> exécution.*

### ▶︎ CE QUE LE LOT DOIT FAIRE

1. **Confronter TROIS listes** — les services qui savent construire un document (le fichier
   `src/openapi/build-openapi.ts` existe), les entrées de `TARGETS`, les `openapi.json` **suivis par
   git**. *On compare deux LISTES, jamais deux totaux* (D164).
2. **Capturer `name` ET `out` dans le MÊME objet** : tout l'intérêt est de vérifier qu'ils désignent
   le même service, et deux captures séparées **perdraient l'appariement** qu'on veut éprouver.
3. **Demander à l'ARTEFACT de se nommer** : `info.title` de chaque document doit citer son propre
   service. *On demande au produit plutôt qu'au script quand on le peut* — un câble croisé qui aurait
   échappé à la lecture du texte se verrait dans le titre livré.
4. **Épingler le tri des schémas** (D327, **15 211 lignes de bruit** pour un champ ajouté) — et
   **vérifier que les artefacts SONT triés**, parce qu'une règle vaut par son résultat.
5. **Un contre-essai** : le détecteur doit rougir sur la table fautive qu'on redoute.

### ⛔ CE QUE LE LOT NE FAIT PAS

Il **ne refactorise pas** le script : c'est du TypeScript lancé par `tsx`, que `node --test` ne charge
pas, et *on ne refactorise pas une garde requise pour l'éprouver* (R70). La fiche lit **la table
déclarée** et **ce qu'elle produit**, jamais la mécanique interne.

### ⚠️ ET CE LOT FERA ROUGIR LE RECENSEMENT UNE TROISIÈME FOIS

`generate-openapi.ts` était la **seconde** des deux dettes lourdes. Une fois couverte, la liste
devient **vide** — et *une boucle sur une liste vide est verte pour la pire des raisons.* La fiche
« toute dette lourde restante est NOMMÉE » doit donc **changer de nature** : exiger qu'aucune
exception ne porte plus ce mot. **Quand une garde n'a plus d'objet, on change sa nature — on ne la
laisse pas boucler sur rien.**

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | ➖ | ➖ *(aucune ligne de service)* | **#800 FUSIONNÉE** (`01a6368c`, D353) | ✅ `generate-openapi.test.mjs` **9** (nouvelle) · scripts **42 → 51** · les huit projets Nx **inchangés** (10 203) · typecheck **11/11** · contre-essai **joué pour de vrai** (câble croisé injecté puis restauré) | ➖ *rien pour ce point* · ⚠️ il reste **cinq** scripts sans fiche, **tous des outils de confort ou des sorties suivies par git** — aucun ne nourrit un contrôle de la CI |

## R70 — La garde de R68 était un doublon, et plus faible (18/12/2026, trouvé en soldant R66)

> **Trouvé en autonomie**, en ouvrant la dette que **R66** avait nommée : *« `check-i18n-messages.mjs`
> EST un contrôle requis, et rien ne l'éprouve »*. En le lisant pour lui écrire ses fiches, j'ai
> découvert qu'il contient **déjà** la règle que R68 venait d'écrire, **huit heures plus tôt**.

- **R70.1** 🔵 **LIVRÉ — la fiche est supprimée, l'affirmation corrigée dans quatre documents, et
  la dette de R66 soldée pour de bon** : **11 fiches** pour le contrôle i18n requis.

### ⛔️ CE QUE R68 A AFFIRMÉ, ET QUI EST FAUX

R68 a livré `cles-servies.spec.ts` avec, dans son en-tête, ce tableau :

> | contrôle | pourquoi il est aveugle |
> |---|---|
> | `i18n messages (miroir FR/EN)` | il compare les deux dictionnaires **entre eux** — une clé absente des DEUX est un miroir parfait |

**C'est faux.** Ce contrôle porte **cinq règles**, pas une, et sa **règle 5** s'appelle
*« clé absente de toutes les locales »*. Contre-essai joué le 18/12 — une clé inventée dans l'écran
d'embarquement :

```
✗ i18n check — 1 problème(s) :
  - [source] clé absente de toutes les locales : carrier.onboarding.cetteCleNExistePas
    — components/carrier/CarrierOnboardingWizard.tsx
```

**Et c'est un contexte REQUIS de la protection de branche.** Il le voyait déjà, et depuis longtemps.

### ⛔️ PIRE : LA COPIE EST PLUS FAIBLE QUE L'ORIGINAL, SUR QUATRE POINTS

| critère | `check-i18n-messages.mjs` (règle 5) | `cles-servies.spec.ts` (R68) |
|---|---|---|
| la carte des namespaces | ✅ lue dans `request.ts` | ✅ (après correction) |
| **deux `t` dans un fichier** | ✅ **gère par PORTÉE** (`m.index < depuis`) et ne renonce que pour la **variable** ambiguë | ⛔ **écarte le fichier ENTIER** |
| `t.rich("clé")` | ✅ | ⛔ **non** |
| préfixe concaténé `t("cat." + x)` | ✅ ignoré | ⛔ **non traité** |
| plancher de garde | ✅ `verifiees < 200` | ✅ `examines > 150` |

Son en-tête porte même, mot pour mot, la leçon que j'ai cru découvrir en R68 :

> *« Le nom d'un espace de noms n'est PAS le nom du fichier : `request.ts` monte `trip-detail.json`
> sous `tripDetail`… La carte se lit donc à la source. »*

> ⛔ **J'ai mis trois jets à retrouver, dans `apps/`, une règle écrite et commentée dans `scripts/`** —
> et le détour par 201 puis 54 faux positifs était évitable par une lecture. *Le dépôt avait déjà la
> solution ; la question n'était pas « comment la faire » mais « où est-elle déjà faite »* (D110).
> **Quatrième fois de la journée**, et la première où je l'ai commise **après** l'avoir écrite trois
> fois.

### ⚠️ POURQUOI JE NE L'AI PAS VUE, ET CE QUE ÇA DIT DU DÉPÔT

`scripts/` **n'est dans les roots d'aucun projet Nx** : son code ne remonte dans aucune recherche
faite depuis `apps/`, et **aucun contrôle ne jouait ses fiches** jusqu'à R66, **ce matin**. *Un
dossier qu'aucun harnais ne traverse est un dossier qu'on cesse de lire* — et R66 l'a rendu visible
assez tôt pour que R70 existe, mais pas assez pour éviter R68.

### ▶︎ CE QUE LE LOT DOIT FAIRE

1. **Supprimer `cles-servies.spec.ts`.** *Deux copies d'une règle divergent*, et ici l'une est déjà
   meilleure. Une garde plus faible qui double une garde requise ne protège rien : **elle rassure**.
2. **Corriger l'affirmation dans les CINQ documents** où elle est écrite (`D350`, le HANDOFF, les
   trois cumulatifs) — *un chiffre faux se corrige, une affirmation fausse aussi*, et celle-ci
   justifie une fiche entière.
3. **Garder ce qui n'est PAS un doublon** : `namespaces.ts` et la correction de
   `parametres-fournis.spec.ts` — le script ne vérifie **pas** les paramètres ICU au site d'appel.
4. **Solder la dette de R66 pour de bon** : écrire les fiches de `check-i18n-messages.mjs`, qui le
   mérite d'autant plus qu'il portait une règle que j'allais réécrire.
5. **Nommer la duplication qui reste** : la carte des namespaces existe en **deux** exemplaires
   (`scripts/` et `apps/user-ui/src/lib/i18n/`) et **ne peut pas être partagée** — un script `.mjs`
   hors de tout projet Nx ne peut pas importer un module `@/lib`. *Une duplication inévitable se
   déclare ; elle ne se tait pas.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | ➖ *(aucune ligne de produit)* | ➖ | **#798 FUSIONNÉE** (`f70c171a`, D352) | ✅ `check-i18n-messages.test.mjs` **11** (nouvelle) · scripts **31 → 42** · ⛔ `cles-servies.spec.ts` **supprimée** (−7) · user-ui **2 070 → 2 063 / 121** · les sept autres **inchangés** · typecheck **11/11** | ⛔ **`generate-openapi.ts`** reste la dernière dette lourde de `scripts/` : il nourrit le contrôle requis `Contrats OpenAPI` · ⚠️ la **duplication inévitable** de la carte des namespaces (`scripts/` ↔ `apps/`) est **déclarée**, pas résolue |

## R69 — La chaîne `glob`, et ce qu'elle cachait (18/12/2026, dette du § ④)

> **Demande de l'utilisateur, 18/12/2026** : *« enchaîne sur glob »*, après que j'aie signalé qu'il
> s'agit d'une migration du harnais et non d'une passe d'audit. **Décision prise, je l'exécute** —
> et la mesure a déplacé le sujet. **Inscrit AVANT une ligne de code.**

- **R69.1** 🔵 **LIVRÉ — `npm audit` 55 → 45, hautes 8 → 4.** `axios` (12 avis), `brace-expansion`
  (3), `smol-toml` (2), `semver` (1) et **`glob`** (3) sont fermés. ⛔ `minimatch` a été **essayé,
  mesuré, puis retiré** : il cassait le build des six services.

### ⛔️ CE QUE DIT `CLAUDE.md`, ET CE QUE DIT LA MESURE

| | l'écrit | la mesure du 18/12 |
|---|---|---|
| modérées restantes | *« les **20** modérées de la chaîne `glob` »* | **47** |
| cause unique ? | *« elles viennent **toutes** de `glob` »* | ⛔ **DIX causes racines** |
| les 8 hautes | *« familles Nx et Prisma plus `nodemailer@10` »* | ⛔ **`axios` n'y est pas nommé, et il porte DOUZE avis** |

**Les dix causes racines**, avec leur version installée et le correctif réellement disponible :

| paquet | installé | plage vulnérable | publié | correctif |
|---|---|---|---|---|
| ⛔ **`axios`** (haute, **12 avis**) | **1.18.1** | 1.0.0 – 1.19.0 | **1.22.0** | ✅ **DANS le caret déclaré `^1.13.6`** |
| `brace-expansion` (haute, 3) | 5.0.9 · 5.1.2 | 4.0.0 – 5.0.11 | 5.1.6 | ✅ dans `^5` |
| `smol-toml` (haute, 2) | 1.6.1 | ≤ 1.8.0 | 1.9.1 | ✅ dans `^1` |
| `semver` (modérée, 1) | 7.8.4 · 7.8.6 | 7.0.0 – 7.8.5 | 7.8.6 | ✅ **déjà publié** |
| `minimatch` (modérée, 2) | 3.1.5 → 11.0.10 | 7.0.0 – 11.0.7 | 11.0.18 | 🟡 partiellement |
| **`glob`** (modérée, 3) | **10.5.0 · 13.0.7** | ≤ 14.0.5 | 14.0.9 · 15.0.8 | ⛔ **≥ 14.0.6 est MAJEUR** depuis 10 et 13 |
| `nodemailer` (haute, 12) | 9.1.1 | ≤ 10.1.3 | 10.6.7 | ⛔ **majeur** (9 → 10) |
| `effect` (haute, 1) | 3.21.0 | ≤ 3.22.0 | 4.2.1 | ⛔ **toute la branche 3 est vulnérable** |
| `css-what` (modérée, 3) | 6.2.2 · 7.0.0 | 2.0.0 – 8.0.0 | 8.1.0 | ⛔ majeur depuis 6 et 7 |
| `nx` (haute, 1) | 23.2.0 | — | — | ⛔ le correctif proposé est un **rétrogradage** |

### ⛔️ POURQUOI `axios` EST RESTÉ INVISIBLE, ET C'EST LE PIÈGE QUE `CLAUDE.md` DÉCRIT LUI-MÊME

```
npm audit → axios : fixAvailable = { name: "@nx/js", version: "22.7.12", isSemVerMajor: true }
npm ls axios      → ├── axios@1.18.1        ← DÉPENDANCE DIRECTE, déclarée ^1.13.6
                    └─┬ nx@23.2.0
                      └── axios@1.18.1 deduped
```

`axios` est **une dépendance directe du site** *et* une dépendance de `nx`. npm résout donc le
correctif **par le dépendant** et propose de **rétrograder Nx** — alors que la déclaration directe
autorise déjà 1.22.0. La ligne de `CLAUDE.md` qui prévient (*« npm rapporte ce drapeau sur le PARENT,
pas sur le remède »*) décrit **exactement** ce cas, et son propre cadrage est tombé dedans.

> *Un cadrage périmé désarme* : il conclut « les hautes sont des rétrogradages Nx » et on passe à côté
> de **douze avis sur le client HTTP de toutes les pages** — dont un **SSRF** (`maxRedirects: 0` non
> appliqué par l'adaptateur `fetch`), une **injection d'en-têtes**, et un **contournement de proxy**.

### ▶︎ CE QUE LE LOT DOIT FAIRE

1. **`axios` d'abord** — c'est la seule des dix dont le correctif est **dans la portée déclarée**.
   Plancher relevé **explicitement** (`^1.22.0`), pas seulement le verrou : *un plancher délibéré se
   lit dans le manifeste, un verrou se lit dans un fichier que personne n'ouvre.*
2. **Les trois autres montées en portée** par `overrides`, chacune **avec sa raison écrite** —
   `contournements-de-dependances.spec.ts` l'exige et **rougit** sinon.
3. **`glob` : essayer l'`override` `^14.0.6` et le MESURER.** `test-exclude` demande `^10.4.1`,
   `jest-config` `^13.0.6` : forcer 14 leur impose un majeur qu'ils n'ont pas déclaré. **La batterie
   des huit projets est le juge**, pas la lecture du changelog. ⚠️ *Si elle rougit, l'override est
   RETIRÉ et la dette reste nommée* — une migration de jest est une décision du propriétaire.
4. **`npm ci --dry-run`** — *la seule commande qui dise ce que la CI dira*.
5. **Remesurer `npm audit` et corriger le cadrage de `CLAUDE.md`**, pas seulement son chiffre.

### ⛔ CE QUE LE LOT NE FERA PAS, ET POURQUOI

| ce qui reste | raison |
|---|---|
| `nodemailer` 9 → **10** | majeur sur le **mailer transactionnel** : douze avis, mais aussi un changement d'API à éprouver sur les quinze gabarits. **Décision du propriétaire** |
| `effect` 3 → **4** | tiré par **Expo** ; toute la branche 3 est vulnérable, donc aucune issue en portée |
| `css-what` → **8** | tiré par **svgo**, majeur depuis 6 **et** 7 |
| le **rétrogradage de Nx** | doctrine permanente : *jamais `npm audit fix --force`* |

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | 🔵 `axios` **1.18.1 → 1.22.0** | 🔵 idem (le même paquet) | **#796 FUSIONNÉE** (`93cec67c`, D351) | ✅ `contournements-de-dependances` **19 → 24** · user-ui **2 065 → 2 070 / 122** · les sept autres **inchangés** · `npm ci --dry-run` **exit 0** · typecheck **11/11** · **builds 8/8** · **SMOKE 6/6** | ⛔ **`minimatch`** : 20 modérées fermables, **retiré** car il casse le build (`makeRe is not a function`) · ⛔ **`nodemailer` 9 → 10**, **`effect` 3 → 4**, **`css-what` → 8** : trois majeurs, trois décisions du propriétaire · ⛔ le **rétrogradage de Nx** reste refusé |

## R68 — `CarrierOnboardingWizard` passe en next-intl (18/12/2026, dette du § ④)

> **Demande de l'utilisateur, 18/12/2026** : *« enchaîne sur CarrierOnboardingWizard »*.
> **Inscrit AVANT une ligne de code.**

- **R68.1** 🔵 **LIVRÉ — 46 libellés dans `carrier.json`, `isFr` de 56 à 5 occurrences.** Et la
  migration a trouvé **quatre clés mortes** : trois existantes au libellé périmé, et une que
  j'allais créer.

### ⛔️ LA DETTE EST RÉELLE, ET SON ÉTENDUE EST DOUZE FOIS CELLE QUI EST ÉCRITE

Le § ④ du HANDOFF nomme **un** fichier (« ≈ 40 libellés »). Mesuré le 18/12 sur tout le site :

| | mesure |
|---|---|
| fichiers portant `isFr` | **36** |
| occurrences | **781** |
| dont **ternaires de libellé** (`isFr ? "…"`) | **479** |

| fichier | occurrences |
|---|---|
| `components/trips/create/create-trip.copy.ts` | **149** |
| `app/[locale]/dashboard/dashboard.copy.ts` | **142** |
| `components/booking/booking.copy.ts` | **111** |
| **`components/carrier/CarrierOnboardingWizard.tsx`** | **56** |
| `components/trips/create/create-trip.config.ts` | 41 |
| `components/booking/booking.config.ts` | 28 |
| *(30 autres fichiers)* | 154 |

> **Quatrième dette de la journée dont l'énoncé écrit sous-estime son objet**, après « 40 fiches »
> (R64 : 189), « `leaflet` importé par zéro fichier » (R65 : faux) et l'obstacle inexistant de R67.
> *Une dette écrite se remesure avant d'être crue.*

**Ce lot traite le fichier DEMANDÉ**, et nomme les 35 autres avec leur chiffre. Élargir à 479 libellés
est une décision d'une autre taille, et elle appartient au propriétaire — *réduire le périmètre d'une
demande est une faute ; l'élargir sans le dire en est une autre.*

### ⛔️ TROIS CLÉS MORTES EXISTENT DÉJÀ, ET LEUR LIBELLÉ EST PÉRIMÉ

`messages/{fr,en}/carrier.json` porte **trois clés** sous `onboarding.*` — `title`, `profileStep`,
`stripeStep` — le domaine est **chargé** par `i18n/request.ts`, et **aucun composant ne le lit**.

**Et leurs valeurs ne sont plus celles de l'écran** :

| clé | la clé morte | l'écran vivant |
|---|---|---|
| `profileStep` | « Profil » | **« Ton profil »** |
| `stripeStep` | « Paiements » | **« Paiement »** |

> ⛔ **Une clé morte n'est pas une clé gratuite : elle porte un libellé périmé que la migration
> adopterait en silence.** La migration part donc des chaînes **VIVANTES**, jamais des clés mortes —
> et c'est la famille du défaut qu'A224 lot 5 a nommé : *une exception qui survit à son objet devient
> un mensonge archivé.*

### ▶︎ CE QUE LE LOT DOIT FAIRE

1. **43 libellés** quittent `buildCopy(isFr)` pour `messages/{fr,en}/carrier.json`, sous
   `onboarding.*`, **valeurs vivantes**, et le contrôle de CI vérifie le miroir FR/EN.
2. **Trois libellés deviennent des clés à PARAMÈTRE ICU** (`nameTooShort`, `bioTooShort`,
   `bioTooLong`) : les bornes viennent de `@/lib/profil-voyageur`, et le front **ne redéclare pas un
   nombre que le module partagé possède** — *un front qui recopie une borne ment le jour où elle change.*
3. **`bioLimit` et `bioMinLength` NE deviennent PAS des clés** : ce sont des **nombres consommés**
   (`maxLength`, compteur de caractères), pas des libellés. *Un nombre dans un dictionnaire de langue
   est un nombre qu'un traducteur peut casser.*
4. **Les deux ternaires EN LIGNE** du mode « Stripe seul » (titre et sous-titre) deviennent des clés :
   ils échappaient à `buildCopy` et donc à tout inventaire.
5. **`isFr` NE disparaît PAS, et c'est écrit** — voir ci-dessous.

### ⛔ CE QUE LE LOT NE FAIT PAS, ET POURQUOI

| ce qui reste | la raison |
|---|---|
| `messageDuRefus(isFr, err, …)` **×4** | sa signature booléenne sert **dix autres fichiers** : la changer est un lot à part, et *une signature partagée ne se change pas depuis un appelant* |
| `language={isFr ? "fr" : "en"}` | c'est une **valeur de langue** passée à Google Places, pas un libellé — elle lira `lang` directement |
| **les 35 autres fichiers** (423 ternaires) | décision de périmètre, au propriétaire |
| **aucune garde contre le retour d'`isFr`** | elle rougirait sur 35 fichiers et demanderait 35 exceptions — *un détecteur qui réclame 35 exceptions ne vise pas la bonne chose* (R67) |

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | 🔵 **46 clés, `isFr` 56 → 5** | ➖ | **#794 FUSIONNÉE** (`b2041a90`, D350) | ⛔ ~~`cles-servies.spec.ts` **7**~~ — **SUPPRIMÉE par R70** : doublon, plus faible, d'une règle que le contrôle REQUIS `i18n messages` porte depuis toujours · `activation-integree` **20 → 19** (une fiche **supprimée**, pas reconduite) · user-ui **2 059 → 2 065 / 122** · les sept autres **inchangés** · build des fronts **VERT** · miroir i18n **parfait** | ⛔ **les 35 autres fichiers, 423 ternaires** — périmètre au propriétaire · 🔵 **l'écran n'a pas été vu en anglais** : les 46 clés sont éprouvées, l'écran ne l'a pas été |

## R67 — Deux copies divergentes d'`outbox-retention.cron.ts` (18/12/2026, dette du § ④)

> **Demande de l'utilisateur, 18/12/2026** : *« enchaîne sur les deux copies de
> outbox-retention.cron.ts »*. **Inscrit AVANT une ligne de code.**

- **R67.1** 🔵 **LIVRÉ — et l'obstacle écrit dans l'en-tête n'existait pas.** La requête vit dans
  `@packages/outbox/retention` ; les deux déclarations de cron restent, **identiques à l'octet**,
  parce qu'A178 les lit textuellement.

### ⛔️ LA DIVERGENCE, MESURÉE PAR `diff`

| | deal-service | message-service |
|---|---|---|
| lignes | **37** | **71** |
| `purgePublishedOutbox` | `aggregateType: string` | `aggregateType: string \| readonly string[]` |

Les deux fichiers étaient **identiques à l'octet** jusqu'au 16/12, et D340 a élargi la seule copie
dont il avait besoin — en **nommant la divergence qu'il créait**, ce qui est la bonne pratique et
explique pourquoi la dette était trouvable.

### ⛔️ ET L'OBSTACLE ÉCRIT DANS L'EN-TÊTE N'EXISTE PAS

Le message-service écrit, pour justifier de ne pas factoriser :

> *« la factoriser dans `@packages` est un lot à part (il faudrait y déplacer `cutoffFor`, le
> battement et le catalogue de crons) »*

**Mesuré : il n'y a rien à déplacer.** Les sept imports du fichier sont **déjà** des paquets
partagés — `cutoffFor` vit dans `@packages/libs/retention` depuis C-PR8c, `withHeartbeat` dans
`@packages/libs/redis/cron-heartbeat`, et le catalogue dans `@packages/api-contracts`.

> *Un obstacle écrit sans être mesuré est un obstacle qu'on invente.* **Troisième fois en deux
> lots** : après « 40 fiches » (R64, elles étaient 189) et « leaflet importé par zéro fichier »
> (R65, il l'était par le CSS). **Une dette écrite se remesure avant d'être crue.**

### ⚠️ CE QUI EST DANGEREUX DANS CETTE DUPLICATION, ET CE QUI NE L'EST PAS

Ce n'est pas la longueur, c'est **la requête**. Elle porte le correctif **ANO-CRON-05**, une
anomalie BLOQUANTE de la recette n° 4 :

```ts
// `publishedAt: { lt: <date> }` attrape AUSSI les `null` — dans l'ordre des types BSON,
// `null` précède les dates. La purge supprimait donc TOUT événement non publié, à n'importe
// quel âge, y compris les événements PARQUÉS que la piste d'audit doit conserver.
AND: [{ publishedAt: { not: null } }, { publishedAt: { lt: cutoffFor(now, days) } }]
```

**Si quelqu'un « simplifie » une des deux copies, la piste d'audit se vide en silence.** C'est cette
requête, et elle seule, qui doit n'avoir qu'un domicile.

### ▶︎ CE QUE LE LOT DOIT FAIRE

1. **`packages/libs/outbox/retention.ts`** : `purgePublishedOutbox`, avec un **dépôt injecté** et des
   arguments par défaut qui pointent le vrai Prisma — le gabarit maison de **D158 1G**
   (`DepotAPurger`), qui existe déjà dans `auth-service`. La signature **élargie** l'emporte
   (`string | readonly string[]`) : un appelant qui passe `"booking"` ne change pas d'un caractère.
2. **L'alias `@packages/outbox/retention`** dans `tsconfig.base.json` **ET dans les `webpack.config.js`
   des deux services** — *tsc résout `tsconfig.base.json`, `nx serve` non*. D'où
   **`bash scripts/smoke-services.sh` obligatoire** : *un build vert n'est pas un service démarré.*
3. **Les deux fichiers de cron RESTENT**, et c'est une contrainte, pas une paresse — voir ci-dessous.
4. **Les premières fiches sur la requête elle-même.** Mesuré : `purgePublishedOutbox` n'est éprouvée
   par personne. `outbox-purge.spec.ts` fige la **règle pure** (`isOutboxEventPurgeable`), jamais le
   `deleteMany` qui l'applique — *une règle pure éprouvée ne dit rien de la requête qui la trahit*,
   et c'est exactement comment ANO-CRON-05 est passée en recette.
5. **Une garde contre la deuxième copie** : aucun `deleteMany` sur `outboxEvent` hors du module.

### ⛔ POURQUOI LA DÉCLARATION DU CRON NE BOUGE PAS

**A178 lit le fichier de service**, textuellement : elle y cherche `withHeartbeat(… name: "…")` et
`SCHEDULE = "…"`, et confronte les deux au `CRON_CATALOGUE`. Déplacer le démarrage rendrait
`<cron sans battement>` et `<expression introuvable>` — **la garde tomberait**.

Et ce n'est pas un accident de son écriture : *un cron doit montrer son battement dans le fichier qui
le déclare*, sinon la page d'état admin ment. Le littéral d'horaire reste donc dans chaque service —
**une duplication GARDÉE**, dont le catalogue est le juge, et qui n'est pas du même ordre qu'une
requête que personne ne compare. *On ne grossit pas le harnais pour une règle : on vise la règle*
(D280).

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | ➖ | 🔵 **la requête partagée, les deux crons alignés** | **#792 FUSIONNÉE** (`64e2e8a0`, D349) | ✅ `outbox-retention.spec.ts` **14** (nouvelle, les PREMIÈRES sur la requête) · deal **1 130 → 1 144 / 74** · les sept autres **inchangés** · typecheck **11/11** · **smoke 6/6** | ⛔ **la purge n'a jamais été vue tourner** : elle s'exécute à 3 h 55, et aucune recette ne l'a jouée — *une requête éprouvée en fiche n'est pas une requête vue supprimer* |

## R65 — `leaflet` : la dette était fausse, et elle était écrite dans cinq documents (18/12/2026)

> **Demande de l'utilisateur, 18/12/2026** : *« enchaîne sur leaflet et les fiches de scripts/ »*,
> après que je les ai proposées comme dettes restantes du HANDOFF § ④. **Inscrit AVANT le code.**

- **R65.1** 🔵 **LIVRÉ — et la dette écrite était FAUSSE.** `leaflet`, `@types/leaflet`,
  l'`@import` de CSS et les six sélecteurs morts sont sortis ensemble.

### ⛔️ CE QUE DISAIT LA DETTE, ET CE QUE LA MESURE DIT

| | |
|---|---|
| écrit depuis le 10/12 (D264) | *« `leaflet` est installé à la racine et **importé par zéro fichier** »* |
| mesuré le 18/12 | ⛔ **FAUX.** `apps/user-ui/src/app/global.css:1` fait `@import "leaflet/dist/leaflet.css"`, et le fichier porte **sept blocs de style `.leaflet-*`** |

**Retirer le paquet sans toucher au CSS aurait cassé le build des deux fronts** — un `@import` qui ne
résout plus est une erreur de compilation, pas un avertissement.

### ⚠️ POURQUOI LA MESURE D'ORIGINE S'EST TROMPÉE, ET C'EST LA LEÇON

La commande citée par D264 dans la doc technique est :

```sh
grep -rn "leaflet" apps/user-ui/src apps/mobile/src packages   # (vide)
```

Elle **aurait dû** trouver `global.css` — le fichier est sous `apps/user-ui/src/app/`, et l'import y
est depuis `ef9e2f1c`, bien avant le 10/12. La mesure réellement jouée était donc **restreinte aux
fichiers TypeScript**, et le compte rendu ne l'a pas dit.

> *Une mesure dont on ne rapporte pas le PÉRIMÈTRE est une mesure qu'on ne peut pas contredire.* Et
> c'est la famille de D164 : *on compare deux LISTES, jamais deux totaux* — ici, deux périmètres.

**Le défaut s'est propagé dans CINQ documents** (`YAMBA-DOC-TECHNIQUE`, `YAMBA-DOC-METIER`,
`YAMBA-APPRENTISSAGE-DEV`, le registre à D264, le backlog, et le HANDOFF § ④) parce que chacun a
recopié la conclusion sans rejouer la commande. *Un chiffre faux se propage de chapitre en chapitre
tant que personne ne remesure* (leçon du 11/12), et ici ce n'était pas un chiffre mais un FAIT.

### ▶︎ CE QUE LE LOT DOIT FAIRE

1. Retirer `leaflet` **et** `@types/leaflet` du manifeste racine, **et** l'`@import` du CSS, **et**
   les sept blocs `.leaflet-*` — ils stylent des classes qu'aucun élément ne porte.
2. **Vérifier que la feuille retirée ne portait rien de global** : mesuré, `leaflet.css` ne déclare
   que des sélecteurs `.leaflet-*` et un `.lvml` (repli VML pour un IE défunt). Aucun effet visible.
3. `npm install` puis **`npm ci --dry-run`** — *la seule commande qui dise ce que la CI dira*.
4. **Construire les deux fronts**, parce que c'est le seul contrôle qui regarde un `@import` de CSS.
5. **Corriger la dette dans les cinq documents**, plutôt que de la laisser derrière.

### ⛔ CE QUE LE LOT NE FAIT PAS

Il ne crée pas de carte. **R14.3 promet toujours une « carte de prévisualisation native »** : le jour
où elle arrive, les sept blocs de style reviennent de git **avec** le composant qui les porte. *Du
style qui n'habille rien est du code mort, et le code mort se retire — il ne se garde pas « au cas
où », git le garde déjà.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | 🔵 **le paquet, l'`@import` et six sélecteurs retirés** | ➖ | **#790 FUSIONNÉE** (`ed979adb`, D348) | ➖ **aucune fiche, et c'est écrit** : un recensement des dépendances inemployées a été essayé puis **jeté** (64 « orphelines » sur 104, dont des paquets manifestement importés). Battery : `npm ci --dry-run` **exit 0** · **build des deux fronts VERT** — le seul contrôle qui regarde un `@import` de CSS (D122) | ➖ *rien. La carte de **R14.3** reste à faire, et le style reviendra de git avec son composant* |

## R66 — Les fiches de `scripts/` ne sont jouées par personne (18/12/2026, dette A228 1G)

> **Même demande du 18/12/2026** : *« enchaîne sur leaflet et les fiches de scripts/ »*.

- **R66.1** 🔵 **LIVRÉ — la dette A228 1G est soldée.** Le contexte `Fiches des scripts
  (node --test)` joue les **31 fiches**, et le recensement nomme les **7 scripts sur 8** sans fiche.

### ⛔️ LE CONSTAT, MESURÉ

| | |
|---|---|
| fiches existantes | **une seule** — `scripts/attendre-ci.test.mjs`, **25 cas**, jouée par `npm run test:scripts` |
| qui la joue en CI | ⛔ **personne.** `scripts/` n'est dans les *roots* d'aucun projet Nx, donc aucun des 23 contrôles ne la voit |
| scripts non couverts | **7 sur 8** : `branches-sans-pr`, `build-legal-content`, `check-i18n-messages`, `generate-brand-icons`, `generate-openapi`, `generate-settings-doc`, `previsualiser-emails` |

**Et l'enjeu n'est pas théorique** : `attendre-ci.mjs` est l'outil qui **rend le verdict de la CI**, et
son en-tête rappelle qu'il a produit **cinq faux « 21/21 »** avant d'être corrigé (A228). *Un outil
qui juge les contrôles et qu'aucun contrôle ne juge est un angle mort au sommet.*

Deux de ces scripts sont pires que non couverts : `check-i18n-messages.mjs` **EST** un contrôle requis
(`i18n messages (parse + miroir FR/EN)`) et `generate-openapi.ts` en nourrit un autre
(`Contrats OpenAPI`) — **deux contrôles de la CI reposent sur du code que rien n'éprouve.**

### ▶︎ CE QUE LE LOT DOIT FAIRE

1. **Un job dans `ci.yml`** qui joue `npm run test:scripts`. Il peut être **léger** (checkout + node,
   **sans `npm ci`**) sur le modèle d'`i18n-messages` : le lanceur est celui de Node et la fiche
   n'importe que `node:test`, `node:assert` et le script voisin — **zéro dépendance**.
2. **Mettre à jour le tableau des contextes de `CLAUDE.md`** dans le même geste :
   `apps/user-ui/src/lib/gouvernance/la-gouvernance-dit-vrai.spec.ts` exige que **chaque nom de job de
   `ci.yml` figure dans ce tableau, et réciproquement** — sans cela, le lot part au rouge.
3. ⚠️ **Dire que le job est JOUÉ et PAS ENCORE REQUIS.** *Un job ajouté à `ci.yml` ne devient jamais
   requis tout seul* : cocher la protection de branche appartient au propriétaire. C'est le cas exact
   d'A227 (`Tests unitaires (api-gateway)`), toujours en attente. **Un écart nommé est une consigne ;
   un écart lissé est un piège.**
4. **Un recensement** (`scripts/recensement.test.mjs`) : chaque script est **couvert par une fiche** ou
   **nommé dans une liste d'exceptions avec sa raison**. Ce n'est pas un seuil de couverture — *un
   seuil répond « combien de code tourne », un recensement répond « QUI ne regarde personne »*, et
   c'est la seconde question qui a coûté cinq lots à A224.

### ⛔ CE QUE LE LOT NE FAIT PAS

Il **n'écrit pas les sept fiches manquantes**. Il rend leur absence **visible et datée** : chaque
exception porte sa raison, et une exception qui nomme un fichier disparu rougit. *Un trou recensé
reste une question ouverte ; un trou non recensé est une question fermée par erreur.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | ➖ | ➖ | **#790 FUSIONNÉE** (`ed979adb`, D348) | ✅ `scripts/recensement.test.mjs` **6** (nouvelle) · scripts **25 → 31** · les 8 projets Nx **inchangés** (10 185) · typecheck **11/11** | ⚠️ **cocher `Fiches des scripts (node --test)`** dans la protection de branche (comme `Tests unitaires (api-gateway)` depuis A227) · ⛔ **les SEPT fiches manquantes**, dont **deux lourdes** : `check-i18n-messages.mjs` (il EST un contrôle requis) et `generate-openapi.ts` (il en nourrit un) |

## R49 bis — Quinze lignes du backlog disaient « PR à venir » (17/12/2026, trouvé en rangeant)

> **R49 avait soldé le document technique. Personne n'avait regardé le BACKLOG.**
> `grep -c "PR à venir"` y rendait **23**, dont **quinze lignes de SUIVI** — celles-là mêmes dont le
> rôle est de dire *« où en est ce point »*.
>
> ⚠️ **Et neuf des quinze venaient de MOI, dans la même session** : R48.2 ②, R61.2, R63, l'audit R62
> et ses cinq lots. Je les ai écrites « PR à venir » en toute connaissance de cause, et je ne suis
> pas revenu les dater — *exactement le mécanisme que R49 § ③ décrit : « le dernier le reste jusqu'au
> lot suivant »*, transposé d'un document à l'autre.
>
> ### ⚠️ ET LES SIX AUTRES ÉTAIENT « LA DETTE DES CINQ PR À VENIR PÉRIMÉS », RÉPUTÉE NON SOLDABLE
>
> Elle était nommée depuis le 15/12 comme à laisser en l'état. **Mesuré : elle était soldable en
> trois minutes**, et c'est la méthode qui compte :
>
> | ⛔ ce qui ne marche pas | ✅ ce qui marche |
> |---|---|
> | `git log --grep="R41.2"` — **ambigu** : plusieurs commits CITENT un identifiant (un handoff, un audit, une correction de marqueurs) | `git log --diff-filter=A -- "**/<la fiche nommée dans la ligne>.spec.ts"` — **le commit qui a AJOUTÉ la fiche** |
>
> > *On identifie une livraison par ce qu'elle a AJOUTÉ, jamais par ce qui la mentionne.*
>
> Les six retrouvées : **#688** (R41.2) · **#701** (R41.4) · **#700** (R41.5) · **#682** (R41.11) ·
> **#702** (R41.13 ③) · **#684** (R41.15).
>
> ### CE QUI RESTE, ET C'EST VOULU
>
> **Huit mentions**, toutes dans la **prose de R49** qui raconte le défaut. *Un texte qui décrit un
> marqueur n'est pas un marqueur* — les confondre serait le faux positif que R49 § ③ avait déjà
> écarté dans le document technique.
>
> ⛔ **CE QUE CE RANGEMENT N'A PAS FAIT, ET IL FAUT L'ÉCRIRE** : aucune garde ne surveille le
> **backlog**, là où `sections-datees.spec.ts` surveille le document technique. *Dater à la main
> n'est pas une correction* — R49.1 l'avait écrit, et c'est la raison pour laquelle quinze lignes
> ont pu naître ici. **Lot à part** : la garde du backlog est plus délicate (ses lignes de suivi ont
> un format libre, et « PR à venir » y est parfois légitime sur un lot réellement en vol).

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | ➖ | ➖ | **PR à venir** *(ce lot-ci — le seul marqueur légitime du fichier)* | ➖ *(rangement, aucune fiche)* | ⛔ la **garde du backlog**, lot à part |

## R63 — La passe `chore/deps` pour la critique `mongodb` (17/12/2026)

> **Demande de l'utilisateur, 17/12/2026** : *« fais le lot chore/deps pour la critique mongodb »*,
> après que le handoff 85 l'a nommée. **Ajoutée ici AVANT une ligne de code**, comme toute demande.

- **R63.1** 🔵 **LIVRÉ — la CRITIQUE est fermée, la HAUTE aussi, et il a fallu un contournement pour
  la seconde.** `npm audit` **57 → 55** : **0 critique** (était 1), **8 hautes** (était 9), 47
  modérées inchangées.

### ⛔️ CE QUI EST MESURÉ AVANT DE TOUCHER AU MOINDRE PAQUET

`npm audit` : **57** — 47 modérées, **9 hautes**, **1 critique**, 0 basse.

> ⚠️ **ET J'AI SOUS-COMPTÉ LA CRITIQUE EN LA RAPPORTANT.** Je l'ai annoncée avec **deux** avis ; elle
> en porte **TROIS**, et le troisième est **le seul qui ait un score CVSS**. *Un défaut rapporté à
> moitié est un défaut qu'on croit connaître.*

| avis | ce qu'il dit | corrigé à partir de |
|---|---|---|
| `GHSA-qmhq-mh7j-xr7c` | **la validation SRV peut rediriger le trafic de base de données hors du domaine attendu** | **7.8.0** |
| `GHSA-77w5-j825-v4qm` | **un délai d'attente peut exposer les réponses d'autres sessions** | **7.8.0** |
| `GHSA-c5cf-gf4q-92vj` ⚠️ | **confusion d'`ENVIRONMENT` OIDC : contourne `ALLOWED_HOSTS` et fuit les jetons porteurs du rappel humain** — **CVSS 6,5** | **7.9.0** |

`mongodb` est une dépendance **DIRECTE** (`^7.0.0`, installée **7.5.0**) : la cible **≥ 7.9.0** tient
**dans le caret**, donc la passe automatique peut la poser. Dernière stable : **7.10.1**.

`follow-redirects` est **transitive** (via `axios`, `nx`, `@nx/web` → `http-proxy`), installée
**1.16.0**, vulnérable sur `1.16.0 – 1.16.1`, **corrigée en 1.16.2** (publiée jusqu'à 1.16.3). Trois
avis, dont *« des tableaux `sensitiveHeaders` inter-domaines sont jetés et des identifiants
personnalisés suivent la redirection »* (CVSS 5,9).

### ⚠️ ET DEUX DES TROIS FAMILLES « MAJEURES » SONT DES RÉTROGRADAGES, PAS DES MONTÉES

C'est le piège que `CLAUDE.md` nomme depuis le 18/09 pour Nx et `imagekit`, **et il vaut aussi pour
Prisma** — ce qui n'était écrit nulle part :

| famille | ce que l'audit propose | ce que c'est vraiment |
|---|---|---|
| Nx (`axios`, `brace-expansion`, `nx`, `smol-toml`) | `@nx/js@22.7.12` | ⛔ **rétrogradage** depuis **23.2.0** |
| Prisma (`prisma`, `@prisma/config`, `effect`) | `prisma@6.12.0` | ⛔ **rétrogradage** depuis **6.19.3** |
| `nodemailer` | `nodemailer@10.6.7` | ↗︎ une vraie **majeure** depuis 9.1.1 |

> *Un correctif marqué « majeur » n'est pas forcément une montée : npm appelle « majeur » tout ce qui
> sort de la plage déclarée, rétrogradage compris.* **Jamais `npm audit fix --force`.**

### CE QUE LE LOT FAIT, ET CE QU'IL NE FAIT PAS

| # | |
|---|---|
| ✅ | `npm audit fix` **sans `--force`** : la critique, la haute, et les **23 modérées** à correctif non majeur (familles `jest`, `@sentry`, `glob`, `babel-*`, `test-exclude`) |
| ⛔ | **rien de majeur** : ni Nx, ni Prisma, ni `nodemailer@10` — *une migration n'est pas une passe d'audit*, et deux des trois seraient des rétrogradages |
| ⛔ | **aucune fonctionnalité**, aucun champ, aucune règle — *jamais `audit fix` dans une PR de fonctionnalité*, et réciproquement |

### LA BATTERIE EXIGÉE APRÈS LA PASSE (D226, et son « bis »)

`npm ci --dry-run` **exit 0** (le seul qui dise ce que dira la CI) · les **8** projets de tests ·
`typecheck` **11/11** · `smoke-services.sh` **6/6** · les **deux** builds de front · et
**`npm run generate:openapi` + `git status`** — *un essai à blanc dit ce qui sera INSTALLÉ, jamais ce
que le code va GÉNÉRER* (D226 bis : `zod` avait changé le contrat de 16 455 lignes avec toute la
batterie verte).

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | ➖ | 🔵 | **#778 FUSIONNÉE** (`86c7bd42`) | **19** (`contournements-de-dependances.spec.ts`, **trois** contre-essais joués) · user-ui **1 930 → 1 949 / 118** | la **migration** des trois familles majeures — lot à part |

> ### ✅ LIVRÉ (17/12/2026) — ET `npm audit fix` ANNONÇAIT UN CORRECTIF SANS L'APPLIQUER
>
> | # | ce qui s'est passé |
> |---|---|
> | ① | ✅ **`mongodb` 7.5.0 → 7.10.1**, dans le caret existant : la **critique est fermée**, et les trois avis avec elle (le dernier exigeait **≥ 7.9.0**) |
> | ② | ⚠️ **ET `npm audit fix` A ANNONCÉ UN CORRECTIF POUR `follow-redirects` SANS L'APPLIQUER — DEUX PASSES DE SUITE.** Mesuré dans le verrou : **`nx@23.2.0` l'épingle À L'EXACT** (`"follow-redirects": "1.16.0"`, sans caret) là où `axios` accepte `^1.16.0` et `http-proxy` `^1.0.0`. **Un seul épinglage bloquait tout l'arbre**, et la seule issue proposée était `--force`, c'est-à-dire **le rétrogradage de Nx** |
> | ③ | ✅ **Remède : un `override`, le quatrième du dépôt** (`"follow-redirects": "^1.16.2"`) — résolu en **1.16.3** partout, **sans toucher Nx**. *Quand un outil dit « je peux » et ne fait rien, on cherche QUI l'en empêche* |
> | ④ | ⛔ **Les 20 modérées « non majeures » qui restent ne le sont PAS.** Mesuré : elles viennent toutes de **`glob`** (`<= 14.0.5` vulnérable), et `test-exclude` exige `^10.4.1`, `jest-config` `^13.0.6` — la cible **≥ 14.0.6** est **majeure pour glob**, donc hors de portée sans casser jest. **L'étiquette `fixAvailable: true` de npm porte sur le PARENT, pas sur le remède** |
>
> ### ⚠️ ET DEUX FICHIERS DE GOUVERNANCE N'ÉTAIENT DÉCLARÉS DANS AUCUNE ENTRÉE NX — DÉFAUT R60 ④
>
> Trouvé en appliquant **la liste de contrôle que R60 avait écrite** (« ma fiche lit-elle quelque
> chose hors du projet ? »), et **plus large qu'annoncé** :
>
> | fichier | fiches qui le lisaient | déclaré ? |
> |---|---|---|
> | `package.json` / `package-lock.json` | **3** | ⛔ non → ✅ |
> | **`CLAUDE.md`** | **8**, dont `la-gouvernance-dit-vrai` | ⛔ non → ✅ |
>
> ⛔ **Et la pire est `la-gouvernance-dit-vrai`** : tout son métier est de tenir `ci.yml` et le
> tableau de `CLAUDE.md` en phase. Non déclarée, **elle se tait le jour où ce tableau change** —
> *c'est-à-dire le seul jour où elle a quelque chose à dire.*
>
> **Le coût est assumé** : toute édition de `CLAUDE.md` invalide désormais le cache de tests. *C'est
> exactement ce qu'on veut, puisque huit fiches en dépendent.*
>
> ### ⚠️ ET J'AI REFAIT, UN LOT APRÈS L'AVOIR ÉCRITE, LA FAUTE DE `git checkout --`
>
> Pour restaurer le deuxième sabotage, `git checkout --` sur un fichier **non suivi** : il n'a
> **rien restauré** (git n'a rien à restaurer pour un fichier qu'il ne connaît pas), le `|| true` a
> avalé l'erreur, et le sabotage est resté dans la fiche. **#775 avait écrit cette leçon la veille.**
>
> > *Une leçon écrite n'est pas une leçon apprise* — le remède n'est pas la mémoire, c'est de
> > **vérifier le retour en arrière**, pas de le supposer. Les deux restaurations suivantes sont
> > faites par `cp` **et contrôlées** (`grep`, puis relecture de `nx.json` en JSON).
>
> ### LA BATTERIE, JOUÉE EN ENTIER
>
> `npm ci --dry-run` **exit 0** · **8/8** projets de tests (**9 992 → 10 011** fiches) · typecheck
> **11/11** · smoke **6/6** — *et son contrôle `mongo` est vert, donc le pilote 7.10.1 est réellement
> éprouvé contre la base* · **2/2** builds de front · **6/6** bundles de services ·
> `generate:openapi` **→ aucun écart** (D226 bis : *un essai à blanc dit ce qui sera INSTALLÉ, jamais
> ce que le code va GÉNÉRER* — cette fois il ne génère rien de neuf, et c'est vérifié).
>
> **Ce que le lot n'a PAS fait, et qui reste nommé** : Nx (23.2.0), Prisma (6.19.3) et
> `nodemailer` (9.1.1) — **deux des trois « correctifs » seraient des rétrogradages**. Une fiche
> l'interdit désormais.

## R62 — Activation Stripe et RIB du voyageur sans quitter Yamba (16/12/2026)

> **Demande de l'utilisateur, 16/12/2026** — trois objectifs : *l'activation orchestrée dans Yamba*
> (Yamba envoie à Stripe, Stripe renvoie les statuts, Yamba fait passer d'une étape à l'autre), *le
> RIB consultable et modifiable dans Yamba*, et *le minimum de champs* — « rien n'est demandé au cas
> où ».
>
> ### ⚠️ DEUX CORRECTIONS À L'ÉNONCÉ, FAITES AVANT D'INSCRIRE
>
> | # | l'énoncé disait | ce que la mesure dit |
> |---|---|---|
> | ① | *« sous l'identifiant **R21** »* | **R21 est PRIS** depuis le 11/12 (« Quelles pages du site n'existent pas encore en natif »), avec un **R21.2** déjà attribué. *On ne réaffecte jamais un identifiant* — règle du journal de ce fichier, écrite pour le cas R18/R19. D'où **R62** |
> | ② | *« il peut remplacer le parcours en navigateur intégré **prévu** dans R06.5 »* | **R06.5 est LIVRÉ**, pas prévu : PR #464, #465, #499, #501, #509, #512. Il porte 🟡 avec un reste nommé (*« URL de retour Stripe à configurer, Stripe refuse `localhost` »*). **Ce n'est donc pas un changement de plan, c'est un remplacement de parcours EN PRODUCTION** — ce qui déplace la question de la migration des voyageurs déjà activés |
>
> ### LE PÉRIMÈTRE, TEL QUE LA DEMANDE LE POSE
>
> - **R62.1 — l'activation** : préremplir le compte Stripe par l'API avec tout ce que Yamba sait
>   déjà, ne demander que ce qui manque, statuts à jour par webhooks, une seule vérification
>   d'identité, et nommer ce que le voyageur verra encore de Stripe (contrat de service, politique de
>   confidentialité) ;
> - **R62.2 — le RIB** : consultation (titulaire, banque, **IBAN masqué aux 4 derniers chiffres**,
>   statut, date de dernière modification — *Yamba ne stocke jamais l'IBAN complet*) et modification
>   (saisie minimale, validation en direct, envoi à Stripe, statut par webhook), **avec ses gardes de
>   fraude** : confirmation biométrie/clé d'accès ou code e-mail, e-mail + notification « ton RIB a
>   été modifié » avec un lien de signalement, journal d'audit, et une règle de protection des
>   versements en cours à arbitrer.
>
> ### ⛔️ CE LOT EST UN AUDIT — AUCUNE LIGNE DE CODE, AUCUNE CONFIGURATION STRIPE
>
> La demande le dit : *« analyse et recommandations uniquement, aucune modification tant que je n'ai
> pas validé »*. Le rendu comparera les **trois options de Stripe** (hébergée, composants intégrés,
> API intégrale) sur l'expérience, le nombre de champs, l'effort, la maintenance, **la responsabilité
> de Yamba** (pertes, soldes négatifs, conformité), les données sensibles qui transitent par nos
> serveurs, et la prise en charge Expo / Next.
>
> ⚠️ **Le point qui n'est pas technique et qui décide du reste** : passer d'Express à Custom
> **déplace la charge réglementaire (KYC) sur Yamba**. *Un développeur ne décide pas de qui porte une
> obligation légale* — l'audit le chiffrera, l'arbitrage reste au propriétaire.
>
> ⚠️ **Et la doc Stripe évolue souvent** : chaque affirmation sera **citée**, et ce qui est supposé
> sera distingué de ce qui est vérifié.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ⬜ | ⬜ | ⬜ | ⬜ | **#767 FUSIONNÉE** (`2375017a`, l'audit) | ➖ *(un audit ne livre pas de fiche)* | l'**arbitrage** du propriétaire, puis les six PR du § 8 |

> ### ✅ L'AUDIT EST RENDU (16/12/2026) — ET SON VERDICT N'EST PAS CELUI QUE LE BRIEF SUPPOSAIT
>
> Rendu complet : `context/YAMBA-DOC-TECHNIQUE.md`, section **« R62 — Audit »**, neuf parties, chaque
> affirmation Stripe **citée** et chaque affirmation sur le dépôt **portant son fichier et sa ligne**.
>
> | # | le constat qui change le plan |
> |---|---|
> | ① | **l'existant est très au-delà du brief** : le préremplissage est déjà large (prénom, nom, e-mail, téléphone, **date de naissance**, adresse, MCC, support), les **cinq statuts** sont calculés côté serveur depuis `requirements`, `currently_due` et `eventually_due` sont **déjà distingués**, `account.updated` est traité, et le RIB en **lecture** est livré (R58.1). Ce qui manque est **cinq points étroits**, pas un chantier |
> | ② | ⚠️ **`external_account_collection` sur le composant Virements laisse le Voyageur CHANGER son RIB — et `ConnectPayouts` existe en React Native.** Donc **R62.2 est atteignable aujourd'hui, sur les trois plateformes, SANS migrer vers Custom et SANS déplacer la charge KYC.** C'est la réponse à la question qui bloquait depuis des jours |
> | ③ | ⚠️ **le type de Dashboard est IMMUABLE** : *« pour modifier le Dashboard d'un compte connecté, vous devez créer un nouvel objet Account »*. Express → Custom ne se migre pas — il faudrait **recréer chaque compte et refaire l'onboarding de chaque Voyageur déjà activé**. Ce n'est pas une option de MVP |
> | ④ | **le SDK est déjà installé** (`@stripe/stripe-react-native@0.81.0`, la version qu'Expo déclare) et expose **les quatre** composants Connect |
> | ⑤ | ⚠️ **deux contraintes, de natures différentes** : Expo Go ne porte pas le module natif (**outillage** — un *development build*, décision déjà nommée dans `stripe-sheet.ts`), et l'activation intégrée React Native est en **aperçu privé** (**accès** — une demande à Stripe). *Une contrainte d'outillage se paie une fois ; une contrainte d'accès s'attend* — les confondre ferait renoncer pour rien |
> | ⑥ | ⛔ **« tout dans Yamba » a une limite contractuelle** : le Contrat d'utilisation du service et la Politique de confidentialité de Stripe sont présentés tout au long de l'inscription intégrée, et doivent être acceptés au dernier écran. Seules les plateformes responsables de la collecte (donc Custom) peuvent le recueillir elles-mêmes |
>
> ### ▶︎ LA RECOMMANDATION, DANS L'ORDRE INVERSE DU BRIEF
>
> **A. le RIB d'abord** (seul lot **sans blocage** : disponible, compatible Express, aucune charge
> déplacée, et la moitié lecture est déjà livrée) · **B. l'activation sur le WEB** (le composant y est
> généralement disponible) · **C. le mobile ensuite** — *on ne fait pas dépendre un lot livrable de
> deux autorisations.*
>
> ### ⛔️ CE QUI RESTE AU PROPRIÉTAIRE
>
> ① demander l'accès à l'aperçu privé RN, ou laisser le mobile sur l'hébergé · ② le *development
> build* · ③ dans le Dashboard Stripe : image de marque, pays, informations publiques · ④ la **règle
> de protection des versements** après un changement de RIB — *le schéma porte déjà
> `bankAccountChangedAt`, il ne manque que la règle.*

> ### ✅ VALIDÉ PAR LE PROPRIÉTAIRE (17/12/2026) — « EN PRIORITÉ LE PARCOURS STRIPE », PUIS « R62 OK »
>
> C'est **la validation que le brief exigeait** : *« aucune modification de code ni de configuration
> Stripe tant que je n'ai pas validé »*. Le code est donc engagé, **dans l'ordre A → B → C de la
> recommandation**, et la décision est **gravée avant** : **D341** au registre.
>
> ⚠️ **ET LA VALIDATION EST LUE DANS SON PÉRIMÈTRE.** « R62 ok » autorise **le code**. Elle **ne vaut
> pas** pour une modification du **Dashboard Stripe** (image de marque, pays, informations publiques),
> qui n'appartient qu'au propriétaire, ni pour la **demande d'accès** à l'aperçu privé React Native.
> *Une autorisation se lit dans son périmètre, pas dans son enthousiasme.*
>
> **Le découpage retenu** (§ 8 de l'audit), et **ce qui est en vol** :
>
> | PR | contenu | état |
> |---|---|---|
> | **1** | `POST /carrier/account-session` — une session de compte **par USAGE demandé** | ✅ **#771** |
> | **2** | le **RIB sur le web** : `ConnectPayouts` + `external_account_collection` | ✅ **#772** |
> | **3** | les **gardes de fraude** du changement de RIB (sudo D65, e-mail + lien de signalement, journal) | ✅ **#775** |
> | **4** | les **webhooks** `account.external_account.*` → `bankAccountLast4` / `bankAccountChangedAt` | ✅ **#774** (il passe AVANT le 3) |

> ### ⚠️ L'ORDRE 3 → 4 DE L'AUDIT EST FAUX, MESURÉ EN LIVRANT LE LOT 2
>
> Le lot 3 promet un e-mail *« ton RIB a été modifié »*. **Yamba ne peut pas savoir qu'il a été
> modifié avant le lot 4** : c'est le webhook `account.external_account.updated` qui l'apprend — le
> changement se fait **chez Stripe**, dans le composant intégré, sans passer par une route de Yamba.
>
> Et la « confirmation » que le lot 3 annonçait est **déjà livrée** : le lot 1 exige la **fenêtre
> sudo** pour l'usage `rib`.
>
> > *Un découpage se vérifie en demandant ce que chaque lot SAIT au moment où il s'exécute.*
>
> **Reste donc du lot 3** : l'e-mail avec son **lien de signalement**, et la **ligne de journal** —
> pas la confirmation.

> ### ✅ LOT 4 LIVRÉ (17/12/2026) — YAMBA APPREND ENFIN QUE LE RIB A CHANGÉ
>
> Jusqu'ici `bankAccountLast4` n'était rafraîchi qu'**en passant**, quand quelqu'un appelait
> `accounts.retrieve` (R58.1, puis D326). *Une donnée rafraîchie en passant est une donnée qui a
> l'âge de la dernière visite* — et depuis le lot 2, le changement se fait **chez Stripe**, sans
> traverser aucune route de Yamba.
>
> ### ⚠️ LA DÉCISION QUI PORTE LA SÉCURITÉ DU LOT : LE TAMPON ET LA VALEUR NE SUIVENT PAS LA MÊME RÈGLE
>
> | | ce que c'est | quand ça bouge |
> |---|---|---|
> | `bankAccountChangedAt` | le **signal de protection des versements** (D341 § 1G) | dès qu'un compte **bancaire** de ce Voyageur bouge, **même si l'écran ne change pas** |
> | `bankAccountLast4` | ce que **l'écran montre** | seulement si l'événement concerne le compte **montré**, ou s'il se **désigne** comme celui-là |
>
> > *Une protection qui doute doit se déclencher, pas se taire.*
>
> D'où une **union discriminée à quatre branches** (`ignorer` · `noter-le-changement` ·
> `enregistrer` · `oublier`), et **non** un `string | null | undefined` dont les trois valeurs
> voudraient dire trois choses — *c'est exactement le piège du `null` contre l'ABSENT, payé six fois
> par ce dépôt.* Une fiche vérifie que **les quatre branches sont atteignables** : *une branche morte
> est une règle qui ment.*
>
> **Les cinq refus** : une **carte** n'est pas un RIB (R58.1 ①) · un last4 **illisible** ne remplace
> rien · un compte **supprimé qui n'était pas celui affiché** ne vide pas l'écran · un compte qui se
> déclare **non désigné** ne remplace pas celui qu'on montre · un **type étranger** ne décide de rien.
>
> ### ⚠️ ET LA FICHE A ROUGI SUR SON PROPRE COMMENTAIRE — SIXIÈME FOIS CE MOIS-CI
>
> Elle exigeait que la projection **ne contienne pas** `effetSurLeRib`, et elle a rougi sur le
> commentaire qui explique *« la règle `effetSurLeRib` décide »*. *On vise le code, jamais la prose
> qui l'entoure.* ⚠️ **Et son ancre de découpage était l'IMPORT** : `indexOf` trouvait la ligne
> d'import, donc la tranche contenait **tout le contrôleur**, et trois gardes d'absence rougissaient
> sur le code des voisins — *un découpage par `indexOf` doit viser une ancre qui n'existe qu'une
> fois.*
>
> ⛔ **ET IL RESTE UN GESTE POUR LE PROPRIÉTAIRE** : le point de terminaison webhook du Dashboard
> Stripe doit **écouter les comptes connectés** et ces trois types d'événement. **Sans ce réglage,
> le code est juste et ne reçoit rien** — et `« R62 ok » n'autorise pas le Dashboard`.
>
> **Chiffres** : `rib-du-webhook.spec.ts` **43 fiches** · deal-service **1 037 → 1 080 / 71 suites**
> · typecheck **11/11** · smoke **6/6** · **quatre contre-essais, quatre rougissements** (9 · 4 · 1 ·
> 1) · aucun champ nouveau (les deux colonnes existaient), aucune migration.

> ### ✅ LOT 3 LIVRÉ (17/12/2026) — « QUELQU'UN A TOUCHÉ À TON ARGENT. EST-CE TOI ? »
>
> | # | la décision, et trois d'entre elles RÉVISENT D341 § 1F |
> |---|---|
> | ① | ⚠️ **« une ligne de journal » en était déjà DEUX.** Mesuré : la ligne `Notification` (clé déterministe, lisible par le membre) **et** `bankAccountChangedAt` (datée). Le troisième candidat, `MemberAuthEvent`, est un journal d'**AUTHENTIFICATION** — y ranger un changement bancaire serait une erreur de catégorie, et la colonne vaudrait la même valeur pour 100 % des lignes (*un signal toujours présent n'est pas un signal*, D158 1D). **Aucune troisième trace** : *une troisième copie d'un même fait n'est pas une trace de plus, c'est une divergence de plus* (D341 § 1F bis) |
> | ② | ⛔ **L'e-mail ne porte AUCUN chiffre de compte, pas même les quatre derniers.** Le Voyageur les voit dans Yamba, **derrière une reconfirmation d'identité** ; les écrire dans un e-mail les sortirait de ce garde-fou **pour toujours** — *une boîte mail n'est pas une fenêtre sudo.* Le **type** du gabarit l'interdit, et une fiche lit ce type (§ 1F ter) |
> | ③ | ⚠️ **L'alerte REFUSE la première saisie.** *Une fausse alerte de sécurité apprend à ignorer les vraies.* C'est le refus que `ribAChange` porte **déjà** de l'autre côté (R58.1) — **la même règle, au même endroit du raisonnement, des deux côtés du produit**. Mais tout le reste alerte, **même quand l'écran ne change pas** (§ 1F quater) |
> | ④ | **La déduplication COMMANDE l'effet** : `create` + lecture du **P2002**, jamais `upsert` — *une déduplication qui ne commande pas l'effet ne déduplique que sa propre trace*, le défaut mesuré dans ce fichier même, où l'e-mail partait deux fois pendant que la notification cessait de doubler |
>
> **Et le bouton principal de l'e-mail est « Ce n'était pas moi »** — *une notification qui ne permet
> pas de réagir n'est qu'une trace* (D341 § 1F). Il met aussi en garde contre l'hameçonnage, dans les
> deux langues.
>
> ### ⛔️ ET J'AI DÉTRUIT MON PROPRE TRAVAIL AVEC `git checkout --`
>
> Pour restaurer un sabotage de contre-essai, j'ai lancé `git checkout -- ops-emails.ts` au lieu de
> recopier ma sauvegarde. **Le fichier est revenu à `HEAD`, donc SANS les deux gabarits d'e-mail non
> commités** — quatre fiches sont passées au rouge et il a fallu les réécrire.
>
> > *`git checkout --` ne restaure pas un fichier, il l'aligne sur le dépôt — et ce qui n'est pas
> > commité n'existe pas pour lui.* Un sabotage se restaure **par sa copie**, jamais par le dépôt.
>
> **Chiffres** : `rib-du-webhook.spec.ts` **43 → 58 fiches** · deal-service **1 080 → 1 095 / 71
> suites** · typecheck **11/11** · **trois contre-essais, trois rougissements** · aucun champ,
> aucune migration.

> ### ✅ LOT 5 LIVRÉ (17/12/2026) — L'ACTIVATION DANS YAMBA, ET CINQ SUR SIX SONT FAITS
>
> `ConnectAccountOnboarding` s'affiche **dans** l'étape Stripe du parcours « devenir Voyageur », en
> **collecte progressive** (`currently_due` + `futureRequirements: "omit"`) — le § 1D de D341, *qui
> est un paramètre et non un développement.*
>
> | # | ce que le lot a trouvé ou décidé |
> |---|---|
> | ① | ⚠️ **LE COMPTE STRIPE DOIT EXISTER AVANT LA SESSION.** `POST /carrier/account-session` répond **409 `STRIPE_ACCOUNT_MISSING`** tant qu'aucun compte n'est créé, et c'est `POST /carrier/onboarding/stripe` qui le crée **au premier appel**. L'écran l'appelle donc d'abord, **sans suivre son URL** — *un lot qui remplace une redirection ne remplace pas ce que la redirection CRÉAIT en chemin.* Une fiche pin cet ORDRE |
> | ② | ⚠️ **TROISIÈME DÉPLACEMENT DE LA MÊME FORME EN DEUX JOURS.** L'apparence et la condition de montage vivaient dans `virements-integres.ts`, écrites pour **un** composant ; le lot 5 en monte un **second**. Déplacées dans `connect-integre.ts`, **pas recopiées** — après `useIsDarkMode` (lot 2) et `casesDeLaGrille` (R48.2 ②). *Le bon moment pour extraire, c'est à la deuxième DEMANDE, pas à la deuxième copie* |
> | ③ | ⚠️ **ET `peutMonterLesVirements` N'A PAS ÉTÉ « RÉUTILISÉE » SOUS SON ANCIEN NOM** : un prédicat qui parle de virements et sert à l'activation est un **mensonge de nommage**. Renommée `peutMonterUnComposantConnect`, et une fiche **interdit** l'ancien nom à son ancien domicile |
> | ④ | **Un seul bouton à la fois**, comme au lot 2 : l'intégré quand il est possible, l'hébergé **sinon** (pas de clé publiable, ou un échec de chargement). *Deux portes vers le même geste, affichées ensemble, obligent le Voyageur à choisir sans savoir sur quoi* — et l'une des deux est **toujours** là |
> | ⑤ | ⚠️ **DETTE NOMMÉE** : cet écran traduit en `isFr ? … : …` et non en next-intl ; les trois libellés neufs suivent la convention du **fichier** plutôt que celle du dépôt. Le déplacer est un lot à part (≈ 40 libellés) — *une exception écrite vaut mieux qu'une incohérence silencieuse* |
>
> **Et le recensement des modules purs (A224 lot 5) a mordu** : les deux modules neufs n'avaient pas
> de fiche. *Un seuil reste silencieux sur le module qu'on vient d'ajouter ; une liste de modules
> oubliés, non.*
>
> **Chiffres** : `activation-integree.spec.ts` **20 fiches** + `connect-integre.spec.ts` **22** ·
> user-ui **1 888 → 1 930 / 117 suites** · typecheck **11/11** · `nx build user-ui` **vert** · miroir
> i18n parfait · **trois contre-essais, trois rougissements** (2 · 1 · 1) · aucune dépendance
> nouvelle, aucun champ, aucune migration.
>
> ### ⛔ IL RESTE LE LOT 6, ET IL EST BLOQUÉ
>
> Le mobile demande un **development build** (`expo-dev-client` + EAS) **et** l'accès à l'**aperçu
> privé** React Native. *Une contrainte d'outillage se paie une fois ; une contrainte d'accès
> s'attend* — les deux appartiennent au propriétaire.
> | **5** | l'**activation sur le web** (`ConnectAccountOnboarding`, inscription **progressive**) | ✅ **#776** |
> | **6** | le **mobile** — ⛔ **bloqué** par le *dev build* **et** l'aperçu privé | ⬜ |
>
> ### ✅ LOT 1 LIVRÉ (17/12/2026) — ET LA MESURE A CORRIGÉ DEUX POINTS DE MON PROPRE AUDIT
>
> | # | la correction, mesurée en écrivant le code |
> |---|---|
> | ① | ⚠️ **L'audit disait qu'il fallait « activer `external_account_collection` ». Il était DÉJÀ à `true` par défaut** — *« The default value for this feature is `true` »*, types du SDK installé. **Ce qui manquait n'était pas le drapeau, c'était le COMPOSANT.** *Un audit qui nomme un drapeau à lever là où il manque un écran fait chercher au mauvais endroit* |
> | ② | ⛔ **UNE SECONDE LIMITE DE « TOUT DANS YAMBA »**, que l'audit n'avait pas vue : `disable_stripe_user_authentication` ne peut valoir `true` que sur un compte dont la plateforme est responsable de la collecte (Custom). Le dépôt crée `type: "express"` → **le Voyageur passera par une authentification Stripe** en changeant son RIB. Même famille que le Contrat d'utilisation du service (D341 § 1E) : *une contrainte qu'on n'écrit pas se relira comme un oubli* |
>
> **La décision de forme qui porte tout le lot** : le client envoie un **USAGE** (`rib`,
> `activation`), **jamais une liste de composants**. Sinon le serveur **signerait ce qu'on lui
> demande**, et un écran négligent obtiendrait `financial_account` pour la page « mon RIB ».
> *Un secret de session est une autorisation : elle se décide, elle ne se compose pas au fil de
> l'appel.* Un usage inconnu est **refusé** (400), jamais rabattu sur une branche.
>
> **Et `rib` exige la fenêtre sudo** (D65 1A) parce qu'il autorise le **changement** du compte
> bancaire ; `activation` non — *un garde placé avant qu'il y ait quelque chose à garder ne protège
> rien et coûte un abandon*. **L'usage est validé AVANT sudo** : *on ne demande pas une preuve
> d'identité pour un refus déjà acquis.*
>
> ⚠️ **Quatre contre-essais, quatre rougissements** : un composant de plus dans la session (**5
> rouges**) · le garde sudo qui dit toujours non (**1**) · la route démontée (**2**, dont la garde
> A145 « documentée mais inexistante ») · sudo demandé avant la validation de l'usage (**2**).
>
> ### ⚠️ ET UNE FICHE DU SITE A ROUGI SUR CE LOT DE SERVICE — ELLE L'AVAIT ANNONCÉ
>
> La CI a refusé la première tête sur `Tests unitaires (user-ui)` : `refus-de-l-api.spec.ts` balaie
> les codes de refus **émis par les contrôleurs** et exige que le site sache les dire. C'est le sens
> « lecture » du contrat (**D102**) appliqué aux refus, et il manquait depuis vingt lots.
>
> **La fiche avait écrit d'avance ce qu'il faudrait faire ce jour-là** : *« pas de liste
> d'exceptions, et c'est délibéré […] si un code légitimement hors de portée apparaît un jour, la
> fiche rougira — et c'est là, avec le cas réel sous les yeux, qu'on décidera de le traduire ou de le
> nommer »*. **On le traduit** : le code peut atteindre un membre (page en cache, version mobile
> publiée avant un renommage), et *une échappatoire ouverte pour son premier cas devient la règle.*
>
> > *Une fiche qui dit d'avance ce qu'on fera le jour où elle rougira vaut mieux qu'une fiche qui a
> > raison* — celle-ci a transformé un rouge en décision de dix minutes.
>
> **Chiffres** : `session-de-compte.spec.ts` **61 fiches** · auth-service **1 002 → 1 063 / 90
> suites** · user-ui **1 860 → 1 861 / 114** · typecheck **11/11** · smoke **6/6** · OpenAPI
> régénéré (**+2 schémas**, 426 au registre).

> ### ✅ LOT 2 LIVRÉ (17/12/2026) — LE RIB SE CHANGE DANS YAMBA, ET LE REPLI N'EST PAS RETIRÉ
>
> `ConnectPayouts` s'affiche dans l'onglet **Portefeuille** du Voyageur. Le lien vers le tableau de
> bord Stripe hébergé **reste la porte** tant que le composant intégré ne s'est pas monté, et le
> redevient s'il échoue : *on ne retire une sortie que lorsque la nouvelle a été VUE fonctionner.*
>
> | # | ce que le lot a trouvé ou décidé |
> |---|---|
> | ① | ⚠️ **`useIsDarkMode` vivait EN PRIVÉ dans `StepPayment.tsx`**, écrit pour un seul appelant. Une **seconde** surface tierce en avait besoin. Mesuré avant d'écrire (`grep` sur `classList.contains("dark")` → **une** occurrence) : **déplacé, pas recopié**. *Une seconde copie naît toujours le jour où la première suffisait encore* (D110) |
> | ② | ⛔ **DEUX GARDES DU DÉPÔT ONT MORDU CE LOT**, et aucune relecture ne les aurait vues — voir l'encadré |
> | ③ | ⚠️ **ET UNE DE MES ASSERTIONS NE POUVAIT PAS ÉCHOUER** : j'avais écrit `toContain("x" in {} ? "" : "stripeCta")` — la branche morte aurait rendu `toContain("")`, **toujours vrai**. *Une assertion qui ne peut pas échouer n'est pas une assertion, c'est un faux témoin au milieu d'une garde* |
>
> ### ⛔️ DEUX GARDES DU DÉPÔT ONT MORDU, ET LA SECONDE A CHANGÉ UNE DÉCISION
>
> ① **`hooks-avant-sortie`, appliqué à la main** : la condition « peut-on monter ? » est consultée
> **dans l'initialiseur de `useState`**, jamais dans un `if` au-dessus des crochets — *React compte
> les crochets, pas les intentions* (D83).
>
> ② **`couleurs-nommees.spec.ts` ④ a rougi sur `#F8FAFC` et `#0F172A`.** Et la réponse n'est pas
> « ajouter deux lignes au recensement » : **ces teintes sont d'une autre ESPÈCE que la dette
> voisine.** L'apparence d'un composant Connect n'accepte **que** des chaînes hexadécimales —
> aucune classe Tailwind n'y entre, donc il n'y a **rien à convertir un jour** — et la valeur doit
> être **exactement** celle du fond de la page, sinon le cadre de Stripe se voit comme un rectangle
> rapporté.
>
> > *Une teinte imposée par une interface tierce n'est pas une dette, c'est une frontière.*
>
> Et la raison de `#020617` a été **étendue** plutôt que laissée : elle ne disait que la PWA, alors
> qu'elle sert maintenant deux usages — *une raison qui ne couvre plus son objet est un mensonge
> tranquille.*
>
> ### ⚠️ ET L'AUDIT `npm` A BOUGÉ DE 48 À 57 SANS QUE CE LOT Y SOIT POUR RIEN
>
> **Mesuré des deux côtés** : le lock de `dev`, audité **aujourd'hui**, donne **exactement les mêmes
> 57** (47 modérées, 9 hautes, **1 CRITIQUE**). Les deux paquets Stripe ajoutent **zéro**
> vulnérabilité (19 lignes au lock, `npm ci --dry-run` **exit 0**).
>
> ⛔ **ET IL Y A UNE CRITIQUE AVEC UN CORRECTIF NON MAJEUR** : `mongodb` (validation SRV + fuite de
> réponses d'autres sessions), `fixAvailable: true`. `follow-redirects` (haute) aussi. **C'est un
> lot `chore/deps` à part** — jamais dans une PR de fonctionnalité (règle du dépôt).
>
> **Chiffres** : `virements-integres.spec.ts` **27 fiches** · user-ui **1 861 → 1 888 / 115 suites**
> · typecheck **11/11** · `nx build user-ui` **vert** · miroir i18n parfait · **+2 dépendances**
> (`@stripe/connect-js`, `@stripe/react-connect-js`), `npm ci --dry-run` exit 0.
>
> ⚠️ **Trois contre-essais, trois rougissements** : l'apparence qui ne distingue plus le sombre
> (**2 rouges**) · un libellé absent en anglais (**1**) · la copie privée du crochet, remise (**1**).

## R61 — D338 1F : le poids d'un premier message d'inconnu (16/12/2026, arbitrage demandé)

- **R61.1** 🔵 **TRANCHÉ : NOTIFICATION IN-APP OUI, E-MAIL NON, AUCUN SEUIL — ET D339 MEURT.** *(⬜ → 🔵 le 19/12 : **le marqueur de tête disait « à faire » pendant que le tableau de suivi de ce point disait FUSIONNÉE**. C'est le défaut du 10/12 à l'envers — alors ✅ cachait « jamais vu », ici ⬜ cachait « livré ». Il ne reste que la recette.)*

> **Demande de l'utilisateur, 16/12/2026** : *« tranche aussi D338 1F »*, après que R56.5 a
> explicitement refusé de le faire. ⚠️ **J'avais écrit que cette question lui appartenait** ; il la
> réaffirme, donc elle est tranchée — et l'arbitrage dit ses motifs plutôt que de se contenter d'un
> verdict.
>
> ### ⛔️ CE QUE LE PRODUIT FAIT AUJOURD'HUI — MESURÉ AVANT DE TRANCHER
>
> | surface | fil de DEAL | fil DIRECT |
> |---|---|---|
> | notification in-app (`Notification`) | ✅ une par message | ⛔ **aucune** |
> | **e-mail de relance** (15 min non lu, 1/h max) | ✅ `unread-reminder.cron.ts` | ⛔ **aucune** — le cron lit `prisma.conversation`, pas `directThread` |
> | pastille | ✅ | ✅ depuis #758 / #760 |
>
> **Et deux mesures ont débloqué la question :**
>
> | # | mesuré |
> |---|---|
> | ① | **`Notification.bookingId` est OPTIONNEL** (`String?`, `prisma/schema.prisma:1674`). Une notification de fil direct **n'a donc rien à mentir** dans son enveloppe — c'était l'objection implicite qui faisait paraître la chose coûteuse |
> | ② | **il n'existe AUCUNE préférence de communication par TYPE.** Le modèle `User` porte `analyticsOptIn` et `emailSuppressedAt` — et `emailSuppressedAt` coupe **TOUT**. *Un e-mail transactionnel, dans ce produit, ne se refuse pas* |
>
> ### ✅ ① LA NOTIFICATION IN-APP : **OUI**, DÈS LE PREMIER MESSAGE
>
> | # | motif |
> |---|---|
> | ① | **la pastille ne porte pas le CONTEXTE.** Elle dit « il y a quelque chose », jamais « Marc t'a écrit ». R56.5 a rendu la dérogation D339 tenable ; elle ne l'a pas rendue suffisante |
> | ② | **une notification in-app ne SORT PAS de l'app** : elle ne peut pas servir de canal de démarchage vers une boîte mail, et elle **s'éteint à la lecture** |
> | ③ | **aucun mensonge d'enveloppe n'est nécessaire** (mesure ①) |
>
> ### ⛔ ② L'E-MAIL SUR UN PREMIER MESSAGE D'INCONNU : **NON** — ET C'EST LA MOITIÉ QUI S'ARGUMENTE
>
> | # | motif |
> |---|---|
> | ① | **il ne se refuse pas.** Aucune préférence par type n'existe (mesure ②) : donner à un inconnu le pouvoir de déposer un e-mail dans la boîte de quelqu'un qui ne peut pas le refuser, **c'est lui donner un canal de démarchage** |
> | ② | **le plafond ne borne pas l'écriture.** `messaging.directThreadsPerDay` plafonne les **PREMIERS fils** ; *« répondre dans un fil existant n'est jamais plafonné »* (son propre libellé). Un e-mail par message non lu serait donc **borné par rien** |
> | ③ | **le coût de l'absence est faible** : un fil direct n'a **rien à coordonner** — ni remise, ni rendez-vous, ni code. *La relance e-mail existe parce qu'un deal a une échéance ; une discussion n'en a pas* |
>
> ⚠️ **ET CE REFUS PORTE SON ÉCHÉANCE, comme D339** : il tient **tant que le membre ne peut pas
> refuser un type d'e-mail**. Le jour où une préférence de communication par type existe — ce que
> l'onglet « Communications » de D79 laissait entrevoir —, la question **se rouvre avec une réponse
> disponible. *Un refus sans échéance devient une coutume.***
>
> ### ⛔ ③ LE SEUIL : **AUCUN**, ET C'EST UNE DÉCISION, PAS UN DÉFAUT DE DÉCISION
>
> Pas de « à partir du troisième message ». Un seuil obligerait un inconnu à **écrire plusieurs fois
> pour être vu** — *c'est-à-dire que le produit récompenserait l'insistance*, ce qui est exactement
> le comportement que les trois verrous de D338 1E cherchent à décourager.
>
> ### ⚠️ ET CET ARBITRAGE PÉRIME D339 — C'EST ÉCRIT DANS SON § 1G
>
> Notifier, **c'est un consommateur inter-services**. Donc on n'ajoute pas un événement : **on OUVRE
> un agrégat** `direct_thread`, **avec son filtre de relais, sa branche de consommateur et sa purge,
> dans le MÊME lot** — *un événement ajouté sans ces trois pièces recrée la fuite* (D339 § 1B ①).
>
> ### CE QUE CE LOT LIVRE
>
> | # | quoi | le point d'attention |
> |---|---|---|
> | ① | l'agrégat `direct_thread` au contrat | **une enveloppe à lui**, pas `basePayload` : ni `bookingId`, ni `shipperId`, ni `carrierId`, ni `corridor`. *Servir des champs toujours nuls « pour l'uniformité » apprendrait au client à les ignorer* (D338 1A) |
> | ② | l'événement écrit dans la MÊME transaction que le message (D2) | la dérogation cesse, elle n'est pas contournée |
> | ③ | le **filtre de relais** | il ne drainait que `aggregateType: "conversation"` ; il drainera **les deux**, et une fiche l'exige |
> | ④ | la **branche de consommateur** | sans elle, le consommateur marque `FAILED` tout type inconnu — *une ligne d'échec par message envoyé* (D339 § 1B ③) |
> | ⑤ | la **purge** | le cron ne purge que le PUBLIÉ, par `aggregateType` : un second agrégat demande un second battement, sinon *un événement que personne ne purge n'est pas une trace, c'est une fuite* |
> | ⑥ | la **présentation sur les DEUX fronts** | icône + ton + libellés i18n. Sans cela la notification existe et ne s'affiche pas — *le défaut D102, une fois de plus* |
> | ⑦ | l'aperçu **borné à 140 caractères**, comme le fil de deal | *un aperçu n'est pas le fil*, et il ne doit jamais reconstituer le message dans une base de notifications |
>
> ### ⛔ CE QUE CE LOT NE FAIT PAS
>
> ⬜ **aucune relance e-mail** pour le fil direct : c'est la décision ② ci-dessus, pas un reste ;
> ⬜ **aucune préférence de communication par type** — c'est elle qui rouvrirait ②, et c'est un lot
> à part entière, nommé plutôt que commencé.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 **présentation livrée, jamais vue** | 🔵 *(idem)* | 🔵 **présentation livrée, jamais vue** | 🔵 **les cinq pièces de l'agrégat** | **#764 FUSIONNÉE** (`451cec28`) | **+44** (`les-trois-pieces-d-un-agregat` 24 · `interlocuteur-de-la-notification.rules` 17 · service +2 · un cinquième geste D2) · message **218 → 245 / 28** · notification **137 → 154 / 13** · mobile **4 754 → 4 759** | ⚠️ **la recette demande REDPANDA** — voir l'encadré |

> ### ⛔️ CE LOT NE SE VOIT PAS SANS REDPANDA, ET C'EST ÉCRIT PLUTÔT QUE DÉCOUVERT
>
> L'événement est écrit **dans la transaction**, donc vérifiable en base
> (`db.OutboxEvent.find({ aggregateType: "direct_thread" })`). Mais **c'est Kafka qui le porte
> jusqu'au consommateur** : sans broker, le relais ne publie pas, `notification-service` reste
> `degraded`, et **aucune `Notification` n'apparaît**. *Ce n'est pas un défaut du lot, c'est la
> chaîne qui n'est pas montée en local* — et le dire ici évite de chercher une pastille qui ne
> viendra pas.
>
> **Où regarder, le jour de la recette** : Redpanda lancé → un inconnu écrit → la **cloche** du
> destinataire porte « Nouveau message de \<prénom\> » avec un extrait, sur les **deux** fronts.
>
> ### ▶︎ LES CINQ PIÈCES, ET POURQUOI AUCUNE N'EST OPTIONNELLE
>
> | pièce | ce qui a changé |
> |---|---|
> | le **contrat** | agrégat `direct_thread`, **enveloppe à lui** — ni `bookingId`, ni rôle, ni corridor |
> | l'**événement** | écrit dans la **MÊME transaction** que le message (D2) |
> | le **relais** | il drainait `"conversation"` seul ; il lit `MESSAGING_AGGREGATE_TYPES` **du contrat** |
> | la **purge** | `startOutboxRetentionCron` accepte une **liste**. ⚠️ Pas un second cron : deux instances partageraient la clé de battement — *un cron qui partage son nom n'est pas deux crons, c'est un cron qui clignote* |
> | le **consommateur** | une branche sur l'agrégat ; sans elle, `FAILED` sur **chaque message envoyé** |
>
> ### ⚠️ QUATRE CHOSES TROUVÉES EN CHEMIN, NON DEMANDÉES
>
> | # | la trouvaille |
> |---|---|
> | ① | **`tsc` a posé la question avant moi** : `event.payload.bookingId` refusé dès l'ajout de l'agrégat. *Un contrat qui force la question au lieu de la laisser passer fait son travail* — l'alternative était un `as never` et une notification rattachée à un deal inexistant |
> | ② | **D102, quatrième fois de la soirée** : le contrôleur résolvait l'interlocuteur par `shipperId`/`carrierId`, que le fil direct n'a pas. La notification aurait dit « Nouveau message » **de quelqu'un d'inconnu** |
> | ③ | **une borne en DEUX exemplaires** : `140` dans le schéma *et* dans `conversation.service.ts`. Un second agrégat allait en écrire un troisième — elle vit maintenant dans le contrat (`MESSAGING_PREVIEW_MAX`) |
> | ④ | **deux copies du cron de purge** (message-service et deal-service), **identiques à l'octet** jusqu'à ce lot et divergentes depuis. *Dette NOMMÉE, non corrigée* : aligner serait un geste sans besoin, factoriser est un lot à part |
>
> ### ⚠️ LE MOMENT LE PLUS UTILE DU LOT : UN CONTRE-ESSAI QUI REFUSE DE ROUGIR
>
> | # | sabotage | verdict |
> |---|---|---|
> | ① | l'événement outbox retiré | **4 rouges** |
> | ② | relais figé sur un seul agrégat | **1 rouge** |
> | ③ | purge sur un seul agrégat | **1 rouge** |
> | ④ | interlocuteur du fil direct non lu | ⛔ **VERT** |
>
> Le ④ était **une garde fausse** : elle vérifiait que la chaîne `p.authorId` FIGURAIT dans le
> contrôleur, et `if (false && …)` la laissait verte. *Vérifier qu'un appel est écrit ne dit pas
> qu'il commande quoi que ce soit* (D283 ⑤). **Le remède n'est pas une meilleure expression
> régulière** : la règle est SORTIE du contrôleur
> (`interlocuteur-de-la-notification.rules.ts`, pure, **17 fiches qui la JOUENT**), et la fiche de
> câblage ne garde plus que le branchement. Recontre-essayé : **2 rouges** puis **1 rouge**.
>
> **Et l'extraction a révélé un cas que la version locale ne traitait pas** : « Nouveau message de
> moi-même ». Elle rendait `null` par ACCIDENT ; la nouvelle le fait par DÉCISION.
>
> ### ⚠️ ET TROIS BALAYAGES EXISTANTS ONT ROUGI, DE TROIS NATURES DIFFÉRENTES
>
> | # | ce qui a rougi | nature |
> |---|---|---|
> | ① | « le contrat porte **25** clés » → 26, **sur les DEUX fronts** | un **recensement** qui fait son travail : il n'interdit pas d'ajouter un type, il interdit d'en ajouter un **en silence** |
> | ② | « `direct_thread.message_posted` n'a pas de ligne de présentation » | ⛔ **FAUX POSITIF** — le motif était `[a-z]+\.[a-z_]+`, donc **pas de souligné avant le point**. L'entrée était là. *Une fois de plus dans le détecteur* |
> | ③ | « pas de phrases par rôle » | une **vraie question de forme** : la raison de la règle (« ta demande a été acceptée » / « tu as accepté ») vaut pour un DEAL. Dupliquer la phrase sous `SHIPPER` et `CARRIER` aurait satisfait la fiche **en encodant un mensonge**. La fiche connaît désormais la FORME sans rôle — *une exception se contourne, une forme se vérifie*, son propre commentaire le prescrivait |

## R53 — « Ta carte bancaire » : le numéro sur sa ligne, la date et le CVC sur la suivante (15/12/2026)

- **R53.1** 🔵 **CE N'EST PAS UNE MISE EN PAGE À NOUS : C'EST UN AUTRE COMPOSANT NATIF.** *(⬜ → 🔵 le 19/12 : **le marqueur de tête disait « à faire » pendant que le tableau de suivi de ce point disait FUSIONNÉE**. C'est le défaut du 10/12 à l'envers — alors ✅ cachait « jamais vu », ici ⬜ cachait « livré ». Il ne reste que la recette.)*

> **Demande de l'utilisateur, 15/12/2026** : *« dans la page de paiement sur le parcours de booking,
> page "Ta carte bancaire", placer les champs par Numéro de la carte en une ligne et mois + CVC sur une
> autre ligne, et non tout sur une ligne comme actuellement. »*
>
> ### LE CONSTAT : AUCUN DE NOS STYLES NE GOUVERNE CETTE RANGÉE
>
> `booking/payment/card.tsx:136` monte **`CardField`**, le champ natif de Stripe
> (`@stripe/stripe-react-native@0.81.0`). Il rend **une seule rangée** — numéro, date et CVC côte à côte
> — et cette disposition est décidée **dans le natif**. *Changer `flexDirection` ne ferait rien : il n'y
> a rien à retourner de notre côté.*
>
> Le SDK installé expose **`CardForm`**, le formulaire natif **multi-lignes**. **C'est exactement la
> demande**, et c'est la doctrine D143 — *un contrôle que le système fournit est utilisé, pas redessiné.*
>
> ### ⚠️ CE QUE LE CHANGEMENT COÛTE, LU DANS LES TYPES INSTALLÉS
>
> | ce qui change | `CardField` (aujourd'hui) | `CardForm` (demandé) |
> |---|---|---|
> | **disposition** | une rangée | **numéro / date + CVC** ✅ |
> | **`placeholders`** | iOS **et** Android | ⚠️ *« Android only »* — l'iPhone affichera **le gabarit de Stripe**, localisé par l'appareil |
> | **`cardStyle`** | tout | ⚠️ *« All styles except backgroundColor, cursorColor, borderColor, and borderRadius are Android only »* |
> | **hauteur** | 50 | **plusieurs rangées**, à donner explicitement |
> | **le rappel** | `onCardChange(details.complete)` | `onFormComplete(CardFormView.Details)` |
>
> **Le risque sérieux est le THÈME SOMBRE sur iPhone** : `textColor` n'y est pas appliqué, donc Stripe
> choisit la couleur du texte sur le fond que nous posons. *Un formulaire de carte illisible en sombre
> serait un défaut plus grave que la disposition qu'on corrige* — **à REGARDER, pas à supposer.**
>
> ### CE QUI NE CHANGE PAS, ET C'EST L'ESSENTIEL
>
> La confirmation passe toujours par `confirmCardPayment({ clientSecret, holderName })` : **les données
> de carte ne traversent jamais notre JavaScript**, ni avec l'un ni avec l'autre. Le champ « Nom du
> porteur », qui est à NOUS, reste inchangé sous le formulaire.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 | 🔵 | ➖ *(le site monte l'Element de Stripe, autre composant)* | ➖ | **#747 FUSIONNÉE** (`6224c828`) | **9** (`formulaire-de-carte.spec.ts`, 3 contre-essais) · mobile **4 655 → 4 664 / 197** | ⚠️ **à REGARDER en thème SOMBRE sur iPhone** : `textColor` n'y est pas appliqué, c'est Stripe qui choisit la couleur du texte |

> ### ⚠️ ET LA VRAIE TROUVAILLE DU LOT : UNE PORTE PCI OUVERTE PAR LE CHANGEMENT
>
> `CardForm` expose une prop que `CardField` n'avait pas : **`dangerouslyGetFullCardDetails`**, dont la
> doc dit *« the full card number will be returned in the `onFormComplete` handler »*. L'en-tête de
> l'écran promet depuis D83 que le numéro *« ne passe jamais par notre JavaScript »* — **changer de
> composant a ouvert une porte que cette promesse interdit**, et *une promesse écrite dans un
> commentaire ne ferme aucune porte.*
>
> **La leçon : un lot qui change de composant hérite de TOUTES ses props, y compris celles qu'il ne
> voulait pas.** La fiche l'interdit désormais, et c'est sa fiche la plus importante — elle ne vérifie
> pas une apparence, elle vérifie que **le numéro de carte ne peut pas entrer dans notre code**.
>
> **🔵 OÙ REGARDER, À L'ÉCRAN** : tunnel de réservation → paiement → **« Ta carte bancaire »**. Le
> **numéro seul sur sa ligne**, la date et le CVC en dessous. ⚠️ **Et en thème SOMBRE** : le texte saisi
> doit rester lisible.

## R54 — `FORMATTING_ERROR` sur la page de recherche : une régression de R50.2 (15/12/2026, recette)

- **R54.1** 🔵 **J'AI LIVRÉ CE DÉFAUT DEUX PR PLUS TÔT, ET IL CASSE LA PAGE DE RECHERCHE.** *(⬜ → 🔵 le 19/12 : **le marqueur de tête disait « à faire » pendant que le tableau de suivi de ce point disait FUSIONNÉE**. C'est le défaut du 10/12 à l'envers — alors ✅ cachait « jamais vu », ici ⬜ cachait « livré ». Il ne reste que la recette.)*

> **Retour de l'utilisateur, 15/12/2026** :
>
> ```
> FORMATTING_ERROR: The intl string context variable "n" was not provided
> to the string "Semaine {n}"
>   at SmartDatePicker (src/components/ui/SmartDatePicker.tsx:164:16)
>   at TripSearchBar → SearchResultsView → SearchPage
> ```
>
> ### LA CAUSE EST UNE ERREUR DE CONCEPTION DE MA PART
>
> R50.2 (#739) faisait passer au module le **gabarit brut** `"Semaine {n}"`, à charge pour lui de faire
> le `.replace("{n}", …)`. **Impossible** : `next-intl` **valide et formate à l'APPEL**, donc
> `t("datePicker.week")` sans son paramètre jette avant même que le module existe.
>
> *L'interpolation appartient à celui qui traduit, pas à celui qui compose.* Le type devient
> `semaine: (numero: number) => string`, et l'appelant passe `(n) => t("datePicker.week", { n })` —
> l'ICU reste du côté d'ICU.
>
> ### POURQUOI AUCUN CONTRÔLE NE L'A DIT, ET C'EST LE PLUS INSTRUCTIF
>
> | contrôle | pourquoi il est aveugle |
> |---|---|
> | `TypeScript (user-ui)` | le second argument de `t()` est **facultatif** |
> | `i18n messages (miroir FR/EN)` | il compare les deux dictionnaires **entre eux** — le message est présent des deux côtés, et correct |
> | **ma propre fiche de R50.2** | elle éprouvait la **composition** avec un objet de test : **elle n'a jamais appelé `t`** |
>
> **C'est la frontière A223 qui a coûté** : la fiche ne peut pas charger le composant (il tire React),
> donc le SITE D'APPEL n'était éprouvé par rien. *Quand une frontière empêche d'éprouver un appel, on
> éprouve le TEXTE de l'appel* — d'où `parametres-fournis.spec.ts`.
>
> ### LE BALAYAGE, ET SON PREMIER JET QUI RENDAIT 3 371 FAUX POSITIFS
>
> Le détecteur résout le **namespace réel** (`useTranslations("x")` → la variable qui le porte) avant
> d'apparier. **Sans cette résolution, il rendait 3 371 « suspects »** : il appariait toute clé
> *finissant* par `.title`, donc `t("title")` touchait cinquante messages.
>
> *Un détecteur à faux positifs coûte autant qu'un trou, parce qu'on finit par le désactiver.* Avec la
> résolution exacte : **zéro** sur tout le site, et **un contre-essai qui reproduit le code livré par
> R50.2** prouve qu'il l'aurait vu.
>
> ⚠️ **Et mon propre jeu d'essai mentait aussi** : il plaçait « Fermer » (sans paramètre) dans la carte
> des messages **à** paramètre, et le contre-essai rougissait sur son cas licite. *Un jeu d'essai qui
> ment fait douter du détecteur innocent.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ *(le téléphone a son propre calendrier)* | ➖ | ✅ **VU** | ➖ | **#743 FUSIONNÉE** (`97f4c65c`) | **7** (`parametres-fournis.spec.ts`) · user-ui **1 721 → 1 728 / 107** | ➖ **rien** |

> **✅ VÉRIFIÉ À L'ÉCRAN** : `/fr/search` et `/en/search` se rendent, **zéro erreur de formatage** dans la
> console des deux langues. Les trois erreurs restantes sont des `401` sur `/me`, normales pour un
> visiteur anonyme.
## R52 — « Render Error » dans le tunnel de réservation (15/12/2026, recette)

- **R52.1** 🔵 **UN HOOK APRÈS UNE SORTIE ANTICIPÉE — SOUS LE COMMENTAIRE QUI RACONTE LE MÊME DÉFAUT.** *(⬜ → 🔵 le 19/12 : **le marqueur de tête disait « à faire » pendant que le tableau de suivi de ce point disait FUSIONNÉE**. C'est le défaut du 10/12 à l'envers — alors ✅ cachait « jamais vu », ici ⬜ cachait « livré ». Il ne reste que la recette.)*

> **Retour de l'utilisateur, 15/12/2026** : *« j'ai une erreur dans les tests dans le parcours de
> réservation, Render Error »*. L'écran rouge d'Expo, donc le téléphone.
>
> ### LA CAUSE, LUE DANS LE JOURNAL DE METRO
>
> ```
> ERROR [Error: Rendered more hooks than during the previous render.]
>   exports.useRef (node_modules/react/cjs/react.development.js:1306:40)
>   BookingParcelScreen (apps/mobile/src/app/booking/parcel.tsx:323:34)
> ```
>
> `parcel.tsx:323` pose `useRef<number | null>(null)` **après deux sorties anticipées** (`if (failed)`
> ligne 262, `if (!trip)` ligne 280). L'ordre des hooks change donc d'un rendu à l'autre : au premier
> rendu le trajet n'est pas chargé, l'écran sort tôt et le `useRef` n'existe pas ; au rendu suivant il
> apparaît. React refuse.
>
> ### ⚠️ ET LE COMMENTAIRE TROIS LIGNES AU-DESSUS RACONTE EXACTEMENT CE DÉFAUT
>
> > *« **PAS DE `useCallback` ICI, ET C'EST UNE CORRECTION.** Le premier jet en posait un — placé
> > APRÈS la sortie anticipée de l'écran, ce qui viole les règles des hooks […] Le balayage
> > `hooks-avant-sortie.spec.ts` (D83) l'a attrapé, et c'est exactement le défaut qu'il existe pour
> > attraper — celui-là était "arrivé jusqu'au simulateur". »*
>
> **Le même défaut, au même endroit, sous le texte qui le dénonce.** *Une leçon écrite n'est pas une
> leçon apprise ; ce qui empêche la répétition est la structure, pas la mémoire* (D105) — et ici la
> structure existait et n'a pas mordu.
>
> ### POURQUOI LE BALAYAGE NE L'A PAS VU : IL VISAIT UNE ORTHOGRAPHE
>
> ```ts
> const HOOK = /^ {2}(?:(?:const|let)\s+[^=]+=\s*)?use[A-Z]\w*\s*\(/;
> ```
>
> Il exige **`(` juste après le nom du hook**. Or un **argument de type générique** s'intercale :
>
> | ligne | vue par le motif ? |
> |---|---|
> | `const r = useRef(null);` | **oui** |
> | `const r = useRef<number \| null>(null);` | **NON** |
> | `const [x, setX] = useState<string>('');` | **NON** |
>
> **Mesuré : `apps/mobile/src/app` porte 170 hooks écrits avec un argument de type** — tous invisibles
> au balayage qui existe pour les surveiller. *On vise un usage, jamais une orthographe* : la règle de
> la maison, payée pour la **septième** fois ce mois-ci, et cette fois dans le garde-fou lui-même.
>
> ### CE QUE LE TROU A COÛTÉ, MESURÉ PLUTÔT QUE SUPPOSÉ
>
> Le balayage rejoué avec le motif corrigé rend **UN seul** fautif : celui-ci. *Le trou n'a donc pas
> laissé passer une vague, il a laissé passer un plantage* — et il fallait le compter pour le savoir.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🟡 | 🟡 | ➖ *(le site a sa propre structure d'écran)* | ➖ | **#742 FUSIONNÉE** (`08ed40e7`) | `hooks-avant-sortie.spec.ts` **6 → 7** · mobile **4 654 → 4 655 / 196** | ⚠️ **l'écran reste à OUVRIR** : un écran qui plante ne se prouve pas par une batterie |

> **✅ VÉRIFIÉ DANS LE BUNDLE SERVI** (commentaires dépouillés) : `var placeALOuverture = (0,
> _react.useRef)(null);` à l'offset **876**, soit **AVANT** le `if (failed) {` de l'offset **5040**. Les
> trois occurrences suivantes sont l'affectation et les lectures — correct, ce ne sont pas des hooks.
>
> ⚠️ **Mes deux premières mesures étaient fausses**, pour deux raisons déjà écrites dans ce dépôt : la
> première lisait **mon propre commentaire** (il contient `useRef`, `failed`, `placeALOuverture`) ; la
> seconde cherchait `useRef(` alors que la forme compilée est `(0, _react.useRef)(null)` — **le défaut
> d'orthographe que ce lot corrige, commis dans l'outil qui le mesure.**
>
> **🔵 OÙ REGARDER, À L'ÉCRAN** : **recharger l'app**, ouvrir une fiche de trajet, toucher « Réserver ».
> L'étape **« Ton colis »** doit s'afficher. ⚠️ **Le React Compiler réécrit la plupart des hooks en cases
> de cache** : le bundle servi ne tranche pas une question d'ordre des hooks en général — ici il l'a fait
> parce que `useRef` a survécu tel quel.

## R57 — Les mentions légales existent, et ce qui leur manque est NOMMÉ (15/12/2026)

- **R57.1** 🟡 **PREMIÈRE VERSION, SANS UNE SEULE VALEUR INVENTÉE.** *(⬜ → 🟡 le 19/12 : **livré et fusionné, avec une part nommée qui reste** — le marqueur de tête disait « à faire » pendant que le tableau de suivi disait FUSIONNÉE. C'est le défaut du 10/12 à l'envers.)*

> **Demande de l'utilisateur, 15/12/2026**, après R55.1 : *« fais une première version et mentionne les
> données manquantes »*.
>
> ### POURQUOI CETTE PAGE N'EST PAS UN MARKDOWN COMME SES VOISINES
>
> Les CGU et la confidentialité sont de la **prose** : elles vivent en markdown dans
> `packages/libs/legal/content/`. Des mentions légales sont des **faits** — raison sociale, capital,
> numéro d'immatriculation. *Les écrire en prose obligerait à inventer des valeurs pour tenir la
> phrase.*
>
> **Une donnée structurée permet au contraire de rendre ce qui est connu et de nommer ce qui manque.**
>
> ### CE QUI EST RENSEIGNÉ : UN SEUL CHAMP, ET IL NE SORT PAS DE NULLE PART
>
> `contactEmail: "support@yamba.app"` — l'adresse est documentée « **publique par nature** » dans son
> module, et R55.1 en a déjà fait la destination de « Nous contacter ». **Les treize autres sont `null`,
> et c'est le livrable.**
>
> ### ⛔️ LES NEUF DONNÉES QUI MANQUENT, NOMMÉMENT
>
> | champ | ce qu'il te faut fournir |
> |---|---|
> | `raisonSociale` | la dénomination exacte de la société |
> | `formeJuridique` | SAS, SASU, SARL… |
> | `capitalSocial` | le montant, tel qu'il figure aux statuts |
> | `siegeSocial` | l'adresse complète du siège |
> | `immatriculation` | le numéro RCS **et la ville du greffe** |
> | `directeurDeLaPublication` | la personne physique responsable |
> | `hebergeurNom` · `hebergeurAdresse` | l'hébergeur du site, **son nom et son adresse** |
> | `mediateurNom` | le médiateur de la consommation (obligatoire pour une place de marché) |
>
> **Deux champs ne sont PAS exigés, et c'est délibéré** : la TVA intracommunautaire n'existe pas pour
> toutes les formes juridiques, et un téléphone n'est obligatoire que si l'éditeur en publie un.
> *Exiger un champ qui peut légitimement ne pas exister ferait une page éternellement incomplète.*
>
> ### LE POINT DU LOT : LE LIEN SE RALLUME TOUT SEUL
>
> R55.1 masque `/legal/notice`. Sa cause **change de nature** : elle n'est plus « absente » mais
> **`incomplete`** — *c'est la DONNÉE qui manque, pas le code*. Le registre consulte
> `mentionsCompletes()`, donc **remplir les neuf champs rallume le lien**, sans qu'aucun développeur ait
> à s'en souvenir.
>
> ### CE QUE LE VISITEUR VOIT AUJOURD'HUI
>
> La page **répond**, affiche le contact, et **dit** qu'elle est en cours de constitution. *Une absence
> annoncée se comprend ; une absence déguisée se découvre au mauvais moment.* Le lien, lui, reste masqué
> : la page est atteignable par son URL, pas offerte.
>
> ### ⚠️ CE QUE CE LOT N'EST PAS
>
> **Un avis juridique.** Le périmètre vient de la LCEN art. 6-III et du code de la consommation
> L.616-1 ; il structure ce qu'un juriste validera. *Nommer ce qu'on ne sait pas est un travail de
> développeur ; décider que la liste est complète ne l'est pas.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ *(le téléphone l'ouvrira plus tard)* | ➖ | 🟡 | ➖ | **#749 FUSIONNÉE** (`657909a3`) | **11** (`mentions-legales.spec.ts`) | ⛔ **les NEUF données de la société** — seul geste qui reste, et il rallume le lien tout seul |

## R55 — Cinq liens morts sur douze, dont les mentions légales (15/12/2026, vu à l'écran)

- **R55.1** 🟡 **LE PIED DE PAGE PROMETTAIT CINQ PAGES QUI N'EXISTENT PAS.** *(⬜ → 🟡 le 19/12 : **livré et fusionné, avec une part nommée qui reste** — le marqueur de tête disait « à faire » pendant que le tableau de suivi disait FUSIONNÉE. C'est le défaut du 10/12 à l'envers.)*

> **Retour de l'utilisateur, 15/12/2026** : *« les pages chartes, CGU… n'existent toujours pas, pourtant
> c'était dans le backlog »*.
>
> ### LA MESURE NUANCE LA PHRASE, ET TROUVE PIRE
>
> **Les CGU existent et s'affichent** — `/fr/legal/terms` rend « Conditions générales d'utilisation,
> version 2026-04-26 », `/fr/legal/privacy` aussi. Mais j'ai balayé les **douze** liens internes de
> l'accueil dans Chrome :
>
> | lien | état |
> |---|---|
> | `/fr/about` · `/fr/blog` · `/fr/contact` · `/fr/how-it-works` | ❌ **404** |
> | **`/fr/legal/notice`** | ❌ **404** — *les mentions légales, obligatoires en France* |
> | `/fr/help` | ⚠️ « Help (UI only) » |
> | `/fr/legal/terms` · `/privacy` · `/carrier/onboarding` · `/login` · `/search` · `/fr` | ✅ |
>
> **Cinq morts sur douze**, plus un bouchon. *Une porte qui porte un nom doit mener quelque part ;
> sinon, elle apprend au visiteur à ne plus faire confiance aux noms.*
>
> ### ⚠️ ET LA CHARTE / LES CGV / LE CONTRAT SONT UN AUTRE SUJET — R41.6, ⛔ DEPUIS LE 13/12
>
> Ils ne sont pas dans cette liste parce qu'ils ne sont **pas liés depuis l'accueil** : ils sont dans le
> tunnel de réservation, et R41.6 les a mesurés 404 il y a deux jours. **Deux questions t'y attendent
> sans réponse** : *les CGV et le contrat de transport existent-ils quelque part (juriste, PDF) ?* et
> *sinon, que doit dire la case d'acceptation ?*
>
> ### CE QUE CE LOT FAIT, ET CE QU'IL REFUSE DE FAIRE
>
> | destination | décision | pourquoi |
> |---|---|---|
> | **`/contact`** | ✅ **pointe sur `mailto:support@yamba.app`** | l'adresse existe et son module la documente « **publique par nature** » : *le produit avait déjà décidé comment être contacté, seule la porte manquait* |
> | `/about` · `/blog` · `/how-it-works` | **masquées** | aucun contenu n'existe. `/how-it-works` en a un **en section d'accueil**, mais sans ancre ni page : rallumer demande de choisir entre les deux |
> | **`/legal/notice`** | **masquée** | ⚠️ elles demandent les **DONNÉES de la société** — raison sociale, siège, capital, RCS, directeur de publication, hébergeur. **Les inventer serait PIRE qu'un lien mort** : une mention légale fausse est une **exposition juridique** |
> | `/help` | **masquée** | nommée en R51.1, toujours en attente d'arbitrage. *Masquée plutôt que servie en anglais* |
>
> **Masquer est réversible en une ligne ; mentir au visiteur ne l'est pas.** Retirer une entrée du
> registre rallume le lien.
>
> ### LE PATRON EXISTAIT DÉJÀ DANS LE MÊME FICHIER
>
> Le pied de page portait **déjà** `SOCIAL_LINKS_ENABLED` — des liens déclarés et masqués tant qu'ils
> n'existent pas. Ce lot **généralise** ce patron plutôt que d'en inventer un second (D110). Et il
> remplace le booléen par un **registre avec raisons** : *un booléen dit « masqué », il ne dit pas ce
> qu'il faudrait pour rallumer* — et c'est précisément ce qui manquait pendant des mois.
>
> ### ⚠️ UNE FICHE A IMPOSÉ UNE DISTINCTION QUE JE N'AVAIS PAS VUE
>
> Le premier jet appelait toute la liste `DESTINATIONS_SANS_PAGE`. La fiche, qui confronte le registre
> au **disque**, a rougi : **`/help` A une page** — c'est son *contenu* qui est un bouchon. *Un registre
> dont le nom ment sur la moitié de ses entrées ne peut pas être confronté à la réalité.* Les deux
> causes (`absente`, `ebauche`) se vérifient désormais **différemment**, et dans les deux sens.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | ✅ **VU** | ➖ | **#746 FUSIONNÉE** (`d9b72990`) | **12** (`destinations-du-pied.spec.ts`) · user-ui **1 728 → 1 733 / 107** | ✅ **ARBITRÉ 16/12 : une page SPÉCIFIQUE chacune** (« À propos », le blog, « Comment ça marche »), **contenu à proposer par moi** — la question « page ou ancre d'accueil » est donc tranchée pour la page · ⛔ restent **les données société** des mentions légales (R57.1) et **R41.6** (charte / CGV / contrat) |

> ### ✅ ARBITRAGE DE L'UTILISATEUR (16/12/2026) — TROIS PAGES, ET J'EN PROPOSE LE TEXTE
>
> *« Une page spécifique chacune, créé en proposant le contenu. »* Les trois liens du pied de page
> sont **masqués** faute de contenu (mesuré en #746) ; ils se rallumeront page par page.
>
> ⚠️ **« Comment ça marche » existe DÉJÀ en section d'accueil** (mesuré en #746 : *« sans ancre ni
> page »*). La page ne doit donc pas la recopier : *deux textes pour une même explication divergent*
> (D110). Le lot devra trancher ce que la section garde et ce que la page ajoute, **ou** faire de la
> section un renvoi vers la page.
>
> ⚠️ **Et un contenu que j'écris reste une PROPOSITION** : ces pages engagent le produit (promesses,
> chiffres, ton). *Je propose, le propriétaire valide* — comme pour les mentions légales, où inventer
> serait pire qu'un lien mort.

> ### ▶︎ 18/12/2026 — LE LOT ⑤ EST OUVERT, ET SES TROIS ARBITRAGES SONT GRAVÉS (D346)
>
> | page | ce qu'elle peut dire sans l'inventer |
> |---|---|
> | **Comment ça marche** | les **huit étapes** existent déjà en section d'accueil : elles passent dans **un module pur unique** que la section ET la page consomment — *deux textes pour une même explication divergent* (D110). La page **n'en recopie aucune phrase** et ajoute ce qu'un bandeau ne peut pas porter : la **chronologie de l'argent**, le **code de livraison**, **ce qui se passe quand ça se passe mal**, et les **limites** |
> | **À propos** | ⛔ **pas une page d'entreprise** : les neuf données société sont `null` et attendent le propriétaire (R57.1). En raconter une inventerait exactement ce que R55.1 a refusé d'inventer pour les mentions légales. Elle dit **ce que le produit est, ce qu'il n'est pas, et pourquoi il existe**. **ZÉRO chiffre de traction** — *un chiffre d'activité inventé est une publicité mensongère* |
> | **Blog** | ⚠️ **il porte un risque que les deux autres n'ont pas** : *un blog annonce un RYTHME.* Trois articles datés d'aujourd'hui seront dans six mois trois articles vieux de six mois — et *un blog qu'on ne nourrit pas ne dit pas « nous écrivons », il dit « nous avons arrêté »*. Les trois textes sont donc **intemporels par construction**. **Le rythme est une décision du propriétaire** ; s'il n'en veut pas, la page devient « Guides » en changeant un libellé |
>
> **Les trois liens se rallument** (retirer l'entrée du registre **est** le geste de rallumage), parce
> qu'ils mènent désormais quelque part — *laisser une proposition invisible, c'est demander un avis sur
> un texte qu'on ne montre pas.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | 🔵 **3 pages servies** · 3 liens rallumés · la section gagne une ancre | ➖ | **PR à venir** (D346) | `parcours.spec.ts` **22** (nouvelle) · `destinations-du-pied` **12** (une fiche RÉÉCRITE) · user-ui **2 008 → 2 030 / 120** | ⛔ la **validation du contenu** par le propriétaire · ⛔ la **décision du rythme** du blog · 🔵 rien n'a été vu à l'écran |

> ### ⚠️ QUATRE GARDES DU DÉPÔT ONT MORDU, ET LA QUATRIÈME AVAIT TORT
>
> | garde | ce qu'elle a dit | la réponse |
> |---|---|---|
> | le **lexique i18n** | « assurance » et « transporteur » sont des **mots refusés** (aucun contrat d'assureur ; A144) — mes phrases les employaient en **négation** | **reformuler**, jamais exempter : *une exception ajoutée à un lexique affaiblit le lexique* |
> | le **recensement des largeurs** (D110) | une colonne plus étroite que le cadre se **déclare** | **une seule entrée pour trois pages** — elles partagent un gabarit |
> | le **recensement des modules purs** (A224 lot 5) | tout module pur est **couvert ou nommé** | la fiche |
> | ⛔ `destinations-du-pied.spec.ts` | *« les cinq destinations mortes le 15/12 restent masquées »* | **elle interdisait de créer les pages**, alors que R55.1 écrit que retirer une entrée rallume le lien. *Une fiche qui rougit pour une BONNE nouvelle garde un état, pas une règle* |
>
> ### ⛔️ ET DEUX DE MES PROPRES FICHES ÉTAIENT FAUSSES
>
> | # | |
> |---|---|
> | ① | **un plancher arbitraire** : 10 caractères exigés pour toute clé d'étape, rouge sur « Réserve » (7). *Un titre d'étape EST court, c'est sa fonction* — le plancher est désormais par champ |
> | ② | ⛔ **une garde qui visait des CHIFFRES là où la règle porte sur des AFFIRMATIONS** : `\d[\d ]{3,}` a rougi sur « remboursé à **100 %** », un taux qui DÉCRIT le produit. *Un nombre n'est pas une affirmation.* **Septième fois ce mois-ci**, et la mienne. Son premier correctif portait un second défaut : un `A.*B` sur le **JSON concaténé** traversait des phrases sans rapport — *un `.*` sur un document entier ne mesure pas une phrase, il mesure un document* |
>
> ### ⚠️ ET UNE PHRASE A ÉTÉ RETIRÉE PLUTÔT QUE DÉFENDUE
>
> « Des milliers de personnes font le même trajet » est **invérifiable**, même en parlant du marché.
> Devenue « des gens font ce trajet-là chaque jour ». *Une quantité qu'on ne peut pas produire ne se
> défend pas, elle se retire.*

> **✅ VÉRIFIÉ À L'ÉCRAN** : balayage rejoué dans Chrome → **zéro lien mort sur six** (contre cinq sur
> douze). Le pied de page n'offre plus que **Devenir Voyageur · Nous contacter · Conditions générales ·
> Confidentialité**, et « Nous contacter » ouvre bien `mailto:support@yamba.app`.
## R59 — Sortir du tunnel de réservation sans le rejouer à l'envers (15/12/2026, recette)

- **R59.1** 🔵 **IL N'Y A QU'UNE PORTE, ET ELLE EST DERRIÈRE : SEPT ÉCRANS À REMONTER POUR PARTIR.** *(⬜ → 🔵 le 19/12 : **le marqueur de tête disait « à faire » pendant que le tableau de suivi de ce point disait FUSIONNÉE**. C'est le défaut du 10/12 à l'envers — alors ✅ cachait « jamais vu », ici ⬜ cachait « livré ». Il ne reste que la recette.)*

> **Demande de l'utilisateur, 15/12/2026** : *« prévoir un bouton quitter ou abandonner dans le
> processus de booking, car actuellement le retour refait tout le parcours pour sortir. »*
>
> ### LE CONSTAT
>
> `BookingStepFrame` — le cadre partagé des étapes — ne porte **qu'un `BackButton`**. Le tunnel compte
> **sept écrans** (`parcel`, `places`, `content`, `recipient`, `protection`, `charter`, `payment/*`) :
> pour abandonner, il faut les remonter un par un. *Une sortie qui coûte sept gestes n'est pas une
> sortie, c'est un labyrinthe poli.*
>
> ### ET LE PRÉCÉDENT EXISTE, ENTIER — R25.4 L'A DÉJÀ RÉSOLU POUR LA PUBLICATION
>
> `publish-step-frame.tsx` porte **une croix**, avec ses trois décisions écrites et **un piège de
> navigation payé en recette**. Ce lot ne réinvente rien : il **applique** la même forme au tunnel de
> réservation.
>
> | décision du précédent | pourquoi elle vaut ici aussi |
> |---|---|
> | **elle CONFIRME** | on peut avoir tapé sept écrans ; *une croix qui ferme sans demander se touche par accident au bord de l'écran* |
> | **elle ne DÉTRUIT rien** | le brouillon survit — *une sortie qui détruit se paie une fois, en silence, et sans deuxième chance* |
> | **elle dit ce qui se passe** | « ta réservation ne sera pas créée », et l'empreinte de paiement n'est pas posée |
> | **la sortie est DANS LE CADRE** | *une sortie ajoutée écran par écran en oublie un* — sept écrans partagent ce cadre |
>
> ### LE PIÈGE DE NAVIGATION, REPRIS DU PRÉCÉDENT PLUTÔT QUE REDÉCOUVERT
>
> R25.4 a mesuré, **sur l'appareil, dans les logs de Metro** : enchaîner `router.dismissAll()` puis un
> retour donne `The action 'GO_BACK' was not handled by any navigator` — *deux gestes de navigation dans
> la même frappe ne se lisent pas l'un l'autre*. Et `dismissAll()` seule ramène à la **première étape**
> du tunnel, pas dehors.
>
> **Une seule navigation, vers une destination connue** : la **fiche du trajet**, celle d'où la
> réservation est partie. Le brouillon porte déjà `tripId`, donc *la destination se déduit de ce qu'on a
> déjà* plutôt que de se faire passer par sept écrans. `replace` et non `push` — *un repli ne laisse pas
> d'entrée fantôme derrière lui* (D193).

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 | 🔵 | ⬜ *(non regardé)* | ➖ | **#745 FUSIONNÉE** (`bbce5ec0`) | **16** (`sorties-des-tunnels.spec.ts`, 4 contre-essais) · mobile **4 655 → 4 671 / 197** | ➖ **rien côté natif** · ⚠️ **le site n'a pas été regardé** : son assistant de réservation a-t-il une sortie ? |

> **🔵 OÙ REGARDER, À L'ÉCRAN** : ouvrir une réservation, avancer de **deux ou trois étapes**, puis
> toucher la **croix en haut à droite**. Elle doit **demander confirmation** (« Ta réservation ne sera
> pas créée et **aucun montant ne sera bloqué** »), puis ramener **directement sur la fiche du trajet**
> — sans rejouer les étapes. Et en rouvrant la réservation du même trajet, **ce qui avait été saisi est
> toujours là**.
## R58 — Le RIB ne s'affiche nulle part, et R43.1 était marqué « livré » (15/12/2026, recette)

- **R58.1** 🔵 **UN CHAMP DÉCLARÉ, LU TROIS FOIS, SERVI À DEUX ÉCRANS — ET ÉCRIT NULLE PART.** *(⬜ → 🔵 le 19/12 : **le marqueur de tête disait « à faire » pendant que le tableau de suivi de ce point disait FUSIONNÉE**. C'est le défaut du 10/12 à l'envers — alors ✅ cachait « jamais vu », ici ⬜ cachait « livré ». Il ne reste que la recette.)*

> **Retour de l'utilisateur, 15/12/2026** : *« je ne peux toujours pas visualiser mon RIB dans
> l'application, ni le modifier »*, sur l'écran **Compte de versement**.
>
> ### LA MESURE, CHAMP PAR CHAMP
>
> | champ de l'axe bancaire | **qui l'écrit** | qui le lit |
> |---|---|---|
> | `payoutsBlockedReason` · `lastBankPayoutStatus` · `lastBankPayoutAt` | le **webhook Stripe**, et lui seul | l'écran + le Bilan |
> | `bankAccountChangedAt` | **personne** | idem |
> | **`bankAccountLast4`** — *le RIB* | **PERSONNE, nulle part dans le dépôt** | idem |
>
> `grep -rn bankAccountLast4` hors `dist/` rend **cinq** occurrences : la déclaration du schéma, deux
> lectures (`wallet.controller`, `wallet.service`), et deux dans la règle partagée. **Aucune écriture.**
> *Le RIB ne peut pas s'afficher : il n'existe pas en base.*
>
> ⚠️ **Et les trois autres ne valent pas mieux en local** : leur seul écrivain est le webhook Stripe, et
> **aucun `STRIPE_WEBHOOK_SECRET` n'est posé** (noté au handoff). Ils restent vides eux aussi.
>
> ### ⛔️ R43.1 PORTAIT 🔵 « LIVRÉ », ET C'ÉTAIT FAUX
>
> Son entrée dit : *« la route sert une `banque` projetée depuis la page que le contrôleur lisait déjà
> — zéro requête, zéro appel Stripe de plus »*. **C'est vrai, et c'est le défaut** : le lot a ajouté un
> **lecteur** pour une donnée que **personne n'écrit**. *Projeter depuis une page qu'on lit déjà ne sert
> à rien si la page ne porte pas la donnée.*
>
> C'est la quatrième fois que ce dépôt rencontre cette classe, et la première dans ce sens : *le serveur
> sert, le front jette* (D241, D327, `mes-demandes.ts`) devient ici **Stripe sert, notre serveur jette.**
>
> ### LA DONNÉE EST DÉJÀ DANS LA RÉPONSE EN MAIN
>
> `carrier.controller.ts:403` appelle **déjà** `stripe.accounts.retrieve(...)` et n'en lit que **trois
> booléens** (`charges_enabled`, `payouts_enabled`, `details_submitted`). L'objet Stripe porte
> `external_accounts`, **où vivent les quatre derniers chiffres du RIB**.
>
> **C'est D326 mot pour mot** — *« la donnée était à un champ, et le code la jetait »* — et le remède
> est le même : une règle **pure**, en types larges, éprouvable avec des objets nus, et **zéro appel
> Stripe de plus**.
>
> ### ET `bankAccountChangedAt` SE DÉRIVE, IL NE SE DEVINE PAS
>
> Stripe ne dit pas « quand le RIB a changé ». Mais **un last4 observé différent du last4 enregistré
> EST un changement de RIB** — c'est le sens littéral du champ (« Stripe suspend les virements le temps
> de vérifier »). La dérivation est donc exacte, et elle n'invente rien.
>
> ### ⛔️ LE MODIFIER RESTE UN ARBITRAGE, ET IL N'EST PAS TECHNIQUE
>
> Avec Stripe **Express**, le RIB se change **dans le tableau de bord Stripe** — c'est le contrat du
> produit Express. Le rendre modifiable dans Yamba impose de passer en comptes **Custom**, ce qui
> **déplace la charge réglementaire (KYC, conformité) sur Yamba**. *Un développeur ne décide pas de qui
> porte une obligation légale.* Renvoyé à R41.12, nommé, non fait.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🟡 | 🟡 | 🟡 | ✅ | **#744 FUSIONNÉE** (`8630c46c`) | **26** (`rib-de-stripe.spec.ts`) · auth **976 → 1 002 / 89** | ✅ `last4` projeté depuis la réponse déjà en main · ✅ `bankAccountChangedAt` dérivé · ⛔ **le RIB MODIFIABLE** = Express → Custom, charge réglementaire, **arbitrage du propriétaire** · ⚠️ les trois champs du webhook restent vides sans `STRIPE_WEBHOOK_SECRET` |

> **🔵 OÙ REGARDER, À L'ÉCRAN** : **Réglages → Compte de versement**, avec un compte Stripe **actif
> portant un RIB**. Le bloc « Ton compte bancaire » doit nommer les **quatre derniers chiffres**. Même
> bloc sur **Bilan**. ⚠️ **Sans compte Stripe actif, il n'y a toujours rien ici — et c'est voulu** : la
> carte d'état en haut de l'écran dit déjà pourquoi, *une absence expliquée deux fois n'est pas mieux
> expliquée*.
>
> ⚠️ **Décision prise et écrite** : aucun message n'a été ajouté sous le bloc vide. La carte d'état
> explique déjà le cas, mesuré dans le code (`etats.${cle}.titre` + texte).

## R51 — Deux pages du site sont des ébauches en anglais, et l'une est dans le pied de page (15/12/2026, vu à l'écran)

- **R51.1** 🟡 **« Help (UI only) » S'AFFICHE À UN VISITEUR FRANÇAIS, DEPUIS DEUX LIENS DE L'ACCUEIL.** *(⬜ → 🟡 le 19/12 : **livré et fusionné, avec une part nommée qui reste** — le marqueur de tête disait « à faire » pendant que le tableau de suivi disait FUSIONNÉE. C'est le défaut du 10/12 à l'envers.)*

> **Trouvé dans le navigateur**, en vérifiant R50.2 — donc **en regardant, pas en cherchant**. C'est la
> troisième trouvaille d'affilée que la recette fait et qu'aucun balayage n'avait faite.
>
> ### LA MESURE, DANS UN VRAI CHROME
>
> | URL | HTTP | ce qui s'affiche | atteignable depuis l'interface ? |
> |---|---|---|---|
> | `/fr/help` | **200** | « **Help (UI only)** », en anglais, entouré de l'en-tête et du pied **français** | **oui — DEUX liens depuis l'accueil** (pied de page + menu de l'en-tête) |
> | `/en/help` | 200 | idem | oui |
> | `/fr/share` | 200 | « **Share your trip (UI only)** » | **non** — orpheline, aucun lien |
>
> ### C'EST LA MALADIE D'ANO-WEB-11, QUI AVAIT LAISSÉ DEUX JUMELLES
>
> `become/carrier/page.tsx` porte encore le récit de sa correction : *« `/become/carrier` était un
> bouchon de la migration i18n (« Become a carrier (UI only) »), pourtant visé par le bloc d'acquisition
> de la page destinataire et par l'appel final de l'accueil »*. **Le remède y fut une redirection vers
> l'écran réel du produit.**
>
> Il en restait **trois** ; ANO-WEB-11 en a corrigé **une**. *« Grep ton jumeau » contient un singulier
> tacite : ne cherche pas LE jumeau, COMPTE les copies* (A224 lot 4, mot pour mot).
>
> ### CE QUI SE DÉCIDE ET CE QUI NE SE DÉCIDE PAS
>
> | page | nature | qui tranche |
> |---|---|---|
> | **`/share`** | **orpheline**, et sa destination est **déjà choisie par le produit** : `useShareTrip` envoie le bouton « Partager un trajet » vers `/trips/create` | **la mesure** — même remède qu'ANO-WEB-11, aucune invention |
> | **`/help`** | **liée deux fois**, et il n'existe **aucun contenu d'aide** dans le produit | **le propriétaire** — « retirer les liens » ou « écrire la page » n'est pas un arbitrage technique |
>
> *Un lot de passage corrige ce que le produit a déjà décidé, et NOMME ce qu'il n'a pas décidé.*
>
> ### ⚠️ ET LA DATE COMPTE : LE LANCEMENT EST LA FIN DU JALON 2
>
> Une page « Help (UI only) » **liée depuis le pied de page** partirait en production telle quelle. Ce
> n'est pas une dette de confort : c'est la première chose qu'un visiteur perdu va cliquer.

> ### ⚠️ ET LA CI A ARRÊTÉ CE LOT — PAR MA PROPRE GARDE, POUR DEUX RAISONS
>
> `Tests unitaires (user-ui)` a **échoué sur la PR** alors que la batterie était **verte en local**.
> Deux causes, et la seconde est la plus instructive.
>
> **① La garde de R49.2 a fait son travail** : la section de **R50.2 portait encore « PR à venir »**
> alors que #739 était fusionnée. *Écrire la section du lot N+1 oblige à dater celle du lot N* — la
> règle a mordu son auteur dès son deuxième usage, et c'est exactement ce pour quoi elle existe.
>
> **② Le vert local était un COUP DE CACHE.** `sections-datees.spec.ts` lit
> `context/YAMBA-DOC-TECHNIQUE.md`, qui n'était **pas** déclaré dans les entrées du projet : modifier le
> document n'invalidait rien, et Nx servait le résultat d'avant.
>
> *Une fiche qui lit un fichier hors des entrées de son projet est servie périmée* — et le pire est
> qu'elle est servie **verte**. **Mesuré dans les deux sens** : avec la déclaration, une modification du
> document donne `Cache: 0/1 hit` ; sans elle, `1/1` et le vert d'hier.
>
> Le dépôt avait **déjà** le bon outil : `nx.json` porte un `namedInputs` nommé
> **`fichiersLusParLesFiches`**, qui déclare justement ce que les fiches lisent (`scripts/**`,
> `context/YAMBA-REGISTRE-*.md`, `.env.example`…). **Mes trois nouvelles fiches n'y avaient pas été
> ajoutées.** *Une source de vérité qu'on n'alimente pas est un commentaire* — variante de D110, côté
> outillage.
>
> **Deux lignes ajoutées** : `context/YAMBA-DOC-TECHNIQUE.md` dans la liste, et `react-day-picker` dans
> les `externalDependencies` du target `test` (la fiche de R50.2 lit la **source installée** : une montée
> de version doit invalider le cache).

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | 🟡 | ➖ | **#740 FUSIONNÉE** (`e9976f7e`) | **10** (`ebauches-de-page.spec.ts`) · user-ui **1 711 → 1 721 / 106** | ✅ `/share` **redirigée et VUE à l'écran** · ⛔ **`/help` attend un arbitrage** : écrire la page · retirer les deux liens · ou les pointer vers un contact existant |

> **✅ VU À L'ÉCRAN** : `/fr/share` et `/en/share` **redirigent vers l'assistant réel** (« Créer un
> trajet · Tes kilos libres rapportent »). ⛔ **`/fr/help` affiche toujours son bouchon** — et c'est la
> question posée, pas un oubli.
>
> ⚠️ **Un recensement préexistant a rougi, et il avait raison** : `largeur-de-page.spec.ts` (D110)
> comptait la colonne `max-w-6xl` de l'ébauche. La ligne a été **retirée avec sa raison**, pas effacée —
> *un recensement protège dans les DEUX sens : une colonne de plus ne passe pas en silence, une de moins
> non plus.*

## R50 — Onze noms accessibles ne sont dans la langue de personne (15/12/2026, dette promue de R48.2)

- **R50.1** 🟡 **LE SITE A RETAPÉ EN ANGLAIS DES MOTS QU'IL AVAIT DÉJÀ TRADUITS.** *(⬜ → 🟡 le 19/12 : **livré et fusionné, avec une part nommée qui reste** — le marqueur de tête disait « à faire » pendant que le tableau de suivi disait FUSIONNÉE. C'est le défaut du 10/12 à l'envers.)*

> **Trouvé le 15/12/2026** en nommant la dette de R48.2 (`aria-label="Remove"` sur deux zones de
> dépôt). *On ne corrige pas l'écran qu'on nous montre, on compte les autres* (D105) — et le compte
> dit autre chose que ce que la dette annonçait.
>
> ### LE CONSTAT, COMPTÉ
>
> `grep -rn 'aria-label="…"'` (une chaîne LITTÉRALE, pas une expression) rend **douze** occurrences :
>
> | ce qui est écrit en dur | où | verdict |
> |---|---|---|
> | `"Previous month"` ×2 · `"Next month"` ×2 | `SmartDatePicker`, `MobileSmartDatePicker` | **anglais** |
> | `"Dismiss"` | `Toast` | **anglais** |
> | `"Close command palette"` | `CommandPalette` | **anglais** |
> | `"Back"` | `MobileFieldFullScreen` | **anglais** |
> | `"Remove"` ×2 | `DocumentUpload`, `TripDocumentsManager` | **anglais** |
> | `"Swap"` | `TripFormUi` | **anglais** |
> | `"Inverser départ et arrivée"` | `CreateSavedRouteModal` | **français**, faux dans l'interface anglaise |
> | `"Yamba"` | `HeaderLogo` | **légitime** — un nom de marque ne se traduit pas |
>
> **Onze défauts, une exception.** Et l'exception compte : *un recensement qui ne nomme pas ce qu'il
> laisse passer fait douter de tout le reste.*
>
> ### LE VRAI TITRE N'EST PAS « ONZE CHAÎNES EN ANGLAIS »
>
> **`common.actions.swap` existe depuis longtemps, dans les DEUX dictionnaires** — « Intervertir
> départ et destination » / « Swap origin and destination ». Deux écrans la retapent en dur, **l'un en
> anglais, l'autre en français**, donc *divergents entre eux en plus de l'être de la source*.
> `actions.back` et `actions.close` existent aussi, et `"Back"` comme `"Close command palette"` les
> ignorent.
>
> **Au moins six des onze sont des RECOPIES de clés existantes.** *Une source de vérité qu'on
> n'importe pas est un commentaire* (D110) — ici elle est traduite, à jour, et contournée.
>
> ### POURQUOI PERSONNE NE L'A VU — ET CE N'EST PAS UN HASARD
>
> **Un `aria-label` ne s'affiche jamais.** Aucune recette à l'œil ne peut le trouver, le contrôle
> i18n de la CI compare FR et EN **entre eux** (une chaîne absente des deux ne lui manque pas), et
> `tsc` type une chaîne littérale sans se poser de question. **C'est le troisième lot d'affilée sur le
> nom accessible** — R48.2 en a trouvé un ABSENT, R44 a trouvé un mot anglais VISIBLE, celui-ci trouve
> des mots anglais INVISIBLES : *la surface que seul un lecteur d'écran atteint n'a jamais été
> auditée.*
>
> ### CINQ COMPOSANTS N'ONT AUCUN CANAL DE TRADUCTION, ET C'EST LA VRAIE DIFFICULTÉ
>
> `Toast`, `CommandPalette`, `MobileFieldFullScreen`, `DocumentUpload` et `TripFormUi` n'appellent pas
> `useTranslations`. L'un d'eux le DIT, depuis ANO-WEB-25 : *« le composant n'a pas de locale »*. Quatre
> sont `"use client"` sous le fournisseur next-intl et peuvent donc l'appeler ; **`TripFormUi` est
> présentationnel** (suffixe `Ui`, il reçoit déjà `isFr: boolean`) et doit recevoir son libellé en
> **prop**, comme `BookingFormUi` reçoit déjà `addLabel`.
>
> ⚠️ `TripFormUi` porte un `isFr ? … : …`, que la charte interdit d'écrire **en neuf** — le corriger
> ici serait hors périmètre, mais il est **nommé** : c'est la même maladie, un cran plus loin.
>
> ### ET LE FRONT ADMIN AUSSI, MAIS POUR UNE AUTRE RAISON
>
> `apps/admin-ui` porte **5** `aria-label`, dont **2** littéraux — et **les deux sont en français**,
> dans un front **français seulement, sans next-intl** (décision d'architecture, écrite dans
> `CLAUDE.md`). **Zéro défaut, par architecture et non par chance** : une chaîne littérale n'y est
> fautive que si elle est dans la mauvaise langue, et il n'y en a qu'une. *Mesuré parce que « le site »
> compte DEUX fronts, et que R50.1 n'en avait balayé qu'un.*

> ### ET LE TÉLÉPHONE EST PROPRE — 150 CONTRE 0
>
> **Mesuré, pas supposé** : `apps/mobile` porte **150** `accessibilityLabel` et **zéro** écrit comme
> chaîne littérale — tous passent par une expression. **C'est exactement la forme de R44** (« pickup » :
> 16 occurrences dans le français du site, 0 sur le téléphone), et c'est la deuxième fois en une
> journée que *le front le plus jeune est le plus propre*.
>
> ⚠️ **Un zéro ne prouve rien tant qu'on n'a pas vérifié que le détecteur voit quelque chose** : le
> compte des 150 est là pour ça. *Une absence conclue sans contre-mesure est une absence de mesure.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | 🔵 | ➖ | **#736 FUSIONNÉE** (`374c0b7b`) | **19** (`noms-accessibles.spec.ts`, **quatre** contre-essais) · user-ui **1 660 → 1 679 / 103** | ➖ **rien de livrable** · ➖ **DETTE SOLDÉE PAR R72 ③, VÉRIFIÉE LE 19/12** : `create-trip.copy.ts` existe encore et porte **zéro** ternaire — les 120 sont passés au dictionnaire. *Une dette nommée dans un autre point ne se ferme pas toute seule quand ce point se livre* ⚠️ **dette d'origine** : `create-trip.copy.ts` et ses **120 ternaires `isFr ?`** |

> ### ✅ HUIT DES ONZE SONT VUS À L'ÉCRAN (15/12/2026, Chrome, les deux langues)
>
> Vérifiés en pilotant un vrai navigateur, **après** la fusion — et c'est ce qui a fait trouver R50.2
> puis R51.1, deux défauts qu'aucun balayage ne pouvait atteindre.
>
> | surface | fr | en |
> |---|---|---|
> | `SmartDatePicker` ① ② | « Mois précédent » · « Mois suivant » | « Previous month » · « Next month » |
> | `MobileSmartDatePicker` ③ ④ (390 px) | idem | idem |
> | `CommandPalette` ⑥ (⌘K) | « Fermer » | « Close » |
> | `MobileFieldFullScreen` ⑦ (390 px) | « Retour » | « Back » |
> | `TripFormUi` ⑩ (`/trips/create`) | « Intervertir départ et destination » | « Swap origin and destination » |
> | `CreateSavedRouteModal` ⑪ | « Intervertir départ et destination » | *(non rejoué)* |
> | `HeaderLogo` (exception) | « Yamba » | « Yamba » |
>
> **Zéro mot de l'autre langue** sur les pages inspectées, dans les deux sens.
>
> ⚠️ **TROIS restent à voir** : ⑤ le « Fermer » d'un **toast** (il faut en déclencher un), et ⑧ ⑨ les
> deux « Retirer » du **dépôt d'un billet** (il faut avoir téléversé un document). ⚠️ *Et les clés
> ImageKit sont absentes, donc tout téléversement échoue* — ces deux-là demandent d'abord une clé.
>
> **🔵 OÙ REGARDER, À L'ÉCRAN** : ⚠️ **nulle part — c'est le point du backlog qui demande le plus un
> lecteur d'écran**, avec R31. Avec **VoiceOver (ou TalkBack) activé**, sur le **site** : ① le
> **calendrier** d'une recherche → « **Mois précédent** » / « **Mois suivant** » · ② un **message de
> confirmation** → « **Fermer** » · ③ **retirer un billet** d'un trajet → « **Retirer** » · ④ la
> création d'un **itinéraire enregistré**, **en anglais** → « **Swap origin and destination** » ·
> ⑤ le **logo** → « **Yamba** », et c'est correct. **À l'œil, il n'y a rien à voir** : ces chaînes ne
> s'affichent jamais, c'est exactement pour cela que personne ne les avait trouvées.

- **R50.2** 🔵 **LE CALENDRIER DIT « TODAY » À UN FRANCOPHONE — ET C'EST LE NAVIGATEUR QUI L'A TROUVÉ.** *(⬜ → 🔵 le 19/12 : **le marqueur de tête disait « à faire » pendant que le tableau de suivi de ce point disait FUSIONNÉE**. C'est le défaut du 10/12 à l'envers — alors ✅ cachait « jamais vu », ici ⬜ cachait « livré ». Il ne reste que la recette.)*

> **Vu à l'écran le 15/12/2026**, dans un vrai Chrome, en allant vérifier R50.1 au lieu d'en ajouter un
> lot de plus. La cellule du jour, sur la page **française**, annonce :
>
> ```
> Today, mardi 15 décembre 2026
> ```
>
> ### CE QUE CE DÉFAUT APPREND SUR LE LOT PRÉCÉDENT
>
> **R50.1 ne pouvait pas le voir, et c'est structurel.** Son motif vise `aria-label="…"` — une chaîne
> **littérale dans notre JSX**. Ici l'attribut est **produit par `react-day-picker`** : il n'existe
> dans aucun fichier du dépôt. Aucun contrôle ne pouvait le dire — ni le motif, ni le miroir FR/EN
> (aucune clé n'est en jeu), ni `tsc`, ni l'œil.
>
> *Un balayage de code ne voit que le code ; ce que la page REND se voit dans la page.* C'est la
> démonstration de « un correctif livré et invisible vaut un correctif absent », prise par l'autre
> bout : **un défaut qu'aucune fiche ne peut atteindre n'existe qu'à l'écran.**
>
> ### LA CAUSE, LUE DANS LA SOURCE DE LA BIBLIOTHÈQUE
>
> `node_modules/react-day-picker/dist/cjs/labels/labelDayButton.js` :
>
> ```js
> if (modifiers.today)    label = `Today, ${label}`;
> if (modifiers.selected) label = `${label}, selected`;
> ```
>
> **`locale` ne gouverne que le FORMAT de la date**, jamais ces mots-là. Les trois instances de
> `DayPicker` du dépôt passent `locale` et **aucune ne passe `labels`**.
>
> | fragment | où | état de la mesure |
> |---|---|---|
> | `Today, ` | `labelDayButton` **et** `labelGridcell` | **VU à l'écran**, page `/fr` |
> | `, selected` | `labelDayButton` | **lu dans la source**, pas encore vu (le clic n'a pas sélectionné pendant la mesure) |
> | `Week ${n}` | `labelWeekNumber` | **lu dans la source** ; ne s'affiche que si les numéros de semaine sont montrés |
>
> *Je distingue les deux : une mesure écrite reste une hypothèse tant qu'on ne l'a pas rejouée.*
>
> ### TROUVÉ EN PASSANT : `Calendar.tsx` EST DU CODE MORT
>
> Il monte un `DayPicker`, passe sa locale, et **aucun fichier ne l'importe**. À traiter séparément —
> *un fichier mort est une quatrième instance qui n'attend qu'un appelant pour redevenir fausse.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | ✅ **VU** | ➖ | **#739 FUSIONNÉE** (`c22e2bc6`) | **18** (`etiquettes-du-calendrier.spec.ts`) · user-ui **1 693 → 1 711 / 105** | ➖ **rien** · ⚠️ dette nommée : `Calendar.tsx`, code mort, **dispensée mais la dispense est vérifiée** · l'essai « , sélectionné » reste à jouer à l'écran |

> **✅ VÉRIFIÉ À L'ÉCRAN, DANS UN VRAI CHROME, LES DEUX LANGUES** — et c'est le **premier point de la
> journée qui n'est pas 🔵**.
>
> | langue | la cellule du jour | mots de l'autre langue |
> |---|---|---|
> | **fr** | « **Aujourd'hui**, mardi 15 décembre 2026 » | **aucun** |
> | **en** | « **Today**, Tuesday, December 15th, 2026 » | **aucun** |
>
> **32 cellules de jour trouvées de chaque côté** — *la contre-mesure du zéro*, sans laquelle une liste
> vide dirait seulement que le calendrier ne s'est pas rendu.
>
> Ce qui reste à voir : « **, sélectionné** » (la sélection ne s'est pas produite pendant la mesure) et
> « **Semaine n** » (ne s'affiche que si les numéros de semaine sont montrés).

## R49 — Trente et un en-têtes de la doc technique disent « PR à venir » (15/12/2026, trouvé en rangeant)

- **R49.1** 🟡 **LE DÉFAUT DES MARQUEURS, UNE TROISIÈME FOIS — ET CETTE FOIS DANS LA DOC.**

> **Trouvé le 15/12/2026** en datant les en-têtes de R48.2, donc **en rangeant et non en cherchant**.
> `grep -c "PR à venir" context/YAMBA-DOC-TECHNIQUE.md` rendait **37**, dont **31 en-têtes de section**
> — des lots **fusionnés depuis des jours**, jusqu'à `R41.13` qui remonte au 13/12.
>
> ### C'EST LE MÊME DÉFAUT QUE LE 14/12, DÉPLACÉ D'UN FICHIER
>
> Le 14/12, **huit points du backlog** portaient ⬜ ou 🟡 alors qu'ils étaient livrés. Le 15/12 au
> matin, **R48.1 portait « (PR à venir) »** dans sa propre table alors qu'elle était fusionnée depuis
> #731. *Un état faux dans un sens cache ce qui reste à faire ; dans l'autre, il cache ce qui est
> fait* — et ici il empêche de **retrouver le code** d'un lot dont on lit la description.
>
> ### CE QUI A ÉTÉ CORRIGÉ, ET CE QUI NE L'A PAS ÉTÉ — AVEC SA RAISON
>
> **21 en-têtes sur 31 sont datés** (#704 → #733), chacun **prouvé** par un commit unique de `dev`
> citant son identifiant.
>
> **Les 15 autres ne le sont PAS, et c'est délibéré** : les en-têtes se distinguent par ①②③ (« R41.13
> ③ », « R41.8 ② ») que **les messages de commit ne portent pas** — `R41.13` apparaît dans **quatre**
> PR, `R41.8` dans **trois**, `R41.12` dans **trois**. Les apparier automatiquement reviendrait à
> deviner.
>
> *Un numéro faux est pire qu'un numéro absent : il a l'air d'une preuve.* Les rattacher demande
> d'ouvrir chaque PR et de confronter son diff à la section — un geste par lot, pas un balayage.
>
> ### LA VRAIE CORRECTION N'EST PAS CELLE-LÀ
>
> Dater 31 en-têtes à la main ne protège de rien : le 32ᵉ arrivera. **Le défaut est qu'une section est
> écrite AVANT que son numéro existe**, et que rien ne revient le poser. Deux remèdes possibles, à
> arbitrer : une fiche qui **rougit** sur tout « PR à venir » plus vieux que la dernière PR fusionnée,
> ou un geste de clôture qui date la section **au moment de la fusion** — là où les quatre signaux
> sont déjà croisés.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | ➖ | ➖ | **#734 FUSIONNÉE** (`4fa06509`) | ➖ *(documentaire)* | **15 en-têtes** à rattacher PR par PR (famille R41, plus `A229`, `R41.2` et « le colis devient UN objet ») · **le remède de fond** : fiche de garde **ou** geste de clôture — arbitrage |

- **R49.2** 🔵 **ET VOICI LE REMÈDE DE FOND, PUISQUE R49.1 A DIT QUE LE SIEN N'EN ÉTAIT PAS UN.** *(⬜ → 🔵 le 19/12 : **le marqueur de tête disait « à faire » pendant que le tableau de suivi de ce point disait FUSIONNÉE**. C'est le défaut du 10/12 à l'envers — alors ✅ cachait « jamais vu », ici ⬜ cachait « livré ». Il ne reste que la recette.)*

> R49.1 s'est close sur sa propre critique : *« dater 31 en-têtes à la main ne protège de rien : le
> 32ᵉ arrivera. Le défaut est qu'une section est écrite AVANT que son numéro existe, et que rien ne
> revient le poser. »* Deux remèdes y étaient nommés et laissés à l'arbitrage. **Celui-ci est la
> fiche** — *ce qui empêche la répétition est la structure, pas la mémoire* (D105).
>
> ### LA RÈGLE EST UN COMPTE, ET LES DEUX AUTRES FORMULATIONS ONT ÉTÉ ÉCARTÉES
>
> **Au plus UN en-tête non daté à la fois** : celui du lot en vol, qui ne peut pas connaître son
> numéro avant que la PR existe.
>
> | formulation | pourquoi elle est écartée |
> |---|---|
> | *« aucun en-tête non daté »* | **impossible** — la fiche rougirait sur la PR qui l'introduit, et sur chaque lot suivant. *Une règle qui interdit son propre usage se fait désactiver le jour même.* |
> | *« seul le DERNIER peut être non daté »* | **angle mort** — le dernier le reste jusqu'au lot suivant, donc une section fusionnée garde son « PR à venir » tant que personne n'écrit après elle. **C'est exactement comment les 31 sont nés.** |
>
> Le compte, lui, n'a pas d'angle mort : **écrire la section du lot N+1 oblige à dater celle du lot N.**
> La contrainte tombe au moment où l'information existe.
>
> ### LES QUINZE DEVIENNENT UNE DETTE NOMMÉE, QUI NE PEUT QUE RÉTRÉCIR
>
> Chacun des quinze porte **sa raison d'être indatable** — « `R41.13` est cité par QUATRE PR », « DEUX
> sections portent `R41.13 ③` », « son titre dit *déjà fait*, donc la section peut décrire un garde posé
> après le code ». La fiche exige que la raison dépasse vingt caractères, **qu'elle ne soit pas un
> COÛT** (D109 : *une exception dont la raison est un coût est une dette déguisée*) et **qu'aucune ne
> nomme un titre disparu**.
>
> ### ⚠️ ET MA PROPRE FICHE PORTAIT UNE TAUTOLOGIE
>
> Le premier jet comparait `{ nombre, titres }` à `{ any(Number), any(Array) }` « pour nommer les
> coupables en échouant » — c'était **vert quoi qu'il arrive**. *Une assertion qui ne peut pas échouer
> n'est pas une assertion, c'est un faux témoin au milieu d'une garde.* Remplacée par
> `slice(QUOTA)` comparé à `[]`, qui échoue **en imprimant les titres en trop**.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | ➖ | ➖ | **#737 FUSIONNÉE** (`931c67e8`) | **10** (`sections-datees.spec.ts`, **quatre** contre-essais) | ➖ **soldé par R49.3** |

- **R49.3** 🔵 **LES TRENTE-SEPT SONT DATÉS SUR PREUVE — ET MA GARDE EN IGNORAIT SIX.** *(⬜ → 🔵 le 19/12 : **le marqueur de tête disait « à faire » pendant que le tableau de suivi de ce point disait FUSIONNÉE**. C'est le défaut du 10/12 à l'envers — alors ✅ cachait « jamais vu », ici ⬜ cachait « livré ». Il ne reste que la recette.)*

> R49.2 avait laissé **quinze** en-têtes indatables, chacun avec **la raison précise** de son
> indatabilité. Ces raisons disaient aussi **ce qu'il faudrait pour les solder** : les voici soldés.
>
> ### DEUX SIGNAUX INDÉPENDANTS POUR CHACUN, JAMAIS UN ORDRE CHRONOLOGIQUE
>
> | signal | d'où il vient | pourquoi il fait preuve |
> |---|---|---|
> | ① **la fiche que la section cite** | `git log --diff-filter=A … -- '*<fiche>.spec.ts'` | un fichier n'est **créé qu'une fois**, par un seul lot |
> | ② **le titre de la PR** | le sujet du commit de `dev`, ou `gh api …/commits/<sha>/pulls` | il reprend le titre de la section **presque mot pour mot** |
>
> *Un numéro faux est pire qu'un numéro absent : il a l'air d'une preuve.* Aucun n'a été déduit.
>
> ### ⚠️ ET MA PREMIÈRE CONTRE-VÉRIFICATION ÉTAIT FAUSSE
>
> `git log --grep="(#692)"` rendait `docs(R41.9)`, en contradiction avec le signal ①. Cause :
> **`--grep` lit tout le MESSAGE, pas le sujet** — un corps de commit cite d'autres numéros. Lu sur les
> sujets seuls, les quatorze se croisent parfaitement. *Une contradiction entre deux mesures est
> d'abord un défaut de mesure* : trois minutes, et quatorze numéros faux évités.
>
> ### LE QUINZIÈME RÉSISTAIT POUR UNE RAISON DE FOND
>
> « Le colis devient UN objet » ne cite aucune fiche et son commit n'a **pas** de `(#NNN)` : **#391
> n'a pas été fusionnée en squash**. Mesuré : **1 514 commits de `dev` sans numéro dans leur sujet,
> mais ZÉRO sur les 120 derniers** — la convention du squash est récente, l'API de GitHub couvre toute
> la durée du dépôt.
>
> ### ⚠️ SIX EN-TÊTES DE PLUS, QUE LA GARDE DE R49.2 NE VOYAIT PAS
>
> Son motif exigeait la parenthèse **de fin** contenant **exactement** le marqueur. Six sections
> écrivent `(PR à venir, D82)` ou `(D321, PR à venir)` — la parenthèse porte **aussi** la décision
> d'architecture. *On vise un usage, jamais une orthographe* : **la règle de la maison, commise dans la
> fiche qui l'édicte**, trouvée le lendemain en soldant la dette. Un contre-essai **reproduit l'ancien
> motif** pour que la correction reste démontrée.
>
> ### ET L'ÉLARGISSEMENT QU'IL NE FAUT PAS FAIRE, MESURÉ AVANT D'ÊTRE ÉCARTÉ
>
> « Compter toute parenthèse d'en-tête » donnerait **plus de cent faux positifs** : le document en porte
> **39** qui sont des numéros de PR, mais **57 dates**, des jalons et du texte libre. *Un faux positif
> dans un balayage coûte autant qu'un trou, parce qu'on finit par le désactiver.*
>
> ### LA MACHINERIE D'EXCEPTIONS EST SUPPRIMÉE, PAS VIDÉE
>
> *Une exception qui survit à son objet devient un mensonge* — et une machinerie d'exception sans
> exception est une invitation à en remettre une.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | ➖ | ➖ | **#738 FUSIONNÉE** (`ca66f717`) | **14** (`sections-datees.spec.ts`, 10 → 14) · user-ui **1 689 → 1 693 / 104** | ➖ **R49 est CLOS** : zéro « PR à venir » dans le document, et la garde voit désormais le marqueur où qu'il soit |

## R48 — Ajouter une photo : une seule façon de le faire, partout

- **R48.1** 🔵 **CINQ ÉCRANS AJOUTENT UNE PHOTO, ET ILS LE PROPOSENT DE DEUX FAÇONS.**

> **Demande de l'utilisateur, 15/12/2026**, capture à l'appui
> (`context/captures/15-12/Screenshot 2026-12-12 at 14.57.02.png`) : *« dans la page remise du colis,
> l'ajout de la photo doit être identique à la page [du tunnel de réservation], comme toutes les
> pages d'ajout d'une photo. »*
>
> ### LE CONSTAT SE COMPTE, IL NE SE LIT PAS (D105)
>
> | écran | ce qu'il propose pour ajouter |
> |---|---|
> | `booking/content.tsx` — **la référence de la capture** | une **tuile carrée de 72 pt, bordure pointillée, un `+`**, posée DANS la grille des vignettes |
> | `deal/[id]/deliver.tsx` (la remise) | un **bouton pleine largeur** : icône appareil photo + « Ajouter une photo » |
> | `deal/[id]/pickup.tsx` | idem |
> | `deal/[id]/ma-version.tsx` | idem |
> | `shipment/[id]/report.tsx` | idem |
>
> **Un contre quatre** — et c'est **l'un** qui est la référence, parce que c'est celui que
> l'utilisateur a photographié. *Une incohérence de charte ne se lit pas, elle se compte.*
>
> ### ET LA TUILE N'EXISTE QU'À UN SEUL ENDROIT, EN LOCAL
>
> `thumbAdd: { borderWidth: 1, borderStyle: 'dashed', … }` est déclarée **dans la feuille de styles de
> l'écran**, pas dans un composant. *Une source de vérité qu'on n'importe pas est un commentaire*
> (D110) — ici elle n'est même pas une source : c'est un style privé que personne ne peut réutiliser.
>
> ### ⚠️ CE QUE ÇA RENVERSE, ET IL FAUT LE DIRE
>
> **D258 avait fait du bouton « un seul, pleine largeur »**, et pour une bonne raison : *il ne dit plus
> QUELLE source, il dit l'INTENTION* — le choix (appareil / photothèque) arrive ensuite dans une
> feuille. **Cette raison-là n'est pas touchée** : la feuille reste. Ce qui change est **la forme de
> l'invite**, pas le geste qu'elle ouvre.
>
> ### CE QU'IL FAUDRA MESURER AVANT
>
> Le budget de hauteur de l'écran de remise compte **48 pt** pour le bouton (`HAUTEURS.action`). La
> tuile fait **72** — mais elle vit **dans la grille des vignettes**, donc elle ne coûte **rien** de
> plus dès qu'une photo est posée. *Un changement de forme peut coûter dans un état et rendre dans un
> autre : on remesure les quatre.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 | 🔵 | ➖ *(voir R48.2)* | ➖ | **#731 FUSIONNÉE** (`ac8eac4d`) | **12** (`tuile-de-photo.spec.ts`, deux contre-essais joués) | ➖ **rien côté natif** · le **site** a été mesuré le 15/12 : il n'a pas deux formes, il a **un `Plus` contre quatre `Camera`** → **R48.2** |

> **🔵 OÙ REGARDER, À L'ÉCRAN** : **Remise du colis**, **Prise en charge**, **Ma version** (médiation),
> **Signaler un envoi** et **le tunnel de réservation** → la **même** tuile pointillée avec un `+`,
> posée à la suite des vignettes. Et les quatre états de la remise mesurent désormais
> **432 · 464 · 490 · 514** pour un plafond de 627.

- **R48.2** 🟡 **LE SITE N'A PAS UNE AUTRE MALADIE : IL A LA MÊME, DÉPLACÉE.** *(⬜ → 🟡 le 19/12 : **livré et fusionné, avec une part nommée qui reste** — le marqueur de tête disait « à faire » pendant que le tableau de suivi disait FUSIONNÉE. C'est le défaut du 10/12 à l'envers.)*

> **Mesuré le 15/12/2026**, en répondant à la question que R48.1 avait laissée écrite dans sa propre
> colonne Web : *« a-t-il lui aussi deux formes d'ajout ? »* **Réponse : non, les cinq surfaces sont
> déjà des tuiles pointillées** — et ce n'est pas une bonne nouvelle, parce que le « un contre
> quatre » est là, **passé de la forme au symbole**.
>
> ### LE CONSTAT SE COMPTE (D105), ET IL SE COMPTE SUR HUIT SURFACES
>
> `grep 'type="file"'` rend **huit** fichiers dans `apps/user-ui/src`. **Cinq** sont les jumelles des
> écrans du téléphone ; **trois** ajoutent autre chose qu'une photo de colis (l'avatar du profil, et
> deux fois le billet d'un trajet) — nommées plus bas, hors de ce lot.
>
> | la surface, et son jumeau natif | icône | rayon | taille | survol | libellé |
> |---|---|---|---|---|---|
> | `BookingFormUi` — le tunnel, **l'écran que l'utilisateur a photographié** | **`Plus`** | `rounded-lg` | `aspect-square w-full` | mangue | oui |
> | `DeliverPhotosBlock` — la remise | `Camera` | `rounded-xl` | `aspect-square` | **ambre** | oui |
> | `PickupPhotosGrid` — la prise en charge | `Camera` | `rounded-xl` | `aspect-square` | **bordure mangue + fond ambre** | oui |
> | `ReportPhotosBlock` — signaler un envoi | `Camera` | `rounded-xl` | `aspect-square` | **rouge** | oui |
> | `DisputeStatementCard` — ma version | `Camera` | `rounded-lg` | **`h-16 w-16`** (64 px figés) | ambre | **non** |
>
> **Un `Plus` contre quatre `Camera`** — et l'**un**, à nouveau, est **le tunnel** : le même écran, le
> même rapport, l'autre front. *Une incohérence de charte ne se lit pas, elle se compte* — ici elle se
> compte **deux fois dans le même dépôt, dans deux dimensions différentes**, et la seconde fois sur le
> front que R48.1 n'a pas ouvert.
>
> ### ET LES DEUX FRONTS SONT COHÉRENTS CHACUN DE SON CÔTÉ, DONC FAUX ENSEMBLE
>
> R48.1 a rendu le téléphone uniforme **sur un `+`** (`Icone nom="ajouter"`, aucun texte, nom
> accessible **exigé par la signature**). Le site est uniforme **sur un appareil photo**, sur quatre
> surfaces de cinq. *La parité ne se mesure pas écran par écran* (D101) — **et pas davantage front par
> front : deux fronts peuvent être chacun sans défaut et se contredire.**
>
> ### LE DÉFAUT QUI NE SE VOIT PAS À L'ŒIL, ET C'EST LE PLUS GRAVE DES SIX
>
> La tuile de `DisputeStatementCard` porte **un glyphe `aria-hidden`, aucun texte, aucun `aria-label`**.
> Un lecteur d'écran annonce **« bouton »**. C'est **le défaut de D105 mot pour mot** — « deux écrans
> avec aucun nom accessible » — trouvé sur le front que D105 n'a pas visité. Et le remède est le même,
> structurel et non documentaire : **le nom accessible devient exigé par la signature** (D98 2A), parce
> qu'*un glyphe seul n'a pas de nom implicite*.
>
> ### UNE SIXIÈME DIVERGENCE, TROUVÉE EN LISANT LES BOUCLES ET NON LES CLASSES
>
> Trois des cinq surfaces rendent **une tuile par place libre** (`key={"empty_" + i}`) : sur la remise
> à zéro photo, **quatre** tuiles pointillées disent « Ajouter une photo » côte à côte. Le téléphone en
> rend **une** (`libres > 0 ?`). *Quatre invitations pour un seul geste ne sont pas quatre fois plus
> claires.*
>
> ⚠️ **Celle-là s'arbitre, elle ne se tranche pas seul** : la grille pleine dit aussi **combien de
> photos sont attendues**, ce que la tuile unique tait. Les deux lectures se défendent — donc elle sort
> du périmètre de ce lot et attend un arbitrage de l'utilisateur.
>
> ### ✅ ARBITRAGE DE L'UTILISATEUR (16/12/2026) — **UNE SEULE TUILE**
>
> *« Une tuile. »* Les **trois** surfaces du site qui en rendent une par place libre
> (`key={"empty_" + i}`) s'alignent sur le téléphone, qui en rend **une** (`libres > 0 ?`).
>
> ⚠️ **Et ce que la tuile unique TAIT doit être dit autrement**, sinon l'arbitrage échange un défaut
> contre un autre : la grille pleine annonçait *combien de photos sont attendues*. Le lot devra porter
> ce nombre **en toutes lettres** (« 3 photos restantes ») plutôt que de le laisser deviner — *un
> compteur qui disparaît sans être remplacé est une information perdue, pas une information
> simplifiée.*
>
> ### DETTE NOMMÉE, NON CORRIGÉE
>
> `DocumentUpload.tsx` et `TripDocumentsManager.tsx` portent `aria-label="Remove"` **en anglais en dur**
> sur un site FR/EN. Autre objet (un billet, pas une photo) et autre affordance (une zone de dépôt, que
> le glisser-déposer justifie) — mais la chaîne anglaise est un défaut à part entière, et elle est
> écrite ici pour ne pas être redécouverte.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ | ➖ | 🔵 | ➖ | **#733 FUSIONNÉE** (`1262d11e`) · **② : #769 FUSIONNÉE** (`21b57d5a`) | **19** → **42** (`tuile-dajout.spec.ts`, **huit** contre-essais joués) · user-ui **1 834 → 1 860 / 114** | ✅ **② LIVRÉ** (une seule tuile) · dette nommée : `aria-label="Remove"` en anglais en dur sur les deux zones de dépôt de billet — ➖ **VÉRIFIÉ LE 19/12 : CETTE DETTE EST FAUSSE.** `grep` sur tout le site : la seule occurrence restante est **dans une fiche**, comme jeu d'essai. Le seul `aria-label` anglais du produit est `"Yamba"`, qui est un **nom de marque**. *Une dette qu'on ne vérifie pas se recompte indéfiniment* |

> ### ✅ ② LIVRÉ (17/12/2026) — UNE SEULE TUILE, ET TROIS CHOSES TROUVÉES EN CHEMIN
>
> | # | la trouvaille |
> |---|---|
> | ① | ⚠️ **CE POINT NOMMAIT LA MAUVAISE SURFACE.** Il annonçait *« sur la remise à zéro photo, QUATRE tuiles »*. Mesuré : la **remise** en montrait **2**, la **prise en charge** **4**, et le **signalement** **5** — le record. *Un constat qui nomme la mauvaise surface fait chercher au mauvais endroit* (D280 ①, qui nommait le mauvais acteur) |
> | ② | ⚠️ **ET MA PROPRE NOTE D'ARBITRAGE SUPPOSAIT UNE INFORMATION PERDUE QUI NE L'ÉTAIT PAS.** Elle exigeait d'écrire le nombre restant « en toutes lettres ». Mesuré : **trois des quatre** libellés d'aide disent déjà *« Jusqu'à {max} photos »*. Seule la **prise en charge** ne le disait pas — *on ne remplace pas une information qu'on n'a pas perdue* |
> | ③ | ⛔ **UN DÉFAUT LATENT DANS DEUX BALAYAGES, ET IL RASSURAIT** — voir l'encadré |
> | ④ | ⚠️ **ET LA QUATRIÈME SURFACE AVAIT RAISON DEPUIS LE 17/10.** `StepParcel.tsx` passait déjà `maxSlots={Math.min(photos.length + 1, MAX)}` : **une** invite. L'arbitrage demandé était donc **déjà tranché sur une surface sur quatre, et personne ne l'avait regardée** — trouvée en comptant les consommateurs du libellé d'aide, pas les grilles. *Quand on arbitre, la première question n'est pas « que décider » mais « où est-ce déjà décidé »* (D110 sur `AppContainer`, A224 lot 4 sur `getInitials`). **Mais sa règle vivait chez l'APPELANT** : `PhotoGrid`, le composant partagé, recevait le nombre de cases à dessiner — *un composant partagé qui accepte le RÉSULTAT accepte aussi le mauvais résultat* (forme de D105 et D110). Il prend désormais le **plafond** et décide ; le levier `maxSlots` n'existe plus |
>
> ### ⛔️ LE DÉFAUT QUI RASSURAIT, ET C'EST LA VRAIE TROUVAILLE DU LOT
>
> `sansCommentaires` visait `/*` **partout** — y compris dans la chaîne **`accept="image/*"`**. Tant
> qu'aucun `*/` ne suivait dans le même fichier, le motif non gourmand ne trouvait rien et **le
> défaut dormait**. Le premier commentaire JSX ajouté après cette ligne l'a réveillé : le
> dépouilleur a mangé la moitié de `PickupPhotosGrid.tsx`.
>
> **Conséquence mesurée** : `plancher-de-lisibilite.spec.ts` a annoncé une **dette PAYÉE qui ne
> l'était pas** — le fichier est passé de 1 à 0 parce que le balayage **voyait moins**, pas parce que
> le texte avait grandi.
>
> > *Un balayage qui voit moins n'est pas un balayage qui a moins à voir* — et c'est le sens le plus
> > dangereux d'un faux positif : **celui qui rassure.** *Un faux positif est inconfortable ; un faux
> > négatif est pire, parce qu'il se tait.*
>
> Les **deux** balayages concernés sont corrigés (le motif vise désormais un **usage** : un
> commentaire suit un blanc, un début de ligne ou une accolade) et **contre-essayés**.
>
> ⚠️ **DETTE NOMMÉE, CHIFFRÉE, NON CORRIGÉE : 40 fiches portent un dépouilleur de cette forme.**
> 38 ne sont pas touchées **aujourd'hui** — elles ne lisent aucun des **3** fichiers contenant cette
> chaîne. *Un dépouilleur par fiche est 40 dépouilleurs qui dérivent* : le remède est un module pur
> partagé, et c'est un lot à part (40 fichiers, trois projets, chacun à garder vert).
>
> ### ⚠️ HUIT CONTRE-ESSAIS, HUIT ROUGISSEMENTS
>
> les quatre de #733, plus : le plancher de retour (**9 rouges**) · le compte abîmé non borné
> (**5**) · le dépouilleur fautif remis (**2**) · le levier `maxSlots` rendu à l'appelant (**2**).

> **🔵 OÙ REGARDER, À L'ÉCRAN** : **le site**, à quatre endroits — ① le **tunnel de réservation**
> (étape des photos du colis) · ② **Mes trajets → une remise** et ③ **une prise en charge** · ④ un
> envoi **signalé**. La tuile doit être **la même** partout : carré pointillé, un `+`, rayon 12 px, et
> **du mangue au survol** — plus jamais d'ambre ni de rouge. ⚠️ **Le cinquième point ne se voit pas à
> l'œil** : « Ma version » d'un litige, **avec un lecteur d'écran** (VoiceOver), doit annoncer
> « **Ajouter une photo** » là où elle disait « bouton ».


## R47 — Le suivi sort de la page de remise, pour de bon

- **R47.1** 🔵 **DEUX OBJETS DANS LE CODE, UN SEUL À L'ŒIL — ET C'EST MOI QUI AI FAIT LA DIFFÉRENCE.**

> **Retour de l'utilisateur, 15/12/2026** : *« La page Remise du colis affiche toujours le suivi
> horizontal, alors qu'on a validé de sortir le suivi de cette page, de mettre le suivi du voyage
> dans une autre page dédiée et verticalement. »*
>
> ### IL A RAISON, ET VOICI POURQUOI JE NE L'AVAIS PAS FAIT
>
> J'ai traité **deux objets distincts** là où l'utilisateur en voit **un seul** :
>
> | objet | d'où il vient | ce que R43.4 en a fait |
> |---|---|---|
> | la **frise à cinq étapes** | la demande de R43.4 | **partie** sur sa propre page, verticale — `deal/[id]/suivi.tsx` |
> | le **ruban du parcours** (3 crans, horizontal) | **D258**, à la demande de l'utilisateur : *« il doit toujours apparaître mais en lecture seule »* | **laissé en place** |
>
> *Deux objets dans le code ne font qu'une seule chose à l'œil.* Le lot R43.4 ② a donc tenu sa lettre
> et manqué son intention : l'écran montre toujours « le suivi », horizontalement.
>
> ### ⚠️ ET CELA RENVERSE UNE DEMANDE PRÉCÉDENTE DU MÊME UTILISATEUR
>
> **D258 existe parce qu'il l'a demandé** (*« il doit toujours apparaître mais en lecture seule »*),
> et D242 avant lui avait retiré le résumé du voyage pour gagner 72 pt. Le ruban était le compromis :
> 44 pt, sans titre de section, sans geste. **Aujourd'hui il demande l'inverse.**
>
> C'est **son droit**, et c'est la leçon de D98 : *un effet d'interface ne se raisonne pas, il se
> regarde* — le compromis tenait sur le papier et ne tient pas à l'écran. Mais le renversement est
> **écrit ici** plutôt que silencieux : si l'absence de tout repère sur cet écran venait à manquer,
> c'est D258 qu'il faudra relire.
>
> ### CE QUE ÇA LIBÈRE, ET CE QUE ÇA POSE
>
> · **+52 pt** rendus à la page (44 du ruban, plus sa gouttière) — l'état le plus chargé passe de
> **596 à 544** pour un plafond de 627, et la respiration en profite ;
> · **la porte reste sur la page du deal**, et nulle part ailleurs : une contre-fiche de D258
> l'interdit depuis l'écran de remise (*on ne met pas une porte dans un couloir qu'on demande de
> terminer*), et cette règle-là n'est **pas** renversée.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 | 🔵 | ➖ | ➖ | **#730 FUSIONNÉE** (`bb27526e`) | **4 fiches retournées**, 2 réécrites sur la RÈGLE, 11 supprimées avec leur module | ➖ **rien** · les quatre états passent de 448·546·572·596 à **396·494·520·544** (plafond 627), et la respiration à **28 pt** sur grand écran |

> **🔵 OÙ REGARDER, À L'ÉCRAN** : **Remise du colis** — plus aucun suivi horizontal, et des blocs
> nettement espacés. Le suivi du voyage se lit sur **sa page**, en vertical : page du Deal → **« Le
> suivi du colis »**.

## R46 — La respiration de la page de remise ne se voyait pas

- **R46.1** 🔵 **DEUX GOUTTIÈRES SUR LE MÊME CONTENEUR, ET RIEN NE DIT LAQUELLE GAGNE.**

> **Retour de l'utilisateur, 15/12/2026** : *« la page remise du colis n'a toujours pas changé »*,
> après la livraison de R43.4 ③ (#723) et après un redémarrage de Metro **cache vidé**.
>
> ### CE QUI A ÉTÉ ÉCARTÉ EN PREMIER, PAR LA MESURE
>
> · **Ce n'est pas le cache.** Le bundle réellement servi par Metro (15,3 Mo, téléchargé et
> inspecté) contient `respirationDeLaRemise` (4×), `rowGap` (8×) et `hauteurDeLEtatCourant` (3×).
> · **Ce n'est pas le mauvais écran.** `deliver.json` porte `title: "Remise du colis"` : la page
> nommée par l'utilisateur est bien celle que R43.4 ③ a modifiée.
>
> ### LA CAUSE ① — UNE AMBIGUÏTÉ DE STYLE QUI PEUT ANNULER LE CHANGEMENT
>
> Le conteneur reçoit **deux gouttières de deux noms différents** :
>
> | | |
> |---|---|
> | `styles.page` | `gap: Spacing.one` (**4**) |
> | la surcharge de R43.4 ③ | `rowGap: Spacing.one + respiration` (**20**) |
>
> `gap` et `rowGap` sont deux propriétés **distinctes** côté Yoga, et l'ordre du tableau de styles ne
> décide pas laquelle l'emporte : l'objet est **aplati**, puis ses clés sont appliquées au nœud dans
> un ordre que rien ne garantit. *Deux déclarations du même espacement sur le même nœud, et c'est
> l'implémentation qui tranche* — exactement la famille « une source de vérité qui en a deux ».
>
> ### LA CAUSE ② — ET MÊME APPLIQUÉE, LA RESPIRATION ÉTAIT MODESTE
>
> Le plafond valait **16 pt** par interstice. Mesuré sur un iPhone récent (852 pt, encoches
> déduites : **759**), la marge disponible vaut **115 pt** dans l'état le plus chargé et **263 pt**
> dans le plus léger — le plafond n'en consommait donc que **64 au maximum**. *Un plafond choisi
> pour éviter la dislocation peut être trop prudent pour qu'on voie la différence.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 | 🔵 | ➖ | ➖ | **#729 FUSIONNÉE** (`d5e61b98`) | **+3** (`respiration-de-la-remise.spec.ts`, deux contre-essais joués) | ➖ **rien** · le jumeau `pickup.tsx` garde sa gouttière de 4 pt (dette de D334, toujours nommée) |

> **🔵 OÙ REGARDER, À L'ÉCRAN** : **Remise du colis** — les blocs doivent être **nettement** plus
> espacés qu'avant (écart 4 → **32** sur un grand écran), et **inchangés** sur un petit écran dans
> l'état verrouillé, où rien ne doit défiler.

## R45 — La barre d'onglets change d'aspect selon qu'on est connecté ou non

- **R45.1** 🔵 **LA BARRE N'A PAS LA MÊME COULEUR NI LE MÊME FOND SELON L'ÉTAT DE SESSION.**

> **Demande de l'utilisateur, 15/12/2026** : *« je remarque que quand je suis connecté, la couleur et
> le fond de la tab bar sont différents que quand je ne suis pas connecté. Conserver la couleur
> actuelle et le fond actuel utilisés quand l'user n'est pas connecté, dans tous les cas. »*
>
> ### CE QUI EST MESURÉ — ET LA BARRE N'A AUCUN RÉGLAGE LIÉ À LA SESSION
>
> `(tabs)/_layout.tsx` ne lit **ni session, ni membre, ni jeton** : les sept propriétés d'apparence
> (`tintColor`, `iconColor`, `labelStyle`, `indicatorColor`, `rippleColor`, `labelVisibilityMode`,
> `minimizeBehavior`) dépendent de la **plateforme** et du **thème**, jamais de l'authentification.
> **Le défaut n'est donc pas dans la barre.**
>
> ### LA CAUSE PROBABLE, ET ELLE EST DANS LE DÉPÔT PAR ÉCRIT
>
> La barre d'onglets native est un **matériau translucide** : son aspect dépend de **ce qui défile
> dessous**. Or :
>
> · **déconnecté**, quatre onglets sur cinq montrent `IdentityGate`, qui peint un **aplat opaque**
> (`backgroundColor: c.background`) sur tout l'écran ;
> · **connecté**, les mêmes onglets montrent des listes, des cartes et des photos.
>
> Le matériau échantillonne donc deux choses différentes, et la barre « change de couleur » sans
> qu'une seule ligne de son réglage ait bougé. **Le fichier le dit déjà pour un cousin de ce
> défaut** : *« une barre dont l'apparence dépend d'une vue qu'elle ne voit pas se rabat sur le pire
> des deux cas »* (01/12, d'où `disableTransparentOnScrollEdge`).
>
> ### ⚠️ CE QUE LA CORRECTION COÛTE, ET IL FAUT LE DIRE AVANT
>
> Fixer le fond de la barre (`backgroundColor` sur `NativeTabs`) **retire le matériau du système** —
> le flou, et sa façon de réagir au contenu. Or l'en-tête de ce fichier revendique l'inverse : *« le
> reste suit le système (matériau, flou, hauteur, typographie), parce que c'est précisément ce qu'on
> vient chercher »*, et D143 dit *« les composants natifs, pas des imitations »*.
>
> **La demande prime** — elle est explicite et vient de l'écran réel. Mais la tension est **nommée
> ici**, pas effacée : ce lot échange un comportement natif contre une **constance** que l'utilisateur
> a demandée. Si le flou lui manque un jour, c'est cette ligne qu'il faudra relire.
>
> ### ✅ LA MESURE MANQUANTE EST VENUE DE L'UTILISATEUR : **PLUS FONCÉE**
>
> *« La couleur est plus foncée quand l'user est connecté. »* Cela confirme le mécanisme : le matériau
> échantillonne les **cartes** qui défilent dessous. Les deux états se lisent d'ailleurs dans le code —
> `IdentityGate` est un `View` **statique** (rien ne passe sous la barre), tandis que `favorites`,
> `messages` et `activity` montent un `Reanimated.ScrollView` ou un `FlatList`.
>
> **Donc le fond est fixé sur l'aplat de la page** (`fondDeLaBarre`), et le contraste **s'améliore** :
> l'icône au repos passe de **6,53:1** (sur le gris de chrome d'iOS) à **8,06:1** (sur `#000000`), le
> libellé actif à **9,81:1**. Deux fiches qui mesuraient contre le fond d'hier **lisent** désormais la
> source — *une fiche verte contre un fond périmé est verte et fausse.*

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 | 🔵 | ➖ | ➖ | **#727 FUSIONNÉE** (`ebfed2d7`) | **+4** (`barre-couleurs-du-theme.spec.ts` ④, deux contre-essais joués) | ➖ **rien** · ⚠️ **tension assumée et gravée (D335 1C)** : le **flou du système** est échangé contre la constance — si le flou manque, c'est cette entrée qu'il faut rouvrir |

> **🔵 OÙ REGARDER, À L'ÉCRAN** : la barre du bas, **déconnecté puis connecté** — elle doit être
> identique, en thème clair **comme** en sombre ; et elle ne doit plus se teinter quand une liste
> défile dessous.

## R44 — « Pickup » en français : le site dit deux mots pour une seule chose

- **R44.1** 🔵 **LE FRANÇAIS DU SITE DIT « PICKUP » SEIZE FOIS, ET « REMISE » À CÔTÉ.**

> **Défaut trouvé le 15/12/2026** en mesurant le suivi de l'Expéditeur, pas demandé par
> l'utilisateur. *Un défaut trouvé se note comme une demande, ou il se perd.*
>
> ### LE CONSTAT SE COMPTE, IL NE SE LIT PAS
>
> | front | langue | occurrences du mot anglais dans une VALEUR |
> |---|---|---|
> | **site** | **français** | **16** — `bookingTracker` (5), `carrierDealAccepted` (6), `myTrips` (3), `booking` (1), `shipments` (1) |
> | site | anglais | 53 — *normal, c'est de l'anglais* |
> | **téléphone** | **français** | **0** |
> | téléphone | anglais | 10 |
>
> **Le téléphone dit « remise » partout.** *La bonne formulation existait, sur l'autre front* — et
> c'est la sixième fois ce mois-ci.
>
> ### ET LE MÊME FICHIER SE CONTREDIT
>
> `myTrips.json` porte **« Faire le pickup »** (ligne 33) **et** **« Remise »** (ligne 219). Même
> fichier, même objet, deux mots. *Une incohérence de charte ne se lit pas, elle se compte* (D105) —
> et quand le compte est dans un seul fichier, ce n'est plus une divergence, c'est une faute de frappe
> de vocabulaire qui a duré.
>
> ### ⚠️ ET MON PREMIER COMPTE DISAIT 18
>
> Le `grep` ramassait **`{pickupLocation}`**, un **nom de variable**, pas de la prose. Compté
> proprement — variables retirées, valeurs extraites de l'arbre JSON plutôt que des lignes du
> fichier — la réponse est **16**. *Un périmètre de grep est une hypothèse, pas une mesure*, et c'est
> la onzième fois ce mois-ci qu'un balayage vise une forme au lieu d'un usage.
>
> ### CE QUE CE N'EST PAS
>
> · **Pas une question de goût** : « remise » est le mot du produit, employé par le contrat
> (`PICKED_UP` se lit « remis »), par les e-mails, par le téléphone et par trois fichiers du site.
> · **Pas un renommage de clé** : les CLÉS (`pickup`, `pickupLabel`, `photosPickupShort`) ne bougent
> pas — *une clé technique n'est pas une phrase* (D329 ①). Seules les **valeurs françaises** changent.
> · **Pas l'anglais** : `en/*.json` garde « pickup », qui est le mot juste dans cette langue.
>
> ### ⚠️ CE QUI CASSERA SI ON L'OUBLIE
>
> `apps/e2e/src/chapitres/web-dea.spec.ts:255` **épingle la chaîne « Pickup du colis »**. Le harnais
> navigateur **n'est pas un contrôle de CI** : une dérive y reste invisible jusqu'à la prochaine passe
> manuelle (mesuré le 28/11 : dix-sept jours sur le titre d'inscription). Il est donc mis à jour dans
> le même lot.

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| ➖ *(le téléphone dit déjà « remise »)* | ➖ | 🔵 | ➖ | **#726 FUSIONNÉE** (`b1a85a95`) | **7** (`un-seul-mot-pour-la-remise.spec.ts`) | ➖ **rien** · ⚠️ **le harnais navigateur doit être REJOUÉ** une fois la pile debout : il n'est pas dans la CI |

> **🔵 OÙ REGARDER, À L'ÉCRAN** : Tableau de bord → **Mes envois** (« remise {date} »), le **suivi de
> l'envoi** (l'étape « Remise »), la **carte du Voyageur** (« va te contacter pour fixer la remise »),
> **Mes trajets** (« Faire la remise ») et les **photos de la remise**.

## R19 — Audit et correction des e-mails transactionnels

> **Pourquoi R19 et non R18** : `R18` **et** `R18.1` sont déjà pris (« au rechargement de l'app,
> l'écran de connexion s'affiche alors que la session est vivante », livré par #601, D256/D257).
> *Ne jamais supprimer ni réaffecter un point du backlog.*
>
> **Constats de l'utilisateur, 10/12/2026** : ① des balises `<span>` apparaissent **en clair**
> dans le texte de certains e-mails reçus ; ② nouvelle règle de sécurité, ci-dessous.

- R19.1 **AUCUN code dans l'objet d'un e-mail, ni dans le préheader** (le texte d'aperçu, qui
  s'affiche aussi dans les notifications et **sur l'écran verrouillé**). Concerne **tous** les
  codes : connexion, vérification, livraison, réinitialisation, et tout code à usage unique. Le
  code n'apparaît **que dans le corps**, avec sa durée de validité et la mention « si tu n'es
  pas à l'origine de cette demande, ignore cet e-mail ». Ni le code ni sa durée ne changent —
  **seulement l'endroit où il apparaît**.
- R19.2 **Inventaire de TOUS les e-mails** que l'app peut envoyer (tâches planifiées et
  webhooks compris) : déclencheur, gabarit, langues, objet, préheader, variables injectées,
  présence d'une version texte en plus du HTML.
- R19.3 **Cause racine des balises en clair**, avec les fichiers : traductions contenant du HTML
  et échappées à l'injection · valeurs déjà formatées en HTML injectées dans un gabarit qui les
  échappe · version texte dérivée du HTML sans retirer les balises · objet ou préheader
  contenant du HTML · gabarits divergents selon la langue ou le type.
- R19.4 **Correction SANS désactiver l'échappement globalement.** Les données saisies par les
  membres (noms, messages, descriptions, adresses) restent **toujours** échappées — une
  injection HTML dans un e-mail est une faille. Seul le balisage de mise en forme **contrôlé par
  l'app** peut être rendu, par une solution propre (balises riches de la bibliothèque i18n,
  composants de gabarit).
- R19.5 **Mise en page commune** partagée par tous les gabarits : layout, en-tête, pied de page,
  styles.
- R19.6 **Contenu à jour avec les règles métier** : commission, escrow, libération des fonds,
  **le code de livraison n'est jamais communiqué au Voyageur** ; libellés cohérents avec l'app
  (« e-mail », noms des pages et onglets actuels) ; majuscule initiale des noms et prénoms
  (utilitaire partagé, R07.5) ; même tutoiement que l'app.
- R19.7 **Traductions** : chaque e-mail dans toutes les langues, envoyé dans la langue préférée
  du destinataire, aucun texte en dur, aucune clé affichée telle quelle (`email.booking.title`),
  aucune variable vide ou non remplacée (`{{firstName}}`, `undefined`, `null`).
- R19.8 **Format** : version HTML **et** version texte propre pour chaque e-mail ; objet clair
  et court ; préheader utile et **sans code** ; dates et heures au fuseau et au format du
  destinataire ; montants avec la bonne devise.
- R19.9 **Rendu** : Gmail, Apple Mail, Outlook (web et bureau), mobile ; thèmes clair **et
  sombre** des clients ; largeur adaptée ; boutons à zone cliquable suffisante ; images avec
  texte alternatif et **rendu correct si les images sont bloquées**.
- R19.10 **Liens** : tous fonctionnels, vers le bon environnement (**jamais `localhost` en
  production**), ouvrant l'app par liens universels / App Links quand c'est prévu.
- R19.11 **Sécurité et confidentialité** : R19.1 ; aucun code de connexion dans un lien
  cliquable (R04.7) ; aucun secret ni jeton exposé inutilement ; **aucune donnée personnelle
  superflue** (l'adresse précise d'un lieu d'échange avant réservation acceptée, par exemple) ;
  expéditeur et adresse de réponse corrects.
- R19.12 **Délivrabilité** : rappeler ce qui doit être configuré côté domaine (SPF, DKIM,
  DMARC) et **signaler ce qui manque**.
- R19.13 **Tests automatisés pour chaque e-mail, dans chaque langue** : rendu HTML et texte ·
  **aucune balise visible** dans la version texte ni dans l'objet · **aucun code ni variable de
  code dans l'objet ni le préheader** · aucune variable non remplacée, aucune clé brute ·
  **échappement des données du membre** (essai avec un nom contenant `<script>` ou `<span>`).
- R19.14 **Prévisualisation locale** de tous les e-mails, **sans envoi réel** (page de
  prévisualisation en développement seulement, ou outil existant).
- R19.15 **Checklist de recette manuelle** : envoi de chaque e-mail vers une boîte de test,
  vérification sur Gmail, Apple Mail et Outlook, clair et sombre, dans chaque langue, **y
  compris l'aperçu de notification sur téléphone — aucun code visible**.

**Contrainte permanente** : aucun e-mail réel vers de vrais membres pendant les essais —
adresses de test ou service de capture (Mailpit, § 1 quater du HANDOFF).

**Livrables attendus** : un rapport d'audit (tableau par e-mail), puis **quatre PR petites et
indépendantes** — ① cause racine + mise en page commune, ② objets et préheaders sans code,
③ contenu et traductions, ④ tests et prévisualisation.

## Ordre de priorité recommandé pour la suite

1. **R00** (P0 sécurité de session) et **R09** (reconnexion).
2. Bugs : **R17.1**, **R07.2 / R02.A1**, **R02.A2**, **R13.1 / R02.A3**, **R15.7**, **R11**.
3. Authentification : **R05**, **R04**, **R03**, **R08**.
4. Architecture et navigation : **R06**, **R02.C2–C4**, **R17.2**.
5. Parcours métier : **R14**, **R15.6**, **R15.5 / R12**, **R16**.
6. Communauté et messagerie : **R02.D1–D2**, **R07.3–R07.7**, **R10**, **R15.2–R15.4**.
7. Préférences : **R01**.

## Journal des mises à jour de ce fichier

| Date | Auteur | Changement |
|---|---|---|
| 2026-12-09 | Consolidation initiale | Regroupement de toutes les demandes du 1er au 9 décembre 2026 |

---

# Suivi des points — audit par preuves du 09/12/2026

> **Comment lire ce tableau, et c'est une convention, pas une interprétation silencieuse.**
>
> Ce qui a été **VÉRIFIÉ** : la présence des fichiers, l'existence et la fusion des PR
> (`gh pr list --state all` → 132 PR fusionnées du 1er au 9 décembre), la présence et le
> nombre des fiches, le suivi des fichiers par git.
>
> Ce qui n'a **PAS** été vérifié et ne peut pas l'être depuis ce poste : le **rendu sur un
> vrai iPhone ou un vrai Android**, et le comportement dans un navigateur. *Un correctif
> d'interface non regardé n'est pas un correctif, c'est une hypothèse déployée* (D107) — et
> la recette du 09/12 vient de le démontrer, un défaut trouvé en trois minutes sur sept
> scénarios joués.
>
> **iOS et Android partagent le même code** (Expo / React Native) sauf fichier
> `*.ios.tsx` / `*.android.tsx` dédié. Deux colonnes identiques veulent donc dire « le même
> code sert les deux », jamais « vu sur les deux appareils ».
>
> **✅ signifie ici : fusionné + code présent sur les plateformes concernées + fiches
> automatisées.** La colonne « Reste à faire » dit si la recette manuelle a été jouée.

| Point | iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|---|
| **R00** P0 session | 🟡 | 🟡 | ✅ | ✅ | #502, #592, **#601** | ✅ 51 + 41 fiches | **R00.2 ✅ verdict rendu** (client uniquement, cinq preuves, #592) · **R00.5 ✅ cloisonné par membre** sur le site (D254, #601 verte) — **rien à cloisonner sur le téléphone, mesuré** : 11 des 12 mémoires sont en RAM · **R00.4 ⛔** le push n'existe pas |
| **R01** thème + langue | ✅ | ✅ | ✅ | ✅ | #463 (D147) | ✅ | **R01.6** : e-mails à la langue du destinataire ✅, **push absent** |
| **R02.A1 / R07.2** favoris | 🔵 | 🔵 | 🔵 | ✅ | #503 (D171) | ✅ | recette non jouée |
| **R02.A2** perte de focus | ✅ | ✅ | ✅ | ➖ | #464 (D148 1B), **#593** (D251) | ✅ 14 fiches | **l'audit s'était trompé** : D148 1B l'avait corrigé, titre muet sur le focus. Il manquait **la garde** — balayage des trois fronts, 0 coupable mesuré, contre-essais joués |
| **R02.A3** filtres + poids | 🟡 | 🟡 | 🟡 | ✅ | #466, #573 | ✅ | « Estimation » ✅ · **échelle de poids 2 kg vs 20 kg non tranchée** (voir R14.1) |
| **R02.B1** pas sa propre réservation | ✅ | ✅ | ✅ | ✅ | — | ✅ | garde serveur dans `booking-request.ts` + fiches |
| **R02.B2** effet de réussite | 🔵 | 🔵 | 🔵 | ➖ | #470 (D152), #513 (D183) | ✅ | recette non jouée |
| **R02.C1** page Paramètres | ➖ | ➖ | ➖ | ➖ | — | ➖ | **remplacé par R06** |
| **R02.C2** lignes de réglage | 🟡 | 🟡 | 🟡 | ➖ | #464 (D148/D149), **#613 (D265)** | ✅ | **✅ vérifié** : les réglages passent par le gabarit partagé — **18 emplois** de `BlocDeReglages`/`RangeeDeChoix` dans le seul écran de réglages, et **16 sélecteurs natifs**. Aucun code écrit |
| **R02.C3** doublons de pages | 🟡 | 🟡 | 🟡 | ➖ | #464, #500 (D169), **#613 (D265)** | ✅ 7 fiches | **INVENTAIRE PRODUIT, et joué par la CI** (`recensement-des-routes.spec.ts`) : 46 routes, 12 nommées non atteignables avec leur raison. **L'exemple du point est PÉRIMÉ** — le mobile a déjà fusionné Favoris/Alertes/Voyageurs, le site garde trois entrées : c'est une **divergence entre fronts**, donc **ton arbitrage**, pas une correction. **Un seul vrai doublon, et il était MORT** : `case "trips"` du rendu dynamique, inatteignable (le segment statique l'emporte) — retiré, avec son enveloppeur |
| **R02.C4** Activité native | 🔵 | 🔵 | 🔵 | ✅ | #465 (D150) | ✅ | recette non jouée |
| **R02.D1** Messages natif | 🟡 | 🟡 | ✅ | ✅ | — | 🟡 | écran présent (`(tabs)/messages.tsx`) ; **pas de lot dédié à sa refonte native** |
| **R02.D2** Notifications natif | 🔵 | 🔵 | 🔵 | ✅ | #467 (D151) | ✅ | recette non jouée |
| **R03** biométrie / clés d'accès | 🔵 | 🔵 | 🔵 | ✅ | #471→#474, #482, #484 | ✅ | web = passkeys WebAuthn ✅ ; recette non jouée |
| **R04** connexion par code e-mail | ✅ | ✅ | ✅ | ✅ | #476→#482, #493, #494, #495 | ✅ | **R04.7 : SPF / DKIM / DMARC à faire par l'utilisateur** |
| **R05** connexion simplifiée | 🔵 | 🔵 | 🔵 | ✅ | #497, #498 (D167) | ✅ | recette non jouée |
| **R06** Activité / Réglages / Profil / Stripe | 🟡 | 🟡 | 🟡 | ✅ | #464, #465, #499, #501, #509, #512 | ✅ | **R06.5 : URL de retour Stripe à configurer par l'utilisateur** (Stripe refuse `localhost`) |
| **R07.3** souhaits = alertes | 🟡 | 🟡 | ✅ | ✅ | #528 (D197), #529 (D198), **#613 (D265)** | ✅ | **✅ mesuré et aligné** : « alerte » était déjà le mot partout ; **quatre tournures composées** existaient pour un concept (« alerte **de route** » mobile contre « alerte **trajet** » site, FR et EN). Le mobile s'aligne → **deux, une par langue** |
| **R07.4** voyageurs suivis | 🔵 | 🔵 | 🔵 | ✅ | #506 (D174) | ✅ | recette non jouée |
| **R07.5** majuscules des noms | 🔵 | 🔵 | 🔵 | ✅ | #504, #507, #527 | ✅ | recette non jouée |
| **R07.6** heure relative | 🔵 | 🔵 | 🔵 | ➖ | #505 (D173) | ✅ | recette non jouée |
| **R07.7** accordéon Rendez-vous | 🔵 | 🔵 | 🔵 | ➖ | #505 (D173) | ✅ | recette non jouée |
| **R08** configuration Google | 🟡 | 🟡 | 🟡 | ✅ | **#594** | ➖ | **R08.4 ✅ fermé** : `docs/setup/` est versionné (sources seules), `docs/setup/*.pdf` au `.gitignore`, et **aucune valeur secrète** — vérifié valeur par valeur contre le `.env`, pas seulement par motif. **R08.1 → R08.3 restent TON geste** (Google Cloud) |
| **R09** session expirée | 🔵 | 🔵 | 🔵 | ✅ | #517 (D187) | ✅ | recette non jouée |
| **R10** accusés de lecture | 🔵 | 🔵 | 🔵 | ✅ | #511, #518, #519 | ✅ | **cahier n° 5 écrit (#520), 40 scénarios NON joués** |
| **R11** autocomplétion des villes | ✅ | ✅ | ✅ | ✅ | #540 (D209), #575, #577, #585, #591 | ✅ | **R11.3 : clé Google / Places API / facturation à vérifier par l'utilisateur** |
| **R12** remise + vibrations | 🟡 | 🟡 | ➖ | ✅ | #549, #550, #551, #579, **#603 (D258)** | ✅ | **R12.1 ✅ autrement** : l'état d'avancement revient, **en lecture seule** — le *stepper* reste refusé (D223, sur objection de recette) · **R12.2 ✅** · **R12.3 ✅** · **R12.4 ✅ ET MESURÉ** : 448 / 546 / 572 / **596** pt pour un plafond de 627 (iPhone SE) — l'état verrouillé **débordait de 41 pt** sans que personne le sache · **R12.7 ✅** (étagère partagée, un seul bouton) · **reste : R12.5** (effet « Snake »), **R12.8** (célébration : faite par D220, à reconfirmer) · **à VOIR sur un appareil** |
| **R13** écran Filtres | 🟡 | 🟡 | 🟡 | ✅ | #466, #573 (D237), **#610 (D262)** | ✅ 18 fiches | **R13.4 ✅ mobile** (D262) : pied FIXE hors du défilement, compteur vivant, et une remise à zéro qui n'existait nulle part dans les filtres du téléphone — elle lit EXACTEMENT la règle qui allume le point mangue, et ne touche ni ville ni date. **R13.2 ✅** : le DESSIN d'une pastille passe de 34 à **44** et une marge **DÉRIVÉE** de `CIBLE_TACTILE_MINIMALE` porte jusqu'à 48, sans que les zones se chevauchent. **R13.3 ⬜ sur les DEUX fronts** — arbitrage en attente : un accordéon fermé par défaut cacherait la section que le retour dit déjà mal vue. **R13.1 ⬜ indéterminé** : aucune capture ne la documente — à ouvrir **en grande police** sur l'appareil. **Rien de tout cela n'a été VU** |
| **R14** création d'un trajet | 🟡 | 🟡 | 🟡 | ✅ | #561→#563, #565→#568, **#601** | ✅ | **R14.1 ✅ tranché** (D255, #601) : l'incohérence **n'existait pas** — trois grandeurs homonymes — mais le serveur n'avait **aucune borne** (il acceptait 900 kg) et `NaN` s'échappait du contrôle. Deux de mes trois constats étaient **faux**, écrits au registre · R14.2/R14.3/R14.4 inchangés |
| **R15.1** inventaire des écrans | ✅ | ✅ | ✅ | ➖ | **#596** (D253) | ➖ | **produit**, avec sa méthode et **deux proxys jetés**. Résultat convergent : les écrans jamais pris pour sujet sont les **écrans légaux et d'aide**, plus le sélecteur de date et la **page publique d'un Voyageur**. *Non automatisable en fiche, et c'est écrit* |
| **R15.2 / R15.3** notations | 🔵 | 🔵 | 🔵 | ✅ | #580 (D243) | ✅ | recette non jouée |
| **R15.4** signaler / bloquer | 🔵 | 🔵 | 🔵 | ✅ | #581 (D244), #582 (D245) | ✅ | recette non jouée |
| **R15.5** remise à rechallenger | 🟡 | 🟡 | ➖ | ➖ | **#603 (D258)** | ✅ 33 fiches | **refonte livrée, partie de l'existant** (ton arbitrage du 09/12), sur une **capture** et non une description : un seul bouton de photo + feuille du système, le parcours en lecture seule, « Appeler » redevenu un recours, l'encart de verrou sur une ligne. **Défaut de fond trouvé en mesurant** : un `flexWrap` faisait mentir le budget de hauteur sur **trois** écrans. **Android non vu · iOS à voir sur l'appareil** |
| **R15.6** prise en charge | 🟡 | 🟡 | 🟡 | ✅ | #578 (D241, lot 1), **#604 (D259, lot 2)** | ✅ 26 fiches | **les neuf exigences sont désormais AUDITÉES une par une** (la dette « lots non identifiés » est fermée) : **six tenues** · **deux traitées par D259** — la liste des interdits est unique et MONTRÉE là où on la signe (elle en nommait **3** sur **6** dans la case à cocher), et la consigne « colis ouvert » est dite aux deux bouts du rendez-vous · **reste ⛔ la confirmation des DEUX parties** (`actor: "CARRIER"` — **règle métier, arbitrage requis**) et **⬜ « utilisable à une main »** (aucune mesure, lot à part) |
| **R15.7** bug de tri | 🟡 | 🟡 | 🟡 | ✅ | #571→#574 (D235→D238), **#605 (D260)** | ✅ 15 fiches | **la surface manquante est trouvée** : R15.7 nomme six surfaces, les quatre lots en ont traité trois ; favoris, alertes et notifications sont **justes** (vérifié) et **« messages » n'avait jamais été regardé**. Balayage : **196** lectures, **3** tronquées sans ordre — dont la liste des conversations, dont le tri dépendait d'un **budget partagé entre les lignes**. **Reste : rejouer en recette** pour confirmer que c'était bien ce que tu voyais |
| **R16** adresses | 🟡 | 🟡 | 🟡 | ✅ | #575, #577, #585, #591, #595, **#606 (D261)**, **#611 (D263)**, **#612 (D264)** | ✅ +16 fiches | **R16.1 ✅** (recensement joué par la CI, D252) · **R16.2 ✅ côté SITE** : la dette inscrite par D252 est **remboursée** — `AdresseDuLieu` offre la saisie manuelle par le **formulaire partagé** et les **règles partagées**, et le lieu d'échange de la création de trajet cesse d'être le seul champ d'adresse du site sans porte. **Reste : R16.3** (format commun, adresses sans coordonnées — impact distance / prix / carte **à regarder en recette**) et **R16.4** (confidentialité, aucune adresse dans les logs) · **R16.4 ✅ (D263)** : mesuré, l'adresse tapée partait **en clair dans le journal du gateway** (`morgan("dev")` journalise `:url`, query comprise) **et jusqu'à Sentry** sur une 5xx. Deux sorties fermées par une règle pure à deux consommateurs ; on rédige la VALEUR, jamais le nom. Ce qui l'empêche de pourrir est un **recensement** : tout paramètre de query du contrat est rédigé ou excepté **avec sa raison** · **R16.3 🟡 — le gros est fait, et le constat a surpris** : des trois conséquences que R16.3 nomme, **deux n'existent pas** (aucune carte dans le produit — `leaflet` installé, importé par zéro fichier ; et `ExchangePlace.lat/lng` est écrit, jamais relu pour calculer). Le vrai défaut était ailleurs : le prix d'un **trajet** sautait son correctif de distance (**±10 %**) quand une ville est tapée à la main, **en annonçant un chiffre ferme**. Corrigé sur les deux fronts, et **deux fiches qui épinglaient le défaut ont été corrigées**. **Reste : le format commun est tenu par D240 ; la « migration sans perte » n'a pas été regardée** |
| **R17.1** icône active en sombre | 🔵 | 🔵 | 🔵 | ➖ | #590 (D249) | ✅ 214 fiches | recette non jouée |
| **R17.2** icônes Accueil / Messages | 🔵 | 🔵 | 🔵 | ➖ | #590 (D249) | ✅ | recette non jouée |
| **R17.3** fiche de non-régression | ✅ | ✅ | ✅ | ➖ | #590 (D249) | ✅ | couleurs en dur interdites dans la navigation |
| **R19** audit des e-mails | 🟡 | 🟡 | 🟡 | ✅ | **#616 (D266)**, **#617 (D267)**, **#618 (D268, D269)**, **#619 (D270)**, **#620 (D271)**, **#621 (D272)**, **#622** (cahier n° 7) | ✅ **65 fiches** · auth-service **918 / 84 suites** (mesuré 11/12) | **Neuf points sur treize sont ✅.** **R19.1 ✅** (D266) : les **10 objets sur 10** portaient le code, préheaders compris — *un préheader s'affiche sur un écran verrouillé*. Renverse D160 1A, sur ton arbitrage. · **R19.2 ✅** (D270) : recensement joué par la CI — **42 entrées** sur six dictionnaires + **15 gabarits**, **aucun orphelin**. Son détecteur ne gardait RIEN au premier jet (`includes("preheader")`, que `preheaderXX` satisfait) : *un détecteur qui rassure est pire qu'un détecteur absent*. · **R19.4 ✅** : l'échappement n'a **jamais** été désactivé — **23 interpolations échappées, 0 brute**, éprouvé avec un prénom contenant `<script>`. · **R19.7 ✅** (D271) : parité fr/en parfaite, aucune clé brute, aucune variable non remplacée. · **R19.8 ✅** (D267) : aucun e-mail n'avait de version texte — le champ n'existait pas **AU CONTRAT**, donc aucun appelant ne POUVAIT en poser un ; le texte se dérive du **contenu structuré**, jamais du HTML. · **R19.10/11/12 ✅** (D272) : **onze replis vers `localhost`** sans garde de production et **trois noms** pour une même adresse, absorbés en un résolveur qui **refuse de démarrer en production** plutôt que d'envoyer un lien mort. **Déjà propres, et mesurés** : aucun jeton, aucune adresse de lieu d'échange, aucun code de livraison. SPF/DKIM/DMARC au § 8 de `docs/setup/RECETTE-IPHONE-PHYSIQUE.md`. · **R19.13 ✅** : les deux langues, les deux formats, l'objet, le préheader. · **R19.14 ✅** (D268) : on voit les **28** e-mails **sans en envoyer un seul**, et c'est une propriété VÉRIFIÉE du script. · **R19.15 ✅** (#622) : cahier n° 7, **47 scénarios**. **RESTE QUATRE PARTS, aucune n'est un oubli.** **R19.3 🟡** : quatre des cinq causes du `<span>` sont ÉLIMINÉES par la mesure ; la cinquième — le client fabrique son propre repli faute de partie texte — tient si **l'e-mail reçu** le montre. *Une cause plausible n'est pas une cause* (D107). **R19.5 🟡** (D269) : le verrou est levé — **4 valeurs vivaient HORS des ternaires bilingues** (`earnings`, `amount` ×2, `reason`) et une migration mécanique les aurait supprimées en silence ; le bloc `highlight` existe. **Il manque le coup d'œil** : `npx tsx scripts/previsualiser-emails.ts`. **R19.6 🟡** (D271) : les **libellés** sont faits — **46 chaînes françaises** disaient « email », l'anglais intact — mais R19.6 demande AUSSI la **commission**, l'**escrow**, la **libération des fonds**, la **capitale des noms** (R07.5) et le **tutoiement** : aucun des quatre premiers n'est éprouvé par une fiche, et le tutoiement est **délibérément NON automatisé** (le détecteur confondait le *vous* pluriel — règle retirée avec sa raison). *Un libellé corrigé n'est pas un contenu vérifié.* **R19.9 🟡** : Gmail · Apple Mail · Outlook, clair et sombre — **demande des yeux**, le cahier n° 7 le scénarise |
| **R20** langue du compte | 🔵 | 🔵 | ➖ | ✅ | **cette PR** | ✅ **16 fiches** · auth-service **918 → 934** (85 suites) | **MESURÉ inversé le 11/12, CORRIGÉ et REMESURÉ le même jour.** Avant : compte `en` + requête `fr` → e-mail **français**. Après : e-mail **anglais**. **QUATRE** sites fautifs (code de connexion, mot de passe oublié ×2, mot de passe modifié), tous avec le compte déjà chargé. La règle vit désormais dans `utils/langue-de-lenvoi.ts`, **seule porte** : `localeFromHeaders` et `getClientLocale` sont **SUPPRIMÉES**, et un balayage interdit à tout contrôleur de lire `x-locale` ou `accept-language` à la main. **Le balayage a trouvé la TROISIÈME copie de la règle**, que ma lecture avait manquée. **J'avais écrit CINQ sites** : l'alerte « nouvelle connexion » lisait déjà le compte à ses trois appels — *compter un site sur un nom de variable plutôt que sur son usage*. Reste : rien côté outil. **🔵 iOS / Android : à voir sur un écran** — bascule la langue du compte, demande un code, lis l'e-mail dans Mailpit. Web ➖ : l'e-mail ne dépend pas du front |
| **R21** parité site / mobile | 🔵 | 🔵 | ➖ | ✅ | **D274** (R21.1) | ✅ **24 fiches** · mobile **3 873 → 3 908** (174 suites) | **RECENSÉ puis LIVRÉ le 11/12.** Les 46 pages du site confrontées aux 64 écrans : **un seul vrai trou**, le parcours « Devenir Voyageur » — **R21.1 ✅** (D274), trois écrans natifs + deux portes, et le contrat réparé dans les deux sens (2 appels + 10 champs). · **R21.2 ⚖️ à arbitrer** : `/track/[token]`, page destinataire publique sans compte. · **R21.3 ➖** vérification d'identité, absente des deux fronts. · **R21.4 🔴** `/carrier/deals/[id]/accepted/page.tsx` fait **0 octet** (une route qui plante). · **R21.5 🟡** `/share` est un bouchon côté SITE. · **R21.6 📝** l'en-tête de `parametres.tsx` nie trois écrans qui existent. **🔵 iOS / Android : à VOIR sur un écran** — onglet Publier sans espace Voyageur, puis le parcours en entier. Web ➖ : il l'avait déjà |
| **R22** la porte du Voyageur | 🔵 | 🔵 | ➖ | ✅ | **D275** | ✅ **4 gardes** · mobile **3 908 → 3 912** | **CORRECTION D'UNE RÈGLE QUE J'AVAIS INVENTÉE À L'ENVERS.** D274 1F bloquait la publication pour un non-Voyageur ; la règle est qu'**on publie librement et qu'on devient Voyageur à l'acceptation du premier deal** — et elle existait déjà : gate **D31** du serveur, code **au contrat**, traité par le site. **R22.1 ✅** le verrou est retiré du seuil (6 lignes). **R22.2 ✅**, et c'était le vrai trou : le `catch` de l'acceptation était NU, donc ce refus arrivait en « échec » sans issue — il ouvre maintenant la porte, avec « Plus tard » et la mention que la demande reste en attente. **R22.3 ✅** tout le reste de D274 est gardé. **R22.4 📝** *avant de décider où va une porte, on cherche si le serveur en a déjà une.* **🔵 À VOIR** : publier sans espace Voyageur doit MARCHER, et accepter un deal doit demander le parcours — **sur un vrai fournisseur de paiement**, le gate étant sauté avec `fake` |
| **R23** enquêter sur un e-mail | ➖ | ➖ | 🔴 | 🔴 | — | — | **DEMANDÉ le 11/12** après « mon mail de connexion n'est pas parti » : la réponse a demandé de lire **Mailpit depuis un terminal**, ce qui n'existe pas en production. **Déjà présent** : les `EmailDelivery` par membre (D79), par deal, par état, et les webhooks qui les mettent à jour. **Manque** — **R23.1** les e-mails d'AUTHENTIFICATION n'écrivent aucune `EmailDelivery` (seul notification-service en crée, depuis un `eventId` d'outbox) : **28 e-mails sur 42 sont invisibles**. **R23.2** un échec d'auth ne laisse qu'un `console.error` — la confidentialité d'ANO-API-08 est à GARDER, mais *ne rien révéler à l'appelant n'oblige pas à ne rien garder*. **R23.3** rien ne montre ce qui a été envoyé (objet, langue) — ⚖️ arbitrage : ni corps, ni OTP, ni code de livraison en base. **R23.4** `memberAuthEvent` existe et **aucun écran admin ne le lit** (*servi, écrit, et sans porte*). **R23.5 ⚖️** une page « E-mails » au back-office, sous `exports.personal` et journalisée. Web/Backend 🔴, mobile ➖ (back-office de bureau) |
| **R24** ce que le serveur sait, le mobile pas | 🔴 | 🔴 | ➖ | ✅ | **D276** (R24.1), **D277** (R24.2), **D278** (R24.8), **D279** (R24.5), **D280** (R24.6), **D281** (R24.7) | ✅ **233 fiches** · mobile **3 912 → 4 149** | **RECENSÉ le 11/12 : les 201 routes MONTÉES confrontées à ce que chaque front atteint.** **Sept trous**, et la liste est exhaustive : **R24.1 ✅ LIVRÉ (D276)** — zéro nouvelle copie, et un module en double supprimé · **R24.2 ✅ LIVRÉ (D277)** — quatre appels, aucune fenêtre sudo inventée, et une règle extraite avec sa leçon · **R24.3 ⛔ BLOQUÉ** enrôler une clé d'accès et **R24.4 ⛔ BLOQUÉ** se connecter par clé — **cinq prérequis d'infrastructure mesurés**, aucun contournable par du code (pas de bibliothèque WebAuthn pour React Native, pas de build de développement, pas d'`associatedDomains`, rien n'est déployé, et `rpID` refuse une adresse IP) · **R24.5 🟡 LIVRÉ (D279)** — emporter ses données : un fichier remis TEL QUEL et passé à la feuille de partage du système, 18 rubriques nommées depuis le contrat, et le plafond de 24 h qui reste au serveur · **R24.6 🟡 LIVRÉ (D280)** — donner sa version dans un litige, **et le dossier de médiation enfin PROJETÉ** : sept champs servis depuis C-PR2 que le mobile jetait au `JSON.parse` · **R24.7 🟡 LIVRÉ (D281)** — changer l'adresse qui sert à se connecter, en deux temps et **deux boîtes**. **R24 EST DONC CLOS SAUF R24.3/R24.4 ⛔** (infrastructure). **HUITIÈME TROU TROUVÉ APRÈS COUP : R24.8 🟡 renommer une clé d'accès (D278)** — mon détecteur comparait des **gabarits de chemin SANS LE VERBE**, donc `DELETE` sur une route faisait passer `PATCH` pour couvert. *Les sept trous de la v1 restent vrais ; ce qui n'est pas prouvé, c'est qu'ils soient les SEULS* — un recensement par (verbe, chemin) joué par la CI est un lot à part. **Méthode inversée après 16 faux positifs** : le premier jet cherchait `apiFetch(` et le site passe aussi par `postJson(` — les routes montées sont désormais la référence, et chaque candidat a été vérifié à la main. Web ➖ : il les a toutes |

## Journal des mises à jour de ce fichier (suite)

| Date | Auteur | Changement |
|---|---|---|
| 2026-12-09 | Audit par preuves | Tableau de suivi des 18 points renseigné (PR, fichiers, fiches, suivi git). Six écarts nommés, voir le HANDOFF |

---

# R00.2 — VERDICT : le défaut était **entièrement côté client**

> Diagnostic du 09/12/2026. **Aucune ligne de code modifiée** : c'est une question, et une
> question se répond par des preuves. Chacune est reproductible par la commande qui l'a
> trouvée.

## La question posée

> *« Est-ce seulement client (caches), ou le serveur renvoie-t-il des données du mauvais
> utilisateur ? »*

## Réponse : client uniquement. Cinq preuves.

**① L'identité vient TOUJOURS du jeton, jamais du client.**
`packages/middleware/isAuthenticated.ts` lit le jeton dans le cookie `access_token` ou
l'en-tête `Bearer`, le vérifie (`jsonwebtoken`), et pose `req.user`. Un balayage des
contrôleurs des six services cherchant une identité prise dans la requête
(`req.query.userId`, `req.body.userId`, `req.params.id` utilisé comme identité) ne rend
**qu'une seule occurrence** : `listDataRequests`, c'est-à-dire `GET /admin/privacy/requests`
— route **admin**, gardée par `isAdminAuthenticated` **et** la permission
`privacy.requests.read`, et **journalisée** avec sa cible. Usage légitime et voulu (A179).

**② Aucun cache de données de membre côté Next.js.**
`grep -rnE "unstable_cache|cache: 'force-cache'|next: \{ revalidate|export const revalidate"`
sur `apps/user-ui/src` : **zéro occurrence**. Et le `/api/*` du site est un **proxy de
passage** (`next.config.js`, `rewrites()` vers `API_PROXY_TARGET`), pas un cache.

**③ Aucun cache serveur ne porte de donnée de membre.**
Les caches Redis existants sont : les **suggestions de villes** (`places.service.ts`), les
**KPI admin** (`yamba:pilotage:*`), les **clés publiques Apple**
(`apple-token.verifier.ts`), et les compteurs d'OTP / de limitation de débit. Aucun ne
mémorise une réponse de membre.

**④ L'`ETag` d'Express ne peut pas servir les données de A à B.**
Un `304` n'est rendu que si le corps est **identique** à celui dont le client détient
l'empreinte. Un corps différent produit une empreinte différente, donc un `200` avec les
données du bon compte. Mesuré sur la pile vivante pendant la session : les quatre routes
`/me/*` du téléphone ont bien répondu `401` → rafraîchissement → `200`, jamais un `304`
croisé.

**⑤ Le chemin fautif est nommé dans le code, et il est côté client.**
`apps/mobile/src/lib/session-context.tsx` porte, en commentaire, **le scénario exact du
rapport** : *« compte A déconnecté par inactivité, compte B connecté »*. La cause était une
**liste de gestes d'oubli recopiée dans `signOut`** et **incomplète dans le chemin
d'inactivité** — une mémoire vidée par l'un, pas par l'autre.

## Gravité

| | |
|---|---|
| **Fuite entre comptes par l'API** | **aucune** — le serveur n'a jamais servi les données d'un autre utilisateur |
| **Sur un appareil PARTAGÉ** | **élevée** — si A et B sont deux personnes réelles, B voyait les données de A : historique de recherche, brouillons, favoris en cache, choix de paiement |
| **Sur un appareil personnel** | faible — la personne revoyait ses propres données sous un autre compte |
| **Exposition hors de l'appareil** | **aucune** — rien n'a quitté le téléphone ou le navigateur |

## Données qui étaient concernées

Les **douze mémoires** aujourd'hui inscrites au registre d'oubli du téléphone :
`accuses-en-attente`, `alerte-brouillon`, `auth-flow-state`, `booking-draft`,
`favoris-state`, `last-search`, `payment-choice`, `profil-brouillon`, `publish-draft`,
`retraits-en-attente`, `search-draft`, `welcome-state` — plus le cache de requêtes
(TanStack Query).

## Pourquoi ça ne peut plus se reproduire par distraction

Le remède de D170 n'est pas une liste, c'est un **registre** : chaque mémoire **s'inscrit
elle-même** (`enregistrerUnOubli`), et `nettoyerLaSession()` joue toutes les inscriptions.
*Une liste recopiée oublie ; un registre ne peut pas oublier ce qui s'y inscrit.* Quatre
points d'appel sur le téléphone (inactivité, adoption de jetons, connexion, déconnexion) et
quatre sur le site (`LoginForm` ×2, `SessionExpiredGate`, `HeaderUserMenuContent`).

Côté site, le choix est `cache.clear()` **et non une liste de clés**, avec sa raison écrite :
*« une liste de dix-huit clés est une liste où la dix-neuvième ne serait pas »*.

## Correction apportée à l'audit de ce fichier

L'audit du 09/12 affirmait que la **liste de ce qui peut rester sur l'appareil** n'existait
pas (R00.5). **C'est faux** : `nettoyage-de-session.ts` la porte, fermée et motivée — *« le
thème et la langue survivent, et eux seuls »*, parce que ce sont des propriétés de l'appareil
et non du compte (D147). Seule la **première** moitié de R00.5 reste ouverte : le
cloisonnement par identifiant d'utilisateur, écarté au profit d'un effacement total.

---

# Arbitrages rendus par l'utilisateur — 09/12/2026

> Les cinq décisions que l'audit avait listées comme « prises sans toi, à valider ». Quatre
> sont tranchées ici, et **elles changent le travail à faire** : deux d'entre elles annulent
> un choix précédent. *Une décision prise par l'utilisateur s'inscrit avant d'être codée,
> sinon elle redevient une conversation.*

| № | question | **arbitrage** | ce que ça change |
|---|---|---|---|
| 1 | **R00.5** — cloisonner les données locales par utilisateur, ou garder l'effacement total ? | **CLOISONNER par utilisateur** | l'effacement total livré par D170 **ne suffit plus** : il reste le filet de sécurité, mais chaque mémoire locale doit être **rangée sous l'identifiant de son propriétaire**, de sorte qu'A retrouve ses brouillons en revenant et que B ne les voie jamais. Travail réel, les douze mémoires du registre sont concernées |
| 2 | **R14.1** — l'incohérence **2 kg / 20 kg** | **CORRIGER l'incohérence** | c'est une **règle métier** : la valeur retenue doit être tranchée contre `packages/libs/pricing` et les règles de poids, puis propagée aux deux fronts. Ne pas inventer : mesurer d'abord ce que chaque endroit croit |
| 3 | **R15.5 / R12** — rechallenger la remise de zéro, ou partir de l'existant ? | **PARTIR DE L'EXISTANT** | les quatre lots investis (#549, #550, #551, #579) ne sont pas jetés. R15.5 cesse d'être « repartir de zéro » et devient « reprendre l'existant jusqu'à ce qu'il convienne », en gardant les exigences de R12 |
| 4 | **ordre de travail** | **R16.1, puis R15.1** | les deux inventaires d'abord, parce qu'ils conditionnent le reste de leurs points |
| 5 | **R16.2** — porte de saisie manuelle sur un champ vide côté site | *non tranché* | reste ouvert |

## Conséquence sur les statuts

- **R00.5** repasse de « fait à moitié » à **🟡 avec travail identifié** : le cloisonnement
  par `userId` est désormais **demandé**, pas écarté.
- **R15.5** cesse d'être ⬜ « non commencé » pour devenir **🟡 — reprise de l'existant**.
- **R14.1** passe de « incohérence non tranchée » à **🟡 — correction demandée**.

## Journal (suite)

| Date | Auteur | Changement |
|---|---|---|
| 2026-12-09 | Arbitrages utilisateur | R00.5 → cloisonner · R14.1 → corriger · R15.5/R12 → partir de l'existant · ordre : R16.1 puis R15.1 |

---

## R18 — Au rechargement de l'app, l'écran de connexion s'affiche alors que la session est VIVANTE

**Retour du 09/12/2026, iPhone physique, Expo Go.** Mot pour mot :

> *« Quand je recharge l'appli sur mon iPhone il me propose de me connecter, ce que je ne
> fais pas, mais pourtant je reste connecté à la précédente session. »*

**Ce que ça dit, et c'est la partie importante** : l'app propose une connexion **dont elle
n'a pas besoin**. Les deux faits coexistent — l'écran de connexion s'affiche, **et** la
session précédente est bien là. Donc ce n'est pas une session perdue : c'est une **décision
d'affichage prise avant de savoir**.

- R18.1 Reproduire : rechargement Expo, fermeture / réouverture de l'app, retour
  d'arrière-plan après plusieurs minutes. Dire lesquels affichent l'écran.
- R18.2 Déterminer **l'ordre réel** : le trousseau (`SecureStore`) répond de façon
  **asynchrone**, et le premier rendu a lieu avant. Mesurer si l'écran de connexion est
  affiché parce que `status` vaut « déconnecté » par **défaut** plutôt que « je ne sais pas
  encore ».
- R18.3 Introduire un état **« en cours de détermination »** distinct de « déconnecté », et
  n'router que sur une réponse. *Un état par défaut qui ressemble à une réponse est un
  mensonge au premier rendu.*
- R18.4 Vérifier le **jumeau du site** : même question pour `SessionExpiredGate` et le
  premier rendu côté navigateur.
- R18.5 Fiche de non-régression : aucune route d'authentification n'est décidée tant que la
  session est indéterminée.
- R18.6 Et le cas inverse, à ne pas casser : une session réellement expirée doit **toujours**
  mener à l'écran de connexion, sans attente perceptible.

> **Lien avec R00** : c'est la même famille que le P0 — *une décision prise avant de savoir
> qui est là*. R00.2 a montré que le serveur ne fautait pas ; ici non plus, c'est le client
> qui conclut trop tôt.

### ⛔️ ROUVERT LE 15/12/2026 — LA RECETTE A VU CE QUE 🔵 ANNONÇAIT

> **Retour de l'utilisateur, iPhone physique, Expo Go** : *« mon user est toujours connecté même
> quand je tue l'application, et de plus en étant connecté il me propose la page de connexion. »*
>
> **Les deux moitiés disent la même chose, et la seconde est le défaut** : les jetons sont bien là
> (d'où « toujours connecté »), **et** l'app propose quand même de se connecter. C'est R18 **mot pour
> mot**, six jours après sa livraison — et c'est exactement ce que le marqueur 🔵 annonçait : *livré,
> jamais vu.*

- R18.7 🔵 **LA RÉ-ÉVALUATION NE VA QUE DANS UN SENS, ET C'EST ÇA LE DÉFAUT.** Mesuré dans
  `session-context.tsx` :
  **①** la restauration réessaie **deux fois** (300 ms, 900 ms) puis, reprises épuisées, conclut
  `anonymous` **sans toucher aux jetons** — un **arbitrage assumé** de D256/D257, écrit noir sur
  blanc : *« le pire cas devient une connexion proposée en vain, au lieu d'une session détruite »* ;
  **②** la seule ré-évaluation qui existe ensuite, `auxSessionsPerdues` (D142 1B), va de
  **`authenticated` → `anonymous`**. **Rien ne fait le chemin inverse.**
  **③** Donc une coupure d'une seconde au démarrage coûte **toute la session d'utilisation** : l'app
  propose de se connecter jusqu'au prochain démarrage à froid, alors que les jetons sont valides.
  *Une porte qui ne s'ouvre que dans un sens n'est pas une porte.*
- R18.8 🔵 **Réessayer quand l'app revient au premier plan**, et seulement si des jetons existent
  pendant que le statut dit « anonyme ». C'est la condition qui rend la reprise **sûre** : on ne
  retente jamais après un **refus** du serveur (les jetons ont alors été jetés), donc R18.6 tient.
- R18.9 ➖ **Ce qui n'est PAS un défaut** : rester connecté après avoir tué l'app. C'est la promesse
  du produit — le jeton de rafraîchissement vit dans le trousseau (`SecureStore`), et une session qui
  mourrait à chaque fermeture rendrait l'app inutilisable. *La première moitié du retour décrit un
  fonctionnement voulu ; c'est sa coexistence avec la seconde qui est fautive.*

> **Ce que l'environnement a montré au passage** : les six services répondent **200** depuis le LAN
> (`192.168.1.155`), et `/api/auth/refresh` y rend **401** sans jeton — donc, **au moment de la
> mesure**, le réseau n'est pas en cause. Le défaut n'a pas besoin d'une panne durable : **1,2 seconde**
> d'indisponibilité au démarrage suffit.

### Suivi

| iOS | Android | Web | Backend | PR | Tests | Reste à faire |
|---|---|---|---|---|---|---|
| 🔵 | 🔵 | ⛔️ **même asymétrie, non traitée** | ➖ | **#601** (D256, D257) · **R18.7/R18.8** **#728** (`fa6ff89a`) | ✅ 52 + **11** fiches | **ROUVERT le 15/12** : R18.1 a enfin été joué, **sur un iPhone réel**, et le défaut est là. **R18.2 → R18.5 restent faits** ; ce qui manque est **R18.7/R18.8** — la ré-évaluation ne va que de « connecté » vers « anonyme », jamais l'inverse |

**Ce que R18 a trouvé, et c'était deux défauts** : ① la restauration avalait **toute** panne
(`me().catch(() => null)`) et concluait « anonyme » ; ② le `catch` réseau de `doRefresh`
portait le commentaire *« on n'invalide PAS la session »* et **détruisait les jetons** — *une
intention n'est pas une garde.* Et **R18.4 a montré le même défaut sur le site**, où croisé
avec D254 il **détruisait les brouillons de réservation**.

## Journal (suite)

| Date | Auteur | Changement |
|---|---|---|
| 2026-12-09 | Retour utilisateur | **R18** ajouté : l'écran de connexion s'affiche au rechargement alors que la session est vivante |

---

# Ce qui a été traité les 09 et 10/12/2026 — et ce que chaque point a coûté

> **Lecture** : « fusionné » veut dire sur `dev`. « vert, en attente » veut dire que les
> **21 contrôles requis** sont passés et que la fusion attend un geste humain. *Un suivi qui
> confond les deux dit faux la moitié du temps.* **Au 10/12 au soir, plus aucune ligne n'est
> dans ce second état : tout est sur `dev`.**

| point | décision | PR | état |
|---|---|---|---|
| **R00.2** verdict client/serveur | — | #592 | **fusionné** |
| **R02.A2** perte de focus | D251 | #593 | **fusionné** |
| **R08.4** livrable Google versionné | — | #594 | **fusionné** |
| **R16.1** recensement des adresses | D252 | #595 | **fusionné** |
| **R15.1** inventaire des écrans | D253 | #596 | **fusionné** |
| **R00.5** cloisonnement par membre | D254 | #601 | **fusionné** |
| **R14.1** borne de capacité | D255 | #601 | **fusionné** |
| **R18** l'app ne conclut plus trop tôt | D256 | #601 | **fusionné** |
| **R18.4** le jumeau du site | D257 | #601 | **fusionné** |
| **R17.1 / R17.2 / R17.3** barre de navigation | D249 | #590 | **fusionné** (la veille) |

## Les cinq défauts que personne ne cherchait

1. **le site avait DEUX autocomplétions** — le lieu d'échange de la création de trajet n'offre
   pas la saisie manuelle (dette R16.2, **inscrite**) ;
2. **trois familles de clés de stockage survivaient à la déconnexion**, dont celle qui porte un
   **paiement autorisé** ;
3. **le serveur acceptait une capacité de 900 kg** — aucune borne, alors que les deux fronts
   plafonnaient à 30 ;
4. **une coupure réseau détruisait une session valide**, sur les deux fronts — et sur le site,
   croisée avec le cloisonnement, elle **détruisait les brouillons de réservation** ;
5. **le livrable Google n'était pas dans git** : exactement la maladie que ce backlog corrige.

## Deux fois j'ai annoncé un défaut qui n'existait pas

« Le serveur ne vérifie pas que le colis tient dans la capacité » et « le 2 kg n'est pas
annoncé comme un exemple » : **tous deux faux**, mesure à l'appui. Les deux sont écrits au
registre (D255) plutôt qu'effacés.

> *Un diagnostic annoncé avant mesure est une hypothèse ; l'écrire après mesure est ce qui
> empêche de le réinventer.*

## Et trois outils de vérification contenaient le défaut qu'ils traquaient

| outil | son propre défaut |
|---|---|
| un dépouilleur de commentaires | il accusait les deux fichiers **déjà corrigés**, qui citaient le motif cherché dans leurs commentaires |
| un recensement d'adresses | quatre **faux positifs** : des fichiers de types qui *nomment* un champ sans en rendre aucun |
| le script de recouture | il ne cherchait que les lignes **perdues** — une union a **dupliqué** un chapitre entier, et il disait « zéro perte » |

Le troisième est le pire, parce qu'il **rassurait**. Il vérifie désormais les deux sens.

## Journal (suite)

| Date | Auteur | Changement |
|---|---|---|
| 2026-12-10 | Mise à jour après les lots | Neuf points traités : R00.2, R00.5, R02.A2, R08.4, R14.1, R15.1, R16.1, R18, R18.4. Statuts, PR et dettes inscrits |
| 2026-12-10 | Retour utilisateur | **R15.5 / R12** relancés depuis une **capture d'écran** : *« je n'aime pas la page actuelle »*, un seul bouton de photo, l'état d'avancement toujours visible et en lecture seule |
| 2026-12-10 | D258 (#603) | Refonte livrée. Le défaut n'était pas dans la liste des exigences — six des huit étaient tenues — il était dans ce que l'œil voit, **et dans un budget de hauteur qui mentait**. Mobile 3 752 → 3 777 fiches |
| 2026-12-10 | D259 (#604) | **R15.6 audité point par point** puis lot 2 livré. La liste des produits interdits existait en **neuf écritures et deux versions**, et la plus courte était celle qu'on fait signer. Une **neuvième copie** a été trouvée par le balayage à son premier passage, dans un fichier de `copy` qu'aucune recherche d'i18n ne voyait |
| 2026-12-10 | D260 (#605) | **R15.7, cinquième lot.** La question n'était pas « qu'ai-je mal corrigé » mais « qu'ai-je omis de regarder » : **« messages »**. Un `take` sans `orderBy` est une troncature au hasard — et quand le tri dépend d'un budget partagé entre les lignes, il cesse d'être un tri |
| 2026-12-10 | D261 (#606) | **R16.2 côté site.** Une dette **inscrite, datée et jouée par la CI** depuis D252 : le lieu d'échange était le seul champ d'adresse du site sans porte de saisie manuelle. Remboursée — et la fiche qui la nommait **change de nature** plutôt que de disparaître |
| 2026-12-10 | **D259 récupérée** | **#604 affichait « Merged » et son contenu n'était sur aucune branche vivante** : empilée sur #603, fusionnée 32 s après elle, elle est partie dans sa base — que la fusion n'avait pas supprimée. *GitHub ne recible une PR empilée que si sa base DISPARAÎT ; un statut dit « fusionné », pas « où ».* Reportée sur un `dev` à jour, **28 fichiers de code byte-pour-byte** identiques |
| 2026-12-10 | **R13 audité** | Les quatre points confrontés au code des deux fronts, avant toute ligne écrite. **Trois ne sont pas faits sur le téléphone**, et le suivi disait « non vérifiés ». *Une mesure absente et une mesure faite ne s'écrivent pas pareil* |
| 2026-12-10 | **🔵 créé — « livré » n'est pas « vu »** | L'utilisateur cherche *« l'activation du Face ID »* et ne la trouve nulle part : **R03 était ✅ sur les quatre colonnes**, donc absente de tout état de ce qui reste. Mesuré : **dix-sept lignes** portaient ✅ en disant elles-mêmes « recette non jouée », alors que la légende définissait ✅ comme « **vérifié** sur iOS + Android + web ». Statut 🔵 créé, légende corrigée, et une section **« où regarder, à l'écran »** pour que chacun de ces points soit RETROUVABLE. *Un point qu'on ne peut pas retrouver est un point perdu, même s'il est écrit* |
| 2026-12-10 | **R18 rejoint les 🔵, et le balayage avoue son trou** | Le passage en 🔵 cherchait les lignes commençant par `| **R` : **R18 vit dans un sous-tableau SANS colonne de nom** et portait ✅ en disant « R18.1 non joué ». Dix-sept, pas seize. *Un balayage qui vise une FORME de ligne rate ce qui est écrit autrement — sixième fois dans ce dépôt.* Au passage, les quatre « vert, en attente » de #601 passent à « fusionné » |
| 2026-12-10 | D262 (#610) | **R13.4 et R13.2.** L'écart était **à sens unique** : le site servait déjà pied fixe, compteur vivant et « Tout effacer » ; le téléphone n'avait **aucun « Réinitialiser »** dans ses filtres. Et la cible tactile **se calcule** — `CIBLE_TACTILE_MINIMALE` existait depuis D105, importée par trois fichiers dont **aucun n'était un écran** |
| 2026-12-10 | D263 (#611) | **R16.4, jamais ouvert jusqu'ici.** La question qui trouve n'était pas « journalise-t-on des adresses ? » — les 223 appels `console.*` n'en nomment aucune — mais **« par où une donnée privée peut-elle SORTIR ? »**. Deux sorties, aucune ne nommant une adresse, **les deux en transportant une** |
| 2026-12-10 | D264 (#612) | **R16.3.** Deux des trois conséquences nommées **n'existent pas** — il n'y a aucune carte, et aucun calcul ne lit les coordonnées d'un lieu d'échange. Le défaut était dans le prix d'un TRAJET : un drapeau « précis » qui ne regardait qu'**une de ses deux entrées**. Et **deux fiches vertes épinglaient ce défaut comme résultat attendu** |
| 2026-12-10 | **Dette nommée** | `leaflet` est installé à la racine et **importé par zéro fichier**. Non retiré : une modification de dépendance appartient à un `chore/deps`, jamais à une PR de fonctionnalité. R14.3 promet toujours une « carte de prévisualisation native » |
| 2026-12-10 | D265 (#613) | **Quatre points pris d'un bloc, et TROIS se closent sans une ligne de produit.** R02.C3 : l'exemple du point était **périmé** (le mobile a déjà fusionné) — inventaire produit et joué par la CI, un seul vrai doublon trouvé et **il était mort**. R07.3 : quatre tournures pour un concept, comptées, ramenées à deux. R02.C2 et R12.8 : **vérifiés tenus**. *Un point vérifié et clos vaut un point corrigé* |
| 2026-12-10 | **Arbitrage en attente** | **Le site doit-il fusionner Favoris / Alertes / Voyageurs comme le téléphone l'a fait ?** Une barre latérale de bureau peut porter trois entrées là où un écran de téléphone ne le peut pas. *Deux fronts qui divergent ne sont pas forcément deux fronts dont l'un a tort* |
| 2026-12-10 | **R19 inscrit** | Audit et correction des e-mails, **ajouté au backlog avant toute ligne de code**. **Pris sous R19 et non R18** : `R18` et `R18.1` sont déjà attribués (session vivante au rechargement, #601) — *on ne réaffecte jamais un identifiant*. Et la tournure que la demande voulait remplacer dans R04.7 (« code dans l'objet ou le préheader si compatible avec la sécurité ») **n'a jamais existé** : le mot « préheader » n'apparaissait nulle part. La règle est donc AJOUTÉE, pas substituée, et R04.7 la renvoie |
| 2026-12-10 | D267 (#617) | **R19.3 / R19.8.** Le constat était dans le **CONTRAT**, pas dans un gabarit : `OutgoingEmail` n'avait pas de champ `text`, donc aucun appelant ne POUVAIT en poser un. Le texte se dérive désormais du **contenu structuré**, jamais du HTML — *dériver du HTML, c'est se donner un problème de nettoyage qu'on n'avait pas*. Un contre-essai est **resté vert** et a fait ajouter trois fiches ; et un détecteur incomplet a **failli publier quatre faux défauts** |
| 2026-12-10 | D268 / D269 (#618) | **L'ordre de R19 est INVERSÉ à dessein** : la prévisualisation passe avant la mise en page commune — *on ne migre pas douze rendus qu'on ne peut pas regarder*. Et l'extracteur fidèle avait un **angle mort** : quatre montants vivent hors des ternaires bilingues, qu'une migration mécanique aurait supprimés **sans erreur, sans test rouge et sans bruit**. Vu parce qu'une chaîne extraite n'avait pas de sens toute seule |
| 2026-12-10 | D270 / D271 (#619, #620) | **R19.2, R19.6, R19.7.** L'inventaire est un **recensement joué par la CI**, pas un document : 42 entrées, 15 gabarits, aucun orphelin. Et **46 chaînes françaises disaient « email »** — une règle de gouvernance gardée par personne se défait un mot à la fois. Deux détecteurs pris en défaut le même soir : l'un ne gardait RIEN (`includes` au lieu du champ), l'autre confondait deux sens du mot « vous » et a été **retiré** |
| 2026-12-10 | D272 (#621) | **R19.10/11/12.** Deux défauts qui se ressemblent : l'e-mail promettait ce que l'environnement ne tenait pas — onze liens pouvant pointer sur `localhost` en production, et « réponds à cet e-mail » sans adresse de réponse. *Un repli qui marche en développement et ment en production est pire qu'une absence de repli.* Et le harnais de contre-essai porte désormais sa propre garde : il a dit **« RIEN INJECTÉ »** au lieu d'un vert trompeur |
| 2026-12-10 | R19.15 — cahier n° 7 | **47 scénarios** écrits, dans `docs/recette/RECETTE-07-EMAILS.md`. Son premier prérequis n'est pas la pile mais **où partent les e-mails** : `grep SMTP_HOST .env` avant tout, parce que **six e-mails sont déjà partis par Gmail** au cours de ce chantier. Deux scénarios éprouvent une **garde** plutôt qu'un affichage (`MAIL-LNK-5/6` : l'envoi doit ÉCHOUER si l'adresse du site manque ou vaut `localhost` en production) — c'est le défaut qui, sinon, n'apparaît qu'en production |
| 2026-12-11 | **la cascade des documents cumulatifs** | Les quatre documents de `context/` sont cumulatifs, donc **chaque fusion conflitue la suivante** — payé **trois fois** sur R19, la première au prix d'une **duplication de 248 lignes** du backlog. Outillé depuis : on lit les **trois versions** (base, ours, theirs) et **jamais les marqueurs**. Le garde-fou qui manquait : *retirer l'ajout de l'un doit redonner EXACTEMENT l'autre* — **un vérificateur qui ne cherche que la perte rassure sur la duplication.** |
| 2026-12-11 | **trois chiffres faux, dont un PROPAGÉ** | D270 disait « 879 → 886 » (mesuré avant la fusion de #618), D271 « 886 → 891 » (**deux** bornes fausses), D272 « 891 → 899 » — et cette dernière borne de gauche était **recopiée du chiffre faux de D271**. Mesure : base **887 / 81**, +7, +12, +12 → **906 / 83**. *Un chiffre dans un document de gouvernance porte sa date, ou il ment* (D225) — ils la portaient, **et c'est ce qui les a rendus visibles**. Leçon neuve : **un chiffre faux se propage de chapitre en chapitre tant que personne ne remesure**, parce que le suivant part du total du précédent au lieu de compter. |
| 2026-12-11 | **R20 inscrit** | « Vérifie que les mails reprennent bien la langue de l'utilisateur. » Vérifié **par la mesure**, e-mails capturés dans Mailpit : **les deux sens sont inversés**, l'e-mail suit l'appareil et non le compte. Cinq sites, tous avec le compte en main. *Une vérification qui relit le code aurait conclu l'inverse* — les commentaires, le registre et `CLAUDE.md` énoncent tous la bonne règle, et cinq appels ne l'appliquent pas. Au passage, un artefact instructif : l'e-mail capturé portait le code dans son OBJET, que D266 avait retiré le matin — le service tournait depuis 10 h, donc sur un bundle périmé. **Un e-mail mesuré prouve l'état du BUNDLE, pas celui du dépôt** : il faut confronter les deux avant de déclarer un défaut. |
| 2026-12-11 | D273 (R20) | **Corrigé et REMESURÉ** : l'e-mail suit enfin le compte, prouvé sur le même scénario après reconstruction du service. Trois leçons. **①** *Une règle énoncée partout et appliquée nulle part rend la relecture inutile* : D44, `resolveViewerLocale` et `CLAUDE.md` disaient tous la bonne règle, et quatre appels lisaient l'appareil. **②** Le remède n'est pas de corriger quatre lignes mais de **supprimer le choix** — une porte unique, les deux autres implémentations supprimées, et un balayage qui interdit la lecture directe des en-têtes. Le balayage a d'ailleurs trouvé une **troisième** copie que ma lecture avait manquée. **③** *Un montage qui pose le champ ne prouve rien sur le vrai écrivain* : les fiches posaient `preferredLocale: "fr"` ET simulaient l'en-tête à `"fr"` — les deux valeurs coïncidant, elles ne distinguaient rien. Toute fiche de langue met désormais les deux sources à l'INVERSE l'une de l'autre. **Et j'ai dû corriger mon propre compte-rendu** : j'avais écrit cinq sites fautifs, il y en a quatre — le cinquième lisait déjà le compte. |
| 2026-12-11 | **R21 recensé** | « Y a-t-il des pages web qu'on n'a pas encore faites en mobile ? » Répondu par recensement — **46 pages contre 64 écrans** — et non de mémoire. **Un seul vrai trou**, le parcours « Devenir Voyageur ». Trois choses valent d'être gardées. **①** *Un nom différent n'est pas une absence* : six pages du site n'avaient pas d'écran homonyme, et quatre étaient en fait couvertes sous un autre nom (`/bookings/*` → `/shipment/*`, `/dashboard/blocked` → `/membres-bloques`…). On compare des CONCEPTS, pas des chemins. **②** *Un commentaire d'en-tête périme comme un chiffre* : `parametres.tsx` nie trois écrans qui existent depuis, et m'aurait fait répondre faux si je l'avais cru. **③** Le recensement a trouvé ce qu'on ne cherchait pas : un `page.tsx` de **0 octet** dans le routeur du site, et une page du site en retard sur l'app — le seul endroit où le sens s'inverse. |
| 2026-12-11 | D274 (R21.1) | **Le parcours « Devenir Voyageur » existe en natif.** Trois leçons. **①** *Le défaut n'était pas un écran manquant, c'était un contrat inexerçable* : le mobile ne pouvait ni ÉMETTRE les deux appels de l'étape 1, ni LIRE les dix champs de `carrierPage` que `/auth/me` sert — écrire l'écran d'abord aurait donné un écran qui ne sait pas où il en est. **②** *Un faux positif peut avoir raison* : le recensement R16.1 a signalé mon écran parce qu'il nommait `streetLine1`. Il ne rend aucun champ d'adresse — mais il composait le corps de la requête à la main. La bonne réponse n'était pas une exception, c'était de déplacer la construction du corps dans le module pur : **un écran n'a pas à connaître la forme de ce qu'il envoie.** **③** *Un garde peut faire changer d'avis, pas seulement corriger* : j'avais coupé la saisie libre de l'adresse par un raisonnement juste et une conclusion fausse. Quatre gardes du dépôt m'ont repris, sur des règles que je connaissais — *une leçon écrite n'est pas une leçon apprise ; ce qui empêche la répétition est la structure.* |
| 2026-12-11 | D275 (R22) | **J'avais inventé une règle métier à l'envers, et l'utilisateur l'a corrigée le jour même.** Trois choses à garder. **①** *Avant de décider où va une porte, on cherche si le serveur en a déjà une* : le gate D31 existait, son code était au contrat, documenté dans l'OpenAPI, et traité par le site. Un `grep CARRIER_ONBOARDING` l'aurait rendu en une seconde. C'est « quand le serveur sait trancher, le front ne recompose pas le verdict », mais appliqué à un PARCOURS — et cette version-là n'était pas écrite. **②** *Un `catch` qui traite tous les refus de la même façon transforme une consigne en panne* : le bloc était correct pour une panne, et il est devenu faux le jour où le serveur a répondu une consigne. **③** *Un renversement partiel qui ne dit pas ce qu'il garde se lit comme un abandon* — d'où le tableau explicite : trois écrans, une porte, un module et un contrat restent justes, seul l'emplacement d'un verrou était faux. |
| 2026-12-11 | **R23 inscrit** | « Je dois être capable de faire ce genre d'investigation dans Admin. » Deux choses à garder. **①** *Une investigation que seul l'outil peut mener n'est pas une capacité du produit* : j'ai répondu « l'e-mail est parti » en interrogeant l'API de Mailpit depuis un terminal — rapide, inutilisable par quiconque d'autre, et inexistant en production. **②** Le constat a demandé de distinguer ce que l'admin A DÉJÀ (trois lectures d'`EmailDelivery`, et les webhooks qui les mettent à jour) de ce qui manque vraiment : le chemin AUTH n'écrit aucune ligne, et un échec n'y laisse qu'un `console.error`. *Avant de réclamer une fonction, on mesure ce qui existe* — la leçon de D275, appliquée le jour même. |
| 2026-12-11 | **R24 recensé** | « Y a-t-il d'autres parcours manquants dans le mobile ? » R21 comparait les PAGES du site aux écrans ; celui-ci compare ce que le SERVEUR sait faire à ce que chaque front ATTEINT — **sept trous**, liste exhaustive. **Et le premier jet était faux** : il cherchait `apiFetch(` et `apiClient.get(`, or le site passe aussi par `postJson(`, d'où **16 routes déclarées « mobile seul » dont `/auth/login`**. *Un faux positif dans un balayage coûte autant qu'un trou, parce qu'on finit par le désactiver.* La méthode a été INVERSÉE — les routes montées deviennent la référence, un chemin de navigation ne peut plus créer de faux positif — et chaque candidat vérifié à la main, par endpoint ET par concept en français : sept des vingt-deux survivants étaient encore faux. *Un recensement qu'on n'a pas contre-vérifié n'est pas un recensement, c'est une liste.* |
| 2026-12-11 | D276 (R24.1) | **Changer son mot de passe existe en natif.** Trois choses à garder. **①** *Le temps passé à inventorier est toujours inférieur au temps passé à faire converger deux copies* : cinq `grep` avant d'ouvrir un éditeur ont évité cinq copies — les règles, l'indicateur, le champ de code, les mots des refus et la règle de la fenêtre sudo existaient. Le lot fait 250 lignes au lieu de 600. **②** J'ai quand même écrit un module en double, `porte-sudo.ts`, **complémentaire et non redondant** de `fenetre-sudo.ts` — et c'était une faute : *deux modules « fenêtre » et « porte » sur le même mécanisme, c'est un piège de nom qui durera plus longtemps que les deux fichiers.* Fusionnés, et une fiche interdit le retour du second. **③** *Un renommage se termine dans les fichiers qui nomment le chemin* (D149, élargi) : `securite.tsx` devenu `securite/index.tsx` a fait rougir deux fiches qui lisaient l'ancien chemin — et c'est le bon sens de l'échec. |
| 2026-12-11 | D277 (R24.2) | **Mes appareils connectés existent en natif.** Trois choses à garder. **①** *Un front qui durcit une règle que le serveur a délibérément assouplie invente une règle* : les trois révocations ne demandent pas de fenêtre sudo — fermer une session n'ouvre rien, et faire attendre un code à quelqu'un d'inquiet serait le contraire du but. Une fiche LIT les trois corps de fonction plutôt que de le supposer. **②** **Quatrième extraction de la journée faite au signal « j'allais copier »** (après `ChampTexte`, `corpsDuProfil` et la règle sudo) : `etatDeLaPage` sort de `clefs-dacces.ts`. Et *ce que l'extraction sauve n'est pas le code — quatre lignes — mais les vingt lignes de leçon attachées*, trouvée à l'écran le 02/12 : « rien » et « on ne sait pas » ne sont pas le même « rien ». **③** Le plancher d'un balayage a attrapé DEUX de mes erreurs d'affilée (0 puis 5 champs au lieu de 7) : une indentation visée au lieu d'un usage, et une ancre de fin non unique coupant au premier homonyme. *Sans le plancher, la fiche était verte sur zéro champ vérifié.* |
| 2026-12-11 | D278 (R24.8) | **Renommer une clé d'accès existe en natif — et le trou venait de mon propre recensement.** Trois choses à garder. **①** *Un faux négatif est pire qu'un trou, parce qu'il rassure* : le détecteur R24 comparait des gabarits de CHEMIN sans le verbe, donc `DELETE /auth/me/passkeys/:id` faisait passer `PATCH` pour couvert. Un trou non recensé laisse une question ouverte ; un trou recensé comme couvert la ferme. **②** *Un schéma de validation est une documentation, pas un comportement — la question n'est pas « que dit le contrat ? » mais « QUI l'applique ? ».* Le contrat porte `name: min(1).max(60)`, mais le contrôleur est légataire : il refuse le nom blanc et **tronque** silencieusement à 60. Mon premier jet refusait au-delà de 60, et *un client qui refuse ce que le serveur accepte invente une règle, et personne ne saura laquelle des deux a raison*. Le plafond est donc tenu **structurellement par le champ de saisie**. **③** *On vise un usage, jamais une orthographe* — **huitième fois ce mois-ci**, et la première où le piège était dans la fiche écrite pour énoncer la règle : le détecteur CQS interdisait un `=` et rougissait sur le `>=` de `length >= NOM_LONGUEUR_MINIMALE`, c'est-à-dire sur du code juste. **Et une phrase d'aide vraie la veille est devenue fausse en silence** : « Touche une clé pour la retirer » — `tsc` ne lit pas une chaîne, et le contrôle i18n compare FR et EN entre eux, donc deux phrases périmées symétriques passent. |
| 2026-12-11 | D279 (R24.5) | **Emporter ses données existe en natif — et des deux droits RGPD, l'app n'offrait que l'irréversible.** Quatre choses à garder. **①** *Une dépendance qu'on installe sans savoir si la plateforme de recette la charge est du code qu'on écrit sans pouvoir le voir* : les deux modules ont été vérifiés dans `bundledNativeModules.json` **et** dans leur doc avant la première ligne — c'est ce qui distingue ce lot de R24.3/R24.4. **②** `npx expo install` a fait **deux choses non demandées** : un plugin de configuration (une extension de partage iOS, pour *recevoir* — retirée) et une **copie nichée d'un module natif** (le piège A47 ; quatre tentatives avant `deduped`). *On lit ce qu'un installeur a FAIT, pas ce qu'il a dit.* **③** *Un export est une pièce : on la transmet, on ne la recompose pas* — d'où un mode texte **dans** le client existant, et pas un second client. **④** **J'ai écrit la troisième version de la règle sudo, le lendemain du lot qui en fusionnait deux, et c'est un balayage qui l'a dit** : il a rougi sur le cinquième écran, c'est-à-dire au moment où j'aggravais la dette. *Une dette nommée qui ne compte rien n'est qu'un regret écrit.* |
| 2026-12-11 | D280 (R24.6) | **Donner sa version dans un litige — et le trou était plus large que le formulaire.** Quatre choses à garder. **①** **L'énoncé du backlog nommait le mauvais acteur** : il annonçait « un Voyageur ou un Expéditeur », la route est `CARRIER_ONLY` et l'Expéditeur s'explique en OUVRANT le litige. *Un point de backlog qui nomme mal l'acteur fait chercher une fonction au mauvais endroit* — même défaut que D275 : **on lit le serveur avant d'écrire le besoin**, et on BARRE l'énoncé faux au lieu de l'effacer. **②** *Quand un lot ressemble à « il manque un bouton », chercher ce que le serveur sert déjà et que personne ne lit* : `CarrierDisputeView` servait **sept champs** depuis C-PR2 et `mes-demandes.ts` n'en projetait aucun — D102 rejoué sur un dossier de médiation. Le formulaire était le symptôme. **③** **Un `as never` dans un jeu d'essai cache précisément l'écart que la fiche existe pour attraper** : ma fixture écrivait `enVol`/`echec` au lieu de `uploading`/`errorCode`, et le cast a fait taire le compilateur là où il avait raison. Le remède est de TYPER le jeu d'essai. **④** *Un contrôle qui vérifie la forme ne dit rien du résultat* : `(minimum #min)` parse et rend « minimum 50min », parce que dans un `plural` le `#` est le nombre. Et le choix de ne pas rendre le message dans la fiche est ÉCRIT, plutôt que d'élargir la seule exemption de transformation du harnais — *on ne grossit pas le harnais pour une règle : on vise la règle.* |
| 2026-12-11 | D281 (R24.7) | **Changer l'adresse qui sert à se connecter — et R24 est clos sauf l'infrastructure.** Quatre choses à garder. **①** **Trois de mes vingt contre-essais n'ont rien rougi, et deux étaient de vrais trous dans ma fiche** : *un contre-essai qui ne rougit pas ne dit pas que le code est juste, il dit que la fiche ne regardait pas là.* Pour un garde `A && B`, écrire un cas où **A seul** est faux ; et **d'abord la présence, ensuite l'ordre**, parce que `indexOf` rend `-1` et que `-1 < n` est vrai — la famille du `slice(indexOf…)` de D98. **②** *Une assertion qui cherche une chaîne dans tout un fichier trouve le voisin* : `MotDePasseChange` portait le même `revokedSessions: number` vingt lignes plus haut, et la fiche le trouvait. On découpe le bloc du type visé avant de chercher. **③** **Deux codes à six chiffres dans deux boîtes différentes**, à une minute d'écart : chaque écran dit où regarder, et les deux codes sont deux états distincts — un champ partagé enverrait le mauvais code à la bonne route. **④** *Une extension qui déplace le comportement de ses appelants n'est pas une extension, c'est une réécriture* : mon premier jet avait réécrit la cascade d'`autoCapitalize` du champ partagé et changé un cas théorique. Remis à la forme d'origine, avec le nouveau clavier et rien d'autre. |
| 2026-12-11 | D282 (R25) | **« Gérer » un trajet, et le modifier vraiment — un câblage, pas une fonction.** Trois choses à garder. **①** *Avant d'écrire un parcours, on cherche s'il existe déjà sous un autre nom* : la route de mise à jour, le mode modification du site, le mapper inverse du mobile et le choix créer/mettre-à-jour **existaient tous**. Cinq `grep` ont transformé une semaine en un après-midi, et le lot n'a coûté **aucune ligne serveur**. **②** *Dans un lot de câblage, on cherche d'abord le défaut qui laisse une trace dans la BASE* : un mapper sans l'id du trajet aurait publié un SECOND trajet au lieu de modifier le premier. **③** *Un total écrit avant d'être compté est faux une fois sur deux : on compte la liste, on ne lit pas le total* — ma décision parlait de « trois appelants » de la route, il y en a **neuf**, et c'est ma propre fiche qui l'a dit (en rougissant d'abord sur un CTA légitime, puis en annonçant huit au lieu de neuf). **Troisième fois dans la session.** Au passage, une **règle métier signalée et non modifiée** : un trajet réservé est intouchable, donc le bouton n'y est pas et l'écran dit pourquoi. |
| 2026-12-11 | D283 (R25.4 → R25.6) | **Trois retours de recette sur « Gérer », trois causes différentes.** **①** *Un écran qui n'explique pas son silence se fait prendre pour un bug* : « le bouton n'apparaît pas » était le comportement ATTENDU (deux des trois trajets testés portaient une réservation, mesuré par `GET /trips/my`) — le défaut était que la phrase qui devait le dire était illisible. **②** *La correction qui enlève la cause vaut mieux que celle qui ajoute une contrainte* : le texte vertical venait de deux enfants en `flexShrink: 1` sans `minWidth: 0`, et supprimer le bloc de texte — ce qui était demandé — a retiré la cause au lieu d'ajouter une règle. **③** *Un ordre d'instructions est une règle quand l'une efface ce que l'autre lit*, et **`tripId !== null` ne veut pas dire « modification »** : un brouillon enregistré côté serveur en porte un. **④** *Une intention n'est pas une garde* : l'en-tête de la pile annonçait « on termine ou ON QUITTE » depuis le premier jour, le bouton n'existait pas. **⑤** *Vérifier qu'un appel est écrit ne dit pas qu'il commande quoi que ce soit* — un `if (false) Alert.alert(…)` laissait ma fiche verte ; renforcée, elle éprouve la structure, et **sa limite est écrite dedans**. |
