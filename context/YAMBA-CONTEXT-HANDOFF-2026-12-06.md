# Handoff — 6 décembre 2026

*Journée de **chantiers de tri** : cinq décisions gravées (D235 → D239), **cinq PR**,
dont une fusionnée et **quatre vertes en attente d'une main**. Le fil conducteur se
résume en une phrase — **un tri classe la valeur qu'il AFFICHE, et se pagine sur une
clé qui existe toujours** — et il a fallu quatre lots pour la faire tenir partout.*

> **Ce handoff est écrit à la demande, en cours de journée.** Les quatre PR ouvertes
> sont **toutes à 22/22** et **toutes `MERGEABLE`** au moment de l'écriture : le seul
> geste qui reste est de les fusionner, dans l'ordre indiqué au § 3.

---

## 1. Où en est le dépôt — **la question se pose à la machine**

```sh
git log --oneline -1 origin/dev      # le dernier commit fusionné
gh pr list --state open              # ce qui attend une main
gh pr checks <n>                     # et on COMPTE les contrôles, par leur nom
```

> *Un état recopié dans un document n'est pas une information, c'est une date de
> péremption qu'on n'écrit pas* (handoff du 03/12).

**Horodaté au 06/12/2026, 11 h** — et jamais mis à jour ensuite, c'est voulu :

| | |
|---|---|
| `dev` | **4f6533ab** (#571, D235) |
| PR ouvertes | **4** — #572, #573, #574, #575 |
| contrôles sur chacune | **22/22**, zéro échec |
| branches distantes | **84** — les fusionnées ne sont pas supprimées (le classifieur refuse `--delete-branch`) |

### La plateforme de tests, MESURÉE sur `dev` après #571

| projet | fiches | suites |
|---|---|---|
| auth-service | **816** | 76 |
| trip-service | **623** | 40 |
| deal-service | **799** | 54 |
| notification-service | **137** | 12 |
| message-service | **142** | 21 |
| user-ui | **977** | 60 |
| mobile | **3 494** | 157 |
| **total** | **6 988** | **420** |

Et ce que chaque PR ouverte y ajoute, **mesuré sur sa branche après fusion de `dev`** :

| PR | décision | ce qui bouge |
|---|---|---|
| #572 | D236 | deal-service **799 → 812** (55 suites) |
| #573 | D237 | mobile **3 494 → 3 502** |
| #574 | D238 | mobile **→ 3 505**, user-ui **977 → 995** (61 suites) |
| #575 | D239 | trip-service **623 → 631**, user-ui **977 → 980** |

---

## 2. Ce qui a été fait, et **ce que chaque lot a trouvé**

### Chantier « tri » — quatre lots, clos

L'utilisateur a signalé deux fois « le bug de tri (toujours présent) ». **Trois défauts
différents se cachaient derrière cette phrase**, et tous les trois se lisent de la même
façon à l'écran.

**D235 (#571, FUSIONNÉE) — le serveur de recherche.**
« Les mieux notés » rendait **2 trajets sur 8** : page 1 servait un `nextCursor`, page 2
rendait zéro, avec `totalCount: 8`. Rejoué sur Prisma, le mur est visible —
`curseur 1e28 -> 0` alors que six trajets suivent. Cause : `carrierRatingSnapshot` est
**absent** sur 15 documents et **explicitement `null`** sur 37 ; Prisma fabrique la
condition de curseur depuis la valeur de la ligne-curseur, et `clé = null AND id > curseur`
**ne matche pas un champ ABSENT**. C'est le piège §6.5, payé pour la **septième** fois et
la **première dans un curseur de tri**.

> **Un `null` et un champ absent ne se distinguent pas à la lecture d'un document ; ils
> se distinguent à la lecture d'un FILTRE — et un curseur est un filtre.**

Second défaut du même lot : « Prix le plus bas » rendait `… 24,85 · 29,62 · 26,00`, les
deux derniers **inversés à l'écran**, parce que le tri lisait un prix **figé à la
publication** quand la carte affiche un total **recalculé à la lecture**. Les deux tris
rejoignent donc le patron « fenêtre bornée + curseur-offset » de `relevance`, et classent
la valeur du DTO. *Deux défauts qui se corrigent d'un même geste n'étaient pas deux
défauts.*

**D236 (#572) — les listes d'activité.**
« Mes envois » triait sur `createdAt` quand l'écran affiche `requestedAt`. Mesuré sur un
Expéditeur à six réservations : `20/11, 21/11, 16/11, 20/11, 26/11, 29/11` à l'écran,
pendant que le **Voyageur**, pour les mêmes réservations, voyait le bon ordre. Et sur un
jeu d'essai créé d'un bloc, `createdAt` est identique **à la seconde** : l'ordre rendu
était l'ordre d'insertion Mongo.

> **Une liste triée sur une date que l'écran ne montre pas n'a pas l'air mal triée : elle
> a l'air aléatoire.** Et un bug qui a l'air aléatoire ne se rapporte pas, il s'endure.

**D237 (#573) — les fronts de recherche.**
Le rejeu de D106 envoyait l'intention mémorisée au **serveur** sans rappeler aucun des
cinq `set*` : après un remontage, le serveur appliquait « Prix le plus bas » pendant que
la feuille affichait « Pertinence » **cochée** — et **le geste suivant annulait en
silence le tri choisi**. Sur le site, `sort !== "earliest"` était **vrai en permanence**
(la pastille « filtres actifs » allumée sur une page vierge) : la régression que D101
avait corrigée sur le **téléphone** trois semaines plus tôt.

**D238 (#574) — Mes trajets.**
Un trajet publié dont le départ est passé restait **« En ligne »** sur le téléphone — et,
la section étant triée par date croissante, **en tête de l'écran**. Le site le rangeait
dans « Historique ». La fenêtre n'était pas de 24 h : le cron de complétion **saute tout
trajet portant une réservation vivante**.

### Chantier « adresses » — lot 1 de 4

**D239 (#575) — l'adresse structurée par le relais.**
Le masque Google portait `addressComponents` **depuis A211** : les composants d'adresse
traversaient le réseau à chaque appel et étaient **jetés au mapping**. Donc **aucun champ
ajouté, aucun palier de facturation changé, aucune API à activer** — le travail était un
mapping, pas un achat. C'est D102 un étage plus bas.

---

## 3. **Ce qu'il faut faire en premier** — l'ordre de fusion

Les quatre PR sont **indépendantes** (aucun fichier de code commun) et toutes vertes.
Mais elles touchent **les mêmes lignes de `context/`**, donc **chaque fusion rend les
trois autres `CONFLICTING`**. L'ordre n'a pas d'importance ; la procédure, si :

1. fusionner **une** PR ;
2. sur chacune des suivantes : `git merge origin/dev`, puis **résoudre en gardant les
   deux côtés** ;
3. vérifier, et seulement ensuite pousser.

> **Un conflit de documents cumulatifs ne se recoud pas à la main : il se MESURE.**
> La résolution des trois conflits de ce matin s'est faite avec un script qui ① garde les
> deux côtés, ② **vérifie que chaque ligne non vide des DEUX parents survit** dans le
> résultat, et ③ **refuse de s'appliquer à un fichier qui n'est pas dans `context/`**.
> Résultat des neuf fichiers résolus : **0 ligne perdue**, aucun doublon de décision au
> registre.
>
> Les deux règles d'ordre qui comptent : le **registre** est une table **du plus récent
> au plus ancien** (la décision de la branche passe AVANT celle de `dev`), les **documents
> cumulatifs** sont chronologiques (celle de `dev` d'abord).

---

## 4. **Ce qui n'est PAS vérifié** — et c'est la liste la plus importante

| | |
|---|---|
| **Les écrans** | **Aucune des quatre PR n'a été VUE sur un appareil.** Les correctifs de D237 et D238 sont des règles pures gardées par des fiches et des contre-essais ; *un correctif d'interface non regardé n'est pas un correctif, c'est une hypothèse déployée* (D107). Les checklists de recette manuelle sont dans `YAMBA-DOC-METIER.md` (§ D237 : 7 gestes iOS, 7 Android, 6 web ; § D238 : 9 gestes) |
| **La recette navigateur** | `npx nx e2e e2e` **n'a pas été jouée**, et elle n'est pas un contrôle de CI — *une dérive y reste invisible jusqu'à la prochaine passe manuelle* |
| **Le relais d'adresse** | D239 a été éprouvé par des fiches, **jamais contre le vrai Google** : aucune clé n'a été appelée aujourd'hui |
| **Redpanda** | non lancé (démon Docker arrêté) : `notification-service` est `degraded`, ses deux consommateurs à l'arrêt. Rien de ce qui précède n'en dépend |

### Le seul contre-essai joué sur la pile vivante

D235 a été vérifié **sur le service réel**, et c'est la seule mesure de bout en bout de la
journée : le bundle reconstruit lancé sur le port **6902** à côté de la pile, les quatre
tris parcourus **jusqu'au bout**.

| tri | reçus | uniques | totaux affichés |
|---|---|---|---|
| `bestRated` | **8 / 8** *(2 avant)* | 8 | — |
| `lowestPrice` | 8 / 8 | 8 | **11,05 · 17,95 · 21,40 · 24,85 · 26 · 26 · 26 · 29,62** |
| `earliest` | 8 / 8 | 8 | inchangé |
| `relevance` | 8 / 8 | 8 | inchangé |

---

## 5. Les trois pièges payés aujourd'hui — **à ne pas repayer**

### ① Un vert mis en cache n'est pas un vert

La batterie locale de D235 est passée **11/11** sur `nx run-many --target=typecheck`…
et la CI a rougi **trois contrôles** sur `TS6307`. Cause :

```
Nx read the output from the cache instead of running the command for 2 out of 11 tasks.
```

`user-ui` était l'un des deux, **mis en cache avant le déplacement d'un fichier**. Nx
calcule son empreinte sur les entrées de SON projet : un fichier apparu dans un autre
paquet n'en fait pas partie.

> **Dès qu'un lot DÉPLACE, AJOUTE ou SUPPRIME un fichier partagé, la batterie se rejoue
> avec `--skip-nx-cache`.** Ni le diff, ni un typecheck de projet, ni `nx run-many` avec
> cache ne le signalent.

### ② Un paquet dont les consommateurs listent le fichier d'entrée est un paquet à UN fichier

L'erreur ci-dessus disait :

```
error TS6307: File 'packages/libs/pricing/src/prix-comparable.ts' is not listed within
the file list of project 'apps/user-ui/tsconfig.json'.
```

`apps/user-ui/tsconfig.json` ne déclare pas `packages/**` : il liste les fichiers partagés
**un par un**. **Quatre `tsconfig` de deux fronts** nomment `pricing/src/index.ts`. Un
second fichier dans ce paquet les casse tous.

### ③ Un contrôle requis absent n'est pas un contrôle vert

**#574 n'a joué qu'UN contrôle pendant une demi-heure** (`Branches sans PR`, qui vient
d'un autre workflow) : `ci.yml` n'avait **pas déclenché** sur l'ouverture de la PR. Une
fermeture/réouverture **n'a rien changé** (les deux événements à deux secondes d'écart
ont été coalescés) ; c'est le **`synchronize`** du push de fusion qui l'a enfin lancée.

> *« CI OK » se vérifie en COMPTANT les contrôles par leur nom.* Ici il y en avait **un
> sur vingt-deux**, et il était **vert** : la couleur ne disait rien.

---

## 6. Ce qui attend un arbitrage **de l'utilisateur**

| sujet | la question | ma recommandation |
|---|---|---|
| **L'adresse du destinataire** | le cadrage « adresses » la cite ; `BookingRecipientSnapshot` ne porte **que** prénom, nom, téléphone, e-mail | **ne pas l'ajouter** — Yamba est de **lieu à lieu** ; l'ajouter créerait une obligation RGPD sur la donnée d'un **tiers** pour une livraison que le Voyageur n'a jamais promise |
| **L'adresse de rue du Voyageur** | `Address.streetLine1` / `postalCode` sont collectés, et le produit n'affiche que « ville, pays » — **aucun consommateur** | lui donner un usage (pré-remplissage Stripe, facturation) **ou cesser de la collecter** |
| **Géocoder une adresse manuelle** | le cadrage le propose | **non** — vérifié champ par champ, rien n'en dépend (prix au kilo par corridor, cohérence jugée sur la **ville**, carte refusée depuis D233). **Donc aucune API Google supplémentaire à activer** |
| **Le nom des sections de « Mes trajets »** | « À finaliser / En ligne / Passés » (téléphone) contre « À finaliser / À venir / Historique » (site) | adopter le **triplet du téléphone** (trois états, là où le site mêle un état et un temps) — mais *un effet d'interface se REGARDE* (D98), donc ça demande un écran |
| **Les favoris** | triés sur la date du favori, trajets **passés** servis sans être distingués dans une liste qui affiche des dates de départ | les séparer « À venir / Passés » — **changement d'écran**, pas correctif de tri |

---

## 7. Les dettes NOMMÉES par la journée, non traitées

| dette | ce qui a été mesuré |
|---|---|
| **L'A224 des services** | `apps/trip-service/tsconfig.json` ne référençait pas son programme de fiches : **sept erreurs de typage dormaient** dans trois fiches, `nx test` vert (le préréglage Nx de ts-jest ne rend pas les diagnostics). **Corrigé pour trip-service seulement.** Même cas : `api-gateway`, `deal-service`, `notification-service`, `message-service`, `admin-ui` |
| **Le site charge encore Google dans le navigateur** | **10 montages de `CityAutocomplete` dans 6 composants**, contre **1** qui passe par le relais — et `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` est dans le bundle client. C'est le lot 3 du chantier « adresses » |
| **Les trois listes de réservations ne sont pas paginées** | `findMany` sans `take` : un Expéditeur à mille envois reçoit mille lignes |
| **`carrierRatingSnapshot` n'est plus une clé de tri** | il ne sert plus qu'à l'échelle de prix de la pertinence. Le rafraîchir à chaque avis serait une écriture en éventail inter-services — refusée. Sa **suppression** est un lot de nettoyage |
| **Le compte annoncé reste borné à la fenêtre** (200) | sur les trois tris classés en mémoire. Tension assumée avec ANO-API-11 (« un tri change l'ordre, jamais le nombre »), sans objet aux volumes actuels |
| **Deux captures vides** | `context/captures/5-12` (`02.32.32`, `02.35.27`, 0 octet) |
| **L'adhésion Apple Developer** | toujours absente : aucune construction signée, donc aucun effet natif regardable sur un appareil à jour |

---

## 8. La suite du chantier « adresses »

| lot | objet |
|---|---|
| **1** | ✅ **#575** — le relais rend l'adresse structurée (fait) |
| **2** | le mode **« Saisir manuellement »** dans `CityPicker` (téléphone, 5 routes déjà) et dans le composant relais du site : champs structurés, autocomplétion native, validation par pays, retour à l'autocomplétion |
| **3** | **le site quitte le navigateur** : les 10 montages passent au relais, `lib/googlePlaces.ts` et la clé publique **disparaissent** |
| **4** | **les écrans adoptent le composant** : lieu d'échange, profil, alertes, adresse principale du Voyageur |

**Deux vérifications de doc faites aujourd'hui, à ne pas refaire de mémoire** :

- les paliers de facturation : `addressComponents`, `formattedAddress` et `postalAddress`
  sont **tous trois *Essentials*** ; `displayName` est **Pro** et était **déjà** au
  masque → **le palier ne bouge pas** ;
- **« `textContentType` iOS, `autoComplete` Android » est périmé** : `autoComplete` couvre
  **les deux** plateformes pour `street-address` et `postal-code`, la doc React Native
  **recommande** de le préférer, et `textContentType` est **iOS seulement**. Les extras
  `postal-address-locality` / `postal-address-region` sont **Android seulement**.

---

## 9. Les cinq phrases de la journée

> **Un tri classe la valeur qu'il AFFICHE.** (D235)

> **Un `null` et un champ absent se distinguent à la lecture d'un FILTRE — et un curseur
> est un filtre.** (D235)

> **Une clé de tri qui vaut la chaîne vide ne trie pas : elle met en tête.** (D238)

> **Un défaut recopié n'est pas un défaut : c'est trois défauts qui vont diverger.** (D237)

> **Un vert mis en cache n'est pas un vert quand la liste des fichiers a changé.** (D235 bis)
