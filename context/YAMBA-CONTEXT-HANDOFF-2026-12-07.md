# Handoff — 7 décembre 2026 (nuit)

*Passe autonome demandée (« continue toute la nuit en toute autonomie »).
**Cinq lots livrés, six PR, toutes vertes et toutes `MERGEABLE`** — et le fil
conducteur n'était pas prévu : **quatre des cinq lots ont été trouvés en
auditant autre chose.** La phrase de la nuit tient en une ligne — **une fiche
verte n'est pas une fiche correcte** — et elle s'est vérifiée six fois, dont
trois fois contre moi.*

> **Rien n'a été fusionné.** La fusion reste ta main (le classifieur refuse
> `gh pr merge`). **#585 contient déjà #584** : la fusionner seule suffit (§ 2).

---

## 1. Où en est le dépôt — **la question se pose à la machine**

```sh
git log --oneline -1 origin/dev
gh pr list --state open
gh pr checks <n> --json name,state      # et on COMPTE, par leur nom
```

> *Un état recopié dans un document n'est pas une information, c'est une date de
> péremption qu'on n'écrit pas* (handoff du 03/12).

**Horodaté au 07/12/2026, fin de nuit** — et jamais mis à jour ensuite :

| | |
|---|---|
| `dev` | **f9c192a6** (#581, D244) |
| PR ouvertes | **5** — #582, #583, #584, #585, #587 (plus #586, ce handoff) |
| contrôles sur chacune | **22/22**, zéro échec, **les 21 requis tous joués** |

> **Cet instantané est périmé depuis la reprise de matinée** — #582 a été
> fusionnée et les quatre autres branches recousues. L'état d'après est au § 2,
> et il porte sa date lui aussi. *Un instantané n'est pas faux parce qu'il a
> vieilli ; il devient faux le jour où rien ne dit qu'il a vieilli.*

### La plateforme de tests, MESURÉE sans cache

Sur `dev` (`f9c192a6`), **mesuré sans cache le 07/12** :

| projet | fiches | suites |
|---|---|---|
| auth-service | **836** | 77 |
| trip-service | **639** | 41 |
| deal-service | **819** | 56 |
| notification-service | **137** | 12 |
| message-service | **142** | 21 |
| user-ui | **1 008** | 62 |
| mobile | **3 617** | 161 |
| **total** | **7 198** | **430** |

> **La première version de ce handoff annonçait « 7 206 / 427 » — faux sur les
> deux.** C'était une addition de tête, pas une mesure, et elle est tombée
> exactement dans le défaut que D225 dénonce : *un chiffre dans un document de
> gouvernance porte sa date, ou il ment.* Celui-ci porte la sienne, et la
> commande qui l'a produit est au-dessus.

Et ce que chaque PR y ajoute :

| PR | décision | ce qui bouge |
|---|---|---|
| #582 | **D245** | auth **842** (+6) · trip **647** (+8) · user-ui **1 028** (+20) · mobile **3 659** (+34) |
| #583 | **A225** | user-ui **1 036** (+8) |
| #584 | **D246** | user-ui **1 014** (+6) |
| #585 | **D247** | user-ui **1 025** (+11) |
| #587 | **A226** | user-ui **1 013** (+5) — et **19 erreurs de typage corrigées** |

> **Ces deltas ne s'additionnent PAS.** #583, #584, #585 et #587 partent toutes
> du même `dev` et comptent `user-ui` séparément : 1 036, 1 014, 1 025 et 1 013
> sont quatre mesures du même projet dans quatre mondes parallèles, pas une
> progression. **Après les fusions, re-mesurer** — c'est la seule opération
> juste.

---

## 2. L'ordre de fusion — **trois PR fusionnées, les trois autres recousues**

**Horodaté au 07/12/2026, après-midi** — et la seule lecture juste reste
`gh pr list --state open` :

| PR | contenu | état |
|---|---|---|
| ~~#582~~ (D245) | — | **fusionnée en squash** (`76b3d1c8`) |
| ~~#583~~ (A225) | — | **fusionnée** (`60d565c4`) — son détecteur est donc dans `dev` |
| ~~#584~~ (D246) | — | **fusionnée en squash** (`8333d71b`) |
| **#585** (D247) | D247 + les recoutures | libre (D246 est déjà dans `dev`) |
| **#587** (A226) | A226 + les recoutures | libre |
| **#586** (ce handoff) | — | libre |

> **Chaque fusion en squash a remis en conflit les branches qui portaient le
> commit fusionné** : #583 portait celui de #582, #585 portait celui de #584.
> *Une fusion en squash réécrit le contenu sous un autre commit : toute branche
> qui portait l'original devient divergente, et aucun outil ne le dit avant.*
> Dans ce cas les entailles ont un **côté `dev` vide** — on garde le sien, et
> ce qu'il faut vérifier n'est pas la décapitation mais le **doublon** (un
> chapitre présent deux fois).

> **La ligne « #582 libre » était fausse, et c'est elle qui a produit les quatre
> conflits** : la branche de #583 était **empilée sur celle de #582** (elle
> portait son commit `287659c6`), fusionnée en squash. *Une branche empilée ne
> se voit pas dans la liste des PR : elle se voit en comptant les commits que
> la branche ajoute à `dev`* — `git log --oneline origin/dev..origin/<branche>`,
> **pour chacune**, ce que ce handoff n'avait fait que pour #584 et #585.

### La recouture a été faite, et elle a trouvé le défaut d'A225 EN DIRECT

Les quatre branches ont repris `dev`. Et **« garder les deux côtés » ne suffit
pas** : `git` fusionne en partageant les lignes identiques, donc les lignes
qu'écrivent **les deux** chapitres disparaissent en double exemplaire et un
«  côté » les perd. Trois cas rencontrés, tous rendus aux deux chapitres :

| document | ce que la fusion avait fondu |
|---|---|
| `YAMBA-SUIVI-PROJET.md` | `### Ce qui n'est PAS vérifié` **et** l'en-tête du tableau qui le suit |
| `YAMBA-DOC-METIER.md` | `## Les règles` **et** `\| № \| Règle \| Statut \|` — **deux fois**, sur #584 et sur #587 |
| `YAMBA-APPRENTISSAGE-DEV.md` | la dernière puce (`- A224 : une comparaison d'octets…`), qui terminait les **deux** listes « Pour aller plus loin » |

> **Un conflit signale les lignes qui diffèrent ; le défaut est dans celles qui
> se ressemblent.** C'est pour cela que la vérification ne peut pas être « plus
> aucun marqueur » : sur #585, **quatre documents sur cinq se sont fusionnés
> tout seuls**, et c'est exactement là qu'il fallait regarder.

**Ce qui a été vérifié sur chaque recouture** — et pas relu :

1. **aucune ligne perdue des DEUX côtés** (`git show :2:<f>` et `:3:<f>`
   confrontés au résultat) — nécessaire, et *insuffisant* : il ne dit rien de
   ce qui a été fondu ;
2. **le détecteur d'A225 rejoué contre le résultat** (copié depuis #583, joué,
   supprimé sans être commité) : il ne trouve que les **10** tableaux qu'A225
   répare, donc **aucun nouveau** ;
3. **les chapitres comptés** (`grep -E '^#{1,2} .*(D245|D246|D247|A226)'`) :
   chacun entier dans les quatre documents cumulatifs ;
4. sur #587, **la garde du lot elle-même rejouée** (D245 ajoute des fiches à
   deux services, donc son compte pouvait bouger) : 5 fiches vertes.

La procédure reste la même pour les fusions suivantes, avec ce complément :

1. fusionner **une** PR ;
2. sur chacune des suivantes : `git merge origin/dev` — ou, pour une branche
   **empilée**, `git merge <la branche du dessous déjà recousue>`, ce qui évite
   de rejouer la même résolution (fait pour #585) ;
3. résoudre en gardant les deux côtés, **puis chercher ce que la fusion a fondu
   en silence** ;
4. rejouer le détecteur d'A225, puis pousser.

---

## 3. Les cinq lots, et ce que chacun a trouvé

### #582 — D245 · Ne plus faire affaire (lot 2/2 : les écrans)

Le lot que D244 avait nommé dans sa propre documentation (« le serveur refuse
donc avant que l'interface n'explique, le temps d'un lot »).

**La trouvaille de l'audit** : le téléphone **ne pouvait pas signaler un
membre**, et la preuve était traduite — `ReportTargetType` déclarait `'USER'`,
le contrat servait ses quatre motifs, et `tripDetail.report.title.USER` —
« Signaler ce profil » — existait **dans les deux langues depuis D68**. La
feuille n'était montée que sur la page d'un trajet.

> **Une clé traduite pour un geste qu'aucun écran n'offre dit, à qui la lit,
> qu'il manque un écran.**

**Ce que le lot pose, et qui mérite ta lecture** :

- **trois états, et un quatrième qui n'existe pas.** `RelationDeBlocage` ne
  porte aucun membre pour « cette personne m'a bloqué » : BLO-02 est rendue
  **structurelle**. *Une règle qu'aucun type ne permet d'écrire ne se contourne
  pas.*
- **deux moitiés affichées ensemble** : ce que le blocage fait, et ce qu'il
  **n'annule pas** (BLO-01). *Une mise à distance qui ne dit pas ce qu'elle ne
  fait pas laisse croire qu'elle annule la livraison en cours.*
- **BLO-07 sur les trois surfaces de réservation**, dont les deux arbres web
  séparés — défaut D93, payé 27 jours sur `HeaderSkeleton`.

### #583 — A225 · Un tableau décapité n'est plus un tableau

Né en résolvant les conflits de #579 et #581.

`git` fusionne en **partageant les lignes identiques** : deux chapitres voisins
écrivent mot pour mot `## Les règles` + la ligne de titres + le séparateur, la
fusion n'en garde qu'un exemplaire, et le second tableau se colle à la prose.

**Mesuré : dix tableaux**, quatre documents, dont **six tables de règles
métier** (`RG-VILLE`, `RG-TRI`, `RG-TRJ`, `RG-ADR`). Le plus ancien du 17/10.

Les dix en-têtes sont **restitués depuis l'historique** (sept) ou depuis le
tableau frère du même document (trois). **Zéro inventé, zéro suppression.**

### #584 — D246 · Le relais du site lisait à côté ⚠️

**Un écran livré le 05/12 ne proposait rien depuis le 05/12.**

`places-relay.ts` lisait `items` / `mainText` ; le serveur envoie
`suggestions` / `main` — ce que le **téléphone** lit depuis A211. Donc
`reponse.items` valait toujours `undefined`, et l'autocomplétion du **lieu
d'échange** rendait une liste vide — affichée comme « aucun lieu ne
correspond », c'est-à-dire la confusion exacte que ce module avait été écrit
pour éviter.

**Et ses vingt fiches encodaient la même erreur.** Elles fabriquaient la
réponse du serveur avec les mêmes faux noms.

> **Une fiche qui fabrique elle-même la réponse du serveur ne vérifie pas le
> contrat : elle vérifie qu'elle est d'accord avec elle-même.**

La garde qui aurait attrapé ça **existait pour l'autre route** (le détail d'un
lieu, D239, confronté au contrat dans les deux sens). *Une garde écrite pour une
route ne garde pas sa voisine.*

### #585 — D247 · Le site quitte le navigateur (adresses, lot 3/4)

**Plus aucune clé Google dans un client Yamba.** Dette nommée par D209 3A, que
A211 avait laissée ouverte côté site.

La chaîne n'avait **qu'une feuille** (`googleMaps.ts` → `googlePlaces.ts` →
`CityAutocomplete.tsx`), donc porter un composant fait disparaître deux modules,
la dépendance, ses types, et la clé publique du code **et** de `.env.example`.

> **Avant d'estimer une migration, on compte les feuilles.**

Et le déménagement a révélé du code qui ne tenait que par l'ancienne adresse :
le repli `|| "France"` (le chargeur était réglé `region: "FR"`, donc Google
omettait le pays des lieux français), `extractPlaceDetails` (le serveur découpe
depuis D239), la table `TYPES_PAR_GENRE` (recopiée pour faire converger **deux**
transports), et `regionBias` (**zéro appelant**, câblé en cinq endroits).

### #587 — A226 · L'A224 des services ⚠️

**Un contrôle REQUIS ne lisait pas les fiches de trois services sur sept.**

La solution `tsconfig.json` d'un projet ne contient aucun fichier : elle
RÉFÉRENCE des programmes. Sans `tsconfig.spec.json` dans la liste, `tsc -p
<projet>` ne lit aucun `.spec.ts` — et `nx test` ne les voit pas davantage (le
préréglage `@nx/jest` de ts-jest ne remonte pas les diagnostics).

| projet | référençait | erreurs dormantes |
|---|---|---|
| **deal-service** | **non** | **19** |
| **notification-service** | **non** | **0** |
| **message-service** | **non** | **0** |
| api-gateway | — | **aucune fiche du tout** |

> **Les deux zéros comptent autant que le 19** : le résultat n'était pas
> devinable, il fallait mesurer projet par projet.

Et les 19 ont été **triées** avant d'être corrigées — deux classes signalaient
un test faux : neuf appels omettaient un champ **requis après analyse** (`z.infer`
est `z.output` : `.default([])` rend un champ optionnel en entrée et requis en
sortie), et une doublure de paiement **n'implémentait pas `inspect`**, requise
depuis D58.

> **Un service reçoit la forme APRÈS analyse ; une fiche qui l'appelle
> directement doit construire cette forme-là, pas celle que le client envoie.**

---

## 4. **Ce qui n'est PAS vérifié** — la liste la plus importante

| | |
|---|---|
| **Les écrans** | **aucun écran n'a été vu**, ni sur un appareil ni dans un navigateur, des quatre lots. C'est voulu — une passe de nuit ne peut pas regarder — mais *un correctif d'interface non regardé n'est pas un correctif, c'est une hypothèse déployée* (D107) |
| **Le plus risqué** | **#585** : il touche la **barre de recherche de la page d'accueil**. Deux de ses onze gestes de recette se lisent dans les outils du navigateur (aucun appel à `maps.googleapis.com`, aucune clé dans les sources servies) |
| **Le bout en bout du blocage** | #582 : les trois routes sont celles de D244, déjà éprouvées, mais le PARCOURS complet (bloquer → chercher → lien direct → débloquer) n'a pas été joué contre la pile vivante |
| **Le vrai Google** | aucune clé appelée cette nuit |
| **La recette navigateur** | `npx nx e2e e2e` non jouée (elle n'est pas un contrôle de CI) |
| **Redpanda** | non lancé. Rien de ce qui précède n'en dépend |

**Les recettes manuelles sont écrites**, geste par geste, dans
`YAMBA-DOC-METIER.md` : § D245 (16 gestes, iOS/Android/web), § D246 (5 gestes),
§ D247 (11 gestes).

---

## 5. **Ce qui attend un arbitrage de ta part**

| sujet | la question | ma recommandation |
|---|---|---|
| **Les quatre règles de blocage** | BLO-01 (un blocage ne touche jamais un deal vivant) · BLO-02 (il mord dans les deux sens, refus neutre) · BLO-03 (un état idempotent) · BLO-07 (la page publique reste lisible) sont marquées **« à valider »** depuis D244 | **les garder telles quelles** : #582 les applique, et chacune porte son alternative écartée dans le registre |
| **La clé Google publique** | `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` n'est plus lue par aucun code après #585 | **la supprimer du projet Google** — une clé publiée reste extractible dans les bundles déjà servis |
| **Le nom des sections de « Mes trajets »** | « À finaliser / En ligne / Passés » (téléphone) contre « À finaliser / À venir / Historique » (site) | adopter le **triplet du téléphone** — mais *un effet d'interface se REGARDE* (D98), donc ça demande un écran |
| **Les favoris** | triés sur la date du favori ; des trajets **passés** servis sans être distingués | les séparer « À venir / Passés » — changement d'écran, pas correctif de tri |
| **L'adresse de rue du Voyageur** | `Address.streetLine1` / `postalCode` sont collectés, le produit n'affiche que « ville, pays » — **aucun consommateur** | lui donner un usage (facturation, pré-remplissage Stripe) **ou cesser de la collecter** |

---

## 6. Les dettes NOMMÉES par la nuit, non traitées

| dette | ce qui a été mesuré |
|---|---|
| **Le lot 4 du chantier « adresses »** | les écrans adoptent le composant de saisie manuelle : lieu d'échange, profil, alertes, adresse principale du Voyageur. Le lot **2b** (l'écran de saisie manuelle lui-même) n'est **pas** fait non plus — D240 n'a posé que la RÈGLE |
| **Le point 6 de l'ordre d'implémentation** | « autres écrans », jamais cadré |
| **Les textes de signalement** | ils vivent dans l'espace de noms `tripDetail` alors que la feuille sert maintenant **deux** écrans. Une seule maison, donc aucun risque de divergence (D241 4A) — mais un nom qui ment sur son contenu |
| **`cityCode`** | **toujours `null`** quand il vient de l'autocomplétion, rempli pour de vrai par le pré-remplissage depuis `primaryAddress`. **Conservé** à dessein : *un champ qu'une source remplit et une autre non se documente, il ne se supprime pas* |
| **La limite du détecteur de vouvoiement** | son exception s'applique à la **chaîne entière**, pas à l'occurrence : une phrase contenant « rendez-vous » échappe en entier à la règle. Mesuré sur 64 dictionnaires : **cinq** chaînes, dont **quatre pluriels légitimes** et **un vrai défaut** (corrigé dans #582). **Non changé**, et c'est l'arbitrage : viser l'occurrence rougirait sur les quatre pluriels |
| ~~**L'A224 des services**~~ | **FAIT cette nuit** par #587 (A226) : trois `tsconfig` corrigés, 19 erreurs trouvées dans `deal-service`, et une garde qui refuse le quatrième oubli |
| **`api-gateway` n'a AUCUNE fiche** | A223/A224 transposé : un projet qu'aucun test n'exécute, et il porte le CORS, la limitation de débit, la sonde publique `/api/status` et le routage par préfixe. La recette a déjà payé un défaut de cette zone (#151). La garde d'A226 le **compte** sans l'exiger. **L'audit du lot est fait — voir le § 6 bis, il n'est pas à refaire** |
| **Les trois listes de réservations** | `findMany` sans `take` : un Expéditeur à mille envois reçoit mille lignes |
| **L'adhésion Apple Developer** | toujours absente : aucune construction signée, donc aucun effet natif regardable sur un appareil à jour |

---

## 6 bis. Le prochain lot est AUDITÉ, et c'est son audit qui est ici

**A227 — la passerelle se teste.** Commencé cette nuit, **arrêté avant d'écrire
une ligne**, et la raison vaut d'être dite : sa fiche doit modifier celle
d'A226 (qui affirme « `api-gateway` : 0 fiche »), donc le lot devrait
**s'empiler sur #587**. *Deux piles à fusionner coûtent plus que le lot ne
rapporte* — il part donc en l'état, avec sa mesure, pour que la prochaine
session commence par le code et non par l'audit.

### Ce qui est TESTABLE, et à quel prix

| | |
|---|---|
| `src/libs/origins.ts` | **PUR, zéro import.** 3 expressions (`localhost:300[01]`, `192.168.x.x:300[01]`, `10.x.x.x:300[01]`), une fonction, un corps de refus. C'est le cœur : la recette a payé #151 ici, et le refus a dû passer de **500 à 403** (WEB-NRG-11) parce qu'une `Error` dans le callback de `cors` devenait une panne apparente, comptée dans les 5xx |
| `src/main.ts` | lisible au `readFileSync`, comme le fait déjà `recherche-sans-les-bloques.spec.ts` : **l'ORDRE des intergiciels** y est une règle — `GET /api/status` est déclaré **AVANT** le limiteur (D70 1A, cache 10 s à la place), et le refus d'origine **avant** `cors` |
| la table de routage | ~17 blocs `app.use(...)` : chaque préfixe `/api/*` vers son port et son chemin réécrit. Une fiche peut confronter cette table au `CLAUDE.md`, qui la décrit |
| `src/libs/maintenance.ts` | **NON testable en l'état** : il importe `prisma`. Les règles pures vivent déjà dans `@packages/libs/maintenance` (et y sont éprouvées) ; ce fichier n'est que le cache de 10 s et le branchement Express |

### Ce que le harnais coûte : **zéro dépendance nouvelle**

Même recette qu'A223 et A224, vérifiée cette nuit sur un service existant
(`notification-service`) : un `jest.config.ts` de dix lignes, un
`tsconfig.spec.json` de douze, et la référence dans la solution — `jest@30`,
`ts-jest` et `@types/jest` sont déjà à la racine, et `@nx/jest/plugin` est déjà
dans `nx.json`, donc **poser le fichier suffit à faire apparaître la cible
`test`**.

### Et le piège à ne pas rater

La fiche d'A226 affirme `expect(passerelle?.fiches).toBe(0)`. **Elle rougira au
premier fichier de fiche ajouté à la passerelle, et c'est voulu** : c'est le
moment où quelqu'un relira pourquoi ce compte était là.

---

## 7. Les pièges payés cette nuit — **à ne pas repayer**

### ① Une fiche verte n'est pas une fiche correcte — quatre fois, dont deux contre moi

| où | ce qui s'est passé |
|---|---|
| **#584** | vingt fiches **fabriquaient** la réponse du serveur avec les mêmes faux noms que le code : 100 % vert, 0 % juste |
| **#582** | ma garde demandait que le fichier **contienne** `reservationProposable` ; remplacer l'appel par `true ?` laisse la ligne d'`import`, donc elle restait verte en cessant de s'appliquer |
| **#585** | une fiche de D178 découpait une table que le lot supprime : `slice(-1, -1)` rendait `""`, et `not.toContain` passait. **Verte, et ne gardant plus rien** |
| **#585** | ma correction de cette fiche découpait **trop large** et embarquait une entrée contenant légitimement le mot cherché |
| **#587** | neuf fiches de `deal-service` exerçaient une forme que la production **ne peut pas recevoir**, et une doublure omettait une méthode de l'interface — invisibles parce que le contrôle requis ne lisait pas ces fichiers |
| **#587** | ma garde ne démarrait pas, son lecteur de `tsconfig` ayant détruit le JSON qu'il devait lire |

> **On vise un USAGE, jamais une orthographe.** Et *un contre-essai n'est pas
> une formalité : c'est la seule chose qui distingue une fiche d'une
> décoration.*

**Et il faut être exact sur ce qui les a trouvés**, parce que la première
version de ce paragraphe disait « les quatre défauts ci-dessus ont été trouvés
par des contre-essais » — ils sont six, et ce n'est vrai que de deux :

| ce qui a trouvé le défaut | lesquels |
|---|---|
| un **contre-essai** (casser exprès, voir rougir) | la garde satisfaite par un `import` (#582) · la correction trop large (#585) |
| une **mesure directe** (`tsc` sur le programme des fiches) | les neuf fiches à la forme impossible, et la doublure incomplète (#587) |
| une **suite qui rougit** au moment du port | la fiche de D178 devenue vide (#585) · ma garde qui ne démarrait pas (#587) |
| un **audit**, en préparant autre chose | les vingt fiches qui fabriquaient la réponse du serveur (#584) |

Aucun n'a été trouvé en **relisant**. C'est le seul point commun, et c'est lui
qui compte : *ce qui trouve un faux vert, c'est de faire tourner quelque
chose.*

### ② Un détecteur contient souvent ce qu'il cherche

**QUATRE fois ce mois-ci** : A224 lot 5 dans son recensement, **A225** dans son
détecteur de tableaux (douze cas dont **deux faux positifs**), **D247** dans sa
nouvelle garde (elle s'est trouvée elle-même, en nommant `regionBias` dans ses
propres noms de tests — *un nom de test n'est pas un commentaire*), et **A226**
dans son lecteur de `tsconfig` : il dépouillait les commentaires **au motif**,
et `"paths": { "@/*": ["src/*"] }` contient un `/*` **dans une chaîne** — la
fiche ne démarrait même pas.

> **Un dépouilleur de commentaires qui ignore les chaînes de caractères détruit
> exactement les fichiers qu'il doit lire.** Le remède est un scanner qui tient
> l'état « suis-je dans une chaîne ? » : *ce qu'aucune expression régulière ne
> sait faire.*

Et l'exclusion doit être **systématique**, pas ponctuelle : les autres balayages
du même fichier passaient **par chance** (leurs motifs sont échappés). *Une
garde qui tient par chance tient jusqu'au prochain motif écrit autrement.*

### ③ Un rouge au déménagement est une bonne question, pas une corvée

Une fiche qui épingle le **nom d'un paramètre de transport** rougit quand le
transport bouge. C'est exactement ce qu'on lui demande : *la règle a-t-elle
survécu ?* La bonne réécriture suit la chaîne par ce que **chaque étage émet**,
elle ne supprime pas l'assertion.

### ④ Les recensements du dépôt gagnent leur place

**#582** a rougi sur **quatre** d'entre eux, et les quatre avaient raison :
`recensement-des-textes` (dont **une clé non lue signalait un MESSAGE
manquant**, pas une clé en trop), `routes-declarees` (la route neuve absente de
la pile racine, **avant toute mise en route**), `largeur-de-page` (la 30ᵉ
colonne étroite, puis **sa place alphabétique**), et le recensement des modules
purs.

> *Quatre gardes écrites pour d'autres lots ont attrapé quatre défauts du mien
> le jour même : c'est exactement ce qu'on achète en écrivant un recensement
> plutôt qu'un seuil.*

---

## 8. Une exception de méthode, nommée

**D245 et D247 sont gravées APRÈS le code**, et le registre le dit. L'audit a
précédé la première ligne dans les deux cas — c'est lui qui a tranché les trois
états de D245 et le sort du repli de D247 — mais la passe était une continuation
autonome, et **je n'ai pas interrompu l'enchaînement pour écrire l'entrée
d'abord**. Précédents assumés : D98, D165, D166.

> *Une exception qui se nomme coûte moins qu'une règle qu'on prétend avoir
> suivie.*

**D246 et A225**, elles, sont gravées **avant** le code.

---

## 9. Les phrases de la nuit

> **Une fiche qui fabrique elle-même la réponse du serveur ne vérifie pas le
> contrat : elle vérifie qu'elle est d'accord avec elle-même.** (D246)

> **Une garde écrite pour une route ne garde pas sa voisine.** (D246)

> **Un script qui vérifie qu'aucune ligne n'est PERDUE ne dit rien de ce qui a
> été FUSIONNÉ.** (A225)

> **Une règle qu'aucun type ne permet d'écrire ne se contourne pas.** (D245)

> **Un repli dont la raison est le TRANSPORT disparaît avec le transport — et
> s'il survit, il devient un mensonge.** (D247)

> **Un `slice` dont on ne vérifie pas les bornes est un `expect` sur du vide.**
> (D247, et c'est D98 qui revient)

> **Un contrôle requis qui ne lit pas un fichier est pire qu'un contrôle
> absent : il donne l'assurance sans la couverture.** (A226)

> **Un service reçoit la forme APRÈS analyse ; une fiche qui l'appelle
> directement doit construire cette forme-là.** (A226)
