# HANDOFF — l'état courant en une page

> **À lire en PREMIER, à chaque session**, avant `docs/backlog/YAMBA-BACKLOG-RETOURS.md`
> et avant toute autre action. Règle écrite en tête de `CLAUDE.md`.
>
> Ce fichier dit **où on en est**, pas ce qui a été fait — l'historique vit dans
> `context/YAMBA-SUIVI-PROJET.md`, le détail des demandes dans le backlog.

**Dernière mise à jour : 10/12/2026** — après les neuf points traités des 09 et 10/12.

---

## 1. Où on en est

| | |
|---|---|
| `dev` | **29c90580** — D248 → D253 fusionnés |
| PR ouvertes | **une** : **#601**, `CLEAN`, **21 contrôles requis verts**, elle porte D254 → D257 |
| Point en cours | **aucun** — les neuf points de la session sont traités |
| Prochain point prévu | **R15.5 / R12**, et il est **bloqué sur une réponse**, pas sur du travail (voir § 3) |
| Blocages | **R00.4 ⛔** (le push n'existe pas) · **R15.5** en attente d'un arbitrage |

## 2. Ce qu'il faut faire, dans cet ordre

1. **fusionner #601.** Quatre décisions, quatre commits, 21/21 requis.
2. **cocher `Tests unitaires (api-gateway)`** dans la protection de branche `dev` : le job est
   joué depuis A227 et **ne bloque rien**. *Un job ajouté à `ci.yml` ne devient jamais requis
   tout seul* (D122).
3. **remesurer la ligne de référence de `CLAUDE.md`** : elle annonce mobile 3 494 / user-ui 977,
   mesurés le 06/12. Après #601 : **mobile 3 775, user-ui 1 188, trip-service 657**. Elle se
   remesure sur `dev` fusionné, jamais sur une branche (D225).

## 3. Le seul point qui attend une réponse de l'utilisateur

**R15.5 / R12 — la remise du colis.** Mesuré : **six des huit exigences de R12 sont tenues**
(service haptique centralisé, réglage « Vibrations », tient sans défiler — calculé par
`hauteur-de-la-remise.ts` —, le code jamais connu d'avance, photo = composant partagé,
célébration + vibration de succès).

Les deux autres **ne sont pas du travail en attente, c'est un conflit** :

| exigence | ce qui s'y oppose |
|---|---|
| **R12.1** « 1. où en est le colis · 2. code · 3. photo » | l'écran fait **photo → code**, parce que *le code est irréversible* (D219, D242) ; et l'étape 1 a été **retirée** par D242 — 72 pt pour une ligne non actionnable, sur un écran qui débordait déjà |
| **R12.5** parcours visuel + effet « Snake » | **sans objet sur cet écran** : les jalons ont déménagé sur la page du deal (D219) |

> **Ce qui manque n'est pas une idée, c'est ce que tu vois.** Les six exigences qui décrivent
> cet écran sont tenues ; coder sans ton retour serait deviner. Trois mots ou une capture
> suffisent.

## 4. Ce que l'utilisateur doit faire lui-même

| quoi | pourquoi | point |
|---|---|---|
| **DNS : SPF, DKIM, DMARC** | sans eux, les e-mails de connexion par code partent en spam | **R04.7** |
| **Stripe : URL de retour** non-`localhost` | Stripe refuse `localhost` : il faut une URL publique pour tester le retour par deep link | **R06.5** |
| **Google Cloud** : Places API (New), facturation, restrictions de clé, SHA-1 (debug, EAS, Play) | sans ça l'autocomplétion est muette sur l'appareil, et le diagnostic est indiscernable d'un bug | **R08.1**, **R11.3** |
| `FACEBOOK_APP_ID` / `_SECRET`, `EXPO_PUBLIC_FACEBOOK_APP_ID` | client **et** serveur sont prêts depuis le 01/12 ; il ne manque que les clés | — |
| **EAS / Apple Developer** : un build de développement | nécessaire pour le **push** — Expo Go ne le reçoit plus depuis le SDK 53 | **R00.4** |

## 5. Les recettes écrites et NON jouées

| cahier | scénarios | joués |
|---|---|---|
| n° 5 — accusés de lecture (R10) | 40 | **0** |
| n° 6 — adresses à la main (R16) | 43 | **7** |
| gestes ajoutés par les lots du 09/12 (R00.5, R14.1, R18, R18.4, R02.A2, R16.1) | **22** (n° 26 → 47) | **0** |

La recette du 09/12 a trouvé **une anomalie majeure sur sept scénarios joués**, et le retour
R18 en a trouvé **deux** de plus. *C'est le meilleur argument chiffré pour jouer les autres.*

## 6. Les pièges payés ces deux jours — à ne pas repayer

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

## 7. La règle de suivi, et elle a tenu

**R18 est le premier retour inscrit au backlog AVANT qu'une ligne de code soit écrite**, puis
corrigé dans la même session. C'est exactement ce que la section « Suivi des retours » de
`CLAUDE.md` impose — et c'est ce qui a manqué pendant les neuf jours précédents.

> *Un suivi qui n'est pas versionné n'est pas un suivi.*
