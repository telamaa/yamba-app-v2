# CAHIER DE RECETTE — PARTIE 6 : LES ADRESSES TAPÉES À LA MAIN

> **Document de recette fonctionnelle.** Il se déroule sans connaissance préalable du projet. Chaque scénario dit quoi faire, ce qui doit apparaître, et comment le vérifier. Un testeur qui suit ce cahier doit pouvoir écrire « conforme » ou « non conforme » **sans interpréter**.
>
> **Périmètre : les deux fronts** — `apps/mobile` (iOS et Android) et `apps/user-ui` (le site). Décisions **D240** (les règles), **D250** (les écrans), **D250 bis** (la lisibilité de la porte). Le serveur n'est pas modifié par ce chantier : aucune route, aucun champ, aucune migration.
>
> Version du document : 1.0 — branche de référence `feat/ladresse-se-tape-a-lecran`, état au **09/12/2026**.
>
> **Ce cahier se joue seul, sur un appareil et un navigateur.** Un compte suffit.
>
> **Ce fichier `.md` fait foi.**

---

## 1. Objet et périmètre

### 1.1 Ce que le produit promet, en trois phrases

Quand la recherche de lieux ne trouve pas une adresse — ou ne répond pas du tout — le membre peut la **taper lui-même**, sur les deux fronts, sans quitter l'écran où il est.

Une adresse tapée exige **la ville et le pays**, rien d'autre, et le **pays se choisit** dans une liste au lieu d'être devin&eacute; d'un texte.

Elle ressort par **la même porte** qu'une suggestion : l'écran appelant reçoit « Ville, Pays » et ne sait pas d'où vient la valeur.

### 1.2 Ce que ce cahier couvre

| Chapitre | Domaine | Code |
|---|---|---|
| 6.1 | La porte : quand elle existe, quand on la désigne | `ADR-POR` |
| 6.2 | Ce qui est obligatoire, et ce qui ne l'est pas | `ADR-REQ` |
| 6.3 | Le sélecteur de pays | `ADR-PAY` |
| 6.4 | Les champs selon le genre de lieu | `ADR-CHP` |
| 6.5 | La sortie vers l'écran appelant | `ADR-SOR` |
| 6.6 | L'écran d'alerte : un cul-de-sac refermé | `ADR-ALE` |
| 6.7 | La langue | `ADR-LNG` |
| 6.8 | Le site : ses deux correctifs propres | `ADR-WEB` |
| 6.9 | Ce que le produit ne promet PAS | `ADR-NON` |

### 1.3 Ce que ce cahier NE couvre pas

- l'autocomplétion elle-même (suggestions, anti-rebond, jeton de session) : voir `RECETTE-01-WEB.md` § 5.9 et le relais serveur dans `RECETTE-03-API.md` ;
- le calcul de prix et les corridors, qui dépendent des coordonnées : voir `ADR-NON-2` pour ce que leur absence implique ;
- l'appariement des alertes, dont seul le **palier atteignable** est vérifié ici (`ADR-NON-3`) ;
- le lot 4 du chantier « adresses » (l'adoption du champ `adresse` par les écrans qui l'enregistrent) : **non livré**.

---

## 2. Prérequis

### 2.1 La pile

```sh
docker compose up -d && ./scripts/redpanda-bootstrap.sh   # courtier + Mailpit
npx tsx --env-file=.env packages/libs/prisma/scripts/seed-deals.ts
npm run dev                        # les SIX services
npx nx dev user-ui                 # le site, port 3000
npx nx start @yamba-app/mobile     # l'app Expo (`--go`)
bash scripts/smoke-services.sh
```

### 2.2 L'appareil

Un iPhone ou un Android **physique** via Expo Go, sur le même réseau que le poste : `exp://<IP-LAN>:8081`. L'URL `127.0.0.1` ne charge rien depuis un appareil — il faut l'IP LAN.

Le site se visite à `http://<IP-LAN>:3000` **ou** `http://localhost:3000` : le mode D48 (`API_PROXY_TARGET` + `NEXT_PUBLIC_API_BASE_URL=/api`) rend les cookies first-party sur n'importe quel hôte.

### 2.3 LE PRÉREQUIS PARTICULIER — rendre le relais muet

Six scénarios exigent que la recherche de lieux soit **indisponible**, ce qui n'est pas la même chose qu'une recherche sans résultat. **C'est toute la difficulté de ce cahier, et c'est aussi son sujet.**

```sh
# 1. arrêter trip-service servi par Nx (il détient le verrou de la cible)
lsof -nP -iTCP:6002 -sTCP:LISTEN -t | xargs kill

# 2. le relancer depuis son bundle, SANS la clé Google
cd apps/trip-service && GOOGLE_MAPS_SERVER_API_KEY= node --env-file=../../.env dist/main.js
```

Node laisse l'environnement du processus **gagner** sur `--env-file` ; `nx serve`, lui, réimposerait la clé du `.env` racine. Vérification en une commande :

```sh
curl -s -w '\n%{http_code}\n' "http://127.0.0.1:8080/api/places/autocomplete?input=Brazza&language=fr"
# attendu : {"status":"error",…,"code":"PLACES_UNAVAILABLE"} et 503
```

**Pourquoi la clé et pas autre chose** : clé absente, Google qui refuse et appel impossible suivent **le même chemin** dans `places.service.ts` (`return null`), que le contrôleur traduit en 503 `PLACES_UNAVAILABLE`. Le front reçoit donc exactement la réponse d'une vraie coupure. Couper le réseau du poste couperait aussi Mongo Atlas, Redis Upstash et Metro.

**Détail qui rend la bascule fiable** : le test de la clé est **avant** la lecture du cache Redis. Les suggestions mises en cache ne masquent pas la panne.

Pour revenir : arrêter ce processus et relancer le bundle **sans** le préfixe, ou redémarrer `npm run dev` en entier.

### 2.4 Les deux régimes à ne jamais confondre

| situation | comment l'obtenir | ce que l'écran doit dire |
|---|---|---|
| **aucun résultat** | taper `Zzzzzz` (relais actif) | « Aucune ville trouvée » / « Aucun lieu ne correspond à cette recherche. » |
| **indisponible** | § 2.3 | « La recherche de lieux est indisponible. Tu peux saisir le lieu à la main. » |

Confondre les deux est le défaut que D246 et D247 ont payé. **Un scénario joué dans le mauvais régime ne prouve rien.**

---

## 3. Conventions de consignation

- **conforme** / **non conforme** / **non joué** / ⏭ **non jouable** (avec motif).
- Une anomalie se consigne avec : le code du scénario, la gravité (bloquante / majeure / mineure), le geste exact, l'attendu, l'obtenu.
- Les corrections partent en PR **groupées par domaine**, jamais scénario par scénario.

---

## 4. Les scénarios

### 6.1 `ADR-POR` — la porte : quand elle existe, quand on la désigne

La règle a **deux étages**, et c'est volontaire : la porte est offerte presque toujours, elle n'est **désignée** que quand la question vient de se poser.

| № | procédure | attendu | état |
|---|---|---|---|
| **ADR-POR-1** | Téléphone. Recherche → champ « Départ ». **Ne rien taper.** | Sous le champ : une icône crayon et « **Saisir l'adresse à la main** », **lisible** — même poids de texte qu'une suggestion, pas un gris pâle. **Pas** de « Adresse introuvable ? » | **conforme** (09/12, après correction D250 bis — **non conforme** avant) |
| **ADR-POR-2** | Taper `Braz` d'un coup et regarder la zone sous le champ pendant le chargement. | La porte **s'efface** le temps du chargement, puis revient. Aucun clignotement à chaque frappe. | **conforme** (09/12) |
| **ADR-POR-3** | Taper `Zzzzzz` (relais **actif**). | « Aucune ville trouvée », **puis** « **Adresse introuvable ?** » et la porte, **mise en avant** (couleur d'accent, pastille teintée). | **conforme** (09/12) |
| **ADR-POR-4** | Taper `Paris` (relais actif), regarder **sous** la liste des suggestions. | La porte est là, **discrète**, **sous** les propositions — pas seulement sur une liste vide. | non joué |
| **ADR-POR-5** | Relais **muet** (§ 2.3). Taper `Paris`. | « La recherche de lieux est indisponible. Tu peux saisir le lieu à la main. » **et** la porte mise en avant. | non joué |
| **ADR-POR-6** | Comparer ADR-POR-1 et ADR-POR-3 côte à côte. | Les deux états se **distinguent** (la question, l'accent) **sans** que le premier soit illisible. | non joué |

> **ADR-POR-4 est le scénario le plus important du chapitre.** La bonne adresse manque le plus souvent d'une liste qui **n'est pas** vide — un lieu d'échange, par exemple, où Google propose trois rues voisines mais pas la bonne.

### 6.2 `ADR-REQ` — ce qui est obligatoire, et ce qui ne l'est pas

| № | procédure | attendu | état |
|---|---|---|---|
| **ADR-REQ-1** | Ouvrir la porte, valider **immédiatement** (« Utiliser cette adresse ») sans rien remplir. | Refus, et le message « **Il manque : Ville, Pays** ». Les deux champs signalés. L'écran ne se ferme pas. | **conforme** (09/12) |
| **ADR-REQ-2** | Remplir **seulement** la ville, valider. | « Il manque : **Pays** » — et non « Ville, Pays ». | non joué |
| **ADR-REQ-3** | Lire le message de l'étape précédente. | Les champs sont nommés **dans la langue du lecteur** (« Pays »), jamais par leur nom technique (`countryCode`). | non joué |
| **ADR-REQ-4** | Lieu d'échange. Remplir ville + pays, laisser **rue** et **code postal** vides, valider. | **Accepté.** Ni la rue ni le code postal ne sont requis (D240 ③). | non joué |
| **ADR-REQ-5** | Lieu d'échange, pays = **France**. Code postal `7501` (quatre chiffres), valider. | Refus signalant le **code postal**. Avec `75012` : accepté. | non joué |

> **Si un scénario de ce chapitre réclame la rue ou le code postal, c'est une anomalie majeure** : le formulaire aurait réécrit une règle au lieu de l'appeler.

### 6.3 `ADR-PAY` — le sélecteur de pays

| № | procédure | attendu | état |
|---|---|---|---|
| **ADR-PAY-1** | Champ « Pays », taper `cote` (sans accent, sans apostrophe). | « **Côte d'Ivoire** » apparaît. | **conforme** (09/12) |
| **ADR-PAY-2** | Effacer, taper `ci`. | La **Côte d'Ivoire est première**, avant les autres pays contenant « ci ». | **conforme** (09/12) |
| **ADR-PAY-3** | Taper `ivoire`. | La Côte d'Ivoire apparaît : la recherche porte sur **n'importe où** dans le nom, pas seulement son début. | non joué |
| **ADR-PAY-4** | Ouvrir le sélecteur **sans rien taper**. | La liste **complète** s'affiche, triée par nom. | non joué |
| **ADR-PAY-5** | Parcourir la liste entière. | **Aucun code à deux lettres** n'est affiché comme nom de pays. Un pays dont le système ne connaît pas le nom localisé est **absent**, jamais affiché « CG ». | non joué |
| **ADR-PAY-6** | Taper `zzzz`. | « Aucun pays ne correspond » — et non une liste vide muette. | non joué |

> **Écarté volontairement, à ne pas consigner comme anomalie** : il n'existe **aucun ordre préférentiel** (la France et les neuf corridors ne sont pas en tête). La liste est triée par **nom localisé**, donc son ordre **change avec la langue**. La Côte d'Ivoire en tête sur `ci` est une correspondance **exacte de code ISO**, pas une préférence.

### 6.4 `ADR-CHP` — les champs selon le genre de lieu

Deux choses décident des champs affichés, et aucune n'est une préférence : le **genre** de lieu demandé, et le **pays** choisi.

| № | procédure | attendu | état |
|---|---|---|---|
| **ADR-CHP-1** | Recherche ou publication → champ **ville** → la porte. | Deux champs : **Ville**, **Pays**. Pas de rue : une ville n'a pas de rue. | non joué |
| **ADR-CHP-2** | Publier un trajet → **« Lieu d'échange »** → la porte. | **En plus** : **Rue**, **Complément**, **Code postal**. | non joué |
| **ADR-CHP-3** | Dans ce formulaire, choisir **Côte d'Ivoire**. | Le champ « **Code postal** » **disparaît**. | non joué |
| **ADR-CHP-4** | Y choisir ensuite **France**. | Le champ « Code postal » **réapparaît**. | non joué |
| **ADR-CHP-5** | Profil → « Ta ville » (le pays y est déjà fixé) → la porte. | Le pays est **affiché et verrouillé**, il ne se change pas. | non joué |

> **Cinquante pays n'ont pas de code postal** dans la liste du produit, dont neuf corridors majeurs (Congo, RD Congo, Côte d'Ivoire, Cameroun, Gabon, Bénin, Togo, Mali, Burkina). Un pays **inconnu** est supposé en avoir : *on ne retire pas un champ sur un doute.*

### 6.5 `ADR-SOR` — la sortie vers l'écran appelant

| № | procédure | attendu | état |
|---|---|---|---|
| **ADR-SOR-1** | Taper `Oyo`, choisir **République du Congo**, valider. | Retour à l'écran d'avant, le champ affiche « **Oyo, République du Congo** » — la forme « Ville, Pays », identique à celle d'une suggestion. | **conforme** (09/12) |
| **ADR-SOR-2** | Même geste, et regarder la valeur affichée. | Le **nom** du pays, jamais son code (« Oyo, CG » serait une anomalie). | non joué |
| **ADR-SOR-3** | Dans le formulaire, toucher le **retour**. | Retour **à la recherche**, pas à l'écran d'avant, **et la frappe est conservée**. | non joué |
| **ADR-SOR-4** | Après ADR-SOR-1, relancer la recherche. | La recherche part avec la ville tapée et rend un résultat ou une liste vide — elle ne se bloque pas faute de `placeId`. | non joué |

### 6.6 `ADR-ALE` — l'écran d'alerte : un cul-de-sac refermé

Cet écran **refuse** le texte nu, et c'est juste : le serveur exige un code pays ISO. Il offre pourtant la saisie manuelle, parce qu'elle rend un code **choisi**. **Deux portes, deux régimes, un seul écran.**

| № | procédure | attendu | état |
|---|---|---|---|
| **ADR-ALE-1** | Relais **muet** (§ 2.3). Favoris → créer une alerte → champ « Départ ». | La phrase stricte **ne dit plus** qu'aucune ville ne peut être choisie, et la porte manuelle est offerte. | non joué |
| **ADR-ALE-2** | Y taper `Brazzaville` et valider **au clavier** (touche de recherche), sans passer par la porte. | **Refusé** : le texte nu n'est pas recevable sur cet écran. | non joué |
| **ADR-ALE-3** | Passer par la porte : ville + pays choisis, valider. | L'alerte **se crée**, **sans réseau Google**, et apparaît dans la liste. | non joué |
| **ADR-ALE-4** | Relais muet toujours. Chercher le bouton « Réessayer ». | Il existe toujours : une indisponibilité est le plus souvent passagère. | non joué |

### 6.7 `ADR-LNG` — la langue

| № | procédure | attendu | état |
|---|---|---|---|
| **ADR-LNG-1** | Téléphone : **Paramètres** → langue **anglaise**. Rouvrir le formulaire. | Libellés, question (« Address not found? »), bouton (« Use this address ») **en anglais**. | non joué |
| **ADR-LNG-2** | Ouvrir le sélecteur de pays. | Les pays sont écrits **en anglais** et triés selon l'ordre alphabétique **anglais** — un ordre différent du français. | non joué |
| **ADR-LNG-3** | Parcourir tout le formulaire en anglais. | **Aucun chemin de clé** affiché (`adresse.porte`, `places.manual`…). | non joué |
| **ADR-LNG-4** | Site en anglais, rejouer ADR-WEB-1 et ADR-POR-4. | Mêmes phrases en anglais, mêmes places. | non joué |

> **ADR-LNG-3 vise un angle mort réel** : le contrôle i18n de la CI compare FR et EN **entre eux**, donc une clé absente **des deux** côtés passe. Le typecheck ne voit rien non plus (un gabarit se type toujours). Seul l'écran le dit — c'est le défaut D83.

### 6.8 `ADR-WEB` — le site : ses deux correctifs propres

| № | procédure | attendu | état |
|---|---|---|---|
| **ADR-WEB-1** | Accueil → champ « Départ » → taper `Zzzzzz`. | « **Aucun lieu ne correspond à cette recherche.** » **Avant ce lot, la liste se fermait et l'écran se taisait.** | non joué |
| **ADR-WEB-2** | Même état. | « **Adresse introuvable ?** » et le lien « Saisir l'adresse à la main ». | non joué |
| **ADR-WEB-3** | Taper `Paris`, puis survoler le lien sous les suggestions. | Le lien est **lisible** (pas gris clair) et passe à la couleur d'accent au survol. | non joué |
| **ADR-WEB-4** | Ouvrir le formulaire, cliquer le champ « Pays ». | C'est le sélecteur **du système** ; taper les premières lettres y navigue. | non joué |
| **ADR-WEB-5** | Site **en anglais**. Viser la croix d'effacement du champ de lieu (inspecteur ou lecteur d'écran). | Son nom accessible est « **Clear the field** ». **Avant ce lot : « Effacer », en toute langue.** | non joué |

### 6.9 `ADR-NON` — ce que le produit ne promet PAS

**À lire AVANT de jouer.** Quatre comportements **conformes** qui ressemblent à des défauts.

| № | ce qu'on observe | pourquoi c'est conforme |
|---|---|---|
| **ADR-NON-1** | Sur le **site**, sur un champ **vide**, la porte n'apparaît pas du tout. | La liste déroulante ne s'ouvre que s'il y a quelque chose à montrer (suggestions, indisponibilité, « aucun résultat »). Ouvrir une liste ne contenant que la porte serait un changement de produit. **Écart nommé, arbitrage ouvert.** |
| **ADR-NON-2** | Une adresse tapée n'a **pas de coordonnées**, et la fourchette de prix retombe sur sa base de repli. | *Mieux vaut une absence qu'une valeur qui a l'air juste* (D240) : géocoder rendrait le centre de la ville. |
| **ADR-NON-3** | Une alerte créée à la main **n'est pas** notifiée pour un trajet d'une ville **voisine**. | Les paliers d'appariement 1 (`placeId`) et 3 (coordonnées à moins de 50 km) sont hors d'atteinte ; le **palier 2** — codes ISO + ville normalisée, score 100 — l'est. Elle apparie donc **exactement sa ville**. C'est un périmètre, pas une panne. |
| **ADR-NON-4** | Un code postal d'un **format inconnu** n'est pas refusé. | Dix formats sont connus (FR, BE, CH, CA, US, MA, DZ, TN, SN, NG) ; tout pays absent est **permissif**, y compris le Royaume-Uni. *Un format qu'on ne maîtrise pas se laisse passer plutôt que de refuser une adresse juste.* |

---

## 5. Tableau de consignation

| chapitre | scénarios | conformes | non conformes | non joués |
|---|---|---|---|---|
| `ADR-POR` | 6 | 3 | 0 *(1 corrigé le 09/12)* | 3 |
| `ADR-REQ` | 5 | 1 | 0 | 4 |
| `ADR-PAY` | 6 | 2 | 0 | 4 |
| `ADR-CHP` | 5 | 0 | 0 | 5 |
| `ADR-SOR` | 4 | 1 | 0 | 3 |
| `ADR-ALE` | 4 | 0 | 0 | 4 |
| `ADR-LNG` | 4 | 0 | 0 | 4 |
| `ADR-WEB` | 5 | 0 | 0 | 5 |
| `ADR-NON` | 4 | — | — | 4 |
| **total** | **43** | **7** | **0** | **36** |

### Ce qui a déjà été joué, et ce que ça a coûté

Session du **09/12/2026**, iPhone physique via Expo Go, relais Google **actif** :

| scénario | résultat |
|---|---|
| `ADR-POR-1` | **non conforme** → corrigé le jour même (D250 bis), puis **conforme** |
| `ADR-POR-2`, `ADR-POR-3`, `ADR-REQ-1`, `ADR-PAY-1`, `ADR-PAY-2`, `ADR-SOR-1` | **conformes** |

**Sept scénarios joués, une anomalie majeure trouvée.** Le lot D250 avait été livré avec 66 fiches neuves et six contre-essais, tous verts, et une dette écrite : *aucun écran n'a été vu*. Le premier regard a trouvé un défaut en trois minutes.

> *Un correctif d'interface non regardé n'est pas un correctif, c'est une hypothèse déployée* (D107).

---

## 6. Critères de sortie

1. **`ADR-POR` complet** — c'est le chapitre qui porte la décision D250 bis, et celui qui a déjà rendu une anomalie.
2. **`ADR-ALE` complet** — l'écran d'alerte est le seul dont le comportement **change de nature** (un cul-de-sac devient une issue), et le seul où la saisie libre reste refusée. Un défaut y est bloquant.
3. **`ADR-CHP-3` et `ADR-CHP-4`** — le code postal qui disparaît et réapparaît est la seule règle du lot dont l'effet dépend d'une **donnée** (le pays) et non d'un état d'écran.
4. **`ADR-LNG-3`** — une clé i18n manquante n'est visible nulle part ailleurs que sur l'écran.
5. Aucune anomalie **bloquante** ouverte ; les **majeures** consignées avec leur reproduction.

---

## 7. Ce que les fiches couvrent déjà (et pourquoi ce cahier existe quand même)

| garde automatique | ce qu'elle prouve | ce qu'elle ne prouve pas |
|---|---|---|
| `adresse-saisie.spec.ts` (48 + 18 fiches) | les règles pures : champs requis, formats, pays, les deux étages de la porte | qu'un écran les **appelle** |
| `ladresse-se-tape.spec.ts` (27) · `…-sur-le-site.spec.ts` (20) | que les écrans appellent les règles, aux bons endroits, et que les clés existent dans les deux langues | qu'un humain **voie** la porte |
| contre-essais (6) | que les gardes rougissent quand on casse ce qu'elles gardent | — |

**C'est exactement l'écart qu'ADR-POR-1 a mesuré** : 66 fiches vertes, et une porte invisible. Une fiche lit un fichier ; elle ne regarde pas un écran.
