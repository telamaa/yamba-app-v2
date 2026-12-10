# HANDOFF — l'état courant en une page

> **À lire en PREMIER, à chaque session**, avant `docs/backlog/YAMBA-BACKLOG-RETOURS.md`
> et avant toute autre action. Règle écrite en tête de `CLAUDE.md`.
>
> Ce fichier dit **où on en est**, pas ce qui a été fait — l'historique vit dans
> `context/YAMBA-SUIVI-PROJET.md`, le détail des demandes dans le backlog.

**Dernière mise à jour : 10/12/2026, nuit** — **les quatre lots sont sur `dev`** (#603, #605,
#606, #607). **Aucune PR ouverte. Rien ne reste à fusionner.** Le dépôt est propre : 2 branches
distantes au lieu de 111.

---

## 0. REPRISE — les trois premières choses, dans l'ordre

1. **Relire ce fichier**, puis le backlog. C'est la règle en tête de `CLAUDE.md`.
2. **Vérifier qu'aucune PR n'est ouverte** et que `dev` est bien à `028b7c81` ou plus loin :
   `gh pr list --state open` et `git log --oneline -1 origin/dev`.
3. **Si une PR a été fusionnée entre-temps**, vérifier qu'elle l'a été AU BON ENDROIT
   (§ 1 bis) : `git cat-file -e origin/dev:<un fichier du lot>`. *Un statut dit « fusionné »,
   pas « où ».*

**L'état de la machine** : Metro ne tourne plus. À relancer par `npx expo start --go` depuis
`apps/mobile`, et `--clear` **seulement** si un écran neuf refuse de se résoudre (piège D102).

## 1. Où on en est

| | |
|---|---|
| `dev` | **028b7c81** — D248 → D261 fusionnés, **D259 comprise** |
| PR ouvertes | **aucune** |
| Branches | **2** distantes (`dev`, `docs/handoff-soir-etat-final`) — voir § 1 ter |
| Ligne de référence | **remesurée le 10/12 sur `dev` fusionné : 7 705 fiches / 462 suites** (`CLAUDE.md`) |
| Points livrés, **non vus** | **R15.5/R12** (D258) · **R15.6 lot 2** (D259) · **R15.7 lot 5** (D260) · **R16.2 site** (D261) |
| Prochain travail d'outil | **R13.4 + R13.2** (écran Filtres, § 9) — mesurables, sans appareil |
| En attente de TOI | **R15.6 — la confirmation des deux parties** (§ 4.2) · **la recette** (§ 2) |
| Blocage | **R00.4 ⛔** : le push n'existe pas et demande un build de développement |

**La CI se vérifie par les NOMS, pas par un total** : les **21 contextes requis** confrontés un
à un à `gh pr checks`, et les deux joués-non-requis doivent être exactement
`Branches sans PR` et `Tests unitaires (api-gateway)`. *On compare deux LISTES, jamais deux
totaux* (D164). Mesuré sur #605, #606 et #607 : **21/21 requis, 23 joués**.

## 1 bis. LE FAIT DE LA REPRISE — #604 avait fusionné dans le vide

**GitHub affichait « Merged ». Le code n'était sur aucune branche vivante.**

#603 a fusionné à 19:15:14 ; #604, empilée dessus, **32 secondes plus tard** — dans
`feat/r15-5-la-remise-refondue`, sa base, que la fusion n'avait **pas supprimée**. GitHub ne
recible une PR empilée vers `dev` que si sa branche de base **disparaît**.

> **Une PR empilée dont la base est fusionnée SANS être supprimée fusionne dans le vide.**
> Le statut « Merged » ne dit pas OÙ. On vérifie le CONTENU, jamais l'étiquette.

Ce qui était en rade avec : la liste des produits interdits unifiée, la consigne du colis
ouvert, les deux fronts, **et la mise à jour du suivi**.

**Récupéré** par report du seul commit de D259 sur un `dev` à jour — les **28 fichiers de code
sont byte-pour-byte** ceux de l'original. Une PR directe depuis `feat/r15-5` était impossible :
essayée à blanc, elle conflituait sur **six** fichiers, la fusion *squash* de #603 empêchant git
de reconnaître D258 comme déjà présent.

**Les deux branches mortes ont été supprimées** — sans quoi `Branches sans PR` les aurait
signalées, à juste titre.

## 1 ter. Le ménage des branches (10/12, nuit)

**111 branches distantes → 2.** Classées par **deux critères indépendants**, jamais par leur
nom : l'état de leur PR **et** la présence de leur numéro dans l'histoire de `dev`. Les deux
listes concordaient exactement.

| | |
|---|---|
| **104** supprimées | PR **fusionnée** *et* numéro cité dans un commit de `dev` |
| **4** supprimées | PR **fermée** (#597 → #600) mais travail **consolidé dans #601** — chaque fichier introduit vérifié présent sur `dev`, un par un |
| **1** supprimée | `docs/etat-qui-ne-perime-pas` — son seul fichier est **identique à `dev`**, zéro ligne d'écart |
| **1 GARDÉE** | `docs/handoff-soir-etat-final` — **18 lignes qui n'existent nulle part ailleurs** (brouillon du handoff du 03/12 au soir, PR #492 fermée). *On ne supprime pas du contenu qui n'a pas de second exemplaire.* `Branches sans PR` la signalera : c'est voulu, elle parle. |
| **1 GARDÉE** | `feat/r15-6-la-liste-recuperee` — PR #607 ouverte |

Les pointes des 109 branches sont relevées : une suppression reste réversible par
`git push origin <sha>:refs/heads/<nom>` tant que GitHub ne ramasse pas les objets.

> **Un écart d'une heure systématique n'est pas du travail, c'est un fuseau.** Le premier
> classement voyait « un commit après la fusion » sur **100** branches : je comparais
> `%cI` (`+01:00`) et `mergedAt` (`Z`) **comme des chaînes**. Après analyse en vraies dates :
> **zéro**. *Deux horodatages ne se comparent jamais en texte.*

## 2. Ce qu'il faut faire, dans cet ordre

**Plus rien à fusionner.** Ce qui reste se range en trois familles, et la première n'appartient
qu'à toi.

### ① CE QUE SEUL TOI PEUX FAIRE — la recette

Quatre lots sont sur `dev` et **aucun n'a été vu sur un écran**. *Un correctif d'interface non
vu est une hypothèse déployée* (D107).

| écran | ce qu'il faut toucher |
|---|---|
| **remise d'un colis** | « Ajouter une photo » → une feuille monte du bas · le **ruban du parcours** ne doit **rien** faire au toucher · « Appeler … » ne doit plus peser autant que « Valider la remise » |
| **prise en charge** | sous « aucun produit interdit », **les six familles** doivent être listées · la consigne « le colis doit t'être remis ouvert » |
| **messages** | liste classée par **dernière activité**, et **chaque** fil montre son aperçu |
| **Filtres** | l'ouvrir **avec la police au maximum** et dire ce qui est coupé — seule inconnue de R13.1 (§ 9) |
| **site : créer un trajet** | taper trois lettres dans un lieu d'échange → « Saisir l'adresse manuellement » **sous** les suggestions |

**Android n'a été vu nulle part.**

### ① bis. DIX-SEPT POINTS « FAITS » QUE PERSONNE N'A JAMAIS VUS — et c'est neuf

**Trouvé le 10/12 parce que l'utilisateur cherchait « l'activation du Face ID » et ne la
trouvait nulle part.** R03 portait ✅ sur ses quatre colonnes, donc n'apparaissait dans aucun
état de ce qui reste — alors que sa propre dernière colonne disait « recette non jouée ».

**La légende mentait** : elle définissait ✅ comme « vérifié sur iOS + Android + web », et
**dix-sept lignes** portaient ✅ en avouant elles-mêmes que la recette n'avait pas été jouée.
Elles sont désormais **🔵**, et le backlog porte une section **« 🔵 LIVRÉ MAIS JAMAIS VU — où
regarder, à l'écran »** : pour chacune, l'écran et le geste.

> *Un point qu'on ne peut pas retrouver est un point perdu, même s'il est écrit.*

**Le premier à regarder, parce qu'il a un piège nommé** : **R03 → Réglages → section
« Sécurité »**. La rangée « Face ID » y est **masquée si le sondage de l'appareil échoue** —
`interrogerLAppareil` rend « incompatible » sur toute panne, **sans un mot**. Section absente
sur un iPhone à Face ID enrôlé = c'est le diagnostic.

⚠️ **L'inverse n'est pas prouvé.** Une ligne restée ✅ sans mention de recette n'a pas pour
autant été vue : le backlog n'a **jamais eu de colonne « vu en recette »**. 🔵 ne bouche le
trou que là où le texte l'avouait.

### ② CE QUI ATTEND TON ARBITRAGE

**R15.6 — la confirmation des deux parties** (§ 4.2). Trois lectures possibles, c'est une
**règle métier**, l'outil ne décide pas.

**R02.A3 / R14.1 — l'échelle de poids** : 2 kg contre 20 kg. R14.1 a montré que
l'incohérence **n'existait pas** (trois grandeurs homonymes), mais l'échelle affichée dans les
filtres reste à trancher.

### ③ CE QUE L'OUTIL PEUT FAIRE SANS TOI — par ordre de netteté

1. **R13.4 + R13.2** (§ 9) — le pied fixe avec compteur vivant et remise à zéro dans la feuille
   du téléphone, et les pastilles ramenées à `CIBLE_TACTILE_MINIMALE` en l'**important**.
   Mesurable, sans appareil. **R13.3** (accordéon) attend ton avis : fermé par défaut, il cache
   la section que le retour dit déjà mal vue.
2. **R16.3** — format d'adresse commun, et ce qu'une adresse **sans coordonnées** fait à la
   distance, au prix et à la carte. Documenté par D261, **jamais vérifié à l'écran**.
3. **R16.4** — confidentialité : aucune adresse dans les logs. Jamais balayé.
4. **R02.C3** — l'inventaire des doublons de pages n'a **jamais été produit**.
5. **R07.3** — « souhaits = alertes » : libellé unique partout, **non vérifié**.
6. **R02.C2** — lignes de réglage, à confirmer écran par écran.
7. **R12.5** (effet « Snake » sur la page du deal) et **R12.8** (célébration, faite par D220,
   à reconfirmer).

### ④ LES DEUX GESTES D'ADMINISTRATION

- **cocher `Tests unitaires (api-gateway)`** dans la protection de branche `dev` : joué depuis
  A227, **ne bloque rien**. *Un job ajouté à `ci.yml` ne devient jamais requis tout seul*
  (D122). C'est **un clic**, et c'est la plus vieille dette ouverte de cette liste.
- **supprimer la branche de base à la fusion** quand une PR est empilée — sinon § 1 bis.

## 2 bis. Ce que la session a livré, en une ligne chacun

| | le défaut, tel qu'il a été MESURÉ |
|---|---|
| **D258** (#603 ✅) | un `flexWrap` faisait mentir le budget de hauteur sur **trois** écrans ; l'état verrouillé **débordait de 41 pt** pendant que le modèle annonçait 15 pt de marge |
| **D259** (#604 → **récupérée par #607**) | la liste des produits interdits existait en **neuf écritures et deux versions**, et **la plus courte était celle qu'on fait signer** |
| **D260** (#605 ✅) | **196** lectures de base balayées, **3** tronquées sans ordre — dont une liste dont le tri dépendait d'un **budget partagé entre les lignes** |
| **D261** (#606 ✅) | le lieu d'échange était **le seul champ d'adresse du site sans porte de sortie**, et la dette était inscrite depuis la veille |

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
| **gestes ajoutés par les lots du 10/12** (D258 → D261) | **aucun cahier écrit** | **0** |

La recette du 09/12 a trouvé **une anomalie majeure sur sept scénarios joués**, et le retour
R18 en a trouvé **deux** de plus. *C'est le meilleur argument chiffré pour jouer les autres.*

**Et les quatre lots du 10/12 n'ont PAS de cahier.** C'est une dette nommée ici plutôt que
promise : les gestes à jouer sont écrits au § 2 ①, sous forme de tableau, mais ce n'est pas un
cahier numéroté. *Un écart nommé est une consigne ; un écart lissé est un piège* (D225).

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

- **Une injection qui ne rougit RIEN est un trou, pas une bonne nouvelle.** Supprimer tout le
  bloc d'une porte de saisie laissait la fiche verte : `toContain('offrirLaSaisieManuelle')`
  trouvait encore le nom dans la ligne d'`import`. *On vise un usage, jamais une orthographe* —
  et c'est la sixième fois dans ce dépôt, dont trois **à l'intérieur d'un détecteur**.
- **Une règle dont un cas ne peut pas se produire n'est pas appliquée, elle est citée.**
  `offrirLaSaisieManuelle` n'a qu'un cas négatif (le chargement) ; le composant qui l'appelait
  n'avait aucun état de chargement. Le code compilait, la fiche passait, la règle ne gardait
  rien.
- **La première action pour rembourser une dette inscrite est de RETIRER son exception**, pas
  d'écrire du code : la fiche dit alors exactement ce qui manque, au lieu qu'on le devine.

- **Une PR empilée dont la base est fusionnée SANS être supprimée fusionne dans le VIDE.**
  #604 affichait « Merged » et son contenu n'était sur aucune branche vivante (§ 1 bis).
  GitHub ne recible vers `dev` que si la base **disparaît**. *Un statut dit « fusionné », pas
  « où ».*
- **Une PR fusionnée remet toutes les suivantes en conflit** sur les quatre documents
  cumulatifs. #606 a payé **deux** fusions en une heure. Ce n'est pas un incident, c'est la
  forme du dépôt : un document où tout le monde ajoute en queue conflite autant de fois qu'il
  y a de PR devant soi.
- **Huit « conflits » peuvent n'être que DEUX chapitres entrelacés** par git, séparés par des
  en-têtes communs qui appartiennent aux deux. On recoud chapitre par chapitre, jamais conflit
  par conflit.
- **Le contrôle qui tranche est le diff dans les DEUX sens, pas le compte de lignes.** Contre
  `dev` comme contre la branche, un recousage correct ne produit que des ajouts **purs** (`a`
  seul, aucun `c`, aucun `d`). Un compte de lignes, lui, a menti d'une ligne vide déplacée.
- **Une queue après le dernier marqueur de conflit n'appartient pas toujours à personne.**
  `DOC-TECHNIQUE` en avait une : la dernière rangée d'un tableau, **commune aux deux
  chapitres**. Rendue telle quelle en fin de fichier, elle atterrissait hors de son tableau —
  **avec un compte de lignes juste**. L'outil refuse désormais ce cas.
- **Le séparateur d'avant-chapitre (`---`) vit dans le préfixe COMMUN** : il n'y est qu'une
  fois pour deux chapitres. Il se repose explicitement devant celui qu'on ajoute, sinon le
  titre colle à la dernière ligne du précédent.
- **Un `---` collé à du texte est un SOULIGNEMENT de titre en Markdown, pas une barre.** D258
  en avait écrit un sur `dev`. Corrigé **aux coutures seulement** : un troisième, trouvé à
  28 000 lignes du conflit, a été laissé — *on ne corrige pas ce qu'on n'est pas venu
  corriger.*
- **Une sortie de commande tronquée fait manquer un conflit.** `cherry-pick … | tail -12` a
  caché le troisième fichier en conflit ; je l'ai cru auto-fusionné et j'ai lu mes propres
  marqueurs comme des séparateurs manquants. *On demande la LISTE à git
  (`git diff --name-only --diff-filter=U`), on ne la déduit pas d'un affichage.*
- **Lire le `.d.ts` ou la source installée tranche une hypothèse en trente secondes.**
  `flexGrow: 0` sur le `ScrollView` des filtres semblait être la cause racine de R13.1 ;
  `ScrollView.js:1969` compose `{ flexGrow: 1, flexShrink: 1 }` **sous** le style fourni, donc
  `flexShrink: 1` survit, la feuille se borne et défile. Hypothèse morte avant d'être codée.

- **Deux horodatages ne se comparent JAMAIS en texte.** Un classement de branches voyait « un
  commit après la fusion » sur **100** d'entre elles : `%cI` porte `+01:00`, `mergedAt` porte
  `Z`, et `"21:28+01:00" > "20:32Z"` est vrai en chaîne, faux en temps. Analysé en vraies
  dates : **zéro**. *Un écart systématique d'exactement une heure n'est pas un fait, c'est une
  unité.*

## 8. La règle de suivi, et elle a tenu

**R18 est le premier retour inscrit au backlog AVANT qu'une ligne de code soit écrite**, puis
corrigé dans la même session. C'est exactement ce que la section « Suivi des retours » de
`CLAUDE.md` impose — et c'est ce qui a manqué pendant les neuf jours précédents.

> *Un suivi qui n'est pas versionné n'est pas un suivi.*

## 9. R13 — l'écran Filtres, audité point par point (10/12, soir)

**Le suivi disait « 🟡 … non vérifiés un par un », ce qui se lit « fait mais pas contrôlé ».
C'est plus grave : trois des quatre points ne sont pas faits sur le téléphone.**

| | téléphone | site |
|---|---|---|
| **R13.1** éléments coupés | **indéterminé** — demande un appareil | — |
| **R13.2** chips, 44 pt, −/+, « Estimation » | **partiel** | ✅ |
| **R13.3** accordéon « Que veux-tu envoyer ? » | ❌ **absent** | ❌ **absent** |
| **R13.4** pied fixe « Réinitialiser » + « Afficher X trajets » | ❌ **rien** | ✅ **les trois existent** |

**R13.4 est le plus net, et c'est un écart à SENS UNIQUE.** Le site a déjà tout ce que R13.4
demande (`SearchResultsView.tsx` ~838 : panneau plein écran, pied fixe, compteur vivant
`viewTrips`, « Tout effacer » en tête). La feuille du téléphone s'arrête à son `ScrollView` :
**aucun « Réinitialiser » n'existe dans les filtres du mobile** — `clearAll` n'y vit que dans
l'éditeur de recherche, pour les trois champs. La règle transversale du backlog dit que le site
fait référence quand il est plus complet ; ici il l'est.

**R13.2 se mesure.** Les pastilles de confiance et de familles portent `minHeight: 34`
(`(tabs)/index.tsx`, style `chip`), sans `hitSlop`. Le dépôt a pourtant sa constante nommée :
`CIBLE_TACTILE_MINIMALE = 48` dans `lib/icones.ts`, « le plus exigeant des deux systèmes
gagnant ». **Trois fichiers l'importent, aucun n'est un écran.** *Une source de vérité qu'on
n'importe pas est un commentaire* (D110).

Deux points NON retenus comme défauts, avec leur raison :
- « Ton colis » en liste groupée plutôt qu'en chips est **délibéré** (D148 1D, « la grammaire
  du système ») ; les −/+ fonctionnent et « Estimation » a sa majuscule.
- `flexGrow: 0` sur le `ScrollView` de la feuille **n'est pas un défaut** (§ 7).

**R13.1 attend un œil.** Aucune capture ne la documente : `context/captures/filtre/` ne contient
que deux images du **29/09, du site**. La seule piste statique : rien ne borne la mise à
l'échelle des polices dans tout le mobile (zéro `maxFontSizeMultiplier`), et une pastille dont
le libellé dépasse la rangée **déborde au lieu de passer à la ligne** — `chip` n'a ni
`flexShrink` ni `minWidth: 0`, son texte pas de `numberOfLines`, et `flexWrap` fait passer *les
pastilles* à la ligne, jamais *le texte d'une pastille*. En grande police, « Alimentaire sec &
scellé » est le premier candidat. **C'est une hypothèse, pas une cause.**

