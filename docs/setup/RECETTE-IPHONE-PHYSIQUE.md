# Tester Yamba sur un iPhone physique — procédure de lancement

> **Portée.** Lancer la pile Yamba sur ce Mac et l'atteindre depuis un iPhone réel : le **site**
> dans Safari et l'**application** dans Expo Go. Tout ce qui est écrit ici a été **joué et mesuré**
> le 07/12/2026 sur cette machine, pas recopié d'un autre document.
>
> **Les deux chiffres qui vieillissent** sont l'**adresse IP du Mac** (`192.168.1.155`, donnée par
> le routeur, donc susceptible de changer au prochain redémarrage) et la **branche servie**. Les
> deux portent leur date dans ce document, et le § 7 dit comment les relire à la machine.

---

## 0. L'état mesuré au moment où ce document a été écrit

| | |
|---|---|
| branche servie | `feat/le-site-quitte-le-navigateur` à **`0b7a445b`** (= `dev` + D247) |
| IP LAN du Mac | **192.168.1.155** (`ipconfig getifaddr en0`) |
| services | **6/6** répondent `/health` avec `mongo: ok` et `redis: ok` |
| site | `http://192.168.1.155:3000/fr` → **200**, titre « Yamba » |
| Metro (Expo) | `http://192.168.1.155:8081` → **200** sur le manifeste iOS |
| passerelle depuis le LAN | `http://192.168.1.155:8080/api/status` → **200** |
| pare-feu macOS | **désactivé** — donc aucune autorisation entrante à accorder |
| base de données | **Mongo Atlas** et **Redis Upstash**, tous deux distants : **aucun Docker à lancer** |

> Pourquoi cette ligne « aucun Docker » compte : le poste est un MacBook Pro 2017 (16 Go) et la
> pile complète le met à genoux. Ici, les six services ne portent que du Node ; la base et le
> cache sont hors de la machine.

---

## 1. Les prérequis, côté iPhone

1. **Le même Wi-Fi que le Mac.** Pas de partage de connexion, pas de réseau « invité » : la
   plupart des box isolent les clients entre eux, et rien de ce qui suit ne marchera.
2. **Expo Go**, depuis l'App Store. Le projet est en **Expo SDK 58** : Expo Go doit être à jour,
   une version plus ancienne refusera le projet avec un message explicite.
3. **Désactiver le relais privé iCloud** si tu l'utilises (Réglages → ton nom → iCloud) : il
   réécrit les requêtes et casse l'accès à une IP privée.

---

## 2. Lancer — trois terminaux, dans cet ordre

Chaque commande reste au premier plan dans **son** terminal. Les quitter se fait par `Ctrl-C`.

### ① Les six services

```sh
cd /Users/gomab/Documents/Dev/Projects/yamba-app
npm run dev
```

Attendre que les six soient debout, et le **vérifier** plutôt que le supposer :

```sh
for p in 8080 6001 6002 6003 6004 6005; do
  printf ':%s → ' "$p"; curl -s -m 3 "http://localhost:$p/health" | head -c 60; echo
done
```

Les six doivent rendre `{"status":"ok"…}`. Un service qui manque n'est pas une lenteur : c'est
une panne, et son motif est dans le terminal ①.

### ② Le site

```sh
npx nx dev user-ui          # port 3000
```

### ③ L'application (Metro, en mode Expo Go)

```sh
cd apps/mobile && npm start          # équivaut à : expo start --go
```

> `npm start` porte `--go` **exprès** : depuis l'arrivée d'`expo-dev-client`, `expo start` basculerait
> en mode « build natif » et le code à scanner cesserait de fonctionner dans Expo Go.

---

## 3. Ouvrir le SITE sur l'iPhone

Dans Safari : **`http://192.168.1.155:3000`**

![QR du site](data:image/png;base64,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)

> **Ne tape jamais `localhost` sur le téléphone** : `localhost`, pour l'iPhone, c'est l'iPhone.

Ce qui rend la session possible sur une autre machine que le Mac tient en deux lignes de
`apps/user-ui/.env.local` :

```
API_PROXY_TARGET=http://localhost:8080
NEXT_PUBLIC_API_BASE_URL=/api
```

C'est le mode **D48** : Next proxifie `/api/*` vers la passerelle, donc les cookies de session sont
**first-party sur n'importe quel hôte**. L'autre montage (une URL absolue vers l'IP LAN) donne un
`login` en 200 **puis** tout le reste en 401 : les cookies sont liés à l'hôte, et le front sur
`localhost` avec l'API sur une IP ne partagent rien.

Deux autres réglages, déjà en place, autorisent ce test :

| où | valeur | ce que ça empêche |
|---|---|---|
| `.env` (racine) | `CORS_ORIGIN=…,http://192.168.1.155:3000` | la passerelle répondrait 500 « Not allowed by CORS » |
| `apps/user-ui/next.config.js` | `allowedDevOrigins: ["192.168.*.*", …]` | Next 16 répondrait 403 sur `/_next/*` et la page resterait sur son squelette |

---

## 4. Ouvrir l'APPLICATION sur l'iPhone

L'adresse du serveur de développement : **`exp://192.168.1.155:8081`**

![QR Expo Go](data:image/png;base64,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)

Deux chemins, au choix :

- **l'appareil photo** d'iOS sur le QR ci-dessus → il propose d'ouvrir Expo Go ;
- **Expo Go** → « Enter URL manually » → coller `exp://192.168.1.155:8081`.

### Il n'y a rien à configurer pour l'API, et c'est voulu

`apps/mobile/src/lib/api/base-url.ts` déduit l'adresse de la passerelle de **l'hôte qui sert
Metro** :

```ts
const host = Constants.expoConfig?.hostUri?.split(':')[0];
if (host) return `http://${host}:8080/api`;
```

Donc le téléphone qui charge le bundle depuis `192.168.1.155:8081` appelle l'API sur
`192.168.1.155:8080`. Aucune variable à poser, et aucun `localhost` à corriger.

---

## 5. Ce que l'iPhone ne pourra PAS faire dans Expo Go

| geste | pourquoi |
|---|---|
| ouvrir la **feuille de paiement Stripe**, Apple Pay | Expo Go ne contient **aucun module natif** : il faut un *build de développement* EAS (D82) |
| voir le **design natif iOS 26** (barre d'onglets flottante…) | il faut une construction signée avec le Xcode courant ; ce Mac est en macOS 13 / Xcode 15, et **l'adhésion Apple Developer est absente** |
| recevoir une **notification push** | même raison : module natif |

Le reste du produit — comptes, recherche, trajets, réservation, messagerie, rendez-vous, blocage —
se teste normalement. `PAYMENT_PROVIDER=fake` est actif dans `.env` : les paiements sont joués par
la doublure, **aucun appel réel à Stripe**.

---

## 6. Jeu de données de recette

Pour repartir d'un état propre (il **efface** les trajets et réservations des comptes de recette
puis les recrée) :

```sh
npx tsx --env-file=.env packages/libs/prisma/scripts/seed-deals.ts
```

Le code de livraison des réservations déjà prises en charge est **`742891`**.

---

## 7. Si l'IP du Mac a changé

C'est le cas le plus fréquent après un redémarrage de la box. Trois gestes, dans cet ordre :

```sh
ipconfig getifaddr en0                        # la nouvelle IP
```

1. remplacer l'ancienne IP dans `CORS_ORIGIN` du `.env` **à la racine** (pas dans un `.env` de
   projet : Nx fusionne les deux, et une clé posée dans un dossier de projet ne sert que lui) ;
2. **redémarrer les six services** (le terminal ① : `Ctrl-C`, puis `npm run dev`) ;
3. les deux QR de ce document sont **périmés** — taper les URL à la main, ou les régénérer :

```sh
node -e "require('qrcode').toFile('/tmp/qr.png','exp://<NOUVELLE-IP>:8081',{width:520})"
```

`allowedDevOrigins` et `base-url.ts` n'ont **rien** à changer : le premier accepte tout
`192.168.*.*`, le second lit l'hôte de Metro.

---

## 8. Quand ça ne marche pas — les causes déjà payées ici

| symptôme | cause | geste |
|---|---|---|
| Expo Go affiche « Something went wrong » / version incompatible | Expo Go plus ancien que le SDK 58 | mettre Expo Go à jour depuis l'App Store |
| écran blanc, ou `ReferenceError: Property 'X' doesn't exist` alors que le typecheck est vert | **le cache de transformation de Metro** sert un état intermédiaire | `cd apps/mobile && npx expo start --go --clear` (≈ 55 s de reconstruction) |
| la page du site reste sur son squelette, 403 sur `/_next/*` | `allowedDevOrigins` ne couvre pas l'hôte | vérifier `apps/user-ui/next.config.js`, **redémarrer** le front |
| connexion en 200 **puis** tout en 401 `TOKEN_MISSING` | front et API sur des hôtes différents : les cookies sont liés à l'hôte | garder le mode D48 du § 3 (`NEXT_PUBLIC_API_BASE_URL=/api`) |
| 500 « Not allowed by CORS » | l'origine du navigateur n'est pas dans `CORS_ORIGIN` | § 7, puis redémarrer les services |
| le téléphone ne joint ni 3000 ni 8081 | réseau « invité », partage de connexion, ou relais privé iCloud | même Wi-Fi, relais privé désactivé |
| « The workspace is out of sync » proposé par Nx | **refuser** : accepter ajoute une référence qui casse `nx typecheck e2e` (TS6310) | répondre non |
| un `git status` qui se salit tout seul après un lancement | `nx dev` réécrit parfois `next-env.d.ts` (fichier **suivi**) | `git status --short` après la session ; `git checkout --` dessus si c'est le cas |

---

## 9. Arrêter proprement

`Ctrl-C` dans chacun des trois terminaux. Si un port reste pris :

```sh
lsof -nP -iTCP -sTCP:LISTEN | grep -E ':(3000|8080|6001|6002|6003|6004|6005|8081)\b'
kill <PID>
```

---

## 10. Pour mémoire — ce qui N'A PAS été lancé

| | pourquoi |
|---|---|
| `admin-ui` (port 3001) | hors demande ; `npx nx dev admin-ui`, et il faut un compte ADMIN (`grant-admin.ts`) |
| **Redpanda** (Kafka) | optionnel : les relais d'événements tournent sans lui, seul le consommateur de notifications reste muet |
| **Mailpit** | le `.env` est sur `EMAIL_PROVIDER=smtp` vers Gmail ; les e-mails partent **pour de vrai** |
| la recette navigateur `npx nx e2e e2e` | elle piloterait le Chrome du Mac, pas l'iPhone |

---

## 8. Délivrabilité — ce qui se pose au DNS, et que rien ici ne peut vérifier (R19.12, D272)

> **Pourquoi c'est écrit ici** : SPF, DKIM et DMARC ne sont pas du code. Rien, dans ce dépôt,
> ne rougira s'ils manquent — et c'est exactement pour cette raison qu'ils se perdent. Ils sont
> donc à l'endroit où on les cherchera : la procédure qu'on ouvre avant d'envoyer un e-mail.

### Ce qu'ils protègent, concrètement

| | sans lui |
|---|---|
| **SPF** | n'importe quel serveur peut écrire « de la part de Yamba ». Les codes de connexion partent en indésirables, et une usurpation est indétectable. |
| **DKIM** | le contenu n'est pas signé : un relais peut le modifier sans trace. |
| **DMARC** | personne ne dit aux destinataires quoi faire d'un message qui échoue aux deux — et personne ne reçoit les rapports. |

**Le point le plus sensible du produit en dépend** : un code de connexion qui arrive en
indésirables est un membre qui ne peut pas se connecter, et qui ne saura pas pourquoi.

### Ce qu'il faut poser, et où

Chez le fournisseur du domaine (enregistrements DNS), **pour le domaine d'envoi réel** :

1. **SPF** — un seul enregistrement `TXT` à la racine, incluant le fournisseur employé.
   *Deux enregistrements SPF sur un même domaine invalident les deux* : c'est l'erreur la plus
   fréquente.
2. **DKIM** — les clés publiques fournies par le service d'envoi (Resend ou le SMTP), sur les
   sous-domaines qu'il indique.
3. **DMARC** — un `TXT` sur `_dmarc`, en commençant par `p=none` **avec une adresse de
   rapport** : on observe avant de rejeter. Passer à `p=quarantine` puis `p=reject` **une fois
   les rapports propres**, jamais avant.

### Ce que le code, lui, garantit désormais

| | |
|---|---|
| **l'expéditeur** | `EMAIL_FROM`, sinon `SMTP_FROM`, sinon `SMTP_FROM_NAME <SMTP_USER>` |
| **l'adresse de réponse** | `EMAIL_REPLY_TO`, sinon `SUPPORT_EMAIL` — et **jamais** une adresse `no-reply` (D272) |
| **les liens** | refusent de pointer sur `localhost` en production : le service **jette** plutôt que d'envoyer un lien mort |

### Vérifier, plutôt que supposer

```sh
dig +short TXT yamba.app            | grep -i spf     # UN seul enregistrement
dig +short TXT _dmarc.yamba.app                        # p=none au départ
# DKIM : le sélecteur est donné par le fournisseur, p. ex.
dig +short TXT resend._domainkey.yamba.app
```

Et le contrôle qui compte vraiment : **s'envoyer un e-mail sur une adresse Gmail**, ouvrir
« Afficher l'original », et lire les trois lignes `SPF`, `DKIM`, `DMARC` — elles doivent toutes
dire `PASS`.

> *Un réglage DNS qu'on croit posé et qui ne l'est pas ne se voit qu'au moment où un membre ne
> reçoit pas son code.*
