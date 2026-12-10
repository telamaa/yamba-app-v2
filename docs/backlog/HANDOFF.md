# HANDOFF — l'état courant en une page

> **À lire en PREMIER, à chaque session**, avant `docs/backlog/YAMBA-BACKLOG-RETOURS.md`
> et avant toute autre action. Règle écrite en tête de `CLAUDE.md`.
>
> Ce fichier dit **où on en est**, pas ce qui a été fait — l'historique vit dans
> `context/YAMBA-SUIVI-PROJET.md`, le détail des demandes dans le backlog.

**Dernière mise à jour : 10/12/2026, soirée** — **D258 livrée et CI verte**, R15.6 ouvert ensuite.

---

## 1. Où on en est

| | |
|---|---|
| `dev` | **2dfe3c26** — D248 → D257 fusionnés (#601 et #602) |
| PR ouvertes | **une** : **#603** (`feat/r15-5-la-remise-refondue`, 3 commits), elle porte **D258** — la remise refondue, `dev` recousu dedans. **CI VERTE, `MERGEABLE CLEAN`** |
| Point en cours | **R15.5 / R12 — livré, PAS ENCORE VU** sur un appareil (voir § 3) |
| Prochain point | **R15.6 — la prise en charge** (voir § 4), **branche EMPILÉE sur #603** |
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
2. **fusionner #603.** CI verte, 21/21 requis joués, `MERGEABLE CLEAN`. **Tant qu'elle n'est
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

## 4. R15.6 — le prochain point, et ce qui en est DÉJÀ mesuré

**Pourquoi celui-là.** Le backlog dit de R15.5 : *« cohérence avec la prise en charge »*, et le
dépôt a sa propre règle — *après avoir refait un écran, cherche son jumeau* (D97, payée trois
fois). `pickup.tsx` (711 lignes) et `deliver.tsx` (733) sont ce couple. Et le suivi du point
porte sa dette écrite depuis le 09/12 : *« le titre dit lot 1 : les lots suivants ne sont pas
identifiés »* (#578, D241).

### Ce qui est VÉRIFIÉ, fichier en main

| exigence R15.6 | état | où |
|---|---|---|
| lieu de dépôt choisi | ✅ affiché | `declaration-a-comparer.ts`, ligne `lieu` |
| contenu vs déclaration (photos) | ✅ | D241, la section « ce que l'Expéditeur a déclaré », **placée avant les cases** |
| photo de prise en charge, composant partagé | ✅ | `PhotoShelf`, et il passe au bouton unique avec D258 |
| les cinq vérifications | ✅ | `POINTS_INSPECTION` (`CONTENT_MATCHES`, `WEIGHT_OK`, `NO_FORBIDDEN`, `PACKAGING_OK`, `ITEMS_IDENTIFIED`) |
| refus avec motif | ✅ | `RAISONS_REFUS`, cinq motifs du contrat (A40), jamais un champ libre |
| refus : **conséquences** réservation / paiement | ✅ **et c'est bien dit** | *« L'Expéditeur est remboursé intégralement et tu n'es pas pénalisé »* |
| statut « Pris en charge » + notification | ✅ | serveur |

### L'ÉCART TROUVÉ, et c'est le même défaut que D241 une section plus bas

**La case `NO_FORBIDDEN` demande de certifier qu'il n'y a rien d'interdit — et la liste des
catégories interdites n'existe NULLE PART dans le mobile.** Mesuré : aucun module de `src/lib`
ni de `src/constants` ne porte cette liste.

> C'est mot pour mot ce que D241 a corrigé juste au-dessus : *on ne demande pas de comparer ce
> qu'on ne montre pas, on demande de signer.* La correction a été faite pour la déclaration et
> **pas** pour l'interdit, dans le même écran, le même jour.

### Ce qui reste à MESURER avant d'écrire une ligne

Trois exigences du point ne sont **pas encore vérifiées**, et elles sont écrites ici pour ne
pas être confondues avec les lignes ✅ ci-dessus :

1. **« colis non scellé »** — rien ne dit encore si l'écran l'exige ou l'explique ;
2. **« confirmation des deux parties »** — a priori seul le Voyageur confirme, **à vérifier
   dans la machine à états du serveur**, pas dans l'écran ;
3. **« utilisable debout, à une main »** — aucune mesure n'existe, là où la remise a désormais
   son budget (`hauteur-de-la-remise.ts`). La question n'est pas la même : la remise ne doit
   pas DÉFILER, la prise en charge a six sections et défilera — ce qui se mesure ici, c'est
   **l'atteinte du pouce**, pas le débordement.

### Contrainte de branche

`feat/r15-6-la-prise-en-charge` doit être **empilée sur `feat/r15-5-la-remise-refondue`** tant
que #603 n'est pas fusionnée : `photo-shelf.tsx` y change de signature, et `pickup.tsx` consomme
déjà le nouveau contrat. Une branche partie de `dev` ne compilerait pas — et surtout, elle
**reviendrait en arrière** sur les fichiers communs (§ 7).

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

## 8. La règle de suivi, et elle a tenu

**R18 est le premier retour inscrit au backlog AVANT qu'une ligne de code soit écrite**, puis
corrigé dans la même session. C'est exactement ce que la section « Suivi des retours » de
`CLAUDE.md` impose — et c'est ce qui a manqué pendant les neuf jours précédents.

> *Un suivi qui n'est pas versionné n'est pas un suivi.*
