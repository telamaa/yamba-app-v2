# Handoff — 3 décembre 2026

*Le lot « connexion sans mot de passe par code e-mail » est **COMPLET** : six PR fusionnées
(#476 à #482), **cinq décisions gravées** (D157 à D161), **21/21 contrôles sur chacune**.
Deux d'entre elles ont été **renversées par une mesure** — et c'est le fait marquant.*

---

## 1. Où en est le dépôt, en une ligne

```
dev = 3fe9d1ab  (D161 — PR 5/5 du lot, #482)
AUCUNE PR ouverte · AUCUNE PR bloquée · pile locale ARRÊTÉE
```

| Référence de tests | 02/12 | **03/12, `--skip-nx-cache`** |
|---|---|---|
| auth-service | 567 | **697** (70 suites) |
| **mobile** | 2 324 | **2 373** (109 suites) |
| **user-ui** | 525 | **553** (34 suites) |
| trip · deal · notification · message | 514 · 787 · 136 · 92 | inchangés |
| **Total** | 4 903 | **5 109** |

**Mesuré `--skip-nx-cache`, et désormais c'est la seule mesure qui vaut** : voir § 5 ①.

---

## 2. Ce qui a été livré

| PR | Décision | En une phrase |
|---|---|---|
| **#476** | **D157** | Un code à usage unique est un secret : condensat HMAC, temps constant. |
| **#477** | **D158** + **D159** | Le backend (3 routes, 5ᵉ scope, barème croissant, quota par IP, journal membre) — et l'oracle d'énumération que son durcissement a révélé. |
| **#478** | — | Clôture documentaire de la PR 1. |
| **#479** | **D160** | L'e-mail qui porte un code **se lit dans la liste** : le code en tête de l'objet, pour les cinq parcours. |
| **#480** | **D158 PR 3** | L'écran natif — ~120 lignes dont la moitié de commentaire, parce que tout existait. |
| **#481** | **D158 PR 4** | L'écran du site — et le titre d'inscription affiché sur une connexion, que douze fiches de parité vertes n'avaient pas vu. |
| **#482** | **D161** | **Où** vit le code (première alternative, jamais le défaut) et **quand** on propose le verrou biométrique. |

### Le parcours, vérifié de bout en bout sur la pile réelle (PR 1)

Code retrouvé en balayant les 900 000 condensats possibles — ce qui prouve au passage que
Redis range l'**empreinte** et non le code. Cookies posés, corps identique à `/auth/login`,
trois lignes de journal sans aucun code.

---

## 3. 🔴 LES DEUX DÉCISIONS RENVERSÉES PAR UNE MESURE

**Ce sont les deux choses à lire si l'on ne lit qu'un paragraphe de ce handoff.**

### D159 — le leurre anti-énumération, REFUSÉ

L'écart était réel : `request` puis `verify` avec un code au hasard distinguent un compte
existant (`OTP_INCORRECT`) d'une adresse inconnue (`OTP_EXPIRED`). **Puis `/auth/register`
a été mesuré** : `409 EMAIL_ALREADY_USED` en **47 ms** contre `200` en **1 088 ms** — un
seul appel, sans authentification, **deux oracles** (le code ET l'écart de temps de 23×),
et aucun e-mail envoyé à la personne sondée.

> *Un attaquant emprunte le chemin le moins cher. Une protection qui ne couvre pas ce
> chemin-là n'est pas partielle, elle est NULLE — et pire que rien, parce qu'elle rassure.*

Et un quota par IP sur `register` a été **écrit, joué, puis retiré** : quota épuisé par
vingt refus → **l'inscription suivante, légitime, reçoit 429**. Mode de panne : plus
personne de ce réseau ne crée de compte pendant une heure, alors qu'un NAT d'opérateur
mobile place des milliers d'abonnés derrière une IPv4. *Un garde-fou dont la panne ferme
l'inscription d'un opérateur entier coûte plus cher que la fuite qu'il ferme.*

**Position écrite** : Yamba **ne promet pas** la non-énumération. Il promet qu'aucune de ses
routes n'envoie d'e-mail à un tiers sur demande. **Dette nommée** : le membre qui a coupé
son profil public n'est pas protégé de cette lecture.

### D161 — une instruction écrite dans l'écran, NON appliquée

`(auth)/login.tsx` promettait depuis le 28/09 : « le jour du lot, cette navigation bascule
vers le parcours code ». **Le lot est là, la bascule n'a pas lieu** : un mot de passe rempli
par le gestionnaire coûte ~3 s, un code e-mail ~30 s.

> *Le défaut d'un parcours doit être le chemin le plus COURT pour le plus grand nombre, pas
> le plus récent qu'on vient d'écrire.*

L'instruction est **réécrite dans l'écran** : *un commentaire qui promet un changement qu'on
a décidé de ne pas faire est un piège pour le prochain lecteur.*

---

## 4. 🔴 CE QUI ATTEND UNE MAIN HUMAINE (inchangé depuis le 02/12)

1. **Le faux positif « Anti-fuite (fichiers sensibles) »** — le bloc de remplacement avec sa
   contre-épreuve est prêt au **§ 4 du handoff du 02/12**. Je ne peux pas modifier ce
   contrôle : le classifieur de sécurité le refuse, **et le refus est juste**.
2. **Les branches fusionnées ne sont pas supprimées** (`--delete-branch` refusé) —
   **onze** aujourd'hui, dont les six de ce lot.

---

## 5. Ce qu'il faut savoir avant de reprendre

### ① Mesurer ce dépôt se fait SANS cache, et sans `.env`

Deux contrôles ont rougi en CI après un « tout vert » local, pour deux raisons opposées :

| | Ce qui mentait | Le remède |
|---|---|---|
| **D158 PR 1** | Nx charge le `.env` racine, **la CI non** — une fiche appelait le moteur réel, donc `resoudreLePoivre()`, qui refuse de retomber sur une constante | `cd apps/auth-service && npx jest -c jest.config.cts` |
| **D158 PR 4** | Le **cache Nx** : une fiche du mobile lit des fichiers de `user-ui`, ce que le graphe de dépendances ne peut pas savoir | `npx nx run-many --target=test --all --skip-nx-cache` |

> *Une fiche qui dépend de l'environnement de la machine n'éprouve pas le code, elle éprouve
> la machine* — et cette dépendance est invisible au poste de travail, précisément là où on
> regarde. **Et l'inverse existe aussi** : `.expo/types/router.d.ts` est généré, ignoré par
> git, absent en CI — un défaut qui n'existe QU'au poste de travail
> (`npx expo customize tsconfig.json` le régénère sans démarrer Metro).

### ② Le harnais navigateur a été vérifié, et JOUÉ

Le parcours de connexion du site a changé (une méthode de plus, la confirmation qui porte
une intention). Les quatre gestes exacts de `remplirConnexion` (`fixtures/yamba.ts`) ont été
**rejoués dans un vrai Chrome** : `#email` → `button[type=submit]` → dialogue nommé par
l'adresse → « Confirmer » → `#password`. **Ils passent.** *Le harnais n'est pas un contrôle
de CI : une dérive y reste invisible jusqu'au prochain run manuel* (D96, 543 scénarios).

### ③ Ce qui n'a PAS été vu

- **🍎 iOS : rien.** Ce Mac est en macOS 13.7.8 / Xcode 15.2.
- **🤖 Android : rien pour ce lot.** Les écrans natifs (PR 3, PR 5) n'ont jamais tourné sur
  un appareil ni un émulateur.
- **🌐 Web : vu et mesuré** — l'étape 1 avec sa nouvelle alternative, l'écran de code, et le
  rejeu du harnais, dans un vrai Chrome.
- **📧 L'e-mail : rendu et REGARDÉ** (capture à 390 px, symbole inline substitué), jamais
  reçu dans une vraie boîte — Docker n'a pas tourné, donc pas de Mailpit.

### ④ L'état de la configuration

Inchangé depuis le 02/12 : `USER_APP_URL=http://localhost:3000` (les clés d'accès
fonctionnent, **le téléphone ne voit plus le site**), `EMAIL_PROVIDER=smtp` sur un vrai SMTP
— **toute demande de code envoie un vrai e-mail**. Les adresses de graine
(`@seed.yamba.dev`) ne sont pas routables : sonder avec elles n'écrit chez personne.

---

## 6. Dettes NOMMÉES par ce lot, non corrigées

| Dette | Portée |
|---|---|
| `sendOtpScoped` **commente une protection que son appelé défait** : l'e-mail part avant l'écriture « pour qu'il ne reste aucun code si l'envoi échoue », mais `sendAuthEmail` est best-effort et **ne jette jamais** | les cinq parcours OTP |
| **Six préheaders sur 28 répètent encore leur objet**, sur les e-mails **sans** code (`carrierOnboardingReminder` mot pour mot) | e-mails d'auth |
| `apps/mobile/AGENTS.md` renvoie à la doc Expo **v57** alors que l'app est en **SDK 58** (fichier volontairement non suivi) | documentation |
| L'énumération par `register` est un **non-objectif écrit** (D159) — et le membre qui a coupé son profil public n'en est pas protégé | produit |
| Les onze lectures brutes de `USER_APP_URL` (D137 5A) — ce lot n'en a ajouté **aucune** | serveur |

---

## 7. Axes mesurés, proposés, NON faits

1. **L'appareil et le lieu de la demande dans l'e-mail de connexion** (« demandé depuis
   Chrome · macOS, Paris »), comme GitHub et Google : cela rendrait « si ce n'était pas
   toi » **actionnable au moment où ça compte** — avant que l'inconnu n'entre, là où
   l'e-mail de nouvelle connexion (D78) n'arrive qu'après. Les deux briques existent
   (`describeUserAgent`, `resolveApproxLocation`).
2. **Les six préheaders qui répètent leur objet** (ci-dessus) — même règle que D160, autre
   famille d'e-mails.
3. **Jouer les écrans natifs sur l'émulateur Android** : c'est la seule vérification de ce
   lot qui n'a pas été faite et qui PEUT l'être sur ce Mac.

---

## 8. Les leçons de ce lot, pour ne pas les repayer

1. **Une fuite ne se cherche pas dans la réponse qu'on vient de durcir, elle se cherche dans
   l'APPEL SUIVANT** — et sur la route la MOINS CHÈRE.
2. **Un garde-fou ne se raisonne pas, il se MESURE — y compris dans son mode de panne.**
   (Le quota sur `register` semblait sans effet de bord ; mesuré, il refusait une
   inscription légitime.)
3. **Un écran se REGARDE.** Trois trouvailles de ce lot viennent d'une capture, et d'elle
   seule : l'encadré qui portait un fait ET une alerte (D160), le titre d'inscription
   affiché sur une connexion (PR 4), et le bouton correctement désactivé (PR 5). *Douze
   fiches de parité vertes ne voyaient aucune des trois.*
4. **Une parité se garde à TROIS niveaux** : le CONTRAT (ce que chaque front sait émettre et
   lire), la RÈGLE (le même verdict), et les **MOTS**. Oublier le troisième est la norme.
5. **Un écart ouvert s'épingle (`it.failing`), une décision s'éprouve.** Confondre les deux
   laisse une fiche mentir dans un sens ou dans l'autre.
6. **Une liste de référence se DÉRIVE**, elle ne se recopie pas : la fiche des e-mails OTP
   lit la table `parScope` d'`auth.helper.ts`, donc un sixième parcours y entrera tout seul.
7. **Dépouiller les commentaires quand on cherche du CODE ; normaliser l'habillage quand on
   cherche de la PROSE.** Deux gestes opposés, deux pièges distincts — les deux payés le
   même jour, dans la même fiche. *Et une assertion NÉGATIVE sur de la prose ne distingue
   pas une promesse de sa citation.*
8. **Un rendu hors du médium manque ce que le médium fournit** (le logo « cassé » qui est une
   pièce jointe inline) : avant de croire ce qu'on voit, vérifier que c'est bien ce que
   l'utilisateur verra.
9. **« CI OK » se COMPTE, et on compare la liste jouée à la liste EXIGÉE** — ici 21 et 21 sur
   chacune des six PR, intersection complète à chaque fois, et l'arbre fusionné vérifié
   identique à la tête testée.
