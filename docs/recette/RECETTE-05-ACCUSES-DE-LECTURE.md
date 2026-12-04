# CAHIER DE RECETTE — PARTIE 5 : LES ACCUSÉS DE LECTURE

> **Document de recette fonctionnelle.** Il se déroule sans connaissance préalable du projet. Chaque scénario dit quoi faire, ce qui doit apparaître, et comment le vérifier. Un testeur qui suit ce cahier doit pouvoir écrire « conforme » ou « non conforme » **sans interpréter**.
>
> **Périmètre : les trois surfaces** — `message-service` (le serveur), `apps/mobile` (iOS et Android), `apps/user-ui` (le site). Décisions D181, D188, D189.
>
> Version du document : 1.0 — code de référence `dev`, état au **04/12/2026**.
>
> **Ce cahier EXIGE deux comptes et deux appareils.** C'est sa particularité : un accusé de lecture est, par définition, une information qu'un membre produit et qu'un **autre** lit. Un seul compte ne peut pas le jouer, et un seul appareil ne peut pas le jouer honnêtement — sur le même navigateur, deux onglets partagent la session.
>
> **Ce fichier `.md` fait foi.**

---

## 1. Objet et périmètre

### 1.1 Ce que le produit promet, en trois phrases

Quand un membre écrit dans un fil de discussion, il voit sur **sa** bulle où en est son message : **envoyé**, **distribué** (l'application de l'autre partie a vu qu'il existe), **lu**. Le détail — l'heure de la remise, l'heure de la lecture — s'obtient d'un seul geste : un appui long sur le téléphone, un survol sur le site.

L'information est **réciproque et symétrique** : les deux membres d'un deal voient la même chose, aux mêmes mots, sur les deux plateformes.

Elle **cesse** quand le fil n'a plus d'objet — deal terminé depuis plus de quatorze jours, ou litige en cours.

### 1.2 Ce que ce cahier couvre

| Chapitre | Domaine | Code |
|---|---|---|
| 5.1 | Les trois états, de bout en bout | `ACC-ETA` |
| 5.2 | Le détail : remise et lecture à l'heure | `ACC-DET` |
| 5.3 | Ce qui N'affiche PAS d'accusé | `ACC-ABS` |
| 5.4 | Symétrie entre les deux plateformes | `ACC-SYM` |
| 5.5 | Accessibilité : le mot, pas la couleur | `ACC-A11Y` |
| 5.6 | Confidentialité : quand l'accusé se tait | `ACC-CNF` |
| 5.7 | Réseau dégradé et reprise | `ACC-RES` |
| 5.8 | Changement de compte sur un même appareil | `ACC-CPT` |
| 5.9 | Langue | `ACC-LNG` |
| 5.10 | Ce que le produit ne promet PAS | `ACC-NON` |

### 1.3 Ce que ce cahier NE couvre pas

- la messagerie elle-même (écrire, signaler, rendez-vous, numéro de téléphone) : voir `RECETTE-01-WEB.md` § 5.15 ;
- les relances par e-mail des messages non lus : § 5.26 du même cahier ;
- l'affichage de l'heure relative d'un message (« il y a 3 min ») : décision D173, déjà recettée.

---

## 2. Prérequis

### 2.1 La pile

```sh
docker compose up -d && ./scripts/redpanda-bootstrap.sh
npx tsx --env-file=.env packages/libs/prisma/scripts/seed-deals.ts
npm run dev                          # les six services
npx nx dev user-ui                   # le site, port 3000
npx nx nx start @yamba-app/mobile    # l'app Expo — voir 2.3
bash scripts/smoke-services.sh
```

> **Le `message-service` doit avoir été redémarré après le 04/12.** `nx serve` ne reconstruit pas sur un changement de `packages/`, et le contrat des accusés a bougé ce jour-là. Un service plus ancien sert l'ancien DTO : **tous les scénarios du chapitre 5.1 échoueraient sans que le code soit en cause.** Vérification : `curl -s localhost:6005/health` puis, connecté, l'appel de liste doit porter `counterpartLastReadAt`.

### 2.2 Les deux comptes

| | rôle dans le cahier | ce qu'il doit avoir |
|---|---|---|
| **A** | l'Expéditeur | un deal **accepté** avec B, donc un fil ouvert |
| **B** | le Voyageur | le même deal |

Le seed `seed-deals.ts` crée ce couple. **N'inscris jamais ces adresses dans le code, les commits ou les journaux.**

### 2.3 Les deux appareils

| | appareil | pourquoi |
|---|---|---|
| **A** | un téléphone physique, via Expo Go | `exp://<IP-LAN>:8081` — `localhost` ne charge rien depuis un appareil |
| **B** | un navigateur, sur `http://localhost:3000` | — |

**Les chapitres 5.4 et 5.8 demandent d'inverser les rôles.** Prévoyez de pouvoir connecter A sur le navigateur et B sur le téléphone.

> **Pourquoi pas deux onglets.** Sur un même navigateur, deux onglets partagent les cookies de session : le second écraserait le premier. Un accusé de lecture ne se recette pas en solo.

### 2.4 Conventions

- **Gravité** : `bloquant` (le produit ne tient pas sa promesse), `majeur` (promesse tenue, information fausse ou absente), `mineur` (gêne).
- `[FCH]` signale un scénario **couvert par une fiche automatisée** : s'il échoue, c'est que la fiche a été contournée — le consigner en **bloquant**.
- ⏭ signale un scénario **non jouable** dans cette installation, avec son motif.
- **Verdict** : ⬜ non joué · ✅ conforme · ❌ non conforme · ⏭ non jouable.

### 2.5 Trois choses à savoir avant de commencer

**① « Distribué » ne veut pas dire « reçu par l'appareil ».** Il n'existe aucune notification push dans ce produit. « Distribué » signifie **l'application de l'autre partie était ouverte et a vu que le message existe**. Tant qu'elle est fermée, il n'y a **pas** de « distribué » — et c'est juste, pas un défaut. (Écart assumé, D181.)

**② Rien n'est instantané, et ce n'est pas un défaut non plus.** Le fil ouvert se rafraîchit toutes les **3 secondes**, la liste toutes les **20 secondes**. Un état peut donc prendre jusqu'à vingt secondes à apparaître. **Compte vingt-cinq secondes avant de consigner une anomalie.**

**③ Les deux applications ne sondent PAS en arrière-plan.** Téléphone verrouillé ou onglet masqué : rien ne bouge, par décision (économie de batterie, D117 7A). Repasse au premier plan avant de juger.

---

## 3. Scénarios

### 5.1 Les trois états, de bout en bout — `ACC-ETA`

#### ACC-ETA-1 — Envoyé · gravité **bloquant** · `[FCH]`

**Préconditions** — A connecté sur le téléphone, B **déconnecté** (ou son application fermée). Le fil du deal ouvert chez A.
**Étapes**
1. A écrit « Test accusé 1 » et l'envoie.
2. A regarde sa propre bulle.

**Résultat attendu**
- La bulle apparaît **après** l'acceptation du serveur (le texte quitte la saisie à ce moment-là, pas avant).
- À côté de l'heure : **une seule coche**.
- **Aucune** seconde coche, aucune couleur.

**Verdict** ⬜   **Note** :

---

#### ACC-ETA-2 — Distribué · gravité **bloquant** · `[FCH]`

**Préconditions** — ACC-ETA-1 conforme. B n'a **pas** encore ouvert le fil.
**Étapes**
1. B ouvre l'application / le site et va sur **« Messages »** — **sans ouvrir le fil**.
2. Attendre jusqu'à vingt-cinq secondes.
3. A regarde sa bulle.

**Résultat attendu**
- **Deux coches**, sans couleur particulière.
- Le compteur de non-lus de B montre bien le message : **B ne l'a pas lu**, il l'a seulement reçu.

**Verdict** ⬜   **Note** :

> **Si rien ne change** : vérifie que B est bien sur l'écran des messages. Sur le site, la remise se signale depuis **la section Messages** et non depuis la pastille de l'en-tête — décision assumée (D189).

---

#### ACC-ETA-3 — Lu · gravité **bloquant** · `[FCH]`

**Préconditions** — ACC-ETA-2 conforme.
**Étapes**
1. B ouvre le fil.
2. Attendre jusqu'à cinq secondes.
3. A regarde sa bulle.

**Résultat attendu**
- **Deux coches colorées en teal** (le vert-bleu de la charte).
- Le compteur de non-lus de B est retombé à zéro.

**Verdict** ⬜   **Note** :

---

#### ACC-ETA-4 — L'indicateur ne RECULE jamais · gravité **majeur** · `[FCH]`

**Préconditions** — ACC-ETA-3 conforme.
**Étapes**
1. B ferme le fil et revient à la liste.
2. A observe sa bulle pendant une minute.

**Résultat attendu** — Elle reste à **deux coches teal**. Elle ne redevient ni « deux coches », ni « une coche ».
**Verdict** ⬜   **Note** :

---

#### ACC-ETA-5 — Un message plus ancien suit le plus récent · gravité **majeur**

**Préconditions** — A a envoyé trois messages, B n'a rien lu.
**Étapes**
1. B ouvre le fil.
2. A regarde ses **trois** bulles.

**Résultat attendu** — **Les trois** passent à « lu ». Marquer un message lu marque tous les précédents.
**Verdict** ⬜   **Note** :

---

#### ACC-ETA-6 — Un nouveau message repart à « envoyé » · gravité **majeur**

**Étapes**
1. Après ACC-ETA-5, A envoie un quatrième message. B ne touche à rien.
2. A regarde ses bulles.

**Résultat attendu** — Les trois premières restent « lu », **la quatrième est à une coche**. L'état est par message, pas par conversation.
**Verdict** ⬜   **Note** :

---

### 5.2 Le détail : remise et lecture à l'heure — `ACC-DET`

#### ACC-DET-1 — Le détail sur le téléphone · gravité **majeur** · `[FCH]`

**Préconditions** — Une bulle de A à l'état « lu ».
**Étapes**
1. A **appuie longuement** sur sa bulle.

**Résultat attendu** — Une alerte du système affiche **trois lignes** :
```
<date> à <heure du message>
Distribué à <heure>
Lu à <heure>
```
- Les heures sont **croissantes** : message ≤ distribué ≤ lu.
- **Un seul geste** : il n'existe pas de second appui pour obtenir l'une des trois lignes.

**Verdict** ⬜   **Note** :

---

#### ACC-DET-2 — Le détail sur le site · gravité **majeur** · `[FCH]`

**Préconditions** — Une bulle à l'état « lu », côté site.
**Étapes**
1. **Survoler** l'heure de la bulle à la souris.

**Résultat attendu** — L'infobulle du navigateur affiche **les mêmes trois lignes**, aux mêmes heures.
**Verdict** ⬜   **Note** :

---

#### ACC-DET-3 — Le détail d'une bulle « distribué » · gravité **mineur**

**Étapes** — Appui long (ou survol) sur une bulle à **deux coches non colorées**.
**Résultat attendu** — **Deux lignes seulement** : l'heure du message et « Distribué à … ». Pas de ligne « Lu ».
**Verdict** ⬜   **Note** :

---

#### ACC-DET-4 — Le détail d'une bulle « envoyé » · gravité **mineur**

**Étapes** — Appui long (ou survol) sur une bulle à **une coche**.
**Résultat attendu** — **Une seule ligne** : l'heure du message. L'information qui n'existe pas n'est pas affichée à vide.
**Verdict** ⬜   **Note** :

---

### 5.3 Ce qui N'affiche PAS d'accusé — `ACC-ABS`

#### ACC-ABS-1 — Aucun accusé sur la bulle de l'autre · gravité **majeur** · `[FCH]`

**Étapes**
1. B répond « Reçu ».
2. B regarde la bulle **de A** dans son propre fil.

**Résultat attendu** — **Aucun indicateur** sur une bulle reçue. Un accusé y dirait « j'ai lu », ce que B sait déjà.
**Verdict** ⬜   **Note** :

---

#### ACC-ABS-2 — Aucun accusé sur un message système · gravité **mineur**

**Préconditions** — Le fil porte un message système (« Colis pris en charge », par exemple).
**Étapes** — A regarde la ligne centrée du système.
**Résultat attendu** — Aucun indicateur : un message système n'est de personne.
**Verdict** ⬜   **Note** :

---

#### ACC-ABS-3 — Pas de bulle « en cours d'envoi » · gravité **mineur** · `[FCH]`

**Étapes**
1. A écrit un message et l'envoie.
2. Pendant l'envoi, A regarde le fil.

**Résultat attendu**
- **Aucune bulle grisée n'apparaît** avant l'acceptation : le texte reste dans la saisie.
- L'attente est portée par le **bouton d'envoi** (trois points, ou un état occupé).

> Ce n'est pas un manque : les deux états locaux — envoi en cours et échec — s'affichent là où ils appartiennent. C'est pourquoi la bulle n'en porte que trois (D188).

**Verdict** ⬜   **Note** :

---

#### ACC-ABS-4 — Un échec reste dans la saisie · gravité **majeur**

**Étapes**
1. A passe le téléphone en **mode avion**.
2. A écrit « Test hors ligne » et envoie.

**Résultat attendu**
- Le texte **reste dans le champ** : rien à retaper.
- Un message de refus s'affiche **sous la saisie**.
- **Aucune bulle d'échec** dans le fil.

**Verdict** ⬜   **Note** :

---

### 5.4 Symétrie entre les deux plateformes — `ACC-SYM`

#### ACC-SYM-1 — Téléphone → site · gravité **bloquant** · `[FCH]`

**Préconditions** — A sur le **téléphone**, B sur le **site**.
**Étapes** — Rejouer ACC-ETA-1 → ACC-ETA-3.
**Résultat attendu** — Les trois états apparaissent chez A, dans le même ordre, avec les mêmes icônes et la même couleur pour « lu ».
**Verdict** ⬜   **Note** :

---

#### ACC-SYM-2 — Site → téléphone · gravité **bloquant** · `[FCH]`

**Préconditions** — **Inverser** : A sur le site, B sur le téléphone.
**Étapes** — Rejouer ACC-ETA-1 → ACC-ETA-3.
**Résultat attendu** — Identique. Aucun écart entre les deux sens.
**Verdict** ⬜   **Note** :

---

#### ACC-SYM-3 — Les mêmes mots · gravité **mineur** · `[FCH]`

**Étapes** — Comparer les libellés d'état lus par un lecteur d'écran (voir 5.5) sur les deux plateformes.
**Résultat attendu** — **Les mêmes mots** : « Envoyé », « Distribué », « Lu ». Les textes sont traduits séparément mais doivent concorder.
**Verdict** ⬜   **Note** :

---

#### ACC-SYM-4 — Un même membre sur les deux surfaces · gravité **majeur**

**Préconditions** — A connecté **à la fois** sur le téléphone et sur le site (deux appareils, même compte).
**Étapes**
1. B lit le fil.
2. A regarde sa bulle **sur les deux surfaces**.

**Résultat attendu** — Le même état des deux côtés, à la fenêtre de sondage près (vingt-cinq secondes).
**Verdict** ⬜   **Note** :

---

### 5.5 Accessibilité : le mot, pas la couleur — `ACC-A11Y`

#### ACC-A11Y-1 — Le lecteur d'écran annonce l'ÉTAT · gravité **majeur** · `[FCH]`

**Préconditions** — VoiceOver (iOS) ou TalkBack (Android) actif.
**Étapes** — A balaie jusqu'à sa bulle « lu ».

**Résultat attendu** — L'annonce porte **le texte du message, l'heure, ET le mot de l'état** (« Lu »). Un membre qui ne distingue pas deux teintes reçoit la même information.
**Verdict** ⬜   **Note** :

---

#### ACC-A11Y-2 — Sur le site · gravité **majeur** · `[FCH]`

**Étapes** — Avec un lecteur d'écran, atteindre l'indicateur d'une bulle « lu » sur le site.
**Résultat attendu** — Il est annoncé **« Lu »**. L'icône n'est pas annoncée comme une image décorative sans nom.
**Verdict** ⬜   **Note** :

---

#### ACC-A11Y-3 — L'indicateur ne remplace pas l'heure · gravité **mineur**

**Étapes** — Regarder une bulle « lu » sur les deux plateformes.
**Résultat attendu** — L'heure **et** l'indicateur sont visibles, côte à côte. L'indicateur ne prend pas la place de l'heure.
**Verdict** ⬜   **Note** :

---

#### ACC-A11Y-4 — Lisibilité sur l'aplat de la bulle · gravité **mineur**

**Étapes** — Regarder les trois états sur la bulle (fond mangue), en apparence claire **et** sombre.
**Résultat attendu** — Les trois sont distinguables. Le teal de « lu » se lit sur le mangue.

> **Écart connu, vérifié le 04/12/2026.** Le brief demandait « la couleur d'accent Yamba » pour « Lu ». La bulle **est** déjà mangue : mangue sur mangue serait invisible. Le teal — seconde couleur de la charte — a été retenu. **Ne pas consigner en anomalie** : c'est une décision tranchée (D188 3B).

**Verdict** ⬜   **Note** :

---

### 5.6 Confidentialité : quand l'accusé se tait — `ACC-CNF`

#### ACC-CNF-1 — Un deal en litige · gravité **majeur** · `[FCH]`

**Préconditions** — Ouvrir un litige sur le deal (voir `RECETTE-01-WEB.md` § 5.21).
**Étapes** — A regarde ses bulles.

**Résultat attendu**
- **Plus aucun indicateur** sur aucune bulle.
- Le fil reste **lisible**, et le compteur de non-lus de chacun **continue de fonctionner**.

> Pendant un litige, chaque partie s'adresse à la médiation et non à l'autre (D55) : un accusé n'y coordonne plus rien, il dirait seulement quand l'autre était sur son téléphone.

**Verdict** ⬜   **Note** :

---

#### ACC-CNF-2 — Un deal terminé depuis plus de quatorze jours · gravité **majeur** · `[FCH]`

**Préconditions** — Un deal dont la fenêtre d'écriture est fermée.
**Étapes** — A ouvre le fil et regarde ses bulles.
**Résultat attendu** — **Aucun indicateur**. Le fil est en lecture seule, et l'accusé n'a plus d'objet.
**Verdict** ⬜   **Note** :

---

#### ACC-CNF-3 — La lecture d'un fil clos reste enregistrée · gravité **mineur**

**Préconditions** — ACC-CNF-2, avec des messages non lus chez B.
**Étapes**
1. B ouvre le fil clos.
2. B revient à la liste.

**Résultat attendu** — Le compteur de non-lus de B est **retombé à zéro**, et les relances par e-mail s'arrêtent — même si A ne voit aucun accusé.

> Taire un fait à l'autre n'est pas une raison de l'oublier pour soi (D181).

**Verdict** ⬜   **Note** :

---

#### ACC-CNF-4 — Aucune option de désactivation · gravité **mineur**

**Étapes** — Chercher un réglage « accusés de lecture » dans Réglages / Paramètres, sur les deux plateformes.
**Résultat attendu** — **Il n'y en a pas**, et c'est délibéré.

> **Écart connu, vérifié le 04/12/2026 — décision tranchée.** Cette messagerie coordonne une remise physique : l'Expéditeur qui écrit « finalement, sortie B du terminal 2 » doit savoir que le Voyageur l'a lu avant de se déplacer. Une option avec réciprocité priverait le membre de l'information **sur la personne qui transporte son colis**. **Ne pas consigner.** (D181 5A.)

**Verdict** ⬜   **Note** :

---

### 5.7 Réseau dégradé et reprise — `ACC-RES`

#### ACC-RES-1 — Une remise perdue repart · gravité **majeur** · `[FCH]`

**Préconditions** — A a écrit, B n'a rien ouvert.
**Étapes**
1. B passe en **mode avion** (ou coupe le réseau du navigateur).
2. B ouvre ses messages — le signalement de remise va échouer.
3. B rétablit le réseau et **reste** sur l'écran des messages.
4. Attendre jusqu'à vingt-cinq secondes.

**Résultat attendu** — A finit par voir **deux coches**. Un signalement perdu n'est pas perdu définitivement : il repart au battement suivant.
**Verdict** ⬜   **Note** :

---

#### ACC-RES-2 — Aucune accumulation · gravité **mineur**

**Étapes**
1. Rester dix minutes sur l'écran des messages de B, sans rien faire.
2. Observer le journal réseau (outils de développement, onglet Réseau, filtre `receipts`).

**Résultat attendu** — **Aucune requête `receipts` répétée** quand rien n'a changé. Le signalement ne part que si un message nouveau est apparu.

> Le serveur accepterait un renvoi sans dommage (l'écriture n'avance que), mais vingt requêtes inutiles par minute sont une facture de batterie.

**Verdict** ⬜   **Note** :

---

#### ACC-RES-3 — Aucun sondage ajouté · gravité **mineur** · `[FCH]`

**Étapes** — Sur l'écran des messages, observer la fréquence des requêtes pendant une minute.
**Résultat attendu** — **Une** requête de liste toutes les vingt secondes, et une requête `receipts` **seulement** quand il y a quelque chose à signaler. Aucun second minuteur.
**Verdict** ⬜   **Note** :

---

#### ACC-RES-4 — Arrière-plan : rien ne bouge · gravité **mineur**

**Étapes**
1. B verrouille son téléphone (ou masque l'onglet) pendant deux minutes.
2. Observer la bulle de A.

**Résultat attendu** — **Aucun changement d'état** pendant l'arrière-plan. L'état se met à jour au retour au premier plan.

> Décision assumée (D117 7A) : un sondage à 3 secondes dans la poche est une facture de batterie. **Ne pas consigner.**

**Verdict** ⬜   **Note** :

---

### 5.8 Changement de compte sur un même appareil — `ACC-CPT`

#### ACC-CPT-1 — Les deux parties d'un même deal, l'une après l'autre · gravité **majeur** · `[FCH]`

> **Le scénario le plus important du cahier, et le moins intuitif.** C'est le seul cas où une mémoire mal effacée produit un défaut réel : les deux membres d'un même deal voient **la même conversation**, donc la même clé interne.

**Étapes**
1. Sur le **téléphone** : A se connecte, ouvre ses messages, se **déconnecte**.
2. Sur le **même téléphone** : **B** se connecte.
3. A (depuis le site, maintenant) écrit un message.
4. B ouvre ses messages sur le téléphone, **sans ouvrir le fil**.
5. Attendre vingt-cinq secondes. A regarde sa bulle.

**Résultat attendu** — A voit **deux coches**. Le passage par le compte précédent n'a pas supprimé le signalement de B.
**Verdict** ⬜   **Note** :

---

#### ACC-CPT-2 — Le même, sur le navigateur · gravité **majeur** · `[FCH]`

**Étapes** — Rejouer ACC-CPT-1 en inversant les surfaces.
**Résultat attendu** — Identique.
**Verdict** ⬜   **Note** :

---

#### ACC-CPT-3 — Une déconnexion pendant un envoi · gravité **mineur**

**Étapes**
1. B ouvre ses messages avec un réseau très lent (limitation à « 3G lente »).
2. **Pendant** la requête, B se déconnecte.
3. B se reconnecte et ouvre ses messages.

**Résultat attendu** — Le signalement **repart**. Une déconnexion au mauvais moment ne bloque pas définitivement les accusés de ce compte.

> Ce scénario couvre un verrou interne : un verrou qui ne se relâche qu'au succès doit se relâcher aussi à la sortie de session (D188).

**Verdict** ⬜   **Note** :

---

### 5.9 Langue — `ACC-LNG`

#### ACC-LNG-1 — Les états en anglais · gravité **mineur** · `[FCH]`

**Étapes** — Passer l'application (puis le site) en anglais, et relire les trois états avec un lecteur d'écran.
**Résultat attendu** — « Sent », « Delivered », « Read ».
**Verdict** ⬜   **Note** :

---

#### ACC-LNG-2 — Le détail en anglais · gravité **mineur**

**Étapes** — Appui long (ou survol) sur une bulle « lu », en anglais.
**Résultat attendu** — « Delivered at … », « Read at … », et l'heure au format anglais.
**Verdict** ⬜   **Note** :

---

#### ACC-LNG-3 — Aucun chemin de clé affiché · gravité **majeur** · `[FCH]`

**Étapes** — Parcourir les trois états dans les deux langues.
**Résultat attendu** — Jamais de texte de la forme `accuses.etat.lu`. Un chemin de clé à l'écran est une traduction manquante.
**Verdict** ⬜   **Note** :

---

### 5.10 Ce que le produit ne promet PAS — `ACC-NON`

> **Ce chapitre existe pour éviter des anomalies qui n'en sont pas.** Les quatre comportements ci-dessous sont **conformes**. Les consigner est une perte de temps pour tout le monde.

#### ACC-NON-1 — Pas de « distribué » application fermée · gravité ⏭

**Étapes** — A écrit. B ne touche à rien pendant dix minutes, application fermée.
**Résultat attendu** — A reste à **une coche**.

> Il n'existe **aucune notification push** dans ce produit : rien ne peut signaler une remise pendant que l'application est fermée. « Distribué » signifie « l'application de l'autre a vu le message exister ». C'est ce que montre n'importe quelle messagerie quand le téléphone est éteint — et c'est **vrai**, contrairement à un « distribué » dérivé d'un e-mail de notification. (Écart assumé, D181 4B.)

**Verdict** ⬜   **Note** :

---

#### ACC-NON-2 — Pas d'instantanéité · gravité ⏭

**Résultat attendu** — Un état peut prendre **jusqu'à vingt secondes** à apparaître.

> Le produit n'a pas de transport temps réel, par décision (D117 7A) : le fil sonde à 3 s, la liste à 20 s. Un accusé de lecture ne justifie pas d'introduire un second transport. **Ne pas consigner en dessous de vingt-cinq secondes.**

**Verdict** ⬜   **Note** :

---

#### ACC-NON-3 — Pas d'accusé par message côté serveur · gravité ⏭

**Résultat attendu** — Aucune interface n'affiche « qui a lu quel message exactement » : l'information stockée est **jusqu'où** chacun a lu, pas un accusé par message.

> C'est ce qui rend « marquer un message lu marque tous les précédents » **structurel** (ACC-ETA-5) plutôt qu'une règle à tenir.

**Verdict** ⬜   **Note** :

---

#### ACC-NON-4 — Pas de « vu à la seconde » · gravité ⏭

**Résultat attendu** — Les heures de remise et de lecture s'affichent **à la minute**, jamais à la seconde.

> L'heure suffit à coordonner ; la seconde ne sert qu'à surveiller.

**Verdict** ⬜   **Note** :

---

## 4. Consignation

| Scénario | Verdict | Gravité | Reproduction | Appareil / compte | Note |
|---|---|---|---|---|---|
| ACC-ETA-1 | ⬜ | | | | |
| ACC-ETA-2 | ⬜ | | | | |
| ACC-ETA-3 | ⬜ | | | | |
| ACC-ETA-4 | ⬜ | | | | |
| ACC-ETA-5 | ⬜ | | | | |
| ACC-ETA-6 | ⬜ | | | | |
| ACC-DET-1 | ⬜ | | | | |
| ACC-DET-2 | ⬜ | | | | |
| ACC-DET-3 | ⬜ | | | | |
| ACC-DET-4 | ⬜ | | | | |
| ACC-ABS-1 | ⬜ | | | | |
| ACC-ABS-2 | ⬜ | | | | |
| ACC-ABS-3 | ⬜ | | | | |
| ACC-ABS-4 | ⬜ | | | | |
| ACC-SYM-1 | ⬜ | | | | |
| ACC-SYM-2 | ⬜ | | | | |
| ACC-SYM-3 | ⬜ | | | | |
| ACC-SYM-4 | ⬜ | | | | |
| ACC-A11Y-1 | ⬜ | | | | |
| ACC-A11Y-2 | ⬜ | | | | |
| ACC-A11Y-3 | ⬜ | | | | |
| ACC-A11Y-4 | ⬜ | | | | |
| ACC-CNF-1 | ⬜ | | | | |
| ACC-CNF-2 | ⬜ | | | | |
| ACC-CNF-3 | ⬜ | | | | |
| ACC-CNF-4 | ⬜ | | | | |
| ACC-RES-1 | ⬜ | | | | |
| ACC-RES-2 | ⬜ | | | | |
| ACC-RES-3 | ⬜ | | | | |
| ACC-RES-4 | ⬜ | | | | |
| ACC-CPT-1 | ⬜ | | | | |
| ACC-CPT-2 | ⬜ | | | | |
| ACC-CPT-3 | ⬜ | | | | |
| ACC-LNG-1 | ⬜ | | | | |
| ACC-LNG-2 | ⬜ | | | | |
| ACC-LNG-3 | ⬜ | | | | |
| ACC-NON-1 | ⬜ | | | | |
| ACC-NON-2 | ⬜ | | | | |
| ACC-NON-3 | ⬜ | | | | |
| ACC-NON-4 | ⬜ | | | | |

**Quarante scénarios**, dont **vingt** couverts par une fiche automatisée (`[FCH]`) et **quatre** qui documentent une non-promesse (⏭).

---

## 5. Critères de sortie

| | Critère |
|---|---|
| **1** | **Aucun `bloquant` ouvert.** Les six scénarios de ce niveau sont les trois états et les deux sens de symétrie : si l'un échoue, le produit ne tient pas sa promesse. |
| **2** | **Aucun `majeur` ouvert sur 5.1, 5.3, 5.6 ou 5.8.** Un accusé faux est pire qu'un accusé absent, et 5.8 est le seul chapitre où un défaut se produit en deux connexions. |
| **3** | Les deux chapitres d'accessibilité (5.5) sont conformes. Un indicateur qui ne se lit qu'à sa couleur n'est pas livrable. |
| **4** | Les `mineur` restants sont **consignés avec leur reproduction**, et arbitrés — pas laissés sans décision. |
| **5** | Le chapitre 5.10 a été **lu** par le testeur avant de commencer. Les quatre non-promesses n'ont donné lieu à aucune anomalie. |

### 5.1 Si un scénario de 5.1 échoue, vérifier d'abord ceci

| Symptôme | Cause la plus probable |
|---|---|
| **Aucun** état ne s'affiche jamais | le `message-service` n'a pas été redémarré depuis le 04/12 — voir § 2.1 |
| « Distribué » n'arrive jamais | B n'est pas sur l'écran des messages ; sur le site, la pastille de l'en-tête ne suffit pas (§ 2.5 ①) |
| L'état met plus de vingt-cinq secondes | application en arrière-plan (§ 2.5 ③) |
| Les deux coches ne se colorent pas | B a ouvert la **liste** et non le **fil** : distribué ≠ lu |
| Rien ne change après un changement de compte | rejouer ACC-CPT-1, qui isole exactement ce cas |

---

## 6. Ce que ce cahier a appris, à garder pour le prochain

- **Un accusé de lecture ne se recette pas en solo.** Deux comptes, deux appareils, et l'inversion des rôles au chapitre 5.4 — sans quoi la moitié des défauts possibles (une inversion de marqueurs) passerait inaperçue, parce qu'elle produit un affichage **plausible**.
- **Le chapitre 5.10 est aussi utile que les autres.** Quatre comportements corrects ressemblent à des défauts. Les écrire évite autant de temps perdu qu'un scénario qui trouve un vrai défaut.
- **Vingt-cinq secondes.** La plupart des fausses anomalies d'un produit qui sonde viennent d'une impatience légitime. Le dire une fois en haut du cahier, et le répéter dans la table de diagnostic.
