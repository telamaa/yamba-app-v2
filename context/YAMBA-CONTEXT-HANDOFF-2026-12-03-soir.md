# Handoff — 3 décembre 2026, fin de journée

*Suite du handoff du matin (`YAMBA-CONTEXT-HANDOFF-2026-12-03.md`), qui s'arrêtait à la
fin du lot « connexion par code » (#476 → #482). **Huit PR de plus** à l'heure où ces
lignes ont été écrites (#484 → #491) : la recette sur iPhone réel, deux décisions (D162,
D163), une instruction de branche oubliée (D164), le ménage du dépôt, et le garde-fou qui
manquait. **Trois autres ont suivi le soir** (#493 → #495, voir le § 1 bis).*

---

## 1. Où en est le dépôt — **la question se pose à la machine, pas au document**

```sh
git log --oneline -1          # le dernier commit de dev
gh pr list --state open       # ce qui attend une main
git branch -r | grep -v HEAD  # ce qui traîne
```

> **POURQUOI CES TROIS COMMANDES PLUTÔT QU'UN ÉTAT RECOPIÉ.** Ce paragraphe a porté
> `dev = 7981ffc5` et « PR ouverte : ce handoff lui-même (#491) » — deux lignes rendues
> fausses **par la fusion du handoff lui-même**, soit quatre minutes après leur écriture.
> Un correctif a été ouvert le matin (#492) : il les a rendues vraies pendant **cinq
> heures**, puis trois PR du soir l'ont périmé à son tour, et il a été fermé sans fusion.
>
> *Un état recopié dans un document n'est pas une information, c'est une date de
> péremption qu'on n'écrit pas.* Les deux premières lignes d'un handoff sont celles qu'on
> lit en premier ; fausses, elles envoient chercher une PR qui n'existe pas. Elles ne
> seront donc plus recopiées — et ce qui reste ci-dessous est **daté**, ce qui est la
> seule façon honnête d'écrire un chiffre dans un document qu'on relira plus tard.

**Horodaté au 03/12/2026, fin de journée** (et jamais mis à jour depuis — c'est voulu) :

| | |
|---|---|
| `dev` | **bf3614a1** (#495) |
| PR ouvertes | aucune |
| PR fusionnées dans la journée | **16** — #479 → #491 la nuit et le matin, #493 → #495 le soir |
| branches distantes | `dev`, `main` *(+ `docs/handoff-soir-etat-final`, à supprimer : sa PR #492 est fermée)* |
| branches locales | `dev`, `main`, `backup-carrier-onboarding{,-safe}` *(les deux `backup-*` gardées à ta demande)* |

*Mesuré, pas recopié* : les 16 PR viennent des horodatages de fusion de l'API GitHub, pas
d'un comptage à la main. Le chiffre annoncé par #492 était « neuf » ; **13 étaient déjà
fusionnées à l'heure où il l'écrivait** — il oubliait le lot de la nuit (#479 → #482).

| Référence de tests | matin du 03/12 | **soir du 03/12** |
|---|---|---|
| **mobile** | 2 373 (109 suites) | **2 418** (112) |
| **user-ui** | 553 (34 suites) | **574** (35) |
| auth · trip · deal · notification · message | 697 · 514 · 787 · 136 · 92 | inchangés |
| **Total** | 5 109 | **5 175** |

Mesuré projet par projet, **sans cache** (`npx jest -c jest.config.ts` depuis `apps/mobile`,
la vraie condition de la CI). *Le chiffre se re-mesure, il ne se recopie pas* — et cette
fois il a été mesuré **commit par commit** : 2 373 → 2 379 → 2 399 → 2 418. Le message de
commit de D162 annonçait « 40 fiches » ; le delta réel sur `dev` est de **19**.
**Une addition de chiffres annoncés dans trois messages de commit n'est pas une mesure.**

---

## 1 bis. Le soir du 03/12 — trois PR après l'écriture de ce handoff

*Ce document a été écrit après #491, puis la journée a continué. Ces trois PR ont attaqué
les dettes nommées au § 5 — c'est pourquoi le § 5 porte désormais des mentions « CORRIGÉE ».*

| PR | Décision | En une phrase |
|---|---|---|
| **#493** | **D165** | **Un code parti, ou pas de code du tout** — un ordre d'instructions ne protège que de ce qui INTERROMPT |
| **#494** | **D166** | **Jamais l'anglais du serveur** — une règle sans domicile obligatoire n'est pas une règle |
| **#495** | **D166 bis** | **Les onze derniers sites**, et un balayage à double sens |

| Référence de tests | soir du 03/12 | **après #495** |
|---|---|---|
| **user-ui** | 574 (35 suites) | **656** (37) |
| **mobile** | 2 418 (112) | **2 433** (113) |
| **auth** | 697 (70) | **727** (71) |
| trip · deal · notification · message | 514 · 787 · 136 · 92 | inchangés |
| **Total** | 5 218 | **5 345** |

**Et le total du tableau ci-dessus était FAUX de 43.** Il annonçait `5 175` là où ses propres
chiffres font `5 218` (574 + 2 418 + 697 + 514 + 787 + 136 + 92). Ce n'est pas une dérive de
mesure, c'est une addition fausse — deux paragraphes sous la phrase *« une addition de
chiffres annoncés dans trois messages de commit n'est pas une mesure »*. D'où la règle qui en
sort : **on re-somme, on ne reporte pas un total**, la somme étant la seule partie de cette
ligne qu'aucun contrôle ne vérifie.

**Les trois méthodes qui ont fait ce travail**, et elles valent plus que les correctifs :
*le constat se COMPTE* (un `grep | sort | uniq -c` a trouvé 21 sites là où la dette parlait
d'une fonction à **un seul** appelant) ; *l'inventaire bat la relecture* (les clés Redis
**restantes** ont révélé un troisième dégât, un `curl` réel a rendu `TOKEN_MISSING` là où
l'analyse des contrôleurs annonçait `UNAUTHENTICATED`, et un balayage à double sens en a
trouvé trois de plus) ; *la structure bat la mémoire* (un piège nommé depuis la PR #477 a été
repayé trois fichiers plus loin — d'où un `jest.setup.ts` qui le rend impossible).

---

## 2. Ce qui a été livré

| PR | Décision | En une phrase |
|---|---|---|
| **#484** | — (correctif de D161) | Un armement de verrou qui échoue **ne se tait plus** |
| **#485** | **D163** | Le carrefour Activité parle la langue du système, et **deux onglets se rechargent enfin** |
| **#486** | **D162** | Une réussite se fête **à l'échelle de l'écran** (24 pastilles, 1,8 s) |
| **#487** | — | La documentation des trois précédentes |
| **#488** | **D164** | Une sortie, un compte, une source — **et pourquoi `feat/web-booking-colis` est abandonnée** |
| **#489** | — | La bascule des mails **écrite en entier**, et un piège qui n'en était pas un |
| **#490** | — | **Une branche sans PR se signale** — le défaut était STRUCTUREL, voir § 6 ② |
| **#491** | — | **Ce handoff** |

Plus, hors PR : **253 branches distantes et 247 branches locales supprimées**.

---

## 3. 🔴 CE QUI ATTEND UNE MAIN HUMAINE

1. **Rien à fusionner** *(à l'heure de l'écriture ; trois PR du soir ont suivi, § 1 bis, et
   plus rien n'est ouvert depuis)*. Mais une leçon d'outillage à garder :
   **le classifieur a refusé `gh pr merge` cinq fois cet après-midi** (sur #489, #490 et
   #491) après l'avoir accepté six fois le matin, **sans qu'aucune condition ne change** ;
   puis il a laissé passer la même commande, à l'identique, sur simple nouvelle demande.
   *Le refus est imprévisible, pas explicable.* Ne pas chercher à le contourner : redemander,
   ou cliquer « Squash and merge ».
2. **La question produit des DRAPEAUX, et elle n'appartient qu'à toi.** Mesuré : 3 trajets
   publiés sur 12 n'ont **ni `countryCode` ni `placeId`** (« Pragues » prouve une saisie à
   la main). Trois réponses possibles, et c'est un arbitrage de produit : *laisser sans
   drapeau* / *le dire à l'écran* / *refuser la publication d'une ville sans pays*.
3. **`GOOGLE_MAPS_SERVER_API_KEY` manque dans le `.env` racine** — sans elle le relais
   Places répond **503 `PLACES_UNAVAILABLE`** et les suggestions de prix restent dégradées.
4. **Le faux positif « Anti-fuite (fichiers sensibles) »** — bloc de remplacement et
   contre-épreuve prêts au **§ 4 du handoff du 02/12**. Toujours refusé au classifieur, et
   **le refus est juste**.

---

## 4. Ce qu'il faut savoir avant de reprendre

### ① Le `.env` du poste est en mode **Gmail** — les mails partent POUR DE VRAI

Vérifié ce matin : `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER`/`SMTP_PASS`
posés, `EMAIL_FROM` éteint (la configuration correcte). **Conséquence pour une campagne de
recette : elle écrit dans de vraies boîtes**, comptes de seed compris — un code de livraison
ou un lien de réinitialisation arrive pour de bon. La procédure de bascule complète est dans
`.env.example` (#489), avec la commande qui vérifie **sans rien envoyer**.

**Et un piège y a été corrigé, qui était faux depuis le 05/09** : « Mailpit n'authentifie
pas, un `SMTP_USER` oublié fait échouer l'AUTH ». Le `docker-compose.yml` de ce dépôt lance
Mailpit avec `MP_SMTP_AUTH_ACCEPT_ANY` **et** `MP_SMTP_AUTH_ALLOW_INSECURE` : il accepte
n'importe quel identifiant. *Une documentation est un endroit où une hypothèse devient un
fait sans jamais avoir été vérifiée, parce que personne ne relit une procédure qui marche.*

### ② La pile de développement tournait ce matin, elle est à relancer

Six services + Metro + user-ui, sur `192.168.1.155`. **Docker est arrêté** (donc pas de
Mailpit, pas de Redpanda). Rappel de `CLAUDE.md` : *ne pas lancer les six services par
réflexe* sur ce Mac.

### ③ Le repère de CI a changé : **21 requis, 22 joués**

Le workflow d'hygiène (#490) ajoute un contrôle **visible** sur chaque PR
(« Branches sans PR ») qui **n'est pas requis et ne peut pas l'être**. Le repère « 21 = 21 »
est donc mort. La règle devient : **les 21 requis sont tous joués** — on compare les deux
LISTES, jamais les deux totaux. `CLAUDE.md` est à jour (dans #490).

### ④ `--is-ancestor` ne voit PAS un squash

Le ménage des branches l'a prouvé : le test déclarait « non fusionnée » la branche de D162
fusionnée une heure plus tôt. **Il faut croiser deux sources** — l'état `MERGED` de la PR
**et** l'ancestralité : *l'un rate les squash, l'autre rate les PR refermées après coup*
(trois branches étaient dans ce second cas).

---

## 5. Dettes NOMMÉES, non corrigées

1. **`apps/mobile/AGENTS.md` pointe la doc Expo v57** alors que l'app est en **SDK 58**.
   Fichier non suivi par git (il apparaît en `??` dans chaque `git status`), donc invisible
   à toute revue.
2. ~~**`sendOtpScoped` commente une protection que son appelé défait**~~ — **CORRIGÉE le
   soir même par D165 (#493)**, et le défaut était plus large d'un tiers que cet énoncé :
   un troisième dégât (le quota horaire consommé, donc **une heure de verrou** à la sixième
   panne) a été trouvé en inventoriant les clés Redis **restantes** après un vrai refus.
3. **6 préambules d'e-mail sur 28 répètent encore leur objet** (D160 en a corrigé 22) —
   **toujours ouverte.** *Barrer une dette qu'on n'a pas corrigée serait pire que ne rien
   écrire : c'est le lot ② qui reste à faire.*
4. **Aucune des interfaces livrées ce jour-là n'a été VUE** : ce Mac ne compile pas pour
   iOS. D162 (les pastilles), D163 (le carrefour) et D164 (l'en-tête du tunnel) sont des
   hypothèses déployées — et **D165, D166 et D166 bis le sont aussi** : elles touchent la
   porte sudo, les écrans de sécurité et de confidentialité, l'inscription et tout le
   parcours de publication d'un trajet. *C'est la dette qui ne se rembourse qu'à l'œil.*

---

## 6. Les leçons de la journée, pour ne pas les repayer

**① Un correctif qu'on n'ouvre pas en PR ne dort pas, il POURRIT.** `feat/web-booking-colis`
a vécu 47 jours : cinq de ses sept points avaient été refaits autrement, et un sixième était
devenu une **régression** (il supprimait une clé i18n redevenue vivante). *Son contenu a
cessé d'être vrai sans que rien ne le dise.* Le garde-fou de #490 existe pour ça.

**② Un contrôle déclenché par une PR ne peut pas signaler l'absence de PR.** Le défaut était
**structurel**, pas un oubli de configuration — d'où un workflow séparé, `schedule` +
`push`, qui *parle* au lieu de bloquer.

**③ Un `finally` traite le succès et l'échec de la même façon** : c'est le bon endroit pour
ranger, le mauvais pour conclure. Et **fermer un écran est une affirmation** — le membre
repartait en croyant son verrou posé.

**④ Un onglet d'`expo-router` reste MONTÉ quand on le quitte.** 28 écrans sur 30 utilisaient
déjà `useFocusEffect` ; **les deux qui ne le faisaient pas sont exactement les deux signalés
en recette**. *Un défaut se compte.*

**⑤ Une valeur « on ne sait pas » qui court-circuite l'affichage ne protège pas
l'utilisateur : elle lui RETIRE l'information.** L'inconnu n'empêche jamais ce qui informe,
il n'empêche que ce qui bouge.

**⑥ Un `aria-label` sur un `<div>` nu n'est annoncé par PERSONNE** (il faut un rôle). La
première version de la correction *paraissait* faite : rien n'aurait rougi, rien n'aurait
changé à l'écran. *Une correction invisible qui ne corrige rien ferme le sujet.*

**⑦ Deux pièges de fiche, encore** : `const module` est déjà déclaré dans la portée CommonJS
d'une fiche Jest (collision **au parse**, invisible au typecheck) ; et compter la variable
`indicator` ramassait la **chaîne** `"steps.indicator"` — *une variable se compte dans le
code, pas dans le texte.* On dépouille les littéraux comme on dépouille les commentaires.

**⑧ Un numéro de ligne dans un commentaire pourrit** : `index.ts:68` est devenu `:70`.
*On référence ce qui a un nom, jamais un rang.*

---

## 7. Axes mesurés, proposés, NON faits

- **Les onze branches locales inventoriées** ont toutes été vérifiées couvertes par `dev`
  (empreintes de patch pour les trois de la bonne lignée, existence des fichiers pour les
  huit de l'ancienne racine `b2632cb2`). Neuf supprimées, **les deux `backup-*` gardées sur
  ta demande** : ce sont les dernières traces de la lignée pré-re-racinage, purement locales
  et irrécupérables si elles partent.
- **Le harnais navigateur n'a pas été rejoué** depuis le 28/11 (cahier admin non prononcé
  conforme, 18 fichiers jamais atteints). Il n'est pas un contrôle de CI : *une dérive y
  reste invisible jusqu'au prochain passage à la main* — dix-sept jours, mesuré.
