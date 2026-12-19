# HANDOFF — l'état courant en une page

> **À lire en PREMIER, à chaque session**, avant `docs/backlog/YAMBA-BACKLOG-RETOURS.md`
> et avant toute autre action. Règle écrite en tête de `CLAUDE.md`.
>
> Ce fichier dit **où on en est**, pas ce qui a été fait — l'historique vit dans
> `context/YAMBA-SUIVI-PROJET.md`, le détail des demandes dans le backlog.

**Dernière mise à jour : 19/12/2026 (108) — R43.4 ④ LIVRÉ : LE DERNIER MORCEAU DE CODE EST ÉCRIT.**

✅ **La page du journal du colis existe côté site** (`/carrier/deals/[dealId]/suivi`) — et le module
l'attendait depuis R43.4 : `lib/parcours-du-colis.ts` était dupliqué **octet pour octet** avec le
téléphone, gardé par une fiche de parité, et **personne ne l'importait**.
> *Une source de vérité qu'on n'importe pas est un commentaire* (D110) — ici ce n'était pas une
> constante, c'était un **module entier**, décidé, éprouvé, et jamais rendu.

⛔ **Et `acceptedAt` était servi depuis toujours, déclaré nulle part** : *un contrat se vérifie dans
les deux sens* (D101, D102), **troisième fois**.
⚠️ **`capturedAt` n'est PAS réclamé, délibérément** : jamais servi au Voyageur (A13), le module
déduit le paiement de la remise. *On ne réclame pas une donnée qu'un cloisonnement de rôle refuse.*
⛔ **Trois gardes du dépôt ont rougi sur mon code** : `text-mango` en encre, `slate-400` sous AA, et
la liste des routes du deal — cette dernière **réparée dans sa nature** (chaque route porte sa
raison).

⬜ **CE QUI RESTE EST, EN ENTIER, À TOI** :
· **la recette** — 78 points livrés et jamais vus, chacun avec son chemin et son attendu ;
· **R73.3** — la journalisation : une `chore/deps` pour les deux majeures de pino, et `pinoHttp` sur
  la passerelle / `auth` / `trip`, qui attend ton arbitrage ;
· **R41.10, R41.11, R41.12, R43.1, R41.6, R51.1, R55.1, R57.1, R73.4, R49.1** — des **arbitrages**,
  pas du code ;
· **R77.11** — hors SEPA, parqué par décision.

Batteries : mobile **4 936 / 210** · user-ui **2 197 / 132** · auth-service **1 085 / 91** ·
typecheck **12/12** · build du site ✓. CI de #820 : **21/21**.

---

**Mise à jour précédente : 19/12/2026 (107) — TOUTES LES TÂCHES SONT FAITES, SAUF DEUX QUI T'APPARTIENNENT.**

✅ **R72 ⑦ est fini** (les heures, puis les quantités) · ✅ **R72 ⑧ / R72.4 : la migration de texte
du site est finie** — 165 ternaires → **32**, et les 32 restants sont une **exception nommée** (trois
vitrines de démonstration que `notFound()` écarte en production) · ✅ **R77.13 mesuré et corrigé** ·
✅ **R77.10, R77.21, R72.1, R72.2, R72.3, R73.2, R76.2 fermés** après vérification.

⛔ **CE QUE LES COMPTAGES ONT TROUVÉ, ET QUI N'ÉTAIT PAS DEMANDÉ** :
· deux `formatHour` qui **jetaient les minutes** — un vol à 14h35 affiché « 14h00 » sur la frise ;
· **douze points** où l'anglais sortait en **« 02:35 PM »** contre la décision de R72 ⑥ ;
· un **poids écrit en `"fr-FR"` en dur** — « 2,5 » dans un écran anglais (D108, deux mois après) ;
· **« Carrier »** en anglais là où le dépôt impose **« Traveler »** (A144), hors dictionnaire depuis
  que la règle existe ;
· le **libellé des familles recopié une quatrième fois**, et un **pluriel recollé à la main**.

⚠️ **Et la CI a rattrapé un défaut que ma propre migration venait d'introduire** : un `{kg}` nu dans
un dictionnaire, qu'`ICU` écrit « 1.5 » en français. *Une garde écrite pour un lot passé attrape le
lot suivant* — c'est la CI qui l'a dit, pas moi.

⬜ **IL RESTE DEUX POINTS, ET LES DEUX SONT DES DÉCISIONS, PAS DES GESTES** :
· **R73.3 — la journalisation.** Mesuré : **deux majeures de pino cohabitent sans être dédupliquées**
  (racine 10.3/11.0 contre trois services en 9.14/10.5) — montée à faible risque, mais *jamais dans
  une PR de fonctionnalité* : c'est une `chore/deps`, elle attend ton GO. Et `pinoHttp` sur la
  passerelle, `auth` et `trip` est **ta** décision : la passerelle **pose** le `x-correlation-id` sans
  l'écrire dans sa ligne, `auth` et `trip` n'écrivent rien — *un identifiant de corrélation absent de
  la ligne de celui qui l'a créé ne corrèle rien.* ⚠️ Et remplacer morgan, c'est refaire son
  **caviardage d'URL**, sinon on écrit en clair ce qu'il masquait.
· **R77.11 — hors SEPA.** Parqué **par décision** : *« le champ naîtra avec son destinataire »*.

**Prochain pas, à ton choix** : le **cahier de recette n° 8 (mobile)**, le **build dev-client / EAS**
(préalable de R77.9 et de tout R78), ou le **GO sur `chore/deps`** pour la journalisation.

---

**Mise à jour précédente : 19/12/2026 (106) — LA LISTE DE RECETTE EST COMPLÈTE : 78 POINTS, 78 CITÉS — ET IL NE RESTE QUE CINQ TÂCHES.**

⛔⛔ **Le second comptage a trouvé 21 points de plus, cachés par ⬜.** En confrontant **chaque point
⬜ à son propre tableau de suivi** : **21 des 34 « à faire » portaient une PR FUSIONNÉE dans leur
propre tableau**, douze lignes plus bas que leur marqueur de tête.
> Alors ✅ cachait « jamais vu » ; ici **⬜ cachait « livré »**. *Une légende qui ment ment dans les
> deux sens.* Le vrai chiffre est **78 livrés et jamais vus**, pas 61.

✅ **Et cinq points ⬜ étaient clos sans l'avoir dit** : `booking.copy.ts` **supprimé du disque**,
deux lots livrés par leur propre exécution (R72 ③ et ④), `admin-ui` consolidé, et une prémisse
**renversée par le propriétaire** puis exécutée (R76.2 → R77.9).

⬜ **IL RESTE CINQ TÂCHES, ET LES VOICI** :
· **R72 ⑧ / R72.4** — la migration de texte (165 ternaires chez 18 porteurs) ;
· **R73.3** — la journalisation unifiée (`pinoHttp`), **qui attend ta validation** ;
· **R77.13** — le rythme entre blocs des neuf écrans poussés (`ContenuDePagePoussee` pose la
  gouttière, pas le `gap`) ;
· **R77.11** — hors SEPA, **parqué par décision** : *« le champ naîtra avec son destinataire »*.

⚠️ **Prochain trou déjà visible** : les **24 points 🟡** ne sont cités que **huit fois** dans la
liste de recette. *Le dire maintenant coûte une phrase.*

---

**Mise à jour précédente : 19/12/2026 (105) — LA LISTE DE RECETTE EST RECONSTITUÉE : 61 POINTS 🔵, 61 CITÉS.**

⛔ **L'outil qui sert à retrouver ce qu'on perd s'était perdu.** Mesuré avant d'ouvrir une recette
globale : **61 points 🔵** au backlog, **38 cités** dans « 🔵 LIVRÉ MAIS JAMAIS VU — où regarder, à
l'écran ». **Vingt-trois absents** — tout R41.4 → R78.8, soit **trois mois de travail**, dont la
refonte entière de « Mes versements » et le parcours du RIB. La section datait du 10/12 et n'était
plus nourrie depuis R40.
> *Un outil qui sert à retrouver ce qu'on perd se perd comme le reste* — et **en silence** : rien ne
> rougit quand une liste cesse d'être écrite.

✅ **Les 23 rangs sont écrits**, et l'écart est refermé : **61 / 61**. Chaque rang dit le **chemin
exact**, **les données qu'il faut avoir créées**, et *ce qui doit se produire* — **y compris ce qui
est correct et qu'on prendrait pour un défaut** (le calendrier masqué volontairement, le ruban
horizontal gardé sur la remise, le badge absent sur un trajet déjà réservé). *C'est cette part qui
distingue une liste de recette d'une liste de fonctionnalités.*

⚠️ **Et 🔵 recouvrait DEUX états.** Douze points livrés n'ont **aucun écran** — dépendances, fiches,
outils, un audit. Ils sortent du tableau pour la section **⬛ LIVRÉ ET RIEN À REGARDER**, avec ce qui
les prouve à leur place. *Une liste de recette qui contient des lignes qu'on ne peut pas regarder
apprend à sauter des lignes.*

⛔ **DEUX TROUS DANS LES CAHIERS.** Le `README.md` disait **« Six »** au-dessus d'un tableau de
**sept** (corrigé). Surtout : **aucun cahier ne couvre l'application mobile** — les quatre premiers
datent de septembre 2026, *avant l'ouverture du chantier mobile*, et le téléphone est la surface qui
a le plus bougé depuis (**4 930 fiches, R41 → R78**). C'est le **cahier n° 8**, à écrire.

⬜ **TROIS CONTRAINTES MATÉRIELLES, écrites pour ne pas les découvrir en route** :
· le mobile **ne s'ouvre pas sur ce Mac** (macOS 13.7 → Xcode 15.2 / iOS 17.2 contre SDK 58) → tout
  se joue sur l'iPhone de l'utilisateur, Expo Go ;
· le **RIB exige un build dev-client / EAS** — Expo Go ne contient pas
  `@stripe/stripe-react-native`, et sans lui l'écran affiche son repli : **R77.9 et tout R78 sont
  non jouables** en l'état ;
· les **e-mails** se jouent sur **Mailpit `localhost:8026`**, et `SMTP_HOST` pointe aujourd'hui sur
  une vraie boîte — à vérifier **avant** d'essayer.

**Prochain pas proposé** : le **cahier n° 8 (mobile)**, qui se nourrit directement des 23 rangs neufs.

---

**Mise à jour précédente : 19/12/2026 (104) — R72 ⑦ : VINGT-SIX FORMATEURS D'INSTANT, ONZE CORPS, DEUX DÉFAUTS VISIBLES.**

⛔ **Le comptage a changé la nature de la dette.** Le point annonçait « 98 formateurs recopiés, à
factoriser ». En comparant les **corps** et non les noms : vingt-six déclarations, **cinq noms**,
**onze règles différentes**. *Compter les copies dit l'ampleur du travail ; comparer leurs corps
dit s'il y a un bug dedans.*

⛔ ① **Deux corps jettent les minutes.** `TrackingTimeline.tsx` déclarait `formatTime` (qui les
garde) et `formatHour` (qui rend `${h}h00`) **à douze lignes d'écart**, et appliquait le fautif au
`departureDate`. Le champ de saisie est un `<input type="time">` **sans `step`** : un vol à 14h35
s'affichait « 14h35 » sur la bannière et « **14h00** » sur la frise.
> *Un contrôle qui affiche une valeur qu'il n'applique pas est pire qu'un contrôle absent* (D100)
> — et c'est l'heure à laquelle quelqu'un doit être quelque part.

⛔ ② **R72 ⑥ était contournée douze fois.** La décision « anglais britannique, donc 24 h » vit dans
`intlTagFor` (`en-GB`) ; la locale brute `"en"` donne le format américain. `trips.format.ts`
forçait `"en-US"` **en dur** avec son aveu en commentaire (`FR "14h00" / EN "2:00 PM"`), et
`etiquette-du-jour.ts` promettait « 18:09 » en rendant « 06:09 PM ».
> *Une décision de produit qui ne vaut que là où quelqu'un a pensé à l'appliquer n'est pas une
> décision.*

✅ **Trois domiciles, et aucun quatrième** : `lib/temps/heures-et-dates.ts` (pur, un import),
`intlTagFor`, et des **formats nommés** de next-intl portant `hour12: false` et **typés**
(`AppConfig.Formats`). **22 fiches**, dont deux cliquets qui demandent à l'**analyseur TypeScript**
— c'est lui qui a trouvé le quinzième fichier que ma regex avait manqué.

✅ **Le jumeau mobile a été compté : il est propre.** Zéro copie, zéro locale brute. *Un comptage
dit aussi où le travail n'est pas.*

⬜ **DEUX CHANGEMENTS SONT VISIBLES ET N'ONT PAS ÉTÉ VUS** : les minutes qui réapparaissent
(français comme anglais) et « 02:35 PM » → « 14:35 » sur douze points, en anglais.
⬜ **Reste de R72 ⑦** : les formateurs de prix, de poids et de durée — même maladie, autre famille,
et deux d'entre eux n'ont **qu'un seul corps** (de vraies copies, sans arbitrage).

Batteries : user-ui **2 168 / 130** (+22) · mobile **4 930 / 209** · typecheck **12/12** · build du
site ✓. Branche `fix/r72-7-une-heure-ne-sinvente-pas`, empilée sur #819.

---

**Mise à jour précédente : 19/12/2026 (103) — R77.19 / R78.1→R78.9 : LE RIB SE CHANGE DANS YAMBA, PDF COMPRIS, ET DEUX DETTES SONT CLOSES PARCE QU'ELLES SONT DEVENUES FAUSSES.**

⛔ **Le recensement des teintes ne voyait qu'une notation, et ce qu'il cachait n'était pas un
voile : c'était la marque.** `rgba(255,153,0,α)` est `Brand.mango`, `rgba(15,118,110,0.12)` est
`Brand.teal` — **sept fichiers**, zéro dièse, donc zéro porteur, donc aucune raison à écrire.
> *Une couleur recopiée sous une autre notation échappe à tous les balayages qui cherchent la
> première*, et **un faux négatif est pire qu'un trou, parce qu'il rassure.**

Le remède existait **avec zéro usage** : `avecOpacite(hex, opacite)`, écrite « pour tuer une
littérale ». *Une source de vérité qu'on n'importe pas est un commentaire* (D110) — troisième fois
dans ce dépôt. Détecteur élargi à `rgba?(`, **cinq exceptions nommées** : deux voiles sur des
photos, deux scrims de feuille modale, la bulle du ⓘ. *Une opacité se règle sur le fond qu'elle
couvre.*

⚠️ **Et la peur du lot n'était pas la bonne mesure.** J'avais écrit « dix exceptions à inventer
seraient pires que le trou » et retiré l'élargissement. Il y avait **cinq** raisons à écrire et
**sept littérales à supprimer** : le lot réduisait la dette. *Quand un lot est refusé pour son
coût, on mesure le coût avant de reconduire le refus.*

✅ **R77.10 et R77.21 sont closes ➖, parce qu'elles sont devenues fausses.** L'import PDF est livré
(R78.1, extraction **sur l'appareil** — la voie déclarée « non vérifiable sur ce Mac » était
éprouvable par fiches) ; le dégradé teal n'a plus d'objet depuis que la carte dominante est
mangue, et ses deux jetons ont été supprimés plutôt que gardés « au cas où ».

⬜ **CE QUI RESTE, ET C'EST LA MÊME CHOSE QUE DEPUIS NEUF LOTS : LA RECETTE.** Les trois derniers
maillons du parcours RIB (toucher « Modifier », recevoir le code, le saisir) demandent une session
de membre et le code reçu par e-mail. **Forger un jeton d'accès a été refusé par la machine, et
c'est la bonne réponse.** Ils se jouent **depuis l'iPhone de l'utilisateur**.

Batteries : mobile **4 930 / 209** · user-ui **2 146 / 129** · auth-service **1 085 / 91** ·
typecheck **12/12**. PR **#819**.

---

**Mise à jour précédente : 19/12/2026 (102) — R77.8 / R77.9 : L'ÉCRAN REBÂTI AUX MAQUETTES, ET LE RIB QUI SE CHANGE DANS YAMBA.**
**Deuxième refus de recette sur le même écran** (*« ne correspond pas aux pages de refontes
attendues »*, huit maquettes). Les sections étaient des **lignes grises** là où les maquettes
posent des **cartes** — vignette teintée, titre, valeur, pastille d'état. Rebâti.
Et le RIB se modifie **dans l'écran**, après trois réaffirmations : l'IBAN est tokenisé **sur
l'appareil**, le serveur reçoit un `btok_` et **refuse** tout corps portant des coordonnées.

> ⛔ **CE QUI ATTEND DERRIÈRE LA PORTE SUDO EST LE JETON, JAMAIS LA SAISIE.** Garder l'IBAN pour le
> renvoyer après le code e-mail le laisserait vivre dans l'état de l'app pendant la lecture d'un
> e-mail. *Ce qu'on n'a pas besoin de garder, on ne le garde pas.*
>
> 🔵 **ET JE N'AI PAS PU VOIR CET ÉCRAN.** Le simulateur démarre, Expo Go répond *« Project is
> incompatible with this version of Expo Go »* — macOS 13.7 plafonne Xcode à 15.2 / iOS 17.2, SDK 58
> veut plus récent. **La recette ne peut se jouer que sur l'iPhone de l'utilisateur**, et c'est la
> neuvième fois d'affilée que cet écran est livré sans avoir été vu.
>
> ⬜ **Nommé, pas fait** : l'import PDF d'un RIB (R77.10, bloqué — les deux voies défont la
> propriété de sécurité du lot) et le `routingNumber` hors SEPA (R77.11).

**TROISIÈME RECETTE, 05:07 — et c'est le PREMIER REGARD RÉEL en neuf lots** (captures d'un iPhone
de l'utilisateur). L'écran ressemble enfin aux maquettes. Quatre défauts corrigés dans la même PR :
le **chevron était deux flèches ⇅** (`echanger` = *permuter* ; la réponse était dans `Accordeon`),
« aucun en cours » écrit **deux fois**, zéro dit **trois fois** dans la carte dominante, le repli
du prestataire **hors de toute carte** — plus le rythme entre blocs (*« tout est trop serré »* :
onze blocs, zéro `gap`).

> ⛔ **ET LE RIB ÉTAIT INVISIBLE POUR UNE RAISON QUI N'ÉTAIT PAS LA BONNE.** L'écran disait
> « la saisie n'est pas possible sur cet appareil » — **juste pour le membre, faux pour le
> développeur**. Mesuré sur le **paquet servi** : `EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY` valait
> `undefined`, parce que Metro avait été lancé par `cd apps/mobile && npm start` et qu'**Expo ne
> lit les `.env` que du dossier du projet**. `npx nx start @yamba-app/mobile` l'injecte — vérifié
> dans les deux sens. *Une commande documentée n'est pas une commande suivie.*
>
> ⬜ **Reste à voir** : avec la clé, `@stripe/stripe-react-native` doit encore être chargeable —
> **Expo Go ne contient pas ce module natif**. Si le repli persiste, il faut un build dev-client /
> EAS. Le message de développement le dira maintenant.
>
> ℹ️ **La roue dentée flottante n'est pas à nous** : aucun composant du dépôt ne la dessine, c'est
> la bulle du menu développeur d'Expo. R77.7 l'avait inscrite comme un défaut — elle sort.

---

**Mise à jour précédente : 18/12/2026 (101) — R74 : L'HEURE D'UN MESSAGE, VUE À L'ÉCRAN.**
Retour de recette sur **iPhone physique et web**. ⛔ **Ce n'était pas une régression** : l'heure exacte
n'a jamais été permanente sous une bulle — c'est **D173**, et **R07.6** le demandait. Le propriétaire a
regardé l'écran et tranché autrement. **D354 renverse D173**, et le renversement est **écrit**.

> ⚠️ **Et la pile tourne** : six services `ok`, site sur `192.168.1.155:3000`, Expo sur
> `exp://192.168.1.155:8081`. ⛔ **Les e-mails partent par Gmail** (`EMAIL_PROVIDER=smtp`) et Stripe
> est en mode réel-de-test — ce n'est **pas** Mailpit ni le fournisseur `fake`.

---

**Mise à jour précédente : 18/12/2026 (100) — R71 (#800) : `scripts/` N'A PLUS AUCUNE DETTE LOURDE.**
Les **deux** scripts qui nourrissent un contrôle requis ont désormais leurs fiches — R70 pour
`check-i18n-messages.mjs`, R71 pour `generate-openapi.ts`. **`scripts/` : 0 → 51 fiches en une
journée.**

> ⚠️ **ET J'AI ENCORE NOMMÉ UN ÉCART TROP FORT, PUIS CORRIGÉ PAR LA MESURE.** J'ai écrit que la CI
> « ne verrait jamais » un câble croisé dans `TARGETS` ; injecté pour de vrai, **elle le voit**
> (−2 339 lignes). Ce qu'elle ne voit pas est l'**état d'après** : commettre le câble **avec** le
> fichier régénéré rend le diff vide pour toujours.
> **Un diff garde une TRANSITION, jamais un ÉTAT.**

---

**Mise à jour précédente : 18/12/2026 (99) — R70 (#798) : LA GARDE DE R68 ÉTAIT UN DOUBLON, ET PLUS FAIBLE.**
Trouvé **en autonomie**, en soldant la dette que R66 avait nommée le matin : `check-i18n-messages.mjs`
— le contrôle **REQUIS** `i18n messages` — portait **déjà** la règle que R68 avait écrite huit heures
plus tôt. La fiche est **supprimée**, l'affirmation **corrigée dans quatre documents**, et le script
a enfin ses **11 fiches**.

> ⛔ **ET C'EST LA CINQUIÈME FOIS DE LA JOURNÉE QUE LE DÉPÔT AVAIT DÉJÀ LA RÉPONSE** — après R64 (sept
> lexeurs), R65 (le CSS), R67 (les sept imports partagés) et R69 (`axios` dans son caret). *La
> question n'est pas « comment la faire » mais « où est-elle déjà faite ».* **Et cette fois je l'ai
> commise APRÈS l'avoir écrite quatre fois** : ce qui empêche la répétition n'est pas la mémoire,
> c'est la structure — ici, `scripts/` n'était traversé par **aucun** harnais jusqu'à R66.

---

**Mise à jour précédente : 18/12/2026 (98) — R69 EST LIVRÉ (#796) : `npm audit` 55 → 45, ET LE § ④ EST VIDE.**
**Les SIX dettes de code du § ④ sont soldées.** Et la dernière a trouvé ce que son propre énoncé
cachait : **douze avis hauts sur `axios`**, le client HTTP de toutes les pages.

> ⛔ **CINQ DES SEPT ÉNONCÉS DU § ④ ÉTAIENT INEXACTS.** `UserProfileView` était **close**, « `leaflet`
> importé par zéro fichier » était **faux**, l'obstacle de `outbox-retention` **n'existait pas**,
> « ≈ 40 libellés » en nommait **479**, et « les 20 modérées de la chaîne `glob` » en cachait **47**
> venant de **dix** causes — dont `axios`, **jamais nommé**.
> *Une dette écrite se remesure avant d'être crue* — cinq fois sur sept, en une journée.

---

**Mise à jour précédente : 18/12/2026 (97) — R68 EST LIVRÉ (#794) : « DEVENIR VOYAGEUR » PASSE EN next-intl.**
**Cinq dettes du § ④ soldées dans la journée.** Il n'en reste qu'**une** de code — la chaîne `glob`
sous jest — et c'est une migration.

> ⛔ **QUATRE DES SEPT DETTES DU § ④ ÉTAIENT MAL ÉCRITES**, et la cinquième sous-estimait son objet de
> douze fois : `UserProfileView` était **close**, « `leaflet` importé par zéro fichier » était
> **faux**, l'obstacle de `outbox-retention` **n'existait pas**, et « `CarrierOnboardingWizard`,
> ≈ 40 libellés » nommait **un** fichier sur **36** (**479** ternaires).
> *Une dette écrite se remesure avant d'être crue* — cinq fois sur sept, aujourd'hui.

---

**Mise à jour précédente : 18/12/2026 (96) — R67 EST LIVRÉ (#792) : LA PURGE D'OUTBOX N'A PLUS QU'UN DOMICILE.**
**Quatre dettes du § ④ soldées dans la journée** (le dépouilleur, `leaflet`, `scripts/`, les deux
copies). Il reste **deux** dettes de code, et toutes deux sont des migrations.

> ⛔ **TROIS DES SEPT DETTES DU § ④ ÉTAIENT MAL ÉCRITES.** `UserProfileView` était **close**,
> « `leaflet` importé par zéro fichier » était **faux**, et l'obstacle que `outbox-retention.cron.ts`
> écrivait contre sa propre factorisation (*« il faudrait déplacer `cutoffFor`, le battement et le
> catalogue »*) **n'existait pas** : les sept imports du fichier étaient déjà partagés.
> *Un obstacle écrit sans être mesuré est un obstacle qu'on invente.*

---

**Mise à jour précédente : 18/12/2026 (95) — R65 ET R66 SONT LIVRÉS (#790) : DEUX DETTES DU § ④ SOLDÉES.**
`leaflet` sort du dépôt (**et la dette écrite était FAUSSE** : `global.css` l'importait), et la CI
joue enfin les fiches de `scripts/`. Reste **une seule** dette de code au § ④.

> ⛔ **DEUX DES SEPT DETTES DU § ④ ÉTAIENT MAL ÉCRITES, ET C'EST LA LEÇON DE LA JOURNÉE.**
> « `UserProfileView` » était **close depuis D110**, « `leaflet` importé par zéro fichier » était
> **faux** — le paquet était importé par `global.css:1`, et le retirer seul aurait cassé le build des
> deux fronts. *Une dette écrite se remesure avant d'être crue.*

---

**Mise à jour précédente : 18/12/2026 (94) — R64 EST LIVRÉ (#788) : LE DÉPOUILLEUR N'A PLUS QU'UN DOMICILE.**
La dette du § ④ disait « 40 fiches ». Elle en portait **189**, sous **vingt-deux noms** — et le dépôt
portait déjà la bonne version **en sept exemplaires**, pendant que mon premier jet documentait son
absence. **205 fiches importent désormais le module**, −442 lignes, zéro ligne de produit.

> ⛔ **LA TROUVAILLE QUI JUSTIFIE LE REGROUPEMENT À ELLE SEULE** : les sept lexeurs du dépôt portaient
> **le même défaut latent** (`/filename="([^"]*)"/` ouvre une chaîne jamais refermée, et plus rien
> n'est dépouillé après), et **aucune de leurs fiches ne le montrait — chacune ne lit que SES
> fichiers**. *Un défaut latent dans sept copies est un défaut qu'aucune ne révèle.*

---

**Mise à jour précédente : 18/12/2026 (93) — R41.6 ET R55.1 ⑤ SONT LIVRÉS, RIEN EN VOL.**
Six PR fusionnées cette nuit : #781 (R41.6 ① ②), #782 (③), #783 (⑥), #784 (④), #785 (handoff),
**#786 (R55.1 ⑤ — les trois pages)** — **chacune 21/21 contextes requis verts, confrontés par nom**
(23 joués), branche supprimée après avoir croisé les **quatre signaux**. D248 → **D346**.

> ⚠️ **ET LA CI A DIT CE QUE MON LOCAL AVAIT TU** (#786) : `Tests unitaires (user-ui)` a rougi sur
> `sections-datees` alors que le site passait chez moi — **mon exécution locale datait d'AVANT le
> dernier chapitre ajouté**, et le cache Nx servait son verdict. `--skip-nx-cache` l'a montré en dix
> secondes. *Un vert local obtenu avant la dernière modification n'est pas un vert.*

---

# ▶︎ PAR OÙ REPRENDRE — À LIRE EN PREMIER

> Ce bloc existe parce que le reste de ce fichier dit **ce qui s'est passé**, et qu'une reprise a
> besoin de **ce qui vient**. *Un handoff qui raconte sans ordonner oblige à relire quarante pages.*

## ⓪ L'état de la pile, en trois lignes

| | |
|---|---|
| `dev` | propre, **rien en vol**, aucune branche locale ni distante hors `dev` / `main` |
| dernier commit | `b58b4564` — **#802 OUVERTE, 21/21 requis VERTS, confrontés par nom, en attente de FUSION** (le geste a été refusé à l'outil deux fois : il revient au propriétaire) |
| plateforme | **10 349 fiches / 580 suites** · dont **`admin-ui` 110 / 7, de ZÉRO ce matin** (R75.1, R73.2 ① et ②) · scripts **90** (51 ce matin — R73.4 puis R75.2) · `npm audit` **45** (0 critique, **4 hautes**) · typecheck **12/12** (c'était 11) · builds des fronts **2/2** |
| la CI | **21 requis, 24 joués** depuis R66 — le nouveau `Fiches des scripts (node --test)` est **joué et PAS REQUIS**, comme `Tests unitaires (api-gateway)` depuis A227 |
| les branches | `chore/r74-lheure-dun-message` **poussée, PR #802 ouverte** · `chore/r72-1-le-code-mort-du-tunnel` **jamais poussée — R74 la CONTIENT** (`merge-base --is-ancestor` le dit) · `chore/r73-backoffice-au-backlog` **locale, à rebaser après la fusion de #802** |

> ⛔ **Deux lignes « plateforme » se contredisaient ici** — celle-ci disait « 10 185 / 571 » et « `npm audit` 55 » trois lignes sous « 10 244 / 574 » et « 45 ». *Deux chiffres contradictoires dans un même paragraphe coûtent plus qu'un chiffre absent : ils font douter des deux* (D225). La périmée est **remplacée**, pas doublée.

> ⚠️ **deal-service a rendu 15 rouges dans un `run-many --all` et **71/71 · 1 095/1 095 vert joué
> seul**, sans cache. C'est un artefact de parallélisme sur cette machine (MBP 2017), pas du lot :
> la CI joue chaque projet dans son propre job. *Un rouge se rejoue isolé avant d'être cru.*

⚠️ **`git status` montre huit entrées non suivies, et elles sont NORMALES** : les six
`apps/*/AGENTS.md` et `apps/*/CLAUDE.md` (réécrits par `next dev`), `apps/yamba-logo-kit/` et
`docs/YAMBA-PROCESSUS-ARGENT.pdf`. **Ne jamais faire `git add apps/<app>` nu** — payé deux fois le
19/09. *Pathspecs explicites, toujours.*

## ① CE QUE L'UTILISATEUR A DEMANDÉ ET QUI N'EST TOUJOURS PAS LIVRÉ

> ### ⚠️ 18/12/2026, SOIR — **LA COLONNE S'EST RE-REMPLIE, EXACTEMENT COMME SON AVERTISSEMENT LE DISAIT.**
> Elle était vide ce matin (**R41.6** #781 → #784 et **R55.1 ⑤** #786 livrées). **R73 l'occupe
> désormais** : le chantier back-office est **inscrit et pas commencé**.
>
> *L'avertissement « une colonne vide se re-remplit » a tenu douze heures.* Il est gardé tel quel,
> parce qu'il a eu raison : **c'est une prévision vérifiée, pas une formule.**

| # | la demande, dans ses mots | où |
|---|---|---|
| 🔵 | **R75 — « il me manque une visualisation de type Grafana »**. ✅ **R75.1 LIVRÉ (D358)** : vue **« Comparer »** (toutes les mesures sur UNE échelle), forme **« Barres »**, et ⛔ **le HARNAIS du back-office ouvert — 47 fiches là où `admin-ui` en avait ZÉRO**, le dernier des trois fronts. ⛔ **Le lot s'écarte de ce qu'il proposait** : pas de bibliothèque de graphiques — les quatre candidates acceptent React 19, mais **le harnais ne rend aucun composant**, donc elles auraient mis tout le dessin dans du code non gardé. La géométrie sort dans `lib/graphiques.ts` (pur). ⚠️ **PERSONNE n'a vu ces deux écrans** — d'où 🔵. **R75.2 (Metabase lecture seule) attend R73.4 (sauvegarde)** | backlog § R75 + **D358** |
| 🟡 | **R73 — Back-office et supervision**. ✅ **LE VERDICT EST RENDU (D357)**, prix relevés sur les sites officiels le 18/12 : **① l'interface d'admin — GARDER `admin-ui` et le consolider, ne PAS basculer** (à 7 opérateurs, toutes les offres gratuites s'arrêtent à 5 : Retool ≈ **564 €/an**, Appsmith ≈ **$1 260/an**, React-Admin et Refine MIT mais **les quatre font REFAIRE les 25 pages**) ; **② la supervision — OUI un outil, mais PAS Datadog** (facturé à l'hôte et au Go, **1 jour** de rétention gratuite ; l'hébergement UE existe pourtant — EU1 Allemagne). ⛔ **D357 CORRIGE D356**, qui concluait « refonte totale » : *la mesure disait mal GARDÉE, pas mal ARCHITECTURÉE*. **Aucun abonnement recommandé.** Trois lots proposés, tous en attente de validation : consolider `admin-ui` (harnais + types générés + fiche des 47 libellés), unifier la journalisation (`pinoHttp` sur gateway, auth et trip), ouvrir la **sauvegarde** — ⛔ *le trou le plus grave, et il ne coûte rien à ouvrir* | backlog § R73 + **D355 → D357** |
| ① | ✅ **R41.6 EST COMPLET ET FUSIONNÉ** — ① ② (#781), ③ (#782), ⑥ (#783), ④ (#784). **Il ne reste que la RECETTE**, et elle a un enjeu : un **parcours réparé** à regarder — **accepter une demande depuis le téléphone**, qui rendait 400 depuis le 27/11 | backlog § R41.6 |
| ② | ✅ **R55.1 ⑤ EST LIVRÉ (#786)** — les trois pages existent, les trois liens sont rallumés, et les huit étapes n'ont plus qu'un domicile. **Deux choses t'attendent** : ⛔ **valider le contenu** (*je propose, tu valides*) et ⛔ **décider du rythme du blog** — sans rythme, le libellé devient « Guides » en une ligne | backlog § R55.1 |

## ② CE QUI EST BLOQUÉ, ET PAR QUI — ne pas le reprendre en attendant

| # | bloqué sur | conséquence |
|---|---|---|
| ① | **l'accès à l'aperçu privé** React Native **et** un *development build* (`expo-dev-client` + EAS) | **R62 lot 6** (le parcours Stripe sur le téléphone) — le seul des six qui reste |
| ② | **trois réglages du Dashboard Stripe** : image de marque, pays d'inscription, informations publiques | *« R62 ok » autorise le code, pas le Dashboard* |
| ③ | **le point de terminaison webhook du Dashboard** doit **écouter les comptes connectés** | **le code du lot 4 (#774) est juste et ne reçoit rien** tant que ce n'est pas coché |
| ④ | **la règle de protection des versements** après un changement de RIB récent (délai ? vérification ?) | *le schéma porte déjà `bankAccountChangedAt`, il ne manque que la règle* — **aucun code ne la devinera** |
| ⑤ | **les neuf données société** (R57.1) | les mentions légales restent incomplètes |
| ⑥ | **la migration** Nx / Prisma / `nodemailer@10` | ⚠️ **deux des trois seraient des RÉTROGRADAGES** (`@nx/js@22.7.12` contre 23.2.0, `prisma@6.12.0` contre 6.19.3) — c'est une décision, pas une passe |
| ⑦ | **cocher `Tests unitaires (api-gateway)`** dans la protection de branche | il est joué depuis A227 et ne bloque rien |
| ⑧ | **cocher `Fiches des scripts (node --test)`** dans la protection de branche | joué depuis R66 (18/12) et ne bloque rien — *un job ajouté à `ci.yml` ne devient jamais requis tout seul* |
| ⑭ | ⛔ **l'utilisateur Atlas en LECTURE SEULE** pour le décisionnel (R75.2) | les **4 vues** sont définies et gardées par **30 fiches** ; il manque un rôle portant `find` sur **les vues seules** — jamais sur les sources, jamais le compte applicatif. Et **Metabase n'est pas démarré** : ce poste plafonne Docker à 2 CPU / 4 Go, et *on ne se contredit pas d'un lot à l'autre* — un service de plus attend que la sauvegarde soit soldée |
| ⑫ | ⛔ **le PALIER du cluster Atlas** (M0 / Flex / dédié) | il se lit sur la **console Atlas**, pas dans le dépôt, et il décide de tout le domaine 5 : **M0** n'a qu'une sauvegarde **facturée en private preview** (4 jours, et **mise en pause du cluster après 30 jours d'inactivité**) · **Flex** en a une non désactivable (8 jours) · **seul le dédié** restaure à l'instant près. *On ne conclut pas à une absence de sauvegarde à partir d'une absence de code* |
| ⑬ | ⛔ **l'EXERCICE DE RESTAURATION** | `mongodump` et `mongorestore` sont **absents de ce poste** (« MongoDB Database Tools », non installés avec le serveur) : la copie et la restauration **n'ont pas été jouées**. *Tant qu'on n'a pas restauré, on ne sait pas si l'on a une sauvegarde* — c'est le vrai livrable du domaine, et il te revient |
| ⑪ | **cocher `Tests unitaires (admin-ui)`** dans la protection de branche | joué depuis R75.1 (18/12) et ne bloque rien. **Troisième job dans ce cas** avec `api-gateway` (A227) et `Fiches des scripts` (R66) — *un job ajouté à `ci.yml` ne devient jamais requis tout seul* |
| ⑨ | ✅ **LEVÉ le 18/12 au soir** — la liste des douze domaines de R73 | *« décide en tant qu'expert »* : ce n'était pas une attente, c'était une **délégation**. Tranchée et gravée (**D355**), avec l'état de chacun **mesuré** |
| ⑩ | **la FUSION de #802** | le geste `gh pr merge --squash` a été **refusé à l'outil deux fois** ce soir. La PR est **verte (21/21 requis, par nom)** et `MERGEABLE · CLEAN` — il ne manque que le geste |

## ③ LA RECETTE — rien de la nuit du 16 au 17 n'a été vu à l'écran

**Onze lots couverts par des fiches, zéro œil.** Ce qu'il faut pour les regarder :

| lot | ce qu'il faut |
|---|---|
| **R62 lots 2 et 5** (RIB, activation) | une **clé publiable Stripe** dans `.env` (`NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`) + un compte Voyageur |
| **R62 lots 3 et 4** (webhooks, alerte) | `stripe listen --forward-to localhost:6003/webhooks/stripe` **et** un compte connecté de test dont on change le RIB |
| **R62 lot 3** (l'e-mail) | **Mailpit** |
| **R61.1 / D340** (notification du fil direct) | ⚠️ **Redpanda** — sans broker, le relais ne publie pas et **aucune `Notification` n'apparaît** |
| **R48.2 ②** (une seule tuile) | les **quatre** zones de dépôt de photos |
| ⛔ **R41.6 ⑥ — LE PARCOURS RÉPARÉ** | **un compte Voyageur avec une demande EN ATTENTE, sur le téléphone.** C'est la recette la plus utile de la liste : elle vérifie un geste qui rendait **400** depuis le 27/11 |
| **R41.6 ① ② ⑥** (les documents) | rien — les six pages `/legal/*` s'ouvrent avec le seul front |

## ④ LES DETTES NOMMÉES, AVEC LEUR CHIFFRE

| dette | mesure |
|---|---|
| ✅ ~~le dépouilleur de commentaires fragile~~ | **CLOS par R64** (18/12). Le chiffre était faux de 149 : **189 fiches**, vingt-deux noms. **205 importent le module** |
| ✅ ~~les 20 modérées de la chaîne `glob`~~ | **CLOS par R69** (18/12) — et l'énoncé était faux deux fois : **47** modérées, **dix** causes racines, et `glob@14.0.9` **passe** (ni `test-exclude` ni `jest-config` ne s'en aperçoivent). ⛔ Reste `minimatch` (20 modérées), **essayé puis retiré** : il casse le build des six services |
| ✅ ~~`CarrierOnboardingWizard.tsx`~~ | **CLOS par R68** (18/12) — **46 clés** dans `carrier.json`, `isFr` de **56 à 5**. ⛔ Mais la dette nommait **un** fichier sur **36** : il reste **423 ternaires** ailleurs (`create-trip.copy.ts` 149, `dashboard.copy.ts` 142, `booking.copy.ts` 111) — **périmètre au propriétaire** |
| ✅ ~~deux copies d'`outbox-retention.cron.ts`~~ | **CLOS par R67** (18/12) — la **requête** vit dans `@packages/outbox/retention`, les deux **déclarations** de cron restent (A178 les lit textuellement) et sont **identiques à l'octet**, comparées par une fiche. ⛔ Et **l'obstacle que le fichier écrivait contre sa factorisation n'existait pas** |
| ➖ ~~`UserProfileView.tsx`~~ | ⛔ **CETTE DETTE N'EXISTAIT PLUS, ET ELLE ÉTAIT ÉCRITE ICI.** Vérifié le 18/12 : la ligne 48 porte bien `grid`, et le commit `19fd1db3` s'intitule *« une classe morte, pas une grille cassée »* — close depuis D110. *Une dette close qui reste écrite fait douter des six autres* |
| ✅ ~~**`apps/admin-ui` n'a aucun harnais de test**~~ — *promue (D356), ouverte (D358), **SOLDÉE** (D361), le 18/12* | **66 fichiers, 6 419 lignes, ZÉRO fiche**, ni `jest.config.ts` ni `tsconfig.spec.json`, **absente de la matrice de tests de `ci.yml`** — sur la surface où l'on rembourse, suspend et efface. **C'est A223/A224 jamais soldés pour le back-office.** ⚠️ **La dette était déjà écrite dans l'en-tête de `le-focus-ne-part-plus-sur-le-site.spec.ts`** et n'avait jamais été promue — *une dette écrite dans un en-tête de fiche est une dette que personne ne relit*. Chiffre qui tranche : **47 contre 47** — `ACTION_LABEL` miroite `ADMIN_ACTIONS` à la main, juste aujourd'hui, gardé par personne. **D357 a renversé D356 : on GARDE et on consolide.** ✅ **R75.1 a ouvert le harnais** (47 fiches, job `Tests unitaires (admin-ui)`, cible `typecheck` double). ✅ **ET R73.2 L'A SOLDÉE : 0 → 105 fiches**, chaque module pur couvert ou nommé, quatre défauts réels corrigés (dont un `RangeError` qui cassait le rendu). ✅ **Et R73.2 ② a soldé l'autre moitié** : les 397 lignes sont **CONFRONTÉES** aux cinq contrats par l'analyseur TypeScript (D362), ce qui a trouvé `skipped` — servi, non déclaré, **jamais affiché**. Avant ce lot : restent les types réécrits à la main (397 lignes contre 57 chemins OpenAPI), le miroir **47 contre 47** d'`ACTION_LABEL`, et les **15 fichiers** qui portent un calcul monétaire — c'est **R73.2**. *Un harnais ouvert n'est pas une dette soldée : c'est une dette qu'on peut enfin payer.* |
| ✅ ~~`leaflet`~~ | **CLOS par R65** (18/12) — et ⛔ **la dette était FAUSSE** : `global.css:1` faisait `@import "leaflet/dist/leaflet.css"` et portait six sélecteurs. Le paquet, l'import et le style mort sont sortis **ensemble** ; le retirer seul aurait cassé le build des deux fronts |
| ✅ ~~`scripts/`~~ | **CLOS par R66** (18/12) — contexte `Fiches des scripts (node --test)`, **31 fiches**, job sans `npm ci`. ⚠️ **Il reste à le COCHER** dans la protection de branche. Et le recensement nomme les **7 scripts sur 8** sans fiche, dont **deux qui nourrissent un contrôle requis** |

## ⑤ LES PIÈGES DE MÉTHODE QUI ONT MORDU CETTE SESSION — les relire avant de saboter une fiche

| # | |
|---|---|
| ① | ⛔ **`git checkout --` n'est pas une annulation, c'est un alignement sur le dépôt.** Sur un fichier **non suivi** il ne restaure RIEN, et `|| true` avale l'erreur. **Payé DEUX fois** (#775, puis #778 le lendemain). *Un sabotage se restaure par sa COPIE, et le retour en arrière se VÉRIFIE.* |
| ② | ⚠️ **Un découpage par `indexOf` doit viser une ancre qui n'existe qu'une fois** — trois fois mal ancré en deux lots (l'**import** au lieu de la branche, le premier `;` au lieu de la fin de déclaration) |
| ③ | ⚠️ **Toute fiche neuve : « lit-elle quelque chose hors du projet ? »** Sinon elle est resservie **verte depuis le cache** le jour où ce fichier bouge. `nx.json` déclare désormais `package.json`, `package-lock.json` et **`CLAUDE.md`** |
| ④ | ⚠️ **Un balayage de source DÉPOUILLE les commentaires**, et vise un **usage** et non une orthographe — sinon il rougit sur sa propre explication (sixième fois ce mois-ci) |
| ⑤ | ⛔ **Dans une passe de masse, un fichier qui ne s'ANALYSE plus n'est JAMAIS écrit.** Cette post-condition — et elle seule — a attrapé **six mutilations silencieuses** sur 145 fichiers (R64). *Un refus est une consigne ; un fichier mutilé est une chasse.* |
| ⑥ | ⛔ **Un lecteur de code à rebours qui franchit les blancs ne lit plus une expression, il lit une phrase** : il a produit `sansCommentaires(return source)` dans **146 fichiers d'un coup** (R64) |
| ⑦ | ⚠️ **Avant de croire une dette écrite, la MESURER** : sur les sept du § ④, une était close depuis des semaines et une autre fausse de 149 |

---

> ### ✅ R74 — L'HEURE D'UN MESSAGE, ET LA DATE DE SON GROUPE (D354, renverse D173)
>
> ### ⛔ CE N'ÉTAIT PAS UNE RÉGRESSION — ET LE DIRE EST LA PREMIÈRE PARTIE DU LOT
>
> L'heure exacte n'a **jamais** été permanente sous une bulle : c'est **D173**, écrit dans les deux
> fronts, et **R07.6** le demandait mot pour mot — *« heure exacte au appui long / survol »*. Le
> téléphone argumentait même le refus de montrer les deux.
>
> **Le propriétaire a regardé l'écran et a tranché autrement.** *Un effet d'interface ne se raisonne
> pas, il se REGARDE* (D98). *Un retour de recette qu'on qualifie de régression sans vérifier fait
> corriger un code juste.*
>
> ### LES DEUX ARBITRAGES, TRANCHÉS EN EXPERT SUR DEMANDE
>
> | # | la décision | l'appui |
> |---|---|---|
> | ① | **l'heure exacte SEULE** sous la bulle | WhatsApp, iMessage, Signal, Telegram datent **tous** chaque message : dans un fil on lit une **chronologie**, pas une fraîcheur. Le relatif **reste dans la liste des fils** — et une fiche dit **où il survit** |
> | ② | **l'année hors de l'année civile** | *« lundi 8 décembre » pour un message de l'an dernier est une date **FAUSSE**, pas incomplète* — et le fil direct n'a aucune fenêtre de fermeture |
> | ③ | **l'appui long garde son geste**, sans répéter l'heure | il porte la **date complète avec son année**, ce que « Aujourd'hui » masque. *Un geste, trois faits* (D206) |
>
> ### LA RÈGLE — CINQ PALIERS, UNE DÉCISION, DEUX COPIES À L'OCTET
>
> `aujourd'hui` · `hier` · **`jour de la semaine`** · `jour + date` · **`+ année`**
>
> `paliers-du-jour.ts` est **pur, zéro import**, dupliqué **octet pour octet** entre les fronts avec une
> fiche qui compare les fichiers — doctrine d'`instant-relatif.ts`, et pour la même raison : *un
> `import` au travers d'une frontière de projet est une dépendance de BUILD* (D93, **53,6 s** mesurées).
>
> ⚠️ **La frontière de semaine est écrite** : lundi, minuit, heure locale — *une frontière non écrite se
> décide trois fois différemment.* Et la comparaison se fait par **jour civil**, jamais par écart de
> millisecondes : `−86 400 000` répond « hier » pour un message d'il y a **23 h** qui peut être
> d'aujourd'hui.
>
> ### ⛔ DEUX DÉFAUTS QUE LE RETOUR NE NOMMAIT PAS
>
> | # | |
> |---|---|
> | ① | **le SITE n'a JAMAIS dit « Aujourd'hui »** — le téléphone si — et il ne portait **aucune clé** `thread.today` |
> | ② | l'étiquette était **RECOPIÉE** dans ses deux vues, dont une avec le commentaire *« une seule forme dans le produit »* — **faux depuis l'écriture de la ligne**. *On avait factorisé le REGROUPEMENT (R56.3) et laissé l'ÉTIQUETTE derrière* |
>
> **Un retour de recette ouvre un dossier plus large que son énoncé : on inventorie avant de corriger.**
>
> ### ✅ DEUX FICHES ONT ROUGI, ET ELLES GARDAIENT LA DÉCISION RENVERSÉE
>
> **Retournées, pas supprimées** : leur moitié durable — *les deux fronts disent la même chose* — est
> conservée. *Quand une règle est renversée, on retourne sa garde ; la supprimer ou la laisser rougir
> sont les deux mauvaises réponses.*
>
> ### ⚠️ ET UNE RÈGLE QU'ON NE PEUT PAS VOIR EST UNE RÈGLE QU'ON CROIT SUR PAROLE
>
> `seed-deals.ts` date ses messages à J−1 et J−2 : **quatre paliers sur cinq ne s'y voient jamais.**
> `seed-paliers-du-jour.ts` en pose un par palier, imprime la date **locale** et le palier attendu, et
> **nomme ce qu'il ne peut pas couvrir** — lu un **lundi** ou un **mardi**, le palier « jour de la
> semaine » n'existe pas. *Un jeu d'essai qui ne couvre pas tout doit nommer ce qui manque.*
>
> ⚠️ **Piège payé** : `toISOString()` affiche en **UTC**, donc un minuit local s'imprime **la veille** —
> de quoi douter d'un calcul juste. La règle, elle, compare en local de bout en bout (aller-retour
> vérifié), et les traces impriment des dates **locales**. La confrontation finale **seed ↔ règle
> (5/5)** passe par `tsx` sur le **vrai** module : un premier jet dépouillait le TypeScript à la main et
> **éprouvait une copie mutilée**.
>
> **Chiffres** : `paliers-du-jour` **22** · `etiquette-du-jour` **17** · user-ui **2 063 → 2 102 / 124**
> · mobile **4 788 → 4 790** · typecheck **11/11** · miroir i18n parfait · build du site vert.
>
> 🔵 **Vu à l'écran** par le propriétaire, web et iPhone physique, jeu d'essai en base.

> ### ✅ R71 — LES CINQ CONTRATS NE SE CROISENT PAS (#800, D353)
>
> | | |
> |---|---|
> | ce que `Contrats OpenAPI` attrape | toute dérive de **SORTIE** — il régénère et diffe |
> | ce qui lui échappe | ① un **service oublié** dans `TARGETS` (jamais réécrit, donc jamais divergent) · ② un **câble croisé** |
> | la garde | **trois listes** (services ↔ `TARGETS` ↔ fichiers **suivis par git**) + **l'artefact qui se nomme** |
>
> ### ⚠️ ET J'AI NOMMÉ L'ÉCART TROP FORT, PUIS CORRIGÉ PAR LA MESURE
>
> J'avais écrit que la CI **ne verrait jamais** un câble croisé. **Injecté pour de vrai :**
>
> ```
> apps/deal-service/openapi.json | 398 insertions(+), 2339 deletions(-)
> ```
>
> Le contrat de `deal` étant déjà commité, l'écraser produit un diff énorme et le contrôle requis
> échoue. *Un écart nommé trop fort reste une affirmation fausse* — **corrigée dans l'en-tête de la
> fiche, pas défendue.**
>
> Ce qu'il ne voit pas est l'**ÉTAT D'APRÈS** : commettre le câble **avec** le fichier régénéré rend
> chaque passe déterministe, le diff **vide**, et la CI **verte pour toujours** avec le contrat d'un
> service à la place d'un autre.
>
> > **Un diff garde une TRANSITION, jamais un ÉTAT.** Il dit « cela vient de changer », jamais « cela
> > est juste ». *Un contrôle déterministe sur une sortie fausse certifie la faute, dès la deuxième
> > exécution.*
>
> ### LE DÉTAIL QUI PORTE LA FICHE
>
> `name` et `out` sont capturés **dans le même objet** : *deux captures séparées perdraient
> précisément l'appariement qu'on veut éprouver.* Et le tri de D327 est gardé **deux fois** — la règle
> dans le script, **et son résultat sur le disque** : *une règle vaut par son résultat.*
>
> ### ⚠️ ET LE RECENSEMENT A MORDU UNE TROISIÈME FOIS, PUIS A CHANGÉ DE NATURE
>
> `generate-openapi.ts` était la **seconde** des deux dettes lourdes. Sa liste devenue **vide**, la
> fiche « toute dette lourde restante est NOMMÉE » aurait bouclé sur rien — *vert pour la pire des
> raisons.* Elle exige désormais l'**inverse** : qu'aucune exception ne porte plus ce mot.
>
> > **Quand une garde n'a plus d'objet, on change sa NATURE — on ne la laisse pas boucler sur rien.**
>
> **Chiffres** : `generate-openapi.test.mjs` **9** · scripts **42 → 51** (**0 ce matin**) · les huit
> projets Nx **inchangés** (10 203) · typecheck **11/11** · **zéro ligne de produit**.

> ### ⛔️ R70 — LA GARDE DE R68 ÉTAIT UN DOUBLON, ET PLUS FAIBLE (#798, D352, corrige D350)
>
> | | |
> |---|---|
> | ce que R68 affirmait | *« aucun des 24 contrôles ne garde l'existence des clés »* |
> | la mesure | ⛔ **FAUX** — le contexte **REQUIS** `i18n messages` porte **cinq règles**, dont la **règle 5** : *« clé absente de toutes les locales »* |
> | le contre-essai | une clé inventée → `✗ [source] clé absente de toutes les locales : carrier.onboarding.cetteCleNExistePas` |
>
> ### ⛔ ET LA COPIE ÉTAIT PLUS FAIBLE SUR QUATRE POINTS
>
> | critère | le contrôle requis | la copie de R68 |
> |---|---|---|
> | deux `t` dans un fichier | ✅ résout **par PORTÉE**, renonce pour la **variable** ambiguë | ⛔ **écarte le fichier entier** |
> | `t.rich("clé")` | ✅ | ⛔ |
> | préfixe concaténé `t("cat." + x)` | ✅ ignoré | ⛔ non traité |
> | la carte des namespaces | ✅ **et son en-tête l'explique** | ✅ après **trois jets et 201 faux positifs** |
>
> **Une garde plus faible qui double une garde requise ne protège rien : elle rassure.** Supprimée.
>
> ### ⚠️ POURQUOI JE NE L'AI PAS VUE
>
> `scripts/` **n'est dans les `roots` d'aucun projet Nx** : son code ne remonte dans aucune recherche
> faite depuis `apps/`, et **aucun contrôle ne jouait ses fiches jusqu'à R66, le matin même**. *Un
> dossier qu'aucun harnais ne traverse est un dossier qu'on cesse de lire.* R66 l'a rendu visible assez
> tôt pour que R70 existe, **pas assez pour éviter R68**.
>
> ### ✅ ET LA DETTE DE R66 EST SOLDÉE POUR DE BON — 11 FICHES
>
> Jouées **de bout en bout dans un arbre FABRIQUÉ** : *on ne refactorise pas une garde requise pour la
> rendre testable.* Deux pièges payés — ① **l'arbre doit porter tout ce que la garde LIT** (le contrat
> `BOOKING_EVENT_TYPES`, absent, la faisait **jeter** avant tout rapport : six fiches rouges pour cette
> seule raison) ; ② **un arbre jouet ne peut PAS être vert** (le plancher de la règle 5 exige 200 clés),
> donc chaque fiche demande *« ce problème-ci est-il rapporté ? »*, jamais *« la sortie est-elle
> vide ? »*.
>
> ⚠️ **Et mon recensement de ce matin a mordu deux fois**, exactement comme conçu : l'exception devenue
> périmée, puis la fiche qui en réclamait encore une. *Une fiche qui exige qu'une dette reste écrite
> empêche de la solder* — troisième fois, et cette fois par une garde écrite pour ça.
>
> **Chiffres** : `check-i18n-messages.test.mjs` **11** · scripts **31 → 42** · user-ui
> **2 070 → 2 063 / 121** · les sept autres **inchangés** · typecheck **11/11** · **zéro ligne de produit**.

> ### ✅ R69 — LA PASSE QUE « LA CHAÎNE glob » CACHAIT (#796, D351)
>
> | | l'écrit | la mesure |
> |---|---|---|
> | modérées | *« les **20** de la chaîne `glob` »* | **47** |
> | causes | *« elles viennent **toutes** de `glob` »* | ⛔ **DIX** |
> | les hautes | *« familles Nx et Prisma plus `nodemailer@10` »* | ⛔ **`axios` n'y était pas nommé, et il en porte DOUZE** |
>
> ### ⛔ LA TROUVAILLE N'EST PAS `glob`, C'EST `axios`
>
> Dépendance **DIRECTE** du site, installée en **1.18.1**, vulnérable jusqu'à 1.19.0 — **SSRF**
> (`maxRedirects: 0` non appliqué par l'adaptateur `fetch`), **injection d'en-têtes**, pollution de
> prototype, contournement de proxy et de DNS. **Et 1.22.0 était publié, dans le caret déclaré.**
>
> Pourquoi il est resté invisible, et c'est **le piège écrit trois paragraphes plus haut dans le même
> fichier** : `axios` est aussi une dépendance de `nx@23.2.0`, **qui l'épingle à l'exact**, donc npm
> rapporte `fixAvailable: { name: "@nx/js", version: "22.7.12", isSemVerMajor: true }` — un
> **rétrogradage de Nx**. *Le drapeau tombe sur le PARENT, pas sur le remède*, et un `npm ls axios` le
> disait en une seconde.
>
> > **Un chiffre périmé se corrige ; un CADRAGE périmé désarme.** Celui-ci concluait « les hautes sont
> > des rétrogradages Nx » et faisait passer à côté de douze avis sur le client HTTP de **toutes les
> > pages**, pendant des mois. Le cadrage de `CLAUDE.md` est corrigé, pas seulement son chiffre.
>
> ### ⛔ `glob` ÉTAIT ANNONCÉ HORS DE PORTÉE, ET IL NE L'ÉTAIT PAS
>
> *« ≥ 14.0.6 est MAJEUR, hors de portée sans casser jest »* — **mesuré : 14.0.9 passe.** Les huit
> batteries, les huit builds et la fumée sont verts, et ni `test-exclude` (`^10.4.1`) ni `jest-config`
> (`^13.0.6`) ne s'en aperçoivent. *Un obstacle écrit sans être mesuré est un obstacle qu'on invente* —
> **quatrième fois de la journée.**
>
> ### ⛔ MAIS `minimatch` A ÉTÉ ESSAYÉ, MESURÉ, PUIS RETIRÉ — ET C'EST LE BUILD QUI A TRANCHÉ
>
> Il fermait **vingt modérées de plus** (45 → 25) et cassait le build des six services :
>
> ```
> NX   minimatch_1.minimatch.makeRe is not a function
> ```
>
> Six versions dans l'arbre, et des consommateurs qui demandent `^3.0.4` et `^5.0.1`, où `makeRe` est
> une propriété de l'export par défaut. **Un contournement qui unifie une version unifie aussi une
> API.**
>
> ⚠️ **Et les fiches ne l'ont pas vu** : les **10 211** étaient vertes avec l'override en place, parce
> que jest charge sa propre copie. *Un harnais vert n'est pas un bundle construit* — le frère de *un
> build vert n'est pas un service démarré* (06/09). **Le retrait est écrit dans la garde**, avec
> l'erreur exacte : *une tentative abandonnée sans trace est une tentative qu'on refera.*
>
> ### CE QUI RESTE EST UNE MIGRATION, ET ELLE EST NOMMÉE PAQUET PAR PAQUET
>
> | paquet | pourquoi il reste |
> |---|---|
> | `nodemailer` 9 → **10** | majeur sur le **mailer transactionnel** : 12 avis, mais une API à éprouver sur quinze gabarits |
> | `effect` 3 → **4** | tiré par **Expo** — **toute la branche 3 est vulnérable**, aucune issue en portée |
> | `css-what` → **8** | tiré par **svgo**, majeur depuis 6 **et** 7 |
> | `minimatch` | ci-dessus : 20 modérées contre le build des six services |
> | le **rétrogradage de Nx** | doctrine permanente — *jamais `npm audit fix --force`* |
>
> **Chiffres** : `npm audit` **55 → 45** (modérées 47 → 41, **hautes 8 → 4**) · cinq `overrides` neufs,
> chacun **avec sa raison écrite** · `contournements-de-dependances` **19 → 24** · user-ui
> **2 065 → 2 070 / 122** · les sept autres **inchangés** · `npm ci --dry-run` **exit 0** · typecheck
> **11/11** · **builds 8/8** · **smoke 6/6**.

> ### ✅ R68 — « DEVENIR VOYAGEUR » LIT SES LIBELLÉS DANS next-intl (#794, D350)
>
> | | |
> |---|---|
> | l'étendue écrite | *« `CarrierOnboardingWizard.tsx`, ≈ 40 libellés »* — **un** fichier |
> | l'étendue mesurée | **36 fichiers**, **781** occurrences d'`isFr`, dont **479 ternaires de libellé** |
> | ce que le lot fait | **le fichier demandé** : 46 clés dans `carrier.json`, `isFr` **56 → 5**, le fichier **694 → 629** lignes |
> | ce qu'il nomme | les **35 autres** avec leur chiffre — *réduire le périmètre d'une demande est une faute ; l'élargir sans le dire en est une autre* |
>
> ### ⛔ QUATRE CLÉS MORTES, DONT UNE QUE J'ALLAIS CRÉER
>
> `carrier.json` portait déjà **trois** clés `onboarding.*` — domaine **chargé** par `request.ts`, **lu
> par personne** — et deux avaient un libellé **périmé** (« Profil » contre « **Ton profil** »,
> « Paiements » contre « **Paiement** »). *Une clé morte n'est pas une clé gratuite : elle porte un
> libellé que la migration adopterait en silence.* La migration part des chaînes **vivantes**.
>
> Et `stripeSkip` n'est rendue **nulle part** (le bouton affiche `finishLater`, même texte) : mon
> premier dictionnaire la portait. **47 → 46.** *On ne migre pas une clé qu'on ne rend pas* — sans quoi
> le lot écrit la dette qu'il dénonce.
>
> ### CE QUI N'ENTRE PAS DANS UN DICTIONNAIRE DE LANGUE
>
> `bioLimit` et `bioMinLength` sont des **nombres consommés** : ils retournent au module
> `profil-voyageur`. *Un nombre dans un dictionnaire de langue est un nombre qu'un traducteur peut
> casser.* Les trois bornes des messages d'erreur passent en **paramètre ICU**, alimenté depuis le même
> module — *un front qui recopie une borne ment le jour où elle change.*
>
> ### ✅ DEUX FICHES EXISTANTES ONT ROUGI, ET LES DEUX AVAIENT RAISON
>
> | fiche | la réponse |
> |---|---|
> | « les trois libellés neufs existent dans les DEUX langues » | elle lisait le **composant** (D149) ; elle lit désormais **les deux dictionnaires** — ce que le lecteur recevra. Elle y **gagne** |
> | ⛔ « la dette d'i18n de cet écran est écrite, pas tue » | **SUPPRIMÉE, pas reconduite.** Elle exigeait la chaîne « DETTE NOMMÉE » et est partie au rouge le jour où la dette a été payée. *Une fiche qui rougit pour une BONNE nouvelle garde un état, pas une règle* (R55.1 ⑤) — **une dette soldée dont la mention reste exigée empêche de la solder** |
>
> ### ⛔️ LA « GARDE QUI MANQUAIT » NE MANQUAIT PAS — CORRIGÉ LE 18/12 PAR R70
>
> Ce bloc affirmait : *« Aucun des 24 contrôles ne le dit […] le miroir FR/EN compare les dictionnaires
> entre eux »*. **C'est FAUX.** Le contexte **requis** `i18n messages (parse + miroir FR/EN)` porte
> **cinq règles**, et sa **règle 5** s'appelle *« clé absente de toutes les locales »*. Contre-essai
> joué : une clé inventée le fait rougir, nommément. **`cles-servies.spec.ts` était un doublon, et
> plus faible sur quatre points — elle est SUPPRIMÉE (R70).** Ce qui suit est conservé pour la leçon
> du détecteur, pas pour la conclusion.
>
> Une clé **absente** ne casse rien : elle fait **lire le chemin de la clé** au visiteur (famille D83).
>
> | jet | ce qu'il annonçait |
> |---|---|
> | ① | **201** clés absentes — deux `const t` de **portées différentes** partagent leur nom, la table garde la dernière |
> | ② | **54** — **le namespace n'est pas le nom du fichier** (`trip-detail.json` → `tripDetail`) |
> | ③ | **0** — les fichiers à plusieurs traducteurs sont **écartés** plutôt que mal résolus |
>
> *Il aurait fallu 201 exceptions pour un détecteur qui ne visait pas juste.*
>
> ### ⚠️ ET LE MÊME ANGLE MORT VIVAIT AILLEURS, DU CÔTÉ OPPOSÉ
>
> `parametres-fournis.spec.ts` devinait aussi le namespace par le nom de fichier — mais l'erreur y
> produit des faux **NÉGATIFS** (elle SAUTE ce qu'elle ne résout pas). **La même approximation est
> tolérable d'un côté et inutilisable de l'autre, parce que ses erreurs tombent du côté opposé.** La
> table sort dans un module **pur partagé** ; mesuré avant correction, l'angle mort ne cachait **aucun**
> défaut — *un angle mort qui ne cache rien aujourd'hui reste un angle mort.*
>
> **Chiffres** : `cles-servies.spec.ts` **7** (nouvelle) · user-ui **2 059 → 2 065 / 122** · les sept
> autres projets **inchangés** · typecheck **11/11** · **build des fronts vert** · miroir i18n parfait.
>
> 🔵 **L'écran n'a pas été vu en anglais** : les 46 clés sont éprouvées, l'écran ne l'a pas été.

> ### ✅ R67 — LA REQUÊTE QUI PURGE L'OUTBOX N'A PLUS QU'UN DOMICILE (#792, D349)
>
> | | |
> |---|---|
> | la divergence | identiques à l'octet jusqu'au 16/12 · D340 a élargi la seule copie dont il avait besoin (`string` → `string \| readonly string[]`) **en nommant la divergence qu'il créait** |
> | l'obstacle écrit | ⛔ **inexistant** : les **sept** imports du fichier étaient déjà des paquets partagés, `cutoffFor` compris |
> | ce qui se partage | **la requête** — `@packages/outbox/retention`, dépôt injecté (gabarit D158 1G) |
> | ce qui reste | **la déclaration du cron**, identique à l'octet dans les deux services, comparée par une fiche |
>
> ### ⛔ CE QUI ÉTAIT DANGEREUX N'ÉTAIT PAS LA LONGUEUR
>
> La requête porte **ANO-CRON-05** (anomalie BLOQUANTE, recette n° 4) : sur MongoDB `null` précède les
> dates, donc un `publishedAt: { lt: … }` nu supprime **tous les événements jamais publiés** — y
> compris les **PARQUÉS que la piste d'audit doit conserver**. *Si quelqu'un « simplifie » une des deux
> copies, la piste d'audit se vide en silence* : un défaut qui ne casse rien, ne lève rien, et
> n'apparaît qu'au jour où l'on cherche une preuve.
>
> ### ⚠️ POURQUOI LA DÉCLARATION NE BOUGE PAS — C'EST UNE GARDE, PAS UN GOÛT
>
> **A178 lit le fichier de service TEXTUELLEMENT** (`withHeartbeat(… name: "…")` et `SCHEDULE = "…"`,
> confrontés au `CRON_CATALOGUE`). Déplacer le démarrage rendrait `<cron sans battement>` et **ferait
> tomber la garde** — et ce n'est pas un accident de son écriture : *un cron doit montrer son battement
> dans le fichier qui le déclare*, sinon la page d'état admin ment. Le littéral d'horaire reste donc
> **dupliqué mais GARDÉ**. *On ne grossit pas le harnais pour une règle : on vise la règle* (D280).
>
> ### ⚠️ TROIS JETS DU DÉTECTEUR DE COPIE, ET LES DEUX PREMIERS INSTRUISENT
>
> | jet | ce qu'il faisait |
> |---|---|
> | viser la **collection** | ⛔ **ratait le module** (dépôt injecté, le nom de la table n'apparaît pas) et attrapait **deux seeds** qui suppriment par `correlationId` |
> | les deux mots dans le même **fichier** | ⛔ **quatre faux positifs** — `deleteMany` et `publishedAt` y vivent à des endroits sans rapport |
> | le même **APPEL**, parenthèses équilibrées | ✅ et **zéro exception à déclarer**, là où le premier jet en aurait demandé deux |
>
> *On vise un usage, jamais un voisinage.* Le détecteur porte **son contre-essai**.
>
> ### ✅ ET UNE FICHE VOISINE A ROUGI, DU BON CÔTÉ
>
> `outbox-purge.spec.ts` lisait `./outbox-retention.cron.ts` pour garder ANO-CRON-05 ; la requête ayant
> déménagé, elle a échoué. *Un renommage se termine dans les fichiers qui nomment le chemin* (D149) —
> et c'est le **bon** sens de l'échec : restée sur l'ancien chemin, elle serait verte sur un fichier où
> la requête n'est plus.
>
> ### ⚠️ LA VÉRIFICATION QUI COMPTE ICI EST LA FUMÉE
>
> Un nouvel alias `@packages/*` doit figurer dans `tsconfig.base.json` **ET** dans le
> `webpack.config.js` de **chaque** service consommateur (D172). Le générique `"@packages"` ne suffit
> pas : il pointerait `packages/outbox`, quand le module vit sous `packages/libs/`. **`smoke 6/6`**, et
> plus aucun `require("@packages/…")` externe dans les bundles. *Un build vert n'est pas un service
> démarré.*
>
> **Chiffres** : `outbox-retention.spec.ts` **14** (nouvelle, les **premières** sur la requête) · deal
> **1 130 → 1 144 / 74** · les sept autres projets **inchangés à la fiche** · typecheck **11/11**.
>
> ⛔ **Reste nommé** : *la purge n'a jamais été vue tourner.* Elle s'exécute à 3 h 55 et aucune recette
> ne l'a jouée — *une requête éprouvée en fiche n'est pas une requête vue supprimer.*

> ### ✅ R65 ET R66 — DEUX DETTES DU § ④ SOLDÉES, ET LA PREMIÈRE ÉTAIT FAUSSE (#790, D348)
>
> | | R65 — `leaflet` | R66 — les fiches de `scripts/` |
> |---|---|---|
> | la dette écrite | *« importé par zéro fichier »*, dans **cinq documents** depuis le 10/12 | *« aucun contrôle de CI ne joue ses fiches »* (A228 1G) |
> | la mesure | ⛔ **FAUSSE** : `global.css:1` faisait `@import "leaflet/dist/leaflet.css"` et portait **six sélecteurs** | ✅ exacte — et pire que dite : **7 scripts sur 8** n'ont aucune fiche |
> | le geste | le paquet, l'`@import` et le style mort sortent **ensemble** | un job **léger** (sans `npm ci`) + un **recensement** |
>
> ### ⛔ POURQUOI LA MESURE DE D264 S'EST TROMPÉE
>
> La commande qu'elle cite (`grep -rn "leaflet" apps/user-ui/src …`) **aurait dû** trouver
> `global.css` : le fichier est sous `apps/user-ui/src/app/` et l'import y est depuis `ef9e2f1c`. La
> mesure réellement jouée était **restreinte aux fichiers TypeScript**, et le compte rendu ne l'a pas
> dit. *Une mesure dont on ne rapporte pas le PÉRIMÈTRE est une mesure qu'on ne peut pas contredire* —
> D164 transposé : **on compare deux listes, jamais deux totaux ; et ici, deux périmètres.**
>
> ### ⛔ R65 NE LIVRE AUCUNE FICHE, ET C'EST UNE DÉCISION
>
> Un recensement des dépendances inemployées a été écrit puis **jeté** : **64 « orphelines » sur
> 104**, dont des paquets manifestement importés. *Je ne livre pas un détecteur que je ne crois pas*
> (R64). Le garde qui aurait attrapé ce défaut **existe déjà** — `Build des fronts (next)` (D122).
> **Ce qui a manqué n'est pas un test, c'est de rapporter un périmètre**, et cela ne s'outille pas.
>
> ### ⚠️ R66 — CE QUE LE JOB DIT, ET CE QUE LE RECENSEMENT DIT
>
> Le job prouve que les fiches **tournent** ; `scripts/recensement.test.mjs` dit lesquelles
> **manquent**. Chaque exception porte sa raison (vingt caractères minimum) et **une exception qui
> nomme un fichier disparu rougit**. **Deux absences sont nommées plus lourdes** :
> `check-i18n-messages.mjs` **EST** le contrôle requis i18n, et `generate-openapi.ts` en nourrit un
> autre — *deux contrôles de la CI reposent sur du code que rien n'éprouve.*
>
> ⚠️ **`la-gouvernance-dit-vrai` a rougi DEUX fois** avant de passer : il fallait le **nom** du job
> dans le tableau de `CLAUDE.md` **et** le **total des jobs dépliés** (22 → 23). *Une garde qui rougit
> sur un ajout légitime fait son travail : elle rend l'oubli impossible, pas l'ajout difficile.*
>
> ✅ **ET LE JOB LÉGER EST MESURÉ** : `Fiches des scripts (node --test)` a passé en **9 secondes**,
> contre **1 min 40** pour `Tests unitaires (api-gateway)`, qui installe. *Une fiche sans dépendance
> mérite un job sans installation.*
>
> **Chiffres** : scripts **25 → 31** fiches · les 8 projets Nx **inchangés** (10 185) · typecheck
> **11/11** · `npm ci --dry-run` **exit 0** · **build des deux fronts vert** · −28 lignes de CSS mort.
>
> ➖ **Rien à voir en recette** : une dépendance retirée sans effet visible (mesuré : `leaflet.css` ne
> déclare que des `.leaflet-*`), et un job de CI.

> ### ✅ R64 — LE DÉPOUILLEUR N'A PLUS QU'UN DOMICILE (#788, D347)
>
> | | |
> |---|---|
> | le constat, **compté trois fois** | 40 (ce fichier) → **54** (`const sansCommentaires`) → **189** (le MOTIF, vingt-deux noms, dont **30 en `function`**) |
> | le remède | `packages/libs/source/sans-commentaires.ts`, **zéro import**, alias dans les cinq endroits d'usage · **205 fiches l'importent** |
> | la mesure | **10 156 → 10 185 fiches / 571 suites** · user-ui **2 030 → 2 059** · les **sept autres projets inchangés à la fiche** · **−442 lignes** · zéro dépendance |
>
> ### ⛔ CE QUE LE REGROUPEMENT A RÉVÉLÉ, ET QU'AUCUNE COPIE NE POUVAIT DIRE
>
> | # | |
> |---|---|
> | ① | **Le dépôt portait déjà la bonne version, en SEPT exemplaires** — un parcours caractère par caractère qui suit l'état « dans une chaîne », l'un portant la raison en une ligne : *« la leçon d'A226 »*. **Et mon premier jet documentait fièrement son absence** : *« ce n'est pas un analyseur lexical […] limite assumée, aucune fiche ne la rencontre »*. **Une limite qu'on documente sans la mesurer est une limite qu'on invente** |
> | ② | **Les sept portaient le MÊME défaut latent** : `/filename="([^"]*)"/` ouvre une chaîne jamais refermée. *Chaque fiche ne lit que SES fichiers*, donc aucune ne pouvait le voir. **C'est l'argument le plus fort en faveur du regroupement — plus fort que les 442 lignes** |
> | ③ | **Le motif JSX ancré sur `\s*` mangeait 17 604 caractères** d'un fichier de 29 Ko, et **c'est une fiche EXISTANTE qui l'a dit** : mes vingt et une étaient vertes |
> | ④ | **La garde des guillemets vient d'un fichier de SÉCURITÉ** : `safe-redirect.ts` teste `startsWith("//")` contre les redirections ouvertes |
>
> ### ⚠️ TROIS BALAYAGES ÉCRITS PUIS JETÉS, ET C'EST LA DÉCISION QUI COMPTE
>
> Plages de commentaires, flux de jetons, re-analyse du résultat : **38 à 765 faux positifs** sur les
> 1 957 fichiers, tous nés de la même cause — *un analyseur BRUT ne sait lire ni le JSX ni un gabarit
> `${…}`*. Les deux limites restantes sont **épinglées par des cas**. *Un balayage à faux positifs
> finit désactivé ; mieux vaut un cas qui dit vrai qu'un balayage qu'on ne croit plus.*
>
> ### ➖ RIEN À VOIR EN RECETTE, ET C'EST VOULU
>
> **Zéro ligne de produit** : 189 fichiers `*.spec.ts` et un module que ni un écran, ni un service, ni
> un bundle n'importe. *Un lot d'outillage se vérifie par la batterie, pas par un œil.*

> ### ✅ R55.1 ⑤ — LES TROIS PAGES EXISTENT (#786, D346)
>
> | page | ce qu'elle peut dire sans l'inventer |
> |---|---|
> | **Comment ça marche** | les huit étapes n'ont plus qu'**un domicile** (la section ET la page lisent les mêmes clés) ; la page ajoute la **chronologie de l'argent**, le **code de livraison**, **« et si ça se passe mal ? »** et les **limites**. La section **gagne enfin une ancre** |
> | **À propos** | ⛔ **pas une page d'entreprise** — les neuf données société attendent le propriétaire (R57.1). **Zéro chiffre de traction**, gardé par une fiche et son contre-essai |
> | **Le journal** | trois guides **intemporels**, **aucune date affichée** — *un blog annonce un RYTHME, et un blog qu'on ne nourrit pas dit « nous avons arrêté »* |
>
> ### ⚠️ QUATRE GARDES ONT MORDU, ET LA QUATRIÈME AVAIT TORT
>
> | garde | la réponse |
> |---|---|
> | le **lexique i18n** (« assurance », « transporteur », la majuscule du rôle) | **reformuler**, jamais exempter : *une exception ajoutée à un lexique affaiblit le lexique* |
> | **recensement des largeurs** · **recensement des modules purs** | déclarer, et écrire la fiche |
> | ⛔ `destinations-du-pied.spec.ts` | elle exigeait que les cinq liens morts du 15/12 **restent masqués** : **elle interdisait de créer les pages.** *Une fiche qui rougit pour une BONNE nouvelle garde un état, pas une règle* |
>
> ### ⛔️ ET DEUX DE MES PROPRES FICHES ÉTAIENT FAUSSES
>
> ① un **plancher arbitraire** (10 caractères pour toute clé d'étape, rouge sur « Réserve ») ;
> ② une garde qui visait des **CHIFFRES** là où la règle porte sur des **AFFIRMATIONS** — rouge sur
> « remboursé à **100 %** », un taux qui DÉCRIT le produit. **Septième fois ce mois-ci.** Et son premier
> correctif traversait le **JSON concaténé** avec un `.*` : *un `.*` sur un document entier ne mesure
> pas une phrase, il mesure un document.*
>
> ### ⚠️ ET UNE PHRASE A ÉTÉ RETIRÉE PLUTÔT QUE DÉFENDUE
>
> « Des milliers de personnes font le même trajet » est **invérifiable**, même en parlant du marché.
> *Une quantité qu'on ne peut pas produire ne se défend pas, elle se retire.*
>
> **Chiffres** : `parcours.spec.ts` **22** (nouvelle) · user-ui **2 008 → 2 030 / 120** · trois pages ·
> un gabarit · deux modules purs · **trois liens rallumés** · zéro dépendance.
>
> 🔵 **Jamais vu à l'écran**, et c'est un CONTENU : *je propose, le propriétaire valide.*

> ### ✅ R41.6 EST CLOS — QUATRE LOTS, QUATRE PR, ET CE QU'ILS ONT TROUVÉ
>
> | PR | lot | la trouvaille qui comptait |
> |---|---|---|
> | **#781** | ① ② — les trois documents existent et se lisent | ⛔ **une QUATRIÈME 404, sur le mobile** : l'adresse vivait dans un dictionnaire de traduction et **s'était fait traduire** · **trois gardes se sont tues**, dont deux par leur périmètre |
> | **#782** | ③ — la preuve de l'Expéditeur | ⚠️ le serveur **recevait** deux `literal(true)` et n'en écrivait rien · la version vient du **client**, à l'inverse du réflexe maison, **parce qu'une app installée peut avoir des mois** |
> | **#783** | ⑥ — tout le côté Voyageur | ⛔ **un Voyageur ne pouvait pas accepter depuis son téléphone**, et ne l'a jamais pu · **un quatrième document fantôme** · **sept clés i18n mortes** · ⛔ **`z.object` élague en silence ce que l'OpenAPI publie comme interdit** |
> | **#784** | ④ — « sans perdre la saisie » | ➖ **déjà tenu**, et **ma note de la veille disait l'inverse** — *une prudence non vérifiée coûte un lot entier* |
>
> ### ⚠️ LES CINQ DETTES QUE R41.6 LAISSE NOMMÉES
>
> | # | dette | pourquoi elle n'est pas dans le lot |
> |---|---|---|
> | ① | **aucun historique des versions légales** | une preuve citant `2026-12-17` ne permet pas de **retrouver** le texte : il ne vit que dans git. *Une preuve qui désigne un document introuvable est une demi-preuve* |
> | ② | **tous les autres schémas de requête élaguent en silence** | rendre un schéma strict peut casser un client plus ancien que lui : c'est une question **champ par champ**, pas une passe |
> | ③ | **aucune fiche systématique** ne confronte les corps de requête du mobile aux schémas Zod | #783 en pose **une**, sur la route qui était cassée. Le balayage de contrôle dit qu'aucune autre n'est cassée **aujourd'hui** |
> | ④ | **deux adresses de support et deux domaines** (`yamba.app` 26 / `yamba.com` 23) | **le domaine est un fait d'entreprise** — il n'appartient qu'au propriétaire |
> | ⑤ | **le médiateur de la consommation** manque aux CGV | **obligation légale** pour un professionnel vendant à des consommateurs ; aucun code ne le devinera |
>
> ### ⛔️ ET LA RELECTURE JURIDIQUE RESTE DUE
>
> Les **huit** markdown portent *« VERSION BÊTA — document non validé juridiquement »*. **Proposer
> n'est pas valider** : la relecture porte désormais sur des textes qui existent plutôt que sur une
> page blanche. *Un document à relire vaut mieux qu'un lien mort : le lien mort ne se relit pas.*

> ### ➖ R41.6 ④ — L'EXIGENCE ÉTAIT DÉJÀ TENUE, ET MA NOTE DE LA VEILLE DISAIT L'INVERSE (#784, D345)
>
> Le backlog portait, **de ma main et datée de la veille** : *« un nouvel onglet ne garantit pas la
> saisie »*. **Mesuré : il la garantit.**
>
> | front | la mesure |
> |---|---|
> | **site** | `target="_blank"` → la page du tunnel n'est **jamais quittée** ; et même en navigation de même onglet, le brouillon vit en **`sessionStorage`** (clé portée par le trajet) |
> | **téléphone** | brouillon en **mémoire de module** + `router.push` qui **empile** : l'écran de réservation reste monté dessous |
>
> *Une exigence se vérifie avant d'être construite, sinon on livre une seconde fois ce qui marchait.*
> Et *une prudence non vérifiée coûte un lot entier.*
>
> ### ⚠️ LE SEUL CHAMP QUI NE SURVIVRAIT PAS
>
> `usePersistedFormState` **exclut `photos`** (des `File` ne sont pas sérialisables). Exposition
> **nulle** tant que les liens ouvrent un nouvel onglet ; le jour où quelqu'un retire
> `target="_blank"`, l'Expéditeur perd **ses photos, et elles seules**, en silence. *Un défaut qui
> n'emporte qu'un champ sur vingt est un défaut qu'on met des semaines à relier à sa cause.*
>
> ### LA LIVRAISON EST UNE FICHE, ET C'EST VOULU
>
> `target="_blank"` + `rel="noopener noreferrer"` exigés sur les **deux** blocs d'acceptation ;
> l'exclusion de `photos` épinglée ; et côté mobile, `push` exigé, `replace` interdit — *deux appels
> d'une lettre de différence, deux comportements opposés pour un brouillon.* **Contre-essai : 1
> rougissement.** *Une conclusion qu'on ne garde pas est une conclusion qui se périme.*
>
> ### ⛔ LE DÉPLIANT EST ÉCARTÉ AVEC SON CHIFFRE, ET SA CONDITION DE RETOUR
>
> Il mettrait **plus de 1 400 lignes de markdown** dans la page qui précède le paiement. *Une exigence
> qui offre deux formes se tranche par ce que chacune COÛTE, pas par l'ordre où elle les cite.* **Il
> revient le jour où une recette montre un Expéditeur perdu** — sur une observation, pas une intuition.
>
> **Chiffres** : `documents-legaux` **54 → 58** · **zéro ligne de produit**, zéro dépendance.

> ### ⛔️ R41.6 ⑥ — UN VOYAGEUR NE POUVAIT PAS ACCEPTER DEPUIS SON TÉLÉPHONE (#783, D344)
>
> **La mesure passe avant tout le reste du lot, et elle n'est pas juridique :**
>
> ```
> contrat   POST /deals/:id/accept  exige  charterAccepted: z.literal(true)   31/08/2026
> mobile    accepterLaDemande(id)   envoie AUCUN CORPS                        27/11/2026
> ```
>
> `safeParse(req.body)` → **400**. Vérifié sur le schéma : `{}` refusé, `undefined` refusé. **Le
> parcours était cassé depuis le jour de sa livraison**, et le serveur appelait son paramètre
> **`_input`** — souligné, donc *délibérément inutilisé*. *Un champ exigé et ignoré n'est pas une
> garantie, c'est une formalité.*
>
> ### ⚠️ POURQUOI AUCUN DES 21 CONTRÔLES NE POUVAIT LE DIRE
>
> | contrôle | pourquoi il s'est tu |
> |---|---|
> | `tsc` | le programme d'écran du mobile ne déclare PAS `@packages/api-contracts` (zod hors du bundle) : **il ne peut pas connaître le schéma** |
> | les 8 suites | **aucune ne confrontait un corps de requête mobile à un schéma Zod** — dette nommée, ce lot en pose la première |
> | `apps/e2e` | ne touche pas le téléphone |
> | la recette iOS | n'a jamais eu de demande en attente à accepter |
>
> *Un parcours qu'aucun harnais ne joue est un parcours dont on ignore l'état.* Et la leçon D101/D102
> n'avait été appliquée qu'à moitié : *un contrat se vérifie dans les DEUX sens* — les deux lots de
> parité de novembre ont mesuré la LECTURE, jamais l'ÉMISSION.
>
> ### LES TROIS AUTRES DÉFAUTS DU MÊME BLOC
>
> | # | |
> |---|---|
> | ① | la **Charte Voyageur** — affichée, cochée, exigée par un contrat qui invoque RGP-03 — **n'existait comme document nulle part**. Elle existe : `carrier-charter-{fr,en}.md`, version, page, slug, clé mobile |
> | ② | **SEPT clés i18n mortes** dans ce seul bloc, dont trois annonçant *« j'accepte également le Contrat de transport et les CGV »*. **J'en avais listé CINQ** : `blockTitle` et `subtitleShort` ont été trouvées par la garde de fond, et **le contrôle i18n de la CI ne pouvait pas les voir** (il compare FR et EN entre EUX) |
> | ③ | aucune trace : deux lignes de `ConsentLog` sont désormais écrites par le crochet `within`, qui existait déjà |
>
> ### ⛔ LE REFUS GRAVÉ : LE VOYAGEUR N'ACCEPTE PAS LES CGV
>
> Elles régissent la vente du service de mise en relation **à l'Expéditeur**. Le libellé « CGV Yamba »
> du dictionnaire est **retiré, pas branché** — *une clé morte ne se réveille pas par principe : on se
> demande d'abord si elle disait vrai.* Le Voyageur accepte **deux** documents, l'Expéditeur **trois**,
> et une fiche interdit que les deux listes se confondent (seul le contrat de transport est commun).
>
> ### ⛔️ LA TROUVAILLE TECHNIQUE : `z.object` ÉLAGUE EN SILENCE
>
> La fiche « le schéma refuse un champ `salesTerms` » est partie **rouge**. Un `z.object` ordinaire
> **retire** les champs inconnus sans un mot, pendant que l'OpenAPI généré publie
> `additionalProperties: false`.
>
> > *Un contrat publié qui promet un refus que l'exécution n'applique pas est un contrat qui ment* —
> > et sur un consentement, le silence est le pire des comportements.
>
> Les deux schémas de consentement passent en **`strictObject`**. ⚠️ **Dette : tous les autres schémas
> de requête du dépôt sont dans ce cas.**
>
> ### ⚠️ DEUX PIÈGES REPAYÉS, LES DEUX MIENS
>
> | # | |
> |---|---|
> | ① | **mon en-tête de commentaire se fermait tout seul** : `messages/*/…` contient `*` + `/`, qui **termine un bloc `/* */`**. Quatre erreurs de syntaxe. Même famille que `accept="image/*"` (#769) |
> | ② | **une fiche visait `.object(`** et a rougi au passage en `.strictObject(`. *On vise un usage, jamais une orthographe* — **septième fois ce mois-ci** |
>
> **Chiffres** : `charte-voyageur` **18** (nouvelle) · `consentement-de-reservation` **15 → 20** ·
> `preuve-dans-la-transaction` **11 → 15** · `documents-legaux` **45 → 54** · **deal 1 121 → 1 130** ·
> user-ui **1 995 → 2 004** · mobile **4 770 → 4 788 / 202** · **contre-essai : 2 rougissements** ·
> smoke **6/6** · **sept clés i18n retirées** · OpenAPI régénéré.
>
> 🔵 **Jamais vu à l'écran** — et cette fois il y a un parcours RÉPARÉ à regarder : accepter une
> demande depuis le téléphone.

> ### ▶︎ R41.6 ③ — LA PREUVE DE CONSENTEMENT (#782, D343)
>
> ⛔ **Le défaut n'était pas que le serveur ignore la case : c'est qu'il la REÇOIT et n'en écrit
> rien.** `CreateBookingRequest` portait `charterAccepted: z.literal(true)` **et** `termsAccepted:
> z.literal(true)` — exigés depuis toujours, conservés nulle part. *Un booléen qui ne peut valoir que
> `true` ne prouve pas un consentement, il prouve qu'un client sait lire un schéma.* **Ma lecture du
> constat était fausse sur un mot**, et *un constat juste dans sa conclusion peut être faux dans sa
> cause — c'est la cause qui dit par où commencer.*
>
> ### LA DÉCISION CONTRE-INTUITIVE : LA VERSION VIENT DU CLIENT
>
> La règle maison dit l'inverse. **Le mobile tranche** : une app installée peut avoir des mois, et un
> serveur qui écrirait SA version signerait un texte que le membre n'a pas vu. *Une preuve de
> consentement qui nomme un texte que le membre n'a pas vu est pire qu'une absence de preuve : elle
> est fausse, et elle est signée.* En échange le serveur **refuse** ce qu'il ne connaît pas
> (`LEGAL_VERSION_OUTDATED`, `details.documents` nommant lesquels), faute d'historique des versions.
>
> ### CE QUI EST ÉCRIT, ET OÙ
>
> **Trois lignes de `ConsentLog`**, dans la **transaction qui crée le `Booking`**, entre sa création
> et l'outbox, avec l'horodatage du **serveur**. Écrites par deal-service bien que la collection soit
> « à » auth-service : *une preuve qui doit être atomique avec un fait appartient au service qui écrit
> ce fait* — un appel inter-services ne vit pas dans une transaction Mongo.
>
> ### ⛔ ET LE CÔTÉ VOYAGEUR EST LE MÊME LOT ① ② ③ À REFAIRE — LOT ⑥
>
> | # | la mesure |
> |---|---|
> | ① | `AcceptDealRequest` exige `charterAccepted: z.literal(true)` pour une **« Charte Voyageur »**, en citant RGP-03, et le serveur **n'en écrit rien** |
> | ② | cette charte **est affichée** (`DealCarrierCharter.tsx`, **six engagements**) et **n'existe comme document nulle part** : **quatrième document fantôme**, absent du constat de R41.6 |
> | ③ | son dictionnaire annonce *« J'ai lu et j'accepte également le Contrat de transport et les CGV »* et **le composant ne rend pas ces clés** — des **clés mortes qui affirment une acceptation** |
>
> ⚠️ **Ma première raison d'écarter ce côté était FAUSSE** (D343 1G disait « aucun écran ne lui montre
> le contrat » : vrai du contrat, faux de la charte). Révision écrite au registre en **1G bis** —
> *une raison fausse dans une décision juste est plus coûteuse qu'une décision absente : elle se
> recopie.*
>
> ### ⚠️ DEUX GARDES ONT MORDU, ET UN FAUX POSITIF ÉTAIT LE MIEN
>
> | # | |
> |---|---|
> | ① | **`TypeScript (fiches de test)`** a vu `charterAccepted` dans un gabarit de fiche existant, **Jest vert** — deuxième fois en deux lots que ce contrôle gagne sa place |
> | ② | **`sections-datees.spec.ts`** a rougi parce que le chapitre de #781 portait encore « PR à venir » : *dater l'en-tête n'est pas la dernière étape du lot précédent, c'est la PREMIÈRE du suivant* |
> | ③ | ⛔ **mon propre faux positif** : la garde `bookingId: null` rougissait sur deux **ÉCRITURES** de `Notification.bookingId` à `null` — la bonne pratique maison. *On vise un usage, jamais une orthographe*, **sixième fois ce mois-ci**, cette fois dans ma fiche |
>
> ### ⛔ DETTE NOMMÉE — AUCUN HISTORIQUE DES VERSIONS
>
> Une ligne citant `2026-12-17` ne permet pas de **retrouver** le texte accepté : il ne vit que dans
> l'historique git. *Une preuve qui désigne un document introuvable est une demi-preuve.*
>
> **Chiffres** : `consentement-de-reservation` **15** · `preuve-dans-la-transaction` **11** ·
> `consentement-parite` **8** · `documents-legaux` **40 → 45** · **deal 1 095 → 1 121 / 73** ·
> user-ui **1 990 → 1 995** · mobile **4 762 → 4 770 / 201** · **contre-essai : 4 rougissements** ·
> smoke **6/6** (le seul contrôle qui prouve que le nouvel alias webpack se résout) · OpenAPI
> régénéré (**+150 / −50**).
>
> 🔵 **Jamais vu à l'écran.**

> ### ▶︎ R41.6 ① ② — LES TROIS DOCUMENTS QUE LA CASE FAISAIT ACCEPTER EXISTENT (#781, D342)
>
> L'utilisateur a débloqué le point en refusant la question : *« non fait une proposition »*. **Et la
> question avait déjà sa réponse dans le dépôt** — les CGU § 2 et § 6.1 plus D321 disent ce que Yamba
> est, donc ce que chaque document peut dire. *On ne rédige pas ce qu'on a déjà écrit ailleurs : on
> lui donne un domicile* (D110).
>
> | | |
> |---|---|
> | **CGV** | la vente du **service de mise en relation** : prix, commission, séquestre, annulation, médiation, et **l'exclusion du droit de rétractation** (L. 221-28, transport à date déterminée) |
> | **Contrat de transport** | Expéditeur ↔ Voyageur, **Yamba n'en est pas partie** — si elle l'était, elle serait transporteur et § 6.1 des CGU tomberait |
> | **Charte Expéditeur** | les produits **interdits** (3 familles) et **sous conditions** (6 catégories), la douane, la remise, les conséquences |
>
> ⛔ **Les trois portent le bandeau *« VERSION BÊTA — document non validé juridiquement »***, comme
> les deux existants. **Proposer n'est pas valider.**
>
> ### ⚠️ LA QUATRIÈME 404, ET ELLE N'ÉTAIT PAS SUR LE WEB
>
> Le constat du 13/12 comptait **trois** liens morts. Le mobile en portait un **quatrième** :
> `Linking.openURL(t('charter.pledge.fullUrl'))` — un renvoi **au site**, interdit par la consigne
> permanente, vers `/legal/charte-expediteur`, **qui n'a jamais existé nulle part**, et **seulement
> en français** (l'anglais pointait un autre slug). L'adresse vivait dans un **dictionnaire de
> traduction**, donc **elle s'était fait traduire**.
>
> > *Une adresse rangée dans un dictionnaire de traduction est une adresse que personne ne vérifie :
> > elle se fait traduire comme une phrase.*
>
> ### ⛔️ TROIS GARDES EXISTAIENT POUR EMPÊCHER ÇA. LES TROIS SE SONT TUES.
>
> | # | |
> |---|---|
> | ① | **la garde « ni WebView, ni renvoi au site » avait DEUX trous** : son **périmètre** (2 fichiers sur **85**) et sa **forme** (elle cherchait l'adresse DANS l'appel). Elle balaie tout `src/app` et **n'autorise plus que `mailto:` et `tel:`** — *une garde d'autorisation est battue par rien ; une garde d'interdiction est battue par ce à quoi on n'a pas pensé* |
> | ② | **le balayage du module généré nommait ses quatre sources en dur** : vert avec six documents non générés. **Troisième fois ce mois-ci** (#769) — *un balayage qui voit moins n'est pas un balayage qui a moins à voir* |
> | ③ | **une fiche épinglait un TERNAIRE** en croyant épingler une règle, et ce ternaire **était** le défaut : il servait les CGU pour toute valeur inconnue, donc pour les trois documents neufs |
>
> ### ⚠️ ET UN DRAPEAU DU DÉPÔT ATTENDAIT DEPUIS D62
>
> `contractual?: boolean` dans le catalogue de réglages, commenté *« Figure dans les CGU : la page
> prévient qu'il faut mettre le texte à jour »*. **Quatre clés le portent, les CGU n'en citaient
> aucune.** Une fiche compare désormais les chiffres des CGV aux **défauts** du catalogue (12 %, 3 €,
> 48 h, 50 %) — au défaut, pas à la valeur en vigueur : *un administrateur qui bouge un curseur ne
> doit pas faire rougir une fiche.*
>
> ### ⛔ DEUX DETTES, DONT UNE QUI N'APPARTIENT QU'AU PROPRIÉTAIRE
>
> **① DEUX adresses de support et DEUX domaines** : `support@yamba.app` (mentions légales,
> `.env.example`, le téléphone) contre `support@yamba.com` (les 4 markdown d'origine + **3 envois
> d'e-mail d'auth-service**) ; **26 `https://yamba.app` contre 23 `https://yamba.com`**. Les trois
> documents neufs prennent celle des mentions légales. **Le domaine est un fait d'entreprise.**
>
> **② Le bandeau bêta du composant est masqué EN PRODUCTION** (`!isProduction`) — *un avertissement
> qui disparaît là où il compte n'est pas un avertissement.* Celui du markdown reste.
>
> **Chiffres** : `documents-legaux.spec.ts` **40** (nouvelle) · `aide-natif` **17 → 20** ·
> `recensement-des-routes` **7 → 8** · user-ui **1 949 → 1 990 / 119** · mobile **4 759 → 4 762 /
> 200** · contenu légal **472 → 1 239 lignes** · **zéro dépendance, zéro champ de base**.
>
> 🔵 **Jamais vu à l'écran** : les trois pages, la case reformulée, et l'écran natif du mobile.

> ### ✅ R63 — LA VULNÉRABILITÉ CRITIQUE EST FERMÉE (#778)
>
> `npm audit` **57 → 55** : **0 critique** (était 1), **8 hautes** (était 9). `mongodb`
> **7.5.0 → 7.10.1**, dans le caret existant. **Aucune ligne de produit.**
>
> ⚠️ **ET J'AVAIS SOUS-COMPTÉ LA CRITIQUE EN LA RAPPORTANT** : annoncée avec **deux** avis, elle en
> portait **trois**, et le troisième était **le seul avec un score CVSS** (6,5 — confusion
> d'`ENVIRONMENT` OIDC qui fuit les jetons porteurs). C'est lui qui fixait la cible réelle, **≥ 7.9.0
> et non 7.8.0**. *Un défaut rapporté à moitié est un défaut qu'on croit connaître.*
>
> ### ⛔️ ET LA TROUVAILLE DU LOT : UN OUTIL QUI ANNONCE UN CORRECTIF ET N'EN APPLIQUE AUCUN
>
> `follow-redirects` (**haute**) restait vulnérable **après deux passes**, avec
> `fixAvailable: true`. Mesuré **dans le verrou** : `axios` accepte `^1.16.0`, `http-proxy`
> `^1.0.0`, et **`nx@23.2.0` l'épingle À L'EXACT** (`1.16.0`, sans caret). **Un seul épinglage
> bloquait tout l'arbre**, et la seule issue proposée était `--force`, c'est-à-dire le
> **rétrogradage de Nx**.
>
> > *Quand un outil dit « je peux » et ne fait rien, on cherche QUI l'en empêche.*
>
> Remède : le **quatrième `override`** du dépôt (`^1.16.2` → résolu en **1.16.3**), **sans toucher
> Nx**. Une fiche (`gouvernance/contournements-de-dependances.spec.ts`, **19 fiches**) exige que
> chaque `override` porte sa **raison écrite** et **rougit le jour où Nx cesse de l'épingler** —
> *un contournement gardé après la disparition de sa raison est pire qu'un contournement qui n'a
> jamais marché.*
>
> ### ⛔ CE QUI RESTE, ET POURQUOI C'EST UNE MIGRATION
>
> | # | |
> |---|---|
> | ① | **Les 20 modérées « non majeures » NE LE SONT PAS.** Elles viennent toutes de **`glob`** (`<= 14.0.5`), et `test-exclude` exige `^10.4.1`, `jest-config` `^13.0.6` : la cible ≥ 14.0.6 est **majeure pour glob**. **L'étiquette `fixAvailable: true` porte sur le PARENT, pas sur le remède** — *un drapeau lu sur le mauvais objet transforme une migration en liste de courses* |
> | ② | **« Majeur » ne veut pas dire « montée », Y COMPRIS POUR PRISMA.** L'audit propose `@nx/js@22.7.12` contre **23.2.0** et `prisma@6.12.0` contre **6.19.3** : deux **rétrogradages**. Le piège Nx était écrit depuis le 18/09 ; **qu'il vaille aussi pour Prisma ne l'était nulle part.** Seul `nodemailer@10` est une vraie majeure |
>
> **Donc : la migration des trois familles est un lot à part, et une décision du propriétaire.**
>
> ### ⚠️ ET DEUX FICHIERS DE GOUVERNANCE N'ÉTAIENT DÉCLARÉS DANS AUCUNE ENTRÉE NX
>
> Défaut **R60 ④**, trouvé en appliquant **sa propre liste de contrôle**, et **plus large
> qu'annoncé** : `package.json` / `package-lock.json` (**3** fiches) et **`CLAUDE.md`** (**8**).
>
> ⛔ **La pire est `la-gouvernance-dit-vrai.spec.ts`**, dont tout le métier est de tenir `ci.yml` et
> le tableau des 21 contrôles en phase : non déclarée, **elle se taisait le jour où ce tableau
> change** — le seul jour où elle a quelque chose à dire. **Coût assumé** : une édition de
> `CLAUDE.md` invalide désormais le cache de tests des huit projets.
>
> ### ⛔️ ET J'AI REFAIT, UN LOT APRÈS L'AVOIR ÉCRITE, LA FAUTE DE `git checkout --`
>
> Sur un fichier **non suivi**, git n'a rien à restaurer : la commande a échoué, **le `|| true` a
> avalé l'erreur**, et le sabotage est resté dans la fiche. **#775 avait écrit cette leçon la
> veille.** *Une leçon écrite n'est pas une leçon apprise* — le remède est de **vérifier** le retour
> en arrière, jamais de le supposer.
>
> **Chiffres** : plateforme **9 992 → 10 011 fiches / 564 suites** · batterie complète jouée, dont
> `npm ci --dry-run` exit 0 et le smoke **6/6 avec son contrôle `mongo` vert** — *un build vert n'est
> pas un service démarré, et c'est le seul contrôle qui prouve que le nouveau pilote parle à la base.*

> ### ✅ LE PARCOURS STRIPE : **CINQ LOTS SUR SIX SONT LIVRÉS**
>
> | PR | lot | ce qu'il a trouvé |
> |---|---|---|
> | **#769** | R48.2 ② — une seule tuile | ⛔ un dépouilleur qui annonçait une **dette payée alors que le balayage voyait moins** |
> | **#770** | **D341 gravée**, aucun code | la validation « R62 ok » **lue dans son périmètre** |
> | **#771** | **R62 lot 1** — la session de compte | ⚠️ **deux points de mon audit étaient faux** · une fiche du **site** a rougi sur un lot de **service** |
> | **#772** | **R62 lot 2** — le RIB dans Yamba | ⛔ **deux gardes du dépôt ont mordu**, dont le recensement des couleurs |
> | **#773** | handoff 84 | ⚠️ **l'ordre 3 → 4 de mon audit était faux** |
> | **#774** | **R62 lot 4** — les webhooks du RIB | ⚠️ la fiche a rougi **sur son propre commentaire** · son ancre de découpage était l'**import** |
> | **#775** | **R62 lot 3** — l'alerte au Voyageur | ⚠️ **trois points de D341 § 1F révisés** · ⛔ **`git checkout --` a mangé mon travail non commité** |
> | **#776** | **R62 lot 5** — l'activation dans Yamba | ⚠️ **une redirection faisait plus que rediriger** · troisième déplacement de la même forme en deux jours |
>
> ### ▶︎ CE QU'IL RESTE DU PARCOURS STRIPE, ET C'EST COURT
>
> | lot | état |
> |---|---|
> | 1 · la session de compte par usage | ✅ #771 |
> | 2 · le RIB modifiable sur le web | ✅ #772 |
> | 3 · l'alerte « ton RIB a changé » | ✅ #775 |
> | 4 · les webhooks `account.external_account.*` | ✅ #774 |
> | 5 · l'activation intégrée sur le web | ✅ #776 |
> | **6 · le mobile** | ⛔ **BLOQUÉ** — *development build* **et** aperçu privé React Native |
>
> ### ⛔️ QUATRE CHOSES QUI N'APPARTIENNENT QU'AU PROPRIÉTAIRE
>
> | # | la décision ou le geste |
> |---|---|
> | ① | ✅ **FAIT — R63 (#778)** : la critique `mongodb` et la haute `follow-redirects` sont fermées. Reste la **migration** des trois familles majeures (Nx, Prisma, `nodemailer@10`), **dont deux seraient des rétrogradages** — lot à part, décision du propriétaire |
> | ② | **Le point de terminaison webhook du Dashboard Stripe doit écouter les COMPTES CONNECTÉS** et les trois `account.external_account.*`. **Sans ce réglage, le code du lot 4 est juste et ne reçoit rien** |
> | ③ | **Les trois réglages du Dashboard** : image de marque, pays d'inscription, informations publiques. *« R62 ok » autorise le code, pas le Dashboard* |
> | ④ | **La règle de protection des versements** après un changement de RIB récent — délai ? vérification ? *Le schéma porte déjà `bankAccountChangedAt`, il ne manque que la règle*, et **aucun code ne la devinera** |
>
> ### ⚠️ ET LE CHIFFRE DE RÉFÉRENCE DES FICHES ÉTAIT COURT DE 1 402 EN QUATRE JOURS
>
> `CLAUDE.md` annonçait **8 590 / 494** (mesuré le 13/12). **Mesuré aujourd'hui, sans cache, les huit
> projets : 9 992 fiches / 563 suites.** La ligne est corrigée, et sa ventilation dit **où le travail
> est allé** : `trip-service` et `api-gateway` sont **inchangés à la fiche**, tout le reste a bougé.
> *Un chiffre dans un document de gouvernance porte sa date, ou il ment* (D225).
>
> ### ⚠️ LES SIX LEÇONS DE LA NUIT, ET ELLES SE RESSEMBLENT TOUTES
>
> | # | la leçon |
> |---|---|
> | ① | ⛔ **UN BALAYAGE QUI VOIT MOINS N'EST PAS UN BALAYAGE QUI A MOINS À VOIR** (#769). *Un faux positif est inconfortable ; un faux négatif est pire, parce qu'il se tait.* **Dette : 40 fiches portent ce dépouilleur** |
> | ② | ⚠️ **QUAND ON ARBITRE, LA PREMIÈRE QUESTION EST « OÙ EST-CE DÉJÀ DÉCIDÉ »** (#769, puis #776). Trois fois dans ce dépôt |
> | ③ | ⚠️ **LISEZ LE SDK INSTALLÉ, PAS SEULEMENT LA DOC** (#771). Le drapeau était déjà levé ; il manquait le composant |
> | ④ | ⚠️ **UNE FICHE QUI DIT D'AVANCE CE QU'ON FERA LE JOUR OÙ ELLE ROUGIRA VAUT MIEUX QU'UNE FICHE QUI A RAISON** (#771) |
> | ⑤ | ⚠️ **UN DÉCOUPAGE PAR `indexOf` DOIT VISER UNE ANCRE QUI N'EXISTE QU'UNE FOIS** (#774, #775). Trois fois en deux lots — et *une garde d'ABSENCE est très sensible à son périmètre* |
> | ⑥ | ⛔ **`git checkout --` N'EST PAS UNE ANNULATION, C'EST UN ALIGNEMENT SUR LE DÉPÔT** (#775). Il a mangé deux gabarits d'e-mail non commités. *Une procédure qu'on suit trois fois sur quatre n'est pas une procédure* |
>
> ### 🔵 ET RIEN DE TOUT CELA N'A ÉTÉ VU À L'ÉCRAN
>
> Les cinq lots Stripe sont couverts par **des fiches**, pas par une recette. Il faut, pour les voir :
> une **clé publiable Stripe** en local (lots 2 et 5), `stripe listen --forward-to
> localhost:6003/webhooks/stripe` **et** un compte connecté de test (lots 3 et 4), **Mailpit** pour
> lire l'e-mail (lot 3), et les **quatre zones de dépôt de photos** pour R48.2 ②.

| PR | lot | ce qu'il a trouvé |
|---|---|---|
| **#769** | **R48.2 ②** — une seule tuile d'ajout | ⛔ **un dépouilleur de commentaires qui annonçait une dette PAYÉE alors que le balayage voyait moins** · le constat nommait la mauvaise surface · et **la 4ᵉ surface avait raison depuis le 17/10** |
| **#770** | **D341 gravée** — aucun code | la validation « R62 ok » **lue dans son périmètre** : elle autorise le code, pas le Dashboard |
| **#771** | **R62 lot 1** — la session de compte | ⚠️ **deux points de mon propre audit étaient faux** · et **une fiche du SITE a rougi sur un lot de SERVICE**, comme elle l'avait annoncé |
| **#772** | **R62 lot 2** — le RIB dans Yamba | ⛔ **deux gardes du dépôt ont mordu**, dont le recensement des couleurs — et la réponse n'était pas « deux lignes de plus » |

> ### ⛔️ TROIS CHOSES À LIRE AVANT DE REPRENDRE
>
> **① LE PARCOURS STRIPE EST ENGAGÉ, ET DEUX LOTS SUR SIX SONT LIVRÉS.**
>
> | PR | contenu | état |
> |---|---|---|
> | **1** | `POST /carrier/account-session` — une session **par usage** | ✅ **#771** |
> | **2** | le **RIB sur le web** (`ConnectPayouts`) | ✅ **#772** |
> | **3** | les **gardes de fraude** du changement de RIB | ⬜ ⚠️ **voir ② : l'ordre de l'audit est faux** |
> | **4** | les **webhooks** `account.external_account.*` | ⬜ |
> | **5** | l'**activation sur le web** (inscription **progressive**) | ⬜ |
> | **6** | le **mobile** | ⛔ **bloqué** (dev build + aperçu privé) |
>
> **② ⚠️ ET L'ORDRE 3 → 4 DE MON PROPRE AUDIT EST FAUX, MESURÉ EN LIVRANT LE LOT 2.** Le lot 3
> promet un e-mail *« ton RIB a été modifié »*. **Yamba ne peut pas savoir qu'il a été modifié avant
> le lot 4** : c'est le webhook `account.external_account.updated` qui l'apprend. Quant à la
> « confirmation » du lot 3, elle est **déjà livrée** — le lot 1 exige la fenêtre sudo pour l'usage
> `rib`. *Un découpage se vérifie en demandant ce que chaque lot SAIT au moment où il s'exécute* :
> **le 4 passe avant le 3**, et ce qui reste du 3 est l'e-mail + le journal, pas la confirmation.
>
> **③ ⛔ UNE VULNÉRABILITÉ CRITIQUE AVEC UN CORRECTIF NON MAJEUR, ET CE N'EST PAS CE LOT QUI L'A
> APPORTÉE.** `npm audit` dit **57** (47 modérées, 9 hautes, **1 critique**) là où la gouvernance
> écrit 48, mesuré le 05/12. **Mesuré des deux côtés** : le lock de `dev`, audité aujourd'hui, donne
> **exactement les mêmes 57**. La critique est **`mongodb`** (validation SRV qui peut rediriger le
> trafic hors du domaine attendu ; un délai d'attente qui peut exposer les réponses d'autres
> sessions), **`fixAvailable: true`** — un `npm audit fix` **sans `--force`**. `follow-redirects`
> (haute) de même. **C'est un lot `chore/deps` à part, jamais dans une PR de fonctionnalité.**
>
> ⚠️ *Un chiffre qui saute après une action n'a pas forcément été causé par elle* — et la mesure de
> contrôle est la seule façon de l'attribuer.

> ### ⚠️ LES QUATRE LEÇONS DE LA NUIT, ET ELLES SE RESSEMBLENT
>
> | # | la leçon |
> |---|---|
> | ① | ⛔ **UN BALAYAGE QUI VOIT MOINS N'EST PAS UN BALAYAGE QUI A MOINS À VOIR** (#769). `sansCommentaires` visait `/*` partout — y compris dans `accept="image/*"` — et a mangé la moitié d'un composant, faisant annoncer une **dette payée qui ne l'était pas**. *Un faux positif est inconfortable ; un faux négatif est pire, parce qu'il se tait.* **Dette : 40 fiches portent ce dépouilleur**, 38 non touchées aujourd'hui |
> | ② | ⚠️ **QUAND ON ARBITRE, LA PREMIÈRE QUESTION N'EST PAS « QUE DÉCIDER » MAIS « OÙ EST-CE DÉJÀ DÉCIDÉ »** (#769). `StepParcel` rendait une seule tuile depuis deux mois. Troisième fois : D110 sur `AppContainer`, A224 lot 4 sur `getInitials` |
> | ③ | ⚠️ **LISEZ LE SDK INSTALLÉ, PAS SEULEMENT LA DOC** (#771). L'audit disait d'« activer `external_account_collection` » : *« The default value for this feature is `true` »*. Le drapeau était levé ; **il manquait le composant** |
> | ④ | ⚠️ **UNE FICHE QUI DIT D'AVANCE CE QU'ON FERA LE JOUR OÙ ELLE ROUGIRA VAUT MIEUX QU'UNE FICHE QUI A RAISON** (#771). `refus-de-l-api.spec.ts` avait écrit, des mois plus tôt, *« c'est là, avec le cas réel sous les yeux, qu'on décidera de le traduire ou de le nommer »* — le rouge est devenu une décision de dix minutes |

> ### ✅ R48.2 ② — UNE SEULE TUILE D'AJOUT (#769), ET TROIS TROUVAILLES EN COMPTANT
>
> | # | la trouvaille |
> |---|---|
> | ① | **le constat nommait la mauvaise surface** : il annonçait « quatre tuiles sur la remise » ; mesuré, la remise en montrait **2**, la prise en charge **4**, le signalement **5** — le record. *Un constat qui nomme la mauvaise surface fait chercher au mauvais endroit* (D280 ①) |
> | ② | **la QUATRIÈME surface avait raison depuis le 17/10** — `StepParcel` passait déjà `Math.min(photos.length + 1, MAX)`. L'arbitrage demandé était **déjà tranché sur une surface sur quatre, et personne ne l'avait regardée**. *Quand on arbitre, la première question n'est pas « que décider » mais « où est-ce déjà décidé »* (D110, A224 lot 4). **Mais sa règle vivait chez l'APPELANT** : `PhotoGrid`, le composant partagé, recevait le NOMBRE DE CASES — *un composant partagé qui accepte le résultat accepte aussi le mauvais résultat* (forme de D105 / D110). Il prend désormais le **plafond** ; le levier `maxSlots` n'existe plus |
> | ③ | **ma propre note d'arbitrage supposait une information perdue qui ne l'était pas** : **3 libellés d'aide sur 4** annonçaient déjà le maximum. *On ne remplace pas une information qu'on n'a pas perdue* |
>
> ### ⛔️ ET LA VRAIE TROUVAILLE : UN DÉPOUILLEUR QUI RASSURAIT, DANS DEUX BALAYAGES
>
> `sansCommentaires` visait `/*` **partout** — y compris dans **`accept="image/*"`**. Tant qu'aucun
> `*/` ne suivait, le motif non gourmand ne trouvait rien et **le défaut dormait** ; le premier
> commentaire JSX ajouté après cette ligne l'a réveillé, et le dépouilleur a mangé la moitié d'un
> composant. **`plancher-de-lisibilite.spec.ts` a alors annoncé une dette PAYÉE qui ne l'était pas.**
>
> > *Un balayage qui voit moins n'est pas un balayage qui a moins à voir* — et c'est le sens le plus
> > dangereux d'un faux positif : **celui qui rassure.** *Un faux positif est inconfortable ; un faux
> > négatif est pire, parce qu'il se tait.*
>
> ⚠️ **DETTE NOMMÉE, CHIFFRÉE : 40 fiches portent un dépouilleur de cette forme**, 38 non touchées
> *aujourd'hui* (elles ne lisent aucun des 3 fichiers contenant `image/*`). Remède = un module pur
> partagé, **lot à part** (40 fichiers, trois projets).
>
> ### ⚠️ ET LA GARDE DE GOUVERNANCE A MORDU CE LOT-CI
>
> `sections-datees.spec.ts` a rougi en nommant **R61.2**, dont l'en-tête portait encore
> « PR à venir » alors que le lot avait fusionné en **#768** la veille. *Dater l'en-tête n'est pas la
> dernière étape du lot précédent, c'est la PREMIÈRE du suivant.*
>
> **Chiffres** : `tuile-dajout.spec.ts` **19 → 42** · **user-ui 1 834 → 1 860 / 114 suites** ·
> **quatre contre-essais, quatre rougissements** (9 · 5 · 2 · 2) · aucune dépendance, aucun champ.
>
> 🔵 **Jamais vu à l'écran** : les quatre zones de dépôt de photos.

> ### ▶︎ CE QUI EST EN COURS — LE PARCOURS STRIPE (R62), VALIDÉ ET GRAVÉ
>
> L'utilisateur a dit **« en priorité le parcours Stripe »**, puis **« R62 ok »** : c'est **la
> validation que son propre brief exigeait** (*« aucune modification de code ni de configuration
> Stripe tant que je n'ai pas validé »*). Le code est engagé, **décision gravée AVANT** : **D341**.
>
> **Ordre A → B → C** (l'inverse du brief, et c'est l'apport de l'audit) : **le RIB d'abord** (seul
> lot sans blocage), **l'activation sur le web** ensuite, **le mobile en dernier** — il demande un
> *development build* **et** l'accès à un aperçu privé. *On ne fait pas dépendre un lot livrable de
> deux autorisations.*
>
> | PR | contenu | état |
> |---|---|---|
> | **1** | `POST /carrier/account-session` — une session **par composant demandé** | ▶︎ **en cours** |
> | **2** | le **RIB sur le web** (`ConnectPayouts` + `external_account_collection`) | ⬜ |
> | **3** | les **gardes de fraude** du changement de RIB (sudo D65, e-mail + lien de signalement, journal) | ⬜ |
> | **4** | les **webhooks** `account.external_account.*` | ⬜ |
> | **5** | l'**activation sur le web** (inscription **progressive** : `currently_due`) | ⬜ |
> | **6** | le **mobile** | ⛔ **bloqué** (dev build + aperçu privé) |
>
> ⚠️ **LA VALIDATION SE LIT DANS SON PÉRIMÈTRE.** « R62 ok » autorise **le code** ; elle **ne vaut pas**
> pour le **Dashboard Stripe** (image de marque, pays, informations publiques) ni pour la **demande
> d'accès** à l'aperçu privé — deux gestes qui n'appartiennent qu'au propriétaire. *Une autorisation
> se lit dans son périmètre, pas dans son enthousiasme.*
>
> ⛔ **ET UNE RÈGLE MANQUE ENCORE, QU'AUCUN CODE NE DEVINERA** : la **protection des versements** après
> un changement de RIB récent (délai ? vérification ?). *Le schéma porte déjà `bankAccountChangedAt`,
> il ne manque que la règle.*

**Le lot précédent, #764** (`451cec28`) — **quatre lots dans la soirée du 16/12**, chacun avec
**21/21 contextes requis verts, confrontés par nom** :

| PR | lot | ce qu'il a trouvé |
|---|---|---|
| **#758** | le fil direct sur le **TÉLÉPHONE** | **D102 deux fois** · le site offrait « Discuter » à un bloqué · `discussionProposable` vrai sur son propre profil |
| **#760** | **D339 arbitrée** — dérogation ACCEPTÉE | sur le site, un message direct ne produisait **aucun signal** : `Header.tsx` comptait une messagerie sur deux pour **cinq** surfaces |
| **#762** | **R60** — le `<script>` de `layout.tsx` | ce n'était **pas un défaut** : avertissement de DÉVELOPPEMENT seul, non reproductible, et sans échappatoire correcte |
| **#764** | **R61 / D340** — la notification du fil direct | **un contre-essai RESTÉ VERT** : la garde vérifiait qu'une chaîne FIGURAIT dans le code, et `if (false && …)` la laissait verte |

> ### ✅ D338 1F EST TRANCHÉE — ET D339 EST PÉRIMÉE, COMME SON § 1G L'ANNONÇAIT
>
> Verdict (D340) : **notification in-app OUI** dès le premier message · **e-mail NON** · **aucun
> seuil**. Deux mesures l'ont débloqué, et aucune n'était dans l'énoncé : `Notification.bookingId`
> est **optionnel** (rien à mentir) et **aucune préférence de communication par TYPE n'existe**
> (donc *un e-mail transactionnel ne se refuse pas*).
>
> ⚠️ **Le refus de l'e-mail porte son échéance** : il tient **tant qu'une préférence par type
> n'existe pas**. *Un refus sans échéance devient une coutume.*
>
> **L'agrégat `direct_thread` est OUVERT avec ses cinq pièces** : contrat (enveloppe à lui),
> événement dans la même transaction, relais élargi (il lit la liste **du contrat**), purge par
> LISTE (pas un second cron — *un cron qui partage son nom n'est pas deux crons, c'est un cron qui
> clignote*), branche de consommateur, et la présentation sur les deux fronts.
>
> ### ⚠️ LA LEÇON DE LA SOIRÉE, ET ELLE VAUT POUR TOUTE FICHE NEUVE
>
> **Un contre-essai sur quatre est resté VERT.** La garde vérifiait que la chaîne `p.authorId`
> **figurait** dans le contrôleur ; `if (false && …)` la laissait verte. *Vérifier qu'un appel est
> écrit ne dit pas qu'il commande quoi que ce soit* (D283 ⑤).
>
> **Le remède n'est pas une meilleure expression régulière** : la règle est **sortie** du
> contrôleur (`interlocuteur-de-la-notification.rules.ts`, pure, **17 fiches qui la JOUENT**).
> **Hiérarchie des gardes, du plus faible au plus fort** : « la chaîne figure » → « la structure est
> là » → **« la règle, jouée »**. Les deux premières ratent un bloc mort.
>
> ⚠️ **Et `TypeScript (fiches de test)` a attrapé un défaut de plus dans la fiche neuve** :
> `toBe(MOI === AUTRE ? MOI : AUTRE)`, un ternaire entre deux littéraux sans recouvrement — **jest
> était vert**, le résultat juste *par accident*. *Une fiche verte n'est pas une fiche correcte.*
>
> ### ⛔️ ET LA RECETTE DE #764 DEMANDE REDPANDA
>
> L'événement est écrit **dans la transaction**, donc vérifiable en base
> (`db.OutboxEvent.find({ aggregateType: "direct_thread" })`). Mais **c'est Kafka qui le porte
> jusqu'au consommateur** : sans broker, le relais ne publie pas, `notification-service` reste
> `degraded`, et **aucune `Notification` n'apparaît**. *Ce n'est pas un défaut du lot, c'est la
> chaîne qui n'est pas montée en local.*

> ### ✅ R60 EST TRAITÉ, ET LA MESURE A RECLASSÉ LE RETOUR
>
> Le neuvième retour du 15/12 n'était **pas un défaut du produit** : l'avertissement n'existe que
> dans `react-dom-client.development.js` (vérifié **par une fiche**, pas supposé), il ne se
> reproduit sur **aucune** des huit pages essayées, et l'échappatoire officielle de React
> (`isScriptDataBlock`) ne vaut que pour un script **non exécutable** — or le nôtre doit s'exécuter.
>
> **Il ne réapparaît que si l'hydratation est ABANDONNÉE** : *un avertissement qui ne se déclenche
> que lorsqu'autre chose est cassé n'est pas du bruit, c'est une alarme*, et la faire taire
> reviendrait à retirer un détecteur. Le lot garde donc l'alarme, **sans toucher une ligne de
> produit** : **9** fiches jouées par la CI (`anti-flash-du-theme.spec.ts`) + **4** au navigateur
> (`web-hyd.spec.ts`, § 7 bis du cahier 01-WEB, **jouées pour de vrai** : 4/4 en 52 s).
>
> ### ⚠️ QUATRE DÉFAUTS ÉTAIENT DANS MES PROPRES FICHES, ET LE QUATRIÈME EST LE PLUS INSTRUCTIF
>
> | # | le défaut |
> |---|---|
> | ① | WEB-HYD-2 exigeait *« le script est le PREMIER enfant du `<body>` »* et **rougissait sur du code juste** : React émet avant lui son marqueur de frontière, vide et masqué. *Ce qui compte n'est pas le RANG du script, c'est qu'aucun pixel ne soit peint avant lui* — la fiche a changé de NATURE, pas de liste d'exceptions |
> | ② | `sansCommentaires` retirait `/* */` **avant** `{/* */}`, laissant un `{}` orphelin |
> | ③ | « `themeInitScript` n'a qu'un appelant » ramassait **sa propre définition** |
> | ④ | **la fiche lit `node_modules/react-dom`, et ce chemin n'était dans AUCUNE entrée déclarée** de la cible `test` — elle aurait été resservie **verte depuis le cache** le jour où React bouge, *c'est-à-dire le seul jour où elle a quelque chose à dire* |
>
> ⛔ **LE ④ EST MOT POUR MOT UN PIÈGE DÉJÀ NOMMÉ DANS CE FICHIER** (« toute nouvelle fiche qui lit
> `context/`, `node_modules/` ou un autre projet doit y être déclarée »), et ce qui l'a rattrapé est
> une **RELECTURE**, pas une structure. *Une leçon écrite n'est pas une leçon apprise.* **À ajouter à
> la liste de contrôle de toute fiche neuve** : « ma fiche lit-elle quelque chose hors du projet ? »,
> au même titre que « ai-je fait un contre-essai ? ».
>
> ### ⛔ ET CE QUE R60 NE GARDE PAS EST NOMMÉ
>
> **Aucun balayage des causes d'écart d'hydratation** (`Date.now()`, `Math.random()`,
> `typeof window`, `localStorage` en rendu) : tous légitimes dans un `useEffect`, un gestionnaire ou
> un initialiseur d'état client. *Un faux positif dans un balayage coûte autant qu'un trou, parce
> qu'on finit par le désactiver.*

> ### ✅ D339 EST TRANCHÉE — « LA DÉROGATION EST ACCEPTÉE », SOUS CONDITION
>
> Demande du propriétaire : *« tranche la D339 »*. La candidate posait deux issues ; **c'est la
> première** — accepter que le fil direct n'émette aucun événement outbox, hors D2.
>
> | # | motif de l'acceptation |
> |---|---|
> | ① | elle **décrit honnêtement le code de #753**, et ses trois mesures sont réelles |
> | ② | elle **n'est nuisible à rien** : aucun événement écrit, donc aucune fuite, aucune ligne d'échec |
> | ③ | l'autre issue **ferait décider une question de PRODUIT par une règle de FORME** — notifier sur un **premier contact non sollicité** est un vecteur de démarchage |
>
> ⚠️ **ET L'ARBITRAGE A TROUVÉ CE QUE LE § 1D NE VOYAIT PAS.** L'entrée se déclarait tenable *« parce
> que aucune projection inter-services ne lit le fil direct »* — **et ne disait rien du DESTINATAIRE**.
> Mesuré avant de trancher : sur le **site**, écrire à un inconnu ne produisait **strictement aucun
> signal** (`Header.tsx:73` ne comptait qu'une messagerie sur deux, pour **cinq** surfaces). *Un fil
> qu'on peut ouvrir vers n'importe qui, et dont le destinataire n'est averti par rien, n'est pas une
> dérogation tenable : c'est une fonctionnalité qui échoue en silence.*
>
> **L'acceptation est donc CONDITIONNÉE à la pastille in-app**, payée par #760 **sans un seul
> événement**. ⚠️ **Si quelqu'un simplifie un jour cette pastille en `conversationsData?.totalUnread`,
> il ne casse pas un affichage : il rend une dérogation du registre intenable sans le savoir.** La
> fiche `fil-direct-parite.spec.ts` § ⑥ le garde, et son commentaire le DIT — *un `expect` ne porte pas
> son motif.*
>
> ### ▶︎ CE QUI PÉRIME D339 — DEUX DÉCLENCHEURS, DONT UN AJOUTÉ PAR L'ARBITRAGE
>
> | # | le déclencheur |
> |---|---|
> | ① | **au premier consommateur inter-services** : on n'ajoute pas un événement, on **OUVRE un agrégat** `direct_thread` avec son filtre de relais, sa branche de consommateur et sa purge **dans le même lot** |
> | ② | **NEUF** : le jour où le signal doit **sortir de l'app** — une poussée, un e-mail. *Une pastille se CALCULE à la lecture ; une notification s'ÉMET.* C'est cette frontière, et non la règle de forme, qui dit quand D2 reprend ses droits |
>
> ⛔ **CE QUI RESTE AU PROPRIÉTAIRE, et l'arbitrage refuse de le trancher** : **D338 1F**, le POIDS d'un
> premier message d'inconnu — in-app seulement ? e-mail ? à partir de quel seuil ? — et la protection
> contre le démarchage par notification. *Prétendre l'avoir décidé parce qu'on a réparé une pastille
> serait le même mensonge que « Bientôt disponible ».*

> ### ⏸ OÙ EN EST #758, EXACTEMENT
>
> | | état |
> |---|---|
> | le code | ✅ fusionné — **aucune ligne serveur** |
> | les trois documents cumulatifs | ✅ complétés (**ajout seul**, 0 suppression mesurée au `numstat`), en-tête **daté #758** |
> | le backlog | ✅ R56.4 inscrit **avant** le code (`2f5c59a1`), tableau de suivi à jour |
> | la CI | ✅ **21/21 requis** |
> | la **recette sur appareil** | ⬜ **JAMAIS JOUÉE** — iOS et Android sont en 🟡, **pas** en ✅ |
>
> ⚠️ **Le seul contrôle qui a été joué sur le code mobile est le BUNDLE SERVI** (15,4 Mo / 200, les
> sept modules neufs présents et correctement liés — `_libFilDirect.filDirectDeLApi`). *Un lot dont on
> a vérifié le bundle n'a pas été vu : il a été prouvé présent.* La recette, elle, reste à jouer, et
> c'est pour cela que les deux colonnes de téléphone portent 🟡.
>
> ### 📏 LA LIGNE DE RÉFÉRENCE DES TESTS DE `CLAUDE.md` A DÉRIVÉ DE **1 119 FICHES EN TROIS JOURS**
>
> Elle dit **8 590 / 494** (mesuré le 13/12). **Mesuré le 16/12, sans cache, les huit projets un par
> un : 9 709 fiches / 555 suites.**
>
> | projet | `CLAUDE.md` (13/12) | mesuré 16/12 |
> |---|---|---|
> | auth-service | 934 | **1 002** (89 suites) |
> | trip-service | 657 | **657** (42) — inchangé à la fiche |
> | deal-service | 819 | **1 037** (70) |
> | notification-service | 137 | **137** (12) — inchangé |
> | message-service | 157 | **218** (25) |
> | api-gateway | 76 | **76** (4) — inchangé |
> | user-ui | 1 439 | **1 828** (113) |
> | mobile | 4 371 | **4 754** (200) |
>
> **Trois projets sur huit n'ont pas bougé d'une fiche**, et c'est la partie utile : *une référence dit
> aussi où le travail est allé.* ⚠️ **Non corrigée dans `CLAUDE.md`** — c'est une passe à part, et
> *un chiffre dans un document de gouvernance porte sa date, ou il ment* (D225) : celui-ci porte la
> sienne, ce qui est exactement ce qui rend la dérive visible au lieu de silencieuse.

> ⚠️ **ET LE BACKLOG EN PORTE ENCORE CINQ, MESURÉS LE 16/12** — `R41.2`, `R41.4`, `R41.5`, `R41.11`,
> `R41.15`, tous **en cellule de tableau**, tous des lots du 13/12 **déjà fusionnés**. Le HANDOFF de
> #752 annonçait « zéro « PR à venir » périmé dans la doc technique **et** dans le backlog » : *c'était
> vrai de la doc, et faux du backlog.* Ce n'est pas corrigé ici, et c'est délibéré — R49.1 a déjà
> tranché le principe : *un numéro faux est pire qu'un numéro absent*, et retrouver lequel des quatre
> PR citant `R41.13` a livré `R41.2` demande une passe à part. **Dette nommée, pas réparée.**
>
> *Une garde qui tolère un en-tête en vol reste verte sur un en-tête périmé* : la fiche
> `sections-datees.spec.ts` ne voyait rien, parce que son quota de 1 était occupé par un marqueur
> devenu faux. **On vérifie après la fusion, pas seulement avant.**

> ## ⏸ LA SESSION S'EST ARRÊTÉE ICI — CE QU'IL FAUT SAVOIR AVANT DE REPRENDRE
>
> **Rien n'est en vol, rien n'est à moitié fait.** `dev` == `origin/dev` (`25ccc0e0`), **zéro PR
> ouverte**, **zéro branche** autre que `dev` et `main`, arbre de travail propre — les seuls fichiers
> non suivis sont ceux qu'on garde hors dépôt à dessein (`AGENTS.md` / `CLAUDE.md` par app,
> `yamba-logo-kit/`, `YAMBA-PROCESSUS-ARGENT.pdf`).
>
> ### 🔌 LA PILE A ÉTÉ LAISSÉE DEBOUT, ET ELLE NE SURVIVRA PAS AU REDÉMARRAGE
>
> | quoi | où | relance |
> |---|---|---|
> | les **six** services | 8080 · 6001 · 6002 · 6003 · 6004 · 6005 | `npm run dev` |
> | **Metro** (Expo Go) | `exp://192.168.1.155:8081` | `npx nx start @yamba-app/mobile` |
> | le **site** | `localhost:3000` | `npx nx dev user-ui` |
>
> ⚠️ **`notification-service` tourne, donc `/api/status` répond `ok`** — contrairement aux sessions
> précédentes où il était éteint et où le 503 était « normal par construction ». Il loguera des
> erreurs Kafka sans Redpanda : **c'est attendu et sans effet sur l'app.**
>
> ⚠️ **`nx dev user-ui` réécrit `next-env.d.ts`** (`./.next/types/` au lieu de `./.next/dev/types/`).
> Mordu cette session, restauré avant la PR. **Regarder `git status` après chaque passe de front** —
> *le bruit dans `git status` est là où un vrai changement va se cacher.*
>
> ⚠️ **Et `nx serve` n'a PAS reconstruit** après une modification de `auth-service` : `dist/main.js`
> est resté 14 minutes plus vieux que la source, et j'ai failli accuser le front d'un défaut qui
> n'existait pas. **Réflexe à prendre** : `ls -l apps/<service>/dist/main.js` contre `ls -l` du fichier
> modifié, AVANT d'accuser le code qu'on vient d'écrire.
>
> ### 🧪 DEUX FILS DIRECTS DE RECETTE DORMENT EN BASE — ce sont des DONNÉES DE TEST
>
> | fil | paire | messages |
> |---|---|---|
> | `6b21bdc79668cdff2ad6141e` | **Marc ↔ Aminata** | 3 (dont « 742891 » et un numéro signalé) |
> | `6b21c08ab815758b869c8764` | **Enrique Marven ↔ João** | 1 |
>
> Ils sont **délibérément gardés** : ils donnent quelque chose à regarder sur
> `/fr/dashboard/messages` sans avoir à tout rejouer. Les neuf fils VIDES créés par la recette du
> plafond ont été supprimés. *Une donnée de test qu'on ne nomme pas devient une donnée dont personne
> n'ose plus dire si elle est vraie.*
>
> ⚠️ **Le compteur de plafond d'Aminata est à 10 sur 24 h glissantes** (fenêtre ouverte le 15/12 au
> soir) : jusqu'à son expiration, **toute nouvelle ouverture de fil par Aminata répondra
> `DAILY_LIMIT_REACHED`**. Ce n'est pas un défaut — c'est le verrou qui fait son travail.

> ## ▶︎ REPRENDRE ICI
>
> **R56 EST SERVI SUR LES DEUX FRONTS** : #753 le serveur, #755 l'écran du site (**vus**), **#758 le
> téléphone** (en vol). La demande du 15/12 — *« valable sur le web et sur mobile »* — est servie en
> entier **dès que #758 fusionne**. Il reste :
>
> | | le lot suivant | pourquoi lui |
> |---|---|---|
> | **①** | **la RECETTE de #758, #760, #762 et #764** | iOS et Android portent 🟡 : *livré, recette non jouée*. Rien de ce lot n'a été vu à l'écran — seulement le **bundle servi** (15,4 Mo, modules liés). Où regarder : plus bas |
> | **②** | ➖ **D338 1F est TRANCHÉE aussi** (#764, D340) — reste **une préférence d'e-mail par TYPE** | c'est elle, et elle seule, qui rouvrirait le refus de l'e-mail. Aujourd'hui `emailSuppressedAt` coupe **tout ou rien** : un membre ne peut refuser **aucun** type en particulier |
> | **③** | ➖ **R60 est traité** (#762, le 16/12) | le neuvième retour du 15/12 n'était **pas un défaut** : avertissement de développement seul, non reproductible. L'alarme est gardée par **13** fiches, et ce qui n'est pas gardé est nommé |
> | **④** | **la recette des onze autres** | **onze lots sont en 🔵 ou 🟡**, dont deux qui ne se voient qu'avec un lecteur d'écran |
>
> ### ▶︎ #758 EN DÉTAIL — CE QU'IL A LIVRÉ, ET LES TROIS DÉFAUTS QU'IL A TROUVÉS
>
> **Livré** : les cinq routes `/messages/direct/*` dans la couche réseau du téléphone (fichier **à
> part** de `messages.api.ts`, D338 jusqu'au réseau) · `lib/fil-direct.ts` · **un** composant
> « Discuter avec X » monté par la fiche d'un trajet **et** le profil public (48 pt dans les quatre
> états) · `app/direct/[id].tsx` et sa pile · l'onglet Messages réunissant **deux sources** ·
> **trois** modules dupliqués à l'octet + `pour-la-liste.ts` · i18n `direct.*`.
>
> | # | le défaut trouvé **en branchant**, non demandé |
> |---|---|
> | ① | **D102, DEUX FOIS** — `counterpart.id` (servi depuis F-PR1) et `PublicUser.id` (depuis R56.3) étaient **jetés** par les deux projections du téléphone. Sans eux, rien n'apparie un membre : `POST /messages/direct` prend un `memberId`, jamais un slug. *Un champ qu'on ne lit pas n'est pas un champ inutile : c'est une question qu'on ne peut pas encore poser* |
> | ② | **le SITE proposait « Discuter avec X » à quelqu'un qu'on avait bloqué** — `FollowSidebar` posait la garde BLO-07, `ItineraryCard` ne la posait pas. *Partager un composant ne partage pas la question de savoir s'il doit être là.* Troisième forme du défaut de R56.1 |
> | ③ | **`discussionProposable` rendait VRAI sur son propre profil** — le site n'en réchappait que par une condition structurelle écrite dans un AUTRE fichier ; le téléphone affichait « Discuter avec \<moi\> » |
>
> ⚠️ **La correction de ③ a fait rougir une fiche qui AVAIT RAISON** (le verrou « jamais l'un sans
> l'autre », motivé par : *un produit où l'on ne peut plus réserver mais où l'on peut encore écrire a
> une porte dérobée*). On a **aligné la doctrine** — `reservationProposable` refuse « soi-même » elle
> aussi, **zéro changement de comportement** (ses deux appelants passent `estSonProfil: false` en dur,
> donc la valeur était inatteignable, ce qui explique qu'elle ait dérivé sans bruit) — plutôt que de
> desserrer le verrou. *Un verrou qu'on desserre pour faire passer une correction est un verrou qu'on
> supprime.*
>
> ### ⚠️ ET LE QUATRIÈME MODULE N'A PAS ÉTÉ DUPLIQUÉ — LE HANDOFF PRÉCÉDENT DISAIT « LES TROIS », LE BACKLOG « LES QUATRE »
>
> Le téléphone avait **déjà** sa règle de groupement par jour (`lib/fil.ts`, D173), et mieux conçue :
> clé stable `AAAA-MM-JJ`, mise en forme laissée à l'écran (D108). Dupliquer `groupes-par-jour.ts` à
> l'octet y aurait créé une **seconde** règle — *le défaut « compte les copies » commis en appliquant la
> règle qui l'interdit.* `groupesParJour` est devenue **générique** (elle ne lit que `creeA` ; paramètre
> de type à valeur par défaut, **aucun appelant touché**) et une fiche compare les deux **règles** au
> lieu de leurs octets. **Trois paires à l'octet, pas quatre.**
>
> ### ▶︎ CE QU'IL FAUT REGARDER SUR L'APPAREIL — LA RECETTE DE #758
>
> | # | geste | attendu |
> |---|---|---|
> | ① | fiche publique d'un trajet, **connecté**, Voyageur inconnu | **« Discuter avec X »** sous sa présentation, 48 pt |
> | ② | j'appuie | le fil s'ouvre, je peux écrire |
> | ③ | **profil public** du même membre (sous « Suivre ») | **le même** bouton, le même libellé |
> | ④ | depuis les deux endroits | **la même** discussion, jamais deux |
> | ⑤ | **mon** propre trajet / **mon** propre profil | **aucun** bouton |
> | ⑥ | un membre que **j'ai bloqué** | **aucun** bouton sur son profil |
> | ⑦ | un membre avec qui j'ai **déjà une réservation** | le bouton ouvre **le fil du deal**, pas un second fil |
> | ⑧ | onglet **Messages** | **une** liste : « Discussion » et corridors mêlés, la plus récente en tête |
> | ⑨ | une discussion non lue | la **pastille de l'onglet** la compte |
> | ⑩ | un fil de plusieurs jours | chaque journée porte **sa date** au-dessus de ses messages |
> | ⑪ | **visiteur déconnecté** | le bouton mène à la **connexion**, jamais un refus |
> | ⑫ | **sur le SITE** (#760) : un inconnu m'écrit | la **bulle de messages de l'en-tête** l'inclut — c'est la condition de D339, pas un détail |
> | ⑬ | 2 non-lus en réservation + 3 hors réservation | la pastille dit **5**, sur les deux fronts |
> | ⑭ | **#762** : `RECETTE-01-WEB.md` **§ 7 bis** (WEB-HYD-1 → 4) | accueil FR/EN, ce qui précède le script dans le `<body>`, la bascule de thème, et un **rechargement dur** connecté — *une navigation interne ne rejoue pas l'hydratation* |
> | ⑮ | **#764**, ⚠️ **REDPANDA LANCÉ** : un inconnu m'écrit | la **cloche** porte « Nouveau message de \<prénom\> » + un extrait, sur les **deux** fronts. Sans broker : rien, et c'est attendu |
>
> ⚠️ **Aminata a un compteur de plafond à 10 sur 24 h glissantes** (voir plus bas) : toute nouvelle
> ouverture de fil **par elle** répondra `DAILY_LIMIT_REACHED`. Pour éprouver ⑬ (« la onzième dit qu'il
> faudra réessayer »), c'est **le bon compte** ; pour éprouver ② et ③, en prendre un autre.
>
> ### ➖ LE BLOC « LE LOT ① EN DÉTAIL » A ÉTÉ SERVI PAR #758
>
> Il mesurait ce qui manquait au téléphone (« zéro route `/messages/direct`, zéro bouton,
> `discussionProposable` déjà là ») et annonçait que *« un lot qui croit porter un portage porte en
> fait une décision d'interface »*. **C'était juste** : la décision a été prise le 16/12 (les deux
> pages, un seul composant) et le lot est en vol. Le détail de ce qu'il a livré est deux blocs plus
> haut ; celui-ci est **retiré plutôt qu'effacé**, pour qu'on ne le relise pas comme une tâche ouverte.
>
> ### ⛔️ ET UNE DÉCISION ATTEND LE PROPRIÉTAIRE, NÉE DE #753
>
> **La candidate D339** (registre) : *un fil direct n'émet aucun événement outbox*, ce qui **déroge à
> D2**, règle non négociable. Trois mesures l'imposaient (le relais ne draine que
> `aggregateType: "conversation"` · l'enveloppe exige `bookingId`/`shipperId`/`carrierId`, tous requis ·
> le consommateur marque `FAILED` tout type inconnu). **Deux issues** : accepter la dérogation tant que
> personne ne lit le fil direct, **ou** décider la notification d'un premier message d'inconnu — ce que
> D338 1F laisse ouvert — et en faire un lot.
>
> ⚠️ **Ce qui la périmerait est écrit dans l'entrée** : au premier consommateur, *on n'ajoute pas un
> événement, on ouvre un agrégat* (`direct_thread`) **avec son filtre de relais, sa branche de
> consommateur et sa purge, dans le même lot*. Un événement ajouté sans ces trois pièces recrée la fuite.
>
> ### ⚠️ LA LEÇON MÉCANIQUE DE LA SOIRÉE, À RELIRE AVANT D'EN EMPILER DEUX
>
> **Dix lots ouverts en parallèle ont produit un train de fusions**, parce qu'ils ajoutent tous une
> section **à la fin** des trois documents cumulatifs : **chaque fusion conflitait avec la suivante**, et
> il a fallu six passes de résolution. La résolution est toujours la même — *documents à AJOUT SEUL, on
> garde LES DEUX côtés* — mais *le vrai remède est de ne pas empiler : un lot fusionné avant le suivant
> ne conflite avec personne.*
>
> **Et après chaque fusion, dater l'en-tête du lot** dans `YAMBA-DOC-TECHNIQUE.md` : la garde de R49.2
> tolère **un seul** « PR à venir ». *Elle a mordu son auteur deux fois dans la soirée, et deux fois
> elle avait raison.*

> ### ▶︎ LES NEUF RETOURS DE LA RECETTE DU 15/12 AU SOIR — HUIT TRAITÉS
>
> | retour | ce que la mesure a dit | lot |
> |---|---|---|
> | « Render Error » dans le tunnel | un `useRef` **après** deux sorties anticipées — et **le garde-fou ne voyait pas les hooks à générique** (170 dans `src/app`) | **#742** ✅ |
> | `FORMATTING_ERROR "Semaine {n}"` | **ma régression de #739** : le module recevait le gabarit brut, or next-intl formate **à l'appel** | **#743** ✅ |
> | « je ne vois pas mon RIB » | `bankAccountLast4` **déclaré, lu trois fois, écrit NULLE PART** ; la donnée était déjà dans la réponse Stripe en main | **#744** ✅ |
> | « le retour refait tout le parcours » | le cadre des **sept** étapes n'avait qu'un retour ; **R25.4 avait déjà tout résolu** pour la publication | **#745** ✅ |
> | « les pages CGU n'existent pas » | **elles existent** — mais **cinq liens de l'accueil sur douze étaient morts**, dont les **mentions légales** | **#746** ✅ |
> | la carte sur deux lignes | ce n'est pas une mise en page à nous : **`CardField` → `CardForm`**, et ce changement **ouvrait une porte PCI** | **#747** ✅ |
> | « Bientôt disponible » sur le chat | bouton **`disabled` en dur**, sans condition — la messagerie existe depuis D61 | **#748** ✅ |
> | « fais une première version des mentions légales » | **neuf données de société manquent**, nommées ; le lien se **rallume tout seul** quand elles arrivent | **#749** ✅ |
> | `<script>` dans `layout.tsx` | ⬜ **NON TRAITÉ** — avertissement React 19 sur le script anti-flash du thème, pas un plantage | — |

> ### ⛔️ CE QUI ATTEND UNE DÉCISION OU UNE DONNÉE DU PROPRIÉTAIRE
>
> · **Les NEUF données de la société** (R57.1) — raison sociale, forme juridique, capital, siège,
> immatriculation (**numéro RCS + ville du greffe**), directeur de la publication, nom et adresse de
> **l'hébergeur**, **médiateur de la consommation**. ⚠️ *Les inventer serait pire qu'un lien mort.*
> **Les remplir rallume le lien du pied de page tout seul** ;
> · **R41.6** — les **CGV** et le **contrat de transport** : existent-ils (juriste, PDF) ? Sinon, que
> doit dire la case d'acceptation ? **Deux questions sans réponse depuis le 13/12** ;
> · **le RIB MODIFIABLE** — Express → Custom, ce qui **déplace la charge réglementaire (KYC) sur
> Yamba**. *Un développeur ne décide pas de qui porte une obligation légale* ;
> · **« une tuile ou N ? »** (R48.2) — trois écrans du site rendent une invite d'ajout **par place
> libre** ;
> · **quatre contenus** : « À propos », le blog, « Comment ça marche » (page ou ancre d'accueil).

> ### ▶︎ R56.3 (#755) — L'ÉCRAN, ET TROIS CHOSES QUE SEUL L'ŒIL A TROUVÉES
>
> **Livré** : un composant `BoutonDeDiscussion` partagé par **les deux pages** · quatre états · la
> sélection **discriminée** (`{genre:"deal"}` / `{genre:"direct"}`) · une **seule** liste entrelacée ·
> `DirectThreadView` · l'identifiant du membre servi par le profil public · user-ui **1 768 → 1 824
> fiches / 113 suites**.
>
> | | ce qui a été trouvé, et par quoi |
> |---|---|
> | ① | **IL Y AVAIT DEUX BOUTONS.** `FollowSidebar.tsx` portait encore `disabled` EN DUR + « Bientôt » — *le défaut que R56.1 dénonce*, intact sur le profil public. Trouvé en **comptant** les copies, pas en cherchant « le » jumeau |
> | ② | **`23:23` sans la date du jour** dans le fil direct — sur un fil de plusieurs journées, une information **fausse**, pas incomplète. Le fil de deal l'avait corrigé (D173) **dans un `useMemo` local** : la règle ne protégeait qu'une page, et a été repayée le jour même. **Trouvé en REGARDANT** |
> | ③ | **trois balayages ont rougi, et les trois avaient raison** : un dixième lecteur de refus à la main · un bouton à libellé sans hauteur · une dette de petits textes **payée** dont le fichier devait sortir de la carte |
>
> ⚠️ **ET J'AI FAILLI ACCUSER UN FRONT INNOCENT.** Le bouton était absent du profil connecté ; cause
> réelle : `dist/main.js` datait de **22:53**, ma modification de **23:07** — `nx serve` **n'avait pas
> reconstruit**. Sans `id`, le front rendait son état `chargement`, exactement ce qu'il devait faire.
> *Le contrôle qui tranche est le BUNDLE SERVI, jamais le typecheck* (D102) — **ni le code source**.
> Le réflexe : `ls -l dist/main.js` contre `ls -l` du fichier modifié, avant d'accuser quoi que ce soit.
>
> ⚠️ **Et `next dev` a bien réécrit `next-env.d.ts`**, comme `CLAUDE.md` le dit : `./.next/types/` à la
> place de `./.next/dev/types/`. Restauré avant la PR — *le bruit dans `git status` est là où un vrai
> changement va se cacher.*
>
> ### ▶︎ R56.2 (#753) — LE SERVEUR DU FIL DIRECT
>
> **Fait** : `DirectThread` + `DirectMessage` (collections NEUVES, aucun index existant touché) · les
> règles pures · le service ouvrir-ou-retrouver / poster / lister / marquer lu · **cinq routes** sous
> `/messages/direct` · `messaging.directThreadsPerDay` au catalogue (classe A : **52 → 53 clés**) ·
> message-service **157 → 218 fiches / 25 suites**.
>
> **Les trois choses à ne pas redécouvrir** :
>
> | | ce qui a été appris |
> |---|---|
> | ① | **la paire est TRIÉE avant écriture**, et le tri est lexicographique — `localeCompare` dépend de l'environnement, donc deux instances trieraient différemment et recréeraient deux fils *par intermittence* |
> | ② | **l'ORDRE des trois verrous est une mesure de sécurité** : le blocage avant la cible introuvable (*deux refus différents apprennent, par comparaison, qu'un blocage existe*), et le fil existant avant le plafond — le compteur n'est **même pas interrogé** |
> | ③ | **une doctrine écrite s'est périmée le jour du lot** : l'en-tête de `@packages/libs/blocage` disait « il n'y a aucun message à empêcher ». Exact en D244, faux à la minute où #753 passe. *Corrigé dans le lot même qui l'invalide* |
>
> ⚠️ **Et un balayage existant a rougi à tort** : `refusal-codes.spec.ts` cherchait la chaîne `code:` et
> ne voyait pas l'abréviation `{ code }` — six refus conformes déclarés « sans code ». **Cinquième fois
> en un mois**, dont une dans un détecteur (A224 lot 5). *On vise un USAGE, jamais une ORTHOGRAPHE.*
>
> ⚠️ **`prisma format` est à écarter sur ce dépôt** : mesuré, il réaligne **164 lignes sans rapport** (le
> fichier n'a jamais été formaté par la version courante) **et écrase les lignes vides à l'intérieur des
> commentaires `/** */`**. Diff passé de **261/164** à **107/0**.
>
> ### ▶︎ CE QUI RESTE DE D338 — LA NOTIFICATION, ET RIEN D'AUTRE
>
> **La décision est prise** (registre, ligne 418) : *un fil direct n'est pas une `Conversation` sans
> deal, c'est un autre objet.* Ce qui a tranché n'est **pas** le piège Mongo mais ceci : une
> `Conversation` porte **quatre gardes attachées à la transaction** (refus du code de livraison,
> signalement des coordonnées, rendez-vous, téléphone révélé 2 h avant la remise), et les fusionner
> obligerait **chaque garde à demander d'abord « y a-t-il un deal ? »** — *une garde qui doit commencer
> par demander si elle s'applique est une garde qu'on oubliera d'appliquer.*
>
> **Les cinq étapes, et où elles en sont** :
>
> | # | quoi | état |
> |---|---|---|
> | ① | `DirectThread` + `DirectMessage` au schéma | ✅ **#753** — paire triée sous `@@unique`, `prisma db push` passé, aucun index existant touché |
> | ② | le service : ouvrir-ou-retrouver, poster, lister, marquer lu | ✅ **#753** |
> | ③ | **les trois verrous d'abus** | ✅ **#753** — blocage bidirectionnel et NEUTRE · un seul fil par paire (structurel) · plafond `messaging.directThreadsPerDay`, **24 h glissantes**, dans les paramètres (D62) |
> | ④ | **le bouton du site** | ✅ **#755** — quatre états, **un seul composant** pour les deux pages |
> | ⑤ | **l'écran des messages** | ✅ **#755** — une seule liste entrelacée, sélection discriminée |
> | ⑥ | **le téléphone** (hors des cinq étapes, D338 1F) | 🟡 **#758** — les cinq routes, un bouton sur les deux pages, sa propre pile, la liste unifiée. **Recette non jouée** |
>
> ✅ **Les cinq étapes de D338 sont faites, et VUES.** Contre la base : un seul fil pour la paire **dans
> les deux sens** · six chiffres qui passent · numéro **signalé sans blocage** · tiers **403** ·
> blocage **neutre des deux côtés**, fil **lisible** et écriture fermée (BLO-01) · **plafond mordant
> exactement au onzième**, le fil *retrouvé* n'ayant rien consommé.
>
> **Non décidé** (D338 1F) : **la notification d'un premier message d'inconnu**, et elle seule.
> L'ouverture depuis le téléphone, qui était *la moitié manquante de la demande d'origine*, est livrée
> par **#758** — en vol, recette non jouée.

> ### ⚠️ TROIS PIÈGES PAYÉS AUJOURD'HUI, À NE PAS REPAYER
>
> · **Un fichier NON SUIVI vous suit d'une branche à l'autre.** La page des mentions légales, créée sur
> une branche et non commitée, a fait **rougir deux fiches** sur une autre branche — celles qui lisent
> le disque la voyaient. *Avant de changer de branche, regarder `git status`, pas seulement le diff* ;
> · **« Received + 3 » n'est pas un compte**, c'est le nombre de LIGNES du diff de Jest. Lu trois fois
> de travers aujourd'hui ;
> · **Un `nx test` local peut mentir** : une fiche qui lit un fichier hors des entrées déclarées du
> projet est servie **depuis le cache, et verte**. Corrigé via `fichiersLusParLesFiches` dans `nx.json`
> — **toute nouvelle fiche qui lit `context/`, `node_modules/` ou un autre projet doit y être
> déclarée.**

> ### ▶︎ LA SESSION D'APRÈS LE REDÉMARRAGE — HUIT PR, ET UN CHANGEMENT DE MÉTHODE
>
> | PR | lot | ce qu'il a trouvé |
> |---|---|---|
> | **#733** | **R48.2** — la tuile d'ajout de photo sur le site | **cinq copies privées** de la même tuile, six divergences, et **une tuile sans AUCUN nom accessible** |
> | **#734** | **R49.1** — les en-têtes de doc | **31 en-têtes** disaient « PR à venir » pour des lots fusionnés |
> | **#735** | le HANDOFF | — |
> | **#736** | **R50.1** — onze noms accessibles | **dix en anglais, un en français**, dont **six recopies de clés DÉJÀ traduites** |
> | **#737** | **R49.2** — la garde des sections | le remède de fond, un **quota de 1** |
> | **#738** | **R49.3** — les 37 datés sur preuve | **six en-têtes que ma propre garde ne voyait pas** |
> | **#739** | **R50.2** — le calendrier | ✅ **« Today, mardi 15 décembre »** à un francophone |
> | **#740** | **R51.1** — les ébauches | ✅ **« Help (UI only) »**, liée **deux fois** depuis l'accueil |
>
> ### ⚠️ LE CHANGEMENT DE MÉTHODE EST LE VRAI ENSEIGNEMENT DE LA SESSION
>
> Après quatre lots **tous marqués 🔵**, la question a cessé d'être « quel lot ensuite ? » pour devenir
> **« pourquoi est-ce que je produis ce que personne ne regarde ? »**. Le harnais Playwright pilote le
> Chrome du poste ; vérifier coûtait le même temps qu'un lot de plus.
>
> **Les trois derniers défauts de la session ont été trouvés en REGARDANT, et aucun balayage ne pouvait
> les atteindre** : le `Today,` du calendrier (l'attribut est produit par la bibliothèque, il n'est
> dans aucun fichier du dépôt), les deux ébauches en anglais, et la confirmation des huit noms
> accessibles. *Un balayage de code ne voit que le code ; ce que la page REND se voit dans la page.*
>
> ### ⚠️ ET MA CONFIANCE DANS UN `nx test` LOCAL ÉTAIT MAL PLACÉE
>
> La CI de #740 a échoué alors que la batterie était **verte en local**. Deux causes :
>
> **①** la garde de R49.2 **a mordu son auteur** — la section de R50.2 portait encore « PR à venir »
> alors que #739 était fusionnée. *C'est exactement ce pour quoi elle existe* ;
> **②** le vert local était un **coup de cache** : `sections-datees.spec.ts` lit
> `context/YAMBA-DOC-TECHNIQUE.md`, qui n'était **pas** déclaré dans les entrées du projet.
>
> *Une fiche qui lit un fichier hors des entrées de son projet est servie périmée — et le pire est
> qu'elle est servie VERTE.* **Mesuré dans les deux sens** : sans la déclaration `Cache: 1/1 hit` après
> modification du document, avec elle `Cache: 0/1 hit`. Le dépôt avait déjà le bon outil — le
> `namedInputs` **`fichiersLusParLesFiches`** — et mes trois fiches n'y avaient pas été ajoutées.
>
> ### ⛔️ CE QUI ATTEND UNE DÉCISION DU PROPRIÉTAIRE, NOMMÉMENT
>
> · **`/help`** — la page affiche « Help (UI only) » en anglais et **deux liens de l'accueil y mènent**.
> Écrire la page · retirer les liens · ou les pointer vers un contact. ⚠️ **le lancement est la fin du
> jalon 2 : elle partirait telle quelle** ;
> · **« une tuile ou N ? »** (R48.2) — trois écrans du site rendent **une tuile d'ajout par place
> libre** (quatre invites à zéro photo) là où le téléphone en rend **une**. La grille pleine dit aussi
> *combien de photos sont attendues* : les deux lectures se défendent ;
> · **`create-trip.copy.ts`** — **120 ternaires `isFr ? … : …`**, un dictionnaire parallèle entier hors
> de next-intl. ⚠️ **l'espagnol est le critère de fin du jalon 3**, et ce tunnel y échapperait en entier.
>
> ### ÉTAT DE LA PILE, LAISSÉE DEBOUT
>
> Cinq services (`gateway` · `auth` · `trip` · `deal` · `message`), **Metro** sur
> `exp://192.168.1.155:8081`, **le site** sur `localhost:3000`. `notification-service` éteint par choix
> (Kafka sans Redpanda) — **donc `/api/status` répond 503 par construction**, ce n'est pas un défaut.
> ⚠️ **Les clés ImageKit sont absentes** : tout téléversement échoue, et c'est ce qui bloque les deux
> derniers noms accessibles à vérifier.

> ### ▶︎ LE MAC A REDÉMARRÉ — LA PILE EST REMONTÉE, ET R48 A ÉTÉ TERMINÉ CÔTÉ SITE
>
> **La pile, d'abord** : Mongo (Atlas) et Redis (Upstash) sont **distants**, donc ni Docker ni
> Mailpit ne sont nécessaires. Cinq services relevés (`gateway` · `auth` · `trip` · `deal` ·
> `message`), **`notification-service` laissé éteint** — consommateur Kafka, Redpanda demanderait
> Docker. Conséquence écrite plutôt que subie : **`/api/status` répond 503 par construction**,
> l'agrégat tombant à `down` dès qu'un service manque. Metro en `--go`, et le **`hostUri` a été
> vérifié SUR LE LAN** (`192.168.1.155:8081`) : *le manifeste suit l'hôte de la requête*, donc une
> connexion par `localhost` ferait viser le téléphone lui-même.
>
> **Le bundle servi a été grepé, pas le code** : `_componentsUiTuileDajoutDePhoto.TuileDAjoutDePhoto`
> à **deux sites d'appel liés**, `_libTuileDePhoto.COTE_DE_LA_TUILE` lié. *On grepe le PRÉFIXE de la
> référence liée, pas le nom seul* — donc **aucun `--clear` nécessaire**.
>
> ### ▶︎ R49.1 — TRENTE ET UN EN-TÊTES DE LA DOC TECHNIQUE DISAIENT « PR À VENIR » (#734)
>
> **Trouvé en RANGEANT, pas en cherchant** : en datant l'en-tête de R48.2, `grep -c "PR à venir"`
> rendait **37** dans `YAMBA-DOC-TECHNIQUE.md`, dont **31 en-têtes de lots fusionnés** — jusqu'à
> `R41.13`, du 13/12. **C'est le défaut des marqueurs du 14/12, déplacé d'un fichier**, et il coûte la
> même chose : on lit la description d'un lot et *on ne peut pas retrouver son code*.
>
> **21 sur 31 sont datés**, chacun **prouvé** par un commit unique de `dev` citant son identifiant.
> **Les 15 autres ne le sont pas, délibérément** : les en-têtes se distinguent par ①②③ que les messages
> de commit ne portent pas — `R41.13` est cité par **4** PR, `R41.8` et `R41.12` par **3** chacune.
> *Un numéro faux est pire qu'un numéro absent : il a l'air d'une preuve.*
>
> ⚠️ **Et le fond n'est PAS corrigé** : dater 31 en-têtes à la main ne protège pas du 32ᵉ. Le défaut
> est qu'une section s'écrit **avant que son numéro existe** et que rien ne revient le poser. Deux
> remèdes **nommés, à arbitrer** : une fiche qui rougit sur tout « PR à venir » plus vieux que la
> dernière PR fusionnée, **ou** un geste de clôture qui date la section au moment de la fusion, là où
> les quatre signaux sont déjà croisés.

> ### ▶︎ R48.2 — LA DETTE QUE R48.1 AVAIT LAISSÉE ÉCRITE EST PAYÉE
>
> Sa colonne Web disait ⬜ *« le site a-t-il lui aussi deux formes d'ajout ? »*. **Mesuré : non —
> cinq copies privées de la MÊME tuile**, divergentes sur six points, et le « un contre quatre » de
> R48.1 est là, **passé de la forme au symbole** (un `Plus` contre quatre `Camera`, et l'un est
> encore le tunnel).
>
> **Le défaut le plus grave ne se voit pas à l'œil** : la tuile de « Ma version » n'avait ni texte ni
> `aria-label`, avec son glyphe en `aria-hidden` — un lecteur d'écran annonçait **« bouton »**. C'est
> **D105 mot pour mot, sur le front que D105 n'a pas visité**. Le nom est désormais **exigé par la
> signature**, pas recommandé par un commentaire.
>
> ### ⚠️ ET LA FICHE A EU TORT DEUX FOIS — c'est la leçon du lot
>
> `/\bCamera\b/` ramassait le glyphe d'une **vignette sans aperçu**, qui tient lieu de photo et
> n'invite à rien ; `/\baddLabel\b/` ramassait le **nom d'une prop** dans une déclaration de type.
> *On vise un usage, jamais une orthographe* — **sixième fois ce mois-ci, et la première où c'est le
> CODE qui avait raison contre la fiche.** Les deux faux positifs sont **gardés comme contre-essais** :
> *une fiche qui s'est trompée doit retenir de quoi.*
>
> **Hors périmètre, assumé et écrit** : *« une tuile ou N ? »* — trois surfaces du site en rendent
> **une par place libre** (quatre invites côte à côte à zéro photo) là où le téléphone en rend **une**.
> La grille pleine dit aussi **combien de photos sont attendues** : les deux lectures se défendent,
> donc **la question revient à l'utilisateur** et n'a pas été tranchée seul.

> ### ▶︎ LA SOIRÉE DU 15/12 — CINQ RETOURS DE PLUS, SUR L'APPAREIL RÉEL (#724 → #731)
>
> **La recette a repris sur l'iPhone, et elle a démenti trois livraisons.** C'est le meilleur emploi
> possible du marqueur 🔵 : *livré, jamais vu* — et vu, enfin.
>
> | retour | ce que la mesure a dit | lot |
> |---|---|---|
> | *« pickup »* (trouvé par moi, non demandé) | **16** occurrences du mot anglais dans une valeur **française** du site, **0** sur le téléphone | **#726** |
> | *« la barre est plus foncée quand je suis connecté »* | le layout **ne lit ni session, ni membre, ni jeton** : c'est le **matériau translucide** qui échantillonne les cartes qui défilent dessous | **#727** |
> | *« je suis connecté et il me propose la page de connexion »* | **R18 mot pour mot**, six jours après sa livraison : la ré-évaluation n'allait que de `authenticated` → `anonymous` | **#728** |
> | *« la page remise n'a toujours pas changé »* | **deux gouttières** sur le même nœud (`gap` dans la feuille, `rowGap` dans la surcharge) — rien ne dit laquelle gagne | **#729** |
> | *« elle affiche toujours le suivi horizontal »* | **deux objets dans le code, un seul à l'œil** : la frise était partie, le ruban de D258 était resté | **#730** |
> | *« l'ajout de photo doit être identique partout »* (capture) | **une** tuile pointillée contre **quatre** boutons — et la tuile n'était qu'un **style privé** | **#731** |
>
> ### ⚠️ TROIS DE MES LIVRAISONS ONT ÉTÉ DÉMENTIES PAR L'ŒIL, ET C'EST LA LEÇON DE LA SOIRÉE
>
> R43.4 ③ était **juste, mesuré, gardé par 23 fiches — et invisible**. R43.4 ② avait tenu **sa lettre**
> et manqué **son intention**. R18 était **livré et faux dans la vraie vie**.
>
> *Un correctif livré et invisible vaut un correctif absent.* Et : **deux objets dans le code ne font
> qu'une seule chose à l'œil** — quand l'utilisateur dit « ça n'a pas changé », il faut chercher ce
> qu'il VOIT, pas ce qu'on a écrit.
>
> ### CE QUE LA PAGE DE REMISE EST DEVENUE, EN TROIS LOTS
>
> | état | ce matin | après #730 | **après #731** |
> |---|---|---|---|
> | libre | 448 | 396 | **432** |
> | photo + appel | 546 | 494 | **464** |
> | essais montrés | 572 | 520 | **490** |
> | **verrouillé** | 596 | 544 | **514** |
>
> Plafond **627**. La respiration atteint **28 pt dans les quatre états** sur un grand écran.
>
> ### TROIS DOCTRINES RENVERSÉES, TOUTES LES TROIS PAR L'UTILISATEUR ET TOUTES LES TROIS ÉCRITES
>
> · **D258 ③** (le ruban « doit toujours apparaître ») → retourné, **avec sa raison**, pas supprimé ;
> · **D258 ①** (un seul bouton pleine largeur) → la **forme** change, le **fond** reste (la feuille de
> choix est intacte) ;
> · **le matériau natif de la barre** (D143, « pas des imitations ») → échangé contre la **constance**,
> gravé en D335 (1C).
>
> *Un arbitrage qui contredit une doctrine se grave, sinon il se redécouvre comme une faute.*
>
> ### ET DEUX FOIS, LE CODE DISAIT VRAI PENDANT QUE LA GOUVERNANCE DISAIT FAUX
>
> Déjà vu l'après-midi (la hauteur de la remise, le champ du RIB). Le soir : le **modèle de hauteur**
> décrivait une exclusion que `deliver.tsx` n'applique pas. **Troisième fois ce mois-ci qu'un budget
> est corrigé en lisant le code plutôt que son commentaire.**

> ### ▶︎ LA RECETTE SUR UN iPHONE PHYSIQUE A OUVERT **R43** — #715 → #723, TOUT EST TRAITÉ
>
> **Premier passage sur un appareil réel.** Quatre retours, et le plus instructif est que **l'un
> d'eux a invalidé ma propre correction** : j'allais renommer la frise du suivi « Le vol » alors que
> `TransportMode` vaut `PLANE | TRAIN | CAR`. *Une correction qui part d'un périmètre faux corrige
> dans le mauvais sens.*
>
> | point | état | où ça en est |
> |---|---|---|
> | **R43.1** — « je devrais voir mon RIB » | 🔵 **a** | **livré (#722)** : la route sert une `banque` projetée depuis la page que le contrôleur **lisait déjà** — zéro requête, zéro appel Stripe de plus. Le RIB **modifiable dans Yamba** reste un arbitrage **Express → Custom**, renvoyé à R41.12 |
> | **R43.2** — les filtres de période sont laids | 🔵 | **① (#716)** le `?? 0` qui disait « 0,00 € » là où le serveur se taisait · **② (#721)** la rangée de pastilles devient **un menu du système** (SwiftUI sur iOS, `<select>` sur le web, Chip + menu Material sur Android) |
> | **R43.3** — « Écrire à X » est trop bas | 🔵 | **livré (#719)** : la porte du fil était la **6ᵉ carte**, elle flotte désormais en bas à droite. ⚠️ **le flottant existant ne pouvait PAS servir** — `bouton-action-flottant.tsx` ne rend **rien** sur iOS, par doctrine |
> | **R43.4** — le suivi raconte le vol | 🔵 | **livré (#717)** : mots neutres sur les **quatre** surfaces, frise devenue **journal à huit actes** · **③ livré (#723)** : la page **rend** la place dont elle dispose |
> | **R43.5** — le nom est trop grand dans Réglages | 🔵 | **livré (#720)** : 20 pt → **17 / interligne 24**, nommé **dans la carte** — `subtitle` sert 62 fois dans 37 fichiers, et un 6ᵉ cran rapprocherait des niveaux que l'échelle exige distincts |
>
> ### ⛔️ ET CE HANDOFF S'EST CONTREDIT LUI-MÊME — corrigé le 15/12 au soir (D334 1A)
>
> Il écrivait ici *« deux états sur quatre débordent DÉJÀ (644 et 668) »*… alors que **son propre
> tableau, § 3, portait la bonne mesure** : *« après D258 : 448 · 546 · 572 · **596** »*. **Deux
> chiffres contradictoires dans un même document coûtent plus qu'un chiffre absent : ils font douter
> des deux** (D225, mot pour mot).
>
> D'où venait le faux : le modèle avait été nourri avec `resumeDuVoyage: true`, **l'écran d'AVANT
> D258** — une forme que la fiche du module appelle elle-même `HIER`. *Un modèle rend la hauteur de
> la **forme** qu'on lui donne.* Le calcul était exact, l'entrée périmée, et **`deliver.tsx` disait
> vrai à sa ligne 444**.
>
> **Les quatre états TIENNENT** (pire cas 596 pour 627, soit 31 pt de marge). La frise verticale, elle,
> coûtait bien **+170 pt** : cette partie de la mesure tenait, et c'est elle qui a justifié l'arbitrage
> ① — la frise part sur sa propre page, et l'écran de remise **ne reçoit même pas de lien**.
>
> **R43.4 ③ était donc l'autre moitié de la plainte** (*« trop coincés »*, *« un tiers vide »*), et
> c'est ce qui a été livré par #723 : la page **rend** la place dont elle dispose, bornée des deux
> côtés.
>
> ### CE QUE CES SEPT LOTS ONT APPRIS
>
> · **Le serveur sert, le front jette — TROISIÈME fois** (D241, puis D327, puis `mes-demandes.ts` qui
> jetait les sept instants du journal). C'est devenu une classe de défaut, pas un accident.
> · **La batterie de tests peut être VERTE pendant que `TypeScript (fiches de test)` est ROUGE** :
> `ts-jest` transpile un `.spec.ts` sans vérifier le programme entier. Sept champs **requis** de plus
> ont cassé un jeu d'essai que 4 546 fiches vertes n'ont pas vu.
> · **Une fiche qui interdit doit porter son contre-essai.** La garde du vocabulaire vérifie que les
> formulations d'hier la font rougir — sans quoi une expression régulière cassée rendrait les huit
> surfaces vertes. Onzième faux positif évité ce mois-ci.
>
> · **Une mesure écrite reste une hypothèse tant qu'on ne l'a pas rejouée** — deux fois dans la même
> journée : la hauteur de la remise (ci-dessus) et *« le champ est déjà dans la réponse que cette page
> appelle »* (R43.1, faux : la page appelle auth-service, le champ venait de deal-service). **Dans les
> deux cas le code disait vrai et la gouvernance disait faux.**
> · **« Universel » décrit la SIGNATURE, jamais la justesse** : le `Picker` d'`@expo/ui` rend un menu
> parfait sur iOS, un `<select>` parfait sur le web, et un **champ de formulaire** sur Android.
> · **Vérifier qu'une brique existe ne suffit pas** : il faut vérifier qu'elle **rend quelque chose**
> là où on la pose (le flottant qui ne rend rien sur iOS).
> · **Une ancre de fiche doit être UNIQUE, pas seulement présente** — et c'est une fiche qui a trouvé
> le défaut d'une autre fiche.
>
> **`PAYMENT_PROVIDER=stripe`** a été demandé et appliqué pendant cette recette. **Aucun
> `STRIPE_WEBHOOK_SECRET` n'est posé** : les événements pilotés par webhook n'arrivent pas.
>
> ### ⚠️ CE QUI ATTEND UN GESTE HUMAIN : **TOUT**
>
> **Les sept points de R43 sont en 🔵 — rien n'a été vu à l'écran.** Le backlog dit pour chacun
> l'écran et le geste. Le **bundle servi** a été vérifié (`FlottantDuFil`, `parcoursDuColis`,
> « Le suivi du colis », `fontSize: 17` tous présents) : **Metro n'a pas besoin d'être relancé**, un
> rechargement de l'app suffit.

> ### ▶︎ #713 — R41.9 : L'AUDIT DES QUATRE POINTS SENSIBLES, ET **PLUS AUCUN ⬜**
>
> Rendu **sans une ligne de produit**. Quatre volets, mesurés avec le code réel.
>
> | volet | réponse mesurée |
> |---|---|
> | **① assurance** | l'offre payante est retirée et GAR-01 révisée : Yamba protège **le paiement**, pas le contenu. **GAR-06 est affiché au médiateur et appliqué NULLE PART** — `deal-mediation.service.ts` ne lit pas le plafond, et celui du niveau de base n'est configuré nulle part |
> | **② identité** | **deux barreaux sur quatre** (e-mail ✅, téléphone ❌ *faute d'envoyeur SMS*, KYC Stripe ✅, pièce ❌ différée). **Rien de bloquant pour le lancement** : l'échelon 3 garde le côté qui transporte |
> | **③ tunnel** | **PayPal est DÉJÀ proposé**, par Stripe, ordonné sur le site et nommé dans les deux dictionnaires du téléphone. Aucune intégration directe. Klarna : nommé et absent |
> | **④ prix** | le €/kg ÷ 1 000 km **s'écrase d'un facteur 8** (le corridor domine, la distance est un ±10 %). **PRC-10 n'existe pas dans le code** |
>
> ### ⚠️ ET MA PREMIÈRE MESURE DU VOLET ③ ÉTAIT FAUSSE
>
> Elle concluait « zéro PayPal dans le code produit ». Elle était tubée dans un `head -20` dont les
> vingt lignes tombaient toutes dans un handoff d'octobre. Réel : **94 occurrences**. *Un périmètre
> de grep est une hypothèse, pas une mesure* — **leçon déjà écrite dans CE handoff, repayée le même
> jour**. Trois réflexes : **compter avant de lire**, **restreindre le périmètre** plutôt que filtrer
> après, **ne jamais conclure une absence sur une sortie tronquée**.
>
> **Quatre décisions sont renvoyées au propriétaire** : l'assureur · l'**envoyeur SMS** · **PayPal
> activé au Dashboard ?** · **trois grilles express réelles** avant tout plafond PRC-10.
>
> `moyens-de-paiement.spec.ts` (**8**) · deal **1 029 → 1 037 / 70** · tout le reste intouché.

> ## ▶︎ LA ROADMAP, EN UNE TABLE (relue et RECONCILIÉE le 14/12/2026)
>
> | jalon | état | ce qui reste, nommément |
> |---|---|---|
> | **1 — boucle transactionnelle** (réserver, payer, livrer, noter) | **SOLDÉ** | rien de bloquant. Différés hors lancement : URLs signées ImageKit, rotation de la clé AES, page admin des corridors |
> | **2 — plateforme opérable** (admin-ui, outillage) · *le lancement = fin du jalon 2* | **SOLDÉ au code** | **les sauvegardes Atlas** (à ta main) · **les clés** : ImageKit (absentes — tout téléversement échoue), PostHog, Google, Sentry, webhooks Stripe · **les quatre cahiers de recette** à jouer |
> | **3 — expansion** (chat, locales, reco) | **🟡 partiel** | messagerie FAITE en sondage (D61) ; bascule Socket.io aux seuils graves · **l'espagnol** (critère de fin de l'i18n) puis le portugais · recommandations ML après PostHog |
> | **4 — mobile Android** | **🟡 le PRODUIT est complet, la LIVRAISON non** | les deux parcours sont COMPLETS en natif. Restent : **push** (décidé sans code, D120) · **expo-dev-client + EAS** · **CI EAS Build** · **Play Console** + politique de confidentialité / data safety · Detox/Maestro · **schéma de deep link publié** |
> | **5 — iOS** | **⬜ ouvert** | Sign in with Apple (**la route serveur existe depuis D144**, reste le bouton et la feuille) · Apple Pay · textes d'usage des permissions · TestFlight · review App Store |
>
> **Et le vrai goulot n'est pas du code** : *tout ce qui est livré depuis le 09/11 est **🔵 — jamais
> vu à l'écran**.* La section « 🔵 LIVRÉ MAIS JAMAIS VU » dit pour chaque point l'écran et le geste.
>
> ### ⚠︎ HUIT MARQUEURS DU BACKLOG MENTAIENT, DANS L'AUTRE SENS
>
> Relevé le 14/12 en répondant à « qu'est-ce qui reste ? » : **huit points portaient ⬜ ou 🟡 alors
> qu'ils étaient livrés et fusionnés** (R41.8, R41.12, R41.13, R41.14 et son ⑥, R41.15, R41.16, R42),
> et **quatre tableaux de suivi n'avaient pas bougé depuis dix PR**. Corrigé, avec les numéros de PR.
>
> **C'est le défaut de la section 🔵 pris à l'envers.** Le 10/12, dix-sept points ✅ masquaient une
> recette jamais jouée ; ici des points ⬜ masquaient du travail fait — et surtout **ils noyaient le
> seul point réellement pas commencé** (R41.9) dans une liste de huit. *Un état faux dans un sens
> cache ce qui reste à faire ; dans l'autre, il cache ce qui est fait — les deux coûtent la même
> chose : on ne sait plus où l'on en est.*
>
> **Après réconciliation, sur 22 points de R41/R42 :** **10 🔵** (livrés, jamais vus) · **9 🟡** ·
> **0 ⬜** — *R41.9 était le dernier, il est rendu (#713)* · **1 ⛔** (R41.6, les trois liens
> juridiques) · **1 ➖** (R41.14 ④, écarté avec mesures). **Il ne reste donc plus un seul point NON
> COMMENCÉ sur le parcours de réservation** : ce qui reste est de la recette, des décisions de
> propriétaire, et la livraison des stores.

> ### ▶︎ #710 — R42 / D328 : FILTRER SES GAINS PAR MOIS ET PAR ANNÉE
>
> **Demandée et livrée le même jour.** Et la mesure a répondu à deux des quatre questions que
> l'entrée posait — **en corrigeant la mienne**.
>
> **La date qui fait foi était déjà choisie par le produit** : `toPayoutItem` pose une `date` par
> ligne, **selon l'état** (`UPCOMING` → `payoutDueAt`, `SENT` → `payoutSentAt`, `FROZEN` →
> `updatedAt`), et `sentThisMonthCents` la filtrait déjà depuis A83. Le filtre se pose donc sur **la
> date que le membre VOIT** — *un filtre qui filtre sur une autre date est invérifiable par celui qui
> le lit.* Corollaire que j'avais écrit à l'envers : une donnée **dérivée par état** ne peut pas
> devenir un `where` Prisma, donc le filtre vit sur la **projection**. **La pagination reste une
> dette nommée**, et le pré-filtre en base est **refusé avec sa raison**.
>
> **Un préfixe, pas deux bornes** : `startsWith("2026-07-")` sur un ISO UTC — zéro `new Date`, zéro
> bug de fuseau, et une fiche le vérifie.
>
> **Quatre gardes** : les totaux se resserrent (et le front n'additionne rien) · `sentThisMonthCents`
> devient **nul** dans une période · le sélecteur ne propose que des périodes **non vides**, calculées
> AVANT le filtre, *sinon la liste se referme derrière soi* · et la période entre dans la **clé de
> cache**, parce que *garder l'ancienne réponse sous la nouvelle étiquette* serait un total de juin
> sous le mot « juillet », sur l'écran de l'argent.
>
> `periode-de-portefeuille.spec.ts` (**30**) · `finances/periodes.spec.ts` (**29**) ·
> `periodes-des-deux-fronts.spec.ts` (**19**) · deal **1 029 / 69** · user-ui **1 634 / 100** ·
> mobile **4 487 / 192**.
>
> ### ✅ LE TRI DES CONTRATS, POSÉ LA VEILLE, EST ENCAISSÉ
>
> Deux schémas ajoutés = **56 insertions / 6 suppressions** dans les cinq `openapi.json`, là où un
> seul champ en coûtait **15 211** la veille.

> ### ▶︎ #708 — R41.14 ④ ÉCARTÉ, R41.14 ⑥ / D327 LIVRÉ
>
> **Le challenge était à l'envers, et c'est la machine qui le dit.** `payoutDueAt` est **un seul
> instant qui garde DEUX droits** — `DELIVERED → DISPUTED` (acteur **SHIPPER**, garde
> `beforePayoutDue`) et `DELIVERED → COMPLETED` (SYSTEM) — et **aucune transition ne sort de
> `COMPLETED`**. La fenêtre est une **protection accordée à l'Expéditeur**, pas une retenue
> infligée au Voyageur : l'indexer sur la réputation du Voyageur **retirerait des jours à
> l'Expéditeur**. **L'utilisateur a tranché après lecture de la mesure** : ④ écarté, ⑥ fait.
>
> **⑥ : le levier existait, l'information manquait.** `confirmEarly` paie sur-le-champ et ferme le
> droit de signaler, mais `BookingCounterpartSchema` ne servait que prénom, initiale, avatar et
> slug — **aucune réputation**, alors qu'elle est publique sur le profil que ce slug ouvre.
> *Quand une décision appartient à quelqu'un, on l'informe ; on ne décide pas à sa place par un
> barème.*
>
> **Trois gardes tiennent le lot** : le bloc s'affiche pour **TOUS**, `NEW` à zéro deal compris
> (*un signal qui n'apparaît que quand il est favorable est de la publicité*) · des **FAITS**,
> jamais un conseil · et **le bouton ne change pas** (A71). **Zéro clé i18n nouvelle** — les
> phrases viennent du profil public, et `reputation.facts` était une clé **morte** sur le téléphone.
>
> `reputation-au-moment-de-decider.spec.ts` (**24**, 2 contre-essais) · `booking-view.mapper.spec.ts`
> 44 → **51** · `contrat-stable.spec.ts` (**6**) · deal **992 / 68** · mobile **4 467 / 191**.
>
> ### ⚠️ LE CONTRAT GÉNÉRÉ CHURNAIT DE 15 000 LIGNES POUR UN CHAMP
>
> **15 211 insertions / 15 199 suppressions** dans les cinq `openapi.json`. **Classé avant d'être
> accepté** : 414 schémas, les mêmes noms, **un seul contenu modifié**, le reste **déplacé** — un
> `import` entre deux fichiers de contrats change l'ordre d'évaluation donc l'ordre d'enregistrement
> Zod. Le générateur **trie** désormais `components.schemas`. *Du bruit dans un diff est l'endroit
> où un vrai changement va se cacher.*
>
> ### ⚠️ UN ÉCHEC DE BATTERIE, NOMMÉ ET NON LISSÉ
>
> `deal-transport.service.spec.ts` (« regenerateCode nominal ») a rougi **une fois** en
> `run-many --all` (« Cannot log after tests are done »), **Nx l'a étiqueté flaky**, trois rejeux
> isolés donnent 25/25, aucun fichier de ce parcours n'est touché par la branche — et la CI l'a
> joué **vert**. *Un échec qu'on n'explique pas se nomme aussi.*

> ### ▶︎ #706 — R41.14 ③ / D326 : LE SEGMENT DU MILIEU, ENFIN LU
>
> Le circuit de l'argent a **trois** segments et le produit n'en annonçait que **deux** : ① la
> fenêtre de vérification (Yamba) · ② **le calendrier de versement du compte Stripe** (Stripe ET
> le Voyageur) · ③ le crédit de la banque. `TRANSFER_PAYOUT` appelle `stripe.transfers.create` :
> l'argent arrive dans le **solde Stripe**, pas sur la banque. Les écrans disaient « partis vers
> **ton compte** · 2 à 7 jours pour arriver » — **ils sautaient ② en entier**. Si le calendrier
> est hebdomadaire, « 2 à 7 jours » peut être faux ; **s'il est MANUEL, l'argent ne part jamais
> tout seul.**
>
> **La donnée était à un champ, et le code la jetait** : la route appelait déjà
> `accounts.retrieve` et lisait six champs ; le calendrier est dans la **même** réponse. Une fiche
> vérifie qu'il n'y a toujours **qu'un seul** `accounts.retrieve` — ce lot ne coûte **aucun appel
> de plus**. *Un produit qui interroge un tiers et jette la moitié de sa réponse ne manque pas
> d'information : il manque de lecture.*
>
> **Les trois refus sont le cœur du lot** : intervalle inconnu → rien ; hebdomadaire ou mensuel
> **sans ancrage** → rien (*la phrase de ces rythmes EST leur ancrage*) ; battement nul, négatif
> ou fractionnaire → le rythme sans le nombre. Troisième application d'affilée de la même doctrine
> (D323 → D325 → D326), ici à un **bloc entier**.
>
> `calendrier-de-versement.spec.ts` (**27**) · `versements-natifs.spec.ts` **37 → 60**,
> contre-essais joués · auth **949 → 976 / 88** · mobile **4 420 → 4 443 / 190** · user-ui
> **1 605 / 99** inchangé.
>
> **Trois non-décisions sont GARDÉES, pas seulement écrites** : aucune date d'arrivée totale
> (Stripe dit quand un virement part, jamais quand la banque crédite) · pas de calendrier dans les
> écrans de deal (un appel Stripe par lecture de deal) · et **aucun calendrier imposé à
> `accounts.create`** — une fiche rougit s'il se met à écrire un `payouts: {`, parce que cela
> changerait **quand le Voyageur est payé** et que l'effet ne s'observe que chez Stripe (#694).

> ### ▶︎ #704 — R41.14 ⑤ / D325 : UN SEUL NOMBRE POUR UN SEUL FAIT
>
> La fenêtre de vérification est réglable depuis D323, et les écrans l'écrivaient **en toutes
> lettres**. Mesuré clé par clé : **38 textes visibles par un membre, dont 28 énonçaient un
> nombre FAUX** — l'Expéditeur lisait « trois jours » quand la fenêtre en vaut **quatre**, le
> Voyageur « J+4 », et les deux pages qui lui parlent d'argent (`versements` des deux fronts,
> `bilan` du mobile) annonçaient « **deux jours** ». **Trois nombres pour un même fait**, et
> c'est le côté qui **décide** qui lisait le faux.
>
> **La cause** : `payoutDelayDays` n'existait que dans `CarrierBookingViewSchema`. La vue
> Expéditeur portait `payoutDueAt` (la DATE, qui n'existe qu'après la remise) et pas la RÈGLE —
> or les cinq écrans qui mentaient sont les siens. *Servir un nombre à un seul des deux côtés
> d'un même deal, c'est garantir qu'ils liront deux choses.*
>
> **La doctrine, en trois cas et pas un de plus** : une RÈGLE prend le **nombre servi**, une
> ÉCHÉANCE prend la **date servie**, et là où le serveur ne parle pas le texte énonce la règle
> **sans la chiffrer** (six clés, chacune nommée avec sa raison). Pas de quatrième cas : *un
> repli dit moins, jamais faux.*
>
> **Et ma première mesure était courte de six.** L'entrée du matin annonçait 32/22 ; elle
> partait des **écrans connus** du lot. Le balayage systématique des **dictionnaires** a trouvé
> les deux pages d'argent — qui nommaient en prime le **mauvais déclencheur** (« après sa
> confirmation », alors qu'une confirmation explicite verse **sur-le-champ**). *Un inventaire
> fondé sur les écrans que l'on connaît ne trouve que les écrans que l'on connaît.*
>
> `delais-en-prose.spec.ts` (**37**, contre-essai joué) · `fenetre-de-verification.spec.ts`
> 13 → **17** · user-ui **1 605 / 99** · deal **979 / 67**.
>
> ### ⚠️ ET LA CI A MENTI D'UNE MANIÈRE NEUVE, À NOTER
>
> `i18n messages (parse + miroir FR/EN)` est resté **`status: in_progress` avec
> `conclusion: success` et un `completed_at`**, pendant que le run entier était
> `completed / success` et la PR `CLEAN`. GitHub refusait même d'en servir le journal
> (« still in progress »). `attendre-ci` a donc rendu **20/21** huit tours de suite, et il avait
> raison de le faire — *un outil d'attente qui lisse un état incohérent ne sert plus à rien.*
> Le remède : `gh run rerun <run> --job <job>`, après quoi le verdict est passé à **21/21
> confrontés par nom**. **La fusion n'a PAS été faite sur l'écart.**

> ### ▶︎ #701 → #702 — LES DEUX DERNIERS LOTS
>
> | PR | lot | la trouvaille |
> |---|---|---|
> | **#701** | R41.4 | le montant de la taille nomme sa cause, et **la prémisse était fausse** |
> | **#702** | R41.13 ③ (affichage) | l'axe B arrive à l'écran, et **le détecteur visait un NOM** |
>
> **#702 clot R41.13 en entier.** Trois fiches ont rougi et chacune a dit quelque chose : le `toEqual`
> du portefeuille a signalé le champ AJOUTÉ (quinze `toMatchObject` voisins n'ont rien vu) · la parité
> a rappelé que `versements.json` est un **jumeau octet pour octet**, donc les libellés ont **déménagé**
> dans `bilan.json` plutôt que d'être recopiés dans un parcours qui ne les affiche pas · et le
> recensement des textes a déclaré mortes **neuf clés vivantes**, parce que son motif visait `t(`
> À LA LETTRE et ne voyait **aucun traducteur aliasé**. *Le défaut que son propre en-tête dénonce,
> dans l'outil chargé de l'éviter* — sixième balayage du mois à viser une orthographe plutôt qu'un
> usage. Motif élargi, **zéro exception ajoutée** ; les deux clés réellement mortes, **supprimées**.

> ### ▶︎ SIX LOTS DE PLUS — #695 → #700
>
> | PR | lot | la trouvaille |
> |---|---|---|
> | **#695** | handoff | la session de treize lots, close et datée |
> | **#696** | R41.12 ③ | l'enrôlement sans WebView était **déjà fait** sur les 4 entrées, la garde n'en couvrait **qu'1** |
> | **#697** | R41.8 ② | l'écran d'attente : un temps qui coule, et **l'action qu'on n'a pas mise** |
> | **#698** | R41.8 ③ | **j'avais créé un écart** en n'enrichissant qu'un front — la fiche en est née |
> | **#699** | R41.12 ④ (**D324**) | le verrou gardait **deux choses différentes**, et le refus ne savait pas voyager |
> | **#700** | R41.5 | **une validation que la pré-sélection rendait inatteignable** |
>
> ### ⚠️ SIX DEMANDES DE R41 ÉTAIENT DÉJÀ SATISFAITES — et c'est le chiffre de la session
>
> Le prénom (**D172** : on normalise à l'écriture, 487 sites de lecture) · l'écart en euros de la classe
> de taille (**PRC-03**, déjà calculé par le moteur) · le navigateur intégré (**les quatre entrées**) ·
> le décompte natif (**D112**) · les lieux de rendez-vous (`MeetingPoints`, les trois états) · la
> confidentialité des lieux (**D232** : le nom avant acceptation, la précision après).
>
> *Vérifier avant d'implémenter a économisé six lots* — et dans quatre cas, j'avais commencé à écrire
> le code avant de lire la décision qui l'interdisait. **Ce qui restait à chaque fois était la GARDE**,
> pas la fonctionnalité : *une propriété que rien ne garde se fait défaire par quelqu'un de bien
> intentionné.*
>
> ### ⚠️ ET DEUX FOIS, MA PROPRE MESURE ÉTAIT FAUSSE
>
> J'ai annoncé « le site n'envoie aucun lieu » — **faux** : `booking.api.ts:134` les envoie, et mon
> grep ne couvrait pas `src/services`. Puis « le site choisit silencieusement le premier lieu » —
> **vrai seulement de l'initialisation**, l'écran laissant changer. *Un périmètre de grep est une
> hypothèse, pas une mesure.*
>
> ### ▶︎ LES TREIZE LOTS DE LA NUIT — #682 → #694
>
> | PR | lot | la trouvaille |
> |---|---|---|
> | **#682** | R41.11 (D321) | on retire l'**offre**, jamais le **type** · refus **aux deux portes** |
> | **#683** | R41.13 ② | la clé de déduplication était `randomBytes(12)`, **tirée deux fois** |
> | **#684** | R41.15 (D322) | le badge était lu 5 fois, donnait **+3 au classement**, **écrit nulle part** |
> | **#685** | A229 | un groupe absent de la liste qui **pilote le rendu** → deux réglages invisibles |
> | **#686** | R41.14 ① (D323) | le front **inventait** le délai, alors que `payoutDueAt` était déjà servi |
> | **#687** | R41.13 ⑤⑥ | clés sur `capture`/`cancel` · balayage · **`authorize` écarté, mesuré** |
> | **#688** | R41.2 | règle jumelle · **D172 interdisait** de reformater le prénom ici |
> | **#689** | R41.13 ③ | **`payout.paid` n'était pas écouté** · deux axes · libellé dérivé |
> | **#690** | R41.13 ① | claim-first, motif de `ConsumedEvent` **réutilisé** et non réinventé |
> | **#691** | R41.16 ② | `eventually_due` jamais lu — et c'est un **sur-ensemble** |
> | **#692** | R41.16 ③ | **aucune configuration 3DS** dans le dépôt : un défaut par défaut |
> | **#693** | R41.8 ① | la règle du compte à rebours — *un compte à rebours qui a dormi ment* |
> | **#694** | R41.12 ① | la porte d'activation lisait un **drapeau emprunté** (`charges_enabled`) |
>
> **R41.13 est CLOS** (sauf l'affichage de ③). **D321, D322, D323** gravées **avant** leur code.
>
> ### ⚠️ CINQ FOIS OÙ CE QUI ÉTAIT DEMANDÉ A ÉTÉ ÉCARTÉ, MESURES À L'APPUI
>
> **①** « Le seul trou qui puisse faire agir deux fois sur de l'argent » → **faux** : trois couches
> protègent déjà, dont **A164** qui révèle que la clé Stripe ne vaut que **24 h**.
> **②** La clé sur `authorize` → **pire que le défaut** : un rejeu rend la réponse d'origine, donc une
> empreinte annulée → **paiement impossible jusqu'à 24 h**.
> **③** « Le prénom suit l'utilitaire partagé » → **déjà satisfait autrement** (D172 : 487 sites de
> lecture, on normalise à l'écriture ; le faire ici serait le 488ᵉ).
> **④** Le **TrustScore** n'a pas été touché : changer un score change les plafonds, donc l'argent.
> **⑤** `card_payments` n'a pas été retiré : son effet ne s'observe que **chez Stripe**, et une erreur
> casserait l'activation de **tous** les Voyageurs. *Un changement dont l'effet ne s'observe que chez
> un tiers ne se livre pas à l'aveugle.*
>
> ### CE QUI RESTE, PAR NATURE
>
> | | |
> |---|---|
> | **Écrans** (demandent un œil) | **plus rien de bloqué** — R41.8 ②③, R41.4, R41.5 et l'affichage de R41.13 ③ sont **livrés** (#697, #698, #701, #700, #702), tous 🔵 **jamais vus à l'écran** |
> | **Backend** | **R41.12 ②** (`card_payments` retiré — *demande un test Stripe réel*) · **R41.16** (téléphone vérifié, signal d'identité TrustScore) · **R42 suites proposées** (pagination de `/me/wallet`, export CSV de la période, récapitulatif annuel — *proposés, non décidés*) |
> | **Différé exprès** | le téléphone vérifié (il faut un envoyeur SMS, absent) · le signal d'identité du TrustScore |
> | **⛔ Bloqué** | **R41.6** — trois liens juridiques à **404**, mesurés |
>
> ### ⚠️ ET RIEN N'A ÉTÉ VU À L'ÉCRAN — pour AUCUN des treize lots
>
> Le harnais a joué, pas un œil. **Ce qui demande un écran, nommément** : le badge
> « Paiement vérifié » doit être vu **apparaître** et la **largeur des pastilles** vérifiée · le tunnel
> **sans palier payant** sur iOS, Android et web · le **repli des familles** à partir de **cinq**
> familles acceptées · et le fait qu'un Voyageur dont Stripe ouvre l'encaissement sans les versements
> **n'est plus activé** (#694).
>
> ### LES FICHES, MESURÉES LE 14/12 APRÈS #694
>
> | projet | fiches (14/12, après #699 + R41.5) |
> |---|---|
> | deal-service | **961** |
> | auth-service | **949** |
> | user-ui | **1 555** |
> | mobile | **4 420** |

> # ▶︎ HANDOFF DE SESSION — nuit du 13 au 14/12/2026
>
> ## ⚠️ LIRE D'ABORD : UNE SESSION A ÉTÉ PERDUE, ET CE QU'ELLE A COÛTÉ EST NOMMÉ
>
> Le Mac a redémarré le 13/12 à **21:38**, une minute après un « ok valide, inscris tout au
> backlog ». **L'inscription n'avait jamais eu lieu** : seul R41.11 était commité. Les quatre lots
> validés (**R41.12 → R41.15**) ont été **récupérés depuis la transcription de session**, qui elle a
> survécu, et inscrits le 14/12. *Une mesure qui ne vit que dans une conversation n'existe pas* — la
> règle en tête de `CLAUDE.md`, vérifiée par l'expérience plutôt que par la lecture.
>
> **Le verbatim de l'échange finance est consigné** dans `docs/YAMBA-PROCESSUS-ARGENT.pdf` (12 pages,
> non versionné à ce jour — *dis si tu le veux dans le dépôt*).
>
> ## CE QUI A ÉTÉ LIVRÉ CETTE NUIT — sept PR, toutes fusionnées
>
> | PR | lot | ce qu'il a trouvé |
> |---|---|---|
> | **#682** | **R41.11** (D321) — le palier payant de garantie retiré | on retire l'**offre**, jamais le **type** · refus serveur **aux deux portes** · le balayage D244 a rougi et avait raison |
> | **#683** | **R41.13 ②** — la clé de déduplication | elle était **`randomBytes(12)`, tirée DEUX fois** : la ligne cherchée et la ligne écrite n'avaient même pas la même clé |
> | **#684** | **R41.15** (D322) — le badge a un écrivain | `isVerified` lu à 5 endroits, **+3 au classement**, et **personne ne l'écrivait** |
> | **#685** | **A229** — deux réglages inéditables | `savedroutes` absent de la liste qui pilote le rendu |
> | **#686** | **R41.14 ①** (D323) — la fenêtre réglable | le front **inventait** le délai alors que `payoutDueAt` était déjà servi |
> | **#687** | **R41.13 ⑤⑥** — les clés d'idempotence | `capture` et `cancel` keyés · le balayage · **et `authorize` écarté, mesuré** |
> | *en cours* | **R41.2** — les familles nommées | le bloc nomme le Voyageur · repli à 3 · **et D172 interdit de reformater le prénom ici** |
>
> ## ⚠️ TROIS RENVERSEMENTS À CONNAÎTRE — le backlog avait tort, trois fois
>
> **① « Le seul trou qui puisse faire agir deux fois sur de l'argent » était FAUX.** L'argent est
> protégé par **trois couches** (garde d'état sur `payoutStatus`, **A164** qui DEMANDE au fournisseur
> parce que la clé Stripe ne vaut que 24 h, verrou optimiste des transitions). Le dommage réel d'une
> redélivrance était **les notifications**. *Un lot qui aurait « corrigé » le double versement aurait
> corrigé un défaut inexistant.*
>
> **② La clé d'idempotence sur `authorize` est ÉCARTÉE** : un rejeu idempotent rend la **réponse
> d'origine**, donc une empreinte entre-temps **annulée** → **paiement impossible jusqu'à 24 h**.
> *Échanger deux blocages passagers contre un paiement impossible n'est pas une correction.* Le remède
> est celui d'A164 (demander au fournisseur) — **lot à part, non livré**.
>
> **③ « Le prénom suit l'utilitaire de formatage partagé » est déjà SATISFAIT autrement.** D172 a
> tranché : on normalise **à la frontière d'écriture**, pas à l'affichage — `.firstName` est lu **487
> fois dans 196 fichiers**. Le formater dans le tunnel serait le **488ᵉ site**, exactement ce que la
> décision refuse.
>
> ## CE QUI T'ATTEND, DANS L'ORDRE
>
> **① Fusionner R41.2** (PR en cours) — confronter la CI **par NOM** (`npm run attendre-ci -- <PR>`).
>
> **② LA SUITE DU GROUPE ⑤ de ton ordre** : **R41.4** (le montant à côté de la classe de taille, et
> son détail de calcul), **R41.5** (les lieux de rendez-vous), **R41.8** (le compte à rebours).
>
> **③ CE QUI RESTE DE R41.13** : ① la table `ProcessedStripeEvent` (garde générique des webhooks) et
> ③ **`payout.paid` écouté + l'axe B par Voyageur** — *c'est la réponse à « où est l'argent », et elle
> demande une migration additive.*
>
> **④ R41.16, option 1 validée** : `eventually_due` lu · **le 3DS décidé au lieu d'être subi** (aucune
> configuration dans le dépôt, mesuré) · le téléphone du membre vérifié (`phoneVerifiedAt` n'existe
> pas) · un signal d'identité dans le TrustScore (`checkCaps` est le consommateur tout prêt).
>
> **⑤ R41.12** (l'enrôlement) et **R41.14 ②③** (la fermeture anticipée, la date d'arrivée réelle).
>
> **⛔ R41.6 reste BLOQUÉ** sur la décision juridique : trois liens à **404**, mesurés.
>
> ## ⚠️ ET LA RECETTE HUMAINE N'A PAS ÉTÉ JOUÉE — pour AUCUN de ces sept lots
>
> Le harnais a joué, pas un œil. Ce qui demande un écran, nommément : le badge
> « Paiement vérifié » doit être vu **apparaître** et la **largeur des pastilles** vérifiée (le libellé
> visible a été gardé court pour cette raison) · le tunnel sans palier payant sur **iOS, Android et
> web** · le **repli des familles** à partir de cinq familles acceptées.
>
> ## OÙ EN EST LE DÉPÔT
>
> | | |
> |---|---|
> | `dev` | **fafe629a** — D248 → **D323** (#687) |
> | Fiches | deal **890 / 61** · user-ui **1 508 / 94** · mobile **4 400 / 187** — **mesurés le 14/12** |
> | Services, Metro, Mailpit | **ÉTEINTS** — aucun n'a été lancé de la nuit |
>
> ## DEUX PIÈGES DE MÉTHODE PAYÉS CETTE NUIT
>
> **① Un tube détruit le code de sortie.** `npm run attendre-ci -- 684 | tail` rend le code de `tail`,
> pas celui du script : j'ai annoncé « exit 0 donc 21/21 » deux fois à tort (les fusions restaient
> justifiées, le verdict écrit disait vrai). **Capturer `$?` sans tube**, ou lire la ligne VERDICT.
>
> **② Une batterie qui saute un projet ne dit rien de ce projet.** `run-many --projects=a,b,c` au lieu
> de `--all` a laissé passer une fiche de parité du mobile, rougie par la CI. **`--all`, toujours.**
>
> **③ Et une branche créée AVANT la fusion de la précédente entre en conflit** sur le backlog et les
> trois documents cumulatifs (#686 : 21 contrôles **absents**, parce que GitHub ne peut pas construire
> le commit de fusion). *Brancher APRÈS la fusion, jamais avant.*
>
> ---
>
> ### ⬇︎ L'ANCIEN HANDOFF (13/12, soir) EST CONSERVÉ CI-DESSOUS
>
> *On n'efface pas une page d'historique : on empile.* Ses « ce qui t'attend » sont périmés ; ses
> pièges et son archive des `backup-*` ne le sont pas.

> # ▶︎ HANDOFF DE SESSION — 13/12/2026 (soir)
>
> ## CE QUI T'ATTEND, DANS L'ORDRE
>
> **① Fusionner #680** — `feat(R41.3)`, les kilos restants. Confronter la CI par NOM
> (`npm run attendre-ci -- 680`). **#677, #678 et #679 sont fusionnées**, vérifiées par le contenu.
>
> **② LA SUITE DE TON ORDRE** : ④ **R41.6** (les documents juridiques — ⚠️ le lien de la charte rend
> **404**, mesuré, et **aucune preuve de consentement n'existe en base**), puis ⑤ R41.2, R41.4, R41.5,
> R41.8. **R41.9 reste un rapport** sauf GAR-06, que tu as validé et qui est livré.
>
> **② DEUX DÉCISIONS T'ATTENDENT, et elles bloquent la suite de GAR-06** — aucune ne se tranche par du
> code. **A : comment une indemnité est-elle PAYÉE ?** Vérifié dans l'interface de paiement : un
> remboursement est **plafonné par la charge** et un virement exige un **compte Connect**, que seuls
> les Voyageurs ouvrent. Donc rail côté Expéditeur (enrôlement + KYC + conformité), ou **paiement hors
> bande** — ce que GAR-01 autorise en toutes lettres. **B : que couvre BASIC ?** Il est le niveau par
> DÉFAUT et n'a **aucun plafond configuré** depuis le 16/07 ; le plafond figure aux CGU, donc c'est un
> engagement, pas un réglage. *Tant que A n'est pas tranchée, le produit affiche un plafond qu'il ne
> paie pas — c'est désormais ÉCRIT à l'écran du médiateur au lieu d'être tu.*
>
> **① bis — et #675 comme #676 sont FUSIONNÉES.** #675 avait été refusée par le classifieur dix
> minutes après que la même commande eut été acceptée sur #674 ; **elle est passée au réessai
> suivant.** *Un interdit mesuré n'est pas un interdit stable : on réessaie quand c'est demandé, on
> n'annonce pas l'impossible.*
>
> **② La recette.** Rien n'a été VU À L'ÉCRAN de toute la campagne lisibilité (D298 → D317, vingt
> lots). La section **🔵 LIVRÉ MAIS JAMAIS VU** du backlog dit pour chaque point l'écran et le geste.
> Le point le plus court à jouer pour R40.6 : **la croix de suppression d'une photo** — son rond fait
> toujours 20 px, mais la zone qui répond fait 36 px, donc **survoler à côté du rond doit le faire
> réagir quand même**. Si seul le rond réagit, le `group-hover` est tombé.
>
> **③ R40.7 — le relevé est FAIT, la correction NON** (inscrite et chiffrée au backlog, #676) : ils
> sont **21** et non 15, **15 autres** sont sous 36 px là où D317 annonçait 0, et la cause est
> structurelle — *une garde n'est jamais plus large que sa liste d'écrans* (13 visités sur 25). Les
> 21 sont déjà **tranchés par rôle** dans l'entrée : il reste à les porter aux deux hauteurs et à
> élargir la liste d'écrans de `WEB-CIB-1/2`. L'énoncé d'origine disait : les **15 boutons rendus à
> 38, 40 ou 42 px**, c'est-à-dire
> **entre les deux valeurs de la charte**. Leur hauteur ne vient ni d'un `min-h` ni d'un carré mais de
> leur **padding seul**, et ils font partie des **206 boutons** dans ce cas. *Le source ne permet pas
> de les classer* — `rounded-full` sert aussi bien à une pastille de filtre qu'au bouton primaire du
> tunnel. **Les trancher demande l'écran, pas une expression régulière.**
>
> ## OÙ EN EST LE DÉPÔT
>
> | | |
> |---|---|
> | `dev` | **5c321cdf** — D248 → **D320** + **A228** (#679) |
> | PR ouvertes | **une** : **#680** (`feat(R41.3)`) |
> | Branches | **`dev`**, **`main`** et celle de #680 |
> | Fiches | **8 590 / 494 suites**, remesurées sans cache le 13/12, huit projets |
> | Services, Metro, Mailpit | **ÉTEINTS** — aucun n'a été lancé de la session (§ 1 quater pour relancer) |
>
> ## CE QUE LA SESSION A FAIT
>
> **R41.3 / D320 — les kilos restants, et le soustracteur n'était pas celui demandé** (#680) : le
> compteur passe **sous le champ Poids → à droite du titre** (un nombre sous un libellé se lit comme
> une contrainte du champ), et la formule de la demande était **fausse d'un cran** — le soustracteur
> est le poids **FACTURÉ** (un colis « demi-valise » d'1 kg réserve 6 kg), donc elle annonçait jusqu'à
> **5 kg de place en trop**, toujours dans le sens rassurant. Le **« 20,7 kg »** du rapport est
> expliqué : 23 − 2,3 de **son propre colis**. Règle **pure et jumelle** (sixième fichier dupliqué à
> l'octet). **Deux faits, deux phrases.** Pas de minuteur : au retour sur l'écran, et **un seul des
> trois appelants** du hook le demande. Deux défauts de SCÉNARIO trouvés (`getByRole` matche par
> sous-chaîne ; TanStack écoute `visibilitychange`, pas `focus`) — *avant d'accuser le produit,
> vérifier que l'instrument parle la bonne langue.* **WEB-RSV-R41-3b joué dans Chrome avec DEUX
> Expéditeurs simultanés.**
>
> **R41.1 / D319 — le tunnel demande enfin si la franchise tient ENCORE** (#679) : **la règle
> existait**, partagée et dupliquée à l'octet près (`bagActive`/RG-B-29, D228), appelée à la
> **création** contre `capacityKg` et **jamais** à la réservation contre `remainingKg`. *Deux
> questions, deux nombres, un seul appel* — **zéro règle neuve, zéro ligne serveur.** Second défaut du
> même bloc : `bagLabelKey` non plus, donc le même bagage portait **deux noms à deux écrans
> d'intervalle**. Un `useCallback` placé **après une sortie anticipée** a été rougi par le balayage de
> D83 (retiré des deux côtés), et **deux contre-essais sont revenus VERTS** — deux faux négatifs de ma
> fiche, corrigés. **WEB-RSV-R41-1 joué dans Chrome**, vert avec, rouge sans.
>
> **R41.10 / D318 — GAR-06 existe, et le trou qu'il révèle est NOMMÉ plutôt que comblé** (#678) :
> les 500 € de la Garantie avaient **deux consommateurs, tous deux d'affichage**, et aucun service ne
> les lisait. **Et le trou est plus profond qu'un plafond non appliqué** : toute décision de litige est
> bornée par `totalShipperCents`, donc un colis **déclaré à 400 €** dont le transport a coûté 32 € rend
> **32 €** — *un litige rembourse un PRIX, il n'indemnise pas une VALEUR.* Le lot **ne verse rien, et
> c'est une contrainte VÉRIFIÉE** : `refund` est plafonné par la charge, `transfer` exige un compte
> Connect que seuls les Voyageurs ouvrent. Trois défauts réels, dont **un que seul l'écran a vu**
> (`Cannot read properties of undefined` — A224 lot 4 commis dans le lot qui le cite). Six
> contre-essais dont un vert. **ADM-MED-10 joué dans Chrome.**
>
> **R41 ouvert, et PAS sous R19** (#676) : la demande disait « R19 », qui est pris depuis le 10/12
> (e-mails transactionnels, R19.1 → R19.15, cahier n° 7). *On ne réaffecte jamais un identifiant* —
> la règle était déjà écrite dans le journal du backlog, pour ce même R19. Inscrit sous **R41**, la
> correspondance R19.x = R41.x conservée. **L'audit (étape 1) est rendu et consigné au backlog** :
> deux référentiels périmés (`CLAUDE.md` à 15 % de commission, et **PRC-03 dont le coefficient de
> taille n'existe plus depuis D81**), quatre bugs confirmés dont **un lien de charte à 404 mesuré
> dans Chrome**, **aucune preuve de consentement en base** (RGP-03 non implémentée pour la
> réservation), et surtout **GAR-06 non implémentée** : les 500 € de la Garantie Yamba n'ont que
> **deux consommateurs, tous deux d'affichage** — *on encaisse une prime pour une garantie dont la
> mécanique de versement n'existe pas.*
>
> **R41.7 — on ne revient pas sur un paiement déjà fait** (#677) : `router.push` empilait, le bouton
> Précédent ramenait sur l'étape de paiement. **Rien ne se doublait** (trois gardes, dont
> `PAYMENT_ALREADY_USED` dans la transaction) — le lot corrige un écran, pas un débit. **Zéro ligne
> native, zéro ligne serveur** : les deux faisaient déjà juste, et c'est **épinglé** plutôt que
> réécrit. Second défaut trouvé en lisant deux lignes voisines : D82 7A avait posé `isResuming` sur
> le bureau **avec son motif écrit**, et pas sur le jumeau mobile. Mesuré par aller-retour de la
> rustine dans un vrai Chrome : **vert avec, rouge sans**. Cinq contre-essais, dont un VERT.
>
> **R40.6 / D317 — un bouton n'a que deux hauteurs** (#672) : 44 px pour une **action**, 36 px pour une
> **commande compacte**. Le relevé a réfuté le diagnostic de R40.5 (« 82 boutons qui déclarent une
> hauteur, donc un choix ») : c'étaient **neuf valeurs** de `min-h` et **neuf** tailles de carré.
> *Un choix ne se répète pas en neuf valeurs.* Mesuré : boutons sous 36 px **37 → 0**, valeurs
> déclarées **9+9 → 2+2**. Cinq contre-essais, dont un VERT. 60 fichiers de composants.
>
> **`YAMBA-SUIVI-PROJET` remis à l'état** (#673) : sa tête datait du **28 novembre** et son histoire
> s'arrêtait à D287 — **trente-trois lots manquaient**. Ils y sont, PR par PR. La ligne de référence
> est **remesurée** : 8 590 / 494, soit **+830** sur celle de `CLAUDE.md` — et **les cinq services
> sont à zéro fiche près**, donc les 830 sont toutes sur les deux fronts et sur auth. *Une ligne de
> référence dit aussi où l'on a travaillé.*
>
> **Le ménage des branches** (#674) : **41 branches supprimées**, distant et local. ⚠️ **Le test
> évident était le mauvais** — ce dépôt fusionne en **squash**, donc la pointe d'une branche fusionnée
> n'est **jamais** un ancêtre de `dev` : `git merge-base --is-ancestor` a déclaré **38 sur 38
> « pas dans dev »**, dont une fusionnée dix minutes plus tôt. *Un test qui rend le même verdict pour
> « déjà dans dev » et pour « perdu si on supprime » n'est pas un test.* On croise **quatre** signaux :
> PR `MERGED`, `baseRefName = dev`, `mergeCommit` ancêtre de `dev`, **et un commit de `dev` portant
> `(#NNN)`**.
>
> ## ⚠️ L'ARCHIVE DES DEUX `backup-*` — À SAVOIR OÙ ELLE EST
>
> Les deux `backup-carrier-onboarding*` **n'étaient pas des branches de `dev`** : `git merge-base`
> rendait **vide**, racine séparée — c'était **l'histoire de l'ancien dépôt**, 16 commits jusqu'au
> `b2632cb2 Initial commit` (PR #1 → #8). Mon premier rapport disait « 14 commits hors `dev` » :
> vrai, et très en dessous. *Une cible se regarde avant d'être supprimée, et ce qu'on y trouve peut
> changer la question* — d'où la question reposée, et l'archivage choisi.
>
> ```
> ~/Documents/Dev/Projects/yamba-app-archives/backup-carrier-onboarding-2026-12-13.bundle   491 Ko
> restauration :  git clone <le bundle> <dossier>
> ```
>
> **Et la restauration a été PROUVÉE avant la suppression**, dans un clone jetable — mêmes SHA
> (`c19b91db` / `0299921f`), 16 commits, racine comprise. *`git bundle verify` dit que l'archive est
> lisible, jamais qu'elle rend le bon contenu ; une sauvegarde qu'on n'a pas restaurée est un espoir.*
>
> ## LES PIÈGES PAYÉS AUJOURD'HUI
>
> | | ce qui s'est passé |
> |---|---|
> | **le squash et l'ancêtre** | voir ci-dessus — le test évident donne le mauvais verdict sur 38 branches sur 38 |
> | **deux comptages justes, deux nombres** | le relevé de R40.6 dit `44 ×79`, le message de commit `44 ×26` : un `grep` lit les **littéraux**, l'instrument lit la classe **résolue** d'un `<button>`. *Un chiffre sans son instrument n'est pas une mesure* — les deux sont gardés, en nommant ce que chacun compte |
> | **`nx test` sert le cache** | une mesure sur un état modifié du dépôt a besoin de `--skip-nx-cache`, sinon on relit la veille en croyant mesurer aujourd'hui. Et l'option est `--skip-nx-cache` côté **nx**, pas `--skipNxCache` côté jest |
> | **la chaîne des PR de statut** | #673 → #674 → #675, chacune rendant périmée la ligne de la précédente. Elle **s'arrête ici** : la règle vise les lots de **produit**, qui portent leur statut dans leur propre PR |
> | **le classifieur est contextuel** | `gh pr merge --squash` **passé** sur #674, **refusé** sur #675, même forme, même session |
>
> ## ⚠️ ET CE FICHIER EST DEVENU SON CONTRAIRE — dette nommée, non corrigée
>
> Il s'intitule **« l'état courant en une page »** et fait **1 578 lignes** (mesuré le 13/12, ce handoff compris), dont des sections
> entières sur des lots fusionnés depuis trois jours (§ 3 sur D258, § 4 à § 4 ter sur D259 → D261).
> *Un fichier d'état qui garde ce qui a été fait devient un historique, et on cesse de le lire en
> entier — c'est-à-dire qu'on cesse de le lire.* L'historique a désormais un domicile tenu à jour
> (`context/YAMBA-SUIVI-PROJET.md`, remis à l'état par #673), donc **l'élagage est faisable sans
> perte** — mais c'est un lot à part, et décider ce qui sort de l'état courant n'est pas un geste
> mécanique.

> **R40.5 : TU AS CHOISI LE PLANCHER PLUTÔT QUE L'ÉCHELLE DU LIBELLÉ.** *Quand un lot peut porter un
> goût ou une conformité, on paie la conformité d'abord.*
>
> **LE CRITÈRE A ÉTÉ LU DANS SA DOC, ET SES EXCEPTIONS ONT RENVERSÉ LE LOT.** `WCAG 2.5.8`, niveau
> AA : **24 × 24 px**, *sauf* « Spacing · Equivalent · Inline · User agent control · Essential ».
> J'avais annoncé **sept échecs**. Mesuré sur **22 écrans à 390 px : 452 cibles, 20 sous 24 px, ZÉRO
> hors critère** — quatre des sept étaient deux contrôles **dupliqués** dans une feuille **`inert`**,
> les trois autres sont **absous par « Spacing »**. *Un défaut que des corrections d'instrument font
> disparaître n'était pas un défaut.*
>
> **ET LES DEUX VRAIS DÉFAUTS N'ONT ÉTÉ VUS QU'À LA DOUZIÈME CORRECTION** : « Retour aux résultats »
> et « Signaler cette annonce », sur la fiche de trajet, **rendus à 16 px de haut**. Le balayage les
> exemptait au motif qu'une icône les grandit (la leur fait `size={12}`), puis qu'`inline-flex` est
> une hauteur — **or un parent `flex` étire son enfant, tandis qu'un bouton QUI EST une boîte flex ne
> gagne pas un pixel.** *Une classe ne dit pas ce qu'un parent fait au nœud qui la porte.*
>
> **DOUZE CORRECTIONS, ET ELLES SONT LE VRAI LIVRABLE.** Les sept premières donnaient des faux
> POSITIFS (un `<button>` lu dans un commentaire, une variable locale non résolue — **46 annoncés,
> 30 réels** —, un garde-fou placé APRÈS la sortie anticipée…), la huitième et la douzième des faux
> NÉGATIFS. *Un détecteur qui rassure à tort est pire qu'un détecteur absent.* La sonde est **promue
> dans le cahier** (`web-cib.spec.ts`, WEB-CIB-1 et 2) plutôt que jetée.
>
> **LE SEUIL NE S'EST PAS CHOISI, IL S'EST RELEVÉ** : `min-h-[44px]` ×36 dans le site et
> `minHeight: 44` ×42 sur le téléphone — **78 occurrences sur deux fronts**, plus D105 et A207.
>
> **FAIT** : **53 boutons**, 42 fichiers, trois écritures d'une même valeur **importées** (le premier
> jet avait écrit la constante puis collé sa valeur 24 fois — *le défaut que D110 nomme, commis dans
> le lot qui le cite*). Mesuré avant/après : **deux boutons grandissent, rien d'autre ne bouge**, et
> les boutons **sous 24 px passent de 2 à 0**.
>
> **ET UN CONTRE-ESSAI A TROUVÉ UN DÉFAUT DANS MA FICHE** : elle cherchait le NOM de chaque
> exception, et « Spacing » apparaît aussi dans la phrase qui raconte la mesure — débaptiser
> l'exception la laissait **verte**. Elle vise désormais la **phrase normative**, et a révélé que le
> module n'en citait que trois sur cinq.
>
> **CE QUI RESTAIT.** ① ~~82 boutons rendus sous 44 px qui DÉCLARENT une hauteur~~ → **traité par
> R40.6, en cours ci-dessus — et le diagnostic était faux : ce n'était pas « un choix », c'étaient
> NEUF valeurs.** ② **La taille du libellé** reste sans règle — quatre tailles rendues, le primaire en
> mangue sur trois, et **aucun des deux fronts n'a de composant bouton partagé**.
> ③ `MobileSearchExperience` est **monté deux fois** sur la page de résultats (inoffensif grâce à
> `inert`, mais c'est du poids mort).

> **R40.4 : LA MESURE A RÉFUTÉ MA PROPRE DETTE, ET C'EST LE MEILLEUR DU LOT.** D314 écrivait que
> *« la couleur ne porte pas la distinction : 39 % contre 24 % »*. **Ce pourcentage compte des lignes
> de code.** Mesuré dans le DOM, sur les paires que l'œil lit ENSEMBLE (boîtes qui se recouvrent en
> largeur, séparées de moins de 28 px) : **18 paires, dont 17 DÉJÀ distinguées par la graisse ET la
> couleur**, et une seule par rien de visible. *Un pourcentage calculé sur des lignes de code ne dit
> rien de ce qu'un œil lit* — et **une dette mal énoncée est pire qu'une dette tue : elle oriente le
> lot suivant vers la mauvaise question.**
>
> **TON ARBITRAGE : « 13 px — il rejoint le corps ».** L'échelle passe de **16 à 15 rôles** et ne
> porte **plus aucune demi-unité**. 140 emplois, 62 fichiers, `corps` de 452 à **592 emplois**.
> Descendre à 12 px a été écarté sur un chiffre : **51 des 140 emplois sont des libellés de BOUTON**,
> qui atterriraient sur le plancher de lisibilité — *un plancher est un minimum, pas une cible.*
>
> **ET L'INSTRUMENT FAISAIT GROSSIR CE QU'IL MESURE.** Le comptage par écran donnait 77 → 81 sur la
> page sécurité, **de façon reproductible** : chaque connexion du harnais ajoute une ligne d'appareil
> à la liste des sessions (mesuré : 1 × 12 px + 2 × 13 px par ligne). L'empreinte compare désormais
> les **(texte, taille)** et non les totaux — **764 textes de part et d'autre, 68 basculés de 12,5 à
> 13 px, rien d'autre**. *Quand une mesure dérive, demander d'abord si c'est l'instrument qui a bougé
> le sujet.* Et le « avant » a été **mesuré** plutôt que supposé, par aller-retour de la rustine du
> lot (`git diff > p && git apply -R p` … `git apply p`).
>
> **L'INVENTAIRE DEVIENT UN INVARIANT, quatrième fois de la série** : *deux pas voisins diffèrent
> d'au moins un pixel, **ou pas du tout***. Deux rôles qui valent exactement la même chose restent
> permis (28 px et 32 px en portent deux chacun) — c'est le contre-essai VERT.
>
> **CE QUI RESTAIT (R40.5) EST TRAITÉ — mais sur un autre sujet, que tu as choisi : la CIBLE plutôt
> que le libellé. Voir en tête de ce fichier.** L'état des lieux ci-dessous reste exact : En relevant ce que
> `secondaire` servait — **51 boutons sur 140 emplois** — le balayage a changé de question : **un
> libellé de bouton n'a aucune règle de taille sur ce site.** 296 boutons déclarent une taille, et
> **le bouton primaire en mangue, le contrôle qui réserve et qui paie, est écrit en SIX tailles**
> (12 ×8, 12,5 ×2, 13 ×24, 14 ×33, 15 ×3, 16 ×1). Les cinq genres s'étalent tous sur 4 à 6 tailles.
> C'est **D105 à l'échelle du site**. Ni le mockup ni le téléphone n'ont tranché : aucun des deux
> n'a de composant bouton partagé. *Élargir ce lot à 296 boutons aurait été décider à ta place.*

> **R40.3 : DEUX DES TROIS ANOMALIES ÉTAIENT MES NOMS, PAS LE CODE.** D313 en avait épinglé trois.
> Le relevé d'usage en a dissous deux — et **la règle que j'avais enfreinte est écrite dans ce dépôt
> depuis D185** : *« `mango600` aurait été un nuancier, c'est-à-dire une invitation à inventer
> `mango650`. Les rôles, eux, se lisent dans les usages. »* J'avais écrit `codeMoyen`, `codeGrand`,
> `codeTresGrand`, `codeEnorme`. *Une règle qu'on applique à un domaine et qu'on oublie dans le
> domaine voisin n'est pas apprise.*
>
> | ce que D313 a cru voir | ce que l'usage dit |
> |---|---|
> | « cinq pas pour UN rôle » | **deux rôles** (le code qu'on se **rappelle**, replié dans un bloc qu'on déplie ; le code qu'on **montre**, avec un `aria-label` qui épelle les chiffres) **plus deux réemplois** (un n° de dossier, un **montant**) |
> | « `aide` et `mention` se ressemblent » | `badge` = le texte **dans** une pastille (**34/34**), `secondaire` = la ligne d'aide (**3/140**) |
> | « un demi-pixel » | **la seule vraie** — et tu l'as tranchée |
>
> **TON ARBITRAGE, RENDU : « 13 px — c'est le gras qui hiérarchise ».** Le titre de carte (13,5 px,
> 49 emplois) rejoint le corps et **garde sa graisse** : **37 de ses 49 emplois** en portaient déjà
> une. *Une hiérarchie d'un demi-pixel n'est pas une hiérarchie* (écho de D99 5C).
>
> **L'ÉCHELLE PASSE À 16 RÔLES, et non 14** — la question annonçait « 15 → 14 », juste pour la fusion
> seule : les deux réemplois reçoivent un nom propre. *Un chiffre annoncé dans une question décrit la
> question, pas le lot.* **100 fichiers**, 228 lignes, zéro règle métier touchée.
>
> **ET CE LOT DÉPLACE DES PIXELS, pour la première fois de la série.** L'empreinte des tailles ne
> prouve donc plus « identique » mais **« la différence est exactement celle qu'on a décidée »** :
> 6 écrans × 2 largeurs, **12 relevés, un seul delta `13,5 px → 13 px`, 229 éléments, tous les totaux
> identiques**. *Une preuve de neutralité devient une preuve de PORTÉE quand on a choisi de changer
> quelque chose.*
>
> **DEUX CONTRE-ESSAIS ONT ÉCRIT LA GARDE**, de sens opposés : un faux négatif (vert en retirant la
> phrase d'un rôle, qui empruntait celle du voisin) puis un faux positif (rouge sur trois pas
> légitimes). Le critère juste : **leur radical commun est lui-même un rôle**. *Un contre-essai vert
> vérifie qu'on a compris la granularité de sa garde.*
>
> **ET UN RENOMMAGE GLOBAL TRAVERSE LES COMMENTAIRES** : il a failli réécrire « Mesuré le 12/12/2026 :
> `text-[11px]` » — et R40.2 l'avait **déjà fait une fois**. *Un commentaire daté n'est pas du code.*
>
> **CE QUI RESTAIT — le SECOND demi-pixel — EST TRAITÉ (R40.4), et son énoncé était faux** : les
> 39 % contre 24 % comptaient des lignes de code. Mesuré dans le DOM, 17 paires sur 18 étaient déjà
> distinguées par la graisse et la couleur. Voir en tête de ce fichier.

> **R40.2 : LA MESURE A CHANGÉ LA QUESTION.** J'allais te soumettre « faut-il ramener 13 px à
> `text-sm` ? ». Avant, j'ai cherché si quelqu'un avait dessiné l'échelle :
> **`context/mockup-pricing-yamba.html` — la référence de design que ce dépôt suit — emploie treize
> tailles, demi-unités comprises.** Les valeurs du site n'étaient pas des bricolages, elles étaient
> **anonymes**. *Avant de proposer de réduire une échelle, chercher si quelqu'un l'a dessinée* —
> troisième fois dans cette série qu'une recherche de dix secondes change la nature d'un lot.
>
> **809 LITTÉRAUX → 15 RÔLES NOMMÉS, relevés balise par balise** : `corps` (13 px, **401 emplois** —
> boutons, liens, paragraphes), `aide` (12,5 ×140), `intertitre` (15 ×86), `corpsAppuye` (13,5 ×49),
> `puce` (10 ×39), `mention` (11 ×35), quatre titres, et cinq pas pour le **code de livraison**.
> **229 fichiers.** *Un rôle ne s'invente pas, il se relève.*
>
> **ZÉRO PIXEL DÉPLACÉ**, prouvé par l'empreinte des tailles (4 écrans × 2 largeurs, identiques).
> *Nommer n'est pas changer ; et nommer est ce qui rend un changement possible ensuite* — passer le
> corps de 13 à 14 px coûtait 401 modifications, il coûte maintenant **une constante**.
>
> **ET L'ADOPTION A CASSÉ HUIT FICHES** dans trois fichiers (les six du plancher, « BETA », D127) :
> elles cherchaient `text-[Npx]`. *Une garde qui ne comprend qu'une écriture punit celui qui adopte
> l'autre — et c'est la garde qui doit apprendre, pas le code qui doit renoncer.* D'où un **lecteur
> unique** des trois écritures (littéral, pas de Tailwind, rôle nommé), que le plancher, le contraste
> et D127 **consomment** au lieu de le recopier. Le contre-essai qui le prive des rôles rougit
> **13 fiches** : la signature d'une pièce porteuse.
>
> **ET L'INVENTAIRE DEVIENT UN INVARIANT, pour la deuxième fois en deux lots.**
>
> **CE QUI RESTAIT (R40.3) EST TRAITÉ** — et deux des trois anomalies n'en étaient pas : voir en tête
> de ce fichier. Seul le demi-pixel du titre de carte était réel, et tu l'as arbitré.

> **R40 : LA DETTE ÉTAIT MAL NOMMÉE, ET C'EST MOI QUI L'AVAIS NOMMÉE.** D304 l'avait inscrite comme
> « 204 tailles à la demi-unité », au motif qu'*« une taille à la demi-unité n'a pas été choisie, elle
> a été ajustée pour faire tenir quelque chose »*. **Mesuré : faux pour 189 des 191** — `12,5` est
> employé **140 fois**, `13,5` **49 fois**. *Une valeur employée 140 fois n'est pas un ajustement,
> c'est une convention que personne n'a nommée.*
>
> **LE VRAI CONSTAT : 24 tailles en dur, 1 323 occurrences, aucune nommée.** *On ne compte pas une
> dette par la valeur qui choque, on la compte par ce qui n'a pas de nom.*
>
> **ET 513 DE CES 1 323 ÉTAIENT EXACTEMENT L'ÉCHELLE DE TAILWIND** (`12px` ×302, `14px` ×163, `16`,
> `18`, `20`, `24`, `30`). **Vérifié dans le navigateur** avant de toucher une ligne — racine 16 px,
> `text-xs` = 12 px — *parce qu'une équivalence de taille dépend de la racine, et que ce dépôt a un
> `font-size: 10px !important` dans son CSS global.* **516 occurrences passées au jeton, 183
> fichiers.**
>
> **ET LA PREUVE QUE RIEN N'A BOUGÉ : L'EMPREINTE DES TAILLES** — le multiensemble des `font-size`
> rendus par écran, relevé avant et après sur 4 écrans × 2 largeurs : **identiques**. *C'est la forme
> générale d'une preuve de neutralité : on vérifie une signature du résultat, pas 516 remplacements.*
>
> **ET L'ADOPTION DE L'ÉCHELLE A CASSÉ UNE FICHE** : celle de D127 lisait `text-[Npx]` et
> `CLASSE_DU_PAYS` est devenu `text-xs`. Le module expose `tailleEnPx()`, qui lit **les deux formes**.
> *Une garde qui ne comprend qu'une écriture punit celui qui adopte l'autre.*
>
> **CE QUI RESTE EST POUR TOI (R40.2)** : **808 occurrences sur 15 valeurs** hors échelle, dont
> **`13 px` employé 401 fois**. Les réduire change l'apparence du produit — *un lot qui mesure une
> dette et en rembourse la part sans risque vaut mieux qu'un lot qui arbitre à la place de son
> propriétaire.* Le recensement est gelé et ne peut que décroître.

> **R38.8 : LA MESURE A DIT « RIEN À FAIRE », ET C'EST UN RÉSULTAT.** `components/trips/detail` porte
> 7 littéraux sous 12 px, **tous des pastilles**, et la **fiche publique d'un trajet** rend **1**
> texte sous 12 px (« BETA ») et **0** élément sous AA, pire rapport **4,52:1**, aux deux largeurs.
> *Un lot dont la mesure dit « rien à faire » n'est pas un lot vide : c'est un lot qui a vérifié* —
> et c'est exactement ce que le 🔵 de ce backlog existe pour imposer.
>
> **ALORS LE BALAYAGE DONNE LE VRAI ÉTAT DE LA DETTE** : sur les 75 restants, **72 pastilles**, **2
> exceptions nommées** (le libellé d'étape du `DealStepper`, **mesuré** par D302 ; « BETA », D298) et
> **UN** seul texte à lire — l'indice `+{overflow}` de la carte de recherche. *Une dette se mesure
> par ce qu'elle contient d'inexpliqué, pas par son volume.*
>
> **ET D301 AVAIT DÉJÀ ÉCRIT LE SORT DE CET INDICE** (« un indice à 12 px ne coûte rien ; une
> exception de plus coûte une ligne à maintenir, pour toujours ») — pendant que la fiche de la
> recherche portait une **excuse** pour lui, depuis trois lots. *Entre une doctrine écrite et une
> excuse qui la contredit, c'est l'excuse qui gagne par défaut, parce qu'elle est dans le code.*
> Il est remonté, l'excuse est retirée.
>
> **ET LA GARDE CHANGE DE FORME** : une carte gelée par fichier était l'outil d'une dette **qui
> décroît** ; pour une dette **éteinte**, elle devient un inventaire à tenir. La garde est désormais
> une **propriété du site entier** — *tout littéral sous 12 px est une pastille au-dessus de son
> plancher, ou l'une des DEUX exceptions nommées.* La carte reste au-dessus : elle raconte la
> trajectoire. **Une garde qui tient en une phrase survit à ses auteurs.**
>
> **BILAN DE LA SÉRIE DU PLANCHER : 513 → 74**, dont 72 pastilles et 2 exceptions. **Zéro texte à
> lire non nommé.**
>
> **Aucune règle métier touchée.** Reste nommé : **202 tailles à la demi-unité** (D304), les sept
> lecteurs de `details.code`, et la parité de l'encre du libellé actif entre les deux fronts (D308).

> **R38.7 : LES TROIS QUESTIONS QU'ON DOIT LIRE POUR NOTER QUELQU'UN ÉTAIENT À 10,5 px.** Mesuré dans
> Chrome avant le lot : « Le contenu déclaré correspond… », « Est-ce que João a répondu… », « Est-ce
> que João était à l'heure… ». Plus « POINTS SPÉCIFIQUES » et « COMMENTAIRE » à 10 px, et
> « Optionnel · max 280 » à 10 px.
>
> **ET LA FORME DU DÉFAUT EST NOUVELLE** : **sept** des 18 littéraux étaient des conditionnelles
> `compact ? "text-[10px]" : "text-[11px]"` — **deux tailles, toutes deux sous le plancher**. La
> variante compacte avait été construite en rétrécissant un texte déjà trop petit. *Une variante
> compacte qui ne fait que rapetisser un texte déjà trop petit n'est pas une variante, c'est une
> dette dupliquée* — et **la taille sort de la conditionnelle**, elle n'y décidait rien.
>
> **LA DIFFÉRENCE AVEC L'EXCEPTION DE D302 EST TOUTE LA DÉCISION** : le libellé du `DealStepper` est
> resté à 10 px parce qu'une **mesure** le justifiait (5 étapes sur 328 px, « Versement » qui
> débordait 56 px). Ici, aucune contrainte n'est nommée. *Une exception se justifie par une mesure ;
> sans mesure, ce n'est pas une exception, c'est une habitude.*
>
> **MESURÉ** : **12 → 1** texte sous 12 px à 390 px, **11 → 2** à 1440 (BETA, plus la pastille
> « Terminé »). Zéro débordement, zéro troncature.
>
> **ET LES DEUX EXCEPTIONS DE D305 SONT REPRISES À LEUR DATE** — les en-têtes de la notation
> rejoignent le domicile (8 appelants) et **leur graisse change**, comme annoncé. **La liste
> d'exceptions est vide.** *Une exception dont la raison porte une échéance se referme toute seule.*
>
> **ET DEUX FOIS MES GARDES ÉTAIENT TROP LARGES** : ma fiche interdisait toute taille conditionnelle,
> et ma garde de mesure a rejeté un écran légitimement sobre. **Troisième fois** que je repose un
> seuil après l'avoir remplacé par un témoin.
>
> **Site : 92 → 75** littéraux, dans **48 → 44** fichiers. **Aucune règle métier touchée.**

> **R39.5 : J'AVAIS ANNONCÉ UN ARBITRAGE DE DESIGN. IL ÉTAIT DÉJÀ RENDU.** D306 renvoyait les 16
> occurrences sémantiques à `ton-du-statut.ts` « dont l'arbitrage est un autre lot » : ce module
> existe **sur le téléphone** (D133), ses valeurs sont **miroitées des tables du SITE**, et la règle y
> est écrite — **l'encre d'un statut est le -700/-800 de sa famille**, le -400/-500 étant une couleur
> d'**aplat**. Mesuré : amber-700 rend **5,0** sur blanc et **4,8** sur `amber-50` ; amber-500 rend
> **2,1** et **2,1**. *Avant de demander un arbitrage, chercher s'il a déjà été rendu — y compris sur
> l'autre front.*
>
> **LES 16, CLASSÉES** : 6 icônes (seuil 3:1), 7 textes (4,5:1), **3 étoiles de notation**. Et les
> étoiles étaient une **incohérence** avant d'être un contraste : la charte porte
> `NOTATION.etoile = '#BA7517'` (D213, « un concept à elle »), **quatre** endroits l'emploient déjà,
> et ces trois-là écrivaient `text-amber-500` — **2,1 sur `amber-50`**, sous le seuil même d'un
> graphique. *Le défaut n'est pas qu'on ait mal choisi une couleur : c'est qu'on n'ait pas employé
> celle qui existe.*
>
> **ET LE TON NEUTRE ÉCHOUAIT SUR LES DEUX FRONTS** (4,34) : le jumeau que D308 a laissé derrière lui,
> corrigé **des deux côtés** — la fiche qui compare les deux tables l'exige.
>
> **VÉRIFIÉ À L'ÉCRAN** : « Expirée » et « Annulée » à **6,92:1**, « Terminé » à **7,29**, « 99+ » à
> **4,83**. **Huit écrans du site à ZÉRO** sous AA.
>
> **ET LA GARDE MANQUAIT DES DEUX CÔTÉS** : la fiche du module natif ne demandait jamais qu'un ton se
> LISE, et côté site **c'est le contre-essai ④ qui a trouvé le trou** — remettre l'encre claire dans
> la table des pastilles ne rougissait aucune fiche. *Un contre-essai n'éprouve pas le code : il
> éprouve l'ENSEMBLE des gardes, et c'est entre elles que passent les défauts.*
>
> **CORRECTION** : #663 annonçait 1 404 fiches ; le total réel était **1 401** (j'avais additionné au
> lieu de mesurer). Corrigé à la vue.
>
> **Aucune règle métier touchée, et le MOT du statut reste** (WCAG 1.4.1). **Aucun jeton créé.**

> **R39.3 : UNE COULEUR JUSTE SUR BLANC DEVIENT FAUSSE SUR UN FOND TEINTÉ.** `slate-500` rend 4,76
> sur blanc — il passe ; **4,34** sur `slate-100` et **4,44** sur la bande teintée — il échoue. *Le
> code ne connaît que la couleur ; seul le rendu connaît le fond*, donc **un audit de contraste ne
> peut pas être statique.**
>
> **SIX FAMILLES, 13 EMPLACEMENTS** : les pistes segmentées (« Je suis flexible », « EN »,
> Avion/Train/Voiture, compteurs de facettes, **4,34 → 6,92**), le compteur d'une facette active
> (4,05 → 5,72), le **jour sélectionné** d'un calendrier (**2,14 → 7,09**), le **libellé actif de la
> barre basse** (3,31 → 7,09), la pastille « 99+ » (3,76 → 4,83) et l'aide d'une option de tri
> (4,44 → 7,07).
>
> **LE PLUS INSTRUCTIF : un libellé et son icône n'ont pas le même seuil.** D249 donnait UNE couleur
> à l'onglet actif — 3,31, assez pour une **icône** (1.4.11 : 3:1), pas pour un **texte** (1.4.3 :
> 4,5:1). **Et le téléphone l'avait déjà fait** : `LIBELLE_BARRE_ACTIF` = #804D00 à 5,40:1, avec le
> motif écrit. *Quand deux fronts divergent, le retard n'est pas toujours du côté qu'on croit.*
>
> **MESURÉ DANS CHROME** : **19 → 0** éléments sous AA à 390 px, **17 → 0** à 1440, sur les six
> écrans. **Le pire rapport du site passe de 2,14 à 4,52:1.** *La série R39 part de 198 et finit à
> zéro.*
>
> **ET L'INSTRUMENT A MENTI DEUX FOIS SUR HUIT — quatrième affinage** : il lisait
> `rgba(255,153,0,0.1)` comme du mangue **opaque**. *Un fond translucide se COMPOSE, il ne se lit
> pas.* Après le fond effectif (D305), les ellipses voulues (R38.5) et les composants inactifs
> (D307). **Chaque affinage change les chiffres** — d'où la règle : on remesure les deux côtés avec
> l'instrument du jour, et les chiffres d'un lot ne se comparent pas à ceux d'un autre.
>
> **DEUX FICHES DU DÉPÔT ONT ROUGI** (celle de D249, dont la règle s'est affinée ; le recensement des
> couleurs de D186, sur une teinte introduite sans être nommée) **et mon contre-essai VERT a corrigé
> ma propre fiche** : elle épinglait la teinte du fond, ce qui interdisait l'autre remède légitime.
>
> **Aucune règle métier touchée, aucun aplat de marque modifié.** Dette de parité nommée : le natif
> écrit le libellé actif en #804D00, le site en #92400E.

> **R39.2 : LE MOT LE PLUS IMPORTANT DE L'ÉCRAN ÉTAIT LE MOINS LISIBLE.** `#FF9900` rend **2,14:1**
> sur blanc, et il servait d'encre à 93 endroits : « Partager un trajet », « Tout effacer »,
> « BETA », les flèches des corridors, les mentions de prix.
>
> **CLASSÉES PAR LA BALISE QUI LES PORTE : 36 icônes et 53 textes** — parce que WCAG demande 4,5:1
> d'un texte (1.4.3) et **3:1** d'un graphique (1.4.11). *La nature de l'élément décide du seuil,
> donc du remède ; une couleur ne se corrige pas en bloc.*
>
> **ET LES DEUX REMÈDES EXISTAIENT DÉJÀ DANS LA CHARTE, AVEC LEUR RAISON ÉCRITE** :
> `MANGO.profond` (#CC7A00, **3,31** / 6,10) créé par D186 « pour une petite icône sur fond clair »,
> et `MANGO.encreSurFondClair` (#92400E, **7,09**) créé par D213 comme « l'encre d'un fond teinté
> clair ». *La première question n'est pas « comment » mais « où est-ce déjà arbitré ? ».*
>
> **TU AS TRANCHÉ L'ARBITRAGE DE MARQUE** sur trois options chiffrées : l'encre existante (7,09, zéro
> jeton nouveau, brun-ambre) — retenue ; un 11e rôle orange #B45309 (5,02, mais ne vaut que sur
> blanc) ; le mangue gardé **en aplat** (18,07, marque intacte, 53 textes devenus pastilles).
>
> **ET LE SOMBRE A RENDU LE PASSAGE EN CLASSE OBLIGATOIRE** : #92400E ne rend que 2,85 sur une carte
> sombre, et **une couleur écrite dans un `style` ne peut pas porter de `dark:`**. Les 23 textes en
> ligne devaient donc devenir des classes — *une règle de style qu'une contrainte technique
> redécouvre n'est plus une règle de style.*
>
> **TROIS ALIAS ONT ÉCHAPPÉ À MA GREP** (`HEADER_COLORS.mango`, dans l'en-tête) : c'est le
> **navigateur** qui les a dénoncés. *On vise une valeur, pas un nom.*
>
> **ET DEUX LIBELLÉS NE PEIGNAIENT RIEN** : `text-mango-on-light` n'est pas un jeton déclaré, donc
> Tailwind ne générait aucune règle. *Une classe qui n'existe pas ne peint rien, et rien ressemble à
> un choix* — une fiche dérive désormais les classes possibles de la configuration.
>
> **MESURÉ DANS CHROME** (six écrans, même instrument des deux côtés) : accueil **17 → 2**,
> recherche 12 → 8, connexion 3 → 1, tableau de bord 3 → 2, mes trajets 4 → 3, publication 5 → 4 à
> 390 px. **Total 44 → 20** (et **43 → 18** à 1440). Le **pire cas du site** passe de **1,00:1** à
> 2,14:1.
>
> **L'instrument a été affiné une troisième fois** : il comptait les jours `disabled` d'un
> calendrier, que **WCAG 1.4.3 dispense**. Après le fond effectif (D305) et les ellipses voulues
> (R38.5). *Chaque affinage change les chiffres — d'où la règle de mesurer les deux côtés avec le
> MÊME instrument.*
>
> **Aucune règle métier touchée, aucun libellé modifié.** Les **aplats** mangue sont intacts.

> **R39 : LE GRIS CLAIR ÉTAIT DU CÔTÉ CLAIR, 172 FOIS.** Le relevé part d'un **seuil**, pas d'une
> couleur : la table de Tailwind recalculée (WCAG 2.1) donne **sept** couleurs de texte qui échouent
> AA à l'état de base, **260 occurrences**. Et la forme du défaut est une **permutation** —
> `text-slate-400 dark:text-slate-500` rend **2,56** en clair et **4,24** en sombre, *les deux
> échouent*, quand la paire inverse rend **4,76 et 7,87**. Le remède n'est donc pas une couleur
> nouvelle : c'est un **échange**, et le thème sombre garde exactement sa teinte.
>
> **177 paires échangées + 72 bases appariées, dans 87 fichiers.** Couleurs sous AA à l'état de
> base : **260 → 16**, toutes sémantiques.
>
> **MESURÉ DANS CHROME** (six écrans, fond effectif) : accueil **58 → 28**, recherche **87 → 34**,
> mes trajets **37 → 4**, publication 9 → 5 à 390 px. **Total des six : 198 → 77** à 390 px et
> **133 → 45** à 1440.
>
> **ET LA FICHE A CORRIGÉ MON MODULE** : elle **recalcule** la table depuis `tailwindcss/colors` au
> lieu de la croire, et a trouvé deux chiffres que j'avais estimés (`slate-700` : **1,95** et non
> 2,36 ; **10,35** et non 10,88), plus deux fichiers absents de mon recensement. *Un chiffre qu'une
> fiche ne recalcule pas est un chiffre qu'on finira par croire à tort.*
>
> **MA PROPRE PASSE EST TOMBÉE DANS LE PIÈGE DU DÉPÔT** : elle remplaçait une chaîne **adjacente** et
> a manqué 42 paires séparées par d'autres classes. La seconde travaille par **tranche de
> `className`**. *On vise un usage, jamais une orthographe* — septième fois.
>
> **ET LE NAVIGATEUR RÉVÈLE DEUX COUCHES QUE LE CODE NE MONTRE PAS** (R39.2 et R39.3) : **le mangue
> comme couleur de texte sur blanc à 2,14:1** (« Partager un trajet », les flèches des corridors) et
> **`slate-500` sur un fond teinté à 4,34:1**. *Une couleur ne passe pas AA : c'est un COUPLE
> couleur-fond qui passe* — un balayage de code en est structurellement incapable.
>
> **Aucune règle métier touchée** : on change la couleur d'un texte, jamais ce qu'il dit.

> **R38.6 : DEUX VALEURS JUSTES POSÉES DU MAUVAIS CÔTÉ, ET AUCUNE RELECTURE DE PALETTE NE LE VOIT.**
> L'en-tête de section du tableau de bord était recopié **cinq fois**, dont **deux** en
> `text-slate-400 dark:text-slate-500` : **2,56:1** en clair et **4,24:1** en sombre, soit **AA raté
> des deux côtés** — là où la paire inverse donne 4,76 et 7,87. Et **2,56:1 est le chiffre exact** que
> `barre-mobile-du-site.ts` cite pour le défaut que **D249** a corrigé dans la barre d'onglets.
> *Un défaut corrigé dans un composant ne protège pas ses jumeaux : on COMPTE les copies.*
>
> **ET MA PROPRE FICHE A TROUVÉ 10 FICHIERS LÀ OÙ LA DÉCISION EN NOMMAIT 2** — 16 occurrences :
> horodatages, lignes de contexte, états vides, un libellé secondaire, **une icône**. Chiffre corrigé
> à la vue dans le registre. *Une garde qui trouve plus que ce qu'on cherchait fait son travail ; une
> garde qu'on rétrécit pour qu'elle redevienne verte fait le contraire.*
>
> **LES CINQ NOMS DE DESTINATIONS ÉTAIENT À 10 px** — « Accueil / Suivi / Messages / Finances /
> Plus », sous une icône de 22 px, dans la barre que tout écran connecté porte. D109 avait donné ses
> noms à la barre du téléphone : *le nom d'une destination n'est pas une légende d'icône.*
>
> **L'INSTRUMENT GAGNE UN DEUXIÈME AXE** : le contraste contre le fond **effectif** (on remonte
> jusqu'au premier fond opaque). Mesuré à 390 px — accueil **11 → 2** petits textes et **8 → 3** sous
> AA ; mes trajets **10 → 3** et 42 → 37 ; mes envois **7 → 2**. À 1440 : 18 → 10, 9 → 2, 6 → 2.
> Zéro débordement, zéro troncature.
>
> **ET J'AI ACCUSÉ L'INSTRUMENT AVANT D'AVOIR LU LE DOM** : huit pastilles « Brouillon » à 11 px
> m'ont fait croire à un fragment périmé ; `.next` supprimé et serveur relancé, **elles étaient
> toujours là**. Une requête dans le DOM a répondu en douze secondes (`HomeClient:288`, une pastille
> correctement gardée). *Une hypothèse plausible n'est pas une cause* (D107, troisième fois).
>
> **Site : 122 → 92** littéraux, dans **59 → 48** fichiers. **Aucune règle métier touchée.**
>
> **DETTE NOMMÉE, MESURÉE** : **240 occurrences de `text-slate-400` comme couleur de TEXTE**, à
> **2,56:1** sur fond clair — c'est ce qui reste sous AA sur « mes trajets » (37 éléments). Un lot
> entier. Plus deux en-têtes de la **notation** en `font-semibold` (exception nommée).

> **R38.5 : LES DEUX GARDE-FOUS DU FIL ÉTAIENT LES PLUS PETITS TEXTES DE L'ÉCRAN.** L'avertissement
> « le code de livraison ne se donne jamais ici » (**D43**) et l'alerte « Yamba a vu des coordonnées
> dans ce message » (**D61**, `role="status"`) étaient à **11 px** ; les messages système — le
> procès-verbal de ce qui s'est passé — à 11,5 px ; l'horodatage de chaque message à 10,5 px. *Un
> avertissement de sécurité écrit plus petit que ce qu'il protège n'avertit personne.*
>
> **LE CRITÈRE EST RESSERRÉ, PAS ÉLARGI — ET LES DEUX NE SONT PAS SYMÉTRIQUES.** Sa troisième forme
> est documentée depuis D299 comme « une classe conditionnelle dont le **fond** change » et
> acceptait n'importe quelle condition, y compris une qui ne change qu'une couleur de texte : d'où
> l'horodatage classé « pastille ». **4 verdicts changent sur 136, tous « pastille → à lire »**
> (l'horodatage, le libellé d'étape de `StatusStepper` ×2, l'indicateur de charte de
> `DealActionsFooter`). *Un élargissement peut produire un faux positif, qu'on ne remonte jamais ; un
> resserrement ne coûte que des pixels. On n'affûte un critère que de ce côté-là.*
>
> **ET C'EST LA DEUXIÈME FOIS EN DEUX LOTS QU'UN CRITÈRE AFFÛTÉ ROUVRE UNE SURFACE « FAITE »** :
> `components/shared` est à la liste `FAITES` depuis D301. *Une surface n'est faite que relativement
> à la question qu'on posait.*
>
> **MESURÉ DANS CHROME** (390 / 1440) : liste **9 → 7** / 13 → 6 · fil+rdv **12 → 7** / 13 → 6 ·
> fil en litige **10 → 7** / 11 → 6. **L'alerte de D61 : 11 px → 12 px, vue à l'écran.** Le fil
> lui-même tombe à **zéro** — ce qui reste est **la navigation du tableau de bord**, surface
> suivante.
>
> **TROIS INSTRUMENTS ONT MENTI, LE CODE MESURÉ JUSTE À CHAQUE FOIS** : mon relevé d'API disait
> « 0 conversation » (je lisais `conversations` au lieu d'`items` — j'ai failli graver un défaut qui
> n'existait pas) ; mon détecteur de troncature comptait les **ellipses voulues** ; et mon
> contre-essai visait la première des **trois** occurrences de `role="status"` du fichier.
>
> **Site : 136 → 122** littéraux, dans **62 → 59** fichiers. **Aucune règle métier touchée.**
>
> **DETTE NOMMÉE** : **le seed n'exerce aucune garde** (`flaggedContact` faux sur les 21 messages,
> dont deux portent un numéro de téléphone — la garde vit à l'écriture, le seed écrit en base) ;
> **204** tailles à la demi-unité dans le site, dont 14 sous le plancher.

> **R38.4 : ET LE CHIFFRE QUE J'AVAIS ANNONCÉ ÉTAIT FAUX.** Les documents de #657 écrivaient
> « `trips/create` **11** » : **11 est le nombre de FICHIERS, la dette est de 49 littéraux** — et le
> chiffre juste était écrit deux cents lignes plus haut dans le dossier R38. Corrigé à la vue,
> barré. *Un relevé dont on ne nomme pas l'unité se recopie dans quatre documents en une minute.*
>
> **CE QUE LA MESURE A TROUVÉ** : **10 pastilles du site sont INVISIBLES au critère** (9 ici), parce
> qu'elles peignent leur fond dans le `style` — D185/D213 ont fait des jetons de marque des
> constantes JS. *Plus une surface respecte la charte de couleurs, moins le critère la voit. Quand
> un détecteur a un trou, cherche la DÉCISION qui l'a creusé.*
>
> **ET LE REMÈDE N'EST PAS UN DÉTECTEUR PLUS MALIN — écrit, mesuré, jeté** : la variante donne **20
> désaccords sur 181**, dont des faux positifs sur des textes à lire (un sous-titre, le compteur
> `{step}/3`, l'infobulle d'un curseur) et la **dissolution de l'exception nommée du stepper**.
> *Un changement de critère se juge sur le DIFF de ses verdicts, pas sur un exemple.* Les fonds
> deviennent des **classes** (`bg-mango/[0.12]`, `bg-teal-700/10`, identiques au pixel) — la règle
> par défaut que la charte édicte depuis D185 — et **le critère ne change pas d'une ligne**.
>
> **MAIS L'EXPÉRIENCE RATÉE A DONNÉ UNE VRAIE RÈGLE : l'interactivité l'emporte sur la forme.** Six
> libellés de `<button>` étaient gardés sous le plancher par leur `bg-`, **dont 4 dans les deux
> tunnels déclarés faits la veille**. *Une pastille rapporte un état ; un bouton demande une
> décision — seul le second a besoin d'être lu.* Balayage de tout le site, et sa fiche prouve qu'elle
> sait voir (un `<` n'est pas toujours une balise).
>
> **MESURÉ DANS CHROME** (390 / 1440) : étape 1 **6 → 1** / 5 → 1 · étape 2 **26 → 1** / 25 → 1 ·
> étape 3 **26 → 7** / 25 → 7. Zéro débordement, zéro troncature introduite.
>
> **Site : 181 → 136** littéraux, dans **69 → 62** fichiers. **Aucune règle métier touchée.**
>
> **DETTE NOMMÉE** : une troncature **préexistante** (390 px, étape 2, « Alimentaire sec & scellé :
> refusé… » +145 px à 13 px, identique sur `dev`) ; **8** `const TEAL = "#0F766E"` locaux restants ;
> **28** `rgba()` de marque invisibles au balayage des couleurs, qui vise l'hexadécimal.

> **R38.3 : LES DEUX TUNNELS SE LISENT, ET LE LOT A INTRODUIT SON PROPRE DÉFAUT.** Les deux tunnels
> faisaient **42 %** de la dette de D298 et ne s'ouvrent **ni par une URL ni par un clic** : il faut
> une session **et** une réservation vivante **dans un état donné**. D302 a donc mesuré la pile
> AVANT d'écrire une ligne — `thomas` **13 réservations / 7 états**, `aminata` **6 / 4**. *Ce qui
> lève un pari n'est pas une idée, c'est le jeu de données ; la pile de recette est la CONDITION du
> lot, pas un confort.*
>
> **200 littéraux traités** sur **83 fichiers** — 199 à `text-xs`, 1 de 9 px à 10 px, **20 pastilles
> gardées**. Le critère de D299 a servi une **troisième** fois **sans une ligne de variante** : *un
> critère qui tient sur 221 littéraux dans 84 fichiers qu'il n'avait jamais vus n'est plus une
> heuristique, c'est une règle.*
>
> **MESURÉ DANS CHROME**, 390 px : Voyageur ACCEPTED **19 → 6**, PICKED_UP **18 → 4**, DISPUTED
> **25 → 9**, COMPLETED **15 → 6** ; Expéditeur PICKED_UP **25 → 1**, COMPLETED **14 → 1**. À
> 1440 px : 1, 4, 4, 1. **Zéro débordement, zéro texte coupé.**
>
> **ET LE DÉFAUT EST DE MOI** : à 12 px, « Versement » débordait la boîte de **56 px** du stepper,
> sur trois écrans — cinq étapes doivent tenir sur les **328 px** d'une carte à 390 px. Le libellé
> devient une **exception nommée à 10 px, bornée à la variante compacte** (la large a 72 px, où le
> mot tient à 12 px). Il était à **9 px** : on le **remonte** au plancher des pastilles au lieu de
> reconduire l'exception. *Une exception qui s'étend au-delà de sa cause devient une règle par
> paresse.*
>
> **ET MON CONTRE-ESSAI VERT S'ÉTAIT TROMPÉ** : j'attendais du vert en ajoutant une pastille
> légitime à 10 px ; la fiche a rougi, **et elle avait raison** — la carte compte les littéraux
> BRUTS, pastilles comprises. *Un contre-essai vert ne vérifie pas que la garde est gentille, il
> vérifie qu'on a compris sa GRANULARITÉ.*
>
> **Site : 381 → 181** littéraux, dans **138 → 69** fichiers. **Aucune règle métier touchée.**

> **R38 : LA DETTE DES PETITS TEXTES SE REMBOURSE PAR SURFACE, ET LA SURFACE SE CHOISIT SUR CE QU'ON
> PEUT REGARDER.** Les 461 littéraux de D298, par dossier : `carrier/deal` **101** (42 fichiers),
> `booking-tracker` **95** (36), `trips/create` 49, **`trips/detail` 42** (9), `booking` 23,
> `users/profile` 21, puis vingt-cinq surfaces plus petites.
>
> **Les deux tunnels font 42 % de la dette** — et ils demandent une session connectée et une
> réservation vivante dans un état donné pour être ouverts. *Une surface qu'on ne peut pas regarder
> après l'avoir touchée n'est pas un lot, c'est un pari.* Ils sont **chiffrés et nommés** (dette
> **R38.3**, 196 littéraux), pas reportés en vrac.
>
> **CE QUE LA FICHE D'UN TRAJET AFFICHAIT**, mesuré dans Chrome : **21 textes sous 12 px à 390 px** —
> « Prix au kilo », « Disponible », « Estimation pour un colis de 2 kg », *« Le prix définitif est
> fixé à la réservation »*, « Familles de colis », « Membre depuis avril 2026 », « 411,3 kg de CO₂
> évités ». *La page qu'on lit avant de confier un colis à un inconnu ne se lit pas à 10 px.*
>
> **APRÈS** : fiche de trajet **21 → 1**, profil public **3 → 1**, accueil **16 → 1**, connexion
> **2 → 1** — et le seul restant est la pastille « BETA » nommée. **Zéro débordement, zéro texte
> coupé** sur les quatre pages, aux deux largeurs.
>
> **ET LE CRITÈRE DE D299 A DÉMÉNAGÉ** : il vivait dans une fiche, il a servi tel quel sur onze
> surfaces, il vit maintenant dans `lib/texte/plancher-de-lisibilite.ts` et **les deux fiches
> l'importent**. *Un critère qui ne sert qu'une fois est un jugement déguisé en règle ; un critère
> qui sert deux fois a droit à un domicile.*
>
> **Site : 461 → 381** littéraux, dans **158 → 138** fichiers. La carte ne fait que décroître.

> **R30.5 : LE SITE DISAIT LE REFUS ET LE REPROPOSAIT DANS LA MÊME SECONDE.** Mesuré dans
> `PrivacySection.tsx` : le refus `EXPORT_RATE_LIMITED` posait un message rouge avec le délai (D287
> l'avait rendu juste), puis `finally { setBusy(false) }` **rendait le bouton cliquable**. Le seul
> `disabled` était `busy`.
>
> ⚠️ **ET « CONNU D'AVANCE » ÉTAIT INEXACT — je corrige ma propre dette.** Le serveur ne sert
> `lastExportAt` sur aucune lecture : **personne** ne peut savoir avant d'essayer, ni le site ni le
> téléphone. L'état `plafonne` est une **mémoire**, pas une prédiction — l'écran se souvient du refus
> qu'il vient de recevoir. Griser le bouton **avant** le premier essai demanderait un champ servi en
> lecture : lot de serveur, non demandé.
>
> **La règle se miroire** : les cinq états et `gesteDuBouton` viennent du téléphone (D279), dans le
> module jumeau du site dont la parité était **déjà gardée**. L'état se **dérive** de la date servie
> à chaque rendu — donc il expire tout seul, sans minuterie — et un export réussi l'efface.
>
> **L'attente est le LIBELLÉ du bouton**, pas une phrase à côté : *une information qui explique un
> geste impossible appartient au geste.* Et **aucune durée de 24 h n'entre côté site** : une fiche
> l'interdit.
>
> **UN CONTRE-ESSAI EST RESTÉ MUET, et il a appris quelque chose** : ma fiche de parité cherchait
> `toContain("'plafonne'")`, donc retirer cet état de l'**union de types** du téléphone ne rougissait
> pas — le mot survit dans le corps de la fonction. *Chercher un mot dans un fichier n'est pas lire
> une déclaration.* La fiche découpe maintenant les deux unions et compare les deux listes.

> **R37 : UNE CARTE DE RÉSULTAT EST UN ÉCRAN DE DÉCISION.** On y comparait un prix à **9 px**, une
> capacité restante à 9, une durée à 10, une date à 11, et le pays de destination était **coupé**.
> D99 bis avait pourtant FIXÉ le pays à 12 px sur cette carte même : trois mois plus tard il était à
> 10. *Une décision de typographie sans garde revient à son point de départ.*
>
> **Mesuré avant/après, même pile, mêmes données** : sous 12 px **40 → 6** à 390 px (**54 → 6** à
> 1440), et les six restants sont des pastilles (BETA, quatre compteurs, des initiales). **Zéro
> débordement** aux trois largeurs.
>
> **La nature d'un texte se lit dans sa FORME CSS** : est une puce ce qui porte un fond, une
> géométrie fixe ou une classe conditionnelle. 44 littéraux classés par un critère **rejouable**,
> et ses deux angles morts nommés.
>
> ⚠️ **TROIS DIAGNOSTICS SUR QUATRE ÉTAIENT FAUX**, et chacun a été tué par une mesure — dont celui
> que `CLAUDE.md` documente depuis #175 (`minmax(0,1fr)`), juste comme règle et sans effet ici. La
> vraie cause : la piste `auto` du prix prenait **125,7 px sur 328**, parce qu'une piste `auto` est
> aussi large que sa plus longue ligne.
>
> ⚠️ **ET DEUX CHOSES À REGARDER** : « Bordeaux » est coupé de **5 px à 768** — il ne l'était pas
> avant, la cause n'est pas comprise, donc rien n'est appliqué au jugé (dette **R37.3**). Et le pays
> **passe à la ligne** au lieu d'être tronqué : la carte grandit d'une ligne sur les noms longs.
>
> **ENFIN, LA MESURE A FAILLI ME FAIRE LIVRER UNE PAGE BLANCHE** : un relevé parfait
> (« 0 · 0 · 0 ») sur une page qui ne rendait plus rien, à cause d'un commentaire JSX glissé dans un
> `{condition && ( … )}`. C'est la **garde** de la mesure qui l'a dit, pas le typecheck. *Un zéro est
> le plus beau des chiffres et le plus facile à obtenir par accident.*

> **R33.8 : LE CHIFFRE DU CHROME ÉTAIT JUSTE, ET IL CACHAIT LE RESTE DU SITE.** La dette disait
> « 24 textes sous 12 px dans le chrome partagé ». Recompté **sur les littéraux du code** :
> **24 dans 11 fichiers de chrome** — exactement — et **489 autres dans 159 fichiers**, soit
> **513**. Une à **8 px**, quatorze à 9, 137 à 10, **323 à 11**.
>
> **Le plancher existait, éprouvé, et ne gardait qu'un dossier** : `PLANCHER_DE_TEXTE_PX = 12` vivait
> dans le module de l'accueil et sa fiche balayait `components/accueil-v2/` et rien d'autre. **D110
> mot pour mot.** Il a désormais un domicile neutre (`lib/texte/plancher-de-lisibilite.ts`), un
> second plancher pour ce qui ne porte pas de phrase (**10 px**), et une lecture partagée.
>
> **MESURÉ DANS LE NAVIGATEUR, AVANT ET APRÈS** (390 px) : accueil **33 → 16** · **accueil-v2
> 18 → 1** (la seule pastille « BETA ») · recherche **60 → 40** · **zéro débordement** sur 4 pages
> × 2 largeurs.
>
> ⚠️ **UN EFFET À REGARDER EN RECETTE** : la pastille « BETA » du logo passe de **8 à 10 px** sur
> téléphone — c'est la taille qu'elle portait déjà sur grand écran, mais c'est **visible**.
>
> **ET LES 489 AUTRES SONT UNE CARTE QUI NE PEUT QUE DÉCROÎTRE** : fichier par fichier, aucun
> fichier ne peut en gagner, aucun fichier nouveau ne peut apparaître, et **un fichier déjà réglé ne
> peut pas y rester**. *Un recensement qui punit le remboursement n'est pas un recensement, c'est un
> verrou.*
>
> **LE PROCHAIN LOT EST DÉSIGNÉ PAR LA MESURE** : la page de recherche garde **40** textes sous
> 12 px, dont du **9 px**, et un nom de pays y est affiché **à 10 px ET tronqué**
> (« Congo-Brazzaville », mesuré à 390 px). `TripResultCard` et `TripResultCardMobile` en portent
> **32 à eux deux**.

> **R30.6 : « DIX-HUIT LECTEURS À LA MAIN » DÉCRIVAIT UNE FORME, PAS UN TORT.** Recompté : 26 accès
> dans 18 fichiers, et **quatre familles** — **9** déballent la réponse axios eux-mêmes (convertis),
> **7** lisent `.code` sur un objet déjà typé **et** branchent sur `details.type` (gardés, raison
> écrite), **1** est la couche axios elle-même, **1 est un faux positif** (`auth-error-codes.ts` lit
> son propre paramètre typé). *Convertir dix-huit choses qui n'en sont pas une seule installerait
> dix-huit occasions de se tromper.*
>
> **Et le défaut n'était pas celui que j'attendais** : balayé dans la passerelle et les middlewares,
> **zéro** réponse à la main porte un `code` sans `details`. Ce n'est donc pas un défaut vivant,
> c'est une convention qui dépend d'un détail d'implémentation du serveur — écrit comme tel, parce
> qu'*une dette qui n'a pas encore coûté se rembourse quand même, mais on écrit qu'elle n'a pas
> encore coûté.*
>
> **CE QUE LE LOT A TROUVÉ EN PASSANT, ET QUI VAUT LE LOT** : `tsconfig.spec.json` du site
> n'incluait **pas** `src/types/axios.d.ts`, l'augmentation qui ajoute `requireAuth` à axios. Sans
> conséquence tant qu'aucune fiche ne tirait `lib/api-client.ts` — ma première fiche à importer une
> couche API a révélé **81 erreurs** invisibles jusque-là. *Un programme de vérification qui ne voit
> pas les mêmes déclarations que l'application ne vérifie pas la même chose qu'elle.*
>
> **Recensement : 18 → 9**, chacun avec sa raison vérifiée (longueur, fichier existant, fichier
> non converti). Un **dixième** rougit.

> ⚠️ **L'OUTIL QUI VÉRIFIAIT « CI OK » MENTAIT, ET LE DÉFAUT N'ÉTAIT PAS CELUI QUE JE CROYAIS.**
> Il comptait `len(noms & requis)` — **la PRÉSENCE d'un nom**, jamais son résultat — et affichait
> « 21/21 contextes requis » avec un contrôle en échec dans le lot. Démontré sur `d975e9cf`, le
> commit rouge de #642 : le nouvel outil rend **20/21** et nomme `✗ Tests unitaires (mobile)`.
>
> **Il entre dans `scripts/attendre-ci.mjs`** : il vivait dans un répertoire de travail, réparé
> cinq fois et perdu cinq fois. Un seul fichier (et non un couple bash + python : deux des défauts
> du jour venaient de cette frontière), un juge **exporté et pur**, **25 fiches** sous le lanceur
> intégré de Node, **zéro dépendance**. `npm run attendre-ci -- <PR>` et `npm run test:scripts`,
> inscrits dans `CLAUDE.md`.
>
> **Ce qu'il faut en retenir à l'usage** : il sort **0** seulement si les 21 requis sont VERTS,
> **1** sinon, **2** sur un usage ou un dépôt impossible — donc il est utilisable dans un `&&`.
> Et il **ne fusionne pas**.
>
> ⚠️ **DETTE NOMMÉE : aucun contrôle de la CI ne joue ses fiches.** `scripts/` n'est dans les
> `roots` d'aucun projet Nx, et mesuré : un `.spec.ts` de `user-ui` ne peut pas importer un `.mjs`
> de `scripts/`. Ajouter un job demande **ton clic** dans la protection de branche ET une ligne
> dans le tableau de `CLAUDE.md`, que `la-gouvernance-dit-vrai.spec.ts` confronte nom par nom.
>
> **Et une consigne qui coûte zéro ligne** : ne pas pousser pendant que la CI tourne. Le commit du
> numéro de PR part avant l'ouverture, ou après le verdict.

> **R35 : LE LOT LIVRE UNE RÉTRACTATION, ET C'EST SON RÉSULTAT.** Tu m'as demandé d'enchaîner sur la
> dette des seeds que j'avais nommée en livrant R32.4. **Mesurée avant d'écrire une ligne, elle
> n'existe pas** : `trip-local-dates.ts` (ANO-WEB-41) dérive le jour local au bord de la lecture, et
> les trajets de seed déjà partis arrivent bien dans « Passés ». J'ai corrigé l'affirmation dans le
> registre, le backlog, ce fichier et le document métier — **barrée, pas effacée** : *une affirmation
> retirée sans trace se redécouvre comme neuve.*
>
> **Ce qui restait vrai est devenu le lot** : `/trips/my` a **trois** appelants côté mobile, la fiche
> d'ANO-WEB-41 en regardait **un**. Les deux autres ne normalisent pas, et ils ont **raison** — un
> compteur de pastille qui ne lit que `status`, et le tunnel où dériver un jour local est refusé
> délibérément (D111 quater 2C). **Personne ne le disait.** Le lot livre le recensement qui l'écrit,
> et le commentaire qui nomme l'omission du seed **au lieu de la corriger** : c'est la seule donnée
> de développement qui éprouve le cas d'ANO-WEB-41, et la remplir supprimerait un jeu d'essai.

> **R32.4 : LE GESTE DU SITE PERD LA MOITIÉ DU TRAJET, ET C'EST MESURÉ SUR UN VRAI TRAJET.**
> « Dupliquer » recopie **22 champs sur les 52** que le contrat accepte. Huit des trente manquants
> sont les dates, et c'est voulu ; les vingt-deux autres non. Sur le trajet du Voyageur de seed, le
> doublon perd le **prix** (11,50 €/kg), la **capacité** (23 kg), le **forfait soute** (230 €), les
> **deux stances de familles** et **les deux points de rendez-vous** — et comme `publish: true`
> exige un lieu de chaque côté, **il n'est même pas publiable**.
>
> Le téléphone, lui, avait déjà le lecteur : `brouillonDepuisLeTrajet` lit **38 champs** et
> reconstruit tout, lieux éteints compris. *Copier le widget de l'autre front est la mauvaise façon
> d'obtenir la parité* — ici, le copier aurait été une **régression**.
>
> **Le piège du lot coûterait le trajet d'origine** : le tunnel choisit son verbe sur `tripId`
> (`null` → POST, sinon PUT). Deux champs à remettre à `null`, dont l'oubli ne produit **aucune
> erreur** — seulement un mensonge et une perte.
>
> ⛔ **ET LA « DETTE DES SEEDS » QUE J'AVAIS NOMMÉE ICI N'EXISTE PAS — R35 / D295 la corrige.**
> J'avais écrit que la recette de ce lot demandait un trajet du passé « que les seeds ne donnent
> pas ». Vrai : `seed-deals.ts` écrit `departureAt` et pas `departureDateLocal`. **Faux : la
> conclusion.** `trip-local-dates.ts` (ANO-WEB-41) dérive le jour local **au bord de la lecture** —
> `mesTrajets()` sur le téléphone, `useTrip`/`useMyTrips` sur le site — et mesuré à travers elle,
> les trajets de seed partis le 23/11 et le 09/12 arrivent dans **« Passés »**. **La recette est
> jouable telle quelle.** *J'avais mesuré au bord du RÉSEAU et conclu sur ce que l'ÉCRAN affiche.*

> **R32.5 : LE CANAL ÉTAIT LA DÉCISION, PAS LE WIDGET.** Le site relit `GET /maintenance` toutes
> les 60 s (15 s en maintenance). Transposer ce sondage sur un téléphone serait de la batterie
> dépensée pour une information **qu'on reçoit déjà** : la passerelle refuse toute écriture avec
> **503 `MAINTENANCE`**, texte de l'administrateur **dans les deux langues** et
> `retryAfterSeconds` dans le corps. Le mobile recevait ce refus à chaque tentative et ne le lisait
> **nulle part** (zéro occurrence de `MAINTENANCE` dans `apps/mobile`).
>
> Trois conséquences mesurées, et aucune n'était dans l'audit : **les lectures passent** (donc un
> bandeau, pas un écran de panne) · **le texte est écrit par un humain** (donc on le lit, avec un
> repli quand il est vide) · **`toApiError` projetait le corps** et perdait `messages` et
> `retryAfterSeconds` — *cette fois c'était bien D102.*
>
> **La levée s'observe par le même canal** : une **écriture qui réussit** prouve que c'est fini.
> Les lectures ne comptent pas — elles passaient déjà. *Un signal qui vaut dans les deux états
> n'est pas un signal.* **Zéro requête réseau ajoutée, zéro ligne de serveur.**
>
> **Dette nommée, non corrigée** : `messages` et `retryAfterSeconds` vivent au premier niveau du
> refus alors qu'A146 veut `details`. Les y refléter toucherait la forme d'un refus que le **site**
> lit aussi — *un lot qui change la forme d'un refus partagé n'est pas un lot de client.*

> **LA RECETTE DU SITE EST JOUÉE, et elle a rendu deux défauts en deux lots.** R34 (le
> préremplissage mort depuis D254) et R32.7 (une route à 500 depuis six mois) sont trouvés,
> corrigés et **revus dans le navigateur le jour même**. *Ce qu'une fiche ne peut pas garder, une
> recette le joue.*
>
> **Reste la recette MOBILE — vingt-quatre points, et elle demande ton appareil.** Deux ne se
> jouent pas autrement : **R31 demande VoiceOver**, **R27 ne se voit qu'au démarrage à froid**. Le
> tableau 🔵 est ordonné par écran pour que ta passe soit courte : un passage dans **Réglages**
> couvre R24.5 / R24.7 / R24.8 / R26 / R31 · une **fiche de trajet à soi** couvre R25.1 → R25.7 et
> R29 · la **barre d'onglets** en clair puis en sombre couvre R17.1 / R17.2 / R28.

> **LA RECETTE A COMMENCÉ, ET ELLE A SERVI DÈS LE PREMIER GESTE.** Le geste ⑦ de la liste de R33
> — *« toucher une destination préremplit la recherche »* — a échoué dans Chrome, aux deux
> largeurs, **sur les deux pages d'accueil**. Cause : l'écrivain du brouillon posait une clé nue
> quand le lecteur cherchait la clé cloisonnée de D254. *Un cloisonnement ajouté au lecteur et pas
> à l'écrivain ne cloisonne rien : il perd la donnée.* Corrigé, et **revu dans le navigateur le
> jour même** — premier point de la session dont la recette est jouée le jour de sa livraison.

> ⚠️ **L'ACCUEIL : TU AS TRANCHÉ LE 12/12 — GARDER LES DEUX ENCORE UN TEMPS (D296).** Ce n'est
> pas un report tacite : c'est un choix **daté**, et son coût court à partir de ce jour. `/` reste
> l'ancienne, `/accueil-v2` reste à côté.
>
> **La règle de travail qui en découle, et elle vaut dès maintenant** : *toute correction de
> l'accueil — texte, lien, charte — va dans les DEUX pages*, et l'oubli ne se voit pas, parce que
> la page oubliée est celle qu'on ne regarde pas ce jour-là. Les deux namespaces i18n sont miroirés
> FR/EN par la CI séparément, donc **une clé ajoutée du mauvais côté passe**.
>
> **Les deux recettes de suppression sont écrites et CHIFFRÉES au backlog**, fichier par fichier,
> pour les deux issues — *une recette écrite le jour où l'on a encore les deux pages sous les yeux
> ne se devine pas six semaines plus tard.*
>
> **À comparer dans deux onglets, à la même largeur** : `/fr` contre `/fr/accueil-v2`. Mesuré dans
> Chrome le 12/12, à 1440 px — `h1` **36 px** contre **48**, **3** titres plus gros que le `h1`
> contre **0**, « 1 trajet » **visible 6 fois** contre **0**, textes sous 12 px **39** contre **24**.
>
> ✅ **ET LE `noindex` EST POSÉ**, à ta demande, dans le même lot : `/fr/accueil-v2` sert
> `<meta name="robots" content="noindex, nofollow"/>`, `/fr` n'en sert aucun — vérifié dans le HTML
> servi. Une fiche tient les **deux sens** de l'arbitrage (`/` reste indexable, tout accueil de
> comparaison ne l'est pas, la liste ne nomme aucun fichier disparu, et un troisième accueil est
> refusé), donc elle dira encore la vérité le jour de la décision.

> **L'AUDIT DEMANDÉ AVANT LA RECETTE EST FAIT, ET IL A ÉTÉ CHALLENGÉ** — *le site n'est pas une
> valeur de vérité*. Le mobile sait exercer **93 des 107** chemins d'API du site ; sur les 14
> restants, mon premier jet annonçait **six manques**, et la reprise en a laissé **trois** :
>
> - 🔵 **retirer un billet déposé** — le seul qui touche un **droit** sur ses propres pièces :
>   **livré** (D292, #646) ;
> - 🔵 **le mode maintenance** — en **réagissant** au refus 503 `MAINTENANCE` et non en sondant :
>   **livré** (D293, #647) ;
> - 🔵 **republier un trajet** — et « dupliquer » perd **22 champs sur 52** : **livré** (D294, #648). **L'audit R32 est donc clos.**
>
> Et trois sont tombés : **archiver** (geste irréversible pour ranger une liste déjà rangée — reste
> une déclaration à aligner), **repasser en brouillon** (le site rembobine l'assistant là où la
> pause suffit : c'est LUI qu'on peut questionner), et **la mesure d'usage** — où **mon constat
> était faux** : le consentement EST honoré côté serveur.
>
> Plus **R32.7** : une route du SITE qui rend **500** depuis le 17/06, invisible à la CI. Méthode,
> chiffres et les six faux positifs de mon propre détecteur : section **R32** du backlog.

> **L'ARBITRAGE ANNONCÉ À LA FUSION PRÉCÉDENTE A EU LIEU, et il a coûté une ligne.** #639 portait
> *« R31 — trouvé, inscrit, **non corrigé** »*, vrai quand c'était écrit. #640 le corrige, donc la
> ligne venue de `dev` est **supprimée** et celle de R31 corrigé reste : *un statut décrit le
> présent.* **Prévoir un arbitrage coûte une ligne ; le découvrir en coûte une de plus et un
> doute.**

> **LA PILE TOURNE, pour la recette.** Les six services et le site tournaient déjà depuis 17 h et
> sont à jour (aucun lot depuis n'a touché un service) ; **Metro a été redémarré avec `--clear`**,
> parce qu'il datait d'avant 36 fichiers mobiles et deux modules natifs — le piège de D102.
> `exp://192.168.1.155:8081` · site `http://192.168.1.155:3000` · **Mailpit est sur :8026, pas
> :8025**, et il n'est PAS utilisé (`.env` pointe sur Gmail).
>
> **ET SURVEILLER LES LOGS DE METRO PENDANT LA RECETTE PAIE** : un `MISSING_MESSAGE` a été nommé
> en trois secondes, sur l'appareil, avant même que le lot soit fini — *le rechargement à chaud
> livre à l'appareil ce que le dépôt n'a pas encore fini*, donc pendant une recette on écrit **les
> clés d'abord, l'appel ensuite**.

> **R24 EST CLOS, SAUF L'INFRASTRUCTURE.** Les sept trous du recensement du 11/12 plus le huitième
> trouvé après coup sont livrés — R24.1 (D276), R24.2 (D277), R24.5 (D279), R24.6 (D280),
> R24.7 (D281), R24.8 (D278). Restent **R24.3 / R24.4 ⛔** : créer et utiliser une clé d'accès,
> qui demandent un module natif WebAuthn, un build de développement et un domaine.
>
> **Aucun de ces six lots n'a été VU À L'ÉCRAN.** C'est la file de recette la plus longue du
> chantier mobile — voir la section 🔵 du backlog, qui dit pour chacun l'écran et le geste.

> **⚠️ LES E-MAILS PARTENT MAINTENANT PAR GMAIL, PAS PAR MAILPIT.** Tu l'as demandé le 11/12
> pour tester sur ton iPhone. `.env` porte `SMTP_HOST=smtp.gmail.com` et `SMTP_PORT=465` :
> **tout envoi part vers de vraies adresses.** L'état Mailpit est sauvegardé dans
> `.env.avant-gmail` — le § 1 quater dit comment basculer. *N'utilise que des adresses à toi.*

---

## 0. REPRISE — les trois premières choses, dans l'ordre

1. **Relire ce fichier**, puis le backlog. C'est la règle en tête de `CLAUDE.md`.
2. **Vérifier qu'aucune PR n'est ouverte** et où en est `dev` :
   `gh pr list --state open` · `git log --oneline -1 origin/dev`.
3. **Si une PR a été fusionnée entre-temps**, vérifier qu'elle l'a été AU BON ENDROIT
   (§ 1 bis) : `git cat-file -e origin/dev:<un fichier du lot>`.

**L'état de la machine, au 13/12 au soir** : **rien ne tourne.** Ni les six services, ni le site,
ni Metro, ni Redpanda, ni Mailpit — **aucun n'a été lancé de la session**, qui n'a touché que des
fiches et des documents. § 1 quater dit comment relancer, et **ce qu'il faut vérifier avant**
(les e-mails partent par **Gmail**, pas par Mailpit — voir l'avertissement plus haut).

> *La session précédente écrivait « tout tournait », et c'était vrai à la seconde où c'était écrit.*
> Un état de machine ne survit pas à une mise en veille : il se **relève** au redémarrage, il ne se
> lit pas dans un fichier.

## 1. Où on en est

| | |
|---|---|
| `dev` | **2587d346** — D248 → **D317** + **A228** (#674) |
| PR ouvertes | **une** : **#675** (ce handoff), verte à 21/21. #672, #673 et #674 sont fusionnées, **vérifiées par le contenu** sur `dev`, et leurs branches supprimées |
| Branches | **DEUX** distantes : `dev` et `main`. Les **38** branches dont la PR était fusionnée (#636 → #673) ont été supprimées le 13/12, distant **et** local. ⚠️ **Le test évident est le mauvais** : ce dépôt fusionne en **squash**, donc la pointe d'une branche fusionnée n'est **jamais** un ancêtre de `dev` — `git merge-base --is-ancestor` a déclaré les 38 « pas dans dev ». On vérifie par **quatre** signaux : PR `MERGED`, `baseRefName = dev`, `mergeCommit` ancêtre de `dev`, **et** un commit de squash portant `(#NNN)` sur `dev`. `git push origin --delete` passe le classifieur — et **`gh pr merge <n> --squash` est passé sur #674**, là où il avait été refusé cinq fois depuis le 02/12 : *un interdit mesuré n'est pas un interdit stable, on réessaie quand c'est demandé au lieu d'annoncer l'impossible*. **Et les deux `backup-carrier-onboarding*` sont parties aussi, APRÈS ARCHIVAGE** (à ta demande). ⚠️ **Ce n'étaient pas des branches de `dev`** : `git merge-base` avec `dev` rendait **vide** — racine séparée, **l'histoire de l'ancien dépôt**, 16 commits jusqu'au `b2632cb2 Initial commit` (PR #1 → #8). Mon premier rapport disait « 14 commits hors `dev` » : vrai, et très en dessous. *Une cible se regarde avant d'être supprimée, et ce qu'on y trouve peut changer la question.* Archive : `~/Documents/Dev/Projects/yamba-app-archives/backup-carrier-onboarding-2026-12-13.bundle` (491 Ko, `git bundle verify` = « complete history »), **et la restauration a été PROUVÉE** dans un clone jetable avant la suppression — mêmes SHA, 16 commits, racine comprise. *Une sauvegarde qu'on n'a pas restaurée est un espoir, pas une sauvegarde.* Restauration : `git clone <le bundle> <dossier>` |
| Ligne de référence | **REMESURÉE le 13/12 sans cache, 8 projets : 8 590 fiches / 494 suites** sur `fix/r40-6-les-82-boutons` (= `dev` + #672 ; **8 585 sur `dev` seul**, #672 n'ajoutant que cinq fiches à `user-ui`). Soit **+830** sur la ligne de `CLAUDE.md` (7 760 / 466, mesurée le 10/12 à `ebe175a1`), **et les cinq services sont à zéro fiche près** — les 830 sont toutes sur les deux fronts et sur auth. Détail par projet : § tête de `context/YAMBA-SUIVI-PROJET.md`. **auth-service remesuré à CHAQUE fusion : 887 → 894 (#619) → 906 (#620) → 918 / 84 suites (#621)** — et **trois chiffres de chapitre étaient faux**, dont un **propagé**, voir § 10 ter |
| Livré **et jamais vu** | tout ce qui suit D257 — voir la section 🔵 du backlog. **S'y ajoutent D274 → D281** : le parcours Devenir Voyageur en natif, la porte du Voyageur déplacée, le changement de mot de passe, les appareils connectés, le renommage d'une clé, l'export de ses données **le dossier de médiation côté Voyageur** (qui demande un deal EN LITIGE pour être vu) et **le changement d'adresse e-mail** (qui demande DEUX boîtes : le code sudo arrive à l'adresse actuelle, celui de confirmation à la nouvelle) **ET D282 / D283, fusionnées aujourd'hui** : le bouton « Gérer » et l'assistant en mode modification, la croix de sortie du tunnel, « Trajet mis à jour ». Les sept rangées ajoutées au tableau 🔵 disent l'écran ET le geste, **avec les libellés lus dans les dictionnaires** — mes quatre premiers chemins étaient DEVINÉS et trois étaient faux (« Profil → Confidentialité » n'existe pas : c'est « Réglages → Notifications et données »). *Un chemin de recette qui n'existe pas coûte plus qu'une ligne absente : il envoie chercher là où il n'y a rien.* |
| **R31 ✅ corrigé** (D288) | La carte de compte lit désormais le **titre de l'écran qu'elle ouvre**, comme ses trois voisines depuis D177 ; la prop permissive `action` devient `titreDeLaDestination`, et la clé périmée part des deux dictionnaires. **Reste R31.2 ⛔** : la **recette au LECTEUR D'ÉCRAN** n'a jamais été jouée ici, et c'est le seul moyen de trouver les suivants — *une classe de défaut qu'on ne peut pas balayer se recette, ou elle ne se trouve pas* |
| **R32 : LES TROIS manques sont LIVRÉS** | **R32.3** (D292, #646), **R32.5** (D293, #647) et **R32.4** (D294, #648) — **l'audit est CLOS**. Le reste du lot est tranché : une déclaration à aligner (R32.1), une divergence assumée (R32.2), **un constat de moi corrigé** (R32.6), et un défaut du site **corrigé** (R32.7, D291, #645) |
| **L'accueil : TRANCHÉ le 12/12 (D296)** | **garder les deux encore un temps.** `/` reste l'ancienne, ses six défauts restent 🟡 tant qu'elle y est. Choix **daté**, coût chiffré et deux recettes de suppression écrites — dette **R33.9**. ⚠️ **toute correction de l'accueil va dans les DEUX pages** · `/accueil-v2` est **`noindex, nofollow`** depuis le 12/12 |
| En attente de TOI | **R15.6** · **Favoris/Alertes/Voyageurs côté site** · **l'échelle de poids** · **R21.2** (`/track/[token]` : parcours natif ou lien seul ?) · **R23.3 / R23.5** (que garder d'un e-mail, et qui peut le lire) · **R19.3 / R19.5 / R19.6 / R19.9** (il faut l'e-mail reçu, et des yeux sur 3 clients) |
| Blocages ⛔ | **R00.4** : le push n'existe pas, il demande un build de développement. **R24.3 / R24.4** (créer et gérer une clé d'accès en natif) : **cinq prérequis d'infrastructure mesurés**, aucun contournable par du code — module natif WebAuthn absent, Expo Go ne charge aucun module natif arbitraire, pas d'`associatedDomains`, rien n'est déployé, et `rpID` refuse une adresse IP (§ 5.4.2 de la spécification) |
| Dette du SITE, nommée le 11/12 (3) | `account.api.ts` type `confirmEmailChange` comme rendant `{ email }` seul : **`revokedSessions` est jeté au typage** et `Security.tsx` ne dit jamais que les autres appareils ont été déconnectés — alors que `changePassword`, **vingt lignes plus haut dans le même fichier**, le déclare ET l'affiche. Une fiche du mobile constate l'écart |
| Dette COMPTÉE le 11/12 (mobile) | la route du tunnel de publication existe en **neuf littéraux** (`'/publish-trip'`) : 6 ouvertures, 2 retours `dismissTo`, 1 constante. **Non convertie** — une conversion partielle installerait deux conventions au lieu d'une. Une fiche la compte et rougira au dixième |
| Dette du SERVEUR, nommée le 11/12 | `account.controller.ts` écrit « la fenêtre de CHANGEMENT (30 min) » alors que `EMAIL_CHANGE_TTL_MINUTES` vaut **10**. La leçon du commentaire est juste, son chiffre ment. *Un commentaire qui porte un nombre vieillit comme un chiffre de gouvernance* |
| Dette du SITE, nommée le 11/12 (2) | `DisputeStatementCard.tsx` redéclare les trois bornes du litige (`MIN_LENGTH = 50`, `MAX_LENGTH = 2000`, `MAX_PHOTOS = 5`) en littéraux locaux alors que le contrat les exporte. **Une fiche du mobile CONSTATE cette copie** : le jour où le site importera le contrat, elle rougira et la dette se supprimera |
| Dette du SITE, nommée le 11/12 | son message de plafond d'export dit « tu pourras en redemander un **demain** » alors que le serveur lui sert `nextAt` en ISO (`dashboard.copy.ts`). Faux dès que le dernier export date de 23 h 10. *Le serveur sert une date, le site affiche un adverbe* — lot de site |
| Dette de méthode NOMMÉE | le **recensement R24 était aveugle aux verbes** : il comparait des gabarits de chemin, donc `DELETE` sur une route faisait passer `PATCH` pour couvert — c'est ainsi que R24.8 avait été manqué. Les sept trous de la v1 restent vrais ; **ce qui n'est pas prouvé, c'est qu'ils soient les seuls.** Un recensement par **(verbe, chemin)** joué par la CI est un lot à part |

**La CI se vérifie par les NOMS** : les **21 contextes requis** confrontés un à un à
`gh pr checks`, et les deux joués-non-requis doivent être exactement `Branches sans PR` et
`Tests unitaires (api-gateway)`. Mesuré sur #610 → #613, puis **sur #620 et #622 le 11/12 :
21/21 requis verts, 23 joués, zéro requis absent**, et les deux joués-non-requis sont bien exactement `Branches sans PR` et `Tests unitaires (api-gateway)`.

## 1 quater. RELANCER LA PILE — et ce qu'il faut vérifier AVANT

La procédure complète et mesurée vit dans `docs/setup/RECETTE-IPHONE-PHYSIQUE.md`. Trois
terminaux : `npm run dev` · `npx nx dev user-ui` · `cd apps/mobile && npm start`.

**Et un contrôle qui passe AVANT, parce qu'il a failli coûter de vrais envois :**

```sh
grep -E "^SMTP_HOST=|^EMAIL_PROVIDER=" .env
```

Le 10/12, `.env` pointait sur **`smtp.gmail.com:465`** au moment où l'utilisateur allait tester
des inscriptions depuis un vrai iPhone. Des codes de connexion seraient partis vers de vraies
adresses — exactement les six e-mails du § 7.

**Montage de recette** (arbitré par l'utilisateur, D35 6A) : `docker compose up -d` puis
`SMTP_HOST=localhost`, `SMTP_PORT=1025`, `SMTP_USER=`/`SMTP_PASS=` vides. Les e-mails se lisent
sur **`http://localhost:8026`**. Retour en arrière : `cp .env.avant-mailpit .env` **puis
redémarrage des services** — `nx serve` lit le `.env` AU DÉMARRAGE.

> **Un service qui tourne déjà ne relit pas `.env`.** Changer les e-mails sans redémarrer ne
> change rien, et on le croit fait.

**Redpanda** : `docker compose up -d` monte aussi Mailpit. Les topics survivent dans un volume
nommé (`yamba-app_redpanda-data`), donc rien à ré-amorcer ; `scripts/redpanda-bootstrap.sh`
reste idempotent si besoin. **Les consommateurs ne se rattachent PAS tout seuls** : sans
Redpanda au démarrage, notification-service reste `degraded` et il faut relancer les services.
Vérifier le résultat plutôt que le supposer :

```sh
curl -s localhost:6004/health | python3 -m json.tool      # consumers.ok doit être true
docker exec yamba-redpanda rpk group list                 # deux groupes « Stable »
curl -s -o /dev/null -w '%{http_code}\n' localhost:8080/api/status   # 200, pas 503
```

> **Un `curl` nu sur `:8081` ne teste PAS Metro pour iOS** : il demande la page web, que ce
> projet ne sait pas bundler (Stripe importe des internes de React Native). Le bon contrôle
> porte les en-têtes d'Expo Go : `-H 'expo-platform: ios'`.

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

**Une seule PR attend ta fusion** : celle-ci (§ 1). Ce qui reste tient ensuite en trois
familles.

### ① CE QUE SEUL TOI PEUX FAIRE — la recette

**Dix lots sont sur `dev` et aucun n'a été vu sur un écran.** *Un correctif d'interface non vu
est une hypothèse déployée* (D107). La pile tournait à la fin de la session (§ 1 quater).

| écran | ce qu'il faut toucher |
|---|---|
| **remise d'un colis** | feuille de photo du système · ruban du parcours **non tapable** · « Appeler » redevenu un recours |
| **prise en charge** | **les six familles** interdites listées · « le colis doit t'être remis ouvert » |
| **messages** | classés par **dernière activité**, chaque fil avec son aperçu |
| **Filtres** (D262) | le **pied fixe**, « Réinitialiser », « Afficher X trajets » · et **l'ouvrir en POLICE MAXIMALE** : seule inconnue de R13.1 |
| **Réglages → Sécurité** | la rangée **Face ID**. Absente sur un iPhone à Face ID enrôlé = le diagnostic du § 9 |
| **créer un trajet, ville TAPÉE À LA MAIN** (D264) | le prix doit dire **« Estimation »**, pas un chiffre ferme |
| **site : lieu d'échange** | « Saisir l'adresse manuellement » **sous** les suggestions |
| **les e-mails** (R19) | cahier n° 7, **47 scénarios**. Deux parts ne peuvent venir que de toi : **le rendu** sur Gmail / Apple Mail / Outlook en clair et sombre (R19.9), et **l'e-mail reçu qui montrait les `<span>`** — c'est la dernière pièce de R19.3 |

**Android n'a été vu nulle part.**

### ② LES TROIS ARBITRAGES QUI T'APPARTIENNENT

1. **R15.6 — la confirmation des deux parties** (§ 4.2). Changement de **machine à états** :
   trois lectures possibles, c'est une règle métier.
2. **Favoris / Alertes / Voyageurs sur le SITE** (D265) : le téléphone les a fusionnés en trois
   segments d'un écran, le site garde trois entrées de navigation. **Ce n'est pas un doublon,
   c'est une divergence** — une barre latérale de bureau peut porter trois entrées là où un
   téléphone ne le peut pas.
3. **L'échelle de poids** (R02.A3) : 2 kg contre 20 kg. R14.1 a prouvé que l'incohérence
   **n'existait pas** (trois grandeurs homonymes) ; ce que les filtres AFFICHENT reste à
   décider.

### ③ CE QUE L'OUTIL PEUT ENCORE FAIRE

La liste des « prêts sans toi » est **épuisée** — R13, R16.3, R16.4, R02.C3, R07.3, R02.C2,
R12.8 et **R19** sont traités. Restent, par ordre de netteté :

1. **R12.5** — l'effet « Snake » sur la page du deal, où `RailDuVoyage` porte déjà le parcours.
   Ouvert pour une raison écrite (D258), pas par oubli.
2. **R16.3, dernière part** — la « migration sans perte » n'a pas été regardée.
3. **R02.D1** — l'écran Messages existe, **aucun lot dédié à sa refonte native**.
4. **Les cahiers de recette** des lots du 10/12 : **aucun n'est écrit** (§ 6).
5. **R19.5, la migration des 12 gabarits** — l'outillage et l'emplacement manquant existent
   (D268/D269), il manque **le coup d'œil** : `npx tsx scripts/previsualiser-emails.ts`.
6. **Dette nommée** : `leaflet` installé et importé par **zéro fichier** — un `chore/deps`,
   jamais une PR de fonctionnalité.

### ④ LE GESTE D'ADMINISTRATION QUI RESTE

**Cocher `Tests unitaires (api-gateway)`** dans la protection de branche `dev`. Un clic, joué
depuis le 08/12, **ne bloque rien**. C'est la plus vieille dette ouverte de cette page.

## 2 bis. Ce que la session a livré, en une ligne chacun

| | le défaut, tel qu'il a été MESURÉ |
|---|---|
| **D258** (#603 ✅) | un `flexWrap` faisait mentir le budget de hauteur sur **trois** écrans ; l'état verrouillé **débordait de 41 pt** pendant que le modèle annonçait 15 pt de marge |
| **D259** (#604 → **récupérée par #607**) | la liste des produits interdits existait en **neuf écritures et deux versions**, et **la plus courte était celle qu'on fait signer** |
| **D260** (#605 ✅) | **196** lectures de base balayées, **3** tronquées sans ordre — dont une liste dont le tri dépendait d'un **budget partagé entre les lignes** |
| **D261** (#606 ✅) | le lieu d'échange était **le seul champ d'adresse du site sans porte de sortie**, et la dette était inscrite depuis la veille |
| **D262** (#610 ✅) | la feuille de filtres du téléphone n'avait **ni sortie ni compteur** quand le site avait les deux ; et les pastilles faisaient **34 pt** contre les 48 que le dépôt nomme |
| **D263** (#611 ✅) | **l'adresse tapée partait en clair dans le journal du gateway**, à chaque frappe — et jusque chez Sentry sur une 5xx |
| **D264** (#612 ✅) | un drapeau « précis » qui ne regardait **qu'une de ses deux entrées** : prix **10 % trop haut** sur 500 km quand une ville est tapée à la main |
| **D265** (#613 ✅) | l'exemple de R02.C3 était **périmé** ; le seul vrai doublon était **du code mort** ; quatre tournures pour un concept, comptées |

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
| **n° 7 — les e-mails (R19)** | **47** | **0** — *et son premier prérequis est `grep SMTP_HOST .env`, pas la pile* |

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

- **Un service qui tourne déjà ne relit pas `.env`.** `nx serve` le lit AU DÉMARRAGE. Changer
  la destination des e-mails sans redémarrer ne change rien — et on le croit fait.
- **Un `curl` nu sur le port de Metro ne teste pas Metro pour iOS.** Il demande la page **web**,
  que ce projet ne sait pas bundler (Stripe importe des internes de React Native). Il rend 000
  pendant que le manifeste iOS rend 200. *On interroge un service avec les en-têtes de son vrai
  client*, ici `-H 'expo-platform: ios'`.
- **Les consommateurs Kafka ne se rattachent pas tout seuls** après un démarrage sans broker :
  notification-service reste `degraded` et il faut relancer les services. La sonde publique dit
  alors **503**, et c'est honnête — elle ne masque pas.
- **Un `str.replace(',', ' ')` appliqué à une phrase entière mange aussi la virgule de la
  date.** Vu en remesurant la ligne de référence : « 10/12/2026, after #613 » est devenu
  « 10/12/2026  after #613 ». *Une substitution globale sur du texte libre touche ce qu'on ne
  visait pas.*
- **Un `slice(indexOf(x), indexOf(y))` ancré sur un motif NON UNIQUE découpe la mauvaise
  région** — quatre assertions sur dix-huit sont parties rouges pour cela le même soir. Les
  gardes `expect(bloc.length).toBeGreaterThan(n)` en ont attrapé deux immédiatement.
- **Une fiche VERTE peut épingler le défaut.** Deux fiches, une par front, attendaient
  `precis === true` là où le code prenait sa branche de repli. Elles étaient vertes depuis leur
  écriture, et **j'ai d'abord repris leur erreur**. *Un écart ouvert ne s'écrit jamais comme le
  résultat attendu* (D126).
- **Mesurer ce qui NE casse pas vaut la moitié d'un lot.** R16.3 nommait trois conséquences :
  deux n'existaient pas (aucune carte dans le produit, aucun calcul ne lit les coordonnées d'un
  lieu d'échange). Dix minutes de mesure ont évité d'écrire du code pour un problème absent.
- **La question qui trouve une fuite n'est pas « journalise-t-on X ? » mais « par où X
  peut-il SORTIR ? »** Les 223 appels `console.*` du dépôt ne nommaient aucune adresse ; deux
  sorties en transportaient une.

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

## 10. R19 — l'audit des e-mails, et les trois parts qui ne sont pas de l'outil

**Point de départ, tel que tu l'as posé** : des balises `<span>` en clair dans des e-mails
reçus, et des codes visibles dans les objets. **Sept lots, 65 fiches**, et un cahier de recette.

### Ce qui est livré, point par point

| point | état | ce que c'était, MESURÉ |
|---|---|---|
| **R19.1** | ✅ D266 (#616) | **10 objets sur 10** portaient le code — un préheader s'affiche sur un **écran verrouillé**. Renverse D160 1F, sur ton arbitrage |
| **R19.2** | ✅ D270 (#619) | **42 entrées + 15 gabarits** recensés, **0 orphelin**. Cinquième recensement du dépôt : *un inventaire rédigé est périmé au prochain e-mail, en silence* |
| **R19.3** | 🟡 D267 (#617) | **quatre des cinq causes ÉLIMINÉES par la mesure.** La cinquième — le client fabrique son propre repli faute de partie texte — est l'hypothèse restante. **Il faut l'e-mail reçu** |
| **R19.4** | ✅ | l'échappement n'a **jamais** été désactivé : **23 interpolations échappées, 0 brute** dans le gabarit commun, et une fiche l'éprouve avec un nom contenant `<script>` |
| **R19.5** | 🟡 D269 (#618) | le verrou est levé : **4 valeurs vivaient HORS des ternaires bilingues** et une migration mécanique les aurait supprimées en silence. Le bloc `highlight` existe. **Ce qui manque est le coup d'œil** |
| **R19.6** | 🟡 D271 (#620) | les **libellés** sont faits — **46 chaînes françaises** disaient « email », **0 anglaise touchée** — mais R19.6 demande AUSSI la **commission**, l'**escrow**, la **libération des fonds**, la **capitale des noms** (R07.5) et le **tutoiement**. **Aucun des quatre premiers n'est éprouvé par une fiche** (vérifié : `commission`, `escrow`, `libération`, `majuscule` n'apparaissent pas une fois dans `contenu-et-traductions.spec.ts`), et le tutoiement est **délibérément NON automatisé** avec sa raison écrite. *Un libellé corrigé n'est pas un contenu vérifié.* |
| **R19.7** | ✅ D271 (#620) | parité fr/en parfaite, aucune clé de traduction brute, aucune variable non remplacée |
| **R19.8** | ✅ D267 (#617) | **aucun e-mail n'avait de version texte** — le champ n'existait pas AU CONTRAT, donc aucun appelant ne POUVAIT en poser un |
| **R19.9** | 🟡 | Gmail · Apple Mail · Outlook, clair **et** sombre. **Demande des yeux** : le cahier n° 7 le scénarise |
| **R19.10 · 11 · 12** | ✅ D272 (#621) | **11 replis vers `localhost` sans garde**, et **3 noms** pour une même adresse, absorbés en un résolveur qui **refuse de démarrer en production** sans URL |
| **R19.13** | ✅ | les **deux langues**, les deux formats, l'objet, le préheader, les variables non remplacées, l'échappement d'un nom hostile |
| **R19.14** | ✅ D268 (#618) | on voit les **28** e-mails **sans en envoyer un seul** — et c'est une **propriété vérifiée du script**, pas une consigne |
| **R19.15** | ✅ (#622) | `docs/recette/RECETTE-07-EMAILS.md`, **47 scénarios**. Son premier prérequis n'est pas la pile : c'est `grep SMTP_HOST .env` |

### Les QUATRE parts qui restent, et aucune n'est un oubli

1. **R19.3 — la cause racine.** Quatre hypothèses sur cinq sont mortes par la mesure. La
   cinquième tient si l'e-mail reçu le montre. **Ce qu'il faut : l'e-mail d'origine**, pas une
   relecture — *une cause plausible n'est pas une cause* (D107, payé deux fois).
2. **R19.5 — la migration des 12 gabarits.** L'outillage et l'emplacement manquant existent.
   *Un effet de rendu ne se raisonne pas, il se regarde* (D98) : `npx tsx
   scripts/previsualiser-emails.ts` puis `open tmp/emails/index.html`.
3. **R19.9 — le rendu sur les vrais clients.** Trois clients, deux thèmes, deux langues.
   Aucun outil ne remplace l'œil ; le cahier n° 7 le découpe en scénarios.
4. **R19.6, la part CONTENU.** Les libellés sont faits ; la **commission**, l'**escrow**, la
   **libération des fonds** et la **capitale des noms** ne sont éprouvés par aucune fiche. Lot à
   part, parce qu'il demande de confronter chaque phrase aux **règles métier** — pas une
   orthographe. **Mon ✅ initial était faux ici, et `dev` avait raison avec 🟡** : *un libellé
   corrigé n'est pas un contenu vérifié.*

### La contrainte que tu as posée, et comment elle est tenue

> *« Aucun e-mail réel envoyé à de vrais utilisateurs pendant les tests. »*

Elle n'est pas une consigne dans un fichier : **c'est une propriété du code, et une fiche
l'exige**. Le script de prévisualisation n'appelle aucun fournisseur, n'ouvre aucune connexion,
ne lit aucun secret. Et le 10/12, `.env` pointait sur `smtp.gmail.com:465` au moment où tu
allais tester des inscriptions depuis un vrai iPhone — § 1 quater dit le contrôle à passer
AVANT.

## 10 bis. La cascade des documents cumulatifs — payée TROIS fois

Les quatre documents de `context/` sont cumulatifs : chaque PR y **ajoute** un chapitre, au même
endroit. **Donc chaque fusion conflitue la suivante**, mécaniquement. C'est arrivé **quatre
fois** sur R19 — **sept** en tout — et la première a coûté une **duplication de 248 lignes** du
backlog. **La cinquième s'est recousue SEULE**, parce que les deux branches portaient la même
ligne mot pour mot : c'est le but du procédé, pas un coup de chance.

**Et la septième a été réglée autrement, parce qu'une branche n'a pas à accumuler ses fusions.**
Trois commits dont DEUX de fusion, pour trois apports dans deux fichiers : la branche a été
**reconstruite en UN commit** sur le `dev` du jour, ses trois apports réappliqués. *Quand une
branche porte plus de commits de fusion que d'apports, on la rebâtit au lieu de la recoudre.*

Détail de méthode qui a coûté trois essais : les apports ont d'abord été repérés par leur
**indice de ligne**, faux trois fois de suite — une insertion plus haut décale tout ce qui
suit. Ils le sont maintenant par leur **contenu**, avec une assertion d'unicité ; et l'ancre de
la section 🔵 est la ligne ENTIÈRE, parce que son préfixe figure AUSSI au tableau de suivi.
*On vise un contenu, jamais une position* — c'est la même leçon que « on vise un usage, jamais
une orthographe », payée cinq fois dans ce dépôt sur des détecteurs.

**La procédure, et elle est désormais outillée** : on lit les **TROIS versions** (base de
fusion, ours, theirs) et **jamais les marqueurs de conflit**. Quatre garde-fous, chacun né d'un
défaut :

1. chaque côté doit être un ajout **pur** face à la base — vérifié par **reconstruction**
   (`base == côté privé de son insertion`), pas par ressemblance ;
2. les deux ajouts doivent être au **même point**, sinon la couture n'est pas mécanique ;
3. le résultat compte **exactement** `base + ours + theirs` lignes ;
4. le résultat **privé de l'ajout de l'un redonne EXACTEMENT l'autre** — la seule vérification
   qui prouve à la fois l'absence de **perte** et de **duplication**.

Le garde-fou ④ est celui qui manquait : la duplication de 248 lignes avait passé une
vérification « sans perte ». *Un vérificateur qui ne cherche que la perte rassure sur la
duplication.*

Et le calcul est un **préfixe commun**, pas `SequenceMatcher` — qui ne rend pas la main sur
44 000 lignes (mesuré : abandonné après 120 s). Le calcul exact vaut mieux qu'une heuristique,
puisque c'est l'heuristique « le milieu commun est un segment commun » qui avait dupliqué le
backlog.

**À la quatrième cascade, l'outil a REFUSÉ deux fichiers sur cinq — et c'est le refus qui
compte.** *Un outil de fusion doit refuser plutôt que deviner : une couture qui devine est une
duplication qui attend.* Il a appris **un seul cas de plus**, l'ajout accompagné d'une
modification **identique des deux côtés** — née d'une correction de chiffre écrite mot pour mot
sur les deux branches, exprès pour que la fusion n'ait rien à arbitrer. **Le cas est accepté
parce qu'il est vérifié octet par octet, jamais parce qu'il est plausible.**

Le second refus était un vrai arbitrage : **les deux côtés réécrivaient la ligne de suivi R19
différemment**. Une ligne de statut **se réécrit à l'état réel, jamais ne se concatène** — et
elle a **un seul auteur par passe**, sinon trois branches la réécrivent trois fois. C'est #623
qui la porte ; #621 et #622 reprennent la même, **mot pour mot**.

**Un journal, lui, se dédoublonne.** Trois des cinq lignes que cette PR ajoutait racontaient des
lots que `dev`, #621 et #622 racontent déjà : elles sont **abandonnées**. *Un journal qui
raconte deux fois la même passe n'est plus un journal.*

## 10 ter. Trois chiffres de gouvernance étaient faux, et le troisième s'était PROPAGÉ

| chapitre | ce qu'il disait | ce que la mesure dit |
|---|---|---|
| **D270** | « 879 → 886 fiches (81 suites) » | **887 → 894** (81 → 82) — mesuré **avant** que #618 ne fusionne |
| **D271** | « 886 → 891 » | **887 → 899** — les **deux** bornes fausses, la fiche porte **12** fiches et non 5 |
| **D272** | « 891 → 899 » | **887 → 899** — la borne de droite juste, celle de **gauche recopiée du chiffre faux de D271** |

Mesure du 11/12, **remesurée à chaque fusion plutôt que déduite** : base **887 / 81** → D270
**+7** (894) → D271 **+12** (906) → D272 **+12** (**918 / 84**).

*Un chiffre dans un document de gouvernance porte sa date, ou il ment* (D225). Ces trois-là
portaient leur date — **et c'est exactement ce qui les a rendus visibles**. La leçon neuve est
la troisième ligne : **un chiffre faux se propage de chapitre en chapitre tant que personne ne
remesure**, parce que le chapitre suivant part du total du précédent au lieu de compter.
