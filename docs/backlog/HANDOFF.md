# HANDOFF — l'état courant en une page

> **À lire en PREMIER, à chaque session**, avant `docs/backlog/YAMBA-BACKLOG-RETOURS.md`
> et avant toute autre action. Règle écrite en tête de `CLAUDE.md`.
>
> Ce fichier dit **où on en est**, pas ce qui a été fait — l'historique vit dans
> `context/YAMBA-SUIVI-PROJET.md`, le détail des demandes dans le backlog.

**Dernière mise à jour : 10/12/2026, nuit** — **D258 → D261 livrées** ; quatre PR, **une seule est empilée**.

---

## 1. Où on en est

| | |
|---|---|
| `dev` | **2dfe3c26** — D248 → D257 fusionnés (#601 et #602) |
| PR ouvertes | **quatre** : **#603** (D258) · **#604** (D259) **empilée sur #603**, à fusionner APRÈS · **#605** (D260) · **#606** (D261). Les trois autres partent de `dev` et se fusionnent dans **n'importe quel ordre** |
| Points en cours | **R15.5/R12** (D258), **R15.6** (D259), **R15.7** (D260), **R16.2** (D261) — livrés ; **aucun n'a été VU à l'écran** |
| Prochain point | **R13.1** (éléments coupés, écran Filtres), puis **R16.3** (adresses sans coordonnées : distance / prix / carte) |
| Blocages | **R00.4 ⛔** : le push n'existe pas et demande un build de développement |

**La CI de #603 est vérifiée par les NOMS, pas par un total** : les **21 contextes requis sont
tous joués**, zéro manquant ; les deux joués-non-requis sont exactement ceux que `CLAUDE.md`
nomme (`Branches sans PR`, `Tests unitaires (api-gateway)`). *On compare deux LISTES, jamais
deux totaux* (D164).

> ⚠️ **Trois tests `deal-service` ont rougi en local** en lançant les sept projets en parallèle
> pendant que Metro reconstruisait (`deal-transport.service.spec.ts` à 59 s). **Rejoués seuls :
> 819/819.** C'est la contention de cette machine, pas une régression — la CI, qui lance projet
> par projet, est verte. *Un échec qui ne se reproduit pas seul se nomme avant d'être cru.*

## 2. Ce qu'il faut faire, dans cet ordre

1. **OUVRIR LA REMISE SUR TON IPHONE** et regarder. C'est le seul pas qui manque à D258, et
   c'est le seul que l'outil ne peut pas faire. *Un correctif d'interface non vu est une
   hypothèse déployée* (D107). Ce qu'il faut toucher : le bouton « Ajouter une photo » (la
   feuille doit monter du bas), le ruban du parcours en haut (il ne doit **rien** faire au
   toucher), et « Appeler … », qui ne doit plus peser autant que « Valider la remise ».
2. **fusionner #603 PUIS #604**, dans cet ordre : #604 est empilée sur #603. **#605 se fusionne
   quand tu veux**, elle ne partage aucun fichier de code avec les deux autres.

   > ⚠️ **UNE PR EMPILÉE NE REÇOIT AUCUNE CI, et c'est mesuré** : #604 affiche **1** contrôle
   > là où #603 en affiche **23**. `ci.yml` se déclenche sur `pull_request: branches: [dev,
   > main]` — une PR dont la base est une branche de fonctionnalité n'en déclenche rien.
   > GitHub re-ciblera #604 sur `dev` dès que #603 sera fusionnée, **et sa CI tournera alors** :
   > c'est à ce moment-là qu'il faut la regarder, pas avant. En attendant, elle porte la
   > batterie locale complète, écrite dans sa description.

   **Les trois fusions feront chacune un conflit sur les quatre documents cumulatifs** (chacune
   ajoute son chapitre en queue). C'est le cas connu : concaténation dans l'ordre
   chronologique, puis vérification de STRUCTURE et pas seulement du compte (§ 7). **Tant qu'elle n'est
   pas fusionnée, toute branche suivante qui touche au mobile doit être EMPILÉE dessus** :
   `photo-shelf.tsx` y change de signature (`ajouter`, `annuler`), donc une branche partie de
   `dev` ne compilerait pas. *Une branche née d'un `dev` périmé revient en arrière en silence*
   (§ 7).
3. **cocher `Tests unitaires (api-gateway)`** dans la protection de branche `dev` : le job est
   joué depuis A227 et **ne bloque rien**. *Un job ajouté à `ci.yml` ne devient jamais requis
   tout seul* (D122).
4. **remesurer la ligne de référence de `CLAUDE.md`** : elle annonce mobile 3 494 / user-ui 977,
   mesurés le 06/12. Après #601 : mobile 3 775, user-ui 1 188, trip-service 657. **Après #603 :
   mobile 3 777.** Elle se remesure sur `dev` fusionné, jamais sur une branche (D225).

## 3. D258 — la remise refondue, et ce qu'il reste à en faire

**Livrée dans #603, à partir d'une CAPTURE et non d'une description.** Six des huit exigences
de R12 étaient tenues et l'écran ne convenait toujours pas : *une exigence tenue n'est pas un
écran réussi.*

### Ce qui a changé

| | |
|---|---|
| la photo | **un seul bouton** — « Ajouter une photo » ouvre une feuille **du système** (SwiftUI sur iOS, Material 3 sur Android) |
| le parcours | **revenu, en lecture seule** : un ruban de 44 pt, trois pastilles, « 2 crans sur 3 », **aucun geste** — une contre-fiche l'interdit |
| « Appeler … » | redevenu un **recours** : un lien teinté, plus une bande bordée au même poids que « Valider la remise » |
| le verrou | une ligne au lieu de deux |

### Le défaut que personne ne voyait, et il se mesure

`photo-shelf.tsx` posait ses deux boutons en rangée **avec `flexWrap: 'wrap'`** : les libellés
ne tiennent pas côte à côte, donc ils passaient à la ligne — pendant que le budget de hauteur
comptait **une** action. Les seize fiches de D242 confrontaient chaque **constante** à son
fichier ; aucune ne confrontait une **disposition**.

| état | ce que le modèle disait | la RÉALITÉ | après D258 | plafond |
|---|---|---|---|---|
| repos | 488 | 544 | **448** | 627 |
| + appel | 544 | 600 | **546** | 627 |
| + appel + essais | 570 | 626 | **572** | 627 |
| **verrouillé + appel** | 612 | **668 ✗** | **596** | 627 |

L'état qui débordait est celui qu'on ne voit **qu'après trois codes refusés** — quand la
personne est déjà en difficulté, debout devant le destinataire.

### Ce qui reste

**Le voir.** Les deux gestes neufs sont vérifiés dans le **bundle servi** (`RubanDuParcours` et
`ChoixDeSourcePhoto` résolus par leur préfixe de module — piège D102), pas sur un écran.
**Android n'a été vu nulle part.**

### Deux écarts avec la décision gravée avant le code, écrits plutôt que tus

1. la feuille de choix est **un seul fichier**, pas une paire par plateforme : `BottomSheet`
   d'`@expo/ui` rend déjà les deux, et le dépôt l'emploie depuis D143 lot 3 ;
2. **aucun lien « mettre le suivi à jour »** — D242 avait déjà refusé cette porte, et
   « en lecture seule » est ton mot. Une contre-fiche empêche de la rouvrir par inadvertance.

### Et R12 garde deux exigences non tenues, pour des raisons écrites

| exigence | ce qui s'y oppose |
|---|---|
| **R12.1** en *stepper* (étapes terminées repliées) | D223 l'a retiré **sur objection de recette** : *« le collapse laisse le bouton orphelin en bas »*, et *un acte irréversible ne valide pas ce qu'on ne voit pas*. L'ordre reste **photo → code** : le code arme la libération des fonds |
| **R12.5** effet « Snake » sur le parcours | le parcours est désormais en **lecture seule** ici : une animation qui ne suit aucun geste est du bruit. L'effet a sa place sur la page du deal, où le cran se pose (D220 y a mis le rail et son point lumineux) |

## 4. R15.6 — audité point par point, lot 2 livré (D259, #604)

La dette du suivi — *« le titre dit lot 1 : les lots suivants ne sont pas identifiés »* — est
**fermée** : les neuf exigences sont confrontées au code, une par une.

| exigence | verdict |
|---|---|
| lieu de dépôt choisi | ✅ |
| contenu vs déclaration (photos) | ✅ D241 |
| photo de prise en charge, composant partagé | ✅ |
| les cinq vérifications | ✅ |
| motif de refus | ✅ liste fermée du contrat (A40) |
| refus : **conséquences** réservation / paiement | ✅ **et bien dit** — *« remboursé intégralement, tu n'es pas pénalisé »* |
| statut « Pris en charge » + notification | ✅ serveur |
| **catégories interdites** | ✅ **D259** |
| **colis non scellé** | ✅ **D259** |
| **confirmation des deux parties** | ⛔ **règle métier — ton arbitrage** (§ 4.2) |
| « utilisable debout, à une main » | ⬜ non mesuré, lot à part |

### 4.1 Ce que D259 corrige

**La liste des produits interdits existait en NEUF écritures et DEUX versions**, et la plus
courte était celle qu'on fait signer : six familles sur la page du trajet, **trois** dans la
case que le Voyageur coche. Espèces, animaux vivants et matières dangereuses manquaient là où
quelqu'un engage sa responsabilité.

Deux commentaires du code affirmaient déjà « UNE source, pas une copie qui divergera » — et
désignaient un dictionnaire. *Une source de vérité qu'on n'importe pas est un commentaire*
(D110). Elle vient maintenant d'un module pur, dupliqué octet pour octet entre les fronts, et
un balayage interdit le littéral ailleurs.

**Et le colis se remet ouvert, ce que personne ne disait à celui qui l'emballe.** Les cinq
vérifications le présupposent (« j'ai vu et identifié chaque article ») ; mesuré sur les deux
fronts, FR et EN : zéro consigne. Deux phrases désormais, aux deux bouts du rendez-vous — **pas
une sixième case** : la checklist est validée 5/5 côté serveur.

> ⚠️ **Correction de mon audit d'hier soir.** Le § 4 précédent écrivait que la liste
> « n'existe NULLE PART dans le mobile ». **C'était faux** : j'avais mesuré `src/lib` et
> `src/constants`, et conclu sur l'application entière. Elle existait — en neuf endroits, ce
> qui est un défaut d'une autre nature et finalement plus grave. *Une mesure partielle
> annoncée comme générale est une erreur, pas une approximation.*

### 4.2 Ce qui attend TON arbitrage

**R15.6 demande une « confirmation des deux parties ». Elle n'existe pas** : la transition
`pickup` porte `actor: "CARRIER"`, et l'Expéditeur n'est que `NOTIFY_SHIPPER`. L'ajouter est un
**changement de la machine à états** — nouvel état ou nouvelle transition, serveur plus les deux
fronts. *On ne modifie jamais une règle métier sans le signaler.*

Trois lectures possibles, et c'est toi qui tranches :

| | ce que ça voudrait dire |
|---|---|
| **a** | on garde l'état actuel : le Voyageur confirme, l'Expéditeur est notifié et reçoit le code de livraison — ce qui est déjà une forme de contre-signature |
| **b** | l'Expéditeur doit confirmer à son tour, et le colis n'est « pris en charge » qu'ensuite — plus sûr, mais il bloque le départ si l'Expéditeur ne répond pas |
| **c** | l'Expéditeur peut **contester** dans une fenêtre courte après la prise en charge, sans bloquer |

## 4 bis. R15.7 — la surface que quatre lots n'avaient pas ouverte (D260, #605)

Quatre lots livrés le 06/12, et le retour disait toujours « bug de tri **toujours présent** ».
*La question n'était pas « qu'ai-je mal corrigé » mais « qu'ai-je omis de regarder ».*

R15.7 nomme **six** surfaces. Les quatre lots en ont traité trois. **Favoris, alertes et
notifications sont justes** (vérifié). **« Messages » n'avait jamais été regardé.**

### Ce que le balayage a mesuré

**196** appels `findMany` / `findFirst` dans les cinq services, **3** tronquent (`take`) sans
ordonner. Prisma rend alors les documents dans l'ordre **naturel** de Mongo.

| | gravité |
|---|---|
| **la liste des conversations** | **grave** — son tri dépendait d'un **budget partagé entre les lignes** |
| **le rappel d'onboarding** | **famine** — au-delà de 200 inscriptions en cours, la queue n'était jamais relancée |
| la rédaction des destinataires | **bénin, et c'est écrit** — ce lot converge, personne n'y était affamé |

### Le défaut de fond, en une phrase

Le dernier message de **chaque** fil était tiré d'**un seul** `take: 200` portant sur **tous**
les fils. Un fil bavard le consommait ; les autres perdaient leur aperçu, et le tri les
reclassait alors à la date de leur réservation.

> **Un ordre qui dépend de ce que les autres lignes ont consommé n'est pas un ordre, c'est un
> tirage.**

### Ce qu'il reste

**Rejouer en recette** pour confirmer que c'est bien ce que tu voyais. C'est la seule partie de
R15.7 que l'outil ne peut pas faire — et cette fois, contrairement aux quatre lots précédents,
il y a une cause racine nommée et une fiche qui la rejoue.

## 4 ter. R16.2 — la dernière porte du site (D261, #606)

**Une dette inscrite par D252 et jouée par la CI depuis le 09/12** : le lieu d'échange de la
création de trajet était **le seul champ d'adresse du site sans porte de saisie manuelle**. Un
Voyageur dont le point de rendez-vous n'est pas dans Google — un commerce, un carrefour, une
gare routière informelle — ne pouvait pas le décrire.

Remboursée : le **formulaire partagé** et les **règles partagées**, pas une seconde copie.

### Deux choses qui méritent ton œil

1. **Une adresse tapée à la main n'a pas de coordonnées**, et on refuse de les inventer (le
   géocodage rendrait le centre de la ville — *mieux vaut une absence qu'une valeur qui a
   l'air juste*). Ce que ça fait à la **distance**, au **prix** et à la **carte** d'un lieu
   d'échange est documenté mais **pas vérifié à l'écran**. C'est le cœur de **R16.3**.
2. **R16.2 côté téléphone** n'est pas rouvert ici : le recensement dit que tous ses points de
   saisie sont déjà couverts.

## 5. Ce que l'utilisateur doit faire lui-même

| quoi | pourquoi | point |
|---|---|---|
| **DNS : SPF, DKIM, DMARC** | sans eux, les e-mails de connexion par code partent en spam | **R04.7** |
| **Stripe : URL de retour** non-`localhost` | Stripe refuse `localhost` : il faut une URL publique pour tester le retour par deep link | **R06.5** |
| **Google Cloud** : Places API (New), facturation, restrictions de clé, SHA-1 (debug, EAS, Play) | sans ça l'autocomplétion est muette sur l'appareil, et le diagnostic est indiscernable d'un bug | **R08.1**, **R11.3** |
| `FACEBOOK_APP_ID` / `_SECRET`, `EXPO_PUBLIC_FACEBOOK_APP_ID` | client **et** serveur sont prêts depuis le 01/12 ; il ne manque que les clés | — |
| **EAS / Apple Developer** : un build de développement | nécessaire pour le **push** — Expo Go ne le reçoit plus depuis le SDK 53 | **R00.4** |

## 6. Les recettes écrites et NON jouées

| cahier | scénarios | joués |
|---|---|---|
| n° 5 — accusés de lecture (R10) | 40 | **0** |
| n° 6 — adresses à la main (R16) | 43 | **7** |
| gestes ajoutés par les lots du 09/12 (R00.5, R14.1, R18, R18.4, R02.A2, R16.1) | **22** (n° 26 → 47) | **0** |

La recette du 09/12 a trouvé **une anomalie majeure sur sept scénarios joués**, et le retour
R18 en a trouvé **deux** de plus. *C'est le meilleur argument chiffré pour jouer les autres.*

## 7. Les pièges payés ces trois jours — à ne pas repayer

- **Un `&&` derrière un tube ne garde rien** : `git checkout X | tail -2 && git merge …` a
  lancé une fusion sur la mauvaise branche, le code de retour étant celui de `tail`.
- **On ne change pas de branche avec du travail en cours** : une boucle sans `commit` a fait
  tourner une itération à vide.
- **Dans un `cherry-pick`, les étapes sont inversées** par rapport à une fusion (`:2` est
  HEAD, `:3` le commit repris).
- **Un vérificateur qui ne cherche que les PERTES laisse passer les DOUBLONS** — une union a
  dupliqué un chapitre entier sous un « zéro ligne perdue ». *La duplication est l'échec
  symétrique d'une perte.*
- **Un volume Docker nommé survit à l'arrêt des conteneurs** : les topics Redpanda
  pré-existaient, et six e-mails sont partis par Gmail avant la bascule vers Mailpit.
- **Trois détecteurs contenaient le défaut qu'ils traquaient** — et c'est le troisième, celui
  qui rassurait, qui était le plus dangereux.
- **Une branche née d'un `dev` périmé REVIENT EN ARRIÈRE sur les fichiers qu'elle touche.**
  `feat/r15-5-la-remise-refondue` est partie avant la fusion de #601 et #602 : y modifier le
  backlog aurait **annulé** la mise à jour de la veille, sans conflit et sans bruit. Vu avant
  de committer, en lisant `git log -- docs/backlog/`. *On recoud `dev` AVANT de toucher un
  document partagé, jamais après.*
- **Une fiche qui ne vérifie que des nombres est aveugle à la forme qui les additionne.** Un
  `flexWrap` faisait passer deux boutons à la ligne pendant que seize fiches vertes validaient
  chaque constante une par une.
- **Deux erreurs qui se compensent sont pires qu'une seule** : le total paraît plausible, donc
  personne ne le vérifie. Le budget de la remise en portait deux, de sens opposé.
- **Lire le `.d.ts` installé coûte trente secondes ; deviner coûte deux fichiers.** La paire
  `xxx.tsx` / `xxx.android.tsx` prévue pour la feuille de choix était inutile : la
  bibliothèque absorbait déjà la différence.
- **Une mesure partielle annoncée comme générale est une erreur, pas une approximation.**
  L'audit d'hier soir disait « la liste n'existe nulle part dans le mobile » après avoir
  mesuré `src/lib` et `src/constants`. Elle existait, en neuf endroits.
- **Un commentaire peut promettre une garde qui n'existe pas ENCORE**, et ça se lit comme un
  husk six mois plus tard. L'en-tête du module annonçait « une fiche compare les deux copies »
  avant que la fiche soit écrite ; c'est le recensement du site qui l'a dit en rougissant.
- **Un diff de Jest compte des LIGNES, pas des éléments.** « Received + 3 » sur un tableau
  d'un seul élément, ce sont les trois lignes du formatage — j'ai conclu « trois fichiers » et
  il y en avait un. *On imprime, on ne déduit pas d'un compte de lignes.*
- **Un `tsc` lancé à la main n'est pas le typecheck de la CI, et ça a coûté une CI rouge.**
  Ma vérification locale lançait `npx tsc --noEmit -p apps/<projet>/tsconfig.spec.json` — un
  programme choisi, avec les options de ce fichier. La CI lance `nx run-many
  --target=typecheck`, dont la cible exécute `tsc --build tsconfig.json
  --emitDeclarationOnly` : **deux programmes, deux résultats**, et c'est le second qui bloque
  la fusion (TS6133 sur une liaison déstructurée inutilisée, invisible au premier).
  **On lance la commande de la CI** : `npx nx typecheck <projet>`.
- **Une PR empilée ne reçoit AUCUNE CI dans ce dépôt** (§ 2) : `ci.yml` ne se déclenche que
  vers `dev` et `main`. Mesuré : 1 contrôle contre 23. *Un contrôle qu'on croit joué et qui ne
  l'est pas est pire qu'un contrôle absent.*
- **Un décor de fiche peut rendre le BON résultat sous le bug.** La fiche de D260 a dû être
  recalculée : rejouée contre le code d'origine, sa première version passait. *Le seul moyen de
  savoir qu'une fiche garde quelque chose est de rejouer le défaut qu'elle prétend attraper.*
- **Sur ce Mac, `nx run-many --target=test --all` fait rougir deux suites `deal-service`**
  (`deal-transport.service.spec.ts` monte à 56 s). Mesuré **deux fois**, et **819/819 vertes
  en lançant le projet seul** : c'est la contention de la machine, pas une régression. La CI
  lance projet par projet et ne la voit pas. *Un échec qui ne se reproduit pas seul se nomme
  avant d'être cru.*

## 8. La règle de suivi, et elle a tenu

**R18 est le premier retour inscrit au backlog AVANT qu'une ligne de code soit écrite**, puis
corrigé dans la même session. C'est exactement ce que la section « Suivi des retours » de
`CLAUDE.md` impose — et c'est ce qui a manqué pendant les neuf jours précédents.

> *Un suivi qui n'est pas versionné n'est pas un suivi.*
