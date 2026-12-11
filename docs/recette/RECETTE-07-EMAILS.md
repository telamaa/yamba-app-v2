# CAHIER DE RECETTE — PARTIE 7 : LES E-MAILS

> **Document de recette fonctionnelle.** Il se déroule sans connaissance préalable du projet. Chaque scénario dit quoi faire, ce qui doit apparaître, et comment le vérifier. Un testeur qui suit ce cahier doit pouvoir écrire « conforme » ou « non conforme » **sans interpréter**.
>
> **Périmètre : les e-mails que Yamba envoie** — **42 entrées** de dictionnaire sur six services, plus **15 gabarits** hérités. Décisions **D266** (aucun code dans l'objet), **D267** (la version texte), **D268** (la prévisualisation), **D269** (le bloc montant), **D270** (le recensement), **D271** (la terminologie), **D272** (liens, adresse de réponse, délivrabilité).
>
> Version du document : 1.0 — état au **10/12/2026**.
>
> **AUCUN E-MAIL RÉEL NE DOIT PARTIR PENDANT CE CAHIER.** C'est une contrainte permanente de R19, et le § 2.2 dit comment s'en assurer **avant** de commencer. Le vérifier n'est pas une précaution : six e-mails sont déjà partis par Gmail au cours de ce chantier, parce que personne n'avait regardé.
>
> **Ce fichier `.md` fait foi.**

---

## 1. Objet et périmètre

### 1.1 Ce que le produit promet, en quatre phrases

**Aucun code de sécurité n'apparaît dans l'objet d'un e-mail, ni dans son aperçu** — parce que l'aperçu s'affiche sur un **écran verrouillé**, et qu'un code lu par-dessus l'épaule n'a plus besoin d'être reçu.

**Chaque e-mail part en deux versions** : HTML et texte. La version texte ne contient **aucune balise**.

**Les liens mènent quelque part** : en production, un lien qui pointerait sur `localhost` fait **échouer l'envoi** plutôt que d'arriver mort.

**On peut répondre** à un e-mail qui le demande, et jamais à une adresse `no-reply`.

### 1.2 Ce que ce cahier couvre

| Chapitre | Domaine | Code |
|---|---|---|
| 7.1 | L'aperçu : objet, préheader, écran verrouillé | `MAIL-APR` |
| 7.2 | La version texte | `MAIL-TXT` |
| 7.3 | Le rendu : clients, thème sombre, images bloquées | `MAIL-RND` |
| 7.4 | Les liens | `MAIL-LNK` |
| 7.5 | L'expéditeur et la réponse | `MAIL-REP` |
| 7.6 | Les deux langues | `MAIL-LNG` |
| 7.7 | Ce qui ne doit JAMAIS voyager | `MAIL-SEC` |
| 7.8 | La délivrabilité (DNS) | `MAIL-DNS` |
| 7.9 | Ce que le produit ne promet PAS | `MAIL-NON` |

### 1.3 Ce que ce cahier NE couvre pas

- **Le contenu métier de chaque e-mail** (les montants, les délais, les statuts) : il est couvert par les cahiers des parcours concernés.
- **Les 12 gabarits hérités** du cycle de réservation, qui n'ont pas encore rejoint la mise en page commune (**R19.5**, en cours). Leur rendu diffère, et c'est attendu — voir `MAIL-NON-2`.

---

## 2. Prérequis

### 2.1 La pile

```sh
docker compose up -d                 # Redpanda + Mailpit
./scripts/redpanda-bootstrap.sh
npx tsx --env-file=.env packages/libs/prisma/scripts/seed-deals.ts
npm run dev                          # les SIX services
npx nx dev user-ui                   # le site, port 3000
bash scripts/smoke-services.sh       # 6/6 attendu
```

### 2.2 LE PRÉREQUIS QUI PASSE AVANT TOUT — où partent les e-mails

```sh
grep -E "^SMTP_HOST=|^SMTP_PORT=|^EMAIL_PROVIDER=" .env
```

**Attendu, et rien d'autre :**

```
EMAIL_PROVIDER=smtp
SMTP_HOST=localhost
SMTP_PORT=1025
```

Si `SMTP_HOST` vaut autre chose — `smtp.gmail.com`, l'hôte de Resend, n'importe quoi de distant — **ne commence pas le cahier**. Chaque scénario enverrait un vrai e-mail à une vraie adresse.

```sh
cp .env .env.avant-recette          # pour revenir
# puis poser SMTP_HOST=localhost, SMTP_PORT=1025, SMTP_USER= et SMTP_PASS= vides
# et REDÉMARRER les six services : `nx serve` lit le .env AU DÉMARRAGE
```

> **Un service qui tourne déjà ne relit pas `.env`.** Changer la destination sans redémarrer ne change rien — et on le croit fait.

**La boîte de test** : `http://localhost:8026`. Elle doit être **vide** au début du cahier (bouton « Delete all »), sans quoi on lira un e-mail d'hier.

### 2.3 Les deux façons de regarder un e-mail

| | quand s'en servir |
|---|---|
| **la prévisualisation** — `npx tsx scripts/previsualiser-emails.ts && open tmp/emails/index.html` | pour voir **tous** les e-mails d'un coup, objets et préheaders en colonne. Rien n'est envoyé. |
| **Mailpit** — `http://localhost:8026` | pour voir un e-mail **tel qu'il est parti** : sa source, ses en-têtes, ses deux parties |

Les deux sont nécessaires : la première couvre tout, la seconde seule montre les en-têtes réels (`Reply-To`, `Content-Type`).

### 2.4 Lire la source dans Mailpit

Ouvrir un message → onglet **« Source »**. On y trouve :

- `Subject:` — l'objet réel, tel que le client l'affichera ;
- `Reply-To:` — l'adresse de réponse ;
- `Content-Type: multipart/alternative` — **la preuve qu'il y a deux versions** ;
- les deux parties, `text/plain` puis `text/html`.

L'onglet **« Text »** montre la version texte seule : c'est lui qu'on lit pour le chapitre 7.2.

---

## 7.1 `MAIL-APR` — l'aperçu : objet, préheader, écran verrouillé

> **C'est le chapitre le plus important du cahier.** Un code visible sur un écran verrouillé contourne la sécurité du compte sans qu'aucune alerte ne se déclenche.

| № | procédure | attendu | état |
|---|---|---|---|
| **MAIL-APR-1** | Site → « Se connecter » → saisir un e-mail de test → demander un code. Ouvrir Mailpit, **colonne « Subject »** de la liste. | « **Ton code de connexion Yamba** ». **Aucun chiffre.** | ⬜ |
| **MAIL-APR-2** | Même message, onglet « Source », ligne `Subject:`. | Aucune séquence de six chiffres. | ⬜ |
| **MAIL-APR-3** | Même message, **premières lignes du corps HTML** (le préheader est le premier texte, masqué). | « Il est à l'intérieur, et valable 10 minutes. » — **aucun chiffre**. | ⬜ |
| **MAIL-APR-4** | Ouvrir l'e-mail. | Le code **est là**, en gros, avec sa durée et « si tu n'es pas à l'origine de cette demande… ». | ⬜ |
| **MAIL-APR-5** | Rejouer 1 → 4 pour : **création de compte**, **mot de passe oublié**, **changement d'adresse**, **action sensible** (export de données). | Les quatre objets nomment le genre du code, aucun ne le montre. | ⬜ |
| **MAIL-APR-6** | **Sur le téléphone** : se faire envoyer un code et regarder la **notification sur l'écran verrouillé**, sans déverrouiller. | Ni l'objet ni les deux lignes d'aperçu ne contiennent de chiffres. | ⬜ |
| **MAIL-APR-7** | Dans la prévisualisation (§ 2.3), parcourir la colonne « objet · préheader » des **28** lignes. | Aucune ne contient six chiffres d'affilée. | ⬜ |

> **MAIL-APR-6 est le seul scénario qui éprouve vraiment la règle**, parce que c'est la situation qu'elle vise. Les six autres la vérifient par procuration.

---

## 7.2 `MAIL-TXT` — la version texte

| № | procédure | attendu | état |
|---|---|---|---|
| **MAIL-TXT-1** | N'importe quel e-mail → Source → chercher `Content-Type`. | `multipart/alternative`, puis **une partie `text/plain` ET une partie `text/html`**. | ⬜ |
| **MAIL-TXT-2** | Onglet « Text ». | Du texte lisible. **Aucune balise** : pas de `<p>`, `<span>`, `<table>`, ni `&lt;`, `&amp;`, `&#39;`. | ⬜ |
| **MAIL-TXT-3** | Un e-mail avec un bouton (p. ex. « Voir mon suivi »), onglet « Text ». | Le libellé **et l'adresse complète** : `Voir mon suivi : https://…`. Un libellé seul serait un cul-de-sac. | ⬜ |
| **MAIL-TXT-4** | Un e-mail à code, onglet « Text ». | `Code de connexion : 428913`, puis la durée, puis l'avertissement. | ⬜ |
| **MAIL-TXT-5** | Comparer la version texte et la version HTML du même message. | **Même ordre**, mêmes informations. Rien d'essentiel ne manque au texte. | ⬜ |
| **MAIL-TXT-6** | Un e-mail du **cycle de réservation** (gabarit hérité — demande reçue, par exemple), onglet « Text ». | Du texte lisible, **sans balise**. Sa mise en forme est plus pauvre que celle des autres : **c'est attendu** (voir `MAIL-NON-2`). | ⬜ |

---

## 7.3 `MAIL-RND` — le rendu

> Se joue en **transférant** un message de Mailpit vers de vraies boîtes de test, ou en ouvrant le `.html` exporté par la prévisualisation dans chaque client.

| № | procédure | attendu | état |
|---|---|---|---|
| **MAIL-RND-1** | Ouvrir un e-mail dans **Gmail** (web). | Lisible, pleine largeur contenue, bouton cliquable. | ⬜ |
| **MAIL-RND-2** | Dans **Apple Mail** (macOS et iOS). | Idem. Sur iPhone, **aucun zoom horizontal**. | ⬜ |
| **MAIL-RND-3** | Dans **Outlook** (web **et** bureau). | Idem. Outlook bureau est le plus strict sur les tableaux. | ⬜ |
| **MAIL-RND-4** | Chacun des trois en **thème sombre**. | Le texte reste lisible : pas de texte sombre sur fond sombre, pas de bloc blanc isolé. | ⬜ |
| **MAIL-RND-5** | **Bloquer les images** (Gmail : « Afficher les images » non cliqué). | L'e-mail reste compréhensible. Le logo laisse un **texte alternatif** (« Yamba »), pas un cadre vide. | ⬜ |
| **MAIL-RND-6** | Mesurer la zone cliquable du bouton principal sur téléphone. | Au moins **44 pt** de haut. | ⬜ |
| **MAIL-RND-7** | Un e-mail portant un **montant** (gains d'une demande, montant autorisé, remboursement). | Le montant est **visible et mis en valeur**, en HTML **et** en texte. | ⬜ |

---

## 7.4 `MAIL-LNK` — les liens

| № | procédure | attendu | état |
|---|---|---|---|
| **MAIL-LNK-1** | Survoler chaque lien d'un e-mail. | Aucune adresse ne contient `localhost` **si l'on recette contre un environnement déployé**. En local, `localhost` est normal. | ⬜ |
| **MAIL-LNK-2** | Cliquer le bouton principal. | Il ouvre la bonne page, connecté. | ⬜ |
| **MAIL-LNK-3** | Cliquer le lien d'aide du pied. | Il ouvre l'aide, pas une 404. | ⬜ |
| **MAIL-LNK-4** | Sur téléphone, cliquer un lien vers un trajet. | L'app s'ouvre si les liens universels sont configurés ; sinon le site. **Jamais une page blanche.** | ⬜ |
| **MAIL-LNK-5** | **Simuler l'oubli de configuration** : arrêter auth-service, le relancer en production **sans** adresse de site.<br>`cd apps/auth-service && NODE_ENV=production USER_APP_URL= FRONTEND_URL= NEXT_PUBLIC_APP_URL= node --env-file=../../.env dist/main.js`<br>Puis demander un code. | L'envoi **ÉCHOUE** avec un message nommant la variable manquante. **Aucun e-mail à lien mort n'est parti.** | ⬜ |
| **MAIL-LNK-6** | Même chose avec `NODE_ENV=production USER_APP_URL=http://localhost:3000`. | **Échoue aussi** : la variable existe mais ment. | ⬜ |

> **MAIL-LNK-5 et 6 sont les deux seuls scénarios qui éprouvent une garde plutôt qu'un affichage.** Ils valent d'être joués : c'est le défaut qui, sinon, n'apparaît qu'en production.

---

## 7.5 `MAIL-REP` — l'expéditeur et la réponse

| № | procédure | attendu | état |
|---|---|---|---|
| **MAIL-REP-1** | Source d'un e-mail → ligne `From:`. | Un nom lisible (« Yamba ») et une adresse du domaine. | ⬜ |
| **MAIL-REP-2** | Source → ligne `Reply-To:`. | Présente **si** `EMAIL_REPLY_TO` ou `SUPPORT_EMAIL` est posé. **Jamais** une adresse `no-reply`. | ⬜ |
| **MAIL-REP-3** | Poser `EMAIL_REPLY_TO=no-reply@yamba.app`, redémarrer, renvoyer un e-mail. | **Pas de `Reply-To:` du tout** — le produit refuse d'inventer une boîte. | ⬜ |
| **MAIL-REP-4** | Déclencher un e-mail de **refus de virement** (ops) et lire son texte. | Il dit « réponds à cet e-mail », **et** le message porte un `Reply-To:` exploitable. | ⬜ |

---

## 7.6 `MAIL-LNG` — les deux langues

| № | procédure | attendu | état |
|---|---|---|---|
| **MAIL-LNG-1** | Compte avec langue **française** → demander un code. | Tout l'e-mail en français. | ⬜ |
| **MAIL-LNG-2** | Compte avec langue **anglaise** → idem. | Tout en anglais, **objet compris**. | ⬜ |
| **MAIL-LNG-3** | Lire les e-mails français et chercher le mot « email ». | **Jamais** « email » : toujours « **e-mail** ». | ⬜ |
| **MAIL-LNG-4** | Lire les anglais et chercher « e-mail ». | **Jamais** « e-mail » : toujours « email ». | ⬜ |
| **MAIL-LNG-5** | Dans les deux langues, chercher un point suivi d'un mot sans espace (`email.booking.title`). | Aucune clé de traduction visible. | ⬜ |
| **MAIL-LNG-6** | Chercher `undefined`, `null`, `NaN`, `{{`. | Aucun. | ⬜ |
| **MAIL-LNG-7** | Le rôle dans les textes. | « **Voyageur** » en français, « **Traveler** » en anglais. Jamais « Yamber ». | ⬜ |

---

## 7.7 `MAIL-SEC` — ce qui ne doit JAMAIS voyager

| № | procédure | attendu | état |
|---|---|---|---|
| **MAIL-SEC-1** | Déclencher une **régénération du code de remise**, lire l'e-mail en entier (HTML **et** texte). | Le **code de remise n'y est pas**. L'e-mail renvoie vers l'app. | ⬜ |
| **MAIL-SEC-2** | Chercher un jeton dans les liens (`token=`, `jwt=`, une longue chaîne opaque). | Aucun. | ⬜ |
| **MAIL-SEC-3** | Un e-mail de **demande reçue** (réservation **pas encore acceptée**). | **Aucune adresse précise** de lieu d'échange — ville et pays au plus. | ⬜ |
| **MAIL-SEC-4** | Mettre `<script>alert(1)</script>` comme prénom, déclencher un e-mail, lire la **source HTML**. | La chaîne apparaît **échappée** (`&lt;script&gt;`), le navigateur n'exécute rien. | ⬜ |
| **MAIL-SEC-5** | Le même message, onglet « Text ». | La chaîne apparaît telle que tapée — **inerte en texte brut**, et ce n'est pas un défaut. | ⬜ |

---

## 7.8 `MAIL-DNS` — la délivrabilité

> **Ne se joue QUE contre le domaine réel**, jamais en local. Détail complet : `docs/setup/RECETTE-IPHONE-PHYSIQUE.md` § 8.

| № | procédure | attendu | état |
|---|---|---|---|
| **MAIL-DNS-1** | `dig +short TXT <domaine> \| grep -i spf` | **UN seul** enregistrement. Deux invalident les deux. | ⬜ |
| **MAIL-DNS-2** | `dig +short TXT _dmarc.<domaine>` | Présent. `p=none` au départ, **avec une adresse de rapport**. | ⬜ |
| **MAIL-DNS-3** | `dig +short TXT <sélecteur>._domainkey.<domaine>` | La clé publique donnée par le fournisseur. | ⬜ |
| **MAIL-DNS-4** | S'envoyer un e-mail sur Gmail → « Afficher l'original ». | **`SPF: PASS`, `DKIM: PASS`, `DMARC: PASS`** — les trois. | ⬜ |
| **MAIL-DNS-5** | Envoyer un code de connexion vers une adresse Gmail neuve. | Il arrive en **boîte de réception**, pas en indésirables. | ⬜ |

> **MAIL-DNS-5 est le scénario qui compte.** Un code qui arrive en indésirables est un membre qui ne peut pas se connecter, et qui ne saura pas pourquoi.

---

## 7.9 `MAIL-NON` — ce que le produit ne promet PAS

| № | observation | pourquoi ce n'est pas un défaut |
|---|---|---|
| **MAIL-NON-1** | Les e-mails n'ont pas de lien « se désabonner ». | Ce sont des e-mails **transactionnels**, liés à une action du membre ou à son compte. Les communications facultatives ont leur réglage dans « Communications » (R07/D79). |
| **MAIL-NON-2** | Les 12 e-mails du **cycle de réservation** n'ont pas la même mise en page que les autres. | Ils n'ont pas encore rejoint la mise en page commune — **R19.5**, en cours. Le verrou technique est levé (D269) ; la migration suit. |
| **MAIL-NON-3** | En local, tous les liens pointent sur `localhost`. | C'est correct en développement. La garde ne s'applique qu'en production — et `MAIL-LNK-5/6` l'éprouvent. |
| **MAIL-NON-4** | Aucun e-mail n'est envoyé à une adresse marquée en rebond dur ou plainte. | `emailSuppressedAt` les écarte — c'est une protection, pas une panne. |

---

## 3. Dépouillement

| chapitre | scénarios | conformes | non conformes | non joués |
|---|---|---|---|---|
| 7.1 `MAIL-APR` | 7 | | | |
| 7.2 `MAIL-TXT` | 6 | | | |
| 7.3 `MAIL-RND` | 7 | | | |
| 7.4 `MAIL-LNK` | 6 | | | |
| 7.5 `MAIL-REP` | 4 | | | |
| 7.6 `MAIL-LNG` | 7 | | | |
| 7.7 `MAIL-SEC` | 5 | | | |
| 7.8 `MAIL-DNS` | 5 | | | |
| **total** | **47** | | | |

### Avant de rendre le cahier

1. **Remettre `.env`** : `cp .env.avant-recette .env`, puis **redémarrer les six services**.
2. **Vider Mailpit.**
3. Écrire, pour chaque « non conforme », **ce qui a été vu** — pas ce qui manquait.
