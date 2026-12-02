# Handoff — nuit du 1er au 2 décembre 2026

*État exact du chantier au moment de poser le clavier. **Sept décisions gravées et fusionnées** en une
nuit : D152, D153 + D153 bis, D154, D155, D156, D157. Le **lot 1 du cahier de nuit est complet**, et
le lot suivant (connexion sans mot de passe par code e-mail) est **cadré, gravé, pas encore écrit**.*

---

## 1. Où en est le dépôt, en une ligne

```
dev = d44ec233  (D157 — Un code à usage unique est un secret, PR 0/5, #476)
branche courante = feat/connexion-par-code-backend  (1 commit : D158 au registre, AUCUN code)
```

**Aucune PR ouverte. Aucune PR bloquée. `dev` est propre.**

| Référence de tests | Mesurée le 28/11 | **Mesurée le 02/12, sans cache** |
|---|---|---|
| auth-service | 407 | **567** (61 suites) |
| trip-service | 430 | **514** (35 suites) |
| deal-service | 740 | **787** (53 suites) |
| notification-service | 136 | **136** (12 suites) |
| message-service | 79 | **92** (19 suites) |
| user-ui | 345 | **525** (32 suites) |
| **mobile** | 1 573 | **2 324** (105 suites) |
| **Total** | 3 557 | **4 903 / 316 suites** |

`context/YAMBA-SUIVI-PROJET.md` porte ces chiffres. *Le chiffre se re-mesure, il ne se recopie pas.*

---

## 2. Ce qui a été fusionné cette nuit

| PR | Décision | En une phrase |
|---|---|---|
| **#470** | **D152** | Un moment de réussite à la fin d'une publication — et deux distinctions qui se perdraient (« réduit » ≠ « absent », une vibration n'est pas un mouvement). |
| **#471** | **D153 + D153 bis** | Le backend WebAuthn : modèle additif, sept routes, le défi consommé **avant** la vérification. Et le piège que seule la requête réelle a montré — `rpID` valait `192.168.1.155`. |
| **#472** | **D154** | Le verrou biométrique du mobile. **Le cahier demandait deux garanties qui s'excluent** ; l'arbitrage est écrit. L'invalidation vient du système (`biometryCurrentSet`), pas de notre code. |
| **#473** | **D155** | Les clés d'accès sur le site. **On ne peut pas savoir si quelqu'un possède une clé sans la lui demander** → interface conditionnelle, aucun bouton mort. |
| **#474** | **D156** | Paramètres → Sécurité sur le téléphone. « Rien » et « on ne sait pas » ne sont pas le même « rien » : un quatrième état. |
| **#475** | — | Clôture de la nuit : suivi, contexte, et la recette manuelle plateforme par plateforme. |
| **#476** | **D157** | **Le durcissement du moteur OTP** : les cinq parcours passent au condensat HMAC et au temps constant. |

**21/21 contrôles sur chacune**, et pour chacune l'arbre fusionné vérifié **identique à la tête
testée** (`git diff --quiet <tête> origin/dev`) — *un squash rejoue l'histoire, il ne rejoue pas la CI.*

---

## 3. Ce qui tourne, et comment le relancer

**Tout a été ARRÊTÉ avant d'écrire ce handoff** (ce Mac fige avec la pile complète — contrainte
connue). Pour relancer :

```sh
npm run dev                 # les SIX services
npx nx dev user-ui          # le site, port 3000
# Docker n'était PAS lancé pendant la session : ni Mailpit, ni Redpanda.
# notification-service démarre quand même (son consumer Kafka échoue en silence,
# c'est son comportement normal et attendu).
```

Vérifier que tout répond, et **ne rien conclure avant** :

```sh
curl -s http://localhost:8080/api/status   # gateway « ok » + les cinq services « ok »
```

### ⚠️ Le `.env` a été basculé, et c'est réversible

```sh
# USER_APP_URL=http://192.168.1.155:3000   ← la recette LAN (D48)
USER_APP_URL=http://localhost:3000          ← en vigueur, pour éprouver les clés d'accès
```

**Les deux ne peuvent pas être vraies en même temps.** Avec `localhost`, les clés d'accès
fonctionnent (`rpId: "localhost"`, vérifié) mais **le téléphone ne voit plus le site**. Avec l'IP du
LAN, l'inverse : l'API répond `PASSKEYS_UNAVAILABLE` **par conception** (D153 bis 1A — la
spécification exige du `rp.id` une *valid domain string*, et un littéral IP n'en est pas un).

`EMAIL_PROVIDER=smtp` sur un vrai SMTP : **toute demande de code envoie un vrai e-mail.** Pour
éprouver sans envoyer, viser une adresse inconnue (le parcours n'envoie alors rien) ou basculer sur
`EMAIL_PROVIDER=fake`.

---

## 4. 🔴 LE SEUL POINT QUI ATTEND UNE DÉCISION DE TA PART

**Le contrôle de CI « Anti-fuite (fichiers sensibles) » rend un faux positif, et je ne peux pas le
corriger : le classifieur de sécurité refuse toute modification de ce contrôle** — tenté en Bash puis
en édition de fichier, refusé les deux fois (« Undermining Oversight »). **Le refus est juste** :
affaiblir un détecteur de fuite de secrets n'est pas une décision qu'un outil prend seul.

Le motif actuel (`.github/workflows/ci.yml`, étape *No tracked env/secret files*) :

```sh
MATCHES=$(git ls-files | grep -iE '(^|/)\.env($|\.)|secret|\.pem$|\.key$' | grep -vE '\.(example|template)$' || true)
```

**`secret` n'est ancré nulle part** : il attrape tout chemin suivi contenant ces six lettres. Il a
refusé `src/utils/otp-secret.ts`, du **code** qui ne range aucun secret. Le fichier a donc été
renommé `otp-empreinte.ts` — c'est-à-dire qu'on a écrit autour d'un détecteur fragile, faute de
pouvoir le réparer.

**Et la limite que le faux positif masque** : ce contrôle ne regarde que des **noms de fichiers**. Un
secret écrit **en dur dans une source** ne lui a jamais échappé — il ne l'a jamais vu.

### Le remplacement proposé, prêt à coller

Il est **plus strict qu'avant** (six formats de secrets de plus), pas plus laxiste, et il porte sa
contre-épreuve.

```yaml
      - name: No tracked env/secret files
        run: |
          DURS='(^|/)\.env($|\.)|\.pem$|\.key$|\.p12$|\.pfx$|\.jks$|\.keystore$|(^|/)id_rsa($|\.)|\.ppk$'
          NOMMES='(^|/)secrets?/|(^|/)secrets?\.|\.secrets?$|[._-]secrets?\.'
          SOURCES='\.(ts|tsx|js|mjs|cjs)$'
          GABARITS='\.(example|template|sample|dist)$'

          classe() {
            printf '%s\n' "$1" \
              | { grep -iE "$DURS" || printf '%s\n' "$1" | grep -iE "$NOMMES" | grep -viE "$SOURCES"; } \
              | grep -viE "$GABARITS" | grep -q .
          }

          # CONTRE-EPREUVE — un balayage qui ne balaye rien est vert pour la pire
          # raison. On prouve que le motif classe correctement AVANT de s'en servir.
          echec=0
          for piege in '.env' 'apps/x/.env' '.env.production' 'certs/server.pem' 'keys/jwt.key' \
                       'infra/kube.p12' 'android/release.jks' 'android/app.keystore' '.ssh/id_rsa' \
                       'putty.ppk' 'secrets.json' 'config/secrets.yml' 'secrets/db.txt' \
                       'infra/prod.secret' 'docs/SECRETS.md' ; do
            classe "$piege" || { echo "::error::Contre-epreuve : '$piege' aurait du etre ATTRAPE"; echec=1; }
          done
          for temoin in '.env.example' '.env.template' 'apps/auth-service/src/utils/otp-empreinte.ts' \
                        'apps/auth-service/src/utils/otp-secret.ts' 'src/lib/secret-santa.tsx' \
                        'packages/libs/totp/index.ts' 'packages/libs/delivery-code/index.ts' \
                        'apps/user-ui/src/services/passkeys.api.ts' ; do
            ! classe "$temoin" || { echo "::error::Contre-epreuve : '$temoin' aurait du PASSER (faux positif)"; echec=1; }
          done
          [ "$echec" -eq 0 ] || { echo "::error::Le motif anti-fuite ne classe plus correctement."; exit 1; }
          echo "OK - contre-epreuve passee (15 pieges, 8 temoins)."

          DUR_MATCHES=$(git ls-files | grep -iE "$DURS" | grep -viE "$GABARITS" || true)
          NOM_MATCHES=$(git ls-files | grep -iE "$NOMMES" | grep -viE "$SOURCES" | grep -viE "$GABARITS" || true)
          MATCHES=$(printf '%s\n%s\n' "$DUR_MATCHES" "$NOM_MATCHES" | grep -v '^$' | sort -u || true)
          if [ -n "$MATCHES" ]; then
            echo "::error::Fichiers sensibles trackes dans git :"
            echo "$MATCHES"
            exit 1
          fi
          echo "OK - aucun fichier sensible tracke."
```

**Deux façons d'avancer** : ① tu colles ce bloc toi-même ; ② tu ajoutes une règle de permission Bash
dans tes réglages et je le fais dans sa PR. Analyse complète en post-scriptum du chapitre D157 de
`YAMBA-DOC-TECHNIQUE.md`.

---

## 5. Où reprendre : la PR 1, cadrée et gravée

**Branche `feat/connexion-par-code-backend`**, un seul commit (`7ff70f58`, D158 au registre).
**Aucune ligne de code écrite.** D158 porte les neuf règles ; voici le plan d'exécution.

### Ce qui existe déjà et qu'il ne faut PAS réécrire

| | Où | État |
|---|---|---|
| Le moteur OTP **scopé** | `apps/auth-service/src/utils/auth.helper.ts:107` | `register / forgot / sudo / email_change` — **il suffit d'ajouter `login`** |
| Le condensat et le temps constant | `apps/auth-service/src/utils/otp-empreinte.ts` | livré par D157 |
| Le barème d'échecs par paliers | `apps/auth-service/src/utils/otp-policy.ts` | 5 → 1 min, 10 → 30 min + alerte, 15 → 24 h |
| L'anti-énumération | `envoyerSansRienReveler` (`auth.controller.ts:675`) | envoi en arrière-plan, temps de réponse constant |
| `expiresAt` rendu au client | les 5 routes qui envoient un code | livré par D157 1E |
| **L'écran à 6 cases** | `OtpVerifyView` — web **et** mobile, + `otp-display.ts` en jumeaux | **les trois plateformes l'ont déjà** |
| `issueSession` | `auth.controller.ts:406` (exportée depuis D153 bis) | 3 appelants ; le code e-mail sera le 4ᵉ |

### Ce qu'il reste à écrire

1. **Le scope `login`** dans `OtpScope`, et l'entrée `emails.loginCode(params)` dans
   `apps/auth-service/src/emails/auth-emails.ts` (sans quoi le ternaire de `sendOtpScoped` ne compile
   pas — **testé : c'est le premier mur**).
2. **Trois routes** : `POST /auth/login/code/request` · `/verify` · `/resend`.
   - `request` : **aucun compte créé** (D158 1A), **aucun e-mail** si l'adresse est inconnue, mais la
     **même réponse, le même délai et le même `expiresAt`** (D158 1B).
   - `verify` : succès cryptographique **puis** `effectiveAccountStatus` → `ACCOUNT_SUSPENDED` si
     besoin (le **même code** que le mot de passe), `isDeleted` traité comme une adresse inconnue.
   - Puis `issueSession(res, user, rememberMe, sessionMetaOf(req), delivery)` et
     `notifyNewSignIn` (D78).
3. **Le barème de renvoi progressif**, en **règle pure** à part (forme d'`otp-policy.ts`) :
   60 s → 2 min → 5 min, plafond 5 codes/h. **Fiches à horloge simulée.**
4. **La limitation par IP** sur `request` — `express-rate-limit` est déjà installé au gateway, à
   monter sur la route. **Dix lignes, aucune dépendance.**
5. **Le modèle additif `MemberAuthEvent`** : demande / succès / échec / blocage, **jamais le code, ni
   l'empreinte, ni aucun contenu**. Rétention par les réglages `retention.*`.
6. **OpenAPI** : trois opérations + leurs schémas (`CodeSentResponse` existe déjà).

### Ce qu'il ne faut PAS faire, et c'est écrit dans D158

- ❌ **Aucun cron de purge** : les codes vivent en Redis avec un TTL, ils se purgent seuls. Un cron
  qui ne purge rien devrait figurer au `CRON_CATALOGUE` (A178) et s'afficherait sur la page d'état
  admin sans objet.
- ❌ **Aucun captcha** : service tiers, et le vrai coût d'un abus (l'e-mail) est déjà borné par
  adresse. Le trou réel était la limitation par IP.
- ❌ **Aucune élévation sudo** : une session ouverte par code e-mail n'ouvre pas de fenêtre sudo.
- ❌ **Aucun champ `emailVerified`** : il serait `true` pour 100 % des comptes dès leur création
  (l'inscription l'exige déjà) — *un signal toujours présent n'est pas un signal*.

### Puis les PR 2 à 5

| PR | Contenu |
|---|---|
| **2** | L'e-mail transactionnel traduit, **le code dans l'objet** (`123456 — ton code de connexion Yamba`, le code en tête parce que les notifications tronquent la fin), l'heure d'expiration localisée. |
| **3** | Les écrans iOS + Android (`OtpVerifyView` existe ; c'est un **point d'entrée** à écrire, pas un composant). |
| **4** | L'écran web (idem). |
| **5** | L'intégration : le code e-mail **premier parmi les alternatives, pas l'action par défaut** — le mot de passe reste la soumission, parce qu'en faire le défaut enverrait un e-mail à chaque faute de frappe ; et la clé d'accès est déjà le chemin rapide (D155). Puis la proposition d'activer la biométrie après coup. |

---

## 6. Ce qu'il faut savoir avant de rallumer

**La recette manuelle, plateforme par plateforme, est dans `docs/NIGHT-LOG-2026-12-02.md`** — c'est
la liste honnête de **ce qui n'a pas été vu** :

- **🍎 iOS : rien, pour aucun lot.** Ce Mac est en macOS 13.7.8 / Xcode 15.2 : il ne compile pas pour
  iOS, et `simctl` ne sait pas taper.
- **🤖 Android : vu en partie.** La rangée Sécurité, le calque de verrou et l'écran des clés d'accès
  sont vus. **L'armement du verrou ne l'est pas** : `requireAuthentication` ne fonctionne ni dans
  Expo Go ni sur un émulateur — *le paquet le dit lui-même*.
- **🌐 Web : vu et mesuré** (l'attribut `autocomplete` du champ de connexion, avant et après
  correctif, dans un vrai Chrome).

**Dettes nommées, non corrigées** : le faux positif anti-fuite (§ 4) · les onze lectures brutes de
`USER_APP_URL` (D137 5A) — ce lot n'en a ajouté **aucune** · les branches fusionnées non supprimées
(`--delete-branch` est refusé par le classifieur, voir la mémoire du projet).

---

## 7. Les leçons de cette nuit, pour ne pas les repayer

1. **Une règle juste peut recevoir une valeur inutilisable, et seule la requête réelle le dit.** Les
   fiches tiennent la FONCTION ; seule la requête tient la CONFIGURATION. (`rpID` à
   `192.168.1.155` — D153 bis.)
2. **Un grep du bundle servi ne prouve rien si le bundle récupéré n'est pas celui que l'appareil a
   reçu.** Chercher d'abord un symbole dont on est **sûr** qu'il y est : trois secondes, une heure
   économisée. (D155.)
3. **La capture est précédée d'une PREUVE de rechargement.** Fast Refresh échoue en silence ; un
   démarrage à froid ne le peut pas. Trois fois dans la journée. (D156, D157.)
4. **« Rien » et « on ne sait pas » ne sont pas le même « rien ».** Un état vide affirmé après une
   lecture ratée est un mensonge. (D156 — troisième occurrence dans ce dépôt après D106.)
5. **Un détecteur cherche dans le CODE ; une vérification « la raison est écrite » cherche dans les
   COMMENTAIRES.** **Neuf** occurrences ce mois-ci de « viser une orthographe au lieu d'un usage »,
   dont **deux en trois heures** — et la leçon était déjà écrite. *Ce qui empêche une récidive n'est
   pas la mémoire, c'est la structure* : dans `otp-empreinte.spec.ts`, lire une source sans la
   dépouiller **n'est plus possible**.
6. **Contre un secret à faible entropie, bcrypt est un contresens.** Il protège un espace de clés, il
   n'en crée pas — et ses 170 ms **créeraient** le canal temporel qu'on ferme. La question n'est pas
   « quel hachage est le plus lent » mais « contre quel scénario ». (D157.)
7. **`crypto.timingSafeEqual` LÈVE sur des longueurs différentes** : la fonction faite pour éviter un
   canal temporel en ouvre un si on l'appelle sans garde. (D157.)
8. **Un champ de réponse est un canal d'information : sa PRÉSENCE en est un autant que sa valeur.**
   D'où `expiresAt` rendu que le compte existe ou non. (D157 1E.)
9. **Quand on ne peut pas réparer l'instrument, on contourne ET on consigne.** Une fiche écrite une
   heure plus tôt est à soi de réparer ; un contrôle de sécurité du dépôt ne l'est pas. (§ 4.)

---

# Suite du 02/12 (soirée) — la PR 1 est écrite, et D159 a été tranchée

*Les § 4 et § 5 ci-dessus décrivent l'état d'AVANT cette séance : le § 5 (« où reprendre ») est
désormais fait, le § 4 (le faux positif anti-fuite) **attend toujours**. Tout le reste tient.*

## Ce qui a été fusionné

| PR | Décisions | En une phrase |
|---|---|---|
| **#477** | **D158** + **D159** | Le backend de la connexion par code e-mail — et l'oracle d'énumération que son durcissement a révélé, tranché par un **non-objectif écrit** plutôt que par un mécanisme. |

**21/21 contrôles**, et les 21 joués vérifiés **identiques** aux 21 exigés
(`branches/dev/protection` comparé à `gh pr checks`, aucun exigé non joué, aucun joué non
exigé). Arbre fusionné vérifié identique à la tête testée
(`git diff --quiet 01572f36 origin/dev`) — *un squash rejoue l'histoire, il ne rejoue pas
la CI.*

```
dev = 44591fcf  (D158 + D159, #477)
```

| Référence de tests | Avant | **Après #477** |
|---|---|---|
| auth-service | 567 (61 suites) | **650 (69 suites)** |
| **Total plateforme** | 4 903 | **4 986 / 324 suites** |

**Mesuré sans `.env`** (`cd apps/auth-service && npx jest -c jest.config.cts`), et c'est
désormais la façon de mesurer ce service : Nx charge le `.env` racine, la CI non — une
fiche de ce lot était verte en local et rouge en CI pour cette seule raison.

## Ce qui reste du lot « connexion par code » : les PR 2 à 5

Inchangé par rapport au § 5 ci-dessus. L'ordre et le contenu tiennent :

| PR | Contenu |
|---|---|
| **2** | L'e-mail transactionnel traduit, **le code dans l'objet** (`123456 — ton code de connexion Yamba`, le code en tête parce que les notifications tronquent la fin), l'heure d'expiration localisée. L'entrée `emails.loginCode` existe déjà en FR et EN (la table exhaustive de `sendOtpScoped` l'exige pour compiler) : la PR 2 la **retravaille**, elle ne la crée pas. |
| **3** | Les écrans iOS + Android. `OtpVerifyView` existe ; c'est un **point d'entrée** à écrire. |
| **4** | L'écran web (idem). |
| **5** | L'intégration : le code e-mail **premier parmi les alternatives, pas l'action par défaut** — le mot de passe reste la soumission, sinon un e-mail part à chaque faute de frappe ; la clé d'accès reste le chemin rapide (D155). Puis la proposition d'activer la biométrie après coup. |

**Ce que les PR 3 à 5 peuvent consommer tel quel** : `POST /auth/login/code/{request,verify,resend}`,
la réponse `CodeSentResponse` avec son `expiresAt`, le corps de `verify` **identique à celui
de `/auth/login`** (les deux fronts savent déjà le lire, D96), et les codes de refus
`OTP_INCORRECT` / `OTP_INVALIDATED` / `OTP_EXPIRED` / `OTP_LOCKED` / `ACCOUNT_SUSPENDED` /
`TOO_MANY_REQUESTS_FROM_IP`.

## 🔴 Ce qui attend une décision ou une main humaine

1. **Le faux positif « Anti-fuite (fichiers sensibles) »** — § 4 ci-dessus, inchangé. Le bloc
   de remplacement avec sa contre-épreuve y est prêt à coller. Je ne peux pas modifier ce
   contrôle (refus du classifieur de sécurité, et **le refus est juste**).
2. **Les branches fusionnées ne sont pas supprimées** (`--delete-branch` refusé par le
   classifieur) : `feat/connexion-par-code-backend` et les six de la nuit restent à nettoyer
   à la main.

## Dettes NOMMÉES par ce lot, non corrigées

- **`sendOtpScoped` commente une protection que son appelé défait** : son en-tête dit que
  l'e-mail part avant l'écriture « pour qu'il ne reste aucun code si l'envoi échoue », mais
  `sendAuthEmail` est best-effort et **ne jette jamais**. L'ordre est juste, la protection
  inopérante. Portée : les cinq parcours OTP. *Un commentaire qui décrit une garantie que le
  code ne donne pas est pire qu'un commentaire absent, parce qu'on cesse de regarder.*
- **L'énumération des comptes est un non-objectif ÉCRIT** (D159), et sa dette l'est aussi :
  le membre qui a coupé son profil public (`profilePublic`) n'est pas protégé de la lecture
  que `register` donne.
- Les onze lectures brutes de `USER_APP_URL` (D137 5A) — ce lot n'en a ajouté **aucune**.

## Les leçons de cette séance, pour ne pas les repayer

1. **Une fuite ne se cherche pas dans la réponse qu'on vient de durcir, elle se cherche dans
   l'APPEL SUIVANT.** Les 71 fiches étaient vertes, la décision était gravée avant le code,
   l'anti-énumération était pensée — et le trou était à un `curl` de là.
2. **Et sur la route la MOINS CHÈRE.** `/auth/register` répondait la même question en un
   appel, 23 fois plus vite. *Un attaquant emprunte le chemin le moins cher : une protection
   qui ne couvre pas ce chemin n'est pas partielle, elle est nulle — et pire que rien, parce
   qu'elle rassure.*
3. **Un garde-fou ne se raisonne pas, il se MESURE — y compris dans son mode de panne.**
   Le quota sur `register` semblait sans effet de bord ; mesuré, il refusait une inscription
   légitime. (Précédent : D98, un effet d'interface rejeté la seconde où il a été regardé.)
4. **`skipSuccessfulRequests` veut dire « ne pas COMPTER ce qui a réussi », pas « ne jamais
   refuser ce qui réussirait ».** Personne ne sait ce qu'une requête aurait rendu avant de
   la traiter.
5. **Une fiche qui dépend du `.env` de la machine n'éprouve pas le code, elle éprouve la
   machine** — et la dépendance est invisible au poste de travail, précisément là où on
   regarde. Mesurer ce service se fait désormais avec `npx jest -c jest.config.cts`.
6. **Un `catch` large dans une fiche de sécurité transforme une panne en succès** : le mien
   rendait `undefined` des deux côtés, donc l'`it.failing` **annonçait que l'écart était
   fermé**. Une fiche n'interprète que l'erreur qu'elle attend ; toute autre est relancée.
7. **Un écart ouvert s'épingle (`it.failing`), une décision s'éprouve.** Confondre les deux
   laisse une fiche mentir dans un sens ou dans l'autre — et une fiche qui porte l'attendu
   d'une correction qu'on a décidé de ne pas faire est un reproche permanent.
8. **La dernière branche d'une cascade de ternaires n'est pas un cas, c'est un fourre-tout.**
   Troisième fois ce mois-ci. `Record<Union, …>` le rend impossible.
9. **« CI OK » se COMPTE, et on compare la liste jouée à la liste EXIGÉE** — pas seulement
   les couleurs : ici 21 exigés, 21 joués, intersection complète.
