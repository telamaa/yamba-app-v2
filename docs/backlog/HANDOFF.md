# HANDOFF — l'état courant en une page

> **À lire en PREMIER, à chaque session**, avant `docs/backlog/YAMBA-BACKLOG-RETOURS.md`
> et avant toute autre action. Règle écrite en tête de `CLAUDE.md`.
>
> Ce fichier dit **où on en est**, pas ce qui a été fait — l'historique vit dans
> `context/YAMBA-SUIVI-PROJET.md` et le détail des demandes dans le backlog.

**Dernière mise à jour : 09/12/2026, 21h40** — par la session qui a créé ce fichier.

---

## 1. Où on en est

| | |
|---|---|
| `dev` | **b639aa04** — D250 + D250 bis fusionnés (#591) |
| PR ouvertes | **une** : celle qui porte ce fichier (`chore/suivi-des-retours`) |
| Point en cours | **aucun point R** — mise en place du suivi, puis audit R00→R17 |
| Prochain point prévu | **R00** (P0 sécurité de session), après validation du rapport d'audit |
| Blocage | **l'audit R00→R17 n'est pas encore fait** : les statuts du backlog ne sont pas renseignés |

## 2. Ce qui vient de se passer (09/12, soirée)

Quatre décisions fusionnées sur `dev`, dans cet ordre : **D248** (une 500 que seuls les
membres connectés voyaient), **D249** (l'icône d'onglet actif noire sur noir — c'est
**R17.1**), **D250** (la saisie manuelle d'adresse sur les deux fronts — c'est **R16.2**
partiellement), **D250 bis** (la porte de saisie manuelle était illisible au repos,
trouvée en recette sur iPhone).

Deux recoutures de `dev` ont été nécessaires (fusions en squash), résolues par mesure puis
par vérification de structure. Détail dans `context/YAMBA-SUIVI-PROJET.md`.

**Nouveau cahier de recette** : `docs/recette/RECETTE-06-ADRESSES-A-LA-MAIN.md`,
43 scénarios, dont **7 joués** et 36 non joués.

## 3. Ce que l'utilisateur doit faire lui-même

> Liste **provisoire** : elle sera complétée et justifiée par l'audit R00→R17.

| quoi | pourquoi | point |
|---|---|---|
| **Cocher `Tests unitaires (api-gateway)`** dans la protection de branche | le job est joué depuis A227 mais **pas requis** — `ci.yml` déplie 22 jobs pour 21 requis. *Un job ajouté à `ci.yml` ne devient jamais requis tout seul* | — |
| **Fusionner les PR** | le classifieur de l'outil refuse `gh pr merge` sous toutes ses formes | — |
| Google Cloud, Stripe, DNS, EAS, Apple Developer | à préciser par l'audit | R08, R06.5, R04.7, R11.3 |

## 4. État des points R — **non renseigné**

L'audit par preuves (code iOS / Android / web, backend, historique git, PR, CI, tests)
n'a pas encore été conduit. **Aucun statut de ce backlog ne doit être considéré comme
fiable avant cet audit.**

Deux points sont néanmoins certains, parce que leurs décisions sont fusionnées et datées :

| point | état | preuve |
|---|---|---|
| **R17.1** | fusionné — reste à vérifier la couverture des trois plateformes | D249, PR #590, `dev` |
| **R16.2** (partiel) | fusionné pour les champs de **ville / lieu** des deux fronts | D250 + D250 bis, PR #591 |

## 5. Pièges de cette session, à ne pas repayer

- **Un `&&` derrière un tube ne garde rien** : `git checkout X | tail -2 && git merge …` a
  lancé une fusion sur la mauvaise branche, parce que le code de retour était celui de
  `tail`. Abandonnée sans dégât.
- **Une union de documents cumulatifs peut TÉLESCOPER deux sections** sans perdre une
  ligne : vérifier la **structure**, pas seulement le compte de lignes (leçon A225).
- **Un volume Docker nommé survit à l'arrêt des conteneurs** : les topics Redpanda
  pré-existaient, `docker compose up -d` a suffi à relancer le drainage de l'outbox, et six
  e-mails sont partis par Gmail avant la bascule vers Mailpit (adresses `@seed.yamba.dev`,
  inexistantes — aucune personne réelle destinataire).
