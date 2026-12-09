# HANDOFF — l'état courant en une page

> **À lire en PREMIER, à chaque session**, avant `docs/backlog/YAMBA-BACKLOG-RETOURS.md`
> et avant toute autre action. Règle écrite en tête de `CLAUDE.md`.

**Dernière mise à jour : 09/12/2026, 22h30** — audit R00 → R17, **et verdict R00.2 rendu**.

---

## 0. RAPPORT D'AUDIT — synthèse

**Base de l'audit** : `gh pr list --state all` → **132 PR fusionnées du 1er au 9 décembre**,
croisées avec la présence des fichiers, des fiches, et le suivi git. Détail par point dans
le backlog, section « Suivi des points ».

### 0.1 Synthèse par point

| | points | lesquels |
|---|---|---|
| ✅ fusionné + code + fiches | **17** | R01\* · R02.A1/B1/B2/C4/D2 · R03 · R04 · R05 · R07.2/.4/.5/.6/.7 · R09 · R10 · R11 · R17.1/.2/.3 |
| 🟡 partiel ou à reconfirmer | **12** | R00 · R02.A3/C2/C3/D1 · R06 · R07.3 · R08 · R12 · R13 · R14 · R15.6 · R15.7 · R16 |
| ⬜ pas commencé | **3** | **R02.A2** (perte de focus) · **R15.1** (inventaire des écrans) · **R15.5** (remise à rechallenger) |
| ➖ remplacé | **1** | R02.C1 → R06 |

\* R01 est ✅ sauf la part « push » de R01.6, le push n'existant pas.

### 0.2 Les six écarts — ce qui est annoncé fait mais ne l'est pas

1. **`docs/setup/` n'est suivi par AUCUN fichier dans git** (R08.4). Le livrable
   `GOOGLE-AUTH-PLATFORM-SETUP.md` (34 Ko) et son PDF (670 Ko) existent sur le disque,
   datés du 04/12 — et `git ls-files docs/setup/` ne rend **rien**. Ils ne sont pas non plus
   ignorés : ils n'ont simplement jamais été commités. **Exactement le défaut que le backlog
   lui-même corrige** : un livrable qui n'est pas versionné n'existe pas. En prime,
   `.gitignore` ne porte **aucune** règle `docs/setup/*.pdf`, que R08.4 demande.
2. **R00.4 est impossible en l'état** : le token push ne peut pas être « détaché du compte A »
   puisque **le push n'a jamais été codé** (décidé par D120, jamais implémenté — Expo Go ne
   reçoit plus de push depuis le SDK 53, il faut un build de développement).
3. **R00.5 est fait à MOITIÉ, et mon audit s'était trompé sur l'autre.** Le cloisonnement
   par identifiant d'utilisateur n'existe pas (effacement **total** à la place) : ça reste
   ouvert. Mais **la liste de ce qui peut rester sur l'appareil EXISTE**, fermée et motivée
   dans `nettoyage-de-session.ts` — *« le thème et la langue survivent, et eux seuls »*,
   parce que ce sont des propriétés de l'appareil et non du compte (D147). *Un audit qui lit
   un résumé au lieu du fichier se trompe exactement comme un grep qui lit un commentaire.*
4. **R15.7 (bug de tri) : quatre lots livrés le 06/12** (#571 → #574) **et le retour dit
   « toujours présent »**. Soit le retour précède les lots, soit ils n'ont pas suffi — ça ne
   se devine pas, ça se rejoue.
5. **R16.2 ne couvre que les champs VILLE et LIEU**, pas « tous les champs d'adresse » :
   l'inventaire R16.1 n'a jamais été produit, et sur le **site** la porte de saisie manuelle
   **n'existe pas sur un champ vide** (la liste ne s'ouvre que s'il y a quelque chose à
   montrer).
6. **R02.A2 (perte de focus à chaque caractère) : aucune trace d'un lot dédié.** C'est un
   défaut de saisie signalé sur « Publier et ailleurs », et aucune PR ne le nomme.

### 0.3 Deux cahiers de recette écrits et NON joués

| cahier | scénarios | joués |
|---|---|---|
| n° 5 — accusés de lecture (R10) | 40 | **0** |
| n° 6 — adresses à la main (R16) | 43 | **7** |

La recette du 09/12 a trouvé **une anomalie majeure sur sept scénarios joués**. C'est le
meilleur argument chiffré pour jouer les autres.

### 0.4 Décisions prises sans toi, qui méritent ta validation

| | décision prise | pourquoi elle mérite ton avis |
|---|---|---|
| 1 | **R00.5 : nettoyage total plutôt que cloisonnement par utilisateur** | plus simple et plus sûr contre la fuite inter-comptes, mais tu perds tes données locales (historique de recherche, brouillons) à **chaque** déconnexion, même en te reconnectant au même compte |
| 2 | **R16.2 : porte de saisie manuelle absente sur un champ vide, côté site** | l'ouvrir supposerait une liste déroulante ne contenant que la porte — un changement de produit, pas une correction |
| 3 | **R14.1 : l'incohérence 2 kg / 20 kg n'a pas été tranchée** | c'est une **règle métier**, et la consigne est de ne jamais la modifier sans le signaler |
| 4 | **R12 : la page de remise a été retravaillée quatre fois** (#549 → #579) alors que ton retour dit « ne convient toujours pas → rechallenger de zéro » (R15.5) | du travail a été investi sur une page que tu rejettes ; il faut décider si on repart de zéro ou si on part de l'existant |
| 5 | **La lecture de ✅ dans le tableau de suivi** = fusionné + code + fiches, **pas** « vu sur un appareil » | ta légende dit « vérifié sur iOS + Android + web » ; aucun écran n'a été vu sur Android, et seuls quelques-uns sur iPhone |

### 0.5 Ce que tu dois faire toi-même

| quoi | pourquoi | point |
|---|---|---|
| **Cocher `Tests unitaires (api-gateway)`** dans la protection de branche `dev` | le job est joué depuis A227 mais **pas requis** : `ci.yml` déplie 22 jobs pour 21 requis. *Un job ajouté à `ci.yml` ne devient jamais requis tout seul* | — |
| **Fusionner les PR** | l'outil refuse `gh pr merge` sous toutes ses formes | — |
| **DNS : SPF, DKIM, DMARC** | sans eux, les e-mails de connexion par code partent en spam | **R04.7** |
| **Stripe : URL de retour de l'onboarding** | Stripe **refuse `localhost`** : il faut une URL publique (tunnel ou domaine) pour tester le retour par deep link | **R06.5** |
| **Google Cloud** : Places API (New) activée, facturation, restrictions de clé (en-têtes iOS / Android, référents web), SHA-1 debug + EAS + Play | sans ça l'autocomplétion est muette sur l'appareil, et le diagnostic est indiscernable d'un bug | **R08.1**, **R11.3** |
| **Variables d'environnement** : `FACEBOOK_APP_ID` / `_SECRET`, `EXPO_PUBLIC_FACEBOOK_APP_ID` | client **et** serveur sont prêts depuis le 01/12 ; il ne manque que les clés | — |
| **EAS / Apple Developer** | un build de développement est nécessaire pour le **push** (Expo Go ne le reçoit plus depuis le SDK 53), donc pour R00.4 | **R00.4** |

### 0.6 Ordre recommandé pour la suite

1. **R00** — et d'abord ses deux trous : **R00.2** (le serveur renvoie-t-il des données du
   mauvais utilisateur ? aucune trace d'un verdict écrit) puis **R00.5**. R00.4 reste bloqué
   par l'absence de push : à marquer ⛔ plutôt qu'à tenter.
2. **R09** — déjà fusionné (#517) : à **rejouer en recette**, pas à recoder.
3. **R02.A2** (perte de focus) — le seul défaut de saisie encore sans aucun lot.
4. **R15.7** — rejouer avant de décider s'il reste du travail.
5. **R08.4** — versionner `docs/setup/` et ajouter la règle `.gitignore`. Dix minutes, et ça
   referme un écart de la même famille que celui qui a coûté ce backlog.
6. **R15.5 / R12** — rechallenger la remise, après ton arbitrage sur la décision n° 4.
7. **R16.1** — l'inventaire des champs d'adresse, qui conditionne le reste de R16.

---

## 1. Où on en est

| | |
|---|---|
| `dev` | **b639aa04** — D248, D249, D250, D250 bis fusionnés |
| PR ouvertes | **une** : `chore/suivi-des-retours` (ce backlog, ce HANDOFF, la règle `CLAUDE.md`) |
| Point en cours | **R00.2 ✅ verdict rendu** (client uniquement, cinq preuves) → ensuite R02.A2 |
| Prochain point prévu | **R02.A2** (perte de focus, aucun lot à ce jour), puis **R08.4**, puis **R15.7** |
| Blocage | **R00.4 ⛔** : le push n'existe pas et demande un build de développement |

## 2. Ce qui vient de se passer (09/12, soirée)

Quatre décisions fusionnées : **D248** (une 500 que seuls les membres connectés voyaient),
**D249** (= **R17.1** et **R17.2**), **D250** et **D250 bis** (= **R16.2** pour les champs de
ville et de lieu). Deux recoutures de `dev` (fusions en squash), résolues par mesure puis par
vérification de structure.

## 3. Pièges de cette session, à ne pas repayer

- **Un `&&` derrière un tube ne garde rien** : `git checkout X | tail -2 && git merge …` a
  lancé une fusion sur la mauvaise branche, le code de retour étant celui de `tail`.
- **Une union de documents cumulatifs peut TÉLESCOPER deux sections** sans perdre une ligne :
  vérifier la **structure**, pas seulement le compte (leçon A225).
- **Un grep qui ne dépouille pas les commentaires mesure des phrases** : trois composants
  semblaient appeler `expo-haptics` en direct — ils citaient son nom dans un commentaire
  expliquant qu'ils ne l'appellent plus. *On vise un usage, jamais une orthographe.*
- **Un volume Docker nommé survit à l'arrêt des conteneurs** : les topics Redpanda
  pré-existaient, `docker compose up -d` a suffi à relancer le drainage, et six e-mails sont
  partis par Gmail avant la bascule vers Mailpit (adresses `@seed.yamba.dev`, inexistantes).

## 4. R00.2 — verdict rendu le 09/12/2026

**Le défaut était entièrement côté client.** Le serveur n'a jamais servi les données d'un
autre utilisateur : l'identité vient toujours du jeton, aucun cache Next.js ne porte de
donnée de membre, aucun cache serveur non plus, et un `ETag` ne peut pas rendre le corps de
A à B. Cinq preuves, chacune reproductible, dans le backlog.

**Gravité** : aucune fuite par l'API, rien n'a quitté l'appareil — mais **élevée sur un
appareil partagé**, où B voyait l'historique de recherche, les brouillons et les favoris de A.

**Ce qui reste de R00** : **R00.5 première moitié** (cloisonnement par `userId`, écarté au
profit d'un effacement total — décision à valider) et **R00.4 ⛔** (le push n'existe pas).
R00.1, R00.3 et R00.6 sont faits et gardés par 51 fiches.
