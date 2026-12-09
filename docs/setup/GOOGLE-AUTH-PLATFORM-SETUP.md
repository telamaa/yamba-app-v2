# Google Auth Platform — configuration de « Continuer avec Google »

> **Portée.** Tout ce qu'il faut saisir dans la console Google Cloud pour activer la connexion
> Google sur les trois fronts de Yamba, avec la valeur exacte de chaque champ et le fichier du
> dépôt d'où elle sort. Les valeurs encore indéterminées portent la mention **« à définir »** :
> aucune n'a été inventée.
>
> **Ce document ne contient aucun secret.** Les emplacements à remplir sont notés
> `<à coller depuis la console>`. Les adresses des comptes de recette n'y figurent pas
> volontairement (consigne permanente du projet : elles ne vont ni dans le code, ni dans un
> commit, ni dans un journal — et la source Markdown de ce PDF est versionnée).

---

## 0. Lis d'abord ceci : deux points bloquent, et l'un ne se règle pas dans la console

Avant toute saisie, deux constats changent le plan de travail.

### 0.1 Android ne peut pas fonctionner avec le code actuel — ce n'est pas un problème de configuration

Le mobile obtient son jeton par `expo-auth-session` :

```
apps/mobile/src/components/auth/requete-google.tsx:29
  const [, , demander] = Google.useIdTokenAuthRequest(CLIENTS_GOOGLE);
```

Ce flux renvoie le résultat sur une **URI à schéma personnalisé**. Lu dans la source installée
(`node_modules/expo-auth-session/build/providers/Google.js:146-148`), l'URI construite est :

```
com.telama.yamba:/oauthredirect
```

Or la documentation de Google est explicite, et c'est une interdiction, pas une recommandation :

> « Custom URI schemes are no longer supported on Android and Chrome apps. »
>
> « Custom URI schemes are no longer supported due to the risk of app impersonation. »
>
> — *OAuth 2.0 for Mobile & Desktop Apps*, developers.google.com

Les schémas personnalisés sont **désactivés par défaut sur tout nouveau client Android**.
Un client Android créé aujourd'hui refusera donc ce retour, et **aucun réglage de la console
ne rend le code actuel fonctionnel sur Android**.

C'est cohérent avec l'état d'Expo : le fournisseur Google d'`expo-auth-session` est
**déprécié** (depuis le SDK 49 ; la version installée est `expo-auth-session@58.0.20`, où le
type `GoogleAuthRequestConfig` porte la mention « Deprecated: See Google authentication »).
Expo renvoie désormais vers `@react-native-google-signin/google-signin`, qui passe par les
services Google Play et **n'emploie aucun schéma personnalisé**.

**Recommandation.** Crée quand même les trois clients OAuth maintenant (ils serviront tels
quels), mets Google en service sur **le web et iOS**, et traite Android comme un lot de code
séparé : remplacer `expo-auth-session/providers/google` par la bibliothèque recommandée. Le
serveur, lui, n'a **rien** à changer — il vérifie une audience parmi une liste
(§5), quelle que soit la bibliothèque qui a produit le jeton.

### 0.2 Aucun domaine de production n'est défini dans le dépôt

La seule déclaration d'origines du dépôt est locale (`.env.example:95`) :

```
CORS_ORIGIN=http://localhost:3000,http://192.168.1.155:3000
```

`yamba.app` apparaît comme une **intention** (un lien des dictionnaires mobiles, des
fixtures WebAuthn) et `api.yamba.com` dans d'autres fixtures — deux domaines différents,
aucun configuré. Tant qu'il n'est pas tranché, les champs « domaine autorisé », « page
d'accueil », « confidentialité » et « CGU » de l'écran de consentement restent **à définir**,
et l'app ne peut pas sortir du mode Test.

---

## 1. Client OAuth « Application Web »

**Console → API et services → Identifiants → Créer des identifiants → ID client OAuth →
Type d'application : Application Web.**

| Champ de la console | Valeur à saisir |
|---|---|
| Nom | `Yamba — Web` (libre, interne) |
| Origines JavaScript autorisées | voir §1.1 |
| URI de redirection autorisés | **aucun** — voir §1.2 |

### 1.1 Origines JavaScript autorisées

Le site charge Google Identity Services et rend le bouton officiel ; le jeton revient dans un
rappel JavaScript (`apps/user-ui/src/hooks/useGoogleIdentity.ts:90`, `renderButton`).
Google exige alors des origines, et leur forme est contrainte :

> « The URI includes the scheme and fully qualified hostname only. For example,
> `https://www.example.com`. »
>
> « For local tests or development add both `http://localhost` and
> `http://localhost:<port_number>`. »
>
> — *Get your Google API client ID*, developers.google.com

Donc : schéma + nom d'hôte, **sans chemin, sans slash final**, HTTPS obligatoire sauf
`localhost`, et **jamais d'adresse IP brute** (« Hosts cannot be raw IP addresses. Localhost
IP addresses are exempted from this rule. »).

À coller, une par ligne :

```
http://localhost
http://localhost:3000
```

Et, dès que le domaine est tranché :

```
https://<domaine de production — à définir>
```

**Conséquence à connaître : la recette LAN perd Google.** Le dépôt fait tourner le site sur
`http://192.168.1.155:3000` pour les essais depuis un téléphone (`.env.example:95`). Cette
origine est une **IP brute** : Google la refusera. Le bouton Google n'est donc utilisable que
depuis `http://localhost:3000` sur le Mac. Ce n'est pas un défaut à corriger, c'est une limite
à connaître avant de chercher une panne qui n'existe pas.

> Si un environnement de recette (*staging*) est créé un jour, son origine s'ajoute ici.
> **Il n'en existe aucun aujourd'hui** dans le dépôt : ni variable, ni cible de déploiement.

### 1.2 URI de redirection autorisés : aucun, et c'est vérifié

Le brief supposait une bibliothèque à redirection (NextAuth, Passport, Supabase…). **Il n'y en
a pas** : l'implémentation est maison, par-dessus Google Identity Services, en mode fenêtre
surgissante.

```
apps/user-ui/src/hooks/useGoogleIdentity.ts:83
  window.google.accounts.id.initialize({
    client_id: clientId,
    callback: (r) => callbackRef.current(r.credential),
    ux_mode: "popup",
    itp_support: true,
  });
```

Google confirme que la redirection est l'option alternative, pas le chemin par défaut :

> « Authorized redirect URIs — optional. Credentials may be returned using a redirect to an
> endpoint you host rather than through a JavaScript callback. »

`ux_mode: "popup"` (ligne 86) étant explicite dans le code, **laisse la section vide**. Un URI de
redirection ajouté « au cas où » n'est pas neutre : il élargit la surface du client sans
qu'aucun code ne l'utilise.

### 1.3 Ce client sert-il aussi au mobile ?

Oui, il est **déclaré** côté mobile :

```
apps/mobile/src/lib/social/google.ts:16
  webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
```

`useIdTokenAuthRequest` reçoit les trois identifiants et emploie **celui de la plateforme
courante** : l'`aud` du jeton émis depuis un iPhone est le client **iOS**, pas le client web.
Le client web ne sert au mobile que lorsque l'application tourne en *web* (`Platform.OS === 'web'`).

**Aucun URI de redirection supplémentaire n'est à déclarer sur le client web pour le mobile**
— ni proxy Expo (`auth.expo.io` n'est pas utilisé : le code ne passe aucune option de proxy),
ni *deep link*. Le retour natif est porté par les clients iOS et Android, qui n'ont pas de
champ de redirection (§2, §3).

---

## 2. Client OAuth « iOS »

**Type d'application : iOS.**

| Champ de la console | Valeur à saisir |
|---|---|
| Nom | `Yamba — iOS` |
| ID de bundle | `com.telama.yamba` |
| App Store ID | *(vide — l'app n'est pas publiée)* |
| ID d'équipe | *(facultatif ; le compte développeur Apple fait foi)* |
| URI de redirection | **champ inexistant** pour ce type de client |

Source de l'identifiant (`apps/mobile/app.json:22`) :

```json
"ios": { "bundleIdentifier": "com.telama.yamba" }
```

### 2.1 L'« iOS URL scheme » : rien à coller, Expo le pose déjà

La console affiche, après création, un *iOS URL scheme* de la forme
`com.googleusercontent.apps.<identifiant inversé>`. **Ce flux ne l'utilise pas**, et il n'y a
donc aucune variable ni aucun champ à remplir avec lui.

Deux faits, lus dans les sources installées :

1. L'URI de retour est construite depuis l'**identifiant d'application**, pas depuis le
   Client ID inversé (`expo-auth-session/build/providers/Google.js:146-148`) :
   `com.telama.yamba:/oauthredirect`.
2. Expo enregistre ce schéma **automatiquement** au *prebuild*
   (`@expo/config-plugins/build/ios/Scheme.js:66-69`), et son commentaire dit pourquoi :

   ```js
   // Add the bundle identifier to the list of schemes for easier Google auth
   // and parity with Turtle v1.
   if (config.ios?.bundleIdentifier) { scheme.push(config.ios.bundleIdentifier); }
   ```

Donc : **ne touche pas à `app.json`**. Le `scheme: "yamba"` (`apps/mobile/app.json:9`) reste ce
qu'il est, et `com.telama.yamba` s'y ajoute tout seul à la construction.

> Si tu migres un jour vers `@react-native-google-signin/google-signin` (§0.1), cette
> bibliothèque **réclame** l'iOS URL scheme dans `app.json` → `ios.infoPlist.CFBundleURLTypes`.
> C'est à ce moment-là que la valeur de la console servira, pas avant.

### 2.2 Expo Go ne peut pas tester Google

Hors build autonome, `makeRedirectUri` retombe sur un lien `exp://…`
(`expo-auth-session/build/AuthSession.js:69-91` : le `native` n'est rendu que pour les
environnements `Standalone` et `Bare`). Google refuse cette forme. La limite est déjà écrite
dans le dépôt (`apps/mobile/src/hooks/use-connexion-sociale.ts:19-21`) et la documentation
d'Expo la confirme : « A development build is required (doesn't work in Expo Go) ».

**Un build de développement est donc obligatoire pour toute recette Google sur téléphone.**

---

## 3. Client(s) OAuth « Android »

**Type d'application : Android.**

| Champ de la console | Valeur à saisir |
|---|---|
| Nom | `Yamba — Android (debug)` / `Yamba — Android (EAS)` / `Yamba — Android (Play)` |
| Nom du package | `com.telama.yamba` |
| Empreinte du certificat SHA‑1 | une par client — voir §3.2 |
| URI de redirection | **champ inexistant** pour ce type de client |

Source du nom de paquet (`apps/mobile/app.json:12`) :

```json
"android": { "package": "com.telama.yamba" }
```

### 3.1 Combien de clients Android ?

**Un client par empreinte SHA‑1** : le champ n'accepte qu'une valeur, et une application signée
par un certificat inconnu du client est refusée. Il en faut donc jusqu'à trois, qui coexistent
sans se gêner :

| Client | Empreinte | Quand il sert |
|---|---|---|
| Android (debug) | certificat de débogage local | `npx expo run:android` depuis ce Mac |
| Android (EAS) | certificat du *keystore* EAS | builds `development` / `preview` / `production` d'EAS |
| Android (Play) | clé de signature d'application Google Play | après publication, quand Play resigne l'APK |

Les trois identifiants obtenus se mettent **tous** dans `GOOGLE_CLIENT_ID` côté serveur
(liste séparée par des virgules, §5) ; côté mobile, `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`
n'en porte **qu'un**, celui du build que tu fais tourner.

> Rappel du §0.1 : ces clients sont la configuration juste, mais le code actuel ne peut pas
> s'en servir sur Android tant que le flux passe par un schéma personnalisé.

### 3.2 Obtenir chaque empreinte

**Certificat de débogage local** — le *keystore* est créé par le SDK Android au premier build ;
mot de passe et alias sont des constantes publiques :

```sh
keytool -list -v \
  -keystore ~/.android/debug.keystore \
  -alias androiddebugkey \
  -storepass android -keypass android
```

L'empreinte à copier est la ligne `SHA1:` (format `AB:CD:EF:…`, 20 octets).

**Certificat des builds EAS** — depuis `apps/mobile` :

```sh
cd apps/mobile
npx eas credentials
# → Android → (profil : development / preview / production)
#   → Keystore : l'empreinte SHA-1 est affichée avec le keystore
```

**Clé de signature Google Play** — elle n'existe qu'après la première publication, et elle
n'est pas dans EAS : c'est Google qui la détient.

> « Provide SHA-1 certificate fingerprints from either your .apk build or production app
> signing key. Find these in Google Play Console under **Release > Setup > App Integrity**. »
> — *Google authentication*, docs.expo.dev

---

## 4. Écran de consentement — Branding, Audience, Accès aux données

### 4.1 Branding

| Champ | Valeur | État |
|---|---|---|
| Nom de l'application | `Yamba` | ✅ `apps/mobile/app.json` (`name`) |
| Logo | carré **120 × 120 px**, JPG/PNG/BMP, **< 1 Mo** | 🟡 aucun 120 px dans le dépôt — voir ci-dessous |
| E‑mail d'assistance | `support@yamba.app` | 🟡 défaut du dépôt (`.env.example:192`) — doit être un **compte Google** ou un **groupe Google** que tu relèves |
| Domaine autorisé | *à définir* | ⛔ aucun domaine de production |
| Page d'accueil | `https://<domaine>/fr` | ⛔ dépend du domaine |
| Politique de confidentialité | `https://<domaine>/fr/legal/privacy` | 🟡 la **page existe**, le domaine non |
| Conditions d'utilisation | `https://<domaine>/fr/legal/terms` | 🟡 la **page existe**, le domaine non |

**Les deux pages légales existent bien** :
`apps/user-ui/src/app/[locale]/(marketing)/legal/privacy/page.tsx` et `…/legal/terms/page.tsx`.
Deux précisions qui comptent pour la saisie :

- `(marketing)` est un **groupe de routes** Next : il ne paraît pas dans l'URL.
- le préfixe de langue est **obligatoire** (`apps/user-ui/src/i18n/routing.ts:14`,
  `localePrefix: "always"`). `…/legal/privacy` **sans** `/fr` ni `/en` ne répond pas. Les
  versions anglaises existent aux mêmes chemins sous `/en`.

**Logo** : le plus proche disponible est `apps/user-ui/public/brand/yamba-icon-192.png`.
Google accepte un carré plus grand (« should be square and 120px by 120px for the best display
results »), mais produire un 120 × 120 depuis `yamba-icon-512.png` donne un rendu net sans
rééchantillonnage du navigateur.

**Ordre de saisie imposé par Google**, à ne pas prendre à l'envers :

> « Add your Authorized Domains before you add your redirect or origin URIs, your homepage URL,
> your terms of service URL, or your privacy policy URL. »

Et : « The app name will be displayed on the OAuth consent screen only if your app has been
verified. » Avant vérification, c'est le domaine qui s'affiche — une raison de plus pour que le
domaine soit celui que tu veux montrer.

### 4.2 Audience

**Type d'utilisateur : Externe.** Yamba sert des membres hors organisation ; « Interne »
n'existe d'ailleurs que pour un domaine Workspace.

**Statut de publication : Test**, le temps de la recette. Google est clair sur l'effet : l'app
« will only be available to users you add to the *test users* list ». Toute adresse absente de
la liste reçoit un refus — c'est la cause la plus fréquente d'un « ça marche chez moi ».

**Utilisateurs test à ajouter** :

| À ajouter | Remarque |
|---|---|
| `<compte de recette A>` | **doit être un compte Google** — une adresse non Google ne peut pas être ajoutée |
| `<compte de recette B>` | ✅ compte Gmail, éligible |
| `<ton compte de développement>` | celui connecté au navigateur du Mac |

> Les adresses des deux comptes de recette sont volontairement absentes de ce document : la
> consigne du projet interdit de les écrire dans le code, un commit ou un journal, et la source
> Markdown de ce PDF est versionnée. Elles sont dans les notes de recette.

**Point à vérifier avant la recette** : l'un des deux comptes de recette n'est pas une adresse
Google. Il **ne pourra pas** servir à tester « Continuer avec Google » — il faut soit un second
compte Gmail, soit tester le parcours Google avec un seul compte et garder l'autre pour les
parcours par mot de passe.

Le plafond du nombre d'utilisateurs test n'est pas chiffré dans les pages de documentation
consultées ; la console l'affiche au moment de l'ajout. Aucun chiffre n'est avancé ici.

### 4.3 Accès aux données (scopes)

**Confirmé : aucun scope au-delà de l'identité.** Vérifié des deux côtés.

**Site** — aucun `scope` n'est passé à Google Identity Services
(`apps/user-ui/src/hooks/useGoogleIdentity.ts`) : le flux `id_token` ne demande que l'identité.

**Mobile** — les scopes par défaut de la bibliothèque, lus dans la source installée
(`expo-auth-session/build/providers/Google.js:17-19`) :

```
openid
https://www.googleapis.com/auth/userinfo.profile
https://www.googleapis.com/auth/userinfo.email
```

Ce sont les **formes canoniques longues** de `profile` et `email` — la console les affiche
ainsi. Les trois sont dans le groupe **non sensible**, donc :

| Scope | Classement | Vérification Google |
|---|---|---|
| `openid` | non sensible | non |
| `.../auth/userinfo.email` | non sensible | non |
| `.../auth/userinfo.profile` | non sensible | non |

**Aucune vérification Google n'est déclenchée par les scopes.** Le passage en production
restera soumis aux exigences de branding (domaine vérifié, pages légales accessibles), pas à
un examen de scopes sensibles.

Rien à ajouter dans « Accès aux données » : ces trois scopes sont proposés par défaut.

---

## 5. Côté serveur — vérification du jeton et comptes existants

### 5.1 Quelle audience le serveur attend-il ?

La route est `POST /auth/google` (`apps/auth-service/src/routes/auth.router.ts:103`). La
vérification vit dans un seul fichier (`apps/auth-service/src/services/google-token.verifier.ts`) :

```ts
export function audiencesGoogle(brut: string | undefined): string[] {
  return (brut ?? "").split(",").map((v) => v.trim()).filter((v) => v.length > 0);
}
// …
const ticket = await client.verifyIdToken({ idToken, audience: audiences });
```

**`GOOGLE_CLIENT_ID` accepte une LISTE séparée par des virgules, et il faut s'en servir.**
Google impose un identifiant client par plateforme et l'`aud` du jeton est celui qui l'a
demandé : avec une seule audience déclarée, **tout jeton venant d'un téléphone serait refusé**,
et refusé en `GOOGLE_TOKEN_INVALID` — le diagnostic « ton jeton est mauvais » pour une
configuration incomplète. L'en-tête du fichier dit exactement cela ; la remarque est de D144.

Valeur à composer (ordre indifférent ; le premier sert de « propriétaire » au client
`OAuth2Client`) :

```
GOOGLE_CLIENT_ID=<ID client WEB>,<ID client iOS>,<ID client Android EAS>,<ID client Android debug>
```

Sans la variable, le vérificateur rend `null` et le serveur répond **503
`GOOGLE_NOT_CONFIGURED`** — jamais 401. Un fournisseur non configuré n'est pas un jeton
invalide, et le site distingue les deux
(`apps/user-ui/src/components/auth/shared/GoogleSignInButton.tsx:75-77`).

### 5.2 Un compte Yamba existe déjà avec le même e‑mail : que se passe-t-il ?

**Rattachement automatique, sans question au membre** — et c'est sûr. Les quatre étapes
(`apps/auth-service/src/services/social-auth.service.ts`) :

1. jeton vérifié auprès de Google ;
2. identité déjà connue (`provider` + `sub`) → connexion ;
3. sinon, **compte existant avec le même e‑mail** → l'identité Google est rattachée à ce
   compte (ligne 161), puis connexion (`linked: true`) ;
4. sinon, nouveau compte, avec consentement CGU + confidentialité **obligatoire** (sans lui,
   réponse `CONSENT_REQUIRED` et aucun compte créé).

**Pourquoi il n'y a pas de prise de contrôle de compte possible — les deux côtés prouvent
l'adresse :**

- **Côté Google**, un e‑mail non vérifié est refusé avant tout rattachement
  (`social-auth.service.ts:126`) :

  ```ts
  if (!profile.emailVerified) {
    throw oauthError(provider, 403, "EMAIL_UNVERIFIED", …);
  }
  ```

  Réponse **403 `GOOGLE_EMAIL_UNVERIFIED`**. C'est le garde-fou décisif : sans lui, un compte
  Google à l'adresse de quelqu'un d'autre ouvrirait son compte Yamba.

- **Côté Yamba**, un compte **ne peut pas exister** avec une adresse non prouvée. Le modèle
  `User` ne porte aucun champ `emailVerified`, et il n'en a pas besoin : l'inscription garde
  les données en attente et ne crée le compte **qu'après** un code correct
  (`apps/auth-service/src/controller/auth.controller.ts` — `verifyOtp` ligne 304,
  `tx.user.create` ligne 336). Toute valeur de `emailNormalized` est donc une adresse dont la
  possession a été démontrée.

Les deux parties ayant prouvé la même adresse, le rattachement relie deux preuves de la même
personne. Une confirmation supplémentaire n'ajouterait pas de sécurité, seulement un écran.

Deux points de robustesse à connaître, déjà traités :

- deux onglets qui terminent le consentement en même temps : `emailNormalized` est **unique**,
  la base tranche, et la requête perdante se rattache au compte que l'autre vient de créer
  au lieu de rendre une erreur ;
- le rattachement est **idempotent** : la paire (`provider`, `sub`) est unique, une collision
  signifie que l'identité voulue existe déjà, donc on connecte.

---

## 6. Variables d'environnement

### 6.1 Tableau de saisie

> ⚠️ **Correction du 04/12.** Une version antérieure de ce document donnait des
> numéros de ligne « dans le `.env` ». C'était faux : **ces lignes sont celles de
> `.env.example`** (254 lignes), le fichier de référence versionné. Le vrai `.env`
> de cette machine fait **48 lignes et ne contient aucune des cinq variables** —
> il n'y a donc rien à modifier, il y a tout à **ajouter** (§6.2).

| Variable | Où la mettre | Secrète | Valeur, et où la prendre dans la console |
|---|---|---|---|
| `GOOGLE_CLIENT_ID` | `.env` à la racine — **à ajouter** (documentée en `.env.example:166`) | non | **Liste** des ID clients web + iOS + Android, séparés par des virgules. Identifiants → chaque client → « ID client » |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | idem (`.env.example:167`), et `apps/user-ui/.env.local` | non | ID client **Web** uniquement |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | idem (`.env.example:172`) | non | ID client **iOS** |
| `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` | idem (`.env.example:173`) | non | ID client **Android** du build en cours |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | idem (`.env.example:174`) | non | ID client **Web** (sert quand l'app tourne en web) |
| *Client secret Google* | — | — | **non requis** — voir §6.3 |

### 6.1 bis — Le bloc à coller dans ton `.env`

Vérifié le 04/12 : les cinq variables sont **absentes** du `.env` de cette
machine. Colle ce bloc à la fin du fichier et remplis-le depuis la console.

```sh
# ── Connexion Google (D47 · D144) ────────────────────────────────────────────
# GOOGLE_CLIENT_ID accepte PLUSIEURS audiences séparées par des virgules : web,
# iOS, Android. Avec une seule, tout jeton venant du téléphone serait refusé en
# GOOGLE_TOKEN_INVALID — le diagnostic « ton jeton est mauvais » pour une
# configuration incomplète.
GOOGLE_CLIENT_ID=
NEXT_PUBLIC_GOOGLE_CLIENT_ID=
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=
EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID=
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=
```

Tant qu'elles sont vides, rien ne casse : le serveur répond **503
`GOOGLE_NOT_CONFIGURED`**, le site affiche un bouton inerte, et le téléphone
déclare Google **indisponible** au lieu de planter.

**Où se lit le `.env` racine, et pourquoi c'est lui** : Nx fusionne le `.env` de la racine avec
un éventuel `.env` de projet, et `npx nx start @yamba-app/mobile` charge **le `.env` racine**,
pas celui d'`apps/mobile` (mesuré, noté dans `.env.example:169-171`). Les cinq variables vont
donc **toutes** à la racine.

**Production** : les mêmes noms, chez l'hébergeur du site (variables de build pour les
`NEXT_PUBLIC_*`, qui sont incorporées au bundle au moment du build) et chez celui du serveur
pour `GOOGLE_CLIENT_ID`. Pour les builds mobiles, les `EXPO_PUBLIC_*` se déclarent dans EAS
(`eas env:create`, ou le tableau de bord EAS) — elles sont incorporées au bundle, donc
publiques par construction.

### 6.2 `.env.example` : à jour côté racine, incomplet côté site

- **`.env.example` (racine)** : ✅ les cinq variables y sont, documentées, lignes 156-174.
  Rien à ajouter.
- **`apps/user-ui/.env.example`** : 🟡 il ne mentionne **pas** `NEXT_PUBLIC_GOOGLE_CLIENT_ID`,
  alors que le commentaire de la racine dit que « les deux valeurs publiques vont aussi dans
  `apps/user-ui/.env.local` ». Quelqu'un qui part de ce fichier pour monter le site n'aura pas
  le bouton Google.

Ligne à ajouter dans `apps/user-ui/.env.example` (hors périmètre de ce document, qui ne
modifie aucun code) :

```
# D47 — Connexion Google : l'ID client « Application Web » de la console Google Cloud.
# Vide = bouton inerte « bientôt disponible », jamais une erreur.
NEXT_PUBLIC_GOOGLE_CLIENT_ID=
```

**Les `.env` sont bien ignorés par git** (`.gitignore:55-59`) :

```
.env
.env.*
.env.local
!.env.example
!.env.*.example
```

### 6.3 Aucun client secret n'est à protéger, parce qu'il n'y en a pas

Vérifié : `GOOGLE_CLIENT_SECRET` n'existe **nulle part** dans le dépôt, et les seules
occurrences de `client_secret` sont celles de Stripe. C'est la conséquence normale du flux
retenu : le site et le mobile demandent un **jeton d'identité** (`id_token`), signé par Google
et vérifiable par sa clé publique. Aucun échange de code contre un jeton, donc aucun secret.

Le contrôle demandé (« le secret n'est jamais exposé côté client ») est donc satisfait par
construction. **Ne crée pas de secret** pour le client web : un secret inutilisé est un secret
à faire fuir.

Et les identifiants clients, eux, sont **publics par nature** : `NEXT_PUBLIC_*` et
`EXPO_PUBLIC_*` sont incorporés aux bundles, ce qui est correct — un ID client n'autorise rien
à lui seul ; ce sont les origines, le bundle ID et l'empreinte SHA‑1 qui autorisent.

---

## 7. Commandes

**Empreinte SHA‑1 du certificat de débogage**

```sh
keytool -list -v \
  -keystore ~/.android/debug.keystore \
  -alias androiddebugkey \
  -storepass android -keypass android
```

**Empreinte SHA‑1 du certificat EAS**

```sh
cd apps/mobile
npx eas credentials
# Android → profil → Keystore
```

**Build de développement (obligatoire pour tester Google sur téléphone)**

```sh
cd apps/mobile
npx eas build --profile development --platform ios
npx eas build --profile development --platform android
```

**Lancer la pile locale pour la recette**

```sh
npm run dev                # les six services
npx nx dev user-ui         # le site, port 3000
bash scripts/smoke-services.sh
```

**Vérifier qu'une variable est bien arrivée dans le bundle du site**

```sh
npx nx build user-ui
grep -r "apps.googleusercontent.com" apps/user-ui/.next/static | head -3
# ⚠️ `nx build` réécrit apps/user-ui/next-env.d.ts : vérifie `git status --short` après.
```

---

## 8. Ce qui manque ou bloque

| # | Constat | Gravité | Recommandation |
|---|---|---|---|
| 1 | **Android : schéma d'URI personnalisé refusé par Google.** Le code passe par `com.telama.yamba:/oauthredirect` ; Google ne le supporte plus et le désactive par défaut sur les nouveaux clients. | ⛔ bloquant | Lot de code à part : remplacer `expo-auth-session/providers/google` par `@react-native-google-signin/google-signin`. Le serveur ne change pas. |
| 2 | **Aucun domaine de production.** `CORS_ORIGIN` ne connaît que `localhost` et une IP LAN ; `yamba.app` et `api.yamba.com` cohabitent dans des fixtures sans qu'aucun soit configuré. | ⛔ bloquant pour la production | Trancher le domaine, le vérifier dans la Search Console (Google exige un domaine **possédé** pour les domaines autorisés), puis remplir accueil / confidentialité / CGU. |
| 3 | **La recette LAN ne peut pas tester Google.** `http://192.168.1.155:3000` est une IP brute, irrecevable comme origine. | 🟡 limite | Tester Google depuis `http://localhost:3000` sur le Mac ; garder le LAN pour les parcours qui n'en dépendent pas. |
| 4 | **Expo Go ne peut pas tester Google** (schéma `exp://` refusé). | 🟡 limite connue | Build de développement EAS, déjà prévu par `eas.json` (profil `development`). |
| 5 | **Un des deux comptes de recette n'est pas un compte Google** : il ne peut pas être ajouté comme utilisateur test. | 🟡 | Prévoir un second compte Gmail pour la recette à deux comptes. |
| 6 | **`apps/user-ui/.env.example` ne cite pas `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.** | 🟡 | Ajouter la ligne proposée en §6.2. |
| 7 | **Aucun logo 120 × 120.** Le plus proche est `yamba-icon-192.png`. | ⬜ cosmétique | Exporter un 120 × 120 depuis `yamba-icon-512.png`. |
| 8 | **Trouvé en passant, hors sujet Google** : les dictionnaires mobiles pointent `https://yamba.app/fr/legal/charte-expediteur`, or seules les routes `legal/privacy` et `legal/terms` existent. Ce lien mènera à un 404. | 🟡 | À traiter dans un lot « liens légaux », avec le choix du domaine. |

**Ordre de travail conseillé.** ① Créer les trois clients et remplir les origines de §1.1 ;
② mettre `GOOGLE_CLIENT_ID` en liste et les quatre variables publiques ; ③ recetter le site sur
`localhost:3000` ; ④ build de développement iOS et recetter iOS ; ⑤ ouvrir le lot Android ;
⑥ trancher le domaine et préparer le passage en production.

---

## 9. Checklist de recette

**Préalables**

- [ ] Les trois clients OAuth sont créés (web, iOS, Android) et leurs ID relevés
- [ ] `GOOGLE_CLIENT_ID` contient **tous** les ID clients, séparés par des virgules
- [ ] `NEXT_PUBLIC_GOOGLE_CLIENT_ID` = ID client web
- [ ] `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` / `_ANDROID_` / `_WEB_` renseignées dans le `.env` **racine**
- [ ] Écran de consentement : Externe, statut Test, utilisateurs test ajoutés
- [ ] `http://localhost` **et** `http://localhost:3000` sont dans les origines autorisées
- [ ] Les six services et le site tournent (`npm run dev`, `npx nx dev user-ui`)

**Site (localhost:3000)**

- [ ] Le bouton Google s'affiche (et non « bientôt disponible » : ce libellé signifie `NEXT_PUBLIC_GOOGLE_CLIENT_ID` absente)
- [ ] **Compte Google inconnu de Yamba** → l'écran de consentement CGU/confidentialité s'affiche, puis le compte est créé et la session ouverte
- [ ] **Compte Google déjà lié** → connexion directe, sans consentement redemandé
- [ ] **Adresse déjà titulaire d'un compte Yamba par mot de passe** → rattachement et connexion, sans création de doublon
- [ ] **Compte Google hors liste des utilisateurs test** → refus de Google (et non une erreur Yamba)
- [ ] Après `GOOGLE_CLIENT_ID` vidée côté serveur → le site dit « indisponible » (503 `GOOGLE_NOT_CONFIGURED`), jamais « jeton invalide »
- [ ] La session survit à un rechargement, et la déconnexion la ferme

**iOS (build de développement)**

- [ ] Le bouton Google est présent sur `login` **et** sur `register`
- [ ] Le navigateur système s'ouvre, le retour revient dans l'app
- [ ] Un compte créé sur iOS se connecte ensuite **sur le site** avec le même e‑mail
- [ ] Annuler la feuille Google ne laisse pas l'écran en attente (état « annulé »)
- [ ] Sans `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` → le bouton se déclare **indisponible** et l'écran de connexion **ne plante pas**

**Android (build de développement)**

- [ ] ⛔ Attendu en échec tant que le lot §0.1 n'est pas fait — consigner le message exact
- [ ] L'écran de connexion s'affiche malgré tout (le garde de `requete-google.tsx` fait son travail)
- [ ] Sans `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID` → bouton indisponible, pas de plantage

**Transverse**

- [ ] Les e‑mails du compte créé par Google arrivent dans la langue de son `preferredLocale`
- [ ] `git status --short` est propre (aucun `.env` suivi, `next-env.d.ts` non modifié)

---

## 10. Sources

**Documentation Google**

- [OAuth 2.0 for Mobile & Desktop Apps](https://developers.google.com/identity/protocols/oauth2/native-app) — schémas d'URI personnalisés non supportés sur Android ; IP brutes interdites hors localhost
- [Get your Google API client ID](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid) — origines JavaScript obligatoires, forme exacte, redirections facultatives en mode popup
- [Configurer l'écran de consentement OAuth](https://support.google.com/cloud/answer/10311615) — logo 120 × 120 / < 1 Mo, ordre de saisie des domaines autorisés
- [Statut de publication](https://support.google.com/cloud/answer/13461325) — mode Test réservé aux utilisateurs de la liste

**Documentation Expo**

- [AuthSession (SDK 58)](https://docs.expo.dev/versions/v58.0.0/sdk/auth-session/) — fournisseur Google **déprécié**
- [Google authentication](https://docs.expo.dev/guides/google-authentication/) — build de développement obligatoire ; SHA‑1 dans Play Console → Release > Setup > App Integrity
- [App signing / managed credentials](https://docs.expo.dev/app-signing/managed-credentials/) — `eas credentials`

**Sources installées, lues dans `node_modules`** (elles décrivent le code réellement exécuté,
et primeraient sur la documentation en cas de divergence)

- `expo-auth-session/build/providers/Google.js:17-19` — scopes par défaut
- `expo-auth-session/build/providers/Google.js:146-148` — URI de retour native
- `expo-auth-session/build/AuthSession.js:69-91` — `makeRedirectUri` et le repli `exp://`
- `@expo/config-plugins/build/ios/Scheme.js:66-69` — le bundle ID ajouté aux schémas iOS
- `@expo/config-plugins/build/android/Scheme.js:61-81` — côté Android, **seul** `scheme` est ajouté

**Fichiers du dépôt cités**

| Fichier | Ce qu'il donne |
|---|---|
| `apps/mobile/app.json:9,12,22` | `scheme`, `package`, `bundleIdentifier` |
| `apps/mobile/eas.json` | profils de build, `appVersionSource: remote` |
| `apps/mobile/src/lib/social/google.ts:13-17` | les trois variables publiques |
| `apps/mobile/src/components/auth/requete-google.tsx:29` | `useIdTokenAuthRequest` |
| `apps/mobile/src/hooks/use-connexion-sociale.ts:19-21` | la limite Expo Go, déjà écrite |
| `apps/user-ui/src/hooks/useGoogleIdentity.ts:70,86` | `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, `ux_mode: "popup"` |
| `apps/user-ui/src/i18n/routing.ts:14` | `localePrefix: "always"` |
| `apps/auth-service/src/routes/auth.router.ts:103` | `POST /auth/google` |
| `apps/auth-service/src/services/google-token.verifier.ts` | audiences multiples, `verifyIdToken` |
| `apps/auth-service/src/services/social-auth.service.ts:126,161` | e‑mail vérifié exigé, rattachement |
| `apps/auth-service/src/controller/auth.controller.ts:304,336` | code vérifié **avant** création du compte |
| `.env.example:95,156-174,192` | `CORS_ORIGIN`, bloc Google, e‑mail support |
| `.gitignore:55-59` | les `.env` sont ignorés |
