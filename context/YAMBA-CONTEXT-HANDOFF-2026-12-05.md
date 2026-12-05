# Handoff — 5 décembre 2026

*Journée de recette mobile : **vingt-neuf PR** fusionnées, #528 → #556, décisions D197
à D224. Le chantier « Remise du colis » (quatre lots demandés) en a consommé **sept**,
dont trois révisions du même écran — et c'est l'histoire la plus instructive du
document.*

> **Ce handoff est écrit pour une raison précise : l'utilisateur part tester sur son
> iPhone physique.** Ce qui suit distingue donc ce qui est **vérifié** de ce qui ne
> l'est **pas** — et la seconde liste est la plus importante.

---

## 1. Où en est le dépôt — **la question se pose à la machine**

```sh
git log --oneline -1          # le dernier commit de dev
gh pr list --state open       # ce qui attend une main
git branch -r | grep -v HEAD  # ce qui traîne
```

> *Un état recopié dans un document n'est pas une information, c'est une date de
> péremption qu'on n'écrit pas* (handoff du 03/12, qui l'avait payé en quatre minutes).

**Horodaté au 05/12/2026, fin de journée** — et jamais mis à jour depuis, c'est voulu :

| | |
|---|---|
| `dev` | **0d71c01e** (#556) |
| PR ouvertes | **aucune** |
| PR fusionnées dans la journée | **29** (#528 → #556) |
| branches distantes | **64** — les branches fusionnées ne sont pas supprimées (le classifieur refuse `--delete-branch`) |

### La plateforme de tests, MESURÉE le 05/12 après #556

| projet | fiches | suites |
|---|---|---|
| auth-service | **816** | 76 |
| trip-service | **558** | 37 |
| deal-service | **788** | 53 |
| notification-service | **137** | 12 |
| message-service | **142** | 21 |
| user-ui | **910** | 54 |
| mobile | **3 387** | 151 |
| **total** | **6 738** | **404** |

Contre 6 651 / 399 le matin même (#547), et 3 723 le 28/11.

---

## 2. CE QUI ATTEND L'IPHONE — la seule liste qui compte

**Rien de ce qui suit n'a été vu.** Ce Mac ne rend ni animation ni retour haptique, et
l'écran de remise est derrière la porte d'identité. *Un effet d'interface ne se raisonne
pas, il se REGARDE* (D98, où un effet argumenté et mesuré a été rejeté à la seconde où
quelqu'un l'a vu).

### 2.1 — Écran « Remise du colis » (D219 → D223)

L'écran a été refait **trois fois** dans la journée. État final : trois `Section`
ouvertes, dans l'ordre **voyage → photo → code**, et la barre basse de la maison.

| № | Geste | Attendu |
|---|---|---|
| 1 | Ouvrir l'écran | **tout est visible**, rien à déplier |
| 2 | **iPhone 17 Pro, clavier fermé** | **tient sans défiler** — calculé ~577 pt sur 874, **jamais mesuré** |
| 3 | « Valider la remise » avec 3 chiffres | l'écran **défile jusqu'aux cases**, le manque est à côté d'elles |
| 4 | Remettre **sans photo** | **accepté** — elle reste facultative (A76) |
| 5 | Comparer avec « Prise en charge » | **même forme**, mêmes briques |

> **Le n°2 est le seul point de tout le chantier qui n'a qu'une preuve calculée.** Si
> l'écran déborde, le remède n'est PAS de remettre des plis (voir § 5) : c'est de
> compresser la section photo, qui est la plus haute et la moins essentielle.

### 2.2 — Le parcours du voyage, sur la page de la réservation (D219, D220)

Les trois crans ont **déménagé** de l'écran de remise vers `deal/[id]/index.tsx`, parce
qu'ils se posent *pendant* le vol.

| № | Geste | Attendu |
|---|---|---|
| 6 | Ouvrir la réservation, deux crans posés | le point mangue **remonte jusqu'au deuxième**, pas plus |
| 7 | Y revenir sans quitter l'app | rail rempli, **aucune animation** (une fois par affichage) |
| 8 | Toucher pendant l'animation | elle **saute à la fin**, la phrase apparaît |
| 9 | « Réduire les animations » actif | rail rempli d'emblée, phrase présente, **aucun mouvement** |
| 10 | Aucun cran posé | **aucune animation**, aucune vibration |
| 11 | Poser un cran | la ligne avance **et** le téléphone donne un accusé léger |
| 12 | VoiceOver sur le parcours | les trois crans se lisent ; **le point ne se lit pas** |

La phrase de valeur retenue : **« Chaque jalon que tu poses, c'est une inquiétude en
moins. »**

### 2.3 — La célébration de la remise (D220)

| № | Geste | Attendu |
|---|---|---|
| 13 | Valider la remise | **marque de réussite + volée de pastilles**, comme la publication d'un trajet |
| 14 | Après la célébration | « Colis remis », **« L'Expéditeur vient d'être prévenu »**, date du versement |
| 15 | « Réduire les animations » | marque **présente et finie**, pas de volée |

La célébration est celle de **maison** (D152/D162) : si elle ne convient pas ici, c'est
une décision de produit, pas un bug — et elle vaudra aussi pour `publish-trip/done`.

### 2.4 — Les vibrations (D217, D220)

| № | Geste | Attendu |
|---|---|---|
| 16 | Réglages → Préférences | ligne **« Vibrations »**, interrupteur natif, **activé** |
| 17 | Publier un trajet | la marque de réussite **vibre** |
| 18 | **Éteindre « Vibrations »**, refaire 17 | la marque s'affiche, **sans vibration** |
| 19 | Éteindre, retirer un favori | bandeau affiché, **sans vibration** |
| 20 | Éteindre, fermer l'app, rouvrir | l'interrupteur est **toujours éteint** |
| 21 | Saisir un **mauvais code** de livraison | vibration d'**erreur**, distincte de celle du succès |
| 22 | « Réduire les animations » + « Vibrations » actif | l'animation disparaît, **la vibration reste** |

### 2.5 — Les photos (D218)

| № | Geste | Attendu |
|---|---|---|
| 23 | Signalement → ajouter une photo | **deux boutons**, plus de feuille système |
| 24 | Signalement → couper le réseau, ajouter | échec affiché, **toucher la photo relance l'envoi** |
| 25 | Signalement → refuser l'appareil photo | alerte système renvoyant aux **réglages du téléphone** |
| 26 | « Le contenu » → 2 photos, puis récapitulatif | 1ʳᵉ = contenu, 2ᵉ = emballage, **inchangé** |
| 27 | « Le contenu » → réserver | les photos partent **à l'envoi**, pas à la sélection |

### 2.6 — Les écrans des quinze lots du matin (D197 → D216)

Leurs gestes de recette sont dans **`YAMBA-DOC-METIER.md`**, un chapitre par décision.
Les plus susceptibles d'avoir bougé à l'œil :

- **D207** — le titre de chaque page poussée est **sur la ligne de la flèche de retour**
  (mesuré `/aide` : 43,4 pt → 0,8 pt, au simulateur) ;
- **D208** — plus de blanc sur mangue : les contrastes AA sur les **deux** thèmes ;
- **D213** — l'échelle de mangue, partagée avec le site ;
- **D209** — **l'autocomplétion des villes**, confirmée fonctionnelle sur ton iPhone le
  05/12 ; à re-vérifier après les lots suivants.

---

## 3. Les vingt-neuf lots de la journée

| PR | décision | ce qu'elle a TROUVÉ |
|---|---|---|
| #528–#536 | D197 → D205 | alertes depuis le téléphone, sudo mobile, gouttière, photo qui part, bouton unique, rangée lisible, ce qu'un écran dit |
| #537 | D206 | ce que le téléphone dessinait à la main |
| #538 | D207 | 25 écrans, **13 titres sur la ligne du retour, 12 dessous** |
| #539 | D208 | blanc sur mangue à **2,14 : 1** dans deux écrans que D203 avait manqués |
| #540 | D209 | l'autocomplétion : **pas un bug de code**, une clé absente du `.env` |
| #541–#546 | D210 → D215 | titre qui tient, refus réparable, écran qui porte son nom, échelle de mangue, lien qui désigne, nombre qui se dit |
| #547 | chore | la ligne de référence remesurée (**+2 928 fiches** non consignées) |
| #548 | D216 | une règle UTC **sans appelant**, et l'endpoint qui recalculait en heure locale |
| #549 | D217 | `expo-haptics` avait **deux** appelants, pas vingt — il manquait l'interrupteur |
| #550 | D218 | « Remise » utilisait déjà le partagé ; **« Le contenu » tenait la copie** |
| #551 | D219 | le suivi précédait la remise, et le code venait avant la preuve |
| #552 | D220 | le dépôt avait **déjà sa célébration**, arbitrée en recette |
| #553 | D221 | une valeur de **geste** réemployée dans un **rendu** → plus rien ne se dépliait |
| #554 | D222 | retirer le pilotage retire aussi l'état à deux sens qu'il créait |
| #555 | D223 | le **jumeau `pickup.tsx` n'a jamais eu d'accordéon** |
| #556 | D224 | 180 fonctions exportées, **quatre sans appelant**, quatre diagnostics différents |

---

## 4. Dettes NOMMÉES, ouvertes, avec leur motif

Aucune n'est un oubli : chacune a été mesurée et laissée **avec sa raison**.

| dette | motif |
|---|---|
| **Le lien universel** | réveiller l'app depuis un e-mail demande `apple-app-site-association`, `assetlinks.json` et un domaine HTTPS public. **Infrastructure, pas une ligne d'URL** (D214). Ne pas « corriger » en collant un schéma `yamba://` : il ne marche que si l'app est déjà installée, et échoue en silence sinon. |
| **Le relais Places du site** | `CityAutocomplete` charge la bibliothèque dans le navigateur ; A211 n'a déplacé que le téléphone. Le site ne passe pas par le relais serveur. |
| **`DatePickerDialog` Android** | ne peut pas être forcé à la langue de l'app. Limite de plateforme, constatée. |
| **Les 51 teintes du site** | dont 24 hors d'une famille connue. D185 a refusé de les consolider **sans l'utilisateur** — c'est un arbitrage de produit. |
| **Les branches distantes** | 64, dont la plupart fusionnées. Le classifieur refuse `--delete-branch` ; nettoyage à la main. |
| **`npm audit`** | 18 (1 moyenne, 17 hautes), la plupart dans la famille Nx dont le « correctif » est un downgrade. Les seuls vrais correctifs non majeurs : `nodemailer` 9.0.3 → 9.1.1, `morgan` → 1.12. **PR `chore/deps` dédiée**, jamais dans un lot métier. |

### Vérifiés et NON défectueux — ne pas rouvrir sans mesure nouvelle

- **`UserProfileView.tsx`** — `CLAUDE.md` porte encore une dette nommée par D110 : *« il
  porte `lg:grid-cols-…` sans `lg:grid`, la grille à deux colonnes n'a jamais
  fonctionné »*. **Mesuré le 05/12 en écrivant ce handoff** :
  `apps/user-ui/src/components/users/profile/UserProfileView.tsx:48` porte
  `class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px] lg:gap-5"` — `grid` est bien
  appliqué à toutes les tailles, seules les colonnes changent à partir de `lg`. **La
  grille fonctionne.** *Une dette telle qu'elle est écrite est une hypothèse* — sixième
  fois de la journée, et celle-ci a failli être recopiée dans ce document.


- **`regionCode`** : persisté en Prisma sur deux modèles, déclaré aux contrats. Capture
  de données **délibérée**, pas un champ mort.
- **Le contrat public de trajet** : 56 champs, **0 mort**.
- **D2** : couverte par trois fiches (deux fines + un recensement syntaxique), et depuis
  D224 la garde partagée voit une **vraie** transaction.

---

## 5. Ce qu'il ne faut PAS refaire — les pièges payés le 05/12

> Cette section existe parce que **trois des défauts de la journée étaient des
> répétitions**. Les relire coûte deux minutes.

**① Ne pas remettre d'accordéon sur l'écran de remise.** Trois révisions l'ont retiré,
et la raison est écrite : *un acte irréversible ne valide pas ce qu'on ne voit pas*, et
le jumeau `pickup.tsx` n'en a jamais eu. La fiche `un-ecran-qui-montre.spec.ts` en garde
l'histoire dans son en-tête.

**② Une valeur calculée pour un GESTE n'est pas une valeur pour un RENDU.** D221 : `ancre`
(créée par D211 pour un clic) réemployée dans une expression de rendu, où elle était
vraie en permanence. *Ce qui répond à un geste s'écrit dans le gestionnaire du geste.*

**③ Une fiche qui lit la source d'un écran ne voit qu'une FORME, jamais une VALEUR.**
La fiche de D219 était verte sur un défaut bloquant parce qu'elle épinglait l'existence
d'une ligne. *Quand une fiche n'a pas vu un défaut, on ne la renforce pas : on change ce
qu'elle regarde.*

**④ On vise un USAGE, jamais une orthographe.** Payé **trois fois** le 05/12, dont deux
fois dans la même heure : chercher `expo-haptics` trouve le mot **dans le commentaire qui
explique son déménagement**. Viser `/^\s*import .* from 'expo-haptics'/m`.

**⑤ Un découpage par index se vérifie sur ses DEUX bornes.** Payé deux fois : un bloc
tranché a emporté un composant exporté et sa porte d'identité (D218), un filtre sur
`</View>` a cassé du JSX imbriqué (D219). Préférer `s.replace(avant, apres)` avec
`assert avant in s`.

**⑥ Proposer avant de mesurer, c'est proposer contre ce qui existe.** D220 : j'ai écarté
comme « générique » l'effet que le dépôt avait construit et fait valider en recette.
**Cinq fois dans la journée** la réponse était déjà dans le dépôt.

**⑦ Un contre-essai qui ne rougit pas n'a pas prouvé que la fiche est fausse.** D224 :
il avait d'abord prouvé que l'injection ne reproduisait pas le défaut.

**⑧ Un recensement se trompe dans les deux sens.** Le premier balayage des fonctions
orphelines en annonçait six : deux étaient fausses. *Un recensement à faux positifs coûte
autant qu'un trou, parce qu'on finit par le désactiver.*

---

## 6. Ce qui attend une main humaine

| | |
|---|---|
| **L'adhésion Apple Developer** | bloque toute construction iOS signée. |
| **Deux captures vides** | `context/captures/5-12/02.32.32` et `02.35.27`, **0 octet**. |
| **Les écrans derrière la porte d'identité** | ce Mac ne les atteint pas : remise, prise en charge, versements, bilan. |
| **`FACEBOOK_APP_ID` / `_SECRET`** | client et serveur prêts depuis le 01/12 ; il ne manque que les clés (et `EXPO_PUBLIC_FACEBOOK_APP_ID`). |
| **`GOOGLE_MAPS_SERVER_API_KEY`** | présente dans le `.env` racine depuis le 05/12 — l'autocomplétion mobile en dépend. **Ne jamais la mettre dans le code ni un commit.** |

---

## 7. Si la recette trouve quelque chose

L'ordre qui a marché toute la journée, et qui a trouvé **cinq** dettes mal énoncées :

1. **reproduire** avant de décrire — une fiche qui joue le défaut, pas un raisonnement ;
2. **compter** avant de conclure — `grep -c` sur les écrans voisins, pas une relecture ;
3. **graver** la décision dans le registre **avant** le code ;
4. **corriger**, puis jouer le **contre-essai** (et vérifier que le fichier est restauré) ;
5. compléter les **trois documents cumulatifs** en ajout seul ;
6. compter les **21 contrôles requis par NOM**, jamais par couleur ni par total.

---

# Suite du 5 décembre — après la recette, avant un redémarrage

*Deux lots de plus après #557 (ce handoff), écrits pendant que la recette iPhone
se jouait. **Le second n'est PAS terminé** — sa vérification a été interrompue
par un redémarrage du Mac, et c'est le § 8 qui dit comment la reprendre.*

## 8. ⚠️ `chore/deps` — EN VOL, à reprendre

| | |
|---|---|
| branche | **`chore/deps`**, poussée |
| commit | **d596c3c4** — « [VÉRIFICATION INACHEVÉE] » |
| PR | **aucune** — ne pas en ouvrir avant d'avoir rejoué la batterie |
| décision | **D226**, gravée avant l'exécution |

### Ce qui est FAIT et MESURÉ

```sh
npm audit        # 70 → 48 : les 8 CRITIQUES fermées, 17 hautes → 9
npm ci --dry-run # code 0 — le verrou est compatible CI
npm ls nodemailer # 9.1.1 deduped aux TROIS endroits
```

- `npm audit fix` **sans `--force`** : 116 paquets changés, 107 ajoutés, 27
  retirés. **`nx` reste 23.2.0, `imagekit` reste 6.0.0** — aucun downgrade, la
  doctrine du dépôt vérifiée par l'essai à blanc plutôt que crue.
- `next` **16.3.4 → 16.5.0** (la RCE de `next/og`), `@sentry/nextjs` **10.73 →
  10.78** (le contournement de middleware), et les six autres critiques.
- `nodemailer` déplacé **à la main** aux trois déclarations : deux manifestes de
  service l'épinglaient **exactement** (`"9.0.3"`), ce qui bloquait la passe
  automatique. *Un épinglage se change explicitement, il ne se contourne pas par
  un drapeau.*

### Ce qui RESTE à jouer — dans cet ordre

```sh
npx nx run-many --target=test --all                      # 7/7
npx nx run-many --target=typecheck --all --skip-sync     # 11/11
bash scripts/smoke-services.sh                           # 6/6
npx nx run-many --target=build --projects=user-ui,admin-ui
git status --short        # `next build` RÉÉCRIT next-env.d.ts : le défaire
```

> **Le build des fronts est le plus important** : `next` est ce qui a le plus
> bougé. Et `npm ci --dry-run` reste la vérification qui fait foi — le dépôt l'a
> payé le 01/12 (PR #462 à **2 contrôles verts sur 21**, toutes les défaillances
> étant la même étape d'installation).

### Si quelque chose casse

Les sauvegardes des manifestes d'avant la passe sont dans le répertoire de
travail temporaire de la session, qui **ne survit pas au redémarrage**. Le
retour en arrière se fait donc par git :

```sh
git checkout dev -- package.json package-lock.json \
  apps/trip-service/package.json apps/notification-service/package.json
npm install            # jamais --legacy-peer-deps (leçon du 01/12)
```

### Les 9 hautes restantes, et pourquoi elles restent

Toutes demandent un correctif **majeur** — familles **Nx** et **Prisma**, plus
`nodemailer@10` — sauf `follow-redirects`. Leur « correctif » est un retour en
arrière de la chaîne d'outils : c'est une **migration**, pas une passe d'audit.
Nommées et chiffrées dans `CLAUDE.md`, avec leur date.

## 9. `D225 — La gouvernance dit vrai` (#558, fusionnée)

`CLAUDE.md` portait **trois affirmations fausses**, et la plus grave rendait une
vérification de sécurité rassurante à tort :

- **`npm audit` : 18 annoncées (18/09), 70 mesurées** — dont **8 critiques**
  dont le document ne disait rien ;
- **le cadrage était pire que le chiffre** : « la plupart sont des downgrades
  Nx » faisait conclure « l'audit est du bruit » — alors que 18 vulnérabilités
  graves avaient un correctif non majeur. *Un chiffre périmé se corrige ; un
  cadrage périmé désarme.* C'est ce lot qui a rendu `chore/deps` possible ;
- **deux comptes se contredisaient dans le même paragraphe** (« TypeScript ×8 »
  pour 9 contextes, « unit tests ×6 » pour 7).

Les **21 contextes requis sont désormais écrits par NOM** dans `CLAUDE.md`, et
`apps/user-ui/src/lib/la-gouvernance-dit-vrai.spec.ts` déplie les matrices de
`ci.yml` pour exiger que le document les nomme tous — et réciproquement.

> Le chiffre d'audit, lui, **ne reçoit pas de fiche** : il change sans qu'une
> ligne du dépôt ne bouge. Il reçoit sa **date**.

## 10. L'état, horodaté au redémarrage

| | |
|---|---|
| `dev` | **d8ad2b7f** (#558) |
| branche en vol | **`chore/deps`** (d596c3c4), poussée, **sans PR** |
| PR ouvertes | aucune |
| plateforme | user-ui **910 → 918** (55 suites) après D225 ; le reste inchangé |

**Et la recette iPhone n'a rien rendu à ce jour** : les 27 gestes du § 2 sont
toujours à jouer.
