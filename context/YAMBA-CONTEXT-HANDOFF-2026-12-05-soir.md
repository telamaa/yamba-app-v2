# Handoff — 5 décembre 2026, soir

*Session d'autonomie de trois heures, pendant une absence. **Quatre PR ouvertes**,
dont trois vertes au moment de l'écriture, et **le lot 3 du chantier « création de
trajet » rendu en PROPOSITION plutôt qu'en code** — pour une raison dite au § 4.*

---

## 1. L'état, horodaté — **et il se repose à la machine**

```sh
git log --oneline -1 origin/dev
gh pr list --state open
```

**Au 05/12/2026, fin de journée :**

| | |
|---|---|
| `dev` | **d8ad2b7f** (#558) |
| PR ouvertes | **#559, #560, #561, #562, #563** |
| branche en vol sans PR | aucune |

### Les cinq PR, dans l'ordre où elles doivent être fusionnées

| PR | branche | ce qu'elle fait | contrôles |
|---|---|---|---|
| **#559** | `docs/handoff-suite-du-5` | le handoff d'avant le redémarrage | **21/21 verts** (mesuré) |
| **#560** | `chore/deps` | **D226** — les correctifs de sécurité non majeurs | **22/22 verts** |
| **#561** | `feat/jauge-de-positionnement` | **D227** — la jauge de positionnement du prix | **22/22 verts** |
| **#562** | `feat/ce-que-tu-acceptes` | **D228** — les mots, la coupure, la monnaie | relancés |
| **#563** | `feat/trajet-en-ligne` | **D229** — le trajet prend la route | relancés |

> **#561, #562 et #563 sont EMPILÉES** : chacune contient les précédentes tant
> qu'elles ne sont pas fusionnées. **Les fusionner dans l'ordre 561 → 562 → 563**,
> et le diff de chacune se réduira tout seul.

### Un piège payé dans cette session, à ne pas repayer

**Une PR empilée ne déclenche AUCUN des 21 contrôles requis.** `ci.yml` porte
`on: pull_request: branches: [dev, main]` : une PR qui vise une branche de
fonctionnalité ne voit passer que `Branches sans PR`, qui vient d'un autre
atelier.

Mesuré : #562 et #563 affichaient **1 contrôle** au lieu de 22. Remède appliqué —
reciblage sur `dev`, puis **fermeture/réouverture** de la PR, parce qu'un
changement de base **ne déclenche rien** (les workflows écoutent `opened`,
`synchronize`, `reopened`, pas `edited`).

> *C'est la même famille que D164 : un contrôle déclenché par une PR ne peut pas
> rapporter ce que la PR ne déclenche pas.* Et la règle du dépôt tient : **« CI
> OK » se vérifie en COMPTANT les contrôles, jamais à la couleur.** Compter
> aurait donné 1 au lieu de 22 en trois secondes.

### La plateforme de tests, MESURÉE après #563

| projet | fiches | suites |
|---|---|---|
| mobile | **3 439** | 155 |
| user-ui | **949** | 57 |

Les cinq services sont inchangés (aucun n'a été touché par les trois lots).

---

## 2. Ce qui a été fait, et les cinq refus argumentés

### D226 — `chore/deps`, terminé

La batterie interrompue par le redémarrage a été **rejouée en entier** :
`npm ci --dry-run` code 0, tests **7/7**, typecheck **11/11**, smoke **6/6**,
build des fronts **2/2**.

`npm audit` : **70 → 48**, les **8 critiques fermées**, **0 correctif non majeur
restant**. `nx` reste 23.2.0, `imagekit` reste 6.0.0.

**Et la CI a trouvé ce que la batterie ne regardait pas** (D226 bis) : `zod`
4.4.3 → 4.6.7 est venu avec la passe et a changé la **sortie générée** de 16 455
lignes, pendant que les sept suites, les onze typechecks, le smoke et les deux
builds étaient verts. Trois écarts, classés avant de régénérer : nullable en
`type: [...]` (équivalent), `date-time` exigeant les secondes (correction RFC
3339 de zod, **aucun appelant touché**, vérifié), motif d'e-mail réécrit (**même
verdict sur neuf cas**).

> *Un essai à blanc dit ce qui sera INSTALLÉ, jamais ce que le code va GÉNÉRER.*
> `npm run generate:openapi` entre dans la batterie, et c'est écrit dans
> `CLAUDE.md`.

### D227 — la jauge (#561)

**Le constat ne se lit pas, il se calcule** : médiane d'un corridor domestique
**3,2 €/kg**, haut de fourchette **3,67**, prix minimum saisissable **5,00**.
Le verdict ne pouvait valoir que « au-dessus du marché », **sur tout corridor
intérieur européen**. *Un signal toujours présent n'est pas un signal* —
quatrième fois dans ce dépôt.

Et le dépôt disait lui-même lequel des deux nombres avait tort : l'en-tête de
`@packages/pricing` déroule l'exemple qui a **justifié D81** — « à **3,50 €/kg**
il vaut 8,05 € ». **Le prix de référence du moteur était interdit par le
formulaire qui le règle.**

→ plancher **5 → 3 €/kg** (borne métier, signalée), `price-gauge.ts` dupliqué à
l'octet près, et **`fourchetteAtteignable` balayée sur 256 corridors par front**,
avec contre-essai.

### D228 — ce que tu acceptes (#562)

« Soute » et « cabine » dans **dix dictionnaires**, pour un produit vendu en
train et en voiture. **Le mode change les MOTS, pas l'énumération** — zéro
migration, zéro contrat. « Tout accepté » devient une phrase qui dit ce qu'on
accepte, avec le lien vers les interdits. « Supplément » n'était pas coupé par sa
largeur mais par un `flex: 1`.

### D229 — le trajet prend la route (#563)

L'écran de fin ne montrait pas ce qu'il venait de créer. **La célébration de la
maison n'est pas remplacée** (D220 l'a arbitrée en recette) : la ligne se trace
AVANT. Trois concepts, départagés par la **collision de vocabulaire**. Et
l'écran gagne un **partage sans lien**, parce que le lien universel est une dette
d'infrastructure (D214).

### Les cinq refus, tous argumentés dans le registre

| refus | motif, vérifiable |
|---|---|
| « le gain net après la commission de **15 %** » | le taux est **12 %** (D16) et **la commission n'est pas prélevée sur le Voyageur** (COM-01 : payée par l'Expéditeur **en sus**, `carrierNetCents = transportCents`). L'afficher ainsi **amputerait de 12 % un nombre déjà net**. |
| une jauge sur les **suppléments** | un pourcentage appliqué à un prix déjà positionné n'a **ni corridor ni médiane**. Remplacé par : le supplément **en euros** sur le colis de référence. |
| créer des **produits de bagage par mode** | les deux franchises sont figées dans le contrat, le moteur de prix, le **snapshot immuable** et la recherche. *Avant de créer une donnée, on vérifie si ce qui manque n'est pas un MOT.* |
| **remplacer** la célébration de fin | elle a été arbitrée en recette (D220) et elle est partagée avec la remise et le site. L'effet **s'ajoute**. |
| « J'accepte toutes les catégories » | tout l'écran tutoie. *Une phrase à la première personne au milieu d'un écran à la deuxième se lit comme une erreur de copier-coller.* |

### Et deux écarts de règles CONSTATÉS, non corrigés

- **Un colis réservé peut peser 50 kg** (`booking-request.schema.ts`) quand
  aucun trajet publiable ne dépasse **30 kg** de capacité et que la recherche
  borne le colis à 30. Le 50 est l'intrus — **changement de contrat public, lot
  à part.**
- **Les rayons divergent entre les deux fronts** : voir § 3.

---

## 3. ⚠️ LOT 3 — LES LIEUX D'ÉCHANGE : audit rendu, **code NON écrit**

### Pourquoi la proposition s'arrête ici

Les trois autres lots ne touchaient **ni la base, ni le contrat public, ni la
réservation**. Celui-ci touche les trois, plus une **migration**, plus une règle
de **confidentialité**. Les consignes de la session disent *« ne modifie pas les
règles métier sans me le signaler »* et *« migrations additives et réversibles
uniquement »* : la bonne livraison en autonomie est donc un **audit décidable**,
pas un demi-chantier.

### 3.1 — Ce qui EXISTE DÉJÀ, et que le cadrage demande

**C'est la trouvaille principale de l'audit**, et c'est la sixième fois de la
journée que la réponse est dans le dépôt :

| demandé | état réel |
|---|---|
| « l'Expéditeur **choisit** un lieu de dépôt et un lieu de retrait » | **fait** — `apps/mobile/src/app/booking/places.tsx`, avec la règle « un seul lieu → pas de choix à faire » |
| « le choix est enregistré sur la réservation » | **fait** — `Booking.pickupPlace` / `deliveryPlace` (`BookingPlaceSnapshot`), posés par `booking-request.ts` |
| « deux lieux par type » | **possible** — `Trip.pickupLocations[]` et `deliveryLocations[]` existent, bornés à **10** côté serveur |
| « au moins un lieu de chaque » | **fait** — refus à la publication, `trip.schema.ts` |

### 3.2 — Ce qui MANQUE vraiment, mesuré

| № | défaut | où |
|---|---|---|
| **A** | **la saisie est un texte LIBRE** (`details`), sans `placeId`, sans coordonnées | `TripLocationPoint` |
| **B** | **le texte libre est PUBLIC** : la fiche publique sert `pickupLocations` **avec `details`** — une adresse précise tapée là est visible **avant toute réservation** | `trip-public.schema.ts:116` |
| **C** | **les rayons DIVERGENT entre les deux fronts** — le site propose **5, 10, 15, 20, toute la ville** ; le téléphone **5, 10, 20, toute la ville**. *Le 15 n'existe que d'un côté*, et le commentaire de `prisma/schema.prisma` dit « (5, 10, 15, 20) », donc décrit le site |
| **D** | **aucun maximum de 2** : le serveur accepte 10 lieux par type |
| **E** | **aucun garde-fou de doublon** : deux lieux identiques passent |
| **F** | **aucune cohérence ville** : un lieu de dépôt peut être à l'autre bout du monde |
| **G** | **pas de carte de prévisualisation** |

> **Le C est le plus instructif** : c'est exactement la famille D100/D101/D102 —
> *un contrat se vérifie dans les DEUX sens, ce que chaque client sait ÉMETTRE et
> ce qu'il sait LIRE.* Trois lots en deux jours l'ont déjà payé.

### 3.3 — Le modèle proposé — **additif et réversible**

```prisma
type TripLocationPoint {
  kind        LocationKind
  details     String?          // CONSERVÉ : la précision humaine (« devant le Relay »)
  flexibility LocationFlexibility
  radiusKm    Int?

  // ─── D230 (proposé) — le lieu devient un POINT, pas une phrase ───
  label       String?          // « Gare de Lyon » — le NOM, PUBLIC
  placeId     String?          // l'identifiant Google du lieu retenu
  lat         Float?
  lng         Float?
  addressLine String?          // « 20 bd Diderot, 75012 Paris » — JAMAIS public
}
```

**Trois décisions portées par ce modèle :**

**① L'ORDRE EST LE RÔLE.** Le premier élément du tableau est le lieu
**principal**, le second l'**alternatif**. Pas de champ `role` : une liste est
déjà ordonnée, et *deux sources de vérité pour la même information finissent par
se contredire.* Le serveur borne à **2**.

**② LE NOM EST PUBLIC, LA RUE NE L'EST PAS.** C'est la règle de
confidentialité, et elle est plus simple que « masquer l'adresse avant
acceptation » :

| champ | annonce publique | après réservation **acceptée** |
|---|---|---|
| `label` (« Gare de Lyon ») | **visible** | visible |
| `kind`, `flexibility`, `radiusKm` | **visibles** | visibles |
| `lat` / `lng` | **arrondis à 2 décimales** (≈ 1,1 km) | exacts |
| `addressLine` | **jamais servi** | servi aux deux parties |
| `details` | **jamais servi** *(correction du défaut B)* | servi |

*Un Voyageur veut que « Gare de Lyon » soit lu — c'est l'intérêt de son
annonce ; ce qu'il ne veut pas publier, c'est sa rue.* La règle distingue donc
le NOM du LIEU et son ADRESSE, au lieu de tout masquer ou de tout montrer.

**③ LA MIGRATION EST UNE LECTURE, PAS UNE ÉCRITURE.** Tous les champs sont
`?` : les trajets existants restent valides, `label` vaut `null`, et l'affichage
retombe sur `details`. **Aucun script n'est nécessaire** — et c'est la
définition d'additif et réversible. *Rappel du piège maison : un champ optionnel
ABSENT n'est filtrable par aucune requête Prisma+Mongo ; les écrivains posent
`null` explicitement.*

### 3.4 — Les rayons, revus **avec leur justification**

| lieu | proposé | pourquoi |
|---|---|---|
| **aéroport / gare** (un point) | exact · **2 km** · **5 km** | 2 km = l'emprise d'une gare et de ses sorties ; 5 km = un aéroport entier avec ses terminaux et ses parkings (CDG fait ~4 km de bout en bout). **Au-delà, ce n'est plus la gare**, et le libellé mentirait. |
| **zone de ville** | **3 km** · **10 km** · toute la ville | 3 km = un quartier, ~35 min à pied ; 10 km = une ville dense de part en part ; « toute la ville » pour les villes où tout rayon est du bruit. |

**Le 15 et le 20 disparaissent** : 20 km autour d'une gare n'est pas une gare, et
entre 10 et 20 il n'y a aucune différence de DÉCISION pour l'Expéditeur. *Un
choix qui ne change pas une décision est un choix de trop.*

**Et les deux fronts lisent la MÊME liste** — un sixième module pur dupliqué à
l'octet près, avec sa fiche de comparaison. C'est le correctif du défaut **C**.

### 3.5 — L'autocomplétion d'adresse

Le relais existe déjà et porte sa clé côté serveur (A211, D178) :
`GET /api/places/autocomplete` + `/details`, avec cache Redis, filtre de pays, et
un `genre` (`villes`, `villesEtAeroports`, `pays`).

**Il manque UN genre**, et c'est une ligne :

```ts
// apps/trip-service/src/lib/places.rules.ts
adresses: ["street_address", "premise", "point_of_interest", "transit_station"],
```

> **À vérifier dans la doc officielle avant d'écrire la ligne** : les types
> acceptés par `includedPrimaryTypes` et leur table (A ou B). Le fichier porte
> déjà la trace d'une vérification de ce genre pour `country`, et sa mise en
> garde sur la collection `(regions)`.

**Et le site doit passer par ce relais** — dette nommée : `CityAutocomplete`
charge encore la bibliothèque Google **dans le navigateur**, là où A211 n'a
déplacé que le téléphone. Le lot 3 est l'occasion de fermer cette dette, pas d'en
ajouter une seconde.

### 3.6 — Le découpage proposé — **quatre PR, pas une**

| PR | contenu | risque |
|---|---|---|
| **3a** | le module pur des rayons + la liste unifiée + sa fiche de parité | **nul** — aucun serveur, aucun contrat |
| **3b** | le modèle additif, le contrat, la borne à 2, le refus des doublons, la cohérence des villes **en avertissement** | moyen — contrat public, OpenAPI à régénérer |
| **3c** | la confidentialité : le DTO public perd `details` et `addressLine`, arrondit les coordonnées ; le DTO d'une réservation **acceptée** les sert | **le plus sensible** — une fiche par champ, dans les deux sens |
| **3d** | l'autocomplétion d'adresse (relais + les deux écrans) et la carte de prévisualisation | moyen — dépend de 3b |

**Commencer par 3c si une seule devait être faite** : c'est la seule qui ferme
une **fuite de données réelle, aujourd'hui, en production**.

### 3.7 — Ce qu'il reste à ARBITRER, et je ne l'ai pas tranché

1. **Deux lieux maximum, ou deux lieux ACTIFS maximum ?** Le brouillon garde
   aujourd'hui des cartes **éteintes** avec leurs précisions (pour ne pas faire
   retaper), et la borne doit porter sur ce qui est ENVOYÉ, pas sur ce qui est
   mémorisé.
2. **Que devient `details` ?** Conservé comme précision humaine en plus de
   l'adresse, ou fondu dedans ? *(Je recommande de le conserver : « devant le
   Relay du terminal 2E » n'est pas une adresse, et Google ne le rendra jamais.)*
3. **L'arrondi public des coordonnées : 2 décimales (≈ 1,1 km) suffit-il ?**
   C'est un arbitrage de produit : plus on arrondit, moins la carte publique
   sert.
4. **La cohérence ville bloque-t-elle ou avertit-elle ?** Le cadrage dit
   « signale sans bloquer », ce que je recommande — un aéroport est souvent dans
   une autre commune que la ville qu'il dessert (Roissy n'est pas Paris).

---

## 4. Ce que ce Mac n'a PAS vu — et c'est la liste qui compte

**Rien de ce qui a été écrit aujourd'hui n'a été regardé sur un appareil.**
*Un effet d'interface ne se raisonne pas, il se REGARDE* (D98).

| № | à regarder | lot |
|---|---|---|
| 1 | la jauge sur un trajet **intérieur** : le prix d'ouverture est-il « dans le marché » ? | D227 |
| 2 | le repère qui **glisse** quand on crane le prix, et le contraste de la zone peinte **en thème sombre** | D227 |
| 3 | « Supplément » en **très grande taille de texte**, dans les deux langues | D228 |
| 4 | les mots du bagage sur un trajet **en voiture**, puis **en train** | D228 |
| 5 | **toute la séquence** de l'écran de fin, et son interruption au toucher | D229 |
| 6 | la feuille de partage, et le message qu'elle propose | D229 |

Les gestes numérotés sont dans **`YAMBA-DOC-METIER.md`**, un chapitre par
décision : 11 pour D227, 12 pour D228, 13 pour D229.

---

## 5. Les pièges payés dans cette session

**① Une PR empilée ne déclenche aucun contrôle requis.** Voir § 1. Remède :
recibler sur `dev` **et** fermer/rouvrir.

**② Un essai à blanc dit ce qui sera installé, pas ce qui sera GÉNÉRÉ.** `zod`
4.6 a changé 16 455 lignes de contrat pendant que toute la batterie locale était
verte. `npm run generate:openapi` fait désormais partie de la batterie.

**③ `TypeScript (fiches de test)` est le seul des neuf qui voie les
`.spec.ts`.** Une constante devenue orpheline après un déplacement de section de
test a rougi là, et nulle part ailleurs : les `tsconfig.app.json` excluent
`src/**/*.spec.ts`, et Jest **exécute** sans vérifier.

**④ Quand une fiche rougit EN BLOC, on doute de la fiche avant de douter du
code.** Cinq rouges d'un coup : la fiche lisait `publish.families` alors que
l'espace de noms du mobile **est le nom du fichier**.

**⑤ Les accents graves d'un corps de PR passent dans le shell.** Une PR a été
créée avec un corps mangé par la substitution de commandes. Remède :
`gh pr create --body-file`, jamais un corps en ligne contenant du code.

**⑥ Une fiche qui fige un nombre DÉRIVÉ rougit pour la bonne raison, mais ne dit
pas laquelle.** « 30 crans de 0,50 € » valait pour un plancher de 5 €/kg. Elle
calcule désormais le nombre de crans depuis les bornes, et c'est la **borne** qui
est l'assertion.

---

## 6. Ce qui attend une main humaine

| | |
|---|---|
| **Fusionner les cinq PR**, dans l'ordre **559 → 560 → 561 → 562 → 563** | le classifieur refuse `gh pr merge` à l'agent |
| **Le GO sur le lot 3**, et les quatre arbitrages du § 3.7 | |
| **L'adhésion Apple Developer** | bloque toute construction iOS signée |
| **`FACEBOOK_APP_ID` / `_SECRET`** | client et serveur prêts depuis le 01/12 |
| **Le domaine public HTTPS** | il débloque le lien universel (D214) **et** le lien dans le partage de D229 |
| **Les 64 branches distantes** | le classifieur refuse `--delete-branch` |

---

## 7. ADDENDUM — le lot 3 a reçu son GO, et il est LIVRÉ

*Écrit après coup, le même soir. Le § 3 ci-dessus reste tel quel : il est
l'audit sur lequel le GO a été donné, et **un document qui réécrit sa propre
proposition après l'avoir exécutée perd la trace de ce qui a été décidé**.*

### Les quatre PR

| PR | décision | ce qu'elle fait |
|---|---|---|
| **#565** | **D230** | les rayons d'un seul domicile — le 15 km n'existait que sur le site |
| **#566** | **D231** | un principal, un alternatif — l'ordre est le rôle, le doublon est refusé |
| **#567** | **D232** | le nom est public, la rue ne l'est pas — **la fuite est fermée** |
| **#568** | **D233** | l'adresse qui se choisit — le site appelle enfin le relais |

**Les quatre sont vertes sur les 22 contrôles**, les 21 requis vérifiés **par
nom**. Elles sont empilées : **fusionner dans l'ordre 565 → 566 → 567 → 568.**

### Les quatre arbitrages du § 3.7, tranchés

| question | réponse retenue | où |
|---|---|---|
| deux lieux, ou deux lieux ACTIFS ? | **ce qui est ENVOYÉ** — le brouillon garde les retirés avec leurs réglages | D231 (1A) |
| que devient `details` ? | **conservé**, et il devient la part PRIVÉE du lieu | D232 (1B) |
| l'arrondi public des coordonnées ? | **sans objet** — le public ne reçoit **aucune** coordonnée | D232 (3B) |
| la cohérence bloque-t-elle ? | **elle avertit**, et se tait sur une absence | D233 (3A) |

> Le troisième a changé de nature en cours de route, et c'est la bonne surprise
> du chantier : la proposition parlait d'**arrondir** les coordonnées publiques ;
> la liste blanche de D232 a rendu la question caduque — *ce qui n'est pas
> public n'est pas abrégé, il est absent.*

### Ce qui a été REFUSÉ, avec sa raison

**La carte de prévisualisation** (D233 5A). Trois faits : ce qu'elle
confirmerait est déjà écrit en toutes lettres ; elle demanderait une dépendance
native, donc une construction EAS **que ce Mac ne peut ni produire ni
regarder** ; et elle demanderait des coordonnées côté client que D232 venait de
retirer du public. **Elle redevient possible le jour où une construction signée
existe.**

### Deux dettes trouvées en chemin, nommées, non corrigées

1. **La CI ne vérifie pas le typage des routes du téléphone.**
   `apps/mobile/.expo/types/router.d.ts` est généré et gitignoré ; **mesuré** en
   le retirant : sans lui, `tsc` passe. Une route mal orthographiée n'est
   attrapée qu'en local.
2. **`CityAutocomplete` charge toujours Google dans le navigateur.** D233 a
   ouvert la dette (le lieu d'échange passe par le relais) ; la bascule des
   villes est le lot suivant — *un lot qui ferme une dette en ouvre une autre
   s'il remplace tout d'un coup.*

### Ce que ce Mac n'a toujours PAS vu

Les gestes du lot 3 s'ajoutent aux six du § 4. Les plus importants :

| № | à regarder | lot |
|---|---|---|
| 7 | ouvrir un trajet publié **avec 20 km** et l'éditer — la valeur doit rester cochée | D230 |
| 8 | retirer l'alternatif, le **rajouter** — les réglages doivent revenir | D231 |
| 9 | publier avec une précision, ouvrir l'annonce **déconnecté** — elle ne doit pas y être | D232 |
| 10 | **couper le réseau** et taper trois lettres — la phrase doit promettre une sortie | D233 |

Leurs cahiers complets sont dans **`YAMBA-DOC-METIER.md`** : 8 gestes pour D230,
12 pour D231, 10 pour D232, 11 pour D233.

### L'état, horodaté

| | |
|---|---|
| PR ouvertes | **#559 → #568**, soit **dix** |
| ordre de fusion | 559 → 560 → 561 → 562 → 563 → 564 → 565 → 566 → 567 → 568 |
| plateforme | mobile **3 494** / 157 · user-ui **977** / 60 · trip-service **577** / 38 · deal-service **799** / 54 |
