# YAMBA — DOCUMENTATION MÉTIER ET RÈGLES DE GESTION (cumulative)

> **Règle d'équipe (29/08/2026)** : ce document est **complété à chaque PR** — le besoin, les **règles de gestion numérotées** (RG-G gouvernance, RG-B Voyageur, RG-S recherche, RG-C réservation, puis RG-B2… par lot), la recette. Jamais de nouveau fichier. Les ~50 règles fondatrices restent dans `YAMBA-REGLES-METIER-V2.md`, les décisions dans le registre (D1–D36). La logique de prix est détaillée dans `YAMBA-MOTEUR-PRIX.md`.

## Sommaire

- [#78 — Nx / next-intl](#78-nx-next-intl)
- [#79 — context/ versionné + CLAUDE.md](#79-context-versionn-claude-md)
- [#80 — ThemeProvider au root layout](#80-themeprovider-au-root-layout)
- [#81 — Build de production réparé](#81-build-de-production-r-par)
- [#82 — PR-B : formulaire pricing Voyageur (PER_KG)](#82-pr-b-formulaire-pricing-voyageur-per-kg)
- [#83 — Recherche et page trajet au kilo](#83-recherche-et-page-trajet-au-kilo)
- [#85 — PR-C : wizard de réservation au kilo](#85-pr-c-wizard-de-r-servation-au-kilo)

---

## #78 — Nx / next-intl

### Besoin
L'application front (`user-ui`) ne pouvait plus être lancée ni testée via l'outillage du monorepo : blocage total de l'équipe sur le front, sans lien avec une fonctionnalité.

### Règle de gestion
Aucune — correctif d'infrastructure de développement. Aucun impact utilisateur, aucun impact sur les traductions FR/EN (la configuration i18n est la même, seule la façon de la localiser change).

### Recette
| # | Cas | Attendu |
|---|---|---|
| R1 | `npm run user-ui` depuis la racine | Le front démarre sur http://localhost:3000 |
| R2 | Ouvrir `/fr/...` puis `/en/...` | Les deux langues s'affichent comme avant |
| R3 | CI : les 13 checks | Tous verts, comptés |


---

## #79 — context/ versionné + CLAUDE.md

### Besoin
Le produit se construit sur des décisions numérotées (registre D1–Dn), des règles métier et des spécifications. Tant qu'elles n'étaient pas dans le dépôt, le code pouvait diverger sans que personne ne le voie (exemple réel : la décision D31 « gate Stripe à l'acceptation » avait été prise en session mais jamais écrite au registre).

### Règle de gestion (gouvernance)
- **RG-G-01** — Toute décision d'architecture ou de règle métier est **écrite au registre avant le code**, dans la PR qui l'implémente.
- **RG-G-02** — En cas de divergence : le code et ses tests font foi, puis le registre, puis les règles métier, puis les synthèses.
- **RG-G-03** — Chaque PR livre une fiche technique (lisible par un développeur junior) et une fiche métier (besoin + règles de gestion + recette).

### Recette
| # | Cas | Attendu |
|---|---|---|
| R1 | Ouvrir `context/` sur n'importe quelle branche après merge | Les 6 documents + `fiches-pr/` + le mockup sont présents |
| R2 | Ouvrir `context/mockup-pricing-yamba.html` dans un navigateur | La maquette interactive fonctionne (curseurs, calculs) |
| R3 | CI « secrets anti-leak » | Vert |


---

## #80 — ThemeProvider au root layout

### Besoin
Supprimer une erreur console permanente en développement (bascule de langue) et garantir que le thème clair/sombre ne « clignote » ni ne se perd au changement de langue.

### Règle de gestion
Aucune règle produit. Invariant technique : **les providers indépendants de la langue vivent au-dessus du segment `[locale]`**.

### Recette
| # | Cas | Attendu |
|---|---|---|
| R1 | `/fr/search` → EN → FR (dev) | Aucune erreur console « script tag » |
| R2 | Thème sombre actif, bascule de langue | Reste sombre, sans flash blanc |
| R3 | Préférence « système » | Suit l'OS après la bascule |


---

## #81 — Build de production réparé

### Besoin
L'application ne pouvait plus être construite pour la production (échec silencieux au pré-rendu de 4 pages). Sans build, pas de mise en ligne — bloquant absolu pour le lancement.

### Règle de gestion
Aucune règle produit. Invariant : **ce qui est mergé doit se construire** — la CI doit exécuter le build de production du front (proposition de check requis).

### Recette
| # | Cas | Attendu |
|---|---|---|
| R1 | `npx nx build user-ui` | Succès, « Generating static pages (57/57) » |
| R2 | `/fr/refresh`, `/fr/carrier/onboarding`, `/fr/carrier/onboarding/stripe/callback`, `/fr/trips/create?edit=<id>` en prod | Pages fonctionnelles, comportement identique au dev |


---

## #82 — PR-B : formulaire pricing Voyageur (PER_KG)

---

### 1. Le besoin

#### 1.1 Le problème d'avant

Le Voyageur devait fixer un prix **par catégorie** de colis (vêtements, téléphone, livres… 12 catégories). C'était :
- **long** (12 cases, ou un « prix par défaut » qui aplatissait tout) ;
- **incohérent** : un « téléphone » et un « livre » de même poids n'ont aucune raison de coûter différemment à transporter — ce qui diffère, c'est le **risque** (casse, douane, valeur), pas le coût ;
- **incomparable** entre trajets pour l'Expéditeur.

#### 1.2 La décision (registre D13 → D16, D19)

Le Voyageur vend des **kilos** : **un seul prix, en €/kg**, et **une capacité** en kg. La catégorie devient une **famille de risque** sur laquelle il prend position (accepter / surcharger / refuser). Le prix de l'Expéditeur = poids × €/kg (× coefficient de taille, × surcharge éventuelle) + service Yamba — ce calcul côté Expéditeur est l'objet de PR-C.

#### 1.3 Ce que PR-B livre

L'écran « Conditions » du parcours « Créer un trajet », côté Voyageur, en desktop et mobile, FR et EN :
1. Prix au kilo, avec une **aide à la décision** (« prix juste »).
2. Capacité en kg.
3. Position sur 8 familles de colis.
4. Forfaits optionnels pour bagage entier.
5. Projection du **gain net**.
Plus la mise à jour du résumé, de l'écran de vérification et de l'aperçu public.

---

### 2. Règles de gestion

Numérotation locale `RG-B-xx` ; renvoi vers les règles métier V2 / décisions quand elles existent.

#### Prix au kilo (D13, PRC-01)
- **RG-B-01** — Le Voyageur fixe **un seul** prix au kilo pour le trajet. Aucun prix par famille.
- **RG-B-02** — Le prix est **obligatoire** et strictement positif pour passer à l'étape suivante et pour publier.
- **RG-B-03** — Saisie guidée par curseur de 5 à 20 €/kg (pas de 0,50) ; la saisie libre au clavier reste possible (aucun plafond côté formulaire ; le serveur exige seulement > 0).
- **RG-B-04** — Le prix est **le net** du Voyageur : la commission Yamba est portée par l'Expéditeur (D16). Le libellé « ton prix = ton net » est affiché.

#### Suggestion et « prix juste » (D15, PRC-05 — version 1)
- **RG-B-05** — Une fourchette **basse / médiane / haute** est affichée. Médiane V1 = 11 €/kg de base, +5 % si vol direct, **−5 % si départ ≤ 3 jours (−2 % si ≤ 7 jours)** — côté offre, un départ imminent laisse moins de temps pour remplir. Basse = médiane −10 %, haute = médiane +15 %. Les facteurs appliqués sont **expliqués** au Voyageur (« Pourquoi ce prix ? »).
- **RG-B-05bis** — Le prix au kilo est **pré-rempli** à la médiane arrondie au 0,50 €, et la capacité à 12 kg ; le Voyageur ajuste librement. Un dépôt sans ajustement est un dépôt au « prix juste ».
- **RG-B-06** — Verdict : prix < basse → « Sous le marché — tu laisses de l'argent » ; prix > haute → « Au-dessus — moins de demandes probables » ; sinon « Prix juste ».
- **RG-B-07** — La suggestion est **indicative** : elle ne bloque jamais la saisie ni la publication.
- **RG-B-08** — Limite assumée V1 : pas encore de base par corridor ni de signal de demande (SavedRoutes) ; ces entrées arriveront sans changer l'écran.

#### Capacité (D19, CAP-01)
- **RG-B-09** — La capacité en kg est **obligatoire** et strictement positive (curseur 2 → 30 kg, saisie libre possible).
- **RG-B-10** — Elle sera **réservée** au fil des demandes (compteur serveur `reservedKg`, jamais saisi par le Voyageur) et **immuable après publication** — hors périmètre de cet écran, mais le texte d'aide l'annonce.
- **RG-B-11** — Information affichée : au pickup, un écart de poids ≤ 10 % est toléré ; au-delà, renégociation ou refus sans pénalité (paramètre serveur, valeur indicative).

#### Familles de colis (D14, CAT-02)
- **RG-B-12** — Liste **figée** de 8 familles : Documents & papiers · Vêtements & textile · Alimentaire sec & scellé · Électronique & appareils · Cosmétiques & soins · Pièces & outillage · Jouets & puériculture · Accessoires & divers.
- **RG-B-13** — Pour chaque famille : **Accepté** ou **Refusé** (interrupteur), et pour une famille acceptée un **supplément** optionnel en %. Par défaut : tout accepté, aucun supplément — la section est repliée avec le résumé « Toutes les familles acceptées ».
- **RG-B-14** — Une surcharge est un pourcentage **entier entre 1 et 100** (curseur 5 → 50 % par pas de 5 ; 20 % par défaut). Elle s'applique au prix de transport de l'Expéditeur pour cette famille (calcul en PR-C).
- **RG-B-15** — Une famille **refusée** n'est pas proposée à l'Expéditeur pour ce trajet ; une famille **avec supplément** lui est annoncée avec son % (transparence : refus ET suppléments visibles dans l'aperçu public).
- **RG-B-16** — La famille **ne porte jamais de prix** : elle qualifie le risque, pas le tarif.

#### Bagages entiers — forfait (PRC-04)
- **RG-B-17** — Deux offres optionnelles : **bagage soute 23 kg** et **bagage cabine 12 kg**, chacune à un **prix forfaitaire** hors logique €/kg.
- **RG-B-18** — Si un forfait est renseigné, il doit être strictement positif ; vide = non proposé.
- **RG-B-19** — Un bagage entier réservé **consomme sa franchise** de la capacité (23 kg ou 12 kg) — affiché sous chaque ligne ; la consommation effective est gérée à la réservation (hors PR-B).
- **RG-B-29** — **Un forfait bagage n'est proposable que si la capacité déclarée peut le contenir** (≥ 23 kg pour la soute, ≥ 12 kg pour la cabine). Si la capacité descend sous la franchise **après** la saisie du forfait, celui-ci est **suspendu** : ligne grisée avec l'explication, montant masqué mais mémorisé (il revient si la capacité remonte), **jamais envoyé** au serveur, non compté dans « N forfaits proposés ». Le serveur refuse de toute façon une offre incohérente (brouillon compris) — dernier rempart.
- **RG-B-30** — À côté d'un forfait, le Voyageur voit son **équivalent au kilo** (« ≈ 4,35 €/kg ») pour mesurer l'écart avec son prix au kilo.

#### Gain net (D16)
- **RG-B-20** — Dès que prix et capacité sont saisis, l'écran affiche « Si tes N kg sont réservés — Tu gagnes N × prix ». C'est une projection au remplissage complet, sans les forfaits bagages.
- **RG-B-21** — Mention affichée : versement à J+4 après livraison confirmée.

#### Coexistence avec l'ancien moteur (A28 — « bi-moteur tolérant »)
- **RG-B-22** — Les trajets déjà publiés avec un prix par catégorie **restent valides et visibles** ; rien n'est invalidé.
- **RG-B-23** — Le formulaire ne permet **plus** de saisir un prix par catégorie. Un ancien trajet rouvert en édition doit fixer un prix au kilo et une capacité pour être **re**publié.
- **RG-B-24** — À la publication, le serveur exige **un moteur complet** : soit (prix au kilo ET capacité), soit (≥ 1 prix par catégorie, ancien moteur). Si les deux sont présents, le moteur au kilo prime.
- **RG-B-25** — **Nouveau dans PR-B** : l'exigence historique « au moins une catégorie acceptée pour publier » ne s'applique **qu'à l'ancien moteur**. Un trajet au kilo publie sans catégorie (la famille la remplace).

#### Acceptation des demandes (D20)
- **RG-B-31** — En v1, **toute demande passe par l'accord du Voyageur** (réponse sous 24 h). L'option « Réservation instantanée » n'est plus proposée dans le formulaire ; le champ reste à `false` côté données.

#### Visibilité de l'offre (recherche et page trajet)
- **RG-B-32** — Un trajet au kilo s'affiche partout avec **son prix au kilo** (« 12,00 €/kg ») et ses **kilos disponibles** — jamais « 0 € » ni « à partir de ». L'Expéditeur comprend d'emblée qu'il paiera poids × prix.
- **RG-B-33** — Le **créateur** d'un trajet qui consulte sa propre page publique ne voit pas « Réserver » mais **« C'est votre trajet » + Modifier** (même écran d'édition que depuis le tableau de bord). Un Voyageur ne se réserve pas lui-même.

- **RG-B-34** — Sous un prix au kilo, l'Expéditeur voit un **exemple concret** : « ex. colis 2 kg ≈ 27 € » (transport `max(max(poids, 0,5) × €/kg, 8 €)` + service `max(12 %, 3 €)` — D13/D16/D32). Indicatif ; le prix réel est figé côté serveur à la réservation (D17, PR-C).
- **RG-B-35** — La recherche **ne propose plus** le filtre ni le badge « Réservation instantanée » (D20 v1).

#### Transverse
- **RG-B-26** — Toutes ces règles sont **appliquées par le serveur** ; le formulaire les reflète pour guider, il ne décide pas.
- **RG-B-27** — Montants stockés et transmis en **centimes entiers** ; l'écran affiche des euros au format français (« 11,50 €/kg »).
- **RG-B-28** — Un **brouillon** peut être sauvegardé incomplet (aucune de ces règles ne bloque le brouillon).

---

### 3. Parcours utilisateur (Voyageur)

1. Étape 1 « Trajet » inchangée (mode, villes, dates, type de vol…).
2. Étape 2 « Conditions » :
   - fixe son prix au kilo → la jauge et le badge réagissent instantanément ;
   - fixe sa capacité → la carte « Tu gagnes » apparaît ;
   - ajuste les familles (ex. Électronique +20 %, Alimentaire Non) ;
   - propose éventuellement un forfait bagage ;
   - lieux de remise / livraison, options, message : comme avant.
3. Étape 3 « Vérification » : carte « Prix & capacité » (prix, kg dispo, gain, familles surchargées/refusées, forfaits) + aperçu public tel que vu par l'Expéditeur.
4. Publier — sous réserve du gate profil/Stripe existant (voir §5).

---

### 4. Plan de recette

| # | Cas | Attendu |
|---|---|---|
| R1 | Arriver sur l'étape 2 | Prix pré-rempli à la médiane arrondie (ex. 11,50), capacité 12 kg, badge « Prix juste », carte « Si tes 12 kg partent · 138,00 € » ; familles / bagages / options repliés |
| R1b | Vider le prix et la capacité, « Continuer » | Erreurs « Fixez votre prix au kilo » et « Indiquez votre capacité en kg » ; pas d'avancement |
| R2 | Prix 8 €/kg, vol direct, départ dans 3 semaines | Badge « Sous le marché » ; ancre « médiane 11,55 €/kg (fourchette 10,40–13,28) » |
| R3 | Prix 11,50 | Badge « Prix juste » |
| R4 | Prix 15 | Badge « Au-dessus » |
| R5 | Même prix, vol avec escale | Médiane 11,00 (le +5 % direct disparaît) |
| R6 | Prix 11,50 + capacité 23 | Carte « Si tes 23 kg sont réservés — Tu gagnes 264,50 € » ; bandeau résumé « 11,50 €/kg · 23 kg · 264,50 € » |
| R7 | Familles → Ajuster → Électronique « + Ajouter un supplément » | Curseur à 20 %, badge « +20 % » ; ✕ le retire ; résumé de l'accordéon « Électronique & appareils : +20 % » |
| R8 | Alimentaire → interrupteur sur Refusé | Nom barré, icône grisée ; résumé « … Alimentaire sec & scellé : refusé » ; étape 3 et aperçu public : « Alimentaire · refusé » ET « Électronique · +20 % » |
| R9 | Forfait soute 0 € | Erreur « Le forfait doit être supérieur à 0 » ; vider le champ → plus d'erreur |
| R9b | Capacité 5 kg, ouvrir Bagage entier | Les deux lignes désactivées : « Monte ta capacité à 23 kg / 12 kg pour proposer ce forfait » ; capacité 23 → actives ; forfait 100 € → « ≈ 4,35 €/kg » |
| R9c | Capacité 20, forfait cabine 30 €, puis capacité 5 | Ligne cabine grisée « Monte ta capacité à 12 kg… », montant masqué, résumé « Aucun forfait proposé » ; étape 3 sans forfait ; remonter à 12 → le 30 € réapparaît. Côté API, un `POST /trips` incohérent est refusé (400) même en brouillon |
| R9d | ⓘ à côté de « Prix au kilo » / « Pourquoi ce prix ? » | Popover au tap ; Échap ou tap dehors le ferme ; liste « Base du corridor 11,00 · Vol direct +5 % · Départ imminent −5 % » |
| R10 | Publier un trajet au kilo sans aucune catégorie (Voyageur avec Stripe complet) | Publication acceptée |
| R11 | Rouvrir le trajet seed `bzv-perkg` en édition | Formulaire pré-rempli : 11,50 €/kg · 23 kg · Électronique +20 % · Alimentaire Non · soute 230 € |
| R12 | Rouvrir un ancien trajet « par catégorie » | Étape 3 montre encore ses catégories ; l'étape 2 exige prix + capacité pour continuer |
| R13 | Mobile 375 px | Tout tient en une colonne ; ligne famille : icône + nom tronqué + toggle ; curseur de supplément sous le nom ; popover ⓘ ne déborde pas ; barre de progression : 25 % par jalon (prix, capacité, remise, livraison) |
| R17 | Recherche, trajet au kilo | Carte : « prix au kilo · 12,00 €/kg · 12 kg dispo · ex. colis 2 kg ≈ 27 € » ; durée « 2 h » ; pas de popover par catégorie ; pas de badge ⚡ Instant ni de filtre « Réservation instantanée » ; tri « prix le plus bas » ne le liste pas (attendu, PR search) |
| R18 | Page détail du trajet au kilo, visiteur | Carte de réservation : « Prix au kilo · 12,00 €/kg · 12 kg encore disponibles · l'Expéditeur paie poids × prix » |
| R19 | Page détail, connecté en tant que créateur | Carte « C'est votre trajet » + « Modifier le trajet » → formulaire pré-rempli ; « Gérer dans mon tableau de bord » ; barre mobile idem ; pas de bouton Réserver |
| R16 | Options & message | « Réservation instantanée » absente ; texte « Chaque demande passe par ton accord — tu réponds sous 24 h » |
| R14 | Dark mode | Teal / mango / slate lisibles ; aucune couleur rouge/orange hors charte |
| R15 | Passer en EN | Tous les libellés du pricing traduits |

---

### 5. Limites connues et suites

- **Publication bloquée par le KYC** : un Voyageur sans onboarding Stripe complet ne peut pas publier (message « Carrier profile must be completed »). Décision **D31** : ce contrôle sera déplacé au moment de l'**acceptation** d'une demande (micro-PR dédiée). En attendant, la recette R10 exige un compte Voyageur Stripe complet.
- **Recherche** : le filtre par catégorie de la recherche ne voit pas les trajets au kilo (à traiter dans la PR recherche : filtre par famille).
- **Suggestion V1** : base unique tous corridors ; à alimenter par une table par corridor et le signal de demande (D15).
- **Colis légers (enveloppe, passeport, lunettes)** : décision **D32** gravée — poids facturable minimum 0,5 kg ET prix minimum 8 € par colis (le plus élevé s'applique), paramètres serveur §13. Implémenté en PR-C (calcul Expéditeur + snapshot deal-service), pas dans PR-B.
- **PR-C** (prochaine) : côté Expéditeur — poids déclaré, taille S/M/L « sans mesurer », famille filtrée par les positions du Voyageur, total en 2 lignes (transport + service & protection), ancre « vs ~85 € chez DHL », protection Garantie Yamba (D22).


---

## #83 — Recherche et page trajet au kilo

### 1. Le besoin
L'Expéditeur cherche un trajet pour un colis précis. Avec le moteur au kilo (D13/D14), la bonne question n'est plus « quelle catégorie est acceptée ? » mais **« que voulez-vous envoyer ? »** (une famille) et **« combien ça coûte pour un colis comme le mien ? »**. La recherche doit montrer tous les trajets compatibles — anciens et nouveaux — et les rendre **comparables**.

### 2. Règles de gestion

#### Comparabilité (D33)
- **RG-S-01** — Chaque trajet porte un **prix comparable** = coût de transport d'un colis de référence de **2 kg** : trajet au kilo → `max(2 × prix/kg, 8 €)` ; ancien trajet → son prix par catégorie le plus bas.
- **RG-S-02** — Le tri **« Prix le plus bas »** s'appuie sur ce prix comparable et mélange les deux types de trajets ; il est libellé « pour un colis de 2 kg ». Un trajet sans aucun prix n'y apparaît pas.

- **RG-S-02bis** — L'Expéditeur peut indiquer **le poids de son colis** (0,5 → 30 kg). Dès lors : chaque trajet affiche **son prix pour ce colis** (« ≈ 40 € tout compris pour 3 kg »), le tri par prix se fait **pour ce poids**, et les trajets au kilo qui n'ont pas assez de place sont exclus (capacité) ou signalés « Plus assez de place » (kilos restants). Le poids est mémorisé sur l'appareil et pré-remplira la réservation.

#### Familles (D14)
- **RG-S-03** — Le filtre **« Que voulez-vous envoyer ? »** propose les 8 familles. Cocher une famille **exclut** les trajets dont le Voyageur **refuse** cette famille. Plusieurs familles cochées = le trajet doit accepter toutes.
- **RG-S-04** — Un trajet sans position sur les familles (ancien moteur, ou Voyageur qui accepte tout) est compatible avec toutes les familles.
- **RG-S-05** — Si le Voyageur applique un **supplément** sur une famille cochée, la carte l'annonce (« Électronique : +20 % ») **avant** le clic — jamais de surprise sur la page trajet.
- **RG-S-06** — Chaque chip affiche le **nombre de trajets compatibles** ; une chip à 0 est désactivée. Les comptes ne dépendent pas des familles déjà cochées.
- **RG-S-07** — L'ancien filtre par catégorie n'est plus proposé. S'il arrive par une URL ancienne, il ne s'applique qu'aux anciens trajets et ne cache jamais un trajet au kilo.

#### Page trajet
- **RG-S-09** — La page d'un trajet au kilo affiche **l'offre complète** : prix au kilo, kilos disponibles, exemple de prix pour le colis de l'Expéditeur (poids mémorisé), les 8 familles avec leur statut, les forfaits bagage. Un visiteur ne réserve jamais sans avoir vu supplément ou refus.
- **RG-S-10** — Le propriétaire ne se voit pas proposer de discuter avec lui-même.
- **RG-S-11** — Le CO₂ évité est calculé **pour le poids du colis**, jamais présenté comme un chiffre par trajet.
- **RG-S-12** — La politique d'annulation affichée est **celle du registre (ANN-01)** : 100 % jusqu'à 48 h · partiel < 48 h · aucune après remise (litige). Toute autre formulation est une erreur.

- **RG-S-13** — Le **plancher par colis (D32 : 8 € minimum, 0,5 kg facturable minimum)** n'est pas seulement appliqué dans les calculs, il est **annoncé** partout où un prix au kilo est présenté : formulaire de création (« aucun envoi ne te rapporte moins de 8 € »), curseur de poids en recherche, bloc Offre et carte Réserver de la page trajet (« Colis léger (enveloppe, passeport, lunettes…) : 8 € minimum, quel que soit le poids »).

#### Lisibilité
- **RG-S-08** — Un filtre de confiance (Super tripper, Profil vérifié, Billet vérifié) dont le compte est 0 est **masqué**, pas grisé.

### 3. Recette

| # | Cas | Attendu |
|---|---|---|
| R1 | Tri « Prix le plus bas » avec un trajet 12 €/kg et un trajet legacy 15 € | Ordre : legacy 15 € (comparable 15 €) puis 12 €/kg (comparable 24 €) ; libellé « pour un colis de 2 kg » |
| R2 | Tri « Prix le plus bas », trajet 3 €/kg | Comparable = 8 € (plancher) — classé comme un colis à 8 € |
| R3 | Cocher « Alimentaire sec & scellé » | Le trajet seed `bzv-perkg` (alimentaire refusé) disparaît ; le compteur de la chip = trajets non refusants |
| R4 | Cocher « Électronique & appareils » | `bzv-perkg` reste, sa carte affiche « Électronique & appareils : +20 % » |
| R5 | Cocher deux familles dont une refusée par un trajet | Ce trajet disparaît |
| R6 | Décocher tout | Tous les trajets reviennent, « Tout effacer » disparaît |
| R7 | Chips à 0 | Désactivées, non cliquables |
| R8 | Aucun Super tripper dans la base | La ligne « Super tripper » n'est pas affichée |
| R9 | Ancienne URL `?categories=clothes` | Les trajets au kilo restent visibles |
| R11 | « Votre colis » : 3 kg | Cartes « ≈ 40 € tout compris pour 3 kg » (12 €/kg : 36 + 4,32) ; tri « pour votre colis de 3 kg » ; hint « Prix et tri calculés pour 3 kg… » |
| R12 | « Votre colis » : 25 kg | Trajets au kilo de capacité < 25 kg absents ; un trajet à 12 kg restants sur 30 de capacité affiche « Plus assez de place » |
| R13 | Poids 1 kg, un legacy 15 € et un 12 €/kg, tri prix | 12 €/kg (12 €) avant legacy (15 €) ; à 2 kg l'ordre s'inverse |
| R14 | Recharger la page | Le poids saisi est conservé ; « Tout effacer » le remet à la référence 2 kg |
| R15 | Page trajet au kilo, poids 3 kg mémorisé | Bloc « Ce que vous pouvez envoyer » : 12,00 €/kg · 12 kg · « Votre colis de 3 kg ≈ 40,32 € tout compris » ; chips familles ; forfaits |
| R16 | Page trajet, propriétaire | Pas de bouton « Discuter » ; carte « C'est votre trajet » |
| R17 | CO₂ | « 0,6 kg de CO₂ évités vs fret express · pour 2 kg » (ordre de grandeur crédible) |
| R18 | Conditions | Texte ANN-01 (100 % / partiel < 48 h / litige après remise) |
| R19 | Desktop 1440×900 | Lieux + conditions à droite sous la carte ; page sans scroll ou presque |
| R10 | Mobile (feuille « Filtres ») | Mêmes chips famille, mêmes comptes ; carte mobile : pill supplément en 9 px sous « kg dispo » |


---

## #85 — PR-C : wizard de réservation au kilo

### 1. Le besoin
L'Expéditeur a trouvé un trajet au kilo ; il doit pouvoir réserver **sans mesurer son colis**, en comprenant son prix **avant** de payer, et le prix qu'il voit doit être **exactement** celui que Yamba lui débitera à l'acceptation. Le wizard existant raisonnait encore en catégories et sur un trajet fictif.

### 2. Règles de gestion

#### Ce qu'on envoie
- **RG-C-01** — L'Expéditeur choisit un **produit** : un colis (au kilo) ou, si le Voyageur les propose, un **bagage entier** (soute 23 kg / cabine 12 kg) à prix forfaitaire (PRC-04).
- **RG-C-02** — Pour un colis, il indique sa **famille** (8, D14). Une famille **refusée** par le Voyageur est visible mais non sélectionnable, avec le motif ; une famille **surchargée** affiche son supplément avant tout choix (CAT-03).
- **RG-C-03** — Il déclare le **poids** (kg). Le poids saisi lors de la recherche est **pré-rempli**. Un colis > 30 kg ou > kilos restants est refusé dès l'étape 1 ; la réservation revérifie (CAP-01).
- **RG-C-04** — Il qualifie la **taille à l'œil** (PRC-03) : S « de l'enveloppe à la boîte à chaussures » (×1), M « tient dans un sac cabine » (×1,1), L « occupe une demi-valise » (×1,25). Jamais de dimensions.

#### Le prix (D34 — un seul moteur)
- **RG-C-05** — `transport = max(€/kg × max(poids, 0,5 kg) × coef taille × (1 + supplément), 8 €)` — plancher par colis D32 **affiché** quand il s'applique (« Minimum par colis appliqué : 8,00 € »).
- **RG-C-06** — `Service & protection = max(12 % du transport, 3 €) + prime de Garantie (6 € si Garantie 500)` — **deux lignes maximum** (COM-03), jamais de frais Stripe visibles (COM-01).
- **RG-C-07** — Le récap détaille le transport (« 3 kg × 12,00 €/kg × S · +20 % ») pour que le calcul soit vérifiable par l'Expéditeur.
- **RG-C-08** — Le **net du Voyageur = le transport** ; la commission et la prime sont côté Expéditeur (D16).
- **RG-C-09** — Le devis calculé côté Expéditeur est **le même code** que celui qui figera le snapshot à la réservation (D17) : aucune divergence possible entre l'écran et la base.

#### Protection (D22 / GAR)
- **RG-C-10** — Deux niveaux : « Protection de base » (incluse : non-livraison couverte, paiement bloqué jusqu'à la remise) et « **Garantie Yamba — jusqu'à 500 €** » (+6 €, perte/vol/casse, exclusions affichées avant validation). Le mot « assurance » n'apparaît **pas** tant que le contrat assureur n'est pas signé (GAR-02).

#### Accès et confort
- **RG-C-12** — **Réserver exige un compte** (CNF-05 : identité requise dès la 1re réservation). Un visiteur non connecté voit « Connecte-toi pour réserver » **dans une fenêtre au-dessus du trajet** (sans quitter la page), avec retour automatique **dans le formulaire de réservation** de ce trajet après connexion ou inscription. Un accès direct par URL au formulaire montre la même porte en pleine page. *(précisé le 03/09, A58)*
- **RG-C-13** — Le wizard ne montre **jamais « 0 € »** : sans poids, un indice (« Indique le poids… ») ; par défaut, le poids est celui de la recherche, sinon 2 kg (colis de référence). Le lieu de remise et de retrait sont pré-sélectionnés quand il n'y a qu'un choix évident.
- **RG-C-14** — Un Voyageur sans historique est présenté « Nouveau Tripper », jamais « 0.0 · 0 deals ».

- **RG-C-15** — Le **téléphone du destinataire** est saisi en premier (c'est le canal du code de livraison), avec un **indicatif pays** (défaut +33, 20 pays de lancement/diasporas) ; il est normalisé en **E.164** (zéro national retiré, `00` et indicatif retapé tolérés) avant validation et envoi.
- **RG-C-16** — Les deux « retours » ont des libellés distincts : « Retour au trajet » (quitter) et « Étape précédente » (revenir dans le wizard).

#### Trajets anciens
- **RG-C-11** — Un trajet sans prix au kilo (ancien moteur) reste réservable avec son prix par catégorie ; la commission suit D16.

### 3. Recette

| # | Cas | Attendu |
|---|---|---|
| R1 | Recherche poids 3 kg → trajet 12 €/kg → Réserver | Étape 1 : poids « 3 », famille acceptée pré-sélectionnée, taille S |
| R2 | Récap (sidebar desktop / feuille mobile) | « Transport · 3 kg × 12,00 €/kg × S 36,00 € » · « Service & protection 4,32 € » · Total 40,32 € |
| R3 | Taille L | Transport 45,00 € (× 1,25), service 5,40 €, total 50,40 € |
| R4 | Famille surchargée +20 % (ex. Électronique) | Ligne transport « … × S · +20 % », montant × 1,2 |
| R5 | Famille refusée | Chip grisée barrée, info-bulle « {Prénom} ne prend pas cette famille » ; non sélectionnable |
| R6 | Poids 0,2 | Transport 8,00 € + note « Minimum par colis appliqué », service 3,00 €, total 11,00 € |
| R7 | Poids 40 ou > kg restants | Erreur explicite sous le champ ; « Continuer » bloqué |
| R8 | Garantie 500 | Ligne « Garantie Yamba 500 € 6,00 € », service = commission + 6 € ; photos obligatoires |
| R9 | Produit « bagage soute 23 kg » (trajet qui le propose) | Poids/taille masqués, transport = forfait, commission 12 % |
| R10 | Trajet introuvable | Écran « introuvable » + retour recherche |
| R11 | Ancien trajet (catégories) | Sélecteur de catégorie, prix par colis, service 12 % min 3 € |
| R12 | Mots | Aucun « assurance » à l'écran ; « Garantie Yamba » partout |
| R13 | Visiteur non connecté ouvre /book | Écran « Connecte-toi pour réserver » ; après connexion, retour sur le wizard du même trajet |
| R14 | Arrivée sur l'étape 1 sans poids mémorisé | Poids « 2 », lieux pré-sélectionnés, récap 28,75 € / 3,45 € / 32,20 € (11,50 €/kg) — jamais 0 € |
| R15 | Vider le poids | Récap : « Indique le poids du colis pour voir le prix », lignes à 0 masquées de sens |
| R17 | Étape 2, téléphone « 06 42 18 81 12 » avec +33 | Accepté ; le stub d'envoi trace `+33642188112` ; « 12 » → erreur |
| R18 | Étape 2, indicatif +242 et « 06 421 88 12 » | `+242642188 12` normalisé `+24264218812` |
| R16 | Desktop | Colonne droite : récap + « Continuer » en haut, protection dessous ; règles d'or repliées ; 1 case photo puis une de plus à chaque ajout |


---


---

# B2-PR1 — La demande de transport naît avec l'argent bloqué

### 1. Le besoin
Quand l'Expéditeur clique « Payer », trois choses doivent être vraies en même temps : le prix est exactement celui qu'il a vu, la place sur le trajet est à lui, et l'argent est bloqué (pas débité). Si l'une manque, rien ne doit se passer — ni deal sans argent, ni argent sans deal.

### 2. Règles de gestion (RG-D = demande)
- **RG-D-01 — Autoriser, ne pas débiter.** À la demande, le montant total est **autorisé** (empreinte) ; le débit n'a lieu qu'à l'acceptation par le Voyageur (D31). Si le Voyageur refuse ou laisse expirer, l'empreinte est libérée : l'Expéditeur ne voit jamais de débit.
- **RG-D-02 — Le prix vu est le prix figé.** Le serveur recalcule le devis avec le même moteur que l'écran ; s'il diffère du total affiché, la demande est refusée (« Le prix a changé ») et un nouveau devis est présenté. Jamais de débit d'un montant non vu.
- **RG-D-03 — Une demande = un paiement.** Une autorisation ne peut servir qu'à une seule demande ; toute réutilisation est refusée.
- **RG-D-04 — L'autorisation doit correspondre à la demande** : même montant, même devise, même trajet, même Expéditeur. Sinon refus.
- **RG-D-05 — La place est prise à la demande (CAP-01).** Les kilos du colis (poids déclaré) ou la franchise du bagage sont réservés dès l'envoi, de façon atomique : deux Expéditeurs ne peuvent pas prendre le dernier kilo. Si la place a disparu entre le devis et l'envoi, la demande est refusée et l'empreinte libérée.
- **RG-D-06 — Le plancher 0,5 kg (D32) est un prix, pas une place** : un colis de 0,2 kg est facturé 0,5 kg mais ne réserve que 0,2 kg.
- **RG-D-07 — Un trajet n'accepte une demande que s'il est en ligne, non supprimé et pas encore parti.** On ne réserve jamais son propre trajet.
- **RG-D-08 — Famille refusée = demande refusée** ; famille « avec supplément » = le supplément du Voyageur entre dans le prix (CAT-03).
- **RG-D-09 — La demande expire 24 h après son envoi (DEA-01)** ; la date limite est figée à la création et transmise au Voyageur dans la notification.
- **RG-D-10 — Cinq photographies figées (D17)** : trajet (villes, pays, fuseaux, départ, mode), prix (tout le détail du devis : poids facturable, coefficient de taille, supplément, plancher, transport, commission, prime, total), colis (famille + description + valeur déclarée), destinataire (E.164), lieux de remise et de retrait choisis. Aucune n'est recalculée depuis le trajet ensuite.
- **RG-D-11 — La charte et les conditions sont acceptées explicitement** (`true` obligatoire) ; la demande sans charte est refusée.
- **RG-D-12 — Le Voyageur est prévenu par l'événement `booking.requested`** (avec la date limite) ; `booking.payment_authorized` déclenche le reçu Expéditeur. Les deux sont écrits dans la même transaction que le deal : pas de deal sans notification possible.
- **RG-D-13 — Un seul système de paiement à l'écran** (carte, Apple Pay, Google Pay dans le même composant Stripe). Aucune promesse de moyen non branché.
- **RG-D-14 — Hors production, sans prestataire configuré, le paiement est simulé** et l'écran le dit (« Mode test »). En production, l'application refuse de démarrer sans prestataire.

### 3. Messages à l'écran (codes → phrases)
| Code | Expéditeur voit |
|---|---|
| QUOTE_DIVERGENCE | « Le prix a changé depuis ton devis. Le nouveau total est affiché — vérifie-le avant de payer. » |
| CAPACITY_EXCEEDED | « Il ne reste plus assez de place sur ce trajet pour ton colis. » |
| FAMILY_REFUSED | « Le voyageur n'accepte pas ce type de colis sur ce trajet. » |
| TRIP_NOT_BOOKABLE / OWN_TRIP | « Ce trajet n'accepte plus de demandes. » / « Tu ne peux pas réserver ton propre trajet. » |
| PAYMENT_NOT_AUTHORIZED / MISMATCH / ALREADY_USED | paiement pas encore autorisé / ne correspond plus (nouvelle autorisation) / déjà utilisé |

### 4. Recette
| # | Scénario | Attendu |
|---|---|---|
| D1 | Colis 2 kg M à 12 €/kg, « Payer » | Autorisation 29,57 € ; deal PENDING ; « Demande envoyée ! Le voyageur a 24 h pour accepter » ; tracker ouvert |
| D2 | Modifier le poids après l'arrivée en étape 4 puis payer | Nouveau total affiché ; ancienne autorisation abandonnée ; pas de débit |
| D3 | Deux Expéditeurs sur le dernier kilo | Le second : « plus assez de place », aucune empreinte conservée |
| D4 | Carte refusée (4000 0000 0000 0002) | Message Stripe, pas de deal |
| D5 | Sans clés Stripe (dev) | Bandeau « Mode test », « Payer » crée le deal |
| D6 | Compte Voyageur sur son propre trajet | « Tu ne peux pas réserver ton propre trajet » |

---

# B2-PR2 — Accepter, refuser, annuler, expirer : l'argent suit la décision

### 1. Le besoin
Une demande PENDING doit pouvoir se dénouer dans les quatre directions prévues par le workflow : le Voyageur accepte (et l'argent est réellement débité), il refuse (et l'Expéditeur récupère tout), l'Expéditeur annule (récupération selon le moment), ou personne ne répond en 24 h (le système rend tout). Et si l'empreinte de paiement meurt toute seule chez le prestataire, le deal ne doit plus être acceptable.

### 2. Règles de gestion (RG-V = vie du deal)
- **RG-V-01 — L'argent est débité à l'acceptation, pas avant, pas après (D39).** Le « oui » du Voyageur (charte cochée) déclenche la capture immédiate. Techniquement, une empreinte carte expire en ~7 jours : attendre la veille du départ casserait les deals acceptés tôt.
- **RG-V-02 — Pas de KYC, pas d'acceptation (D31).** Le profil Voyageur complété + le compte Stripe configuré sont exigés au moment d'accepter — plus à la publication du trajet. Message : « 29,57 € t'attendent — finalise ton profil pour accepter ». Un trajet se publie donc librement ; l'argent, lui, ne va qu'à un Voyageur identifié.
- **RG-V-03 — La charte du Voyageur est un engagement explicite** (vérification du colis, interdits, ponctualité) : acceptation refusée sans elle.
- **RG-V-04 — Le refus a 5 raisons optionnelles** (catégorie non transportée / trop lourd / lieux incompatibles / timing / autre) — analytiques, jamais bloquantes. Refus = libération TOTALE de l'empreinte + place rendue au trajet (CAP-02).
- **RG-V-05 — Annulation Expéditeur (ANN-01, barème D39)** : demande PENDING → récupération intégrale (rien n'a été débité) ; deal ACCEPTED → remboursement 100 % jusqu'à 48 h avant le départ, **50 %** en deçà (la retenue revient au Voyageur qui a réservé sa capacité — versée avec l'infrastructure de paiement B4). Après la prise en charge du colis : plus d'annulation, seule voie le litige.
- **RG-V-06 — L'expiration 24 h est automatique et intégrale** : un système (cron, toutes les 5 minutes) passe les demandes périmées en EXPIRED, rend l'argent et la place. Avant même son passage, une demande périmée refuse déjà l'acceptation (le serveur fait foi, pas l'horloge du cron).
- **RG-V-07 — Deux décisions simultanées : une seule gagne.** Accepter et refuser en même temps (deux appareils, un cron) ne peut pas produire deux vérités : la base n'accepte qu'une transition depuis l'état attendu, et le prestataire de paiement tranche l'argent (on ne capture pas un paiement libéré, on ne libère pas un paiement capturé).
- **RG-V-08 — Le prestataire de paiement a raison (D40).** S'il nous apprend qu'une empreinte est morte (expirée, annulée), la demande PENDING correspondante est annulée par le système : personne ne doit pouvoir accepter un deal sans argent derrière. L'Expéditeur n'est pas débité (l'empreinte n'existait plus).
- **RG-V-09 — Chaque dénouement laisse une trace complète** : montant rendu (`refundAmountCents`), qui a fermé et quand, raison éventuelle — et les événements (`booking.accepted/declined/expired/cancelled/refund_issued`) partent dans la même transaction que le changement d'état : pas de décision sans notification possible.

### 3. Messages à l'écran (codes → phrases)
| Code | L'utilisateur voit |
|---|---|
| TRANSITION_NOT_ALLOWED | « Ce deal a changé entre-temps — actualise la page. » (ou la raison exacte : expiré, déjà accepté…) |
| CARRIER_ONBOARDING_REQUIRED | « Finalise ton profil (ou ta configuration Stripe) pour accepter ce deal. » |
| PAYMENT_STATE_CONFLICT | « Le paiement de l'expéditeur n'est plus valable » / « Le remboursement n'a pas pu partir, réessaie. » |

### 4. Recette
| # | Scénario | Attendu |
|---|---|---|
| V1 | Voyageur (profil + Stripe OK) accepte, charte cochée | Débit réel 29,57 € ; deal ACCEPTED ; Expéditeur notifié « Thomas a accepté » |
| V2 | Voyageur sans KYC accepte | Refus « finalise ton profil » ; rien débité ; le deal reste PENDING |
| V3 | Voyageur refuse (« trop lourd ») | Deal DECLINED ; empreinte libérée (aucun débit ne paraît) ; 2 kg rendus au trajet ; Expéditeur notifié |
| V4 | Expéditeur annule une demande PENDING | CANCELLED ; récupération intégrale ; Voyageur notifié |
| V5 | Expéditeur annule un deal ACCEPTED, départ dans 4 jours | Remboursement 100 % |
| V6 | Expéditeur annule un deal ACCEPTED, départ dans 12 h | Remboursement 50 % (ex. 29,57 € → 14,79 €), retenue tracée pour le Voyageur |
| V7 | Personne ne répond pendant 24 h | EXPIRED automatiquement ; récupération intégrale ; place rendue |
| V8 | Accept et decline au même instant | Un seul gagne ; l'autre voit « ce deal a changé entre-temps » ; l'argent suit le gagnant |
| V9 | L'empreinte expire chez Stripe (7 j) sans décision | Le deal PENDING passe CANCELLED (système) ; l'acceptation devient impossible |

---

# B2-PR3 — Décider à l'écran : le Voyageur répond, l'Expéditrice peut se rétracter

### 1. Le besoin
Le serveur savait accepter, refuser et annuler (B2-PR2) — mais personne ne pouvait le lui demander depuis l'application. Le Voyageur voyait un écran de démonstration (les boutons faisaient semblant), et l'Expéditrice n'avait aucun bouton d'annulation. Cette PR branche les vrais écrans, avec une exigence : **tout ce qui est promis à l'écran est tenu par le serveur, et rien de plus**.

### 2. Règles de gestion (RG-F, front des transitions)
- **RG-F-01 — L'écran ne propose que ce que le serveur permet.** Les boutons Accepter/Refuser (Voyageur) et Annuler (Expéditrice) n'apparaissent que si l'action figure dans `allowedActions`, calculé par la machine d'état serveur. Une demande expirée dont le cron n'est pas encore passé n'affiche plus rien.
- **RG-F-02 — Avant de confirmer une annulation, l'Expéditrice voit le montant exact qui lui revient** — calculé et SERVI par le serveur (A31) : 100 % tant que la demande n'est pas acceptée ou jusqu'à 48 h du départ, retenue de 50 % en deçà, retenue expliquée (« elle dédommage le Voyageur »). Le front n'invente jamais un montant.
- **RG-F-03 — Le refus se motive par une raison fermée, optionnelle** (catégorie non transportée / trop lourd / lieux incompatibles / délais / autre) — les mêmes cinq valeurs que le serveur enregistre. Le champ de texte libre du prototype a disparu : un champ que le serveur ne reçoit pas est un mensonge (A32).
- **RG-F-04 — Le Voyageur ne voit que SON gain** (net + « versé à J+4 »). Le prix payé par l'Expéditrice, la commission, les frais : jamais (A13). L'ancien « détail des gains » du prototype violait cette frontière.
- **RG-F-05 — Après une décision, l'écran relit le serveur** (jamais de « ça a dû marcher ») : si deux décisions se croisent, le perdant voit « ce deal a changé entre-temps » et la page se met à jour d'elle-même.
- **RG-F-06 — Un Voyageur au profil incomplet est emmené finir son onboarding** (gate D31) au moment où il tente d'accepter — pas avant, pas en silence.

### 3. Recette
| # | Scénario | Attendu |
|---|---|---|
| F1 | Voyageur ouvre une demande PENDING seedée, coche la charte, accepte | Toast succès ; l'écran passe en vue « accepté » (relu du serveur) |
| F2 | Voyageur refuse avec « trop lourd » | Toast « demande refusée » ; retour à l'accueil ; la demande rouverte affiche « Tu as refusé cette demande » |
| F3 | Voyageur sans onboarding Stripe accepte (provider STRIPE) | Toast explicite + redirection vers l'onboarding ; le deal reste PENDING |
| F4 | Expéditrice ouvre Mes envois : demande PENDING | Bouton « Annuler » discret sur la ligne ; modale : remboursement intégral affiché |
| F5 | Expéditrice annule un deal ACCEPTED à moins de 48 h du départ | Modale : montant à 50 % + retenue expliquée AVANT confirmation ; après : toast avec le montant réellement remboursé |
| F6 | Deux onglets : accept ici, decline là-bas | Un seul gagne ; l'autre voit « ce deal a changé entre-temps » et la page actualisée |
| F7 | Ligne Mes envois d'un colis PICKED_UP | AUCUN bouton Annuler (la machine ne le permet plus) |

### 4. Addendum 01/09 — RG-D complétées après le premier paiement réel (A34)
- **RG-D-15 — Ce que le formulaire accepte, le serveur l'accepte.** L'email du destinataire est **optionnel** (« pour notifications si renseigné », spec É1) et la description exige au moins 5 caractères — les MÊMES seuils à l'écran et dans le contrat. Avant ce correctif, un envoi avec email vide (autorisé à l'écran) échouait APRÈS l'autorisation de la carte, avec un message générique : la carte de l'Expéditrice restait « empreinte posée » sans demande créée (rien n'était débité — l'empreinte expire seule, mais l'expérience était cassée).
- **RG-D-16 — Un trajet publié avant l'arrivée du compteur de kilos reste réservable.** Les trajets créés avant B2-PR1 n'avaient pas le compteur `reservedKg` en base : la réservation les refusait à tort (« plus assez de place » sur un trajet vide). Corrigé par une reprise de données (27 trajets), à rejouer sur chaque environnement.
- Recette : F8 — réserver avec l'email destinataire VIDE → `201`, demande visible dans Mes envois ; F9 — réserver le trajet Paris → New York (créé avant B2-PR1) → plus de faux « plus assez de place ».

---

# B2-PR4 — Prévenir par email : la trace écrite des moments d'argent

### 1. Le besoin
Jusqu'ici, tout se passait DANS l'application : un Voyageur qui ne l'ouvrait pas ne découvrait une demande (et son compte à rebours de 24 h) qu'en se connectant ; une Expéditrice débitée ou remboursée n'avait aucune preuve écrite hors plateforme. Les moments où l'argent bouge exigent un email : c'est la trace que l'utilisateur garde, transfère à sa banque, retrouve dans 6 mois.

### 2. Règles de gestion (RG-N = notifications email)
- **RG-N-01 — Chaque moment d'argent laisse un email.** Autorisation posée → reçu à l'Expéditeur ; remboursement émis → confirmation avec le montant exact et les délais bancaires (5–10 j ouvrés, ou simple disparition de l'empreinte si rien n'a été débité).
- **RG-N-02 — Le Voyageur est prévenu d'une nouvelle demande avec sa date limite** (24 h) et **ses gains s'il accepte** — jamais le prix payé par l'Expéditeur (frontière des rôles, A13).
- **RG-N-03 — L'Expéditeur est prévenu de chaque dénouement** : accepté (paiement confirmé, prochaine étape), refusé (raison si donnée, « tu n'es pas débité·e »), expiré (« le Voyageur n'a pas répondu »), annulé.
- **RG-N-04 — Le Voyageur n'est prévenu d'une annulation QUE s'il avait accepté** (ses kilos sont restitués) ; une demande retirée avant sa réponse ne le dérange pas par email (l'in-app suffit).
- **RG-N-05 — Jamais d'email de tracking** (anti-spam : le suivi est dans l'app) ; jamais le code de livraison dans un email (règle plateforme, vérifiée par test).
- **RG-N-06 — Un email par personne et par événement, au maximum.** En cas d'incident technique, la plateforme préfère PERDRE un email (l'information reste dans l'app) plutôt que d'en envoyer deux — un doublon de reçu ou de remboursement sème le doute.
- **RG-N-07 — L'email est un canal best-effort** : sa panne ne bloque jamais le deal, la notification in-app, ni le flux des autres utilisateurs. Les échecs sont tracés et rejouables à la main.
- **RG-N-08 — Un utilisateur supprimé (RGPD) n'est jamais écrit** : l'envoi est sauté silencieusement.

### 3. Recette
| # | Scénario | Attendu |
|---|---|---|
| N1 | Expéditrice réserve (carte autorisée) | Voyageur : email « Nouvelle demande » avec gains + date limite ; Expéditrice : reçu « Paiement autorisé » avec montant |
| N2 | Voyageur accepte | Expéditrice : « Ta demande est acceptée », montant confirmé |
| N3 | Voyageur refuse (« délais ») | Expéditrice : « non acceptée » + raison + « tu n'es pas débité·e » ; PAS d'email au Voyageur |
| N4 | 24 h sans réponse | Expéditrice : « Ta demande a expiré » puis « Remboursement émis » |
| N5 | Expéditrice annule une demande PENDING | Elle : « annulée » ; Voyageur : RIEN (il n'avait pas accepté) |
| N6 | Expéditrice annule un deal ACCEPTED | Elle : « annulée » + « Remboursement émis » (montant du barème) ; Voyageur : « Deal annulé, tes kilos sont restitués » |
| N7 | Le même événement est re-livré (incident technique) | AUCUN second email |
| N8 | SMTP en panne au moment d'un envoi | Le deal et l'in-app vivent normalement ; l'échec est tracé |

---

# B2-PR5 — Suivre son envoi : la page de suivi dit toujours la vérité

### 1. Le besoin
L'Expéditrice avait une page de suivi… de démonstration : quelle que soit sa demande réelle, l'écran racontait un scénario inventé — et pour une demande refusée, il affichait « Ton Voyageur a accepté ». La page `/bookings/[id]` doit refléter l'état RÉEL du deal, à chaque instant, pour chaque statut.

### 2. Règles de gestion (RG-T = tracker Expéditeur)
- **RG-T-01 — Une seule adresse, l'état pilote l'écran.** L'URL du suivi ne change jamais ; c'est le statut réel du deal qui choisit la vue (attente, accepté, pris en charge, en voyage, livré, terminé, refusé, expiré, annulé, litige).
- **RG-T-02 — La page ne ment JAMAIS.** Aucun statut ne retombe sur un écran « par défaut » d'un autre statut : un état sans écran riche a un écran sobre qui dit l'essentiel (quoi, quand, et ce qu'il advient de l'argent).
- **RG-T-03 — Chaque état terminal rappelle le sort de l'argent** : refusé/expiré → « tu n'es pas débité·e » ; annulé → renvoi vers l'email de confirmation du remboursement ; terminé → « le paiement du Voyageur est libéré ».
- **RG-T-04 — On n'affiche jamais une donnée qu'on n'a pas.** Pas de fausse note « ⭐ 0.0 » pour un Voyageur (les statistiques arrivent avec la réputation), pas de fausse carte « Visa •••• », pas d'heure d'arrivée estimée inventée : la ligne disparaît, elle ne se remplit pas de vraisemblable.
- **RG-T-05 — Le code de livraison apparaît dès la prise en charge** (« disponible ») ; son ré-affichage chiffré arrive avec le chantier transport — d'ici là, la page n'invente pas de code.
- **RG-T-06 — L'annulation se fait depuis Mes envois** (avec l'aperçu du remboursement servi par le serveur) — le tracker y ramène, il ne duplique pas l'action.

### 3. Recette
| # | Scénario | Attendu |
|---|---|---|
| T1 | Ouvrir le suivi d'une demande PENDING réelle | Écran « En attente du Voyageur » : paiement autorisé, date d'expiration, CTA Mes envois |
| T2 | Le Voyageur accepte, on recharge la page | Écran É3 réel : bannière acceptée, montant réellement payé, Voyageur réel (SANS ligne de notation) |
| T3 | Suivi d'une demande refusée / expirée | Écran sobre « non acceptée » / « expirée » + « tu n'es pas débité·e » — JAMAIS l'écran accepté |
| T4 | Deal seedé PICKED_UP sans / avec événements de voyage | É4b (code « disponible ») / É6 (timeline réelle des confirmations) |
| T5 | Deal seedé DELIVERED | É8 : compte à rebours J+4 sur la vraie date de versement |
| T6 | Deal seedé COMPLETED | Écran « Envoi terminé, paiement libéré » |
| T7 | Ouvrir le suivi d'un deal d'un AUTRE utilisateur | Écran d'erreur neutre (introuvable) — on ne révèle pas l'existence |
| T8 | Bloc paiement, partout | Total réel en euros ; AUCUNE ligne carte tant que la donnée n'existe pas |

---

# B3-PR1 — Le transport : prendre en charge, suivre, remettre contre un code

### 1. Le besoin
Une fois la demande acceptée et l'argent bloqué, il faut que le colis voyage AVEC des preuves : le Voyageur inspecte et photographie à la remise, l'Expéditrice reçoit un code qu'elle transmet au destinataire, et la livraison n'est validée que quand ce code est présenté au Voyageur. Tout cela existait à l'écran sur des mocks ; le serveur ne savait rien faire après « accepté ». Cette PR rend le serveur seul juge de chaque étape.

### 2. Règles de gestion (RG-P = prise en charge & transport)
- **RG-P-01 — Pas de prise en charge sans inspection complète.** Les 5 points (contenu conforme, poids, rien d'interdit, emballage, articles identifiés) doivent TOUS être cochés et au moins une photo jointe (5 max). Un formulaire incomplet est refusé par le serveur, pas seulement grisé à l'écran (CNF-04).
- **RG-P-02 — La checklist et les photos sont figées avec la date serveur.** Elles constituent l'attestation d'inspection du Voyageur (RGP-03) et le dossier de preuve d'un éventuel litige.
- **RG-P-03 — Le code naît à la prise en charge, jamais avant.** 6 chiffres générés par le serveur ; l'Expéditrice le voit dans son suivi dès que le colis est pris en charge, et seulement tant qu'il voyage.
- **RG-P-04 — Le Voyageur ne voit jamais le code.** Ni dans son écran, ni dans une notification, ni dans un email : seul le destinataire le lui donne, en main propre. Un email peut dire « ton code est prêt », jamais le contenir.
- **RG-P-05 — Le code se régénère au plus 5 fois, par l'Expéditrice seule, tant que le colis voyage.** L'ancien code meurt immédiatement ; un email de sécurité prévient (« un nouveau code a été généré ») ; le compteur d'essais du Voyageur repart à zéro.
- **RG-P-06 — Trois essais, puis quinze minutes.** Un code faux compte un essai ; au troisième, la saisie est bloquée 15 minutes, puis trois nouveaux essais. Le compteur vit sur le serveur : fermer l'application ne le remet pas à zéro.
- **RG-P-07 — Le bon code, et lui seul, vaut livraison.** La remise validée démarre la fenêtre de vérification de l'Expéditrice : le versement du Voyageur est programmé à J+4.
- **RG-P-08 — Refuser à la remise est un droit sans pénalité.** Tout doute (contenu différent, suspect, surpoids, emballage, autre) permet au Voyageur de refuser : le deal est annulé, l'Expéditrice est remboursée intégralement, les kilos redeviennent disponibles, aucune trace réputationnelle (CNF-07).
- **RG-P-09 — Les jalons de voyage sont facultatifs et ordonnés.** Aéroport → décollage → atterrissage, confirmés dans l'ordre, une seule fois chacun ; ils rassurent l'Expéditrice (notification dans l'application, jamais d'email) et ne conditionnent aucune étape.
- **RG-P-10 — Un jalon confirmé ne se dé-confirme pas.** Les 5 secondes de « Annuler » sont un délai AVANT l'envoi ; passé ce délai, le jalon est acquis.
- **RG-P-11 — Le code est stocké de façon à ne pouvoir être ni deviné ni lu en base.** Haché pour la vérification, chiffré pour le ré-affichage, avec une clé qui ne vit pas dans la base.
- **RG-P-12 — Les photos sont téléversées par l'application, pas par le serveur métier.** Le serveur enregistre des adresses d'images (1 à 5), rien d'autre.

### 3. Recette
| # | Scénario | Attendu |
|---|---|---|
| P1 | Prise en charge avec 4 points cochés / 1 photo | Refus (400) — rien n'est écrit |
| P2 | Prise en charge 5/5 + 1 photo + notes par le Voyageur | Deal « pris en charge », checklist et photos figées, code créé |
| P3 | L'Expéditrice tente la prise en charge | Refus (403) |
| P4 | Suivi Expéditrice après P2 | Code à 6 chiffres affiché, 5 régénérations restantes |
| P5 | Écran Voyageur après P2 / liste Mes envois | Aucun code (ni chiffré, ni compteur) / code absent en liste |
| P6 | Jalon Aéroport, puis Aéroport à nouveau, puis Atterrissage | OK · refus « déjà confirmé » · refus « hors séquence » |
| P7 | Régénération par le Voyageur / par l'Expéditrice | 403 / nouveau code, 4 restantes, l'ancien code ne livre plus |
| P8 | Livraison : ancien code, puis 2 faux | « code incorrect, 2 essais » → 1 → « bloqué 15 min » |
| P9 | Bon code pendant le blocage | Refus (le blocage prime) |
| P10 | Régénération pendant le blocage, puis bon code | Blocage levé · livré, versement programmé à J+4 |
| P11 | Suivi Expéditrice après livraison | Statut livré, code masqué, régénération impossible |
| P12 | Refus à la remise (raison « surpoids ») sur un deal accepté | Deal annulé, remboursement intégral, kilos restitués, raison visible côté Expéditrice |
| P13 | Emails reçus par l'Expéditrice (pris en charge, refus, nouveau code, livré) | Présents, sans jamais le code |
| P14 | Deal de démonstration « pris en charge » (seed) | Code `742891` visible côté Expéditrice, livrable côté Voyageur |

---

# B3-PR2 — Le transport à l'écran : le Voyageur et l'Expéditrice agissent sur le réel

### 1. Le besoin
Les écrans de prise en charge, de suivi du voyage et de remise du colis existaient mais « jouaient » : un code accepté était toujours `742891`, les essais se comptaient dans le navigateur, l'annulation d'un jalon n'annulait rien. Chaque bouton doit maintenant produire l'effet réel décrit en B3-PR1, et l'écran ne doit afficher que ce que le serveur dit.

### 2. Règles de gestion (compléments RG-P, côté écran)
- **RG-P-13 — Les photos sont envoyées avant de confirmer.** Si une photo ne part pas, la prise en charge n'est pas tentée et le Voyageur le sait immédiatement ; rien n'est à moitié fait.
- **RG-P-14 — Le refus ne demande que la raison.** Pas de texte libre promis puis perdu : ce que l'écran propose est ce que le serveur enregistre.
- **RG-P-15 — Les 5 secondes d'« Annuler » précèdent l'envoi.** Un jalon annulé pendant ce délai n'a jamais existé pour l'Expéditrice ; passé ce délai, il est envoyé et acquis.
- **RG-P-16 — L'écran de saisie affiche les essais et le blocage tels que le serveur les connaît**, y compris à la réouverture de la page (fermer l'application ne redonne pas d'essai).
- **RG-P-17 — Le code affiché à l'Expéditrice est toujours celui du serveur** : après une régénération, la page relit avant d'afficher ; un code n'est jamais fabriqué côté écran.

### 3. Recette
| # | Scénario | Attendu |
|---|---|---|
| F1 | Prise en charge 5/5 + 2 photos (Voyageur seed, deal accepté) | Photos envoyées puis « prise en charge confirmée » ; la page Deal montre le suivi du voyage |
| F2 | Même chose avec une photo qui échoue (connexion coupée) | Message « téléversement échoué », rien n'est envoyé, formulaire intact |
| F3 | Refus avec raison « contenu suspect » | Toast de refus, retour à l'accueil ; côté Expéditrice : annulé + raison |
| F4 | Jalon « Je suis à l'aéroport » puis « Annuler » dans les 5 s | Rien n'est envoyé ; côté Expéditrice, aucune notification |
| F5 | Jalon confirmé sans annuler | Envoyé après 5 s ; timeline Expéditrice mise à jour |
| F6 | Saisie : 3 mauvais codes | « Tentative 1/3 … » puis « Saisie bloquée 15 min » avec compte à rebours ; recharger la page conserve le blocage |
| F7 | Expéditrice : « Régénérer » pendant le blocage, puis Voyageur saisit le nouveau code | Nouveau code affiché (relu du serveur) ; saisie débloquée ; livraison validée, écran de succès |
| F8 | Deal de démonstration « pris en charge » | Code `742891` visible côté Expéditrice, livrable côté Voyageur |

---

# B3-PR3 — Le Voyageur retrouve ses demandes là où il les cherche

### 1. Le besoin
Un Voyageur qui vient de recevoir une demande doit la voir sans chercher : depuis son accueil, depuis « Mes trajets », depuis la notification, depuis la page de son trajet. Jusqu'ici, seul le lien de l'email y menait.

### 2. Règles de gestion (RG-P, suite — visibilité côté Voyageur)
- **RG-P-18 — Une demande appartient à son trajet.** Elle s'affiche sous le trajet concerné dans « Mes trajets » et sur la page du trajet ; il n'existe pas d'onglet « demandes » séparé.
- **RG-P-19 — « À traiter » ne montre que ce qui attend une action du Voyageur**, dans l'ordre de l'urgence : répondre (avec le temps restant avant expiration), prendre en charge, remettre le colis après l'atterrissage. Ce qui n'attend rien (en transit, livré, terminé) n'y figure pas.
- **RG-P-20 — Les compteurs disent la vérité du serveur.** Badge de la sidebar, pastille mobile, « +N demandes » : tous dérivés des demandes réelles, jamais d'un compteur estimé.
- **RG-P-21 — Une notification mène toujours quelque part** : au deal pour le Voyageur, au suivi pour l'Expéditrice ; l'ouvrir la marque lue.
- **RG-P-22 — Le Voyageur ne voit jamais le total payé par l'Expéditrice** : ses lignes affichent son gain net seulement (règle existante, reconduite).

### 3. Recette
| # | Scénario | Attendu |
|---|---|---|
| V1 | Voyageur avec une demande en attente, ouvrir l'accueil du dashboard | Bande « À traiter » : « Répondre à {prénom} · expire dans … », lien vers le deal |
| V2 | « Mes trajets » | Sous-titre « 1 action à traiter · N trajets à venir » ; bande en tête ; sous le trajet, la demande avec badge « En attente » et gain net ; « +1 demande » sur la ligne du trajet |
| V3 | Même chose sur mobile | Pastille « 1 » sur l'onglet Activité ; badge et « 1 colis » sous le titre du trajet ; ligne de deal pleine largeur, cliquable |
| V4 | Replier / déplier « N colis » | La liste se replie sans quitter la page ; l'historique est replié par défaut |
| V5 | Accepter la demande, revenir à « Mes trajets » | La bande passe à « Prise en charge », le badge de demandes disparaît, la sidebar se met à jour |
| V6 | Après la prise en charge, jalon « atterri » | La bande propose « Valider la livraison » |
| V7 | Page du trajet (`/dashboard/trips/[id]`) | Section « Demandes et colis » en tête avec les mêmes lignes |
| V8 | Notifications : cliquer « Nouvelle demande » | Ouvre le deal, la notification passe lue ; côté Expéditrice, « Demande acceptée » ouvre le suivi |
| V9 | Compte Expéditeur seul (pas Voyageur) | Aucun appel aux deals reçus, aucune pastille |

---

# B3-PR4 — La demande vue par le Voyageur dit vrai, sur tous les écrans

### 1. Le besoin
Le Voyageur décide d'accepter un colis sur trois choses : qui l'envoie, ce qu'il y a dedans, ce qu'il gagne. La page lui cachait les photos du colis (jamais envoyées), les boutons sur tablette, et employait un mot juridiquement faux.

### 2. Règles de gestion (RG-P, suite)
- **RG-P-23 — Les photos déclarées à la réservation sont visibles du Voyageur dès la demande.** Elles sont envoyées avant le paiement : si l'envoi échoue, la réservation n'est pas tentée et la carte n'est pas débitée.
- **RG-P-24 — Accepter et Refuser sont toujours accessibles**, quelle que soit la largeur d'écran, tant que la demande est ouverte.
- **RG-P-25 — Le mot « assurance » n'apparaît nulle part avant la signature avec un assureur** (GAR-02) : on dit « Garantie Yamba » et « Protection étendue ».
- **RG-P-26 — Le téléphone du destinataire est annoncé pour la prise en charge**, pas pour l'acceptation (RGP-02).
- **RG-P-27 — « Voir profil » mène au profil public de l'Expéditrice**, ou n'est pas proposé.

### 3. Recette
| # | Scénario | Attendu |
|---|---|---|
| D1 | Réserver avec 2 photos (contenu, emballé), carte test | Demande créée ; côté Voyageur, bloc « Photos du colis » avec les 2 images |
| D2 | Réserver avec une photo, connexion coupée pendant l'envoi | Message « téléversement échoué, carte non débitée » ; rien n'est créé |
| D3 | Ouvrir la demande à 900 px de large | Colonne droite : gains, couverture, Accepter/Refuser |
| D4 | Ouvrir la demande sur mobile | Une colonne, gains en tête, barre Accepter/Refuser en bas |
| D5 | Lire la carte couverture | « Garantie Yamba incluse » ou « Protection étendue 500 € incluse » — jamais « assurance » |
| D6 | Bloc livraison | « Téléphone du destinataire communiqué à la prise en charge » |
| D7 | « Voir profil » | Ouvre `/u/[slug]` de l'Expéditrice ; absent si elle n'a pas de profil public |

# Fix recette auth (#116, 03/09) — l'inscription explique, l'OTP pardonne

### 1. Le besoin
Une personne qui s'inscrit doit savoir QUOI corriger (« le mot de passe contient ton prénom », pas « ne respecte pas tous les critères »), dans SA langue. Une personne qui se trompe en tapant un code à 6 chiffres ne doit pas être bloquée 24 heures. Et l'email ne doit pas contredire l'écran (5 minutes contre 10).

### 2. Règles de gestion (RG-A, authentification)
- **RG-A-01 — Échecs de code OTP par paliers de 5.** Quatre erreurs annoncent le nombre d'essais restants. La 5e invalide le code et bloque la saisie 1 minute : il faut redemander un code. La 10e invalide, bloque 30 minutes et déclenche l'email « activité suspecte ». La 15e, et chacune après, bloque 24 heures. Le compteur vit 24 heures et un renvoi de code ne le remet pas à zéro.
- **RG-A-02 — Une règle de mot de passe = un code = une phrase.** Longueur ≥ 8, une minuscule, une majuscule, un chiffre, un caractère spécial, pas une date, pas de suite ni de répétition, pas le prénom / nom / e-mail (accents ignorés, fragments ≥ 3 caractères). Le message nomme LA règle violée, dans la langue de l'interface, sur le champ concerné. Même principe pour « un compte existe déjà avec cet e-mail ».
- **RG-A-03 — La fenêtre d'inscription couvre toujours le code en cours.** L'inscription en attente vit 30 minutes et chaque renvoi de code la prolonge de 30 minutes.
- **RG-A-04 — L'email et l'écran annoncent la même durée de validité** (10 minutes aujourd'hui, valeur unique côté serveur).
- **RG-A-05 — Le sujet d'un email est dans la langue de son corps** (français aujourd'hui ; langue de l'utilisateur avec D44).

### 3. Recette
| # | Scénario | Attendu |
|---|---|---|
| A1 | Inscription avec le prénom dans le mot de passe | Sous le champ : « Le mot de passe ne doit pas contenir le prénom, le nom ni l'adresse e-mail. » |
| A2 | Inscription avec `Ab1!` | « Le mot de passe doit contenir au moins 8 caractères. » |
| A3 | Inscription avec un e-mail déjà utilisé | Sous le champ e-mail : « Un compte existe déjà avec cet e-mail… » — en français sur l'interface FR |
| A4 | OTP : 4 mauvais codes | « Code incorrect. » + « 4 / 3 / 2 / 1 essai(s) restant(s) avant invalidation du code », jamais de texte anglais |
| A5 | OTP : 5e mauvais code | Message « ce code n'est plus valable », compte à rebours 1 min ; le bon code saisi après le délai est refusé (il faut « Renvoyer le code ») |
| A6 | Renvoyer le code à la 12e minute, saisir le bon code à la 17e | Inscription validée (fenêtre prolongée) |
| A7 | Ouvrir l'email « Ton code d'activation Yamba » | « Ce code expire dans 10 minutes », écran « Code valable 10:00 » au départ |
| A8 | Login et inscription, 5 chargements | Jamais de texte alternatif à la place du visuel ; œil centré dans le champ mot de passe |

# feat/email-locale — chaque email dans la langue de celui qui le lit, et avec les vrais prénoms

### 1. Le besoin
Une personne qui utilise Yamba en anglais reçoit des emails en anglais, sujet compris, même quand c'est un utilisateur francophone qui a déclenché l'envoi. Et un email parle de « Thomas », pas du « Voyageur », parce que c'est ainsi que l'application le nomme partout.

### 2. Règles de gestion (RG-A, suite)
- **RG-A-06 — La langue d'un email est celle de son destinataire.** Avec un compte : la langue préférée du compte. Sans compte (code d'inscription, mot de passe oublié, alerte de sécurité) : la langue de l'écran d'où vient la demande. Le sujet et le corps sont toujours dans la même langue.
- **RG-A-07 — La langue préférée suit la bascule de langue.** Un utilisateur connecté qui passe l'interface en anglais recevra ses prochains emails en anglais, sans passer par un écran de profil. À l'inscription, la langue de l'écran devient la langue du compte.
- **RG-A-08 — Les personnes sont nommées par leur prénom dans les emails.** Le mot de rôle (« ton Voyageur », « un Expéditeur ») n'apparaît que si le prénom est inconnu (compte supprimé).
- Rappel D44 : ajouter une langue à Yamba = l'ajouter à la liste unique et fournir son dictionnaire d'emails ; la plateforme n'est pas conçue pour deux langues mais pour N.

### 3. Recette
| # | Scénario | Attendu |
|---|---|---|
| L1 | Interface en EN, s'inscrire | Email « Your Yamba activation code », corps en anglais, « expires in 10 minutes » |
| L2 | Compte créé depuis l'interface EN, puis connexion | `GET /auth/me` renvoie `preferredLocale: "en"` ; email de bienvenue en anglais |
| L3 | Connecté, basculer FR → EN dans le header, puis se faire accepter une demande | Email « Your request … was accepted » en anglais |
| L4 | Voyageur EN accepte la demande d'une Expéditrice FR | Elle reçoit « Ta demande … est acceptée » en français ; lui, ses notifications en anglais |
| L5 | Email d'acceptation reçu par l'Expéditrice | « Bonne nouvelle : Thomas a accepté ta demande … » — jamais « le Voyageur » |
| L6 | Compte du Voyageur supprimé avant l'envoi | « ton Voyageur a accepté » — jamais « null » |
| L7 | `PATCH /auth/me/locale` avec `de` | 400, code `LOCALE_UNSUPPORTED`, langue inchangée |
| L8 | Interface FR, mot de passe oublié | Sujet « Ton code de réinitialisation Yamba », sans emoji, expéditeur « Yamba <adresse SMTP> » |

# feat/booking-auth-modal — réserver sans perdre le trajet, revenir là où on était

### 1. Le besoin
Au moment où un visiteur clique « Réserver », il est décidé : lui demander de se connecter ne doit pas lui faire perdre le trajet, le prix et l'élan. Et quiconque clique « Connexion » dans le header doit revenir sur la page qu'il lisait.

### 2. Règles de gestion
- **RG-C-12** (précisée ci-dessus) : la porte de réservation est une fenêtre au-dessus du trajet ; retour dans le formulaire de réservation après connexion.
- **RG-C-17 — « Connexion » et « Créer un compte » ramènent sur la page en cours.** Exceptions : depuis une page d'authentification (pas de boucle) et depuis l'accueil (retour par défaut). Seuls des chemins internes sont acceptés (anti open redirect, #114).
- **RG-C-18 — La fenêtre se referme sans conséquence** (« Plus tard », touche Échap, fond) : le visiteur reste sur le trajet, rien n'est réservé, rien n'est mémorisé.

### 3. Recette
| # | Scénario | Attendu |
|---|---|---|
| G1 | Non connecté, page trajet desktop, « Réserver » | Fenêtre centrée « Connecte-toi pour réserver », le trajet reste visible derrière, focus sur « Se connecter » |
| G2 | Idem sur mobile | Feuille du bas avec poignée, mêmes boutons, « Plus tard » referme |
| G3 | « Se connecter » puis connexion | Atterrissage direct dans le formulaire de réservation du trajet |
| G4 | « Créer un compte » → OTP → connexion | Même atterrissage (retour conservé, #114) |
| G5 | Échap ou tap sur le fond | Fenêtre fermée, page inchangée |
| G6 | URL `/trips/:id/book` tapée à la main, non connecté | Porte pleine page (inchangée) |
| G7 | Non connecté sur `/search?…`, « Connexion » dans le header | Retour sur la même recherche après connexion |
| G8 | Sur `/login`, lien « Inscrivez-vous » ; sur `/`, « Connexion » | Aucun `redirect` ajouté ; retour à l'accueil après connexion |

# feat/trip-favorites — mettre un trajet de côté

### 1. Le besoin
Un Expéditeur compare plusieurs trajets avant de réserver. Il doit pouvoir en mettre de côté d'un geste, depuis la recherche ou la fiche, et les retrouver dans son espace — sans que le Voyageur en soit informé.

### 2. Règles de gestion (RG-FAV)
- **RG-FAV-01 — Un favori est privé.** Le Voyageur n'est pas notifié, aucun compteur public n'existe.
- **RG-FAV-02 — Seul un trajet publié peut être ajouté.** Un trajet en brouillon, en pause, terminé, annulé ou archivé ne peut pas être mis en favori (le retrait, lui, est toujours possible).
- **RG-FAV-03 — On ne met pas son propre trajet en favori.** Le cœur n'apparaît pas sur sa propre fiche ; le serveur refuse dans tous les cas.
- **RG-FAV-04 — Un favori survit à la fin du trajet.** « Mes favoris » continue de le montrer, avec ses informations, tant que l'utilisateur ne le retire pas.
- **RG-FAV-05 — Il faut un compte.** Un visiteur qui touche le cœur est invité à se connecter et revient sur la page où il était.
- **RG-FAV-06 — Le geste est immédiat et réversible.** Le cœur change à l'instant du clic ; si le serveur refuse, il revient à son état et la raison est affichée.

### 3. Recette
| # | Scénario | Attendu |
|---|---|---|
| H1 | Connecté, recherche, cœur d'une carte | Cœur plein immédiatement, la carte ne s'ouvre pas ; rechargement : toujours plein |
| H2 | Même trajet, sa fiche | Pilule « Retirer des favoris » ; clic → cœur vide, disparaît de « Mes favoris » |
| H3 | « Mes favoris » (sidebar, onglet Activité mobile, menu utilisateur) | Liste du plus récent au plus ancien, même carte que la recherche, cœur plein |
| H4 | Aucun favori | État vide avec « Chercher un trajet » |
| H5 | Visiteur, cœur sur une carte | Toast « Connecte-toi… », page de connexion, retour sur la recherche après connexion |
| H6 | Sa propre fiche de trajet | Aucun cœur |
| H7 | `POST /trips/:id/favorite` sur un trajet en pause | 409 `TRIP_NOT_FAVORITABLE`, cœur revenu à vide, toast « n'est plus disponible » |
| H8 | Trajet en favori qui passe COMPLETED | Toujours listé dans « Mes favoris » ; retrait possible |
| H9 | Voyageur du trajet | Aucune notification, aucun email, aucun compteur visible |

# feat/auth-pages-ux — Yamba te tutoie, ne ment pas sur ses chiffres, et te demande ton identité au bon moment

### 1. Le besoin
Une seule voix (tutoiement, D45) sur tout le parcours d'entrée ; un panneau d'accueil qui dit ce que le produit garantit vraiment ; et « Partager un trajet » qui, comme « Réserver », demande l'identité sans faire perdre la page.

### 2. Règles de gestion
- **RG-C-19 — Toute action réservée aux membres ouvre la même porte d'identité, avec les mots de l'action.** « Connecte-toi pour réserver », « Connecte-toi pour partager un trajet » : même fenêtre, même retour à l'intention de départ, jamais une redirection sèche.
- Rappel D45 : tutoiement sur l'interface, les emails et les erreurs ; aucun chiffre ni témoignage inventé ; les textes juridiques restent au vouvoiement.

### 3. Recette
| # | Scénario | Attendu |
|---|---|---|
| I1 | Visiteur, « Partager un trajet » (desktop, mobile, icône +) | Fenêtre « Connecte-toi pour partager un trajet », page inchangée derrière |
| I2 | « Se connecter » puis connexion | Atterrissage sur le formulaire de création de trajet |
| I3 | « Plus tard » / Échap | Fenêtre fermée, page inchangée |
| I4 | Connecté, « Partager un trajet » | Formulaire de création directement |
| I5 | Pages login / inscription / OTP / mot de passe | Aucun « vous », « votre », « veuillez » ; boutons et erreurs au tutoiement |
| I6 | Panneau gauche (desktop) | Trois promesses (compte vérifié, débité à l'acceptation, Garantie Yamba) ; plus de « 12k+ », « 4.8 », ni de témoignage |
| I7 | iPhone, focus sur un champ de connexion | Pas de zoom automatique |
| I8 | Réserver, visiteur | Fenêtre inchangée par rapport à #118 (mêmes boutons, retour wizard) |
| I9 | Visiteur, cœur sur une carte de recherche ou sur la fiche | Fenêtre « Connecte-toi pour enregistrer un favori », la carte ne s'ouvre pas ; retour sur la même page après connexion |

# feat/auth-google — entrer avec son compte Google, sans renoncer au consentement

### 1. Le besoin
Se connecter ou s'inscrire en un clic avec Google, sans mot de passe ni code par email, tout en gardant les règles de Yamba : une identité vérifiée, un consentement enregistré, un seul compte par personne.

### 2. Règles de gestion (RG-A, suite)
- **RG-A-09 — Google atteste l'identité, Yamba vérifie l'attestation.** Le serveur refuse tout jeton qu'il ne peut pas vérifier et toute adresse Google non vérifiée.
- **RG-A-10 — Un compte existant avec la même adresse vérifiée est relié, jamais dupliqué.** La personne se connecte à son compte habituel ; elle pourra ensuite entrer par Google ou par mot de passe.
- **RG-A-11 — Aucun compte n'est créé sans accord explicite** aux CGU et à la politique de confidentialité ; l'accord est journalisé comme pour l'inscription classique.
- **RG-A-12 — Tant que Google n'est pas configuré, le bouton est visible mais inactif** (« bientôt disponible ») ; rien ne casse.

### 3. Recette (après configuration de l'ID client Google)
| # | Scénario | Attendu |
|---|---|---|
| J1 | Sans client ID | Bouton « Connexion Google bientôt disponible », inactif |
| J2 | Nouveau, « Continuer avec Google » | Fenêtre Google, puis « Finalise ton compte » avec l'adresse confirmée ; sans cocher → « Tu dois accepter… » ; coché → compte créé, connecté, email de bienvenue, retour sur la page visée |
| J3 | Re-connexion Google | Connexion directe, « Content de te revoir, … » |
| J4 | Compte créé par e-mail, puis Google avec la même adresse | Connexion au compte existant, toast « relié à Google » ; les deux chemins fonctionnent ensuite |
| J5 | Adresse Google non vérifiée | Message « adresse non vérifiée », rien créé |
| J6 | Interface en anglais, création par Google | `preferredLocale: "en"`, email de bienvenue en anglais |
| J7 | « Mot de passe oublié » sur un compte Google seul | Code envoyé, mot de passe créé, les deux chemins fonctionnent |
| J8 | Annuler l'écran de consentement | Rien créé, page inchangée |

# fix/session-remember-default — une session qui se termine, sauf si tu le demandes

### Règles de gestion
- **RG-A-13 — Sans action de ta part, la session se ferme après 60 minutes sans activité** (et au plus tard 7 jours après la connexion).
- **RG-A-14 — « Rester connecté sur cet appareil » est un choix explicite**, décoché par défaut : coché, la session tient 7 jours sans activité (30 jours au plus). La case explique ces durées.

### Recette
| # | Scénario | Attendu |
|---|---|---|
| K1 | Connexion sans cocher, 61 minutes sans rien faire, action | Déconnecté, retour à la connexion |
| K2 | Connexion sans cocher, fermer le navigateur, rouvrir | Déconnecté |
| K3 | Connexion en cochant, revenir le lendemain | Toujours connecté |
| K4 | Formulaire de connexion | Case décochée par défaut, aide « Coché : 7 jours sans activité. Sinon : déconnexion après 60 minutes sans activité. » |

# feat/auth-gate-inline-login — se connecter sans quitter la page

### Règle de gestion
- **RG-C-20 — La fenêtre d'identité permet de se connecter sur place** (e-mail et mot de passe, Google) et reprend le geste engagé : le favori est enregistré, la réservation s'ouvre, la création de trajet s'ouvre. Créer un compte reste une page, avec retour.

### Recette
| # | Scénario | Attendu |
|---|---|---|
| M1 | Visiteur, cœur d'une carte, connexion par e-mail dans la fenêtre | Fenêtre fermée, cœur plein, toujours sur la recherche |
| M2 | Idem par Google | Même résultat, toast de bienvenue |
| M3 | Visiteur, « Réserver », connexion dans la fenêtre | Arrivée dans le formulaire de réservation |
| M4 | Visiteur, « Partager un trajet », connexion dans la fenêtre | Arrivée sur la création de trajet |
| M5 | Mauvais mot de passe dans la fenêtre | Erreur sous le champ, fenêtre ouverte |
| M6 | « Inscris-toi » dans la fenêtre | Page d'inscription, retour sur la page d'origine après OTP et connexion |

# feat/follow-auth-gate — suivre un Voyageur sans quitter son profil

### Le besoin
Sur le profil public d'un Voyageur (`/u/:slug`), le bouton « Suivre » envoyait le visiteur non connecté vers la page de connexion, puis le ramenait sur le profil : rupture de contexte, alors que réserver et mettre en favori passent déjà par la fenêtre d'identité. Recette 03/09 : même comportement demandé sur « Suivre ».

### Règle de gestion
- **RG-C-21 — « Suivre » ouvre la fenêtre d'identité pour un visiteur** (« Connecte-toi pour suivre {prénom} », formulaire de connexion sur place, Google inclus). Après connexion, le suivi est appliqué immédiatement avec l'alerte « prochain trajet » activée, et le visiteur reste sur le profil. Le serveur reste seul juge : pas de session → 401, se suivre soi-même → refusé.

### Recette
| # | Scénario | Attendu |
|---|---|---|
| S1 | Visiteur, `/u/seed-ines`, clic « Suivre » | Fenêtre « Connecte-toi pour suivre Inès » par-dessus le profil, aucune navigation |
| S2 | Connexion par e-mail dans la fenêtre | Fenêtre fermée, bouton « Suivi », toggle « M'alerter de son prochain trajet » coché, compteur d'abonnés + 1, toujours sur le profil |
| S3 | « Plus tard » ou Échap | Fenêtre fermée, bouton « Suivre » inchangé, profil intact |
| S4 | « Inscris-toi » dans la fenêtre, inscription, OTP, connexion | Retour sur `/u/seed-ines` |
| S5 | Connexion dans la fenêtre avec le compte du profil lui-même | Le bouton « Suivre » laisse place à « Modifier mon profil », aucun suivi créé |

# B4-PR1 — l'argent sortant : confirmer, verser, signaler

### Le besoin
Après la remise contre code, l'argent de l'Expéditeur était capturé mais rien ne le libérait : ni confirmation, ni versement au Voyageur, ni recours. Ce lot ferme la boucle : l'Expéditeur confirme ou laisse courir 4 jours, le Voyageur est versé, un signalement gèle tout. Décisions utilisateur du 03/09 après challenge métier/UX : litige possible pour un colis jamais livré, transfert rattaché à la charge, copie honnête sur les délais bancaires, rappel la veille de l'échéance, aucun bouton « Noter » avant la notation (B5).

### Règles de gestion — versement (PAY)
- **RG-PAY-01 — Aucun versement avant la fin de transaction** (INV-2). Le Voyageur n'est payé qu'une fois le deal COMPLETED : confirmation anticipée de l'Expéditeur, ou fin de la période de vérification (J+4 après la remise).
- **RG-PAY-02 — Le montant versé est le net du Voyageur figé à la réservation** (snapshot), dans sa devise. Jamais recalculé, jamais le total payé par l'Expéditeur.
- **RG-PAY-03 — La fin de transaction précède le versement.** Le deal passe COMPLETED d'abord, le transfert part ensuite ; un transfert refusé ne défait jamais la complétion : il est « en attente » et rejoué automatiquement (toutes les 5 minutes, 10 essais).
- **RG-PAY-04 — Un versement ne part jamais deux fois.** Rejeu ou double clic : même clé chez le fournisseur, même transfert.
- **RG-PAY-05 — Le transfert est rattaché à la charge de l'Expéditeur.** Il attend que ces fonds soient disponibles au lieu d'échouer sur la trésorerie de la plateforme.
- **RG-PAY-06 — Sans compte de paiement prêt (compte Connect absent ou virements non activés), le versement reste en attente** avec un motif lisible ; le Voyageur devra finaliser son compte (état visible côté front en B4-PR3).
- **RG-PAY-07 — Les deux parties lisent l'état du versement** (en attente, envoyé le …, en échec, gelé) ; l'identifiant du transfert n'est servi à personne.
- **RG-PAY-08 — « Versement envoyé » n'est pas « argent reçu ».** Toute copie dit : parti vers ton compte, sur ton compte bancaire sous 2 à 7 jours.
- **RG-PAY-09 — La confirmation anticipée est définitive** (INV-3) : elle libère le versement immédiatement et retire le droit de signaler.
- **RG-PAY-10 — La veille de l'échéance, l'Expéditeur reçoit un rappel** (in-app + email) : dernier jour pour vérifier ou signaler. Une seule fois par deal.
- **RG-PAY-11 — La retenue d'annulation tardive revient au Voyageur au prorata de sa part nette** (décision 03/09, D50) — versée par le même mécanisme, PR dédiée.

### Règles de gestion — litige (LIT)
- **RG-LIT-01 — Qui, quand.** Seul l'Expéditeur signale : après la remise, jusqu'à J+4 (INV-4) ; ou pendant le transport, pour un colis jamais livré, dès que le départ du trajet est dépassé de 48 h.
- **RG-LIT-02 — En transit, seul le motif « non livré » est recevable** ; le contenu ne se constate qu'après la remise.
- **RG-LIT-03 — Un dossier complet ou rien** : motif parmi six, description d'au moins 50 caractères, engagement sur l'honneur coché ; photos (5 max) et solution souhaitée facultatives.
- **RG-LIT-04 — Le signalement gèle le versement** (INV-5) quand un versement était programmé ; il n'est ni modifiable ni retirable ; le deal devient DISPUTED, état terminal jusqu'à la médiation (chantier C, lancé juste après B4).
- **RG-LIT-05 — Un ticket unique `YAM-XXXX`** est remis à l'Expéditeur et rappelé dans chaque échange.
- **RG-LIT-06 — Le Voyageur est informé calmement** : un signalement est ouvert, son motif (catégorie), le paiement est en attente, on recueillera sa version. Jamais la description ni les photos avant la médiation.
- **RG-LIT-07 — Chaque moment laisse un email** (RG-N-01) : fin de transaction → Expéditeur ; versement → Voyageur ; signalement → les deux ; rappel J+3 → Expéditeur. Aucun bouton « Noter » tant que la notation n'existe pas.

### Recette (API, en attendant les écrans B4-PR2/PR3)
| # | Scénario | Attendu |
|---|---|---|
| PAY1 | Expéditrice, deal DELIVERED, `POST /deals/:id/confirm` | 200, `status COMPLETED`, `payoutStatus SENT` (Fake) ou `FAILED` (Stripe sans compte prêt) ; emails « Transaction terminée » (Expéditrice) et « paiement parti » (Voyageur, si SENT) ; in-app des deux côtés |
| PAY2 | Même appel une 2e fois | 409 TRANSITION_NOT_ALLOWED |
| PAY3 | Le Voyageur appelle `/confirm` | 403 |
| PAY4 | Deal DELIVERED avec `payoutDueAt` dépassé, cron (≤ 5 min) | COMPLETED par SYSTEM, versement tenté, email « libéré automatiquement » |
| PAY5 | Deal DELIVERED à moins de 24 h de l'échéance, cron | UN rappel in-app + email « Dernier jour », jamais un second |
| PAY6 | Voyageur sans compte Stripe prêt (Stripe réel) | `payoutStatus FAILED`, motif `CARRIER_ACCOUNT_NOT_READY`, rejoué au cron suivant ; après onboarding complet → SENT |
| LIT1 | Expéditrice, deal DELIVERED avant J+4, `POST /deals/:id/dispute` complet | 200, ticket `YAM-XXXX`, deal DISPUTED, `payoutStatus FROZEN` ; email accusé (Expéditrice) + information (Voyageur, catégorie) ; in-app des deux côtés |
| LIT2 | Description < 50 caractères ou `pledgeAccepted` absent | 400, erreurs par champ |
| LIT3 | Après J+4 | 409 « verification period has ended » |
| LIT4 | Deal PICKED_UP, départ < 48 h | 409 « 48 hours after the trip departure » |
| LIT5 | Deal PICKED_UP, départ ≥ 48 h, catégorie ≠ NOT_DELIVERED | 400 |
| LIT6 | Deal PICKED_UP, départ ≥ 48 h, `NOT_DELIVERED` | 200, DISPUTED, pas de gel (rien n'était programmé) |
| LIT7 | `GET /deals/:id` en DISPUTED | Expéditrice : `dispute` complet ; Voyageur : `disputeCategory` seul, ni description ni photos |
| LIT8 | Cron J+4 sur un deal DISPUTED | Rien : jamais de versement automatique (INV-5) |

# B4-PR2 — l'Expéditeur confirme, laisse courir, ou signale : les écrans

### Le besoin
Le serveur sait clore une transaction, verser et geler (B4-PR1) ; l'Expéditeur, lui, avait encore des boutons factices, une carte « Noter » vers une page vide et un lien « Signaler » toujours actif. Décisions utilisateur du 03/09 (1A à 7A) : bouton de confirmation secondaire, vraie vue de fin, dossier de litige lisible, « Signaler » en transit désactivé avec la date, motif « non livré » verrouillé, photos envoyées à la sélection, accès direct interdit.

### Règles de gestion (E = Expéditeur)
- **RG-E-01 — La confirmation anticipée ne se présente jamais comme LE geste attendu** : bouton secondaire, confirmation en ligne qui dit « définitif », conseil d'ouvrir le colis avant. Le geste par défaut est de ne rien faire.
- **RG-E-02 — Chaque bouton reflète `allowedActions`** : « Confirmer » n'existe que si le serveur permet `confirmEarly`, « Signaler » que s'il permet `dispute`. Le front ne calcule aucune fenêtre.
- **RG-E-03 — En transit, « Signaler un colis non livré » est visible mais fermé avant la date servie par l'API** (départ + 48 h), avec la date affichée. Ouvert : motif verrouillé sur « non livré », le reste du formulaire inchangé.
- **RG-E-04 — Les photos de preuve partent dès la sélection** vers le stockage des preuves de litige ; le signalement ne peut pas être envoyé tant qu'une photo est en cours ou en échec.
- **RG-E-05 — L'écran de fin dit le sort de l'argent** (« le paiement de {prénom} est libéré », confirmé par toi ou automatiquement à J+4) et ferme la porte (« transaction close, plus de signalement possible »). L'Expéditeur ne voit jamais un échec de versement du Voyageur.
- **RG-E-06 — L'écran de litige montre le dossier déposé** (ticket, motif, description, solution souhaitée, photos, date), les 4 étapes et le contact support avec le numéro à rappeler.
- **RG-E-07 — Sans droit de signaler, la page de signalement renvoie au suivi** avec un message, jamais une page « impossible ».
- **RG-E-08 — Aucun bouton « Noter » tant que la notation n'existe pas** (B5) ; une note calme annonce qu'il viendra.

### Recette
| # | Scénario | Attendu |
|---|---|---|
| E1 | Deal DELIVERED (seed `bzv-delivered`), écran livré | Compte à rebours J+4, carte « Tout s'est bien passé ? » avec bouton contour et conseil, carte « Signaler un problème », AUCUNE carte « Noter » |
| E2 | Clic « Confirmer la livraison » | Confirmation en ligne « définitif », Annuler referme |
| E3 | « Oui, tout est OK » | Toast sans emoji, écran « Envoi terminé » : bannière « Tu as confirmé le … », « le paiement de {prénom} est libéré », carte paiement « Libéré », note « bientôt noter » sans bouton |
| E4 | Deal COMPLETED par le cron (seed `bzv-completed`) | Même écran, bannière « Période de vérification terminée le … » |
| E5 | Deal PICKED_UP, départ < 48 h | Lien « Signaler un colis non livré » grisé avec « à partir du {date} » ; `/report` en direct → retour au suivi + toast |
| E6 | Deal PICKED_UP, départ ≥ 48 h | Lien actif ; formulaire avec bandeau « colis encore en transit », motif « non livré » seul et coché, barre latérale « colis en transit » |
| E7 | Deal DELIVERED, formulaire complet, ajout de 2 photos | Vignettes « envoi… » puis nettes ; bouton Envoyer inactif pendant l'envoi ; photo trop lourde → vignette rouge « retire-la » et Envoyer inactif |
| E8 | Envoi confirmé | Écran succès avec le ticket `YAM-XXXX` du serveur ; retour au suivi → écran « Signalement en cours » |
| E9 | Écran DISPUTED (seed `bzv-disputed`) | Bannière ticket + date, dossier complet, 4 étapes, paiement « Gelé », support `mailto:` avec le ticket |
| E10 | Deal DELIVERED après J+4 (cron pas encore passé) | Ni « Confirmer » ni « Signaler » (allowedActions vides), compte à rebours à zéro |
| E11 | Deux onglets : confirmer dans l'un, signaler dans l'autre | Le second reçoit « ce deal a changé » et revient au suivi à jour |
| E12 | Mobile (≤ 640 px) sur E1, E3, E6, E9 | Mêmes contenus en une colonne, boutons pleine largeur |

# B4-PR3 — le Voyageur voit son argent : versement, blocage, litige, photo de remise

### Le besoin
Après la remise, le Voyageur tombait sur une ligne (« Deal terminé — paiement libéré ») et des promesses inexactes (« virés sur ton compte Stripe le {date} »). Un versement bloqué par un compte Stripe incomplet restait invisible. Décisions utilisateur du 03/09 (1A, 2A, 3A, 4B, 5A).

### Règles de gestion (VOY = Voyageur)
- **RG-VOY-01 — L'état du versement est au centre de l'écran** après la remise : programmé après la vérification (avec la date servie), en cours, parti le … (2 à 7 jours pour arriver), en attente avec cause, gelé.
- **RG-VOY-02 — Une cause grossière, jamais un message technique.** Compte de paiement non prêt → « finalise ton compte Stripe » avec le bouton ; toute autre erreur → « en cours de traitement, rien à faire ». Le message du fournisseur ne sort jamais du serveur.
- **RG-VOY-03 — Un versement bloqué par le compte se voit partout** : sur le deal et en bandeau en tête de « Mes trajets » (somme des montants bloqués), tant qu'il reste un deal concerné. Une erreur fournisseur ne déclenche aucun bandeau.
- **RG-VOY-04 — « Versement envoyé » n'est jamais « argent reçu »** (RG-PAY-08) : partout, « parti vers ton compte, sur ton compte bancaire sous 2 à 7 jours ».
- **RG-VOY-05 — Photo de remise optionnelle, jamais obligatoire** : 2 au plus, envoyées avant la saisie du code, visibles par l'Expéditeur et par la médiation. Sans photo, rien ne change.
- **RG-VOY-06 — Le litige est annoncé calmement** : ticket, motif (catégorie seule), « ce n'est pas une décision », les 3 étapes, et un moyen de donner sa version (email support, ticket en objet).
- **RG-VOY-07 — Aucun bouton « Noter » avant la notation** (B5) ; une note calme l'annonce.

### Recette
| # | Scénario | Attendu |
|---|---|---|
| V10 | Voyageur, deal DELIVERED (seed `bzv-delivered`) | Bannière « colis remis à … », carte « {net} après la vérification » avec la date, note « {prénom} peut confirmer plus tôt ou signaler », parcours à l'étape versement |
| V11 | Deal COMPLETED avec versement SENT (seed `bzv-completed`) | Carte verte « {net} partis vers ton compte », « envoyés le … 2 à 7 jours », bannière « terminé », note « bientôt noter » sans bouton |
| V12 | Deal COMPLETED, versement FAILED cause compte (Stripe réel, compte incomplet) | Carte ambre « en attente : finalise ton compte Stripe » + bouton vers l'onboarding ; bandeau en tête de « Mes trajets » avec la somme ; ligne « en attente : finalise ton compte Stripe » |
| V13 | Après onboarding complet, cron (≤ 5 min) | Carte passe à « partis vers ton compte », bandeau disparaît, ligne « partis le … » |
| V14 | Deal COMPLETED, versement FAILED cause fournisseur | Carte « en cours de traitement, rien à faire », AUCUN bandeau |
| V15 | Deal DISPUTED (seed `bzv-disputed`) | Ticket, motif « contenu manquant », « ce n'est pas une décision », 3 étapes, bouton « Donner ma version » ouvrant un email avec le ticket en objet, versement « en attente » |
| V16 | Livraison : ajout d'une photo puis du code | Vignette « envoi… » puis nette ; bouton « Valider » inactif pendant l'envoi ; après validation, l'Expéditeur voit la photo dans son récap « À la livraison » |
| V17 | Livraison sans photo | Comportement inchangé ; écran de succès sans bouton « Noter », texte « partiront … le {date} au plus tard, puis 2 à 7 jours » |
| V18 | Photo trop lourde ou mauvais format | Vignette rouge « retire-la et réessaye », validation bloquée tant qu'elle reste |
| V19 | Mobile (≤ 640 px) sur V10, V11, V15, V16 | Mêmes contenus en une colonne, carte Expéditeur en bas |

# Retenue ANN-01 — l'annulation tardive dédommage le Voyageur

### Le besoin
D39 promettait que la retenue de 50 % d'une annulation tardive reviendrait au Voyageur « avec l'infrastructure payout ». Elle restait chez Yamba. Décisions utilisateur du 03/09 (1A à 6A) : prorata de la part nette, versement immédiat, pas de compensation automatique après le départ, rien de rétroactif, arrondi au centime, notification et écrans.

### Règles de gestion (ANN)
- **RG-ANN-01 — La compensation est la retenue au prorata de la part nette du Voyageur** : retenue × net ÷ total payé, arrondie au centime, sans minimum ; le reste d'arrondi et la part de commission restent à Yamba. Tant que la protection (D22) n'est pas réelle, la prime vaut 0 ; le jour où elle le sera, elle est remboursée à 100 % et sort du prorata.
- **RG-ANN-02 — Elle part immédiatement**, dès l'annulation, par le même mécanisme que le versement d'une livraison ; un échec devient « en attente » et est rejoué automatiquement. Le Voyageur n'a rien à demander.
- **RG-ANN-03 — Annulation après le départ sans prise en charge : pas de compensation automatique.** La retenue est conservée par Yamba « à arbitrer » ; la médiation (chantier C) décidera qui a fait défaut.
- **RG-ANN-04 — Rien de rétroactif** : les deals annulés avant cette règle gardent leur trace, sans versement.
- **RG-ANN-05 — Chaque compensation laisse un email** au Voyageur (« ta compensation est partie », 2 à 7 jours) ; l'Expéditeur lit dans sa confirmation de remboursement que la retenue revient au Voyageur, et déjà avant d'annuler.
- **RG-ANN-06 — Le Voyageur voit la compensation là où il regarde** : page du deal annulé (montant, état, bouton Stripe si compte non prêt) et ligne « Mes trajets ».

### Recette
| # | Scénario | Attendu |
|---|---|---|
| ANN1 | Expéditrice annule un deal ACCEPTED à moins de 48 h du départ (Fake) | Remboursement 50 % ; deal CANCELLED avec `retentionDisposition CARRIER`, `payoutStatus SENT`, `payoutAmountCents` = retenue × net ÷ total ; événements `refund_issued` puis `payout_sent` (motif LATE_CANCELLATION) |
| ANN2 | Modale d'annulation, à moins de 48 h | Note « retenue … reversée au Voyageur » |
| ANN3 | Email Expéditrice de remboursement | Montant remboursé + phrase « la retenue revient au Voyageur » |
| ANN4 | Email Voyageur | « Ta compensation est partie », montant de la compensation, 2 à 7 jours |
| ANN5 | Page du deal annulé côté Voyageur ; ligne « Mes trajets » | Carte verte « {montant} de compensation partis vers ton compte » ; ligne « Annulée tardivement · … partis » |
| ANN6 | Même chose, Stripe réel, compte Voyageur non prêt | Carte ambre « en attente : finalise ton compte Stripe », bandeau en tête de « Mes trajets », rejeu au cron après onboarding |
| ANN7 | Annulation APRÈS le départ (pas de prise en charge) | Remboursement 50 %, `HELD_FOR_MEDIATION`, aucun versement ; côté Voyageur « retenue conservée, on te contacte » ; ligne « Annulée après le départ » |
| ANN8 | Annulation à plus de 48 h | Remboursement intégral, aucune retenue, rien côté Voyageur |

# Finances — le portefeuille du Voyageur et les paiements de l'Expéditeur

### Le besoin
La section Finances était une promesse : deux onglets vides et une maquette aux chiffres inventés. Chaque membre doit savoir où est son argent, sans rien estimer. Décisions utilisateur du 03/09 (1A à 5A) : les deux rôles, totaux calculés par le serveur, accès au tableau de bord Stripe, trois cartes et une liste, traduction.

### Règles de gestion (FIN)
- **RG-FIN-01 — Un seul calcul, côté serveur.** Les totaux et l'état de chaque ligne sont servis par l'API ; aucun écran ne recalcule un montant. Deux écrans montrent toujours le même chiffre.
- **RG-FIN-02 — Le Voyageur lit ses versements par état** : à venir (livraison en vérification, avec la date), en cours d'envoi, en attente (compte Stripe à finaliser, avec le bouton), gelé (signalement), parti le … (2 à 7 jours), retenue conservée (annulation après le départ). Une compensation d'annulation tardive est nommée comme telle.
- **RG-FIN-03 — L'Expéditeur lit ses paiements par état** : autorisé mais pas débité, bloqué chez Yamba (jusqu'au … quand la livraison est faite), libéré, jamais débité (empreinte disparue), remboursé de … le …, remboursé partiellement avec la retenue reversée au Voyageur.
- **RG-FIN-04 — Trois cartes par onglet** : Voyageur = à venir · envoyés (avec « ce mois ») · en attente ; Expéditeur = bloqué chez Yamba · dépensé · remboursé. « Dépensé » inclut les retenues d'annulation ; « remboursé » ne compte que l'argent réellement rendu.
- **RG-FIN-05 — La date d'arrivée sur le compte bancaire n'est jamais promise** : le portefeuille dit « parti le … », et renvoie au tableau de bord Stripe du Voyageur pour le reste (RIB, calendrier, historique).

### Recette
| # | Scénario | Attendu |
|---|---|---|
| FIN1 | Voyageur seed (`ines`), onglet Portefeuille | Cartes À venir / Envoyés / En attente non nulles selon les deals seed ; lignes triées par date, badge par état ; clic → page du deal |
| FIN2 | Deal COMPLETED avec versement SENT | Ligne verte « Parti le … · 2 à 7 jours », montant en +, compté dans « Envoyés » |
| FIN3 | Deal COMPLETED bloqué (compte Stripe) | Bandeau « finalise ton compte Stripe » en tête, ligne ambre, montant compté dans « En attente » |
| FIN4 | Annulation tardive compensée | Ligne « Compensation · annulation tardive de {prénom} », montant de la compensation |
| FIN5 | Bouton « Voir mes virements sur Stripe » | Nouvel onglet sur le tableau de bord Stripe Express ; sans compte : toast « finalise d'abord ton compte » |
| FIN6 | Expéditrice seed (`aminata`), onglet Paiements | Cartes Bloqué / Dépensé / Remboursé ; ligne « bloqué jusqu'au … » sur un deal livré ; ligne remboursement partiel avec « retenue … reversée au Voyageur » |
| FIN7 | Membre sans aucun deal | États vides honnêtes ; non-Voyageur : « Devenir Voyageur » |
| FIN8 | Mobile (≤ 640 px), onglet Finances de la barre du bas | Même contenu en une colonne, cartes empilées |

# Fix recette 03/09 — le suivi du voyage marche sur de vrais deals

### Règle
- **RG-P-14 — Un jalon de voyage confirmé est écrit, sur tout deal réel** : la garde de concurrence ne dépend jamais de la présence d'un champ ; un deal créé avant le correctif est réparé une fois.

### Recette
| # | Scénario | Attendu |
|---|---|---|
| J1 | Voyageur, deal réel PICKED_UP (`6a983c…`), « À l'aéroport » puis 5 s | Jalon écrit, timeline Expéditrice + in-app ; plus de « Erreur, réessaye » |
| J2 | « Décollage » puis « Atterrissage » dans l'ordre | Écrits ; « Décollage » avant « Aéroport » → refus propre (ordre) |
| J3 | Double clic sur un jalon | Un seul jalon écrit, le second refusé sans erreur visible |
| J4 | Expéditrice, « Régénérer le code » | Nouveau code affiché, email « nouveau code » ; sinon relever la ligne `POST …/code/regenerate` du gateway |

# Durcissement B4 — aucun argent bloqué en silence, aucune session expirée déguisée en bug

### Règles de gestion (H)
- **RG-H-01 — Un versement en échec est rejoué jusqu'à 100 fois** (toutes les 5 minutes) ; au-delà, il reste visible et remonte au support chaque matin.
- **RG-H-02 — Un compte Stripe déclaré prêt paie tout de suite** : Stripe prévient Yamba, les drapeaux du Voyageur suivent, ses versements bloqués repartent sans qu'il clique.
- **RG-H-03 — Un transfert renversé par Stripe n'est jamais renvoyé automatiquement** : il passe « sous examen », le Voyageur le voit calmement, le support tranche.
- **RG-H-04 — Un virement bancaire refusé est dit au Voyageur** (in-app + email « vérifie ton RIB »), sans le message brut de la banque, avec le chemin vers son tableau de bord Stripe.
- **RG-H-05 — Une session expirée ouvre la fenêtre de connexion sur place**, jamais un « Erreur, réessaye » ; après connexion, l'utilisateur refait son geste sur la même page.

### Recette
| # | Scénario | Attendu |
|---|---|---|
| H1 | Seed `bzv-completed-blocked`, Voyageur Inès | Page du deal : carte ambre « en attente : finalise ton compte Stripe » + bouton ; bandeau en tête de « Mes trajets » et de Finances ; ligne « en attente : finalise ton compte » |
| H2 | Stripe test : compte Voyageur complété (webhook `account.updated` reçu) | Drapeaux mis à jour en base, versement FAILED reparti dans la foulée (log « account.updated processed », `retried` ≥ 1), carte verte « partis vers ton compte » |
| H3 | Stripe test : renverser un transfert (dashboard → transfer → reverse) | Deal en `REVERSED`, carte « versement sous examen », ligne Finances « sous examen », présent dans le récapitulatif du lendemain |
| H4 | Stripe test : `payout.failed` sur le compte connecté (RIB de test en échec) | Notification in-app « Virement bancaire refusé : vérifie ton RIB » + email calme avec bouton Finances |
| H5 | 08:00 UTC (ou déclenchement manuel du cron) avec un FAILED > 24 h | Email « Argent à surveiller » à `SUPPORT_EMAIL` avec les liens ; rien à dire → pas d'email |
| H6 | Session Expéditrice inactive > 60 min, puis « Régénérer le code » | Fenêtre « Ta session a expiré » par-dessus le suivi ; après connexion, la régénération fonctionne |
| H7 | Même chose côté Voyageur sur un jalon | Idem, jalon confirmable après reconnexion |
| H8 | Notification in-app d'un versement | Libellé « Versement parti vers ton compte » |

# Notifications vivantes — elles se rafraîchissent, elles nomment, elles disent quoi faire

### Règles de gestion (NOT)
- **RG-NOT-01 — La cloche dit vrai** : le compteur et la liste se rafraîchissent seuls (au plus 30 s de retard, tout de suite au retour sur l'onglet et après un geste).
- **RG-NOT-02 — Chaque notification nomme l'autre partie et le trajet**, et dit ce qui se passe pour MOI : la même livraison se lit « Colis remis · vérifie avant le … » pour l'Expéditrice et « Livraison validée · versement après vérification » pour le Voyageur.
- **RG-NOT-03 — Un jalon de voyage est nommé** (à l'aéroport, décollé, atterri) ; l'atterrissage dit à l'Expéditrice de prévenir le destinataire.
- **RG-NOT-04 — Une action, pas dix** : « Tout marquer lu » depuis la cloche et la page ; ouvrir une notification la marque lue et mène au deal ou au suivi.
- **RG-NOT-05 — Un seul jalon envoie un email** : l'atterrissage, à l'Expéditrice (« préviens le destinataire, le code est dans ton suivi »). Les autres jalons restent dans l'application.

### Recette
| # | Scénario | Attendu |
|---|---|---|
| N1 | Voyageur confirme « à l'aéroport » ; Expéditrice sur une autre page, sans recharger | Sous 30 s, badge +1 ; menu de la cloche : « {prénom} est à l'aéroport · {route} » |
| N2 | Atterrissage confirmé | Notification « {prénom} a atterri · préviens le destinataire » + email « {prénom} a atterri » à l'Expéditrice ; aucun email pour aéroport / décollage |
| N3 | Ouvrir une notification depuis le menu | Marquée lue, arrivée sur le suivi ou le deal, badge −1 |
| N4 | « Tout marquer lu » (menu ou page) | Badge à 0, lignes en blanc |
| N5 | Livraison validée | Expéditrice : « Colis remis · vérifie avant le {date} » ; Voyageur : « Livraison validée · versement après vérification » |
| N6 | Versement parti / compensation | Voyageur : « {montant} partis vers ton compte » ou « {montant} de compensation partis » |
| N7 | Notification système « virement refusé » (seed impossible, Stripe test) | Listée sans lien, titre « Virement bancaire refusé : vérifie ton RIB » ; la liste ne casse pas |
| N8 | Mobile | Badge sur la cloche, lien vers la page, mêmes titres |

# B5-PR1 — la notation mutuelle, double-aveugle, et la réputation qui s'explique

### Règles de gestion (NOTE)
- **RG-NOTE-01 — Chaque partie note l'autre, une fois, sur un deal terminé, dans les 14 jours.** Une note de 1 à 5 suffit ; critères et commentaire sont facultatifs. Pas de note sur un deal annulé ni en litige.
- **RG-NOTE-02 — La note reste secrète jusqu'à ce que les deux aient noté, ou 14 jours.** Personne ne peut répondre à une note par une autre. À l'échéance, les notes déposées sont révélées même si une seule existe.
- **RG-NOTE-03 — Seules les notes révélées sont publiques et comptent** dans la moyenne, le nombre d'avis et le niveau.
- **RG-NOTE-04 — Deux rappels, puis silence** : J+5 et J+7 après la fin de transaction, aux seuls rôles qui n'ont pas noté, dans l'application et par email. « Plus tard » toujours possible.
- **RG-NOTE-05 — Un commentaire est public, attribué au prénom, non modifiable**, 280 caractères au plus.
- **RG-NOTE-06 — Les critères appartiennent au rôle noté** (Voyageur : ponctualité, communication, soin du colis ; Expéditeur : clarté de la déclaration, réactivité, ponctualité) ; un critère hors rôle est ignoré.
- **RG-NOTE-07 — La réputation s'explique** : un niveau avec ses critères affichés (Nouveau, Confirmé, Top Voyageur / Expéditeur fiable) et des faits (deals terminés, annulations fautives, moyenne des avis révélés). Jamais de score opaque, et aucun effet sur le prix pour l'instant.

### Recette (API, en attendant PR2)
| # | Scénario | Attendu |
|---|---|---|
| NOTE1 | Expéditrice, deal COMPLETED (seed `bzv-completed`), `POST /deals/:id/rating {rating:5, comment}` | 201 `revealed:false` ; `GET /deals/:id/rating` : `myRating` présent, `counterpartRating` null, `canRate` false « already rated » |
| NOTE2 | Voyageur, même deal, `GET` | `counterpartHasRated:true`, `counterpartRating` null (secret), `canRate:true` |
| NOTE3 | Voyageur note à son tour | 201 `revealed:true` ; les deux `GET` montrent la note de l'autre ; in-app « Les notes sont révélées » des deux côtés ; profil public : moyenne, nombre, niveau mis à jour |
| NOTE4 | Une seconde note du même rôle | 409 « already rated » |
| NOTE5 | Deal DISPUTED ou CANCELLED | 409 « Only a completed deal can be rated » |
| NOTE6 | Deal COMPLETED depuis 5 jours, une seule partie a noté, cron | Rappel in-app + email « Pense à noter … » au rôle muet seulement ; à J+7 « Dernier rappel » ; rien ensuite |
| NOTE7 | Deal COMPLETED depuis 14 jours, une seule note | Note révélée (événement WINDOW_ELAPSED), visible sur le profil ; sans aucune note : fenêtre fermée en silence |
| NOTE8 | Profil public d'un Voyageur avec 10 deals terminés, moyenne révélée ≥ 4,8, 0 annulation | `reputation.carrier.level = TOP`, badge « Top Voyageur » (`isSuperCarrier`) sur les cartes de recherche |

# B5-PR2 — noter sans harceler, comprendre sa réputation

### Règles de gestion (NOTE, suite)
- **RG-NOTE-08 — Le bouton « Noter » vit sur le deal terminé, pas dans une fenêtre bloquante.** Il apparaît sur l'écran terminé des deux rôles, en mention sur la ligne de liste et en action « à traiter » sur l'accueil, tant que le serveur dit que la note est possible. « Plus tard » ramène au deal sans question.
- **RG-NOTE-09 — On ne montre jamais la note moyenne de la personne AVANT de la noter** (biais d'ancrage) : prénom, initiale, corridor et date de fin seulement.
- **RG-NOTE-10 — Après la note, l'écran dit pourquoi on ne voit pas encore celle de l'autre** : « révélée quand {prénom} aura noté, ou le {date} ». Une fois révélées, les deux notes s'affichent côte à côte sur le deal.
- **RG-NOTE-11 — Le niveau se lit avec ses raisons** : badge (Nouveau / Confirmé / Top Voyageur ; Nouvel / fiable / Top Expéditeur) avec les critères en info-bulle, ligne de faits (Deals terminés, moyenne sur N avis, annulations tardives) et le critère du niveau suivant. Seuils : Confirmé = 3 Deals ; Top = 10 Deals Voyageur ou 5 envois Expéditeur, moyenne ≥ 4,8, 0 annulation tardive.
- **RG-NOTE-12 — Chaque avis public porte les pouces de ses critères et un lien « Signaler cet avis »** (email au support avec la référence) jusqu'à la file de signalements de l'admin.

### Recette (écrans)
| # | Scénario | Attendu |
|---|---|---|
| NOTE9 | Expéditrice, deal terminé non noté (seed), écran du deal | Carte « Comment s'est passé ton Deal avec {prénom} ? » + échéance + bouton « Noter {prénom} » ; ligne de liste « Livré · Note {prénom} » ; accueil : action « à traiter » |
| NOTE10 | Clic « Noter » | Écran de notation : prénom, initiale, corridor, date — **pas** de moyenne ni de nombre de deals ; bannière sans montant |
| NOTE11 | « Plus tard » | Retour au deal, la carte « Noter » reste, aucune fenêtre |
| NOTE12 | Publier 5 ★ + pouces + commentaire | « Merci ! … révélée quand {prénom} aura noté, ou le {date} » → retour au deal : carte « Note envoyée · révélée quand … » ; la ligne de liste repasse au repos |
| NOTE13 | Voyageur, même deal | Carte « Noter {prénom} » (il ne voit pas la note de l'expéditrice) ; ligne « … · pense à noter {prénom} » ; après sa note : « {prénom} t'avait déjà noté : vos deux avis sont visibles » ; les deux écrans terminé montrent les deux notes et le commentaire reçu |
| NOTE14 | Ouvrir `/bookings/:id/rate` sur un deal déjà noté, en litige ou d'un autre compte | Écran « Ta note est envoyée » / « Ce Deal ne peut pas être noté pour le moment » + retour — jamais d'erreur brute |
| NOTE15 | Profil public du Voyageur après révélation | Badge de niveau (info-bulle des critères), ligne de faits, « prochain niveau », avis avec pouces et « Signaler cet avis » (ouvre l'email support avec la référence) |
| NOTE16 | Profil public de l'Expéditrice | Même chose côté « En tant qu'expéditeur » : faits, badge « Expéditeur fiable » à partir de 3 envois |

# C-PR1 — un back-office qui ne s'ouvre pas sans preuve, et qui se souvient de tout

### Règles de gestion (ADM)
- **RG-ADM-01 — Le rôle ADMIN ne s'obtient que par un script sur le poste de l'opérateur**, jamais par l'inscription ni par une route.
- **RG-ADM-02 — Aucune session admin sans double authentification.** Mot de passe puis code TOTP (application d'authentification) ; à la première connexion, l'activation est imposée avant tout accès. Un compte ADMIN sans 2FA active ne voit rien.
- **RG-ADM-03 — Huit codes de secours, montrés une seule fois**, à usage unique chacun ; l'admin est prévenu quand il en reste deux ou moins.
- **RG-ADM-04 — Un code ne sert jamais deux fois** : un code TOTP intercepté est refusé s'il a déjà servi dans le même pas de 30 s ; cinq échecs → quinze minutes d'attente.
- **RG-ADM-05 — La session admin est courte** : 15 min d'accès renouvelés en silence, déconnexion après 45 min d'inactivité, 12 h de vie au plus, pas de « rester connecté ». Elle est distincte de la session utilisateur du même compte.
- **RG-ADM-06 — Chaque geste est journalisé** (qui, quoi, sur quoi, quand, d'où), y compris ouvrir un dossier de médiation. Un geste dont le journal ne s'écrit pas n'a pas lieu.
- **RG-ADM-07 — Une seule file « à arbitrer »** : les litiges ouverts et les retenues en attente, les plus anciens d'abord, avec l'ancienneté en jours (rouge à partir de J+5, le délai promis).
- **RG-ADM-08 — Le dossier montre tout ce que les deux parties ont déclaré et prouvé** (photos de déclaration, prise en charge et checklist, jalons, remise, signalement) et l'état de l'argent — **jamais le code de livraison**, même à Yamba.

### Recette (ADM)
| # | Scénario | Attendu |
|---|---|---|
| ADM1 | `grant-admin.ts <ton email>` puis `http://localhost:3001/login`, mauvais mot de passe | « Email ou mot de passe incorrect », aucune session |
| ADM2 | Bon mot de passe, première fois | Écran QR + secret ; scanner avec Google Authenticator / Aegis ; mauvais code → « Code invalide » ; bon code → 8 codes de secours affichés une fois → « J'ai enregistré mes codes » → file « À arbitrer » |
| ADM3 | Se déconnecter, se reconnecter | Mot de passe puis code TOTP ; le même code saisi deux fois dans la même demi-minute est refusé la seconde fois |
| ADM4 | Connexion avec un code de secours | Acceptée, « il te reste 7 codes » ; le même code rejoué → refusé |
| ADM5 | Cinq codes faux d'affilée | « Trop de tentatives » pendant 15 min |
| ADM6 | Ouvrir `http://localhost:3000` (user-ui) connecté comme utilisateur, puis `http://localhost:3001/disputes` sans connexion admin | Renvoi vers `/login` : la session utilisateur n'ouvre pas l'admin (et la connexion admin ne déconnecte pas l'utilisateur) |
| ADM7 | File « À arbitrer » avec le seed | Les litiges YAM-XXXX du seed (motif, corridor, parties, montant payé, J+n) ; une annulation après le départ apparaît en « Retenue » avec le montant retenu |
| ADM8 | Ouvrir un dossier | Chronologie, argent (payé, net, commission, versement gelé), Expéditeur et Voyageur avec leurs faits, colis déclaré + photos, prise en charge + checklist + photos, jalons, photos de remise, signalement (description, solution souhaitée, photos) ; aucun code de livraison nulle part |
| ADM9 | Journal | Chaque connexion, activation 2FA, code de secours utilisé, dossier consulté, déconnexion — avec le prénom de l'admin et l'IP |
| ADM10 | Laisser l'onglet 50 min sans rien faire, puis naviguer | Retour à `/login` (inactivité 45 min) |

# C-PR2 — la médiation : entendre les deux, trancher une fois, laisser une trace

### Règles de gestion (MED)
- **RG-MED-01 — Le Voyageur donne sa version dans l'application, une seule fois**, tant que le dossier est ouvert : texte d'au moins 50 caractères, jusqu'à 5 photos. L'Expéditeur apprend qu'une version a été donnée, jamais son contenu.
- **RG-MED-02 — Une décision n'est possible qu'après la version du Voyageur, ou 72 h après l'ouverture.** Le dossier affiche l'échéance ; l'API refuse avant (409 avec la date).
- **RG-MED-03 — Trois issues pour un litige** : rejet (Voyageur payé en entier), remboursement partiel (montant libre entre 1 centime et le total moins 1, le Voyageur reçoit son net moins ce montant, plancher zéro, Yamba conserve le reste), remboursement total (commission comprise, Voyageur rien).
- **RG-MED-04 — Deux issues pour une retenue à arbitrer**, aux montants calculés par le serveur : compensation au Voyageur (prorata de sa part nette) ou restitution à l'Expéditeur.
- **RG-MED-05 — Toute décision porte un motif d'au moins 50 caractères, lu par les deux parties**, et passe par un récapitulatif des flux avant validation. Elle est définitive dans l'application ; le recours est la médiation conventionnelle par email.
- **RG-MED-06 — L'argent suit l'ordre remboursement puis versement** ; un versement qui échoue est rejoué par le cron, jamais bloquant pour la décision.
- **RG-MED-07 — Un deal clos par médiation ne se note pas.** Le litige tranché incrémente un compteur interne « litiges perdus » sur la partie condamnée (Expéditeur si rejet, Voyageur dès qu'il y a remboursement), visible de l'admin seul.
- **RG-MED-08 — Les deux parties sont prévenues de la décision** (écran, notification, email) avec l'issue, le montant qui les concerne et le motif.

### Recette (MED) — rejouer `seed-deals.ts` avant (deux litiges YAM-2041 / YAM-2042 et une retenue « à arbitrer »)
| # | Scénario | Attendu |
|---|---|---|
| MED1 | Voyageur (Thomas), deal YAM-2041 | Carte « Donne ta version » avec l'échéance ; texte < 50 → bouton inactif ; photos jusqu'à 5 ; envoi → « Version envoyée le … » ; le bouton ne revient pas |
| MED2 | Expéditrice (Chinwe), même deal | Processus : « Thomas a donné sa version » ; jamais son texte ni ses photos |
| MED3 | Admin, file | YAM-2041 « version reçue · à trancher », YAM-2042 « attend le Voyageur · N h », retenue « à trancher » |
| MED4 | Admin, YAM-2042 sans version | Dossier : « décision possible à partir du … » ; formulaire absent |
| MED5 | Admin, YAM-2041, partiel 15,00 € | Récapitulatif : remboursé 15 €, versé (net − 15 €), conservé (commission) ; validation → « Décision enregistrée », dossier sorti de la file |
| MED6 | Expéditrice après | Écran « Envoi terminé » avec « Décision rendue » : remboursement partiel, 15 € sous 5 à 10 jours, motif ; aucune carte « Noter » ; email et notification reçus |
| MED7 | Voyageur après | Écran terminé : « Décision rendue », versement net − 15 € parti, motif ; portefeuille au bon montant ; aucune carte « Noter » |
| MED8 | Admin, retenue `bzv-held` | Deux issues avec montants : compensation (prorata) / restitution (retenue entière) ; motif ; validation → Voyageur : compensation partie ou « retenue restituée » ; Expéditrice : « la retenue te revient, X remboursés » |
| MED9 | Admin, remboursement total sur un litige | Deal CANCELLED, Expéditeur remboursé en entier, Voyageur « aucun versement », écrans des deux côtés |
| MED10 | Journal | `Litige tranché` / `Retenue arbitrée` avec l'issue et les montants ; seconde tentative sur le même dossier refusée |

# C-PR3 — qui peut faire quoi dans le back-office, et ce qu'une sanction change vraiment

### Règles de gestion (ADM, suite)
- **RG-ADM-09 — Quatre profils à l'origine, six aujourd'hui** *(révisée le 06/09/2026 : Exploitation (OPS) est arrivé avec les paramètres et l'état des services — D62, D64 —, Données personnelles (PRIVACY) avec le RGPD — D63)*, **un seul super administrateur minimum.** Super administrateur (tout, comptes admin, journal), Médiateur (tranche les litiges, applique les sanctions), Support (lit les fiches, propose une sanction), Finance (lecture, journal). Le dernier super administrateur ne peut être ni rétrogradé ni retiré ; personne n'agit sur son propre compte.
- **RG-ADM-10 — Un compte admin créé par invitation naît sans rôle client** : il ne publie pas de trajet et n'envoie pas de colis tant qu'il ne passe pas par le parcours client. Il définit son mot de passe par le lien reçu (48 h) et active la 2FA à sa première connexion.
- **RG-ADM-11 — Conflit d'intérêts** : un admin ne tranche jamais un deal dont il est partie et ne sanctionne jamais son contradicteur ni un autre admin (sauf super administrateur). Le serveur refuse.
- **RG-ADM-12 — Deux niveaux de sanction, toujours motivés (20 caractères au moins), réversibles.** Restreint : ni publier ni réserver, les deals en cours continuent. Suspendu : connexion refusée, sessions fermées, trajets invisibles, deals en cours signalés au support. Durée optionnelle.
- **RG-ADM-13 — Le Support propose, le Médiateur ou le super administrateur exécute** (deux clics, ou deux personnes).
- **RG-ADM-14 — Le membre sanctionné reçoit un email avec le motif générique**, jamais le contenu d'un signalement, et l'adresse pour contester ; un email « compte rétabli » à la levée.
- **RG-ADM-15 — La fiche montre tout ce qui sert à opérer, rien de secret** : identité, rôles, Stripe (identifiant masqué, encaissements et versements), réputation et compteurs internes, trajets, deals, litiges, actions admin le concernant, sessions actives. Jamais de mot de passe, de secret 2FA, de code de livraison.
- **RG-ADM-16 — Chaque ouverture de session admin déclenche une alerte email** ; l'admin voit ses sessions et peut les révoquer.
- **RG-ADM-17 — Les erreurs serveur remontent à Sentry** avec le service et l'identifiant de corrélation, dès qu'un DSN est posé.

### Recette (ADM, suite) — `grant-admin.ts <ton email> --role SUPER_ADMIN`
| # | Scénario | Attendu |
|---|---|---|
| ADM11 | Super admin, « Comptes admin », inviter `support@…` (Support) | Email d'invitation avec lien `…/invite?token=` ; le compte apparaît « invitation en attente » ; il n'a aucun rôle client |
| ADM12 | Ouvrir le lien, mot de passe faible puis fort | Refus motivé, puis « Enregistrer et me connecter » → `/login` → mot de passe → écran QR 2FA |
| ADM13 | Connecté en Support | Menu : À arbitrer, Utilisateurs, Mes sessions ; pas de Journal ni Comptes admin ; sur un dossier de litige, pas de formulaire de décision ; sur une fiche, bouton « Proposer » seulement |
| ADM14 | Support propose une restriction (motif < 20 caractères puis valide) | Bouton inactif, puis « Fait » ; la fiche montre la proposition |
| ADM15 | Médiateur ou super admin sur la même fiche | Proposition visible, boutons Appliquer ; appliquer « Restreint » → email « compte restreint » au membre ; le membre ne peut plus publier ni réserver (403), ses deals en cours continuent |
| ADM16 | Appliquer « Suspendu » | Le membre est déconnecté partout, « Ton compte est suspendu » à la connexion, ses trajets disparaissent de la recherche, email au support s'il a des deals en cours |
| ADM17 | Lever la sanction (motif) | Compte actif, email « rétabli », connexion possible, trajets de nouveau visibles |
| ADM18 | Tenter d'agir sur sa propre fiche, ou de trancher un litige où l'on est partie | 403 explicite |
| ADM19 | Super admin : rétrograder le dernier super admin, retirer son propre accès | Refus ; retirer un autre admin → sa 2FA et ses sessions admin tombent |
| ADM20 | Mes sessions | Chaque connexion admin envoie un email d'alerte ; la liste montre les sessions ; révoquer la session courante renvoie à `/login` |

# C-PR4 — vérifier un billet, masquer un trajet, compter ce qui attend

## Le besoin
Avant d'avoir du volume, Yamba ne bloque rien sans billet vérifié : le badge « billet vérifié » est un signal de confiance, pas une barrière. Mais l'équipe doit pouvoir regarder les billets déposés, dire oui ou non avec un motif clair, et retirer de la recherche un trajet douteux sans le détruire — annuler un trajet est un geste d'argent (remboursements, réservations) qui reste au Voyageur. L'accueil du back-office doit dire d'un coup d'œil ce qui attend chaque profil.

### Règles de gestion (ADM, suite)
- **RG-ADM-18 — La file des billets ne montre que des trajets à venir**, les plus anciens dépôts d'abord. Un billet resté en attente sur un trajet déjà parti sort de la file (statut « expiré ») : il n'a plus rien à prouver.
- **RG-ADM-19 — Ouvrir un billet est journalisé** (qui, quand, quel document) : c'est une donnée personnelle du Voyageur.
- **RG-ADM-20 — Une décision sur un billet est valider, ou rejeter avec un motif fermé** : illisible, dates différentes du trajet, nom différent du compte, document non recevable. Le Voyageur reçoit un email dans sa langue ; rejeté, il peut redéposer un billet, qui revient dans la file. Une décision est unique par document (un second clic est refusé).
- **RG-ADM-21 — Le billet reste informatif** : aucune publication, aucune réservation n'est bloquée faute de billet vérifié (à revoir avec le volume).
- **RG-ADM-22 — « Masqué par Yamba » n'est pas une pause ni une annulation.** Le trajet disparaît de la recherche et de sa page publique et ne peut plus être réservé, même par un appel direct ; ses réservations en cours continuent ; le Voyageur le voit toujours dans son espace avec un bandeau, et reçoit un email au motif générique (le motif interne, 20 caractères au moins, reste dans le journal). C'est réversible, avec un motif.
- **RG-ADM-23 — Yamba n'annule jamais un trajet à la place du Voyageur.**
- **RG-ADM-24 — Le Support vérifie les billets et propose un masquage ; le Médiateur ou le super administrateur masque et rétablit.** Personne n'agit sur son propre trajet ni son propre billet.
- **RG-ADM-25 — L'accueil compte ce qui attend, selon le profil** : chaque compteur n'apparaît que si le profil peut ouvrir la file correspondante ; le super administrateur voit tout. Ce sont des compteurs opérationnels, pas du pilotage (courbes et finances : C-PR6).

### Recette (ADM, suite) — `seed-deals.ts` pose un billet en attente sur Paris → Brazzaville (`bzv-upcoming`)
| # | Scénario | Attendu |
|---|---|---|
| ADM21 | Connexion admin | Atterrissage sur `/home` : tuiles « À traiter » (ambrées si > 0) et « État de la plateforme » ; un Support ne voit ni « Invitations admin » ni « Sanctions proposées » |
| ADM22 | Support, « Billets » | Le billet seedé apparaît ; « Ouvrir le billet » ouvre le document dans un onglet et écrit « Document ouvert » dans le journal |
| ADM23 | Rejeter sans motif, puis avec « Les dates ne correspondent pas » | Bouton inactif sans motif ; puis email « Billet non validé » au Voyageur avec le motif en clair, fiche trajet : billet « rejeté », document REJECTED |
| ADM24 | Le Voyageur (user-ui) redépose un billet sur ce trajet | Le trajet repasse « à vérifier » et revient dans la file |
| ADM25 | Valider | Email « Billet vérifié », badge « vérifié » sur la page publique du trajet ; un second clic sur le même document → 400 |
| ADM26 | Un trajet parti avec un billet en attente (`bzv-inflight` après dépôt manuel) | Absent de la file, mention « n billet(s) de trajets partis sortis de la file », document EXPIRED |
| ADM27 | Support, fiche trajet, « Proposer » un masquage (motif < 20 puis valide) | Bouton inactif, puis bandeau « Masquage proposé par … » ; tuile « Masquages proposés » = 1 ; rien ne change pour le Voyageur |
| ADM28 | Médiateur, même fiche, « Masquer » | Trajet absent de la recherche et 404 sur sa page publique ; réservation directe refusée (`TRIP_NOT_BOOKABLE`) ; réservations acceptées inchangées ; email générique au Voyageur ; bandeau rouge sur le détail du trajet côté Voyageur ; journal « Trajet masqué » avec le motif interne |
| ADM29 | « Rétablir » (motif) | Trajet de retour dans la recherche, email « de nouveau visible », journal « Trajet rétabli » |
| ADM30 | Admin qui est aussi Voyageur, sur son propre trajet / billet | Carte Masquage sans bouton ; API 403 |

# C-PR5a — l'argent tel qu'il est : ce qui a échoué, ce qui est revenu, ce que Stripe dit vraiment

## Le besoin
L'argent réel est chez le fournisseur de paiement ; la base ne fait que le refléter. Quand un versement échoue, quand Stripe renvoie un transfert, quand un remboursement est parti sans être écrit, l'équipe finance doit le VOIR, comparer les deux mondes et agir avec un motif — sans jamais recalculer un montant ni renvoyer de l'argent par accident.

### Règles de gestion (FIN, suite)
- **RG-FIN-06 — Un versement en échec est rejoué tout seul, de plus en plus espacé, sans jamais se taire** : toutes les 5 minutes la première demi-heure, puis toutes les 30 minutes, puis toutes les 2 heures, puis chaque jour. Il reste visible dans la file « Versements en échec » tant qu'il n'est pas parti.
- **RG-FIN-07 — « Relancer » est le même versement, pas un nouveau** : même montant figé, même clé chez le fournisseur ; un double clic ne verse pas deux fois.
- **RG-FIN-08 — Un transfert renversé par Stripe ne repart jamais seul.** Il attend une décision motivée (20 caractères au moins) : re-verser (un nouveau transfert, tracé) ou abandonner (manque à gagner assumé, tracé).
- **RG-FIN-09 — La fiche argent d'un deal montre tout ce qui a été posé, rien d'inféré** : prix figé, débit, remboursements, versement, retenue, avec les identifiants fournisseur en clair pour la finance et le compte Stripe du Voyageur masqué.
- **RG-FIN-10 — Le rapprochement compare, il ne corrige pas.** Il lit l'état réel chez le fournisseur et liste les écarts (remboursement parti sans écriture, transfert introuvable, renversé non marqué…). Toute correction est un geste humain, journalisé.
- **RG-FIN-11 — Personne n'agit sur un deal dont il est partie** ; Finance et Médiateur relancent et clôturent, le Support ne voit pas les finances.
- **RG-FIN-12 — Chaque lecture d'une fiche argent, chaque rapprochement, chaque relance, chaque clôture laisse une ligne au journal.**
- **RG-FIN-13 — Le message brut du fournisseur n'est lu que par l'admin** ; le Voyageur continue de ne voir que « compte à finaliser » ou « en cours ».

### Recette (FIN) — `seed-deals.ts` : `bzv-completed-blocked` (échec, relance échue), `bzv-reversed` (renversé), `bzv-held` (retenue)
| # | Scénario | Attendu |
|---|---|---|
| FIN01 | Connexion Finance (ou Médiateur), accueil | Tuiles « Versements en échec » = 1, « Transferts renversés » = 1 ; « Finances » dans le menu ; un Support ne voit ni la tuile ni le menu |
| FIN02 | Finances, onglet « Versements en échec » | Ligne Paris → Brazzaville, « compte Stripe du Voyageur non prêt », 4 tentatives, badge « Stripe non prêt » |
| FIN03 | « Relancer » | Sans Stripe réel (Fake) : « Versement envoyé », la ligne disparaît, journal « Versement rejoué » ; avec Stripe et compte non prêt : « Toujours en échec », 5 tentatives, prochaine relance affichée |
| FIN04 | Onglet « Transferts renversés », « Décider » | Fiche argent : état « renversé », formulaire ambre ; boutons inactifs sous 20 caractères |
| FIN05 | « Abandonner » avec motif | « Renversement abandonné, clos » ; la ligne sort de la file ; fiche : « Renversement clos : abandonné par … » ; journal « Renversement clos » |
| FIN06 | Rejouer le seed, « Re-verser » avec motif | Nouveau transfert (Fake : envoyé), état « envoyé », journal ; un second clic → 400 « not an open reversal » |
| FIN07 | Fiche argent d'un deal terminé, « Rapprocher maintenant » | Fake : « Base et fournisseur concordent » ou divergences libellées (un deal seedé sans intent Fake réel → « Paiement introuvable chez le fournisseur ») ; journal « Rapprochement Stripe » ; rien ne change en base |
| FIN08 | Deal réel Stripe test : annuler après acceptation, puis rapprocher | Aucune divergence ; `refundId` visible dans « Paiement de l'Expéditeur » |
| FIN09 | Onglet « Retenues à arbitrer », « Arbitrer » | Renvoie au dossier de médiation (C-PR2) |
| FIN10 | Admin partie au deal (son propre deal) | Aucun bouton « Relancer » / clôture ; API 403 |

# C-PR5b — compter le mois, sortir le fichier, rendre l'argent avec un motif

## Le besoin
Chaque mois, savoir ce qui est entré, ce qui est ressorti, ce qui a été versé et ce que Yamba a gagné — par devise, sans grand livre ni tableur maison. Donner au comptable un fichier par deal avec les identifiants Stripe. Et pouvoir faire un geste commercial (rendre une partie du prix à un Expéditeur mécontent) sans passer par un litige, sans toucher au Voyageur, et sans qu'un seul clic malheureux coûte deux fois.

### Règles de gestion (FIN, suite)
- **RG-FIN-14 — Le rapport date chaque fait à sa propre date** : encaissé au débit, remboursé au remboursement, versé à l'envoi, revenu à la fin du deal, retenue à l'annulation. Un deal peut compter dans deux mois. Par devise, mois UTC.
- **RG-FIN-15 — Le revenu reconnu est la commission plus la prime des deals terminés** ; une retenue conservée, un versement dû, un transfert renversé ou un remboursement proposé sont des passifs, jamais du revenu. Les frais du fournisseur ne sont pas dans Yamba : le comptable les rapproche avec l'export Stripe.
- **RG-FIN-16 — L'export est réservé au profil Finance, borné à un an, et chaque export laisse une ligne au journal** (période, nombre de lignes). Une ligne par deal ayant bougé dans la période, avec les identifiants Stripe.
- **RG-FIN-17 — Un remboursement manuel est un geste commercial, pas une décision de litige** : deal terminé ou annulé seulement, argent débité, plafond = payé − déjà remboursé, motif de 50 caractères au moins. Finance ou Support propose, seul un super administrateur applique. Le Voyageur garde son versement : Yamba porte le geste.
- **RG-FIN-18 — L'Expéditeur est prévenu par l'email standard de remboursement et le voit dans son portefeuille** (part gardée « dépensée », part rendue « remboursée »), y compris pour un remboursement partiel décidé en médiation.

### Recette (FIN, suite)
| # | Scénario | Attendu |
|---|---|---|
| FIN11 | Finance, « Finances » → « Rapport mensuel et export » | Passifs du jour par devise (dû aux Voyageurs = `bzv-completed-blocked`, renversé = `bzv-reversed`, retenues = `bzv-held`) ; tableau par mois avec encaissé / remboursé / versé / revenu / retenues ; « 3 mois » et « 24 mois » changent la période |
| FIN12 | Export CSV du mois courant | Fichier `yamba-finances-<du>-<au>.csv` téléchargé, ouvrable dans Excel (accents corrects), une ligne par deal du seed ayant bougé ; journal « Export finances » avec le nombre de lignes ; Médiateur : pas de bloc export, API 403 |
| FIN13 | Export sur 2 ans | Refusé (400 « 366 days ») |
| FIN14 | Support, fiche argent de `bzv-completed` (versé), carte « Remboursement manuel » | Plafond = total payé ; « Proposer » inactif sous 50 caractères ou au-dessus du plafond ; proposer 5 € → bandeau ambre, tuile « Remboursements proposés » = 1, file « Remboursements proposés » |
| FIN15 | Médiateur sur la même fiche | Voit la proposition, aucun bouton (ni proposer ni appliquer) |
| FIN16 | Super admin, « Rembourser maintenant » 5 € | « Remboursé 5,00 € (cumul 5,00 €) » ; la proposition disparaît ; « Dernier remboursement manuel » affiché ; chronologie : « Remboursé à l'Expéditeur » ; journal « Remboursement manuel appliqué » ; email « Remboursement émis » à l'Expéditeur (`mai`) ; portefeuille Expéditeur : ligne « partiellement remboursé » |
| FIN17 | Rembourser de nouveau au-delà du restant | 400 « At most … cents » ; deal DISPUTED (`bzv-disputed`) : carte « Aucun remboursement manuel possible » |
| FIN18 | Rapprocher `bzv-completed` après FIN16 (Fake) | « Paiement introuvable chez le fournisseur » (intent seedé, hors mémoire du Fake) — attendu ; sur un deal réel Stripe test : aucune divergence, le remboursement apparaît dans « Remboursements » |

# C-PR6a — voir la plateforme bouger : courbes, corridors, et la vie d'un deal

## Le besoin
Savoir chaque semaine si Yamba avance (inscriptions, trajets, demandes, livraisons), où la demande existe sans offre (le corridor cherché qui n'a aucun trajet), et pouvoir dérouler tout ce qui est arrivé à un deal quand un membre appelle — sans passer par les logs. Et donner aux Expéditeurs un signal de popularité honnête sur chaque trajet.

### Règles de gestion (PIL)
- **RG-PIL-01 — Une courbe par mesure, chaque fait à sa date** : une inscription compte à sa date, une demande à sa demande, une livraison à sa livraison. Par semaine (lundi, UTC) ou par mois, périodes vides comprises.
- **RG-PIL-02 — Un corridor est une ville de départ et une ville d'arrivée**, sans distinction de casse ni d'accents. Le tableau montre les trajets publiés, les demandes et leur taux d'acceptation, le prix moyen au kilo, les litiges, les vues et les recherches.
- **RG-PIL-03 — Une recherche sans aucun trajet est comptée comme « demande sans offre »** ; un corridor cherché sans trajet apparaît dans le tableau même s'il n'a jamais eu de trajet. C'est là qu'on recrute des Voyageurs.
- **RG-PIL-04 — Une vue de trajet compte une fois par visiteur et par jour** ; le visiteur n'est jamais identifié (compte connecté ou empreinte technique), rien n'est conservé de son adresse. Le compteur s'affiche sur les cartes de recherche et le détail du trajet ; zéro vue n'affiche rien.
- **RG-PIL-05 — Un compteur ne casse jamais une page** : si Redis est indisponible, la recherche et le détail répondent sans compteur.
- **RG-PIL-06 — « Tout ce qui est arrivé à ce deal » est une lecture** : événements (avec leur état d'envoi : publié, en attente, bloqué), actions admin, notifications, emails, dans l'ordre. Jamais le code de livraison, jamais une photo, jamais une adresse. Consulter est journalisé.
- **RG-PIL-07 — Le pilotage se lit par Finance et Médiateur** ; la chronologie d'un deal par les trois profils. Les chiffres sont rafraîchis au plus toutes les 60 secondes.

### Recette (PIL)
| # | Scénario | Attendu |
|---|---|---|
| PIL01 | Visiteur non connecté, ouvrir deux fois la page publique d'un trajet, puis depuis un autre navigateur | « 1 vue » puis toujours « 1 vue », puis « 2 vues » ; la carte du trajet dans la recherche montre le même nombre |
| PIL02 | Rechercher « Paris → Kinshasa » (aucun trajet) trois fois | Pilotage → Corridors (7 jours) : ligne « paris → kinshasa », 0 trajet, 3 recherches, 3 sans résultat, badge « demande sans offre » (fond ambre) |
| PIL03 | Rechercher « Paris → Brazzaville » | Corridor Paris (FR) → Brazzaville (CG) : trajets, demandes du seed, taux d'acceptation, €/kg moyen, vues, 1 recherche, 0 sans résultat |
| PIL04 | Pilotage, par semaine sur 3 mois | Huit courbes + une par devise ; survol : repère, période et valeur ; « Voir le tableau » : mêmes chiffres ; passer « par mois » ramène 12 mois |
| PIL05 | Recharger dans la minute | Mention « (cache) » ; après 60 s, recalcul |
| PIL06 | Support connecté | Ni « Pilotage » dans le menu ni accès à `/pilotage` (403) ; mais sur une fiche argent, « Charger la chronologie » fonctionne |
| PIL07 | Fiche argent de `bzv-completed`, « Charger la chronologie » | Événements du seed dans l'ordre avec leur état, actions admin (« Fiche argent consultée »…), notifications et emails s'il y en a ; journal « Chronologie consultée » |
| PIL08 | Couper Redis, ouvrir la recherche et un trajet | Pages normales sans compteur ; Pilotage : courbes présentes, corridors sans vues ni recherches |

# C-PR6c — des courbes qu'on ouvre, des finances qu'on voit, une popularité qu'on lit

### Règles de gestion (PIL, suite)
- **RG-PIL-08 — Toute courbe s'agrandit** : en grand, le tableau des valeurs et des variations apparaît dessous, et chaque point ouvre la liste des éléments de la période (comptes, trajets ou deals) avec un lien vers leur fiche ; la liste est bornée à 200 et le dit. Ouvrir une liste d'inscriptions est journalisé.
- **RG-PIL-09 — Le pilotage a un onglet Finances** : encaissé, remboursé, versé, revenu reconnu, retenues nées, par période et par devise, calculés par les mêmes règles que le rapport mensuel ; le rapport reste la référence comptable.
- **RG-PIL-11 — Les périodes se lisent en dates** : une semaine s'affiche « 29 juin → 5 juil. 2026 » (lundi → dimanche), un mois « Juillet 2026 » ; le code ISO (« 2026-W27 ») reste en rappel discret dans le tableau.
- **RG-PIL-10 — La popularité d'un trajet est un badge** : « n vues » sur les cartes et le détail, « Populaire » à partir de 20 vues ; rien n'est affiché à zéro.

### Recette (PIL, suite)
| # | Scénario | Attendu |
|---|---|---|
| PIL09 | Pilotage, courbe « Demandes », « Agrandir » | Courbe pleine largeur, tableau période / valeur / variation dessous, message « Clique un point » |
| PIL10 | Cliquer un point (ou une ligne du tableau) | Panneau « Éléments · 2026-W36 » : deals de la semaine avec statut, montant, date, lien vers la fiche argent ; ligne « n élément(s) » |
| PIL11 | Même geste sur « Inscriptions » | Liste des comptes (prénom + initiale, statut) avec lien vers la fiche ; journal « Liste d'inscriptions consultée (pilotage) » |
| PIL12 | Onglet « Finances » | Cinq courbes en devise (axe en euros), sélecteur de devise s'il y en a plusieurs, mêmes gestes d'agrandissement et de drill-down (deals avec montant) |
| PIL13 | Recherche (desktop et mobile) sur un trajet vu au moins une fois | Pastille grise « n vues » (icône œil) dans la rangée des badges ; à partir de 20 vues, pastille mango « Populaire » |
| PIL14 | Détail public du même trajet | Sous le nom du Voyageur : pastille « n vues » (+ « Populaire » à partir de 20) et « Billet vérifié » si c'est le cas |

# C-PR3bis — un compte, plusieurs casquettes

### Règles de gestion (ADM, suite)
- **RG-ADM-26 — Un compte admin cumule des profils** (au moins un) : ses droits sont l'union des profils ; le super administrateur garde tout. Le profil affiché en premier est le principal (super administrateur d'abord).
- **RG-ADM-27 — L'invitation et la modification cochent les profils** ; l'email d'accès les nomme tous (« Médiateur + Finance »). Retirer l'accès vide tous les profils.
- **RG-ADM-28 — Les gardes ne changent pas** : jamais le dernier super administrateur rétrogradé ou retiré, jamais soi-même ; un compte admin, quel que soit son profil, n'est sanctionné que par un super administrateur.
- **RG-ADM-29 — Les comptes d'avant continuent de fonctionner** ; la reprise pose la liste exacte une fois pour toutes.

### Recette (ADM, suite)
| # | Scénario | Attendu |
|---|---|---|
| ADM31 | Super admin, « Comptes admin », inviter avec Support + Finance cochés | Invitation envoyée ; l'email nomme « Support + Finance » ; la ligne montre les deux cases cochées |
| ADM32 | Connecté avec ce compte | Menu : À arbitrer, Billets, Trajets, Finances, Pilotage, Utilisateurs, Journal ; export finances possible, décision de litige impossible (403) |
| ADM33 | Décocher tous les profils d'une ligne | Impossible (au moins un reste coché) ; décocher SUPER_ADMIN du dernier super admin → 403 « last super administrator » |
| ADM34 | Ajouter Médiateur au compte Support + Finance, se reconnecter | Le formulaire de décision apparaît sur un litige ; libellé « Médiateur + Support + Finance » |
| ADM35 | `grant-admin.ts <email> --roles MEDIATOR,FINANCE` | Profils posés, `adminRole` = Médiateur (principal), `adminRoles` = [Médiateur, Finance] |
| ADM36 | Compte d'avant C-PR3bis (sans liste), avant et après `backfill-admin-roles.ts` | Fonctionne dans les deux cas ; après reprise, la liste est visible et exacte |

# C-PR7a — filtrer, trier, exporter — et savoir qui a exporté quoi

### Règles de gestion (ADM, suite)
- **RG-ADM-30 — Chaque liste admin se filtre côté serveur** (utilisateurs : rôle, état du compte, statut Voyageur, compte Stripe prêt, période d'inscription ; trajets : villes, statut, masqués, masquage proposé, billet à vérifier, Voyageur, période de départ ; billets : villes, période de dépôt, âge ; à arbitrer : type, villes, âge, décidables maintenant), se trie et se charge par pages. Une recherche par identifiant de deal ou ticket renvoie les deux parties, sans autre filtre.
- **RG-ADM-31 — Un export est un fichier CSV des lignes filtrées, borné à 5 000, journalisé** (domaine, filtres, nombre de lignes, qui, quand).
- **RG-ADM-32 — Les exports de trajets, billets et dossiers ne portent ni email ni téléphone** : identifiants seulement. Finance et Médiateur les téléchargent.
- **RG-ADM-33 — L'export des utilisateurs est nominatif : super administrateur seul, motif de 20 caractères au moins écrit au journal.** Le tableur ne peut pas exécuter une formule glissée dans une cellule (préfixes neutralisés).

### Recette (ADM, suite)
| # | Scénario | Attendu |
|---|---|---|
| ADM37 | Utilisateurs : rôle Voyageur + Stripe prêt + tri nom A→Z | Liste filtrée, total affiché, « Charger la suite » si plus de 50 |
| ADM38 | Utilisateurs : « YAM-… » avec des filtres actifs | Les deux parties du dossier, filtres ignorés |
| ADM39 | Finance : bouton d'export sur Utilisateurs | Absent (données personnelles) ; présent sur Trajets, Billets, À arbitrer → fichier téléchargé, journal « Export CSV » avec les filtres et le nombre de lignes |
| ADM40 | Super admin : export Utilisateurs sans motif / motif court | Bouton « Télécharger » inactif ; avec 20 caractères → fichier avec email et téléphone, journal avec le motif |
| ADM41 | Ouvrir un export dans Excel | Accents corrects ; une cellule commençant par « = » ne s'exécute pas |
| ADM42 | Trajets : origine « Paris », départ du 1er au 30, « masquage proposé » | Liste et export cohérents (mêmes filtres) ; le CSV n'a pas d'email |
| ADM43 | Billets : « déposé il y a + de 3 j » | Seuls les billets anciens ; export identique |
| ADM44 | À arbitrer : « décidables maintenant » | Seuls les dossiers tranchables ; compteurs de la file entière inchangés |

# F-PR1 — se retrouver, pas seulement s'écrire

## Le besoin
Après l'acceptation, deux inconnus doivent se retrouver deux fois : pour la remise et pour la livraison. Souvent dans un aéroport, parfois sans données mobiles à l'arrivée. Un fil de discussion seul transfère toute la charge sur eux et produit vingt messages pour fixer un rendez-vous. Yamba structure d'abord le rendez-vous, garde le fil pour le reste, et ouvre le téléphone au bon moment.

### Règles de gestion (FCH)
- **RG-FCH-01 — Un fil par deal, ouvert à l'acceptation.** Avant, la demande porte déjà un message. Un tiers n'y accède jamais.
- **RG-FCH-02 — Le rendez-vous est un objet, pas une phrase** : lieu, créneau, proposé par l'un, accepté par l'autre. Une nouvelle proposition du même type remplace la précédente. On n'accepte pas sa propre proposition. Chaque geste laisse une trace dans le fil.
- **RG-FCH-03 — Un créneau se propose au moins 30 minutes à l'avance**, au plus 90 jours, et dure au maximum 12 heures.
- **RG-FCH-04 — Le code de livraison ne s'écrit jamais** : un message qui le contient est refusé, avec l'explication. Se donne en main propre, jamais par écrit.
- **RG-FCH-05 — Les coordonnées sont repérées, jamais bloquées** : le message part, il est signalé pour l'équipe.
- **RG-FCH-06 — Le numéro de l'autre partie s'ouvre au plus tôt deux heures avant le rendez-vous de remise** (à défaut, avant le départ du trajet), une seule fois, et la révélation est écrite dans le fil.
- **RG-FCH-07 — Pendant un litige, le fil passe en lecture seule** : les échanges passent par la médiation. Après la fin du deal, on peut encore écrire 14 jours, puis le fil reste consultable.
- **RG-FCH-08 — Des réponses rapides sont proposées dans la langue du lecteur** : les mêmes idées existent en français et en anglais.

### Recette (FCH) — `seed-deals.ts` pose un fil sur le deal accepté Paris → Brazzaville
| # | Scénario | Attendu |
|---|---|---|
| FCH01 | Expéditeur `pauline`, ouvrir le fil du deal accepté | Deux messages et une proposition de rendez-vous du Voyageur au terminal 2E |
| FCH02 | Accepter la proposition | Rendez-vous accepté, trace dans le fil ; le Voyageur ne peut pas accepter sa propre proposition (400) |
| FCH03 | Écrire « le code est 742891 » sur un deal pris en charge | Refus 400 avec le motif : le code se donne en main propre |
| FCH04 | Écrire « appelle-moi au 06 12 34 56 78 » | Message envoyé, signalé pour l'équipe |
| FCH05 | Demander le numéro plus de deux heures avant le rendez-vous | Refus, avec l'heure d'ouverture ; après cette heure, le numéro s'affiche et le fil le note |
| FCH06 | Un tiers tente d'ouvrir le fil | 403, pas 404 |
| FCH07 | Fil d'un deal en litige | Lecture possible, écriture refusée |
| FCH08 | Fil d'un deal terminé depuis plus de 14 jours | Lecture seule, date de fermeture affichée |
| FCH09 | Réponses rapides en anglais | Mêmes clés, textes traduits |
| FCH10 | Redpanda arrêté, écrire un message | Le message part, l'événement attend ; au redémarrage il est publié, aucun message perdu, aucun événement parqué |
# C-PR6b — être prévenu avant que ça déborde

### Règles de gestion (ALR)
- **RG-ALR-01 — Neuf règles** *(seuils réglables depuis D62, valeurs d'origine ci-dessous)* : versement en échec depuis plus de 48 h ; litige tranchable sans décision depuis plus de 72 h ; retenue conservée depuis plus de 7 jours ; transfert renversé sans décision depuis plus de 48 h ; événement bloqué après 10 tentatives ; relais en retard de plus de 15 minutes ; emails en échec sur 24 h ; aucun trajet publié depuis 7 jours ; moins de 30 % d'acceptation sur 7 jours (au moins 5 demandes).
- **RG-ALR-02 — Une alerte n'a pas d'état** : elle s'affiche en tête de l'accueil admin tant que sa cause existe, avec un lien vers la file où agir, et disparaît d'elle-même.
- **RG-ALR-03 — Le support reçoit un email à la première apparition d'une règle dans la journée**, jamais plus d'une fois par règle et par jour. Le récapitulatif quotidien « argent à surveiller » continue.
- **RG-ALR-04 — Les seuils sont affichés dans la réponse.** *(Révisée le 06/09/2026 : ils étaient versionnés dans le code ; ils sont **réglables** depuis D62, groupe « Alertes d'exploitation » de la page Paramètres. Les identifiants de règle gardent leur seuil d'origine dans leur nom — `PAYOUT_FAILED_48H` — même après un changement de valeur.)*

### Recette (ALR)
| # | Scénario | Attendu |
|---|---|---|
| ALR01 | Accueil admin après le seed | Bandeau « Alertes de seuil » : au moins « Versements en échec depuis plus de 48 h » (`bzv-completed-blocked`, terminé il y a 3 j) et « Transferts renversés sans décision » ; chaque ligne mène à la file concernée |
| ALR02 | Relancer le versement en échec (Fake → envoyé), revenir à l'accueil | L'alerte a disparu |
| ALR03 | Couper Redpanda (ou le relais), créer une réservation, attendre 16 min | « Relais outbox en retard » ; la relancer fait disparaître l'alerte |
| ALR04 | Cron horaire (à h+5) avec SMTP configuré | Un seul email « Yamba — n alerte(s) » listant les règles nouvelles ; à l'heure suivante, rien tant qu'aucune règle nouvelle n'apparaît |
| ALR05 | Le lendemain, même alerte toujours active | Un nouvel email (une fois par jour) |
| ALR06 | `OPS_ALERTS_CRON_ENABLED=false` | Log « Ops alerts cron disabled » ; l'accueil continue d'afficher les alertes |

# F-PR2 — la messagerie, côté membres

### Règles de gestion (FCH, suite)
- **RG-FCH-09 — La messagerie vit dans le tableau de bord** : la liste des conversations à gauche, le fil à droite, une seule colonne sur mobile.
- **RG-FCH-10 — La bulle du header compte les conversations non lues**, pas les messages : ce qui compte est le nombre d'échanges qui attendent une réponse.
- **RG-FCH-11 — Le fil s'actualise tout seul** pendant qu'on le lit, et s'arrête quand l'onglet passe en arrière-plan.
- **RG-FCH-12 — Quand l'écriture est fermée, l'écran dit pourquoi** : litige en cours, ou fenêtre de quatorze jours écoulée.
- **RG-FCH-13 — Le destinataire reçoit une notification dans l'application dès qu'un message arrive** ; l'email de relance des messages non lus arrive avec le lot suivant.

### Recette (FCH, suite)
| # | Scénario | Attendu |
|---|---|---|
| FCH11 | Se connecter en `pauline`, ouvrir Tableau de bord puis Messages | Le fil seedé apparaît avec le Voyageur, le corridor, le dernier message et le rendez-vous proposé |
| FCH12 | Ouvrir le fil | Deux messages groupés par jour, le panneau « Rendez-vous » en haut avec « À confirmer par vous » |
| FCH13 | Accepter le rendez-vous | Le panneau passe en « Confirmé », une ligne apparaît dans le fil |
| FCH14 | Écrire un message, puis regarder l'autre compte | Le message part ; côté Voyageur, la bulle du header s'incrémente et une notification arrive dans la boîte |
| FCH15 | Utiliser une réponse rapide, changer la langue en anglais | Le texte part comme un message ordinaire ; en anglais, les mêmes propositions sont traduites |
| FCH16 | Écrire « le code est 742891 » | Refus affiché sous la saisie, avec l'explication ; le message n'est pas envoyé |

---

# F-PR2b — les écrans de deal mènent à la conversation

## Le besoin
La messagerie existait, mais rien n'y menait depuis les écrans où l'on en a besoin : les boutons « Message » et « Appeler » des écrans de deal, dessinés dès les lots B3/B4, ne faisaient rien. Un Voyageur qui vient d'accepter un colis doit pouvoir écrire à l'Expéditeur depuis la page du deal, en un geste.

### Règles de gestion (FCH, suite)
- **RG-FCH-14 — Chaque écran de deal mène à la conversation du deal** : « Message » ouvre le fil (ou le crée) et l'affiche, quel que soit le rôle et l'étape (accepté, remise, en transit, livraison, suivi).
- **RG-FCH-15 — « Appeler » ne compose jamais un numéro depuis l'écran de deal** : il ouvre la conversation en mettant le numéro en avant s'il est révélé, ou en expliquant quand il le sera (deux heures avant le rendez-vous confirmé ou le départ). La règle de révélation ne se contourne pas par un bouton.
- **RG-FCH-16 — Tant que le deal n'est pas accepté, le bouton explique** que la conversation s'ouvrira à l'acceptation, et l'utilisateur reste sur sa page.

### Recette (FCH, suite)
| # | Scénario | Attendu |
|---|---|---|
| FCH17 | En `pauline`, ouvrir le tracker du deal `bzv-accepted`, cliquer « Envoyer un message » | La messagerie s'ouvre directement sur le fil du deal, l'URL porte `?conversation=` |
| FCH18 | En Voyageur, ouvrir le deal accepté, cliquer « Appeler » | Le fil s'ouvre avec un bandeau ambre : « Voir le numéro » si la fenêtre est ouverte, sinon l'heure d'ouverture ou l'invitation à confirmer un rendez-vous |
| FCH19 | Une fois le numéro révélé, refaire « Appeler » | Le bandeau montre le numéro, cliquable sur mobile (`tel:`) |

---

# F-PR3 — relance, modération et durée de vie de la messagerie

## Le besoin
Un message non lu doit finir par atteindre son destinataire même s'il n'a pas l'application ouverte ; le support doit pouvoir lire une conversation quand un dossier l'exige, et être alerté quand un membre signale un propos ; et une conversation ne doit pas vivre éternellement.

### Règles de gestion (FCH, suite)
- **RG-FCH-17 — Un message non lu depuis quinze minutes déclenche un email de relance à son destinataire**, au plus un par heure et par conversation, jamais deux fois pour le même message, jamais pour l'auteur ni pour un message automatique.
- **RG-FCH-18 — L'email de relance ne cite jamais le message** : il dit qui a écrit, sur quel trajet, et mène à la conversation.
- **RG-FCH-19 — Un membre peut signaler un message texte de l'autre partie**, une seule fois par message, avec un motif (sortie de Yamba, arnaque, propos déplacés, autre) et des précisions.
- **RG-FCH-20 — Le support et le médiateur peuvent lire une conversation entière depuis un dossier** ; chaque lecture est journalisée ; le numéro de téléphone n'y apparaît jamais, seules les révélations sont tracées.
- **RG-FCH-21 — Un signalement se traite** (« Traité » ou « Sans suite », avec une note) ; la décision est journalisée et un signalement traité ne se retraite pas.
- **RG-FCH-22 — Une conversation est effacée un an après la fin du deal** ou la dernière activité du fil, la plus tardive des deux ; un deal en cours ou en litige n'est jamais purgé ; les signalements survivent à la purge.

### Recette (FCH, suite)
| # | Scénario | Attendu |
|---|---|---|
| FCH20 | En Voyageur (`thomas`), écrire à `pauline` ; ne pas ouvrir le fil côté `pauline` ; attendre 15 à 20 min (cron 5 min, SMTP configuré) | `pauline` reçoit un email « Thomas t'a écrit à propos de Brazzaville → Paris » sans le texte du message, avec un bouton vers le fil |
| FCH21 | Ouvrir le fil côté `pauline` avant les 15 minutes | Aucun email |
| FCH22 | Après l'email, laisser 30 min sans lire, puis Thomas écrit encore | Pas de second email avant une heure après le premier |
| FCH23 | En `pauline`, survoler le message du Voyageur, cliquer le drapeau, choisir « Veut sortir de Yamba », envoyer | « Merci, le signalement est transmis » ; second envoi sur le même message → « Tu as déjà signalé ce message » |
| FCH24 | Admin SUPPORT : accueil | Tuile « Messages signalés » ≥ 1 (le seed en crée un) ; menu « Signalements » ; la file montre le message, le motif, l'auteur |
| FCH25 | Cliquer « Lire la conversation » | Le fil entier, les noms, le rendez-vous, « Personne n'a encore vu le numéro » ; le Journal porte « Conversation consultée » |
| FCH26 | Traiter le signalement avec une note, puis relire la file | Il disparaît de « à traiter », apparaît dans « traité » ; le Journal porte « Message signalé traité » avec la note ; admin FINANCE : ni menu ni tuile |

---

# Fix recette messagerie (#174)

## Le besoin
Première recette de la messagerie sur `dev` : la page des messages ne s'ouvrait pas (erreur de catalogue de traductions) et le service ne démarrait pas (dossier manquant au build). Aucune règle métier nouvelle ; deux lignes de recette pour ne plus repartir sans les vérifier.

### Recette (FCH, suite)
| # | Scénario | Attendu |
|---|---|---|
| FCH31 | Après `npm run dev`, ouvrir `/fr/dashboard/messages` puis `/en/dashboard/messages` | La page s'affiche dans les deux langues, aucun `INVALID_KEY` dans la console |
| FCH32 | Dans le terminal Nx, vérifier la ligne `message-service:build` | ✔ (jamais ✖) et `GET /api/messages/conversations` répond 200 dans le gateway |

---

# F-PR3b — la réponse rapide se relit avant de partir (A142)

## Le besoin
En recette, choisir une réponse rapide envoyait le message aussitôt : un clic sur la mauvaise puce, et le message était parti. Le membre doit rester maître du dernier geste. La question de la suppression d'un message envoyé (« pour moi » / « pour tout le monde ») a été posée en même temps et tranchée : non retenue, le fil est une pièce du dossier de médiation.

### Règles de gestion (FCH, suite)
- **RG-FCH-23 — Aucun message ne part sans un geste d'envoi explicite** : une réponse rapide remplit la zone de saisie (et lui donne le focus) ; le membre relit, modifie s'il veut, puis envoie par le bouton ou la touche Entrée.
- **RG-FCH-24 — Un message envoyé ne se supprime pas**, ni pour soi ni pour l'autre partie : ce qui a été écrit reste lisible par les deux membres, le support et la médiation. Si un retrait est un jour introduit, il sera limité à deux minutes, en effacement logique, sans jamais retirer le texte au dossier (A142).

### Recette (FCH, suite)
| # | Scénario | Attendu |
|---|---|---|
| FCH27 | Dans un fil ouvert, cliquer une réponse rapide | Le texte apparaît dans la zone de saisie, le curseur y est, rien n'est envoyé ; le compteur de l'autre partie ne bouge pas |
| FCH28 | Modifier le texte proposé puis Entrée (ou le bouton) | Le message modifié part ; la zone se vide |
| FCH29 | Cliquer une réponse rapide alors que la zone contient déjà un brouillon | Le brouillon est remplacé par la réponse rapide (pas concaténé) |
| FCH30 | Sur téléphone (ou fenêtre < 1024 px), ouvrir un fil où l'on a écrit | Ses propres bulles (mango, à droite) sont visibles ; le titre du rendez-vous passe à la ligne ; le bouton « Voir le numéro » est dans l'écran ; rien ne déborde à droite |

---

# C-PR8a — les paramètres de la plateforme (D62)

## Le besoin
Le jalon 2 dit « Telama peut ajuster un paramètre seul ». Jusqu'ici, la commission, les planchers, les fenêtres d'annulation et de notation, les délais de la messagerie et les seuils d'alerte étaient des constantes dans le code : chaque réglage était un déploiement. Le back-office doit permettre de régler ce qui est un curseur métier, avec des explications qui évitent les erreurs, sans jamais exposer ce qui protège la plateforme, et sans faux boutons.

### Règles de gestion (PAR)
- **RG-PAR-01 — Trois classes de paramètres.** A : réglable en ligne (les curseurs métier lus par le code et figés dans un snapshot). B : visible dans l'admin mais modifiable par déploiement seulement (sessions, blocages OTP / 2FA / code de livraison, longueurs de motif). C : absent de la page tant que le code ne le lit pas. Un curseur n'existe que si le code le lit.
- **RG-PAR-02 — Deux portées.** Métier (commission, planchers, coefficients, Garantie, annulation, notation, litige, réputation, fenêtres du fil) : super administrateur seul. Exploitation (seuils d'alerte, relance email, conservation des conversations, documents) : profil Exploitation ou super administrateur. La lecture est ouverte à tous les profils.
- **RG-PAR-03 — Les bornes et la cohérence sont refusées par le serveur**, quel que soit le profil : commission 5 à 20 %, plancher 1 à 10 €, S ≤ M ≤ L, plafond de Garantie ≥ prime, niveau top ≥ niveau confirmé, intervalle de relance ≥ délai de relance.
- **RG-PAR-04 — Chaque modification porte un motif de 20 caractères au moins**, s'écrit au journal clé par clé (avant, après, motif, version), et est annoncée par email à tous les super administrateurs. Rien ne se change en silence.
- **RG-PAR-05 — Jamais rétroactif.** Une réservation garde le prix figé à sa création ; un litige ouvert garde son échéance calculée ; le prix comparable d'un trajet déjà publié se recalcule par script.
- **RG-PAR-06 — Le défaut est la valeur du code.** Remettre par défaut, clé par clé ou globalement, est une modification comme une autre (diff affiché, motif, journal, email). Une base de paramètres vide ou illisible reproduit exactement le comportement d'origine.
- **RG-PAR-07 — Une modification se voit dans les 30 secondes** sur tous les services ; deux administrateurs qui écrivent en même temps : le second relit (verrou de version).
- **RG-PAR-08 — Le wizard de réservation calcule avec les valeurs du serveur** ; si un paramètre change entre l'affichage et le paiement, le total attendu ne correspond plus et l'Expéditeur revoit le prix.
- **RG-PAR-09 — Le profil Exploitation** règle les paramètres d'exploitation, lit les indicateurs, et ne touche jamais un paramètre d'argent ni un compte.
- **RG-PAR-10 — Les paramètres qui figurent dans les CGU** (retenue et fenêtre d'annulation, prime et plafond de Garantie, commission, fenêtre de notation) sont marqués : la page prévient qu'il faut mettre le texte à jour.

### Recette (PAR)
| # | Scénario | Attendu |
|---|---|---|
| PAR1 | Super administrateur : menu « Paramètres » | Neuf groupes, chaque ligne avec valeur en vigueur, défaut, portée ; tout est « par défaut » sur une base neuve (version 0) |
| PAR2 | Cliquer le libellé « Commission Yamba » | Panneau d'explication : texte, exemple, bornes, services lecteurs, mention CGU |
| PAR3 | Saisir 15 pour la commission, 4 € pour le plancher | Panneau « À valider » avec le diff (12 % → 15 %, 3,00 € → 4,00 €) et l'aperçu chiffré ; bouton inactif tant que le motif fait moins de 20 caractères |
| PAR4 | Enregistrer avec un motif | « 2 paramètre(s) modifié(s) — version 1 » ; Journal : deux lignes `SETTING_CHANGED` (avant / après / motif) ; chaque super administrateur reçoit l'email « Paramètres de la plateforme modifiés » ; l'accueil admin affiche « Paramètres modifiés le … » |
| PAR5 | Saisir 25 % de commission | Refus 400 « entre 5 et 20 » ; rien n'est écrit |
| PAR6 | Mettre S = 1,5 avec M = 1,1 | Refus 400 « S ≤ M ≤ L » ; rien n'est écrit |
| PAR7 | Deux onglets : modifier dans l'un, puis dans l'autre sans recharger | Le second reçoit 409, la page se recharge, la modification est à refaire |
| PAR8 | Compte OPS (`grant-admin.ts <email> --role OPS`) : page Paramètres | Les lignes métier sont en lecture seule (« super administrateur seul ») ; le seuil « Relais en retard depuis » est modifiable ; enregistrer → version +1, journal |
| PAR9 | Compte FINANCE : page Paramètres | Visible, aucune saisie possible |
| PAR10 | « Tout réinitialiser » | La liste exacte des clés qui vont changer, motif, confirmation ; Journal : `SETTINGS_RESET` par clé ; « toutes les valeurs sont celles par défaut » |
| PAR11 | Commission à 15 % ; côté membre, ouvrir le wizard sur un trajet au kilo | Le récapitulatif affiche 15 % (le total change) ; `GET /api/trips/pricing/params` répond `commissionPct: 15, version: n` |
| PAR12 | Relance messagerie à 5 min / intervalle 10 min ; envoyer un message et ne pas le lire | L'email de relance part entre 5 et 10 min (cron 5 min) au lieu de 15–20 |

---

# C-PR8b — mes données : télécharger, supprimer, être oublié (D63)

## Le besoin
Le règlement donne à chaque membre le droit de récupérer ses données et de faire effacer son compte ; Yamba doit y répondre dans le mois, avec une preuve. Mais un compte n'est pas une page blanche : il porte des réservations payées, des litiges, des avis et des messages qui appartiennent aussi à d'autres. Et le destinataire d'un colis, qui n'a jamais eu de compte, ne doit pas rester dans la base indéfiniment.

### Règles de gestion (RGP)
- **RG-RGP-01 — Un geste sensible se confirme par un code reçu par email** (export, suppression), valable dix minutes, avec les mêmes blocages progressifs qu'un code d'inscription. Il marche pour tous les comptes, avec ou sans mot de passe.
- **RG-RGP-02 — Le membre télécharge un fichier de ce qui lui appartient** : profil, adresses, consentements, préférences, trajets, réservations (son rôle et ses montants), avis donnés et avis reçus révélés, messages écrits, rendez-vous, révélations de numéro, alertes, favoris, abonnements, notifications, signalements faits. Jamais les coordonnées de l'autre partie, jamais le code de livraison, jamais les signalements qui le visent ni les dossiers de médiation. Une fois par 24 heures.
- **RG-RGP-03 — La suppression est immédiate et irréversible**, après le code et le mot SUPPRIMER tapé. Elle est refusée tant qu'un deal vit (accepté, en transit, livré, en litige), qu'une demande attend une réponse, qu'un versement est dû ou en échec, qu'une retenue est en médiation, qu'un trajet est publié ou en pause, ou que le compte porte un profil administrateur. Les motifs sont dits au membre.
- **RG-RGP-04 — Supprimer, c'est anonymiser sans casser le dossier** : identité, coordonnées, mot de passe, date de naissance, adresses, avatar, connexions Google, alertes, favoris, abonnements, notifications et justificatifs sont effacés ; les réservations, litiges, avis, messages, rendez-vous, signalements et le journal admin restent, l'auteur devenant « Membre supprimé ». Le compte Stripe Connect n'est pas supprimé par Yamba (obligations comptables) ; son identifiant est conservé à part, sans nom.
- **RG-RGP-05 — Après la suppression, plus rien ne part** : aucune session, aucun email, aucune relance. Un email de confirmation, sans lien ni code, est envoyé à l'ancienne adresse.
- **RG-RGP-06 — Le destinataire d'un colis est oublié 30 jours après la fin du deal** (nom, téléphone, email effacés de la réservation), jamais avant : un litige ou une preuve de remise peut en avoir besoin. Le délai est un paramètre d'exploitation.
- **RG-RGP-07 — Chaque demande est inscrite au registre** (export ou effacement, par le membre ou par l'admin, faite ou refusée avec ses motifs, date, adresse IP) : c'est la preuve du délai légal.
- **RG-RGP-08 — Le profil Données personnelles** lit le registre, efface un compte à la demande d'un membre reçue par email (motif au journal, mêmes refus) et fait l'export nominatif (au lieu du super administrateur seul, A143). Il se confie comme un super administrateur. Personne n'efface son propre compte depuis le back-office.
- **RG-RGP-09 — Le membre choisit de ne plus recevoir la relance email** des messages non lus (bascule dans Sécurité) ; la notification in-app reste.

### Recette (RGP)
| # | Scénario | Attendu |
|---|---|---|
| RGP1 | Membre : Sécurité → « Télécharger mes données » → « M'envoyer le code » | Email « Ton code de confirmation Yamba » ; saisir le code → un fichier `yamba-mes-donnees-<date>.json` se télécharge |
| RGP2 | Ouvrir le fichier | `format: yamba-data-export/1` ; ses réservations avec `role` ; côté Voyageur aucune clé `recipient` ; aucun `deliveryCode` ; ses messages seulement |
| RGP3 | Recommencer dans l'heure | Refus « One export per 24 hours » |
| RGP4 | Membre avec un deal accepté : « Supprimer mon compte » | Bandeau ambre « Impossible pour l'instant » avec « Un deal est en cours » ; pas de saisie de code |
| RGP5 | Membre sans deal vivant : code + SUPPRIMER | Déconnexion immédiate, retour à l'accueil ; la connexion avec l'ancien email/mot de passe échoue ; email « Ton compte Yamba a été supprimé » |
| RGP6 | Admin : fiche du membre effacé | Nom « Membre supprimé », email `erased+…@anonymised.invalid`, aucune adresse ni justificatif ; ses deals toujours listés |
| RGP7 | L'autre partie ouvre la conversation du deal | Le fil est intact, la contrepartie s'affiche « Membre supprimé » ; « Voir le numéro » n'a plus de numéro à montrer |
| RGP8 | Admin PRIVACY (`grant-admin.ts <email> --role PRIVACY`) : menu « Données personnelles » | Registre avec l'export (faite), l'effacement refusé (deal en cours) et l'effacement fait ; Journal : « Registre RGPD consulté » |
| RGP9 | PRIVACY : fiche d'un membre, carte « Effacer ce compte (RGPD) », motif + EFFACER | Effacé ; Journal « Compte effacé (RGPD) » avec le motif ; registre : canal « par l'admin (Prénom I.) » |
| RGP10 | PRIVACY : Utilisateurs → export nominatif | Autorisé (A143), motif au journal ; FINANCE : refusé |
| RGP11 | Sécurité → bascule « Relance par email » désactivée ; recevoir un message et ne pas le lire 20 min | Aucun email de relance ; la notification in-app est là |
| RGP12 | `seed-deals.ts` puis passer `privacy.recipientRetentionDays` à 7 j et lancer le cron (ou attendre 03:40) | Les deals terminés depuis plus de 7 j ont `recipient` = « — / — / +00000000000 » et `recipientRedactedAt` ; les deals vivants sont intacts |

---

# C-PR8c — voir une panne avant l'utilisateur, fermer proprement, ne rien garder pour rien (D64)

## Le besoin
Le jalon 2 dit « voir une erreur avant l'utilisateur » et « opérer seul ». Il manquait trois choses : savoir en un coup d'œil si les services et leurs crons vivent, pouvoir fermer la plateforme proprement le temps d'une intervention (sans couper la lecture ni le back-office), et enfin chiffrer ce qu'on garde et combien de temps.

### Règles de gestion (MNT)
- **RG-MNT-01 — Deux interrupteurs de maintenance.** L'état planifié se règle dans l'admin (profil Exploitation ou super administrateur, motif au journal, email aux super administrateurs) ; l'environnement du gateway l'emporte le jour où la base elle-même est en panne.
- **RG-MNT-02 — La maintenance est une lecture seule.** Les membres consultent, rien ne s'écrit (réservation, publication, message : refus « réessaie dans quelques minutes ») ; la connexion et le back-office restent ouverts pour pouvoir la lever.
- **RG-MNT-03 — Une maintenance s'annonce.** Une date d'annonce affiche un bandeau sur les deux fronts avant la coupure, sans rien bloquer.
- **RG-MNT-04 — Chaque service dit s'il est en forme** : joignable, base et Redis accessibles, version, démarré depuis. Un service qui répond « dégradé » est vivant mais à surveiller.
- **RG-MNT-05 — Un cron laisse une trace de chaque passage** (quand, combien de temps, ce qu'il a fait, ou l'erreur). Un cron sans battement depuis deux fois son intervalle est signalé « en retard ».
- **RG-MNT-06 — La page d'état n'est pas une supervision.** Elle répond à « est-ce nous, et où » quand on l'a sous les yeux ; un moniteur externe reste nécessaire avant le lancement pour être prévenu quand personne ne regarde.
- **RG-MNT-07 — Conservation chiffrée** : notifications in-app 1 an, traces d'emails 1 an, événements consommés 90 jours, événements d'outbox publiés 90 jours (jamais un événement parqué), conversations 1 an (D61), tiers destinataire 30 jours (D63), journal admin jamais. Toutes réglables par le profil Exploitation.

### Recette (MNT)
| # | Scénario | Attendu |
|---|---|---|
| MNT1 | Admin : menu « État des services » | Six cartes vertes (gateway, auth, trip, deal, notification, message) avec Mongo et Redis « ✓ », version, démarré depuis ; outbox et emails 24 h ; relu toutes les 30 s |
| MNT2 | Arrêter le message-service, attendre 30 s | Sa carte passe rouge « Injoignable », le bandeau du haut liste le service |
| MNT3 | Couper Redis, attendre 30 s | Les cartes passent ambre « Dégradé » avec « ✗ redis » |
| MNT4 | Après un passage de cron (ex. relance à H:00 ou H:05) | Ligne dans « Crons — dernier battement » avec la durée et le résumé (« 0 relance(s), 0 échec ») |
| MNT5 | OPS : annoncer une maintenance pour dans 1 h avec un message FR/EN et un motif | Les deux fronts affichent le bandeau ambre avec la date et le message ; rien n'est bloqué ; Journal « État de maintenance modifié » ; email aux super administrateurs |
| MNT6 | OPS : activer la lecture seule | Bandeau rouge côté membres ; un membre peut chercher et lire un fil, mais réserver / envoyer un message répond « La plateforme est en maintenance » (503) ; la connexion marche ; l'admin fonctionne |
| MNT7 | Lever la maintenance | Écritures possibles dans les 10 s, bandeau disparu |
| MNT8 | `MAINTENANCE_MODE=on` dans l'environnement du gateway, redémarrer le gateway | Lecture seule immédiate, badge « forcée par l'environnement » sur la page d'état, l'admin ne peut pas la lever depuis la page |
| MNT9 | FINANCE : page « État des services » | Visible ; l'éditeur de maintenance dit « Profil Exploitation ou super administrateur pour modifier » |
| MNT10 | Paramètres : `retention.notificationsDays` à 30, puis lancer le cron du notification-service (03:50) | Les notifications de plus de 30 jours disparaissent ; les événements d'outbox parqués sont intacts ; battement « retention » avec les trois compteurs |

---

# D35 — un fournisseur d'email, et savoir quand un email n'arrive pas

## Le besoin
Jusqu'ici Yamba envoyait ses emails par un serveur SMTP nu (Gmail en recette) et n'apprenait jamais qu'une adresse était morte ou qu'un membre s'était plaint : on continuait d'écrire dans le vide, au détriment de la réputation d'envoi. Pour le lancement, il faut un fournisseur transactionnel qui livre, qui dit ce qu'il advient de chaque email, et une règle pour cesser d'écrire à qui ne veut plus ou ne peut plus lire.

### Règles de gestion (EML)
- **RG-EML-01 — Un fournisseur derrière une interface** : Resend en production (Europe), un serveur SMTP si l'entreprise en impose un, un faux en développement et en tests. Le faux est refusé en production : la plateforme ne démarre pas sans fournisseur réel.
- **RG-EML-02 — Chaque email envoyé garde l'identifiant du fournisseur** et une clé d'idempotence : un événement rejoué n'envoie jamais deux fois.
- **RG-EML-03 — Le fournisseur nous dit ce qu'il advient** : livré, rebondi, plainte. Un message signé et daté ; un message non signé ou de plus de cinq minutes est refusé ; un message inconnu ou déjà appliqué est accepté sans effet.
- **RG-EML-04 — Un rebond dur ou une plainte met l'adresse sur la liste de suppression** : plus aucun email ne part vers ce compte (notifications de deal, relance de messages, alertes route, versements, sanctions), la notification in-app continue. Un rebond transitoire (boîte pleine) ne supprime rien.
- **RG-EML-05 — Le support lève une suppression** après correction de l'adresse, geste journalisé. Une adresse supprimée se voit sur la fiche du membre avec son motif.
- **RG-EML-06 — Les rebonds comptent dans l'alerte « emails en échec »** (D59) : une vague de rebonds est un incident, pas un bruit.
- **RG-EML-07 — En recette, les emails se lisent dans Mailpit**, jamais sur une vraie boîte.

### Recette (EML)
| # | Scénario | Attendu |
|---|---|---|
| EML1 | `docker compose up -d`, `EMAIL_PROVIDER=smtp`, `SMTP_HOST=localhost`, `SMTP_PORT=1025` ; s'inscrire | Le code OTP apparaît dans http://localhost:8026 |
| EML2 | Sans variable email, en développement, accepter un deal | Le service log « [email:fake] → … » ; `EmailDelivery` en SENT avec `provider: FAKE` |
| EML3 | `NODE_ENV=production` sans `RESEND_API_KEY` ni `SMTP_HOST` | Le service refuse de démarrer (« FAKE provider is refused in production ») |
| EML4 | `EMAIL_PROVIDER=resend` avec une clé de test ; accepter un deal | L'email arrive à l'adresse du compte Resend ; `EmailDelivery` porte `provider: RESEND` et `providerMessageId` |
| EML5 | Depuis le tableau Resend, rejouer le webhook `email.delivered` | `EmailDelivery` passe DELIVERED avec `deliveredAt` ; rejouer une seconde fois → 200 sans changement |
| EML6 | Envoyer à `bounced@resend.dev` (adresse de test) | Webhook `email.bounced` : trace BOUNCED, `User.emailSuppressedAt` posé, fiche admin avec le bandeau ambre « rebond dur » |
| EML7 | Relancer un message non lu vers ce membre | Aucun email ; la notification in-app est là |
| EML8 | Fiche admin (SUPPORT) : « Lever (adresse corrigée) » | Bandeau disparu, Journal « Suppression d'adresse levée », les emails repartent |

---

# D65 — mes appareils, mon mot de passe, mon adresse (solde D27)

## Le besoin
Un membre doit voir où son compte est connecté, couper un appareil qu'il ne reconnaît pas, et changer son mot de passe ou son adresse sans passer par le support — mais un geste aussi sensible ne doit jamais être possible à quelqu'un qui aurait simplement trouvé une session ouverte. D27 l'avait décidé (sudo, visibilité des sessions) ; l'écran Sécurité était encore une maquette.

### Règles de gestion (SES)
- **RG-SES-01 — Un geste sensible exige un code reçu par email**, même en session active : changer le mot de passe, changer l'adresse, ouvrir le tableau de bord Stripe (IBAN), télécharger ses données, supprimer son compte. Le code ouvre une fenêtre de 15 minutes sur cet appareil seulement.
- **RG-SES-02 — Le membre voit ses appareils** : navigateur et système, dernière activité, adresse IP, « connexion mémorisée », celui en cours. Il en déconnecte un, ou tous les autres. Un appareil déconnecté doit se reconnecter.
- **RG-SES-03 — Changer de mot de passe ferme tous les autres appareils** et envoie un email de confirmation. Le nouveau mot de passe respecte les règles de force et diffère de l'actuel. Un compte créé avec Google peut se donner un mot de passe.
- **RG-SES-04 — Changer d'adresse se fait en deux temps** : la nouvelle adresse reçoit un code (valable 10 minutes), la confirmation applique le changement, ferme les autres appareils et prévient l'ancienne adresse. Une adresse déjà utilisée par un autre compte est refusée. La connexion Google, si elle existe, continue de fonctionner.
- **RG-SES-05 — Les appareils connectés avant ce lot** apparaissent « Appareil inconnu » jusqu'à leur prochaine connexion.

### Recette (SES)
| # | Scénario | Attendu |
|---|---|---|
| SES1 | Sécurité → « Appareils connectés » | Cet appareil est listé (navigateur · système, dernière activité, « cet appareil ») |
| SES2 | Se connecter depuis un second navigateur, revenir sur le premier | Deux appareils ; « Déconnecter » sur le second → il est renvoyé à la connexion à sa prochaine action |
| SES3 | « Déconnecter les autres appareils » | Message « n appareil(s) déconnecté(s) » ; seul cet appareil reste |
| SES4 | Mot de passe → « Changer » sans code | La porte s'ouvre : « M'envoyer le code » ; email « Ton code de confirmation Yamba » ; le code accepté ouvre la fenêtre et le changement passe |
| SES5 | Dans les 15 minutes, changer l'adresse email | Aucun nouveau code demandé (fenêtre ouverte) ; la nouvelle adresse reçoit « Confirme ta nouvelle adresse » |
| SES6 | Saisir le code reçu sur la nouvelle adresse | Adresse changée, `/auth/me` renvoie la nouvelle ; l'ancienne reçoit « L'adresse email de ton compte a changé » ; les autres appareils sont déconnectés |
| SES7 | Demander une adresse déjà prise par un autre compte | Refus « déjà utilisée par un autre compte » |
| SES8 | Mot de passe identique à l'actuel, ou trop faible | Refus explicite (code A51) |
| SES9 | Finances → « Ouvrir Stripe Dashboard » après 15 minutes | La porte s'ouvre ; après le code, le tableau de bord s'ouvre dans un nouvel onglet |
| SES10 | Mes données → « Télécharger » | Même porte ; plus de saisie de code dans le formulaire lui-même |

---

# D66 — mesurer l'usage, avec l'accord du membre (met en œuvre D5)

## Le besoin
Le jalon 2 et le chantier H attendent des chiffres réels : où les visiteurs abandonnent entre la recherche et le paiement, quels corridors sont regardés, combien de trajets publiés aboutissent. Le pilotage admin (D59) donne l'exploitation, pas le funnel. Il faut une mesure d'audience — et elle ne se fait qu'avec l'accord de la personne, sans jamais transmettre qui elle est.

### Règles de gestion (ANA)
- **RG-ANA-01 — Rien ne se mesure sans accord.** Une bannière propose « Accepter » et « Refuser » à égalité, avec un lien vers la politique de confidentialité. Le choix vaut six mois sur l'appareil ; pour un membre, il est écrit sur son compte et tracé (accord et retrait).
- **RG-ANA-02 — Refuser ne coûte rien** : aucun script de mesure n'est chargé, aucune requête ne part, le site fonctionne à l'identique.
- **RG-ANA-03 — Le membre change d'avis quand il veut** dans Sécurité › Mes données ; le retrait est tracé comme l'accord.
- **RG-ANA-04 — Jamais une donnée personnelle** : le membre est désigné par son identifiant technique, jamais par son nom, son email ou son téléphone ; les événements portent des corridors, des montants, des statuts. Le destinataire d'un colis et le code de livraison n'y figurent jamais.
- **RG-ANA-05 — Deux sources, deux usages** : les chiffres d'exploitation (pilotage admin) sont calculés par Yamba ; la mesure d'audience sert aux funnels, à la rétention et aux cohortes. On ne compare pas l'un à l'autre.
- **RG-ANA-06 — Données en Europe** (PostHog Cloud EU), sans enregistrement de session ni carte de chaleur.

### Recette (ANA)
| # | Scénario | Attendu |
|---|---|---|
| ANA1 | Navigateur neuf, `NEXT_PUBLIC_POSTHOG_KEY` posée, ouvrir le site | Bannière « Mesure d'audience » en bas, deux boutons de même poids, lien « En savoir plus » |
| ANA2 | « Refuser » puis naviguer, rechercher | Aucune requête vers `eu.i.posthog.com` (onglet réseau), bannière disparue |
| ANA3 | Vider le stockage, « Accepter », rechercher Paris → Dakar, ouvrir un trajet, commencer une réservation | Requêtes vers PostHog : `$pageview`, `search_performed` (origine, destination, nombre de résultats), `trip_viewed`, `booking_step_viewed` ; aucune propriété ne contient un nom ou un email |
| ANA4 | Se connecter (membre ayant accepté) | `identify` avec l'identifiant du compte uniquement ; le compte porte `analyticsOptIn: true` et une ligne ConsentLog COOKIES |
| ANA5 | Sécurité › Mes données → bascule « Mesure d'audience » désactivée | Plus aucune requête ; le compte passe à `false`, la ligne COOKIES est révoquée |
| ANA6 | Membre ayant accepté, sur un autre appareil neuf | Pas de bannière : le choix du compte est repris |
| ANA7 | Serveur avec `POSTHOG_API_KEY` : accepter un deal dont l'Expéditeur a consenti et le Voyageur non | Un seul événement `booking.accepted` (rôle SHIPPER) chez PostHog ; rejouer l'événement outbox ne crée pas de doublon |
| ANA8 | Sans clé PostHog | Aucune bannière, aucun envoi, aucun log d'erreur |

---

# D67 — le membre tient son profil (chantier E)

## Le besoin
La page publique d'un membre (D28) est lue par les autres avant de réserver ou d'accepter un deal, mais son propriétaire ne pouvait rien y changer : l'écran « Profil » du tableau de bord était une maquette. Le membre doit pouvoir mettre une photo, corriger son nom, se présenter s'il voyage, et décider ce qu'il montre — sans jamais pouvoir se faire passer pour un autre ni casser les liens vers sa page.

### Règles de gestion (PRO)
- **RG-PRO-01 — Le membre modifie prénom et nom** (2 à 40 caractères chacun). Son adresse de page (`/u/<slug>`) ne change jamais : les liens partagés restent valides (D28).
- **RG-PRO-02 — Nom affiché et présentation sont réservés aux Voyageurs** : ils décrivent la page Voyageur (présentation de 300 caractères au plus). Un Expéditeur pur n'a pas ces champs.
- **RG-PRO-03 — La date de naissance est privée** : jamais affichée, elle doit être passée et donner 16 ans au moins ; elle pré-remplit l'identité Stripe du Voyageur.
- **RG-PRO-04 — La photo est la sienne** : image de 2 Mo au plus (JPEG, PNG, WebP), hébergée chez Yamba ; une URL étrangère est refusée ; changer ou retirer la photo supprime l'ancien fichier ; l'effacement RGPD la supprime aussi.
- **RG-PRO-05 — Page masquée** : le membre peut rendre sa page invisible ; les autres reçoivent « page introuvable », lui la voit avec la mention « masquée ». Ses trajets publiés restent visibles avec son prénom — masquer sa page n'est pas se cacher d'un deal.
- **RG-PRO-06 — Ville facultative** : le membre choisit d'afficher ou non sa ville sur sa page.
- **RG-PRO-07 — Le membre voit ce que les autres voient** : « Voir mon profil public » ouvre sa page telle qu'elle est servie.

### Recette (PRO)
| # | Scénario | Attendu |
|---|---|---|
| PRO1 | Tableau de bord › Profil, Expéditeur pur | Avatar (initiale), prénom, nom, date de naissance, deux bascules ; pas de « nom affiché » ni de « présentation » |
| PRO2 | Même écran, Voyageur avec page | Champs « nom affiché » et « présentation » (compteur /300) en plus, bouton « Voir mon profil public » |
| PRO3 | Prénom « A » puis Enregistrer | Erreur sous le champ, rien n'est écrit |
| PRO4 | Date de naissance il y a 12 ans | « Il faut avoir 16 ans au moins », rien n'est écrit |
| PRO5 | Ajouter une photo de 3 Mo | « Photo trop lourde », aucune requête serveur ; une photo de 500 Ko → avatar affiché ici, sur la page publique et dans le header |
| PRO6 | Changer la photo puis la retirer | L'ancien fichier n'existe plus chez ImageKit ; l'initiale revient |
| PRO7 | Désactiver « Page publique », ouvrir `/u/<slug>` depuis un autre compte et depuis le sien | Autre compte : « page introuvable » (404) ; soi-même : page avec la mention « masquée » ; un trajet publié reste ouvrable |
| PRO8 | Désactiver « Afficher ma ville » | La ville disparaît de la page publique ; réactiver la remet |

---

# D68 — signaler un trajet ou un membre (micro-PR confiance, lot 1)

## Le besoin
Les règles SIG-01 à SIG-04 existaient depuis D26, la file admin depuis D61 pour les messages, mais un membre qui tombait sur une annonce louche ou un profil douteux cliquait « Signaler » dans le vide. Il faut que le geste existe, qu'il soit signé, qu'il n'ait aucun effet automatique et que le support le voie avec ce qu'il faut pour décider.

### Règles de gestion (SIG, complétées)
- **RG-SIG-05 — Un seul geste, deux cibles** : depuis une annonce ou un profil public, un membre connecté signale avec un motif fermé propre à la cible (annonce : contenu illicite, arnaque, inapproprié, autre ; profil : arnaque, inapproprié, usurpation, autre) et des précisions facultatives. Un visiteur est invité à se connecter : un signalement est toujours signé.
- **RG-SIG-06 — Pas de signalement contre soi-même**, et pas deux signalements ouverts du même auteur sur la même cible. Une cible invisible (annonce supprimée, membre effacé ou page masquée) est « introuvable ».
- **RG-SIG-07 — Accusé de réception, jamais la suite** : l'auteur reçoit un email « merci, on regarde » ; il n'apprend pas la décision, et la personne signalée n'apprend jamais qui l'a signalée.
- **RG-SIG-08 — Revue prioritaire à trois** : à partir de trois signalements ouverts sur une même cible, la ligne est marquée prioritaire dans la file. Aucune sanction automatique : masquer l'annonce ou sanctionner le compte reste une décision du support, journalisée.
- **RG-SIG-09 — Le support décide en deux gestes** : « Traité » quand il a agi, « Sans suite » sinon, avec une note au journal. Un signalement traité ne se retraite pas.
- **RG-PRO-08 (D28) — Les statuts d'un trajet disent son effet** : « En ligne » (visible des Expéditeurs) et « Masqué » (invisible), actions « Masquer » et « Remettre en ligne ».

### Recette (SIG)
| # | Scénario | Attendu |
|---|---|---|
| SIG1 | Visiteur non connecté, annonce publique, « Signaler cette annonce » | Porte « Connecte-toi pour signaler » ; après connexion, retour sur l'annonce |
| SIG2 | Membre connecté, annonce d'un autre, motif « Arnaque suspectée » + précisions, envoyer | « Merci, ton signalement est bien reçu », email « Ton signalement a bien été reçu » dans sa langue ; rien ne change sur l'annonce |
| SIG3 | Même membre, même annonce, signaler à nouveau | « Tu as déjà signalé cet élément » |
| SIG4 | Propriétaire de l'annonce | Aucun bouton « Signaler » sur sa propre annonce ; sur son propre profil non plus |
| SIG5 | Profil public d'un membre, « Signaler ce profil », motif « Usurpation d'identité » | Reçu ; le profil signalé ne voit rien, aucune notification pour lui |
| SIG6 | Admin SUPPORT, `/reports` | Deux files : « Trajets et membres » (corridor cliquable, « publié par … », auteur, motif) et « Messages » ; carte d'accueil « Trajets et membres signalés » |
| SIG7 | Trois membres différents signalent la même annonce | La ligne porte « Prioritaire · 3 ouverts » ; l'annonce reste en ligne tant que le support ne la masque pas |
| SIG8 | « Sans suite » avec une note, puis retenter | Journal `REPORT_REVIEWED` avec la note ; deuxième décision refusée (409) |
| PRO9 | Mes trajets, un trajet publié puis masqué | Badges « En ligne » puis « Masqué », actions « Masquer » / « Remettre en ligne », toasts « Trajet masqué » / « Trajet remis en ligne » (EN : Online / Hidden) |

---

# D69 — la page destinataire (micro-PR confiance, lot 2)

## Le besoin
Le destinataire d'un colis n'a pas de compte : il apprend l'arrivée par l'Expéditeur, souvent par un message improvisé, et Yamba ne lui dit jamais d'où viennent son prénom et son numéro alors que RGP-02 l'exige. Il faut un lien de suivi que l'Expéditeur partage, qui montre la progression sans rien révéler de sensible, qui meurt avec l'effacement du tiers, et qui présente Yamba à quelqu'un qui ne la connaît pas encore.

### Règles de gestion (DES)
- **RG-DES-01 — Un lien par envoi, créé par l'Expéditeur** dès l'acceptation, jusqu'à la fin du deal. Le Voyageur ne le crée pas. Avant l'acceptation ou après une annulation, il n'y a rien à suivre.
- **RG-DES-02 — Le destinataire voit peu** : les prénoms, le prénom et l'initiale du Voyageur, le corridor, les dates, et où en est le colis (pris en charge, récupéré, en route, arrivé, remis, ou annulé). Jamais une adresse, un numéro, le code de livraison, une photo ou un montant.
- **RG-DES-03 — Le lien meurt avec l'effacement** : dès que le tiers est effacé de la réservation (30 jours après la fin, paramètre `privacy.recipientRetentionDays`), le lien répond « plus valide ». Même réponse pour une réservation supprimée ou un lien retiré : on ne distingue pas.
- **RG-DES-04 — Yamba n'envoie rien au destinataire** : l'Expéditeur partage lui-même (WhatsApp vers le numéro qu'il a saisi, SMS, copie). Un SMS sortant par Yamba est une porte.
- **RG-DES-05 — La page dit d'où viennent les données** (RGP-02) : « {Expéditeur} a confié ton prénom et ton numéro à Yamba pour cette livraison, et à personne d'autre », avec le lien vers la politique de confidentialité.
- **RG-DES-06 — La page présente Yamba** : elle se termine par « Toi aussi, envoie ou transporte » vers la recherche et l'inscription Voyageur. Elle n'est pas indexée par les moteurs.
- **RG-VOC-01 (A144) — Un mot par rôle, partout** : Voyageur et Expéditeur en français, Traveler et Shipper en anglais, écrans, emails et messages pré-remplis compris.

### Recette (DES)
| # | Scénario | Attendu |
|---|---|---|
| DES1 | Expéditeur, deal accepté, carte « Partage le suivi à {prénom} », « Copier le message » | Message avec le lien `/track/…` copié ; le même lien au second clic |
| DES2 | « WhatsApp » | WhatsApp s'ouvre sur le numéro saisi à la réservation, message pré-rempli |
| DES3 | Ouvrir le lien dans une fenêtre privée (aucun compte) | Page « Ton colis arrive, {prénom} », corridor, dates, jalon « Colis pris en charge », frise, mention RGP-02, bloc « Toi aussi » |
| DES4 | Voyageur : récupération, puis jalons de transit, puis remise avec le code | La page passe à « récupéré », « en route », « arrivé » (avec le conseil du code), « remis », avec les heures |
| DES5 | Le Voyageur appelle `POST /deals/:id/tracking-link` | 403 ; un deal en attente → 409 `TRACKING_NOT_AVAILABLE` |
| DES6 | Chercher dans la page une adresse, un numéro, le code | Absents de la page et de la réponse API |
| DES7 | Après le cron d'effacement du tiers (ou `recipientRedactedAt` posé à la main) | « Ce lien de suivi n'est plus valide », bloc « Toi aussi » conservé |
| DES8 | Tracker en transit, carte destinataire | Le vrai numéro saisi à la réservation (Appeler / WhatsApp), plus le numéro factice |
| VOC1 | Email « profil actif » d'un Voyageur, parcours de réservation en anglais, Mes trajets | « Voyageur » / « traveler » partout, plus aucun « Tripper », « traveller » ni « transporteur » |

---

# D70 — savoir que Yamba est tombé (moniteur externe)

## Le besoin
La page d'état admin dit comment vont les services à qui la regarde. Personne ne la regarde à 3 h du matin, et Sentry ne voit que les erreurs, pas le silence. Avant le lancement, il faut qu'un tiers sonde Yamba en permanence et prévienne quand elle ne répond plus, quand un service a perdu sa base, ou quand un cron qui verse l'argent s'est arrêté sans bruit.

### Règles de gestion (MON)
- **RG-MON-01 — Une adresse publique dit si Yamba va bien** : `/api/status` répond « ok », « maintenance », « dégradé » ou « en panne ». Les deux premiers valent 200, les deux derniers 503 : le moniteur alerte sur le code, pas sur le texte.
- **RG-MON-02 — Une maintenance planifiée n'est pas une panne** : pendant la lecture seule décidée par l'admin, la sonde répond 200 « maintenance » et personne n'est réveillé.
- **RG-MON-03 — La sonde ne révèle rien** : ni adresse interne, ni message d'erreur, ni quelle dépendance manque. Elle est publique et mise en cache 10 secondes.
- **RG-MON-04 — Les fronts comptent aussi** : le site et l'admin répondent chacun à `/api/health`.
- **RG-MON-05 — Un cron mort se voit** : chaque cron enveloppé peut envoyer un battement au moniteur après un tour réussi ; l'absence de battement déclenche l'alerte. Quatre crons sont prioritaires : versement J+4, expiration 24 h, relance des messages non lus, alertes de seuil.
- **RG-MON-06 — Le compte et les alertes sont à la main du fondateur** ; Yamba fournit les adresses, les codes attendus et le runbook.

### Recette (MON)
| # | Scénario | Attendu |
|---|---|---|
| MON1 | `curl -i http://localhost:8080/api/status`, tout tourne | 200, `status: "ok"`, cinq services `reachable: true`, aucun champ `url` ni `error` |
| MON2 | Arrêter message-service, rappeler après 10 s | 503, `status: "down"`, `message-service.reachable: false` |
| MON3 | Couper Redis (ou `REDIS_DATABASE_URI` faux) sur un service | 503, `status: "degraded"` |
| MON4 | Activer la maintenance depuis l'admin, service arrêté ou non | 200, `status: "maintenance"` |
| MON5 | `curl -i http://localhost:3000/api/health` et `:3001/api/health` | 200, `app` = user-ui / admin-ui |
| MON6 | `CRON_HEARTBEAT_PING_URLS` vers une URL de test (webhook.site), attendre un tick de `expire-bookings` | Un GET reçu à chaque tour ; sans la variable, aucun appel sortant |

---

# A145 — le contrat d'auth-service, écrit et vérifié

## Le besoin
Quatre services sur cinq publiaient leur contrat OpenAPI depuis les schémas Zod ; auth-service, le premier que tout client appelle (inscription, connexion, session), n'avait plus rien depuis le retrait du Swagger historique. Le chantier mobile (D36) se construira sur un client généré : sans ce contrat, il ne démarre pas, et un partenaire ou un nouveau développeur devait lire les contrôleurs.

### Règles de gestion (API)
- **RG-API-01 — Chaque route montée est documentée, aucune route documentée n'est inventée** : un test lit les routeurs et refuse l'écart dans les deux sens.
- **RG-API-02 — Le contrat dit la vérité des erreurs** : 401 session, 403 sudo requis ou permission manquante, 404 qui ne révèle rien (page masquée, membre effacé), 409 conflit typé, 429 verrou OTP.
- **RG-API-03 — Chaque route admin porte sa permission** (`x-permission`), la même que la matrice qui la garde.
- **RG-API-04 — Le document est généré, jamais édité** : `npm run generate:openapi`, et la CI refuse un document en retard.

### Recette (API)
| # | Scénario | Attendu |
|---|---|---|
| API1 | Ouvrir `http://localhost:6001/docs` | Visionneuse Scalar, huit groupes (auth, me, carrier, saved-routes, users, reports, admin-auth, admin), 86 opérations |
| API2 | `curl :6001/openapi.json \| jq '.paths \| length'` | 75 |
| API3 | Ajouter une route dans un routeur sans la documenter, lancer les tests | Le test « documente chaque route montée » échoue en nommant la route |
| API4 | Modifier un schéma sans régénérer, pousser | Le check « OpenAPI contracts generate+diff » échoue |

---

# D71 — le TrustScore interne : contrôler le risque sans juger les membres

## Le besoin
La réputation visible (D29 ①) dit aux membres à qui faire confiance. Elle ne dit rien à Yamba sur le risque qu'un compte fait courir à la plateforme : un compte créé hier qui déclare 2 000 € de colis, un membre qui perd ses médiations, un profil signalé plusieurs fois. Il faut un signal interne, explicable, qui plafonne les comptes neufs ou à risque et qui éclaire le support, sans jamais sanctionner tout seul.

### Règles de gestion (TRU)
- **RG-TRU-01 — Deux objets, jamais fusionnés** (REP-01) : le score interne n'apparaît sur aucun écran membre, aucun email, aucune page publique.
- **RG-TRU-02 — Un score explicable** : chaque point vient d'un fait nommé (litige perdu, annulation tardive, signalement ouvert ou retenu, vélocité, ancienneté ; deals terminés et bons avis en sens inverse). Ni fréquence de connexion ni volume de trajets (REP-05).
- **RG-TRU-03 — Compte neuf** : moins de 30 jours et moins de trois deals terminés. Il est plafonné : 300 € déclarés, 10 kg, 5 envois par mois civil (paramètres, groupe « Confiance »).
- **RG-TRU-04 — Compte à risque** : un score de 60 ou plus garde les mêmes plafonds quel que soit l'âge du compte. Entre 30 et 59 : « à surveiller », sans plafond.
- **RG-TRU-05 — Le refus est expliqué** : une réservation au-delà d'un plafond est refusée avant tout paiement, avec un message qui dit que le plafond se lève avec les premiers envois terminés.
- **RG-TRU-06 — Aucune sanction automatique** : le score éclaire la fiche membre et la file des signalements (un membre à risque y passe en priorité). Masquer, restreindre ou suspendre reste un geste humain, journalisé.

### Recette (TRU)
| # | Scénario | Attendu |
|---|---|---|
| TRU1 | Compte créé aujourd'hui, réserver un colis de 450 € déclarés | Refus « Ton compte est récent … » avant paiement ; à 250 € la demande passe |
| TRU2 | Même compte, 5 demandes ce mois, en tenter une sixième | Refus (plafond envois / mois) |
| TRU3 | Même compte, colis de 12 kg | Refus (plafond poids) ; 8 kg passe |
| TRU4 | Compte de 6 mois avec 3 deals terminés, colis de 450 € et 12 kg | Aucun plafond |
| TRU5 | Admin › fiche membre | Carte « Risque interne » : niveau, score, facteurs avec leurs points, plafonds et raison, rappel « ne sanctionne rien » |
| TRU6 | Membre avec 3 litiges perdus (via seed ou médiation), signalé une fois | Fiche « À risque » ; file des signalements : badge « À risque », ligne prioritaire avec un seul signalement |
| TRU7 | Paramètres › Confiance : passer les envois par mois à 2, réessayer TRU2 avec 2 demandes | Refus au troisième envoi dans les 30 s |

---

# D72 — annuler un trajet sans abandonner ses colis

## Le besoin
Un Voyageur dont le vol est annulé doit pouvoir retirer son trajet. Jusqu'ici, l'annulation passait sans condition : le trajet disparaissait, mais les colis déjà acceptés restaient attachés à un trajet mort. Personne n'était remboursé, personne n'était prévenu, et l'Expéditeur qui finissait par annuler lui-même se voyait appliquer la retenue prévue pour une annulation de sa part. La règle métier existait depuis l'origine ; le code ne l'avait jamais portée.

### Règles de gestion
- **RG-ANN-10 — Un trajet ne s'annule pas tant qu'un deal y est vivant.** Le Voyageur annule d'abord chaque deal, puis le trajet. Le refus indique combien de deals restent.
- **RG-ANN-11 — Annuler un deal reste imputé au Voyageur** : l'Expéditeur est remboursé intégralement, l'annulation compte dans la réputation du Voyageur. C'est la règle ANN-02, désormais réellement empruntée.
- **RG-ANN-12 — Un colis déjà récupéré ne bloque pas éternellement** : le Voyageur ne peut plus l'annuler, et le trajet se termine tout seul un jour après l'arrivée prévue.
- **RG-ERR-01 — Un code d'erreur est fait pour être lu** : tout refus métier porteur d'un code le transmet au client, en production comme ailleurs, pour que celui-ci l'explique dans la langue du membre.

### Recette (ANN, suite)
| # | Scénario | Attendu |
|---|---|---|
| ANN20 | Trajet publié sans aucune demande, « Annuler le trajet » | Trajet annulé, message de confirmation |
| ANN21 | Trajet portant une demande en attente, « Annuler le trajet » | Refus expliqué : « Ce trajet porte encore un deal en cours », le trajet reste publié |
| ANN22 | Refuser la demande, puis annuler le trajet | Annulation acceptée |
| ANN23 | Trajet portant un deal accepté, annuler le deal depuis « Mes deals », puis le trajet | Expéditeur remboursé intégralement, annulation comptée au Voyageur, puis trajet annulé |
| ANN24 | Trajet portant un colis déjà récupéré | L'annulation du trajet reste refusée ; le trajet se termine seul après l'arrivée |
| ERR1 | En production, déclencher un geste sensible sans fenêtre ouverte (changer son mot de passe) | La porte de confirmation s'ouvre, au lieu d'une erreur muette |

---

# D74 — savoir si le modèle fonctionne, pas seulement ce qu'il faut traiter

## Le besoin

Le back-office savait dire ce qu'il fallait traiter aujourd'hui : les litiges à trancher, les versements en échec, les signalements ouverts. Il ne savait pas dire si l'entreprise marchait.

Cinq questions, posées avant l'ouverture commerciale, restaient sans réponse chiffrée. Les Voyageurs acceptent-ils les demandes qu'on leur envoie ? Sur cent colis livrés, combien finissent en litige ? Combien la plateforme gagne-t-elle réellement par colis ? Quels types de sinistres coûtent, et combien ? Et surtout : ces chiffres seront exigés par un assureur, qui ne se contentera pas d'une réponse approximative.

Les données existaient toutes. Le revenu du mois et le nombre de deals terminés étaient même affichés côte à côte, sans que personne ne fasse la division.

## Ce qui change

Deux endroits du back-office.

**Pilotage, nouvelle section « Taux ».** Deux tuiles pour la période entière, puis un tableau par semaine ou par mois : demandes décidées, acceptées, refusées, expirées, taux d'acceptation, livraisons, litiges, taux de litige.

**Finances, deux ajouts.** Une colonne « Revenu moyen / deal » dans le rapport mensuel, et une section « Sinistralité » : les litiges tranchés, par mois de décision, catégorie et devise, avec le nombre retenu en faveur de l'Expéditeur et la somme remboursée.

### Règles de gestion

- **RG-PIL-10 — Un taux se calcule sur la cohorte.** Le sort d'une demande est compté dans la période où elle a été **faite**, jamais dans celle de la réponse. Une demande de fin août acceptée début septembre compte dans août.
- **RG-PIL-11 — Une demande non décidée par le Voyageur n'entre dans aucun taux.** Une demande encore en attente, ou annulée par l'Expéditeur avant réponse, est exclue des trois compteurs : elle ne dit rien du comportement du Voyageur.
- **RG-PIL-12 — Un dénominateur vide affiche « — », jamais « 0 % ».** Un mois sans livraison n'a pas un taux de litige de zéro : il n'a pas de taux.
- **RG-PIL-13 — Le taux de litige porte sur les colis livrés.** Un litige ouvert pour un colis jamais remis n'est pas à son numérateur ; il figure dans la sinistralité, catégorie « colis non livré ».
- **RG-FIN-20 — Le revenu moyen par deal est le revenu reconnu du mois divisé par le nombre de deals terminés du mois**, et vaut « — » si aucun deal n'a été terminé.
- **RG-SIN-01 — Un litige n'est un sinistre qu'une fois tranché.** Le registre est daté du mois de la **décision**, pas de l'ouverture : c'est la date à laquelle l'argent bouge. Un litige ouvert n'y figure pas.
- **RG-SIN-02 — « En faveur de l'Expéditeur » regroupe le remboursement partiel et le remboursement intégral.** Le montant retenu est celui effectivement remboursé par la décision.
- **RG-SIN-03 — La devise vient du deal**, un litige n'en portant pas. Un litige dont le deal a disparu est ignoré plutôt que rattaché à une devise supposée.

### Ce qui reste hors du back-office

La part d'Expéditeurs qui reviennent, les cohortes et les entonnoirs restent mesurés par l'outil d'audience, conformément à l'arbitrage déjà rendu. Le délai entre une recherche et une demande acceptée n'est pas mesurable côté serveur : les recherches ne sont qu'un compteur journalier, sans horodatage ni visiteur.

### Recette (PIL, suite)

| # | Scénario | Attendu |
|---|---|---|
| PIL20 | Pilotage, section « Taux », sur une période sans aucune demande | Les deux tuiles affichent « — », le tableau affiche « — » dans les colonnes de taux |
| PIL21 | Créer 3 demandes : une acceptée, une refusée, une laissée en attente | Décidées 2, acceptées 1, refusées 1, expirées 0, taux d'acceptation 50 % |
| PIL22 | Annuler une demande en attente côté Expéditeur, recharger | Le compteur « Décidées » ne bouge pas, le taux non plus |
| PIL23 | Laisser expirer une demande (24 h, ou forcer le cron) | Expirées passe à 1, le taux d'acceptation se recalcule |
| PIL24 | Demande faite en fin de semaine, acceptée la semaine suivante | Comptée comme acceptée dans la semaine de la **demande** ; la courbe « Acceptations » la montre la semaine suivante |
| PIL25 | Livrer 4 colis, ouvrir un litige sur l'un d'eux | Livraisons 4, litiges 1, taux de litige 25 %, la valeur s'affiche en ambre au-delà de 5 % |
| PIL26 | Ouvrir un litige depuis un colis récupéré mais jamais livré | Le taux de litige ne change pas ; le litige apparaît dans la sinistralité une fois tranché |
| FIN30 | Rapport financier, mois avec 2 deals terminés | « Revenu moyen / deal » = revenu du mois divisé par 2 |
| FIN31 | Rapport financier, mois sans deal terminé mais avec une capture | « Revenu moyen / deal » affiche « — » |
| SIN1 | Trancher un litige « Colis endommagé » en remboursement partiel | Ligne « Colis endommagé » : tranchés 1, en faveur de l'Expéditeur 1, remboursé = le montant décidé |
| SIN2 | Trancher un second litige de la même catégorie en rejet | La même ligne passe à tranchés 2, rejetés 1, le montant remboursé ne bouge pas |
| SIN3 | Ouvrir un litige sans le trancher | Aucune ligne n'apparaît dans la sinistralité |
| SIN4 | Trancher deux litiges de catégories différentes | Deux lignes distinctes, triées par mois puis par catégorie |

# Recette API — non-divulgation et robustesse de la recherche (ANO-API-01, ANO-API-02)

## Le besoin

Deux promesses faites aux membres étaient tenues **en apparence** seulement.

La première : « ce que Yamba a masqué n'existe plus pour les autres ». Un trajet retiré par la
modération et un profil rendu privé répondaient bien « introuvable » — mais mettaient presque trois
fois plus de temps à le dire qu'une adresse réellement inexistante. Un curieux muni d'un chronomètre
pouvait donc dresser la liste de ce qui lui était caché : quels trajets la modération a retirés,
quels membres ont rendu leur profil privé. La promesse de discrétion n'était pas tenue.

La seconde : « une erreur de l'appelant reçoit une réponse claire ». Une recherche dont le curseur
de pagination était mal formé provoquait une erreur technique 500, la seule forme de réponse que la
plateforme s'interdit, au lieu d'un refus explicite.

## Les règles

- **RG-PUB-01** — Une ressource publique **invisible** (trajet masqué par Yamba, trajet dépublié ou
  supprimé, profil privé) est indiscernable d'une ressource **inexistante** : même statut HTTP, même
  corps, **et même temps de réponse**. Aucun travail supplémentaire n'est effectué pour une
  ressource que l'appelant n'a pas le droit de voir.
- **RG-PUB-02** — Un membre voit toujours **son propre** profil, même rendu privé (rappel de D67 1A,
  inchangé) : c'est la seule exception à RG-PUB-01, et elle porte sur l'identité de l'appelant,
  jamais sur la ressource visée.
- **RG-SRCH-09** — Le curseur de pagination de la recherche est un identifiant technique : mal
  formé, il est refusé par un **400** explicite, jamais par une erreur technique. Le curseur
  **vide** signifie « première page » et reste accepté.

## Tests d'acceptation

| Réf | Scénario | Attendu |
|---|---|---|
| PUB1 | Consulter un trajet masqué par Yamba, puis un identifiant inexistant | Deux 404 au corps identique, et des temps de réponse indiscernables (médianes à moins de 2 ms l'une de l'autre sur 25 mesures) |
| PUB2 | Consulter un profil privé, puis un slug inexistant | Idem |
| PUB3 | Consulter son propre profil, rendu privé, en étant connecté | 200 — le propriétaire se voit toujours |
| PUB4 | Consulter ce même profil privé avec un autre compte connecté | 404 |
| PUB5 | Consulter un trajet publié normal | 200 (non-régression) |
| SRCH9a | Rechercher avec `cursor=null`, `cursor=abc` | 400, message « Identifiant MongoDB invalide (24 hex attendus) » |
| SRCH9b | Rechercher avec `cursor=` (vide) | 200, première page |
| SRCH9c | Rechercher avec un curseur bien formé | 200 |

Tous joués le 8 septembre 2026 sur l'environnement de recette (base `development`, paiement FAKE,
Mailpit) — voir `context/YAMBA-RECETTE-API-RESULTATS.md`.

# Recette API — ce que « mes informations » ne doit jamais contenir (ANO-API-06)

## Le besoin

Un membre qui demande ses propres informations reçoit son profil. Il ne doit pas recevoir, au
passage, ce qui protège son compte ni ce que la modération écrit à son sujet avant de décider.

Deux fuites cohabitaient. La première : le secret du second facteur (chiffré) et les codes de
secours d'un compte **administrateur** partaient dans la réponse — un vol de session livrait donc de
quoi s'attaquer, hors ligne, à la protection même des accès administrateur. La seconde : un membre
visé par une **proposition** de suspension lisait le motif rédigé par l'administrateur et son
identifiant, avant même qu'une décision soit prise.

## Les règles

- **RG-ME-01** — La réponse « mes informations » est une **liste blanche** : un champ nouveau du
  modèle n'y entre que sur décision explicite, jamais par défaut.
- **RG-ME-02** — N'en font jamais partie : les secrets d'authentification (mot de passe, secret du
  second facteur même chiffré, codes de secours), les compteurs techniques anti-rejeu, et les
  éléments de modération **avant décision** (niveau proposé, motif proposé, administrateur
  auteur de la proposition).
- **RG-ME-03** — En font partie, à dessein : une sanction **prononcée** (date, motif, échéance),
  parce qu'un membre sanctionné doit pouvoir lire sa sanction, et l'information « le second facteur
  est actif », qui ne livre rien d'exploitable.

## Tests d'acceptation

| Réf | Scénario | Attendu |
|---|---|---|
| ME1 | Lire ses informations avec un compte dont la 2FA est active | Aucun champ de secret ni de code de secours dans la réponse |
| ME2 | Lire ses informations alors qu'une suspension est **proposée** contre soi | Ni le motif proposé, ni le niveau proposé, ni l'administrateur auteur |
| ME3 | Lire ses informations alors qu'une suspension est **prononcée** | La sanction est lisible : date, motif, échéance |
| ME4 | Ajouter un champ au modèle des membres sans le classer | La suite de tests d'auth-service échoue |

Joués le 8 septembre 2026 — voir `context/YAMBA-RECETTE-API-RESULTATS.md`, fiche `ANO-API-06`.

# Recette API — ce qu'un refus doit dire, et ce qu'il ne doit pas laisser deviner (lot auth)

## Le besoin

Cinq promesses du service des comptes n'étaient pas tenues.

1. **« Vous pouvez récupérer vos données. »** L'export ne fonctionnait pas du tout : le membre
   recevait une erreur technique. C'est une obligation légale, pas une commodité.
2. **« Nous ne dirons jamais si cette adresse a un compte. »** La réponse était bien muette, mais
   elle mettait cinq fois plus de temps quand le compte existait : le silence était mesurable.
3. **« Déconnectez cet appareil. »** L'appareil restait connecté un quart d'heure.
4. **« Corrigez les champs en rouge. »** L'inscription n'en signalait qu'un à la fois.
5. **« Cette adresse est déjà utilisée. »** Le message était juste, mais le code technique de la
   réponse annonçait une simple erreur de saisie, pas un conflit.

## Les règles

- **RG-EXP-01** — Un membre peut obtenir l'export de ses données à tout moment (fenêtre sensible
  ouverte). L'export contient ce qu'il a saisi et ce qui le concerne ; **jamais** le code de
  livraison, jamais l'identité de l'autre partie, jamais les signalements le visant, jamais les
  dossiers de médiation.
- **RG-SEC-04** — Un point d'entrée public qui envoie un email selon l'existence d'un compte répond
  **de la même façon et dans le même temps** dans les deux cas. L'envoi et ses contrôles anti-abus
  ne conditionnent jamais la réponse.
- **RG-SES-05** — Couper un appareil, se déconnecter ou changer son mot de passe **coupe l'accès
  immédiatement**, pas à l'expiration du jeton. La session courante, elle, reste vivante.
- **RG-INS-03** — Le formulaire d'inscription signale **tous** ses champs fautifs en une fois, avec
  un code par champ que le client traduit.
- **RG-API-02** — Le statut HTTP d'un refus est celui que le contrat public annonce : conflit
  (409), authentification (401), trop d'essais (429). Le code métier accompagne le statut, il ne le
  remplace pas.

## Tests d'acceptation

| Réf | Scénario | Attendu |
|---|---|---|
| EXP1 | Demander l'export, fenêtre sensible ouverte | 200, fichier téléchargeable, 20 rubriques |
| EXP2 | Chercher dans l'export le code de livraison, l'email ou le téléphone du Voyageur | Aucune occurrence |
| SEC4 | Demander un code « mot de passe oublié » pour un compte existant, puis inconnu | Même corps, même statut, temps indiscernables |
| SES5a | Couper un autre appareil, puis l'utiliser | 401 `SESSION_REVOKED`, session courante intacte |
| SES5b | Se déconnecter, puis rejouer avec les cookies d'avant | 401 `SESSION_REVOKED` |
| SES5c | Changer son mot de passe, puis utiliser l'autre appareil | 401 `SESSION_REVOKED` |
| INS3 | S'inscrire avec un email invalide **et** un mot de passe trop court | 400, les deux champs signalés |
| API2a | S'inscrire avec une adresse déjà prise | **409** `EMAIL_ALREADY_USED` |
| API2b | Se tromper de code cinq fois | **401** ×4 puis **429**, compteur et verrou inchangés |

Tous joués le 8 septembre 2026 — voir `context/YAMBA-RECETTE-API-RESULTATS.md`.

# Recette API — deux clics ne valent qu'un geste (lot idempotence et concurrence)

## Le besoin

Un client mobile rejoue. Le réseau bégaie, l'utilisateur double-clique, deux onglets sont ouverts,
deux Expéditeurs visent les mêmes kilos au même instant. Ce n'est pas un cas limite : c'est le
comportement ordinaire d'une place de marché. Trois promesses n'étaient pas tenues jusqu'au bout.

1. **« Vous ne serez jamais débité deux fois, ni compté deux fois. »** Tenue — les gardes métier
   font toutes leur travail. Mais quand deux réservations se croisaient sur les derniers kilos, le
   perdant recevait **une panne** au lieu d'un refus : « Something went wrong ». Il ne savait ni
   pourquoi, ni s'il devait recommencer. Même chose sur un double clic de régénération du code.
2. **« Nous vous dirons toujours pourquoi c'est refusé. »** Sur toute la messagerie, les refus
   partaient **sans code exploitable** : la raison lisible par la machine était collée dans une
   phrase anglaise, que l'application ne peut ni traduire ni interpréter.
3. **« Un rejeu ne coûte rien. »** Tenue partout : dates de jalon figées, aucune tentative de code
   consommée, un seul lien de suivi, aucun doublon de favori ou d'abonnement.

## Les règles

- **RG-CNC-01** — Un conflit d'écriture de la base de données n'est **jamais** une réponse rendue
  au membre. Il est rejoué ; au second essai, la plateforme rend soit le succès, soit le refus
  métier qui correspond réellement à l'état des choses (« il ne reste plus assez de kilos »,
  « ce deal a changé »). Une panne technique ne se transforme pas en information métier fausse,
  et un refus métier ne se déguise pas en panne.
- **RG-CNC-02** — Le rejeu ne s'applique qu'au conflit d'écriture identifié comme tel. Toute autre
  erreur remonte telle quelle : rejouer un geste qu'on ne comprend pas risque de le produire deux
  fois.
- **RG-API-03** — **Tout** refus métier porte un code exploitable par le client, quel que soit le
  statut HTTP (400, 403, 404, 409). La raison n'est jamais cachée dans la phrase du message :
  la phrase est pour l'humain, le code est pour le programme, et c'est le programme qui choisit ce
  que l'humain lira dans sa langue.
- **RG-CNC-03** — Deux gestes simultanés sur le même objet ne comptent qu'une fois : une seule
  capture de paiement, un seul décrément de capacité, un seul décompte de régénération, une seule
  acceptation de rendez-vous, une seule session vivante après deux rafraîchissements.

## Tests d'acceptation

| Réf | Scénario | Attendu |
|---|---|---|
| CNC1 | Deux Expéditeurs réservent en même temps les 5 derniers kilos, 4 kg chacun | Un 201, un refus **« capacité dépassée »** — jamais une panne ; capacité finale 1 kg |
| CNC2 | Double clic sur « régénérer le code de livraison » | Un succès, un refus « ce deal a changé » ; le compteur ne baisse **que d'une unité** |
| CNC3 | Deux acceptations simultanées du même rendez-vous | Un succès, un refus portant le code `MEETUP_NOT_ACCEPTABLE` et sa raison ; une seule date d'acceptation |
| CNC4 | Écrire dans une conversation gelée par un litige | Refus portant `CONVERSATION_READ_ONLY` et la raison `DISPUTE_OPEN` |
| CNC5 | Rejouer une acceptation, puis une remise | 409 à chaque fois ; dates de jalon inchangées, une seule capture, aucune tentative de code consommée |
| CNC6 | Rejouer le même événement email signé | Effet appliqué une seule fois ; 200 dans les deux cas |
| CNC7 | Deux rafraîchissements simultanés de la même session | Une seule session utilisable ensuite |

Joués le 8 septembre 2026 — voir `context/YAMBA-RECETTE-API-RESULTATS.md`, fiches `ANO-API-19`,
`ANO-API-20` et `ANO-API-21`.

# Recette API — ce que le monde extérieur nous apprend (lot webhooks)

## Le besoin

Deux acteurs extérieurs nous parlent sans jamais ouvrir de session : **Stripe**, qui sait avant nous
qu'un paiement est mort ou qu'un compte de Voyageur est bloqué, et **le fournisseur d'emails**, qui
sait avant nous qu'une adresse n'existe plus. Ce sont les deux seules portes de la plateforme
ouvertes sur l'extérieur ; leur unique défense est la signature du message.

Rien n'était en défaut. Ce chapitre ne corrige pas, il **atteste** — et complète les tests.

## Les règles

- **RG-HOOK-01** — Un message extérieur n'est traité que si sa **signature** est valide et
  **récente**. Sans secret configuré, la plateforme **refuse** (503 côté email, 501 côté Stripe) :
  elle n'accepte jamais un message qu'elle ne peut pas vérifier.
- **RG-HOOK-02** — Un type de message dont nous ne faisons rien reçoit tout de même une réponse
  positive : un refus ferait retenter l'émetteur indéfiniment pour rien.
- **RG-HOOK-03** — Un échec de notre côté (base indisponible) répond en **erreur serveur**, pour que
  l'émetteur réessaie. Répondre « reçu » perdrait l'information définitivement.
- **RG-HOOK-04** — Le même message reçu deux fois ne produit **qu'un seul effet** : une seule
  annulation, une seule mise sur liste de suppression.
- **RG-HOOK-05** — Sur l'argent, **c'est Stripe qui fait foi** : l'état de Yamba converge vers le
  sien. Un compte de Voyageur qui redevient conforme voit ses versements bloqués **repartir seuls**,
  sans qu'il refasse son inscription.
- **RG-EMAIL-05** — Une adresse qui rebondit durement, ou dont le titulaire signale un abus, est
  **mise en retrait** : plus aucun email ne part vers elle, sur aucun flux, jusqu'à ce qu'un
  administrateur lève le retrait. Un rebond passager (boîte pleine) ne déclenche rien.

## Tests d'acceptation

| Réf | Scénario | Attendu |
|---|---|---|
| HK1 | Message Stripe sans signature, ou mal signé | Refusé ; aucun effet |
| HK2 | Stripe annonce une autorisation morte sur une demande en attente | La demande est annulée par le système, l'Expéditeur n'est pas débité |
| HK3 | Le même message Stripe arrive deux fois | Une seule annulation, un seul événement |
| HK4 | Le compte du Voyageur redevient conforme | Ses drapeaux suivent, ses versements en attente repartent |
| HK5 | Le fournisseur d'emails signale un rebond dur | L'adresse est mise en retrait ; **la transition suivante n'envoie plus rien** à ce membre, l'autre partie reçoit normalement le sien |
| HK6 | Le même rebond est rejoué | Aucun second effet |
| HK7 | Un message d'un type dont nous ne faisons rien | Accepté et ignoré, jamais une erreur |

Joués le 8 septembre 2026 — voir `context/YAMBA-RECETTE-API-RESULTATS.md`, chapitre 8. Aucun écart.

# Recette API — un refus qui dit ce qu'il faut faire ensuite (lot consignation)

## Le besoin

Une plateforme refuse en permanence : « ce trajet est complet », « ce deal a déjà été accepté »,
« ce n'est pas votre rôle ». Un refus n'est utile que si l'application peut **le comprendre** et
dire à la personne quoi faire ensuite. Or la moitié des anomalies de cette campagne ne sont pas des
fautes de logique : ce sont des refus **mal formulés**. Le serveur savait ce qu'il faisait ; il ne
savait pas le dire.

Le cas emblématique : quand un Voyageur acceptait un deal déjà accepté (deux clics, deux onglets),
la réponse disait, en anglais, « cette action n'est pas permise depuis le statut ACCEPTED ».
L'application ne pouvait ni traduire cette phrase, ni savoir que le deal était **déjà accepté**,
donc ni proposer la bonne suite (« rechargez, c'est déjà fait »).

## Les règles

- **RG-API-04** — Tout refus dit **trois choses** : un code stable que le programme reconnaît, une
  phrase lisible pour le journal, et — quand c'est un refus d'état — **l'état réellement vu par le
  serveur** ainsi que les états depuis lesquels l'action reste possible. La personne doit pouvoir
  être renseignée sans que le développeur analyse un texte anglais.
- **RG-API-05** — Un refus de droit dit **quelle habilitation manque**, jamais seulement « interdit ».
  C'est vrai pour un membre (« seul le Voyageur peut accepter ») comme pour un administrateur
  (« votre profil n'a pas la permission `audit.read` »).
- **RG-REC-01** — Une campagne de recette n'est close que si **chaque fiche a un verdict écrit**.
  Une fiche sans verdict est une couverture manquante, pas un succès ; une fiche bloquante non
  jouée interdit la mise en production, même si rien n'a été trouvé ailleurs.

## Tests d'acceptation

| Réf | Scénario | Attendu |
|---|---|---|
| REF1 | Accepter un deal déjà accepté | Refus indiquant que le deal est **ACCEPTED** et que l'acceptation n'était possible qu'en **PENDING** |
| REF2 | Remettre un colis déjà livré | Même forme : état vu, états possibles |
| REF3 | Un tiers consulte un deal qui n'est pas le sien | Refus « vous n'êtes pas partie à ce deal », code exploitable |
| REF4 | Un identifiant de deal inexistant | Refus « deal introuvable », code exploitable — et rien qui révèle l'existence d'un autre deal |
| REF5 | Un administrateur SUPPORT ouvre une page réservée | Refus **nommant la permission manquante** ; ses propres pages restent accessibles |
| REF6 | Un administrateur lit un fil de discussion | Lecture possible, **journalisée** (qui, quand, quel fil), et le code de livraison n'y figure jamais |

Joués le 8 septembre 2026 — voir `context/YAMBA-RECETTE-API-RESULTATS.md`, chapitre 9.

# Recette API — pourquoi un refus doit se distinguer d'un autre (dette D-4)

## Le besoin

Trois refus qui se ressemblent n'appellent pas la même conduite :

- « ce trajet n'existe pas » → il a été supprimé, inutile de réessayer ;
- « ce trajet n'est pas le vôtre » → il existe, mais vous n'y avez pas droit ;
- « votre saisie est incorrecte » → corrigez et renvoyez.

La plateforme rendait les trois de la même façon : un **400**, avec une phrase anglaise et aucun
code. L'application ne pouvait ni les distinguer, ni les traduire, ni décider quoi proposer. Même
chose du côté des sessions : « pas de jeton », « session expirée », « compte suspendu » et
« session révoquée » arrivaient tous en 401, et quatre d'entre eux sans rien pour les différencier
— alors qu'ils appellent respectivement : se connecter, rafraîchir, contacter le support, se
reconnecter.

## Les règles

- **RG-API-06** — Le **statut** d'un refus dit sa nature : 404 « cela n'existe pas », 403 « cela ne
  vous appartient pas », 401 « vous n'êtes pas identifié », 400 « votre saisie est à corriger ».
  Un statut n'est jamais choisi par commodité.
- **RG-API-07** — Deux refus qui appellent une conduite différente portent des **codes différents**.
  Un code unique posé partout satisfait la lettre de la règle et en manque l'objet.
- **RG-SES-06** — Un membre déconnecté doit savoir **pourquoi** : sa session a été coupée depuis un
  autre appareil, son compte est suspendu, ou son jeton a simplement expiré. Ces trois situations ne
  se racontent pas de la même façon.

## Tests d'acceptation

| Réf | Scénario | Attendu |
|---|---|---|
| SEM1 | Modifier un trajet qui n'existe pas | **404**, code « trajet introuvable » |
| SEM2 | Modifier le trajet d'un autre membre | **403**, code « vous n'êtes pas le propriétaire » |
| SEM3 | Appeler une route protégée sans être connecté | **401**, code « jeton absent » |
| SEM4 | Utiliser une session coupée depuis un autre appareil | **401**, code « session révoquée » — pas le même que SEM3 |
| SEM5 | Se connecter avec un mauvais mot de passe | **401**, code « identifiants invalides » |
| SEM6 | Se suivre soi-même | **400**, code dédié |

Joués le 8 septembre 2026 — voir `context/YAMBA-RECETTE-API-RESULTATS.md`, « Solde de la dette D-4 ».

# Recette API — la vitrine était fermée (ANO-API-23)

## Le besoin

Deux pages seulement se partagent à l'extérieur de Yamba : le **profil public d'un membre** et la
**page d'un trajet**. C'est ce qu'un Voyageur envoie pour se faire connaître, ce qu'un Expéditeur
ouvre avant de réserver. Elles répondaient « introuvable » :

- pour **22 comptes sur 26** ;
- pour **24 trajets publiés sur 37**.

Rien ne le signalait : dans le tableau de bord, le profil s'affichait bien « public », et le trajet
bien « publié ». Seul un visiteur extérieur voyait la porte close — et personne ne teste sa propre
plateforme en visiteur.

## Les règles

- **RG-PUB-01** — Un profil déclaré public et un trajet publié sont consultables par **tout le
  monde**, sans compte. Si l'un des deux ne l'est pas, c'est un défaut bloquant : c'est la vitrine.
- **RG-PUB-02** — Ce qu'un membre voit de son propre profil (« public », « publié ») doit
  correspondre à ce qu'un visiteur obtient. Un écart entre les deux est un défaut, même si chaque
  écran pris séparément semble juste.
- **RG-DON-01** — Un compte ou un trajet créé **avant** l'ajout d'une option ne doit pas disparaître
  des listes et des pages publiques pour autant : la valeur par défaut de l'option s'applique à
  lui comme aux autres.

## Tests d'acceptation

| Réf | Scénario | Attendu |
|---|---|---|
| PUB1 | Ouvrir le profil public d'un membre ancien, sans être connecté | **200**, le profil s'affiche |
| PUB2 | Ouvrir la page d'un trajet publié par un membre ancien | **200**, le trajet s'affiche |
| PUB3 | Ouvrir le profil d'un membre qui l'a rendu privé | **404**, identique à un profil inexistant |
| PUB4 | Ouvrir un trajet masqué par la modération | **404**, identique à un trajet inexistant |
| PUB5 | Le propriétaire ouvre son propre profil masqué | **200**, marqué « masqué » |

Joués le 8 septembre 2026 — voir `context/YAMBA-RECETTE-API-RESULTATS.md`, `ANO-API-23`.

# Recette API — supprimer deux fois, c'est supprimer une fois (dette D-3)

## Le besoin

Un Voyageur retire le billet qu'il avait joint à son trajet. Il clique deux fois — parce que la
page a mis une seconde, parce qu'il est revenu en arrière, parce que le réseau a bégayé. Le second
clic répondait **« Document introuvable »**, en annonçant une erreur de saisie. Le geste avait
pourtant parfaitement fonctionné.

La même plateforme faisait déjà bien les choses juste à côté : supprimer un fichier deux fois
répondait « ce fichier était déjà supprimé », sans erreur. Deux gestes voisins, deux réponses
opposées.

## Les règles

- **RG-SUP-01** — Supprimer est un geste **rejouable** : la deuxième fois répond comme la première,
  en indiquant simplement que c'était déjà fait. Une suppression ne se solde jamais par une erreur
  pour la seule raison qu'il n'y avait plus rien à supprimer.
- **RG-SUP-02** — La plateforme ne dit **jamais** si un identifiant a existé. « Déjà supprimé » et
  « n'a jamais existé » reçoivent la même réponse : sans quoi, en essayant des identifiants au
  hasard, on apprendrait lesquels sont réels.
- **RG-SUP-03** — Quand une suppression touche deux endroits (la fiche et le fichier joint), c'est
  **la fiche qui part d'abord**. Si le reste échoue, il subsiste au pire un fichier inutile chez le
  prestataire — jamais une fiche qui renvoie vers un document disparu.

## Tests d'acceptation

| Réf | Scénario | Attendu |
|---|---|---|
| SUP1 | Retirer un document, puis recliquer deux fois | Trois fois **la même réponse positive**, la seconde et la troisième précisant « déjà retiré » |
| SUP2 | Retirer un document qui appartient à un autre trajet | Même réponse positive, **rien n'est touché** |
| SUP3 | Retirer un document sur le trajet de quelqu'un d'autre | Refus « ce trajet n'est pas le vôtre » |
| SUP4 | Supprimer une alerte de trajet déjà supprimée | Réponse positive |
| SUP5 | Le prestataire de fichiers est indisponible | Le document est retiré quand même |

Joués le 9 septembre 2026 — voir `context/YAMBA-RECETTE-API-RESULTATS.md`, « Solde de la dette D-3 ».

# Recette API — dans quelle langue Yamba nous parle (dette D-1)

## Le besoin

Un membre a choisi l'anglais. Il ouvre l'application depuis un téléphone réglé en français. Dans
quelle langue Yamba lui répond ?

La décision était prise depuis le 3 septembre — **la langue est celle du compte, pas de l'appareil**
(registre, D44) : on choisit sa langue une fois, elle vaut partout, y compris dans les emails. Mais
elle n'était appliquée qu'à un endroit sur trois. Les favoris suivaient l'appareil, et la
**recherche répondait toujours en français** à qui ne demandait pas explicitement autre chose — ce
que l'application fait, mais qu'un autre programme branché sur l'API ne faisait pas.

## Les règles

- **RG-LANG-01** — La langue d'une réponse est celle du **compte** du lecteur. On choisit sa langue
  une fois ; elle vaut sur tous les écrans et dans tous les emails, quel que soit l'appareil.
- **RG-LANG-02** — Un visiteur **sans compte** est servi dans la langue de son appareil.
- **RG-LANG-03** — Un lien qui porte explicitement une langue (`?locale=`) l'emporte : une adresse
  qu'on s'envoie doit afficher la même chose chez les deux personnes.
- **RG-LANG-04** — Changer de langue dans l'application enregistre le choix **immédiatement** : il
  n'y a pas d'écran de préférences à aller chercher.
- **RG-LANG-05** — Une langue demandée que Yamba ne parle pas est **ignorée**, pas remplacée par le
  français : on retombe sur la langue du lecteur, jamais sur le défaut.

## Tests d'acceptation

| Réf | Scénario | Attendu |
|---|---|---|
| LANG1 | Membre en anglais, téléphone en français | Réponses **en anglais** |
| LANG2 | Le membre bascule en anglais dans l'application | La réponse suivante est déjà en anglais |
| LANG3 | Visiteur sans compte, navigateur en anglais | Résultats de recherche **en anglais** |
| LANG4 | Membre anglais, recherche **sans** préciser de langue | Dates en anglais (avant : toujours en français) |
| LANG5 | Lien de recherche portant `locale=fr`, ouvert par un membre anglais | La page s'affiche **en français** |
| LANG6 | Une langue inconnue est demandée | La langue du lecteur s'applique |

Joués le 9 septembre 2026 — voir `context/YAMBA-RECETTE-API-RESULTATS.md`, « Solde de la dette D-1 ».

---

# Recette « tâches planifiées » — ce que le métier attend des mécaniques invisibles

*(cahier n° 4, 09/09/2026 — 90 fiches, 9 anomalies closes, décisions **D76** et **D77**.)*

## Le besoin

Quinze tâches tournent la nuit, deux relais publient les événements, deux consommateurs les
transforment en notifications et en emails. **Aucune de ces mécaniques n'a d'écran.** Personne ne
se plaint quand elles s'arrêtent : les emails cessent simplement d'arriver, les remboursements
attendent, les données ne se purgent plus. Le besoin métier est donc double — qu'elles fassent leur
travail, et qu'on **sache** quand elles ne le font pas.

## Les règles

**RG-CRON-01 — Un événement en attente de publication n'est jamais supprimé.** Un événement qui
n'est pas encore parti est une piste d'audit et une notification due. Aucune purge, quelle que soit
son ancienneté, ne peut l'effacer. *(ANO-CRON-05 : la purge nocturne les supprimait tous, chaque
nuit.)*

**RG-CRON-02 — Une panne d'infrastructure fait du retard, jamais une perte.** Courtier arrêté,
sujet absent, base injoignable : l'événement attend, il n'est ni parqué ni consommé de travers. Le
signal est le **retard** (alerte au-delà de quinze minutes d'attente), jamais la disparition.
*(ANO-CRON-06, D76.)*

**RG-CRON-03 — Un composant qui tombe se relève, ou se voit.** Un consommateur arrêté rend le
service **dégradé** sur la page « État des services » et sur la sonde publique. Un service qui
répond « en forme » alors qu'il ne consomme plus rien est un défaut à part entière. *(ANO-CRON-08,
D76.)*

**RG-CRON-04 — Un message illisible n'est jamais sauté.** On rejoue, bruyamment et de plus en plus
espacé. Sauter un message qu'on n'a pas su lire, c'est le perdre.

**RG-CRON-05 — Un message hors contrat ne bloque pas les autres.** Il est marqué en échec
définitif, la file continue d'avancer. Une seule ligne malformée ne doit jamais arrêter les
notifications de toute la plateforme.

**RG-CRON-06 — Rejouer un événement ne produit ni doublon d'email, ni doublon de notification.**
La réclamation se fait par identifiant d'événement, et l'email par destinataire : un rejeu retrouve
ce qui existe au lieu de le recréer.

**RG-CRON-07 — Chaque purge reste dans son domaine.** Une tâche ne supprime que ses propres
collections. Aucune ne touche aux réservations, aux trajets, aux comptes, aux litiges, aux avis ni
aux signalements.

**RG-CRON-08 — La conservation efface le propos, jamais le dossier de modération.** Quand la purge
d'un fil emporte un message signalé, le signalement **reste visible et traitable** par
l'administrateur, sans son contenu. Un dossier ouvert ne doit jamais sortir de la file autrement
que par une décision humaine. *(ANO-CRON-09, D77.)*

**RG-CRON-09 — Aucun email ne part vers un compte effacé ou une adresse supprimée.** La règle vaut
pour **tous** les flux issus d'une tâche planifiée : rappel d'inscription, relance des messages non
lus, rappel de vérification, relance de notation. La notification interne, elle, reste créée : la
suppression porte sur l'email, pas sur le domaine.

**RG-CRON-10 — Une tâche planifiée est un acteur comme un autre.** Elle passe par la machine à
états (`SYSTEM`), elle ne recopie pas la règle dans un `if`. Un trajet portant un deal vivant n'est
pas complété, une demande non périmée n'est pas expirée, une réservation en litige n'est pas versée.

**RG-CRON-11 — Un montant versé est celui de l'instantané, jamais du trajet.** Modifier le prix
d'un trajet n'a aucun effet sur les réservations déjà prises. Les montants sont des centimes
entiers.

**RG-CRON-12 — Le code de livraison ne quitte jamais la base.** Ni dans un événement, ni dans un
email, ni dans une notification, ni dans la mesure d'audience. En base il n'existe que sous deux
formes : une empreinte (validation) et un chiffré (réaffichage à l'Expéditeur).

**RG-CRON-13 — Le jeu d'essai respecte les règles qu'il sert à éprouver.** Un seed qui écrit un cas
que l'API refuse fabrique de fausses anomalies et fait perdre du temps. *(ANO-CRON-07.)*

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 1 | Trois événements non publiés (10 j, 200 j, 2 ans), toutes les purges passées | les trois survivent, intacts | oui |
| 2 | Courtier arrêté 100 s, un événement sain en file | `attempts` reste à 0 ; publié seul au retour | oui |
| 3 | Sujet supprimé du courtier | rejeu sans fin, alerte de retard à 15 min, jamais parqué | oui |
| 4 | Message que le transport ne sait pas décoder | le service passe **dégradé**, réessaie 5 s → 10 s → 20 s → 40 s, et se remet seul une fois le message retiré | oui |
| 5 | Message hors contrat, puis message suivant | échec définitif tracé, retard du groupe à 0, le suivant est traité | oui |
| 6 | Même événement rejoué | aucun email, aucune notification en double | oui |
| 7 | Consommateur arrêté, 6 événements publiés, puis redémarré | retard 6 → 0, chacun traité une fois, dans l'ordre par réservation | oui |
| 8 | Base injoignable pendant l'arrivée d'un message | l'offset n'avance pas ; base revenue, message relivré et traité **une** fois | oui |
| 9 | Cinq tâches de suppression, seize collections comptées | chacune ne fait varier que ses propres collections | oui |
| 10 | Signalement dont le message a été purgé | dossier visible dans la file, marqué « contenu purgé », toujours traitable | oui |
| 11 | Compte effacé et adresse supprimée, quatre flux d'emails | zéro email, notification interne conservée | oui |
| 12 | Effacement du tiers à 29 / 30 / 31 jours | 29 intact, 30 et 31 effacés ; aucune réservation vivante touchée | oui |
| 13 | Prix du trajet modifié après réservation, puis versement | le versement vaut l'instantané, pas le prix courant | oui |

---

# Recette navigateur — les règles que le harnais fait respecter

*(cahiers 01-WEB et 02-ADMIN, campagne ouverte le 09/09/2026.)*

## Le besoin

Un membre ne voit ni les services, ni les événements, ni les tâches de nuit : il voit **des
écrans**. Deux cahiers décrivent 438 scénarios navigateur. Les jouer à la main coûte plusieurs
jours et ne protège que le jour où on les joue. Le harnais les exécute — et chaque défaut trouvé
y laisse un scénario qui interdit sa réapparition.

## Les règles

**RG-WEB-01 — Une session qui n'a jamais existé ne peut pas expirer.** Un visiteur ne reçoit
jamais le message « ta session a expiré » : il n'a rien perdu. L'annonce est réservée à un
membre dont la session a réellement pris fin. *(ANO-WEB-01.)*

**RG-WEB-02 — Rien ne se pose devant l'écran de connexion.** Sur `/login`, `/register`,
`/password` et `/refresh`, aucune fenêtre modale ne recouvre le formulaire : ce sont les écrans
où l'on vient précisément régler sa session. Une fenêtre au fond opaque y rend le produit
inutilisable. *(ANO-WEB-01.)*

**RG-WEB-03 — Un écran n'affiche jamais une clé de traduction.** Un libellé manquant est un
défaut visible par l'utilisateur, pas un détail technique — et il n'est pas rattrapé par la
comparaison des langues entre elles, puisque deux langues peuvent être incomplètes de la même
façon. *(ANO-WEB-02.)*

**RG-WEB-04 — Ce qu'un rôle ne voit pas est aussi important que ce qu'il voit.** Chaque scénario
du harnais joue les rôles dans des navigateurs séparés : Expéditeur, Voyageur, visiteur. Une
session partagée rendrait vertes, pour de mauvaises raisons, la moitié des vérifications des
cahiers.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 1 | Un visiteur ouvre l'écran de connexion | aucune fenêtre parasite, formulaire cliquable, connexion possible | oui |
| 2 | Un visiteur ouvre l'accueil, la recherche, l'inscription | aucune annonce d'expiration de session | oui |
| 3 | Un membre connecté ouvre son tableau de bord | le marqueur de session existe ; il n'existe pas pour un visiteur | oui |
| 4 | Un visiteur clique « Réserver » sans compte | la porte propose « Se connecter » et « Créer un compte », en clair | oui |
| 5 | La même porte en anglais | « Sign in » et « Create an account » | oui |
| 6 | Le bouton « Se connecter » de la porte | mène à la connexion **et** revient sur la réservation | oui |

---

# Le parcours nominal complet — ce que WEB-E2E-1 fait respecter

*(PR `chore/e2e-parcours`, 09/09/2026 — cahier 01-WEB chapitre 6.)*

## Le besoin

Le parcours bloquant du cahier est la chaîne de valeur entière : un colis réservé, accepté, remis
sur rendez-vous, transporté, livré contre un code, confirmé, puis noté des deux côtés. Chacune de
ses vingt-neuf étapes énonce une promesse faite à un rôle — et souvent une chose qu'un autre rôle
**ne doit pas** voir. Le harnais les tient toutes, en une minute et demie, à chaque exécution.

## Les règles

**RG-WEB-05 — Un bouton de deal ouvre le fil de CE deal.** Sur grand écran comme sur mobile,
« Envoyer un message » et « Appeler » mènent à la conversation du deal d'où l'on vient, jamais
au premier fil de la liste. *(ANO-WEB-03.)*

**RG-WEB-06 — Le numéro de l'autre partie ne s'affiche qu'à partir de deux heures avant le
rendez-vous de remise confirmé.** Avant, l'écran dit à partir de quand, et le serveur refuse avec
un code (`TOO_EARLY`) — le bouton ne fait rien d'autre. *(D61.)*

**RG-WEB-07 — La page du destinataire ne révèle rien.** Le lien `/track/<jeton>` montre le
prénom du destinataire, le corridor, les dates et les jalons ; **jamais** le code, un numéro de
téléphone ni un montant. *(D69.)*

**RG-WEB-08 — Le code de livraison naît à la prise en charge et ne voyage jamais par email.**
L'Expéditeur le lit dans son suivi ; l'email qui l'y invite en parle sans le contenir, ni en
clair ni avec l'espace de lecture (« 742 891 »). *(D43, invariant B3/A41.)*

**RG-WEB-09 — Un seul jalon écrit : l'atterrissage.** L'aéroport et le décollage restent dans les
notifications ; seul « a atterri — préviens le destinataire » part par email.

**RG-WEB-10 — Le versement est annoncé à J+4 au Voyageur dès la remise validée**, et
l'Expéditeur dispose de trois jours pour confirmer ou signaler ; la confirmation anticipée est
définitive et fait disparaître la carte de signalement.

**RG-WEB-11 — Les avis restent secrets jusqu'à ce que les deux parties aient noté.** Le premier
notant lit qu'il attend l'autre, et son avis n'est pas sur le profil public ; le second lit que
« vos deux avis sont maintenant visibles » ; chacun reçoit la notification « Les notes sont
révélées » ; l'avis public est signé du prénom et de l'initiale de son auteur. *(D53.)*

**RG-WEB-12 — Le jeu d'essai promet des profils publics.** Tout compte du seed répond sur
`/u/seed-<clé>` : le cahier s'y réfère (§ 2.3, chapitre 5.24).

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 7 | Le Voyageur clique « Envoyer un message » depuis un deal, avec six conversations | le fil ouvert est celui du deal, vide | oui |
| 8 | Le Voyageur propose un rendez-vous dans 3 jours ; l'Expéditrice accepte | « Un rendez-vous a été proposé. » → « Confirmé », « Le rendez-vous est confirmé. » | oui |
| 9 | L'Expéditrice demande le numéro plus de 2 h avant | bandeau « à partir du … », refus 400 `TOO_EARLY`, aucun numéro | oui |
| 10 | Le destinataire ouvre le lien de suivi, avant et après la prise en charge, après l'atterrissage, après la remise | jalons justes ; ni code, ni numéro, ni montant, à chaque fois | oui |
| 11 | Le Voyageur confirme la prise en charge (5/5, 2 photos) | code visible côté Expéditrice ; email sans le code ; numéro du destinataire visible côté Voyageur | oui |
| 12 | Trois jalons | un seul email, l'atterrissage | oui |
| 13 | Remise avec le code lu par l'Expéditrice | « Livraison validée ! », versement à J+4 | oui |
| 14 | Confirmation anticipée | « Transaction close », plus de signalement possible, deux emails de clôture avec le montant qui concerne chacun | oui |
| 15 | Notation croisée | secret puis révélé, notification aux deux, avis public signé « Aminata D. » | oui |
| 16 | Un second navigateur du même compte | aucune requête de connexion, session vivante | oui |
| 17 | Un administrateur (médiateur) ouvre le back-office | mot de passe puis code TOTP calculé, cookies `admin_*` seuls | oui |

---

# Le parcours avec litige — ce que WEB-E2E-2 fait respecter

*(PR `chore/e2e-parcours-2`, 09/09/2026 — cahier 01-WEB chapitre 6, cahier 02-ADMIN § 5.9.)*

## Le besoin

Un litige est le moment où la confiance se joue. Chaque partie doit pouvoir dire sa version ;
aucune ne doit lire celle de l'autre avant la décision ; le back-office doit tout voir sauf le
code de livraison ; et la décision doit revenir à chacun avec **son** montant. Le harnais joue
cette chaîne en trente secondes.

## Les règles

**RG-WEB-13 — Le Voyageur ne lit que la catégorie du signalement.** Ni le récit, ni les photos,
ni la solution souhaitée par l'Expéditeur — à l'écran comme dans l'email. *(A68.)*

**RG-WEB-14 — L'Expéditeur apprend que le Voyageur a répondu, jamais ce qu'il a dit.** La
version du Voyageur ne sert qu'à la médiation. *(D55 5A.)*

**RG-WEB-15 — La version se donne une fois, en cinquante caractères au moins ; elle n'écrit à
personne.** Après l'envoi, le formulaire ne revient pas, même au rechargement ; aucun email ne
part ni vers l'un ni vers l'autre.

**RG-WEB-16 — Un deal clos par la médiation le dit, et ne se note pas.** Le suivi de
l'Expéditeur annonce « Clos par la médiation », jamais « sans signalement de ta part » ; aucun
des deux ne peut noter l'autre. *(ANO-WEB-04, D54 4B.)*

**RG-WEB-17 — La décision revient à chacun avec son montant seul.** L'Expéditeur lit le
remboursement, le Voyageur son versement ; ni l'écran ni l'email de l'un ne porte le montant de
l'autre ; le motif de la médiation est lu par les deux.

**RG-WEB-18 — Le jeu d'essai capture ce qu'un vrai deal capture.** Tout deal accepté du seed
porte `capturedAt` et un `chargeId` : le portefeuille et les files finances lisent la même
vérité que sur un deal réel. *(ANO-WEB-05.)*

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 18 | L'Expéditeur signale avec un récit de 12 caractères | compteur « n / minimum 50 caractères », envoi impossible | oui |
| 19 | Le dossier complet est envoyé | numéro `YAM-XXXX`, fil fermé, accusé avec dossier, gel et 48 h ouvrées | oui |
| 20 | Le Voyageur ouvre le deal et reçoit l'email | catégorie seule ; le récit et les photos n'apparaissent nulle part | oui |
| 21 | Le Voyageur donne sa version (photo) | « Version envoyée », bouton disparu après rechargement, aucun email | oui |
| 22 | La médiatrice tranche 15,00 € de remboursement partiel | récapitulatif 15,00 / 40,00 / 6,60 €, « Décision enregistrée », le code de livraison absent du dossier | oui |
| 23 | Chacun relit son deal et son email | son montant seul, le même motif, « Clos par la médiation », aucun « Noter » | oui |
| 24 | Finances › Paiements de l'Expéditeur | « Remboursé 15,00 € le … », « + 15,00 € » | oui |

---

# L'annulation tardive — ce que WEB-E2E-3 fait respecter

*(PR `chore/e2e-parcours-3`, 09/09/2026 — cahier 01-WEB chapitre 6, ANN-01 / D50.)*

## Le besoin

Annuler à moins de 48 h du départ coûte la moitié du prix : le Voyageur avait réservé sa
capacité. L'Expéditrice doit lire ce montant AVANT de confirmer, pouvoir renoncer sans
conséquence, et retrouver ensuite les mêmes chiffres partout — son remboursement, la
compensation du Voyageur, les kilos rendus au trajet, les emails.

## Les règles

**RG-WEB-19 — La fenêtre d'annulation dit le montant remboursé et la retenue avant tout geste.**
À moins de 48 h : « Tu seras remboursée de » la moitié, « Une retenue de 50 % … reversée au
Voyageur ». « Garder l'envoi » ne déclenche rien.

**RG-WEB-20 — L'arithmétique est la même à l'écran, dans la réponse du serveur, dans les
Finances des deux côtés et dans les emails.** Remboursement = total ÷ 2 ; compensation du
Voyageur = arrondi(retenue × transport ÷ total) ; écart toléré : un centime.

**RG-WEB-21 — Les kilos annulés reviennent au trajet immédiatement.**

**RG-WEB-22 — Un message reçu se présente comme tel.** La notification dit « Nouveau message »,
montre l'extrait, et mène au fil. *(ANO-WEB-06.)*

**RG-WEB-23 — Le fil d'un deal annulé reste lisible, et ouvert à l'écriture quatorze jours.**

**RG-WEB-24 — Un refus doit conseiller un geste possible.** Le refus d'annuler un trajet qui
porte un deal vivant (D72) doit renvoyer vers un écran qui existe et vers un geste que le
Voyageur peut faire. *(ANO-WEB-07, ouverte.)*

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 25 | Réservation de 3 kg (S, 100 €) sur un trajet à 9,50 €/kg | 31,92 € ; Finances « Autorisé, pas débité » puis « Bloqué chez Yamba » à l'acceptation | oui |
| 26 | Deux messages échangés | chacun reçoit « Nouveau message » | oui |
| 27 | Fenêtre d'annulation à moins de 48 h | 15,96 € remboursés, retenue 15,96 € reversée, « Garder » sans effet | oui |
| 28 | Annulation confirmée | toast, ligne « Annulée », Finances des deux côtés (15,96 € / 14,25 €), kilos rendus, quatre emails | oui |
| 29 | Le Voyageur tente d'annuler son trajet | refus 409 avec le nombre de deals vivants | oui (conseil inapplicable : ANO-WEB-07) |

---

# Le compte neuf — ce que WEB-E2E-4 fait respecter

*(PR `chore/e2e-parcours-4`, 09/09/2026 — cahier 01-WEB chapitre 6, CNF-06 / D71, D63, D65, SES-01.)*

## Le besoin

Un compte neuf est plafonné pendant trente jours, et ces plafonds doivent tomber **avant** tout
argent — jamais après une autorisation bancaire. Le score qui les décide ne se montre à
personne : ni à l'écran, ni dans l'export des données. Et la vie ordinaire du compte doit tenir
ses promesses : une session qui expire, ses appareils, une suppression bloquée tant qu'un deal
est en cours.

## Les règles

**RG-WEB-25 — Un plafond refuse avant tout paiement.** Valeur déclarée, poids et nombre
d'envois du mois sont contrôlés à la demande d'intention de paiement ; rien n'est autorisé, aucune
ligne Finances, aucun email. *(ANO-WEB-08.)*

**RG-WEB-26 — Le score de confiance n'existe pour personne.** Aucune page du membre, aucune page
publique, aucun export ne le mentionne. *(D71.)*

**RG-WEB-27 — L'export des données passe par la porte, puis se télécharge.** Le refus
`SUDO_REQUIRED` ouvre la porte, quel que soit le format de réponse demandé. *(ANO-WEB-09.)*

**RG-WEB-28 — Une session expirée se rattrape sur place.** La fenêtre se pose par-dessus la
page, la reconnexion ne la quitte pas, et le membre refait son geste.

**RG-WEB-29 — La suppression est bloquée avant toute porte.** Un deal en cours ou une demande en
attente affichent le bandeau et les motifs ; aucun code n'est demandé ni envoyé.

# Sécurité de la connexion — throttling et alerte (D78)

*(PR `feat/login-security`, 11/09/2026 — suite d'ANO-WEB-19.)*

## Le besoin

Protéger un compte contre l'essai en masse de mots de passe, et prévenir le titulaire quand une
connexion inhabituelle a lieu — sans imposer de friction (pas de code à chaque connexion).

## Les règles

**RG-SEC-01 — La connexion ralentit après des échecs répétés.** Par compte : 5 échecs → 1 min de
blocage, 10 → 15 min, 15 et au-delà → 1 h. Le compteur repart à zéro dès une connexion réussie.

**RG-SEC-02 — Le blocage ne révèle jamais l'existence d'un compte.** Même refus, même 429, pour une
adresse connue ou non ; le blocage vaut pour l'adresse tapée, quelle qu'elle soit.

**RG-SEC-03 — Le titulaire est alerté d'un acharnement.** À partir du 10e échec, un email
« tentatives de connexion » part vers le compte visé (jamais vers une adresse inconnue), une seule
fois par salve.

**RG-SEC-04 — Une nouvelle connexion est notifiée.** Depuis un appareil non déjà vu, un email dit
quand, quel appareil, quelle IP, quelle localisation approximative, et « si ce n'était pas toi,
sécurise ton compte ». Réglable : nouvel appareil (défaut), chaque connexion, ou aucun.

**RG-SEC-05 — La localisation ne fuit pas par défaut.** Aucune géolocalisation tierce sans décision
explicite de l'exploitant (RGPD) ; sinon, l'email montre l'IP seule.

**RG-SEC-06 — Deux façons de se déconnecter à distance, au choix.** « Déconnecter les autres
appareils » ferme toutes les sessions sauf celle-ci ; « Déconnecter tous les appareils » les ferme
TOUTES, celle-ci comprise (on est alors renvoyé à l'accueil, à reconnecter). Aucune ne demande de
sudo : sécuriser son compte ne doit pas être bloqué.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 30 | Inscription, code, connexion sans « Rester connecté » | compte activé, bienvenue, cookie de session sans expiration | oui |
| 31 | 450 € / 12 kg / sixième demande du mois | refus à l'intention, message unique, rien nulle part | oui |
| 32 | Profil, tableau de bord, page publique, export | aucun score, aucun niveau de risque, aucun point | oui |
| 33 | Session expirée puis un geste | fenêtre par-dessus la page, reconnexion sur place, geste refait | oui |
| 34 | Supprimer mon compte avec un deal en cours | bandeau, motifs, aucune porte, aucun email | oui |

---

# Le refus au pickup — ce que WEB-E2E-5 fait respecter

*(PR `chore/e2e-parcours-5`, 10/09/2026 — cahier 01-WEB chapitre 6, A40, D39, D29 ①.)*

## Le besoin

Au rendez-vous de prise en charge, le Voyageur ouvre le colis. S'il ne correspond pas à ce qui a
été déclaré, il doit pouvoir le **refuser sans se pénaliser** : c'est la garantie qui rend la
vérification possible. L'Expéditrice est remboursée en entier, tout de suite, et prévenue ; les
kilos reviennent au trajet ; et rien de ce refus ne vient noircir la page publique du Voyageur.

## Les règles

**RG-WEB-30 — Un refus au pickup rembourse tout.** Le paiement capturé à l'acceptation est
remboursé intégralement, avant toute écriture en base ; « Mes envois » dit « Annulée »,
Finances « Remboursé {total} le {date} », sans retenue. *(A40, D39.)*

**RG-WEB-31 — Le refus est expliqué, dans l'ordre.** L'Expéditrice reçoit d'abord l'email du
refus, avec la raison choisie par le Voyageur traduite dans sa langue, puis celui du remboursement
émis, du montant intégral.

**RG-WEB-32 — Un refus au pickup n'est pas une annulation fautive.** La ligne de faits du Voyageur
(« n annulations tardives ») ne bouge pas, ni maintenant ni au prochain recalcul de réputation.
*(ANO-WEB-10.)*

**RG-WEB-33 — Les kilos refusés reviennent au trajet**, immédiatement, sans geste du Voyageur.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 35 | Deal accepté, « Refuser le colis », raison, confirmation | fenêtre avec le rappel « ne pénalise jamais ta réputation », toast, statut CANCELLED, remboursement = total | oui |
| 36 | Mes envois, Finances de l'Expéditrice | « Annulée » ; « Remboursé {total} le … », aucune retenue | oui |
| 37 | Emails de l'Expéditrice | refus avec la raison traduite, puis remboursement intégral, sans le mot « retenue » | oui |
| 38 | Page publique du Voyageur avant / après | ligne de faits identique | oui |
| 39 | Trajet du Voyageur | kilos rendus, ligne du deal « Annulé » | oui |

---

# Le destinataire — ce que WEB-E2E-6 fait respecter

*(PR `chore/e2e-parcours-6`, 10/09/2026 — cahier 01-WEB chapitre 6, D69, RGP-02.)*

## Le besoin

Le destinataire n'a pas de compte, n'a rien demandé, et n'a qu'un lien que l'Expéditeur lui a
transmis. Il doit savoir où en est le colis et quoi préparer — et ne rien apprendre d'autre :
ni adresse, ni numéro, ni code, ni photo, ni montant. Yamba ne lui écrit jamais.

## Les règles

**RG-WEB-34 — La page de suivi ne dit que l'essentiel.** Prénoms, corridor, dates, frise et
aide de l'étape ; rien d'autre, ni à l'écran, ni dans le code source, ni dans l'API (liste de
clés fermée). *(D69.)*

**RG-WEB-35 — L'aide change avec l'étape.** À l'atterrissage, elle demande de préparer le code ;
à la remise, elle dit « Bonne réception ! ».

**RG-WEB-36 — L'origine des données est dite.** La mention de confidentialité nomme
l'Expéditeur, ce qu'il a confié, à qui, et quand c'est effacé ; elle mène à la politique de
confidentialité. *(RGP-02.)*

**RG-WEB-37 — Un lien altéré ne révèle rien.** « Ce lien de suivi n'est plus valide », sans
prénom ni corridor ; l'API répond la même chose pour un jeton altéré et un jeton inventé.

**RG-WEB-38 — Yamba n'écrit jamais au destinataire.** Aucun email, aucun SMS ; le lien est
partagé par l'Expéditeur seul.

**RG-WEB-39 — Le bloc d'acquisition mène à de vrais écrans.** « Envoyer un colis » ouvre la
recherche ; « Devenir Voyageur » ouvre l'onboarding (la porte de connexion d'abord, sans compte).
*(ANO-WEB-11.)*

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 40 | Lien ouvert à chaque jalon | frise et aide qui progressent, cinq jalons datés à la remise | oui |
| 41 | Écran, source, API | aucun code, numéro, montant, lieu, photo ; huit clés exactement | oui |
| 42 | Mention de confidentialité | texte exact, lien vers la politique | oui |
| 43 | Bloc d'acquisition | recherche ; porte de connexion puis onboarding | oui |
| 44 | Jeton altéré d'un caractère | « plus valide », sans rien de plus, 404 identique à un jeton inventé | oui |
| 45 | Boîte du destinataire | aucun email ; tous les emails vont à des membres | oui |

---

# L'accueil du visiteur — ce que le chapitre 5.1 fait respecter

*(PR `chore/recette-web-5-1`, 10/09/2026 — cahier 01-WEB chapitre 5.1, WEB-ACC-1 à 12.)*

## Le besoin

Un visiteur arrive sur l'accueil sans compte. Il doit comprendre le produit en une page, chercher
un trajet en trois champs, changer de langue et de thème, lire les textes légaux, et n'être
trompé par rien : ni par un bouton qui ne fait rien, ni par une icône qui mène ailleurs. C'est le
premier geste de tout le monde, et aucun parcours du chapitre 6 ne le couvrait (ils entrent par
l'adresse d'un trajet).

## Les règles

**RG-WEB-40 — « Rechercher » cherche.** Depuis l'accueil, deux villes et « Rechercher » ouvrent
la page de résultats, qui interroge exactement ce qui a été saisi — sans second clic.
*(ANO-WEB-12.)*

**RG-WEB-41 — Une ville choisie dans la liste est cherchée par son nom.** Le libellé « Ville,
Pays » est une aide à la lecture ; la recherche compare la ville. Le pays tapé à la main reste
cherché tel quel. *(ANO-WEB-13.)*

**RG-WEB-42 — La première liste de suggestions vient, quel que soit le rythme de frappe.**
*(ANO-WEB-14.)*

**RG-WEB-43 — Ce qui n'existe pas encore est annoncé comme tel.** Les réseaux sociaux portent
« Bientôt disponible » et ne mènent nulle part tant que les comptes n'existent pas. *(ANO-WEB-15.)*

**RG-WEB-44 — La langue affichée est la langue déclarée.** `<html lang>` suit la bascule, au
rendu comme après un clic. *(ANO-WEB-16.)*

**RG-WEB-45 — La porte d'identité se referme sans conséquence.** « Plus tard », Échap et le
fond referment ; la page est intacte, rien n'est parti vers le serveur.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 46 | Accueil visiteur | en-tête, barre, pied de page, aucun squelette, console propre hors sonde | oui |
| 47 | FR → EN → FR, rechargement | `/en` puis `/fr`, `lang` fidèle, aucune clé brute | oui |
| 48 | Thème sombre | conservé au rechargement, contraste AA, retour au clair | oui |
| 49 | CGU, confidentialité | un texte, un seul `main` | oui |
| 50 | Icônes sociales | « Bientôt disponible », aucun onglet | oui |
| 51 | « Partager un trajet » puis trois fermetures | porte par-dessus la page, refermée sans requête | oui |
| 52 | Paris → Brazzaville depuis l'accueil | `/search`, titre, deux trajets du seed | oui |
| 53 | Inversion puis « Rechercher » | Brazzaville → Paris, aucun trajet | oui |
| 54 | Accueil connecté, déconnexion | menu utilisateur ; puis « Connexion », cookies absents | oui |

---

# L'inscription — ce que le chapitre 5.2 fait respecter

*(PR `chore/recette-web-5-2`, 10/09/2026 — cahier 01-WEB chapitre 5.2, WEB-INS-1 à 16.)*

## Le besoin

Une personne crée son compte avec une adresse email et un code à six chiffres. Elle doit savoir
ce qu'on attend d'elle (champ par champ, règle par règle), ne pas pouvoir s'inscrire sans avoir
accepté les conditions, être protégée contre quelqu'un qui devinerait son code, et pouvoir se
tromper d'adresse sans conséquence. Le produit garde la trace de son consentement et de sa
langue. Le parcours Google existe mais reste fermé tant que la clé n'est pas posée.

## Les règles

**RG-WEB-46 — Pas de compte sans consentement.** La case d'acceptation est obligatoire ; sans
elle, rien ne part vers le serveur et un message le dit. Avec elle, deux lignes `ConsentLog`
(`TERMS`, `PRIVACY`) portent la version des textes, l'horodatage serveur, l'adresse IP et le
navigateur.

**RG-WEB-47 — La langue de l'écran devient la langue du compte.** Un compte créé sur `/fr` porte
`preferredLocale: "fr"` ; c'est elle qui choisit la langue des emails (D44).

**RG-WEB-48 — Le code vaut dix minutes, à l'écran comme dans l'email.** Le compte à rebours
démarre à 10:00 et l'email annonce la même validité ; un renvoi repart de 10:00 avec un NOUVEAU
code.

**RG-WEB-49 — Cinq codes faux bloquent la saisie une minute, côté serveur.** Les quatre premiers
échecs annoncent les essais restants ; le cinquième bloque, l'écran désactive la saisie, et le
blocage survit à un rechargement (le compteur vit sur le serveur, `OTP_LOCKED`). **Un renvoi de
code ne rouvre pas le compteur** : le sixième échec est le sixième.

**RG-WEB-50 — Une règle violée, une phrase.** Le mot de passe est jugé règle par règle dans
l'ordre du produit (longueur, minuscule, majuscule, chiffre, spécial, date, suite, données
personnelles) ; le message nomme la PREMIÈRE règle manquante, en une phrase, jamais « tous les
critères ». Un indicateur de force accompagne la saisie.

**RG-WEB-51 — Une adresse déjà connue est refusée sans rien envoyer.** Ni code, ni inscription
en attente, ni email à l'adresse existante ; le message sous le champ tutoie (ANO-WEB-18).

**RG-WEB-52 — Se tromper d'adresse ne coûte rien.** « Recommencer » demande confirmation, annule
l'inscription en attente et rend un formulaire vide.

**RG-WEB-53 — L'adresse en attente est affichée masquée.** L'écran du code montre
`n*********5@r***.dev` ; un écran photographié ou partagé ne livre pas l'adresse. *(Écart de
cahier consigné, décision recommandée : garder le masquage.)*

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 55 | Écran d'inscription | mention de confiance, titre, cinq champs et indices, case unique à deux liens, Google et Facebook, « Connecte-toi » | oui |
| 56 | Facebook | inerte : aucune fenêtre, requête ou erreur | oui |
| 57 | Formulaire vide | quatre messages nommés, rien ne part | oui |
| 58 | `pas-un-email` | « Saisis un e-mail valide. » au blur | oui |
| 59 | Six mots de passe fautifs | une phrase chacun, une règle chacun ; indicateur de force | oui (cas e : « minuscule », écart consigné) |
| 60 | Sans la case, puis avec | refus expliqué ; puis écran du code, 10:00 décroissant, email avec code et « 10 minutes » | oui (adresse masquée, écart consigné) |
| 61 | Cinq codes faux, rechargement | 4 → 1 restants, blocage d'une minute, saisie désactivée, `OTP_LOCKED` après rechargement | oui |
| 62 | Renvoi après la minute | « Code renvoyé », bouton temporisé, nouvel email, 10:00 ; 6e et 7e échecs : 4 puis 3 restants | oui |
| 63 | Collage du bon code | six cases remplies, `/login?verified=1`, « Compte activé », email Bienvenue ; en base TERMS + PRIVACY, `fr`, mot de passe | oui |
| 64 | Adresse d'Aminata | refus sous le champ, aucun email | oui |
| 65 | « Recommencer » | confirmation exacte, `cancel`, formulaire vide | oui |
| 66 | Google sans clé | « Connexion Google bientôt disponible », désactivé, sur les deux écrans | oui |
| 67 | Parcours Google | ⏭ sans clé ; à la main quand elle sera posée | ⏭ |

---

# Connexion et sessions — ce que le chapitre 5.3 fait respecter

*(PR `chore/recette-web-5-3`, 11/09/2026 — cahier 01-WEB chapitre 5.3, WEB-CNX-1 à 13.)*

## Le besoin

Un membre se connecte, choisit ou non de rester connecté, voit ses appareils, en déconnecte,
et confirme ses gestes sensibles par un code. Le tout sans jamais révéler si un compte existe,
sans perdre sa page quand la session expire, et sans qu'un compte suspendu puisse entrer.

## Les règles

**RG-WEB-54 — Le même refus, que le compte existe ou non.** Un mauvais mot de passe et une
adresse inconnue donnent le même statut (401) et le même message, au corps près (temps constant).

**RG-WEB-55 — Deux profils de session.** Sans « Rester connecté » : déconnexion après 60 minutes
sans activité (cookie de session). Avec : 7 jours d'inactivité, 30 jours de vie absolue (cookie
persistant). La case est **décochée** par défaut.

**RG-WEB-56 — La session expirée se rouvre sur place.** Quand la session meurt pendant qu'une
page est ouverte, une fenêtre de reconnexion se pose PAR-DESSUS ; après reconnexion, la page
reprend là où elle était. Jamais d'écran d'erreur ni de renvoi brutal.

**RG-WEB-57 — Les appareils se listent et se déconnectent.** La rubrique Sécurité liste chaque
session (navigateur + système, dernière activité, IP, « cet appareil »), permet d'en déconnecter
une (message de confirmation) ou toutes les autres ; la session déconnectée meurt à sa prochaine
action.

**RG-WEB-58 — Un geste sensible passe par une porte, et un code ouvre une fenêtre de 15 minutes.**
Changer le mot de passe, l'adresse, exporter ou effacer ses données répond 403 `SUDO_REQUIRED` ;
un code envoyé par email ouvre une fenêtre de 15 minutes, **liée à l'appareil**, qui couvre les
gestes suivants sans nouveau code — sauf le changement de mot de passe (ou d'adresse), qui la
referme.

**RG-WEB-59 — Un compte suspendu ne se connecte plus.** La connexion est refusée
(« Ton compte est suspendu… »), les sessions vivantes sont révoquées, et un email l'explique.

**RG-WEB-60 — (dette) La connexion par mot de passe doit avoir un verrou anti-force-brute.**
*(ANO-WEB-19, ouverte : à ce jour aucun verrou par compte ; décision et PR dédiées.)*

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 68 | Écran de connexion | mentions, champs, « Afficher le mot de passe », « Oublié ? », case décochée + aide, Google/Facebook, « Inscris-toi » | oui |
| 69 | Mauvais mot de passe / adresse inconnue | même 401, même corps, aucun cookie | oui |
| 70 | Connexion standard | en-tête membre, prénom, cookies ; refresh = cookie de session | oui |
| 71 | Douze mauvais essais | un verrou (429) | **non — ANO-WEB-19** |
| 72 | Cookies supprimés + action serveur | « Ta session a expiré » sur place, formulaire dans la fenêtre, reprise | oui |
| 73 | « Rester connecté » | cookie persistant (≈ 30 j), « connexion mémorisée » sur la session | oui |
| 74 | Appareils connectés | navigateur+système, activité, IP, « cet appareil » | oui |
| 75 | Déconnecter un appareil / tous les autres | message, ligne(s) disparue(s), B perd sa session | oui |
| 76 | Geste sensible | 403 SUDO_REQUIRED, porte, code, geste rejoué | oui |
| 77 | Second geste dans les 15 min | aucun nouveau code | oui (fenêtre dédiée, cf. écart) |
| 78 | Fenêtre sudo depuis un autre appareil | code redemandé | oui |
| 79 | Compte suspendu | refus, sessions révoquées, email | oui |

---

# Mot de passe et adresse email — ce que le chapitre 5.4 fait respecter

*(PR `chore/recette-web-5-4`, 11/09/2026 — cahier 01-WEB chapitre 5.4, WEB-MDP-1 à 6.)*

## Le besoin

Un visiteur qui a oublié son mot de passe le réinitialise par un code, sans qu'on lui dise si son
compte existe. Un membre change son mot de passe et son adresse email en confirmant son identité,
et ces gestes ferment ses autres sessions.

## Les règles

**RG-WEB-61 — « Mot de passe oublié » ne révèle rien.** La réponse est la même pour une adresse
connue et une adresse inconnue ; aucun email ne part pour une adresse inconnue.

**RG-WEB-62 — La réinitialisation passe par un code de 10 minutes.** Le code arrive par email,
les règles de force du mot de passe s'appliquent, et l'ancien mot de passe cesse de fonctionner.

**RG-WEB-63 — Un nouveau mot de passe doit différer de l'actuel.** Le changement est refusé sinon
(`PASSWORD_SAME_AS_CURRENT`).

**RG-WEB-64 — Changer son mot de passe ferme les autres sessions.** Un email de confirmation
part ; toutes les autres sessions tombent ; la session courante reste.

**RG-WEB-65 — Le code de changement d'adresse va sur la NOUVELLE adresse.** Une adresse déjà prise
est refusée avant tout envoi ; l'adresse du compte ne change qu'après confirmation du code reçu
sur la nouvelle adresse.

**RG-WEB-66 — L'ancienne adresse est informée, jamais sollicitée.** Après le changement, l'ancienne
reçoit une information « …a changé » sans lien ni code ; les autres sessions tombent ; la connexion
se fait avec la nouvelle adresse.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 80 | Oublié : adresse inconnue | écran avance, aucun email | oui |
| 81 | Réinitialisation | code 10 min, règles de force, nouveau OK / ancien KO | oui |
| 82 | « Retour à la connexion » | retour à /login | oui |
| 83 | Changer le mot de passe : identique | refus PASSWORD_SAME_AS_CURRENT | oui |
| 84 | Changer le mot de passe : valide | email, autres sessions fermées, courante ouverte | oui |
| 85 | Changer l'adresse : prise / libre | refus EMAIL_ALREADY_USED ; code sur la nouvelle ; compte inchangé | oui |
| 86 | Confirmer l'adresse | adresse changée, ancienne informée sans code, autres sessions fermées, connexion sur la nouvelle | oui |

---

# Profil, avatar et page publique — ce que le chapitre 5.5 fait respecter

*(PR `chore/recette-web-5-5`, 11/09/2026 — cahier 01-WEB chapitre 5.5, WEB-PRO-1 à 10.)*

## Le besoin

Un membre tient son profil (nom, date de naissance, avatar) et décide de ce qui est public.
Un Voyageur a en plus un nom affiché et une présentation. La page publique montre une identité
lisible et une réputation honnête, sans jamais exposer la date de naissance ni inventer une note.

## Les règles

**RG-WEB-67 — Les champs Voyageur sont réservés aux Voyageurs.** « Nom affiché » et « présentation »
(≤ 300 caractères) n'existent que pour un compte qui a une page Voyageur.

**RG-WEB-68 — Prénom et nom : de 2 à 40 caractères.** Hors bornes, refus sous le champ, rien n'est
écrit ; un prénom valide se reflète aussitôt dans le menu utilisateur.

**RG-WEB-69 — 16 ans au moins, et la date de naissance ne s'affiche jamais.** Moins de 16 ans
(`TOO_YOUNG`) ou date future (`IN_THE_FUTURE`) sont refusés ; la date sert Stripe, jamais la page
publique.

**RG-WEB-70 — L'avatar : 2 Mo au plus, formats image.** Un fichier trop lourd est refusé côté
navigateur, sans requête ; le retrait rend l'initiale par défaut partout et l'ancien fichier
devient introuvable chez l'hébergeur.

**RG-WEB-71 — La réputation est honnête ou tait sa jeunesse.** Un Voyageur sans avis est
« Nouveau Voyageur » (« Moins de 3 Deals terminés. »), jamais « ⭐ 0.0 · 0 deals ».

**RG-WEB-72 — L'adresse publique ne change jamais.** `/u/<slug>` est stable : un lien partagé ne
meurt pas, même après un changement de profil.

**RG-WEB-73 — Masquer sa page n'est pas se cacher d'un deal.** Masquée, la page renvoie 404 aux
autres ; le propriétaire la voit avec une mention « masquée » (ANO-WEB-21) ; ses trajets publiés
restent visibles, avec son prénom.

**RG-WEB-74 — La ville est affichée sur choix.** « Afficher ma ville » la montre puis la cache,
sans toucher au reste.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 87 | Profil Expéditeur pur | champs de base, deux bascules, pas de champs Voyageur | oui |
| 88 | Profil Voyageur | nom affiché, présentation /300, « Voir mon profil public » | oui |
| 89 | Prénom 1 / 41 / valide | refus sous le champ ; valide reflété dans le menu | oui |
| 90 | Date 12 ans / future / 30 ans | TOO_YOUNG / IN_THE_FUTURE / accepté ; jamais affichée | oui |
| 91 | Avatar > 2 Mo | refus navigateur, aucune requête | oui |
| 92 | Avatar réel (upload/retrait) | affiché puis retiré, ancien fichier introuvable | ⏭ (ImageKit) |
| 93 | Page publique Voyageur | identité, niveau nommé, pas de « 0.0 », Suivre, Signaler | oui |
| 94 | Adresse stable | `/u/slug` répond après un changement ; identité « Prénom N. » | oui (écart : nom affiché non montré) |
| 95 | Masquer la page | 404 visiteur, bannière propriétaire, trajet visible | oui |
| 96 | Afficher / masquer la ville | apparaît puis disparaît | ⏭ (seed sans ville) |

---

# Devenir Voyageur : onboarding et Stripe — ce que le chapitre 5.6 fait respecter

*(PR `chore/recette-web-5-6`, 11/09/2026 — cahier 01-WEB chapitre 5.6, WEB-VOY-1 à 7.)*

## Le besoin

Un membre devient Voyageur en deux étapes : son profil (nom affiché, présentation, téléphone,
adresse), puis la connexion de son compte de paiement via Stripe. Il peut publier des trajets dès
le profil fait ; l'argent n'est exigé qu'au moment d'accepter un deal.

## Les règles

**RG-WEB-75 — L'onboarding a deux étapes nommées.** « Votre profil » puis « Paiement » ; la
seconde ne s'ouvre qu'après la première.

**RG-WEB-76 — Le téléphone est contrôlé.** Un numéro mal formé est refusé sous le champ ; le
profil enregistré fait passer le badge du menu à « Profil à compléter ».

**RG-WEB-77 — Publier n'exige pas Stripe.** Un Voyageur au profil fait, sans Stripe, publie ses
trajets. Le verrou profil+Stripe (D31) est au moment d'**accepter** une demande.

**RG-WEB-78 — Le RIB se saisit chez Stripe, jamais chez Yamba.** L'étape Paiement mène à Stripe
Connect (Express) ; aucun IBAN n'est demandé dans un formulaire Yamba.

**RG-WEB-79 — Le retour de Stripe active le profil.** Une fois Stripe complété, le statut devient
« Voyageur actif » et un email « Ton profil Voyageur est actif » part. *(Vérifié manuellement :
la complétion Express passe par le flux hébergé de Stripe, non automatisable.)*

**RG-WEB-80 — Accepter sans onboarding complet est refusé.** Le serveur répond
`CARRIER_ONBOARDING_REQUIRED` ; rien n'est débité, la demande reste en attente. *(Verrou D31,
testé unitairement ; recette de bout en bout avec le chapitre 5.12.)*

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 97 | Entrée « Devenir Voyageur » | wizard, deux étapes, Profil active | oui |
| 98 | Étape Profil | téléphone mal formé refusé ; badge « Profil à compléter » | oui |
| 99 | Publier sans Stripe | trajet PUBLISHED | oui |
| 100 | Étape Paiement | « Connecter avec Stripe », aucun IBAN, redirection stripe.com | oui |
| 101 | Retour de Stripe | « Voyageur actif » + email | ⏭ manuel (Express hébergé) |
| 102 | Accepter sans onboarding | refus, rien débité | ⏭ (5.12 ; D31 unit-testé) |
| 103 | Voir mes virements sur Stripe | tableau de bord (nouvel onglet) / « Finalise d'abord » | ⏭ manuel |


---

# Publier un trajet et son cycle de vie — ce que le chapitre 5.7 fait respecter

*(PR `chore/recette-web-5-7` (#272), 11/09/2026 — cahier 01-WEB chapitre 5.7, WEB-TRJ-1 à 21.)*

## Le besoin

Un Voyageur décrit son trajet en trois étapes (trajet, conditions, vérification), le garde en
brouillon aussi longtemps qu'il veut, le publie quand il est complet, puis le pilote : masquer,
remettre en ligne, annuler, restaurer, archiver, dupliquer. Ce qu'il peut faire dépend de l'état
du trajet et de ce qu'il porte ; c'est le serveur qui le dit, l'écran ne fait que le refléter.

## Les règles

**RG-WEB-81 — Trois étapes, un brouillon à tout moment.** « Trajet », « Conditions »,
« Vérification » ; « Brouillon » est disponible dès l'ouverture. Les justificatifs se déposent
dès l'étape 1.

**RG-WEB-82 — Le prix au kilo est pré-rempli et borné, la suggestion ne bloque jamais.** Curseur
de 5 à 20 €/kg ; une ancre de marché (basse / médiane / haute) et un verdict (« Prix juste »,
« Sous le marché », « Au-dessus ») ; tout prix reste enregistrable.

**RG-WEB-83 — Le gain net suit la capacité et le prix.** Curseur de 2 à 30 kg ; « Si tes N kg
partent — N × prix — net, versé à J+4 après livraison » ; plancher de 8 € par envoi ; tolérance de
poids ≤ 10 % au pickup.

**RG-WEB-84 — Huit familles, toutes acceptées par défaut.** Chaque famille est acceptée,
surchargée (en %) ou refusée ; le résumé replié nomme exactement les écarts.

**RG-WEB-85 — Un forfait bagage exige la capacité correspondante et un montant positif.** Soute
23 kg, cabine 12 kg : sous le seuil la ligne est grisée (« Monte ta capacité à … ») ; au-dessus,
un équivalent au kilo est affiché ; un forfait à 0 € est refusé par le serveur. L'incohérence
forfait / capacité est refusée **brouillon compris** (RG-WEB-88).

**RG-WEB-86 — Les lieux dépendent du mode de transport, et il en faut un de chaque pour publier.**
Avion : aéroport et ville ; train : gare et ville. Modes « Exact », « Rayon n km », « Ville
entière ». Sans lieu de remise ou de livraison, la publication est refusée avec son code.

**RG-WEB-87 — Il n'y a pas de réservation instantanée.** Chaque demande passe par l'accord du
Voyageur, sous 24 h.

**RG-WEB-88 — Le brouillon accepte l'incomplet, sauf l'incohérence bagage.** Un brouillon avec
le seul itinéraire est enregistré ; un forfait soute avec 5 kg de capacité est refusé même en
brouillon.

**RG-WEB-89 — Chaque garde de publication a un code, et le trajet reste en brouillon.** Date
manquante, date passée, prix ou capacité manquants, lieu de remise ou de livraison manquant :
refus avec `details.code`, statut inchangé.

**RG-WEB-90 — Masquer et remettre en ligne sont réversibles et visibles.** Masqué = hors
recherche, badge « Masqué » / « Hidden » ; remis en ligne = réapparaît, « En ligne » / « Online ».
Jamais les libellés d'une version antérieure.

**RG-WEB-91 — L'écran n'offre que ce que le serveur permet.** `allowedActions` fait foi : un
brouillon ne se masque ni ne s'annule ; un trajet réservé ne se modifie pas (`TRIP_NOT_EDITABLE`
si l'on force) ; un archivé ne se restaure pas.

**RG-WEB-92 — Annuler un trajet qui porte un deal vivant est refusé (D72).** À l'écran comme par
l'API : `409 TRIP_HAS_ACTIVE_DEALS`, le nombre de deals est nommé, le trajet reste en ligne. Un
trajet libre s'annule, se restaure en brouillon si son départ n'est pas passé, s'archive
irréversiblement ; dupliquer est toujours permis et crée un nouveau brouillon.

**RG-WEB-93 — Le Voyageur ne réserve pas son propre trajet.** Sur sa page publique : « C'est
votre trajet », modifier / gérer, aucun « Réserver ».

**RG-WEB-94 — « Masqué par Yamba » s'impose au Voyageur.** Bandeau sur le détail ; page publique
introuvable pour les autres ; hors recherche ; le Voyageur ne lève pas le masquage.

**RG-WEB-95 — Modifier un trajet rouvre TOUTES ses valeurs, quel que soit le canal qui l'a
créé.** Les dates et heures sont dérivées de l'instant enregistré quand les chaînes saisies
manquent (ANO-WEB-22).

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 104 | Ouvrir « Créer un trajet » | trois étapes, « Brouillon », trois modes | oui |
| 105 | Étape 1 : mode, itinéraire, dates | heures locales à chaque lieu | ⏭ Google ; ANO-WEB-23 ouverte |
| 106 | Prix au kilo | pré-rempli, 5–20, ancre et verdict | oui (« Ton prix = ton net » à trancher) |
| 107 | Capacité et gain | 2–30, 23 × 11,50 = 264,50, J+4, 8 €, ≤ 10 % | oui |
| 108 | Huit familles | résumé exact ; les huit dépliées | oui |
| 109 | Forfaits bagage | grisés sous 23 / 12 kg ; ≈ €/kg ; 0 refusé | oui |
| 110 | Lieux | rendus ; cartes par mode ; Exact / Rayon / Ville entière | oui |
| 111 | Réservation instantanée | absente ; « ton accord sous 24 h » | oui |
| 112 | Vérification | « Prix & capacité », « Aperçu public » | oui |
| 113 | Publier | PUBLISHED, « En ligne », trouvable | oui |
| 114 | Brouillon incomplet / incohérence bagage | 201 DRAFT / refus brouillon compris | oui |
| 115 | Gardes a → f | code par garde, reste DRAFT | oui |
| 116 | Masquer / remettre en ligne | PAUSED hors recherche, PUBLISHED de retour, badges FR/EN | oui |
| 117 | Actions permises | selon l'état ; `edit` absent si réservé | oui |
| 118 | Trajet réservé | `TRIP_NOT_EDITABLE` | oui |
| 119 | Annuler avec deal vivant | 409, message, reste en ligne (écran + API) | oui |
| 120 | Annuler un trajet libre | CANCELLED, hors recherche | oui |
| 121 | Restaurer puis archiver | DRAFT ; ARCHIVED irréversible | oui |
| 122 | Dupliquer | nouveau brouillon, original inchangé | oui |
| 123 | Sa propre page publique | « C'est votre trajet », pas de « Réserver » | oui |
| 124 | Masqué par Yamba | bandeau ; introuvable ; hors recherche | oui (email non vérifié) |


---

# Justificatifs et billet vérifié — ce que le chapitre 5.8 fait respecter

*(PR `chore/recette-web-5-8` (#273), 11/09/2026 — cahier 01-WEB chapitre 5.8, WEB-DOC-1 à 6.)*

## Le besoin

Un Voyageur joint des justificatifs à son trajet (billet, itinéraire…). Le billet suit un cycle
de vérification par l'équipe : en vérification, vérifié (badge public « Billet vérifié »), ou
rejeté avec un motif expliqué — et il peut être redéposé. Le badge rassure l'Expéditeur ; il
n'est jamais une condition pour publier ni pour réserver.

## Les règles

**RG-WEB-96 — Au plus 5 documents par trajet, 5 Mo chacun, PDF / JPG / PNG / HEIC.** Le
navigateur refuse avant tout envoi et le dit (« Le fichier dépasse 5 Mo. ») ; à la limite, l'écran
l'explique ; le serveur refuse de toute façon (`DOCUMENT_LIMIT_REACHED`, `DOCUMENT_TOO_LARGE`).

**RG-WEB-97 — Quatre statuts de billet.** « Non soumis » → « En vérification » dès qu'un billet
est déposé → « Vérifié » ou « Rejeté » par l'équipe ; un nouveau dépôt après rejet repasse « En
vérification ». Retirer le dernier billet ramène à « Non soumis ».

**RG-WEB-98 — Seule l'équipe valide ou rejette.** Permission `tickets.review` (SUPPORT,
MEDIATOR) ; jamais son propre billet ; un document déjà examiné ne se réexamine pas.

**RG-WEB-99 — Un rejet a toujours un motif fermé, expliqué en clair.** Illisible, dates
différentes, nom différent, document non recevable ; l'email au Voyageur nomme le motif dans sa
langue, jamais un code.

**RG-WEB-100 — La validation se voit et s'annonce.** Statut « Vérifié » pour le Voyageur, badge
« Billet vérifié » sur la page publique et dans la recherche, email de confirmation dans la langue
du Voyageur.

**RG-WEB-101 — Le billet ne bloque rien.** Publier et réserver fonctionnent sans billet vérifié ;
un trajet rejeté reste en ligne.

**RG-WEB-102 — Un email métier qui ne part pas laisse une trace.** Aucun envoi best-effort n'est
silencieux : l'échec est journalisé.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 125 | Déposer deux justificatifs | listés ; « En vérification » | oui (type non choisissable : ANO-WEB-24 ouverte) |
| 126 | > 5 Mo ; 6ᵉ document | refus dit, rien envoyé ; limite dite ; 400 serveur | oui |
| 127 | Statut du billet de `bzv-upcoming` | « En vérification » | oui |
| 128 | Billet validé | « Vérifié », badge public, email FR | oui |
| 129 | Billet rejeté (motif) | « Rejeté », email en clair, nouveau dépôt → « En vérification » | oui |
| 130 | Sans billet vérifié | publiable, réservable, badge absent | oui |


---

# Recherche, filtres, tri, état vide — ce que le chapitre 5.9 fait respecter

*(PR `chore/recette-web-5-9` (#274), 11/09/2026 — cahier 01-WEB chapitre 5.9, WEB-RCH-1 à 15.)*

## Le besoin

Un Expéditeur trouve un trajet : liste complète ou corridor, prix lisible pour SON colis, tris,
familles acceptées, filtres de confiance ; et quand il n'y a rien, une alerte. La page publique
d'un trajet dit tout ce qu'il faut pour réserver. Ce qui a disparu ou est sanctionné disparaît
sans rien révéler.

## Les règles

**RG-WEB-103 — La liste complète a un titre, un sous-titre et des onglets de mode.** « Tous les
trajets disponibles » ; seuls les trajets EN LIGNE à venir y sont ; « Charger plus » au-delà de
dix.

**RG-WEB-104 — Le titre suit les critères.** Départ seul, arrivée seule, date seule, corridor.

**RG-WEB-105 — Une carte au kilo dit le prix, la place et un exemple.** « prix au kilo »,
« n €/kg », « n kg dispo », « ex. 2 kg ≈ … € tout compris » ; jamais un prix à zéro, jamais un
tiret d'heure, jamais une note à 0,0 ; un compteur de vues seulement au-dessus de zéro.

**RG-WEB-106 — Le poids du colis recalcule prix et tri.** Curseur 0,5–30 kg ; « Prix et tri
calculés pour n kg · trajets sans assez de place exclus » ; « Plus assez de place » quand les
kilos restants manquent ; exclusion quand la capacité totale manque ; poids mémorisé sur
l'appareil et repris par la réservation.

**RG-WEB-107 — Sans poids, le prix comparable est celui d'un colis de 2 kg.** transport
`max(2 × €/kg, 8 €)` + service `max(12 %, 3 €)`.

**RG-WEB-108 — Trois tris, calculés par le serveur.** Départ le plus tôt, prix le plus bas (pour
le poids en cours, trajets sans prix exclus), mieux notés (jamais de note fictive).

**RG-WEB-109 — Le filtre famille exclut les refus et annonce les suppléments avant le clic.**
Plusieurs familles = toutes acceptées ; un trajet sans position accepte tout ; chaque puce porte
son compte, une puce à 0 est désactivée.

**RG-WEB-110 — Un filtre de confiance sans candidat est masqué, pas grisé.**

**RG-WEB-111 — Une recherche sans résultat propose une alerte.** « Aucun trajet ne correspond ? »
+ « Créer une alerte pour ce trajet ». *(Écart consigné : le titre « Aucun trajet trouvé » et le
message « filtres » sont alors remplacés — à trancher.)*

**RG-WEB-112 — Une erreur de chargement est dite sans jargon et se réessaie.**

**RG-WEB-113 — La page publique d'un trajet dit tout pour réserver.** Voyageur, mode, ancienneté,
prix au kilo, place, familles avec leur statut, forfaits, estimation (2 kg ou poids mémorisé) tout
compris, plancher, lieux, politique d'annulation, objets interdits, « Réserver », « Signaler » ;
jamais « Réservation bientôt disponible ».

**RG-WEB-114 — Une vue par visiteur et par jour.** Rien n'est affiché à zéro.

**RG-WEB-115 — Un trajet disparu répond « introuvable » sans rien révéler.** Annulé, masqué ou
inexistant : même page, même 404.

**RG-WEB-116 — La suspension d'un compte retire ses trajets par lecture.** Aucune écriture sur le
trajet ; la levée les fait revenir.

**RG-WEB-117 — Un avatar distant ne fait pas tomber une page** (ANO-WEB-27) ; **tout membre peut
poser son avatar** (ANO-WEB-28, ouverte).

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 131 | Liste complète | titre, sous-titre, onglets, trajets à venir | oui (compteur « Résultats disponibles » absent : à trancher) |
| 132 | Titres dynamiques | quatre formes | oui |
| 133 | Carte au kilo | 11,50 €/kg · 23 kg · ex. 2 kg ≈ 26 € · rien à zéro | oui |
| 134 | Poids 3 kg | 38,64 € (API) / ≈ 39 € (carte), exclusions, mémorisé | oui |
| 135 | Tout effacer | 2 kg, 26 € / 22 € | oui |
| 136 | Trois tris | ordre = API | oui |
| 137 | Familles | refus exclu, +20 % annoncé, comptes | oui |
| 138 | Confiance | lignes à 0 masquées | oui (branche « proposé » non exercée) |
| 139 | État vide | bloc alerte | oui (titre remplacé : à trancher) |
| 140 | Vide par filtres | message + Tout effacer | oui (jamais avec un corridor : à trancher) |
| 141 | Erreur | message, Réessayer | oui |
| 142 | Page publique | tout le bloc, Réserver, pas de « bientôt » | oui (statuts en infobulle : à trancher) |
| 143 | Vues | une par visiteur/jour | oui |
| 144 | Trajet annulé | introuvable, 404 | oui |
| 145 | Compte suspendu | trajet absent, intact en base | oui |
| 146 | Avatar distant | la page tient | oui (ANO-WEB-27 close) |
| 147 | Second avatar | 200 | **non** — 500 P2002 (ANO-WEB-28 ouverte, `test.fail`) |


---

# Alertes de route — ce que le chapitre 5.10 fait respecter

*(PR `chore/recette-web-5-10` (#275), 11/09/2026 — cahier 01-WEB chapitre 5.10, WEB-ALR-1 à 9.)*

## Le besoin

Un Expéditeur qui ne trouve pas son trajet aujourd'hui veut être prévenu le jour où un Voyageur
le publie : il pose une alerte (corridor, période, email, villes proches), et Yamba lui écrit dès
qu'un trajet correspond — sans le harceler, sans prévenir le Voyageur de sa propre publication.

## Les règles

**RG-WEB-118 — Une alerte = un corridor, une période, deux options.** Départ et arrivée
différents, période « 3 mois » (recommandée), « 6 mois », « Sans limite » ou personnalisée ;
« Recevoir un email » et « Inclure les trajets proches » actives par défaut.

**RG-WEB-119 — Une alerte incomplète ou en double est refusée.** Sans les deux villes, rien ne
part ; même ville → refus ; même corridor déjà actif → refus.

**RG-WEB-120 — Une publication qui correspond déclenche UN email, dans la langue du membre.**
« Nouveau trajet {départ} → {arrivée} », lien vers le trajet ; la période de l'alerte borne le
départ du trajet.

**RG-WEB-121 — Jamais au Voyageur lui-même.** Une alerte portée par l'auteur du trajet ne le
notifie pas.

**RG-WEB-122 — Jamais deux fois en 24 heures** pour une même alerte.

**RG-WEB-123 — Les villes proches (< 50 km, même pays) ne comptent que si l'option est activée ;
au-delà de 50 km, jamais.** Le niveau exact (place ou ville + pays) compte toujours.

**RG-WEB-124 — Une alerte se prolonge de 6 mois et se supprime en deux gestes.** « Prolonger »
proposé quand elle expire sous 7 jours ; « Supprimer » puis « Confirmer » ; chaque geste est
confirmé par un message et le compteur suit.

**RG-WEB-125 — Au plus 20 alertes actives par membre.** La 21ᵉ est refusée avec le plafond
nommé.

**RG-WEB-126 — La recherche propose l'alerte.** Bloc « Créer une alerte » sans résultat, bannière
« Reste informé·e des futurs trajets » en fin de liste.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 148 | Écran vide | titres, état vide, « Créer ma première alerte » | oui |
| 149 | Créer une alerte | panneau, périodes, bascules, carte avec badges | oui (villes par l'API) |
| 150 | Refus | sans villes, même ville, doublon | oui |
| 151 | Publication correspondante | email FR à l'Expéditrice, rien au Voyageur | oui |
| 152 | Second trajet sous 24 h | aucun email | oui |
| 153 | Trajets proches | rien sans l'option, email avec, jamais au-delà de 50 km | oui |
| 154 | Prolonger / supprimer | +6 mois, suppression confirmée, compteur | oui (ANO-WEB-29 close) |
| 155 | Plafond | 21ᵉ refusée, plafond nommé | oui |
| 156 | Bannière de recherche | en fin de liste | oui |


---

# Favoris et Voyageurs suivis — ce que le chapitre 5.11 fait respecter

*(PR `chore/recette-web-5-11` (#276), 11/09/2026 — cahier 01-WEB chapitre 5.11, WEB-FAV-1 à 12.)*

## Le besoin

Un Expéditeur met un trajet de côté (favori privé, lié à son compte) et suit un Voyageur pour être
prévenu de ses prochains trajets. Les deux gestes sont immédiats, réversibles, et ne concernent
jamais son propre trajet ni sa propre page.

## Les règles

**RG-WEB-127 — Le cœur d'un visiteur ouvre la porte d'identité et REPREND le geste.** Après
connexion dans la fenêtre, le favori est enregistré et l'on reste sur la même page.

**RG-WEB-128 — Un favori s'ajoute et se retire immédiatement.** Le cœur change sans attendre ;
« Mes favoris » liste le trajet avec la même carte que la recherche ; un favori est privé.

**RG-WEB-129 — Jamais son propre trajet.** Refus dit (`OWN_TRIP`).

**RG-WEB-130 — Un trajet indisponible ne s'ajoute pas ; le retrait reste toujours possible.**
Non publié, annulé ou masqué par Yamba : `TRIP_NOT_FAVORITABLE` ; le favori existant survit et sa
fiche répond « introuvable ».

**RG-WEB-131 — Un favori survit à la fin du trajet, avec le badge « Trajet passé ».**

**RG-WEB-132 — Suivre un Voyageur active, par défaut, l'email à sa prochaine publication.**
Bouton « Suivre » → « Suivi », compteur d'abonnés, bascule « Me notifier au prochain trajet ».

**RG-WEB-133 — La publication d'un Voyageur suivi envoie un email à ses abonnés notifiés**, dans
leur langue ; l'alerte de route est un mécanisme distinct (deux emails possibles).

**RG-WEB-134 — Couper la notification ne désabonne pas.** Aucun email, abonnement conservé.

**RG-WEB-135 — Se désabonner se confirme et se dit.** « Ne plus suivre » → « Confirmer » → « Tu
ne suis plus ce voyageur » ; le compteur d'abonnés suit.

**RG-WEB-136 — On ne se suit pas soi-même.** Pas de bouton ; appel forcé refusé
(`CANNOT_FOLLOW_SELF`).

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 157 | Cœur d'un visiteur | porte, connexion dans la fenêtre, favori enregistré, même page | oui |
| 158 | Ajouter / retirer | immédiat, liste, info-bulles | oui |
| 159 | Propre trajet | refus dit, 403 | oui |
| 160 | Trajet annulé | introuvable, ré-ajout 409, retrait 200 | oui |
| 161 | Trajet masqué | ajout 409 | oui (ANO-WEB-32 close) |
| 162 | Trajet passé | listé + « Trajet passé » | oui (ANO-WEB-30 close) |
| 163 | Favoris vides | état vide + CTA | oui |
| 164 | Suivre | Suivi, abonnés +1, bascule cochée, liste | oui |
| 165 | Email d'abonné | « vient de publier un nouveau trajet », FR | oui |
| 166 | Notification coupée | aucun email, abonnement gardé | oui |
| 167 | Se désabonner | toast, ligne retirée, abonnés −1 | oui (ANO-WEB-31 close) |
| 168 | Soi-même / vide | pas de Suivre, 400 ; état vide | oui |


---

# Réserver : l'assistant en quatre étapes et le devis — ce que le chapitre 5.12 fait respecter

*(PR `chore/recette-web-5-12` (#277), 11/09/2026 — cahier 01-WEB chapitre 5.12, WEB-RSV-1 à 22.)*

## Le besoin

Un Expéditeur décrit son colis, désigne le destinataire, s'engage, autorise le paiement. Le prix
qu'il voit est celui que le serveur figera ; rien n'est débité avant l'accord du Voyageur ; il ne
peut réserver ni son propre trajet, ni un trajet parti, masqué ou plein.

## Les règles

**RG-WEB-137 — La porte de réservation reprend le colis et le trajet après connexion.**

**RG-WEB-138 — Quatre étapes nommées, deux retours distincts, un récapitulatif toujours visible.**

**RG-WEB-139 — Les lieux du trajet sont proposés ; un lieu unique est pré-sélectionné ; sans lieu,
l'écran le dit.**

**RG-WEB-140 — Les règles d'or et la liste des produits interdits sont à portée de clic.**

**RG-WEB-141 — Le produit dépend de l'offre du trajet** (colis au kilo, bagage soute si proposé,
cabine si proposé) ; **une famille refusée est visible, barrée et expliquée** ; un supplément
s'annonce avant le choix.

**RG-WEB-142 — Le poids est pré-rempli (2 kg ou poids mémorisé), jamais vide ; 30 kg maximum ;
jamais plus que les kilos restants.**

**RG-WEB-143 — Le devis suit la note de calcul au centime** : taille (S ×1, M ×1,1, L ×1,25),
supplément de famille, plancher 8 € (0,5 kg facturé minimum), service max(12 %, 3 €).

**RG-WEB-144 — La description fait 5 caractères au moins ; au plus 5 photos de 10 Mo, refusées
dès la sélection ; les deux premières sont « Contenu » et « Emballé ».**

**RG-WEB-145 — Deux protections : de base (incluse) et Garantie Yamba 500 € (+6 €, photo
obligatoire). Le mot « assurance » n'apparaît jamais.**

**RG-WEB-146 — Un bagage entier est un forfait** : ni poids ni taille, service 12 %.

**RG-WEB-147 — Le récapitulatif ne montre jamais zéro** : sans poids ou sans taille, un indice.

**RG-WEB-148 — Le destinataire n'a pas de compte** ; téléphone d'abord (indicatif, numéro
valide), email facultatif ; le code de livraison lui sera transmis.

**RG-WEB-149 — Une seule case vaut Charte, CGV et Contrat de transport ; sans elle, pas de
paiement.**

**RG-WEB-150 — Le paiement est une autorisation** (débit à l'acceptation, sous 24 h) ; un seul
composant de paiement ; « Payer {montant} ».

**RG-WEB-151 — La demande envoyée réserve les kilos et prévient chacun de ce qui le concerne**
(l'Expéditrice son total, le Voyageur son gain net, jamais l'inverse).

**RG-WEB-152 — Le serveur a le dernier mot** : devis divergent → nouveau total affiché, rien de
posé ; dernier kilo → refus sans trace ; son propre trajet, un trajet parti ou masqué → refus à
l'ouverture ; l'assistant survit à un rechargement.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 169 | Porte visiteur | par-dessus la page, puis pleine page | oui |
| 170 | Entrée | étapes, titres, retours, colonne collante | oui |
| 171 | Lieux | pré-sélectionnés, types en clair | oui |
| 172 | Règles d'or | quatre puces + liste | oui |
| 173 | Produit / famille refusée | soute 230 €, cabine absent, refus expliqué, +20 % | oui |
| 174 | Poids | 2 par défaut, 35 refusé, borne des kilos restants | oui (ANO-WEB-34 close) |
| 175 | Taille | S 32,20 · L 40,25 | oui |
| 176 | Supplément / plancher | 38,64 · 11 | oui |
| 177 | Description / photos | min. 5 ; tags ; > 10 Mo refusé à la sélection | oui (ANO-WEB-39 close) |
| 178 | Protection | 38,20 ; photo requise ; jamais « assurance » | oui (ANO-WEB-33 close) |
| 179 | Bagage entier | 257,60, champs masqués | oui |
| 180 | Jamais zéro | indices seuls | oui (ANO-WEB-37 close) |
| 181 | Destinataire | téléphone d'abord, 12 refusé, email optionnel | oui |
| 182 | Engagement | une case, bloqué sans elle | oui |
| 183 | Paiement | textes, Payer 32,20 €, un seul composant | oui |
| 184 | Carte refusée | erreur, rien créé | ⏭ (FAKE ; recette API) |
| 185 | Demande envoyée | suivi, −2,5 kg, deux emails | oui |
| 186 | Devis divergent | message, 42 €, rien créé | oui (ANO-WEB-36 close) |
| 187 | Dernier kilo | A créée, B refusée sans trace | oui |
| 188 | Propre trajet | refus à l'ouverture | oui (ANO-WEB-35 close) |
| 189 | Parti / masqué | refus à l'ouverture / introuvable | oui (ANO-WEB-38 close) |
| 190 | Rechargement | saisies retrouvées | oui |

---

# Les plafonds du compte neuf — ce que le chapitre 5.13 fait respecter

*(PR `chore/recette-web-5-13` (#278), 11/09/2026 — cahier 01-WEB chapitre 5.13, WEB-TRU-1 à 5.)*

## Le besoin

Un compte de moins de 30 jours qui n'a pas trois envois terminés ne peut pas engager la plateforme
au-delà de ce qu'un premier essai justifie : 300 € déclarés, 10 kg, cinq envois par mois. Le refus
tombe avant tout argent, avec un message unique et sans jugement ; un compte ancien n'a aucun
plafond ; le score interne qui fonde ces niveaux ne se voit jamais.

## Les règles

**RG-WEB-153 — Trois plafonds pour un compte neuf** (moins de 30 jours ET moins de trois envois
terminés) : 300 € déclarés par colis, 10 kg par colis, cinq demandes par mois civil — les trois
sont des paramètres de la plateforme (`trust.newAccount.*`, D62).

**RG-WEB-154 — Le refus tombe à l'autorisation de paiement**, avant tout débit, toute empreinte,
tout email : rien n'est créé, « Mes envois » et Finances restent vides.

**RG-WEB-155 — Un seul message pour les trois plafonds**, tutoyé, qui dit que le plafond se lève
avec les premiers envois terminés ; à côté, « Réessayer » — et jamais un bouton « Payer » actif.

**RG-WEB-156 — La valeur ou le poids corrigés juste sous le plafond passent** ; la cinquième demande
du mois passe, la sixième est refusée.

**RG-WEB-157 — Un paramètre modifié par le back-office prend effet en moins de 30 secondes**, est
journalisé (`SETTING_CHANGED`, motif ≥ 20 caractères, verrou de version) et prévient les super
administrateurs par email ; il n'est jamais rétroactif.

**RG-WEB-158 — Un compte ancien n'a aucun plafond** : 12 kg à 450 € passent sans refus.

**RG-WEB-159 — Le score interne n'est jamais visible ni servi au membre** : ni sur un écran, ni dans
l'export de ses données, ni dans une réponse d'API ; le seul signal est le message de plafond.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 191 | 450 € déclarés, compte neuf | refus à l'intention, message, rien nulle part ; 250 € passe | oui (ANO-WEB-40 close) |
| 192 | 12 kg, compte neuf | refus, même message ; 8 kg passe | oui |
| 193 | Sixième demande du mois | refusée dès l'autorisation ; plafond relevé par l'OPS → passe en 6 s ; remis | oui |
| 194 | Compte de 90 jours, 12 kg à 450 € | aucun refus | oui |
| 195 | Écrans, API, export du compte neuf | aucun score, niveau, point, plafond chiffré | oui |

---

# La demande côté Voyageur : accepter, refuser, expirer — ce que le chapitre 5.14 fait respecter

*(PR `chore/recette-web-5-14` (#279), 11/09/2026 — cahier 01-WEB chapitre 5.14, WEB-DEA-1 à 9.)*

## Le besoin

Un Voyageur qui reçoit une demande la voit partout où il agit (accueil, ses trajets, la cloche), lit
tout ce qu'il doit savoir avant de s'engager — et rien de ce qui ne le regarde pas —, s'engage par la
Charte, accepte (l'argent est capturé, l'Expéditrice prévenue) ou refuse sans pénalité ; une demande
expirée ne s'accepte plus ; deux décisions concurrentes ne créent jamais deux vérités.

## Les règles

**RG-WEB-160 — Une demande reçue apparaît sur l'accueil, dans « Mes trajets » (bande « À traiter »,
badge « Demande » sur le trajet) et dans la cloche**, avec le gain net, le poids et le délai restant ;
il n'existe pas d'onglet « demandes » séparé.

**RG-WEB-161 — Le Voyageur lit le net (« TU GAGNES »), jamais le total payé par l'Expéditrice ni la
commission**, ni à l'écran ni dans ce que l'API lui répond ; le mot « assurance » n'apparaît jamais.

**RG-WEB-162 — La demande dit d'où elle vient, ce qu'elle contient (catégorie, poids, valeur,
description, photos), où remettre et livrer, et le délai de réponse** ; la puce du délai devient une
alerte à moins de deux heures.

**RG-WEB-163 — La Charte Voyageur est obligatoire** : sans la case, refus explicite ; six engagements et
la phrase de responsabilité sont lus avant d'accepter.

**RG-WEB-164 — Accepter capture le paiement et prévient l'Expéditrice** (notification, email avec le
montant), ouvre « Mon Deal accepté » (cinq jalons, contact, paiement à J+4) et le fil de messagerie.

**RG-WEB-165 — Refuser ne pénalise pas** : cinq raisons fermées, aucun texte libre, l'Expéditrice est
prévenue (bandeau, email avec la raison), l'autorisation est levée, les kilos rendus, la réputation
intacte.

**RG-WEB-166 — Une demande dont la date limite est passée ne s'accepte plus, avant même le cron** (409)
; le cron prévient ensuite l'Expéditrice (bandeau, email « a expiré »).

**RG-WEB-167 — Deux décisions concurrentes** : la seconde est refusée (409), l'écran le dit et se relit
sur l'état réel ; un seul débit.

**RG-WEB-168 — Un deal fermé nomme son état et n'offre aucune action** ; le code de livraison
n'apparaît jamais côté Voyageur, ni à l'écran ni dans le DTO.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 196 | Où la demande apparaît | accueil, Mes trajets, cloche, dates justes | oui (ANO-WEB-41 close) |
| 197 | L'écran de la demande | blocs, net seul, puce ambre/rouge | oui (ANO-WEB-42 close ; ANO-WEB-43 ouverte) |
| 198 | Charte obligatoire | refus sans case, six engagements | oui |
| 199 | Accepter | écran accepté, notification, email, capture, fil | oui |
| 200 | Refuser | cinq raisons, aucun texte libre, email, kilos, aucune pénalité | oui |
| 201 | Expirée | 409 avant le cron, bandeau et email après | oui |
| 202 | Deux onglets | 409, toast, relecture, un débit | oui |
| 203 | États fermés | bandeau + aucune action | oui |
| 204 | Mon Deal accepté | blocs, code secret nommé Clarisse, aucun code | oui (ANO-WEB-44 close) |

---

# Messagerie, rendez-vous et numéro de téléphone — ce que le chapitre 5.15 fait respecter

*(PR `chore/recette-web-5-15` (#280), 11/09/2026 — cahier 01-WEB chapitre 5.15, WEB-MSG-1 à 22.)*

## Le besoin

Une fois le deal accepté, les deux parties s'organisent dans un fil unique par deal : messages,
rendez-vous proposés et confirmés, numéro de téléphone révélé au bon moment. Le code de livraison n'y
circule jamais, les coordonnées y sont repérées sans être bloquées, un message se signale mais ne se
supprime pas, le fil est une pièce du dossier de médiation.

## Les règles

**RG-WEB-169 — Un fil par deal, créé à l'acceptation, jamais avant** (403 `CONVERSATION_NOT_OPEN`) ; la
liste montre l'interlocuteur, le corridor, le dernier message et le rendez-vous à confirmer ; un compte
sans deal engagé lit un état vide expliqué.

**RG-WEB-170 — Un message part et arrive sans rechargement** (actualisation ≈ 3 s), à droite chez
l'auteur, groupé par jour, avec une notification in-app ; les réponses rapides (neuf, dans la langue du
compte) remplissent la saisie sans envoyer.

**RG-WEB-171 — Le code de livraison ne s'écrit jamais**, collé (« 742891 ») ou aéré (« 742 891 »,
« 74-28-91 ») : le message est refusé avec un texte en français, rien n'entre dans le fil ; un autre
groupe de six chiffres passe.

**RG-WEB-172 — Les coordonnées (téléphone, email) sont repérées, pas bloquées** : le message part sans
alerte pour l'auteur, l'équipe le voit marqué.

**RG-WEB-173 — Le rendez-vous est un objet** : proposé par l'un, accepté par l'autre (jamais par son
auteur), au moins 30 minutes à l'avance, au plus 90 jours, 12 heures au plus — les refus se lisent en
français ; une contre-proposition remplace la proposition ouverte du même type ; une proposition
postérieure à une confirmation prime et, acceptée, remplace le confirmé ; chaque étape laisse une ligne
système.

**RG-WEB-174 — Le numéro s'ouvre 2 heures avant le rendez-vous de remise confirmé (ou le départ)**,
jamais avant (400 `TOO_EARLY`, heure d'ouverture annoncée) ; révélé, il laisse UNE ligne système par
lecteur ; « Appeler » ouvre le fil, ne compose jamais ; les sept boutons de contact mènent au même fil.

**RG-WEB-175 — Un message de l'autre partie se signale** (quatre motifs, jamais deux fois, l'auteur
n'est pas prévenu) ; ses propres messages ne se signalent pas ; aucun message ne se supprime ni ne se
modifie.

**RG-WEB-176 — Le fil est en lecture seule pendant un litige et 14 jours après la fin du deal** ; il
reste lisible ; un tiers ne l'ouvre pas (403, « La conversation n'a pas pu être ouverte. »).

**RG-WEB-177 — La relance email des messages non lus** part après 15 minutes, au plus une par heure et
par conversation, sans citer le message ; la notification in-app, elle, est immédiate.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 205 | Liste, état vide, pas de fil avant acceptation | conforme, 403 | oui (écart : pas de bouton sur une demande en attente) |
| 206 | Envoyer, réponses rapides FR/EN | bulle, notification, saisie remplie | oui |
| 207 | Code de livraison collé ou aéré | refusé, texte FR, jamais dans le fil | oui (ANO-WEB-46 BLOQUANTE close, ANO-WEB-45 close) |
| 208 | Coordonnées | passent, repérées côté équipe | oui |
| 209 | Rendez-vous : proposer, bornes, contre-proposer, accepter | états, lignes système, une seule proposition | oui (ANO-WEB-45 close) |
| 210 | Numéro trop tôt / à l'heure / « Appeler » / sept boutons | 400 puis 200, une ligne, jamais `tel:` hors du fil | oui (ANO-WEB-47 close) |
| 211 | Signaler, jamais le sien, aucune suppression | 201 puis 409, rien ne change | oui |
| 212 | Litige, 14 jours, tiers | lecture seule, fermé, 403 + phrase | oui (ANO-WEB-48 close) |
| 213 | Relance email | un email sans le texte, pas deux par heure | oui (écart : la bulle compte les messages) |

---

# Prise en charge et jalons de transit — ce que le chapitre 5.16 fait respecter

*(PR `chore/recette-web-5-16` (#281), 11/09/2026 — cahier 01-WEB chapitre 5.16, WEB-PIC-1 à 10.)*

## Le besoin

Le Voyageur qui reçoit le colis compare ce qu'on lui remet à ce qui a été déclaré, le documente (cinq
points, photos), puis s'engage — ou refuse sans pénalité, l'Expéditrice étant intégralement remboursée. La
prise en charge fait naître le code de livraison chez l'Expéditrice seule. Pendant le transport, trois
jalons facultatifs, ordonnés, non répétables, rassurent l'Expéditrice sans la noyer d'emails.

## Les règles

**RG-WEB-178 — L'écran de prise en charge montre la déclaration à comparer** (catégorie, poids, valeur),
l'avertissement de responsabilité, cinq points à cocher, au moins une photo, une note libre ; le bouton
inactif dit ce qui manque.

**RG-WEB-179 — Une photo trop lourde ou d'un format inconnu est refusée à la sélection** ; un
téléversement en échec arrête tout : aucune prise en charge n'est enregistrée.

**RG-WEB-180 — Confirmer fait naître le code chez l'Expéditrice** (notification, email qui renvoie au suivi
SANS le code, code lisible dans son suivi) ; le code n'apparaît jamais côté Voyageur ; le téléphone du
destinataire s'ouvre au Voyageur.

**RG-WEB-181 — Refuser le colis annule le deal, rembourse intégralement, rend les kilos et ne pénalise
pas** : cinq raisons fermées, deux emails (refus avec la raison, remboursement avec le montant).

**RG-WEB-182 — L'écran de transit propose une seule action : le prochain jalon logique** (aéroport,
décollage, atterrissage, puis la remise) ; les jalons sont optionnels, ordonnés, non répétables, et
chacun offre cinq secondes de repentir avant de partir.

**RG-WEB-183 — Chaque jalon prévient l'Expéditrice à l'écran et dans la cloche ; seul l'atterrissage
envoie un email** (« préviens le destinataire »), sans le code.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 214 | L'écran de prise en charge | déclaration, avertissement, cartes, boutons | oui (ANO-WEB-49, 50 closes) |
| 215 | Trois points sur cinq, aucune photo | bouton inactif qui explique | oui (ANO-WEB-51 close) |
| 216 | Photo > 10 Mo, réseau coupé | refus explicite, rien d'enregistré | oui (ANO-WEB-52 close) |
| 217 | Confirmer | toast, transit, numéro ; code chez l'Expéditrice seule | oui |
| 218 | Refuser | cinq raisons, remboursement intégral, kilos, aucune pénalité | oui |
| 219 | Transit et jalons | une carte, ordre, cinq secondes, non répétables | oui |
| 220 | Côté Expéditrice | bannières, cloche, un seul email | oui (ANO-WEB-54 close ; ANO-WEB-53 ouverte) |

---

# Le code de livraison — ce que le chapitre 5.17 fait respecter

*(PR `chore/recette-web-5-17` (#282), 11/09/2026 — cahier 01-WEB chapitre 5.17, WEB-COD-1 à 8.)*

## Le besoin

Le code à six chiffres est la clé de la remise : il naît à la prise en charge, chez l'Expéditrice seule,
qui le transmet au destinataire par le canal de son choix. Elle peut le régénérer si elle pense qu'il a
fuité (cinq fois au plus), et le Voyageur ne le voit jamais — ni à l'écran, ni dans une notification, ni
dans un email, ni dans le fil. Après la remise, il disparaît.

## Les règles

**RG-WEB-184 — Avant la prise en charge, aucun chiffre** : la carte « Ton code de livraison » porte le badge
« En attente » et explique quand le code viendra et à qui le transmettre.

**RG-WEB-185 — Le code n'est lisible que par l'Expéditrice** (« CODE À TRANSMETTRE À {destinataire} »,
« Copier le code », « Régénérer le code », l'avertissement de confidentialité) ; côté Voyageur, il n'apparaît
sur aucun écran, dans aucune notification, dans aucune réponse d'API.

**RG-WEB-186 — Copier dit ce qui s'est passé** : « Code copié ! » (six chiffres, sans espace) ; en cas
d'échec de copie, un message qui parle de copie.

**RG-WEB-187 — Partager, c'est pré-remplir vers le bon destinataire** : le message (« Bonjour {destinataire} !
Ton colis arrive avec {Voyageur} ({route})… ») ; WhatsApp et SMS s'ouvrent sur le numéro saisi à la
réservation ; l'email a pour objet « Code de retrait de ton colis Yamba ».

**RG-WEB-188 — Régénérer demande confirmation, prévient et compte** : « L'ancien code ne fonctionnera plus.
Pense à renvoyer le nouveau à {destinataire}. », toast, compteur toujours visible (« 4 régénérations
restantes »), l'écran relit le serveur, un email de sécurité SANS le code.

**RG-WEB-189 — Cinq régénérations, pas une de plus, côté serveur** : « Aucune régénération restante », bouton
inactif ; un essai forcé (API ou onglet en retard) reçoit 409 `CODE_REGENERATION_LIMIT` et l'écran dit « Tu as
atteint la limite de régénérations. Contacte le support si besoin. » Le Voyageur n'a jamais de bouton.

**RG-WEB-190 — Après la remise, le code disparaît** : « Code de livraison saisi par {Voyageur} et validé »,
badge « Code validé », ni copie ni régénération.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 221 | Deal accepté, pas encore pris en charge | carte « En attente », aucun chiffre | oui |
| 222 | Deal pris en charge, côté Expéditrice puis Voyageur | code et boutons chez elle ; nulle part chez lui (neuf sources) | oui |
| 223 | Copier le code, avec et sans presse-papiers | « Code copié ! » / message d'échec juste | oui (ANO-WEB-55, 59 closes) |
| 224 | Partager | message pré-rempli, WhatsApp sur le numéro, objet de l'email | oui (ANO-WEB-56 close) |
| 225 | Régénérer | confirmation, toast, compteur, relecture, email sans le code | oui (ANO-WEB-57 close) |
| 226 | Sixième régénération (API, onglet en retard) | 409, message du plafond, code inchangé | oui (ANO-WEB-58 close) |
| 227 | Quatre écrans Voyageur | aucun bouton de régénération | oui |
| 228 | Deal livré | « saisi par … et validé », badge, plus de code | oui |

---

# La remise du colis — ce que le chapitre 5.18 fait respecter

*(PR `chore/recette-web-5-18` (#283), 12/09/2026 — cahier 01-WEB chapitre 5.18, WEB-REM-1 à 7.)*

## Le besoin

Devant le destinataire, le Voyageur saisit le code à six chiffres ; trois erreurs bloquent la saisie un quart
d'heure (le compteur vit sur le serveur, pas dans l'écran), l'Expéditrice peut débloquer en régénérant, une
photo de la remise est son assurance mais jamais une obligation, et le bon code vaut livraison : l'Expéditrice
est prévenue (cloche + email), le Voyageur aussi (cloche seule), et le versement suit la période de
vérification. Après la prise en charge, plus personne n'annule : la seule voie est le signalement.

## Les règles

**RG-WEB-191 — La remise est accessible depuis le suivi de transit à tout moment** ; les jalons de vol sont
optionnels et ne conditionnent jamais l'accès à l'écran du code.

**RG-WEB-192 — L'écran du code dit tout** : « Livraison à {destinataire} » / « {ville} · à valider avec le
code », l'encart, six cases en 3 + 3 sous « CODE DE LIVRAISON REÇU PAR {destinataire} », le bouton inactif
tant que le code est incomplet, l'aide repliable (WhatsApp / SMS, appeler l'Expéditrice, 3 essais = 15 min).

**RG-WEB-193 — Chaque code faux est compté et dit** : « Ce code n'est pas le bon… », « {n} tentatives
restantes » puis « Dernière tentative », « Tentative n sur 3 » à la ressaisie ; les cases se vident à chaque
échec ; un essai raté ne prévient personne.

**RG-WEB-194 — Trois erreurs verrouillent 15 minutes, côté serveur** : le message et le compte à rebours,
les cases inertes, le verrou survit au rechargement, et même le BON code est refusé (409 `DELIVERY_LOCKED`).

**RG-WEB-195 — Une régénération par l'Expéditrice lève le verrou et remet les essais à zéro** ; l'ancien code
ne vaut plus rien.

**RG-WEB-196 — La photo de remise est facultative, deux au plus, envoyée avant la saisie** ; elle est visible
de l'Expéditeur et de Yamba en cas de litige.

**RG-WEB-197 — Le bon code vaut livraison** : écran de succès, versement annoncé (montant net, date au plus
tard, 2 à 7 jours), pas de « Noter » avant la complétion ; l'Expéditrice reçoit cloche + email « 3 jours »
sans le code, le Voyageur une cloche sans email.

**RG-WEB-198 — Aucune annulation après la prise en charge**, ni à l'écran (liste, suivi, Voyageur) ni par
l'API ; la seule voie est le signalement.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 229 | Suivi de transit, un seul jalon confirmé | « Valider la livraison » disponible, l'écran complet | oui (ANO-WEB-60 close) |
| 230 | Deux codes faux | messages, compteur, ressaisie, cases vidées, aucune notification | oui (ANO-WEB-61 close) |
| 231 | Troisième code faux, rechargement, bon code | verrou 15 min persistant, 409 même pour le bon code | oui |
| 232 | Régénération par l'Expéditrice | verrou levé, essais à zéro, ancien code refusé | oui |
| 233 | Photos de remise | optionnel, deux au plus, envoyées à la sélection | oui |
| 234 | Bon code | livraison, succès, notifications, email sans le code, pas d'email Voyageur | oui |
| 235 | Deal pris en charge | aucune annulation, écran et API | oui |

---

# Confirmation, complétion et versement — ce que le chapitre 5.19 fait respecter

*(PR `chore/recette-web-5-19` (#284), 12/09/2026 — cahier 01-WEB chapitre 5.19, WEB-CNF-1 à 11.)*

## Le besoin

Après la remise, l'Expéditeur a trois jours pour vérifier ; le geste par défaut est de ne rien faire, la
confirmation anticipée est définitive, le signalement gèle le paiement. Passé J+4, le système clôt et verse.
Le Voyageur voit l'état exact de son versement (à venir, parti, bloqué par son compte Stripe, gelé,
renversé) ; l'Expéditeur, lui, ne voit JAMAIS l'état du versement du Voyageur — seulement « le paiement est
libéré ». Les écrans « Finances » ne recalculent rien : tout vient du serveur, et rien n'est inventé (pas de
fausse carte, pas de données de maquette).

## Les règles

**RG-WEB-199 — Le suivi d'un colis livré lit avant d'agir** : bandeau, période de vérification, compte à
rebours sobre (jamais rouge), « Tout s'est bien passé ? » avec un bouton SECONDAIRE et un conseil, le récap,
« Comment ça marche » (confirmer / ne rien faire / signaler), une carte sobre de signalement.

**RG-WEB-200 — La confirmation anticipée est définitive** : avertissement avant, confirmation en ligne
(« Oui, tout est OK » / « Annuler »), toast, « Envoi terminé » / « Transaction close », la carte de
signalement disparaît ; l'Expéditeur reçoit « Transaction terminée », le Voyageur une cloche et un email
« {montant} en route vers ton compte ».

**RG-WEB-201 — À J+4 sans action, le système clôt** : « Période de vérification terminée le {date}, sans
signalement de ta part », versement lancé, les mêmes emails ; la note du paiement dit la vérification
terminée, jamais « tu as confirmé ».

**RG-WEB-202 — Le rappel de la veille est envoyé une seule fois** (cloche + email « Dernier jour pour
vérifier ton colis »).

**RG-WEB-203 — Après J+4, ni confirmation ni signalement** ; un signalement forcé est refusé (409). *(La
confirmation reste permise jusqu'au passage du cron — ANO-WEB-63, à trancher.)*

**RG-WEB-204 — L'Expéditeur ne voit jamais un échec de versement** : « Envoi terminé » / « Le paiement de
{prénom} est libéré », aucune mention d'échec, d'attente ou de Stripe, ni au suivi ni dans Paiements. *(La
réponse brute de l'API porte encore `payoutStatus` — ANO-WEB-62, à trancher.)*

**RG-WEB-205 — Le versement bloqué est dit au Voyageur partout, en langage grossier** : carte ambre sur le
deal avec « Finaliser mon compte Stripe », bandeau en tête de « Mes trajets » qui totalise, carte « En
attente » et ligne dans le portefeuille ; jamais le message technique du prestataire.

**RG-WEB-206 — Le versement renversé est « sous examen »** : rien n'est perdu, Yamba contacte, aucun renvoi
automatique n'est proposé.

**RG-WEB-207 — Le portefeuille du Voyageur** : trois cartes (À venir / Envoyés / En attente) et des lignes à
état fermé (à venir, en cours d'envoi, en attente Stripe, gelé, parti, retenue conservée, sous examen),
libellées « Transport pour {prénom} » ou « Compensation · annulation tardive de {prénom} » ; le bloc Stripe ;
jamais une donnée de maquette.

**RG-WEB-208 — Les paiements de l'Expéditeur** : trois cartes (Bloqué chez Yamba / Dépensé / Remboursé) et des
lignes à état fermé (autorisé, bloqué, bloqué jusqu'au, libéré, jamais débité, remboursé, remboursé
partiellement avec la retenue) ; un remboursement porte toujours une date ; les totaux viennent du serveur.

**RG-WEB-209 — « TON PAIEMENT » n'affiche que ce qui est connu** : le montant débité et l'état ; jamais une
carte, un relevé ou un intitulé inventés.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 236 | Deal livré, Expéditeur | l'écran complet, bouton secondaire, compte à rebours sobre | oui |
| 237 | Confirmer la livraison | avertissement, confirmation, toast, transaction close, signalement disparu, emails + cloche | oui |
| 238 | J+4 atteint (cron) | clos par le système, versement lancé, emails, note « vérification terminée » | oui (ANO-WEB-64 close) |
| 239 | Échéance dans moins de 24 h (cron) | rappel cloche + email, une seule fois | oui |
| 240 | Échéance passée, cron pas passé | pas de signalement (écran + 409) ; confirmation encore proposée | avec réserve (ANO-WEB-63 ouverte) |
| 241 | Versement en échec, Expéditrice | aucune fuite à l'écran ; l'API brute porte encore `payoutStatus` | écrans oui, API non (ANO-WEB-62 ouverte) |
| 242 | Versement en échec, Voyageur | carte, bandeau Mes trajets, portefeuille, rien de technique | oui (ANO-WEB-66 close) |
| 243 | Transfert renversé | sous examen, aucun renvoi | oui |
| 244 | Portefeuille | cartes = serveur, 7 états, aucune maquette | oui |
| 245 | Paiements | cartes = serveur, 6 états, remboursement daté | oui (ANO-WEB-67 close) |
| 246 | Bloc « TON PAIEMENT » avec le FAKE | aucune fausse carte | oui |

---

# Les annulations — ce que le chapitre 5.20 fait respecter

*(PR `chore/recette-web-5-20` (#285), 12/09/2026 — cahier 01-WEB chapitre 5.20, WEB-ANN-1 à 9.)*

## Le besoin

L'Expéditeur peut annuler tant que le colis n'est pas pris en charge, selon un barème que le serveur calcule et
annonce avant le geste : tout (demande en attente, ou accepté à 48 h ou plus du départ), la moitié à moins de
48 h (la retenue revient au Voyageur), la moitié après le départ (la retenue est conservée à arbitrer). Le
Voyageur qui annule rembourse tout et le porte sur son profil (ANN-02). Après la prise en charge, personne
n'annule. Le suivi ne duplique pas le geste, et deux onglets ne remboursent pas deux fois.

## Les règles

**RG-WEB-210 — La fenêtre d'annulation dit le montant servi par le serveur**, la raison (intégral / retenue de
50 %), et offre « Garder l'envoi » / « Confirmer l'annulation » ; ouvrir la fenêtre ne recalcule rien.

**RG-WEB-211 — Une demande en attente s'annule sans frais** : rien n'a été débité, le toast dit « Envoi annulé. »
sans parler de remboursement, les kilos sont rendus, l'Expéditeur reçoit un email, le Voyageur une cloche seule.

**RG-WEB-212 — Un deal accepté à 48 h ou plus du départ est remboursé intégralement** : toast avec le montant,
kilos rendus, emails « annulée » puis « Remboursement émis » (montant, 5 à 10 jours ouvrés) à l'Expéditeur,
email au Voyageur, ligne « Remboursé {montant} le {date} ».

**RG-WEB-213 — À moins de 48 h, la moitié est remboursée et la retenue revient au Voyageur** : la fenêtre
l'explique, Paiements l'écrit (« retenue … reversée au Voyageur »), le Voyageur reçoit une compensation =
arrondi(retenue × net ÷ total), cloche + ligne de portefeuille.

**RG-WEB-214 — Après le départ sans prise en charge, la moitié est remboursée et la retenue est conservée à
arbitrer** : aucun versement automatique ; le Voyageur lit « Retenue conservée · on te contacte » partout. *(La
fenêtre et Paiements disent encore « reversée au Voyageur » — ANO-WEB-69.)*

**RG-WEB-215 — Le Voyageur peut annuler un deal accepté** : remboursement intégral, kilos rendus, annulation
comptée sur son profil. *(Non implémenté — ANO-WEB-68.)*

**RG-WEB-216 — Aucune annulation après la prise en charge**, d'aucun côté, ni à l'écran ni par l'API.

**RG-WEB-217 — Le suivi ramène vers « Mes envois »** et ne propose pas une seconde annulation.

**RG-WEB-218 — Une annulation refusée recharge la liste** : toast explicite, état réel, jamais un double
remboursement.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 247 | Demande en attente | fenêtre, montant intégral servi, « Envoi annulé. », kilos, email / cloche | oui (ANO-WEB-71 close) |
| 248 | Accepté à > 48 h | total, toast, kilos, trois emails, Paiements | oui |
| 249 | Accepté à < 48 h | moitié, retenue au Voyageur, compensation au centime | oui |
| 250 | Ouvrir la fenêtre | aucun appel, montant de la liste servie | oui |
| 251 | Accepté, trajet parti | moitié, retenue conservée, aucun versement, écrans Voyageur | avec réserve (ANO-WEB-69) |
| 252 | Le Voyageur annule | remboursement intégral, compteur | NON (ANO-WEB-68 ouverte) |
| 253 | PICKED_UP, DELIVERED | aucune annulation, 409 | oui |
| 254 | Suivi d'un deal annulable | pas de doublon, lien vers « Mes envois » | oui (ANO-WEB-70 close) |
| 255 | Deux onglets | 409, toast, liste relue, un seul remboursement | oui |

---

# Litige et médiation, vue membre — ce que le chapitre 5.21 fait respecter

*(PR `chore/recette-web-5-21` (#286), 12/09/2026 — cahier 01-WEB chapitre 5.21, WEB-LIT-1 à 13.)*

## Le besoin

L'Expéditeur signale un problème (en transit : « non livré » seulement, 48 h après le départ ; après la remise :
six motifs, pendant la période de vérification), une seule fois, sans retour possible ; le paiement du Voyageur est
gelé, le fil passe en lecture seule. Le Voyageur apprend la catégorie seule, donne sa version une seule fois.
L'équipe tranche (rejet, partiel, total) ; chacun lit la décision et le motif, et SON montant seulement ; personne ne
note un deal clos par la médiation. Un accès sans droit ne révèle rien.

## Les règles

**RG-WEB-219 — Le signalement « non livré » s'ouvre 48 h après le départ**, à une date servie par le serveur ; avant,
le lien est fermé et dit quand il s'ouvre ; en transit, le motif est verrouillé sur « non livré ».

**RG-WEB-220 — L'écran de signalement dit tout** : quatre blocs (motif, récit ≥ 50 caractères, photos ≤ 5, solution
souhaitée), leurs badges, l'engagement sur l'honneur, la fenêtre de signalement.

**RG-WEB-221 — Un dossier incomplet ne part pas** : bouton inactif tant qu'un motif, 50 caractères ou l'engagement
manquent, ou qu'une photo est en cours ou en échec ; un refus serveur est dit.

**RG-WEB-222 — L'envoi est confirmé, irréversible, numéroté** (`YAM-XXXX` servi par le serveur) ; le versement est
gelé, le fil fermé ; l'Expéditeur reçoit l'accusé, le Voyageur un email calme avec la catégorie seule.

**RG-WEB-223 — Un signalement ne se modifie ni ne se retire ; un second est refusé.**

**RG-WEB-224 — Chaque partie lit le dossier à sa mesure** : l'Expéditeur son dossier complet et le FAIT de la version
du Voyageur ; le Voyageur la catégorie, jamais le récit, les photos ni la solution souhaitée.

**RG-WEB-225 — La version du Voyageur est unique, immuable, datée**, avec une échéance servie.

**RG-WEB-226 — La décision est lue par les deux** (titre, motif, définitive, recours) **et chacun ne voit que son
montant** — à l'écran, dans la cloche et par email. *(L'API des notifications sert encore les deux montants —
ANO-WEB-74.)*

**RG-WEB-227 — Un deal clos par la médiation ne se note pas**, et son suivi dit « Clos par la médiation », jamais
« Demande annulée » ni « Tu as confirmé ».

**RG-WEB-228 — Deux onglets, une vérité** : signaler après une confirmation est refusé et renvoie au suivi.

**RG-WEB-229 — L'accès direct au signalement sans droit renvoie au suivi sans rien révéler.**

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 256 | Transit < 48 h / > 48 h | lien fermé avec date / actif | oui |
| 257 | Signaler en transit | motif verrouillé, explications | oui |
| 258 | Écran après livraison | quatre blocs, badges, six motifs, fenêtre | oui |
| 259 | Dossier incomplet, photo en cours / en échec, refus serveur | bouton inactif, messages | oui |
| 260 | Envoyer | confirmation, ticket, gel, fil fermé, emails | oui |
| 261 | Modifier / retirer / second signalement | impossible, 409, toast | oui |
| 262 | Dossier Expéditeur / Voyageur | chacun à sa mesure, aucune fuite | oui |
| 263 | Version du Voyageur | une fois, échéance, l'Expéditeur apprend le fait | oui |
| 264 | Rejet / partiel / total | textes, montants par rôle, cloche, emails | oui (ANO-WEB-72, 73, 75 closes ; 74 ouverte) |
| 265 | Après une décision | aucun « Noter » | oui |
| 266 | Deux onglets | 409, retour au suivi | oui |
| 267 | Accès sans droit | retour au suivi, aucune fuite | oui |

---

# La notation croisée — ce que le chapitre 5.22 fait respecter

*(PR `chore/recette-web-5-22` (#287), 12/09/2026 — cahier 01-WEB chapitre 5.22, WEB-NOT-1 à 11.)*

## Le besoin

Après un deal terminé, chacun peut noter l'autre pendant 14 jours : une note globale seule requise, des critères par
rôle, un commentaire court. La notation est toujours facultative et jamais bloquante ; la personne notée est
présentée sans sa moyenne (pas d'ancrage) ; les deux avis restent secrets jusqu'à ce que les deux aient noté ou que
les 14 jours passent ; on ne note qu'une fois ; les relances ne vont qu'au rôle muet, deux fois puis silence ;
l'avis révélé devient public, signé du prénom, signalable.

## Les règles

**RG-WEB-230 — « Noter » apparaît partout où le deal terminé apparaît** (accueil « À traiter », « Mes envois » ou
« Mes trajets », le deal), jamais dans une fenêtre bloquante.

**RG-WEB-231 — L'écran de notation ne montre ni la moyenne ni le volume de la personne notée** ; il propose cinq
étoiles nommées, des critères propres au rôle noté (Voyageur : ponctualité, communication, soin du colis ;
Expéditeur : clarté de la déclaration, réactivité, ponctualité), un commentaire de 280 caractères au plus.

**RG-WEB-232 — La note globale est le seul champ requis** ; le bouton reste inactif tant qu'elle manque.

**RG-WEB-233 — Le double-aveugle est absolu** : rien n'est public avant la réciprocité ou l'échéance ; le second
notant apprend la révélation ; les deux reçoivent une notification, jamais un email.

**RG-WEB-234 — Une seule note par deal et par rôle** ; un deal en litige n'est pas notable (« indisponible », pas
« fermée ») ; un étranger n'obtient rien.

**RG-WEB-235 — Les relances vont au seul rôle muet, à J+5 puis J+7, puis silence.**

**RG-WEB-236 — À 14 jours, un avis unique est révélé** et la fenêtre se ferme des deux côtés.

**RG-WEB-237 — L'avis public porte l'auteur (prénom, initiale), la note (nommée), le commentaire et les critères**,
met la ligne de faits à jour, et se signale par email au support avec sa référence.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 268 | Deal terminé non noté | « Noter » à l'accueil, dans la liste, sur le deal ; aucune fenêtre bloquante | oui (ANO-WEB-76 close) |
| 269 | Écran de notation | sans moyenne ni volume ; étoiles, critères, commentaire, publication | oui |
| 270 | Rôle noté | critères Voyageur / Expéditeur | oui |
| 271 | Sans étoile / étoiles seules | inactif / publié | oui |
| 272 | 275 puis 281 caractères | alerte, blocage à 280 | oui |
| 273 | Deux navigateurs | secret, révélation au second, « Vos avis », cloche sans email | oui |
| 274 | Une seule partie a noté | « Note envoyée · Révélée quand … » | oui |
| 275 | Déjà noté / litige / étranger | « envoyée » / « indisponible » / rien | oui (ANO-WEB-77 close) |
| 276 | J+5, J+7, puis | relance, dernier rappel, silence ; jamais au rôle qui a noté | oui |
| 277 | 14 jours, avis unique | révélé, fenêtre fermée, public | oui |
| 278 | Page publique, sans session | auteur, note nommée, pouces, faits, signalement | oui (ANO-WEB-78 close) |

---

# La page destinataire — ce que le chapitre 5.23 fait respecter

*(PR `chore/recette-web-5-23`, 12/09/2026 — cahier 01-WEB chapitre 5.23, WEB-DES-1 à 9.)*

## Le besoin

Le destinataire n'a pas de compte : l'Expéditeur lui partage un lien (créé une fois, par WhatsApp, SMS ou copie) qui
dit où en est le colis — et rien d'autre : ni adresse, ni numéro, ni code, ni photo, ni montant, ni indexation. La page
suit les jalons publics du Voyageur, ne s'ouvre qu'après l'acceptation, n'appartient qu'à l'Expéditeur, et devient
« plus valide » sans distinguer ses causes. Le Voyageur, lui, voit le vrai numéro du destinataire.

## Les règles

**RG-WEB-238 — Le lien de suivi est créé une fois par deal, par l'Expéditeur seul, après l'acceptation** ; un second
clic ne le régénère pas ; le Voyageur n'a ni carte ni droit ; une demande en attente n'en a pas.

**RG-WEB-239 — Les canaux de partage visent le numéro saisi à la réservation** (WhatsApp, SMS) avec le message
pré-rempli « Bonjour {destinataire} ! Ton colis arrive avec {Voyageur}. Suis-le ici : {lien} ».

**RG-WEB-240 — La page publique dit le prénom, l'expéditeur, le Voyageur (prénom, initiale), le corridor, les dates,
le jalon courant et son aide, la mention de confidentialité, et invite à rejoindre Yamba.**

**RG-WEB-241 — La page publique ne révèle rien d'autre**, ni à l'écran, ni dans son code source, ni par son API (liste
fermée de clés) ; elle n'est pas indexée.

**RG-WEB-242 — La page suit les jalons publics** (acceptation, prise en charge, en route, arrivée, remise) ; l'aéroport
reste privé.

**RG-WEB-243 — Un lien invalide (jeton altéré, destinataire effacé) donne le même message et le même 404** ; le bloc
d'acquisition reste.

**RG-WEB-244 — Le Voyageur voit le vrai numéro du destinataire**, cliquable (appel, WhatsApp).

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 279 | Copier deux fois, recharger | un POST, même lien, même jeton | oui |
| 280 | WhatsApp, SMS | numéro de la réservation, message pré-rempli | oui |
| 281 | Fenêtre privée | la page complète | oui |
| 282 | Écran, source, API, robots | rien de révélé, 8 clés, noindex | oui |
| 283 | Jalons confirmés par le Voyageur | la frise et ses aides, rien de révélé | oui |
| 284 | Voyageur / demande en attente | aucune carte, 403 / 409 | oui |
| 285 | Jeton altéré / destinataire effacé | même message, même 404 | oui |
| 286 | Écran de transit du Voyageur | le vrai numéro, appel, WhatsApp | oui |

---

# Signaler un trajet, un profil, un message — ce que le chapitre 5.24 fait respecter

*(PR `chore/recette-web-5-24`, 12/09/2026 — cahier 01-WEB chapitre 5.24, WEB-SIG-1 à 8.)*

## Le besoin

Tout membre connecté peut signaler une annonce ou un profil (jamais le sien), une fois par cible tant que le dossier
est ouvert, avec un motif propre à la cible et une précision facultative ; il reçoit un accusé (écran + email) et
n'apprend jamais la suite ; la personne signalée n'apprend rien, rien ne change sur la cible, et trois signalements
rendent la revue prioritaire sans sanction automatique. Une cible invisible (supprimée, masquée, privée) répond
« introuvable ». Un avis se signale par email au support.

## Les règles

**RG-WEB-245 — Un signalement est toujours signé** : un visiteur passe par la porte d'identité et revient sur la cible.

**RG-WEB-246 — La fenêtre de signalement dit le titre de la cible, l'introduction, les motifs de la cible** (annonce :
illicite, arnaque, inapproprié, autre ; profil : les mêmes + usurpation), une précision facultative, puis l'accusé
« Merci, ton signalement est bien reçu. » et un email dans la langue de l'auteur.

**RG-WEB-247 — Un doublon ouvert est refusé** (« Tu as déjà signalé cet élément, notre équipe s'en occupe. »).

**RG-WEB-248 — On ne signale pas son propre contenu** : aucun bouton, et l'API refuse.

**RG-WEB-249 — La personne signalée n'apprend rien** : ni cloche, ni email, ni bandeau, ni sanction automatique.

**RG-WEB-250 — Une cible invisible (supprimée, masquée par Yamba, profil privé) est introuvable** — son existence n'est
pas révélée.

**RG-WEB-251 — Trois signalements ouverts rendent la revue prioritaire** au back-office, sans rien changer côté membre.

**RG-WEB-252 — Un avis se signale par email au support, avec sa référence** ; il n'y a pas de file dédiée.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 287 | Visiteur | porte d'identité, retour sur l'annonce après connexion | oui |
| 288 | Annonce d'un autre membre | fenêtre, quatre motifs, accusé, email, annonce en ligne | oui |
| 289 | Second signalement | 409 traduit | oui |
| 290 | Sa propre annonce / son profil | aucun bouton, API refuse | oui |
| 291 | Profil d'un autre membre | cinq motifs, accusé, le signalé n'apprend rien | oui |
| 292 | Annonce masquée / profil privé | introuvable (page, bouton, API) | oui (ANO-WEB-79 close) |
| 293 | Trois auteurs | trois accusés, rien côté propriétaire, revue prioritaire, aucune sanction | oui |
| 294 | Avis public | mailto au support avec la référence | oui |

---

# Données personnelles : export et effacement — ce que le chapitre 5.25 fait respecter

*(PR `chore/recette-web-5-25` (#290), 12/09/2026 — cahier 01-WEB chapitre 5.25, WEB-RGP-1 à 9.)*

## Le besoin

Un membre voit ce que Yamba garde, règle ses deux préférences (relances de messagerie, mesure d'audience), télécharge
ses données une fois par 24 heures derrière une porte par code, et supprime son compte — immédiatement, irréversiblement,
mais seulement quand plus rien n'est en cours. Ce qui reste (réservations, litiges, avis, messages) reste **sans son
nom**. Le tiers destinataire, lui, est effacé 30 jours après la fin d'un deal terminal.

## Les règles

**RG-WEB-253 — L'écran « Mes données » montre deux bascules et deux cartes** ; chaque bascule reflète la préférence du
**compte** (elle suit le membre d'un appareil à l'autre et gouverne aussi la mesure côté serveur).

**RG-WEB-254 — L'export passe par la porte par code** (403 `SUDO_REQUIRED`, code à six chiffres, fenêtre de 15 minutes)
et livre un fichier daté.

**RG-WEB-255 — L'export ne contient que ce qui appartient au membre** : son rôle et ses montants, jamais un code de
livraison, jamais les coordonnées de l'autre partie ni du destinataire quand il est Voyageur, jamais les signalements
qui le visent ni les compteurs internes ; les avis reçus n'y sont que révélés.

**RG-WEB-256 — Un seul export par 24 heures** : le refus est dit dans la langue du membre, avant la porte, sans fichier
ni code.

**RG-WEB-257 — La suppression est refusée tant que quelque chose est en cours** : les motifs viennent d'une liste
fermée servie par le serveur, seuls les motifs applicables s'affichent, et **aucun code n'est envoyé**.

**RG-WEB-258 — L'avertissement dit ce qui part et ce qui reste**, y compris que Stripe n'est pas supprimé par Yamba.

**RG-WEB-259 — La suppression demande un mot de confirmation et un code**, puis déconnecte immédiatement ; l'ancienne
adresse ne se connecte plus ; un email sans lien confirme.

**RG-WEB-260 — L'autre partie garde un fil lisible où le compte effacé s'affiche « Membre supprimé »**, sans numéro.

**RG-WEB-261 — Le tiers destinataire est effacé après le délai de conservation**, jamais sur un deal encore en litige ;
son lien de suivi devient invalide.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 295 | Écran « Mes données » | deux bascules servies par le compte, deux cartes | oui (ANO-WEB-81 close) |
| 296 | Télécharger | porte par code, fichier daté | oui (ANO-WEB-82 close) |
| 297 | Contenu du fichier | rôle, montants, aucune fuite, avis révélés seulement | oui |
| 298 | Second téléchargement | refus en français, aucun fichier, aucun code | oui (ANO-WEB-84 close) |
| 299 | Supprimer avec un deal vivant | bandeau, motifs servis, aucun code | oui |
| 300 | Avertissement | le texte exact | oui |
| 301 | Supprimer un compte libre | mot + code, déconnexion, connexion refusée, email sans lien | oui |
| 302 | Fil de la contrepartie | « Membre supprimé », aucun numéro | oui (ANO-WEB-83, 85 closes) |
| 303 | Deal terminal + 30 jours / deal en litige | destinataire effacé, lien invalide / rien touché | oui |

---

# Préférences, langue et relances — ce que le chapitre 5.26 fait respecter

*(PR `chore/recette-web-5-26`, 12/09/2026 — cahier 01-WEB chapitre 5.26, WEB-PRF-1 à 6.)*

## Le besoin

Un membre choisit sa langue une fois : l'interface la garde, et **ses emails la suivent** — même quand le geste qui
déclenche l'email vient de l'autre partie. Avant d'avoir un compte, c'est la langue de l'écran qui décide. Il peut
couper la relance des messages non lus sans perdre la notification correspondante. Et l'écran « Paramètres » ne lui
promet **que** des réglages qui existent : une bascule qui n'enregistre rien fait croire à un réglage, ce qui est pire
que l'absence de réglage.

## Les règles

**RG-WEB-262 — La langue est une préférence du COMPTE.** La bascule de l'interface l'écrit (`PATCH /auth/me/locale`) :
elle survit au rechargement, à la déconnexion et à un autre appareil.

**RG-WEB-263 — La langue d'un email est celle de son DESTINATAIRE**, jamais celle de l'auteur du geste : une demande
acceptée par un Voyageur francophone part en anglais vers une Expéditrice anglophone, et la demande reçue par le
Voyageur part en français.

**RG-WEB-264 — Sans compte, la langue de l'email est celle de la requête** (l'écran d'où part le geste) : inscription,
mot de passe oublié, renvoi de code. La préférence du compte créé naît de cette même langue.

**RG-WEB-265 — La relance des messages non lus se coupe, la notification non.** Préférence coupée, le cron n'envoie
aucun email ; la notification in-app « Nouveau message » reste — c'est l'information, pas la relance, qui est due.

**RG-WEB-266 — Un contrôle affiché est un contrôle qui écrit.** Chaque réglage de l'écran « Paramètres » a un effet
observable et une portée annoncée : la langue et la relance email vivent sur le compte, le thème dans le navigateur.
Un réglage qui n'existe pas (le push) s'affiche en lecture, sans bascule.

**RG-WEB-267 — Les emails d'un Deal en cours ne se coupent pas** (demande, paiement, livraison) : ils sont
contractuels. Le libellé de la préférence email le dit, au lieu de laisser croire le contraire.

**RG-WEB-268 — Une adresse inconnue rend la page introuvable DU PRODUIT**, dans une langue prise en charge : jamais une
page d'outil, jamais une langue à moitié traduite, jamais une erreur brute.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 304 | Bascule de langue, puis reconnexion dans un contexte neuf | interface et compte en anglais | oui |
| 305 | Expéditrice anglophone, Voyageur francophone | chacun reçoit son email dans SA langue | oui |
| 306 | Inscription depuis l'interface anglaise | code d'activation en anglais, compte créé en anglais | oui (ANO-WEB-87 close) |
| 307 | Relance coupée, message non lu, passe du cron | aucun email, notification présente | oui |
| 308 | Écran « Paramètres » | langue → compte, thème → écran, email → compte et persiste, push en lecture | oui (ANO-WEB-86 close) |
| 309 | Adresse `/es` puis `/en/es` | 404 avec la page introuvable de Yamba, dans la langue de l'URL | oui (ANO-WEB-88 close) |

## Ce qui reste à trancher

- **Préférences email par famille d'événement** (demandes, messages, paiements, rappels de notation) : il n'en existe
  qu'une. La liste des familles **coupables** doit être fermée explicitement, puisque les emails d'un Deal en cours ne
  le sont pas (RG-WEB-267) — candidat au registre.
- **Notifications push** : rien n'est branché. À arbitrer dans le même geste, avant de remettre une ligne active.
- **Le thème ne suit pas le compte** : un autre appareil repart sur « Automatique ». Assumé, mais à dire au membre.

---

# Le consentement à la mesure d'audience — ce que le chapitre 5.27 fait respecter

*(PR `chore/recette-web-5-27`, 12/09/2026 — cahier 01-WEB chapitre 5.27, WEB-ANA-1 à 6.)*

## Le besoin

Yamba veut savoir comment son site est utilisé — quels corridors sont cherchés, où une réservation s'arrête — sans
jamais savoir **qui** a fait quoi. La mesure ne démarre donc qu'après un accord explicite, elle ne transporte aucune
donnée personnelle, le choix suit le compte d'un appareil à l'autre, il se retire en un geste, et sans clé de mesure
rien ne s'affiche ni ne part. Et la demande d'accord ne doit pas gêner l'usage du site : une bannière qui recouvre le
bouton « Se connecter » transforme un consentement en péage.

## Les règles

**RG-WEB-269 — Rien ne se charge avant l'accord.** Le SDK de mesure n'est chargé qu'après « Accepter » : un refus ne
déclenche aucune requête, aucun script utile, aucun stockage de mesure.

**RG-WEB-270 — Les deux issues ont le même poids.** « Accepter » et « Refuser » sont deux vrais boutons, de même
taille et de même typographie, au même endroit. Un « Refuser » discret est une anomalie majeure.

**RG-WEB-271 — La demande d'accord ne condamne aucune action.** La bannière réserve sa place : le contenu de la page
reste atteignable (au pire d'un défilement), et la place est rendue dès qu'on a répondu.

**RG-WEB-272 — Ce qui part est une liste fermée d'événements sans donnée personnelle** : page vue, recherche
effectuée (origine, destination, poids, nombre de résultats), trajet consulté, étape de réservation, paiement
autorisé, demande créée, lien de suivi partagé, trajet publié. Jamais un nom, un prénom, une adresse email, un
numéro de téléphone, un code de livraison ni l'identité d'un destinataire. L'identité d'un membre n'est transmise que
par son **identifiant**.

**RG-WEB-273 — La recherche mesurée dit quel corridor a été cherché** : origine et destination réelles, et le nombre
de résultats obtenus (c'est la matière du pilotage).

**RG-WEB-274 — Le choix vit sur le COMPTE.** Un membre qui a répondu sur un appareil n'est pas redemandé sur un
autre ; la bascule de « Mes données » retire l'accord, et ce retrait vaut immédiatement.

**RG-WEB-275 — Sans clé de mesure, rien** : aucune bannière, aucun envoi, aucune erreur. (La bascule de « Mes
données » reste, elle, toujours affichée : elle gouverne aussi la mesure côté serveur — RG de 5.25.)

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 310 | Visiteur neuf | bannière « Mesure d'audience », texte exact, trois éléments, deux boutons de même poids | oui |
| 311 | Bannière affichée sur la page de connexion | le bouton principal reste atteignable, la place est rendue après la réponse | oui (ANO-WEB-89 close) |
| 312 | « Refuser » puis navigation | aucune requête, aucun événement, aucun stockage de mesure, la bannière ne revient pas | oui |
| 313 | « Accepter » puis recherche, trajet, réservation | les événements attendus partent, avec origine et destination réelles, et aucune donnée personnelle | oui (ANO-WEB-90 close) |
| 314 | Même compte, second navigateur neuf | aucune bannière, choix repris | oui |
| 315 | Retrait dans « Mes données » | enregistré sur le compte, plus rien n'est mesuré ensuite | oui |
| 316 | Sans clé de mesure | aucune bannière, aucun envoi, aucune erreur de console | oui |

## Ce qui reste à trancher

- **La page où l'on accepte n'est pas comptée** (l'effet des pages vues ne se rejoue qu'à la navigation suivante) :
  le taux d'entrée est donc faux. À corriger avant de lire les chiffres.
- **Le retrait ne jette pas ce qui est déjà en file** : jusqu'à un lot d'événements déjà capturés part après le
  retrait. Défendable (ils l'ont été sous consentement) — à dire ou à jeter.
- **La page publique du destinataire porte un jeton dans son URL** (`/track/<jeton>`), et la page vue transporte
  l'URL complète : si un destinataire accepte la mesure, le jeton partirait au collecteur. Normaliser le chemin
  avant capture — **candidat au registre**, à trancher avant toute activation en production.
- **En développement, chaque page vue part en double** (effets rejoués par React en `StrictMode`) : à vérifier sur
  le build de production avant d'interpréter les volumes.

---

# Le mode maintenance vu du membre — ce que le chapitre 5.28 fait respecter

*(PR `chore/recette-web-5-28`, 13/09/2026 — cahier 01-WEB chapitre 5.28, WEB-MNT-1 à 4.)*

## Le besoin

Yamba doit pouvoir s'arrêter d'écrire — le temps d'une intervention — sans mentir à ses membres ni perdre d'argent
en route. On l'annonce avant, on bascule en lecture seule, on laisse tout le monde consulter, on refuse les
écritures **en le disant**, et on lève. Une réservation entamée pendant la bascule ne doit rien autoriser ni rien
débiter.

## Les règles

**RG-WEB-276 — Une annonce n'est qu'une annonce.** Une maintenance planifiée affiche un bandeau ambre daté et ne
bloque rien : recherche, réservation, message et publication fonctionnent normalement.

**RG-WEB-277 — La lecture seule laisse TOUT lire.** Recherche, page d'un trajet, fil de messagerie, « Mes envois » :
aucune consultation n'est empêchée, et un bandeau rouge dit l'état en toutes lettres.

**RG-WEB-278 — Toute écriture est refusée, et le refus est DIT.** Réserver, écrire, publier répondent 503
`MAINTENANCE` ; le membre lit « La plateforme est en maintenance : réessaie dans quelques minutes. » — jamais une
erreur générique, jamais un échec muet.

**RG-WEB-279 — L'authentification n'est jamais bloquée.** Se connecter, se reconnecter et rafraîchir sa session
restent possibles pendant la maintenance (comme l'accès du back-office, qui doit pouvoir la lever).

**RG-WEB-280 — La levée est immédiate à l'échelle de la plateforme** : les écritures reprennent dans les dix
secondes, sans rechargement forcé au-delà.

**RG-WEB-281 — Une réservation prise dans la bascule ne laisse rien derrière elle** : « Payer » refusé n'autorise
aucun montant et ne crée aucune demande ; après la levée, le même geste aboutit normalement.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 317 | Maintenance annoncée dans 1 h | bandeau ambre daté, rien n'est bloqué | oui |
| 318 | Lecture seule, consultation | toutes les lectures passent, bandeau rouge | oui |
| 319 | Lecture seule, écritures | 503 pour réserver / écrire / publier, refus dit à l'écran | oui (ANO-WEB-91 close) |
| 320 | Lecture seule, connexion | connexion et rafraîchissement possibles | oui |
| 321 | Levée | écritures reprises en moins de 15 s, bandeau parti | oui |
| 322 | « Payer » pendant la bascule, puis après la levée | rien d'autorisé ni créé, puis réservation normale | oui |

## Ce qui reste à trancher

- Le code de refus de la passerelle vit à la **racine** de la réponse, pas dans `details` (A146) : aligner.
- Le bandeau peut arriver avec jusqu'à 60 s de retard pour un membre déjà sur sa page (rattrapé désormais par le
  premier refus d'écriture).
- Le message personnalisé de l'administrateur complète le bandeau mais pas le refus d'écriture.
- Une annonce n'a pas de date de FIN : le membre ne sait pas combien de temps durera l'intervention.

---

# Pages d'erreur et page introuvable — ce que le chapitre 5.29 fait respecter

*(PR `chore/recette-web-5-29`, 13/09/2026 — cahier 01-WEB chapitre 5.29, WEB-ERR-1 à 5.)*

## Le besoin

Quand quelque chose manque ou casse, un membre doit comprendre en une phrase ce qui se passe, savoir si son argent
et ses affaires sont intacts, et avoir un geste évident à faire. Il ne doit jamais lire ce qui ne le concerne pas :
un chemin de fichier, une trace de pile, un code technique, un message en anglais.

## Les règles

**RG-WEB-282 — Une adresse inconnue rend la page introuvable du produit** : titre, explication des causes
ordinaires (lien erroné, trajet supprimé, profil masqué) et trois gestes — chercher un trajet, en publier un,
rentrer à l'accueil.

**RG-WEB-283 — Une ressource inexistante ne dit jamais si elle a existé** : un trajet et un profil introuvables
reçoivent le même traitement, sans indice sur l'existence réelle.

**RG-WEB-284 — Un incident technique est expliqué, jamais montré** : le membre lit qu'un incident est survenu et que
rien n'est perdu, avec une référence courte à donner au support ; jamais la trace.

**RG-WEB-285 — Dans le tunnel de réservation, la question d'argent passe AVANT tout le reste** : « Aucun paiement
n'a été effectué. Ta carte n'a pas été débitée et aucune demande n'a été envoyée au Voyageur. » — et cette phrase
n'apparaît QUE là, parce qu'ailleurs elle n'a pas de sens.

**RG-WEB-286 — Une version publiée pendant la navigation n'est pas un bug** : le message le dit et le bouton
propose de recharger, pas de réessayer.

**RG-WEB-287 — Une action proposée doit répondre** : si la copie de la référence échoue (navigateur sans
presse-papiers), on le dit et l'on explique quoi faire.

**RG-WEB-288 — Aucun code technique n'atteint le membre**, dans aucune situation d'erreur : ni nom de fichier, ni
trace, ni identifiant brut (`QUOTE_DIVERGENCE`, `SUDO_REQUIRED`, `P2002`…), ni anglais non traduit.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 323 | Adresse inconnue | 404 + page introuvable du produit, trois actions | oui |
| 324 | Trajet / profil inexistants | textes dédiés, aucun indice | oui |
| 325 | Incident hors tunnel | titre, réassurance, référence copiable, actions | oui |
| 326 | Incident dans le tunnel | la phrase sur le paiement, en tête | oui |
| 327 | Copie de la référence impossible | le refus est dit | oui (ANO-WEB-92 close) |
| 328 | Version publiée pendant la navigation | message et bouton « Recharger la page » | oui |
| 329 | Cinq situations d'erreur | aucun code, aucune trace, aucun anglais brut | oui |

## Ce qui reste à trancher

- « Écrire au support » vit **dans** le bloc de référence : sans référence, l'action disparaît. Le support doit
  rester joignable même sans référence.
- Le cahier attend un toast « Référence copiée » ; le produit change le libellé du bouton. Équivalent à l'usage :
  amender le cahier.
- La longueur de la référence varie selon son origine (Sentry ou `digest` de Next) : la normaliser.
- Les deux routes de panne (inertes en production) restent livrées : elles donnent à la recette un moyen stable de
  revérifier la page d'erreur. À retirer le jour où une préproduction permet de couper une dépendance pour de vrai.

---

# Le rendu sur téléphone — ce que le chapitre 5.30 fait respecter

*(PR `chore/recette-web-5-30`, 13/09/2026 — cahier 01-WEB chapitre 5.30, WEB-MOB-1 à 10.)*

## Le besoin

La majorité des membres de Yamba envoient et voyagent avec un téléphone à la main. Un écran de 390 px ne doit donc
rien perdre : ni un bouton, ni un montant, ni une bulle de conversation — et la page ne doit jamais partir de
travers.

## Les règles

**RG-WEB-289 — La page ne défile jamais horizontalement.** Un contenu large (rangée de réponses rapides, frise,
tableau) défile **dans son propre cadre** ; le corps de page, lui, reste dans l'écran.

**RG-WEB-290 — Ce qui engage se voit sans chercher** : sur une page de trajet, le prix et « Réserver » vivent dans
une barre du bas qui survit au défilement ; dans l'assistant, le total reste visible et « Détail » ouvre le
récapitulatif complet.

**RG-WEB-291 — Une feuille est une fenêtre** : elle s'annonce comme telle, porte un nom, et se ferme — par son
bouton d'application, par le voile, et par la touche d'échappement.

**RG-WEB-292 — Rien de ce que le membre a écrit ne sort de l'écran** : ses propres bulles sont entièrement visibles,
les titres passent à la ligne plutôt que d'élargir la colonne.

**RG-WEB-293 — Une porte d'identité se ferme sur téléphone comme sur grand écran** : la croix est visible, dans
l'écran, et elle ferme.

**RG-WEB-294 — Entre 768 et 1024 px, rien ne disparaît** : la colonne d'actions du Voyageur (gains, couverture,
bouton principal) reste présente.

**RG-WEB-295 — Saisir un code à six chiffres est un geste de téléphone** : clavier numérique, six cases sur une
ligne, collage qui remplit tout.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 330 | Accueil et menu en 390 px | panneau qui s'ouvre et se ferme, aucun débordement | oui |
| 331 | Filtres de recherche | feuille annoncée comme fenêtre, appliquée et fermée (dont Échap) | oui (ANO-WEB-93 close) |
| 332 | Page d'un trajet | barre du bas collante avec prix et « Réserver » | oui |
| 333 | Assistant de réservation | total permanent, « Détail » / « Masquer », aucun champ coupé | oui |
| 334 | Fil de messagerie | aucune bulle hors cadre, réponses rapides dans leur cadre | oui |
| 335 | Porte d'identité | croix visible et fonctionnelle sur téléphone | oui |
| 336 | Écran du Voyageur à 800 px | colonne d'actions présente | oui |
| 337 | Code de livraison | six cases, clavier numérique, collage complet | oui |
| 338 | Listes du tableau de bord | aucun débordement, montants visibles | oui |
| 339 | Page destinataire | frise lisible, bloc d'acquisition dans l'écran | oui |

## Ce qui reste à trancher

- Dans la porte d'identité, **trois contrôles portent le même nom accessible** (« Plus tard ») : croix, voile, lien.
- Le **piège de focus** des feuilles mobiles n'est pas posé (sujet du chapitre 5.31).
- « Le clavier ne masque pas le bouton de validation » ne se vérifie pas en émulation : à jouer sur un vrai
  téléphone.
- La rangée de réponses rapides ne montre pas qu'elle défile (pas de dégradé de bord).

---

# Le clavier et les lecteurs d'écran — ce que le chapitre 5.31 fait respecter

*(PR `chore/recette-web-5-31`, 13/09/2026 — cahier 01-WEB chapitre 5.31, WEB-A11Y-1 à 8.)*

## Le besoin

Une partie des membres n'utilise pas de souris : clavier seul, lecteur d'écran, zoom fort, ou simplement un
ordinateur sans pavé tactile confortable. Réserver, signaler un problème ou annuler un envoi doit leur être
possible sans piège ni devinette. Ce n'est pas un audit complet : c'est le socle en dessous duquel un membre est
exclu.

## Les règles

**RG-WEB-296 — Tout se fait au clavier, et l'on voit toujours où l'on est.** Chaque élément qui reçoit le focus est
marqué visiblement ; l'ordre suit la lecture (en-tête, contenu, pied) ; on peut toujours avancer et reculer.

**RG-WEB-297 — Une fenêtre tient le focus.** Tant qu'elle est ouverte, la tabulation tourne à l'intérieur et
n'atteint jamais la page du dessous ; une fenêtre fermée n'est plus atteignable du tout, même si elle reste
dessinée hors de l'écran.

**RG-WEB-298 — Toute fenêtre se ferme par Échap, et rend la main là où on l'a prise.** Le focus revient sur le
bouton qui l'a ouverte. Quand deux fenêtres sont empilées, Échap ne ferme que celle du dessus.

**RG-WEB-299 — Un contrôle sans texte porte un nom en langue d'interface, et deux contrôles différents ne
portent pas le même nom.** Une croix « Fermer », une vignette « Agrandir la photo 2 sur 3 » — jamais « photo,
photo », jamais trois boutons « Plus tard ».

**RG-WEB-300 — Une erreur de saisie est attachée à son champ** : le champ est marqué en erreur et annonce son
propre message.

**RG-WEB-301 — Aucun texte d'information sous 4,5:1** (3:1 pour les grands textes), dans les deux thèmes.

**RG-WEB-302 — À 200 % de zoom, rien ne se perd** : aucun défilement horizontal, aucun contenu coupé.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 340 | Accueil parcouru à Tab | focus visible partout, ordre en-tête → contenu → pied, aucun piège | oui |
| 341 | Connexion sans souris | case cochée par Espace, envoi par Entrée, connexion réussie | oui |
| 342 | Porte d'identité, signalement, annulation, filtres | Échap ferme chacune, le focus revient sur son bouton | oui (ANO-WEB-94, 95 closes) |
| 343 | Tab ×12 dans la porte d'identité | le focus ne sort jamais | oui (ANO-WEB-94 close) |
| 344 | Contrôles sans texte (cœur, croix, œil, langue, thème, cloche, visionneuse) | libellés français parlants et distincts | oui (ANO-WEB-96 close) |
| 345 | Inscription validée à vide | champs marqués, message lié, atteignables au clavier | oui |
| 346 | Mode sombre : accueil, recherche, suivi, fil de messagerie, mes envois | aucun texte sous 3:1 | oui (ANO-WEB-97 close) |
| 347 | Zoom 200 % : accueil, suivi | aucun défilement horizontal | oui |

## Ce qui reste à trancher

- **Le sélecteur de langue** annonce la langue de chaque bouton (« Français », « English ») plutôt que « Changer de
  langue » : meilleur à l'usage, à acter dans le cahier.
- **La croix du signalement s'appelle « Annuler »**, celles de la porte et de la visionneuse « Fermer » :
  harmoniser.
- **Le contraste en thème clair** n'est couvert par aucune fiche, alors que le défaut des compteurs y était pire
  (1,5:1). À ajouter au cahier.
- **Focus sur le premier champ en erreur** à la validation d'un formulaire : non exigé, fort bénéfice.


---

# Parler d'une seule voix — ce que le chapitre 5.32 fait respecter

*(PR `chore/recette-web-5-32`, 13/09/2026 — cahier 01-WEB chapitre 5.32, WEB-VOC-1 à 6.)*

## Le besoin

Yamba s'adresse à des particuliers : un vocabulaire qui change d'un écran à l'autre (« transporteur » ici,
« Voyageur » là), un « vous » au milieu du « tu », ou le mot « assurance » sans contrat d'assureur, c'est de la
confiance perdue — et, pour le dernier, un risque juridique.

## Les règles

**RG-WEB-303 — Deux mots pour les rôles.** « Voyageur » et « Expéditeur » en français, « Traveler » et « Shipper »
en anglais, avec majuscule quand ils désignent le rôle. Jamais « transporteur », « tripper », « yamber »,
« carrier », « traveller » — ni dans un écran, ni dans un email, ni dans un libellé lu par un lecteur d'écran.

**RG-WEB-304 — Aucune « assurance ».** Tant qu'aucun contrat d'assureur n'est signé : « Protection », « Garantie
Yamba ». Le mot est refusé même au sens figuré.

**RG-WEB-305 — Un objet, un nom.** « Bagage en soute 23 kg » et « Bagage cabine 12 kg » (« Checked bag 23 kg »,
« Cabin bag 12 kg ») sur tous les écrans.

**RG-WEB-306 — Yamba tutoie.** Écrans et emails. Un « vous » pluriel qui s'adresse aux deux membres ensemble reste
correct.

**RG-WEB-307 — Rien de fictif en production.** Aucune donnée de démonstration n'est atteignable par un membre, même
par une adresse non liée.

**RG-WEB-308 — Aucun texte manquant.** Jamais une clé technique, un « — » ou une variable brute à la place d'une
phrase — y compris pour une notification qui ne s'affiche pas encore.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 348 | 62 écrans FR/EN + emails | seuls les mots de rôle autorisés | oui (ANO-WEB-98 close) |
| 349 | Assistant « Devenir Voyageur » | « Devenir Voyageur » / « Become a Traveler » | oui |
| 350 | Écran de remise, réservation, suivi, emails | jamais « assurance » | oui (ANO-WEB-99 close) |
| 351 | Bagage en soute sur 5 écrans, 2 langues | une seule formulation | oui (ANO-WEB-100 close) |
| 352 | Tunnel, tableau de bord, deals, création de trajet | tutoiement | oui (ANO-WEB-101 close) |
| 353 | Finances, notifications, messages, mes envois | aucune donnée de démonstration | oui |
| 354 | Tous les écrans, notifications | aucun libellé vide ni clé | oui |
| 355 | Page d'un trajet, « Voir les avis » | mène au profil public | oui (ANO-WEB-102 close) |

## Ce qui reste à trancher

- « expéditeurs » / « voyageurs » en minuscule au sens générique : conservé, à acter.
- Des dizaines de textes encore écrits dans le code plutôt que dans les fichiers de traduction : la seule garantie
  durable est de les migrer.
- La carte de recherche n'indique pas qu'un trajet accepte un bagage en soute.


---

# Ce qui a déjà cassé ne recasse pas — ce que le chapitre 7 fait respecter

*(PR `chore/recette-web-7`, 13/09/2026 — cahier 01-WEB chapitre 7, WEB-NRG-1 à 12.)*

## Le besoin

Douze défauts ont déjà atteint un membre : un prix à zéro, une fenêtre sans croix sur téléphone, une réservation en
écran blanc, un geste sensible muet… Chacun se rejoue avant de déclarer une recette terminée, et chacun est désormais
gardé par un scénario automatique.

## Les règles

**RG-WEB-309 — Un Voyageur accède à ses virements Stripe depuis Finances**, derrière la porte par code ; c'est le
serveur qui dit si le compte existe, jamais une supposition de l'écran.

**RG-WEB-310 — Finances s'ouvre sur ce qui concerne le membre** : le portefeuille pour un Voyageur, les paiements pour
un Expéditeur — dès le premier affichage, y compris à l'ouverture directe de la page.

**RG-WEB-311 — Un bouton raccourci garde un nom complet** : « Partager » à l'écran, « Partager un trajet » pour un
lecteur d'écran.

**RG-WEB-312 — Une navigation normale ne rencontre jamais la limitation** — mesurée sur les plafonds de production,
pas sur ceux d'un poste de test.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| 356 | Cartes de résultat, desktop et téléphone | une heure réelle ou rien | oui |
| 357 | Recherche, 8 pages de trajet, étape 1 sans poids | aucun prix à zéro, aucune note « 0.0 » | oui |
| 358 | Quatre portes d'identité sur téléphone | croix visible qui ferme | oui (ANO-WEB-105 close) |
| 359 | Étape 1 sur les 8 trajets | jamais un écran blanc | oui |
| 360 | Messagerie sur téléphone, message envoyé, rendez-vous long | tout tient dans l'écran | oui |
| 361 | 10 écrans × 2 langues | aucun avertissement, aucun texte manquant | oui |
| 362 | Cinq gestes sensibles | la porte par code s'ouvre | oui (ANO-WEB-103, 104 closes) |
| 363 | « Mes trajets » FR/EN, masquer puis remettre en ligne | libellés et toasts exacts | oui |
| 364 | Annuler un trajet qui porte des deals | refus nommant le nombre de deals | oui |
| 365 | Cinq minutes de navigation | aucune limitation ; ≈ 56 % du plafond de production | oui |
| 366 | Origines du poste | autorisées ; une origine étrangère refusée | oui |

## Ce qui reste à trancher

- Le plafond des visiteurs (100 requêtes par quart d'heure, partagé par adresse IP) : à mesurer sur un build de
  production avant de décider.
- Une origine refusée répond « erreur serveur » (500) au lieu d'un refus (403).
- L'écran « Devenir Voyageur » lit encore un champ que le serveur ne fournit pas pour dire « configuration
  incomplète ».


---

# Back-office — entrer, et seulement si c'est bien toi (cahier 02-ADMIN § 4.1)

*(PR `chore/recette-admin-4-1`, 13/09/2026 — ADM-SEC-1 à 6.)*

## Le besoin

Un compte admin peut rembourser, sanctionner, effacer : son ouverture exige deux preuves, ne révèle rien à un
attaquant, et dit clairement à l'administrateur légitime ce qui se passe quand ça bloque.

## Les règles

**RG-ADM-SEC-01 — Deux étapes, toujours** : mot de passe, puis un code d'application ou un code de secours ; aucune
session avant le second.

**RG-ADM-SEC-02 — Un refus ne renseigne pas** : même message pour un mot de passe faux et un compte inexistant.

**RG-ADM-SEC-03 — Un code ne sert qu'une fois** (code d'application dans son pas de 30 s, code de secours pour
toujours) ; il reste huit codes de secours à l'enrôlement, un avertissement à deux.

**RG-ADM-SEC-04 — Cinq échecs bloquent le compte quinze minutes, où qu'on soit** — et l'écran le DIT, même au titulaire
qui tape enfin le bon code.

**RG-ADM-SEC-05 — Cinq minutes entre le mot de passe et le code** ; au-delà, on recommence.

**RG-ADM-SEC-06 — Chaque ouverture de session est journalisée et annoncée par email** ; les refus ne sont pas
journalisés.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| ADM-1 | Mot de passe faux / compte inexistant | même message, aucune session, aucune ligne | oui |
| ADM-2 | Premier accès d'un nouvel admin | QR, 8 codes, email, secret chiffré, deux lignes | oui |
| ADM-3 | Même code réutilisé | refusé | oui |
| ADM-4 | Code de secours, puis réutilisé, puis à deux restants | accepté, refusé, avertissement | oui |
| ADM-5 | Cinq échecs, puis le bon code, puis 15 min | refusé avec le motif, puis accepté | oui (ANO-ADM-01 close) |
| ADM-6 | Code saisi après 5 min | « Délai dépassé » | oui |

## Ce qui reste à trancher

- La cible de `ADMIN_LOGIN` (`SESSION` sans identifiant) : le filtre par cible du journal ne retrouve pas les
  connexions d'un admin.
- Aucun écran pour régénérer ses codes de secours.


---

# Back-office — une session qu'on coupe vraiment, un profil qui voit ce qu'il doit faire, un accueil qui dit vrai (cahier 02-ADMIN § 4.2, § 4.3, § 5.1)

*(PR `chore/recette-admin-4-2`, 13/09/2026 — ADM-SEC-7 à 10, ADM-PRM-0 à 9, ADM-ACC-1 à 3.)*

## Le besoin

Un administrateur qui voit une session inconnue dans « Mes sessions » la révoque : il attend que l'intrus perde la main
**immédiatement**, pas dans un quart d'heure. Chaque profil du back-office (Médiateur, Support, Exploitation, Finance,
Données personnelles) doit voir les écrans de son métier, pouvoir y agir, et se voir refuser le reste **par le
serveur** — un bouton caché ne protège rien. L'accueil annonce ce qui attend une action ; ses chiffres doivent être
ceux de la plateforme.

## Les règles

**RG-ADM-SEC-07 — La session membre et la session admin sont séparées** : être connecté au site n'ouvre aucune route
du back-office ; se connecter au back-office ne déconnecte pas du site.

**RG-ADM-SEC-08 — 45 minutes sans activité ferment la session admin**, sans ligne de journal (une expiration n'est pas
une déconnexion volontaire).

**RG-ADM-SEC-09 — Une session admin ne vit jamais plus de 12 heures**, même renouvelée sans interruption.

**RG-ADM-SEC-10 — Révoquer une session coupe l'accès dans la seconde** (`ADMIN_SESSION_REVOKED`), et chaque révocation
est journalisée (`ADMIN_SESSION_REVOKED`, cible la session). Si le cache des sessions est indisponible, le back-office
**refuse** l'accès plutôt que de risquer d'accepter une session révoquée.

**RG-ADM-PRM-01 — Le menu d'un profil est exactement ce que ses permissions ouvrent**, et l'écran applique la même
matrice que le serveur.

**RG-ADM-PRM-02 — Toute route admin refuse (403, permission nommée) un profil qui n'a pas la permission**, quel que
soit ce qu'affiche l'écran. Un refus n'écrit rien au journal.

**RG-ADM-PRM-03 — Un refus se dit refus** : une demande qu'un profil n'a pas le droit de faire est refusée même quand
elle n'aurait rien changé (remise à zéro de paramètres déjà par défaut).

**RG-ADM-PRM-04 — Le profil Données personnelles lit les membres** (recherche et fiche, lecture journalisée) : l'export
nominatif et l'effacement se font depuis ces écrans. Il ne propose ni n'applique aucune sanction, et ne lit ni litige,
ni argent, ni conversation (A153).

**RG-ADM-PRM-05 — Cumuler deux profils donne l'union de leurs droits, jamais un droit de plus** (Support + Finance ne
tranche pas un litige).

**RG-ADM-PRM-06 — Conflits d'intérêts** : personne n'agit sur son propre compte ; seul un super administrateur agit sur
un compte admin ; personne ne retire son propre accès ni ne change son propre profil.

**RG-ADM-ACC-01 — L'accueil affiche, pour chaque tuile, le chiffre servi par le serveur**, et seulement les tuiles que
le profil a le droit de lire (les autres compteurs ne sont pas calculés pour lui). Un profil sans lecture des
compteurs voit le refus à la place des tuiles.

**RG-ADM-ACC-02 — Les alertes de seuil tiennent en une ligne sur l'accueil** (nombre, critiques, la plus grave, lien
vers la page Alertes) ; un seuil modifié dans Paramètres s'y reflète en 30 secondes au plus, et le bandeau nomme la
dernière modification.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| ADM-7 | Connecté au site, ouvrir le back-office | `/login`, 401 sur les routes admin ; après connexion admin, les deux sessions coexistent | oui |
| ADM-8 | 46 minutes sans activité | la session a expiré, retour à `/login`, aucune ligne | oui (attente réelle) |
| ADM-9 | Session vieillie à 11 h 59 puis 12 h 01 | renouvelée pour moins d'une minute, puis refusée | oui (substituts + manœuvre) |
| ADM-10 | Révoquer la session d'un autre navigateur | refus **immédiat** de ce navigateur, une ligne par révocation | oui (ANO-ADM-04 close) |
| ADM-11 | Chaque profil : menu, un geste, des refus | menu = contrat, geste réussi et journalisé, 403 serveur | oui (six profils + cumul) |
| ADM-12 | Médiateur remet par défaut une clé métier | 403, la valeur reste | oui (ANO-ADM-02 close) |
| ADM-13 | Profil Données personnelles ouvre une fiche membre | fiche lisible, export et effacement atteignables, sanction refusée | oui (ANO-ADM-03 close) |
| ADM-14 | Chaque route admin × chaque compte | 403 si et seulement si la permission manque | oui |
| ADM-15 | Accueil du super administrateur, puis de trois profils | chiffres = serveur = jeu d'essai ; tuiles filtrées | oui |
| ADM-16 | Relever un seuil d'alerte | le résumé passe au vert, bandeau de modification, une ligne `SETTING_CHANGED` | oui |

## Ce qui reste à trancher

- Le cahier est à mettre à jour sur trois points : le menu du profil Données personnelles (« Utilisateurs » s'ajoute),
  la décision d'un litige ouvert depuis moins de 72 h (l'écran affiche l'échéance de réponse du Voyageur, pas le
  formulaire), et le message « dernier super administrateur » que l'API ne peut pas produire (la garde « soi-même »
  répond avant).
- L'accueil sert des tuiles que le cahier ne liste pas, et le cahier suppose « aucune alerte » sur un jeu d'essai qui
  en pose une (versement en échec) — à aligner.
- Le profil Données personnelles voit la fiche entière (TrustScore, historique de sanctions) : il se confie comme un
  super administrateur.


---

# Back-office — des alertes qui disent quand agir, et qui se taisent quand tout va bien (cahier 02-ADMIN § 5.2)

*(PR `chore/recette-admin-5-2`, 13/09/2026 — ADM-ALR-1 à 4. Les règles de fond sont RG-ALR-01 à 04, plus haut ; ce
chapitre en éprouve l'écran.)*

## Le besoin

L'équipe d'exploitation ne surveille pas neuf files à la main : la plateforme lui dit ce qui dépasse un délai
raisonnable (un Voyageur pas payé, un litige oublié, un relais d'événements arrêté), où aller agir, et prévient le support
une fois par jour. Les délais sont réglables sans développeur.

## Les règles

**RG-ADM-ALR-01 — La page Alertes montre l'état du moment**, recalculé à chaque lecture : critiques d'abord, puis « à
surveiller », chaque alerte avec son nombre d'éléments, son détail et un lien vers l'écran où agir ; sinon un message
« Aucune alerte ». La consulter n'est pas journalisé.

**RG-ADM-ALR-02 — Les seuils affichés sont ceux en vigueur**, pas les valeurs d'origine ; les changer dans Paramètres
change l'alerte en 30 secondes au plus, et chaque changement est journalisé (avant, après, motif, version).

**RG-ADM-ALR-03 — L'identifiant d'une règle garde son seuil d'origine** (`PAYOUT_FAILED_48H` avec un seuil à 1 h) : c'est
un nom, pas une valeur.

**RG-ADM-ALR-04 — Le support reçoit un email par règle et par jour**, à la première apparition, en français, avec un lien
vers chaque file ; une règle toujours active repart le lendemain.

**RG-ADM-ALR-05 — Chaque lien mène à la file déjà filtrée** : versements en échec, transferts renversés, litiges
décidables, retenues ; les règles techniques et de liquidité mènent au pilotage.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| ALR-1 | Aucune alerte en cours | message vert, tableau des seuils en vigueur (un seuil modifié s'y lit), pied daté, rien au journal | oui |
| ALR-2 | Seuil du versement en échec abaissé à 1 h, puis remis | carte critique « 1 concerné », lien vers les versements en échec, deux lignes de journal | oui |
| ALR-3 | Passage du cron avec une alerte active, puis un second | un email au support, puis aucun ; le lendemain l'alerte repart | oui (lendemain simulé) |
| ALR-4 | Chaque lien d'alerte | la bonne file, filtre présélectionné | oui pour 3 règles franchissables ; destinations des autres vérifiées par leur adresse |

## Ce qui reste à trancher

- ~~**Ce que mesure « Versements en échec depuis plus de 48 h »**~~ — **TRANCHÉ le 17/09 (A198 c)** : la mesure est
  gardée (un Voyageur non payé 48 h après la fin du deal est le vrai sujet), c'est le LIBELLÉ qui est corrigé —
  « Versements non partis 48 h après la fin du deal », détail « n deal(s) terminé(s) depuis plus de 48 h dont le
  versement est toujours en échec ». Mesurer depuis le premier échec aurait demandé un champ inexistant, et les rejeux
  espacés auraient repoussé l'alerte à chaque tentative. Le nom de la règle (`PAYOUT_FAILED_48H`) ne bouge pas : c'est
  un identifiant, pas une phrase.
- Le cahier (§ 5.2) est à corriger : le versement du jeu d'essai franchit déjà le seuil par défaut.
- Six règles ne sont pas observables juste après le seed (litige, renversement, événement parqué, relais en retard,
  emails en échec, absence de publication) : un jeu d'essai « vieilli » pour les alertes rendrait l'écran démontrable.


---

# Back-office — retrouver un membre à partir de n'importe quel indice, et tout savoir de lui sans rien de secret (cahier 02-ADMIN § 5.3)

*(PR `chore/recette-admin-5-3`, 13/09/2026 — ADM-USR-1 à 3.)*

## Le besoin

Un membre écrit au support avec ce qu'il a sous la main : son email, son nom, son numéro, un numéro de dossier. Le
support doit le retrouver en une saisie, savoir par quel indice, puis lire sur une seule fiche son activité, sa
réputation et son niveau de risque — jamais un secret.

## Les règles

**RG-ADM-USR-01 — Un seul champ cherche par email, prénom, nom, téléphone, identifiant de deal ou ticket YAM**, et
chaque résultat dit par quel indice il a été trouvé (email, nom, téléphone, deal, ticket).

**RG-ADM-USR-02 — Un numéro se trouve quelle que soit sa saisie** : « +33 6 12 34 56 01 », « 0033612345601 »,
« 06 12 34 56 01 » trouvent le même compte. Un caractère spécial dans la saisie est cherché tel quel, jamais
interprété.

**RG-ADM-USR-03 — Un identifiant de deal ou un ticket donne les deux parties**, Expéditeur et Voyageur, quels que soient
les autres filtres.

**RG-ADM-USR-04 — Chercher n'est pas journalisé ; ouvrir une fiche l'est**, et la consultation apparaît dans les actions
admin de la fiche.

**RG-ADM-USR-05 — La fiche ne montre jamais** mot de passe, secret de double authentification, code de livraison ni
identifiant Stripe complet (masqué `acct_…xxxx`).

**RG-ADM-USR-06 — Le niveau de risque se calcule à la lecture** à partir des faits (litiges perdus, annulations
tardives, signalements, ancienneté, deals terminés, avis) ; il ne sanctionne rien. Un litige perdu pèse 25 points
(plafond 60) ; le score est la somme des facteurs, bornée entre 0 et 100.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| USR-1 | Email, nom, téléphone `+33…`, ticket, identifiant de deal | le bon compte, « via … », les deux parties pour un dossier, rien au journal | oui (ANO-ADM-05 close) |
| USR-2 | Ouvrir la fiche d'un Voyageur | toutes les cartes, Stripe masqué, aucun secret à l'écran ni dans l'API, consultation listée et journalisée | oui |
| USR-3 | Un compte neuf ; puis un litige rejeté contre l'Expéditeur | « Compte neuf » et ses plafonds ; litiges perdus +1, facteur +25, score recalculé | oui (ANO-ADM-06 close) |

## Ce qui reste à trancher

- **Une ligne de journal par consultation, ou par consultation « distincte »** : un rechargement ou un second onglet
  écrit une ligne de plus. Dédoublonner (même admin, même membre, quelques minutes) rend le journal lisible ; ne pas le
  faire garde la trace brute. C'est une décision d'audit.
- La recherche ignore les accents (« Ines » ne trouve pas « Inès ») : à décider si le support doit pouvoir s'en passer.
- Libellés français des rôles et des statuts Voyageur dans la liste et la fiche.


---

# Back-office — sanctionner un membre, et que la sanction dise vrai jusqu'au bout (cahier 02-ADMIN § 5.4)

*(PR `chore/recette-admin-5-4`, 14/09/2026 — ADM-SNC-1 à 5, ANO-ADM-07 à 09.)*

## Le besoin

Un membre au comportement inapproprié doit pouvoir être freiné sans que le Support décide seul, sans que ses deals en
cours soient abandonnés, et sans que la sanction dure plus longtemps que ce qui lui a été annoncé. Tant qu'il est
suspendu, personne ne doit pouvoir engager de l'argent sur ses trajets.

## Les règles

**RG-ADM-SNC-01 — Le Support propose, le Médiateur décide** : une proposition (niveau + motif de 20 à 2000 caractères)
n'a aucun effet sur le membre ; elle apparaît en bandeau sur la fiche et dans la tuile « Sanctions proposées », y compris
quand elle propose d'aggraver une restriction existante.

**RG-ADM-SNC-02 — Restreint** : le membre ne publie plus de trajet et ne réserve plus d'envoi (`ACCOUNT_RESTRICTED`) ; il
se connecte, ses deals en cours continuent.

**RG-ADM-SNC-03 — Suspendu** : connexion refusée par tous les moyens (mot de passe, Google, session déjà ouverte,
renouvellement : `ACCOUNT_SUSPENDED`), sessions révoquées ; ses trajets disparaissent de la recherche, leur page publique
est introuvable, et ils ne sont plus réservables — sans que leur statut change.

**RG-ADM-SNC-04 — Une date de fin est tenue** : « jusqu'au 20 septembre » inclut le 20 ; passé ce jour, la sanction ne
s'applique plus, sans intervention. La fiche l'indique (« sanction échue ») et « Lever » la nettoie.

**RG-ADM-SNC-05 — Le membre est prévenu par email** à l'application (motif, date de fin, adresse de contestation) et à la
levée ; le support reçoit la liste des deals en cours d'un compte sanctionné.

**RG-ADM-SNC-06 — Chaque geste est journalisé** (proposition, restriction, suspension, levée, avec avant et après) ; un
refus (date passée, levée d'un compte actif, profil sans droit) n'écrit rien.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| SNC-1 | Le Support propose une restriction pour Pauline | bouton actif à 20 caractères, pas d'« Appliquer », bandeau, tuile +1, Pauline inchangée | oui |
| SNC-2 | Le Médiateur applique jusqu'à J+7 (après un essai de date passée) | refus en français, bandeau rouge, 403 sur les 4 créations, deals continuent, email, tuiles | oui |
| SNC-3 | Suspendre Thomas (5 deals) | session ouverte refusée, connexion refusée, trajets hors recherche, deux emails | oui |
| SNC-4 | Lever la suspension | badge Actif, connexion et trajets de retour, email rétabli, relever = refus | oui |
| SNC-5 | Le Support force l'application par la console | 403, rien ne change, rien au journal | oui |
| SNC-6 | Date de fin dépassée | le membre publie et réserve de nouveau, tuile −1, fiche « sanction échue » | oui (ANO-ADM-07 close) |
| SNC-7 | Lien direct vers le trajet d'un suspendu | page introuvable, réservation refusée | oui (ANO-ADM-08 close) |

## Ce qui reste à trancher

- **Le motif envoyé au membre** est le texte libre du Médiateur : des motifs types et une note interne séparée
  protégeraient les signalants et uniformiseraient le ton.
- **L'échéance d'une sanction ne prévient personne** : le membre ne reçoit pas « ton compte est rétabli » et le journal
  n'a pas de ligne, faute d'acteur « système » dans le journal admin (décision d'architecture).
- **Les trajets d'un Voyageur restreint** restent réservables : « ni publier ni réserver » vise ses propres gestes ;
  faut-il aussi suspendre les nouvelles demandes sur ses trajets ?
- Confirmation avant de suspendre un compte qui a des deals en cours ; lien cliquable vers chaque deal dans l'email ops ;
  la levée devrait-elle retirer une proposition d'escalade en attente ?


---

# Back-office — une adresse qui rebondit ne reçoit plus rien, jusqu'à ce qu'on sache pourquoi (cahier 02-ADMIN § 5.5)

*(PR `chore/recette-admin-5-5`, 14/09/2026 — ADM-EML-0 à 3.)*

## Le besoin

Écrire à une adresse qui n'existe plus, ou à quelqu'un qui a signalé nos emails comme indésirables, abîme la réputation
d'envoi de Yamba : tous les autres membres finissent en « spam ». Le fournisseur nous prévient ; la plateforme doit
cesser d'écrire à ce compte, **partout**, et le support doit pouvoir rouvrir l'envoi quand l'adresse est corrigée —
en disant pourquoi.

## Les règles

**RG-ADM-EML-01 — Seuls un rebond définitif ou une plainte suppriment une adresse**, appris par un message signé du
fournisseur ; un rebond temporaire ne supprime rien ; un message non signé est refusé.

**RG-ADM-EML-02 — Une adresse supprimée ne reçoit plus AUCUN email de la plateforme** : notifications de deal,
relances, alertes, emails d'administration (billet, masquage), emails internes aux administrateurs. Un compte effacé
non plus. *(Les codes de connexion demandés par le membre lui-même : à trancher.)*

**RG-ADM-EML-03 — La fiche membre le dit** : depuis quand, et pourquoi (rebond définitif, plainte, ou motif non
renseigné).

**RG-ADM-EML-04 — Lever une suppression exige un motif** (20 caractères minimum), journalisé avec la date et le motif
d'origine. Pour une plainte, l'écran rappelle de ne lever qu'à la demande du membre.

**RG-ADM-EML-05 — Lever est réservé** au Support, au Médiateur, au profil Données personnelles et au super
administrateur ; jamais sur son propre compte ; sur un compte administrateur, super administrateur seul.

**RG-ADM-EML-06 — Deux levées simultanées font une seule levée** : une ligne de journal, et le second administrateur
lit « déjà levée ».

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| EML-0 | Message du fournisseur : faux, rebond temporaire, rebond définitif, répété | refusé ; sans effet ; adresse supprimée ; sans effet (date d'origine gardée) | oui |
| EML-1 | Adresse supprimée : billet validé, signalement ; puis levée motivée ; puis signalement | aucun email ; bandeau disparu, une ligne de journal ; l'accusé arrive | oui (ANO-ADM-10 close) |
| EML-2 | Plainte ; Finance ; deux levées simultanées ; compte admin ; motif inconnu | avertissement ; refus ; une levée, une ligne ; super administrateur seul ; « motif non renseigné » | oui |
| EML-3 | Adresse d'un super administrateur supprimée, paramètre modifié | l'email arrive avant la suppression, plus après | oui (ANO-ADM-11 close) |

## Ce qui reste à trancher

- **Codes et notifications de sécurité** (code de connexion, réinitialisation, « mot de passe changé ») : aujourd'hui
  envoyés même à une adresse supprimée. Proposition : envoyer ce que le membre **demande** (la demande prouve une adresse
  vivante), couper les notifications non demandées.
- **Rebonds temporaires répétés** : aucun seuil ne les transforme en suppression.
- **Afficher les derniers emails en échec** sur la fiche, pour savoir quoi corriger avant de lever.


---

# Back-office — ce qui sort du back-office, et sous quelles conditions (cahier 02-ADMIN § 5.6)

*(PR `chore/recette-admin-5-6`, 14/09/2026 — ADM-EXP-1 à 4.)*

## Le besoin

L'équipe a besoin de tableaux : suivre les trajets, la file des billets, les dossiers à arbitrer, et, rarement, une
liste nominative de membres (demande d'une autorité, audit RGPD). Un fichier téléchargé échappe à tout contrôle : ce
qui en sort doit être le strict nécessaire, tracé, et sans piège pour qui l'ouvre.

## Les règles

**RG-ADM-CSV-01 — Deux familles d'exports.** Opérationnels (trajets, billets, dossiers) : Finance ou Médiateur (et super
administrateur), sans motif. Nominatif (membres) : Données personnelles ou super administrateur, avec un motif de
20 caractères au moins. Le Support n'exporte rien.

**RG-ADM-CSV-02 — Un export opérationnel ne contient que des identifiants, des états, des dates, des montants et des
villes** — jamais un champ saisi librement par un membre (A156), jamais une adresse email ni un numéro de téléphone.

**RG-ADM-CSV-03 — Le fichier est exactement la liste affichée** : les filtres de l'écran s'appliquent au fichier.

**RG-ADM-CSV-04 — Chaque export est journalisé** : domaine, nominatif ou non, filtres, nombre de lignes, troncature, et
le motif pour un export nominatif.

**RG-ADM-CSV-05 — 5 000 lignes au plus par fichier, et le dépassement est dit** : à l'écran et au journal.

**RG-ADM-CSV-06 — Un fichier ouvert dans un tableur n'exécute rien** : une cellule qui commence comme une formule est
neutralisée ; les accents s'affichent (BOM UTF-8).

**RG-ADM-CSV-07 — Un export aboutit ou dit pourquoi**, en français, même après une longue inactivité.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| EXP-1 | Export nominatif des Voyageurs, motif court puis valide | refus, puis fichier = liste filtrée, formule neutralisée, journalisé avec le motif | oui (ANO-ADM-13 close) |
| EXP-2 | Trois exports opérationnels | aucune adresse ni téléphone, même dans un nom de fichier déposé | oui (ANO-ADM-12 close) |
| EXP-3 | Profil Support | aucun bouton, refus serveur, rien au journal | oui |
| EXP-4 | Export refusé par le serveur | message en français, aucun fichier, aucun onglet | oui |

## Ce qui reste à trancher

- **Le motif d'un export nominatif voyage dans l'adresse** : il apparaît dans les journaux techniques du gateway et du
  service. Passer l'export en envoi de formulaire le garderait au seul journal d'audit.
- **L'export Finances n'a pas de plafond de lignes** (§ 5.16).
- **Noms de fichiers en UTC** : un export fait après minuit à Paris porte la date de la veille.


---

# Back-office — masquer un trajet sans l'annuler, et chercher sans casser la recherche (cahier 02-ADMIN § 5.7)

*(PR `chore/recette-admin-5-7`, 14/09/2026 — ADM-TRJ-1 à 5.)*

## Le besoin

Une annonce suspecte doit pouvoir disparaître de la vitrine immédiatement, sans pénaliser les Expéditeurs qui ont déjà un
deal en cours et sans que Yamba annule un trajet à la place de son Voyageur. Le Support signale, un Médiateur décide ; le
Voyageur est prévenu sans que le motif interne lui soit dévoilé. Et partout où un membre ou un administrateur tape un
texte, la recherche doit trouver ce texte — rien de plus, rien de moins, et jamais une erreur.

## Les règles

**RG-ADM-TRJ-01 — La liste des trajets s'ouvre filtrée par son adresse** : statut, masqués, billet à vérifier, masquage
proposé, Voyageur, terme et villes.

**RG-ADM-TRJ-02 — « Billet à vérifier » ne concerne qu'un trajet pas encore parti** ; le billet en attente d'un trajet
parti se lit « expiré (trajet parti) ».

**RG-ADM-TRJ-03 — Ouvrir la fiche d'un trajet est journalisé**, ouvrir sa fiche argent aussi.

**RG-ADM-TRJ-04 — Le Support propose, il ne masque pas** : une proposition ne change rien pour le public ni pour le
Voyageur ; elle apparaît à l'accueil (« Masquages proposés ») et dans la liste. Une nouvelle proposition remplace la
précédente, qui reste au journal.

**RG-ADM-TRJ-05 — Masquer retire le trajet de la recherche et de sa page publique et bloque les nouvelles réservations**
(`TRIP_NOT_BOOKABLE`), sans changer son statut ; les deals en cours continuent ; le Voyageur garde son trajet avec un
bandeau et reçoit un email générique avec un lien vers son trajet et l'adresse du support.

**RG-ADM-TRJ-06 — On ne masque pas un trajet déjà masqué, on ne rétablit pas un trajet visible, on ne propose pas de
masquer un trajet masqué** : refus explicites, rien n'est écrit. Deux administrateurs qui agissent en même temps
obtiennent un succès et un refus — un seul journal, un seul email.

**RG-ADM-TRJ-07 — Chaque geste porte son propre motif** (20 caractères au moins) : le rétablissement ne reprend jamais
le motif du masquage ni de la proposition.

**RG-ADM-TRJ-08 — Personne n'agit sur son propre trajet**, et l'écran dit pourquoi.

**RG-ADM-TRJ-09 — Un texte cherché est cherché à la lettre** (recherche du site, liste admin, file des billets, alertes
route) : « ( » ne provoque jamais d'erreur, « . » ne trouve pas tout.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| TRJ-1 | Liste ouverte par chaque filtre d'adresse ; « billet à vérifier » | filtre présélectionné ; un seul trajet, à venir | oui (ANO-ADM-16 close) |
| TRJ-1b | « ( », « . » dans la recherche du site, la liste admin, une alerte route | aucune erreur, recherche à la lettre | oui (ANO-ADM-15 close) |
| TRJ-2 | Fiche du Paris → Brazzaville | cartes, 5 réservations, lien argent, deux lignes de journal | oui |
| TRJ-3 | Le Support propose | trajet toujours public, proposition visible et comptée | oui |
| TRJ-4 | Le Médiateur masque puis rétablit | recherche, page publique, réservation, email avec lien, statut inchangé, deux motifs distincts | oui (ANO-ADM-17, 18 closes) |
| TRJ-4b | Deux masquages simultanés | un succès, un refus, une ligne, un email | oui |
| TRJ-5 | Un administrateur face à son propre trajet | aucune action, refus 403 | oui |

## Ce qui reste à trancher

- **Une demande en attente sur un trajet masqué** : le Voyageur peut-il encore l'accepter ? Le cahier dit « réservations
  en cours préservées » sans distinguer une demande d'un deal accepté.
- **Recherche insensible aux accents** (« Brazzavillé », « Orleans ») — déjà relevé au § 5.3.
- Le cahier est à mettre à jour : messages nommés au lieu de « Fait. », statuts en français, carte « Masquage » présente
  sur son propre trajet, libellé « expiré (trajet parti) ».


---

# Back-office — un badge « Billet vérifié » qui dit toujours vrai (cahier 02-ADMIN § 5.8)

*(PR `chore/recette-admin-5-8`, 14/09/2026 — ADM-BIL-1 à 8.)*

## Le besoin

Un Expéditeur choisit plus volontiers un Voyageur dont l'équipe a vérifié le billet. Ce badge ne bloque rien, mais il
promet quelque chose : quelqu'un a comparé un vrai billet aux dates, aux villes et au nom affichés. L'équipe doit pouvoir
le faire vite, sans pouvoir se tromper de billet ni vérifier le sien, et la promesse doit tomber d'elle-même quand elle
n'est plus vraie.

## Les règles

**RG-ADM-BIL-01 — La file ne propose que des billets à décider** : billets en attente de trajets encore à venir, non
annulés, non terminés, non supprimés, les plus anciens d'abord ; l'export dit la même chose. Un billet dont le trajet est
parti sort de la file et l'écran le signale une fois.

**RG-ADM-BIL-02 — Ouvrir un billet est une consultation de donnée personnelle** : une ligne de journal par ouverture.

**RG-ADM-BIL-03 — Valider ou rejeter avec un motif fermé** (document illisible, dates, nom, document non recevable) ;
le Voyageur est prévenu par email dans sa langue, le motif en clair ; un rejet n'est pas définitif, un nouveau dépôt
revient dans la file.

**RG-ADM-BIL-04 — On ne vérifie pas son propre billet** : l'écran ne le propose pas, le serveur le refuse.

**RG-ADM-BIL-05 — Le badge est la synthèse des billets du trajet** : un billet vérifié suffit ; rejeter un autre billet ne
l'efface pas ; supprimer le billet vérifié le retire.

**RG-ADM-BIL-06 — Changer un fait vérifié retire le badge** : si le Voyageur modifie la date de départ ou une ville, ses
billets vérifiés repassent en attente et reviennent dans la file ; les autres modifications (prix, lieux de remise) ne
touchent pas au badge (A158).

**RG-ADM-BIL-07 — Une décision par billet** : deux administrateurs sur le même billet, le premier décide, le second est
prévenu en clair et sa file se recharge.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| BIL-1 | File, filtres, trajet parti, trajet annulé | une carte ; filtres justes ; parti et annulé hors file et hors export | oui (ANO-ADM-20 close) |
| BIL-2 | Ouvrir le billet | nouvel onglet, une ligne de journal | oui |
| BIL-3 | Valider | badge public, email, rejeu refusé, une ligne | oui |
| BIL-4 | Rejeter (dates), puis redéposer | quatre motifs, email avec motif, retour dans la file | oui |
| BIL-5 | Son propre billet | ni bouton ni décision possible | oui (amélioration) |
| BIL-6 | Deux billets : un vérifié, un rejeté ; puis le vérifié supprimé | badge conservé, puis retiré | oui (ANO-ADM-19 close) |
| BIL-7 | Date ou ville changée après vérification | badge retiré, billet de retour dans la file | oui (ANO-ADM-21 close) |
| BIL-8 | Deux administrateurs sur le même billet | une décision, un refus lisible | oui |

## Ce qui reste à trancher

- **Les billets sont servis par des adresses publiques et permanentes** (ImageKit) : la trace au journal ne couvre que
  l'ouverture par l'écran. Des fichiers privés à adresse signée de courte durée fermeraient ce trou (change le dépôt côté
  membre).
- **Prévenir le Voyageur** qu'une modification de date ou de ville retire son badge (avant d'enregistrer, et par email).
- **Un billet rejeté pour « dates »** doit-il revenir en vérification quand le Voyageur corrige ses dates, sans redépôt ?


---

# Back-office — trancher un litige une fois, avec les bons montants, et pouvoir relire la décision (cahier 02-ADMIN § 5.9)

*(PR `chore/recette-admin-5-9`, 14/09/2026 — ADM-MED-1 à 9. Les règles de fond de la médiation sont RG-MED-*, plus haut ;
ce chapitre en éprouve l'écran et l'exécution.)*

## Le besoin

Un litige oppose deux membres et engage de l'argent. Le médiateur doit voir tout le dossier sans le code de livraison,
attendre la version du Voyageur (ou l'échéance), trancher une seule fois, et que chaque partie reçoive exactement ce qui
a été décidé — ni plus, ni deux fois. Les équipes qui viennent après (Finance, Support) doivent pouvoir relire la décision.

## Les règles

**RG-ADM-MED-01 — La file montre les litiges et retenues en attente, avec l'état de décidabilité de chacun** ; ses
compteurs sont ceux de la file entière, quels que soient les filtres, et restent visibles quand un filtre ne rend rien.

**RG-ADM-MED-02 — Le dossier ne montre jamais le code de livraison**, ni à l'écran ni dans les données chargées ; sa
consultation est journalisée ; la conversation des parties n'est accessible qu'aux profils qui la lisent.

**RG-ADM-MED-03 — Un litige ne se tranche qu'après la version du Voyageur ou l'échéance du délai de réponse** (paramètre
« Délai de réponse au litige ») ; avant, le serveur refuse en donnant la date à partir de laquelle la décision sera possible.

**RG-ADM-MED-04 — Une décision est unique, même si deux administrateurs valident au même instant** : une seule est
enregistrée, **un seul remboursement part** ; l'autre est refusée sans qu'aucun argent ne bouge.

**RG-ADM-MED-05 — Les montants sont ceux du serveur** : rejet (Voyageur payé en entier, Yamba garde commission et prime),
partiel (entre 1 centime et le total moins 1 centime ; Voyageur = net − remboursement, jamais négatif), total (tout rendu,
commission comprise) ; les trois flux totalisent toujours le montant payé.

**RG-ADM-MED-06 — L'argent part avant l'enregistrement** : le remboursement d'abord, puis la décision, puis le versement ;
un échec de versement ne bloque jamais une décision.

**RG-ADM-MED-07 — La partie condamnée porte un fait interne** : l'Expéditeur sur un rejet, le Voyageur dès qu'il y a
remboursement. Un deal clos par médiation ne se note pas.

**RG-ADM-MED-08 — Chaque partie reçoit un email juste** : l'issue, le montant qui la concerne, le motif intégral ; si le
Voyageur ne reçoit rien, l'email de l'Expéditeur le dit.

**RG-ADM-MED-09 — Un dossier tranché se relit** (décision, motif, montants), journalisé ; il ne figure plus dans la file.

**RG-ADM-MED-10 — L'alerte « litiges décidables sans décision » suit la même règle de décidabilité que l'écran**, paramètre
de délai compris.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| MED-1 | File, filtres, liens d'alerte | compteurs fixes, états de décidabilité, filtres présélectionnés | oui |
| MED-2 | Ouvrir YAM-2041 | tous les blocs, aucun code de livraison, lecture journalisée | oui |
| MED-3 | Support, avant l'échéance, bornes, motif court, Finance | refus à chaque étape, rien d'enregistré | oui |
| MED-4 | Rejet | Voyageur payé, Expéditeur condamné, deux emails, décision unique | oui |
| MED-5 | Partiel après la version du Voyageur | un remboursement du montant, Voyageur condamné, portefeuille juste | oui |
| MED-6 | Total | deal annulé, tout rendu, Voyageur condamné | oui |
| MED-7 | Deux décisions simultanées | une décision, **un** remboursement | oui (ANO-ADM-22 close) |
| MED-8 | Relire un dossier tranché | décision affichée, lecture journalisée | oui (A160) |
| MED-9 | Partiel supérieur au net | l'Expéditeur lit que le Voyageur ne reçoit rien | oui (ANO-ADM-23 close) |

## Ce qui reste à trancher

- **Remboursement manuel appliqué et annulations remboursées** : même risque de double remboursement en concurrence (non
  mesuré ici) — les passer sous le même verrou (§ 5.15).
- **Reprise après panne** entre le remboursement et l'enregistrement : une clé d'idempotence chez le fournisseur éviterait
  un second remboursement au nouvel essai.
- **Coordonnées du destinataire au dossier** (téléphone, adresse) pour un litige « non livré » : utiles au médiateur, mais
  données personnelles d'un tiers.
- **Montrer qui perd le litige** dans le récapitulatif avant validation.


---

# Back-office — arbitrer une retenue d'annulation tardive : l'argent bouge, le deal reste clos (cahier 02-ADMIN § 5.10)

*(PR `chore/recette-admin-5-10`, 14/09/2026 — ADM-RET-1 à 4.)*

## Le besoin

Quand un envoi est annulé après le départ sans prise en charge, une partie du prix (la retenue) est gardée le temps de
savoir qui a raison : le Voyageur qui s'est déplacé, ou l'Expéditeur qui n'a pas pu remettre son colis. Le Médiateur
décide, une fois, avec un motif ; chacun lit ce qui le concerne, et seulement cela.

## Les règles

**RG-ADM-RET-01 — Deux issues, aucun montant saisi** : compensation au Voyageur = la part nette de la retenue
(retenue × net / total), la commission restant à Yamba ; ou restitution de la retenue ENTIÈRE à l'Expéditeur. Le serveur
calcule ; l'écran affiche le montant, la part de Yamba et le total remboursé avant validation.

**RG-ADM-RET-02 — Le deal reste annulé** : seul l'argent et la disposition de la retenue changent ; la ligne quitte les
files « À arbitrer » et « Retenues à arbitrer ».

**RG-ADM-RET-03 — Une seule décision** : Médiateur ou super administrateur, motif d'au moins 50 caractères ; un second
arbitrage, deux validations simultanées ou un deal sans retenue sont refusés sans argent émis.

**RG-ADM-RET-04 — Chacun son montant** : l'Expéditeur ne lit jamais la somme versée au Voyageur, le Voyageur jamais la
somme remboursée ; les emails ne donnent aucune justification autre que le motif du Médiateur.

**RG-ADM-RET-05 — La décision est journalisée** (`RETENTION_ARBITRATED`, avant / après) et publiée dans la même
transaction que l'écriture.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| RET-1 | Compensation sur une retenue de 14,56 € (payé 29,12 €, net 26,00 €) | 13,00 € au Voyageur, 1,56 € à Yamba, deal annulé, files vidées, journal | oui |
| RET-2 | Restitution | 14,56 € remboursés (29,12 € au total), rien au Voyageur | oui |
| RET-3 | Support, motif court, issue inconnue, deal sans retenue, deux validations simultanées, second arbitrage | refus, un seul remboursement | oui |
| RET-4 | Emails et portefeuilles après compensation | chaque partie son montant, aucune justification inventée | oui (ANO-ADM-25, 26 closes) |

## Ce qui reste à trancher

- Le **portefeuille de l'Expéditeur** montre « partiellement remboursé » pendant l'arbitrage, sans dire qu'une décision
  est attendue sur la retenue.
- **Clé d'idempotence** chez le fournisseur pour la restitution (reprise après panne entre le remboursement et
  l'enregistrement).
- Afficher dans le dossier, près des deux issues, le motif d'annulation saisi par l'Expéditeur.


---

# Back-office — les files d'argent disent combien, depuis quand, et à qui (cahier 02-ADMIN § 5.11)

*(PR `chore/recette-admin-5-11`, 14/09/2026 — ADM-FIN-1 à 5.)*

## Le besoin

L'équipe Finance traite ce qui n'a pas suivi son cours : un Voyageur non payé, un transfert renvoyé par Stripe, une
retenue à arbitrer, un remboursement proposé. Elle doit voir combien il y en a, depuis quand, pourquoi, et aller au bon
écran — et un profil qui n'a pas à voir l'argent ne doit ni le voir ni être envoyé vers lui.

## Les règles

**RG-ADM-FIN-01 — Quatre files, un seul décompte** : la file et la tuile de l'accueil comptent exactement les mêmes
deals ; chaque onglet affiche la taille de sa file, et l'écran dit quand il n'en montre qu'une partie.

**RG-ADM-FIN-02 — Chaque ligne dit de quelle date elle part** : fin du deal, annulation ou proposition.

**RG-ADM-FIN-03 — Le motif d'un échec est daté** : si le compte du Voyageur est prêt depuis l'échec, l'écran le dit.

**RG-ADM-FIN-04 — Le message brut du fournisseur de paiement est réservé à l'admin** ; les deux parties ne lisent jamais
ni ce message ni le motif interne.

**RG-ADM-FIN-05 — Les finances sont réservées à Finance, Médiateur et super administrateur** ; un autre profil ne voit
ni l'entrée, ni les tuiles, et une alerte d'argent ne l'envoie pas vers un écran refusé.

**RG-ADM-FIN-06 — Une erreur de l'API reste lisible** : toute adresse inconnue répond une erreur structurée avec son
code, jamais une page technique.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| FIN-1 | Finance ouvre les quatre onglets | compteurs, lignes et montants exacts, bonnes actions, onglet dans l'adresse | oui |
| FIN-2 | Support ouvre les finances ou l'alerte de versement | rien à voir, refus en français, alerte sans lien | oui |
| FIN-3 | Le fournisseur renvoie un message technique | l'admin le lit, aucune des parties | oui |
| FIN-4 | Une proposition de remboursement est faite | tuile et file passent ensemble à 1 | oui |
| FIN-5 | Adresse inconnue, onglet inconnu | erreur structurée avec code | oui |

## Ce qui reste à trancher

- Mesurer l'ancienneté d'un versement en échec depuis le **premier échec** (nouveau champ) plutôt que depuis la fin du
  deal — même question que l'alerte du § 5.2.
- L'accueil du Support doit-il nommer les alertes d'argent qu'il ne peut pas traiter ?
- Marquer « caduque » une proposition de remboursement devenue impossible.


---

# Back-office — la fiche argent : où est chaque centime d'un deal (cahier 02-ADMIN § 5.12)

*(PR `chore/recette-admin-5-12`, 14/09/2026 — ADM-ARG-1 à 5.)*

## Le besoin

Quand un membre écrit « j'ai été débité et je n'ai rien reçu », ou quand la comptabilité rapproche un mois, Finance
doit lire en une page ce qui a été débité, rendu, versé, ce que la plateforme détient pour ce deal, et ce qui attend
encore un geste — sans additionner à la main, sans jamais voir ce qui ne la regarde pas (code de livraison, photos,
coordonnées du destinataire). Le Support, qui ne lit pas l'argent, doit pouvoir lire ce qui est arrivé au deal.

## Les règles

**RG-ADM-ARG-01 — Le prix figé est immuable** : la fiche montre le montant payé, le net Voyageur, la commission et la
prime tels qu'ils ont été figés à la réservation, et payé = net + commission + prime.

**RG-ADM-ARG-02 — Le bilan de l'argent** : débité chez l'Expéditeur, remboursé à l'Expéditeur (cumul), versé au Voyageur,
détenu par la plateforme (= débité − remboursé − versé), et la liste des attentes (empreinte en cours, deal en cours,
versement dû, gelé, en échec, renversement à décider, retenue à arbitrer, remboursement proposé). « Soldé » quand plus
rien n'attend.

**RG-ADM-ARG-03 — Argent sans destination** : sur un deal clos où plus rien n'attend, si la plateforme détient plus que
sa commission, la fiche l'affiche en rouge — l'argent d'un membre est bloqué sans raison. De même si elle a versé et
remboursé plus qu'elle n'a reçu sans geste commercial. Un renversement abandonné par décision n'est pas une anomalie.

**RG-ADM-ARG-04 — Ce qui ne sort jamais** : ni le code de livraison, ni les photos, ni les coordonnées du destinataire,
ni à l'écran ni dans les réponses du serveur ; les erreurs techniques affichées masquent adresses et numéros.

**RG-ADM-ARG-05 — Identifiants de paiement** : en clair sur la fiche argent (rapprochement comptable), le compte Stripe
du Voyageur masqué partout.

**RG-ADM-ARG-06 — La chronologie se lit sans l'argent** : le Support ouvre la chronologie du deal (événements et leur
relais, actions admin, notifications, emails) sans accéder aux montants ; chaque consultation est journalisée, celle de
l'argent à part.

**RG-ADM-ARG-07 — Une empreinte jamais débitée est dite libérée** dans la chronologie de l'argent (refus, expiration,
annulation avant acceptation).

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| ARG-1 | Finance ouvre le deal en échec de versement | cartes, prix figé, motif, tentatives, compte masqué, aucun code | oui |
| ARG-2 | Une annulation vient d'avoir lieu | chronologie avec événement publié, notification, email, sans donnée sensible | oui |
| ARG-3 | Les 23 deals du jeu d'essai | aucun écart comptable ; un deal débité jamais remboursé est signalé | oui (contre-épreuve) |
| ARG-4 | Deal en échec, deal versé, deal refusé | « En attente », « Soldé », « Empreinte libérée » | oui |
| ARG-5 | Le Support suit le lien du dossier de médiation | la chronologie s'affiche, l'argent reste fermé | oui (ANO-ADM-29 close) |

## Ce qui reste à trancher

- Une file « Argent sans destination » dans Finances (et une alerte) à partir du bilan : une file de plus, mais le seul
  moyen de voir ces deals sans ouvrir chaque fiche.
- Lister chaque remboursement d'un deal (aujourd'hui le cumul et la date du dernier seulement).


---

# Back-office — rapprocher l'argent avec le fournisseur sans rien toucher (cahier 02-ADMIN § 5.13)

*(PR `chore/recette-admin-5-13`, 14/09/2026 — ADM-RAP-1 à 3.)*

## Le besoin

Quand un membre dit « j'ai été remboursé deux fois » ou « je n'ai rien reçu », Finance doit savoir ce que le fournisseur
de paiement a réellement fait, et le comparer à ce que Yamba a enregistré — sans qu'un clic corrige quoi que ce soit à sa
place, et sans confondre « le fournisseur ne connaît pas ce paiement » avec « le fournisseur ne répond pas ».

## Les règles

**RG-ADM-RAP-01 — Le rapprochement est une lecture** : il ne modifie ni la base, ni l'état du paiement chez le
fournisseur. Toute correction est un geste humain journalisé, ailleurs.

**RG-ADM-RAP-02 — Chaque écart est nommé, chiffré et expliqué** : ce qui diverge, le montant en base et chez le
fournisseur, la conséquence pour le membre et ce qu'il ne faut PAS faire (ne pas rembourser à nouveau, ne pas re-verser).

**RG-ADM-RAP-03 — « Introuvable » et « injoignable » sont deux réponses différentes** : un paiement inconnu du
fournisseur est une divergence ; un fournisseur qui ne répond pas n'est pas une divergence — rien n'est comparé, l'écran
invite à réessayer.

**RG-ADM-RAP-04 — Chaque rapprochement est journalisé**, réussi ou non, avec le fournisseur et les écarts (codes
seulement, jamais de données de carte).

**RG-ADM-RAP-05 — Finance et Médiateur rapprochent ; le Support ne voit ni la carte ni l'argent** (403 serveur).

**RG-ADM-RAP-06 — Un deal sans paiement n'a rien à rapprocher** (400, aucun bouton, rien au journal).

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| RAP-1 | Rapprocher un deal du jeu d'essai, deux fois | « Paiement introuvable » les deux fois, base et fiche inchangées, deux lignes de journal | oui (ANO-ADM-31 close) |
| RAP-1b | Deal sans paiement | « Aucun paiement à rapprocher. », 400 à l'appel direct | oui |
| RAP-2 | Base décalée après un vrai versement et un vrai remboursement | chaque écart nommé avec ses deux montants et le geste | oui (4 écarts en local ; Stripe réel ⏭) |
| RAP-3 | Support, Médiateur, identifiants faux | 403 / rapprochement / 404 et 400 | oui |
| RAP-4 | Fournisseur injoignable | « ne répond pas, rien comparé », tentative journalisée | oui (tests unitaires, ANO-ADM-32 close) |

## Ce qui reste à trancher

- Un rapprochement **automatique** quotidien des deals de la veille, qui alimente une file « Divergences » et une alerte :
  aujourd'hui, un écart n'existe que si quelqu'un clique.
- Sur « paiement introuvable », vérifier quand même le transfert enregistré (un versement sans paiement connu est l'écart
  le plus grave).


---

# Back-office — relancer un versement, clore un renversement : jamais deux fois l'argent du Voyageur (cahier 02-ADMIN § 5.14)

*(PR `chore/recette-admin-5-14`, 14/09/2026 — ADM-VER-1 à 4.)*

## Le besoin

Quand le versement d'un Voyageur échoue (compte non prêt, refus bancaire), Finance ou le Médiateur doit pouvoir le
relancer sans attendre le rejeu automatique ; quand la banque renvoie l'argent (renversement), quelqu'un doit décider de
le re-verser ou d'assumer la perte. Dans les deux cas, la seule chose inacceptable est de **payer deux fois**.

## Les règles

**RG-ADM-VER-01 — Relancer, c'est rejouer le même versement** : même montant figé, même clé chez le fournisseur ; plusieurs
relances, simultanées ou non, produisent un seul transfert et un seul avis de versement. Chaque relance exécutée est
journalisée avec son issue.

**RG-ADM-VER-02 — On ne relance qu'un versement dû** : deal terminé ou annulé tardivement, versement en échec ou en
attente ; sinon refus nommé. Une partie au deal ne relance pas.

**RG-ADM-VER-03 — Un échec n'efface jamais un envoi** : si deux tentatives se croisent et que l'une réussit, le versement
reste « envoyé », quelle que soit l'erreur reçue par l'autre.

**RG-ADM-VER-04 — Avant de réémettre, on demande au fournisseur** si un transfert vivant existe déjà pour ce deal ; s'il
existe, il est repris tel quel. Si le fournisseur ne peut pas répondre, rien ne part : le versement attend le rejeu
suivant (A164).

**RG-ADM-VER-05 — Un renversement se clôt une fois, avec un motif d'au moins 20 caractères** : « Re-verser » émet un
**nouveau** transfert ; « Abandonner » n'envoie rien et trace le manque à gagner. La seconde décision est refusée.
L'identifiant du transfert renversé reste au journal.

**RG-ADM-VER-06 — L'écran dit la vérité du moment** : un geste refusé parce qu'un autre administrateur vient d'agir le dit en
français et recharge la fiche ; un double clic n'envoie qu'une demande.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| VER-1 | Relancer le versement en échec | envoyé, tentatives +1, transfert enregistré, une ligne de journal ; deal accepté ou versement déjà envoyé : refus nommé | oui |
| VER-1 bis | Double clic sur « Relancer » | une seule demande, un seul versement | oui |
| VER-1 ter | Quatre relances simultanées | un seul transfert, un seul avis, compteur +1 | oui |
| VER-2 | Re-verser un renversement | nouveau transfert, clôture tracée, sortie de la file, second clic refusé | oui |
| VER-2 bis | Deux re-versements simultanés | un seul nouveau transfert | oui |
| VER-3 | Abandonner un renversement | rien n'est envoyé, clôture tracée, sortie de la file | oui |
| VER-4 | Décider sur un écran périmé | refus en français, fiche rechargée | oui |
| VER-5 | Tentatives croisées dont une échoue au fournisseur ; clé oubliée par le fournisseur | versement toujours « envoyé » ; transfert existant repris | oui (tests unitaires — non jouable avec le fournisseur de test) |

## Ce qui reste à trancher

- **Prévenir le Voyageur d'un renversement abandonné** : aujourd'hui, « Abandonner » ne lui envoie rien ; il ne sait pas que
  l'argent ne viendra pas.
- **Journal par clic ou par versement** : quatre relances simultanées écrivent quatre lignes `PAYOUT_RETRIED` « envoyé »
  pour un seul transfert (conforme au cahier, bruyant à la relecture).
- **Idempotence côté serveur** : conserver nos propres clés et leur issue (au lieu de s'en remettre aux 24 h du
  fournisseur), à étudier si d'autres gestes d'argent en ont besoin (remboursement manuel, § 5.15).

# Back-office — le remboursement manuel en deux gestes : un geste commercial, une seule fois, dit comme tel (cahier 02-ADMIN § 5.15)

*(PR `chore/recette-admin-5-15`, 14/09/2026 — ADM-REM-1 à 6.)*

## Le besoin

Hors litige, Yamba doit pouvoir rendre une partie de l'argent d'un envoi terminé (retard, geste commercial). Le geste
coûte à la plateforme, pas au Voyageur : il est donc **proposé** par Finance ou le Support et **appliqué** par un super
administrateur. Trois exigences : l'argent ne part qu'une fois, l'Expéditeur comprend ce qu'il reçoit, et personne
n'applique une proposition que les faits ont rendue fausse.

## Les règles

**RG-ADM-REM-01 — Deux gestes, deux profils** : Finance et le Support proposent (montant, motif d'au moins 50 caractères) ;
seul le super administrateur applique, y compris par appel direct (403 sinon, rien ne bouge). Une partie au deal ne décide
pas. Chaque geste est journalisé ; une nouvelle proposition remplace la précédente, qui reste au journal.

**RG-ADM-REM-02 — Plafond** : on ne rembourse jamais plus que payé − déjà remboursé, sur un deal fermé et débité. Le
plafond est affiché et appliqué par le serveur.

**RG-ADM-REM-03 — Une seule fois** : deux applications simultanées sur le même deal n'émettent qu'un remboursement ; la
seconde est refusée (« un autre geste d'argent est en cours ») sans rien émettre. Un remboursement manuel et une décision
de médiation sur le même deal ne s'exécutent jamais en même temps. Un même geste rejoué après une panne rend le même
remboursement chez le fournisseur (A165) — vrai aussi pour l'annulation, le refus au pickup, la médiation et la
restitution de retenue.

**RG-ADM-REM-04 — Le Voyageur n'est pas touché** : son versement reste identique ; aucun montant du Voyageur n'apparaît
dans ce que reçoit l'Expéditeur.

**RG-ADM-REM-05 — L'Expéditeur lit un geste, pas une annulation** : l'email « Remboursement émis » dit « C'est un geste de
l'équipe Yamba sur ton envoi… ton envoi reste réglé », jamais « annulation » ni « retenue » ; son portefeuille affiche
« Remboursé {montant} le {date} · {part gardée} ont réglé ton envoi ». Le motif interne ne lui est pas envoyé. Même
lecture pour tout remboursement partiel après la fin d'un deal (médiation).

**RG-ADM-REM-06 — Une proposition peut devenir caduque** : si un autre remboursement a réduit le reste, ou si le deal ne
peut plus rien recevoir, la proposition est marquée caduque (fiche et file) avec la raison ; l'appliquer telle quelle est
refusé.

**RG-ADM-REM-07 — L'écran dit la vérité du moment** : montants saisis à la française, refus en français selon leur cause,
fiche rechargée quand l'état a changé, en disant si de l'argent a pu partir.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| REM-1 | Finance propose 5 € | plafond affiché, dépassement refusé, motif court refusé, bandeau, file et tuile à 1, pas de bouton d'application, journal | oui |
| REM-2 | Le super administrateur applique | 5 € remboursés une fois, versement intact, portefeuille « ont réglé ton envoi », email sans retenue, chronologie, journal | oui (rouge avant correction) |
| REM-3 | Finance applique par appel direct | 403, rien ne bouge, aucun journal | oui |
| REM-4 | Trois applications simultanées | un remboursement chez le fournisseur, les autres refusés sans rien émettre | oui (3 remboursements avant correction) |
| REM-5 | Proposition dépassée par un autre remboursement | « caduque », reste affiché, application refusée, badge de file | oui |
| REM-6 | Saisie « 1 234,50 », « douze », « 12,50 » ; écran périmé | lecture française ; refus en français, fiche rechargée, rien d'émis | oui |

## Ce qui reste à trancher

- **Dire à l'Expéditeur pourquoi** il est remboursé : motif libre (risque de fuite d'une note interne) ou liste de motifs
  publics.
- **Proposition caduque** : l'effacer automatiquement ou la laisser visible jusqu'à une nouvelle proposition (choix
  actuel).
- **Nature du remboursement dans l'événement** : aujourd'hui déduite de l'acteur `ADMIN` ; un champ explicite si d'autres
  gestes admin remboursent un jour.

# Back-office — le rapport mensuel et l'export finances : chaque fait à sa date, un mois clos ne bouge plus (cahier 02-ADMIN § 5.16)

*(PR `chore/recette-admin-5-16`, 14/09/2026 — ADM-RPT-1 à 5.)*

## Le besoin

Finance et la direction lisent chaque mois ce qui est entré, sorti et gagné, et le comptable rapproche avec le relevé du
fournisseur de paiement. Un rapport qui change quand on le relit le mois suivant ne se rapproche pas ; un « remboursé » qui
compte de l'argent jamais débité ment sur la trésorerie.

## Les règles

**RG-ADM-RPT-01 — Chaque fait à sa date** : encaissement à la capture, remboursement à la date de CHAQUE remboursement,
versement à son envoi, revenu à la fin du deal, retenue à l'annulation ; mois en UTC, par devise.

**RG-ADM-RPT-02 — Un mois clos ne change pas** : un nouveau geste sur un deal (remboursement manuel, décision de litige)
compte dans le mois où il a lieu et ne déplace aucun fait déjà compté. Un export relu plus tard rend les mêmes lignes et les
mêmes montants pour la période.

**RG-ADM-RPT-03 — Ce qui n'a pas été débité n'est pas remboursé** : l'annulation d'une demande jamais acceptée libère
l'empreinte ; elle compte comme annulation, jamais comme remboursement, et la fiche argent n'y voit aucune anomalie.

**RG-ADM-RPT-04 — Revenu reconnu = commission + prime des deals terminés du mois**, rien d'autre ; dû aux Voyageurs, gelé,
renversé, retenues à arbitrer et remboursements proposés sont des passifs affichés à part, jamais un revenu.

**RG-ADM-RPT-05 — Export par deal, journalisé** : Finance et super administrateur seulement ; au plus 366 jours ; une ligne
par deal ayant un fait d'argent dans la période, avec ce qui a été remboursé dans la période ; fichier nommé du premier au
dernier jour inclus ; nombre de lignes affiché ; chaque export au journal (période, lignes, fichier). Une période invalide
est refusée à l'écran avant tout appel, en français.

**RG-ADM-RPT-06 — Chaque deal garde la liste de ses remboursements** (nature, montant, date, identifiant du fournisseur),
visible sur la fiche argent (A166).

**RG-ADM-RPT-07 — La liste et le cumul se contrôlent** : la liste des remboursements n'enregistre jamais plus que le total
remboursé du deal, ni aucun remboursement sur un deal jamais débité ; sinon la fiche argent affiche « Remboursements
incohérents » et aucun geste d'argent ne doit être fait avant rapprochement.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| RPT-1 | Ouvrir le rapport | cinq passifs = serveur, colonnes, période choisie, pied en UTC, aucun journal | oui |
| RPT-2 | Exporter | période trop longue ou inversée refusée à l'écran et au serveur ; fichier nommé, colonnes, nombre de lignes, journal ; Médiateur sans export (403) | oui |
| RPT-3 | Revenu du mois ; litige remboursé en totalité | revenu = calcul indépendant ; la décision ne crée ni ne retire de revenu, compte en remboursé | oui |
| RPT-4 | Remboursement le mois dernier, puis un geste aujourd'hui | le mois dernier inchangé ; l'export du mois dernier le garde | oui (mois dernier vidé avant correction) |
| RPT-5 | Annuler une demande en attente | rapport inchangé, fiche argent sans remboursement ni anomalie | oui (28 € « remboursés » avant correction) |

## Ce qui reste à trancher

- **Mois UTC ou mois de Paris** pour la clôture comptable.
- **Geste commercial** : charge ou diminution du revenu reconnu ; **part gardée par Yamba sur une annulation tardive** :
  reconnue nulle part aujourd'hui.
- **Historique des versements** : re-verser écrase la date et le montant du transfert renversé (même défaut que les
  remboursements avant A166).

# Back-office — le pilotage : une lecture fidèle du rapport, et des corridors qui disent la vérité de la fenêtre (cahier 02-ADMIN § 5.17)

*(PR `chore/recette-admin-5-17`, 15/09/2026 — ADM-PIL-1 à 6.)*

## Le besoin

La direction et les opérations suivent l'activité et l'argent semaine par semaine, et cherchent où recruter des Voyageurs.
Le pilotage n'est pas une comptabilité : c'est une lecture rapide. Elle ne doit jamais contredire le rapport mensuel, ni
montrer une demande qui date d'il y a six mois comme si elle était d'hier.

## Les règles

**RG-ADM-PIL-01 — Mêmes chiffres que le rapport** : pour chaque mois et chaque mesure d'argent (encaissé, remboursé, versé,
revenu reconnu, retenues nées), le pilotage donne le montant du rapport mensuel, au centime ; la règle est écrite une seule
fois et partagée (A167).

**RG-ADM-PIL-02 — Un point se justifie par ses éléments** : le drilldown d'un point liste les faits de la période et leur
somme vaut le point ; pour « Remboursé », une ligne par remboursement (un deal remboursé deux fois apparaît deux fois).

**RG-ADM-PIL-03 — Semaines du lundi, en UTC ; périodes écrites en jours** (« du 7 sept. 2026 au 13 sept. 2026 (UTC) »).

**RG-ADM-PIL-04 — Lecture sensible journalisée** : seul le drilldown des inscriptions (une liste de personnes) écrit une
ligne de journal ; les courbes et les autres drilldowns n'en écrivent pas. Liste bornée à 200.

**RG-ADM-PIL-05 — Corridors de la fenêtre** : un corridor n'est listé que s'il a eu, dans la fenêtre choisie, un trajet
publié, une demande, une vue ou une recherche ; « demande sans offre » = des recherches sans résultat et aucun trajet. Une
vue compte une fois par visiteur et par jour, sans rien garder de son adresse.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| PIL-1 | Courbes d'activité | huit courbes, totaux = serveur, bascules semaine / mois, lundi UTC, cache signalé, aucun journal, Support refusé | oui |
| PIL-2 | Courbes de finances | cinq courbes = rapport mensuel, mois par mois | oui |
| PIL-3 | Drilldown | liste de la période avec liens, pied en jours UTC ; journal seulement pour les inscriptions | oui |
| PIL-4 | Corridors | demande sans offre en ambre après trois recherches ; deux vues le même jour = +1 | oui (coupure Redis non jouable sur le poste) |
| PIL-5 | Deux remboursements à deux mois d'écart, une annulation avant capture | pilotage = rapport chaque mois ; Σ drilldown = point | oui (août 0 € au pilotage avant correction) |
| PIL-6 | Corridor cherché hors fenêtre | absent de la fenêtre de 7 jours | oui |

## Ce qui reste à trancher

- **Historique des versements** (même question qu'au § 5.16).
- **Période en cours** signalée comme incomplète dans les courbes.

# Back-office — lire une conversation : une lecture tracée une fois, jamais une coordonnée (cahier 02-ADMIN § 5.18)

*(PR `chore/recette-admin-5-18`, 15/09/2026 — ADM-CNV-1 à 5.)*

## Le besoin

Pour instruire un signalement ou un litige, le Médiateur et le Support doivent lire l'échange entre l'Expéditeur et le
Voyageur. C'est une intrusion dans une conversation privée : elle doit être limitée aux profils qui en ont besoin, tracée
honnêtement, et ne jamais exposer les coordonnées des membres.

## Les règles

**RG-ADM-CNV-01 — Qui lit** : Médiateur et Support seulement ; la Finance ne voit ni le lien ni l'écran (refus en
français), et un refus n'écrit rien au journal.

**RG-ADM-CNV-02 — Lecture seule, en entier** : aucun champ, aucun bouton ; un admin n'écrit jamais dans le fil d'un membre.

**RG-ADM-CNV-03 — Aucune coordonnée** : ni le numéro d'un compte, ni un numéro ou une adresse email tapés dans un message
ou dans les précisions d'un signalement ; ils apparaissent « [numéro masqué] » / « [adresse masquée] », et le message garde
son badge « coordonnées détectées ». Les révélations du numéro disent qui l'a vu et quand, jamais le numéro.

**RG-ADM-CNV-04 — Une ouverture, une ligne** : chaque ouverture d'un écran qui montre des données sensibles (conversation,
membre, dossier de médiation, fiche argent, trajet) écrit une ligne au journal ; deux appels du même admin sur la même
fiche à moins de 10 secondes n'en écrivent qu'une ; si le système de coalescence est indisponible, la ligne est écrite
quand même (A168).

**RG-ADM-CNV-05 — Des liens qui mènent quelque part** : depuis une conversation, la fiche du deal est toujours accessible ;
le dossier de médiation seulement s'il existe.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| CNV-1 | Lire le fil signalé | en-tête, blocs, signalement marqué, aucun numéro, aucune écriture possible, lien vers la fiche, une ligne de journal ; deal sans fil : message clair | oui (lien mort et journal doublé avant correction) |
| CNV-2 | La Finance | pas de lien, écran et API refusés en français, aucune ligne | oui |
| CNV-3 | Numéro révélé par un membre | « Expéditeur a vu le numéro le … », message système, numéro absent | oui |
| CNV-4 | Numéro et adresse tapés dans un message | masqués, badge conservé | oui (en clair avant correction) |
| CNV-5 | Trois ouvertures de cinq écrans sensibles | trois lignes chacun | oui (six avant correction) |

## Ce qui reste à trancher

- **Démasquer à la demande** un message signalé (preuve d'une sortie de plateforme), comme geste journalisé distinct.

# Back-office — signalements : rien d'automatique, rien de perdu, une décision une fois (cahier 02-ADMIN § 5.19)

*(PR `chore/recette-admin-5-19`, 15/09/2026 — ADM-SIG-1 à 9.)*

## Le besoin

Un membre signale un trajet, un profil ou un message. Le Support et le Médiateur doivent voir chaque signalement, dans
l'ordre, avec ce qui aide à juger (motif, précisions, nombre de signalements sur la même cible, niveau de risque),
décider une fois (« Traité » ou « Sans suite »), et laisser une trace. Le signalement ne doit jamais devenir une arme :
il ne sanctionne rien seul et n'expose pas son auteur.

## Les règles

**RG-ADM-SIG-01 — Deux files, deux services** : trajets et membres d'un côté, messages de l'autre ; un signalement de
message n'est pas traitable par la route des trajets et membres (404).

**RG-ADM-SIG-02 — Un signalement ouvert par auteur et par cible** : un second est refusé (409).

**RG-ADM-SIG-03 — Priorité, jamais sanction** : trois signalements ouverts sur la même cible (ou une cible « À risque »)
rendent la carte prioritaire ; le compte reste actif, ses trajets visibles, aucun email ne part. Sanctionner ou masquer
est un geste humain, depuis la fiche de la cible.

**RG-ADM-SIG-04 — Rien de perdu** : un signalement ouvert reste dans sa file tant qu'une personne ne l'a pas clos, même si
sa cible a disparu (« Trajet introuvable », « Membre introuvable ») ; il se clôt alors comme les autres.

**RG-ADM-SIG-05 — Une décision, une fois** : un double clic n'envoie qu'une décision ; si deux administrateurs décident en
même temps, un seul gagne, les autres lisent « Ce signalement vient d'être traité par un autre administrateur : la file
est rechargée. » — jamais une erreur technique ; une seule ligne de journal (`REPORT_REVIEWED` ou
`MESSAGE_REPORT_REVIEWED`, avec la note facultative).

**RG-ADM-SIG-06 — Ce que le niveau de risque affiche** : seulement « À surveiller » et « À risque » ; « Standard » et
« Compte neuf » ne sont pas des signaux.

**RG-ADM-SIG-07 — Qui décide** : Médiateur, Support, super administrateur ; les autres profils n'ont ni menu ni accès,
et lisent un refus en français.

**RG-ADM-SIG-08 — L'auteur protégé** : la cible n'apprend ni qui l'a signalée ni la suite ; l'auteur reçoit un accusé à la
création, rien à la décision.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| SIG-1 | Trois membres signalent le même profil, un en double | 409 au doublon ; carte complète, « Prioritaire · 3 ouverts », lien vers la fiche ; auteur jamais révélé | oui |
| SIG-2 | « Traité » avec note, « Sans suite » sans note | messages, onglets, 409 au rappel, deux lignes de journal, aucun email | oui |
| SIG-3 | Signalement de message | citation, liens, décision, 409, 404 sur l'autre route | oui |
| SIG-4 | Trois signalements ouverts | aucune sanction, aucun masquage, aucun email | oui |
| SIG-5 | Finance, Exploitation, Données personnelles | pas de menu, 403, refus en français | oui (message anglais avant correction) |
| SIG-6 | Trajet signalé puis purgé | reste dans la file, « Trajet introuvable », se clôt | oui (disparu avant correction) |
| SIG-7 | Double clic ; deux admins | une requête ; refus clair et file rechargée | oui (deux requêtes avant correction) |
| SIG-8 | Trois décisions simultanées, chaque file | 200, 409, 409 ; une ligne | oui (500 avant correction) |
| SIG-9 | Cible créée le jour même | pas de badge « Compte neuf » | oui (affiché avant correction) |

## Ce qui reste à trancher

- **Un seul libellé** pour le motif `SCAM` : « Arnaque suspectée » (front membre) ou « Tentative d'arnaque » (back-office).
- **La décision visible dans les onglets « traité » / « sans suite »** : qui, quand, avec quelle note (aujourd'hui au
  journal seulement).


# Back-office — paramètres de la plateforme : une source, un effet mesuré, une trace par clé (cahier 02-ADMIN § 5.20)

*(PR `chore/recette-admin-5-20`, 15/09/2026 — ADM-PAR-1 à 12 ; lots rattachés : décisions du 15/09 sur les signalements
et les pages refusées.)*

## Le besoin

Une poignée de chiffres gouverne la plateforme : la commission, les planchers, les fenêtres d'annulation et de notation,
le délai laissé au Voyageur dans un litige, les seuils d'alerte. Ils doivent pouvoir changer sans déploiement, par la
bonne personne, avec une raison, sous les yeux de tous les super administrateurs — et sans jamais changer ce qui a déjà
été promis à un membre.

## Les règles

**RG-ADM-PAR-01 — Une source** : la page, ses panneaux d'explication et la documentation lisent le même catalogue ; une
clé que le code ne lit pas n'a pas de curseur (classe C) ; les invariants de sécurité se lisent sans se régler (classe B).

**RG-ADM-PAR-02 — Qui règle quoi** : clés métier = super administrateur seul ; clés d'exploitation = Exploitation ou super
administrateur ; lecture pour les autres profils sauf Données personnelles. La portée est jugée clé par clé, AVANT toute
écriture : une requête qui mêle une clé refusée n'écrit rien et nomme la ou les clés refusées.

**RG-ADM-PAR-03 — Bornes et cohérence** : hors bornes, S ≤ M ≤ L non respecté, intervalle de relance sous le délai, clé
inconnue, motif de moins de 20 caractères, aucun changement effectif → refus, quel que soit le profil, aucune ligne.

**RG-ADM-PAR-04 — Une trace par clé** : chaque clé modifiée ou remise par défaut écrit sa ligne (`SETTING_CHANGED` /
`SETTINGS_RESET`, avant, après, motif, version), dans la même transaction ; un email « Paramètres de la plateforme
modifiés » (ou « réinitialisés ») part à chaque super administrateur joignable, dans SA langue, valeurs et unités
comprises (« 48 h → 50 h », jamais « 48 hours »).

**RG-ADM-PAR-05 — Effet en moins de 30 secondes** : la nouvelle valeur est servie par tous les services dans les 30 s, y
compris au navigateur d'un visiteur (cache HTTP compris).

**RG-ADM-PAR-06 — Jamais rétroactif** : une réservation garde son prix figé ; **un litige ouvert garde l'échéance annoncée
au Voyageur à son ouverture**, même si le délai de réponse change ensuite.

**RG-ADM-PAR-07 — Un seul gagnant** : deux administrateurs qui enregistrent à partir de la même version → un seul
enregistrement ; l'autre lit « Les paramètres ont changé entre-temps : la page est rechargée, refais ta modification. »,
jamais une erreur technique, que le document existe déjà ou non. Un double clic n'enregistre qu'une fois. Une
réinitialisation depuis une page périmée se refuse de la même façon et recharge la page.

**RG-ADM-PAR-08 — Refus lisibles** : un refus s'affiche en français et nomme ce qui ne va pas (« Valeur refusée —
Commission Yamba : entre 5 % et 20 %. »).

**RG-ADM-PAR-09 — Repli sûr** : document absent ou illisible → chaque service applique les valeurs par défaut, sans
erreur ; la page affiche « Version 0 · toutes les valeurs sont celles par défaut » ; le script de remise à zéro n'écrit
rien au journal (geste de préparation, jamais de production).

**RG-ADM-PAGE-01 — Une page refusée dit un seul refus** (décision du 15/09) : un profil qui ouvre une page dont il n'a
pas la permission lit le titre de la page et UN bloc de refus en français — sans consigne, section, onglet ni
« Chargement… ». Le refus vient du serveur.

**RG-ADM-SIG-09 — La décision visible** (décision du 15/09) : sous « traité » et « sans suite », dans les deux files,
chaque carte dit qui a décidé (prénom), quand, et la note (« Traité par Nadia le … · note : « … » », « Classé sans suite
par Nadia le … · sans note ») ; une décision plus ancienne que le journal se dit « décision antérieure au journal ».

**RG-ADM-SIG-10 — Un seul libellé** (décision du 15/09) : le motif `SCAM` se dit « Arnaque suspectée » partout — front
membre (profil, annonce, message), back-office, documentation.

## Tests d'acceptation

| # | Situation | Attendu | Vérifié |
|---|---|---|---|
| PAR-1 | Page à zéro | Version 0, douze groupes, colonnes, panneau d'explication, classe B sans champ, documentation et classe C ; aucune ligne | oui |
| PAR-2 | Commission 12 → 15 % | aperçu « 3,00 € », panneau, motif ≥ 20, message, effet < 30 s (API et navigateur), email, historique, prix figé, accueil, une ligne | oui |
| PAR-3 | Trois seuils en une fois (Exploitation) | trois lignes, même motif, même version ; email en français | oui (email « hours / days » avant correction) |
| PAR-4 | Onze refus + super administrateur sur une clé d'exploitation | statuts du cahier, aucune ligne ; clé acceptée écrite | oui |
| PAR-5 | Deux administrateurs | 409 en français, saisies perdues, page rechargée, lignes de B seules | oui |
| PAR-6 | « remettre », « Tout réinitialiser », rejeu, Exploitation | liste exacte, message, email, 400, clés métier intactes ; une ligne par clé | oui |
| PAR-7 | Document supprimé | défauts servis, écrans intacts, Version 0, aucune ligne | oui |
| PAR-8 | Trois écritures simultanées, document absent puis présent | 200, 409, 409 deux fois ; deux lignes | oui (500 avant correction) |
| PAR-9 | Délai ramené à 12 h sur un litige ouvert | échéance inchangée (dossier et vue Voyageur), décision refusée 409 | oui (échéance raccourcie avant correction) |
| PAR-10 | Écran : hors bornes, double clic, réinitialisation périmée | refus français nommant la clé ; un PATCH ; 409 français + rechargement | oui (« 400 : Some values… » avant correction) |
| PAR-11 | Document illisible | défauts servis, page lisible, réparation par la page | oui |
| ACC-3 (rejouée) | Dernière modification sur l'accueil après une remise à zéro | UNE écriture nommée par ses libellés | oui (écritures sans rapport additionnées avant correction) |
| PAR-12 | Données personnelles sur /settings et /settings/docs | un seul refus, aucune section | oui (sections sous refus avant) |
| SIG-5 | Profils sans signalements | un seul refus, ni consigne ni sections ni onglets | oui |
| SIG-10 | Décisions dans les deux files | qui, quand, note (ou « sans note ») | oui |
| SIG-11 | Quatorze pages refusées | un seul refus par page | oui |

## Ce qui reste à trancher

- **Conditions d'annulation figées à l'acceptation ?** La fenêtre de remboursement intégral et le pourcentage de retenue
  (clés « figurant dans les CGU ») s'appliquent AU MOMENT DE L'ANNULATION, pas à celui de la réservation : les changer
  change la retenue d'une réservation déjà acceptée. Figer la politique dans le snapshot du deal (comme le prix) ou
  assumer que les CGU en vigueur au jour de l'annulation s'appliquent — décision produit et juridique.
- **La version repart à 0** après le script de remise à zéro : l'historique peut alors montrer deux « version 1 ».
  Garder un compteur monotone (ne pas supprimer le document, remettre ses valeurs) ?
- **« Tout réinitialiser » par l'API pour l'Exploitation** : sans liste de clés, le serveur refuse (403) dès qu'une clé
  métier diffère ; l'écran, lui, ne propose que les clés du profil. Aligner l'API (ne remettre que les clés permises) ?
- **La règle « plafond ≥ prime » est inatteignable** avec les bornes du catalogue (prime ≤ 50 €, plafond ≥ 100 €) : la
  garder comme filet ou la retirer de la documentation.


# Cahier 02-ADMIN, § 5.21 : données personnelles et effacement RGPD

**Le besoin.** Un membre peut demander l'effacement de son compte (par l'application ou par email au support). Yamba doit
prouver qu'il a répondu dans le mois, effacer vraiment l'identité, et garder ce que la loi et les autres membres exigent
(réservations, litiges, avis, obligations comptables). Le destinataire d'un colis, qui n'a pas de compte, doit être
oublié après la fin du deal.

**RG-ADM-RGP-01 — Une consultation du registre, une trace** : ouvrir le registre des demandes écrit une ligne au journal
admin (`DATA_REQUESTS_VIEWED`), jamais deux pour une même ouverture ; charger la page suivante est une nouvelle
consultation.

**RG-ADM-RGP-02 — Refusé tant qu'un deal vit** : liste fermée de bloqueurs (deal en cours, demande en attente, versement
dû ou en échec, retenue en médiation, trajet publié ou en pause, profil admin). Le refus est inscrit au registre avec ses
motifs, l'admin et le motif saisi ; il n'écrit pas au journal admin — le registre est la preuve.

**RG-ADM-RGP-03 — Un effacement, une fois** : plusieurs administrateurs qui effacent le même compte au même instant → un
seul effacement (une trace au registre, une ligne au journal, un email) ; les autres lisent « Ce compte n'existe plus ou
vient d'être effacé par un autre administrateur. », jamais une erreur technique.

**RG-ADM-RGP-04 — L'issue se lit** : après l'effacement, la fiche dit ce qui a été fait, même si la carte d'effacement a
disparu avec le compte.

**RG-ADM-RGP-05 — Après l'effacement** : les anciens identifiants ne connectent plus (refus sans dire pourquoi) ; une
session ouverte avant est coupée (« compte supprimé ») ; un email de confirmation sans lien part à l'ancienne adresse.

**RG-ANN-07 — Conditions acceptées = conditions appliquées (A172)** : le délai de remboursement intégral et le taux de
retenue en vigueur au moment où l'Expéditeur réserve sont figés dans sa réservation, comme le prix. Un changement du
barème ne s'applique qu'aux réservations créées ensuite. *Mention juridique* : l'information précontractuelle donnée à
la réservation engage Yamba ; appliquer un barème modifié après coup serait une modification unilatérale du contrat. Les
réservations antérieures à cette règle suivent le barème courant jusqu'à leur fin.

**RG-ADM-PAR-10 — Chacun remet sa portée (A173)** : « Tout réinitialiser » par l'Exploitation ne remet que les paramètres
d'exploitation ; les paramètres métier qui s'écartent sont laissés et nommés.

**RG-ADM-PAR-11 — Un refus ne renseigne sur rien d'autre (A174)** : un profil qui n'a pas le droit de modifier un
paramètre reçoit un refus sans les bornes de ce paramètre.

**Tests d'acceptation.** ADM-RGP-1 à 6 (`adm-rgp-donnees-personnelles.spec.ts`), ADM-PAR-13 (réserver, changer le barème,
l'aperçu garde les conditions de la réservation), ADM-PAR-14 (reset de l'Exploitation, refus sans bornes).

**Points ouverts proposés.** Recompter les bloqueurs dans la transaction d'effacement (fenêtre de quelques
millisecondes) ; montrer les bloqueurs à l'admin avant le clic ; filtre du registre par membre ; déclenchement journalisé
des crons de conservation.

# Cahier 02-ADMIN, § 5.22 : état des services

**Le besoin.** L'exploitation doit savoir, d'un coup d'œil, si les services répondent, si les tâches planifiées tournent,
si des événements attendent d'être publiés et si les emails partent. Ce n'est pas un outil de supervision (un moniteur
externe reste nécessaire quand personne n'a la page ouverte), mais ce qu'elle affiche doit être vrai.

**RG-ADM-ETA-01 — Une panne réelle se voit** : un service arrêté passe en rouge (« Injoignable ») dans les 30 secondes ;
une dépendance en panne (base, cache) rend la carte « Dégradé » en ambre. L'âge de la dernière relecture est toujours
exact, même quand la relecture échoue ; un échec de relecture se dit en français.

**RG-ADM-ETA-02 — Une maintenance planifiée n'est pas une panne** : pendant une coupure annoncée, la passerelle n'affiche
aucune croix rouge ; le bandeau dit que la plateforme est en lecture seule.

**RG-ADM-ETA-03 — Un cron qui manque se voit (A178)** : Yamba connaît la liste de ses treize tâches planifiées ; une tâche
sans battement depuis 7 jours est nommée en ambre ; une tâche dont le dernier passage date de plus de deux intervalles est
marquée « en retard ? ».

**RG-ADM-ETA-04 — Rien ne se perd quand la messagerie tombe** : un événement écrit pendant une coupure de Redpanda attend
et repart seul au retour ; un événement refusé dix fois est « parqué », compté en rouge, jamais purgé.

**RG-ADM-ETA-05 — Le seuil « parqué » ne dépasse jamais le relais (A176)** : le relais abandonne à 10 tentatives ; le
paramètre d'alerte peut signaler plus tôt, jamais plus tard (1 à 10).

**RG-ADM-ETA-06 — Un email remis reste un email envoyé (A177)** : « envoyés » = acceptés par le fournisseur (dont
« remis ») ; rebonds et plaintes comptés à part, en rouge ; « en échec » = refusés avant le fournisseur.

**RG-ADM-RGP-06 — Les bloqueurs se lisent avant d'effacer (A179)** : la carte d'effacement dit pourquoi le compte ne peut
pas encore être effacé et garde le bouton inactif ; le serveur revérifie de toute façon.

**RG-ADM-RGP-07 — Une réservation et un effacement ne se croisent pas (A179)** : si un membre réserve pendant qu'on efface
son compte, l'un des deux gestes l'emporte et l'autre voit le résultat — jamais un compte effacé avec une demande en
attente créée à la même seconde. Un compte effacé ne peut pas réserver (« Ce compte a été supprimé : la demande n'a pas
été créée. »).

**RG-ADM-RGP-08 — Le registre d'un membre** : depuis sa fiche, l'admin ouvre les seules demandes RGPD de ce membre ; la
consultation est journalisée avec le membre en cible.

**RG-ADM-RGP-09 — Pas de purge à la main (A180)** : les tâches de conservation (suppression de fils, d'événements, de
notifications, du destinataire) ne se déclenchent pas depuis le back-office ; elles tournent à leur heure.

**Tests d'acceptation.** ADM-ETA-1 à 7 (`adm-eta-etat-services.spec.ts`), ADM-RGP-2 (bloqueurs avant le clic) et
ADM-RGP-7 (registre d'un membre) ; courses prouvées par les tests unitaires (`privacy.service.spec.ts`,
`booking-request-fence.spec.ts`).

**Points ouverts proposés.** Âge du plus ancien événement non publié en rouge au-delà de `alerts.outboxLagMinutes` ;
compteurs de bloqueurs à côté des libellés ; bandeau minimal quand auth-service (qui sert la page) ne répond plus.

# Cahier 02-ADMIN, § 5.23 : maintenance

**Le besoin.** Avant une intervention, l'exploitation prévient les membres (annonce) ; pendant, elle coupe les écritures
sans couper la lecture, la connexion ni le back-office (lecture seule) ; après, elle rend la main. Le jour où la base
elle-même est en panne, un interrupteur posé sur la passerelle prend le relais. Chaque geste est tracé, et les super
administrateurs sont prévenus.

**RG-ADM-MNT-01 — Une annonce prévient, elle ne coupe pas** : bandeau ambre « Maintenance annoncée le {date} » sur les
deux fronts, aucune écriture refusée, email « Maintenance planifiée » aux super administrateurs, une ligne de journal
`MAINTENANCE_CHANGED` (avant / après, motif, version). La date relue par l'écran est celle saisie, à l'heure locale.

**RG-ADM-MNT-02 — Une annonce se fait pour l'avenir** : une nouvelle date d'annonce déjà passée est refusée (« La date
annoncée est déjà passée : choisis une date à venir. »).

**RG-ADM-MNT-03 — La lecture seule coupe les écritures, rien d'autre** : effet en moins de 10 secondes ; toute écriture
d'un membre répond 503 `MAINTENANCE` avec `Retry-After: 300` ; lectures, connexion (`/api/auth/*`) et back-office
(`/api/admin/*`) restent ouverts ; la sonde publique répond 200 « maintenance » (une coupure planifiée n'est pas une
panne) ; email « Maintenance activée ».

**RG-ADM-MNT-04 — Lever, c'est revenir à la normale (A181)** : lever la lecture seule clôt aussi l'annonce qui l'a
précédée — plus aucun bandeau, ni rouge ni ambre, écritures rouvertes en moins de 10 secondes, email « Maintenance
levée » (jamais « planifiée »). L'email suit la transition : activée, levée, planifiée, annonce retirée, modifiée.

**RG-ADM-MNT-05 — Deux gestes simultanés, une seule décision** : un enregistrement sur une page périmée est refusé
(« L'état a changé entre-temps : la page est rechargée. ») ; trois enregistrements au même instant donnent une décision,
deux refus, une ligne de journal.

**RG-ADM-MNT-06 — L'interrupteur de la passerelle l'emporte, et l'écran le dit (A182)** : quand la passerelle tourne avec
`MAINTENANCE_MODE=on`, le badge « forcée par l'environnement du gateway » s'affiche, le formulaire est remplacé par
l'explication, et une écriture est refusée (409) : ni journal, ni email. Ce geste d'exploitation se consigne hors
application.

**RG-ADM-MNT-07 — Lire n'est pas modifier** : tous les profils lisent la page ; seuls l'Exploitation et le super
administrateur modifient la maintenance ; les autres lisent « Profil Exploitation ou super administrateur pour
modifier. ». Un formulaire en cours de saisie n'est jamais vidé par la relecture automatique.

**RG-ADM-ETA-07 — Le retard du relais se voit (lot du § 5.22)** : la page affiche l'âge du plus ancien événement non
publié, en rouge au-delà du seuil de l'alerte `alerts.outboxLagMinutes` — la même règle que l'alerte, pas un second seuil.

**RG-ADM-ETA-08 — Le service qui sert la page tombe : on le dit** : si le service d'authentification ne répond plus, un
bandeau « Service d'authentification injoignable » donne l'heure de la dernière relecture réussie ; les informations
affichées datent de ce moment. Il disparaît à la relecture suivante qui réussit.

**RG-ADM-RGP-10 — L'ampleur d'un blocage se lit** : chaque bloqueur d'effacement porte son nombre (« 2 deals en cours »,
« 1 trajet publié ou en pause »).

**Tests d'acceptation.** ADM-MNT-1 à 4 (cahier) et 5, 6 (ajoutées) dans `adm-mnt-maintenance.spec.ts` ; ADM-ETA-8, 9
(`adm-eta-etat-services.spec.ts`) ; ADM-RGP-8 (`adm-rgp-donnees-personnelles.spec.ts`) ; transitions et courses prouvées
par `maintenance.service.spec.ts` (auth-service) et la règle de retard par `ops-alerts.rules.spec.ts` (deal-service).

# Cahier 02-ADMIN, § 5.24 : journal d'audit

**Le besoin.** Le journal répond à « qui a fait quoi, sur quoi, quand » pour chaque geste du back-office. C'est la
seconde preuve de tout le cahier : un écran juste avec un journal muet est non conforme. La Finance et le super
administrateur le lisent en entier ; le Support et le Médiateur lisent seulement le journal d'une cible, en bas des fiches
membre, trajet et argent. Le journal n'est jamais purgé.

**RG-ADM-JRN-01 — Un filtre posé interroge le serveur** : période, auteur, action, type de cible, identifiant de cible et
IP filtrent en base, sur tout le journal. Cliquer l'auteur, l'action, la cible ou l'IP d'une ligne pose le filtre
correspondant ; l'auteur filtré apparaît en pastille « Auteur : {nom} ✕ ». Seule la recherche « contient » porte sur les
lignes déjà chargées, et l'écran le dit.

**RG-ADM-JRN-02 — Une période est la journée de l'opérateur** : « du 15 au 15 » couvre le 15 de 00:00 à 23:59:59 à
l'heure de l'opérateur, jamais la journée UTC (qui décalait de deux heures en été).

**RG-ADM-JRN-03 — Les listes proposées sont les vraies (A183)** : le filtre « Action » propose toutes les actions connues,
en français, même quand un filtre est posé ; le filtre « Type de cible » propose exactement les types écrits (Membre, Deal,
Trajet, Conversation, Signalement, Session admin, Paramètres). Une action ou un type nouveau sans libellé est refusé à la
compilation.

**RG-ADM-JRN-04 — Le détail se lit** : les clés du détail sont séparées par « · », les listes par des virgules ; jamais
d'accolade ni de crochet, ni au journal ni dans les cartes « Actions admin sur … ».

**RG-ADM-JRN-05 — L'écran ne ment pas** : une lecture en échec affiche « Le journal n'a pas pu être lu … » avec
« Réessayer », jamais « Aucune action journalisée. » ; « Charger la suite » garde les filtres posés.

**RG-ADM-JRN-06 — Le journal est fidèle** : une ligne par geste, avec l'admin qui a agi, l'horodatage à la seconde, l'IP et
le user-agent (tronqué à 200 caractères) ; aucune ligne pour un geste refusé (403, 400, 404) ; lire le journal ne se
journalise pas.

**RG-ADM-JRN-07 — Accès et conservation** : `audit.read` appartient à la Finance et au super administrateur. Le Support
et le Médiateur reçoivent un refus unique sur `/audit` (et 403 sur l'API), sans entrée « Journal » dans le menu. Aucune
règle de rétention ne porte sur le journal admin.

**RG-ADM-SES-01 — Une panne n'est pas une déconnexion (A184 a, lot du § 5.23)** : seul un refus d'authentification
renvoie à la page de connexion. Si le service d'authentification ne répond pas, le back-office affiche « Back-office
momentanément injoignable » avec « Réessayer » ; la session reste ouverte et reprend dès que le service revient.

**RG-ADM-MNT-08 — Le bandeau membre suit la maintenance de près (A184 b)** : pendant une maintenance active ou annoncée,
le site relit l'état toutes les 15 secondes (60 secondes sinon) ; une levée disparaît d'un onglet ouvert en moins de
30 secondes.

**RG-ADM-MNT-09 — Seuls les vrais chemins sont exemptés de la lecture seule (A184 c)** : connexion (`/api/auth`),
back-office (`/api/admin`) et état de maintenance (`/api/maintenance`) sont exemptés par segment entier ; un chemin qui
leur ressemble seulement (`/api/maintenanceX`) est bloqué comme toute écriture.

**Tests d'acceptation.** ADM-JRN-1 à 4 (cahier) et 5 à 7 (ajoutées) dans `adm-jrn-journal.spec.ts` ; ADM-ETA-10
(`adm-eta-etat-services.spec.ts`) ; ADM-MNT-7, 8 (`adm-mnt-maintenance.spec.ts`) ; exemptions et rythme du bandeau
prouvés par `maintenance-rules.spec.ts` (auth-service).

# Cahier 02-ADMIN, § 5.25 : comptes admin

**Le besoin.** L'écran « Comptes admin » est la porte du back-office : le super administrateur y invite une personne, lui
donne un ou plusieurs profils, les change, et retire l'accès. Une erreur ici ouvre le back-office à qui ne devrait pas y
entrer, ou le ferme à tout le monde. Seul le super administrateur ouvre cet écran.

**RG-ADM-CPT-01 — Inviter une adresse inconnue crée un compte sans rôle client** : le compte naît avec les profils cochés
(au moins un), sans mot de passe, sans pouvoir publier ni réserver. Un email « Ton accès au back-office Yamba » nomme tous
les profils et porte un lien valable 48 heures pour définir le mot de passe. La double authentification est activée à la
première connexion.

**RG-ADM-CPT-02 — Un lien d'invitation sert une fois, et un seul lien vit par compte (A185)** : le lien est consommé par
le premier mot de passe posé, même si la personne clique trois fois au même instant (un seul mot de passe, une seule ligne
« Invitation acceptée »). Une nouvelle invitation rend le lien précédent inutilisable ; retirer l'accès rend le lien en
attente inutilisable. Un ancien lien ne revit jamais parce que le compte a retrouvé un profil.

**RG-ADM-CPT-03 — Inviter une adresse connue** : un compte AVEC mot de passe reçoit « Accès au back-office Yamba accordé »
et un lien vers la connexion ; il garde son rôle client. Un compte SANS mot de passe (invité retiré avant d'avoir accepté,
compte créé par un réseau social) reçoit le lien pour définir un mot de passe — jamais un « accès accordé » vers une
connexion où il ne peut rien saisir. Un compte qui a déjà un profil admin est refusé (« Ce compte a déjà un profil
admin. ») ; un compte supprimé n'est jamais promu. Deux invitations simultanées de la même adresse créent un seul compte.

**RG-ADM-CPT-04 — Changer les profils remplace la liste** : la sélection cochée devient la liste des profils (ce n'est pas
une union avec l'ancienne) ; au moins un profil reste coché. Le journal écrit l'avant et l'après.

**RG-ADM-CPT-05 — Personne ne touche à son propre accès** : sa propre ligne n'offre ni cases ni « Retirer » (mention
« ton accès ») ; le serveur refuse de toute façon (403). Un autre super administrateur doit le faire.

**RG-ADM-CPT-06 — Il reste toujours un super administrateur en service (A186)** : « en service » veut dire compte non
supprimé, mot de passe posé et double authentification activée ; une invitation en attente n'est pas un filet. Rétrograder
ou retirer un super administrateur est refusé s'il n'en reste aucun autre en service — y compris quand deux super
administrateurs se rétrogradent l'un l'autre au même instant (l'un des deux gestes passe, l'autre est refusé).

**RG-ADM-CPT-07 — Retirer l'accès efface tout ce qui est admin, jamais le compte** : profils vidés, rôle ADMIN retiré,
secret de double authentification et codes de secours effacés, sessions admin fermées sur-le-champ, lien d'invitation en
attente inutilisable ; le compte membre subsiste. La confirmation du navigateur l'annonce.

**RG-ADM-CPT-08 — Un admin qui a perdu son application** : il n'existe pas d'écran de réinitialisation de la double
authentification. La procédure : « Retirer », puis réinviter avec ses profils ; à la connexion suivante, l'enrôlement (code
QR) est proposé. Le journal montre « Accès admin retiré » puis « Admin invité » (limite connue : on dirait une révocation
pour faute). La variante par script n'écrit rien au journal et vide les profils entre ses deux commandes.

**RG-ADM-CPT-09 — L'écran parle français** : chaque refus se lit en français d'après son code (soi-même, dernier super
administrateur, compte qui n'a plus d'accès — liste rechargée —, compte déjà admin, lien d'invitation expiré) ; un profil
sans le droit lit un seul refus en tête de page.

**RG-ADM-JRN-08 — L'auteur se choisit dans une liste (A187 a)** : le filtre « Auteur » du journal propose tout compte
auteur d'au moins une ligne, admin retiré compris (« (accès retiré) »), trié par nom ; le choix filtre en base.

**RG-ADM-JRN-09 — Un changement se lit « avant → après » (A187 b)** : une ligne qui porte un état antérieur l'affiche en
français, champ par champ — « Profils : Support → Support + Finance », « Profils : Finance → retiré », « Statut du compte :
Actif → Suspendu », « clé du paramètre : 72 → 48 ». Une donnée sensible n'est jamais affichée.

**RG-ADM-JRN-10 — Exporter le journal filtré (A187 c)** : l'export CSV reprend exactement les filtres de l'écran. Il contient
les adresses IP et les navigateurs des administrateurs : c'est une donnée personnelle, réservée au super administrateur
(droits de lecture du journal ET d'export nominatif), avec un motif de 20 caractères au moins écrit au journal avec les
filtres, le nombre de lignes et la troncature (5 000 lignes au plus, dit par le fichier). La Finance lit le journal mais
n'exporte pas ; le profil Données personnelles ne lit pas le journal. Une cellule qui commence comme une formule de tableur
est neutralisée.

**Tests d'acceptation.** ADM-CPT-1 à 5 (cahier) et 6 à 11 (ajoutées) dans `adm-cpt-comptes-admin.spec.ts` ; règles et
gestes simultanés prouvés par `admin-accounts.rules.spec.ts` et `admin-admins.controller.spec.ts`, export et auteurs par
`admin-audit.query.spec.ts` (auth-service).

---

# Cahier 02-ADMIN, § 5.26 : mes sessions

**Le besoin.** Un administrateur doit pouvoir voir où son compte est ouvert, fermer ce qu'il ne reconnaît pas, et se
déconnecter en étant sûr de l'être. Un email l'alerte à chaque ouverture de session : la page « Mes sessions » est l'endroit
où il agit.

**RG-ADM-SES-01 — L'identité de l'admin vit dans la barre latérale** : « Yamba · Admin », prénom et nom, profils cumulés
(« Support + Finance »), « Se déconnecter ». Il n'existe pas de page « Mon compte » ; le back-office n'offre ni changement de
mot de passe, ni changement d'email, ni régénération des codes de secours (le mot de passe se change par le parcours
membre, c'est le même compte).

**RG-ADM-SES-02 — Les codes de secours restants sont annoncés** : à deux codes ou moins, « Il te reste 2 codes de
secours. » / « Il te reste 1 code de secours. » ; à zéro, le recours est dit : un super administrateur devra réinitialiser
la double authentification (retirer puis réinviter).

**RG-ADM-SES-03 — Une session se reconnaît (A188)** : chaque ligne de « Mes sessions » nomme l'appareil (navigateur et
système) et l'adresse IP d'ouverture, puis « ouverte le … · active le … », et marque « cette session ». L'appareil reste celui
de l'ouverture même quand la session se renouvelle. Une session ouverte avant cette règle affiche « Appareil inconnu »
jusqu'à son renouvellement.

**RG-ADM-SES-04 — Se déconnecter, c'est être déconnecté** : l'écran ne montre la page de connexion qu'une fois la session
fermée par le serveur. Si le service ne répond pas, l'écran reste et dit « Déconnexion impossible : … ta session est
toujours ouverte. » ; même règle pour « Révoquer » sa propre session.

**RG-ADM-SES-05 — Le journal ne compte que ce qui a eu lieu** : une déconnexion écrit une ligne « Déconnexion » seulement si
elle ferme une session ; la rejouer (deuxième onglet, double clic) n'écrit rien. Révoquer une session déjà fermée est
refusé (« Cette session était déjà fermée. ») et n'écrit rien.

**RG-ADM-SES-06 — Une panne n'est pas une absence** : si la liste des sessions ne peut pas être lue, l'écran le dit et
propose « Réessayer » — jamais « Aucune session. ».

**RG-ADM-CPT-10 — Renvoyer une invitation en attente (A189)** : la ligne d'une invitation en attente affiche jusqu'à quand
le lien vaut, ou « lien expiré », et propose « Renvoyer l'invitation » : un nouveau lien de 48 heures part, l'ancien ne sert
plus, le journal écrit « Invitation renvoyée ». Une invitation déjà acceptée (ou un accès retiré) ne se renvoie pas.

**RG-ADM-CPT-11 — Le retrait peut porter un motif (A189)** : au moment de « Retirer », un motif facultatif (500 caractères
au plus) est demandé ; il est écrit au journal. Il est facultatif pour ne jamais retarder le retrait d'urgence d'un compte
compromis.

**RG-ADM-CPT-12 — L'admin dont les accès changent est prévenu (A189)** : un email « Tes profils sur le back-office Yamba
ont changé » (avant → après, auteur) ou « Ton accès au back-office Yamba a été retiré » (auteur). Ces emails ne portent
aucun lien de connexion (on n'ouvre pas une porte à un compte peut-être compromis) et jamais le motif (texte interne). Pas
d'email si les profils sont les mêmes dans un autre ordre, si le compte est supprimé ou si son adresse est suppressionnée.

**Tests d'acceptation.** ADM-SES-1 (cahier) et 2 à 5 (ajoutées) dans `adm-ses-mes-sessions.spec.ts` ; ADM-CPT-12 et 13
dans `adm-cpt-comptes-admin.spec.ts` ; règles prouvées par `admin-auth-sessions.controller.spec.ts`,
`admin-admins.controller.spec.ts`, `admin-accounts.rules.spec.ts` et `admin-emails.spec.ts` (auth-service).

# Cahier 02-ADMIN, § 6 : cas de bout en bout

**Le besoin.** Chaque écran du back-office a été vérifié seul au § 5. Un geste réel en traverse plusieurs : une médiation
touche la file, le dossier, la conversation, l'argent, les emails des deux parties, la réputation interne, le rapport
mensuel et le journal. Le § 6 vérifie que tous ces endroits racontent la même histoire, avec les vrais profils (le Support
propose, le Médiateur décide, la Finance relit).

**RG-ADM-E2E-01 — Le journal raconte l'histoire.** Filtré sur la cible (deal, membre, trajet, maintenance), il montre les
gestes dans l'ordre, chacun avec son auteur. Une consultation d'une autre cible (la conversation d'un deal, une clé de
paramètre) se lit sur SA cible.

**RG-ADM-E2E-02 — Un email de sanction ne transporte jamais le motif interne (A191).** Le membre restreint ou suspendu lit
un motif générique (« un manquement aux règles d'utilisation de Yamba constaté par notre équipe »), la date de fin s'il y en
a une et l'adresse de recours. Le motif saisi au back-office — souvent repris de la proposition du Support et nourri des
signalements — reste au journal et sur la fiche. Raison : ne pas exposer des notes internes ni permettre d'identifier un
auteur de signalement.

**RG-ADM-E2E-03 — Un deal sans échange n'est pas une erreur.** Si les deux parties n'ont jamais écrit, le back-office dit
« Les deux parties n'ont échangé aucun message sur ce deal : il n'y a pas de fil à lire. ».

**RG-ADM-SES-06 — Régénérer ses codes de secours (A190 a).** Depuis « Mes sessions », avec un code à six chiffres de
l'application d'authentification (jamais un code de secours). Les anciens codes cessent de fonctionner à l'instant où les
nouveaux sont créés ; les nouveaux ne sont montrés qu'une fois. Un mauvais code n'interrompt pas la session. Le geste est
journalisé, sans jamais écrire un code. L'avertissement « Il te reste n codes de secours » renvoie à ce geste.
(Remplace, pour le recours, la RG-ADM-SES-02 : il n'est plus nécessaire qu'un super administrateur réinitialise la double
authentification.)

**RG-ADM-SES-07 — Révoquer toutes mes autres sessions (A190 b).** Un geste ferme toutes les sessions sauf celle depuis
laquelle on agit ; l'écran dit combien ont été fermées ; une ligne de journal avec le nombre. Le bouton n'existe que s'il y a
une autre session.

**RG-ADM-SES-08 — Deux onglets, une session (A190 d).** Quand deux onglets renouvellent la session au même instant, ils
reçoivent la même session : « Mes sessions » ne montre jamais de session fantôme.

**Tests d'acceptation.** ADM-E2E-1 à 4 (`adm-e2e-bout-en-bout-1-4.spec.ts`), ADM-E2E-5 à 8
(`adm-e2e-bout-en-bout-5-8.spec.ts`), ADM-SES-6 et 7 (`adm-ses-mes-sessions.spec.ts`) ; règles prouvées par
`admin-auth-sessions.controller.spec.ts` et `admin-emails.spec.ts` (auth-service).

**Ce qui reste à trancher.** Une catégorie de motif de sanction en liste fermée, lue par le membre (exposé des motifs
spécifique sans texte libre) — proposée, structurante.

# Cahier 02-ADMIN, § 7 : non-régression

**Le besoin.** Les défauts qui coûtent deux fois sont ceux qu'on ne rejoue pas. Le § 7 garde fermées sept portes déjà
payées (sous-titres qui promettent une fonction livrée, liens d'alerte qui perdent leur filtre, libellé manquant, clé React,
mur d'alertes sur l'accueil, journal sans filtre, écarts documentaires connus) et solde deux dettes ouvertes depuis le
§ 5.19 : les gestes simultanés, et ce que le membre sanctionné a le droit de savoir.

**RG-ADM-NRG-01 — Deux administrateurs qui agissent au même instant : un seul gagne, l'autre lit pourquoi (A192).**
Proposer, appliquer ou lever une sanction, activer la double authentification, vérifier un code, consommer un code de
secours, régénérer ses codes : le second geste ne produit JAMAIS une erreur technique. Il produit un refus lisible —
« Un autre administrateur vient d'agir sur ce compte » (409), « code incorrect » (401 / 400), « la double authentification
est déjà active » (403) — et la fiche est rechargée sur la décision gagnante. Conséquence métier : une seule ligne de
journal et un seul email par geste réellement effectué. Un membre ne reçoit jamais trois fois la même sanction.

**RG-ADM-NRG-02 — La sanction est expliquée au membre par une catégorie, jamais par le motif interne (A193).** À la
proposition comme à l'application, l'administrateur choisit une catégorie dans une liste FERMÉE : arnaque suspectée, contenu
ou objet interdit, comportement abusif envers un membre, litiges ou annulations répétés, usurpation d'identité, autre
manquement. C'est cette catégorie, dans la langue du membre, qui part dans l'email et que le membre lit sur son compte. Le
motif libre reste interne (journal + fiche) : il est souvent recopié d'un signalement et peut nommer un signalant ou un
collègue. Un compte sanctionné avant cette règle n'a pas de catégorie : il se lit « autre manquement », jamais une erreur.
(Complète RG-ADM-E2E-02 : le membre reçoit désormais un exposé des motifs spécifique, dans l'esprit de l'article 17 du DSA.)

**RG-ADM-NRG-03 — Le motif interne est nommé comme tel.** Le champ du back-office s'appelle « Motif interne (jamais envoyé
au membre) » et invite à écrire les faits, les signalements et les deals concernés. Le champ « Catégorie envoyée au membre »
est obligatoire : sans lui, « Proposer » et « Appliquer » restent inactifs.

**RG-ADM-NRG-04 — Une tuile qui compte n objets mène à une liste qui montre ces n objets (A194).** « Sanctions proposées »
ouvre la liste des comptes qui attendent une décision, « Comptes restreints » et « Comptes suspendus » ouvrent leur état.
Le filtre de la liste et le compteur de la tuile utilisent le même critère : ils ne peuvent pas diverger.

**RG-ADM-NRG-05 — Un délai affiché renvoie toujours au paramètre qui le gouverne.** Aucun écran ne récite « 72 h » :
le sous-titre de la file d'arbitrage et le formulaire de décision nomment le paramètre « Délai de réponse au litige » et
affichent l'échéance calculée, figée à l'ouverture du litige.

**RG-ADM-NRG-06 — Lire ne se journalise pas, chercher ne ment pas.** Consulter le journal n'écrit aucune ligne. La
recherche libre ne porte que sur les lignes déjà chargées, l'écran le dit, et un filtre serveur que le serveur n'a pas
retenu est nommé « ignoré » au lieu d'être affiché comme appliqué.

**Tests d'acceptation.** ADM-NRG-1 à 7 (cahier) et ADM-NRG-8, 9 (ajoutées) dans `adm-nrg-non-regression.spec.ts` ; règles
prouvées par `admin-users-concurrency.controller.spec.ts`, `admin-auth-totp-concurrency.controller.spec.ts`,
`admin-emails.spec.ts`, `me-projection.spec.ts` et `admin-users.query.spec.ts` (auth-service).

**Ce qui reste à trancher.** La catégorie de sanction est désormais lue par le membre ; reste ouvert : faut-il consigner au
journal admin un refus d'effacement RGPD (aujourd'hui inscrit au seul registre `DataRequest`), et faut-il un écran pour
réinitialiser la double authentification d'un autre administrateur (aujourd'hui : retirer l'accès, réinviter).

| S1 | 5 / 10 / 15 échecs | blocage 1 min / 15 min / 1 h | oui (unitaire) |
| S2 | Adresse inconnue vs connue | même 429, même corps | oui |
| S3 | 10e échec sur un compte réel | email « tentatives de connexion », une fois | oui (règle) |
| S4 | Connexion depuis un nouvel appareil | email quand/appareil/IP/localisation + « pas toi ? » | oui (règle) |
| S5 | Géoloc par défaut | aucune (IP seule) ; ipapi seulement si activé | oui (unitaire) |
| S6 | « Autres » vs « tous » les appareils | autres = courante gardée ; tous = courante coupée + retour accueil | oui |

---

# Passe concurrence MEMBRE (A195) — « deux mains sur le même objet »

## Le besoin

Les règles RG-CNC-01 à 03 étaient écrites, et tenues côté back-office (A192). Côté membre, elles ne
l'étaient pas partout. Ce n'est pas une hypothèse de laboratoire : un double clic sur un bouton, un
téléphone et un ordinateur ouverts sur le même fil, l'Expéditeur et le Voyageur qui réagissent à la même
notification — c'est la vie normale d'une place de marché. Sept situations rendaient soit une panne, soit
pire : un résultat faux que personne ne voyait.

Deux d'entre elles ne se rattrapent pas après coup, et ce sont celles qui ont motivé la passe :

- **la purge nocturne effaçait un fil redevenu actif.** Le cron lit les fils silencieux depuis un an, puis
  les efface. Un membre qui écrit entre les deux perdait son message avec le fil. Aucun journal, aucune
  alerte : les données sont parties, point.
- **deux propositions de rendez-vous simultanées laissaient DEUX rendez-vous ouverts du même type.** Les
  deux parties voyaient chacune « sa » proposition acceptée, pour des lieux ou des heures différents. Le
  numéro de téléphone s'ouvre à partir du rendez-vous d'enlèvement : lequel des deux ?

## Les règles

- **RG-CNC-04** — La plateforme n'efface un objet que si l'état qu'elle a LU est encore celui de la base.
  La purge automatique des conversations est conditionnée à la dernière écriture du fil : si le fil a vécu
  depuis la lecture, rien ne part — ni le fil, ni ses messages, ni ses rendez-vous, ni ses traces. Il
  repassera au prochain tour s'il redevient silencieux.
- **RG-CNC-05** — Une vérification de disponibilité (« cet email est libre », « ce fil n'existe pas
  encore ») ne **réserve** rien. Quand la base refuse l'écriture parce qu'un autre est passé avant, le
  membre reçoit **la même réponse** que si la vérification avait vu l'objet : « cette adresse est déjà
  utilisée », ou le résultat déjà écrit par l'autre (le fil ouvert, le numéro déjà révélé). Jamais une panne.
- **RG-CNC-06** — Un geste idempotent reste idempotent sous concurrence : révéler deux fois un numéro rend
  deux fois le même numéro et la même date, sans écrire deux traces ; ouvrir un fil à deux ouvre UN fil ;
  se rattacher deux fois à Google connecte, sans dupliquer l'identité.
- **RG-CNC-07** — Un marqueur de lecture n'**avance** que. Deux appareils du même membre ne peuvent pas
  faire reculer le marqueur et rendre « non lus » des messages déjà lus.
- **RG-CNC-08** — Un refus qui protège l'état porte un code et invite à recharger : `PROFILE_STATE_CHANGED`
  (profil, avatar), `PASSWORD_STATE_CHANGED` (réinitialisation). Le membre n'a jamais à deviner : l'écran
  recharge l'état réel et rejoue son geste s'il le veut toujours.
- **RG-CNC-09** — Aucun changement d'état sans son événement dans la même transaction (rappel de la règle
  D2, ici rétablie pour les rendez-vous et la révélation du numéro) : un rendez-vous accepté dont
  l'événement n'est pas parti est un rendez-vous dont l'autre partie ne sera jamais prévenue.

## Tests d'acceptation

| Réf | Scénario | Attendu |
|---|---|---|
| CNC5 | Un membre poste un message pendant que la purge nocturne examine son fil | **Rien n'est effacé** ; le bilan du passage compte le fil comme examiné, non purgé |
| CNC6 | Deux propositions de rendez-vous du même type à la même seconde | **Une seule proposition ouverte** ; la seconde annule la première (contre-proposition), les deux parties voient la même |
| CNC7 | L'Expéditeur et le Voyageur ouvrent le fil au même instant | **Un seul fil**, le même pour les deux, aucune erreur |
| CNC8 | Double clic sur « Voir le numéro » | Le même numéro et la **même date de révélation** ; une seule trace, un seul événement |
| CNC9 | Deux validations du même code d'inscription | Un compte créé ; la seconde lit **« cette adresse est déjà utilisée »**, pas une panne |
| CNC10 | Deux connexions Google simultanées sur un nouveau compte | Un compte créé, la seconde connexion **rattachée** au même compte |
| CNC11 | Deux envois d'avatar simultanés | Un avatar en place ; le perdant lit « le profil a changé, rechargez » et **l'image du gagnant n'est pas supprimée** chez l'hébergeur |
| CNC12 | Réinitialisation du mot de passe alors qu'il vient d'être changé ailleurs | Refus `PASSWORD_STATE_CHANGED`, **aucun écrasement**, aucun email « mot de passe modifié » |
| CNC13 | « Marquer comme lu » depuis deux appareils, à une seconde d'écart | Le marqueur reste sur la lecture **la plus récente** |

---

# Transitions du trajet sous concurrence (A196)

## Le besoin

Le cycle de vie d'un trajet (brouillon → publié → en pause → annulé → archivé) est décrit par une machine à états qui
fait foi. Elle jugeait correctement — mais sur l'état lu au début de la requête, et écrivait ensuite sans vérifier que
cet état tenait encore. Deux gestes lancés à la même seconde par le même Voyageur (deux onglets, un double clic, un
téléphone et un ordinateur) passaient donc tous les deux.

## Les règles

- **RG-CNC-14** — Une transition ne s'applique que si le trajet est **encore** dans l'état sur lequel la règle a été
  jugée. Sinon : refus `TRIP_STATE_CHANGED`, l'écran recharge le trajet et les actions réellement possibles.
- **RG-CNC-15** — Publier n'a lieu **qu'une fois** : un second clic ne republie pas, ne recompte pas le trajet dans les
  statistiques publiques du Voyageur, et surtout **n'envoie pas une seconde vague de notifications** aux membres
  abonnés au corridor.
- **RG-CNC-16** — Un trajet ne peut pas être annulé si un deal naît **pendant** la demande d'annulation (RG-D72 tient
  sous concurrence) : le Voyageur reçoit le refus « annule d'abord tes deals » avec leur nombre, pas une confirmation.
- **RG-CNC-17** — Les compteurs publics d'un Voyageur ne comptent chaque transition qu'une fois. S'ils ne peuvent pas
  être mis à jour (plusieurs transitions à la même seconde), **la transition n'échoue pas pour autant** : elle est déjà
  écrite, et le compteur est rattrapé par la tâche de cohérence.

## Tests d'acceptation

| Réf | Scénario | Attendu |
|---|---|---|
| CNC14 | Mettre en pause dans un onglet, annuler dans l'autre | Un seul geste s'applique ; l'autre lit « ce trajet a changé, rechargez » |
| CNC15 | Double clic sur « Publier » | Un trajet publié, **un** incrément du compteur, **une** vague de notifications |
| CNC16 | Un Expéditeur réserve pendant que le Voyageur annule | L'annulation est refusée avec le nombre de deals actifs ; le deal existe bel et bien |
| CNC17 | Publier deux trajets à la même seconde | Le compteur public affiche **+2**, pas +1 |
| CNC18 | Annuler un trajet d'avant la reprise de capacité (`reservedKg` absent) | L'annulation fonctionne — jamais un refus permanent dû au champ absent |

---

# Deux arbitrages d'argent tranchés (A198)

## (c) Une alerte doit dire ce qu'elle mesure

**Le constat.** L'alerte « Versements en échec depuis plus de 48 h » comptait en réalité les deals **terminés**
depuis plus de 48 h dont le versement est encore en échec — un versement qui vient d'échouer pour la première
fois, sur un deal fini il y a trois jours, y apparaissait immédiatement.

**La décision.** La mesure est la bonne : ce qui compte, c'est l'argent dû au Voyageur qui n'est pas parti. Le
libellé est corrigé, pas la requête.

- **RG-ALR-10** — Le titre d'une alerte de seuil nomme **ce que la requête mesure**. « Versements non partis
  {n} h après la fin du deal », et non « en échec depuis {n} h ».
- **RG-ALR-11** — Le **nom technique** d'une règle (`PAYOUT_FAILED_48H`) est un identifiant : il ne suit pas
  les changements de libellé, parce que les journaux, les emails déjà partis et les tests s'y réfèrent.

## (d) Une décision d'argent ne reste pas muette pour la personne concernée

**Le constat.** « Abandonner » un renversement (la plateforme renonce à refaire un virement que le prestataire
a repris) écrivait la décision et sa ligne de journal — et ne disait **rien** au Voyageur. C'était la seule
décision d'argent dans ce cas.

- **RG-FIN-31** — Quand la plateforme renonce définitivement à verser une somme, le Voyageur est prévenu :
  notification dans l'application **et** email, dans **sa** langue.
- **RG-FIN-32** — Ce message porte le **montant**, la **référence du deal** et une **voie de recours**. Il ne
  porte **jamais** le motif interne saisi par l'administrateur (il peut nommer un signalant ou un collègue —
  même principe que pour les sanctions, RG issue d'A191).
- **RG-FIN-33** — Prévenir est **best effort** : un email qui ne part pas ne fait pas échouer la décision, qui
  est déjà écrite et journalisée. Deux clics ne produisent qu'**une** notification (identifiant déterministe).
- **RG-FIN-34** — Un compte effacé ou dont l'adresse est supprimée ne reçoit rien (règle générale du dépôt).

## Tests d'acceptation

| Réf | Scénario | Attendu |
|---|---|---|
| ALR10 | Lire l'alerte de versements | « Versements non partis 48 h après la fin du deal » ; le détail parle de **deals terminés**, pas de tentatives |
| ALR11 | Changer le seuil à 6 h | Le titre affiche **6 h** ; le nom de règle reste `PAYOUT_FAILED_48H` |
| FIN31 | Un administrateur abandonne un renversement | Le Voyageur reçoit une notification **et** un email dans sa langue |
| FIN32 | Lire cet email | Montant, référence du deal, adresse de recours ; **aucune** trace du motif interne |
| FIN33 | Abandonner deux fois (double clic) | **Une** seule notification ; la décision reste écrite même si l'email échoue |
| FIN34 | Le Voyageur a effacé son compte | Aucun email ; la décision passe quand même |

---

# Trois arbitrages de traçabilité et de modération (A198 bis)

## (a) Un refus d'effacement laisse une trace lisible par un auditeur INTERNE

Le registre `DataRequest` portait déjà la preuve réglementaire d'un refus (motifs de la liste fermée,
demandeur, horodatage). Mais le **journal admin** — celui qui répond à « qu'a fait cet opérateur ce jour-là »
— ne voyait rien : un effacement refusé était le seul geste sensible invisible.

- **RG-RGP-20** — Un effacement **refusé** demandé par un administrateur écrit une ligne de journal
  (« Effacement refusé (RGPD) ») **dans la même transaction** que son inscription au registre : les deux
  tombent ou passent ensemble.
- **RG-RGP-21** — Cette ligne porte les **motifs de refus** (liste fermée) et le motif saisi par l'opérateur.
  Jamais une donnée personnelle du membre.
- **RG-RGP-22** — Un refus opposé à une demande **du membre lui-même** n'écrit rien au journal admin : il n'y
  a pas d'opérateur à tracer.

## (f) Sanctionner en voyant ce qu'on sanctionne

- **RG-SIG-30** — La fiche d'un membre montre les signalements **ouverts** qui le visent, à côté du formulaire
  de sanction : l'opérateur n'a plus à rouvrir la file de modération pour relire les faits.
- **RG-SIG-31** — Ces signalements ne sont servis qu'aux profils qui ont le **droit de lire la file de
  modération**. Le détail est écrit par un membre et peut nommer des tiers.
- **RG-SIG-32** — Quand l'opérateur n'a pas ce droit, l'écran **n'affiche rien** — il n'affiche pas « aucun
  signalement », ce qui serait faux.
- **RG-SIG-33** — L'écran **montre**, il ne **pré-coche pas** : la catégorie de sanction est communiquée au
  membre, elle se choisit à chaque fois.

## (g) Un doublon ne fabrique pas un faux signal

- **RG-SIG-34** — Signaler deux fois le même message (double clic) ne crée qu'**un** dossier de modération.
- **RG-SIG-35** — « Prioritaire dès 3 signalements ouverts » compte des **personnes distinctes**. Une seule
  personne qui signale trois fois ne rend pas une cible prioritaire.
- **RG-SIG-36** — Re-signaler une cible dont le dossier précédent a été **clos** reste possible : c'est un
  fait nouveau, pas un doublon.

## Tests d'acceptation

| Réf | Scénario | Attendu |
|---|---|---|
| RGP20 | Un admin tente d'effacer un compte avec un deal en cours | Refus, registre **et** journal : « Effacement refusé (RGPD) » avec le motif du blocage |
| RGP22 | Le membre demande lui-même et le refus tombe | Registre seul, **aucune** ligne de journal admin |
| SIG30 | Support sur la fiche d'un membre signalé | Les signalements ouverts s'affichent au-dessus du formulaire de sanction |
| SIG32 | Un profil sans droit de modération ouvre la même fiche | **Aucun** bloc de signalements — ni « aucun signalement » |
| SIG33 | Ouvrir le formulaire de sanction | La catégorie reste sur « — choisir — » |
| SIG34 | Double clic sur « Signaler » | **Un** dossier ; le second lit « tu as déjà signalé ce message » |
| SIG35 | Trois signalements du même membre sur la même cible | La cible **n'est pas** prioritaire (1 signalant) |

# Le pays sur les cartes de recherche et la page trajet · `feat/pays-cartes-et-detail`

## Le besoin

Un trajet international se choisit d'abord par son **corridor**. La liste des résultats mélange des
destinations (Montréal, São Paulo, Kinshasa…) : sans le pays, l'Expéditeur devine ; avec des villes
homonymes, il se trompe. Et depuis la PR #353 l'autocomplétion dit « Ville, Pays » — l'écran de
résultats doit répondre dans la même langue. Enfin, sur mobile, la ville (l'information de décision)
était affichée plus petite que les heures : hiérarchie héritée des comparateurs de vols, inadaptée à
un colis.

## Les règles

- **RG-WEB-313** — Toute carte résultat de recherche affiche le **pays** de départ et d'arrivée
  quand la plateforme le connaît, dans la **langue du visiteur** (dérivé du code ISO, jamais du
  texte figé à la publication). Un trajet sans code pays affiche ce qu'il peut (texte stocké), sans
  erreur ni trou de mise en page.
- **RG-WEB-314** — La page trajet (publique et dashboard) affiche le pays sous chaque ville de
  l'itinéraire, selon la même règle de localisation. Sur le dashboard, le pays s'affiche même quand
  le trajet n'a pas de région.
- **RG-WEB-315** — Sur la carte mobile, la **ville** prime visuellement sur l'heure, et le **prix**
  est l'unique élément au niveau visuel maximal de la carte. Le front ne montre pas de code
  technique (IATA) sur mobile.
- **RG-WEB-316** — Les montants de la carte mobile se formatent dans la locale du visiteur (virgule
  en FR, point en EN), comme sur desktop.

## Tests d'acceptation

| Réf | Scénario | Attendu |
|---|---|---|
| WEB313 | `/fr/search` sur le jeu d'essai (codes ISO seuls, sans texte pays) | « France », « Canada », « Congo-Kinshasa » sous les villes |
| WEB313b | Le même écran en `/en/search` | « France », « Canada », « Congo (DRC) » — la langue du VISITEUR |
| WEB314 | Page d'un trajet Paris → Brazzaville | « France » sous Paris, « Congo-Brazzaville » sous Brazzaville |
| WEB315 | Carte mobile | Ville en premier et plus grande que l'heure ; seul le prix est en 18px |

# L'accueil ne dit que du vrai · `feat/accueil-refonte`

## Le besoin

La page d'accueil affichait des statistiques et des témoignages inventés à côté du badge BETA. Au-delà du
risque juridique (des avis fictifs présentés comme réels sont une pratique commerciale trompeuse), c'est
la confiance — l'argument central d'une plateforme qui séquestre de l'argent — qui se joue dès cet écran.

## Les règles

- **RG-WEB-317** — L'accueil n'affiche **aucun chiffre invérifiable** : pas de compteurs d'utilisateurs,
  d'avis, de notes ou de CO₂ tant que la plateforme ne les mesure pas réellement. Un bloc qui dépend de
  données réelles **disparaît** quand elles sont absentes ; il ne montre jamais de valeurs de démonstration.
- **RG-WEB-318** — Les corridors mis en avant proviennent des trajets **publiés et réservables** ; le clic
  ouvre la recherche préremplie sur ce corridor.
- **RG-WEB-319** — La confiance s'argumente par les **mécanismes du produit** (paiement séquestré, code de
  livraison, vérifications, médiation), jamais par des témoignages non collectés par la plateforme. Le jour
  où de vrais avis existent, ils s'affichent depuis l'API, avec leur source.
- **RG-WEB-320** — L'accueil présente les **deux faces** de la place de marché avant le pied de page : le
  parcours Voyageur est accessible depuis le hero et depuis « Comment ça marche ».
- **RG-WEB-321** — Le détail de la répartition (part Voyageur / commission) n'apparaît pas sur l'accueil ;
  la promesse est « le prix affiché est le prix payé », le détail vit sur les pages de tarification.

## Tests d'acceptation

| Réf | Scénario | Attendu |
|---|---|---|
| WEB317 | Accueil avec le jeu d'essai | Aucun compteur global, aucun avis ; les corridors listés correspondent aux trajets publiés |
| WEB317b | Base sans aucun trajet publié | La section corridors est absente — pas de puces vides ni de faux exemples |
| WEB318 | Clic sur « Paris → Brazzaville » | `/search` s'ouvre préremplie, résultats filtrés sur ce corridor, aucun menu de suggestions ouvert |
| WEB320 | Onglet « Je voyage » | Les 4 étapes Voyageur s'affichent sans quitter la page ; le hero porte le lien « Rentabilise tes kilos » |

# L'alerte passe par la porte d'identité · `fix/alerte-porte-identite`

- **RG-WEB-322** — Une action réservée aux membres (créer une alerte) annonce la connexion **avant**
  de faire remplir quoi que ce soit : la porte d'identité s'ouvre au clic, et le geste reprend tout
  seul après connexion. Un message technique de l'API n'atteint jamais l'écran d'un visiteur.

| Réf | Scénario | Attendu |
|---|---|---|
| WEB322 | Visiteur non connecté clique « Créer une alerte » | Porte « Connecte-toi pour créer une alerte » ; après connexion dans la modale, le formulaire d'alerte s'ouvre |
| WEB322b | Session expirée pendant la saisie de l'alerte | Message FR « Ta session a expiré… », jamais « Unauthorized! Token missing. » |

# Le badge du menu et le skeleton du Profil · `fix/profil-badge-skeleton`

- **RG-WEB-323** — Un badge d'état ne rogne jamais le nom du membre : il vit sur sa propre ligne et
  ne se replie pas. Un écran en chargement montre sa **structure** (skeleton fidèle), jamais des
  tirets ou des champs vides qui se remplissent d'un coup.

| Réf | Scénario | Attendu |
|---|---|---|
| WEB323 | Menu utilisateur, nom long + profil Voyageur actif | Nom sur sa ligne (tronqué proprement si besoin), badge entier dessous, jamais sur deux lignes |
| WEB323b | `/dashboard/profile` sur réseau lent | Skeleton aux emplacements exacts du contenu ; aucun « — » |

# Le support répond à « je ne reçois rien » · `feat/admin-fiche-user-communications`

## Le besoin

Un membre écrit au support : « je ne reçois ni emails ni notifications ». Avant D79, instruire cette
plainte exigeait un développeur et des requêtes en base ; la chronologie d'un deal (D59) ne servait à rien
quand le problème était justement qu'AUCUN deal n'existait (cas réel du 18/09 : la réservation attendue
avait eu lieu sur le trajet d'un autre voyageur). La fiche membre porte désormais une carte
« Communications » : ce que la plateforme lui a réellement envoyé, et dans quel état.

## Les règles

- **RG-ADM-34** — La fiche membre expose ses **notifications in-app** (type d'événement, deal lié, date,
  lue ou non) et ses **envois d'emails** (template, statut envoyé / remis / en échec / rebond / plainte,
  deal lié, dates), limités aux 30 plus récents de chaque, avec les totaux en base.
- **RG-ADM-35** — **Jamais un contenu** : ni corps de message, ni sujet rendu, ni code de livraison. Une
  erreur d'envoi est expurgée (adresses et numéros masqués) avant d'être montrée.
- **RG-ADM-36** — Lecture seule sous la permission `users.read` ; la consultation est journalisée par le
  même `USER_VIEWED` coalescé que la fiche (une ligne, pas deux).
- **RG-ADM-37** — Une liste **vide** est une information : rien n'a été émis pour ce membre — le problème
  est en amont (l'événement attendu n'a pas eu lieu), pas dans l'acheminement. La carte le dit.

## Tests d'acceptation

| Réf | Scénario | Attendu |
|---|---|---|
| ADM79a | Fiche d'un membre avec notifications et emails, « Charger les communications » | Totaux (dont non lues, en échec), deux listes datées, lien « deal » vers la fiche argent |
| ADM79b | Email en échec avec une erreur SMTP citant l'adresse | Statut rouge, erreur affichée avec « [adresse masquée] » |
| ADM79c | Membre sans aucune communication | « Aucune. » / « Aucun. » — et l'explication « le problème est en amont » |
| ADM79d | Compte inexistant | « Ce compte n'existe plus. » |
| ADM79e | Journal du compte après fiche + carte | UNE ligne USER_VIEWED (coalescée), pas deux |

# Un client mobile qui entre sans rien changer aux règles · `feat/mobile-socle`

## Le besoin

Le corridor France ↔ Afrique centrale vit sur téléphone : les Voyageurs et les destinataires sont
massivement sur Android, une part importante des Expéditeurs sur iPhone (D73). Le site web mobile existe,
mais une application installée apporte ce que le navigateur ne donne pas : notifications poussées, caméra
pour les photos de pickup, paiement natif. Le jalon 4 ouvre ce chantier ; cette première livraison pose le
socle — l'application existe, porte l'identité Yamba, et le reste de la plateforme n'a pas bougé.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-MOB-1** | Le mobile est **un client de plus des mêmes API** : aucune règle métier locale, aucun deuxième moteur de prix, aucun deuxième contrat. Le serveur décide (`allowedActions`), l'app reflète — la même règle que le front web. |
| **RG-MOB-2** | L'écran **n'annonce que ce qui existe** (principe de l'accueil web #357) : pas de contenu de démonstration, pas de marque tierce, pas de promesse de parcours non livré. |
| **RG-MOB-3** | L'identité visuelle est celle de la plateforme : mangue `#FF9900` + teal `#0F766E`, clair/sombre suivant le réglage du système. |

## Tests d'acceptation

| # | Scénario | Attendu |
|---|---|---|
| MOB1 | `expo export --platform android` | Un bundle Hermes est produit, sans erreur |
| MOB2 | Ouverture de l'app | « Yamba » et l'accroche de l'accueil web ; la mention explicite que les parcours arrivent |
| MOB3 | Recherche de « Expo » dans les écrans et assets | Aucun écran ni visuel du template (logo, badges, tutoriels) |
| MOB4 | Plateforme après intégration | 1570 tests verts, les six services démarrent (`smoke-services.sh` 6/6) |

# Se connecter depuis le téléphone — la session sans cookies · `feat/mobile-api-tokens`

## Le besoin

Un membre ouvre l'app et se connecte avec le compte qu'il a déjà sur le site : même email, même mot de
passe, mêmes règles (verrou anti-force-brute, compte suspendu refusé). Le téléphone n'a pas le magasin de
cookies du navigateur : il lui faut recevoir, garder et renouveler ses jetons lui-même — sans que rien ne
change pour le site web, et sans qu'un pirate du web y gagne quoi que ce soit.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-MOB-4** | La livraison des jetons dans le corps est un **opt-in explicite** (`x-token-delivery: body`, A201). Par défaut — et pour tout le web — les jetons restent en cookies httpOnly, illisibles par un script. |
| **RG-MOB-5** | En mode jetons, **aucun cookie porteur n'est posé** : la session mobile vit entièrement dans le stockage sécurisé du téléphone (Keychain iOS / Keystore Android) ; le jeton d'accès (15 min) ne survit pas à l'app, c'est le refresh qui rouvre la session. |
| **RG-MOB-6** | Les règles de session sont LES MÊMES que le web : rotation du refresh à chaque renouvellement (l'ancien meurt), révocation à la déconnexion, suspension et verrous appliqués — le mobile n'a aucun privilège. |

## Tests d'acceptation

| # | Scénario | Attendu |
|---|---|---|
| MOB5 | Login avec `x-token-delivery: body` | 200 avec `tokens` dans le corps, zéro cookie porteur posé |
| MOB6 | Login SANS l'en-tête (contrôle web) | Cookies posés comme avant, jamais de `tokens` dans le corps |
| MOB7 | Rejeu d'un refresh déjà utilisé | 401 (rotation : l'ancien jeton est mort) |
| MOB8 | Refresh après déconnexion | 401 (la révocation par Bearer a tué la session) |
| MOB9 | Mauvais mot de passe dans l'app | Le message d'erreur vient du code serveur (`INVALID_CREDENTIALS`), l'app ne décide rien |

# L'app dans ta langue — l'i18n du mobile · `feat/mobile-i18n`

## Le besoin

Un membre francophone lit l'app en français, un anglophone en anglais — sans réglage : la langue du
téléphone décide. Et si le compte a une préférence de langue (choisie sur le site), c'est ELLE qui gagne,
comme pour les emails (D44) : un membre qui a choisi l'anglais lit l'anglais, même sur un téléphone en
français. Les textes sont les mêmes mots que le site — une seule voix, « Voyageur » / « Traveler » compris.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-MOB-7** | La langue de l'interface suit l'ordre D44 : préférence du COMPTE si elle existe (apprise à la connexion, oubliée à la déconnexion), sinon langue de l'appareil, sinon français. Un visiteur sans compte lit la langue de son téléphone. |
| **RG-MOB-8** | La liste des langues vit en UN endroit (`SUPPORTED_LOCALES`, la même que le web et les emails). Ajouter une langue au mobile = ajouter un dossier de messages — jamais un booléen `fr ? … : …`. Aucun texte d'écran en dur : tout passe par les dictionnaires, dont la CI garantit le miroir FR/EN, les clés et le lexique (tutoiement, jamais « carrier »). |
| **RG-MOB-9** | Chaque requête du mobile porte la langue de l'ÉCRAN (`x-locale`) : le serveur répond — et écrit ses emails sans compte — dans la langue que l'utilisateur regarde, pas dans une langue devinée autrement. |

## Tests d'acceptation

| # | Scénario | Attendu |
|---|---|---|
| MOB10 | Téléphone en anglais, sans compte | Accueil et connexion en anglais (« Log in », accroche EN) |
| MOB11 | Compte `preferredLocale: en`, téléphone en français | Après login l'app passe en anglais ; au logout, retour au français |
| MOB12 | Clé EN retirée · clé inexistante appelée · vouvoiement en FR | La CI échoue — trois contre-épreuves rejouées, trois rouges |
| MOB13 | Bundle Android exporté | UNE copie de react (19.2.3) ; les textes FR et EN embarqués |

# La coquille à onglets — cinq portes d'entrée · `feat/mobile-tabs`

## Le besoin

L'app s'organise comme les apps que les membres connaissent : une barre d'onglets en bas, native, dans
le thème du téléphone. Un visiteur sans compte peut arriver et regarder (Accueil, Rechercher) ; ce qui
appartient au membre (Trajets, Messages, Profil) montre une porte claire — jamais un écran vide — et la
connexion ramène exactement là où on était. Ce qui attend le Voyageur se voit sans ouvrir l'onglet :
les pastilles disent le vrai, comptées par le serveur.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-MOB-10** | Cinq onglets : Accueil, Rechercher (publics), Trajets, Messages, Profil (membres). Un onglet réservé reste VISIBLE pour un visiteur : il montre la porte d'identité (motif A58/A63) — titre, explication, « Se connecter » — jamais un onglet caché ni un écran vide. Après connexion, retour à l'écran d'origine. |
| **RG-MOB-11** | Les pastilles disent des comptes SERVEUR : sur Trajets, le « à traiter » du Voyageur (A44 — demandes en attente + trajets à finaliser) ; sur Messages, les non-lus comptés par le message-service. Au-delà de neuf : « 9+ ». Anonyme = aucune pastille ; un comptage qui échoue affiche zéro, jamais une erreur. |
| **RG-MOB-12** | La barre est celle de l'OS (UITabBar / Material 3) : thème clair/sombre et gestes idiomatiques du téléphone, teinte mangue de la marque (assombrie sur fond clair, comme sur le web). Les écrans de coquille sont honnêtes : des chiffres vrais ou rien — aucune donnée simulée (leçon de l'accueil web #357). |

## Tests d'acceptation

| # | Scénario | Attendu |
|---|---|---|
| MOB14 | Visiteur sans compte ouvre Trajets / Messages / Profil | La porte : titre, explication, « Se connecter » — l'onglet n'est ni caché ni vide |
| MOB15 | Depuis la porte de Trajets : connexion réussie | Retour sur Trajets, la porte a laissé place au contenu |
| MOB16 | Voyageur avec 2 demandes en attente et 1 brouillon | Pastille « 3 » sur Trajets, et l'écran affiche les mêmes chiffres |
| MOB17 | 12 messages non lus | Pastille « 9+ » sur Messages |
| MOB18 | Déconnexion depuis Profil | La porte réapparaît sur les trois onglets membres, plus aucune pastille |
| MOB19 | Téléphone en mode sombre | Barre d'onglets sombre native, teinte mangue pleine ; en clair, mangue assombrie |

# La recherche dans la poche · `feat/mobile-search`

## Le besoin

Depuis son téléphone, un visiteur — même sans compte — cherche un trajet comme sur le site : une ville
de départ, une destination, une fenêtre de dates, et de VRAIS trajets en face, aux mêmes prix et dans
sa langue. Une recherche depuis l'app compte dans la connaissance de la demande (corridors demandés,
recherches sans résultat) exactement comme une recherche web : l'équipe pilote sur des chiffres
complets. Et quand quelque chose échoue, l'écran donne au support la clé pour retrouver l'incident.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-MOB-13** | La recherche mobile interroge le même service que le web : mêmes trajets visibles (jamais un brouillon, un passé, un masqué ou le trajet d'un compte suspendu), mêmes prix, textes dans la langue de l'écran. Aucune règle de filtrage n'est décidée par l'app. |
| **RG-MOB-14** | Toute recherche — avec ou sans résultat, connecté ou non — est comptée par le SERVEUR dans les statistiques de demande. L'app ne peut ni l'empêcher ni la fausser. |
| **RG-MOB-15** | Chaque requête de l'app porte un identifiant de corrélation unique, le même que dans les journaux serveur ; un écran d'erreur l'affiche pour que le support retrouve l'incident sans deviner. |
| **RG-MOB-16** | Les résultats disent le vrai : le prix au kilo avec les kilos restants pour les trajets au poids, « dès X € » pour les autres ; une liste vide le dit avec les mots du site ; la carte ne mène nulle part tant que la page trajet n'existe pas dans l'app. |

## Tests d'acceptation

| # | Scénario | Attendu |
|---|---|---|
| MOB20 | Visiteur sans compte : recherche Paris → Brazzaville | Les trajets publiés du corridor, prix et dates dans la langue du téléphone |
| MOB21 | Recherche d'un corridor sans offre | « Aucun trajet trouvé » + l'invite à modifier date ou destination — et la recherche est comptée côté serveur avec son sans-résultat |
| MOB22 | Puce « Demain » | Seuls les départs de demain ; « Toutes les dates » rend l'offre entière à venir |
| MOB23 | Plus de 20 résultats | La liste se complète en scrollant (curseur), le compte total est affiché |
| MOB24 | Gateway coupé pendant la recherche | Écran d'erreur avec le message et un id `mob-…` ; « Réessayer » relance |
| MOB25 | Trajet au poids (PER_KG) dans les résultats | « X €/kg » et « Y kg dispo » ; trajet legacy : « dès X € » |

# La fiche trajet dans la poche · `feat/mobile-trip-page`

## Le besoin

Un résultat de recherche ne suffit pas pour décider : avant de confier un colis, l'Expéditeur veut la
fiche entière — l'itinéraire précis, ce que le Voyageur accepte et à quel prix, où se fait la remise,
les conditions, et qui est ce Voyageur. Sur le site, cette fiche existe ; dans l'app, la carte de
résultat s'arrêtait net. Ce lot ouvre la fiche au toucher — la MÊME fiche que le site, servie par le
même serveur — et s'arrête volontairement AVANT la réservation : pas de bouton qui promet un parcours
qui n'existe pas encore dans l'app.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-MOB-17** | La fiche trajet mobile est la fiche publique du site : même source, mêmes règles de visibilité. Un trajet masqué, dépublié ou supprimé est introuvable — indiscernable d'un trajet qui n'a jamais existé. |
| **RG-MOB-18** | Chaque ouverture de fiche est comptée par le serveur : une vue par visiteur et par jour, jamais plus. Sur mobile, des visiteurs anonymes derrière le même réseau d'opérateur peuvent être confondus : le compteur peut sous-estimer, jamais gonfler (A205). |
| **RG-MOB-19** | La fiche dit tout ce que le site dit — prix au kilo ou par catégorie, les 8 familles de colis (acceptée, supplément, refusée), forfaits bagage, lieux de remise et de livraison, conditions d'annulation, objets interdits, profil du Voyageur — et rien de plus : pas de « Réserver » tant que le parcours n'existe pas dans l'app ; une ligne renvoie honnêtement vers le site. |
| **RG-MOB-20** | L'estimation « colis de 2 kg ≈ X € » applique les mêmes planchers que le site (8 € de transport minimum, service 12 % avec plancher 3 €) ; elle est indicative — le prix définitif est calculé et figé par le serveur à la réservation. |

## Tests d'acceptation

| # | Scénario | Attendu |
|---|---|---|
| MOB26 | Toucher une carte de résultat | La fiche s'ouvre par-dessus les onglets ; « Retour » ramène aux résultats sans relancer la recherche |
| MOB27 | Fiche d'un trajet au poids (PER_KG) | Prix au kilo, kilos disponibles, estimation 2 kg « tout compris », les 8 familles (✓ / +X % / barrée), forfaits bagage s'il y en a |
| MOB28 | Fiche d'un trajet legacy | Les catégories acceptées et leurs prix ; aucun bloc « prix au kilo » |
| MOB29 | Rouvrir la même fiche le même jour, même appareil | Le compteur de vues n'a augmenté que d'une unité (dédoublonnage serveur par visiteur et par jour) |
| MOB30 | Le trajet est dépublié ou masqué, puis la fiche est rouverte | « Trajet introuvable », identique à un id inventé |
| MOB31 | Coupure réseau à l'ouverture de la fiche | Écran d'erreur avec un id `mob-…` ; « Réessayer » recharge |

# L'accueil dans la poche · `feat/mobile-welcome`

## Le besoin

Un visiteur qui ouvre l'app pour la première fois doit comprendre en un écran ce que Yamba fait, voir
que c'est VIVANT — des Voyageurs partent vraiment, vers de vraies destinations — et pouvoir agir en
un toucher : chercher un trajet. L'accueil du site a été refondu autour d'un principe (« une page qui
ne dit que du vrai ») ; l'accueil de l'app suit le même : aucune statistique inventée, aucune
promesse d'écran qui n'existe pas, et la confiance annoncée par ses mécanismes, pas par des slogans.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-MOB-21** | L'accueil mobile ne montre que du vrai : les corridors affichés sont dérivés des trajets réellement publiés et réservables (les mêmes que la recherche montrerait). Aucun trajet — ou serveur injoignable — : la section disparaît, elle ne montre jamais un exemple ni un chiffre inventé. |
| **RG-MOB-22** | Toucher un corridor ouvre la recherche PRÉREMPLIE (départ, destination) et l'exécute ; cette recherche est comptée par le serveur dans les statistiques de demande comme n'importe quelle autre (RG-MOB-14). |
| **RG-MOB-23** | L'app n'a qu'UN formulaire de recherche : l'onglet Rechercher. L'accueil y mène (CTA, corridors), il ne le duplique pas. |
| **RG-MOB-24** | La confiance est annoncée par ses mécanismes réels — paiement séquestré jusqu'à la livraison, remise contre code confidentiel, profils et billets vérifiés — jamais par des compteurs ou des avis. |

## Tests d'acceptation

| # | Scénario | Attendu |
|---|---|---|
| MOB32 | Visiteur, premier lancement | Accroche du site, CTA « Chercher un trajet », ligne de confiance, « comment ça marche » ; aucune note de chantier |
| MOB33 | Des trajets sont publiés | Jusqu'à six corridors, les plus fournis d'abord, chacun avec son nombre de trajets |
| MOB34 | Toucher « Paris → Brazzaville » | L'onglet Rechercher s'ouvre, champs préremplis, résultats déjà en cours de chargement |
| MOB35 | Revenir à l'accueil et retoucher le MÊME corridor | La recherche se relance ; en revanche, revenir sur l'onglet Rechercher sans passer par l'accueil ne la relance pas |
| MOB36 | Gateway coupé au lancement | L'accueil s'affiche entier, simplement sans la section corridors — rien ne casse, aucune erreur affichée |
| MOB37 | Basculer « J'envoie un colis » / « Je voyage » | Les quatre étapes de la face choisie ; les textes du site, dans la langue de l'écran |
| MOB38 | Session ouverte | « Bonjour {prénom} » sous l'accroche ; le lien « Se connecter » a disparu |

# Recherche-first — l'app s'ouvre sur la recherche · `feat/mobile-welcome` (A207)

## Note de caducité (supersession de la section précédente)

L'onglet Accueil décrit ci-dessus a été SUPPRIMÉ le soir même de sa livraison (réorientation
utilisateur sur les captures de la référence, A207) : l'app est recherche-first. Les règles
survivent TRANSPOSÉES sur l'écran Rechercher : **RG-MOB-21** (corridors vrais ou rien) et
**RG-MOB-22** (corridor → recherche préremplie, exécutée et comptée serveur) s'appliquent désormais
aux corridors « En ce moment » de l'écran Rechercher au repos ; **RG-MOB-23** (un seul formulaire
de recherche) est RENFORCÉE — il n'y a même plus d'écran qui pourrait le dupliquer ; **RG-MOB-24**
(la confiance par ses mécanismes) reste vraie mais n'a plus d'écran porteur : elle attendra l'écran
qui en aura l'usage. Les fiches **MOB32, MOB34, MOB35, MOB37 et MOB38 sont CADUQUES** (elles
testaient l'onglet mort) ; MOB33 et MOB36 se rejouent telles quelles sur l'écran Rechercher au
repos. Les fiches recette du formulaire A204 (puces de dates, champs texte libres) sont caduques
aussi : le formulaire est désormais à sélecteurs (MOB41→MOB44).

## Le besoin

Ce que fait un visiteur qui ouvre l'app, dans l'écrasante majorité des cas, c'est CHERCHER. La
référence du secteur l'a validé dix ans : l'écran d'atterrissage est le formulaire de recherche,
l'offre (publier) est visible dans la barre, et le premier lancement accueille par un écran de
bienvenue qui dit la promesse en une phrase et propose de se connecter — ou de passer. Le tout
sans jamais promettre un geste qui n'existe pas dans l'app (« que du vrai »).

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-MOB-25** | Rechercher est l'écran d'atterrissage de l'app. L'écran de bienvenue n'apparaît qu'à un lancement à froid en anonyme — jamais à un membre connecté — et « passer » ne vaut que pour la session en cours : au prochain lancement à froid anonyme, il revient. |
| **RG-MOB-26** | La bienvenue ne propose que des gestes qui existent : « Se connecter » (primaire tant que l'écran d'inscription n'existe pas dans l'app) et « Continuer sans compte ». Aucun bouton vers un écran inexistant. |
| **RG-MOB-27** | Le splash couvre un chargement réel (l'amorçage de la session), avec une tenue minimale de 1,5 s pour ne pas clignoter — un plancher, jamais un plafond : il ne coupe pas un chargement en cours. |
| **RG-MOB-28** | L'autocomplétion de villes est un confort, jamais un préalable : sans clé Google ou API muette, le champ reste une saisie libre et la recherche fonctionne à l'identique. Les suggestions parlent la langue de l'écran ; rien ne part vers Google sous 2 caractères. |
| **RG-MOB-29** | La date de recherche se choisit par le sélecteur natif de l'OS du téléphone ; une date passée n'est pas sélectionnable ; la date reste optionnelle (« Toutes les dates »). |
| **RG-MOB-30** | Publier est visible dans la barre pour tous (l'offre fait partie du produit) ; l'écran est derrière la porte d'identité, et tant que le parcours de publication n'existe pas dans l'app, il le dit et renvoie vers le site — aucun formulaire fantôme. |

## Tests d'acceptation

| # | Scénario | Attendu |
|---|---|---|
| MOB39 | Lancement à froid, anonyme | Splash mangue (wordmark + arcs) tenu au moins 1,5 s, puis l'écran de bienvenue : illustration, pastilles des modes, « Se connecter » primaire, « Continuer sans compte », croix |
| MOB40 | Croix ou « Continuer sans compte » | Atterrissage sur Rechercher ; relancer l'app à froid en anonyme → la bienvenue revient |
| MOB41 | Lancement à froid, membre connecté | Jamais la bienvenue : splash puis Rechercher directement |
| MOB42 | Toucher le champ Départ | Saisie plein écran, clavier levé ; taper « par » → suggestions de villes dans la langue de l'écran ; en choisir une → retour au formulaire, champ rempli de la ville seule |
| MOB43 | Sans clé Google (ou API muette) | Aucune suggestion, aucun message d'erreur ; « OK » du clavier valide le texte tapé tel quel et la recherche part normalement |
| MOB44 | Toucher le champ Date | Le calendrier NATIF de l'OS (feuille graphique iOS / boîte Material Android) ; les jours passés sont grisés ; valider affiche la date longue, la croix la remet à « Toutes les dates » |
| MOB45 | Lancer une recherche | La carte se replie en pilule récap (route · date · « Modifier ») au-dessus des résultats ; « Modifier » rouvre la carte avec les valeurs |
| MOB46 | Écran au repos, des trajets publiés | Corridors « En ce moment » sous l'invite ; un toucher remplit Départ/Destination et lance la recherche sur le même écran |
| MOB47 | Onglet Publier, anonyme | La porte d'identité (se connecter) ; connecté : l'écran dit que la publication se fait sur le site — aucun champ de formulaire |

# L'authentification membre dans l'app · `feat/mobile-auth` (A208)

## Le besoin

Un visiteur doit pouvoir devenir membre SANS quitter l'app : créer son compte, prouver son
adresse e-mail par un code, se connecter, et se dépanner d'un mot de passe oublié — les mêmes
parcours que le site, avec les mêmes garanties (le serveur seul juge, aucune fuite sur
l'existence d'un compte), dans les gestes natifs du téléphone (feuille qui se referme, code qui
se colle, clavier qui ne cache rien).

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-MOB-31** | L'app n'invente aucun parcours d'authentification : mêmes endpoints, mêmes règles que le site (OTP 6 chiffres, 10 min, renvoi après 60 s, verrous par paliers, critères de mot de passe). Tout refus s'affiche à partir du code métier du serveur, jamais d'une interprétation locale. |
| **RG-MOB-32** | L'inscription ne crée le compte qu'à la vérification du code, et n'ouvre JAMAIS de session côté serveur. La connexion enchaînée après le code est un geste du client ; si elle échoue, l'utilisateur retrouve l'écran de connexion prérempli avec « ton compte est activé » — un compte activé n'est jamais bloqué. |
| **RG-MOB-33** | Le parcours « mot de passe oublié » ne révèle jamais si un compte existe : mêmes écrans, mêmes messages, mêmes délais pour une adresse connue ou inconnue ; le compte à rebours de renvoi est purement client. |
| **RG-MOB-34** | Les jetons d'étape (vérification d'inscription, reset) vivent en mémoire de l'app uniquement : l'app fermée, le parcours recommence. Ils ne sont ni stockés durablement ni exposés dans une adresse d'écran. |
| **RG-MOB-35** | Les huit critères de mot de passe de l'app sont ceux du site et du serveur (troisième miroir) ; la jauge locale guide la saisie, le serveur tranche. |
| **RG-MOB-36** | Dès que l'inscription existe dans l'app, elle est le geste PRIMAIRE de l'écran de bienvenue (engagement A207) et chaque porte d'identité propose aussi « Créer un compte ». |

## Tests d'acceptation

| # | Scénario | Attendu |
|---|---|---|
| MOB48 | Bienvenue → « S'inscrire » | La feuille d'auth s'ouvre sur l'inscription ; « Se connecter » reste accessible en secondaire |
| MOB49 | Inscription, mot de passe faible | La jauge affiche le niveau et les critères manquants ; la soumission est refusée LOCALEMENT sans appel serveur |
| MOB50 | Inscription valide | Écran code : l'adresse s'affiche, le compte n'existe PAS encore (une connexion avec ces identifiants échoue tant que le code n'est pas vérifié) |
| MOB51 | Code correct | Connecté directement, la feuille se referme — sans repasser par l'écran de connexion |
| MOB52 | 5 codes faux d'affilée | Le code est annulé, la saisie bloquée 60 s avec compte à rebours ; à la 10e erreur cumulée, 30 min et un e-mail d'alerte |
| MOB53 | « Renvoyer le code » | Refusé pendant 60 s (compte à rebours affiché) ; ensuite : nouveau code, l'expiration repart à 10 min |
| MOB54 | App tuée entre l'inscription et le code | L'étape est perdue : l'écran le dit et propose de reprendre l'inscription — jamais un code d'erreur brut |
| MOB55 | Oubli, adresse inconnue | Écrans et messages identiques à une adresse connue ; aucun indice sur l'existence du compte |
| MOB56 | Code du reset correct → nouveau mot de passe valide | Retour à la connexion, adresse préremplie, bandeau « mot de passe changé » ; l'ancien mot de passe ne passe plus |
| MOB57 | Jeton de reset expiré (15 min) | État « cette étape a expiré » avec « Redemander un code » — pas de code brut |
| MOB58 | Connexion | Lien « Mot de passe oublié ? », pied « S'inscrire », œil afficher/masquer ; les refus (identifiants, verrou, suspension) ont leurs textes |

# L'entrée identifier-first et l'atterrissage · `feat/mobile-auth` (A209)

## Note de caducité

Les écrans décrits en A208 ont été remplacés le jour même sur captures utilisateur (réf.
Revolut) ; les RÈGLES RG-MOB-31→35 SURVIVENT telles quelles (mêmes endpoints, OTP, jetons
d'étape, miroir mot de passe). **RG-MOB-36 est caduque** (la bienvenue illustrée n'existe
plus — l'atterrissage la remplace, RG-MOB-37). Fiches : **MOB39, MOB40 et MOB48 caduques**
(bienvenue illustrée) ; **MOB58 remplacée** (la connexion est en deux étapes — MOB61→63) ;
MOB49→57 se rejouent telles quelles, avec une nuance sur MOB49/MOB56 : plus de champ de
confirmation, l'œil et la jauge portent la vérification.

## Le besoin

L'ouverture de l'app doit accueillir comme les meilleures apps du marché : une page de marque
qui propose de créer un compte ou de se connecter — et qui n'emprisonne pas (le X mène à
l'offre réelle). La connexion demande l'adresse D'ABORD puis la méthode : c'est l'architecture
qui accueillera le « code par e-mail » (décision du 28/09 : les deux méthodes, le code en
chemin principal quand son serveur existera) sans redessiner un seul écran.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-MOB-37** | À froid et en anonyme seulement, l'app s'ouvre sur l'atterrissage de marque (« Créer un compte » primaire, « Me connecter », X). Un membre connecté ne le voit jamais ; « passer » vaut la session. Le X mène à Rechercher avec l'offre RÉELLE affichée (recherche large lancée d'office, récapitulatif « Partout · Toutes les dates ») — la preuve de vie, jamais un formulaire vide. |
| **RG-MOB-38** | La connexion est identifier-first : l'adresse d'abord, CONFIRMÉE avant de continuer (une faute de frappe ne part jamais en silence), la méthode ensuite. Tant que le « code par e-mail » n'a pas son serveur, continuer mène au mot de passe, adresse verrouillée et modifiable — aucun écran ne promet un code qui ne viendra pas. |
| **RG-MOB-39** | Un bouton n'est désactivé que si UN SEUL champ visible, à validité évidente en direct, l'explique (une adresse e-mail qui s'allume en tapant). Partout ailleurs le bouton reste actif et NOMME le manquement au tap. Un bouton désactivé est gris neutre ; un bouton qui travaille reste plein mangue avec son animation d'attente. |
| **RG-MOB-40** | Un échec TERMINAL (étape expirée, parcours perdu) s'affiche en écran d'échec dédié — symbole, explication, UN geste de reprise — jamais un code d'erreur brut ni un formulaire muet. |

## Tests d'acceptation

| # | Scénario | Attendu |
|---|---|---|
| MOB59 | Lancement à froid, anonyme | Splash puis l'atterrissage : wordmark, illustration, « Créer un compte » primaire, « Me connecter », X à droite |
| MOB60 | X de l'atterrissage | Rechercher avec les trajets réels DÉJÀ listés, pilule « Partout · Toutes les dates » ; « Modifier » rouvre le formulaire ; revenir sur l'onglet plus tard ne relance rien |
| MOB61 | « Me connecter », adresse en cours de frappe | « Continuer » gris neutre ; il passe mangue dès que l'adresse est valide |
| MOB62 | « Continuer » | La carte de confirmation montre l'adresse ; « Retour » corrige, « Confirmer » ouvre l'étape mot de passe avec l'adresse verrouillée et « Modifier » |
| MOB63 | « Continuer avec e-mail et mot de passe » sans adresse saisie | L'étape mot de passe affiche AUSSI le champ e-mail |
| MOB64 | Envoi en cours (connexion, code, envoi d'e-mail) | Le bouton reste plein mangue, trois points pulsent en vague ; l'écran ne bouge pas d'un pixel |
| MOB65 | Inscription expirée / étape perdue / reset expiré | L'écran d'échec plein écran (X, titre, explication) avec le geste de reprise |
| MOB66 | Mot de passe oublié | « Envoyer le code » gris tant que l'adresse n'est pas valide (même règle que MOB61) |

# Les résultats, la recherche et la fiche trajet · `feat/mobile-results` (A211, A212, A213)

## Le besoin

Un Expéditeur ouvre l'app pour savoir **qui part bientôt sur sa route, et combien ça coûte**.
Trois besoins, dans l'ordre où il les rencontre : voir des trajets **sans rien avoir à lire
d'abord**, pouvoir **changer sa recherche** sans quitter ce qu'il regarde, et ouvrir un trajet
pour **décider**. À cela s'ajoute une exigence de confiance qui n'est pas d'affichage : le
prix annoncé dans la liste doit être le prix qu'on paie.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-MOB-41** | L'autocomplétion de villes de l'app passe par l'API Yamba, jamais par un service tiers appelé depuis l'appareil : **aucune clé tierce ne voyage dans le bundle**. La langue des propositions est celle du COMPTE quand il y en a un, celle de l'appareil sinon (D44). |
| **RG-MOB-42** | Un service de suggestion muet n'est **jamais** présenté comme une absence de résultat : « aucune ville trouvée » parle de la saisie, « suggestions indisponibles » parle du service — et rappelle que la saisie libre reste valide. L'autocomplétion est un confort, jamais un préalable à la recherche. |
| **RG-MOB-43** | Une ville choisie part au serveur en « Ville, Pays » (le libellé qu'il attend) et s'affiche en **ville seule** dans les récapitulatifs. |
| **RG-MOB-44** | Un récapitulatif de recherche dit un **état**, jamais un ordre ni un libellé de champ : une recherche large se nomme (« Partout », « Toutes les dates »). |
| **RG-MOB-45** | **Toute annonce de prix dans une liste porte l'estimation tout compris pour le colis type** (2 kg), à côté du prix au kilo : sous les planchers D16/D32, le prix au kilo sous-estime de 57 % ce que paie l'Expéditeur. C'est une projection indicative — le prix réel est calculé et figé par le serveur (snapshot D17), jamais par le front. |
| **RG-MOB-46** | Un compteur de preuve sociale ne s'affiche qu'au-dessus de son seuil (vues à partir de 15, « Populaire » à 20) : l'absence de badge est neutre, un petit chiffre est négatif. |
| **RG-MOB-47** | Une fiche trajet montre **avant la décision** ce qui la détermine (route, horaires, Voyageur, prix, lieux) et **replie** ce qui se lit après (détail du prix, familles refusées, conditions) ; les familles refusées sont comptées, pas listées. Une seule carte par écran — le prix. |
| **RG-MOB-48** | Un geste qui n'existe pas encore se dit en **pastille discrète**, jamais en bouton proéminent grisé ; une navigation qui n'existe pas ne se promet pas (ni chevron, ni ligne inerte). La place du futur CTA est réservée pour qu'elle ne bouge pas le jour où il arrive. |
| **RG-MOB-49** | Le signalement d'une annonce (D68) est **signé** : un visiteur passe d'abord par la porte d'identité. Motifs fermés, précisions facultatives (≤ 500 caractères), accusé de réception dans la même feuille. |

## Tests d'acceptation

| # | Scénario | Attendu |
|---|---|---|
| MOB67 | Saisie de deux caractères dans « Départ » | Jusqu'à 8 propositions après 220 ms ; nom en gras, contexte dessous ; **aucune clé Google n'est présente dans le bundle** |
| MOB68 | Service de suggestions indisponible (clé serveur absente : 503) | « Suggestions indisponibles — tape la ville, la recherche fonctionne quand même » ; taper « Paris » à la main et valider rend bien des résultats |
| MOB69 | Saisie qui ne correspond à aucune ville | « Aucune ville trouvée » — message DIFFÉRENT de celui du service indisponible |
| MOB70 | Membre connecté dont le compte est en anglais, appareil en français | Les propositions arrivent en **anglais** (la langue du compte l'emporte, D44) |
| MOB71 | Choix d'une ville étrangère (ex. « Orléans, France ») | La recherche rend des résultats (le serveur reçoit « Ville, Pays ») et la pilule récap n'affiche que « Orléans » |
| MOB72 | Ouverture de Explorer sans recherche | Aucun titre générique, aucun sous-titre explicatif ; la pilule dit « Partout » / « Toutes les dates » ; le premier trajet est visible sans défiler |
| MOB73 | Trajet à 3,50 €/kg dans la liste | La carte affiche AUSSI « ≈ 11 € pour 2 kg » ; l'ouverture de la fiche donne la MÊME estimation |
| MOB74 | Trajet avec 5 vues / avec 18 vues / avec 25 vues | Aucun compteur / « 18 vues » / badge « Populaire » |
| MOB75 | Trajet intérieur (Paris → Orléans) vs international | Pas de drapeau sur le trajet intérieur, drapeaux des deux pays sur l'international |
| MOB76 | Pilule récap tapée | La feuille « Modifier la recherche » monte, les résultats restent visibles derrière (floutés) ; « Tout effacer » vide les trois champs |
| MOB77 | Choix d'une date en mode « Je suis flexible » → « Cette semaine » | La pilule nomme le raccourci (« Cette semaine »), jamais ses bornes ; la fenêtre est peinte dans le calendrier ; une fenêtre déjà commencée repart d'aujourd'hui |
| MOB78 | Retour au mode « Date précise » après un raccourci | La fenêtre flexible est OUBLIÉE (le calendrier ne montrerait plus ce qui serait envoyé) |
| MOB79 | Filtre de transport sans aucun trajet | La pastille reste tapable (chemin de sortie) mais s'affiche estompée ; l'état vide est centré et l'en-tête collant reste en place |
| MOB80 | Fiche trajet ouverte | Une seule carte (le prix) ; familles acceptées visibles, refusées comptées et repliées ; aucune ligne « Discuter avec », aucun chevron vers un profil |
| MOB81 | Barre du bas de la fiche | Pastille discrète « Bientôt réservable » — jamais un bouton mangue qui ne mène nulle part |
| MOB82 | « Signaler cette annonce » en visiteur | Porte d'identité d'abord ; après connexion, motifs fermés, envoi, accusé de réception ; un second signalement de la même annonce est refusé (409) avec un message, pas un code |

# Le flux d'atterrissage localisé — côté serveur · `feat/feed-relevance-server` (D80)

## Le besoin

Quand quelqu'un ouvre Yamba, il voit « tous les trajets disponibles » — triés par date de
départ, bêtement. Le besoin validé (dans les mots du fondateur) : « afficher ces résultats
intelligemment comme fait Airbnb — des trajets au départ de sa ville, sinon à proximité, et
ainsi de suite ; jamais une version MVP ». Et le cas du NOUVEAU, sans compte ni historique,
doit être le mieux servi : c'est lui qu'on accueille.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-FEED-01** | Sans tri choisi, les résultats arrivent par PERTINENCE — décidée par le serveur, jamais par l'application. Les trois tris existants (plus tôt, prix, mieux notés) restent au choix. |
| **RG-FEED-02** | La position de l'utilisateur se devine en cascade et se dégrade sans jamais bloquer : position envoyée par l'app (adresse du membre, geste, dernière recherche) → adresse IP résolue CHEZ NOUS (jamais transmise à un tiers, jamais enregistrée) → rien. Aucune demande de GPS à l'ouverture. |
| **RG-FEED-03** | Avec une position : les trajets au départ de la même ville d'abord (< 25 km), puis à proximité (< 100 km, frontières comprises), puis la région (< 300 km, même pays), puis le pays, puis le reste du monde. À distance égale, la qualité départage. |
| **RG-FEED-04** | La qualité d'un trajet : un départ JOUABLE (idéal entre demain et J+7 — pas dans deux heures), de la place restante, la confiance (note, Super Voyageur, vérifications, réservation instantanée — un Voyageur SANS note reçoit un a priori neutre, jamais un zéro), un prix compétitif, la fraîcheur de l'annonce. Les VUES ne comptent jamais (sinon les vus resteraient les vus). |
| **RG-FEED-05** | Un trajet PLEIN descend en fin de liste mais N'EST JAMAIS retiré : un classement change l'ordre, jamais le nombre (ANO-API-11). Le compte affiché ne ment pas. |
| **RG-FEED-06** | Sans aucune position : flux DÉCOUVERTE — les meilleurs trajets, avec au plus 3 d'un même corridor en tête de liste, pour montrer l'étendue de l'offre au nouveau venu. |
| **RG-FEED-07** | Quand l'utilisateur a saisi une ville de départ, sa propre position ne joue plus : la pertinence redevient la qualité seule. |

## Tests d'acceptation

| Fiche | Scénario | Attendu |
|---|---|---|
| FEED01 | Ouverture sans compte, sans position, base géo absente | Des résultats classés par qualité, variés (≤ 3 par corridor en tête), aucun écran vide |
| FEED02 | Position « Douala » envoyée par l'app | Les départs de Douala d'abord, puis Édéa (~55 km), puis Yaoundé (~210 km), puis le reste du Cameroun, puis l'international |
| FEED03 | Un trajet plein au départ de la ville de l'utilisateur | Il apparaît en FIN de liste, jamais absent ; le total affiché est inchangé |
| FEED04 | Un Voyageur tout neuf (aucune note) publie un bon trajet | Sa carte n'est pas enterrée : a priori neutre + bonus fraîcheur |
| FEED05 | Recherche « Paris → tout » | Plus d'anneaux : la qualité seule ordonne les départs de Paris |
| FEED06 | Page 2 du flux (curseur `o:10`) | La page suit, ordre STABLE entre les deux appels ; le même curseur sur le tri prix-au-poids fonctionne aussi (ANO-API-24 close) |
| FEED07 | `sort=nimporte` dans l'URL (lien partagé cassé) | 200, classement par pertinence — jamais un 400 |

# La réservation, page ① — « Le colis » · `feat/mobile-booking-colis` (A214)

## Le besoin

L'Expéditeur doit pouvoir réserver depuis l'app, nativement — ni WebView, ni redirection vers
le site. Le parcours de réservation est le moment où Yamba demande de l'argent : c'est donc
celui où rien ne doit surprendre. Deux exigences portent tout le lot : **on ne découvre jamais
un prix après coup** (le total est visible en permanence, et chaque option annonce ce qu'elle
coûte en euros), et **on ne perd jamais une saisie sans l'avoir demandé**.

La page ① répond à une seule question — *qu'est-ce que tu envoies ?* — parce que le parcours
est découpé en sept pages, une décision par page. Un visiteur sans compte doit pouvoir composer
son colis et voir son prix : on ne demande pas de compte pour regarder un prix.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-MOB-50** | Le parcours de réservation natif compte **sept pages, une décision par page**. La barre du bas est la même partout : le prix à gauche, le geste à droite — de la première page au paiement, elle ne bouge pas. |
| **RG-MOB-51** | Toute option qui change le prix annonce son écart **en euros**, jamais en coefficient interne. Quand une option ne change pas le prix (le plancher l'absorbe), l'interface le **dit** au lieu d'afficher un écart faux. |
| **RG-MOB-52** | La taille sert aussi à dire au Voyageur si le colis **tient dans son bagage** : l'indice l'explique même quand elle ne change rien au prix. |
| **RG-MOB-53** | Le poids se demande **avant** la taille : sans poids, aucun écart de prix n'est calculable. |
| **RG-MOB-54** | Un visiteur anonyme compose son colis et voit son prix. La porte d'identité tombe à l'étape du **destinataire**, pas avant. |
| **RG-MOB-55** | Aucune limite n'est inventée par l'app : familles refusées, forfaits non proposés, kilos restants et plafond par colis (30 kg, CAP-01) viennent du trajet et sont **revérifiés par le serveur** à la création de la réservation. Un trajet qui ne déclare aucune condition **accepte tout** (l'absence n'est pas un refus). |
| **RG-MOB-56** | Le prix affiché est une **projection** : le prix qui engage est celui que le serveur calcule et fige au paiement (snapshot). Une divergence est refusée côté serveur, et rien n'est débité. |
| **RG-MOB-57** | La ligne de frais porte la **commission seule** et s'appelle « Service Yamba ». La prime de garantie est une ligne distincte : prime et commission ne se mélangent jamais (GAR-04). |
| **RG-MOB-58** | Choisir la garantie étendue **ouvre d'office les exclusions** — un lien à cliquer ne « présente » pas des exclusions (GAR-05). |
| **RG-MOB-59** | Le choix des **lieux de rendez-vous** appartient à l'étape « Livraison », pas à la description du colis : un lieu n'est pas une propriété du colis, c'est un rendez-vous avec quelqu'un. |
| **RG-MOB-60** | Quitter le tunnel avec une saisie en cours **demande confirmation** (« Reprendre » par défaut), puis **efface tout** — on repart toujours de zéro — et **propose de garder le trajet en favori**, coché. Si rien n'a été saisi, on sort sans rien demander. |
| **RG-MOB-61** | Un brouillon de réservation appartient à **UN** trajet : ouvrir la réservation d'un autre trajet repart d'un brouillon neuf. |
| **RG-MOB-62** | Dans le tunnel, l'en-tête se tait : pas de notifications, pas de messagerie, pas de CTA concurrent (« Partager un trajet ») — un entonnoir n'a qu'une sortie utile. |

## Tests d'acceptation

| Fiche | Scénario | Attendu |
|---|---|---|
| MOB83 | Depuis la fiche trajet, taper « Réserver » | La page ① s'ouvre sur « Le colis » ; la barre du bas affiche déjà un total réel (colis de référence 2 kg), jamais « 0 € » |
| MOB84 | Un trajet à 3,50 €/kg, poids 1 kg, essayer S puis M puis L | Les trois annoncent le **même** total ; l'indice explique que la taille sert à dire si le colis tient dans le bagage |
| MOB85 | Même trajet, poids 10 kg, essayer S puis M puis L | Chaque taille annonce son écart en **euros** ; seule celle qui coûte plus cher est marquée |
| MOB86 | Trajet dont le Voyageur refuse « Électronique » | La famille est affichée comme refusée et ne peut pas être choisie ; les familles refusées sont repliées derrière une ligne qui les compte |
| MOB87 | Saisir un poids supérieur aux kilos restants du trajet | « Continuer » reste actif, le tap **nomme** ce qui bloque ; aucune réservation n'est tentée |
| MOB88 | Saisir 35 kg | Refusé (plafond 30 kg par colis), message explicite |
| MOB89 | Trajet qui ne propose pas le bagage en soute | Le forfait n'apparaît pas comme une option |
| MOB90 | Visiteur non connecté sur la page ① | Il compose son colis et voit son prix ; aucune demande de connexion |
| MOB91 | Modifier le poids, puis quitter par la croix | Confirmation « Reprendre / Quitter », « Reprendre » par défaut ; si on quitte, la saisie est effacée et le trajet est proposé en favori (coché) |
| MOB92 | Ouvrir la réservation puis ressortir immédiatement sans rien toucher | Aucune confirmation : on sort directement |
| MOB93 | Web — commencer un brouillon sur le trajet A, ouvrir le trajet B dans le même onglet | La réservation du trajet B part **vierge** ; aucun lieu « hérité » du trajet A |
| MOB94 | Web — étape 1 | Elle commence par le colis ; les lieux de rendez-vous sont à l'étape 2 « Livraison », et « Continuer » n'est jamais bloqué par une erreur hors écran |
| MOB95 | Web — choisir la Garantie étendue | Les exclusions s'affichent **immédiatement**, sans clic supplémentaire |
| MOB96 | Web — lire le récapitulatif de prix | Une ligne « Service Yamba » (commission seule) et, si choisie, une ligne de garantie distincte ; le total est juste |
| MOB97 | Web — pendant tout le tunnel | L'en-tête ne propose ni cloche, ni messagerie, ni « Partager un trajet » |

---

# La recette de la page ① — lisibilité, vérité du trajet, et la longueur du tunnel (PR #387)

## Le besoin

Trois retours d'utilisation sur la première page de réservation : une aide contextuelle
illisible sur téléphone, un récapitulatif de trajet qui **affirme du faux** (un avion sur un
voyage en train), et une barre de progression qui annonce sept étapes — assez pour faire
renoncer avant d'avoir commencé.

Derrière le troisième, une question de fond posée par l'utilisateur : *« 7 étapes c'est pas
trop long visuellement ? »* La réponse retenue sépare ce qu'on **découpe** de ce qu'on
**annonce**.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-MOB-63** | Une aide contextuelle ne dépasse JAMAIS la largeur du champ qu'elle explique. Elle reste lisible en entier quel que soit l'écran, et aucune zone de défilement ne peut la couper. |
| **RG-MOB-64** | Le récapitulatif du trajet affiche le mode de transport RÉEL : l'icône et la durée disent « train » pour un train, « bus » pour un bus. Un trajet dont le mode n'est pas renseigné n'en reçoit AUCUN par défaut — il affiche une icône neutre et « {n} h de trajet ». |
| **RG-MOB-65** | Les villes d'un trajet portent le drapeau de leur pays, **partout et toujours** — y compris quand les deux drapeaux sont identiques. Un trajet intérieur se reconnaît alors d'un coup d'œil, et l'Expéditeur qui ne vit pas dans ce pays sait de quel pays on parle. |
| **RG-MOB-66** | Les drapeaux sont décoratifs : un lecteur d'écran annonce les villes et les pays en toutes lettres, jamais « drapeau de… ». |
| **RG-MOB-67** | Le tunnel de réservation annonce QUATRE phases — Colis, Livraison, Engagement, Paiement — les mêmes mots que sur le site. Le nombre d'écrans réels n'est jamais affiché. La barre de progression avance malgré tout à chaque écran. |
| **RG-MOB-68** | Un écran du tunnel pose une seule question ou un seul groupe de questions. On ne fusionne pas deux écrans pour « faire moins d'étapes » : c'est l'annonce qu'on raccourcit, pas le confort. |
| **RG-MOB-69** | La protection du colis est demandée AVANT les photos et les lieux : c'est elle qui rend les photos obligatoires. L'ordre est le même sur le site et dans l'application. |
| **RG-MOB-70** | Deux questions voisines se répondent de la même façon : le contenu et la taille du colis se choisissent par les mêmes pastilles. Aucune illustration ne remplace les mots (« une boîte à chaussures » se lit, ne se devine pas). |

## Tests d'acceptation

| Fiche | Scénario | Attendu |
|---|---|---|
| MOB98 | Téléphone — étape 1, toucher le « ⓘ » du champ Poids | L'aide s'affiche **en entier**, sous le champ, sans être coupée à gauche ni à droite |
| MOB99 | Téléphone — étape 1 | Les champs Poids et Valeur occupent chacun **toute la largeur** ; les raccourcis de poids tiennent sur la ligne |
| MOB100 | Réserver sur un trajet en TRAIN, lire « Trajet sélectionné » | Une icône de train, et « Direct, 1 h **de train** » — jamais « de vol » |
| MOB101 | Réserver sur un trajet dont le mode n'est pas renseigné | Une icône neutre et « 1 h **de trajet** » : aucun mode n'est inventé |
| MOB102 | Réserver sur Paris → Orléans (trajet intérieur) | « 🇫🇷 Paris → 🇫🇷 Orléans » : les deux drapeaux sont affichés |
| MOB103 | Lire le récapitulatif avec un lecteur d'écran | Les villes et pays sont annoncés en toutes lettres ; aucun « drapeau de la France » |
| MOB104 | Application — ouvrir la réservation | L'en-tête annonce « Colis · Livraison · Engagement · Paiement », la phase en cours en mangue. **Nulle part** le chiffre 7 |
| MOB105 | Application — passer d'un écran au suivant | La barre de progression avance visiblement, alors que la phase annoncée n'a pas changé |
| MOB106 | Application — lecteur d'écran sur la barre de progression | « Colis, étape 1 **sur 4** » |
| MOB107 | Application — étape ① | Le titre « Décris ton colis » et son sous-titre sont dans le contenu, pas dans la barre du haut |
| MOB108 | Application — étape ①, section Taille | Trois pastilles « S une boîte à chaussures / M un sac à dos / L une demi-valise », sans icône ni cadre ; seule celle qui coûte plus cher porte un prix |
| MOB109 | Application — les familles refusées | La ligne repliée **nomme le Voyageur** : « 6 familles refusées par Marven » |

---

# Le prix au poids facturé — ce que ça pèse, la place que ça prend, ou le minimum du trajet (PR #388, D81)

## Le besoin

Un constat de recette : *« poids ET taille, pour 0,75 € d'écart ? »*. La vérification a
montré pire que l'anecdote — **sur le colis le plus courant, la taille ne changeait rien du
tout**. À 3,50 €/kg, un colis d'1 kg coûtait 11 € en S, 11 € en M et 11 € en L : le prix
minimum de 8 € avalait le coefficient de taille. On posait donc une question décorative.

Second constat, invisible pour l'Expéditeur mais coûteux pour le Voyageur : la **place**
occupée par un colis n'était jamais décomptée de sa capacité. Dix colis « demi-valise » d'un
kilo comptaient pour dix kilos, et le bagage était plein bien avant que le compteur ne le
dise.

La correction poursuit un objectif simple : que la taille demandée ait une conséquence
vraie, et que le Voyageur soit payé pour la place qu'il cède.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-P-28** | Le transport d'un colis se calcule sur son **poids facturé** : le plus grand des trois — son poids réel, le minimum du trajet, ou le minimum de sa taille. Aucun coefficient ne s'applique par-dessus. |
| **RG-P-29** | Le minimum du trajet s'exprime en **kilos** (2,3 kg), jamais en euros. Il se multiplie donc par le tarif du Voyageur : un corridor cher a mécaniquement un minimum plus élevé, sans qu'aucun réglage par corridor n'existe. |
| **RG-P-30** | Chaque taille porte un poids facturé minimum : **S aucun, M 3 kg, L 6 kg**. S est le gabarit de référence et ne paie que son poids et le minimum du trajet — un petit objet de valeur (bague, lunettes, téléphone) n'est jamais surtaxé pour sa taille. |
| **RG-P-31** | La **capacité** du Voyageur se décompte sur le poids FACTURÉ, pas sur le poids déclaré : un colis L d'1 kg réserve 6 kg, c'est-à-dire la place qu'il occupe réellement. Un bagage entier réserve sa franchise (23 ou 12 kg). |
| **RG-P-32** | Le devis indique toujours **pourquoi** le poids facturé diffère du poids déclaré : parce que le minimum du trajet s'applique, ou parce que la taille choisie impose le sien. Jamais un simple « minimum appliqué ». |
| **RG-P-33** | Les résultats de recherche annoncent le prix pour le **poids saisi, taille S** — le plus bas possible. Le devis du tunnel peut être plus élevé si l'Expéditeur choisit M ou L, jamais plus bas que l'annonce. |
| **RG-P-34** | Le prix comparable qui sert à trier les trajets est celui du colis de référence (2 kg), facturé au minimum du trajet comme n'importe quel colis. Deux corridors bon marché ne sont plus confondus par un plancher commun. |
| **RG-P-35** | Un changement de paramètre de prix n'est **jamais rétroactif** : une réservation déjà faite garde le prix figé à sa création, calculé avec les règles en vigueur ce jour-là. |

## Tests d'acceptation

| Fiche | Scénario | Attendu |
|---|---|---|
| PRX01 | Trajet à 3,50 €/kg — réserver 1 kg en S, puis en M, puis en L | **Trois totaux différents** (2,3 kg, 3 kg et 6 kg facturés). La taille a enfin une conséquence |
| PRX02 | Trajet à 3,50 €/kg — réserver 1 kg en S | Total **11,05 €** : la continuité avec l'ancien prix (11 €) est tenue à cinq centimes près |
| PRX03 | Trajet à 12 €/kg — réserver 0,3 kg en S | Transport **27,60 €** : le minimum suit le corridor, sans réglage dédié |
| PRX04 | Réserver une bague de 50 g en S sur un corridor cher | Facturée au minimum du trajet seulement — **aucun** supplément de taille |
| PRX05 | Réserver 2,5 kg en L, famille à +20 % | Facturé 6 kg, et le supplément de famille s'applique **sur le poids facturé** |
| PRX06 | Réserver 7 kg en S, M puis L | Les trois donnent le même prix : le colis pèse déjà plus que tous les minimums, et l'aide le **dit** |
| PRX07 | Trajet de 15 kg de capacité — réserver un colis L d'1 kg | La capacité restante baisse de **6 kg**, pas d'1 kg |
| PRX08 | Enchaîner des colis L d'1 kg sur un trajet de 15 kg | Le trajet se déclare complet après le 2ᵉ (12 kg réservés) et refuse le 3ᵉ |
| PRX09 | Réserver un bagage en soute | 23 kg réservés, prix au forfait du Voyageur — ni poids ni taille demandés |
| PRX10 | Lire le récapitulatif d'un colis de 1 kg en M | « Taille M : facturée 3 kg minimum — c'est la place qu'elle prend » |
| PRX11 | Lire le récapitulatif d'un colis de 0,2 kg en S | « Facturé au minimum du trajet : 2,3 kg » |
| PRX12 | Chercher des trajets avec un poids de 1 kg, puis ouvrir la réservation en S | Le prix du tunnel est **identique** à celui annoncé dans les résultats |
| PRX13 | Même recherche, puis choisir la taille L | Le prix du tunnel est **plus élevé** que celui annoncé — jamais plus bas |
| PRX14 | Admin — ouvrir les paramètres de prix | Les quatre réglages « Plancher de facturation » et « Poids minimum S/M/L » sont présents ; aucun coefficient de taille |
| PRX15 | Admin — saisir un poids minimum S supérieur à celui de M | Refus avec le message « Les poids minimum de taille doivent respecter S ≤ M ≤ L » ; rien n'est enregistré |
| PRX16 | Admin — modifier le plancher, puis ouvrir une réservation déjà payée | Son prix est **inchangé** : la photographie n'est jamais recalculée |

---

# La porte d'identité : au-dessus du trajet, jamais sur une page vide (PR #389)

## Le besoin

Un visiteur qui arrive directement sur l'adresse de réservation — lien partagé, favori,
retour arrière après déconnexion, ou session expirée en cours de tunnel — tombait sur une
page entière « Connecte-toi pour réserver », sans aucun contexte : ni le trajet, ni le prix,
ni le Voyageur. Un écran vide avec deux boutons, au moment précis où il faut inspirer
confiance.

Partout ailleurs sur le site (favoris, alertes, suivre un Voyageur), la demande de connexion
s'ouvre **par-dessus** la page en cours, qui reste visible derrière. La réservation était la
seule exception, et elle portait justement l'engagement le plus fort.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-C-22** | La demande de connexion s'ouvre TOUJOURS par-dessus une page qui reste visible. Aucun parcours ne conduit à un écran de connexion vide et sans contexte. |
| **RG-C-23** | Un visiteur qui ouvre directement l'adresse de réservation est ramené sur la fiche du trajet, avec la demande de connexion ouverte dessus : il voit ce qu'il allait réserver pendant qu'on lui demande qui il est. |
| **RG-C-24** | Après connexion, le visiteur repart exactement là où il allait — la réservation de CE trajet — quel que soit le chemin par lequel la demande s'est ouverte. |
| **RG-C-25** | Fermer la demande de connexion ramène sur la fiche du trajet, et l'adresse redevient celle d'une fiche ordinaire : partageable, et dont le bouton « retour » ne rouvre pas la demande. |

## Tests d'acceptation

| Fiche | Scénario | Attendu |
|---|---|---|
| MOB110 | Déconnecté — coller l'adresse `/trips/:id/book` dans le navigateur | La **fiche du trajet** s'affiche, avec la demande de connexion **par-dessus**. Jamais une page vide |
| MOB111 | Même scénario, puis fermer la demande | On reste sur la fiche du trajet ; l'adresse ne contient plus de paramètre d'authentification |
| MOB112 | Même scénario, fermer, puis cliquer « retour » du navigateur | La demande **ne se rouvre pas** |
| MOB113 | Même scénario, puis se connecter | On arrive **directement dans la réservation** de ce trajet |
| MOB114 | Déconnecté — ouvrir la fiche trajet et cliquer « Réserver » | Même demande, même apparence, même retour après connexion que par le chemin direct |
| MOB115 | Sur un écran large comme sur un téléphone | **Une seule** demande s'affiche — jamais deux superposées |
| MOB116 | Connecté — ouvrir l'adresse de réservation | La réservation s'ouvre normalement : aucune redirection, aucun passage par la fiche |
| MOB117 | Session qui expire pendant la réservation, puis recharger la page | Retour sur la fiche du trajet avec la demande de connexion ; les informations saisies ne sont pas affichées à un inconnu |

---

# Le colis se compose dans un seul objet (PR à venir)

## Le besoin

Retour d'usage sur la première page de réservation : « le champ poids et taille, c'est pas
sexy ». Derrière la formule, un vrai défaut d'usage — la page posait quatre questions en
quatre rangées identiques, sans hiérarchie et sans rien à manipuler.

Et un défaut de fond : le poids et la taille **servent au même calcul** (le prix se fait sur
le plus grand des trois : le poids réel, le minimum du trajet, le minimum de la taille) mais
étaient posés comme deux questions indépendantes. L'Expéditeur choisissait un poids, puis
une taille, et le prix changeait sans explication visible.

Enfin, un défaut mécanique mesurable : sur téléphone, toucher le champ de poids faisait
monter le clavier, qui recouvrait la barre du prix — on modifiait le poids sans jamais voir
l'effet sur le total.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-MOB-71** | Le poids et la taille se décident dans un **seul bloc** : ce sont deux faces de la même question, « combien ça pèse, et quelle place ça prend ». |
| **RG-MOB-72** | Le poids se règle par **pas** (un demi-kilo sous 5 kg, un kilo au-dessus), sans clavier. Toucher la valeur permet quand même de la saisir directement. Le total reste visible pendant tout le réglage. |
| **RG-MOB-73** | Le pas ne laisse jamais sortir des limites : il s'arrête au maximum par colis et à la place restante sur le trajet. Le bouton correspondant devient inactif plutôt que de disparaître. |
| **RG-MOB-74** | La place restante est une **barre qui se remplit**, pas une note en bas. Elle se remplit de la place RÉELLEMENT réservée — celle qu'on facture — et prévient visuellement avant que la limite soit atteinte. |
| **RG-MOB-75** | Les trois tailles se présentent **à l'échelle**, alignées sur une ligne commune : on voit la différence de gabarit avant de lire les mots. Aucune illustration décorative. |
| **RG-MOB-76** | Quand le poids facturé diffère du poids saisi, la page **dit pourquoi** : parce que le minimum du trajet s'applique, ou parce que la taille choisie impose le sien. L'explication est au contact de la décision, pas dans une aide au-dessus. |
| **RG-MOB-77** | La valeur du contenu n'est pas posée à côté du poids : elle ne fait pas le prix du transport, elle fixe le plafond d'indemnisation. Elle est posée **juste avant** le choix de la protection. |

## Tests d'acceptation

| Fiche | Scénario | Attendu |
|---|---|---|
| MOB118 | Étape ① — régler le poids avec ⊖ et ⊕ | Le total en bas de l'écran **reste visible** et change à chaque appui ; aucun clavier n'apparaît |
| MOB119 | Toucher la valeur du poids | Le clavier s'ouvre et la valeur est modifiable directement |
| MOB120 | Appuyer sur ⊖ jusqu'en bas | Le bouton devient inactif au plus petit poids accepté — il ne disparaît pas |
| MOB121 | Appuyer sur ⊕ sur un trajet où il reste 3 kg | Le bouton devient inactif à 3 kg : on ne peut pas réserver plus que la place disponible |
| MOB122 | Régler 2,5 kg puis 3 kg | La valeur affichée est **« 3 »**, jamais « 2.9000000000000004 » |
| MOB123 | Choisir la taille L avec un colis d'1 kg | La barre de place restante se remplit de **6 kg**, pas d'1 kg : c'est la place réellement prise |
| MOB124 | Approcher la limite de place | La barre change de couleur **avant** que la limite soit atteinte |
| MOB125 | Regarder les trois tailles | Trois rectangles de tailles **différentes et proportionnées**, posés sur la même ligne — la différence se voit avant de se lire |
| MOB126 | Colis d'1 kg en taille M | La page affiche « Facturé 3 kg — la place que prend un colis M » |
| MOB127 | Colis de 0,2 kg en taille S | La page affiche « Facturé 2,3 kg — le minimum de ce trajet » |
| MOB128 | Colis de 8 kg en taille S | Aucune explication de poids facturé : le poids réel suffit, rien à justifier |
| MOB129 | Web — chercher la valeur du contenu | Elle est posée **juste avant** le choix de la protection, plus à côté du poids |
| MOB130 | Web — saisir 31 kg | Le message d'erreur annonce le maximum réel, dérivé du même réglage que la limite du pas |

## Révision du 21/10 — une règle en supersède une autre

| Règle | Énoncé |
|---|---|
| **RG-MOB-78** *(supersède RG-MOB-74)* | La place restante s'annonce par une **phrase qui donne le chiffre** (« 3 kg restants sur ce trajet »), et non par une barre. Elle change de couleur avant que la limite soit atteinte. Une phrase donne le nombre, se lit sans décoder une proportion, et reste compréhensible pour un lecteur d'écran. |
| **RG-MOB-79** | Un choix dans une liste se fait sur **toute la ligne**, pas seulement sur sa pastille : la zone touchable couvre le libellé, l'illustration et le sélecteur. |

| Fiche | Scénario | Attendu |
|---|---|---|
| MOB131 | Étape ① — regarder la place restante | Une **phrase** qui donne le nombre de kilos restants ; aucune barre à interpréter |
| MOB132 | Régler un poids qui approche la limite du trajet | La phrase passe en mangue **avant** que la limite soit atteinte |
| MOB133 | Choisir une taille en touchant le libellé (pas la pastille) | La taille est sélectionnée : toute la ligne est la cible |
| MOB134 | Comparer les trois tailles | Les trois silhouettes partagent le **même bord gauche** : la différence de gabarit se voit en descendant la liste |

| Règle | Énoncé |
|---|---|
| **RG-MOB-80** *(supersède RG-MOB-75)* | Les tailles se présentent par leurs **mots** — un repère (S / M / L) et un objet familier — sans illustration. Une image ne se justifie que si elle ajoute ce que le texte ne peut pas dire **dans la disposition où elle vit** ; empilée en liste, une silhouette n'est plus comparable à ses voisines. |

| Règle | Énoncé |
|---|---|
| **RG-MOB-81** | La réservation part toujours sur un produit que le trajet propose RÉELLEMENT. Quand un trajet n'offre qu'une possibilité, elle est choisie d'office — on ne laisse jamais la réservation commencer sur un produit inexistant. |
| **RG-MOB-82** | Un trajet qui ne propose ni envoi au kilo ni forfait bagage n'ouvre pas de formulaire : il s'annonce comme non réservable. |
| **RG-MOB-83** | Quand le prix ne peut pas être calculé, l'application **dit pourquoi** (« Ce trajet ne propose pas d'envoi au kilo », « Indique un poids pour voir le prix ») et ne réclame jamais une information déjà fournie. |

| Fiche | Scénario | Attendu |
|---|---|---|
| MOB135 | Ouvrir la réservation d'un trajet qui ne propose **qu'un bagage en soute** | Le bagage est sélectionné d'office ; aucun formulaire de colis, et un prix s'affiche |
| MOB136 | Ouvrir la réservation d'un trajet sans aucune offre | Écran « ce trajet n'est plus disponible » — pas de formulaire vide |
| MOB137 | Un prix ne peut pas être calculé | La barre du bas **nomme la cause** ; elle ne demande jamais un poids déjà saisi |

# Le tunnel natif va jusqu'au paiement (PR #391, A218)

## Le besoin

Un Expéditeur sur téléphone doit pouvoir aller du trajet jusqu'à la demande envoyée **sans
jamais quitter l'app**. Jusqu'ici le parcours natif s'arrêtait avant l'argent : le dernier
écran annonçait le paiement au lieu de le proposer.

Le besoin derrière le besoin, lui, est une question de confiance : au moment de payer, un
membre veut savoir **ce qu'il paie**, **quand il est débité**, et **ce qui se passe s'il ne
se passe rien**. Les trois réponses doivent être à l'écran, pas dans une FAQ.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-MOB-84** | Le détail du prix affiché à l'écran de paiement est celui **rendu par le serveur** avec l'autorisation, jamais le calcul local. Le calcul local ne sert qu'à annoncer un total en cours de parcours et à permettre au serveur de refuser une divergence. |
| **RG-MOB-85** | Les photos déclarées sont téléversées **avant** toute empreinte bancaire. Un échec de téléversement arrête le parcours sans qu'aucune autorisation n'ait été posée, et le dit (« rien n'a été débité »). |
| **RG-MOB-86** | Une photo déjà téléversée n'est jamais renvoyée une seconde fois, même après un refus métier et un réessai. |
| **RG-MOB-87** | L'écran de paiement annonce explicitement que **rien n'est débité maintenant** : le montant est autorisé, le débit a lieu quand le Voyageur accepte, sous 24 h. |
| **RG-MOB-88** | Quand le paiement par carte n'est pas disponible sur l'appareil, l'app **le dit** et conserve la saisie. Elle ne masque pas le moyen de paiement, ne propose aucun contournement, et ne renvoie jamais vers le site. |
| **RG-MOB-89** | Fermer la feuille de paiement est une **annulation**, pas un échec : le message le distingue et aucune demande n'est créée. |
| **RG-MOB-90** | Une divergence de prix constatée par le serveur relit le trajet et les paramètres de plateforme avant de proposer un nouvel essai : l'Expéditeur ne peut pas réessayer sur un calcul périmé. |
| **RG-MOB-91** | Une demande envoyée ne se re-paie pas : le parcours est dépilé derrière la confirmation, et aucun retour ne ramène sur l'écran de paiement. |
| **RG-MOB-92** | La confirmation énonce le montant autorisé, une référence citable, l'échéance de réponse, la suite du parcours, **et ce qui se passe en cas de refus ou de silence** (l'autorisation tombe, rien n'est payé). |
| **RG-MOB-93** | Un poids affiché dans une phrase suit la locale du membre : « 2,3 kg » en français, « 2.3 kg » en anglais. Aucun nombre n'est interpolé brut dans un message. |
| **RG-MOB-94** | Aucune chaîne visible n'emploie le mot « deal » : c'est un mot de code. Le compte d'un Voyageur se dit en **colis transportés** (A144). |
| **RG-MOB-95** | Un lien vers un document contractuel n'emporte **jamais** son acceptation : ouvrir les CGV depuis la case d'acceptation ne coche pas la case, et n'efface pas la saisie en cours. |

## Tests d'acceptation

| Fiche | Scénario | Attendu |
|---|---|---|
| MOB138 | Arriver à l'écran ⑦ avec le fournisseur FAKE, appuyer sur « Payer » | Les photos montent, la demande est créée, la confirmation s'affiche avec le montant et la référence |
| MOB139 | Même parcours, revenir en arrière depuis la confirmation | On sort de la réservation ; on ne revient jamais sur l'engagement ni sur le paiement |
| MOB140 | Couper le réseau pendant le téléversement d'une photo | Message « rien n'a été débité » ; aucune autorisation n'a été posée |
| MOB141 | Réessayer après ce refus, réseau rétabli | Les photos déjà montées ne repartent pas ; la demande se crée |
| MOB142 | Le Voyageur modifie son prix pendant le parcours | Refus « le prix a changé » ; le trajet est relu ; le nouvel essai porte le bon total |
| MOB143 | Appareil sans module de paiement natif (Expo Go), fournisseur STRIPE | L'écran annonce que la carte n'est pas disponible dans cette version et garde la saisie |
| MOB144 | Ouvrir la feuille Stripe puis la fermer | « Paiement abandonné. Rien n'a été débité. » — aucune demande créée |
| MOB145 | Lire un colis facturé 2,3 kg en français | « Facturé 2,3 kg » — virgule, jamais point. En anglais : « 2.3 kg » |
| MOB146 | Ouvrir les CGV depuis la case d'acceptation (web) | Le document s'ouvre dans un nouvel onglet, la case **reste décochée**, le brouillon est intact |
| MOB147 | Lire la note d'un Voyageur sur le récapitulatif de réservation | « 12 colis transportés » — le mot « deal » n'apparaît nulle part |

## Complément — la porte d'identité du tunnel (A219)

| Règle | Énoncé |
|---|---|
| **RG-MOB-96** | La demande d'identité se fait **à l'entrée** du tunnel de réservation, jamais au paiement. Un visiteur sans session qui touche « Réserver » voit la feuille de connexion, pas la première étape. |
| **RG-MOB-97** | Après une connexion ouverte depuis « Réserver », le parcours **reprend de lui-même** : le membre n'a pas à retrouver son geste. |
| **RG-MOB-98** | Une session qui meurt **pendant** le parcours ne détruit pas la saisie : l'écran propose de se reconnecter, et l'autorisation repart seule au retour. |
| **RG-MOB-99** | Les refus d'identité du serveur (jeton absent, expiré, session révoquée) disent **une seule chose** au membre : reconnecte-toi. Leur distinction reste technique. |

| Fiche | Scénario | Attendu |
|---|---|---|
| MOB148 | Visiteur anonyme, toucher « Réserver » sur un trajet | La feuille de connexion s'ouvre ; aucune étape du tunnel n'est poussée |
| MOB149 | Se connecter depuis cette feuille | La feuille se referme et l'écran ① s'ouvre **tout seul**, sur le bon trajet |
| MOB150 | Fermer la feuille sans se connecter, puis quitter la fiche trajet, puis se connecter ailleurs | Aucun tunnel ne s'ouvre : l'attente appartenait à l'écran quitté |
| MOB151 | Session expirée entre l'écran ⑥ et l'écran ⑦ | L'écran propose « Se connecter » (pas « Réessayer ») ; au retour l'autorisation repart seule et la saisie est intacte |
| MOB152 | L'autorisation échoue | La carte « Ce que tu paies » montre le total, **jamais** « Préparation du paiement… » |

## Complément — le fournisseur de paiement (A220)

| Règle | Énoncé |
|---|---|
| **RG-MOB-100** | Le fournisseur de paiement se déclare explicitement (`PAYMENT_PROVIDER`). À défaut, la présence d'une clé secrète Stripe décide — le comportement historique est inchangé. |
| **RG-MOB-101** | Le fournisseur simulé est **refusé en production**, qu'il soit déduit ou demandé explicitement. Aucune configuration ne permet d'encaisser pour de faux en production. |
| **RG-MOB-102** | Demander Stripe sans clé secrète **empêche le démarrage** : jamais de repli silencieux vers le simulé. |

| Fiche | Scénario | Attendu |
|---|---|---|
| MOB153 | `PAYMENT_PROVIDER=fake` avec une clé Stripe présente, hors production | Fournisseur simulé ; le parcours mobile va jusqu'à la demande créée |
| MOB154 | `PAYMENT_PROVIDER=fake` en production | Le service refuse de démarrer, en nommant la règle |
| MOB155 | `PAYMENT_PROVIDER=stripe` sans clé secrète | Le service refuse de démarrer |
| MOB156 | `PAYMENT_PROVIDER` vide ou inconnu | Comportement d'avant : la clé décide |

---

# Les vrais moyens de paiement : par quel bout on commence (PR à venir, D82)

## Le besoin

Un Expéditeur doit pouvoir payer **comme il paie partout ailleurs** : carte, Klarna,
PayPal, et le portefeuille de son téléphone (Apple Pay sur iPhone, Google Pay sur Android).
Aujourd'hui, aucune feuille de paiement réelle ne s'ouvre : le parcours ne se termine
qu'avec un fournisseur simulé, réservé au poste de développement.

Le besoin derrière le besoin est une question de confiance commerciale : **un moyen de
paiement absent est une vente perdue**, et un parcours d'argent qu'on ne peut essayer qu'en
contournant l'outillage n'est essayé par personne. D'où la doctrine du dépôt : Yamba n'est
jamais un MVP.

Deux contraintes de réalité commandent l'ordre des travaux, et aucune n'est technique :

- **Apple Pay sur le web** exige un domaine HTTPS vérifié auprès d'Apple. Rien n'étant
  déployé, le bouton **ne peut pas** s'afficher. Dans l'app, il n'exige aucun domaine.
- **Klarna et PayPal en argent réel** exigent une entreprise vérifiée, des versements
  Connect ouverts, et la validation de leurs équipes — plusieurs jours, hors de notre main.
  En **mode test**, leurs **vraies** feuilles s'ouvrent avec des comptes de démonstration :
  le parcours est intégralement réel, aucun euro ne bouge.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-MOB-103** | La liste des moyens de paiement proposés est décidée par le **compte Stripe**, jamais par le code. Activer Klarna ou PayPal ne demande aucune livraison applicative. |
| **RG-MOB-104** | Un moyen de paiement incompatible avec l'empreinte différée (autorisation maintenant, débit à l'acceptation) **n'est pas proposé** : le filtrage est fait par le fournisseur, pas par une liste à maintenir. |
| **RG-MOB-105** | Le passage de la recette à l'argent réel **ne change aucun comportement visible** : mêmes écrans, mêmes refus, mêmes messages. Seuls les identifiants du compte changent. |
| **RG-MOB-106** | Les portefeuilles (Apple Pay, Google Pay) sont proposés **dans l'application**. Leur absence sur le site n'est pas un défaut tant qu'aucun domaine n'est vérifié : le site propose la carte, Klarna et PayPal. |
| **RG-MOB-107** | Apple Pay n'apparaît que sur iOS, Google Pay que sur Android : un portefeuille n'est jamais annoncé sur un appareil qui ne peut pas l'ouvrir. |
| **RG-MOB-108** | Rien n'est débité au paiement, quel que soit le moyen choisi : l'empreinte est posée, le débit a lieu à l'acceptation du Voyageur, sous 24 h (règle inchangée, D31/D39). Tous les moyens retenus tiennent cette fenêtre. |
| **RG-MOB-109** | Un moyen de paiement qui emmène le membre **hors de l'app ou hors de la page** (Klarna, PayPal) doit le ramener au même endroit, saisie intacte. Un retour perdu ne crée jamais de demande, et ne laisse jamais une empreinte vivante sans réservation. |
| **RG-MOB-110** | Le paiement fractionné (Klarna) n'a de sens que sur un montant où il en a : sous 30 €, il est proposé parce que le compte l'autorise, pas parce qu'il sert le membre. Le retirer est une décision commerciale, jamais technique. |

## Tests d'acceptation

| Fiche | Scénario | Attendu |
|---|---|---|
| MOB157 | Recette en Expo Go après l'installation du build de développement | `npx nx start @yamba-app/mobile` ouvre **toujours** Expo Go : le code se scanne, l'app charge |
| MOB158 | Lancer le mode build natif | `npm run start-dev-client` depuis `apps/mobile` : Metro annonce un *development build* |
| MOB159 | Build Android de développement | `npx eas build --platform android --profile development` rend un APK installable sur un téléphone réel |
| MOB160 | Google Pay sur un émulateur Android | Non testable : le portefeuille n'existe que sur un appareil physique (ce n'est pas un défaut de l'app) |
| MOB161 | Apple Pay avant l'ouverture du compte Apple | Absent de la feuille — aucun identifiant marchand n'est déclaré, et aucun message ne le promet |
| MOB162 | Payer par carte sans clé publiable dans le `.env` racine | L'écran annonce que le paiement n'est pas disponible et **garde la saisie** (RG-MOB-88) |
| MOB163 | Activer Klarna au Dashboard Stripe, relancer le parcours | Klarna apparaît dans la feuille **sans aucune livraison de code** |
| MOB164 | Payer en Klarna puis abandonner sur la page Klarna | Aucune demande créée, aucune empreinte vivante laissée sans réservation |
| MOB165 | Passer du mode test à l'argent réel | Seuls les identifiants changent ; aucun écran, aucun refus, aucun message ne diffère |

---

# Attendre n'est pas échouer, et l'argent retenu pour rien se rend (PR à venir, D82 7A/8A/9A)

## Le besoin

Deux situations que seuls les moyens de paiement à **redirection** (Klarna, PayPal) font
apparaître, et qui touchent toutes les deux à l'argent du membre.

**La première est une question de vérité à l'écran.** Un Expéditeur revient de sa banque,
le paiement est accepté, mais l'empreinte n'a pas fini de se poser. Jusqu'ici l'app lui
disait « le paiement n'a pas été autorisé » : un mensonge, qui l'invite à tout recommencer —
et donc, au mieux, à payer une deuxième fois son attention, au pire à abandonner une demande
qui était valide.

**La seconde est une question d'argent.** Un Expéditeur part payer chez Klarna et ne revient
pas. L'autorisation reste vivante sur son moyen de paiement : jusqu'à **7 jours** sur une
carte, **28 jours** chez Klarna. Il n'a pas de réservation, personne ne le sait, et c'est sur
son relevé qu'il le découvre. Un marketplace qui retient de l'argent sans contrepartie, même
par oubli technique, perd la confiance qu'il met des mois à construire.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-MOB-111** | Une empreinte **en cours de pose** n'est pas un échec de paiement. L'app l'annonce comme une attente, conserve toute la saisie, et envoie la demande dès que l'empreinte est confirmée — sans aucun geste du membre. |
| **RG-MOB-112** | Un membre n'est **jamais** invité à payer une seconde fois parce que le premier paiement était « en cours ». Une seule empreinte par demande, toujours. |
| **RG-MOB-113** | L'attente est **bornée** : passé trois tentatives, l'app dit ce qui se passe au lieu de tourner indéfiniment — et garde la saisie intacte. |
| **RG-MOB-114** | L'invariant ne bouge pas : **aucune réservation n'est créée sans empreinte réellement posée**, et l'état de l'empreinte est lu chez le fournisseur de paiement, jamais annoncé par le client. |
| **RG-MOB-115** | Une empreinte posée que personne n'a transformée en réservation est **libérée d'elle-même** après un délai de grâce. On ne retient pas l'argent d'un membre qui n'a rien réservé. |
| **RG-MOB-116** | Ce ménage ne touche **que** les empreintes de Yamba : une autorisation qui ne porte pas nos références de réservation n'est jamais annulée, quel que soit son âge. |
| **RG-MOB-117** | Le délai de grâce protège le membre qui paie encore : une empreinte récente n'est jamais annulée, même sans réservation. |
| **RG-MOB-118** | Un motif d'échec de paiement (« carte refusée », nom de la banque, adresse) reste **interne** : il part dans les journaux d'exploitation, jamais à l'écran. |

## Tests d'acceptation

| Fiche | Scénario | Attendu |
|---|---|---|
| MOB166 | Payer par Klarna et revenir dans l'app avant la confirmation bancaire | Message d'ATTENTE (pas d'échec) ; la demande part seule dès confirmation ; aucune saisie à refaire |
| MOB167 | Même cas, la confirmation n'arrive pas après trois tentatives | L'app le dit, garde la saisie, et n'a posé qu'UNE empreinte |
| MOB168 | Empreinte annulée par la banque, puis tentative de création | Refus terminal : il faut repasser par le paiement |
| MOB169 | Empreinte déjà débitée (anomalie), puis tentative de création | Refus : une empreinte capturée ne devient pas une réservation |
| MOB170 | Partir payer chez Klarna et ne jamais revenir | Au bout du délai de grâce, l'autorisation est annulée : plus rien n'est retenu |
| MOB171 | Une réservation (même annulée) porte l'empreinte | L'empreinte n'est PAS annulée par le ménage : son sort suit la réservation |
| MOB172 | Une empreinte d'une autre application sur le même compte de paiement | Jamais annulée, quel que soit son âge |
| MOB173 | Un membre au milieu de son paiement pendant une passe de ménage | Son empreinte est épargnée (délai de grâce) |
| MOB174 | Échec de paiement avec motif bancaire | Le motif est journalisé ; l'écran reste sur un message générique |

## Complément — le retour de redirection (D82 7A)

| Règle | Énoncé |
|---|---|
| **RG-MOB-119** | Revenir d'un paiement par redirection ne fait **jamais** payer deux fois : l'autorisation déjà posée est reprise, jamais remplacée par une nouvelle. |
| **RG-MOB-120** | Les photos déjà envoyées au retour d'une redirection **restent attachées** à la demande : le membre ne les reprend pas, et elles ne sont pas perdues. |
| **RG-MOB-121** | Un retour de paiement **refusé par la banque** ne crée aucune demande : le message le dit, la saisie reste intacte, et le membre peut repayer. |
| **RG-MOB-122** | Un retour qui ne correspond pas au paiement attendu (onglet recyclé, adresse recopiée) **ne déclenche rien**. |
| **RG-MOB-123** | Pendant la reprise, l'écran est visiblement occupé et le bouton inerte : la page ne paraît jamais morte. |
| **RG-MOB-124** | Une reprise qui échoue **ne condamne pas l'écran** : le membre peut relancer un paiement. |
| **RG-MOB-125** | L'adresse de la page est nettoyée des paramètres laissés par le paiement, **secret de paiement compris**. |
| **RG-MOB-126** | Les portefeuilles n'apparaissent que là où ils existent : Google Pay sur Android, Apple Pay sur iOS **et seulement** quand le compte marchand Apple est en place. Aucun bouton n'est promis sans être ouvrable. |

| Fiche | Scénario | Attendu |
|---|---|---|
| MOB175 | Payer par Klarna sur le site, revenir après validation | La demande est créée avec les **mêmes** photos et la **même** autorisation ; aucune seconde empreinte |
| MOB176 | Même parcours, paiement refusé par la banque | Aucune demande ; message d'échec ; brouillon et étape intacts ; on peut repayer |
| MOB177 | Revenir avec une adresse recopiée d'un autre paiement | Rien ne se déclenche ; l'écran reste utilisable |
| MOB178 | Fermer l'onglet puis rouvrir le tunnel | Aucun dossier d'attente (il meurt avec l'onglet) : parcours normal |
| MOB179 | Revenir plus de 30 minutes après | Le dossier d'attente est périmé : parcours normal, et l'autorisation oubliée est libérée (MOB170) |
| MOB180 | Observer l'adresse après un retour | Plus de paramètre de paiement, secret compris |
| MOB181 | Payer par carte (sans redirection) sur le site | Comportement inchangé : on reste sur la page, rien ne clignote |
| MOB182 | Ouvrir la feuille sur Android (build de développement) | Google Pay est proposé ; Apple Pay est absent |
| MOB183 | Ouvrir la feuille sur iOS sans compte marchand Apple | Apple Pay est absent — et aucun message ne l'avait promis |

---

# Lot A221 — Suivre son envoi depuis l'app, du paiement à la livraison

## Le besoin, dit simplement

Une Expéditrice vient de payer. Elle ne reverra pas son colis avant plusieurs jours, et
pendant ces jours elle va se poser exactement six questions :

1. **Est-ce qu'il a accepté ?** Et s'il ne répond pas, qu'est-ce que je perds ?
2. **Qu'est-ce que je dois préparer, et quand ?**
3. **Où est mon code**, et à qui je le donne ?
4. **Où est mon colis en ce moment ?**
5. **C'est livré — et maintenant, mon argent ?**
6. **Je change d'avis : comment j'annule, et combien ça me coûte ?**

Jusqu'ici, l'application répondait à **zéro** de ces six questions. Le tunnel de réservation
disait « ta demande est partie » et l'histoire s'arrêtait là : le geste suivant menait à un
onglet qui affiche des compteurs et aucune liste. Le site répondait à tout cela depuis des
mois ; l'app renvoyait au silence.

Et le silence n'est pas neutre : **un envoi qu'on ne peut pas annuler depuis son téléphone est
un envoi qu'on va annuler depuis un navigateur** — ou qu'on n'annulera pas du tout.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-MOB-127** | Le suivi d'un envoi est un **lieu**, pas la dernière page d'un formulaire : on y revient autant de fois qu'on veut, et en sortir ne ramène jamais sur un écran de paiement. |
| **RG-MOB-128** | Le suivi dit **l'état réel** de l'envoi, y compris quand cet état est désagréable (refusé, expiré, en litige). Aucun écran ne se rabat sur un état « par défaut » qu'il ne connaît pas. |
| **RG-MOB-129** | Un envoi **refusé au rendez-vous** ne se lit pas « demande annulée » : l'Expéditeur ne s'est pas désisté, et le motif du refus lui est montré. |
| **RG-MOB-130** | Un envoi **clos par la médiation** ne se lit pas « demande annulée » non plus : la décision et son motif sont affichés. |
| **RG-MOB-131** | Le **code de livraison** est l'information centrale de l'écran : il est lisible, dictable (groupé par trois) et partageable en un geste, par le canal que l'Expéditeur choisit. |
| **RG-MOB-132** | Le code n'apparaît **jamais avant** que le Voyageur ait confirmé la prise en charge, et l'écran dit quand il arrivera plutôt que d'afficher une case vide. |
| **RG-MOB-133** | Après la livraison, le code est montré comme **utilisé**, pas effacé : l'Expéditeur se souvient l'avoir vu. |
| **RG-MOB-134** | Les **étapes du voyage** sont le miroir de ce que le Voyageur a confirmé — jamais une prédiction. Une étape non confirmée se dit « en attente ». |
| **RG-MOB-135** | Les heures s'affichent dans le **fuseau du lieu** (celui du billet), pas dans celui du téléphone. |
| **RG-MOB-136** | **Annuler** affiche, avant confirmation, le montant rendu et la retenue **calculés par Yamba** — et dit que le montant définitif est recalculé au moment du geste. |
| **RG-MOB-137** | Un geste qui engage (annuler, régénérer le code, confirmer la réception) demande une **confirmation**, et sur un geste définitif le bouton le plus visible est celui qui **renonce**. |
| **RG-MOB-138** | **Confirmer la réception** est annoncé comme définitif : après lui, aucun signalement n'est plus possible. |
| **RG-MOB-139** | Un geste refusé parce que l'envoi a changé entre-temps n'est pas présenté comme une erreur : l'écran le dit et se remet à jour. |
| **RG-MOB-140** | Un geste que Yamba n'autorise pas **n'apparaît pas**. Il n'est pas affiché grisé. |
| **RG-MOB-141** | L'écran dit **ce qui est arrivé à l'argent** : autorisé sans débit, débité, gelé pendant un examen, rendu, retenu, versé. |
| **RG-MOB-142** | Un **échec de versement** au Voyageur n'est jamais montré à l'Expéditeur : le colis est livré, et le versement est une affaire entre Yamba et le Voyageur. |
| **RG-MOB-143** | L'app ne renvoie **jamais** au site, même par une phrase. Une fonctionnalité absente est absente en silence ; elle n'est pas sous-traitée à un navigateur. |

## Ce que le site apprend de l'app

| Règle | Énoncé |
|---|---|
| **RG-S-144** | Sur un envoi clos, le site affiche le **montant réellement remboursé** et la retenue appliquée — au lieu de renvoyer l'Expéditeur à sa boîte mail. |
| **RG-S-145** | Le site affiche le **motif** du refus (refus de la demande, refus du colis au rendez-vous) : il était écrit par le Voyageur et n'était montré nulle part. |

## Tests d'acceptation

| Fiche | Scénario | Attendu |
|---|---|---|
| MOB184 | Payer une demande, puis toucher le geste principal de la confirmation | La fiche de suivi s'ouvre ; en sortir ne ramène **pas** sur l'écran de paiement |
| MOB185 | Ouvrir le suivi d'une demande en attente de réponse | Le temps restant avant expiration ; « rien n'est débité » ; la possibilité d'annuler |
| MOB186 | Ouvrir le suivi d'un envoi accepté | Le rendez-vous à venir, la préparation du colis, le code annoncé comme « à venir » |
| MOB187 | Ouvrir le suivi juste après la prise en charge | Le **code à 6 chiffres**, groupé, avec le partage en un geste |
| MOB188 | Partager le code | La feuille de partage de l'OS, message prérempli (destinataire, Voyageur, trajet, code) |
| MOB189 | Régénérer le code | Confirmation demandée ; l'ancien code cesse de fonctionner ; le nouveau vient d'une **relecture** chez Yamba |
| MOB190 | Régénérer une sixième fois | Refus de Yamba, dit en clair, sans que l'écran se bloque |
| MOB191 | Suivre un colis en voyage | Les étapes confirmées par le Voyageur, horodatées **dans le fuseau du lieu** ; les autres « en attente » |
| MOB192 | Ouvrir le suivi d'un colis livré | Le décompte avant versement automatique ; le geste « tout s'est bien passé » ; les photos de remise |
| MOB193 | Confirmer la réception | Avertissement « définitif » ; après confirmation, l'envoi est terminé et le geste a disparu |
| MOB194 | Annuler une demande avant la limite de remboursement total | Le montant **intégral** est annoncé, puis rendu ; la date limite est rappelée |
| MOB195 | Annuler une demande acceptée après cette limite | Remboursement **partiel** annoncé avec la retenue et son pourcentage ; montant définitif recalculé par Yamba |
| MOB196 | Annuler pendant que le Voyageur accepte | Refus annoncé comme un changement d'état, pas comme une panne ; la fiche se met à jour |
| MOB197 | Ouvrir le suivi d'une demande refusée | Le motif du Voyageur ; « tu n'es pas débité » |
| MOB198 | Ouvrir le suivi d'un colis refusé au rendez-vous | « Colis refusé au rendez-vous » + le motif — **jamais** « demande annulée » |
| MOB199 | Ouvrir le suivi d'un envoi clos par la médiation | « Clos par la médiation », l'issue, le montant rendu, le motif |
| MOB200 | Ouvrir le suivi d'un envoi en litige | Le dossier déposé en lecture, l'état de la procédure, le versement annoncé comme gelé |
| MOB201 | Ouvrir le suivi d'un envoi qui n'est pas le sien | « Cet envoi n'existe pas » — aucune différence avec un identifiant inventé |
| MOB202 | Ouvrir le suivi en étant le **Voyageur** du deal | L'écran le dit et n'affiche aucune donnée d'Expéditeur |
| MOB203 | Couper le réseau et ouvrir le suivi | Un écran d'erreur avec la référence technique et un vrai bouton « Réessayer » |
| WEB157 | Ouvrir sur le site un envoi annulé avec remboursement | Le montant rendu s'affiche — plus de renvoi à l'email |
| WEB158 | Ouvrir sur le site un envoi refusé au rendez-vous | Le titre et le motif corrects, comme dans l'app |

## Ce qui reste hors de ce lot (et se voit nulle part à l'écran)

- **Signaler un problème** et **noter le Voyageur** : deux formulaires, donc deux écrans à
  part — comme sur le site. Tant qu'ils n'existent pas, aucun bouton ne les annonce.
- **La liste « Mes envois »** : la fiche d'abord, parce qu'elle s'atteint dès le paiement ;
  une liste livrée seule aurait mené à des lignes sans destination.
- **Partager le lien de suivi au destinataire** : Yamba fournit aujourd'hui un chemin dont
  l'adresse publique n'est connue que d'un navigateur. Un lien mort serait pire que rien.


---

# Lot A222 — Dire « ça ne va pas », et dire « ça s'est bien passé »

## Le besoin, dit simplement

Le colis est arrivé. Deux histoires commencent, et l'app n'en racontait aucune.

**La première est mauvaise.** Le destinataire ouvre le colis et appelle : il manque le pull,
ou le t-shirt est déchiré, ou rien n'est arrivé du tout. L'Expéditeur a **trois jours** pour
le dire — après, Yamba verse l'argent au Voyageur et l'affaire est close. C'est le moment
exact où la garantie qu'il a payée doit fonctionner. Or la fiche de suivi lui écrivait
« si quelque chose ne va pas, signale-le avant la fin du délai » **sans lui donner de
bouton**. Une promesse sans geste est pire qu'un silence : elle laisse croire que le recours
existe quelque part, et elle le fait chercher.

**La seconde est bonne.** Tout s'est bien passé, et l'Expéditeur voudrait le dire — parce que
c'est ce qui fera choisir ce Voyageur par la personne suivante. Sans écran de notation, un
envoi fait depuis l'app ne nourrissait jamais la réputation visible de qui l'a transporté.

Un principe tient les deux : **l'app ne renvoie jamais au site, même par une phrase**
(A210 b). Un recours sous-traité à un navigateur n'est pas un recours.

## Les règles

| Règle | Énoncé |
|---|---|
| **RG-MOB-144** | Tant qu'un signalement est possible, la fiche de suivi **l'annonce** et y mène. Un texte qui évoque un recours sans geste associé est un défaut. |
| **RG-MOB-145** | Quand le signalement n'est **pas encore** ouvert (colis en vol, moins de 48 h après le départ), la fiche annonce **la date** à laquelle il s'ouvrira — pas un bouton qui serait refusé. |
| **RG-MOB-146** | Tant que le colis est en transit, le seul problème signalable est « le colis n'a jamais été livré » : les autres se constatent après la remise. L'écran ne propose alors **qu'un** motif, déjà choisi, et dit pourquoi. |
| **RG-MOB-147** | Un signalement demande un récit d'au moins **50 caractères**, et l'écran dit en continu combien il en manque. |
| **RG-MOB-148** | Jusqu'à **cinq photos** peuvent être jointes comme preuves, prises sur le moment ou choisies dans le téléphone. L'autorisation d'accès est demandée **au geste**, séparément pour l'appareil photo et pour la photothèque. |
| **RG-MOB-149** | Une preuve dont l'envoi a échoué **empêche** l'envoi du dossier : un signalement part avec toutes ses pièces, ou il ne part pas. |
| **RG-MOB-150** | La « solution souhaitée » est **facultative** : elle informe la médiation, elle ne la décide pas. Un choix reposé s'efface. |
| **RG-MOB-151** | Avant l'envoi, l'écran dit **ce qui va se passer** : accusé sous 48 h ouvrées, version du Voyageur demandée sous 72 h, décision sous cinq jours ouvrés, et **paiement gelé pendant tout l'examen**. |
| **RG-MOB-152** | Un signalement est **signé sur l'honneur**. L'écran dit pourquoi : il gèle le paiement d'une vraie personne, et cet engagement protège les Voyageurs honnêtes. |
| **RG-MOB-153** | L'envoi d'un signalement demande une confirmation, et il est annoncé comme **irréversible**. |
| **RG-MOB-154** | Une fois le dossier ouvert, l'écran montre d'abord le **numéro de dossier** et invite à le garder : c'est la seule chose à retenir. |
| **RG-MOB-155** | Un refus définitif de Yamba (délai passé, dossier déjà ouvert, motif devenu irrecevable) **ferme** le formulaire en disant la raison reçue. Un refus réessayable (panne, validation) le garde ouvert. |
| **RG-MOB-156** | La note n'est visible qu'une fois que **les deux** ont noté — ou à la fin des quatorze jours. L'écran le dit avant la publication, et ne montre jamais la note de l'autre avant la révélation. |
| **RG-MOB-157** | L'écran de notation ne montre **ni la moyenne ni le nombre d'envois** de la personne notée : un ancrage fausserait l'avis. |
| **RG-MOB-158** | Seule la **note globale** est obligatoire. Les trois critères et le commentaire sont facultatifs, et un pouce reposé s'efface. |
| **RG-MOB-159** | Un avis publié n'est plus modifiable, et l'écran le dit **avant** la publication. |
| **RG-MOB-160** | Après la fenêtre de quatorze jours, la notation est **fermée** et l'écran le dit, sans proposer de geste. |
| **RG-MOB-161** | Un envoi dont le compte connecté est le **Voyageur** le dit et s'arrête là : la notation côté Voyageur n'existe pas encore dans l'app, et aucun écran à moitié traduit ne s'affiche. |
| **RG-MOB-162** | Après un signalement déposé ou une note publiée, la fiche de suivi **se met à jour d'elle-même** au retour : elle ne garde pas un bouton devenu faux. |

## Ce que le site apprend de l'app

| Règle | Énoncé |
|---|---|
| **RG-S-163** | Quand Yamba refuse un signalement parce que le motif choisi n'est plus recevable (colis reparti en transit), le site dit **cette** raison — il ne renvoie plus vers la description et l'engagement, qui n'ont rien à voir. |

## Tests d'acceptation

| Fiche | Scénario | Attendu |
|---|---|---|
| MOB204 | Ouvrir le suivi d'un colis livré | Une section « Un problème ? », la date limite, et un geste qui ouvre le formulaire |
| MOB205 | Ouvrir le suivi d'un colis en vol depuis moins de 48 h | **Pas** de geste : la date à laquelle le signalement « jamais livré » s'ouvrira |
| MOB206 | Ouvrir le formulaire sur un colis en transit | Un seul motif, déjà coché, et le bandeau qui explique pourquoi |
| MOB207 | Ouvrir le formulaire sur un colis livré | Les six motifs, aucun coché |
| MOB208 | Écrire 20 caractères et envoyer | Le dossier ne part pas ; l'écran dit combien de caractères manquent |
| MOB209 | Envoyer sans cocher la déclaration sur l'honneur | Le dossier ne part pas ; l'écran dit laquelle des conditions manque |
| MOB210 | Joindre une photo depuis l'appareil photo | L'autorisation est demandée **à ce moment-là** ; la photo part aussitôt et s'affiche |
| MOB211 | Refuser l'autorisation | Un message qui dit où l'autoriser, et l'autre source reste proposée |
| MOB212 | Joindre une sixième photo | Le geste d'ajout a disparu — cinq est la limite |
| MOB213 | Envoyer pendant qu'une photo monte encore | Le dossier ne part pas ; l'écran dit d'attendre |
| MOB214 | Envoyer avec une photo en échec | Le dossier ne part pas ; le motif de l'échec est lisible et la photo peut être retirée |
| MOB215 | Choisir « remboursement intégral » | Le **montant payé** apparaît dans le libellé |
| MOB216 | Reposer la solution souhaitée déjà choisie | Elle s'efface : « je ne demande rien de précis » reste possible |
| MOB217 | Envoyer le signalement | Une confirmation annoncée comme irréversible, puis le **numéro de dossier** et le rappel du gel du paiement |
| MOB218 | Revenir au suivi après le dépôt | La fiche s'est mise à jour : plus de geste « Signaler », le dossier déposé est lisible |
| MOB219 | Envoyer un signalement sur un envoi versé entre-temps | Le formulaire se ferme en disant pourquoi, et ramène au suivi |
| MOB220 | Ouvrir le formulaire sur un envoi qui ne peut pas être signalé | L'écran l'explique et ramène au suivi — aucun formulaire affiché |
| MOB221 | Ouvrir le suivi d'un envoi terminé | Une section de notation, la date limite, et le geste « Noter … » |
| MOB222 | Publier une note sans choisir d'étoile | Rien n'est publié ; l'écran demande la note globale |
| MOB223 | Publier une note avec trois pouces et un commentaire | Publication confirmée ; l'écran dit que l'avis sera révélé quand l'autre aura noté |
| MOB224 | Publier quand le Voyageur a **déjà** noté | L'écran dit que les deux avis sont publics **maintenant** |
| MOB225 | Rouvrir la notation après avoir noté | Ma note en lecture ; la note de l'autre **absente** tant qu'elle n'est pas révélée |
| MOB226 | Rouvrir après révélation | Les deux avis, avec leurs critères et leurs dates |
| MOB227 | Rouvrir après les quatorze jours sans avoir noté | « La notation est fermée », et aucun geste |
| MOB228 | Ouvrir la notation en étant le **Voyageur** du deal | L'écran le dit ; aucun critère affiché |
| MOB229 | Couper le réseau et publier | Un message d'échec, le formulaire conservé avec sa saisie |
| WEB159 | Sur le site, signaler avec un motif devenu irrecevable | Le message parle du **motif**, pas de la description ni de l'engagement |

## Ce qui reste hors de ce lot

- **La liste « Mes envois »** dans l'onglet Activité : la fiche et ses gestes d'abord, la
  liste ensuite — chaque ligne aura alors une destination complète.
- **Noter côté Voyageur** : l'app n'a pas de mode Voyageur. Les trois critères du rôle
  Expéditeur existent au contrat et arriveront avec lui, avec leurs textes.
- **Revoir les preuves en grand** : les vignettes ne s'ouvrent pas. Un toucher sans effet se
  remarque plus qu'une image fixe.

---

# A223 — Le harnais de tests du mobile

## Le besoin

L'application mobile porte désormais de l'**argent** (la feuille de paiement et les
redirections bancaires de D82) et du **recours** (le signalement d'A222, qui gèle le paiement
d'une vraie personne). Un refus mal classé n'y coûte plus un affichage : il coûte un litige,
un colis, ou un Voyageur payé à tort.

Or **aucun des dix-huit contrôles de la CI ne voyait une ligne de cette application**. Cinq
lots de suite avaient écrit leur logique en fonctions pures *exactement* pour qu'elle soit
exécutable — 2 109 lignes — et rien ne l'exécutait. Ce lot n'ajoute aucune fonctionnalité :
il rend vérifiable ce qui était déjà écrit, et devient le dix-neuvième contrôle.
# D85 — Le logo « Porter »

## Le besoin

L'ancien logo était **une lettre dans une boîte** : un carré mango portant un « Y ». Il ne
disait rien du métier et ne se distinguait d'aucune autre marque commençant par Y.

Le symbole « Porter » dit ce que Yamba fait : **quelqu'un porte un colis**. Un Y tracé d'un
seul trait, dont les bras tiennent un point — et qui reste lisible à 16 px dans un onglet.

## Les règles

| # | Règle |
|---|---|
| **RG-QA-01** | Toute règle métier de l'application mobile vit dans une fonction **pure**, hors écran. Un écran affiche ; il ne décide pas. Une règle qu'on veut tester se SORT de l'écran — on ne grossit pas le harnais pour l'y rejoindre. |
| **RG-QA-02** | Une constante du contrat **recopiée** dans l'application (pour tenir zod hors du bundle Metro) doit être **confrontée au contrat réel par un test**. Une recopie sans garde-fou est une divergence à retardement. |
| **RG-QA-03** | Ce que l'écran laisse envoyer doit être **accepté par le schéma du serveur**. Un formulaire qui autorise un envoi que le contrat refuse produit un 400 qu'aucun écran ne sait expliquer. |
| **RG-QA-04** | Aucun fichier de source de l'application n'importe `@packages/api-contracts` ni `zod` : l'alias n'existe que dans le programme des fiches, donc le compilateur refuse l'import. La discipline est VÉRIFIÉE, pas demandée. |
| **RG-QA-05** | Une fiche ne doit dépendre ni du fuseau horaire ni de l'horloge du poste. Les mises en forme de date lisent volontairement l'heure de l'**appareil** : leurs attendus se construisent donc localement, et le harnais n'épingle pas `TZ` (cela cacherait la propriété au lieu de la respecter). |
| **RG-QA-06** | Un défaut connu **ne s'épingle jamais par un test vert** qui le décrit. Il s'épingle par l'attendu CORRECT en `it.failing` : vert tant que le défaut est là, **rouge le jour où il est corrigé**. Sinon le défaut devient la doctrine. |
| **RG-QA-07** | « CI OK » se **compte**. Un contrôle ajouté au fichier de la CI n'est pas requis tant qu'il n'est pas coché dans la protection de branche. |

## Le défaut métier trouvé par le harnais, le premier jour

| # | Constat |
|---|---|
| **ANO-MOB-01** | **Le numéro du destinataire est amputé au Congo-Brazzaville et en Côte d'Ivoire.** La conversion en E.164 retire le zéro de tête comme s'il s'agissait toujours d'un préfixe d'acheminement. C'est vrai en France, en Belgique, au Royaume-Uni, au Maroc, en RD Congo — c'est **faux** au Congo (+242) et en Côte d'Ivoire (+225), où le 0 appartient au numéro de l'abonné. Conséquence métier : le destinataire d'un envoi vers l'un de ces pays reçoit un numéro injoignable (Yamba est internationale et **n'a pas de corridor de référence** — formule corrigée le 28/11/2026), alors que c'est par ce numéro que lui parvient le **code de livraison** (D43). Le serveur ne peut pas rattraper : il ne vérifie que la forme E.164, que le numéro amputé respecte. Présent **à l'identique sur le site**. Correction = une table de préfixes d'acheminement par pays, à graver, sur les deux fronts. |

## Tests d'acceptation

| Réf | Scénario | Attendu |
|---|---|---|
| MOB223-1 | Un envoi livré, clos par une médiation ayant remboursé en totalité | Le titre dit **la médiation**, jamais « demande annulée » (ANO-WEB-73) |
| MOB223-2 | Un colis refusé au rendez-vous | Un texte propre, qui n'impute pas un désistement à l'Expéditeur |
| MOB223-3 | Un envoi dont rien n'a été remboursé (`0`) vs un envoi où la question ne se pose pas (`null`) | Deux états distincts, jamais confondus |
| MOB223-4 | Un signalement avec une description de 50 caractères exactement | Accepté par l'écran **et** par le contrat ; 49 refusé des deux côtés |
| MOB223-5 | Un signalement déposé pendant que le colis est en transit | Un seul motif proposé (D51), et il est recevable par le contrat |
| MOB223-6 | Une preuve photo dont le téléversement échoue | L'envoi est **bloqué** : jamais un dossier qui part sans sa preuve (RG-P-13) |
| MOB223-7 | Une notation déposée, l'autre partie n'a pas noté | Rien n'est public, et l'écran le dit (D53) |
| MOB223-8 | Un seul critère au pouce envoyé | Accepté par `SubmitRatingRequestSchema` (ANO-API-14) |
| MOB223-9 | Un colis de 1 kg en taille L | Le devis facture le **minimum de taille** et en donne la raison (D81) |
| MOB223-10 | Un colis de 30,1 kg sur un trajet où il reste 2 kg | Le message parle du **plafond par colis** (CAP-01), pas de la capacité |
| MOB223-11 | « ex. colis 2 kg » sous un prix au kilo | Égal au devis réel d'un colis S, **jamais inférieur** en M ou L |
| MOB223-12 | Un paiement dont le membre ferme la feuille | Une **annulation**, jamais une carte refusée |
| MOB223-13 | Un paiement tenté dans Expo Go (sans module natif) | « Indisponible », jamais un écran blanc ni un plantage |
| MOB223-14 | La même recherche lancée deux fois de suite | Deux événements distincts (le compteur, pas un booléen) |
| MOB223-15 | Un retour de connexion trois écrans après un trajet | **Aucun** tunnel poussé : l'attente est bornée au trajet qui l'a posée (A58) |
| MOB223-16 | La suite exécutée à UTC, Paris, Auckland, Los Angeles et Kiritimati | Le même résultat partout — 336/336 |

## Ce qui reste hors de ce lot

- **Les écrans ne sont pas rendus** : la frontière est assumée, et elle devient une règle
  (RG-QA-01) plutôt qu'une dette.
- **La correction d'ANO-MOB-01** : c'est une règle métier (table de préfixes par pays), à
  graver au registre et à porter sur les **deux** fronts.
- **Les clients d'API et les hooks React** : du réseau et du rendu, pas des règles.

---

# D83 — Le choix du moyen de paiement devient un écran de Yamba

## Le besoin

**Le moment du paiement est celui où l'on perd les gens.** Tout le tunnel de réservation a été
construit pour y arriver : la recherche, le trajet, la carte du colis, le destinataire, le
devis. La dernière marche était, jusqu'ici, une feuille de Stripe — et la première recette
réelle, sur simulateur, a montré ce qu'elle disait à l'Expéditeur :

- elle s'ouvre **par le bas**, basse, sur un fond gris : ce n'est pas une page de Yamba ;
- elle est en **anglais** lorsque l'appareil est en anglais, même si le membre lit Yamba en
  français — elle suit la langue de l'appareil, pas celle de l'application ;
- elle propose des moyens que **Yamba n'a jamais choisis** : Link, Klarna et Amazon Pay étaient
  activés par défaut sur le compte.

La demande est donc métier, pas technique : « je dois avoir une page de paiement qui ressemble
à la maquette, avec Carte bancaire, PayPal, Apple Pay sur iOS et Carte bancaire + PayPal +
Google Pay sur Android ; pour chacun des choix une nouvelle page s'ouvre. »

**Ce que ce lot ne touche pas, et c'est essentiel :** le chemin de l'argent. L'empreinte est
posée maintenant, le débit a lieu à l'acceptation du Voyageur (D31), le remboursement et les
litiges sont inchangés. Un Expéditeur qui payait hier paie de la même façon aujourd'hui — il
le fait simplement dans une page qui lui parle.

## Les règles

| # | Règle |
|---|---|
| **RG-PAY-20** | Le choix du moyen de paiement est un **écran de Yamba**, plein écran, dans la langue du membre. La feuille du fournisseur cesse d'être la porte d'entrée : elle devient l'outil d'**un** des moyens |
| **RG-PAY-21** | **Chaque moyen a sa page.** Choisir ouvre une page, jamais une action invisible. Y compris pour les moyens qui s'ouvrent ailleurs (PayPal, portefeuilles) : leur page dit ce qui s'ouvre, et c'est là qu'on revient si l'on annule |
| **RG-PAY-22** | La liste affichée est l'**intersection** de ce que l'autorisation accepte et de ce que l'application sait conduire. Afficher un moyen que l'autorisation ne porte pas fabrique un refus ; afficher un moyen sans page promet un écran absent ; cacher un moyen qu'on saurait servir appauvrit le parcours sans raison |
| **RG-PAY-23** | **Une seule ligne « Carte bancaire »**, et jamais « carte de crédit » : c'est un anglicisme, et c'est faux pour la majorité des cartes françaises, qui sont des cartes de débit — le dire promettrait un paiement différé qui n'existe pas. Les réseaux (CB, Visa, Mastercard) sont **cités en réassurance**, jamais proposés comme des choix : une carte co-badgée se traite dans le même formulaire, où le porteur choisit son réseau |
| **RG-PAY-24** | Une ligne de portefeuille (Apple Pay, Google Pay) n'apparaît que si l'appareil répond **oui à l'exécution**. Jamais déduite du système d'exploitation : un appareil sans carte enregistrée, un simulateur sans portefeuille, un Android sans services Google disent tous non. **Un bouton qui ne peut pas marcher ne doit pas exister** |
| **RG-PAY-25** | Fermer une feuille de paiement est une **annulation**, jamais un refus. Le membre lit « Rien n'a été débité », pas « votre carte a été refusée » — accuser la banque du membre à tort est une faute |
| **RG-PAY-26** | Quand aucun moyen n'est disponible, l'écran le **dit** et propose de réessayer. Jamais un cadre vide, jamais un bouton qui n'ouvre rien |
| **RG-PAY-27** | Le site et l'application disent la **même chose avec les mêmes mots**, et dans le même ordre (la carte d'abord). Un membre qui passe de l'un à l'autre retrouve son parcours |

## Ce que l'Expéditeur voit, moyen par moyen

| Moyen | Où se fait la saisie | Ce qui lui est dit avant |
|---|---|---|
| **Carte bancaire** | Dans une page de Yamba | « Tu saisis ta carte ici » — les réseaux cités dessous |
| **PayPal** | Dans un navigateur, hors de l'app | Une page qui annonce l'ouverture de PayPal, et où il revient s'il annule |
| **Apple Pay / Google Pay** | Dans la feuille du système | Une page qui annonce l'ouverture de la feuille, et où il revient s'il annule |
| **RG-MRQ-01** | Le symbole est un **Y d'un seul trait portant un colis**. Il ne se déforme pas, ne s'incline pas, ne se recolore pas. Taille minimale : **24 px** à l'écran, 10 mm en impression |
| **RG-MRQ-02** | Le **Y est mango** (`#FF9900`) en clair comme en sombre. Le **colis est teal** (`#0F766E`), et `#2DD4BF` en mode sombre — c'est le seul élément qui change avec le thème |
| **RG-MRQ-03** | Sur fond mango, le symbole passe en **variante blanche** (Y blanc, colis teal). En monochrome, tout prend la couleur du texte environnant |
| **RG-MRQ-04** | Le mot « **Yamba** » est **du TEXTE**, jamais une image ni un SVG. Il reste donc sélectionnable, lisible par un lecteur d'écran, net à toute taille et traduisible |
| **RG-MRQ-05** | Sous **28 px**, le trait et le colis s'épaississent. En dessous, un trait fin tombe sous le pixel et le colis disparaît : le symbole ne dirait plus ce qu'il raconte |
| **RG-MRQ-06** | Une **icône n'est pas le logo mis à l'échelle** : trois cadrages distincts (onglet, application, maskable Android), parce que le système rogne les bords différemment dans chaque cas |
| **RG-MRQ-07** | Les icônes se **génèrent** depuis la source vectorielle. Une icône retouchée à la main est une icône qui dérive |
| **RG-MRQ-08** | Quand le symbole est **décoratif** (le lien porte déjà le nom de la marque), il est masqué aux lecteurs d'écran. Annoncer « Yamba » deux fois de suite est du bruit, pas de l'accessibilité |

## Tests d'acceptation

| # | Situation | Attendu |
|---|---|---|
| PAY83-01 | L'autorisation accepte `card` et `paypal` | Deux lignes, carte en premier |
| PAY83-02 | L'autorisation accepte `card` seul, appareil avec portefeuille | Deux lignes : carte et le portefeuille **de cette plateforme** — jamais celui de l'autre |
| PAY83-03 | L'autorisation accepte `card`, appareil **sans** portefeuille configuré | Une seule ligne : carte |
| PAY83-04 | L'autorisation n'accepte **aucun** moyen | Un message, et « Réessayer » — jamais un cadre vide, sur le site comme dans l'app |
| PAY83-05 | Le membre choisit un moyen, l'autorisation est recréée entre-temps avec d'autres moyens | Le choix mémorisé est **abandonné** au profit d'un moyen réellement disponible — jamais une feuille ouverte au hasard |
| PAY83-06 | Le membre ferme la feuille du système ou renonce dans PayPal | « Rien n'a été débité », et un bouton pour réessayer sur la **même** page |
| PAY83-07 | Le membre revient de PayPal après avoir autorisé | La demande part **sans** qu'il ait à réappuyer sur « Payer », et **sans** reverser les photos |
| PAY83-08 | Un retour en arrière depuis la saisie de carte | Il ramène à l'écran de paiement, **pas** à la liste de choix qu'il vient de quitter |
| PAY83-09 | Un membre lit Yamba en français depuis un navigateur en anglais | Le paiement est **en français** sur le site |
| PAY83-10 | Mode test (aucun prestataire configuré) | Le bandeau « mode test » et une autorisation simulée — aucune liste de moyens |
| PAY83-11 | Un moyen est activé au Dashboard du fournisseur | Il est proposé **sans redéploiement** dès que le front sait le conduire ; sinon il est simplement absent, jamais cassé |
| PAY83-12 | La page d'un moyen rouverte alors que l'autorisation a disparu | Elle annonce **« Autorisation expirée »** et dit quoi faire. Jamais le titre de l'écran de choix — poser « Comment veux-tu payer ? » au-dessus d'un refus ne veut rien dire |

## Ce qui reste hors de ce lot

- **Apple Pay est écrit mais restera invisible tant que l'app passe par Expo Go** : iOS exige
  que l'identifiant marchand figure dans les droits de l'application, et ces droits n'existent
  pas dans Expo Go. Il faut un build de développement iOS — donc un compte développeur Apple,
  un identifiant marchand et un certificat. La règle RG-PAY-24 la rend donc invisible, ce qui
  est exactement le comportement attendu.
- **Klarna reste désactivé** au Dashboard : hors maquette.
- Le passage en **mode réel** reste un changement de clés (D82 1A).

---

# D84 — La police de marque de Yamba

## Le besoin

Une marque qui n'a pas de typographie décidée **n'a pas de typographie** : elle a celle du
système d'exploitation du visiteur, c'est-à-dire celle de tout le monde. C'était le cas de
Yamba sans que personne ne le sache — et le pire des deux mondes : la police de marque était
**téléchargée à chaque page** du site membre, et **affichée nulle part**.

Le constat est venu d'une question posée en recette, « quelle est ma police ? », et d'un
utilisateur qui a comparé la réponse à ce que son navigateur affichait vraiment.

## Les règles

| # | Règle |
|---|---|
| **RG-UI-01** | La police de marque de Yamba est **Plus Jakarta Sans**. Elle s'applique au **site membre** et au **back-office** — même marque, même navigateur, aucune raison de diverger |
| **RG-UI-02** | La **pile système reste en repli**, derrière la police de marque. C'est ce que lit le visiteur pendant le chargement, et ce qui reste si le fichier n'arrive jamais. Une page n'attend jamais une police pour être lisible |
| **RG-UI-03** | L'**application mobile garde la typographie du système** — San Francisco sur iPhone, Roboto sur Android. C'est l'exigence ③ de D36 (« typographie iOS sur iOS »), et c'est ce qui préserve la taille de texte choisie par le membre dans ses réglages d'accessibilité |
| **RG-UI-04** | Une police **chargée** n'est pas une police **appliquée**. Toute police ajoutée doit être vérifiée **dans la page servie**, pas dans le fichier qui l'importe |
| **RG-UI-05** | La **famille** et l'**échelle** sont deux décisions distinctes. L'échelle (tailles, graisses) est A46 et ne bouge pas avec la famille |

## Tests d'acceptation

| # | Situation | Attendu |
|---|---|---|
| UI84-01 | Une page du site membre, chargée dans un navigateur | Le texte s'affiche en **Plus Jakarta Sans** |
| UI84-02 | Une page du back-office | **La même police** que le site membre |
| UI84-03 | Le fichier de police n'arrive pas (réseau coupé, bloqueur) | La page reste **entièrement lisible** en police système — jamais de texte invisible ni de page blanche |
| UI84-04 | Un écran de l'application mobile | La police du **système**, et la taille de texte choisie dans les réglages d'accessibilité est respectée |
| UI84-05 | Une carte (Leaflet) sur le site | La même police que le reste de la page — elle l'avait déjà, elle n'est simplement plus la seule |

## Ce qui reste hors de ce lot

- **Le choix de la famille** : Plus Jakarta Sans n'a jamais été choisie, elle a été posée par le
  générateur du projet. Elle est ratifiée ici faute de raison d'en changer ; en changer coûte
  désormais une ligne par front.
- **La police de marque dans les titres du mobile** : la voie des applications à marque forte
  (marque dans les titres, système dans l'interface). Ce serait un amendement à D36 ③, à
  instruire séparément.
| MRQ85-01 | Le header, en clair | Y mango, colis **teal foncé** |
| MRQ85-02 | Le header, en sombre | Y mango, colis **turquoise clair** — le Y ne change pas |
| MRQ85-03 | Le header après défilement (mode compact) et sur mobile | Le symbole **rétrécit** (32 → 28 → 26 px) sans se déformer |
| MRQ85-04 | Le squelette du header pendant le chargement de la session | Le **vrai** logo, jamais une pastille qui scintille |
| MRQ85-05 | L'onglet du navigateur | L'icône arrondie mango, lisible à 16 px |
| MRQ85-06 | « Ajouter à l'écran d'accueil » sur Android | L'icône **maskable** : le dessin survit au masque rond, en goutte ou en carré |
| MRQ85-07 | « Ajouter à l'écran d'accueil » sur iPhone | L'icône 180 px, **sans double arrondi** |
| MRQ85-08 | Un lecteur d'écran sur le header | Il annonce « Yamba » **une seule fois** |
| MRQ85-09 | Le mot « Yamba » dans la page | Il peut être **sélectionné à la souris** — c'est du texte |

## Ce qui reste hors de ce lot

### Les emails — le carré « Y » est RETIRÉ, et rien ne le remplace

**Un seul** gabarit sur quinze affichait encore le carré « Y » :
`apps/trip-service/src/utils/templates/trip-notifications/trip-published.ejs` — une cellule
blanche arrondie portant un « Y » mango, dans le bandeau dégradé mango → teal.

**Les quatorze autres** (les douze de notification-service, les deux autres de trip-service, et
la mise en page partagée de `packages/libs/email` qui sert tous les emails récents) n'affichent
la marque **qu'en texte**. Ce gabarit était donc l'exception, héritée d'avant.

**La décision : la cohérence se fait en ENLEVANT.** Le carré disparaît, le mot « Yamba » reste
en texte blanc sur le bandeau — comme partout ailleurs. La table imbriquée part avec lui :
elle n'avait plus qu'une cellule à servir, et chaque table en moins est une bizarrerie Outlook
en moins.

**Pourquoi aucun symbole à la place**, alors que le site en a un :

| Raison | Détail |
|---|---|
| **Le coût réel** | Une image dans un email suppose une **pièce jointe inline** (`cid`) — donc étendre `OutgoingEmail`, l'interface `EmailProvider` et **les trois** fournisseurs (Resend en HTTP, SMTP, Fake), une bibliothèque partagée par quatre services |
| **Le risque** | L'affichage *inline* dépend du support de `content_id` côté Resend ; mal câblé, l'image part en **pièce jointe attachée** au lieu de s'afficher — pire que pas d'image |
| **La portée** | Si le symbole entre dans les emails, il entre par la **mise en page partagée**, pour les quinze d'un coup. L'ajouter à un seul gabarit ne supprimerait pas l'incohérence : elle changerait de sens |
| **Ce qui marche partout** | Le texte. Un `alt` n'est lu que si l'image est bloquée, et beaucoup de clients la bloquent par défaut |

`yamba-email-logo.png` est versionné dans `public/brand/` : il est prêt le jour où ce lot se
fera.

### Test d'acceptation

| # | Situation | Attendu |
|---|---|---|
| MRQ85-10 | L'email « nouveau trajet publié », dans n'importe quel client | Le bandeau mango → teal porte « **Yamba** » en texte. Aucun carré « Y », aucune image à charger |

### L'application native

`apps/mobile` garde ses icônes d'origine. `yamba-icon-1024.png` est la source prévue pour les
stores ; le lot reste à faire.

---

# D86 — L'app native porte la marque, et sa porte d'entrée parle aux deux publics

## Le besoin

Deux manques, de nature différente.

**Le premier est une négligence visible.** L'icône de l'application était encore celle du
gabarit Expo — un chevron bleu sur fond dégradé, jamais remplacé depuis le socle du
19/09/2026. Sur l'écran d'accueil d'un téléphone, c'est la toute première chose qu'un testeur
voit de Yamba, et elle disait « projet non terminé ».

**Le second est un problème de fond.** L'écran de bienvenue ne parlait qu'à l'**Expéditeur** :
il promettait un envoi, et rien d'autre. Or Yamba est une place de marché à deux côtés, et le
**Voyageur est la ressource rare** — sans lui, aucune promesse d'envoi ne tient. Une porte
d'entrée qui ne nomme qu'un seul des deux rôles dit à l'autre « ce n'est pas pour toi », au
moment précis où il décide de rester ou de partir.

S'y ajoutait une illustration de stock qui occupait la moitié de l'écran, ne montrait aucun
écran du produit, et faisait ressembler l'application à un site web.

## Les règles

| # | Règle |
|---|---|
| **RG-MRQ-09** | Les icônes de l'app native se **génèrent depuis la même source vectorielle que le web**. Le mobile et le site ne peuvent pas porter deux dessins différents du même logo |
| **RG-MRQ-10** | L'icône **adaptative** d'Android tient son dessin dans les **66 % centraux** : le système ne garantit que les 72 dp centraux sur 108. L'icône **monochrome** d'Android 13+ est d'une **seule couleur**, colis compris — elle n'est qu'une silhouette recolorée par le fond d'écran |
| **RG-MOB-9** | L'écran d'ouverture nomme **les deux rôles**. Un seul argument par écran : l'Expéditeur, le Voyageur, puis le modèle |
| **RG-MOB-10** | Les **gestes ne défilent jamais**. « Créer un compte », « Me connecter » et « Voir les trajets sans compte » restent accessibles en permanence, quel que soit le volet affiché : l'écran d'ouverture n'est pas un tutoriel qu'il faut finir pour entrer |
| **RG-MOB-11** | Le défilement automatique **s'arrête définitivement au premier geste**, et **ne démarre pas** si « Réduire les animations » est actif sur l'appareil |
| **RG-MOB-12** | Le nombre de volets est **visible et navigable** : trois points cliquables, annoncés « 2 / 3 » aux lecteurs d'écran |
| **RG-MOB-13** | L'écran reste **public** : on peut voir les trajets sans compte, et le libellé le dit explicitement — il nomme la récompense (« Voir les trajets »), pas le renoncement (« Passer ») |
| **RG-MRQ-11** | **Aucune allégation environnementale non étayée.** Le produit peut affirmer que le colis **évite un transport dédié** — c'est un fait mécanique. Il ne peut écrire ni « zéro émission », ni « neutre en carbone », ni aucune réduction chiffrée : la loi Climat et Résilience exige une étude à l'appui, et D45 interdit déjà les statistiques inventées |

## Les trois volets

| | Titre | Corps | À qui il parle |
|---|---|---|---|
| 1 | Plus vite. / Moins cher. / En main propre. | Des Voyageurs vérifiés ont de la place dans leurs bagages. | L'Expéditeur |
| 2 | Ta valise / a de la place, / elle a de la valeur. | Emporte un colis sur un trajet que tu fais déjà. | Le Voyageur |
| 3 | Un colis de plus, / pas un trajet / de plus. | Le trajet existe déjà, ton colis évite un transport dédié et le carbone qui va avec. | Les deux — c'est le modèle |

## Tests d'acceptation

| # | Situation | Attendu |
|---|---|---|
| MRQ86-01 | L'icône de l'app sur l'écran d'accueil iOS | Le symbole Yamba, pas le chevron du gabarit Expo |
| MRQ86-02 | L'icône adaptative sur Android, masque rond puis en goutte | Le Y et le colis survivent aux deux masques, rien n'est rogné |
| MRQ86-03 | L'icône monochrome sur Android 13+ | La silhouette entière prend la couleur du fond d'écran ; le colis ne disparaît pas |
| MRQ86-04 | Premier lancement à froid, non connecté | L'écran d'ouverture s'affiche, volet 1 |
| MRQ86-05 | On ne touche à rien pendant 20 s | Les trois volets défilent, environ 8 s chacun, et la boucle reprend au premier |
| MRQ86-06 | On balaye le texte vers la gauche | Le volet change **et le défilement automatique ne reprend plus** |
| MRQ86-07 | « Réduire les animations » activé sur l'appareil, puis lancement | **Aucun** défilement automatique ; les points et le balayage fonctionnent toujours |
| MRQ86-08 | On touche le troisième point | Le volet 3 s'affiche ; le point actif devient une barrette mango |
| MRQ86-09 | Pendant tout le défilement | Les trois gestes du bas **ne bougent pas d'un pixel** |
| MRQ86-10 | Un lecteur d'écran sur les points | Il annonce « 1 / 3 », « 2 / 3 », « 3 / 3 », et l'état sélectionné |
| MRQ86-11 | « Voir les trajets sans compte » | L'app s'ouvre sur une **recherche large** avec de vrais trajets, pas un formulaire vide |
| MRQ86-12 | Les trois volets, en français comme en anglais | Les titres tiennent sur trois lignes, sans mot orphelin ni débordement |
| MRQ86-13 | Relecture juridique des trois volets | Aucun chiffre d'économie, aucune mention « neutre en carbone » ou « zéro émission » |

## Ce qui reste hors de ce lot

### Les textes ne sont pas pilotables depuis le back-office

Les trois volets vivent dans les dictionnaires du dépôt. Changer la promesse d'ouverture
suppose donc une **publication sur les stores** : plusieurs jours de délai, et une adoption
qui s'étale sur des semaines. C'est l'objet de **D87** (contenus éditoriaux pilotés depuis le
back-office), dont cet écran sera le premier consommateur.

Condition non négociable de ce futur lot : la validation du lexique (tutoiement D45, mots de
rôle, interdiction du mot « assurance ») doit être **rejouée côté serveur à l'écriture**.
Aujourd'hui la CI garde chaque texte à chaque PR ; un texte saisi en back-office y échapperait
entièrement, et le back-office deviendrait le seul endroit du produit où le vouvoiement peut
passer.

# D88 — La barre d'onglets dessinée, et une porte d'identité qui parle de sa destination

## Le besoin

**Trois demandes de revue, convergentes.** Une barre d'onglets trop bavarde (cinq mots en
permanence), un escamotage attendu quand on défile, et une rupture de thème entre l'écran
d'ouverture — figé en sombre — et la première page, blanche. Les deux premières ne sont pas des
caprices de forme : une barre qui occupe 90 pt en permanence sur un écran de liste, c'est 10 %
de la surface utile rendue au contenu dès qu'on défile.

**Puis un second besoin, découvert à l'écran.** Les cinq espaces réservés aux membres —
Favoris, Activité, Messages, Publier, Profil — servaient le **même mur** : « Connecte-toi pour
continuer », suivi de « tes trajets, tes messages et ton profil t'attendent ». Or on touche
Favoris, et l'écran répond par une phrase qui ne mentionne même pas les favoris. Ce qui donne
envie de se connecter, c'est la chose **précise** qu'on vient de réclamer, pas un statut
d'adhésion ; et le texte était **faux quatre fois sur cinq**.

## Les règles

| # | Règle |
|---|---|
| **RG-MOB-111** | La barre d'onglets n'affiche le **libellé que de l'onglet actif** ; les quatre autres sont des icônes seules. Deux destinations sur cinq sont indevinables sans leur mot (le colis = « Activité », le squircle mango = « Publier »), le compromis porte donc sur la destination où l'on se trouve |
| **RG-MOB-112** | La barre **s'escamote au geste, jamais au minuteur**. Défilement vers le bas → elle sort ; vers le haut → elle revient ; en haut de liste → elle est toujours visible. Une barre qui disparaît sans qu'on ait rien fait est une barre qu'on croit cassée |
| **RG-MOB-113** | La **mangue est la propriété exclusive de « Publier »**. L'onglet actif se signale en **encre** (glyphe plein + encre pleine + le mot), jamais par une teinte de marque : le squircle doit rester la seule tache chaude et saturée, c'est à cette condition que l'œil le lit comme une **action** et non comme une destination |
| **RG-MOB-114** | L'onglet d'atterrissage s'appelle **« Accueil »** et porte une **maison**. L'écran est un flux localisé et la recherche vit dans la page : « Explorer » mentait, et la maison est la seule icône que tout le monde lit sans libellé |
| **RG-MOB-115** | La **pastille d'identité** montre la **photo** du compte quand il y en a une, les **initiales** sinon, une **silhouette** pour un visiteur anonyme. Les initiales valent **une** lettre de prénom et **une** lettre de nom, quelle que soit la forme reçue du serveur |
| **RG-MOB-116** | L'écran d'ouverture **suit le thème du système**. Ouvrir sur un marine profond pour atterrir sur un fond blanc est une rupture que rien ne justifie |
| **RG-MOB-117** | Un espace réservé aux membres **nomme la destination réclamée** : son titre dit ce qu'on y gagne, jamais « connecte-toi » — le bouton le dit déjà. Le texte générique n'est qu'un repli |
| **RG-MOB-118** | **Le poids du bouton épouse le poids du moment.** Un écran de **décision** (la bienvenue : il n'existe que pour ça) porte des boutons empilés pleine largeur ; une **interruption** (la porte d'identité : l'utilisateur voulait autre chose) porte des boutons compacts. Harmoniser les deux formes reviendrait à dire que tous les moments se valent |
| **RG-MOB-119** | Le **verrou de marque** (« Yamba » sous le symbole) vit à la **porte d'entrée** de l'app, et nulle part ailleurs. À l'intérieur, l'utilisateur sait où il est ; répété, il coûte de la place et ne dit rien |

## Les cinq portes

| Destination | Titre | Corps |
|---|---|---|
| Favoris | Tes favoris t'attendent | Tes trajets enregistrés, tes alertes de route et les Voyageurs que tu suis. |
| Activité | Tes envois et tes trajets, ici | Tes colis en route, les trajets que tu as publiés et les demandes reçues. |
| Messages | Tes conversations t'attendent | Conviens de l'heure et du lieu du rendez-vous avec ton Expéditeur ou ton Voyageur. |
| Publier | Tes kilos libres peuvent rapporter | Annonce ton prochain voyage et reçois des demandes de colis sur ton trajet. |
| Profil | Ton compte Yamba | Tes informations, tes moyens de paiement et tes préférences, au même endroit. |

Aucun des cinq titres ne dit « connecte-toi » : le bouton le dit, trois lignes plus bas.

## Tests d'acceptation

| # | Situation | Attendu |
|---|---|---|
| 1 | Je défile vers le bas dans les résultats d'Accueil | La barre glisse hors de l'écran après ~12 pt de mouvement continu |
| 2 | Je défile vers le haut | Elle revient ; en haut de liste elle est toujours posée |
| 3 | Je pose le doigt sans bouger franchement | Elle ne papillote pas (seuil cumulé, pas par événement) |
| 4 | Je change d'onglet | La barre est reposée, et les quatre icônes inactives n'ont pas bougé d'un point |
| 5 | J'ouvre un clavier | La barre ne se dessine pas tant qu'il est ouvert |
| 6 | VoiceOver parcourt la barre | Chaque onglet est annoncé avec son libellé **et** sa position (« 2 sur 5 »), même sans mot affiché |
| 7 | Je touche Favoris sans être connecté | L'écran dit « Favoris » en haut, puis « Tes favoris t'attendent » — jamais un texte qui parle d'autre chose |
| 8 | Je me connecte depuis cette porte | Le titre « Favoris » **ne change pas de taille** : il était déjà au cran des écrans connectés |
| 9 | Mon compte s'appelle Marven MABIALA, sans photo | La pastille affiche **MM** |
| 10 | Mon compte a une photo de profil | La pastille affiche la photo, qui remplace les initiales |
| 11 | Je me connecte alors que mon compte est en anglais sur un téléphone en français | L'app passe en anglais **immédiatement**, pas au lancement suivant |
| 12 | Mon téléphone est en thème clair | L'écran de bienvenue est clair, et la variante du symbole suit |

## Ce qui reste hors de ce lot

### Montrer ce qu'il y a derrière la porte

La porte occupe le haut de l'écran et laisse ~50 % de vide en bas. C'est la place exacte où
**montrer** deux ou trois trajets réels, estompés ou tronqués, plutôt que de se contenter de
les promettre. Une porte qui laisse entrevoir convertit mieux qu'une porte qui décrit. Lot à
part, non chiffré.

### Les textes des portes ne sont pas pilotables depuis le back-office

Dix textes (cinq destinations × titre et corps), par langue, vivent dans les dictionnaires du
dépôt. Les changer suppose une **publication sur les stores**. C'est le même manque que celui
identifié pour l'écran de bienvenue, et le même futur lot : **D87**.

### Le recours Android n'a pas été vu

Les comportements de la barre dessinée — animations de disposition, flou de repli, retours
haptiques — n'ont été vérifiés que sur simulateur iOS. Le flou y est un repli translucide sur
Android, et c'est assumé : une barre qui flotte au-dessus de n'importe quel écran ne peut pas
désigner la vue qu'elle doit flouter.

---

# D89 — Android doit montrer la même chose qu'iOS, et dans la bonne langue

## Le besoin

Yamba publie **Android d'abord** (D73). L'application est écrite une fois pour les deux
systèmes — mais « une seule base de code » ne veut pas dire « le même écran ». Tant que
personne n'ouvre l'application sur un Android, les endroits où elle se dégrade restent
invisibles : ils ne provoquent ni erreur, ni page blanche, ni alerte.

Le 09/11/2026, premier passage sur émulateur Android. Deux choses que l'Expéditeur d'Android
voyait et que personne n'avait vues.

### Ce qu'il voyait, ① : une page de connexion qui n'a pas l'air finie

Sur l'écran de connexion — la **première** page d'un compte neuf — un émoji clé jaune devant
« Continuer avec e-mail et mot de passe », une coche de traitement de texte dans le badge
« Connexion sécurisée », et le mot « Afficher » écrit en toutes lettres là où iOS montre un
œil. Rien ne tombait en panne. C'est précisément ce qui rend le défaut coûteux : une
application qui a l'air bâclée au premier écran n'obtient pas de deuxième chance.

### Ce qu'il voyait, ② : une date dans la mauvaise langue

Un visiteur dont le téléphone est en anglais parcourt les trajets, puis se connecte avec un
compte français. L'application passe en français — titres, prix, « Nouveau Voyageur » — et les
dates des trajets restent en anglais : « November 13, 2026 » à côté de « 9,50 € ».

Ce n'est pas une traduction oubliée. La date d'un trajet est écrite **par le serveur**, parce
que lui seul sait dans quel fuseau part le trajet : un vol qui décolle à 23 h 30 de Paris n'est
pas le même jour selon qu'on le regarde de Paris ou de Montréal. Afficher la bonne date est
donc un service rendu par le serveur — et il faut la lui redemander quand la langue change.

## Les règles

**RG-D89-1 — Un écran rend la même chose sur les deux systèmes.** Une fonctionnalité qui
n'existe que sur l'un des deux ne peut pas être servie depuis un écran partagé : soit elle a un
équivalent écrit pour l'autre, soit elle n'est pas utilisée. Un « repli » qui dégrade
l'affichage sans prévenir est un défaut, pas une solution.

**RG-D89-2 — Les icônes de l'application sont les mêmes partout.** Une icône est du dessin de
marque : elle ne change pas de forme selon le téléphone. (Conséquence assumée : Yamba renonce
aux symboles natifs d'Apple sur ces écrans, et à leur adaptation automatique à la taille de
texte choisie par la personne.)

**RG-D89-3 — Un texte écrit par le serveur suit la langue de la personne, à tout moment.**
Quand la langue change — connexion, déconnexion, changement de préférence — tout contenu déjà
affiché qui vient du serveur est **redemandé**. Une page qui vient de changer de langue ne
garde aucune phrase de la précédente.

**RG-D89-4 — Mais jamais un appel pour rien.** Si l'écran n'affiche encore aucun résultat, le
changement de langue ne déclenche aucune demande : la suivante partira dans la bonne langue
d'elle-même. Sur un téléphone, un aller-retour réseau inutile se paie en batterie et en
données.

## Tests d'acceptation

| # | Situation | Attendu |
|---|---|---|
| 1 | Écran de connexion ouvert sur Android | Les six icônes sont des dessins, aucun émoji, aucun mot à la place d'une icône |
| 2 | Visiteur en anglais, liste affichée, il se connecte avec un compte français | Les dates passent en français sans aucun geste |
| 3 | Membre français connecté, il se déconnecte sur un téléphone en anglais | Les dates repassent en anglais sans aucun geste |
| 4 | Écran d'accueil jamais lancé, la langue change | Aucune demande au serveur |
| 5 | Une recherche est en cours quand la langue change | La recherche est relancée (sa réponse serait arrivée dans l'ancienne langue) |
| 6 | Une dépendance réservée à Apple est importée par un écran partagé | Le contrôle automatique refuse la modification et nomme le fichier |

## Ce qui reste hors de ce lot

### Le reste du parcours n'a pas été vu sur Android

La recette a couvert l'authentification, les cinq onglets et la porte d'identité. Le tunnel de
réservation et l'écran de paiement n'ont jamais été ouverts sur un Android — et le paiement
réclame de toute façon un build de développement (Expo Go ne contient aucun module natif).

### L'onglet Favoris tient par accident

Il se rafraîchit aujourd'hui pour une raison détournée, pas parce que la règle y est écrite.
Le comportement est juste ; sa cause ne l'est pas. C'est noté dans le code, à l'endroit où
quelqu'un le lira avant d'optimiser.

---

# D90 — L'écran de démarrage ne porte plus que le symbole

## Le besoin

Une application s'ouvre sur un écran que personne ne peut fermer et que tout le monde voit, à
chaque lancement. Celui de Yamba affichait un aplat orange plein, le symbole en blanc dessus et
le mot « Yamba » en très gros — puis l'application s'ouvrait sur une page blanche.

Deux problèmes, et le second est le vrai.

1. **La rupture.** Passer d'un aplat de marque à une page blanche en une fraction de seconde est
   exactement ce qui avait été corrigé sur l'écran de bienvenue : l'ouverture doit ressembler à
   l'application, pas à une affiche.
2. **La répétition.** Le nom « Yamba » est déjà écrit par le téléphone lui-même, sous l'icône, au
   lancement comme dans la liste des applications. L'écrire une troisième fois en 44 points
   n'apprend rien à personne.

## Les règles

**RG-D90-1 — L'écran de démarrage montre le symbole, et rien d'autre.** Pas de fond de marque,
pas de nom, pas de décor.

**RG-D90-2 — Il suit le thème du téléphone.** Fond clair en mode clair, sombre en mode sombre,
comme tout le reste de l'application. C'est le seul écran qu'on ne peut pas fermer : il ne doit
jamais éblouir.

**RG-D90-3 — Le symbole garde ses couleurs.** Le Y est mango sur les deux fonds. Seul le colis
change de teinte en mode sombre, pour rester visible — même règle que partout ailleurs dans
l'application.

**RG-D90-4 — Ce qu'on voit au lancement et ce qu'on voit juste après sont le même écran.**
L'ouverture est dessinée à deux endroits techniques différents ; pour la personne qui lance
l'application, c'est une seule image, qui ne doit ni bouger ni changer de taille.

**RG-D90-5 — L'icône de l'application ne change pas.** Elle garde son fond orange plein : c'est
une contrainte des magasins d'applications, et une icône transparente sur un écran d'accueil
n'existe pas.

## Tests d'acceptation

| # | Situation | Attendu |
|---|---|---|
| 1 | Lancement en mode clair | Y mango, colis teal, fond blanc, aucun texte |
| 2 | Lancement en mode sombre | Y mango, colis turquoise, fond noir, aucun texte |
| 3 | Pendant le chargement de la session | Rien ne bouge : même symbole, même taille, même fond |
| 4 | Écran d'accueil du téléphone | L'icône est inchangée (carré orange, Y blanc) |
| 5 | Quelqu'un modifie une des deux moitiés de l'écran de démarrage | Le contrôle automatique refuse et dit laquelle |

## Ce qui reste hors de ce lot

### L'écran de démarrage réel ne se vérifie pas dans l'outil de recette

La capture à l'origine de cette demande montrait en fait l'écran de chargement d'**Expo Go**,
l'application compagnon utilisée pour tester — qui affiche l'icône et le nom du projet, et
qu'aucun réglage de Yamba ne gouverne. L'écran de démarrage de Yamba n'apparaît que dans une
application compilée. Il a donc été vérifié ici par son jumeau (celui qui prend le relais juste
après, pixel pour pixel identique) et en aperçu ; sa version compilée attend le premier build de
développement.

---

# D91 — L'inscription : ce qu'on promet, à qui, et dans quel ordre

## Le besoin

L'inscription est la première chose qu'un visiteur fait avec Yamba. Elle existait en deux
versions — le site et le téléphone — qui ne disaient pas la même chose, ne demandaient pas la
même chose, et ne les demandaient pas dans le même ordre.

## Les règles

**RG-D91-1 — Un signal de confiance nomme un tiers ou un fait vérifiable.** « Inscription
sécurisée » n'est ni l'un ni l'autre : on se l'accorde à soi-même, et on installe ainsi une
question que le visiteur ne se posait pas. La mention disparaît. « Paiement sécurisé par
Stripe », qui nomme quelqu'un, reste.

**RG-D91-2 — La réassurance répond à l'inquiétude réelle du moment, à l'endroit où elle se
pose.** Au moment de créer un compte, la question est « est-ce que je m'engage ? ». La réponse —
**« Gratuit, sans engagement. »** — est donc sous le bouton, et nulle part ailleurs.

**RG-D91-3 — La page d'inscription s'adresse aux DEUX publics.** Yamba a des Expéditeurs et des
Voyageurs ; les premiers sont les plus nombreux. Le titre d'une page d'inscription générique ne
peut pas en désigner un seul : c'est « Crée ton compte Yamba ».

**RG-D91-4 — On ne demande pas deux fois le mot de passe.** Le gestionnaire de mots de passe
remplit les deux champs d'un coup : la confirmation ne confirme rien. L'œil qui révèle le mot de
passe fait le travail.

**RG-D91-5 — Le collage n'est jamais bloqué dans un champ de mot de passe.** Le bloquer casse
les gestionnaires de mots de passe et pousse les gens vers des mots de passe qu'ils peuvent
taper — donc plus faibles. C'est la recommandation explicite du NCSC et du NIST.

**RG-D91-6 — Le site et l'application proposent les mêmes choses, dans le même ordre.** Mêmes
champs, même enchaînement, mêmes moyens de connexion. Une différence entre les deux doit être
justifiée par le support, jamais subie.

**RG-D91-7 — Le meilleur argument se lit en premier.** Les garanties concrètes d'une page
passent avant son décor.

**RG-D91-8 — Une page a une identité stable.** Son illustration ne change pas d'un chargement à
l'autre, et elle montre ce que le produit fait.

## Tests d'acceptation

| # | Situation | Attendu |
|---|---|---|
| 1 | Page d'inscription, site ou application | Aucune mention de sécurité en tête ; « Gratuit, sans engagement. » sous le bouton |
| 2 | Le visiteur lit le titre | Il ne se sent exclu ni comme Expéditeur ni comme Voyageur |
| 3 | Le visiteur crée un compte | Un seul champ de mot de passe, et le collage y fonctionne |
| 4 | On compare les deux écrans | Mêmes champs, même ordre, mêmes moyens de connexion |
| 5 | On charge la page deux fois | La même illustration, qui montre un colis en voyage |
| 6 | Quelqu'un retire un moyen de connexion d'un seul côté | Le contrôle automatique refuse |

## Ce qui reste hors de ce lot

### Les cinq autres écrans d'authentification portent encore la mention

Connexion, connexion par mot de passe, les deux vérifications par code et « mot de passe
oublié » affichent toujours leur badge de sécurité. La règle RG-D91-1 les condamne, mais leur
revue n'a pas eu lieu : ils passeront un par un, comme celui-ci.

### Le bouton Google est présent mais pas encore branché

Il est affiché des deux côtés, à la demande expresse — le paramétrage viendra après. Sur le
site, il s'annonce « bientôt disponible » tant que la clé n'est pas renseignée.

### Les textes du site ne sont pas encore dans le système de traduction

Les six formulaires d'authentification du site portent leurs textes dans le code, en dur, langue
par langue. C'est pour cela que deux orthographes anglaises du même badge ont pu coexister sans
que rien ne le signale. Lot séparé.

## Amendement du 10/11/2026

**RG-D91-2 est SUPPRIMÉE** (« la réassurance répond à l'inquiétude réelle du moment »). La ligne
« Gratuit, sans engagement. » a été retirée des deux écrans : la page d'inscription n'ajoute
rien, elle demande ce qu'il lui faut et s'arrête là. Ce qui reste de l'esprit de la règle est
dans RG-D91-1 : on ne met pas de texte de réconfort, ni abstrait ni concret.

**RG-D91-9 — Un écran d'inscription tient sur un écran.** Si l'on doit faire défiler pour
découvrir qu'il existe d'autres moyens de s'inscrire, ces moyens n'existent pas. La contrainte se
vérifie sur le plus petit appareil visé, pas sur le plus grand.

**RG-D91-10 — Les exemples d'un formulaire forment un seul personnage.** « Marie », « Love »,
`marielove@email.com` : un exemple qui se lit d'un bloc aide, trois exemples sans rapport
distraient. L'adresse d'exemple complète n'apparaît que là où les champs de nom existent — la
page de connexion garde une adresse générique.

### Test d'acceptation ajouté

| # | Situation | Attendu |
|---|---|---|
| 7 | Page d'inscription ouverte sur le plus petit iPhone visé | Tout est visible sans défiler, y compris les moyens de connexion et le lien vers la connexion |

---

# D92 — La vérification du code : ce qu'on montre à quelqu'un qui attend

## Le besoin

Entre « je remplis le formulaire » et « j'ai un compte », il y a un écran que personne ne
regarde jamais longtemps en conception, et que tout le monde traverse : celui où l'on saisit le
code à six chiffres reçu par e-mail.

C'est pourtant **le seul écran du produit où l'utilisateur sort de Yamba**. Il quitte l'onglet
ou l'application, va dans sa boîte mail, et doit vouloir revenir. Tout ce qui s'y passe mal se
paie en inscriptions perdues — et personne ne vient s'en plaindre, puisque le compte n'existe
pas encore.

Les deux versions — le site et le téléphone — ne disaient pas la même chose, ne validaient pas
de la même façon, et n'affichaient pas l'adresse de la même manière.

## Les règles

**RG-D92-1 — On masque l'adresse que l'utilisateur n'a pas tapée ; on affiche en clair celle
qu'il vient de taper.** Masquer une adresse protège quand elle vient du dossier serveur et
qu'on ignore si celui qui regarde l'écran en est le titulaire (récupération de compte, défi de
connexion). Quand elle a été saisie trente secondes plus tôt sur le même appareil, le masque ne
protège de rien — et il **empêche de voir la faute de frappe**, qui est la cause la plus
fréquente du « je n'ai pas reçu le code ». `c*********a@g***.com` rend `gmial.com` et
`gmail.com` identiques.

**RG-D92-2 — Une étape de tunnel ne vend pas, elle rassure.** L'argumentaire produit s'adresse
à quelqu'un qui hésite encore. Servi après la signature, il occupe la place de la seule
information utile à ce moment-là : *et si le mail n'arrive pas ?*

**RG-D92-3 — Une promesse de nombre d'étapes engage le produit.** « Plus qu'une étape ! » ne
peut s'écrire que si c'est la dernière. Si le parcours en impose une de plus, c'est le parcours
qui change, pas la phrase qui s'adoucit.

**RG-D92-4 — Six cases remplies déclenchent la vérification.** Un code complet qui ne fait rien
tant qu'on n'a pas cliqué est une impasse silencieuse. Le bouton reste — et quand on le presse
sans avoir fini, il **nomme ce qui manque** plutôt que de rester grisé sans explication.

**RG-D92-5 — Une case dans laquelle on doit taper ne peut pas être de la couleur de la page.**
Formulée en mesure : la limite d'un contrôle de saisie tient 3:1 de contraste avec son fond
(WCAG 2.1 SC 1.4.11), et le texte qui dit quand on pourra agir tient 4,5:1.

**RG-D92-6 — Un seul compte à rebours à l'écran.** Celui qui dit quand on pourra AGIR. Celui
qui dit combien de temps il reste ne paraît qu'à sa dernière minute, c'est-à-dire quand il
devient actionnable. Une horloge qui tourne sur une attente qu'on ne contrôle pas n'informe
pas : elle inquiète.

**RG-D92-7 — L'aide arrive quand elle sert.** « Vérifie tes spams » affiché à la seconde zéro
reproche à l'utilisateur un retard qui n'existe pas encore. Et une phrase ne se termine jamais
sur un geste indisponible : pendant l'attente, elle se tient seule.

**RG-D92-8 — Un geste proposé mène quelque part de vivant.** « Ouvrir ma boîte mail » n'apparaît
que si l'on sait où elle est. Un domaine inconnu ne déclenche aucune proposition : faire sortir
quelqu'un du tunnel vers une page morte est pire que de ne rien proposer.

## Tests d'acceptation

| # | Situation | Attendu |
|---|---|---|
| 1 | J'arrive sur l'écran | mon adresse est lisible **en entier**, « Modifier » à côté |
| 2 | Je me suis trompé de domaine | je le vois, et je corrige sans recommencer en aveugle |
| 3 | J'arrive sur l'écran | le curseur est déjà dans la première case |
| 4 | Je colle mon code à six chiffres | la vérification part **sans que je clique** |
| 5 | Je presse « Valider » avec trois chiffres | on me dit qu'il en manque, pas un bouton muet |
| 6 | Mon compte vient d'être activé (site) | je suis **connecté**, pas renvoyé vers la connexion |
| 7 | Je recharge la page puis je valide | je retombe sur la connexion préremplie, « compte activé » |
| 8 | J'arrive sur l'écran | **un seul** compte à rebours est visible |
| 9 | Il reste moins d'une minute au code | la validité apparaît, en ambre |
| 10 | T+5 s | on m'annonce le délai normal, on ne m'envoie pas dans mes spams |
| 11 | T+30 s | on me propose les spams **et** l'heure à laquelle je pourrai redemander |
| 12 | T+60 s | « Renvoyer le code » est offert, et la phrase se referme dessus |
| 13 | Mon adresse est `@gmail.com` | « Ouvrir ma boîte mail » m'y emmène |
| 14 | Mon adresse est `@mon-entreprise.fr` | aucun bouton — pas de page morte |
| 15 | Thème sombre | je vois les six cases sans les chercher |
| 16 | Je passe du formulaire au code | le décor de gauche ne change pas |

## Ce qui reste hors de ce lot

**La navigation haute du site reste offerte pendant la vérification.** « Partager un trajet » et
« Connexion » invitent à quitter un tunnel à mi-chemin, et « Connexion » propose un compte qui
n'existe pas encore. Le bandeau est monté pour **toutes** les pages : le retirer ici seulement
créerait l'incohérence que ce lot corrige. Décision séparée, **D93 candidate**.

**Les quatre autres écrans d'authentification** gardent leur composition et leur discours —
leur revue n'a pas eu lieu. Seule la règle RG-D92-1 leur a été appliquée, parce que c'est une
règle et non une retouche d'écran.

**Le délai réel d'arrivée du mail** n'a pas été mesuré en conditions réelles. Si l'envoi prend
dix secondes, aucun travail de texte ne sauvera cet écran.

---

# D94 — L'email d'activation : ce qu'il montre de Yamba

## Le besoin

L'email d'activation est, pour beaucoup, **la première chose signée Yamba qui entre chez eux**.
Il arrive dans une boîte où il côtoie des marques installées, et il n'a que quelques secondes
pour ne pas ressembler à un message automatique de plus.

Jusqu'ici il n'en portait pas le logo : seulement le mot « YAMBA » en capitales espacées, au
même endroit — c'est-à-dire la troisième fois que le nom apparaissait à l'écran, après
l'expéditeur affiché par le client mail et la mention de pied de page.

## Les règles

**RG-D94-1 — Un email porte la marque par un dessin, pas par la répétition de son nom.** Le
nom est déjà dit par l'expéditeur et par le pied de page. Une troisième mention ne renforce
rien : elle occupe la place.

**RG-D94-2 — Une image dans un email s'affiche toujours, ou n'y est pas.** Une image chargée
depuis un serveur distant ne paraît que si le client du destinataire accepte de la charger. Un
logo visible une fois sur deux est pire qu'un email sans logo : il fait douter du reste.

**RG-D94-3 — Un code de sécurité n'a pas l'air d'un coupon.** La bordure en tirets est le motif
du ticket à découper. Un code d'activation est le contraire : une donnée à recopier vite, à ne
transmettre à personne.

**RG-D94-4 — Un email déclare ses couleurs.** Sans déclaration, les clients en mode sombre
inversent ce qu'ils veulent — ici la carte blanche, pas le bandeau coloré : le message arrive à
moitié retourné.

**RG-D94-5 — Ce que l'email DIT et ce qu'on ENVOIE sont deux choses.** Le texte d'un email ne
connaît ni pièce jointe ni fournisseur. Changer de fournisseur ne doit jamais obliger à
réécrire une phrase.

## Tests d'acceptation

| # | Situation | Attendu |
|---|---|---|
| 1 | Je reçois l'email dans Gmail | le symbole Yamba s'affiche **sans que j'aie à autoriser les images** |
| 2 | Je reçois l'email hors ligne, ou images bloquées | le symbole s'affiche quand même (il voyage AVEC le message) |
| 3 | Je regarde la liste des pièces jointes | **aucun trombone** : l'image est dans le corps, pas à côté |
| 4 | Je lis l'email en mode sombre | la carte et le bandeau sont cohérents, pas l'un inversé et l'autre non |
| 5 | Je regarde le bloc du code | les six chiffres sont **centrés** dans leur cadre |
| 6 | Je compte les mentions « Yamba » dans le corps | une de moins qu'avant — le dessin a remplacé le mot |
| 7 | L'envoi passe par Resend | même rendu que par SMTP : une seule mise en page pour tous |

## Ce qui reste hors de ce lot

**L'email ne propose aucun bouton.** Le code doit être recopié à la main, même quand on lit son
courrier sur l'appareil où l'on s'inscrit. Un lien d'activation direct existe déjà côté site :
le brancher supprimerait cette recopie.

**L'encadré d'expiration mélange deux messages** — « ce code expire dans 10 minutes », qui est
une information neutre, et « si vous n'êtes pas à l'origine de cette demande, ignorez cet
email », qui est un avertissement. Les présenter ensemble, en ambre, rend inquiétant ce qui ne
l'est pas.

Les deux touchent la **rédaction des quinze emails dans les deux langues** : lot à part.

---

## Amendement D92 — la largeur des pages d'inscription

Retour de revue du 10/11 : *« le contenu doit rester en largeur entre le logo Yamba et
Connexion ».*

**RG-D92-9 — Le contenu d'une page s'aligne sur son en-tête.** Les deux pages d'inscription
s'étendaient d'un bord à l'autre de l'écran, si bien que le logo et le lien de connexion
étaient les deux seuls éléments à respecter une marge : plus l'écran était large, plus le
désalignement se voyait.

Appliqué aux **deux** pages — l'inscription et sa vérification sont deux étapes du même geste,
et n'en aligner qu'une recréerait la rupture visuelle que D92 venait de supprimer.

### Amendement du 10/11/2026 — RG-D92-10

**RG-D92-10 — Une page du site n'a pas de cadre.** Ce qui est encadré se lit comme un objet
posé sur la page : une carte, une fenêtre, quelque chose qu'on peut fermer. L'inscription n'est
pas cela — elle **est** la page. Le contenu s'aligne sur l'en-tête, et s'arrête là : pas de
bordure, pas de coins arrondis, pas de marge qui le détache du reste.

La séparation entre les deux moitiés est déjà portée par le dégradé de la colonne de gauche. Un
trait en plus ne sépare rien qui ne le soit déjà.

| # | Situation | Attendu |
|---|---|---|
| 17 | J'ouvre l'inscription sur un grand écran | le contenu s'aligne sur le logo et sur « Connexion », **sans cadre autour** |

---

# D95 — Une seule écriture pour un seul produit

## Le besoin

Un Expéditeur qui s'inscrit sur le site puis ouvre l'application doit reconnaître **le même
produit**. Les couleurs étaient les mêmes, les mots étaient les mêmes depuis D91 et D92 — mais
pas l'écriture. Le site compose dans la police de la marque ; le téléphone composait dans celle
du système, c'est-à-dire dans celle de tout le monde.

Personne ne sait nommer ce qui cloche quand une écriture change. On dit « ça fait moins fini »,
ou, comme ici trois fois de suite : **« c'est trop gras »**.

## Les règles

**RG-D95-1 — Les deux applications écrivent dans la même police.** Elle fait partie de la
marque, au même titre que la mangue et le teal. Une application qui emprunte l'écriture du
système ressemble au système, pas à Yamba.

**RG-D95-2 — Une graisse porte un rôle, pas un nombre.** Corps, libellé, titre, bouton. On
choisit « libellé » et la valeur suit ; on ne choisit pas « 500 » en espérant que ce soit un
libellé.

**RG-D95-3 — L'écriture est prête avant le premier mot affiché.** Sinon l'application s'ouvre
dans une police et bascule dans une autre sous les yeux de la personne — sur le seul écran
qu'elle ne peut pas fermer.

**RG-D95-4 — Un bouton qui travaille ne change ni de taille ni de mot.** Il montre qu'il
travaille, c'est tout. Changer le libellé donne un mot de plus à lire qui n'apprend rien ;
changer la largeur fait sauter la page au moment où l'on vient de cliquer.

**RG-D95-5 — Un bouton qui a réussi ne redevient pas cliquable.** Entre la réussite et l'écran
suivant, il reste occupé. Le rendre disponible une fraction de seconde, c'est inviter au second
envoi.

## Tests d'acceptation

| # | Situation | Attendu |
|---|---|---|
| 1 | Je passe du site à l'application | **la même écriture**, à la même épaisseur |
| 2 | J'ouvre l'application | aucun changement de police après l'affichage |
| 3 | Je compare un titre web et son jumeau mobile | même poids visuel, pas seulement même nombre |
| 4 | Je valide un formulaire | le bouton garde **exactement** sa taille et son mot |
| 5 | Je valide un formulaire | il montre qu'il travaille, et ne se laisse plus cliquer |
| 6 | La validation réussit | il reste occupé jusqu'à l'écran suivant |
| 7 | La validation échoue | il redevient disponible, et l'erreur est lisible |

## Ce qui reste hors de ce lot

**L'application n'a pas été ouverte sur Android** depuis la bascule — or c'est le système où un
mauvais câblage de police se serait vu le plus nettement. Yamba publie Android d'abord : cette
vérification est due.

**Les italiques n'ont pas été embarquées.** Aucun écran n'en utilise aujourd'hui ; le jour où
l'un en demandera, il faudra les charger plutôt que de laisser le système en fabriquer une en
penchant les lettres.

## Amendement du 11/11/2026 — le pied d'écran est un rôle, pas cinq décisions

Trois écrans de l'application, et deux pages du site, portent la même ligne tout en bas :
« Pas encore de compte ? », « Déjà un compte ? », « Plus tard ». Elle fait partout le même
travail — **offrir une porte à qui n'est pas au bon endroit** — et s'écrivait partout
différemment. Personne ne s'en plaint jamais nommément : on dit que l'application « n'a pas
l'air finie ».

**RG-D95-6 — Une ligne de sortie se compose de la même façon partout, dans les deux
applications.** Même taille, même épaisseur : celle de la mention légale. Un bas d'écran
n'a pas à se signaler — il doit se trouver quand on le cherche, et se taire sinon.

**RG-D95-7 — L'encre, elle, dit l'intention.** Une sortie qui mène à l'écran jumeau
(connexion ↔ inscription) prend la couleur de la marque ; une sortie qui **décline** une
proposition (« Plus tard ») reste grise. Même gabarit, deux intentions — les confondre
reviendrait à proposer et à refuser sur le même ton.

### Tests d'acceptation

| # | Situation | Attendu |
|---|---|---|
| 8 | Je passe de la connexion à l'inscription, sur l'un ou l'autre support | la ligne du bas est **identique** des deux côtés |
| 9 | Je compare les trois bas d'écran de l'application | une seule taille, une seule épaisseur |
| 10 | Je regarde « Plus tard » sur l'écran de bienvenue | même gabarit que les deux autres, mais **gris** : il décline |
| 11 | Un écran nouveau ajoute une ligne de sortie | il réemploie le gabarit ; recopier les valeurs est refusé par les fiches |

# D96 — Se connecter, c'est le même geste sur les deux écrans

## Le besoin

Quelqu'un qui s'est inscrit sur le téléphone et qui revient par le site doit retrouver **le
même geste**. Jusqu'ici il en trouvait un autre : le site demandait tout en une fois, proposait
d'abord Google et Facebook, et ne disait pas la même phrase.

L'arbitrage du 11/11 : **c'est le site qui s'aligne**, parce que c'est le parcours du téléphone
qui porte l'intention — on demande d'abord **qui tu es**, et seulement ensuite comment tu le
prouves.

## Les règles

**RG-D96-1 — La connexion se fait en deux temps : l'adresse, puis la preuve.** Les autres
façons d'entrer (mot de passe, Google, Facebook) sont proposées à la **première** étape, sous
la question, jamais au-dessus d'elle.

**RG-D96-2 — L'adresse se confirme avant de continuer.** Elle reste affichée ensuite, en clair,
avec « Modifier » à côté : on ne demande jamais un mot de passe sans montrer pour quel compte.

**RG-D96-3 — Qui entre par « e-mail et mot de passe » ne confirme rien.** On n'a pas demandé à
l'adresse d'être le chemin : la confirmation ne sert qu'à celui qui l'a choisie.

**RG-D96-4 — Un refus dit sa vraie raison.** Mot de passe faux, trop de tentatives, compte
suspendu : trois situations, trois phrases, les mêmes des deux côtés. Jamais « connexion
impossible pour le moment » quand le produit sait pourquoi.

**RG-D96-5 — La connexion ne juge pas le mot de passe, elle le vérifie.** Aucune règle de
longueur ni de composition n'est appliquée ici : un mot de passe plus ancien que la politique
actuelle doit pouvoir être essayé, et c'est le serveur qui tranche.

**RG-D96-6 — Aucun écran ne s'auto-décerne un label de sécurité** (rappel de RG-D91-1, qui
n'avait pas été appliqué à la connexion).

## Tests d'acceptation

| # | Situation | Attendu |
|---|---|---|
| 1 | J'arrive sur la connexion du site | un seul champ : l'adresse ; « Continuer » éteint tant qu'elle n'est pas valide |
| 2 | Je saisis mon adresse et je continue | elle m'est montrée en toutes lettres, et je peux revenir |
| 3 | Je confirme | le mot de passe, avec mon adresse affichée et modifiable |
| 4 | Je choisis « Continuer avec e-mail et mot de passe » | j'arrive directement au mot de passe, sans confirmation |
| 5 | Je me trompe de mot de passe | « E-mail ou mot de passe incorrect. » — le même texte que sur le téléphone |
| 6 | Mon compte est suspendu | on me le dit, au lieu d'un message générique |
| 7 | Mon mot de passe fait 6 caractères (compte ancien) | l'écran l'envoie : c'est le serveur qui répond |
| 8 | Ma session expire au milieu d'une action | la fenêtre propose **le même** parcours en deux temps, et la page ne bouge pas |

# D97 — Retrouver son mot de passe, sans que l'écran en dise trop

## Le besoin

Trois écrans que personne ne regarde quand tout va bien, et que tout le monde regarde le jour
où il est bloqué dehors. Ils doivent être **exactement aussi soignés** que l'inscription — or
l'écran du code y était resté dans sa version d'avant la refonte, parce qu'il en existait une
seconde copie que rien ne signalait.

## Les règles

**RG-D97-1 — L'écran de saisie du code est le même pour tous les parcours.** Inscription ou mot
de passe oublié : mêmes cases, même aide, même compte à rebours. Une amélioration profite aux
deux, un défaut se corrige une fois.

**RG-D97-2 — Le parcours « mot de passe oublié » ne révèle jamais qu'un compte existe.** La
phrase est conditionnelle (« si un compte existe, un code a été envoyé à… ») et le message est
identique que l'adresse soit connue ou non.

**RG-D97-3 — Un seul champ de mot de passe, et le collage est autorisé.** La confirmation
double le risque de faute sur un champ qu'on ne relit pas ; interdire le collage écarte les
mots de passe générés par un gestionnaire, c'est-à-dire les meilleurs.

**RG-D97-4 — Une étape expirée propose de recommencer, elle n'affiche pas une erreur.** Et elle
le sait parce que le serveur le dit, pas parce qu'un mot anglais apparaît dans une phrase.

**RG-D97-5 — L'adresse reste visible d'un bout à l'autre du parcours** — jusqu'à l'écran du
nouveau mot de passe, qui dit pour quel compte on le change.

**RG-D97-6 — Les exigences du mot de passe sont les mêmes à l'inscription et à la
réinitialisation.** Une seule définition : si elle change, elle change partout.

## Tests d'acceptation

| # | Situation | Attendu |
|---|---|---|
| 1 | Je demande un code avec une adresse inconnue | le même écran et le même message qu'avec une adresse connue |
| 2 | Je saisis le 6ᵉ chiffre | la vérification part d'office, sans cliquer |
| 3 | Je colle le code reçu | les six cases se remplissent |
| 4 | Je ne reçois rien | sous 20 s l'écran annonce le délai normal ; ensuite seulement il parle des spams ; le renvoi apparaît quand il devient possible |
| 5 | J'arrive à l'écran du nouveau mot de passe | mon adresse y est écrite, et il n'y a qu'un seul champ |
| 6 | Je colle un mot de passe généré | il est accepté |
| 7 | Mon étape a expiré | un écran dédié propose de redemander un code |
| 8 | Je choisis un mot de passe trop faible | l'écran nomme le critère manquant — le même qu'à l'inscription |

# D93 — Dans un tunnel, on ne propose pas la sortie

## Le besoin

Une personne qui crée un compte, se connecte ou récupère son mot de passe est **en train de
faire une seule chose**. Pendant ces six écrans, l'en-tête du site lui proposait un bouton
mangue « Partager un trajet », un lien « Connexion » (vers un compte qui n'existe pas encore),
sa messagerie, ses notifications et son menu de compte. Chacun de ces éléments est une raison
de ne pas finir.

Le produit avait déjà tranché cette question **une fois**, pour l'étape de paiement d'une
réservation, le 17 octobre. La décision n'avait jamais été étendue, parce qu'elle avait été
écrite à l'intérieur du composant qui s'en servait plutôt que posée comme une règle.

## Les règles

**RG-D93-1 — Un écran d'entonnoir ne propose aucune action concurrente.** Sur les six pages
d'authentification et sur l'étape de paiement, l'en-tête ne porte ni appel à l'action, ni
raccourci de navigation, ni geste de session (notifications, messages, menu du compte,
recherche par raccourci clavier).

**RG-D93-2 — Il reste toujours exactement une sortie, et elle est neutre.** Le logo demeure un
lien vers l'accueil. Un entonnoir sans issue est hostile, et le navigateur garde de toute façon
son bouton Retour : prétendre la porte fermée serait mentir.

**RG-D93-3 — Changer de langue ou de thème n'est pas sortir.** Ces deux réglages restent
disponibles sur les écrans d'authentification : ils ne quittent pas la page, ils la rendent
lisible. Quelqu'un qui arrive sur l'inscription depuis un e-mail en anglais n'a aucun autre
moyen de revenir au français.

**RG-D93-4 — La liste des écrans d'authentification n'existe qu'une fois.** Toute page du
groupe `(auth)` en fait partie, y compris les pages techniques. Une nouvelle page
d'authentification entre dans la règle le jour où elle est créée, sans quoi un test échoue.

**RG-D93-5 — Ce qui est vrai pendant le chargement est vrai après.** Les portes de sortie ne
doivent pas apparaître « le temps que la page se charge » : l'état d'attente montre le même
en-tête que l'état final.

**RG-D93-6 — Un signal de confiance nomme un tiers ou un fait vérifiable** (reprise de
RG-D91-1, appliquée au tunnel de paiement). « Réservation sécurisée » n'engage personne ;
« Paiement sécurisé par Stripe » nomme qui garantit quoi.

**RG-D93-7 — Les deux applications ferment le même tunnel.** Sur le téléphone, le groupe
d'écrans d'authentification ne monte ni barre de navigation ni barre d'onglets : l'authenti-
fication est une parenthèse au-dessus de l'application, jamais une destination. Le site dit
désormais la même chose. Seuls les deux réglages diffèrent, parce que le téléphone suit la
langue et le thème du système.

## Tests d'acceptation

| # | Situation | Attendu |
|---|---|---|
| 1 | J'ouvre l'inscription | aucun bouton « Partager un trajet », aucun lien « Connexion » dans l'en-tête |
| 2 | J'ouvre n'importe laquelle des six pages d'authentification | le logo, le choix de la langue et le thème — rien d'autre |
| 3 | Je clique le logo depuis l'inscription | je reviens à l'accueil (la sortie existe, une fois) |
| 4 | Je regarde l'en-tête **pendant** que la page charge | il montre déjà l'en-tête réduit, sans clignotement du bouton mangue |
| 5 | Je change la langue depuis l'écran du code | la page reste la même, dans l'autre langue |
| 6 | J'ouvre l'étape de paiement d'une réservation | la mention lue est « Paiement sécurisé par Stripe » |
| 7 | Je suis connecté et j'ouvre une page d'authentification | ni cloche, ni messagerie, ni menu de compte |
| 8 | Une septième page d'authentification est ajoutée au code sans entrer dans la règle | un test échoue avant la fusion |

# D98 — Savoir que ça travaille, sans perdre le bouton

## Le besoin

Entre le clic sur « Se connecter » et la réponse du serveur, il s'écoule un temps que personne
ne contrôle. Pendant ce temps, l'écran doit dire **trois choses** : que le geste a été pris en
compte, que quelque chose est en cours, et qu'il ne sert à rien de cliquer une seconde fois.

L'état précédent disait les trois — mais en rendant le libellé du bouton invisible tout en lui
gardant sa place. Vu sur un téléphone, cela ne se lit pas comme une attente : cela se lit comme
un bouton qui **pulse**, c'est-à-dire comme un défaut d'affichage.

## Les règles

**RG-D98-1 — Un bouton qui travaille le montre par une animation, jamais par un changement de
mot.** « Connexion… » n'apprend rien de plus que l'indicateur, et oblige le bouton à changer de
largeur sous le doigt.

**RG-D98-2 — Un bouton ne change jamais de taille pendant l'attente.** Ni en largeur, ni en
hauteur : la place de l'indicateur est réservée par la mise en page, pas par le contenu.

**RG-D98-3 — Un bouton garde son nom quand son texte disparaît.** Ce qui est caché à l'œil
reste annoncé à l'oreille : une personne qui navigue au lecteur d'écran doit continuer
d'entendre « Se connecter », pas « bouton ».

**RG-D98-4 — L'attente ne s'arrête pas avant que l'écran ne change.** En cas de succès on
navigue : l'indicateur part avec l'écran. Un bouton qui redevient cliquable une fraction de
seconde avant la navigation invite au double envoi.

**RG-D98-5 — Les deux applications attendent de la même façon.** Mêmes points, même rythme,
même amplitude sur le téléphone et sur le site. Une différence d'attente entre les deux n'est
pas une adaptation à la plateforme, c'est une dérive.

**RG-D98-6 — Mouvement réduit : on retire le mouvement, pas le signal.** Quand le système
demande moins d'animation, les points cessent de bouger et restent affichés.

**RG-D98-7 — Un indicateur n'est pas un CTA.** Un lien de texte (« Renvoyer le code ») garde un
indicateur discret à sa mesure ; la règle ci-dessus porte sur les boutons d'action.

## Tests d'acceptation

| # | Situation | Attendu |
|---|---|---|
| 1 | Je clique « Se connecter » | le libellé cède la place à trois points animés, le bouton ne bouge pas d'un pixel |
| 2 | Je regarde le même écran sur le téléphone et sur le site | même attente, même rythme |
| 3 | Je navigue au lecteur d'écran et je lance la connexion | le bouton reste annoncé par son nom, et il est annoncé occupé |
| 4 | La connexion réussit | l'attente ne s'interrompt pas avant le changement d'écran |
| 5 | Je clique une seconde fois pendant l'attente | rien ne part (le bouton est inactif) |
| 6 | J'ai demandé « réduire les animations » dans mon système | les points sont là, immobiles |
| 7 | Je demande un nouveau code depuis l'écran de saisie | le lien « Renvoyer le code » garde son indicateur discret |

# D99 — Savoir ce qu'on va payer, d'un coup d'œil

## Le besoin

La page de résultats est l'écran où un Expéditeur compare. Pour comparer, il lui faut **un seul
chiffre par offre**, exprimé dans l'unité de sa décision : ce que *son* colis va lui coûter.

Elle affichait l'inverse : un prix au kilo en gros — une unité que personne n'envoie — et le
total en plus petit, en gris, sous une accumulation de mentions. Pire, les deux applications
n'annonçaient pas le même montant pour le même trajet.

## Les règles

**RG-D99-1 — Le prix affiché est le même partout, au centime près.** Site et téléphone, à la
virgule et à la décimale près. Deux décimales toujours, jamais d'arrondi à l'euro : ce montant
sera comparé au prix définitif à la réservation.

**RG-D99-2 — Le gros chiffre d'une carte est ce que l'envoi coûte, tout compris**, pour un
colis donné. Le prix au kilo sert à comparer des offres entre elles ; il n'a pas sa place en
tête de carte, et reste consultable sur la page du trajet.

**RG-D99-3 — Tant que l'Expéditeur n'a rien choisi, les prix sont calculés pour un colis de
référence de 2 kg, et l'écran le dit.** Un contrôle qui affiche une valeur doit l'appliquer.

**RG-D99-4 — Supposer un poids ne retire jamais un trajet de la liste.** Un poids *choisi*
filtre (les trajets sans assez de place sortent) et trie ; un poids *supposé* ne fait
qu'estimer. Une page qui annonce montrer tous les trajets les montre tous.

**RG-D99-5 — La place restante ne s'affiche que lorsqu'elle contraint.** « 23 kg disponibles »
pour un colis de 2 kg n'informe de rien : un signal de rareté toujours présent n'est plus un
signal.

**RG-D99-6 — Aucun Voyageur n'est étiqueté par ce qu'il n'a pas.** La liste de résultats ne
porte pas de mention « Nouveau Voyageur » : celui qui a une note montre son étoile, la
différence se voit d'elle-même. L'information reste disponible là où la question se pose —
page du trajet, réservation, fiche membre.

**RG-D99-7 — Une carte est un seul objet.** Pas de bandeaux ni de traits internes : les groupes
se lisent par l'espace. Et l'état survolé ou sélectionné au clavier doit rester visible.

## Tests d'acceptation

| # | Situation | Attendu |
|---|---|---|
| 1 | J'ouvre la page sur le site, puis la même sur le téléphone | le même trajet affiche le même prix, au centime près |
| 2 | Je regarde une carte | le plus gros chiffre est ce que l'envoi me coûte, et la ligne dessous dit pour quel colis |
| 3 | Je n'ai touché à rien | les prix sont ceux d'un colis de 2 kg, et le panneau de gauche l'annonce |
| 4 | Je règle mon colis à 10 kg | les prix suivent, et les trajets sans assez de place quittent la liste |
| 5 | Je compare le nombre de trajets avant et après avoir touché le curseur | avant, aucun trajet n'a été retiré |
| 6 | Un trajet n'a presque plus de place | la capacité restante s'affiche ; sinon elle reste masquée |
| 7 | Un Voyageur n'a pas encore de note | rien n'est écrit à la place de son étoile |
| 8 | Je parcours la page au clavier | la carte sélectionnée est visible sans ambiguïté |

# D99 bis — Dire une hypothèse sans la faire passer pour une règle

## Le besoin

Sous le prix de chaque carte, une ligne précise pour quel colis ce prix a été calculé. Écrite
« pour 2 kg, tout compris », elle se lisait comme une **condition d'achat** : faut-il 2 kg ?
peut-on envoyer moins ? Ces questions sont celles de l'utilisateur, posées en regardant l'écran.

C'est un cas d'école : l'information était exacte, et le message faux.

## Les règles

**RG-D99-8 — Une valeur supposée se présente comme une estimation.** Tant que l'Expéditeur n'a
pas indiqué son colis, la carte annonce « estimation pour 2 kg » — jamais une formule qui
pourrait se lire comme un seuil.

**RG-D99-9 — Dès que l'Expéditeur a choisi, l'écran le lui rend.** La mention devient « pour ton
colis de 5 kg » : ce n'est plus une hypothèse, c'est sa demande.

**RG-D99-10 — Le minimum de facturation s'explique là où l'on règle son colis**, pas sur chaque
carte. Il existe (2,3 kg), il est dit une fois, au bon endroit — et aucune carte ne le
contredit ni ne le réinvente.

**RG-D99-11 — On lit le prix, puis pour quoi.** Le montant vient en premier sur les deux
applications.

**RG-D99-12 — Une hiérarchie ne se joue pas sur la seule couleur.** Un pays écrit à la taille
d'une ville pèse autant qu'elle, même en plus pâle.

## Tests d'acceptation

| # | Situation | Attendu |
|---|---|---|
| 1 | J'arrive sur la page sans rien régler | sous chaque prix : « estimation pour 2 kg » |
| 2 | Je règle mon colis à 5 kg | la mention devient « pour ton colis de 5 kg » |
| 3 | Je veux envoyer une enveloppe de 200 g | rien sur la carte ne me dit que c'est impossible |
| 4 | Je cherche le minimum de facturation | il est écrit dans le panneau où je règle mon colis |
| 5 | Je compare le site et le téléphone | même ordre : le prix, puis la mention |
| 6 | Je lis une carte | la ville ressort du pays sans effort |

---

# D100 — Un écran n'affirme rien qu'il n'applique (14/11/2026)

## Le besoin

Un Expéditeur décide à partir de ce que l'écran lui dit. Quand l'écran dit une chose et que le
produit en fait une autre, il ne s'agit pas d'un défaut d'esthétique : **il prend sa décision sur
une information fausse**, sans aucun moyen de s'en apercevoir. Quatre affirmations de ce type
vivaient sur la page de résultats.

Le cas le plus coûteux : un trajet du 15 novembre affiché **sous** un trajet du 18, sur une page
dont le tri coché promettait l'ordre chronologique. L'Expéditeur pressé lit les premières lignes.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D100-1** | Le tri **coché** est le tri **appliqué**. Le paramètre est toujours transmis au serveur, jamais omis au motif qu'il serait « le défaut ». | Un défaut écrit des deux côtés d'un contrat finit par diverger : ici le serveur avait changé le sien et aucun des deux clients ne l'avait suivi. |
| **RG-D100-2** | Tout tri appliqué par le serveur est **nommé** dans l'interface, et sélectionnable. | Un classement appliqué sans être nommé est impossible à retrouver une fois quitté. |
| **RG-D100-3** | Le tri par défaut d'une page d'atterrissage est **la pertinence** (proximité + qualité, D80), et elle s'affiche sous son nom : « Les plus pertinents ». | C'est le meilleur classement pour découvrir l'offre ; il n'avait pas à emprunter le nom d'un autre. |
| **RG-D100-4** | La mention sous un prix nomme le poids que ce prix **facture**, jamais un poids qui ne changerait pas le montant. | Sous le plancher de 2,3 kg (RG-D81), 1,5 kg et 2 kg coûtent la même chose : nommer 1,5 kg faisait passer un contrôle actif pour un contrôle inerte. |
| **RG-D100-5** | Un compteur de vues ne s'affiche qu'à partir de **15 vues**, sur les deux fronts. | En dessous, le compteur publie l'impopularité de l'offre au lieu de la servir. Même doctrine que RG-D99 pour « Nouveau Voyageur ». |
| **RG-D100-6** | Un filtre **sans résultat** s'efface (opacité 0,5) mais **reste activable**, sur les deux fronts. | À zéro, le filtre est le chemin de **sortie** de la recherche qui ne rend rien : le désactiver enferme. |
| **RG-D100-7** | Un titre de section n'est rendu que si sa section l'est. | Un titre orphelin annonce un contenu absent, à l'œil comme au lecteur d'écran. |
| **RG-D100-8** | Un panneau porte le nom de ce qu'il contient, pas d'une de ses parties. | « Trier par » coiffait le tri, la confiance, le poids et les familles. |
| **RG-D100-9** | Un écran de chargement dessine la mise en page qui va **réellement** arriver. | Un squelette est une promesse : s'il montre l'ancienne carte, chaque résultat saute à l'arrivée des données. |

## Ce que l'Expéditeur gagne, et ce qu'il perd

**Il gagne** un ordre de résultats conforme à ce qu'il a demandé, un prix dont la mention
correspond au montant, et des filtres qui ne l'enferment plus quand ils ne rendent rien.

**Il perd** « Départ le plus tôt » comme tri par défaut : il lui faut désormais un geste pour
l'obtenir. C'est assumé — ce n'était pas ce que la page faisait, et le prétendre était le défaut.

## Tests d'acceptation

| N° | Situation | Attendu |
|---|---|---|
| 1 | J'arrive sur « Tous les trajets disponibles » | le tri affiché est « Les plus pertinents », et c'est bien lui qui est appliqué |
| 2 | Je choisis « Départ le plus tôt » | les trajets se réordonnent par date de départ croissante |
| 3 | Je règle mon colis à 1,5 kg | la mention sous le prix nomme 2,3 kg — le poids que je paie |
| 4 | Je règle mon colis à 5 kg | la mention nomme 5 kg, et le prix suit |
| 5 | Un trajet n'a qu'une seule vue | aucun compteur n'apparaît |
| 6 | Aucun trajet en train | l'onglet « Train 0 » s'efface mais reste cliquable, et je peux en revenir |
| 7 | Aucune option de confiance n'a de résultat | le titre « Confiance et sécurité » disparaît avec sa section |
| 8 | Un Voyageur n'a pas encore de note | son nom n'est suivi d'aucun séparateur |
| 9 | La page charge | le squelette a la forme de la carte qui arrive |

---

# D101 — L'Expéditeur règle son colis sur le téléphone (14/11/2026)

## Le besoin

Depuis D99, la carte de résultat annonce ce que l'envoi **coûte**, et la mention dit pour quel
colis. Sur le téléphone, cette mention disait « estimation pour 2 kg » — et **aucun écran de
l'application ne permettait de voir d'où venait ce 2, ni de le changer**. L'Expéditeur qui envoie
5 kg lisait donc un prix qui n'était pas le sien, sans moyen d'y remédier.

Ce n'était pas un filtre oublié : le client mobile n'avait **aucun champ** pour transmettre un
poids au serveur.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D101-1** | L'Expéditeur peut régler le poids de son colis **sur les deux fronts**, dans le même domaine : de **0,5 kg à 30 kg**, par pas de **0,5 kg**. | Une capacité offerte d'un côté et pas de l'autre n'est pas un retard : c'est un produit différent. |
| **RG-D101-2** | Tant qu'aucun poids n'est choisi, la recherche **n'écarte aucun trajet** : le poids supposé sert à calculer un prix, pas à filtrer. | « Tous les trajets disponibles » doit tenir son titre (RG-D99 3C). |
| **RG-D101-3** | Dès qu'un poids est choisi, il **filtre** sur la capacité et recalcule tous les totaux. | C'est ce que l'Expéditeur demande en le posant, et la feuille le dit. |
| **RG-D101-4** | Le poids choisi et le poids supposé ne sont **jamais** envoyés ensemble. | L'un filtre, l'autre pas : les cumuler retirerait des trajets sans que personne l'ait demandé. |
| **RG-D101-5** | Le plancher de facturation (2,3 kg, RG-D81) est expliqué **là où l'on règle son colis**, jamais sur la carte. | La carte nomme le poids facturé (RG-D100-4) ; l'explication appartient au réglage. |
| **RG-D101-6** | L'indicateur « des filtres sont posés » ne s'allume que si un filtre **l'est réellement**. | Il s'allumait en permanence : un indicateur toujours allumé n'informe de rien. |
| **RG-D101-7** | Un poids s'écrit selon la **langue** de l'interface : « 1,5 kg » en français, « 1.5 kg » en anglais. | Même règle que le prix depuis RG-D99. |

## Ce que l'Expéditeur gagne

Le prix qu'il lit devient **le sien**. Sur le téléphone, il peut enfin dire ce qu'il envoie — et
la liste cesse de lui proposer des trajets qui n'ont pas la place.

## Divergence assumée entre les deux fronts

Le site fait **glisser un curseur**, le téléphone avance **pas à pas** avec des poids d'usage. Ce
n'est pas un oubli : viser une valeur parmi 59 au pouce est imprécis, et l'Expéditeur vise un
poids qu'il connaît plutôt qu'il n'explore une plage. **Mêmes nombres, geste du support** —
précédent du calendrier (A207).

## Tests d'acceptation

| N° | Situation | Attendu |
|---|---|---|
| 1 | J'ouvre « Filtres » sur le téléphone | une section « Ton colis » affiche 2 kg et dit que c'est une estimation |
| 2 | Je touche « + » | le poids passe à 2,5 kg, la liste et les prix se recalculent |
| 3 | Je touche « 5 kg » | le poids passe à 5 kg et la mention dit qu'il est choisi |
| 4 | Je touche « − » à 0,5 kg | rien ne bouge, le bouton est éteint |
| 5 | Je pose un poids | la pastille de filtres porte son point mangue |
| 6 | Je n'ai rien posé | la pastille **ne** porte **pas** de point |
| 7 | Je touche « Tous les poids » | le poids est oublié, et aucun trajet n'est plus écarté |
| 8 | Un trajet n'a pas la place pour mon colis | il sort de la liste |
| 9 | Je bascule l'application en anglais | le poids s'écrit « 1.5 kg » |

---

# D102 — Les familles et la confiance sur le téléphone (14/11/2026)

## Le besoin

Un Expéditeur qui cherche sur le téléphone ne pouvait ni restreindre aux Voyageurs vérifiés, ni
dire ce qu'il veut envoyer. Le site le permettait depuis le début ; le serveur comptait déjà les
résultats de chacun de ces filtres **à chaque recherche**, et le téléphone jetait ces compteurs.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D102-1** | Les **quatre signaux de confiance** (Super Voyageur, Profil vérifié, Réservation instantanée, Billet vérifié) sont filtrables **sur les deux fronts**. | C'est l'écran où quelqu'un décide de confier un colis à un inconnu. |
| **RG-D102-2** | Les **huit familles de colis** sont filtrables sur les deux fronts. | Un Voyageur peut refuser ou surtaxer une famille : la question se pose avant de choisir. |
| **RG-D102-3** | Un même filtre porte **le même nom** sur les deux fronts, dans les deux langues. | Un filtre qui change de nom d'un support à l'autre n'est plus le même filtre aux yeux du membre. |
| **RG-D102-4** | Les compteurs affichés sont ceux du **serveur**, comptés **parmi les filtres déjà posés**. | « 3 trajets en train » n'a de sens que dans le périmètre courant. |
| **RG-D102-5** | Un filtre sans résultat **s'efface** mais reste activable (RG-D100-6), ici aussi. | À zéro, le filtre est le chemin de sortie de la recherche qui ne rend rien. |
| **RG-D102-6** | La section « Confiance et sécurité » disparaît **entièrement** si aucune de ses options n'a de résultat (RG-D100-7). | Un titre n'annonce pas un contenu absent. |
| **RG-D102-7** | L'indicateur « des filtres sont posés » compte aussi la confiance et les familles. | Sinon il sous-déclare l'état de l'écran. |

## Ce que l'Expéditeur gagne

Les mêmes décisions qu'au bureau, dans sa poche : « je ne veux que des Voyageurs vérifiés » et
« j'envoie des documents » deviennent des gestes d'un pouce.

## Divergence assumée

Le site empile quatre cases à cocher pleine largeur ; le téléphone pose quatre **pastilles à
bascule**. Même règle, mêmes compteurs, mêmes noms — geste du support.

## Tests d'acceptation

| N° | Situation | Attendu |
|---|---|---|
| 1 | J'ouvre « Filtres » | je vois Tri, Ton colis, Confiance et sécurité, Que veux-tu envoyer ? |
| 2 | La feuille dépasse l'écran | elle défile, la poignée et le titre restent visibles |
| 3 | Je touche « Super Voyageur » | la liste se restreint, le compteur des autres filtres se recalcule |
| 4 | Je touche « Documents & papiers » | idem, et la pastille se colore en mangue |
| 5 | Une famille n'a aucun résultat | sa pastille s'efface mais reste tapable |
| 6 | Aucun signal de confiance n'a de résultat | la section entière disparaît, titre compris |
| 7 | Je pose un filtre quelconque | la pastille de filtres porte son point mangue |
| 8 | Je compare un filtre au site | il porte exactement le même libellé |

---

# A224 — Le site entre au harnais de tests (15/11/2026)

## Le besoin

Ce lot ne change rien à ce que voit un membre. Il change ce que le dépôt **sait garantir**.

Les règles qui décident de ce qu'un Expéditeur lit — le prix qu'on lui annonce, le poids qu'on lui
facture, l'ordre des trajets, le filtre qui l'enferme ou non, la page où il atterrit après s'être
connecté — vivaient sur le site **sans qu'aucun contrôle ne les exécute**. Elles n'étaient gardées
qu'en comparant deux copies de fichiers entre elles : un dispositif qui garantit que les deux
fronts disent **la même chose**, jamais qu'ils disent **la bonne**.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-A224-1** | Toute règle métier du site vit dans `src/lib/`, sans import de framework, et porte des fiches. | Une règle qu'on veut garantir sort de l'écran. |
| **RG-A224-2** | Une règle gardée seulement par comparaison entre deux fronts n'est **pas** gardée. | La comparaison protège l'égalité, pas la justesse. |
| **RG-A224-3** | Une fiche vise l'**usage**, jamais le mot : on ne teste pas l'absence d'une chaîne dans un fichier qui pourrait l'expliquer en commentaire. | Payé quatre fois en novembre. |
| **RG-A224-4** | Un contrôle ajouté à la CI n'est **pas** requis tant qu'il n'est pas coché dans les réglages du dépôt. | Trois des vingt le sont encore. |

## Ce que cela protège, concrètement

| Si quelqu'un casse… | Avant | Maintenant |
|---|---|---|
| le prix affiché sur une carte | silencieux | rouge |
| le poids facturé sous le plancher | silencieux | rouge |
| le seuil d'affichage des vues | silencieux | rouge |
| le filtre à zéro qui enferme l'Expéditeur | silencieux | rouge |
| les pages où le tunnel masque les sorties | silencieux | rouge |
| le garde-fou qui empêche une redirection vers un site tiers | silencieux | rouge |

Cette dernière ligne mérite d'être lue deux fois : c'est un garde-fou de sécurité, le genre de code
qui ne casse jamais en développement et se découvre en production.

## Tests d'acceptation

| N° | Situation | Attendu |
|---|---|---|
| 1 | `nx test user-ui` | la cible existe et joue les fiches |
| 2 | Une règle de `src/lib` est modifiée à tort | la CI passe au rouge |
| 3 | Un alias est ajouté d'un seul côté | la fiche des alias part au rouge |
| 4 | Un composant React est ajouté à une fiche | il n'est pas rendu — la frontière est assumée |

---

# D103 — L'éditeur de recherche dit ce qu'il fait (15/11/2026)

## Le besoin

Modifier sa recherche est le premier geste de tout Expéditeur qui n'a pas trouvé du premier coup.
Quatre écrans le composent, et chacun affirmait quelque chose de faux : un titre illisible sous
l'horloge, une période annoncée que la grille ne montrait pas, une ville valide déclarée
inexistante, un champ vide qui se lisait comme rempli.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D103-1** | Aucun texte d'interface ne passe sous la barre d'état ni sous l'encoche, **sur tous les écrans**. | Un titre illisible n'est pas un défaut d'esthétique : c'est une information perdue. |
| **RG-D103-2** | Quand une période est choisie, le calendrier **se rend** dessus et la **peint**. | Annoncer « 15 – 21 novembre » en montrant janvier n'est pas une approximation, c'est une contradiction. |
| **RG-D103-3** | Un écran de saisie ne laisse jamais l'Expéditeur sans issue **visible**. Valider ce qu'il a tapé est toujours proposé à l'écran, jamais seulement au clavier. | Une issue qui n'existe que sur une touche n'existe que pour qui la connaît. |
| **RG-D103-4** | « Aucun résultat » et « service indisponible » sont **deux** messages distincts. | Le premier parle de la saisie, le second du produit. Les confondre fait dire à l'écran qu'une ville n'existe pas. |
| **RG-D103-5** | Un champ **vide** se distingue d'un champ rempli par la **graisse**, pas seulement par la couleur. | Une différence de couleur seule n'est pas une hiérarchie (RG-D99). |
| **RG-D103-6** | L'action destructrice n'utilise jamais la couleur de l'action primaire. | La charte ne doit pas signaler de la même façon ce qui construit et ce qui détruit. |

## Ce que l'Expéditeur gagne

Il lit les titres. Il voit la période qu'il a choisie. Il peut avancer avec le nom de ville qu'il
connaît, même quand nos suggestions sont muettes. Et il ne confond plus un champ à remplir avec un
champ rempli.

## Tests d'acceptation

| N° | Situation | Attendu |
|---|---|---|
| 1 | J'ouvre le calendrier depuis la feuille | le titre est entièrement lisible, sous la barre d'état |
| 2 | Je choisis « Cette semaine » | la grille revient sur la semaine et la peint |
| 3 | Je choisis une date exacte dans trois mois | la grille se rend sur ce mois |
| 4 | Je tape une ville et aucune suggestion ne vient | une ligne me propose d'utiliser ce que j'ai tapé |
| 5 | Le service de suggestions est en panne | le message parle du **service**, pas de ma saisie |
| 6 | Je n'ai pas choisi de date | « Choisis une date » se lit comme un champ vide |
| 7 | Je regarde l'en-tête de la feuille | « Tout effacer » ne m'attire pas l'œil avant « Rechercher » |

---

# A224 lot 2 — Ce que ces fiches protègent (15/11/2026)

Ce lot ne change rien à l'écran. Il met sous garde trois décisions dont **aucune n'est
rattrapable** une fois prise de travers.

| Si ceci casse… | Le membre vit… | Et personne ne le voit parce que… |
|---|---|---|
| La lecture d'un refus de connexion | « Connexion impossible pour le moment » au lieu de la vraie raison | l'écran affiche bien *quelque chose* |
| La liste fermée des codes d'erreur | un identifiant technique en plein milieu d'un message | ça ressemble à un message |
| L'ordre des critères de mot de passe | une exigence différente à chaque tentative | chaque message est juste, pris isolément |
| La base €/kg d'un corridor | des trajets invendables ou bradés | un prix s'affiche toujours |
| La symétrie des corridors | l'aller et le retour à deux tarifs | il faut comparer les deux pour le voir |
| Le consentement de mesure | ses données partent sans accord | **rien ne s'affiche jamais** |

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-A224-5** | Un refus d'API est lu par son **code**, jamais par son message. | Le message est une surface publique en anglais, susceptible de changer. |
| **RG-A224-6** | Un code inconnu n'est **jamais** affiché tel quel. | Sinon un identifiant technique devient un message d'erreur. |
| **RG-A224-7** | Un corridor et son retour portent **le même** prix de base. | Rareté de l'offre et formalités sont partagées. |
| **RG-A224-8** | Aucune combinaison de pays ne produit un non-prix. | La matrice a des trous volontaires : c'est le repli qui doit tenir. |
| **RG-A224-9** | L'absence de consentement lisible vaut **refus**. | Un échec de lecture ne doit jamais être pris pour un accord. |
| **RG-A224-10** | Un refus de mesure est **oublié** au bout de six mois, comme un accord. | Sinon on harcèle de bannières quelqu'un qui a dit non. |
| **RG-A224-11** | Aucun paquet de mesure n'est chargé avant « accepter ». | La promesse se tient avant la question, pas après. |

## Tests d'acceptation

| N° | Situation | Attendu |
|---|---|---|
| 1 | Le serveur refuse ma connexion avec un code | je lis la vraie raison, dans ma langue |
| 2 | Le serveur refuse sans code | je lis un message générique, jamais du texte technique |
| 3 | Je publie un trajet Paris → Kinshasa, puis Kinshasa → Paris | la base au kilo est la même |
| 4 | Je publie un trajet entre deux pays exotiques | un prix cohérent s'affiche, jamais « NaN » |
| 5 | Je navigue en navigation privée | le site fonctionne, la bannière revient |
| 6 | J'ai refusé il y a sept mois | on me redemande |
| 7 | Je refuse la mesure | aucun paquet tiers n'est chargé |

---

# D104 — Une porte n'enferme pas celui qu'elle arrête (15/11/2026)

## Le besoin

Un visiteur touche la pastille de profil pour voir son compte. On lui demande de se connecter —
c'est légitime. Mais l'écran qui le lui demande **ne lui offre aucun moyen de revenir**. Ni retour,
ni barre d'onglets. Il est enfermé dans une page qui lui refuse l'entrée.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D104-1** | Un écran **poussé** se referme toujours, **quel que soit** l'état de la session. | Demander de s'identifier ne doit jamais coûter la sortie. |
| **RG-D104-2** | Quand un écran est remplacé par une porte d'identité, c'est **la porte** qui porte la sortie. | Une sortie déclarée dans le contenu n'existe pas pour celui qui ne voit pas le contenu. |
| **RG-D104-3** | Un écran d'**onglet** ne porte pas de retour : sa barre est sa sortie. | Un retour y mènerait nulle part. |
| **RG-D104-4** | Une mise en page justifiée par un élément (la barre flottante) ne s'applique pas là où cet élément est absent. | Sinon on réserve du vide pour rien. |

## Ce que le visiteur gagne

Il peut dire non. Toucher « Profil » par curiosité cesse d'être un aller simple.

## Tests d'acceptation

| N° | Situation | Attendu |
|---|---|---|
| 1 | Visiteur non connecté, j'ouvre Profil | un retour visible en haut, qui me ramène |
| 2 | Je me connecte depuis cette page | le retour reste au même endroit, l'écran ne saute pas |
| 3 | Visiteur, j'ouvre Favoris (un onglet) | pas de retour, mais la barre d'onglets est là |
| 4 | Visiteur, j'ouvre Profil | le contenu est centré, pas tassé en haut d'un écran vide |

---

# A224 lot 3 — Deux défauts trouvés par les fiches (15/11/2026)

| Défaut | Ce que le membre voyait | Pourquoi personne ne le signalait |
|---|---|---|
| Initiales | « MMABIALA » dans une pastille, au lieu de « MM » | il faut un nom complet dans un champ « initiale » pour le déclencher |
| Alerte | « Expire dans **NaN** mois » | il faut une date abîmée, et on ne regarde pas ses alertes tous les jours |

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-A224-12** | Une pastille d'initiales ne montre **jamais** plus d'une lettre par nom, quelle que soit la donnée reçue. | Le serveur peut servir un nom complet dans un champ nommé « initiale » — c'est arrivé (D88). |
| **RG-A224-13** | Les deux fronts appliquent la **même** règle d'initiales, et une fiche le vérifie. | Une correction sur un seul front laisse l'autre fautif, sans bruit. |
| **RG-A224-14** | Une date illisible produit le **silence**, jamais un texte calculé. | « NaN » dans une phrase est pire qu'une phrase absente. |
| **RG-A224-15** | Une alerte posée pour « 3 mois » se relit « 3 mois », **quel que soit le jour où elle est posée**. | Les mois ont des longueurs inégales : un défaut n'apparaîtrait qu'un jour sur 365. |

## Tests d'acceptation

| N° | Situation | Attendu |
|---|---|---|
| 1 | Un Voyageur s'appelle « Marven Mabiala » | sa pastille affiche « MM » |
| 2 | Le serveur envoie un nom en minuscules | la pastille met en capitale |
| 3 | Une alerte a une date d'expiration abîmée | aucun délai n'est affiché, pas « NaN » |
| 4 | Je crée une alerte « 3 mois » le 30 novembre | elle se rouvre sur « 3 mois » |

---

# D105 — Un même geste, un seul costume (15/11/2026)

## Le besoin

Revenir en arrière est le geste le plus fréquent d'une application. Il se faisait avec quatre
apparences différentes selon l'écran : trois tailles de flèche et un lien texte. Un membre
apprend un geste une fois ; il ne doit pas le réapprendre d'un écran à l'autre.

Et sur deux écrans, ce geste était **invisible aux lecteurs d'écran** : la flèche n'avait aucun
nom.
# D106 — Revenir ne doit pas tout effacer (15/11/2026)

## Le besoin

Un Expéditeur parcourt les trajets, ouvre une fiche, revient — et retrouve une page vierge. Il
doit tout recommencer, sans comprendre ce qu'il a fait de travers.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D105-1** | Le retour a **une seule** apparence et **une seule** taille dans toute l'application. | Un geste appris une fois se reconnaît partout. |
| **RG-D105-2** | Sa zone tactile atteint les 44 pt du système. | C'est le geste le plus fréquent : il ne se vise pas. |
| **RG-D105-3** | Il porte **toujours** un nom annoncé par un lecteur d'écran. | Une flèche nue n'a pas de nom implicite. |
| **RG-D105-4** | Une variante n'existe que si elle a une raison nommée. | Le disque existe parce que la flèche flotte sur du contenu ; les trois tailles n'avaient aucune raison. |
| **RG-D106-1** | Revenir sur l'accueil pendant une session rend les résultats qu'on y avait, filtres compris. | Un retour n'est pas une remise à zéro. |
| **RG-D106-2** | Ce sont les **critères** qui sont mémorisés, jamais les résultats. | Le serveur seul sait ce qui est encore publié ; des résultats gardés seraient périmés. |
| **RG-D106-3** | Une recherche **large** (« montre-moi tout ») est mémorisée au même titre qu'une recherche ciblée. | C'est la plus fréquente, et c'était justement la seule qu'on perdait. |
| **RG-D106-4** | La mémoire s'efface à la **déconnexion**. | Un corridor et des filtres de confiance disent quelque chose de celui qui partait. |
| **RG-D106-5** | Un lancement à froid repart de l'accueil. | La mémoire vaut pour la session, pas au-delà. |

## Tests d'acceptation

| N° | Situation | Attendu |
|---|---|---|
| 1 | Je compare le retour de deux écrans quelconques | même flèche, même taille |
| 2 | J'utilise un lecteur d'écran sur l'écran Ville | le bouton s'annonce « Retour » |
| 3 | Je touche la flèche sans viser | elle répond |
| 4 | Un écran où la flèche flotte sur du contenu | elle garde son disque, pour rester lisible |
| 1 | Je parcours les trajets, j'ouvre une fiche, je reviens | mes résultats sont là |
| 2 | J'avais posé un poids et un filtre de confiance | ils sont toujours posés |
| 3 | Je me déconnecte | l'accueil repart vierge |
| 4 | Je ferme l'app et la rouvre | l'accueil repart vierge |
| 5 | Mes résultats sont affichés et je navigue dans l'onglet | rien ne clignote, aucune requête inutile |

---

# A224 lot 4 — Quatre défauts sur le profil public (15/11/2026)

| Défaut | Ce que le visiteur voyait | Où |
|---|---|---|
| Initiales | « MMABIALA » au lieu de « MM » | pastille d'identité, avis, blocs Voyageur et Expéditeur |
| Ancienneté | « **undefined NaN** » | sous le nom |
| Date d'avis | « il y a **NaN** mois » | chaque avis |
| Note globale | **la page ne s'affiche pas** | si un rôle manque |

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-A224-16** | Une règle d'affichage n'a **qu'une** implémentation par front, et une fiche **compte** les copies. | « Chercher le jumeau » suppose qu'il n'y en a qu'un : il y en avait deux. |
| **RG-A224-17** | Aucune date illisible ne produit de texte calculé. | « undefined NaN » sur un profil public est pire qu'une ligne absente. |
| **RG-A224-18** | Les deux rôles (Voyageur, Expéditeur) sont lus avec la **même** prudence. | Une asymétrie attend une donnée incomplète pour faire tomber la page. |
| **RG-A224-19** | Un mot de passe ne peut contenir ni le prénom, ni le nom, ni la part locale de l'e-mail. | Sinon « Marven2026! » passe tous les critères et se devine en trois essais. |
| **RG-A224-20** | Un domaine de messagerie inconnu n'est **jamais** deviné. | Un lien fabriqué enverrait vers une page inexistante, ou pire. |
| **RG-A224-21** | « Renvoyer le code » n'est proposé qu'une fois le délai écoulé. | Le refus serveur se lit comme une panne. |

## Tests d'acceptation

| N° | Situation | Attendu |
|---|---|---|
| 1 | Je consulte le profil de « Marven Mabiala » | la pastille affiche « MM » |
| 2 | Un profil a une date abîmée | rien ne s'affiche à cet endroit, jamais « NaN » |
| 3 | Un membre n'a jamais expédié | sa page s'affiche quand même |
| 4 | Je choisis « Marven2026! » comme mot de passe | il est refusé, et on me dit pourquoi |
| 5 | Mon adresse est chez un fournisseur inconnu | aucun lien « ouvrir ma messagerie » n'est proposé |

---

# A224 lot 5 — Clôture (15/11/2026)

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-A224-22** | L'élision suit la **prononciation** : « d'Aminata », « d'Élodie », « d'Honoré », mais « de Pauline ». | Une faute sur le prénom de quelqu'un se remarque plus qu'un défaut de calcul. |
| **RG-A224-23** | Un drapeau est **décoratif** : un code de pays malformé n'affiche rien et ne casse pas la phrase. | Un élément d'illustration ne doit jamais faire tomber une ligne de texte. |
| **RG-A224-24** | Un nom de pays inconnu affiche le **texte stocké**, jamais le code. | « XX » dans une phrase est un défaut visible. |
| **RG-A224-25** | Un nom affiché ne porte jamais d'espace suspendu. | Il se voit dans la barre de navigation. |
| **RG-A224-26** | Après connexion, on revient là où l'on était — **sauf** depuis une page d'authentification. | Y revenir serait une boucle (c'est l'oubli de D93, 27 jours). |
| **RG-A224-27** | Tout module portant une règle est **couvert par une fiche**, ou **nommé** avec sa raison. | Ce qui manque ne produit aucun symptôme : il faut le recenser pour le voir. |

## Tests d'acceptation

| N° | Situation | Attendu |
|---|---|---|
| 1 | Un message parle d'Aminata | « d'Aminata », pas « de Aminata » |
| 2 | Un trajet vient d'un pays au code inconnu | le nom stocké s'affiche, jamais le code |
| 3 | Je me connecte depuis la page d'un trajet | j'y reviens |
| 4 | Je me connecte depuis la page de connexion | je vais à l'accueil, pas en boucle |
| 5 | Un nouveau module de règle est ajouté sans fiche | la CI le signale |

---

# D107 — Un en-tête lisible, toujours (15/11/2026)

## Le besoin

Sur certaines pages, le titre et la flèche de retour se superposaient à l'heure et à l'encoche du
téléphone. Ce n'est pas un défaut d'esthétique : **le titre dit où l'on est**, et la flèche est la
sortie. Les deux devenaient illisibles.

Un premier correctif avait été posé le matin ; il n'a pas suffi.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D107-1** | Aucun élément d'interface ne passe sous la barre d'état, **quelle que soit la façon dont l'écran a été ouvert**. | Une information perdue n'est pas une imperfection. |
| **RG-D107-2** | La marge haute ne dépend **jamais d'une seule** source de mesure. | Celle qui échouait ici était la seule consultée. |
| **RG-D107-3** | Elle n'est **jamais** un nombre fixe. | 20 pt sur un iPhone SE, 59 sur un appareil à Dynamic Island : un plancher écrit à la main serait faux sur la moitié du parc. |

## Tests d'acceptation

| N° | Situation | Attendu |
|---|---|---|
| 1 | J'ouvre « Ville de départ » depuis la recherche | le titre et la flèche sont entièrement sous l'heure |
| 2 | J'ouvre le calendrier | idem |
| 3 | J'utilise un téléphone sans encoche | la marge s'adapte, sans espace mort |

# D108 — Un nombre s'écrit dans la langue de celui qui le lit (21/11/2026)

## Le besoin

Sur la carte de résultat, en interface française, deux lignes du même bloc :

```
29,62 €
estimation pour 2.3 kg
```

Une virgule pour le prix, un point pour le poids. Le même écran écrivait un nombre de deux façons
à deux centimètres d'écart.

Le même défaut existait sur les **notes** des membres, en plus grave : le site affichait « 4,8 » et
le téléphone « 4.8 » **pour le même Voyageur**, parce que vingt endroits mettaient une note en
forme à la main, de trois façons différentes. Dix écrivaient un point quelle que soit la langue
(faux en français), huit une virgule quelle que soit la langue (faux en anglais).

Ce n'est pas une coquette : un séparateur décimal faux est une **erreur de lecture**. « 2.3 » dans
une phrase française se lit comme une référence ou une version, pas comme un poids.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D108-1** | Tout nombre **montré à un membre** s'écrit selon sa langue — séparateur décimal compris. | Un nombre mal ponctué n'est pas mal habillé : il est mal lu. |
| **RG-D108-2** | Un nombre inséré dans une phrase traduite est annoncé comme un **nombre** (`{kg, number}`), jamais comme un texte libre. | Un gabarit simple ne met rien en forme : il recopie. |
| **RG-D108-3** | Un écran ne transmet **jamais** un nombre déjà mis en forme à une phrase traduite. | Une chaîne « 2,3 » ne se localise plus — et dans un gabarit numérique, elle ne vaut plus rien. |
| **RG-D108-4** | Une note porte **toujours une décimale**, dans les deux langues. | « 5 » se lit comme un compte, « 5,0 » comme une moyenne. |
| **RG-D108-5** | La règle d'écriture des nombres a **une seule adresse par front**, et les deux copies sont identiques. | Trois traitements d'une même valeur, c'est trois vérités pour un membre. |

## Tests d'acceptation

| N° | Situation | Attendu |
|---|---|---|
| 1 | Carte de résultat, interface française | « estimation pour 2,3 kg » — virgule, comme le prix juste au-dessus |
| 2 | Même carte, interface anglaise | « estimate for 2.3 kg » — point, et le prix aussi |
| 3 | Un colis de 2 kg | « 2 kg » dans les deux langues : un nombre rond ne gagne pas de décimale |
| 4 | Une note de 4,8 sur le site **et** sur le téléphone | la même écriture des deux côtés, dans la langue de l'écran |
| 5 | Une note ronde | « 5,0 » en français, « 5.0 » en anglais — jamais « 5 » |
| 6 | Le CO₂ évité, affiché avec une décimale | une seule décimale, et le séparateur de la langue |

# D109 — La barre d'onglets nomme ses destinations (21/11/2026)

## Le besoin

Deux constats de l'utilisateur, écran en main : « il y a le texte que sur l'icône active » et
« le bouton + n'est pas pro ».

Le premier est le plus coûteux : **le mot était montré là où il ne sert à rien.** L'onglet où l'on
se trouve, l'écran le dit déjà. Les quatre destinations où l'on pourrait aller n'avaient pas de
nom — dont deux que personne ne devine : un cube pour « Activité », un carré mangue pour
« Publier ».

Le second est une question de métier autant que de goût : la marque était une image collée, qui
répétait la forme de l'icône de l'application. Dans une barre, cela se lit comme un **logo**, et un
logo n'est pas une commande.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D109-1** | Les **cinq** onglets portent leur nom, en permanence. | Un nom sert à choisir où aller, pas à confirmer où l'on est. |
| **RG-D109-2** | Un libellé d'onglet fait au moins **10 pt**. | C'est le minimum d'iOS ; Material 3 descend à 11. En dessous, on n'écrit plus pour être lu. |
| **RG-D109-3** | L'état sélectionné se dit par **trois signaux non colorés** : glyphe plein, encre pleine, mot en gras. | Un daltonien doit pouvoir dire où il est. |
| **RG-D109-4** | L'indicateur de sélection ne **dicte jamais** la taille du texte. | C'est ce qui avait produit une police de 9 pt. |
| **RG-D109-5** | L'action « Publier » se distingue par sa **forme et sa couleur**, et porte un état actif comme les autres. | Elle se sélectionne : elle doit pouvoir le montrer. |
| **RG-D109-6** | Un élément actif est **toujours plus contrasté** que le même élément au repos, dans les deux thèmes. | Assombrir sur fond sombre rend invisible ce qui devait ressortir. |

## Tests d'acceptation

| N° | Situation | Attendu |
|---|---|---|
| 1 | J'ouvre l'application | les cinq onglets portent leur nom |
| 2 | Je change d'onglet | le nom de l'onglet quitté reste lisible ; seul le style change |
| 3 | Je regarde la barre en thème clair | le carré mangue est plus sombre quand « Publier » est actif |
| 4 | Je regarde la barre en thème sombre | il est plus **vif** quand « Publier » est actif |
| 5 | J'agrandis les textes du système | les mots grossissent sans pousser les icônes hors de l'écran |
| 6 | Je navigue au lecteur d'écran | chaque onglet annonce son nom et sa position (« 3 sur 5 ») |

# D110 — L'en-tête et la page sont alignés (21/11/2026)

## Le besoin

Retour de recette : l'en-tête et le contenu ne sont pas alignés.

L'énoncé est court, le défaut est partout. Le site place son contenu dans un cadre centré de
1280 px, et ce cadre était recopié à la main dans **37 fichiers**, avec **cinq gouttières**
différentes autour de lui. L'en-tête — qui est la référence visuelle de tout le site, puisque le
logo est le premier repère de la page — portait la plus serrée des cinq.

Ce que voyait un membre, au-delà de 640 px de large : **le contenu commençait 8 px plus à
l'intérieur que le logo**, sur tout le parcours connecté. Huit pixels ne se nomment pas, mais ils
se voient : deux lignes verticales presque confondues, c'est ce que l'œil lit comme « mal fini ».

Un second défaut, invisible à la lecture et constant à l'usage : les huit écrans de connexion,
d'inscription et de mot de passe réservaient la place d'un en-tête de **64 px** là où il en fait
**78**. Chaque page réclamait donc 14 px de plus que l'écran : **un ascenseur permanent sur un
formulaire qui tient pourtant dans la hauteur.**

Enfin, le dépôt portait depuis des mois un composant qui se déclarait « source de vérité » pour ces
dimensions, en demandant par écrit de ne les changer **qu'à un seul endroit**. Un seul fichier
l'utilisait. Une règle que personne n'applique n'est pas une règle.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D110-1** | Le contenu d'une page commence **exactement** là où commence le logo de l'en-tête. | C'est la seule définition vérifiable d'« aligné ». Un décalage de 8 px ne se nomme pas mais se voit, et il se lit comme un défaut de finition. |
| **RG-D110-2** | La gouttière est de **16 px** sur téléphone et de **24 px** à partir de 640 px — y compris pour l'en-tête. | Un grand écran a de la place : coller le texte au bord gaspille la lisibilité. Mais la règle ne vaut que si l'en-tête la suit aussi, sinon elle crée le décalage qu'elle prétend corriger. |
| **RG-D110-3** | La largeur du cadre, sa gouttière et la hauteur de l'en-tête ont **un seul domicile** dans le code. | Une dimension recopiée dérive toujours : cinq gouttières étaient nées d'une seule, recopiée 51 fois. |
| **RG-D110-4** | Un écran qui réserve la place de l'en-tête réserve **sa hauteur réelle**. | Réserver moins fait défiler une page qui tient à l'écran ; réserver plus laisse un trou blanc. Les deux se voient. |
| **RG-D110-5** | Un squelette de chargement respecte les mêmes dimensions que l'écran qu'il remplace. | Sinon le contenu **saute** au moment où il apparaît — et c'est le dernier instant où l'on veut donner une impression d'instabilité. |
| **RG-D110-6** | Une colonne de lecture plus **étroite** que le cadre reste permise, mais elle est recensée. | Un texte long se lit mal sur 1280 px : la colonne étroite est un choix légitime. Ce qui ne l'est pas, c'est qu'elle apparaisse sans que personne ne l'ait décidé. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | J'ouvre n'importe quelle page sur un grand écran | le premier mot du contenu est exactement sous le logo |
| 2 | Je réduis la fenêtre sous 640 px | la marge passe à 16 px **des deux côtés à la fois** — le logo et le contenu ne se désalignent à aucune largeur |
| 3 | J'ouvre la page de connexion sur un grand écran | aucun ascenseur vertical : le formulaire tient dans la hauteur |
| 4 | Même geste sur l'inscription, la vérification, le mot de passe oublié et sa réinitialisation | identique : les huit écrans se comportent pareil |
| 5 | Je recharge une page et je regarde le squelette | il occupe la même largeur et la même gouttière que la page finale ; rien ne saute à l'affichage |
| 6 | Je vais au tableau de bord | le contenu ne touche plus le bord de l'écran |
| 7 | Je consulte un trajet, puis une réservation, puis une notation | la marge gauche ne bouge pas d'une page à l'autre |

---

# D111 — Publier un trajet depuis le téléphone (24/11/2026)

## Le besoin

Yamba repose sur deux gestes : envoyer un colis, et transporter celui d'un autre. Le premier existe
sur le téléphone depuis des semaines — sept écrans, du colis au paiement. Le second n'existait
**que sur le site** : l'app affichait une page qui disait « le parcours arrive ».

C'est le mauvais côté à laisser au site, parce que l'offre est le goulot d'une place de marché :
sans trajets publiés, aucune recherche ne rend rien. Et le Voyageur de Yamba est *occasionnel* — il
publie depuis l'aéroport, la veille, dans un train. C'est exactement le moment où il a son téléphone
et pas son ordinateur.

Le parcours du site a été repris question par question, sur les trois captures du tunnel web du
21/11, avec un principe : **transposer l'intention, pas la mise en page**. Un curseur qui glisse est
un geste de souris ; une liste de cinq souplesses dont deux ne veulent rien dire reste une liste de
trois sur un téléphone.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D111-1** | Publier se fait en **sept écrans poussés**, une question par écran, sous **trois phases annoncées** (Trajet · Conditions · Vérification). Le nombre d'écrans n'est jamais annoncé. | Un formulaire long sur un téléphone cache son bouton et ses erreurs. Et ce n'est pas le nombre d'écrans qui fait abandonner, c'est le nombre ANNONCÉ : « étape 1 sur 7 » lu avant d'avoir rien saisi est un départ (A213). |
| **RG-D111-2** | La barre du bas montre en permanence **ce que le trajet rapporte**, jamais ce qu'il coûte. | Le prix du Voyageur EST son net (D16) : chaque réglage rapporte, et il doit le voir rapporter. Un Voyageur qui ne voit pas ce que son tarif produit n'a aucune raison de le monter. |
| **RG-D111-3** | Tant qu'un prix ou une capacité n'est pas fixé, l'app écrit « à fixer » — **jamais 0 €**. | Zéro est un montant : il dit « ton trajet ne rapporte rien ». L'absence dit « tu n'as pas encore choisi ». Ce ne sont pas les mêmes phrases. |
| **RG-D111-4** | Les huit familles de colis partent **acceptées**. Refuser ou surtaxer est un choix explicite. | Un Voyageur qui ne touche à rien publie une annonce ouverte — c'est aussi ce que le serveur comprend d'une liste vide. |
| **RG-D111-5** | Un forfait « bagage entier » dont la franchise dépasse la capacité annoncée est **suspendu**, et l'écran le dit avec les deux nombres. | RG-B-29. Un champ grisé sans raison fait croire à une panne ; une phrase qui nomme les deux nombres fait comprendre quoi changer. |
| **RG-D111-6** | Les lieux d'échange proposés dépendent du **mode de transport**, et leurs souplesses dépendent du **type de lieu**. | « Exact » sur une zone de ville ne veut rien dire : une zone n'a pas de point. Un choix qui ne veut rien dire se choisit quand même, et fausse l'annonce. |
| **RG-D111-7** | Le bouton d'étape reste **actif** quand il manque quelque chose : il nomme ce qui manque. | Un bouton gris ne dit pas pourquoi il est gris (A209). |
| **RG-D111-8** | L'app ne publie pas « aller-retour ». | Le site propose le choix mais ne crée jamais de second trajet : l'Expéditeur ne trouvera jamais le retour. Tant que le retour n'est pas un vrai trajet, l'app ne le promet pas. |
| **RG-D111-9** | Le brouillon de publication meurt avec l'app et à la **déconnexion**. | Un trajet non publié n'engage rien ; et un trajet à demi écrit appartient à celui qui l'écrivait, pas au prochain qui prend le téléphone. |
| **RG-D111-10** | Le dernier écran **redit tout** avant de publier, et chaque bloc se modifie sur place. | C'est le seul écran qui engage. Un récap qu'on ne peut pas corriger sans tout refaire n'est pas un récap. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | Je tape le « + » de la barre | l'écran de seuil explique ce que publier rapporte ; je ne suis pas encore dans le tunnel |
| 2 | Je commence, puis je quitte, puis je retape le « + » | on me propose de **reprendre** ou de repartir de zéro — rien ne reprend tout seul |
| 3 | J'ouvre « Comment voyages-tu ? » | trois modes, et chacun dit **où** se fera l'échange si je le choisis |
| 4 | Je choisis l'avion, puis « avec escale » | on me demande la ou les villes traversées, et pas avant |
| 5 | J'arrive sur les dates | le départ est proposé à demain, à la prochaine heure pleine ; l'arrivée reste vide |
| 6 | Je tape « 2135 » dans une heure | le champ écrit « 21:35 » tout seul ; « 2561 » devient « 23:59 » |
| 7 | J'arrive sur le prix | un prix et une capacité sont proposés, **et la barre du bas annonce déjà le gain correspondant** |
| 8 | Je monte ma capacité à 23 kg | le forfait « valise en soute » cesse d'être suspendu |
| 9 | Je laisse ma capacité à 12 kg avec un forfait soute saisi | l'écran dit qu'il est suspendu, avec les deux nombres — et il n'est pas envoyé |
| 10 | Je refuse l'électronique et je surtaxe l'alimentaire à 25 % | le récap les nomme ; les six autres familles n'apparaissent pas |
| 11 | Je tape « Publier » sans avoir choisi de lieu | le bouton ne part pas au serveur : il nomme ce qui manque |
| 12 | Je publie un trajet complet | le trajet est en ligne, et j'arrive sur sa fiche publique |
| 13 | Je me déconnecte avec un trajet à moitié écrit | il n'existe plus à la reconnexion |

---

# D111 bis — Publier le retour, et parler comme un humain (25/11/2026)

## Le besoin

Le tunnel natif fonctionnait. Il parlait mal.

Chaque écran expliquait sa propre mécanique au lieu de poser sa question, et les sous-titres
servaient surtout à remplir le vide laissé par des écrans trop courts. Lu d'affilée sur huit
captures, l'ensemble sonnait comme une notice — pas comme un produit.

Deux autres choses sont apparues en jouant le parcours en entier :

1. Le Voyageur **rentre**. Il publie son aller, et son retour n'existe nulle part. Le site lui
   proposait bien « Aller-retour », mais ce choix ne créait jamais de second trajet : aucun
   Expéditeur ne pouvait trouver le retour. Une promesse non tenue, des deux côtés.
2. Le billet — celui qui débloque le badge « Voyage vérifié », donc des réservations — était demandé
   au début du parcours, replié, facultatif. Au moment où on le demandait, le Voyageur n'était pas
   encore engagé ; au moment où il l'est, on ne le lui demandait plus.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D111-11** | Un écran pose sa question ; il n'explique pas son mécanisme. Un titre fait quatre mots au plus, un sous-titre n'existe que s'il ajoute une information. | Un écran qui explique comment il marche avoue qu'il n'est pas évident. Et les textes longs ne se lisent pas sur un téléphone : ils se sautent. |
| **RG-D111-12** | Un compte s'écrit au pluriel de la langue du lecteur. Jamais « (s) ». | « 1 refusée(s) » est la langue d'un formulaire administratif, pas celle d'un produit. |
| **RG-D111-13** | Une étape n'existe que si sa décision la mérite. | Deux écrans qui demandent trois taps et deux lignes ne « respirent » pas : ils font attendre. |
| **RG-D111-14** | Après avoir publié, on propose le **retour** : mêmes conditions, villes et lieux inversés, dates à poser. | C'est le seul moment où le Voyageur est convaincu et disponible — il vient de publier, et il rentre. Et le retour ainsi créé est un vrai trajet, que les Expéditeurs trouvent. |
| **RG-D111-15** | Un lieu de remise au départ devient un lieu de livraison à l'arrivée, et réciproquement. | Même terminal, même café, autre sens de l'échange. Ne pas l'inverser proposerait l'aéroport de départ comme point de récupération à l'arrivée. |
| **RG-D111-16** | Le billet se demande **à côté du bouton « Publier »**, jamais au début du parcours. | C'est une pièce justificative : on la fournit quand on est engagé, pas quand on explore. |
| **RG-D111-17** | Le fichier du billet part dès qu'il est choisi ; s'il ne part pas, on le dit à cet endroit-là. | Sous le bouton « Publier », un échec d'image obligerait à choisir entre publier sans billet et tout reprendre. |
| **RG-D111-18** | Un trajet publié dont le billet n'a pas pu être joint reste **publié**, et l'app le dit. | Mieux vaut un trajet en ligne sans badge qu'un trajet perdu parce qu'une image n'est pas passée. Mais taire l'échec ferait attendre un badge qui ne viendra pas. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | Je parcours le tunnel | six écrans, trois phases annoncées, aucun écran ne m'explique son fonctionnement |
| 2 | J'arrive sur le premier écran | mode, type et les deux villes sur **un seul** écran |
| 3 | Je refuse une famille et j'en surtaxe une | le résumé dit « 1 refusée · 1 surtaxée », sans « (s) » |
| 4 | Je regarde le récap d'un aller-retour dans la journée | une seule ligne : le jour, puis les deux heures |
| 5 | Je publie mon trajet | une page de fin, pas une redirection automatique |
| 6 | Sur cette page, je tape « Publier le retour » | tout est repris sauf les dates ; les lieux de Paris sont passés du côté livraison |
| 7 | J'ajoute mon billet au dernier écran | il part tout de suite ; s'il échoue, l'erreur est là, à côté du bouton d'ajout |
| 8 | Mon billet échoue au moment de l'attacher | le trajet est quand même en ligne, et l'app me dit que le billet n'a pas été joint |
| 9 | Sur le site, à l'étape ① | plus de « Aller simple / Aller-retour » : le choix ne créait jamais de retour |

---

# D111 ter — Le Voyageur ne fixe plus son prix à l'aveugle (25/11/2026)

## Le besoin

Sur le site, le Voyageur voit sous son curseur ce que les trajets comparables se vendent : une
fourchette basse / médiane / haute, et un verdict qui lui dit s'il est dans le marché. Sur le
téléphone, il voyait un nombre et rien d'autre.

Les deux erreurs qu'on fait sans repère sont symétriques et coûteuses : trop bas, on laisse de
l'argent sur la table à chaque kilo ; trop haut, on ne reçoit aucune demande et on ne sait pas
pourquoi.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D111-19** | Quand le corridor est connu, l'app montre la fourchette du marché et dit où le tarif choisi se situe. | C'est la seule information qui transforme un nombre en décision. |
| **RG-D111-20** | Quand le corridor est **inconnu**, l'app ne montre **aucune** fourchette. | Une médiane de repli serait la même de Paris à Lyon et de Paris à Dubaï. Un repère faux est pire qu'un repère absent. |
| **RG-D111-21** | Le prix proposé d'office est la médiane du corridor, arrondie au demi-euro. | Ça fait gagner un réglage à qui n'a pas d'avis, et n'enlève rien à qui en a un. Les Voyageurs affichent 11,50, pas 11,47. |
| **RG-D111-22** | Le détail d'une ville est demandé **une fois**, au moment du choix, jamais à chaque frappe. | Chaque appel est facturé. Et avec le même jeton de session, la saisie entière compte pour une seule session. |
| **RG-D111-23** | Choisir une ville n'attend jamais le réseau. | La fourchette est un confort : elle arrive après, ou elle n'arrive pas. Le parcours, lui, ne s'arrête pas. |
| **RG-D111-24** | Un code pays que l'app ne connaît pas reste **vide** — jamais deviné. | Le calcul sait retomber sur sa base de repli ; il ne sait pas qu'un code inventé est faux. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | Je choisis Paris puis Dubaï, j'arrive sur le prix | une fourchette s'affiche, et le prix proposé est la médiane du corridor |
| 2 | Je monte mon tarif très au-dessus | le verdict passe à « Au-dessus du marché », le repère se déplace sans sortir de la piste |
| 3 | Je tape une ville à la main, sans choisir de suggestion | aucune fourchette : l'app ne sait pas situer ce corridor et ne fait pas semblant |
| 4 | Je choisis une ville alors que le réseau est coupé | la ville est retenue tout de suite ; seule la fourchette manque |
| 5 | Je change de ville juste après en avoir choisi une | la fourchette correspond à la **dernière** ville, jamais à la précédente |
| 6 | Je compare un Paris → Lyon et un Paris → Dubaï | la médiane du second est nettement plus élevée |
| 7 | Mon départ est dans deux jours | la suggestion est légèrement **plus basse** : il reste peu de temps pour vendre ses kilos |

---

# D111 quater — Un trajet commencé ne se perd plus (25/11/2026)

## Le besoin

Un Voyageur commence à publier son trajet dans la file d'embarquement. On l'appelle, il range son
téléphone, l'app est fermée par le système. Jusqu'ici : tout était perdu.

Le site savait déjà enregistrer un brouillon — l'app non. C'était d'autant plus visible que
l'onglet Activité comptait déjà les « trajets à finaliser » … que le mobile ne savait pas créer.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D111-25** | Dès que le trajet a un mode et deux villes, il est enregistré comme brouillon, puis à chaque étape franchie. | C'est le minimum que le serveur accepte, et c'est exactement la fin du premier écran. |
| **RG-D111-26** | L'enregistrement ne bloque jamais la saisie, et son échec ne s'affiche pas. | Sans réseau, le Voyageur doit pouvoir finir. Lui refuser l'écran suivant lui ferait perdre ce que la sauvegarde protège. |
| **RG-D111-27** | En rouvrant l'app, on propose de reprendre le trajet commencé. | C'est la raison d'être du lot. |
| **RG-D111-28** | « Recommencer » supprime le brouillon, en mémoire **et** sur le serveur. | Sinon le trajet abandonné serait reproposé au lancement suivant. |
| **RG-D111-29** | Reprendre un brouillon restaure les lieux **proposés** comme les lieux **en réserve**. | Le serveur ne garde que les lieux actifs ; l'écran doit pouvoir en rallumer un sans tout ressaisir. |
| **RG-D111-30** | Un billet déjà envoyé n'est pas redemandé à la reprise. | Il est attaché au trajet. Le renvoyer en ferait un doublon. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | Je remplis le premier écran, puis je tue l'app | en rouvrant, l'onglet Publier propose de reprendre, avec mes deux villes |
| 2 | Je reprends | tout est là : mode, dates, prix, kilos, conditions, lieux — y compris les lieux que j'avais laissés éteints |
| 3 | Je passe deux écrans sans réseau | la saisie continue normalement ; rien ne me le signale |
| 4 | Le réseau revient, je passe l'écran suivant | le brouillon est enregistré, sans que j'aie rien à faire |
| 5 | Je tape « Recommencer » | le trajet abandonné ne m'est plus proposé, ni maintenant ni au prochain lancement |
| 6 | Je publie un trajet repris | il part en ligne ; aucun brouillon ne reste derrière |
| 7 | Je tape deux fois « Continuer » très vite | un seul brouillon est créé, pas deux |

---

# D111 quinquies — Le Voyageur voit tous ses trajets (27/11/2026)

## Le besoin

Un Voyageur qui publie régulièrement a plusieurs trajets en même temps : un brouillon commencé
l'autre jour, deux annonces en ligne, un voyage déjà fait. Jusqu'ici l'app ne lui en montrait
**aucun**. Le seuil de publication proposait de reprendre le brouillon **le plus récent**, et c'est
tout — ce qui suffit tant qu'on en a un, pas quand on en a trois.

Pire, l'onglet Activité affichait un compteur « trajets à finaliser » sur lequel **rien ne
permettait de taper**. Un chiffre qu'on ne peut pas suivre ne sert à personne : il se périme tout
seul.

Et un défaut trouvé en chemin, sur de vraies données : **deux trajets publiés, visibles par les
Expéditeurs, affichaient « Date à choisir »** alors qu'ils ont une date de départ.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D111-31** | « Mes trajets » montre **tous** les trajets du Voyageur, groupés en trois sections : à finaliser, en ligne, passés. | Trois questions différentes : qu'est-ce que je dois finir, qu'est-ce qui travaille pour moi, qu'est-ce qui est derrière moi. |
| **RG-D111-32** | Une section sans trajet **disparaît** ; elle ne s'affiche pas vide. | Une section vide fait croire à une panne ou à un filtre mal réglé. |
| **RG-D111-33** | Aucun filtre à choisir. | Une pastille de filtre donne un écran vide dès qu'on en tape une qui ne correspond à rien — et un écran vide qu'on a provoqué soi-même se lit comme une panne. |
| **RG-D111-34** | Les trajets en ligne sont triés par **date de départ croissante** ; un trajet sans date passe en dernier, jamais au milieu. | Le prochain voyage est celui qui demande une décision. |
| **RG-D111-35** | Le compte annoncé en tête compte ce qui est **en cours** : brouillons et trajets en ligne, jamais les trajets passés. | « 3 trajets en cours » doit répondre à « combien de choses me demandent quelque chose ». |
| **RG-D111-36** | Chaque carte met en avant **une seule** action, celle qui fait avancer le trajet. | Une liste n'est pas un tableau de bord. Six boutons par ligne, c'est aucun bouton. |
| **RG-D111-37** | Un bouton n'apparaît que si le **serveur** autorise le geste. L'app ne le déduit jamais du statut. | Un trajet qui porte une réservation vivante ne s'annule pas (D72), et seul le serveur connaît les réservations. Promettre un geste qu'il refusera est pire que ne pas le proposer. |
| **RG-D111-38** | Annuler un trajet ou supprimer un brouillon **demande confirmation**. | Ces gestes retirent une annonce que des Expéditeurs ont peut-être déjà repérée. |
| **RG-D111-39** | Un trajet qui porte des réservations et qu'on tente d'annuler le dit **avec ses mots** : « Ce trajet porte des réservations : annule-les d'abord. » | Un refus technique sans explication laisse le Voyageur croire à une panne. |
| **RG-D111-40** | La date affichée d'un trajet est **toujours** la date locale du lieu de départ. Quand elle n'a pas été saisie, elle est calculée depuis l'instant de départ **dans le fuseau du lieu**. | Un trajet publié qui annonce « Date à choisir » est un mensonge, et il se range au mauvais endroit dans le tri. |
| **RG-D111-41** | Ce que le Voyageur a **saisi** l'emporte toujours sur ce qui est calculé. | Les chaînes saisies disent ce qu'il a voulu, pas ce qu'un calcul en pense. |
| **RG-D111-42** | Au moment de **reprendre un brouillon**, aucune date n'est calculée : si elle manque, elle est redemandée. | Afficher une ligne et préremplir une publication ne se paient pas pareil. Publier à la mauvaise date est pire que redemander la date (D111 quater). |
| **RG-D111-43** | Le bouton « Publier un trajet » de l'onglet Activité est **actif dès le premier jour**. | C'est ce que la coquille promettait depuis le lot « onglets » : « le bouton naîtra avec le formulaire ». Le même jour, la phrase « arrive dans un prochain lot » disparaît — une coquille honnête cesse de l'être le jour où elle ment. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | J'ouvre l'onglet Activité et je tape sur le compteur de brouillons | j'arrive sur « Mes trajets » |
| 2 | J'ai un brouillon, deux trajets en ligne et un voyage fait | trois sections, dans cet ordre, et « 3 trajets en cours » en tête |
| 3 | Je n'ai aucun brouillon | la section « À finaliser » n'apparaît pas du tout |
| 4 | Je regarde mes trajets en ligne | le prochain départ est en haut |
| 5 | Je tape « Continuer » sur un brouillon | le tunnel de publication s'ouvre là où je l'avais laissé |
| 6 | Je tape « Mettre en pause » sur un trajet en ligne | il quitte la recherche ; il n'est pas annulé |
| 7 | J'annule un trajet qui porte une réservation | le refus me dit d'annuler les réservations d'abord |
| 8 | Je supprime un brouillon | on me demande confirmation, et on me dit que personne ne l'a vu |
| 9 | Je regarde un trajet publié depuis le site ou par un import | sa date de départ s'affiche, juste, dans l'heure du lieu de départ |
| 10 | Mon trajet part de Dubaï à 03:30, heure locale | c'est bien le jour local de Dubaï qui s'affiche, pas celui de Greenwich |
| 11 | Je n'ai encore aucun trajet | l'écran le dit et propose d'en publier un |

---

# D112 — L'Expéditeur retrouve ses envois (27/11/2026)

## Le besoin

Un Expéditeur réserve, paie, et voit son suivi : où en est le colis, le code à donner au
destinataire, le point de rendez-vous. Puis il ferme l'app.

Jusqu'ici, **il ne pouvait plus jamais y revenir**. Le suivi n'était atteignable que depuis l'écran
qui suit le paiement. Ni le code de livraison, ni le rendez-vous, ni la notation, ni le
signalement : tout était écrit, et tout était injoignable.

Son onglet Activité, lui, ne lui parlait pas : il n'y voyait qu'une phrase d'attente et une
invitation à devenir Voyageur.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D112-1** | « Mes envois » montre **tous** les envois de l'Expéditeur, groupés en trois sections : à traiter, en cours, passés. | Trois questions différentes : qu'est-ce qui m'attend, qu'est-ce qui roule, qu'est-ce qui est derrière moi. |
| **RG-D112-2** | Un envoi n'est « à traiter » que si l'Expéditeur peut le faire **avancer** : confirmer la réception, ou noter le Voyageur. | Un colis en route ne lui demande rien — c'est au Voyageur de déclarer son passage. Une tâche posée sur le bureau de quelqu'un qui ne peut rien faire n'est pas un rappel, c'est un reproche. |
| **RG-D112-3** | Annuler et signaler ne sont **jamais** des tâches en attente. | Sinon la liste des envois deviendrait une liste de regrets : tout ce qui est annulable y serait « à traiter ». |
| **RG-D112-4** | Confirmer la réception passe **avant** noter. | Tant que la réception n'est pas confirmée, l'argent du Voyageur est bloqué. Noter peut attendre, pas être payé. |
| **RG-D112-5** | Une section sans envoi **disparaît**, et il n'y a **aucun filtre** à choisir. | Un écran vide qu'on a provoqué soi-même se lit comme une panne — et un filtre peut cacher ce qui réclame un geste. |
| **RG-D112-6** | Un bouton n'apparaît que si le **serveur** autorise le geste. | Lui seul connaît le barème d'annulation et l'instant du départ. Promettre une annulation qu'il refusera est pire que ne rien proposer. |
| **RG-D112-7** | Le compteur de l'onglet Activité et l'écran appliquent la **même** règle. | Un compteur calculé à part finit par dire autre chose que l'écran vers lequel il mène. |
| **RG-D112-8** | Seule une demande **en attente de réponse** affiche un décompte. | C'est la seule qui meurt toute seule (24 h). Un décompte ailleurs ferait croire que tout expire. |
| **RG-D112-9** | La date d'un envoi est celle du **lieu de départ**, pas celle du téléphone. | Un vol qui part à 00 h 30 à Dubaï ne part pas « la veille » parce qu'on le regarde depuis Paris. |
| **RG-D112-10** | Le **code de livraison** n'apparaît jamais dans la liste. | Une liste se regarde par-dessus l'épaule dans une file d'embarquement. Il reste réservé au suivi, pendant le transport. |
| **RG-D112-11** | Un envoi dont on a perdu le Voyageur reste **lisible**. | C'est le colis de quelqu'un, pas une ligne de base de données. |
| **RG-D112-12** | La porte « Mes envois » est visible par **tout le monde**, pas seulement par les Voyageurs. | Tout compte peut envoyer un colis, et c'est par là qu'on retrouve son suivi. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | J'ouvre l'onglet Activité sans être Voyageur | je vois « Mes envois », et ce qu'il me reste à traiter |
| 2 | Je tape dessus | la liste de mes envois, la plus récente en haut |
| 3 | Mon colis est en route | il est « En cours » — l'app ne me réclame rien que je ne puisse faire |
| 4 | Le Voyageur a remis mon colis | l'envoi passe en tête, avec « Confirmer la réception » |
| 5 | Je confirme | l'envoi quitte « À traiter » dès mon retour sur la liste |
| 6 | Mon envoi est terminé et la notation est ouverte | il est en tête avec « Noter le Voyageur » |
| 7 | J'ai déjà noté | il redescend dans « Passés » |
| 8 | Ma demande attend une réponse | je vois sous combien de temps elle est attendue |
| 9 | La demande a expiré | on me le dit, on ne montre pas un décompte à zéro |
| 10 | Je tape une carte | le suivi s'ouvre — le même que juste après le paiement |
| 11 | Je n'ai aucun envoi | l'écran le dit et propose de chercher un trajet |
| 12 | Je regarde la liste dans une file d'embarquement | aucun code de livraison n'y est visible |

---

# D113 — Le Voyageur répond à ses demandes (27/11/2026)

## Le besoin

Un Voyageur publie son trajet, des Expéditeurs lui demandent d'emporter un colis… et il ne pouvait
rien en faire depuis son téléphone. L'app affichait le **nombre** de demandes en attente sur
l'onglet Activité, et rien ne permettait d'y aller.

C'est le plus coûteux des trois trous : une demande **meurt en 24 h**. L'Expéditeur qui n'obtient
pas de réponse ne perd pas un écran, il perd son colis — et le Voyageur perd son gain.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D113-1** | « Demandes reçues » montre toutes les demandes du Voyageur, en trois sections : à répondre, en cours, passées. | Trois questions : qu'est-ce qu'on attend de moi, qu'est-ce qui roule, qu'est-ce qui est derrière. |
| **RG-D113-2** | Une demande n'est « à répondre » que si le **serveur** autorise encore de l'accepter. | Capacité épuisée, trajet annulé, compte restreint : lui seul le sait. Proposer « Accepter » serait promettre un refus. |
| **RG-D113-3** | La section « à répondre » est triée par **échéance croissante**. | Celle qui tombe en premier se répond en premier. C'est la seule liste où attendre coûte quelque chose à quelqu'un d'autre. |
| **RG-D113-4** | Une demande sans échéance lisible passe en dernier, jamais au milieu. | Mieux vaut une place assumée qu'un rang inventé. |
| **RG-D113-5** | L'urgence a **trois** crans : moins de 3 h, moins de 12 h, au-delà. | Au-delà de trois, c'est un nuancier que personne ne décode. Les bornes appartiennent au cran le plus urgent. |
| **RG-D113-6** | Une demande sans horloge n'affiche **aucune** urgence. | « Calme » dirait « tu as le temps » à propos d'une décision déjà prise. |
| **RG-D113-7** | On ne peut **pas** accepter depuis la liste. | Accepter engage à transporter le colis et déclenche le débit de l'Expéditeur. Il faut avoir vu ce qu'on accepte. |
| **RG-D113-8** | L'écran de la demande montre le colis, sa valeur déclarée, l'Expéditeur, le trajet, les deux lieux et le gain. | C'est la matière de la décision. |
| **RG-D113-9** | Refuser demande confirmation ; accepter non — mais l'acceptation **dit** ce qu'elle engage juste au-dessus du bouton. | L'écran est déjà la délibération. Le refus, lui, est définitif pour l'Expéditeur et se tape vite. |
| **RG-D113-10** | Le Voyageur voit son **gain**, jamais le total payé par l'Expéditeur ni la commission. | Ce n'est pas son affaire, et le serveur ne le lui sert pas. |
| **RG-D113-11** | Le **destinataire** n'apparaît pas avant l'acceptation, et son téléphone pas avant la prise en charge. | C'est un tiers qui n'a rien signé, dont les coordonnées ont été confiées pour un seul usage. |
| **RG-D113-12** | Le contenu du colis s'écrit **en toutes lettres**, jamais en code. | « OTHER_ELECTRONICS » n'est pas une information, c'est un identifiant technique. |
| **RG-D113-13** | Le compteur de l'onglet Activité mène à la liste. | Un chiffre sur lequel on ne peut pas taper se périme tout seul. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | J'ouvre l'onglet Activité | je vois « Demandes reçues » et combien m'attendent |
| 2 | Je tape dessus | mes demandes, celle qui expire le plus tôt en haut |
| 3 | Une demande expire dans 2 h | elle porte un liseré et le temps restant, en évidence |
| 4 | Une demande expire dans 20 h | le temps restant s'affiche sans alarme |
| 5 | Une demande est déjà acceptée | aucun décompte, aucune urgence |
| 6 | Je tape une demande | je vois le colis, sa valeur, l'Expéditeur, mon trajet, les lieux et mon gain |
| 7 | Je lis l'écran d'une demande | nulle part le total payé par l'Expéditeur, nulle part le destinataire |
| 8 | J'accepte | on m'a prévenu que l'Expéditeur est débité maintenant, et je reviens à la liste |
| 9 | Je refuse | on me demande confirmation et on me dit que c'est définitif |
| 10 | Le colis est « OTHER_ELECTRONICS » en base | je lis « Autre électronique » |
| 11 | Je change la langue en anglais | je lis « Other electronics » |
| 12 | Je n'ai aucune demande | l'écran le dit et propose de publier un trajet |

---

# D114 — Un seul écran dit ce qu'il y a à faire (27/11/2026)

## Le besoin

Après trois lots, le membre avait quatre listes et quatre compteurs. Aucun ne lui disait **par quoi
commencer**. Un Expéditeur-Voyageur avec un colis à confirmer, une demande qui expire dans deux
heures et un Voyageur à noter devait ouvrir trois écrans pour l'apprendre.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D114-1** | L'onglet Activité montre d'abord **ce qui attend le membre**, les deux rôles confondus. | Personne ne pense « en tant qu'Expéditeur » puis « en tant que Voyageur » : on pense « qu'est-ce que je dois faire ». |
| **RG-D114-2** | L'ordre est : répondre à une demande, puis confirmer une réception, puis noter. | Répondre est le seul où quelqu'un d'autre perd quelque chose si l'on tarde. Confirmer débloque l'argent du Voyageur. Noter n'attend personne. |
| **RG-D114-3** | À rang égal, l'échéance la plus proche d'abord ; sans échéance, en dernier. | Mais jamais devant un rang plus pressant. |
| **RG-D114-4** | N'apparaît que ce que le membre peut **faire aujourd'hui dans l'app**. | Annoncer un geste dont l'écran n'existe pas, c'est une porte vers rien. |
| **RG-D114-5** | Quatre lignes au plus, et le reste est annoncé par son nombre. | Un carrefour montre le haut de la pile ; dérouler tout en ferait une quatrième liste. |
| **RG-D114-6** | Quand rien n'attend, l'écran le **dit** : « tout est à jour ». | C'est une bonne nouvelle, pas un écran vide. |
| **RG-D114-7** | La section disparaît quand elle est vide — jamais un « 0 » permanent. | Un signal toujours présent n'est pas un signal. |
| **RG-D114-8** | Le compteur d'un onglet et l'écran vers lequel il mène disent **toujours** le même nombre. | Sinon le membre doute des deux. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | J'ouvre l'onglet Activité avec une demande et un colis à confirmer | la demande est au-dessus du colis |
| 2 | J'ai deux demandes, l'une expire dans 2 h, l'autre dans 20 h | celle de 2 h est au-dessus |
| 3 | J'ai un colis à confirmer et un Voyageur à noter | confirmer est au-dessus de noter |
| 4 | Mon colis est en route | rien ne m'est réclamé à son sujet |
| 5 | J'ai sept choses en attente | j'en vois quatre, et on me dit qu'il en reste trois |
| 6 | Je n'ai rien à faire | l'écran me dit que tout est à jour |
| 7 | Je tape une ligne | j'arrive directement là où le geste se fait |
| 8 | Je compare le badge de la barre et l'écran | ils disent le même nombre |


---

# D115 — Le Voyageur prend le colis en charge (27/11/2026)

## Le besoin

Le Voyageur accepte une demande, retrouve l'Expéditeur à la gare — et là, plus rien. Le geste qui
transforme un accord en transport (ouvrir le colis, vérifier, photographier, confirmer) n'existait
que sur le site, c'est-à-dire **nulle part** au moment où il se joue : debout, à deux, colis ouvert.
Et son issue légitime — refuser un colis douteux — n'existait pas davantage.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D115-1** | Les **cinq** points d'inspection sont obligatoires ; le serveur refuse une inspection partielle. | CNF-04. Le Voyageur déclare avoir vu le contenu ouvert : c'est ce qui le protège en cas de contrôle. |
| **RG-D115-2** | Les points sont écrits en **phrases**, pas en étiquettes, et « le contenu correspond » passe en tête. | C'est le point qui protège le Voyageur en douane. On déclare, on ne remplit pas un formulaire. |
| **RG-D115-3** | De **1 à 5 photos** du colis ouvert, et l'appareil photo est proposé **avant** la photothèque. | C'est une preuve, pas une décoration — et on est devant le colis. |
| **RG-D115-4** | Un téléversement en échec **bloque** l'envoi, et se **réessaie** photo par photo. | Partir sans sa preuve vide l'inspection de son sens. Retirer la photo obligerait à la reprendre, debout. |
| **RG-D115-5** | Une remarque est facultative, et plafonnée à **500 caractères** — annoncés quand on s'en approche. | C'est le plafond du contrat. Le découvrir au refus du serveur, après le téléversement, est un piège. |
| **RG-D115-6** | Le bouton **dit ce qui manque** : « il reste deux vérifications », « ajoute une photo ». Jamais muet. | A209. Un bouton éteint que rien n'explique est un cul-de-sac. |
| **RG-D115-7** | Le Voyageur **ne voit jamais** le code de livraison. | D43 / INV-1 : le serveur le génère à la prise en charge et le révèle à l'Expéditeur seul. Le destinataire le dictera à la remise. |
| **RG-D115-8** | **Refuser** est une issue visible, en second : remboursement intégral de l'Expéditeur, kilos restitués, aucune pénalité pour le Voyageur. | A40 / CNF-07. Cacher le refus pousserait à accepter un colis douteux — exactement ce que l'inspection cherche à éviter. |
| **RG-D115-9** | Le refus propose **cinq raisons** du contrat, ou aucune. Jamais un texte libre. | « Sans préciser » est une réponse valable ; un champ libre deviendrait une pièce de dossier non maîtrisée. |
| **RG-D115-10** | Le **droit** de prendre en charge vient du serveur (`allowedActions`), jamais d'un statut déduit. | Seule la machine à états connaît la fenêtre. Sinon l'écran montrerait un formulaire qu'on ne pourrait pas envoyer. |
| **RG-D115-11** | Le carrefour annonce « prends en charge le colis de X » **sans compte à rebours**. | L'app ne reçoit du trajet qu'une date locale : un « dans 3 h » serait inventé. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | J'ouvre une demande acceptée | je vois « Confirmer la prise en charge » |
| 2 | Je tape le bouton sans rien cocher | on me dit qu'il reste cinq vérifications ; rien n'est envoyé |
| 3 | Je coche les cinq points, sans photo | on me demande une photo |
| 4 | Une photo échoue à partir | je la touche, elle repart ; l'envoi reste bloqué tant qu'elle n'est pas montée |
| 5 | Je colle 600 caractères de remarque | on me dit de combien je dépasse, et le champ s'arrête au plafond |
| 6 | Je confirme | l'écran me dit que l'Expéditeur reçoit son code — et ne me le montre pas |
| 7 | Je cherche le code à six chiffres sur cet écran | il n'y est pas, nulle part |
| 8 | Je refuse sans donner de raison | c'est accepté ; l'Expéditeur est remboursé intégralement |
| 9 | Je choisis une raison, puis la retape | elle se décoche, et « sans préciser » redevient possible |
| 10 | J'ouvre l'inspection d'un colis déjà pris en charge | l'écran me le dit et me ramène, au lieu d'un formulaire inutile |
| 11 | J'ouvre l'onglet Activité avec une demande à répondre et un colis à prendre | répondre est au-dessus de prendre en charge |
| 12 | Je tape « prends en charge le colis de X » | j'arrive directement sur l'inspection, pas sur la demande |

## D115 bis — le site est aligné sur ce que le natif a révélé

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D115bis-1** | Sur le site aussi, la remarque est plafonnée **dans le champ** et le compteur apparaît à l'approche. | Le refus arrivait après le téléversement des photos, sur un message générique. |
| **RG-D115bis-2** | « Ce qui manque » est calculé **une seule fois** et descend au bureau comme au téléphone. | Deux copies de la phrase, c'était deux vérités à tenir d'accord — et aucune ne voyait la remarque trop longue. |
| **RG-D115bis-3** | Une lecture qui échoue **le dit** et offre une sortie. | Un squelette perpétuel prétend charger pour toujours. |

| # | Geste (site) | Attendu |
|---|---|---|
| 1 | Je tape 500 caractères puis un de plus | le champ s'arrête, le compteur est visible |
| 2 | J'ouvre l'écran avec une remarque trop longue collée | le bouton est inactif ET la phrase dit pourquoi |
| 3 | Je coupe le réseau puis j'ouvre l'écran | je lis « cette prise en charge ne se lit pas » et un bouton me ramène à la demande |


---

# D116 — Le Voyageur remet le colis, et raconte le transport (27/11/2026)

## Le besoin

Le Voyageur avait appris à accepter (D113) et à prendre en charge (D115). Puis il atterrissait, et le
geste qui CLÔT le transport — se faire dicter six chiffres par le destinataire, dans une rue, un hall
ou un parking — n'existait que sur le site. Il devait sortir de l'app au moment où elle sert le plus,
et son versement (J+4) attendait ce geste. Entre les deux, pendant le vol, l'Expéditeur regardait un
suivi que personne ne nourrissait.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D116-1** | Le code à six chiffres est **dicté par le destinataire**, jamais reçu par le Voyageur. | Il part à l'Expéditeur (D43), qui le transmet. Le Voyageur ne l'a jamais vu (D115 2A). |
| **RG-D116-2** | Le champ ne propose **aucun remplissage automatique**. | Le téléphone proposerait un code SMS reçu pour autre chose — un contresens, et une erreur devant quelqu'un qui attend. |
| **RG-D116-3** | Le collage est permis et il n'y a **pas d'autofocus arraché**. | On se fait parfois envoyer le code par message, et le Voyageur peut vouloir photographier d'abord. |
| **RG-D116-4** | Les essais restants et le verrou viennent du **serveur**, jamais d'un calcul de l'app. | Trois échecs verrouillent quinze minutes ET remettent le compteur à zéro côté serveur (A38). Deux arithmétiques divergent. |
| **RG-D116-5** | Un refus dit **ce qui s'est passé et ce qui suit** : « ce n'est pas le bon code » puis « réessaye dans 14:59 ». | « Action impossible » est ce que lisait le Voyageur avant ANO-API-15 : vrai, inutile, sans suite. |
| **RG-D116-6** | Le compte à rebours est un **affichage** : à son terme l'écran relit, il ne déverrouille rien. | Seul le serveur sait si la fenêtre est rouverte. |
| **RG-D116-7** | Quand le prénom du destinataire n'est pas servi, la phrase existe en **seconde version**. | « Fais-le répéter à  » ne nomme personne (famille D100). |
| **RG-D116-8** | Les photos de remise sont **facultatives** (deux au plus) et ne bloquent **jamais en silence**. | Le code prouve la remise, la photo prouve l'état (A76). Une photo en échec se réessaie ou se retire, et le bouton dit ce qui le retient. |
| **RG-D116-9** | Les trois jalons sont **strictement séquentiels** et l'app n'offre que le suivant. | Le serveur refuse celui qui saute son tour (`TRACKING_STEP_NOT_ALLOWED`) ; trois cases libres inviteraient ce refus. |
| **RG-D116-10** | Les jalons sont **facultatifs** : ne rien cocher n'empêche pas de remettre. | Ils servent l'Expéditeur qui suit son colis, ils ne sont pas une condition du métier. |
| **RG-D116-11** | Un jalon refusé **n'empêche pas** la remise, et le dit sans drame. | Le récit est un confort ; le colis, lui, doit arriver. |
| **RG-D116-12** | La date de versement est **servie par le serveur** et affichée telle quelle. | Recalculer « dans quatre jours » créerait une seconde vérité le jour où le délai change. |
| **RG-D116-13** | Le téléphone du destinataire s'affiche **tel que le serveur le sert**, sans filtre ajouté par l'app. | Il est révélé à partir de la prise en charge (ANO-API-15). Deux règles de confidentialité, et l'une serait fausse. |
| **RG-D116-14** | Le droit de remettre vient du serveur (`allowedActions`), jamais d'un statut déduit. | Seule la machine à états connaît la fenêtre. |
| **RG-D116-15** | Le carrefour annonce « remets le colis » **après** « prends en charge » et **avant** « confirmer ». | On ne remet pas ce qu'on n'a pas pris ; et quelqu'un attend le colis, alors que « confirmer » se débloque seul. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | J'ouvre une réservation dont le colis est pris en charge | je vois « Valider la remise » |
| 2 | Je cherche le code sur mon écran | il n'y est nulle part ; on me dit de le demander au destinataire |
| 3 | Je touche le champ | clavier numérique, **aucune** proposition de code SMS |
| 4 | Je tape le bouton avec quatre chiffres | on me dit qu'il manque deux chiffres ; rien n'est envoyé |
| 5 | Je colle un code reçu par message | il se répartit dans les six cases |
| 6 | Je me trompe une fois | on me dit de le faire répéter, et combien d'essais restent |
| 7 | Je me trompe trois fois | la saisie se bloque avec un compte à rebours visible, pas avec « action impossible » |
| 8 | J'attends la fin du compte à rebours | l'écran **relit** l'état auprès du serveur ; il ne se déverrouille pas seul |
| 9 | Le destinataire n'est pas nommé par le serveur | la phrase du mauvais code reste entière et ne nomme personne |
| 10 | Une photo de remise échoue à partir | le bouton dit qu'une photo n'est pas partie ; je la réessaie ou je la retire |
| 11 | Je remets sans aucune photo | c'est accepté : le code suffit |
| 12 | J'ouvre les jalons avant d'être à l'aéroport | un seul geste est proposé : « je suis à l'aéroport » |
| 13 | Je confirme les trois crans | on me dit que tout est dit, et qu'il ne reste que la remise |
| 14 | Un jalon n'est pas accepté | on me le dit, et je peux quand même remettre le colis |
| 15 | Je valide la remise | on me dit que c'est terminé et **quand** mon paiement part, sans que l'app le calcule |
| 16 | Le réseau tombe pendant l'envoi | on me dit que rien n'est parti et que je peux refaire le geste |
| 17 | Je perds le destinataire de vue | je peux l'appeler depuis l'écran, si le serveur a servi son numéro |
| 18 | J'ouvre la remise d'un colis qui n'en attend pas | l'écran me le dit et me ramène à la réservation |
| 19 | J'ouvre l'onglet Activité avec un colis à prendre et un à remettre | prendre est au-dessus de remettre |

## D116 bis — le site est aligné sur ce que le natif a révélé

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D116bis-1** | « Je travaille » et « j'attends une photo » sont **deux états distincts**, jamais fondus dans la même variable. | Une photo en échec mettait le bouton en « Vérification… » pour toujours : il avait perdu la raison de son attente, donc sa capacité à la dire. |
| **RG-D116bis-2** | Une lecture qui échoue **le dit** et offre une sortie vers la réservation. | Sans `.catch`, le rejet n'était pas même attrapé : squelette perpétuel. |
| **RG-D116bis-3** | Sur le site aussi, un prénom absent ne troue pas la phrase du mauvais code. | Deux versions de la phrase, comme sur le téléphone. |

| # | Geste (site) | Attendu |
|---|---|---|
| 1 | Une photo de remise échoue, je tape Valider | le bouton reste inactif ET une phrase dit que la photo retient l'envoi |
| 2 | Je retire la photo fautive | l'envoi repart |
| 3 | Je coupe le réseau puis j'ouvre l'écran | je lis « cette remise ne se lit pas » et un bouton me ramène à la réservation |
| 4 | Le serveur refuse le code sans servir le prénom | la phrase reste entière |


---

# D117 — Le fil de discussion, en natif (27/11/2026)

## Le besoin

Deux inconnus doivent se retrouver, souvent dans un aéroport, parfois sans données mobiles. C'est
le seul endroit du produit où ils se parlent — donc le seul endroit où Yamba peut perdre la
transaction en silence, si l'échange part ailleurs. Sur le téléphone, ce lieu n'existait pas :
l'onglet Messages affichait un compteur et une phrase d'attente.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D117-1** | L'onglet Messages liste les conversations **lisibles**, la plus parlante en tête, avec le corridor et le dernier mot. | Le fil n'est pas un chat : il est attaché à un transport, et c'est ce transport qui le rend reconnaissable. |
| **RG-D117-2** | Le compteur de non-lus **vient du serveur** et n'est jamais recalculé depuis la liste. | La liste peut être tronquée ; deux comptes qui se contredisent valent moins qu'un seul. |
| **RG-D117-3** | Une conversation **close** se voit dans la liste, avant d'y entrer. | On sait qu'on ne pourra pas répondre avant d'ouvrir. |
| **RG-D117-4** | Une **panne** de lecture se dit, et ne se déguise jamais en « aucune conversation ». | Une absence et une panne sont deux faits différents ; les confondre est un mensonge. |
| **RG-D117-5** | Une panne **ne remet pas** le compteur à zéro. | « Tout est lu » est la version silencieuse du même mensonge. |
| **RG-D117-6** | La saisie est fermée **par le serveur**, et l'écran dit lequel des deux motifs s'applique (litige, fenêtre écoulée). | L'app ne déduit jamais une fermeture d'un statut ; un champ gris que rien n'explique est un cul-de-sac. |
| **RG-D117-7** | La fermeture est **annoncée deux jours avant**. | Une porte qui se ferme sans prévenir est de la même famille que le bouton muet. |
| **RG-D117-8** | Un message contenant le **code de livraison** est refusé, et le refus le dit en toutes lettres. | Le code se donne de vive voix (D43). Ce n'est pas une panne, c'est une règle. |
| **RG-D117-9** | Un refus **ne vide pas** la saisie. | Le perdre ferait tout retaper. |
| **RG-D117-10** | Quand le serveur détecte des **coordonnées**, l'auteur est averti **sur sa propre bulle**, et personne d'autre. | Une détection qui ne dit rien ne décourage rien. Mais la détection est une regex qui confond un numéro de vol et un téléphone : accuser l'autre là-dessus serait pire que se taire. |
| **RG-D117-11** | Un message n'est **jamais bloqué** pour cause de coordonnées. | Bloquer casse des usages légitimes et se contourne en écrivant « zéro six » (D61 5A). |
| **RG-D117-12** | Les **réponses rapides** remplissent la saisie et n'envoient jamais. | Le geste d'envoi reste à celui qui parle (A142). |
| **RG-D117-13** | Les messages **système** s'affichent au centre, dans la langue du lecteur. | Ils ne sont de personne ; le serveur envoie une clé, chaque client affiche sa copie. |
| **RG-D117-14** | Chaque message de l'autre partie peut être **signalé**, sans que l'autre en soit prévenu. | Un fil sans recours est un fil qu'on quitte. |
| **RG-D117-15** | Le fil **cesse de se rafraîchir** dès qu'on ne le regarde plus. | Un sondage à trois secondes dans une poche est une facture de batterie. |
| **RG-D117-16** | La porte vers le fil n'apparaît sur une réservation que si une conversation **existe**. | Un fil naît à l'acceptation ; un bouton qui mène à rien est pire qu'un bouton absent. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | J'ouvre l'onglet Messages | mes conversations, avec le trajet et le dernier mot |
| 2 | Je coupe le réseau puis j'ouvre l'onglet | on me dit que ça ne se lit pas, et on me propose de réessayer — pas « aucune conversation » |
| 3 | Je coupe le réseau alors que j'avais deux non-lus | la pastille garde deux, elle ne tombe pas à zéro |
| 4 | J'ouvre un fil | les messages, groupés par journée, le mien à droite |
| 5 | J'écris et j'envoie | le message part, la saisie se vide, la liste se met à jour |
| 6 | Je tape le bouton sans rien écrire | on me dit d'écrire quelque chose ; rien n'est envoyé |
| 7 | Je colle 2 100 caractères | le champ s'arrête à 2 000 et le compteur apparaît à l'approche |
| 8 | J'écris le code de livraison à six chiffres | le serveur refuse, on me dit pourquoi, **et mon texte est toujours là** |
| 9 | J'écris un numéro de téléphone | mon message part, et on m'avertit sous MA bulle |
| 10 | L'autre écrit un numéro de téléphone | aucune pastille sur sa bulle : on ne l'accuse pas |
| 11 | J'ouvre un fil dont le deal est en litige | la saisie est fermée et dit que les échanges passent par la médiation |
| 12 | J'ouvre un fil qui se ferme demain | on me l'annonce en haut |
| 13 | Je touche une réponse rapide | elle remplit la saisie ; rien ne part tant que je n'envoie pas |
| 14 | Je signale un message | un motif, un mot facultatif, un accusé de réception |
| 15 | Je quitte l'écran | le sondage s'arrête (aucune requête tant que je suis ailleurs) |
| 16 | J'ouvre une demande acceptée | un bouton « Écrire à … », avec le nombre de non-lus |
| 17 | J'ouvre une demande **en attente** | aucun bouton de messagerie : le fil n'existe pas encore |

## D117 bis — le site est aligné sur ce que le natif a révélé

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D117bis-1** | Sur le site aussi, l'auteur est averti quand le serveur a vu des coordonnées dans son message. | Le contrat membre le promettait depuis septembre ; seul l'admin le voyait. |
| **RG-D117bis-2** | Sur le site aussi, la fermeture est annoncée deux jours avant. | `writeClosesAt` était servi et lu nulle part. |
| **RG-D117bis-3** | La conversation n'est marquée lue que s'il y a **quelque chose à marquer**. | La condition précédente était toujours vraie et postait une lecture à chaque ouverture. |

| # | Geste (site) | Attendu |
|---|---|---|
| 1 | J'écris un numéro de téléphone | l'avertissement apparaît sous mon message, et sous le mien seulement |
| 2 | J'ouvre un fil qui se ferme demain | le bandeau l'annonce |
| 3 | J'ouvre un fil déjà lu | aucune requête de lecture n'est postée |


---

# D118 — Le rendez-vous et le numéro (27/11/2026)

## Le besoin

Deux inconnus doivent se retrouver — dans un hall d'aéroport, devant un comptoir, à une sortie de
métro. Le fil permettait d'en parler ; il ne permettait pas de **convenir**. Et au moment précis où
le téléphone est le seul canal qui marche, le numéro n'existait nulle part sur le mobile : les deux
parties n'avaient d'autre choix que de se l'échanger dans le fil, ce qui rend toute détection
absurde et fait sortir la transaction de la plateforme.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D118-1** | Un rendez-vous est un **objet** : un moment (prise en charge / remise), un lieu, un créneau, un statut. | Un chat transfère toute la charge de coordination aux utilisateurs ; un objet la structure (D61 1A). |
| **RG-D118-2** | On choisit **un jour, une heure et une durée** — jamais une heure de fin. | Une fin saisie permet d'écrire « fin avant début ». Une fin calculée ne le permet pas. |
| **RG-D118-3** | Les heures déjà passées ou à moins de **30 minutes** ne sont pas proposées. | Le serveur les refuse : on ne propose pas ce qui sera refusé. |
| **RG-D118-4** | Les jours proposés s'arrêtent **bien avant** les 90 jours du contrat. | Même raison, dans l'autre sens. |
| **RG-D118-5** | Changer de jour **efface** l'heure choisie. | « Demain 8 h » existe, « aujourd'hui 8 h » non : garder l'heure en silence enverrait un créneau refusé. |
| **RG-D118-6** | Le lieu est plafonné à 160 caractères et le repère à 500, **dans le champ**. | Le contrat les refuse. Plafonner vaut mieux que refuser après. |
| **RG-D118-7** | Une nouvelle proposition **remplace** la précédente du même type. | C'est une contre-proposition ; deux propositions ouvertes à la fois n'auraient pas de sens (serveur). |
| **RG-D118-8** | **On n'accepte pas sa propre proposition** : celui qui a proposé lit qu'il attend une réponse. | Le serveur refuse (`OWN_PROPOSAL`) ; un bouton qu'on sait condamné ne s'affiche pas. |
| **RG-D118-9** | Une contre-proposition **passe devant** un rendez-vous déjà confirmé. | Sinon on ne pourrait pas l'accepter (défaut ANO-WEB-47). |
| **RG-D118-10** | Le numéro de l'autre partie s'ouvre au plus tôt **2 h avant** le rendez-vous de prise en charge ; à défaut, avant le départ. | Le numéro finira par s'échanger : autant que ce soit la plateforme qui l'ouvre, tard, et qui le trace (D61 4A). |
| **RG-D118-11** | Avant l'heure, l'écran dit **QUAND** la porte s'ouvre. | Un bouton mort que rien n'explique est un cul-de-sac. |
| **RG-D118-12** | Quand aucun rendez-vous ni départ n'est connu, l'écran dit **QUOI FAIRE**. | « Pas d'heure » n'est pas une réponse ; « conviens d'un rendez-vous » en est une. |
| **RG-D118-13** | Une fois ouvert, le numéro s'**appelle d'un geste**. | C'est pour cela qu'on l'a ouvert. |
| **RG-D118-14** | Ouvrir le numéro deux fois donne le **même** numéro, pas une erreur. | Le geste est idempotent et tracé une seule fois (serveur). |
| **RG-D118-15** | Le rendez-vous vit **en tête du fil**, la proposition dans une parenthèse. | C'est la réponse à « où et quand », et le fil est l'endroit où la question se pose. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | J'ouvre un fil sans rendez-vous | on me propose d'en convenir un |
| 2 | Je propose un rendez-vous | un jour, une heure, une durée, un lieu — jamais une heure de fin |
| 3 | Je cherche une heure déjà passée aujourd'hui | elle n'est pas dans la liste |
| 4 | Je choisis une heure puis je change de jour | l'heure est à rechoisir, et on me le dit |
| 5 | Je colle 200 caractères dans le lieu | le champ s'arrête à 160 |
| 6 | Je tape « Proposer » sans lieu | on me dit combien de caractères il manque |
| 7 | L'autre a proposé | je vois « Accepter » |
| 8 | C'est moi qui ai proposé | je vois que j'attends sa réponse, et aucun bouton Accepter |
| 9 | J'accepte | le rendez-vous passe à « Confirmé », et le fil porte un message |
| 10 | L'autre re-propose après confirmation | la nouvelle proposition passe devant, et je peux l'accepter |
| 11 | J'ouvre le fil plus de 2 h avant le rendez-vous | on me dit à quelle heure le numéro s'ouvrira |
| 12 | Aucun rendez-vous n'est convenu et le trajet n'a pas de date | on me dit qu'il faut d'abord convenir d'un rendez-vous |
| 13 | Moins de 2 h avant | je peux ouvrir le numéro |
| 14 | J'ouvre le numéro | je peux appeler d'un geste, et le fil garde une trace de l'ouverture |
| 15 | J'ouvre le numéro deux fois | même numéro, aucune erreur |
| 16 | La conversation est en lecture seule | ni proposition ni acceptation ne sont offertes |

## D118 bis — le site est aligné sur ce que le natif a révélé

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D118bis-1** | Sur le site aussi, le lieu et le repère sont plafonnés **dans le champ**, avec un compteur à l'approche. | Aucune borne n'était posée : on tapait jusqu'à l'échec. |
| **RG-D118bis-2** | Les **cinq** motifs de refus de créneau ont chacun leur phrase. | Deux tombaient dans la générique, dont « fin avant début » — l'erreur la plus probable du formulaire. |

| # | Geste (site) | Attendu |
|---|---|---|
| 1 | Je colle 200 caractères dans le lieu | le champ s'arrête à 160 et le compteur apparaît |
| 2 | Je mets une fin avant le début | on me dit exactement cela |


---

# D119 — La boîte aux lettres (27/11/2026)

## Le besoin

Le membre apprenait ce qui arrivait à ses envois et à ses trajets par e-mail, ou en rouvrant l'app
et en cherchant. La boîte in-app existait côté serveur depuis des mois et n'avait **aucun** client
mobile. Et le jour où on l'a comptée, quatre des vingt-cinq événements du produit s'affichaient sous
le titre « Notification » — dont les trois que la messagerie venait de rendre quotidiens.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D119-1** | Chacun des **25 types** d'événement a un nom, dans les deux langues et sur les deux fronts. | Une alerte qui ne dit pas ce qui s'est passé ne sert à rien. |
| **RG-D119-2** | Un type **inconnu** affiche un repli, jamais un plantage ni un chemin de clé. | Le serveur peut déployer un événement avant les apps. |
| **RG-D119-3** | Une notification **illisible** est ignorée ; la liste, elle, s'affiche. | Une seule ligne cassée ne doit pas emporter toute la boîte (ANO-API-16). |
| **RG-D119-4** | Les titres sont **neutres** : « Demande acceptée », jamais « Ta demande a été acceptée ». | Le même événement se lit des deux côtés ; une phrase au mauvais rôle est fausse. |
| **RG-D119-5** | **Ouvrir la boîte ne marque rien** comme lu. | Une liste parcourue des yeux n'a pas été lue ; vider la pastille ferait perdre ce qu'on n'a pas vu. |
| **RG-D119-6** | On marque en **touchant** une ligne, ou avec « tout marquer lu ». | Un geste, pas un effet de bord. |
| **RG-D119-7** | « Tout marquer lu » n'apparaît **que** s'il reste quelque chose à marquer. | Un bouton qui ne fait rien est un bouton de trop. |
| **RG-D119-8** | Une ligne **mène** à sa réservation — la demande pour le Voyageur, l'envoi pour l'Expéditeur. | C'est la charge utile qui dit lequel on est. |
| **RG-D119-9** | Une ligne sans réservation (notification système) **ne prétend pas** être cliquable. | Un geste qui ne mène nulle part est pire qu'une ligne inerte. |
| **RG-D119-10** | Le compteur de la cloche et l'écran comptent la **même** chose. | Une seule lecture, une seule vérité (D114). |
| **RG-D119-11** | Une **panne** de lecture se dit, et ne se déguise pas en « aucune notification ». | Une absence et une panne sont deux faits différents. |
| **RG-D119-12** | L'âge d'une notification s'écrit dans la **langue du lecteur**. | Un nombre affiché n'est jamais concaténé à la main (D108). |
| **RG-D119-13** | La cloche est présente sur les **quatre** destinations. | Même raisonnement que la pastille Profil depuis A210. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | J'ouvre l'app avec des notifications non lues | une pastille sur la cloche, avec le nombre |
| 2 | Je touche la cloche | la liste, la plus récente en haut |
| 3 | Je regarde la liste sans rien toucher, puis je sors | la pastille n'a **pas** bougé |
| 4 | Je touche une ligne | elle est marquée lue, et j'arrive sur la réservation concernée |
| 5 | Je touche « tout marquer lu » | la pastille disparaît, le bouton aussi |
| 6 | Tout est déjà lu | aucun bouton « tout marquer lu » |
| 7 | Je reçois un message | la notification dit « Nouveau message », pas « Notification » |
| 8 | Un rendez-vous m'est proposé | la notification le dit, sur les deux fronts |
| 9 | Je reçois une notification système | elle s'affiche et n'est pas cliquable |
| 10 | Je coupe le réseau puis j'ouvre la boîte | on me dit que ça ne se lit pas — pas « aucune notification » |
| 11 | Je coupe le réseau avec trois non-lues | la pastille garde trois |
| 12 | Je passe l'app en anglais | les titres et les âges suivent |

## D119 bis — le site nomme enfin ses quatre muets

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D119bis-1** | Les quatre types sans nom en reçoivent un, phrases par rôle comprises. | Trois sont devenus quotidiens avec la messagerie ; le quatrième avait ses phrases et pas sa ligne de présentation. |

| # | Geste (site) | Attendu |
|---|---|---|
| 1 | Je reçois une proposition de rendez-vous | la cloche dit « Rendez-vous proposé », plus « Notification » |


---

# D121 — Le zéro qui appartient au numéro (28/11/2026) — **clôt ANO-MOB-01**

## Le besoin

Le destinataire d'un colis reçoit son **code de livraison** par son numéro de téléphone (D43). Dans
deux des pays proposés par l'application, ce numéro était fabriqué **injoignable** : le colis
arrivait, le code n'arrivait pas, et personne ne pouvait le savoir — le serveur ne vérifie que la
forme du numéro, que le numéro amputé respecte.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D121-1** | Le zéro de tête n'est retiré que dans les pays où il est un **préfixe d'acheminement**. | Ailleurs, il appartient au numéro de l'abonné. |
| **RG-D121-2** | Au Congo-Brazzaville (+242) et en Côte d'Ivoire (+225), le zéro est **conservé**. | Établi, et prouvé par les données de recette du dépôt. |
| **RG-D121-3** | En RD Congo (+243), il est **retiré** — pays frontalier, règle opposée. | Deux voisins ne partagent pas forcément un plan de numérotation. |
| **RG-D121-4** | Tout pays sans règle établie garde le comportement **d'avant** ce lot. | Une table remplie à l'intuition casserait des pays qui marchent pour en réparer deux. |
| **RG-D121-5** | Chaque pays proposé au choix a une entrée explicite dans la table. | Un pays sans règle retomberait sur un défaut que personne n'a décidé. |
| **RG-D121-6** | On retire **un** zéro, jamais plusieurs. | Un préfixe d'acheminement est un chiffre ; le reste est une faute de frappe. |
| **RG-D121-7** | Les deux fronts portent la **même** table. | Un pays ajouté d'un seul côté donnerait un numéro juste ici et faux là-bas. |
| **RG-D121-8** | Un numéro qui ne peut pas être formé proprement est **refusé**, jamais fabriqué à moitié. | Règle d'origine, inchangée. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | Je saisis un destinataire français « 06 42 18 81 12 » | `+33642188112` |
| 2 | Je saisis un destinataire congolais « 06 000 0000 » (+242) | `+242060000000` — **le zéro reste** |
| 3 | Je saisis un destinataire ivoirien « 07 00 00 00 00 » (+225) | `+2250700000000` |
| 4 | Je saisis un destinataire de RD Congo « 081 234 5678 » (+243) | `+243812345678` — le zéro part |
| 5 | Je retape l'indicatif devant le numéro congolais | le zéro reste quand même |
| 6 | Je tape deux zéros par erreur devant un numéro français | un seul est retiré, l'autre aussi via le « 00 » international |
| 7 | Je saisis un numéro trop court ou illisible | il est refusé, aucun numéro n'est fabriqué |
| 8 | Je compare la table des deux fronts | elles sont identiques, entrée par entrée |


---

# D122 — La CI construit ce qu'elle déploie (28/11/2026)

## Le besoin

Pendant une semaine, deux pages du site ont affiché un écran d'erreur au lieu de leur contenu : le
**suivi d'un envoi** (Expéditeur) et la **demande reçue** (Voyageur). Le site ne se construisait
plus, et rien dans la chaîne de contrôle ne l'a signalé.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D122-1** | La CI **construit** les deux fronts à chaque PR. | Un typecheck vert n'est pas un bundle ; vingt contrôles verts ont accompagné une semaine de site inconstructible. |
| **RG-D122-2** | Elle vérifie qu'aucun fichier suivi n'a bougé, **hors la réécriture connue** de `next-env.d.ts`. | Un générateur qui écrirait dans le dépôt sans décision doit se voir. |
| **RG-D122-3** | Aucune expression ne précède `"use client"` — un commentaire d'en-tête reste permis. | Next refuse ; TypeScript accepte. La règle est invisible aux outils en place. |
| **RG-D122-4** | Le balayage **nomme** le fichier fautif et **compte** ce qu'il a balayé. | Un balayage qui ne balaye rien est vert pour la pire raison. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | J'ouvre le suivi d'un envoi | la page s'affiche (plus l'écran d'erreur de Next) |
| 2 | J'ouvre une demande reçue | idem |
| 3 | Je place un `import` au-dessus d'un `"use client"` | la fiche rougit **et nomme le fichier** |
| 4 | J'ouvre une PR | la CI construit les deux fronts |
| 5 | Un générateur écrit dans un fichier suivi pendant le build | la CI rougit et affiche le diff |

# Remise à niveau du harnais navigateur (28/11/2026)

## Le besoin

Le harnais de recette navigateur décrit, scénario par scénario, **ce que le membre doit voir**.
Il n'est joué par aucun contrôle de CI : quand une décision change un écran, rien ne dit que la
description est devenue fausse. Rejoué en entier, il décrivait par endroits un produit disparu
depuis six semaines — y compris une **porte de réservation** et un **plancher de prix** que le
membre ne rencontre plus sous cette forme.

Un scénario faux n'est pas un scénario inutile : il est **pire qu'absent**, parce qu'il affirme.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-HAR-1** | Un scénario rouge se tranche en citant **une décision** du registre, ou il reste rouge. | Sinon on « répare » le produit pour faire passer une fiche, ce qui est l'inverse du métier. |
| **RG-HAR-2** | Un scénario vise ce que le membre **lit** ou **fait** (un rôle, un titre, un jeton `autocomplete`), jamais un exemple de saisie ni un pixel emprunté à un autre objet. | Un texte d'exemple se réécrit à chaque passe de rédaction ; une feuille change de hauteur quand son contenu change. |
| **RG-HAR-3** | Un geste de saisie **vérifie qu'il a pris** (la taille choisie porte `aria-checked`). | Un clic sur la mauvaise cible ne doit pas pouvoir passer pour un choix. |
| **RG-HAR-4** | Un nombre montré au membre s'écrit dans **sa** langue, partout — y compris dans une phrase de copie écrite à la main. | « 2.3 kg » en plein français ; le même plancher s'écrivait « 2,3 kg » deux écrans plus loin. |
| **RG-HAR-5** | La connexion en DEUX marches (D96) vaut **dans toutes les portes** : l'adresse puis le mot de passe, Google et l'inscription sur la première marche seulement. | On ne propose pas une alternative à qui vient de choisir sa voie. |

## Ce que le membre voit, et qui n'avait pas été revérifié

| Écran | Avant (décrit par la fiche) | Aujourd'hui (décision) |
|---|---|---|
| « Réserver » sans compte | une page de connexion | la fiche du trajet, porte ouverte par-dessus (#389) |
| La porte d'identité | e-mail **et** mot de passe d'emblée | l'adresse, puis le mot de passe sur demande (D96) |
| Publier un trajet, étape 1 | « Ton trajet » + l'accordéon du billet | « Créer un trajet » ; le billet est à la vérification (D111) |
| Le plancher du Voyageur | « moins de 8 € » | « moins de 2,3 kg × ton tarif » (D81) |
| La carte de résultat | un prix au kilo | ce que coûte l'envoi (D99 / D99 bis) |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | Visiteur, j'ouvre `/trips/:id/book` | je reviens sur la fiche du trajet, la porte ouverte, l'adresse ne ment pas |
| 2 | Dans la porte, je demande le mot de passe | Google et « Inscris-toi » étaient sur la marche d'avant ; ici, mon mot de passe |
| 3 | Je me connecte depuis la porte | j'arrive sur le tunnel de réservation, pas sur l'accueil |
| 4 | Voyageur, j'ouvre la publication | « Créer un trajet », trois étapes nommées, aucun accordéon de billet à l'étape 1 |
| 5 | J'y lis le plancher | « aucun envoi ne te rapporte moins de **2,3 kg** × ton tarif » — avec une virgule |
| 6 | Expéditeur, je décris un colis au kilo | je choisis une taille, et l'écran montre qu'elle est choisie |
| 7 | Au clavier seul, je me connecte | la marche 2 pose le curseur dans le mot de passe, sans une tabulation |
| 8 | Sur téléphone, j'ouvre la porte | la croix est dans la rangée d'en-tête de la feuille, à droite, dans l'écran |

# D123 — L'argent s'écrit dans la langue du lecteur (28/11/2026)

## Le besoin

Un membre anglophone lisait **« You earn 23.00 € »**. Un membre français lisait, selon l'écran,
« 24 € » ou « 24,00 € » pour le même montant. Sur la page publique d'un Voyageur, un prix de
24,85 € s'affichait **« 24 € »**.

Un montant est la chose que l'on relit deux fois avant de s'engager. Il doit être écrit comme
celui qui le lit l'écrit, et il doit être écrit **pareil partout**.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D123-1** | Le **symbole** fait partie du montant et suit la langue : « 24,85 € » en français, « €24.85 » en anglais. | Le coller derrière le nombre est juste en français et faux en anglais — on produisait la bonne forme par accident. |
| **RG-D123-2** | **Deux décimales, toujours**, pour ce que l'on paie, gagne ou additionne. | « 3 € » et « 24,85 € » dans une colonne se lisent comme deux natures de chiffre ; un montant qui change de précision entre la liste et le paiement coûte de la confiance. |
| **RG-D123-3** | Un montant **ne perd jamais ses centimes** par un raccourci d'affichage. | Un arrondi vers le bas affichait 24 € pour 24,85 € : le membre lit un prix qui n'existe pas. |
| **RG-D123-4** | Une **graduation** (crans d'une échelle, pastilles de valeurs usuelles) garde ses décimales significatives. | On la lit d'un coup d'œil ; « 8,00 € » ajoute deux caractères sans information. |
| **RG-D123-5** | La **devise** est un code (EUR, USD…), jamais un caractère écrit à la main. | Une table maison à une entrée affichait « 24.85 EUR » dès que l'API renvoyait un code. |
| **RG-D123-6** | Aucune **phrase** (dictionnaire ou copie) n'écrit de symbole monétaire. | Onze clés — dont des anglaises — gravaient la place française du symbole dans le texte. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | Je bascule l'application en anglais et je regarde un gain | « You earn €23.00 » |
| 2 | Je regarde le même gain en français | « Tu gagnes 23,00 € » |
| 3 | Je compare le récapitulatif et le bouton de paiement | le même montant, écrit pareil |
| 4 | J'ouvre la page publique d'un Voyageur dont le trajet part à 24,85 € | « 24,85 € », jamais « 24 € » |
| 5 | Je règle mon tarif au kilo sur l'échelle | les repères disent « 8 € », « 10 € », pas « 8,00 € » |
| 6 | Un trajet coté dans une autre devise | le symbole de cette devise, placé selon ma langue |

# D124 — Un fil existe parce que le deal le dit (28/11/2026)

## Le besoin

Un Voyageur avec **trois deals engagés** ouvrait l'onglet Messages et lisait « Aucune
conversation » — sous une phrase qui lui promettait le contraire. Il n'avait aucun moyen d'écrire
à l'Expéditeur dont il transportait le colis.

Le fil n'est pas un objet que l'on crée : c'est **la conséquence d'un deal accepté**. Tant que
l'écran le présente comme une chose qui existe ou non, il doit le présenter selon la règle du
produit, pas selon l'état d'une table.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D124-1** | Un fil **existe** dès que le deal atteint l'un des six statuts engagés (accepté, pris en charge, livré, en litige, terminé, annulé). | C'est déjà la règle qui décide qui peut lire et écrire ; elle décide maintenant aussi de la liste. |
| **RG-D124-2** | La liste montre **tous** les fils qui existent, ouverts ou non. | Un fil qu'on n'a jamais ouvert est celui qu'on a le plus besoin de voir. |
| **RG-D124-3** | Un fil jamais ouvert se présente avec son **corridor, sa contrepartie et le statut du deal**, et s'ouvre sur un fil vide où l'on peut écrire le premier message. | Un fil vide n'est pas un fil absent. |
| **RG-D124-4** | **Consulter la liste ne crée rien.** | Le nombre de fils ne doit pas dépendre de qui a ouvert quel écran. |
| **RG-D124-5** | L'ordre : le plus vivant d'abord — dernier message, et à défaut la date où le deal a été accepté. | Un fil muet a quand même une date d'apparition. |
| **RG-D124-6** | L'état vide ne s'affiche **que** s'il n'y a aucun deal engagé. | Sa phrase (« un fil s'ouvre dès qu'une demande est acceptée ») redevient vraie. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | Voyageur avec trois deals engagés, jamais entré dans un fil | **trois** lignes dans Messages |
| 2 | J'ouvre l'une d'elles | le fil s'ouvre, vide, et je peux écrire |
| 3 | J'écris le premier message | il part, et la ligne remonte en tête de liste |
| 4 | Je consulte la liste dix fois sans rien ouvrir | rien n'est créé, la liste est identique |
| 5 | Aucun deal engagé | « Aucune conversation », et la phrase est vraie |
| 6 | Un deal encore en attente d'acceptation | **aucune** ligne — le fil n'existe pas encore |

# D125 — L'écran va à l'essentiel (28/11/2026)

## Le besoin

Trois choses, dans l'ordre où le membre les rencontre :

1. l'écran **Profil** s'ouvrait sur une page vide aux trois quarts, avec le bouton de retour **au
   milieu**, et une phrase qui annonçait un lot à venir ;
2. une **alerte de route** se créait depuis le téléphone et ne se supprimait que depuis le site ;
3. la même alerte pouvait s'afficher **« En pause »** — un état que rien, dans tout le produit, ne
   sait produire.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D125-1** | Un écran poussé a sa **rangée d'en-tête en haut** ; le contenu commence dessous. | Un retour au milieu de l'écran ne se lit pas comme une sortie. |
| **RG-D125-2** | Aucun écran n'**annonce** une fonction à venir. | Une promesse occupe la place d'une réponse, et date l'application. |
| **RG-D125-3** | Tout ce qui se **crée** depuis le téléphone s'y **modifie** et s'y **supprime**. | Un geste de deux secondes ne doit pas obliger à ouvrir un ordinateur. |
| **RG-D125-4** | Une **suppression** demande confirmation. | On ne détruit pas sur un effleurement. |
| **RG-D125-5** | Aucun écran n'affiche un état que le produit ne sait pas produire. | « En pause » n'existait ni côté membre, ni côté serveur. |
| **RG-D125-6** | Toute phrase du produit est **affichée quelque part**, ou elle est supprimée. | 17 textes n'étaient lus par personne. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| 1 | J'ouvre mon profil | le retour est **en haut à gauche** ; nom, adresse, déconnexion |
| 2 | J'y cherche une promesse de fonction | il n'y en a plus |
| 3 | Sur une alerte, je touche la corbeille | on me demande de confirmer |
| 4 | Je confirme | l'alerte disparaît de la liste |
| 5 | Je touche l'enveloppe d'une alerte | l'e-mail passe de « activé » à « coupé », et inversement |
| 6 | Je cherche « En pause » sur une alerte | il n'y a rien : l'état n'existe pas |
| 7 | La liste des alertes est vide | un seul bloc : icône, titre, une phrase |

---

# D126 — Le cahier et le harnais reviennent à l'écran (28/11/2026)

## Le besoin

Un passage du cahier de recette **02-ADMIN** a laissé 25 scénarios en échec. La question métier
n'est pas « comment les faire passer » mais **lesquels accusent le produit à tort** : une fiche de
recette qui se trompe coûte deux fois — on corrige un produit qui n'a rien, et on cesse de croire
aux fiches.

Le triage a donné quatre causes pour 25 échecs. **Quatre scénarios sur 25 accusaient le produit à
tort** ; deux d'entre eux exigeaient même que le produit **reste faux**.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D126-1** | Un libellé que le produit sert depuis une **source unique** (le catalogue des paramètres, D62) est **lu** dans cette source par la fiche, jamais recopié. | Renommer un libellé n'est pas un défaut. Une fiche qui rougit pour cela est un faux positif, et un faux positif finit désactivé. |
| **RG-D126-2** | Une chaîne dont la règle est « l'écran affiche **cette** phrase, revue par un humain » est écrite en **un endroit** du harnais, avec sa date et son motif, et le cahier porte la même. | La relire dans le composant serait une tautologie : la fiche validerait n'importe quel texte, y compris changé par accident. |
| **RG-D126-3** | Un écart **ouvert** se nomme comme tel dans la fiche (attendu correct, ou `it.failing`). Il ne s'inscrit **jamais** en résultat attendu. | Sinon la fiche garde contre sa propre correction : c'est arrivé deux fois le même jour (le titre de l'inscription, l'URL signée). |
| **RG-D126-4** | Quand un écart est **tranché**, le paragraphe du cahier qui le portait est **fermé** dans le même mouvement. | Le titre de l'inscription a été corrigé le 10/11 ; le cahier l'annonçait encore « en attente » dix-sept jours plus tard. |
| **RG-D126-5** | Une fiche épingle la **règle**, avec toutes ses branches, et non le comportement d'un poste. | `signedImageKitUrl` signe quand une clé privée est présente et rend l'URL nue sinon : les deux sont du produit. |
| **RG-D126-6** | Ce qui peut être attrapé par un contrôle **déjà requis** doit l'être. | Le harnais n'est pas en CI ; la **clé** d'un paramètre, typée, rend une dérive visible le jour même. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Renommer le libellé d'un paramètre dans le catalogue, sans toucher aux fiches | Le cahier admin reste **vert** : rien n'a cassé, le libellé est lu |
| **2** | Renommer la **clé** `alerts.payoutFailedHours` dans le catalogue | `nx typecheck e2e` **rouge** — mesuré |
| **3** | Retirer une clé du catalogue et appeler `libelleDuParametre` avec elle | Levée d'exception explicite nommant la clé et le nombre de clés connues, jamais un `undefined` silencieux |
| **4** | Changer le titre de l'écran d'inscription | WEB-INS, WEB-VOY, WEB-MDP, ADM-E2E-6 **rougissent** — et c'est le travail attendu |
| **5** | Remettre la pilule « Inscription sécurisée » sur l'inscription | WEB-INS **rouge** (la décision D91 est gardée, pas seulement respectée) |
| **6** | Jouer ADM-BIL-2 sur un poste **sans** `IMAGEKIT_PRIVATE_KEY` | **Vert**, avec un constat consigné disant que l'URL n'est pas signée et pourquoi |
| **7** | Jouer ADM-BIL-2 sur un poste **avec** la clé | **Vert**, avec l'échéance de signature consignée en secondes |
| **8** | Servir une URL de document signée par **un autre** compte, ou sans échéance | ADM-BIL-2 **rouge** (empreinte non hexadécimale, ou échéance hors fenêtre) |

## Ce qui reste dû au métier

- **Les 19 échecs d'email ne sont pas un verdict produit** : aucun email n'atteignait Mailpit. Le
  cahier admin ne peut pas être prononcé conforme avant ce rejeu.
- **ADM-ETA-2 et ADM-E2E-7** restent ouverts, sans diagnostic : ils demandent un écran, pas une
  relecture.

---

# D126 bis — Les deux dernières chaînes d'A198 c (28/11/2026)

## Le besoin

D126 a été instruit **hors pile** et livré. Le rejeu contre la vraie pile a trouvé **deux chaînes
de plus** dans le périmètre exact du lot. La question métier : *pourquoi un lot dont le sujet était
« compter les copies » en a-t-il laissé deux ?*

Réponse mesurée : son balayage comptait les **libellés de champs** (ceux que la fiche atteint par
`getByLabel`), pas la **copie d'une carte** (atteinte par son texte). Le critère était le sélecteur,
pas la nature de la chaîne.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D126b-1** | Un balayage porte sur ce que la chaîne **est** (un texte servi par le produit), jamais sur le **sélecteur** par lequel une fiche l'atteint. | Deux chaînes ont survécu à un lot dont c'était le sujet, parce qu'elles n'étaient pas atteintes par `getByLabel`. |
| **RG-D126b-2** | Quand un changement déplace le **sujet d'une mesure**, toutes les phrases qui décrivent cette mesure sont recensées — titre, détail, et les textes par lesquels on la retrouve. | A198 c a changé « versement en échec depuis X h » en « deal terminé depuis X h dont le versement est en échec » : quatre chaînes, trois passes. |
| **RG-D126b-3** | Un commentaire du type « traité ici pour telle raison » n'atteste **que** de la ligne qu'il touche. | Le `// A198 (c)` de la ligne 145 a endormi trois relectures, à deux lignes de la phrase oubliée. |
| **RG-D126b-4** | Une phrase rédigée par le serveur et lue par un humain reste en **régime ②** : écrite une fois dans le harnais, jamais relue dans le code qui la produit. | La relire dans `ops-alerts.rules.ts` validerait une phrase fausse. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Abaisser `alerts.payoutFailedHours` à 1 h, provoquer l'alerte | La carte porte le titre **et** la phrase de détail du seuil courant ; `ADM-ALR-2` verte |
| **2** | Changer la phrase de détail dans `ops-alerts.rules.ts` sans toucher au harnais | `ADM-ALR-2` **rouge** — c'est le travail attendu d'une fiche en régime ② |
| **3** | Renommer le titre de la carte | `ADM-ALR-2` **et** `ADM-E2E-7` rougissent — elles prennent la chaîne au même endroit |
| **4** | Jouer `ADM-ALR` avant correction | **Rouge** sur la phrase de détail (mesuré le 28/11, puis vert après : 4/4 en 2,4 min) |

---

# D127 — « Ville, Pays » partout pareil (29/11/2026)

## Le besoin

Un membre passe de la recherche à ses propres trajets. Dans la recherche, chaque trajet dit
« Paris, France → Brazzaville, Congo » ; dans ses trajets, « Paris → Brazzaville ». Le pays
disparaît sans raison, et deux villes homonymes deviennent indistinguables.

Les deux écrans sont justes pris séparément. C'est leur **collection** qui ment — troisième
défaut de composition du mois (D104, D124, celui-ci).

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D127-1** | Le pays d'un trajet s'écrit **plus petit et plus clair** que sa ville. | Au même rang typographique, ville et pays se lisent comme deux noms de même importance ; une différence de couleur n'est pas une hiérarchie (D99 bis). |
| **RG-D127-2** | Le pays se lit dans la langue du **lecteur**, jamais dans celle du créateur du trajet. | `Trip.originCountry` est figé à la publication : un trajet créé en français afficherait « Belgique » à un lecteur anglophone. Le **code ISO** est la source de vérité. |
| **RG-D127-3** | Un séparateur ne s'affiche **jamais** sans la valeur qu'il introduit. | « Paris, » qui finit dans le vide — défaut déjà mesuré sur « Thomas N. · » (D100 3B). |
| **RG-D127-4** | Toute surface où un trajet est **l'objet du regard** affiche son pays, ou nomme sa raison de ne pas le faire. | Sans recensement, la treizième carte repartira sans pays, en silence. |
| **RG-D127-5** | Un champ servi par l'API ne doit pas être **omis du type** du client. | La donnée traversait le réseau et mourait à la déclaration : l'écran ne pouvait pas afficher ce que le serveur envoyait. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Ouvrir `/fr/dashboard/trips` avec un trajet Paris → Brazzaville | « Paris, **France** → Brazzaville, **Congo-Brazzaville** », le pays plus petit et plus clair — **mesuré à l'écran le 29/11** |
| **2** | La même page en `/en` | Le pays en anglais : le texte stocké n'est jamais affiché seul |
| **3** | Un trajet dont le code pays est absent ou inconnu | La ville seule, **sans virgule orpheline** |
| **4** | Retirer le pays d'une surface recensée | Le recensement **rougit en nommant le fichier** — contre-épreuve jouée |
| **5** | Recopier la taille/couleur du pays dans un composant | Le recensement **rougit** : la mesure n'a qu'un domicile — contre-épreuve jouée |
| **6** | Ajouter un nouveau module de règle sans fiche | Le recensement d'A224 rougit (il a attrapé ce lot le jour même) |

## Ce qui reste dû au métier

- La bande « À traiter » de la même page affiche le corridor **sans pays** : son libellé est un
  gabarit i18n (une phrase traduite ne peut pas porter deux rangs typographiques) et la ligne
  s'identifie par le prénom de la contrepartie. **Exception nommée, arbitrage ouvert** si l'on
  juge l'écart visible gênant sur un même écran.
- L'accueil du tableau de bord mélange des données **réelles et inventées** (deux fonctions à
  bouchon encore vivantes). À trancher dans un lot à part.

---

# D128 — Ce qui sort d'un trajet vers son propriétaire (29/11/2026)

## Le besoin

Un Voyageur ouvre ses trajets. La réponse de l'API lui apporte, sans que rien ne l'affiche à
l'écran, **la délibération de modération** que Yamba mène sur son annonce : le motif écrit par
un administrateur, l'identifiant de cet administrateur, et la date d'une proposition de masquage
qui n'est pas encore décidée. Il suffit d'ouvrir l'onglet réseau de son propre navigateur.

Personne n'avait « vu » ces champs, parce qu'ils ne s'affichent nulle part. Le constat ne se lit
pas, il se **compte** : **81 champs au modèle Prisma, 73 clés au contrat** — sept champs servis
sans être déclarés. Et dans l'autre sens, un champ que le site **lit** depuis des mois
(`hiddenByAdminAt`, le bandeau « masqué par Yamba ») n'était déclaré nulle part.

Troisième et dernière dette nommée par D127. Quatrième défaut de composition du mois : la règle
existait, le contrat existait, et c'est le contrôleur qui parlait.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D128-1** | Une réponse d'API ne sert **jamais** l'objet de la base : elle sert ce que le contrat déclare, champ par champ. | Règle non négociable du dépôt depuis le premier jour. Un `{ ...trip }` fait sortir tout ce que le modèle gagnera demain. |
| **RG-D128-2** | La liste blanche n'est pas **recopiée** : elle est **lue** dans le contrat qui génère déjà l'OpenAPI. | Une deuxième copie dérive. « Une source de vérité que l'on n'importe pas est un commentaire » (D110). |
| **RG-D128-3** | Le propriétaire apprend le **fait** qu'une annonce est masquée ; jamais le **motif**, jamais l'**auteur**, jamais une procédure **en cours**. | Le masquage proposé est une délibération à quatre yeux (D57) : un MEDIATOR propose, un SUPER_ADMIN confirme. La révéler, c'est révéler la modération avant sa décision. |
| **RG-D128-4** | Un identifiant interne d'administrateur ne sort **jamais** vers un membre. | L'admin lui-même ne le lit que remplacé par un nom (`adminNames`). |
| **RG-D128-5** | Tout champ du modèle est **au contrat** ou **excepté avec sa raison écrite**. | Un recensement dit quel champ personne ne surveille ; une couverture dit seulement combien de code tourne (A224 lot 5). |
| **RG-D128-6** | Tout champ qu'un client **lit** est déclaré au contrat. | Vérifier le contrat dans un seul sens laisse passer la donnée qui vit sans déclaration (D101/D102). C'est cette règle qui a trouvé `hiddenByAdminAt`. |
| **RG-D128-7** | Une projection ne **matérialise pas** ce que la base n'a pas. | Sur Mongo, un champ absent et un champ nul ne sont pas la même chose — confusion payée six fois dans ce dépôt. |
| **RG-D128-8** | Une liste d'objets ne pose **pas une question par ligne** à la base. | La liste des trajets lançait un comptage de réservations par trajet, sur l'écran le plus consulté du Voyageur. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Lire un trajet réel de la base de recette et le projeter | **78 clés brutes → 73 clés servies** ; six retirées (les cinq de modération + la clé de tri interne) — **mesuré le 29/11 sur trois trajets** |
| **2** | Chercher les cinq champs de modération dans la réponse | **Aucun**, sur les six réponses du propriétaire |
| **3** | Masquer un trajet côté back-office | Le propriétaire voit le bandeau « masqué par Yamba » : le **fait** passe, le motif et l'auteur non |
| **4** | Ajouter un champ au modèle Prisma sans toucher au contrat | Le recensement **rougit en nommant le champ** — il ne fuit pas, et il ne manque pas en silence |
| **5** | Retirer un champ du contrat qu'un front lit | Le balayage des deux fronts **rougit** — contre-épreuve jouée sur `hiddenByAdminAt` : 3 fiches rouges |
| **6** | Ajouter une septième réponse servant un trajet | Le balayage du contrôleur **rougit** : la liste des contrôleurs qui servent un trajet est connue |
| **7** | Ouvrir la liste des trajets d'un Voyageur | **Une** lecture des réservations pour toute la liste, et les mêmes actions autorisées qu'avant |
| **8** | Projeter un document absent, nul ou cabossé | Aucune exception : une réponse ne tombe pas sur une donnée ancienne |

## Ce qui reste dû au métier

- **Un billet refusé ne dit pas pourquoi.** `rejectionReason` (ILLEGIBLE / DATES_MISMATCH /
  NAME_MISMATCH / SUSPICIOUS, C-PR4) est servi au Voyageur et lu par **zéro écran** des deux
  fronts. L'inverse exact de D83 : là un code technique était montré tel quel, ici la raison
  existe et personne ne l'affiche.
- **L'URL du billet part nue côté membre** alors que le back-office la signe (A198 ter). Le jour
  où « Restrict unsigned URLs » sera activé chez ImageKit, le Voyageur ne verra plus son billet.
- Le DTO de la **vue publique** reste écrit à la main dans le contrôleur : il est juste, il n'est
  pas dérivé de son contrat.

---

# D129 — Un refus dit pourquoi, ce qu'il coûte, et comment en sortir (29/11/2026)

## Le besoin

Un administrateur refuse le billet d'un Voyageur avec **un motif** parmi quatre (illisible, dates
qui ne correspondent pas, nom qui ne correspond pas, document non recevable). Ce motif part dans
**un email** — et nulle part ailleurs.

Sur le site, l'écran du trajet affiche « Rejeté » en rouge, **10 px, à côté de la taille du
fichier**, et dans la colonne de droite une ligne qui se contredit : « Billet vérifié : Rejeté ».
Sur le téléphone, **rien du tout** : aucun fichier de l'app ne lit l'état du billet, alors que
l'app sait en envoyer un et promet, à l'écran, qu'il « débloque le badge *Voyage vérifié* ».

Un Voyageur qui n'ouvre pas ses emails perd donc le badge — donc des réservations — sans savoir
ni pourquoi ni quoi faire. Il peut redéposer dix fois la même photo illisible.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D129-1** | Un refus affiché dit **trois choses** : pourquoi, ce qu'il coûte, et comment en sortir. | Une pastille rouge ne se répare pas. Les trois ensemble transforment un constat en geste. |
| **RG-D129-2** | Le motif affiché est celui de la **synthèse** des billets du trajet, calculée par le serveur. Un billet redéposé rend le refus **caduc** : plus aucun motif. | Afficher le dernier document refusé accuserait un trajet déjà en nouvelle vérification. Et la synthèse ne se recopie pas dans les clients. |
| **RG-D129-3** | Le motif se lit dans la langue du **lecteur**. Un code inconnu, ou un refus sans motif, donne une **phrase générique** — jamais l'identifiant technique. | D83 : un identifiant montré tel quel est un défaut. Les refus d'avant C-PR4 n'ont pas de motif, et ce cas est réel. |
| **RG-D129-4** | Les quatre motifs ne sont **pas également explicites**, et c'est une décision : « document non recevable » reste vague et renvoie au support. | On n'apprend pas à un fraudeur ce qui l'a trahi. Écrit pour que personne ne « précise » cette phrase plus tard. |
| **RG-D129-5** | La conséquence est dite **telle qu'elle est** : le trajet reste en ligne et réservable ; il perd le badge, 2 points de pertinence au classement, et le filtre « billet vérifié » de la recherche. | Ni dramatisation (le trajet n'est pas suspendu) ni minimisation (le coût est réel, et c'est lui qui motive). |
| **RG-D129-6** | La sortie est **montrée**, et elle est **native** sur le téléphone. | Redéposer remet la vérification en attente : la sortie existait, l'écran ne la montrait pas. Renvoyer au site est interdit depuis le 11/10. |
| **RG-D129-7** | Les **mots** d'un refus ont un seul domicile par front ; les **codes** sont comptés dans leurs cinq domiciles. | Les registres diffèrent à dessein (un fragment d'email n'est pas une phrase d'écran) ; la liste des codes, jamais. Un cinquième motif sans sa phrase ferait lire un chemin de clé. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Un administrateur refuse un billet pour « nom qui ne correspond pas » | Le Voyageur voit, sur son trajet (site **et** téléphone), le titre du refus, la phrase du motif, la conséquence et la sortie |
| **2** | La même page en anglais | Toutes les phrases traduites ; aucune n'est restée en français (fiche dédiée : le contrôle i18n de la CI ne voit pas cette classe de défaut) |
| **3** | Le Voyageur redépose un billet depuis le téléphone | Le billet part, la liste se recharge, le bloc **disparaît** : la vérification est de nouveau en attente |
| **4** | Un trajet a un billet refusé **et** un billet redéposé | **Aucun** bloc de refus : la synthèse vaut « en attente » |
| **5** | Un billet refusé avant C-PR4 (sans motif) | Le bloc s'affiche avec la phrase générique — jamais un code |
| **6** | Un code de refus inconnu de l'app | Même phrase générique ; aucun identifiant technique à l'écran |
| **7** | Ajouter un cinquième motif au contrat sans sa phrase | Le recensement des cinq domiciles **rougit** |
| **8** | Le dépôt du billet échoue (réseau) | Le refus se **voit** : le geste est demandé, il ne s'avale pas |

## Ce qui reste dû au métier

- **Le refus n'a toujours qu'un seul canal de notification : l'email.** La revue d'un billet
  n'émet aucun événement, donc la boîte in-app (qui sait nommer vingt-cinq événements) ne dit
  rien. Un Voyageur qui n'ouvre pas ses emails ne l'apprend qu'en revenant sur son trajet.
- L'URL du billet part **nue** côté membre alors que le back-office la signe (A198 ter) : dette
  ouverte de D128.

---

# D130 — Cinq mensonges d'écran, trouvés en regardant (29/11/2026)

## Le besoin

Une passe de recette sur la pile réelle. Cinq défauts qu'aucune fiche ne cherchait, parce qu'ils ne
se voient qu'à l'écran — ou ne se prouvent qu'en mesurant le DOM.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D130-1** | Un montant s'affiche dans la langue du lecteur **sur toutes les surfaces**, la carte de recherche comprise. | « 24.85 € » n'est ni français ni anglais. L'écran le plus consulté du produit l'affichait ainsi. |
| **RG-D130-2** | Une **devise** qui circule entre serveur et client est un **code ISO 4217**, jamais un symbole. | Le symbole est une MISE EN FORME, et elle dépend de la langue du lecteur — seul `Intl` sait la faire. |
| **RG-D130-3** | Un panneau annoncé « collant » le reste **jusqu'au bas de la page**. | Sinon il passe derrière la barre fixe et le membre perd ses filtres au milieu de sa lecture. |
| **RG-D130-4** | Un séparateur ne s'affiche **jamais** sans la valeur qu'il introduit. | Troisième occurrence (RG-D127-3, D100 3B). « · Rejeté » se lit comme une ligne cassée. |
| **RG-D130-5** | Un plafond affiché (« 5 Mo ») vient du **plafond appliqué**, et s'écrit dans la langue du lecteur. | Deux nombres divergent toujours ; et « Mo » sur une page anglaise est faux. |
| **RG-D130-6** | Un écran ne propose **jamais** un geste que l'API refusera. | Un billet refusé sur un trajet déjà parti ne se redépose plus : le serveur l'interdit, l'écran doit se taire. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Ouvrir `/fr/search` puis `/en/search` | **« 24,85 € »** et **« €24.85 »** — vu à l'écran le 29/11 |
| **2** | Faire défiler `/search` jusqu'en bas | Le panneau de filtres reste à **190 px du haut** — mesuré à 900 px et 790 px de fenêtre |
| **3** | Une page de recherche **sans résultat** | Le panneau ne décroche pas davantage (plancher de grille) |
| **4** | Un document sans taille connue | « Rejeté » **sans point médian orphelin** |
| **5** | La fiche d'un trajet en anglais | « PDF, JPG, PNG, HEIC · 5 **MB** max » |
| **6** | Un billet refusé sur un trajet **terminé ou parti** | **Aucun** bloc de refus : la réparation n'existe plus |
| **7** | Le même billet refusé sur un trajet à venir | Le bloc s'affiche — contre-épreuve jouée |

## Ce qui reste dû au métier

- **Neuf** ternaires de langue (`isFr ? … : …`) subsistent dans `TripDocumentsManager` : comptés,
  gardés par une fiche qui interdit le dixième, non corrigés.
- Le message d'erreur du téléversement (« Le fichier dépasse 5 Mo. ») reste en français en dur
  dans `useImageKitUpload`.

---

# D131 — Le pays dans les favoris, et un onglet qui disait faux (29/11/2026)

## Le besoin

« Dans favoris, l'affichage des villes ne prend pas en compte le format ville, pays — corriger
partout : Trajets, Souhaits, Voyageurs. »

Juste, et la cause est plus large : le recensement de D127 **énumérait six fichiers**, donc tout
écran que personne n'avait listé lui était invisible.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D131-1** | Le pays s'affiche sur **toutes** les surfaces où l'on choisit ou compare un trajet — favoris, souhaits, Voyageurs suivis compris. | Deux villes homonymes ne se distinguent pas, et « Congo » ne dit pas lequel. |
| **RG-D131-2** | Le gardien de cette règle **balaie une famille d'écrans** ; il n'énumère pas des fichiers. | Une liste écrite à la main ne garde que ce qu'on a pensé à y mettre. Troisième fois ce mois-ci. |
| **RG-D131-3** | Hors de ces familles, le corridor est un **contexte** (suivi d'un envoi, fil de messages) : il n'a pas à porter le pays, et sa raison est écrite. | Le choix est déjà fait ; le pays n'aide plus à décider et alourdit l'écran. |
| **RG-D131-4** | Dans une phrase traduite, le pays entre **au même rang** que la ville. | Un gabarit i18n ne porte pas deux rangs typographiques. Un pays nommé vaut mieux qu'un pays absent. |
| **RG-D131-5** | Une destruction se confirme par l'**alerte du système**, jamais par un dépliement qui déplace la liste. | Un décalage de mise en page sous le doigt est la cause classique du geste raté. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Ouvrir Favoris → Souhaits (téléphone) | « Paris**, France** → Perpignan**, France** », le pays plus petit et plus clair |
| **2** | Ouvrir Favoris → Voyageurs (téléphone) | Le **prochain trajet s'affiche** (il disait « Pas de prochain trajet » quoi qu'il arrive) avec son pays |
| **3** | Ouvrir « Voyageurs suivis » et « Alertes route » (site) | Même format « Ville, Pays », traduit pour le lecteur |
| **4** | Supprimer un souhait (téléphone) | Une **alerte système**, bouton de destruction rouge, annulation par défaut |
| **5** | Ajouter un écran qui compare des trajets sans afficher le pays | Le balayage **rougit en nommant le fichier** — il a sorti 8 fichiers à son premier passage |
| **6** | La carte de résultat du téléphone | **Inchangée** : le pays y est un drapeau (A215), les pays sont dits dans le nom accessible |

## Ce qui reste dû au métier

- **Arbitrage ouvert** : sur la carte de résultat du téléphone, le pays est un **drapeau**
  (validé sur maquette le 28/09). Le nommer en toutes lettres coûte une ligne ou un repli sur
  390 px. À trancher.
- « Mes trajets » et « Mes envois » du téléphone recevront le pays avec leur lot (statuts
  colorés et tri).

---

# D132 — Une parenthèse qui se referme, une pastille qui nomme (29/11/2026)

## Le besoin

Deux retours de recette, de natures opposées : un écran qui s'affiche de travers **à la première
arrivée** et se corrige tout seul ensuite, et un libellé d'onglet que l'on veut **dans** le bloc
de sélection.

Le premier a d'abord été décrit comme un défaut de design. La précision de l'utilisateur — « on
dirait un cache qui surcharge l'affichage » — a désigné la vraie cause : une **parenthèse
d'authentification restée ouverte** sous l'écran d'accueil.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D132-1** | La sortie d'un tunnel d'authentification **vide toute la pile** et **nomme** sa destination. | Un seul niveau refermé laisse l'app dessiner à l'intérieur d'une modale : contenu décalé, arête de carte. |
| **RG-D132-2** | Cette sortie n'a **qu'un domicile**. | Elle était recopiée dans deux écrans ; un troisième parcours en aurait fait une troisième copie. |
| **RG-D132-3** | Un indicateur de sélection peut **contenir le libellé** tant que l'addition laisse au mot sa taille minimale (10 pt iOS, 11 pt Material 3). | La contrainte de novembre portait sur une barre de 52 pt ; elle en fait 60. Une contrainte se re-mesure avant d'être opposée. |
| **RG-D132-4** | Les **cinq** onglets portent leur mot, sélectionné ou non. | Deux glyphes sur cinq sont indevinables (le cube, le squircle). Le mot est utile là où l'on n'est PAS. |
| **RG-D132-5** | La géométrie d'un onglet ne change **pas** à la sélection : seul le fond change. | Sinon les quatre voisines se déplacent à chaque tape. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Se connecter depuis le téléphone | L'app atterrit sur les onglets **sans arête de carte ni décalage** — à vérifier à l'œil, non mesuré à ce jour |
| **2** | Valider son code à l'inscription | Même sortie, par la même fonction |
| **3** | Ajouter un écran d'auth qui se referme lui-même | La fiche **rougit** : la sortie n'a qu'un domicile |
| **4** | Regarder la barre d'onglets | La pastille **enferme l'icône et le mot** — vu à l'écran le 29/11 |
| **5** | Changer d'onglet | Aucune cellule ne grandit, aucune voisine ne bouge |
| **6** | Réduire la hauteur de barre sous l'addition | La fiche **rougit** : le mot perdrait sa taille minimale |

## Ce qui reste dû au métier

- **La sortie d'authentification n'a pas été vue à l'œil** : elle demande une connexion réelle sur
  le simulateur, et l'outil ne sait ni taper ni piloter la fenêtre. La cause est lue dans le code
  et appuyée sur une capture, pas mesurée.
- Le premier rendu de l'écran de **recherche** dépend probablement de la même parenthèse ; il se
  mesure séparément.

---

# D133 — Un statut se voit avant d'être lu (29/11/2026)

## Le besoin

« La page est fade, statut "en route" et "terminé" même couleur, pas moyen de filtrer et de trier,
pas de valorisation Ville, Pays » — sur « Mes envois », puis « même remarque » sur « Mes trajets ».

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D133-1** | Un statut porte une **couleur qui dit sa famille** : rien à faire, en cours, à toi de jouer, c'est fait, ça s'est mal passé. | Sur une liste parcourue au pouce, la couleur est la seule information qu'on lit sans lire. |
| **RG-D133-2** | La couleur **ne remplace jamais le mot**. | WCAG 1.4.1 : une information ne se porte pas par la seule couleur. |
| **RG-D133-3** | Le téléphone et le site donnent **le même ton au même statut**. | Deux produits qui colorient différemment le même état sont pires qu'un produit qui ne colorie pas. |
| **RG-D133-4** | Un statut **inconnu** est neutre. | Une valeur d'une version ultérieure ne doit pas peindre un écran en rouge. |
| **RG-D133-5** | Les deux listes écrivent « Ville, Pays », et un corridor **ne se tronque pas**. | Un corridor coupé ne dit plus où va le colis — ce que le pays venait justement ajouter. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Ouvrir « Mes trajets » | Pastille **colorée** par famille d'état — vu à l'écran le 29/11 |
| **2** | Ouvrir « Mes envois » avec un envoi en route et un terminé | **Deux couleurs différentes**, fiche dédiée |
| **3** | Un trajet Bruxelles → Kinshasa | « Bruxelles, Belgique → Kinshasa, Congo-Kinshasa » sur deux lignes, **non tronqué** |
| **4** | Un trajet sans code pays (données anciennes) | La ville seule, **sans virgule orpheline** |
| **5** | Changer le ton d'un statut sur un seul front | La fiche de parité **rougit en nommant le statut** — elle l'a fait le jour même |
| **6** | Un statut inconnu de l'app | Pastille **neutre**, jamais une alerte |

## Ce qui reste dû au métier

- **Aucun sélecteur de tri** : l'ordre existe (le plus récent d'abord pour les envois, par date
  pour les trajets) et il est documenté. Choix assumé, à rouvrir si l'usage le dément.
- **Aucune pastille de filtre** : décision D125 4A, confirmée.

---

# D134 — Le même ordre des deux côtés, et aucune porte qui ment (29/11/2026)

## Le besoin

Deux écrans du téléphone à rapprocher du site : « Activité », dont l'ordre et un libellé
divergeaient, et le « Profil », que l'utilisateur veut structuré comme le web (Compte, Alertes,
Réglages).

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D134-1** | Les listes du membre se lisent **dans le même ordre** sur les deux fronts. | Passer d'un écran à l'autre ne doit pas obliger à réapprendre où regarder. |
| **RG-D134-2** | Une destination que le téléphone a **en plus** ne se supprime pas pour faire symétrie. | « Demandes reçues » existe parce qu'une demande meurt en 24 h (D113). |
| **RG-D134-3** | Un compteur à **zéro** ne s'affiche pas. | Un signal toujours présent n'est pas un signal — l'écran disait quatre fois qu'il n'y avait rien. |
| **RG-D134-4** | Une rangée ne s'affiche que si **sa destination existe en natif**. | Sept des neuf destinations du web n'ont pas d'écran : les simuler rendrait l'app moins honnête. |
| **RG-D134-5** | Deux rangées différentes mènent à **deux endroits différents**. | Une porte qui s'ouvre toujours sur la même pièce est une porte de trop. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Ouvrir « Activité » en tant que Voyageur | **Mes trajets, Demandes reçues, Mes envois** — dans cet ordre |
| **2** | Le même écran sans aucune attente | **Une** phrase d'état, et aucun « Aucun… » sous les portes |
| **3** | Un compte sans rôle Voyageur | La seule porte « Mes envois », comme avant |
| **4** | Ouvrir « Profil » | Identité, groupe **Alertes** à deux rangées, déconnexion séparée |
| **5** | Taper « Alertes route » puis « Voyageurs suivis » | **Deux segments différents** de l'onglet Favoris |
| **6** | Chercher une rangée Sécurité / Paramètres / Aide | **Aucune** : ces écrans n'existent pas en natif |

## Ce qui reste dû au métier

**Sept destinations du web n'existent pas sur le téléphone** : Profil éditable, Sécurité,
Paramètres, Aide, Finances, réglages de notifications, préférences. Ce sont des **chantiers**,
chacun avec son contrat serveur — pas des rangées à poser.

---

# D135 — Un écran montre, ou il explique (29/11/2026)

## Le besoin

Vérifier la conformité des parcours d'après-réservation sur le téléphone, et **épurer** les deux
versions. La mesure a renversé la demande : le téléphone est déjà épuré (un écran contre 53
composants), c'est le **site** qui se répète.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D135-1** | Un écran **montre** une information, ou il **l'explique** — jamais les deux. | Un encadré qui ré-explique est le symptôme d'un écran qui ne se fait pas confiance : la réponse est de clarifier le haut, pas d'ajouter du bas. |
| **RG-D135-2** | Une règle se dit **une fois**, là où elle se décide. | Cinq énoncés du même délai ne sont pas cinq rappels : ce sont cinq occasions de se contredire le jour où le délai change. |
| **RG-D135-3** | Deux blocs qui se ressemblent et se suivent n'en font **qu'un**. | Sept boutons pour une intention : l'œil confond les deux objets. |
| **RG-D135-4** | Une consigne ne contredit pas l'écran qui la porte. | « Garde ce code confidentiel » au-dessus d'un bloc qui demande de l'envoyer. |
| **RG-D135-5** | Une sortie de secours (« Signaler ») a **une** place, pour toute la durée du parcours. | Lien en bas ici, carte en colonne là : on ne sait pas où la chercher. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Ouvrir un envoi pris en charge | **Aucun encadré d'explication** en bas de page — vu à l'écran le 29/11 |
| **2** | Lire la carte du code | « Donne-le à {destinataire}, **jamais** à {voyageur} : c'est elle qui le lui remettra à l'arrivée » |
| **3** | Compter les blocs de partage | **Un seul**, code puis lien de suivi après un filet |
| **4** | Ouvrir un envoi livré | Le délai dit **une fois** (bloc paiement) + le compte à rebours ; « Bloqué » sans date |
| **5** | Chercher « Signaler » à deux états différents | **Même place** : colonne de droite |
| **6** | Ajouter une 2ᵉ chaîne qui redit le délai | La fiche **rougit en nommant la chaîne** |

## Ce qui reste dû au métier

Les deux trous de conformité du téléphone : **la notation côté Voyageur** (un Voyageur qui vit
dans l'app ne peut pas noter son Expéditeur — la note reste invisible 14 jours) et **le partage du
lien de suivi** au destinataire.

---

# D136 — Un Voyageur qui vit dans l'app doit pouvoir noter (29/11/2026)

## Le besoin

La revue des parcours d'après-réservation (D135) a mesuré **deux** trous de conformité sur le
téléphone. Voici le premier : **un Voyageur ne pouvait pas noter son Expéditeur depuis l'app.**

Le serveur l'autorisait — `GET /deals/:id/rating` répond `canRate: true` à un Voyageur dont la
course est terminée. L'app refusait, et sans rien dire : aucune entrée sur l'écran du deal, même
pas désactivée, et l'écran de notation jetait une erreur si on l'atteignait.

## Pourquoi ce n'était pas une gêne d'écran

La notation Yamba est **mutuelle et double-aveugle** (RG-NOT-*, D53) : rien n'est publié tant que
les deux n'ont pas noté, ou tant que les **quatorze jours** ne sont pas écoulés.

Conséquence mesurée : un Voyageur qui ne note jamais **retarde la révélation de la note qu'il a
reçue**, à chaque course. Le trou ne privait pas seulement l'Expéditeur d'un avis — **il gelait la
réputation de celui qui ne notait pas**.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D136-1** | Les **deux** rôles notent, depuis le front où ils vivent. | Une réputation à sens unique n'est pas une réputation : la révélation dépend des deux. |
| **RG-D136-2** | L'entrée « Noter » n'apparaît **que si le serveur l'autorise** (`canRate`). | Jamais désactivée, jamais déduite d'un statut : le front reflète `allowedActions`, il ne décide pas (A209). |
| **RG-D136-3** | Les critères notés sont ceux du **rôle évalué**, lu dans la réponse du serveur. | Un Expéditeur est jugé sur la clarté de sa déclaration, pas sur sa communication de voyage ; le rôle vient de `ratedRole`, pas d'une constante d'écran. |
| **RG-D136-4** | Tout le reste de l'expérience est **identique** d'un rôle à l'autre. | Fenêtre, limite de 280 caractères, double aveugle, avertissement de publicité : une seule règle, un seul écran. |
| **RG-D136-5** | L'écran poussé se referme **là d'où il vient**. | Le même écran s'ouvre depuis un envoi et depuis un deal : la sortie appartient à l'appelant (D104/D105). |
| **RG-D136-6** | Un garde-fou dont la raison a disparu est **supprimé**, pas contourné. | Le refus était juste quand il a été écrit (l'app n'avait pas de mode Voyageur) ; il a survécu à D111→D116. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Voyageur, deal terminé, aucune note donnée | La rangée **« Noter l'Expéditeur »** sur l'écran du deal |
| **2** | La taper | L'écran de notation, **trois critères d'Expéditeur** (clarté de la déclaration, réactivité, ponctualité) |
| **3** | Envoyer la note | « Note envoyée », la note **reste cachée** tant que l'autre n'a pas noté |
| **4** | Revenir en arrière | **L'écran du deal** — pas la liste des envois |
| **5** | Expéditeur, même parcours | Inchangé : son écran, ses trois critères de Voyageur, retour vers son envoi |
| **6** | Deal dont la fenêtre est fermée | **Aucune rangée** « Noter » |

## Ce qui reste dû au métier

La **réputation visible** (D29 ①) : le serveur calcule le niveau et ses facteurs, **aucun écran
natif ne les montre**. Noter sans jamais voir le résultat est un demi-parcours. Et le partage du
lien de suivi public depuis le téléphone — second trou de la revue, lot H.

---

# D137 — Partager le suivi depuis le téléphone (29/11/2026)

## Le besoin

Second des deux trous de conformité mesurés par la revue (D135), et le dernier : **un Expéditeur
qui vit dans l'app ne pouvait pas donner à son destinataire le lien de suivi.**

Ce lien (D69) est fait pour quelqu'un qui n'a **pas de compte** : il montre où en est le colis, et
rien d'autre — jamais l'adresse, le numéro, le code de livraison, les photos ni les montants. Sans
lui, l'Expéditeur répond lui-même aux questions, par message, avec ce qu'il croit savoir.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D137-1** | Le lien partagé est **absolu**, et c'est le **serveur** qui l'écrit. | Un client ne peut pas deviner l'hôte d'une page qu'il ne sert pas ; le site s'en sortait par coïncidence, et partageait `localhost` en développement. |
| **RG-D137-2** | Sans adresse de site configurée **en production**, le partage **échoue franchement**. | Un échec se corrige ; un lien mort se constate chez le destinataire, trop tard. |
| **RG-D137-3** | Le droit de partager est **servi** (`canShareTracking`), jamais déduit d'un statut. | La règle garde déjà l'endpoint : trois déductions de front donneraient trois réponses à une question qui n'en a qu'une. |
| **RG-D137-4** | Le partage est le geste de l'**Expéditeur** seul. | Le Voyageur n'a pas à diffuser le suivi d'un colis qui n'est pas le sien (403 `SHIPPER_ONLY`). |
| **RG-D137-5** | Sur le téléphone, **un seul geste** : la feuille de partage du système. | Le membre y retrouve les conversations qu'il utilise vraiment ; viser une application tierce exclurait qui ne l'a pas. |
| **RG-D137-6** | Le code de livraison se donne **au destinataire, jamais au Voyageur**. | C'est le destinataire qui le remet à l'arrivée : c'est ce geste qui valide la livraison. |
| **RG-D137-7** | Une phrase ne **présume pas le genre** de la personne qu'elle nomme. | Elle la nomme : le prénom est servi, il suffit. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Expéditeur, envoi accepté ou en transit | Dans la carte du code, après un filet : **« Partage le suivi à {destinataire} »** |
| **2** | Taper « Envoyer le lien de suivi » | La **feuille de partage** du téléphone, message prérempli, lien complet |
| **3** | Ouvrir ce lien **sans être connecté** | La page publique : jalons, corridor, prénoms — **ni adresse, ni numéro, ni code** |
| **4** | Envoi annulé ou en attente d'acceptation | **Aucun bloc** de partage |
| **5** | Lire la phrase sous le code | « Donne-le à **{destinataire}**, jamais à **{voyageur}** » — avec les vrais prénoms |
| **6** | Même envoi, côté Voyageur | Aucun partage de suivi : ce n'est pas son geste |

## Ce qui reste dû au métier

**Révoquer un lien partagé** : le champ existe côté serveur (`revokedAt`, et la page répond alors
404 comme pour un lien inconnu), mais **aucun geste ne l'écrit sur aucun front**. Un Expéditeur qui
s'est trompé de destinataire ne peut pas refermer la porte.

Et la **réputation visible** (D29 ①), toujours absente de l'app.

---

# D138 — Reprendre un lien de suivi partagé (29/11/2026)

## Le besoin

Un Expéditeur partage le lien de suivi (D69) par message. Puis il se trompe de destinataire, ou le
message part dans un groupe, ou la relation change. **Il ne pouvait rien faire** : le produit avait
prévu la révocation côté serveur et ne l'avait proposée nulle part.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D138-1** | L'Expéditeur peut **couper** le lien de suivi à tout moment. | Il a ouvert la porte, il doit pouvoir la refermer. |
| **RG-D138-2** | Couper reste possible **même quand l'envoi est terminé ou annulé**. | Le lien survit à la livraison : le pouvoir de le couper doit lui survivre aussi. |
| **RG-D138-3** | Après une coupure, repartager donne un **lien neuf**. | L'ancien est mort : le reproposer serait promettre un suivi que le destinataire ne verra pas. |
| **RG-D138-4** | Couper deux fois, ou couper sans lien, **n'est pas une erreur**. | Le membre demande que plus personne ne voie ; c'est vrai dans les trois cas. |
| **RG-D138-5** | Seul l'**Expéditeur** coupe. | Le Voyageur ne diffuse pas le suivi d'un colis qui n'est pas le sien ; il ne le reprend pas non plus. |
| **RG-D138-6** | L'écran ne propose de couper **que s'il y a un lien actif**. | Une porte qui ne mène nulle part est une porte de trop. |
| **RG-D138-7** | L'écran dit qu'un lien est **actif**, jamais qu'il a été **envoyé**. | Le serveur sait qu'un lien a été créé ; il ne sait pas si le message est parti. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Partager le suivi, revenir sur l'envoi | « **Un lien est actif depuis le {date}.** » et « Couper le lien » |
| **2** | Couper, confirmer | Le destinataire qui ouvre l'ancien lien voit la **page introuvable** |
| **3** | Repartager après avoir coupé | Un **nouveau** lien, qui fonctionne |
| **4** | Couper une seconde fois | Aucune erreur |
| **5** | Envoi sans lien partagé | **Aucune** proposition de couper |
| **6** | Même envoi, côté Voyageur | Ni partage ni coupure |
| **7** | Envoi terminé avec un lien actif | Couper reste possible |

## Ce qui reste dû au métier

Rien sur ce parcours. Reste la **réputation visible** (D29 ①), absente de l'app, et une gêne
relevée en chemin : sur l'écran d'un envoi, **une session expirée se présente comme une panne de
réseau** — le membre cherche son réseau au lieu de se reconnecter.

---

# D139 — Le pays sur la fiche d'un trajet (29/11/2026)

## Le besoin

Un Expéditeur compare des trajets. « Paris → Montréal » ne dit pas où il envoie tant que le pays
n'est pas là — et deux villes homonymes existent plus souvent qu'on ne croit (Brazzaville / Kinshasa,
Londres / London, Cambridge).

La fiche d'un trajet **portait** une ligne de pays qui ne s'affichait jamais sur treize des
quarante-cinq trajets vivants.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D139-1** | Sur la fiche d'un trajet, le lieu s'écrit « **Ville, Pays** ». | Le pays fait partie de l'adresse quand on compare deux trajets. |
| **RG-D139-2** | Le pays est écrit **plus petit et plus clair** que la ville. | Un pays à la taille de la ville ne diffère que par la couleur, et une couleur n'est pas une hiérarchie. |
| **RG-D139-3** | Le pays s'affiche dans la **langue du lecteur**. | Un nom figé à la publication s'afficherait en français à un lecteur anglophone. |
| **RG-D139-4** | La virgule ne s'affiche **jamais sans le pays**. | « Paris, » n'est pas une adresse. |
| **RG-D139-5** | La carte de résultat garde son **drapeau**. | Décision du 28/09, confirmée : zéro ligne consommée, et Congo/RDC levés d'un coup d'œil. |
| **RG-D139-6** | Les écrans de **suivi** n'affichent pas le pays. | Le choix est fait : le corridor y est un rappel de contexte, pas une comparaison. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Ouvrir une fiche de trajet | « **Paris**, France » et « **Montréal**, Canada » dans la frise |
| **2** | Regarder la taille | Le pays visiblement **plus petit** et plus clair que la ville |
| **3** | Basculer l'app en anglais | « Paris, **France** » → « Paris, **France** », « Montréal, **Canada** » |
| **4** | Un trajet sans pays connu | La ville **seule**, sans virgule |
| **5** | Revenir à la recherche | Le **drapeau**, comme avant |

## Ce qui reste dû au métier

**La donnée elle-même.** Mesuré le 29/11 sur les 45 trajets vivants : 12 portent le nom et le code
du pays, **17 le nom seul**, **13 le code seul**, 3 aucun des deux. Tant que ce n'est pas réparé,
**dix-sept trajets n'affichent aucun drapeau** sur la page de recherche. C'est un lot à part :
remplir le code partout, et l'exiger des écrivains.

---

# D140 — Un pays, une seule source (29/11/2026)

## Le besoin

Dix-sept trajets sur quarante-cinq n'affichaient **aucun drapeau** sur la page de recherche, et
treize **aucun pays** sur leur fiche. Personne ne l'avait signalé : chaque écran paraissait
normal, parce qu'aucun n'était muet sur les mêmes trajets.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D140-1** | Le pays d'un trajet est identifié par son **code ISO**. Le nom s'écrit à la lecture. | Un nom stocké est figé dans la langue de celui qui a publié. |
| **RG-D140-2** | Le **serveur** complète le code à partir du nom. | Le membre n'a pas à savoir qu'il existe deux colonnes. |
| **RG-D140-3** | Un code déjà connu n'est **jamais** remplacé par une déduction. | Le code est la source ; le nom n'est qu'un indice. |
| **RG-D140-4** | Un nom de pays non reconnu **ne produit rien**. | Un code approximatif placerait un colis dans le mauvais pays. |
| **RG-D140-5** | On ne **publie** pas un trajet dont on ne sait pas dire le pays. | Un trajet qui ne dit pas où il va n'est pas comparable, et son prix non plus. |
| **RG-D140-6** | Les noms d'usage des pays du produit sont **nommés explicitement**. | « République du Congo » et « Côte d'Ivoire » ne sont pas des fautes : ce sont les noms que les membres écrivent. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Publier un trajet « Brazzaville, République du Congo » sans passer par la saisie assistée | Publication **acceptée**, drapeau 🇨🇬 sur la recherche |
| **2** | Publier un trajet dont la ville n'est accompagnée d'aucun pays | **Refus** explicite : le pays est requis |
| **3** | Ouvrir une fiche de trajet | « Ville, **Pays** », le pays dans la langue du lecteur |
| **4** | Basculer en anglais | « New York, **United States** » |
| **5** | Un trajet publié avant la réparation | Même affichage : la donnée a été complétée |

## Ce qui reste dû au métier

Les **instantanés de réservation** (`Booking`) portent le même double stockage. Ils n'alimentent
aujourd'hui que les écrans de **suivi**, où le pays ne s'affiche pas (décision confirmée). Ils
seront repris le jour où un écran en dépendra.

Et **trois trajets** restent sans pays : ils n'en ont jamais porté, sous aucune forme. On ne devine
pas un pays à partir d'une ville — « Paris » existe aussi au Texas.

---

# D141 — Voir la réputation, et suivre un Voyageur (29/11/2026)

## Le besoin

Le produit demande à ses membres de se noter — D136 vient d'ouvrir ce geste aux Voyageurs — et ne
leur montrait **jamais le résultat**. Aucun écran de l'app ne menait au profil d'un membre, et le
seul niveau affiché (« Nouveau Voyageur ») était **deviné** à partir de l'absence d'avis.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D141-1** | Le niveau de réputation est **servi par le serveur**, jamais déduit de l'absence d'avis. | Un Voyageur confirmé dont les notes ne sont pas encore révélées serait affiché « Nouveau ». |
| **RG-D141-2** | Un niveau ne s'affiche **jamais seul** : ses critères l'accompagnent. | D29 ① : des faits explicables, jamais une note globale opaque. |
| **RG-D141-3** | Les faits montrés sont ceux que le membre **contrôle** : note, courses terminées, annulations tardives. | On ne juge pas quelqu'un sur ce qu'il ne peut pas changer. |
| **RG-D141-4** | Les libellés et critères sont **identiques sur les deux fronts**. | Un même niveau ne se raconte pas de deux façons. |
| **RG-D141-5** | Le profil d'un membre est **atteignable** depuis un trajet. | Un bloc qui donne envie d'en savoir plus sans offrir de geste est une impasse. |
| **RG-D141-6** | Suivre un Voyageur se fait **depuis son profil**, et l'état vient du serveur. | Le membre décide là où il regarde la personne. |
| **RG-D141-7** | Un visiteur non connecté ne se voit pas proposer de suivre. | On ne propose pas un geste qui finirait en refus. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Ouvrir un trajet, taper la ligne du Voyageur | Son **profil public** |
| **2** | Lire le bloc « Comme Voyageur » | Le niveau, **son critère**, et les trois faits |
| **3** | Un Voyageur avec 12 courses et aucun avis révélé | **Confirmé**, pas « Nouveau » |
| **4** | Taper « Suivre » | Il apparaît dans **Favoris › Voyageurs suivis** |
| **5** | Taper à nouveau | Il en disparaît |
| **6** | Visiteur non connecté | Le profil se lit, **aucun bouton Suivre** |

## Ce qui reste dû au métier

La **liste complète des avis** d'un membre (l'app en montre les plus récents) et la **liste de ses
trajets**. Deux écrans qui n'existent pas encore côté natif.

---

# D142 — Comprendre qu'on a été déconnecté (29/11/2026)

## Le besoin

Une session expire. Sur l'écran d'un envoi, le membre lisait « **Vérifie ta connexion et
réessaie** » — alors que sa connexion allait très bien. Il cherchait une panne qui n'existait pas.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D142-1** | Une session finie se dit comme telle, **jamais comme une panne**. | Le membre doit savoir quoi faire : se reconnecter, pas changer de réseau. |
| **RG-D142-2** | On ne propose pas de **réessayer** ce qui ne peut pas marcher. | Un bouton qui échoue à chaque fois use la confiance. |
| **RG-D142-3** | Quand la session meurt, **toute l'app l'apprend**. | Sinon elle propose des gestes qui échoueront tous. |
| **RG-D142-4** | Tout écran réservé aux membres montre **la porte**, jamais un écran vide ni une erreur. | C'est déjà la règle des onglets ; elle vaut partout. |
| **RG-D142-5** | Un écran **public** reste public. | Un visiteur doit pouvoir voir un trajet et un profil avant d'avoir un compte. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Laisser la session expirer, ouvrir un envoi | **La porte d'identité**, avec « Se connecter » |
| **2** | Le même écran | **Aucun** message de réseau, aucune référence technique |
| **3** | Revenir en arrière | Le retour fonctionne |
| **4** | Regarder le reste de l'app | Elle ne se prétend plus connectée |
| **5** | Ouvrir un trajet sans être connecté | Il **s'affiche** : c'est une page publique |

## Ce qui reste dû au métier

Après reconnexion, **le geste interrompu n'est pas rejoué** : le membre revient à l'écran, pas à
son action. Le site sait le faire (D65) ; l'app pas encore.


# D143 — Une app qui se comporte comme les autres apps du téléphone (01/12/2026)

## Le besoin

Les contrôles de l'app étaient **tous redessinés**. Un champ de saisie maison n'a ni la barre de
suggestions, ni le menu d'édition, ni les gestes de sélection, ni la dictée que le membre a appris
de son téléphone — et il les perd **en silence**. Sur tablette, l'app servait un téléphone agrandi,
verrouillé en portrait.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D143-1** | Un contrôle que le système fournit est **utilisé**, pas redessiné. | Un contrôle redessiné **ment sur ce qu'il sait faire** : le membre attend des gestes qui n'existent pas. |
| **RG-D143-2** | Un contrôle redessiné porte **sa raison** dans l'inventaire. | Sans raison écrite, une imitation se reconduit par habitude longtemps après que son motif a disparu. |
| **RG-D143-3** | Une icône est nommée par **ce qu'elle veut dire**, jamais par le nom d'un glyphe d'Apple ou de Google. | Une icône sans équivalent de l'autre côté devient un **mot à la place d'un dessin**, sans que rien ne le signale. |
| **RG-D143-4** | La marque est **partagée**, la forme est **locale**. Couleurs, ton, hiérarchie : partout les mêmes. Geste, animation, espacement : propres à chaque système. | Le membre reconnaît Yamba, et reconnaît **son** téléphone. |
| **RG-D143-5** | L'action principale vit **là où sa plateforme la met** : un onglet sur iOS, un bouton flottant sur Android. | Ce n'est pas une divergence, ce sont deux grammaires pour le même besoin. |
| **RG-D143-6** | Une tablette est une **taille**, pas un appareil. | Un iPad en écran partagé est aussi étroit qu'un téléphone, et un pliable change de taille en cours d'usage. |
| **RG-D143-7** | Le texte **ne s'étire pas** sur toute la largeur d'une tablette, et élargir les marges ne doit **jamais** le rétrécir. | Une ligne trop longue ne se lit pas ; une ligne qui rétrécit en agrandissant l'écran est un défaut visible. |
| **RG-D143-8** | Une cible tactile fait **au moins 48 points**. | Le seuil de Material (48 dp) contient celui d'Apple (44 pt) : un seul chiffre sert les deux. |
| **RG-D143-9** | Un compte se **supprime depuis l'app**. | Règle 5.1.1(v) de l'App Store, et une app qui crée des comptes sans permettre de les quitter est refusée. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Toucher un champ de saisie | Le clavier, les **suggestions** et le menu d'édition du système |
| **2** | Ouvrir les filtres | Une **feuille système**, avec sa poignée, ses détentes, et le glisser pour fermer |
| **3** | Faire défiler une liste de résultats | La barre du bas **se replie**, et revient en remontant (iOS 26) |
| **4** | Comparer les cinq icônes de la barre sur iOS et Android | Le **même sens**, le dessin de chaque système |
| **5** | Chercher « Publier » | Un **onglet** sur iOS, un **bouton flottant** sur Android |
| **6** | Ouvrir l'app sur iPad, en portrait puis en paysage | Elle **remplit** l'écran, dans les deux sens |
| **7** | Mettre l'iPad en écran partagé | L'app se comporte comme sur un téléphone |
| **8** | Lire un paragraphe sur iPad | Le texte est **borné**, il ne traverse pas l'écran |
| **9** | Profil → Supprimer mon compte | Le parcours existe, **dans l'app** |

## Ce qui reste dû au métier

L'**haptique** (les petites vibrations aux bons moments) demande une bibliothèque qui n'est pas
installée : lot à part. Le **calendrier de plage souple** reste dessiné, parce qu'aucun des deux
systèmes ne sert cette sélection — sa raison est écrite dans l'inventaire, comme la règle l'exige.
Et **rien n'a pu être vu sur un iPad réel** depuis le poste de développement.

# D144 — Se connecter avec le compte qu'on a déjà (01/12/2026)

## Le besoin

Les boutons « Continuer avec Facebook » et « Continuer avec Apple » existaient à l'écran et **ne
faisaient rien**. Un bouton qui ne mène nulle part est un motif de refus de l'App Store (règle 2.1).
Et la règle 4.8 va plus loin : dès qu'une connexion sociale tierce existe, **« Se connecter avec
Apple » devient obligatoire** — donc son absence empêchait purement et simplement la publication.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D144-1** | Un bouton affiché **fait** ce qu'il annonce, ou il ne s'affiche pas. | Règle 2.1 de l'App Store, et la confiance du membre. |
| **RG-D144-2** | Sur iOS, « Se connecter avec Apple » est présent et **en premier**. | Règle 4.8, et les consignes d'Apple sur l'ordre. |
| **RG-D144-3** | Un e-mail **vérifié par le fournisseur** vaut le code par e-mail de Yamba. | Redemander une vérification déjà faite ailleurs est une friction sans gain. |
| **RG-D144-4** | Un compte **neuf** créé par identité tierce demande le **consentement** aux conditions, comme tout autre. | Un compte sans consentement journalisé n'est pas conforme. |
| **RG-D144-5** | Un refus dit **lequel** des trois motifs s'applique, et jamais un motif technique. | Un mauvais diagnostic envoie le membre au mauvais endroit. |
| **RG-D144-6** | Facebook **reste** dans le produit hors iOS. | Sur les corridors de Yamba — Brazzaville, Kinshasa, Abidjan, Dakar, Lagos — Facebook est souvent l'identité numérique **principale**, devant Google. |
| **RG-D144-7** | Un fournisseur **non configuré** se déclare indisponible, et n'empêche jamais la page de s'afficher. | Un écran de connexion qui meurt est pire qu'un bouton grisé. |
| **RG-D144-8** | Un compte Apple garde le **nom** que la feuille système a donné **une seule fois**. | Apple ne le redonne jamais ; sans cela, tout compte Apple s'appellerait « Yamba » à vie. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Ouvrir l'écran de connexion sur iOS | **Apple en premier**, puis Google. Pas de Facebook |
| **2** | Ouvrir l'écran de connexion sur Android | Google, puis Facebook |
| **3** | Toucher chaque bouton présent | Il **mène** à la feuille du fournisseur |
| **4** | Se connecter avec une identité dont l'e-mail existe déjà chez Yamba | Les deux sont **rattachées**, pas de compte en double |
| **5** | Première connexion Apple | Le **nom** apparaît dans le profil |
| **6** | Ouvrir l'écran de connexion **sans aucune clé configurée** | La page **s'affiche**, les boutons se disent indisponibles |
| **7** | Refuser la feuille du fournisseur | Retour à l'écran, aucun message d'erreur alarmant |
| **8** | Supprimer son compte, puis regarder ses Deals passés | Ils **existent encore**, sans plus renvoyer à personne |

## Ce qui reste dû au métier

**Les clés manquent** : trois pour Google (une par plateforme), trois pour Facebook, une pour Apple,
plus l'inscription au programme développeur d'Apple (99 $/an) et l'activation de la capacité « Sign
in with Apple ». **Tant qu'elles sont vides, les boutons se déclarent indisponibles** — l'app ne
plante pas, mais elle ne peut pas être publiée.

# D145 — Voir des trajets en ouvrant l'app (01/12/2026)

## Le besoin

Signalé avec deux captures : à l'ouverture, l'accueil ne montrait **aucun trajet** — une phrase et
quatre suggestions de corridors. Et comme la première suggestion lance une recherche au premier
contact, le membre se retrouvait enfermé dans « Paris → Brazzaville » pour toute la session. Sa
lecture était juste : « par défaut il me met Paris – Brazzaville ».

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D145-1** | L'accueil montre **des trajets**, dès la première seconde, par **toutes** les portes d'entrée. | Yamba vit de son offre ; la cacher derrière un geste demande au membre de deviner qu'il y a quelque chose à voir. |
| **RG-D145-2** | Aucun corridor n'est **imposé** par défaut. | Un filtre que le membre n'a pas choisi lui cache le reste de l'offre sans le lui dire. |
| **RG-D145-3** | Revenir à l'accueil **rend ses résultats** au membre, et ne les écrase jamais par une recherche large. | Perdre ses résultats en revenant en arrière est la frustration que D106 avait déjà corrigée. |
| **RG-D145-4** | Les suggestions de corridors **restent**, mais cessent d'être seules à l'écran. | Elles ont leur valeur quand l'offre est maigre ; elles ne doivent pas être la seule chose à toucher. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Ouvrir l'app **connecté** | Des **trajets** s'affichent |
| **2** | Ouvrir l'app **sans compte** | Des **trajets** s'affichent |
| **3** | Revenir à l'accueil après s'être connecté | Des **trajets**, pas un écran vide |
| **4** | Lire la pilule de recherche à l'arrivée | « **Partout · Toutes les dates** », aucune ville imposée |
| **5** | Faire une recherche, ouvrir un trajet, revenir | **Ses** résultats, pas une recherche large |

## Ce qui reste dû au métier

La rangée de suggestion **reste tapable au premier contact** : sa dominance visuelle sur l'écran est
une question de design, traitée à part.


# D146 — Voir l'app sur son propre téléphone (01/12/2026)

## Le besoin

Yamba doit se publier sur la **dernière version d'iOS**, avec les composants de cette version. Or
rien de tout cela n'était vérifiable : l'app ne pouvait pas s'ouvrir sur un iPhone à jour. L'Expo
Go du magasin d'applications est en SDK 58 ; le projet était en SDK 57, et le magasin ne sert
jamais une version antérieure.

Sans compte développeur payant, la montée au SDK 58 était donc la **seule** porte vers un vrai
appareil.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D146-1** | L'app se construit avec la chaîne d'outils de **son** SDK, jamais d'un autre. | Une app bâtie avec un outillage plus ancien garde le **dessin ancien**, même sur un téléphone à jour, et **rien ne le signale**. |
| **RG-D146-2** | Une version annoncée dans un fichier doit être la version **installée**. | Une installation qui dit « réussi » sans changer ce qui tourne n'a rien fait. |
| **RG-D146-3** | Une bibliothèque n'existe **qu'une fois** dans l'app. | Deux copies de la même brique produisent des écrans qui ne répondent plus, sans message d'erreur. |
| **RG-D146-4** | Un paquet utilisé en direct est **déclaré** en direct. | Sinon il disparaît le jour où le paquet qui l'amenait change, et le site cesse de compiler. |
| **RG-D146-5** | Un contrôle automatique qui échoue au hasard est **réparé**, pas toléré. | Un contrôle qui clignote finit par être ignoré, et il ne protège plus rien. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Installer l'Expo Go du magasin sur un iPhone à jour, scanner le code | L'app **s'ouvre** |
| **2** | Regarder la barre du bas | Elle **flotte** et se replie au défilement (iOS 26) |
| **3** | Toucher le « + » central | Il est **natif et simple**, sans pastille dessinée |
| **4** | Ouvrir les filtres | Une **vraie feuille système**, avec sa poignée et ses détentes |
| **5** | Basculer le téléphone en thème sombre | L'app suit, **et ses contrôles natifs avec elle** |

## Ce qui reste dû au métier

La forme d'iOS 26 **ne peut pas être vue depuis le poste de développement** (matériel et outillage
trop anciens). Et Expo Go reste un **bac à sable** : s'il montre le dessin le plus récent, c'est
parce qu'Expo a construit **son** application avec un outillage récent — ce n'est pas la preuve que
Yamba l'aura. Cette preuve demande une construction complète, donc le programme développeur
d'Apple (99 $/an).

# D147 — Choisir son thème et sa langue (01/12/2026)

## Le besoin

L'app et le site suivaient — croyait-on — le thème et la langue de l'appareil. Le membre devait
pouvoir en décider lui-même, et retrouver son choix sur ses autres appareils.

**L'audit a montré que la prémisse était fausse des deux côtés** : le site **forçait le clair** à
qui n'avait rien choisi, y compris sur un appareil en thème sombre ; et l'app mobile n'offrait
**aucune commande**, ni pour le thème ni pour la langue — un visiteur sans compte ne pouvait rien
choisir du tout.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D147-1** | Par défaut, l'app et le site suivent **le réglage de l'appareil**, et le suivent **en direct**. | Forcer une apparence à quelqu'un qui n'a rien demandé, c'est décider à sa place sans le lui dire. |
| **RG-D147-2** | Le **thème** choisi sur un appareil **gagne sur celui du compte**. | Un thème est une propriété de l'écran qu'on regarde : téléphone la nuit, ordinateur en plein jour. |
| **RG-D147-3** | La **langue** du compte **gagne sur celle de l'appareil**. | Une langue est une propriété de la personne qui lit — et c'est elle qui décide la langue des **e-mails et des notifications**. |
| **RG-D147-4** | « Suivre l'appareil » est un **choix**, pas une absence de choix. | Sinon on le reprend au membre à chaque fois que son compte se synchronise. |
| **RG-D147-5** | Le compte **amorce** un appareil neuf : première ouverture, le bon thème dès le premier affichage. | Un membre qui a réglé « sombre » ne doit pas recevoir du clair parce qu'il a changé de téléphone. |
| **RG-D147-6** | Le thème se règle **sans compte**. | Une apparence ne demande l'identité de personne. |
| **RG-D147-7** | Changer la langue **enregistre** le choix dans le compte. | Sinon les e-mails continuent d'arriver dans l'autre langue. |
| **RG-D147-8** | Se déconnecter **ne change pas** l'apparence de l'appareil qu'on tient. | Un thème ne dit rien de qui l'a choisi — contrairement à une recherche, qui s'oublie avec la session. |
| **RG-D147-9** | Le réglage s'applique **aussi aux éléments du système** : barres, feuilles, calendriers, clavier. | Une app à moitié sombre est pire qu'une app claire. |
| **RG-D147-10** | Aucun **éclair** de mauvaise couleur au chargement d'une page. | Un clignotement blanc sur un écran sombre, la nuit, est une gêne réelle. |
| **RG-D147-11** | Une langue se nomme **dans sa propre langue**. | « English » traduit en « Anglais » devient invisible pour celui qui le cherche justement pour en sortir. |
| **RG-D147-12** | Les deux thèmes ont des contrastes **mesurés**, pas estimés. | Une icône à 2,87:1 sur fond sombre est illisible, et personne ne s'en plaint : on cesse simplement de s'en servir. |

## Tests d'acceptation

### Sur le téléphone (iOS et Android)

| # | Geste | Attendu |
|---|---|---|
| **1** | Profil → Réglages → Thème → **Sombre** | L'app passe en sombre, **barre d'onglets, feuilles, clavier et barre de statut comprises** |
| **2** | Thème → **Automatique** | Retour au réglage du téléphone |
| **3** | Basculer le téléphone en sombre, **app ouverte**, thème sur Automatique | L'app suit **en direct** |
| **4** | Le même geste, thème sur **Clair** | L'app **ne bouge pas** — le choix du membre gagne |
| **5** | Fermer et relancer l'app | Le choix est retrouvé |
| **6** | **Déconnecté**, changer le thème | Cela fonctionne |
| **7** | Changer le thème connecté, puis se déconnecter | Le thème **reste** |
| **8** | Langue → **English** | L'app passe en anglais, **sans redémarrage** |
| **9** | Changer la langue, puis regarder le site | Le site est dans la **même** langue |

### Sur le site

| # | Geste | Attendu |
|---|---|---|
| **10** | Navigateur en **sombre système**, visiteur sans compte, première visite | Le site arrive **en sombre** |
| **11** | Paramètres → Thème → Clair, puis recharger la page | Bascule immédiate, **aucun éclair** dans un sens ni dans l'autre |
| **12** | Régler « sombre » connecté, puis ouvrir une **navigation privée** sur le même compte | Arrive **en sombre dès le premier affichage** |
| **13** | Changer le thème dans un onglet, regarder le second | Les deux se **synchronisent** |
| **14** | Régler « sombre » sur le site, puis ouvrir l'app mobile | Le téléphone **amorce** en sombre s'il n'a jamais été réglé ; s'il l'a été, **son choix gagne** |
| **15** | Se déconnecter | Le thème affiché **reste** |

## Ce qui reste dû au métier

**83 couleurs écrites en dur** échappent encore au thème (site 37, back-office 6, mobile 46) :
elles resteront fausses en sombre jusqu'au lot qui les traite, chacune devant être **mesurée** en
contraste avant d'être remplacée.

**La feuille de paiement du téléphone suit la langue de l'appareil**, pas celle de Yamba. Le site,
lui, est correct depuis D83. L'outil de paiement n'offre aucun réglage de langue à cet endroit : le
levier se trouve dans la construction de l'app, pas dans son code — lot à part.

Le **thème du back-office** n'a pas été audité, donc rien n'est promis à son sujet.

# D147 bis — Un filtre posé tient (01/12/2026)

## Le besoin

Signalé sur un iPhone réel, en six mots : « **les filtres ne fonctionnent pas** ».

Poser une famille de colis ou un signal de confiance, puis changer le tri, le moyen de transport ou
le poids : le premier filtre **disparaissait**, sans le dire, l'écran continuant d'afficher sa
pastille comme active. Et en faisant défiler pour voir la suite des résultats, la deuxième page
pouvait contenir des trajets que les filtres venaient d'exclure.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D147bis-1** | Un filtre posé **reste posé** jusqu'à ce que le membre le retire. | Un filtre qui s'efface tout seul fait chercher une offre qu'on croit avoir vue. |
| **RG-D147bis-2** | **Tous** les filtres actifs partent à **chaque** recherche, y compris celles qu'un autre réglage déclenche. | Sinon le résultat dépend de l'ordre des gestes, ce qu'aucun membre ne peut devenir. |
| **RG-D147bis-3** | La **page suivante** respecte les mêmes filtres que la première. | Une liste dont la suite ne suit pas les mêmes règles n'est pas une liste, c'est deux. |
| **RG-D147bis-4** | Ce que l'écran **affiche** comme actif est ce qu'il **envoie**. | Un signal qui ne correspond à rien est pire qu'une absence de signal. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Poser une famille de colis, **puis** changer le tri | La famille **tient** |
| **2** | Poser un signal de confiance, **puis** changer le transport | Le signal **tient** |
| **3** | Poser un poids, **puis** toucher une suggestion de corridor | Le poids **tient** |
| **4** | Poser un filtre, puis faire défiler jusqu'à la page 2 | La page 2 **respecte** le filtre |
| **5** | Toucher « Rechercher » après avoir posé trois filtres | Les **trois** partent |

# D148 — Ce que l'écran affiche est ce que le produit fait (01/12/2026)

## Le besoin

Quatre retours de recette sur un iPhone réel, en quelques mots chacun : « les favoris ne se
synchronisent pas », « dans Publier je dois retoucher le champ après chaque caractère tapé »,
« la feuille s'ouvre, rien ne répond dedans », et — trouvé en lisant le parcours — « Réserver »
s'ouvre sur son **propre** trajet.

Ce sont quatre symptômes et une seule famille : **l'écran affirmait des choses que le produit ne
faisait pas**. Un cœur rempli qui n'apparaît pas dans la liste, un champ qui perd le curseur, une
feuille qui s'ouvre sans répondre, un bouton qui ouvre un tunnel pour être refusé au bout.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D148-1** | Un favori posé ou retiré **se voit immédiatement partout** : la carte de résultat, le détail du trajet, l'onglet Favoris. | Deux écrans du même trajet qui se contredisent font douter du produit, pas de l'écran. |
| **RG-D148-2** | Un favori retiré **reste annulable** tant que le membre n'a pas quitté l'écran. | Retirer est un geste d'un doigt ; le rattraper doit l'être aussi. |
| **RG-D148-3** | L'annulation est **gratuite** : elle ne redemande rien au serveur. | Ce qui a été retiré n'a jamais été confirmé comme tel : il suffit d'oublier l'écart. |
| **RG-D148-4** | Un favori **appartient à celui qui l'a posé** : la déconnexion les oublie. Le thème, lui, appartient à l'appareil et reste (D147). | Un compte prêté ne doit pas hériter des goûts du précédent. |
| **RG-D148-5** | **Le mécanisme est identique sur iOS, Android et le web ; seule l'affordance est native.** | C'est la règle transversale du cahier. Un comportement qui diffère par plateforme est un défaut, pas une adaptation. |
| **RG-D148-6** | Un champ de saisie **ne perd jamais le curseur** pendant la frappe. | Retoucher le champ à chaque caractère rend un formulaire inutilisable, sans message d'erreur pour le dire. |
| **RG-D148-7** | **On ne réserve pas son propre trajet**, et on l'apprend sur la fiche — jamais au bout du tunnel. | Un parcours qui s'ouvre pour être refusé à la fin fait travailler avant de dire non. |
| **RG-D148-8** | **Deux absences ne valent pas une égalité.** Un visiteur anonyme devant un trajet au propriétaire inconnu n'est pas le propriétaire. | Sinon « Réserver » disparaîtrait pour tout le monde — dans un état que personne ne visite en développement. |
| **RG-D148-9** | Un contrôle visible dans une feuille **répond au toucher**. | Une coche qui ne bouge pas laisse croire que le produit a compris et refusé. |
| **RG-D148-10** | Un poids affiché s'écrit **dans la langue de celui qui le lit** (rappel de D108). | « 1,5 kg » dans une interface anglaise est un nombre qu'on relit deux fois. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Poser un favori sur une carte de résultat, ouvrir le trajet | Le cœur est **rempli** sur le détail |
| **2** | Retirer un favori depuis l'onglet Favoris | La ligne **s'atténue** et propose « Annuler », elle ne disparaît pas |
| **3** | Toucher « Annuler » | La ligne **revient**, sans attente ni requête |
| **4** | Retirer un favori, quitter l'écran, revenir | Le trajet **n'est plus** dans la liste |
| **5** | Se déconnecter, se reconnecter sur un autre compte | **Aucun** favori du compte précédent |
| **6** | Taper dix caractères dans un champ de Publier | Le curseur **reste**, sans retoucher le champ |
| **7** | Ouvrir son propre trajet | **Pas** de bouton « Réserver » ; la fiche dit qu'il est à nous |
| **8** | Ouvrir un trajet en étant déconnecté | Le bouton « Réserver » **est là** |
| **9** | Ouvrir la feuille de filtres et toucher « Départ le plus tôt » | La feuille **se ferme** et la liste **se retrie** |
| **10** | Toucher un préréglage de poids dans la feuille | Le poids **change**, et s'écrit dans la langue de l'interface |

## Ce que ce lot ne fait pas, et c'est dit

Le mobile n'a **aucun toast**, et `@expo/ui` n'en offre un (`Snackbar`) que côté Android. En poser un
sur iOS serait imiter un idiome Material — exactement ce que D143 a passé une journée à retirer.
L'annulation est donc une **ligne atténuée porteuse d'un « Annuler »**, identique sur les trois
surfaces. Un `Snackbar` Material côté Android en serait un raffinement de rendu, pas un changement de
mécanisme.

# D149 — Le compte a une seule page (01/12/2026)

## Le besoin

Demandé après une capture des Réglages d'iOS : « un appui sur l'avatar ouvre une page Paramètres »,
puis l'arbitrage « **Paramètres remplace `profile.tsx`** ».

Le compte était éclaté en **trois** endroits : `profile.tsx` portait trois rangées, `settings.tsx`
deux réglages, et le reste n'existait pas sur le téléphone — pendant que le site sert **douze**
sections de tableau de bord. Un membre qui cherche où changer son moyen de versement n'avait aucun
endroit où aller.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D149-1** | Le compte a **une seule page**, et c'est Paramètres. | Deux pages pour un compte, c'est deux endroits où chercher un réglage. |
| **RG-D149-2** | **Un tableau de bord est ce qu'on met dans un site qui n'a pas de barre d'onglets.** Messages, Notifications, Activité et Favoris **sortent** de Paramètres. | Recopier les rubriques du site dans une app qui a une barre d'onglets, c'est dupliquer la navigation. |
| **RG-D149-3** | Une rangée dit **une seule chose à droite** : une valeur, un contrôle, ou rien. | Les deux ensemble demandent au lecteur de deviner lequel répond au toucher. |
| **RG-D149-4** | C'est le **libellé** qui garde la place, la **valeur** qui s'abrège. | Sur une langue plus longue, « Compte de versement » doit rester lisible même si sa valeur cède. |
| **RG-D149-5** | **Aucune rangée ne mène nulle part.** Un groupe sans écran natif est nommé dans le registre, jamais affiché en gris. | Un écran qui annonce un lot à venir est une promesse, pas une fonction (D125). |
| **RG-D149-6** | **Déconnexion et suppression restent hors des blocs**, la suppression en dernier et atténuée. | Une action irréversible ne se range pas parmi les destinations, et on ne la frôle pas en visant un chevron. |
| **RG-D149-7** | Une bascule qui décide de quelque chose de **réel** (un e-mail qui part, une mesure qui est prise) **revient en arrière** si l'écriture échoue. | Une bascule restée en place après un échec affirme un état que le serveur ne connaît pas. Le thème, lui, échoue sans conséquence visible. |
| **RG-D149-8** | Une **langue se nomme dans sa propre langue**. | Traduit, « English » deviendrait « Anglais » sur un téléphone français — invisible pour qui le cherche justement pour en sortir. |
| **RG-D149-9** | **Le mangue est réservé à ce qui demande une action.** Le carré d'icône est neutre. | Si tout est coloré, plus rien ne signale. |
| **RG-D149-10** | Une porte vers un **segment** d'un onglet que le membre a déjà n'est pas une destination : c'est un doublon, et elle part. | « Alertes route » et « Voyageurs suivis » ouvraient un sélecteur situé à un toucher. |
| **RG-D149-11** | Supprimer un doublon n'est acceptable que si la destination **reste atteignable**. | C'est l'autre moitié de la règle, et une fiche la tient. |

## Les tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Toucher la pastille d'avatar | La page **Paramètres** s'ouvre |
| **2** | Toucher la pastille sans être connecté | La **porte d'identité**, titrée « Paramètres », avec sa sortie |
| **3** | Lire la carte de compte | Photo ou initiales, nom, **adresse du compte**, chevron |
| **4** | Toucher la carte | Le **profil public** du membre |
| **5** | Toucher « Thème » | Le contrôle **du système** : menu sur iOS, dialogue à boutons radio sur Android |
| **6** | Choisir « Sombre » | Toute l'app **se repeint**, et la rangée affiche « Sombre » |
| **7** | Basculer « Rappels par e-mail » | L'état part au serveur ; s'il refuse, la bascule **revient** |
| **8** | Chercher « Voyageurs suivis » dans Paramètres | **Absent** — il est dans l'onglet Favoris, qui porte ses trois segments |
| **9** | Toucher « Se déconnecter » | La porte d'identité réapparaît, pas un écran vide |
| **10** | Toucher « Supprimer mon compte » | Le parcours de suppression (règle 5.1.1(v) de l'App Store) |

## Ce que ce lot ne livre pas, et pourquoi c'est écrit (D149 bis)

**Six des sept groupes validés n'ont aucune destination native** : ni finances, ni compte de
versement, ni moyens de paiement hors tunnel, ni vérification d'identité, ni « Devenir Voyageur », ni
sécurité. Le serveur sait les servir ; le téléphone n'a pas les écrans.

**Conséquence directe pour le métier : la rangée « Finances — solde » n'est pas livrée**, et
l'arbitrage « garde l'argent en premier » attend son écran. Les six groupes sont nommés dans le
registre, chacun avec son lot — *on ne dessine pas une rangée grise à la place d'une fonction.*

Deux réglages sont en revanche **retrouvés** : « Rappels par e-mail » et « Mesure d'audience »
existaient côté serveur depuis D147 et **aucun écran ne les envoyait**.

# D150 — Trouver un envoi dans une liste qui n'a pas de fin (01/12/2026)

## Le besoin

Point C4 du cahier : « Activité en listes groupées natives avec tri et filtre par statut ».

Le besoin réel se mesure, et il tient en une phrase : **le serveur ne pagine pas.** Un Expéditeur qui
a envoyé quarante colis reçoit quarante lignes ; un Voyageur qui a publié quarante trajets, quarante
lignes. Les sections existaient déjà — « à traiter », « en cours », « passés » — mais toutes à la
suite : pour atteindre la dernière il fallait faire défiler les deux autres.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D150-1** | Chaque liste d'Activité se filtre **par section**, et les sections sont celles que le produit nomme déjà. | Le membre pense « où est le colis qui voyage ? », jamais « montre-moi les `IN_TRANSIT` ». Un identifiant technique ne se montre pas. |
| **RG-D150-2** | **Aucun tri n'est proposé.** L'ordre est décidé par le produit : création décroissante pour les envois et les demandes, voyage le plus proche d'abord pour les trajets. | Un sélecteur d'ordre au-dessus d'un ordre juste est un remède contre un défaut qui n'existe plus. |
| **RG-D150-3** | La liste s'ouvre sur **la section qui demande un geste** si elle n'est pas vide, sinon sur la première non vide. | Un écran qui s'ouvre sur une liste vide alors qu'une autre section a du contenu ment sur l'état du compte. |
| **RG-D150-4** | Une section **vide le dit** (« Rien dans cette section »), elle ne se rend pas vide. | Un écran vide qu'on a provoqué soi-même se lit comme une panne. |
| **RG-D150-5** | Un **compteur** n'apparaît sur un segment qu'à partir de un. | Un signal toujours présent n'est pas un signal. |
| **RG-D150-6** | Un segment vide **reste atteignable** : il n'est jamais masqué. | Le masquer le ferait disparaître sous le doigt du membre entre deux chargements. |
| **RG-D150-7** | Le filtre **n'est jamais le seul endroit** où l'on apprend qu'il reste quelque chose à faire : la pastille de la barre d'onglets compte indépendamment du segment affiché. | Sans quoi filtrer sur « passés » ferait oublier une action en attente. |
| **RG-D150-8** | Le filtre **ne change pas ce que la ligne met en avant** : le corridor reste l'objet du regard, le statut garde sa couleur, l'urgence garde son liseré. | Changer un conteneur ne doit pas supprimer un signal au passage. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Ouvrir « Mes trajets » avec un trajet en ligne et aucun brouillon | L'écran s'ouvre sur **« En ligne »**, pas sur « À finaliser » |
| **2** | Lire les segments | Seul celui qui a du contenu porte un **nombre** |
| **3** | Toucher un segment vide | « **Rien dans cette section** », pas un écran noir |
| **4** | Toucher « Passés » alors qu'une demande attend une réponse | La **pastille de la barre d'onglets** continue de l'annoncer |
| **5** | Chercher un bouton de tri | **Il n'y en a pas**, et c'est voulu |
| **6** | Lire une ligne d'envoi | Corridor en premier, **statut coloré**, le reste d'un rang en dessous |
| **7** | Lire une demande qui expire bientôt | Son **liseré mangue** est toujours là |
| **8** | Changer la langue de l'app | Le compteur d'un segment s'écrit dans la **nouvelle langue** |

## Ce que ce lot ne livre pas, et c'est nommé

**La pagination elle-même.** Une liste non bornée est une dette de performance autant que
d'ergonomie, et elle touche deux services. Le filtre la rend plus visible sans la résoudre — et le
jour où elle arrivera, le filtre devra passer au serveur, qui sait déjà l'accepter pour les trajets.

# A3 — « Estimation » cesse de mentir (01/12/2026)

## Le besoin

Trois mots de recette : le libellé « Estimation », en minuscule, sous le prix de chaque carte de
résultat. Il se lisait comme une faute de frappe.

En tirant le fil, un défaut plus sérieux : **la mention disait « Estimation » même après que
l'Expéditeur eut choisi son poids**. La règle existait depuis D99 bis — « estimation pour {kg} kg »
quand le poids est supposé, « pour ton colis de {kg} kg » une fois choisi — et **seul le site la
tenait**.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-A3-1** | Une ligne qui **ne continue aucune phrase** prend la capitale. Un morceau qui s'insère dans une autre, non. | « de {name} » capitalisé donnerait « Thomas N. De Marie ». La distinction n'est pas décorative. |
| **RG-A3-2** | Deux libellés qui occupent le **même emplacement** se capitalisent ensemble. | En capitaliser un seul remplace une incohérence par une autre. |
| **RG-A3-3** | « Estimation » ne s'écrit que tant que le poids est **supposé**. Une fois choisi, la mention devient « Pour ton colis de {kg} kg ». | Appeler « estimation » un prix calculé pour le colis qu'on vient de décrire fait douter du prix. |
| **RG-A3-4** | Le **nombre** affiché est le poids **facturé** par le serveur ; le **libellé** suit ce que le membre a **choisi**. Ce sont deux faits distincts. | Le serveur renvoie toujours un poids : le lire comme un choix fait annoncer « ton colis » à quelqu'un qui n'a rien demandé. |
| **RG-A3-5** | Les deux fronts emploient la **même phrase**, pas seulement la même règle. | Deux fronts corrigés dans la même passe ont déjà divergé (D99 bis). |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Chercher sans poser de poids | « **Estimation** pour 2,3 kg » sous le prix |
| **2** | Ouvrir les filtres, toucher « + » | La légende du panneau passe de « Estimation — choisis ton poids » à « **Prix et places pour ce poids** » |
| **3** | Fermer la feuille | La carte dit « **Pour ton colis de 2,5 kg** », et le prix a suivi |
| **4** | Toucher « Tous les poids » | La carte revient à « **Estimation** pour 2,3 kg » |
| **5** | Comparer la même carte sur le site et sur le téléphone | **La même phrase**, au mot près |

# D151 — Le type d'une notification se voit (01/12/2026)

## Le besoin

Point D2 du cahier : « Notifications ». L'audit a commencé par l'écran, et **le premier défaut vu
n'en était pas un**.

Dix-huit lignes rigoureusement identiques, toutes non lues, âgées de 77 à 83 jours. Mesuré en base :
dix-huit notifications, **toutes du même type**. Ce sont dix-huit demandes réellement reçues sur un
corridor populaire et jamais ouvertes — *un historique fidèle n'est pas une liste mal faite.*

Le besoin réel : **vingt-cinq types de notification se lisaient à l'identique.** Le site donne à
chacun une icône et une couleur ; le téléphone n'avait qu'un point pour « non lu ».

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D151-1** | Chaque type de notification porte **une icône et une couleur**, les mêmes que sur le site. | Sur une liste qu'on parcourt du pouce, la couleur est la seule information qu'on lit sans lire. |
| **RG-D151-2** | La couleur dit **ce qui se passe**, pas une teinte : rien à faire, en cours, à toi de jouer, c'est fait, quelque chose a mal tourné. | Un membre ne retient pas cinq teintes, il retient cinq situations. |
| **RG-D151-3** | La pastille de **non-lu** reste, et elle ne fait pas double emploi : elle répond à « l'ai-je vu ? », l'icône à « de quoi s'agit-il ? ». | Deux questions, deux signaux. |
| **RG-D151-4** | Le **fond de la ligne** n'est jamais coloré. | Une boîte pleine deviendrait un sapin de Noël, et plus rien ne signalerait. |
| **RG-D151-5** | Un type que l'app ne connaît pas encore s'affiche **neutre et lisible** — jamais vide, jamais l'identifiant technique. | Le serveur déploie ses événements avant l'app ; le membre ne doit pas lire « booking.quelque_chose ». |
| **RG-D151-6** | Un type inconnu **ne crie pas**. | Le produit n'alarme pas sur ce qu'il ne comprend pas. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Ouvrir la boîte avec des notifications de types variés | Chaque ligne porte une **icône différente**, dans **sa** couleur |
| **2** | Repérer un versement en échec | **Rouge** |
| **3** | Repérer une demande acceptée, un colis remis, un versement envoyé | **Vert** |
| **4** | Repérer « notation à faire », « rendez-vous proposé » | **Ambre** — c'est à toi de jouer |
| **5** | Repérer un nouveau message, un suivi de vol | **Teal** — ça avance |
| **6** | Repérer une demande refusée ou expirée | **Neutre** — il n'y a rien à faire |
| **7** | Comparer la même notification sur le site et sur le téléphone | **La même couleur**, au sens près |
| **8** | Une notification lue | Pas de pastille, le fond **inchangé** |

## Ce que ce lot ne fait pas, et c'est mesuré

**Ni regroupement par période, ni purge.** La route plafonne déjà à cinquante notifications, et le
réglage de conservation vaut **365 jours** — garder une notification de quatre-vingts jours est un
choix de la plateforme, pas un oubli. Un regroupement par période rangerait d'ailleurs les dix-huit
lignes vues sous un même « plus ancien » : il ne répondrait à rien.

# D109 bis — La barre nomme ses cinq destinations, y compris celle où l'on est (01/12/2026)

## Le besoin

Trouvé en auditant le point D1 (Messages) : **en thème sombre, le libellé de l'onglet sélectionné
était invisible.** La barre nommait quatre destinations et laissait un trou à la place de la
cinquième — celle où le membre se trouve.

Mesuré à l'écran : **1,15:1** de contraste, contre 9,68:1 pour les quatre autres. En thème clair, le
même libellé rend 16,22:1 : le défaut n'existait qu'en sombre, et **le thème sombre n'est devenu
choisissable que deux jours plus tôt**.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D109bis-1** | Les **cinq** destinations sont nommées et lisibles, y compris la destination active. | Une barre qui montre quatre noms et un vide se lit comme une panne d'affichage. |
| **RG-D109bis-2** | Le libellé de l'onglet actif est **le plus lisible des cinq**. | La destination où l'on se trouve ne doit pas se lire moins bien que celles où l'on n'est pas. |
| **RG-D109bis-3** | Une couleur posée sur le **fond** suit le thème ; une couleur posée sur une **surface de marque** suit la marque. | C'est la règle du produit depuis D109 — ce lot ne l'ajoute pas, il la fait respecter dans un cas qui lui avait échappé. |
| **RG-D109bis-4** | Un libellé est du **texte** : il atteint 4,5:1, pas 3:1. | Le seuil des éléments non textuels ne s'applique pas à un mot qu'on lit. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Passer l'app en thème **sombre**, toucher un onglet | Son libellé est **lisible**, et c'est le plus net des cinq |
| **2** | Repasser en thème **clair** | Toujours lisible — aucun des deux thèmes n'est sacrifié à l'autre |
| **3** | Comparer les cinq libellés | Les quatre inactifs restent lisibles, sans crier |

# D149 ter — Sur le site aussi, l'avatar est la porte du compte (01/12/2026)

## Le besoin

Point C1-d : « la même architecture sur le web ». **Mesuré d'abord : le site a déjà la porte** — le
menu ouvert par l'avatar, présent sur toutes les pages. Mais il ne contenait que « mes affaires » :
envois, trajets, favoris, notifications, messages.

**Ni Paramètres, ni Sécurité, ni Finances.** Un membre sur ordinateur ne pouvait donc pas atteindre
les réglages de son compte par le geste qui, sur le téléphone, les ouvre : il devait aller au tableau
de bord et chercher dans la colonne de gauche.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D149ter-1** | **Toucher son avatar veut dire la même chose sur les deux fronts** : cela ouvre le compte. | Un même geste qui mène à deux endroits différents selon l'appareil s'apprend deux fois. |
| **RG-D149ter-2** | L'**argent** vient en premier dans les destinations du compte. | C'est ce qu'un Voyageur vient vérifier le plus souvent (arbitrage de produit, D149). |
| **RG-D149ter-3** | Un libellé **nomme ce qu'il ouvre**. « Mon compte » ne mène pas à l'accueil du tableau de bord. | Une porte mal nommée fait chercher ailleurs ce qu'elle contenait. |
| **RG-D149ter-4** | **Aucun groupe de navigation ne compte une seule entrée** — y compris quand une entrée conditionnelle se masque. | Un groupe d'un n'est pas un groupe : c'est un titre qui coûte une ligne. |
| **RG-D149ter-5** | Les **souhaits permanents sont ensemble** : un favori, une alerte de route et un Voyageur suivi sont la même chose — *ce que j'attends sans rien faire.* | Les séparer oblige à chercher dans deux rubriques ce qui répond à une seule question. |
| **RG-D149ter-6** | Un **ancien lien continue de fonctionner** même quand la section qu'il désignait a fusionné. | Un lien partagé ou mis en favori ne doit pas atterrir sur l'accueil sans explication. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Toucher son avatar, sur n'importe quelle page du site | Un groupe « **Mon compte** » avec Finances, Paramètres, Sécurité |
| **2** | Lire l'ordre de ce groupe | **Finances en premier** |
| **3** | Chercher « Mon compte » dans la liste | Il s'appelle désormais « **Tableau de bord** », et c'est ce qu'il ouvre |
| **4** | Toucher la carte en haut du menu | Le **profil**, comme avant |
| **5** | Ouvrir le tableau de bord **en tant que Voyageur** | Le groupe « Compte » garde **au moins deux** entrées, alors que « Devenir Voyageur » est masqué |
| **6** | Chercher ses favoris, ses alertes de route et ses Voyageurs suivis | **Un seul groupe**, « Mes listes » |
| **7** | Ouvrir un ancien lien `/dashboard/wallet` | La page **Finances** s'affiche |

## Trois arbitrages du téléphone qui ne se transposent pas

- **Le compte de versement ne sort pas de Finances** : l'IBAN vit chez Stripe, derrière une
  confirmation de sécurité. Une entrée de menu qui ne contiendrait qu'un bouton sortant n'est pas une
  destination.
- **Vérification d'identité** : elle n'existe sur aucun des deux fronts. L'arbitrage attend l'objet.
- **Sécurité et Confidentialité** : **déjà réunies** sur le site, avant même que la règle ne soit
  écrite.

# D152 — Un moment de réussite en fin de publication (02/12/2026)

## Le besoin

Point B2 : « un moment de réussite à la fin de la création, en respectant *Réduire les animations* ».
Périmètre tranché : **publier un trajet, uniquement**.

L'écran de fin existait et disait les bonnes choses, mais sa coche de réussite était **statique** —
un état, pas un moment. Le seul instant où le Voyageur est à la fois convaincu et disponible passait
sans être marqué.

## Les règles

| N° | Règle | Pourquoi |
|---|---|---|
| **RG-D152-1** | La fin d'une publication est **marquée** : la coche arrive, une auréole s'ouvre, l'appareil confirme. | C'est le seul instant où le Voyageur est convaincu et disponible. |
| **RG-D152-2** | **Un seul parcours de création** est célébré. | Une célébration posée partout cesse d'être une célébration. |
| **RG-D152-3** | Quand le membre a demandé de **réduire les animations**, rien ne bouge — mais **la coche reste**, à sa taille finale. | Le réglage demande de ne rien faire bouger, pas de retirer ce qui informe. |
| **RG-D152-4** | La **vibration de confirmation reste active** même quand les animations sont réduites. | Une vibration n'est pas un mouvement — et elle devient alors le seul accusé de réception. |
| **RG-D152-5** | Tant que le réglage d'accessibilité n'a pas répondu, **rien ne se déclenche**. | Un mouvement lancé puis regretté ne se rattrape pas. |
| **RG-D152-6** | L'absence de moteur haptique **n'est pas une erreur** : la réussite reste visible. | Un écran de réussite ne plante pas parce que l'appareil ne sait pas vibrer. |
| **RG-D152-7** | **Aucune vibration sur un bouton ordinaire.** | Une application qui vibre à chaque toucher apprend au membre à ignorer ses vibrations. |

## Tests d'acceptation

| # | Geste | Attendu |
|---|---|---|
| **1** | Publier un trajet jusqu'au bout | La coche **arrive** (elle ne s'affiche pas d'un coup), et l'appareil **confirme** |
| **2** | Activer « Réduire les animations », puis publier | La coche est **là, immobile et entière** ; l'auréole ne s'affiche pas |
| **3** | Même cas | L'appareil **confirme quand même** |
| **4** | Publier sur un appareil sans moteur haptique | L'écran s'affiche **normalement**, sans erreur |
| **5** | Terminer une réservation ou déposer un billet | **Aucune célébration** — c'est voulu, et nommé |
| **6** | Écouter l'écran au lecteur d'écran | La marque est annoncée par le **titre de réussite**, pas par « image » |

## Ce que ce lot ne fait pas, et c'est nommé

Les deux autres parcours de création (réserver un envoi, déposer un billet) restent sans célébration,
et aucune vibration n'est posée ailleurs dans l'app.

---

# D153 / D153 bis — Les clés d'accès : un chemin de plus, jamais le seul (02/12/2026)

## Le besoin

Un membre qui ouvre Yamba dix fois par semaine ressaisit son mot de passe dix fois. Les systèmes
d'exploitation savent faire mieux depuis des années : le visage ou l'empreinte autorise l'appareil à
**signer** une preuve que le serveur vérifie — c'est une *clé d'accès* (passkey).

Le cahier de nuit demande ce confort sur les trois surfaces, avec une exigence répétée : **la
biométrie ne remplace jamais l'authentification serveur, et le repli reste toujours possible.** Cette
livraison est la première des quatre : **le serveur**, sans aucun écran.

## Les règles

| | Règle |
|---|---|
| **RG-PK-01** | Une clé d'accès est un chemin d'authentification **supplémentaire**. Le mot de passe et le code par e-mail restent ouverts en permanence. |
| **RG-PK-02** | **Aucune donnée biométrique ne transite ni n'est stockée par Yamba.** Le serveur ne reçoit qu'une clé publique et des signatures. Le visage et l'empreinte ne quittent jamais l'appareil. |
| **RG-PK-03** | Enregistrer une clé exige **un geste biométrique ou un code d'appareil réussi**. Sans cela, « activer » n'aurait rien vérifié. |
| **RG-PK-04** | Enregistrer ou révoquer une clé exige la **fenêtre sudo** (code par e-mail, 15 min), au même titre qu'un changement de mot de passe. Lire sa propre liste, non. |
| **RG-PK-05** | Le membre **nomme** ses clés. À défaut, le nom décrit l'appareil (« Chrome · macOS ») — jamais un identifiant technique. |
| **RG-PK-06** | Le membre **liste et révoque** ses clés à tout moment. **Retirer la dernière est permis** : la réponse le signale, elle ne l'interdit pas. |
| **RG-PK-07** | Un même appareil ne peut pas porter deux clés du même compte : les clés déjà enregistrées sont exclues de la cérémonie. |
| **RG-PK-08** | Un défi de connexion vit **cinq minutes** et sert **une seule fois** — même quand la vérification échoue. |
| **RG-PK-09** | Un **compteur de signature qui recule** fait refuser la connexion : c'est le signal d'un appareil cloné. |
| **RG-PK-10** | La connexion par clé d'accès ne demande **aucune adresse e-mail** et n'en révèle aucune : c'est l'appareil qui propose les comptes qu'il connaît. |
| **RG-PK-11** | Elle ouvre **la même session** qu'un mot de passe : même durée, même liste d'appareils, même révocation, et le même refus pour un compte suspendu. |
| **RG-PK-12** | Un membre est **prévenu par e-mail** d'une connexion depuis un appareil inconnu, quel que soit le moyen employé pour entrer. |
| **RG-PK-13** | Si l'environnement n'est pas configuré pour les clés d'accès, l'API répond **« indisponible »** et le réglage ne s'affiche pas. Jamais un réglage qui échoue toujours. |

## Tests d'acceptation

| | Ce qui est vérifié | Attendu |
|---|---|---|
| **TA-PK-01** | Enregistrer sans fenêtre sudo | Refus `SUDO_REQUIRED` |
| **TA-PK-02** | Enregistrer avec un défi expiré | Refus `CHALLENGE_EXPIRED`, aucune clé créée |
| **TA-PK-03** | Vérification en échec | Refus, **et le défi est consommé** (non rejouable) |
| **TA-PK-04** | Motif technique du refus | Reste serveur : le client ne reçoit que `PASSKEY_VERIFICATION_FAILED` |
| **TA-PK-05** | Deuxième clé sur le même appareil | Refus `PASSKEY_ALREADY_REGISTERED`, aucun doublon |
| **TA-PK-06** | Clé enregistrée sans nom | Nommée d'après l'appareil |
| **TA-PK-07** | Lecture de la liste | Six champs ; ni clé publique, ni compteur, ni identifiant technique |
| **TA-PK-08** | Révoquer la clé d'un autre membre | **404**, jamais 403 |
| **TA-PK-09** | Révoquer la dernière clé | Autorisé, `noPasskeyLeft: true` |
| **TA-PK-10** | Connexion avec un compteur en recul | Refus, **et rien n'est écrit** |
| **TA-PK-11** | Connexion d'une clé synchronisée (compteur 0 → 0) | Acceptée |
| **TA-PK-12** | Connexion réussie | Compteur et date d'usage **écrits** |
| **TA-PK-13** | Connexion sur un compte suspendu | Refus `ACCOUNT_SUSPENDED` |
| **TA-PK-14** | Options de connexion | Aucune liste de clés transmise : aucun compte révélé |
| **TA-PK-15** | `USER_APP_URL` sur une adresse IP | `PASSKEYS_UNAVAILABLE` (vérifié sur le bundle construit) |

## Ce que ce lot ne fait pas, et c'est nommé

- **Aucun écran.** Le verrou biométrique du mobile, la connexion par clé dans le navigateur et la
  section Paramètres → Sécurité sont les PR ②, ③ et ④.
- **Aucune inscription par clé d'accès** : une clé se pose sur un compte existant. Créer un compte
  demanderait une adresse e-mail vérifiée, que la cérémonie ne fournit pas.
- **Aucun modèle « appareil de confiance »** : le produit tient déjà deux listes d'appareils — les
  sessions ouvertes et, maintenant, les clés d'accès. Une troisième serait une troisième réponse à
  une seule question.
- **Aucun e-mail « nouvelle clé »** : le code sudo vient d'arriver dans la même boîte.
- **Aucune alerte « il ne vous reste qu'une clé non sauvegardée »** : les deux champs qui le
  permettront (`deviceType`, `backedUp`) sont conservés, l'avertissement attend son écran.

---

# D154 — Verrouiller Yamba sur son téléphone (02/12/2026)

## Le besoin

Un téléphone déverrouillé posé sur une table laisse lire les conversations, les colis en cours et le
nom des destinataires. Les deux systèmes savent reconnaître leur propriétaire : Yamba peut donc se
masquer tant que ce n'est pas lui qui regarde.

Le cahier de nuit le demande sur le téléphone, avec une exigence répétée : **la biométrie ne remplace
jamais l'authentification serveur, et le repli reste toujours possible.** Cette livraison est la
deuxième des quatre, et la première qui se voit.

## Les règles

| | Règle |
|---|---|
| **RG-VER-01** | Le verrou **masque l'écran**. Il ne remplace ni le mot de passe, ni la session : celle-ci garde sa durée, sa liste d'appareils et sa révocation. |
| **RG-VER-02** | **Aucune donnée biométrique n'entre dans Yamba.** Le visage et l'empreinte ne quittent pas l'appareil. |
| **RG-VER-03** | Le verrou est un réglage **de cet appareil**, pas du compte : un téléphone peut être verrouillé et une tablette non. |
| **RG-VER-04** | La rangée **n'existe pas** sur un appareil sans capteur. Elle existe, mais **renvoie aux réglages du téléphone**, quand aucun visage ni empreinte n'y est enregistré. |
| **RG-VER-05** | **Activer exige un geste biométrique réussi.** Annuler, échouer ou être indisponible laisse l'interrupteur où il était. |
| **RG-VER-06** | Le membre choisit **quand** le verrou se repose : tout de suite, après 1 minute, après 5 minutes. Le défaut est le plus strict. |
| **RG-VER-07** | À **l'ouverture de l'app**, le verrou se pose sans délai : il n'y a aucune durée à comparer. |
| **RG-VER-08** | Si l'on ignore depuis quand l'app était partie, **on verrouille**. Une horloge revenue en arrière verrouille aussi. |
| **RG-VER-09** | Revenir en avant-plan ne déverrouille **jamais** : seul le geste ouvre. |
| **RG-VER-10** | **Le code de l'appareil n'ouvre pas ce verrou.** S'il l'ouvrait, quelqu'un qui le connaît pourrait enrôler son propre visage et entrer. |
| **RG-VER-11** | **Le repli est le mot de passe ou le code e-mail**, offert à chaque instant sur l'écran de verrou. Il existe quelle que soit la panne. |
| **RG-VER-12** | Si la biométrie de l'appareil **change**, le verrou cesse de s'ouvrir : seul le mot de passe rouvre. (C'est le système qui l'impose, pas Yamba.) |
| **RG-VER-13** | **Se déconnecter désarme le verrou.** Une session expirée, non : *se déconnecter est un geste, expirer est un accident.* |
| **RG-VER-14** | Après plusieurs échecs, le téléphone bloque son capteur : Yamba ne propose alors plus de réessayer, seulement d'entrer autrement. |
| **RG-VER-15** | L'invite système (« Yamba utilise Face ID pour… ») est **traduite** dans les deux langues de l'app. |

## Tests d'acceptation

| | Ce qui est vérifié | Attendu |
|---|---|---|
| **TA-VER-01** | Appareil sans capteur | Aucune rangée Sécurité |
| **TA-VER-02** | Capteur présent, rien d'enregistré | Rangée visible, « Non configuré », renvoi aux réglages du téléphone |
| **TA-VER-03** | Activation, geste annulé | Verrou **non** armé, interrupteur inchangé |
| **TA-VER-04** | Activation, geste réussi mais trousseau refusant la sentinelle | Verrou **non** armé (refus franc, pas de mode dégradé) |
| **TA-VER-05** | Verrou armé, app rouverte | Écran masqué, invite posée **une** fois |
| **TA-VER-06** | Retour après 59 s avec « après 1 minute » | Pas de verrou |
| **TA-VER-07** | Retour après 60 s avec « après 1 minute » | Verrou |
| **TA-VER-08** | Retour sans horodatage de départ | Verrou |
| **TA-VER-09** | Horloge remise en arrière | Verrou |
| **TA-VER-10** | Geste échoué | Message d'échec, « réessayer » **et** « me connecter autrement » |
| **TA-VER-11** | Capteur bloqué par le système | Plus de « réessayer » ; la sortie reste |
| **TA-VER-12** | Biométrie de l'appareil modifiée | Le verrou ne s'ouvre plus ; seule la reconnexion rouvre |
| **TA-VER-13** | Déconnexion | Verrou désarmé, sentinelle effacée |
| **TA-VER-14** | Désactivation | Verrou levé immédiatement (plus rien ne pourrait l'ouvrir) |
| **TA-VER-15** | Invite Face ID | Phrase française, différente du défaut du greffon |

## Ce que ce lot ne fait pas, et c'est nommé

- **Ce verrou ne chiffre rien** : il décide de ce que l'écran montre. Le jeton de session reste là où
  il était. En faire une frontière de chiffrement coûterait un geste toutes les quinze minutes et
  transformerait une panne de capteur en perte de compte.
- **Pas de biométrie devant les actions sensibles** (finances, compte de versement, changement
  d'e-mail ou de mot de passe) : aucun de ces écrans n'existe encore en natif, et D149 les a déjà
  nommés comme tels.
- **Pas de liste de clés d'accès** dans Paramètres → Sécurité : elle attend la PR ④.
- **Rien n'a pu être essayé de bout en bout sur ce poste** : le paquet exclut lui-même Expo Go et les
  émulateurs pour ce mécanisme. Ce qui a été vu est la rangée et le calque ; ce qui ne l'a pas été est
  l'armement réel et iOS.

---

# D155 — Se connecter avec une clé d'accès, sur le site (02/12/2026)

## Le besoin

Un membre qui revient sur Yamba tape son adresse, puis son mot de passe. Les navigateurs et les
systèmes savent faire mieux depuis des années : l'appareil **signe** une preuve que le serveur
vérifie, et le membre n'a qu'à confirmer que c'est bien lui.

Cette livraison est la troisième des quatre : **le site** — se connecter avec une clé d'accès, et
gérer ses clés depuis Paramètres → Sécurité.

## Les règles

| | Règle |
|---|---|
| **RG-CLE-01** | Une clé d'accès est un chemin d'authentification **supplémentaire**. Le mot de passe et le code par e-mail restent ouverts. |
| **RG-CLE-02** | **La connexion par clé ne demande aucune adresse** et n'en révèle aucune : c'est l'appareil qui propose les comptes qu'il connaît. |
| **RG-CLE-03** | Là où le navigateur le sait faire, la clé apparaît **dans la saisie automatique du champ d'adresse**, et seulement si le membre en a une. Aucun bouton. |
| **RG-CLE-04** | Là où il ne le sait pas, un bouton explicite est proposé — à l'**étape 1**, à côté des autres méthodes, et libellé comme elles. |
| **RG-CLE-05** | Si le navigateur ne connaît pas WebAuthn, **rien n'est proposé**. |
| **RG-CLE-06** | Si les clés d'accès ne sont pas disponibles sur cet environnement, l'offre **disparaît** plutôt que d'échouer à chaque essai. |
| **RG-CLE-07** | Une connexion par clé ouvre **la même session** qu'un mot de passe : même durée, même liste d'appareils, même révocation, même e-mail de nouvel appareil. |
| **RG-CLE-08** | Ajouter ou retirer une clé exige la **fenêtre sudo**. Lire sa liste, non. |
| **RG-CLE-09** | Le membre **nomme** ses clés. À défaut, le nom décrit le navigateur et le système (« Chrome · macOS »). |
| **RG-CLE-10** | **Retirer sa dernière clé est permis** : le produit le dit, il ne l'empêche pas. |
| **RG-CLE-11** | Si la **seule** clé du compte ne quitte pas son appareil, le membre en est averti — et seulement dans ce cas. |
| **RG-CLE-12** | Aucun refus ne fait lire un identifiant technique : chaque code a sa phrase, et un code inconnu retombe sur une phrase générique. |

## Tests d'acceptation

| | Ce qui est vérifié | Attendu |
|---|---|---|
| **TA-CLE-01** | Navigateur avec interface conditionnelle | Champ en `username webauthn`, **aucun** bouton |
| **TA-CLE-02** | Navigateur sans interface conditionnelle | Bouton « Continuer avec une clé d'accès » à l'étape 1 |
| **TA-CLE-03** | Navigateur sans WebAuthn | Rien |
| **TA-CLE-04** | Serveur répondant « indisponible » | L'offre disparaît, le champ retombe en `email` |
| **TA-CLE-05** | Cérémonie d'arrière-plan abandonnée | **Aucun message** : personne ne l'a provoquée |
| **TA-CLE-06** | Bouton explicite, membre qui annule | Message « Tu as fermé la demande. Rien n'a changé. » |
| **TA-CLE-07** | Ajout sans fenêtre sudo | La porte sudo s'ouvre, le geste est rejoué après |
| **TA-CLE-08** | Ajout sur un appareil qui a déjà une clé | « Cet appareil porte déjà une clé d'accès de ce compte. » |
| **TA-CLE-09** | Ajout sur un environnement non configuré | Le message est dit **une fois**, et le bouton disparaît |
| **TA-CLE-10** | Retrait de la dernière clé | Autorisé, et le membre est prévenu qu'il n'en a plus |
| **TA-CLE-11** | Une seule clé, non sauvegardée | Avertissement de fragilité |
| **TA-CLE-12** | Deux clés dont une non sauvegardée | **Aucun** avertissement |
| **TA-CLE-13** | Clé jamais utilisée | « jamais utilisée », pas une date inventée |
| **TA-CLE-14** | Code de refus inconnu | Phrase générique, jamais le code |

## Ce que ce lot ne fait pas, et c'est nommé

- **Pas de clé d'accès devant les actions sensibles du site** (export de données, compte de
  versement) : la fenêtre sudo les garde déjà, et y ajouter une clé serait un second facteur sur un
  geste qui en a un.
- **Pas de liste des clés sur le téléphone** : c'est la PR ④, qui donnera au mobile la même vue.
- **Pas d'inscription par clé d'accès** : créer un compte demande une adresse e-mail vérifiée, que la
  cérémonie ne fournit pas.
- **Aucune cérémonie complète n'a été jouée sur ce poste** : les clés d'accès y sont indisponibles
  tant que `USER_APP_URL` porte l'adresse IP du réseau local. Ce qui a été vu est la page, ses états
  vides et l'attribut du champ, mesurés dans un vrai Chrome.

---

# D156 — Voir et retirer ses clés d'accès depuis le téléphone (02/12/2026)

## Le besoin

Un membre qui perd son ordinateur portable veut couper son accès **tout de suite**, depuis ce qu'il a
dans la poche. Les sessions se révoquaient déjà ; les clés d'accès, apparues avec les lots ① et ③, ne
se révoquaient que depuis le site.

Cette livraison est la quatrième et dernière du lot.

## Les règles

| | Règle |
|---|---|
| **RG-SEC-01** | Le téléphone **liste** les clés d'accès du compte et permet de les **retirer**. |
| **RG-SEC-02** | Il ne peut pas en **créer** : les systèmes ne l'exposent pas à l'app. La page dit **où** une clé se crée, sans renvoyer nulle part. |
| **RG-SEC-03** | Retirer une clé **se confirme** d'abord par le dialogue du système, puis par un **code reçu par e-mail** (fenêtre sudo). |
| **RG-SEC-04** | Un code expiré n'est pas un refus : il se redemande, et le geste repart. |
| **RG-SEC-05** | **Retirer sa dernière clé est permis** : le produit le dit, il ne l'empêche pas. |
| **RG-SEC-06** | Si la **seule** clé du compte ne quitte pas son appareil, le membre en est averti — et seulement dans ce cas. |
| **RG-SEC-07** | **Une lecture ratée ne dit JAMAIS que le compte n'a aucune clé.** Elle dit qu'on n'a pas pu demander. |
| **RG-SEC-08** | Un compte sans clé le dit avec une phrase, pas avec un écran vide. |
| **RG-SEC-09** | Aucun refus ne fait lire un identifiant technique : chaque code a sa phrase, un code inconnu retombe sur une phrase générique. |
| **RG-SEC-10** | L'âge d'une clé s'écrit dans la langue de celui qui le lit, et une date illisible ne produit jamais « il y a NaN ». |

## Tests d'acceptation

| | Ce qui est vérifié | Attendu |
|---|---|---|
| **TA-SEC-01** | Visiteur sans session | La porte d'identité, avec sa sortie |
| **TA-SEC-02** | Compte sans clé | « Aucune clé d'accès sur ce compte. » |
| **TA-SEC-03** | **Lecture en échec** | Le message du refus, **et PAS** « aucune clé » |
| **TA-SEC-04** | Appui sur une clé | Le dialogue du système, avec un bouton destructif |
| **TA-SEC-05** | Confirmation, fenêtre sudo fermée | Un code part par e-mail, la saisie s'ouvre |
| **TA-SEC-06** | Code correct | La clé est retirée, la liste se recharge |
| **TA-SEC-07** | Code expiré | « Le code a expiré. Recommence le retrait. » |
| **TA-SEC-08** | Retrait de la dernière clé | Autorisé, et le membre sait ce qui lui reste |
| **TA-SEC-09** | Une seule clé non sauvegardée | Avertissement de fragilité |
| **TA-SEC-10** | Deux clés dont une non sauvegardée | **Aucun** avertissement |
| **TA-SEC-11** | Clé jamais utilisée | « jamais utilisée » |
| **TA-SEC-12** | Code de refus inconnu | Phrase générique, jamais le code |

## Ce que ce lot ne fait pas, et c'est nommé

- **Créer une clé depuis l'app** : les API natives ne sont pas accessibles (mesuré). Il faudrait un
  module natif à écrire.
- **Renommer une clé** : cela existe sur le site, et n'a pas sa place dans une liste tapée au pouce où
  le geste dominant est le retrait.
- **La vérification de bout en bout** : impossible sur ce poste tant que `USER_APP_URL` porte l'adresse
  IP du réseau local. Ce qui a été vu : l'écran, son titre, son intro, le message de refus, l'état sans
  clé et la note sur la création — sur un bundle dont le rechargement est prouvé.

---

# D157 — Un code reçu par e-mail est un secret (02/12/2026)

## Le besoin

Yamba envoie des codes à six chiffres dans **quatre** parcours : activer un compte, réinitialiser un
mot de passe, ouvrir la fenêtre sudo, confirmer une nouvelle adresse. Un cinquième arrive — se
connecter sans mot de passe.

Avant d'ajouter le cinquième, il fallait que le mécanisme tienne ce qu'un code doit tenir.

## Les règles

| | Règle |
|---|---|
| **RG-OTP-01** | Un code est tiré par un **générateur cryptographiquement sûr**, fait **six chiffres**, et ne commence **jamais par zéro**. |
| **RG-OTP-02** | **Le serveur ne garde jamais le code.** Il n'en garde qu'une empreinte, inutilisable sans un secret qui ne vit pas dans la même base. |
| **RG-OTP-03** | L'empreinte est **liée au parcours et à l'adresse** : un code d'activation ne peut pas servir à se connecter, ni un code d'une adresse à une autre. |
| **RG-OTP-04** | La vérification prend **le même temps** qu'un code soit juste ou faux. |
| **RG-OTP-05** | Un code **n'apparaît dans aucun journal**, aucun message d'erreur, aucune réponse d'API. |
| **RG-OTP-06** | **C'est le serveur qui décide de l'expiration**, et il la dit : chaque envoi rend la date de fin. L'horloge de l'appareil n'a aucun effet sur la validité. |
| **RG-OTP-07** | Cette date est rendue **que le compte existe ou non** : sa présence ne doit jamais révéler l'existence d'un compte. |
| **RG-OTP-08** | Un code vaut **dix minutes**, ne sert **qu'une fois**, et un nouvel envoi remplace le précédent. |
| **RG-OTP-09** | En production, le secret de hachage est **posé explicitement**. À défaut il est dérivé ; s'il n'y a rien à dériver, **le service refuse de démarrer** plutôt que d'utiliser une valeur publique. |

## Tests d'acceptation

| | Ce qui est vérifié | Attendu |
|---|---|---|
| **TA-OTP-01** | 500 tirages | Six chiffres, jamais de zéro de tête, pas de répétition |
| **TA-OTP-02** | Contenu de la base après un envoi | Une empreinte de 64 caractères, **jamais six chiffres** |
| **TA-OTP-03** | Même code, autre parcours | Empreinte différente |
| **TA-OTP-04** | Même code, autre adresse | Empreinte différente |
| **TA-OTP-05** | Empreinte sans le secret | Inutilisable |
| **TA-OTP-06** | Comparaison de longueurs différentes | `false`, **sans erreur** |
| **TA-OTP-07** | Valeur de base corrompue ou vide | Refusée, sans erreur |
| **TA-OTP-08** | Ni secret posé ni secret à dériver | Le service refuse de démarrer |
| **TA-OTP-09** | Code à 9 min 59 / à 10 min 01 | Valable / refusé |
| **TA-OTP-10** | Appareil avec une horloge en avance d'une heure | **Aucun effet** sur la validité |
| **TA-OTP-11** | Date d'expiration illisible | Repli, jamais « encore NaN » |
| **TA-OTP-12** | Demande pour une adresse inconnue | Même réponse, même champ, même durée qu'une adresse connue |

## Ce que ce lot ne change pas

- **Le barème d'échecs** (5 essais → invalidation + 1 min ; 10 → 30 min + alerte ; 15 → 24 h) : il
  était déjà conforme aux recommandations publiques.
- **Les durées** : dix minutes de validité, soixante secondes entre deux envois, six envois par heure.
- **Ce que le membre voit** : rien ne change à l'écran, sinon que le compte à rebours dit désormais la
  vérité sur un appareil dont l'horloge est décalée.

---

# D158 — Se connecter sans mot de passe, par code e-mail (backend) — 02/12/2026

## Le besoin

Se connecter à Yamba demande aujourd'hui un mot de passe — ou une clé d'accès, depuis cette nuit
(D153 à D156). Un membre qui a oublié son mot de passe doit faire **trois étapes** : demander une
réinitialisation, saisir un code reçu par e-mail, puis **choisir un nouveau mot de passe** qu'il
oubliera peut-être de nouveau.

Or la troisième étape ne protège rien de plus : qui reçoit l'e-mail contrôle déjà le compte. Ce lot
rend donc explicite et rapide ce qui existait en trois temps — **« envoie-moi un code, je me
connecte »** — sans rien ajouter au pouvoir de la boîte mail.

**Et le niveau de ce chemin est écrit, pas supposé.** Il vaut exactement ce que vaut la boîte mail du
membre : c'est un facteur **unique** (AAL1). Il ne compte jamais comme second facteur, il n'ouvre
aucune fenêtre de confirmation pour un geste sensible, et il ne remplace pas la clé d'accès là où
elle existe. *Un mode d'entrée dont on ne nomme pas le niveau finit par servir de preuve pour autre
chose.*

## Les règles

| | Règle |
|---|---|
| **RG-CNX-01** | Demander un code sur une adresse **sans compte ne crée aucun compte** et n'envoie aucun e-mail. Le parcours avance **quand même** vers l'écran de saisie : l'absence d'écran serait elle-même la réponse. |
| **RG-CNX-02** | La réponse à une demande est **identique** — même message, même date d'expiration, même durée — que l'adresse ait un compte ou non. |
| **RG-CNX-03** | Un compte **suspendu reçoit son code**. Taire l'e-mail révélerait la sanction à qui tape l'adresse. C'est **la session** qui est refusée ensuite, avec le **même motif** que par mot de passe. |
| **RG-CNX-04** | Un compte **supprimé** est traité **exactement** comme une adresse inconnue. |
| **RG-CNX-05** | Le délai avant un nouveau code **croît** : 60 secondes, puis 2 minutes, puis 5 minutes. |
| **RG-CNX-06** | **Cinq codes par heure** au maximum pour une même adresse. Le plafond **s'efface tout seul** au bout d'une heure. |
| **RG-CNX-07** | **Aucun blocage n'est définitif.** Personne — et surtout pas un inconnu qui tape l'adresse de quelqu'un d'autre — ne peut enfermer un membre dehors. |
| **RG-CNX-08** | Un renvoi **ne rend aucun essai** : le compteur de codes mal saisis ne repart pas à zéro. Cinq essais au maximum sur un même code. |
| **RG-CNX-09** | Le blocage de la saisie du code **ne bloque que ce chemin** : le mot de passe et les clés d'accès continuent de fonctionner, et l'e-mail d'alerte le dit. |
| **RG-CNX-10** | **Vingt demandes par heure et par réseau** (adresse IP), toutes adresses confondues. Un autre visiteur n'est jamais affecté par le voisin. |
| **RG-CNX-11** | La session ouverte par code est **la même que toutes les autres** : même durée, même « se souvenir de moi », même liste d'appareils, même révocation, même e-mail de nouvelle connexion. |
| **RG-CNX-12** | Chaque demande, succès, échec et blocage est **journalisé pour le membre** — jamais le code, jamais son empreinte. Une adresse **sans compte ne laisse aucune trace** : Yamba ne constitue pas de fichier de non-membres. |
| **RG-CNX-13** | Ce journal est conservé **180 jours par défaut** (réglable de 30 à 365 jours par l'exploitation), puis supprimé automatiquement chaque nuit. |
| **RG-CNX-14** | Une panne du journal **ne bloque jamais une connexion**. Tracer une entrée est important ; empêcher quelqu'un d'entrer parce qu'on n'a pas su écrire la trace serait pire. |

## Tests d'acceptation

| | Ce qui est vérifié | Attendu |
|---|---|---|
| **TA-CNX-01** | Demande sur une adresse connue / inconnue | **Réponses identiques** au caractère près ; un seul e-mail part |
| **TA-CNX-02** | Demande sur une adresse inconnue | Aucun compte créé, aucun e-mail |
| **TA-CNX-03** | Demande sur un compte suspendu | Le code **part** |
| **TA-CNX-04** | Saisie du bon code sur un compte suspendu | Refus « compte suspendu », **le même motif** que par mot de passe ; aucune session |
| **TA-CNX-05** | Saisie du bon code, compte actif | Connecté, mêmes jetons et mêmes cookies qu'un mot de passe |
| **TA-CNX-06** | Saisie d'un code faux | « 4 essais restants », et l'échec est journalisé |
| **TA-CNX-07** | Saisie sur une adresse sans compte | Réponse « code expiré » — **jamais** « compte introuvable » |
| **TA-CNX-08** | Deuxième demande après 59 s / 60 s | Refusée / acceptée |
| **TA-CNX-09** | Troisième demande après 60 s / 2 min | Refusée / acceptée |
| **TA-CNX-10** | Sixième demande dans l'heure | Refusée, avec le temps restant, **et une seule ligne de blocage** au journal |
| **TA-CNX-11** | Une heure plus tard | Le plafond a disparu, tout repart |
| **TA-CNX-12** | 21 demandes depuis le même réseau | Les vingt premières passent, la vingt-et-unième est refusée |
| **TA-CNX-13** | Une demande depuis un **autre** réseau au même moment | Acceptée |
| **TA-CNX-14** | Connexion réussie | Le plafond horaire de l'adresse est oublié ; le compteur d'essais mal saisis, non |
| **TA-CNX-15** | Base de journal indisponible | La connexion aboutit quand même |
| **TA-CNX-16** | Journal après une connexion complète | Trois lignes : demande, échec, succès — sans aucun code |

## Écart connu, mesuré, non corrigé (candidat D159)

**Deux appels permettent encore de savoir si une adresse a un compte Yamba.** Demander un code, puis
saisir n'importe quel code : un compte existant répond « code incorrect, 4 essais restants », une
adresse sans compte répond « code expiré ». La demande, elle, ne révèle rien (TA-CNX-01).

Ce n'est pas propre à ce lot : la même mesure donne le même résultat sur « mot de passe oublié »,
en place depuis des mois. Le refermer oblige à choisir entre **mentir** à un membre dont le code a
expiré et **émettre un leurre** pour les adresses sans compte : un arbitrage qui concerne les cinq
parcours à code, donc une décision à prendre avant d'écrire. L'écart est épinglé par une fiche qui
porte **l'attendu correct**, pour qu'il devienne visible le jour où il est corrigé.

## Ce que ce lot ne change pas

- **Rien à l'écran** : les écrans et l'intégration au formulaire de connexion viennent dans les PR
  suivantes. Le mot de passe restera la soumission par défaut — en faire le défaut enverrait un
  e-mail à chaque faute de frappe.
- **Aucun captcha** : le coût réel d'un abus est l'e-mail, déjà borné par adresse et désormais par
  réseau.
- **Aucune élévation de droits** : un geste sensible (export de données, suppression du compte,
  changement de mot de passe) redemandera toujours sa propre confirmation.

---

# D159 — Ce que Yamba promet, et ce qu'il ne promet pas (énumération des comptes) — 02/12/2026

## Le besoin

En éprouvant la connexion par code (D158), une question : **peut-on, de l'extérieur,
apprendre qu'une adresse e-mail a un compte Yamba ?** La réponse mesurée est **oui**, et
elle ne vient pas du nouveau parcours : elle vient de l'inscription.

| Ce qu'on fait | Ce qu'on apprend |
|---|---|
| Créer un compte avec une adresse déjà prise | « cette adresse a déjà un compte » (**un seul appel**) |
| Demander un code de connexion puis saisir n'importe quoi | « code incorrect » si le compte existe, « code expiré » sinon (**deux appels**) |

La deuxième fuite pouvait se fermer. La première, non — et la fermer à moitié n'aurait rien
protégé, puisqu'il suffit d'emprunter l'autre chemin, **vingt-trois fois plus rapide**.

## La décision, en une phrase

**Yamba n'écrit pas qu'il cache l'existence d'un compte, parce qu'il ne peut pas le tenir —
mais aucune de ses routes n'envoie d'e-mail à quelqu'un pour satisfaire la curiosité d'un
autre.**

## Les règles

| | Règle |
|---|---|
| **RG-ENU-01** | **Non-objectif assumé** : Yamba ne garantit pas qu'on ne puisse pas apprendre qu'une adresse a un compte. Cette limite est écrite, pas supposée. |
| **RG-ENU-02** | L'inscription **dit** qu'une adresse est déjà prise. Taire cette information laisserait son propriétaire — qui est presque toujours la personne qui la tape — devant un écran de saisie sans code à taper. |
| **RG-ENU-03** | En revanche, **toute route qui envoie un e-mail à un tiers répond la même chose, dans le même temps, que l'adresse ait un compte ou non** : même message, même date d'expiration, même durée. On ne fait pas partir un e-mail chez autrui pour apprendre quelque chose. |
| **RG-ENU-04** | Le nombre d'e-mails qu'un même réseau peut faire envoyer est **borné** (20/h). Ce plafond borne les **e-mails**, pas la connaissance. |
| **RG-ENU-05** | **Aucun plafond réseau sur l'inscription.** Un tel plafond, mesuré, bloquait aussi les inscriptions légitimes du même réseau — or un opérateur mobile place des milliers d'abonnés derrière une seule adresse. Empêcher un opérateur entier de créer des comptes coûte plus cher que la fuite. |
| **RG-ENU-06** | Un refus de code reste un refus **de code** : il ne dit jamais « compte introuvable », ne renvoie aucun identifiant et ne cite pas l'adresse. |

## Tests d'acceptation

| | Ce qui est vérifié | Attendu |
|---|---|---|
| **TA-ENU-01** | Demande de code, adresse connue / inconnue | Réponses **identiques** au caractère près |
| **TA-ENU-02** | Saisie d'un code sur une adresse sans compte | « code expiré » — jamais « compte introuvable », jamais l'adresse citée |
| **TA-ENU-03** | 21 demandes de code depuis un même réseau | Les 20 premières passent, la 21ᵉ est refusée |
| **TA-ENU-04** | Une demande depuis un **autre** réseau au même moment | Acceptée |
| **TA-ENU-05** | 21 inscriptions depuis un même réseau | **Toutes traitées** : aucun plafond réseau sur l'inscription |

## Dette nommée, assumée

Un membre peut **couper son profil public** (son profil n'est alors plus visible). Pour
lui, l'inscription révèle quand même qu'il a un compte : *l'énumération n'est pas
inoffensive, elle est seulement indissimulable à un coût acceptable.* C'est écrit ici pour
qu'on ne le découvre pas ailleurs.

## Ce que ce lot ne change pas

- **Rien à l'écran.** Le message « un compte existe déjà avec cette adresse » reste, et
  c'est délibéré : il sert la personne qui a oublié son compte.
- **Aucun mécanisme ajouté** : le leurre a été refusé, le plafond d'inscription écrit puis
  retiré après mesure.

---

# D160 — L'e-mail qui porte un code de sécurité — 02/12/2026

## Le besoin

Yamba envoie un code à six chiffres dans **cinq** situations : activer un compte,
réinitialiser un mot de passe, confirmer une action sensible, confirmer une nouvelle
adresse, et désormais se connecter sans mot de passe.

Dans les cinq, le geste du membre est le même et il est minuscule : **recopier six
chiffres**. L'e-mail doit donc se laisser dépouiller, pas se laisser lire.

Or, mesuré sur les dix e-mails (cinq × deux langues) : **aucun** ne montrait le code dans
son objet, **sept** répétaient l'objet mot pour mot dans la ligne d'aperçu, et **tous les
dix** annonçaient une expiration qui devenait fausse pendant qu'on la lisait.

## Les règles

| | Règle |
|---|---|
| **RG-MAIL-01** | Un e-mail qui porte un code **commence son objet par ce code** : `442143 — ton code de connexion Yamba`. Le membre le lit depuis sa liste de messages, sans ouvrir. |
| **RG-MAIL-02** | Le code apparaît **une seule fois** dans l'objet, et **en tête** : les listes et les notifications coupent la fin. |
| **RG-MAIL-03** | La règle vaut pour **les cinq** situations, pas seulement la connexion. Un même geste se présente de la même façon. |
| **RG-MAIL-04** | La **ligne d'aperçu ne répète pas l'objet** : elle dit à quoi sert le code et combien de temps il vaut. |
| **RG-MAIL-05** | La durée est une **propriété du code** (« ce code est valable 10 minutes »), jamais un compte à rebours (« expire dans 10 minutes »), qui devient faux dès qu'on tarde à ouvrir l'e-mail. |
| **RG-MAIL-06** | **Aucune heure absolue** n'est annoncée : Yamba ne connaît pas le fuseau horaire de ses membres, et la langue ne le donne pas. Le décompte exact est **à l'écran**, pas dans l'e-mail. |
| **RG-MAIL-07** | L'encadré d'alerte ne porte **qu'une seule idée** : que faire si la demande ne vient pas de toi. |
| **RG-MAIL-08** | Le code reste **copiable d'un seul bloc** : l'espacement des chiffres est typographique, et le texte copié ne contient pas d'espaces. |

## Tests d'acceptation

| | Ce qui est vérifié | Attendu |
|---|---|---|
| **TA-MAIL-01** | Objet des 10 e-mails (5 × 2 langues) | Commence par le code, qui n'y figure qu'une fois |
| **TA-MAIL-02** | Ligne d'aperçu des 10 | Ne reprend pas l'objet, et dit à quoi sert le code |
| **TA-MAIL-03** | Texte complet des 10 | Aucune formule « expire dans … » / « expires in … » |
| **TA-MAIL-04** | Texte complet des 10 | Aucune heure (`11:45`, `11h45`), aucun fuseau |
| **TA-MAIL-05** | Encadré d'alerte des 10 | Une seule phrase, qui commence par « Si tu n'es pas… » / « If you did not… » |
| **TA-MAIL-06** | Ligne sous le code | Présente, et placée entre le code et l'encadré |
| **TA-MAIL-07** | Code copié depuis l'e-mail | `442143`, sans espaces |
| **TA-MAIL-08** | Ajout d'une sixième situation | Elle entre **automatiquement** dans la vérification |

## Ce que ce lot ne change pas

- **Le code lui-même**, sa durée de dix minutes, le barème d'essais et les plafonds d'envoi.
- **Les e-mails sans code** : six de leurs lignes d'aperçu répètent encore leur objet. La
  règle vaut pour eux aussi, mais le lot ne traite que les e-mails porteurs d'un code.

---

# D158 PR 3 — Se connecter par code sur le téléphone — 03/12/2026

## Le besoin

Le serveur sait depuis la PR 1 envoyer et vérifier un code de connexion. Sur le téléphone,
rien ne l'appelait : le membre qui ne se souvient pas de son mot de passe devait encore
passer par « mot de passe oublié », saisir un code, **puis choisir un nouveau mot de passe**
qu'il oubliera peut-être aussi.

## Les règles

| | Règle |
|---|---|
| **RG-CNXM-01** | Sur l'écran du mot de passe, un geste propose **« Recevoir un code par e-mail »**. Ce n'est **pas** le bouton principal : le mot de passe reste la soumission, sinon un e-mail partirait à chaque faute de frappe. |
| **RG-CNXM-02** | Le parcours avance vers l'écran de saisie **que l'adresse ait un compte ou non** : s'arrêter avant révélerait l'existence du compte. |
| **RG-CNXM-03** | L'écran de saisie est **celui que le membre connaît déjà** (inscription, mot de passe oublié) : mêmes six cases, mêmes compteurs, même « Renvoyer le code ». |
| **RG-CNXM-04** | Le compte à rebours suit l'échéance **décidée par le serveur**. Un téléphone dont l'horloge est décalée n'affiche pas une durée fausse, et un renvoi **remplace** l'échéance. |
| **RG-CNXM-05** | « Rester connecté », coché à l'étape précédente, **suit** le membre jusqu'à la connexion par code : il n'a pas à le redire. |
| **RG-CNXM-06** | Un **compte suspendu** sort du parcours avec une phrase qui l'explique, et un geste pour revenir à la connexion. Retaper un code devant un compte suspendu est une impasse. |
| **RG-CNXM-07** | Un refus **réseau** (trop de demandes depuis ce réseau) dit que c'est le réseau, pas le compte ni le code. |
| **RG-CNXM-08** | **Aucun identifiant technique n'est jamais affiché.** Un refus hors de la liste connue devient une phrase générique qui propose le mot de passe. |
| **RG-CNXM-09** | Une fois le code validé, la session est **exactement** celle d'une connexion par mot de passe : même durée, même liste d'appareils, même e-mail de nouvelle connexion. |

## Tests d'acceptation

| | Ce qui est vérifié | Attendu |
|---|---|---|
| **TA-CNXM-01** | Les trois appels du téléphone | Ce sont les trois routes que le serveur monte, pas une de plus |
| **TA-CNXM-02** | Demande de code sur une adresse sans compte | L'écran de saisie s'ouvre quand même |
| **TA-CNXM-03** | Code validé | Session ouverte comme par mot de passe ; la feuille d'authentification se referme |
| **TA-CNXM-04** | Code faux, invalidé, expiré, verrouillé | Dits par l'écran de saisie partagé, avec essais restants et compte à rebours |
| **TA-CNXM-05** | Compte suspendu | Écran de sortie avec le motif et un retour à la connexion ; aucune session |
| **TA-CNXM-06** | Refus inconnu du téléphone | Phrase générique, **jamais** le code technique |
| **TA-CNXM-07** | Renvoi du code | Le compte à rebours repart sur la **nouvelle** échéance |
| **TA-CNXM-08** | Double appui sur « Recevoir un code » | Un seul e-mail part |
| **TA-CNXM-09** | Les textes de l'écran, en français et en anglais | Tous présents, aucune clé affichée à la place d'une phrase |

## Ce que ce lot ne change pas

- **L'écran de saisie du code** : c'est celui qui existait, à l'identique.
- **La place du geste parmi les alternatives** : la PR 5 l'arbitrera (le code e-mail premier
  parmi les alternatives, la clé d'accès restant le chemin rapide).
- **Le site** : la PR 4.

---

# D158 PR 4 — Se connecter par code sur le site — 03/12/2026

## Le besoin

Le téléphone sait le faire depuis la PR 3 ; le site, non. Or c'est sur le site que le
membre se connecte quand il a oublié son mot de passe depuis son ordinateur.

## Les règles

| | Règle |
|---|---|
| **RG-CNXW-01** | Sur l'étape « mot de passe », un geste propose **« Recevoir un code par e-mail »** — **sous** le bouton de connexion, jamais à sa place. |
| **RG-CNXW-02** | Le parcours avance vers la saisie **que l'adresse ait un compte ou non**. |
| **RG-CNXW-03** | L'écran de saisie est **celui que le membre connaît déjà** (activation, mot de passe oublié) : mêmes six cases, même « Renvoyer », même « Ouvrir ma boîte mail ». |
| **RG-CNXW-04** | Son titre est **celui du parcours** — « Saisis ton code de connexion » — et **le même mot pour mot que sur le téléphone**. |
| **RG-CNXW-05** | Le compte à rebours suit l'échéance **du serveur**, et un renvoi la remplace. |
| **RG-CNXW-06** | Un **compte suspendu** ramène à l'étape mot de passe **en disant pourquoi** ; aucune session n'est ouverte. |
| **RG-CNXW-07** | Un refus **réseau** dit que c'est le réseau. Un refus inconnu devient une phrase générique — **jamais un identifiant technique**. |
| **RG-CNXW-08** | Dans la fenêtre « ta session a expiré », le geste **n'est pas proposé** : l'écran de saisie est une page, et en faire une seconde version compacte créerait une deuxième interface à maintenir. Le chemin reste ouvert depuis la page de connexion. |
| **RG-CNXW-09** | Une fois le code validé, la session est **exactement** celle d'une connexion par mot de passe. |

## Tests d'acceptation

| | Ce qui est vérifié | Attendu |
|---|---|---|
| **TA-CNXW-01** | Le geste sur l'étape mot de passe | Présent, sous le bouton, et il n'est pas la soumission |
| **TA-CNXW-02** | Le titre de l'écran de code, FR et EN | Identique **mot pour mot** à celui du téléphone |
| **TA-CNXW-03** | Le libellé du geste et le refus réseau, FR et EN | Identiques des deux côtés |
| **TA-CNXW-04** | Les trois routes appelées | Montées par le serveur, appelées par **les deux** fronts |
| **TA-CNXW-05** | Compte suspendu | Retour à l'étape mot de passe avec le motif |
| **TA-CNXW-06** | Refus inconnu | Phrase générique |
| **TA-CNXW-07** | Fenêtre « session expirée » | Le geste n'y est pas proposé |

## Ce que ce lot ne change pas

- **Les deux parcours de code existants** (activation, mot de passe oublié) : ils gardent
  leur titre d'origine — la nouveauté est **optionnelle**.
- **La place du geste parmi les alternatives** : PR 5.

---

# D161 — Où le membre trouve « se connecter par code », et quand on lui propose le verrou — 03/12/2026

## Le besoin

Le parcours existe (PR 1 à 4) ; il fallait décider **où** le membre le rencontre. Et le
décider explicitement, parce qu'un écran de connexion est l'endroit où une seconde perdue
se paie à chaque visite.

## Les règles

| | Règle |
|---|---|
| **RG-PLACE-01** | Le bouton principal de l'étape « adresse » mène **toujours au mot de passe**. C'est le chemin le plus court : trois secondes avec un gestionnaire de mots de passe, contre une trentaine pour aller chercher un code. |
| **RG-PLACE-02** | **« Recevoir un code par e-mail » est la première alternative**, juste après la clé d'accès là où elle existe, et **avant** le mot de passe et les fournisseurs tiers. |
| **RG-PLACE-03** | Demander un code passe par **la même confirmation d'adresse** que le reste du parcours : une faute de frappe enverrait un code qui ne viendrait jamais, et personne ne saurait pourquoi. |
| **RG-PLACE-04** | Le geste est **inactif tant que l'adresse n'est pas valide** — un bouton qui ne peut mener qu'à une erreur est un bouton qui ment. |
| **RG-PLACE-05** | Le geste reste aussi disponible **sous le bouton de l'écran mot de passe**, pour qui est déjà là et ne se souvient de rien. |
| **RG-PLACE-06** | Après une connexion par code réussie **sur le téléphone**, l'application propose d'activer le **verrou biométrique** — c'est le moment où son intérêt est évident. |
| **RG-PLACE-07** | Cette proposition n'apparaît que si l'appareil en est **capable** et si le verrou **n'est pas déjà posé**. |
| **RG-PLACE-08** | Elle est faite **une seule fois par appareil**. Un refus est définitif : le verrou reste offert en permanence dans **Paramètres → Sécurité**. |
| **RG-PLACE-09** | **Sur le site, aucune proposition de clé d'accès** après ce parcours : en enregistrer une demande une confirmation de sécurité que cette porte d'entrée n'ouvre pas — on renverrait le membre redemander un code. |

## Tests d'acceptation

| | Ce qui est vérifié | Attendu |
|---|---|---|
| **TA-PLACE-01** | Le bouton principal, adresse confirmée | Mène à l'écran mot de passe |
| **TA-PLACE-02** | L'ordre des alternatives, sur les deux fronts | Le code **avant** le mot de passe |
| **TA-PLACE-03** | Le geste « code », adresse vide ou invalide | **Inactif** |
| **TA-PLACE-04** | Le geste « code », adresse valide | Ouvre la confirmation d'adresse, **n'envoie rien encore** |
| **TA-PLACE-05** | Confirmation acceptée | Le code part, l'écran de saisie s'ouvre |
| **TA-PLACE-06** | Connexion par code sur un appareil **apte**, verrou absent, première fois | La proposition s'affiche |
| **TA-PLACE-07** | Appareil sans biométrie / verrou déjà posé / déjà demandé | **Aucune** proposition |
| **TA-PLACE-08** | Proposition refusée, puis nouvelle connexion par code | **Plus jamais** proposée |
| **TA-PLACE-09** | Les deux gestes de la proposition | Referment le parcours : aucun cul-de-sac |

## Ce que ce lot ne change pas

- **Le parcours lui-même** (PR 1 à 4) : routes, écrans, e-mail, refus.
- **La redondance apparente** entre « Continuer » et « Continuer avec e-mail et mot de
  passe » : elle n'en est une que lorsque l'adresse est valide — sinon, c'est la seule issue
  vers l'écran mot de passe.

---

# Correctif — Le verrou qu'on croyait avoir activé (#484) — 03/12/2026

## Le besoin

La proposition d'activer le verrou biométrique après une connexion par code (D161) refermait
l'écran **quoi qu'il arrive**. Sur un iPhone réel : le membre tape « Activer le verrou »,
aucun geste ne lui est demandé, l'écran se ferme — **et il repart en croyant son téléphone
protégé**. Un membre qui croit un verrou posé ne le posera jamais.

## Les règles

| | Règle |
|---|---|
| **RG-VERR-01** | L'écran ne se referme **que** si le verrou a réellement été enregistré. Un échec **garde le membre sur place**. |
| **RG-VERR-02** | Un échec est **dit**, en français clair, sans code technique. |
| **RG-VERR-03** | Si le geste **peut** aboutir (annulé, non reconnu, biométrie momentanément bloquée), le membre peut **réessayer** sur place. |
| **RG-VERR-04** | Si l'appareil **ne peut pas** poser ce verrou, le geste n'est **plus proposé** : il ne reste que « Plus tard ». Reproposer serait mentir une seconde fois. |
| **RG-VERR-05** | Dans tous les cas, le verrou reste offert en permanence dans **Paramètres → Sécurité** — et le message le dit. |
| **RG-VERR-06** | Un motif d'échec **inconnu** est traité comme « réessayable » : on laisse la main au membre plutôt que de fermer la porte. |

## Tests d'acceptation

| | Ce qui est vérifié | Attendu |
|---|---|---|
| **TA-VERR-01** | Armement réussi | L'écran se referme, le verrou est actif |
| **TA-VERR-02** | Geste annulé par le membre | On **reste**, le message « tu peux réessayer » s'affiche, le bouton revient |
| **TA-VERR-03** | Appareil sans biométrie utilisable | On **reste**, le message « cet appareil n'a pas pu » s'affiche, **plus de bouton d'activation** |
| **TA-VERR-04** | Motif inconnu | Traité comme réessayable |
| **TA-VERR-05** | Les deux messages | Présents en **français et en anglais** |

## Ce que ce lot ne change pas

- **La décision de proposer** (D161) : moment, conditions, une seule fois par appareil.
- **Le verrou lui-même** (D154, D156) et la porte des Paramètres.

---

# D163 — Le carrefour de l'Activité, et deux onglets qui ne se rechargeaient pas (#485) — 03/12/2026

## Le besoin

Deux retours de recette sur iPhone, et un troisième point de forme :

> « l'ajout au favori ne fonctionne toujours pas, le voyage ne s'ajoute pas »
> « j'ai ajouté un voyage voiture mais le décompte Voiture est toujours à 0 »
> « l'écran Activité n'a pas encore été traité »

Les deux premiers n'étaient **pas** des défauts de serveur : la donnée était écrite et
servie correctement. L'application **ne redemandait rien** en revenant sur l'onglet.

## Les règles

| | Règle |
|---|---|
| **RG-FOCUS-01** | Un onglet qui affiche des données du serveur les **redemande chaque fois qu'on y revient**, pas seulement à la première ouverture. |
| **RG-FOCUS-02** | L'accueil ne redemande **que ses compteurs** (filtres), jamais la liste de résultats : la relancer ferait clignoter un écran qu'on vient de quitter. |
| **RG-FOCUS-03** | Les favoris redemandent la liste complète : c'est elle qui a changé. |
| **RG-ACTI-01** | L'écran Activité présente **deux blocs** : ① ce qui t'attend (des gestes à faire), ② les portes (mes trajets, demandes reçues, mes envois). |
| **RG-ACTI-02** | Le bloc « ce qui t'attend » **disparaît** quand il n'y a rien à faire. Un bandeau « 0 » posé en permanence n'est pas un signal. |
| **RG-ACTI-03** | Un compteur ne s'affiche **qu'à partir de un** (règle reprise, inchangée). |
| **RG-ACTI-04** | L'invitation à publier reste une **carte** mise en avant, pas une rangée de liste : c'est une proposition, pas une destination. |
| **RG-ACTI-05** | Les destinations, leur ordre et les règles d'apparition sont **inchangés** : ce lot ne touche que la forme. |
| **RG-ACTI-06** | L'application ne demande **aucune permission micro** : rien n'y enregistre de son. |

## Tests d'acceptation

| | Ce qui est vérifié | Attendu |
|---|---|---|
| **TA-FOCUS-01** | Ajouter un favori, revenir sur l'onglet Favoris | Le voyage **apparaît** |
| **TA-FOCUS-02** | Publier un trajet voiture, revenir sur l'accueil | Le compteur « Voiture » **s'incrémente** |
| **TA-FOCUS-03** | Revenir sur l'accueil avec des résultats affichés | Les résultats **ne clignotent pas**, seuls les compteurs se rafraîchissent |
| **TA-FOCUS-04** | Tout onglet appelant l'API | Le fait **au focus** (balayage automatique de tous les onglets) |
| **TA-ACTI-01** | Aucun geste en attente | La section d'attente **est absente** |
| **TA-ACTI-02** | Les cinq gestes en attente | Mènent aux mêmes destinations qu'avant |
| **TA-ACTI-03** | Un compteur à zéro | **Rien ne s'affiche** |
| **TA-ACTI-04** | La porte « mes envois » | Ouverte à **tout le monde**, voyageur ou non |

## Ce que ce lot ne change pas

- **Aucune destination, aucun ordre, aucun compteur, aucune règle de disparition.**
- **La recherche** et sa mémoire d'écran (le retour aux résultats reste ce qu'il était).

---

# D162 — Une réussite se fête à l'échelle de l'écran (#486) — 03/12/2026

## Le besoin

> « pas de vibration non plus ; au-delà de la vibration, je veux un effet visuel comme des
> pastilles, rayon de soleil, à l'image de l'effet neige qu'on a souvent pendant Noël »

Le moment de réussite existait depuis D152, mais à l'échelle d'une coche de 64 px : sur un
vrai téléphone, le verdict a été « **pas d'effet** ». En cherchant pourquoi, on a trouvé un
cas où **rien ne partait du tout** — et où la coche elle-même restait rabougrie.

## Les règles

| | Règle |
|---|---|
| **RG-FETE-01** | Publier un trajet déclenche une **volée de pastilles** aux deux couleurs de la marque, à l'échelle de l'écran, pendant **1,8 s**. Au-delà de deux secondes, une fête devient une attente. |
| **RG-FETE-02** | **« Réduire les animations » coupe la volée entièrement** : elle ne porte aucune information. |
| **RG-FETE-03** | **La marque de réussite, elle, reste toujours** — et à sa taille **finie**, même quand le réglage d'accessibilité n'a pas pu être lu. Ce qui informe ne dépend jamais d'une lecture qui a échoué. |
| **RG-FETE-04** | Tant que le réglage est **inconnu**, aucune animation ne part : un mouvement déclenché puis regretté ne se rattrape pas. |
| **RG-FETE-05** | La vibration **ne suit pas** ce réglage : une vibration n'est pas un mouvement (règle reprise de D152). |
| **RG-FETE-06** | L'effet est **invisible aux lecteurs d'écran** et **inerte au toucher** : il ne vole aucun geste et n'allonge aucune liste. |
| **RG-FETE-07** | La fête est réservée à la **publication d'un trajet** (portée de D152, inchangée). |

## Tests d'acceptation

| | Ce qui est vérifié | Attendu |
|---|---|---|
| **TA-FETE-01** | Publication réussie, animations permises | Marque + vibration + volée de pastilles |
| **TA-FETE-02** | « Réduire les animations » actif | Marque posée **finie** + vibration, **aucune pastille** |
| **TA-FETE-03** | Réglage illisible (lecture en échec) | Marque posée **finie**, aucune animation — **rien de rabougri** |
| **TA-FETE-04** | Deux affichages successifs | **La même** volée (aucun saut, aucune téléportation) |
| **TA-FETE-05** | La volée | S'ouvre **des deux côtés**, monte puis retombe, tourne dans les deux sens |
| **TA-FETE-06** | Un toucher pendant l'effet | Atteint l'écran, pas une pastille |

## Ce que ce lot ne change pas

- **Le parcours de publication** : aucune étape, aucun appel, aucun libellé.
- **La portée du moment de réussite** : toujours la seule publication d'un trajet.

---

# D164 — Une seule sortie, un compte qui s'entend — 03/12/2026

## Le besoin

Dans le tunnel de réservation sur téléphone, l'en-tête portait **deux boutons côte à côte**
— une flèche « Retour » et une croix « Fermer » — qui faisaient **exactement la même
chose** : quitter la réservation. Un Expéditeur à l'étape 3 qui voulait revenir d'un pas
perdait son brouillon.

Et le fil des étapes était dit **trois fois à l'œil** (quatre pastilles numérotées, puis
« Colis · étape 1 sur 4 ») alors qu'il n'était dit **nulle part** à qui n'y voit pas : une
pastille colorée n'annonce rien.

## Les règles

| | Règle |
|---|---|
| **RG-TUNNEL-01** | L'en-tête de la réservation porte **une seule sortie** : fermer la réservation. |
| **RG-TUNNEL-02** | **Revenir d'une étape** se fait par le bouton de la barre basse, présent dès l'étape 2. |
| **RG-TUNNEL-03** | Un contrôle porte le nom de ce qu'il fait : deux noms différents n'ont jamais le même effet. |
| **RG-TUNNEL-04** | L'écran affiche le **nom** de l'étape en cours ; le **compte** (« étape 1 sur 4 ») est annoncé aux lecteurs d'écran, sur **les deux fronts**. |
| **RG-TUNNEL-05** | Les pastilles numérotées sont **décoratives** : elles répètent le compte, elles ne l'ajoutent pas. |
| **RG-TUNNEL-06** | Les quatre étapes et leur ordre ont **une seule source** : les deux fronts ne peuvent pas diverger. |

## Tests d'acceptation

| | Ce qui est vérifié | Attendu |
|---|---|---|
| **TA-TUNNEL-01** | L'en-tête, sur téléphone | **Un** seul bouton : fermer |
| **TA-TUNNEL-02** | Étape 2, 3 ou 4 | Le retour d'étape est **dans la barre basse** |
| **TA-TUNNEL-03** | Étape 1 | Aucun retour d'étape (il n'y a rien derrière) ; la sortie reste disponible |
| **TA-TUNNEL-04** | Un lecteur d'écran sur le pas-à-pas, **web et téléphone** | Entend « Colis, étape 1 sur 4 » |
| **TA-TUNNEL-05** | Le même pas-à-pas à l'œil | Lit **« Colis »**, une seule fois |
| **TA-TUNNEL-06** | Un numéro d'étape hors plage | Affiche la première étape, **jamais** un libellé technique |

## Ce que ce lot ne change pas

- **Aucune étape, aucun ordre, aucun champ, aucun prix** : seules l'en-tête et l'annonce du
  pas-à-pas bougent.
- **La demande de confirmation avant de quitter** (le brouillon n'est jamais jeté en
  silence) reste ce qu'elle était.
- **La branche `feat/web-booking-colis` du 17/10 n'est pas fusionnée** : cinq de ses sept
  points ont été refaits autrement depuis, et un sixième serait devenu une régression.

# D165 — Un code parti, ou pas de code du tout — 03/12/2026

## Le besoin

Les cinq parcours de Yamba qui envoient un code à six chiffres par e-mail — inscription,
mot de passe oublié, fenêtre sudo, changement d'adresse, connexion par code — partagent un
seul moteur. Quand le fournisseur d'e-mail tombe, **rien n'arrive dans la boîte du membre**,
et c'est normal : une panne est une panne.

Ce qui n'était pas normal, c'est ce que Yamba faisait **ensuite**. Le code inexistant était
quand même enregistré, le membre se voyait interdire d'en redemander un pendant une minute,
son quota horaire était consommé, et au bout de six tentatives infructueuses il récoltait
**une heure d'interdiction complète** — pour une panne dont il n'était pas l'auteur et dont
rien ne lui disait un mot. L'écran, lui, affichait soit une phrase anglaise, soit
« une erreur est survenue » : dans les deux cas, le membre allait surveiller une boîte où
rien n'arriverait jamais.

## Les règles

- **RG-OTP-10 — Un code qui n'est pas parti n'existe pas.** Si l'envoi de l'e-mail échoue,
  Yamba n'enregistre **aucune** trace de ce code : ni le code lui-même, ni le délai d'attente
  entre deux demandes, ni l'avancement du quota horaire. L'état du membre est exactement
  celui d'avant sa demande.
- **RG-OTP-11 — Une panne d'envoi se dit, et elle se dit en entier.** Le membre apprend deux
  choses : **aucun code n'est en route** (il n'a donc pas à attendre) et **il peut réessayer
  tout de suite** (aucun délai ne lui a été appliqué). La phrase est dans la langue de son
  interface, jamais celle du serveur, et ne montre jamais d'identifiant technique.
- **RG-OTP-12 — Le quota horaire compte des codes envoyés, pas des tentatives.** Les six
  demandes par heure se comptent sur les codes réellement partis. Une panne du fournisseur ne
  consomme donc rien, et ne peut pas conduire au verrou d'une heure.
- **RG-OTP-13 — Une panne ne révèle jamais l'existence d'un compte.** Les parcours discrets
  (« mot de passe oublié », connexion par code) répondent la même chose qu'une adresse sans
  compte, panne ou non. *La présence d'un champ dans une réponse est un canal d'information
  autant que sa valeur.*
- **RG-OTP-14 — La connexion par code garde son propre barème.** Elle n'est pas soumise au
  quota plat des quatre autres parcours : une porte d'entrée se tient avec un barème
  croissant, qui lui est propre.

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | L'envoi échoue, sur chacun des cinq parcours | Aucune clé n'est écrite ; le refus porte 503 et le code `OTP_SEND_FAILED` |
| 2 | Six inscriptions d'affilée pendant une panne | **Six refus identiques**, aucun verrou d'une heure, aucun quota consommé |
| 3 | L'envoi réussit | Le code est enregistré (empreint), le délai de 60 s est posé, le quota avance de 1 |
| 4 | L'envoi échoue sur « mot de passe oublié » | La réponse reste **indistinguable** de celle d'une adresse inconnue (200) |
| 5 | L'écran reçoit le refus, en français puis en anglais | La phrase nomme l'absence de code et l'invitation à réessayer, dans la langue lue |
| 6 | La connexion par code envoie un code | Aucun compteur « quota plat » n'est écrit pour ce parcours |

**Vérifié sur la pile réelle** : sept inscriptions avec un SMTP mort → sept refus identiques
et **une** seule clé Redis restante (l'inscription en attente, qui expire seule en 30 min),
contre **trois** clés et un verrou d'une heure avant le lot.

## Ce que ce lot ne change pas

- **Aucun barème, aucun plafond, aucune durée** : six demandes par heure, 60 s entre deux
  codes, dix minutes de validité, une heure de verrou anti-spam — tout reste identique. Seul
  change **ce qui déclenche le décompte**.
- **La discrétion des parcours sans révélation** reste entière, y compris pendant une panne.
- **Le code lui-même ne touche jamais Redis en clair** (D157) : seule son empreinte y entre.

# D166 — Jamais l'anglais du serveur — 03/12/2026

## Le besoin

L'API de Yamba parle anglais, et c'est volontaire : c'est une surface publique. Les écrans,
eux, parlent la langue du membre. Entre les deux, une règle : le front lit le **code** du
refus et construit sa propre phrase.

Elle n'était pas appliquée. Vingt-et-un endroits — dix-huit sur le site, trois sur le
téléphone — affichaient la phrase anglaise du serveur telle quelle. Un membre français qui
demandait un code de sécurité trop vite lisait « Please wait 1 minute before requesting a new
OTP! » ; un champ oublié rendait « Email and password are required! » ; une session morte,
« Unauthorized! Token missing. ».

Le pire atterrissait sur la **porte de sécurité** du compte, celle qui garde le changement de
mot de passe, le changement d'adresse et la suppression du compte.

## Les règles

- **RG-WEB-324 — Un refus se dit dans la langue de celui qui le lit.** Le front ne montre
  jamais le message de l'API. Il lit le code du refus et rend sa propre phrase.
- **RG-WEB-325 — Un code que le front ne connaît pas ne s'affiche pas.** Il retombe sur la
  phrase générique de l'écran. Montrer un identifiant technique à un membre n'est pas une
  information, c'est une fuite.
- **RG-WEB-326 — Chaque écran garde SA phrase générique.** « Inscription impossible pour le
  moment » et « Impossible de mettre à jour ton mot de passe » ne sont pas interchangeables :
  une seule phrase pour tout le site dirait moins que chacune des leurs.
- **RG-WEB-327 — Un refus sur lequel le front AGIT ne se raconte pas.** Quand le serveur
  demande une re-vérification d'identité, l'écran de vérification s'ouvre ; aucun message
  n'apparaît à sa place.
- **RG-WEB-328 — Les quatre façons de perdre sa session disent une seule chose.** Jeton
  absent, expiré, invalide : le membre lit « reconnecte-toi », jamais la mécanique. Une
  session **fermée** depuis un autre appareil, en revanche, se distingue — c'est une
  information qu'il peut vouloir.
- **RG-WEB-329 — Les deux fronts traduisent les mêmes refus.** Une liste fermée de codes est
  un contrat : si le site en connaît quatre, le téléphone en connaît les quatre.
- **RG-MOB-163 — Le téléphone ne retombe plus sur le message du serveur.** Les trois écrans
  d'authentification rendent une phrase générique localisée quand le code leur est inconnu.

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | N'importe quel refus de l'API, en français comme en anglais | La phrase anglaise du serveur n'apparaît **jamais** |
| 2 | Un code inconnu du front | La phrase générique de l'écran ; ni l'identifiant, ni un souligné |
| 3 | Une erreur sans corps, ou qui n'est pas une erreur d'API | La générique, et rien ne casse |
| 4 | Le serveur demande une re-vérification d'identité | L'écran de vérification s'ouvre ; aucun message d'erreur |
| 5 | Jeton absent, expiré ou invalide | La même phrase dans les trois cas |
| 6 | Session fermée depuis un autre appareil | Une phrase **différente** des trois précédentes |
| 7 | Les quatre refus réellement servis par la pile | Chacun reçoit une phrase, aucune n'est en anglais |
| 8 | Un code que les deux fronts traduisent | La même appartenance aux deux listes |

**Vérifié sur la pile réelle** : les quatre corps d'erreur ont été capturés par appel au
gateway, et les fiches les rejouent tels quels — pas des exemples écrits de mémoire.

## Ce que ce lot ne change pas

- **Aucune règle serveur, aucun code, aucun statut HTTP** : le serveur dit exactement la même
  chose qu'avant. Seule change la façon dont l'écran le rapporte.
- **Les trois surfaces déjà correctes** (deal, réservation, notation) ne sont pas touchées :
  elles lisaient déjà le code contre une liste fermée.
- **Onze écrans restent à convertir** (publication de trajet, devenir Voyageur). Ils sont
  nommés un par un dans une fiche de recensement, avec leur raison — et cette fiche rougira
  dès que l'un d'eux sera corrigé sans être retiré de la liste.

# D166 bis — Ce qui manque se dit, et se dit en entier — 03/12/2026

## Le besoin

Le Voyageur qui publie un trajet remplit huit écrans : itinéraire, date, moyen de transport,
familles de colis acceptées, points de récupération et de livraison, capacité, tarif. Quand le
serveur refuse la publication, il dit précisément **lequel** de ces éléments manque.

Le site, lui, affichait « Erreur lors de la publication » — ou, pire, la phrase anglaise du
serveur. Devant un formulaire de huit écrans, un message qui ne dit pas quoi corriger n'est pas
une information : c'est un abandon préparé.

Même situation sur le dépôt du billet (document manquant, incomplet, trop lourd, plafond
atteint) et sur le parcours « devenir Voyageur » (profil incomplet, pays manquant,
présentation trop longue).

## Les règles

- **RG-WEB-330 — Un refus de publication nomme ce qui manque.** Les sept causes possibles
  donnent sept phrases différentes. Une phrase unique du genre « ton trajet est incomplet »
  est interdite : elle oblige à chercher.
- **RG-WEB-331 — Aucune phrase de refus ne contient de chiffre.** Les plafonds (taille d'un
  fichier, nombre de documents) ont leur propre domicile ; les recopier dans un message en
  ferait une seconde source qui dérive au premier réglage.
- **RG-WEB-332 — Un refus qui a une suite l'indique.** « Une réservation est encore en cours
  sur ce trajet : annule-la d'abord » — le refus nomme le geste qui débloque, jamais seulement
  l'empêchement.
- **RG-WEB-333 — Ce que le serveur sait refuser, le site sait le dire.** Tout code de refus
  émis sur les routes de publication, de documents et du parcours Voyageur a sa phrase. Un
  nouveau code côté serveur rend la vérification rouge.

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Publier un trajet sans itinéraire | « Il manque l'itinéraire : indique la ville de départ et celle d'arrivée. » |
| 2 | Publier sans date, sans transport, sans familles, sans pays, sans point de récupération, sans livraison | Six phrases **différentes**, chacune nommant son manque |
| 3 | Les sept refus de publication, comparés deux à deux | Sept textes distincts, aucun identifiant technique |
| 4 | N'importe lequel des 25 refus, en français puis en anglais | Une phrase dans la langue lue, **sans aucun chiffre** |
| 5 | Supprimer un document d'un trajet qui a une réservation vivante | La phrase nomme l'annulation à faire d'abord |
| 6 | Le serveur gagne un nouveau code de refus sur ces routes | La vérification rouge, le code nommé |

**Contre-épreuve jouée** : un code ajouté temporairement au serveur fait rougir la
vérification du site, en le nommant.

## Ce que ce lot ne change pas

- **Aucune règle serveur** : les conditions de publication, les plafonds de documents et les
  exigences du profil Voyageur sont inchangés. Seule change la façon dont le refus est dit.
- **Les phrases génériques de chaque écran** restent les leurs : « Erreur lors de la
  sauvegarde », « Erreur lors de la publication », « Erreur lors de l'ajout ». Elles ne
  servent plus que pour un code inconnu.

# D167 — La connexion sans détour (lot 1/4) — 04/12/2026

## Le besoin

Pour se connecter, un membre saisissait son adresse puis appuyait sur « Continuer ». Un écran
de confirmation lui demandait si c'était bien son adresse. Il confirmait, et arrivait sur
l'écran du mot de passe.

Or ce même écran était atteignable par le bouton **juste en dessous**, « Continuer avec e-mail
et mot de passe » — sans confirmation. Deux boutons, deux comportements, une seule
destination : un clic et une hésitation pour rien.

Et sur le téléphone, le champ e-mail n'avait **aucun libellé** : seulement un texte d'exemple,
qui disparaît dès la première lettre tapée.

## Les règles

- **RG-WEB-334 — La page de connexion propose ses portes par leur nom.** Quatre options
  nommées (mot de passe, code par e-mail, Apple sur iPhone, Google) et aucun bouton
  « Continuer » dont la destination se devine.
- **RG-WEB-335 — Aucun écran de confirmation d'adresse avant le mot de passe.** Le refus
  arrive en une fraction de seconde et l'adresse reste à l'écran : la faute de frappe se voit
  d'elle-même.
- **RG-WEB-336 — Mais l'adresse est vérifiable avant d'attendre un code.** L'écran de saisie
  du code affiche l'adresse en évidence avec une sortie. Yamba ne dit jamais si un compte
  existe : une faute de frappe produirait sinon un code que personne n'attend, en silence.
- **RG-WEB-337 — Une option e-mail choisie avec une adresse vide ou invalide ne navigue
  pas.** Elle affiche la raison sous le champ **et rend le focus au champ**. Les boutons ne
  sont plus grisés : un bouton éteint ne dit pas pourquoi.
- **RG-WEB-338 — Le mot de passe est la porte recommandée**, et la touche « Entrée » dans le
  champ le déclenche. Trois secondes avec un gestionnaire de mots de passe contre une
  trentaine pour un code reçu par e-mail.
- **RG-WEB-339 — Apple, Google et la clé d'accès sont sous un séparateur « ou ».** Ils n'ont
  pas besoin de l'adresse saisie, et la séparation visuelle le dit : on choisit **une** de ces
  voies, pas deux.
- **RG-MOB-164 — Le champ e-mail porte un libellé visible**, le même que la page
  d'inscription, et il reste lisible pendant la saisie.

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Ouvrir la page de connexion | Un libellé « E-mail », quatre portes nommées, **aucun bouton « Continuer » seul** |
| 2 | Choisir une option e-mail avec le champ **vide** | Pas de navigation, un message sous le champ, le focus dans le champ |
| 3 | Idem avec une adresse **invalide** | Même refus, et le message n'est pas le même |
| 4 | Adresse valide + « Continuer avec e-mail et mot de passe » | L'écran mot de passe, **sans écran de confirmation**, l'adresse reportée et modifiable |
| 5 | Appuyer sur « Entrée » dans le champ | Même résultat que la porte recommandée |
| 6 | Adresse valide + « Recevoir un code par e-mail » | Le code part à l'adresse saisie, sans la redemander |
| 7 | Revenir en arrière depuis l'écran mot de passe | L'adresse saisie est conservée |
| 8 | Lire l'ordre des éléments | Champ, deux portes e-mail, « ou », puis les autres voies |

**Vérifié sur la pile de développement** : la page servie contient le libellé, les deux portes
nommées et le séparateur ; elle ne contient **ni** « Continuer » seul **ni** la phrase de
confirmation.

## Ce que ce lot ne change pas

- **Aucune règle serveur, aucune route.** `/login`, l'écran mot de passe et l'écran code sont
  les mêmes adresses qu'avant — la confirmation n'avait jamais été une page, c'était une
  fenêtre.
- **La discrétion reste entière** : Yamba répond la même chose qu'une adresse existe ou non,
  sur les deux options e-mail.
- **Apple reste sur l'iPhone uniquement** (arbitrage), et Facebook reste sans effet sur
  Android tant que son raccordement n'existe pas.

# D167 bis — L'e-mail transmis, et reconnu comme identifiant (lot 2/4) — 04/12/2026

## Le besoin

Un membre qui a saisi son adresse arrive sur l'écran du mot de passe. L'adresse y était
**affichée** — une ligne de texte avec un lien « Modifier » qui le ramenait en arrière.

Pour l'œil, c'était propre. Pour son gestionnaire de mots de passe, l'adresse n'existait pas :
le trousseau iCloud comme celui de Google ont besoin d'un **champ** identifiant dans le même
formulaire pour reconnaître le couple adresse + mot de passe. Résultat : aucun remplissage
automatique proposé, et aucune proposition d'enregistrer le mot de passe à la première
connexion.

Et c'est un défaut que personne ne peut voir : l'écran est parfait, il ne se passe simplement
rien. Le membre retape son mot de passe à la main et en conclut que Yamba fonctionne mal avec
son trousseau.

## Les règles

- **RG-WEB-340 — L'adresse de l'écran mot de passe est un champ, jamais un texte.** Elle arrive
  pré-remplie et se corrige sur place, sans retour en arrière.
- **RG-WEB-341 — Le champ d'adresse d'une connexion ou d'une inscription s'annonce comme un
  identifiant de compte**, pas comme une adresse à saisir. C'est cette annonce qui permet au
  gestionnaire de mots de passe de proposer le couple et de proposer de l'enregistrer.
- **RG-WEB-342 — Un mot de passe à saisir et un mot de passe à créer ne s'annoncent pas
  pareil.** À la connexion, le gestionnaire propose celui qui est enregistré ; à l'inscription
  et à la réinitialisation, il propose d'en générer un fort.
- **RG-WEB-343 — « Mot de passe oublié » garde l'annonce « adresse ».** Cet écran n'a aucun mot
  de passe à apparier : l'annonce suit ce que l'écran fait, pas l'uniformité.
- **RG-WEB-344 — Un compte suspendu apprend quoi faire.** « Ton compte est suspendu. Consulte
  l'e-mail reçu ou écris au support pour contester. » — un refus qui n'indique pas le geste
  suivant est une porte sans sortie.
- **RG-MOB-165 — Les six écrans d'authentification du téléphone annoncent tous leurs champs**
  (prénom, nom, identifiant, mot de passe), et un septième écran qui l'oublierait est signalé.

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Arriver sur l'écran mot de passe depuis l'étape adresse | L'adresse est dans un **champ**, pré-remplie, modifiable |
| 2 | Corriger une lettre de l'adresse sur cet écran | Pas de retour en arrière, le mot de passe reste saisi |
| 3 | Ouvrir l'écran avec un gestionnaire de mots de passe actif | Le couple enregistré est proposé |
| 4 | Se connecter pour la première fois sur un appareil | Le gestionnaire propose d'enregistrer le mot de passe |
| 5 | S'inscrire | Le gestionnaire propose un mot de passe **fort**, pas celui déjà enregistré |
| 6 | Ouvrir « mot de passe oublié » | Le champ reste annoncé comme une adresse |
| 7 | Se connecter avec un compte suspendu | La phrase dit la suspension **et** le recours |
| 8 | Demander un code par e-mail | L'adresse est affichée en évidence, tronquée au milieu, avec une sortie |

**Vérifié dans un vrai navigateur** : les deux scénarios de la page de connexion passent. Les
échecs restants du chapitre ont **un seul motif**, vérifié : les e-mails du poste partent vers
Gmail et non vers la boîte de test locale.

## Ce que ce lot ne change pas

- **Aucune règle serveur, aucune route, aucun message d'erreur métier** — hormis la phrase du
  compte suspendu, qui gagne son recours.
- **L'écran de saisie du code était déjà conforme** : il affichait déjà l'adresse en évidence,
  tronquée au milieu, avec son lien de correction.
# D168 — Les cinq états d'un compte de versement (lot 1a/4) — 04/12/2026

## Le besoin

Un Voyageur est payé par virement sur son compte bancaire, via un compte de versement Stripe
qu'il configure une fois. Entre « pas encore configuré » et « je reçois mes virements », il y a
quatre situations intermédiaires, et Yamba n'en distinguait que deux.

Conséquence concrète : un Voyageur à qui Stripe demandait une pièce d'identité lisait
« vérification en cours ». Il attendait un verdict qui ne viendrait jamais, puisque c'est
**Stripe** qui attendait son document. Ses gains restaient bloqués sans qu'il sache pourquoi.

## Les règles

- **RG-VRS-01 — Un compte de versement a cinq états, et un seul à la fois** : non configuré ·
  formulaire non terminé · action requise · vérification en cours · actif.
- **RG-VRS-02 — Quand une pièce est demandée ET qu'une autre est en vérification, c'est
  « action requise » qui s'affiche.** Faire attendre quelqu'un dont on attend un document est
  un mensonge par omission.
- **RG-VRS-03 — Un formulaire non terminé passe avant toute demande de pièce.** Réclamer une
  pièce à quelqu'un qui n'a pas fini le formulaire qui la demande l'envoie chercher un endroit
  qu'on ne lui propose pas.
- **RG-VRS-04 — « Actif » exige les DEUX capacités** : encaisser et être versé. Encaisser sans
  pouvoir être versé n'est pas actif pour un Voyageur : son argent arriverait chez Yamba et y
  resterait.
- **RG-VRS-05 — Aucun état ne bloque la publication d'un trajet ni l'acceptation d'une
  demande.** Les fonds vont en séquestre et ne sont libérés que deux jours après la livraison :
  bloquer la publication retirerait l'offre du marché avant qu'il y ait un euro en jeu. Le
  rappel se place là où l'argent apparaît, pas là où l'offre se crée.
- **RG-VRS-06 — C'est le serveur qui dit l'état**, jamais l'écran. L'écran reçoit un mot et
  l'affiche.
- **RG-VRS-07 — Un compte refusé par Stripe affiche « action requise » et dit son motif.** Son
  geste est d'écrire au support, pas de compléter un document — un état propre lui est dû, et
  il est nommé comme reste à faire.

## Tests d'acceptation

| | Situation | État attendu |
|---|---|---|
| 1 | Aucun compte Stripe | Non configuré |
| 2 | Compte créé, formulaire non envoyé | Formulaire non terminé |
| 3 | Formulaire non envoyé **et** pièce déjà réclamée | Formulaire non terminé |
| 4 | Stripe réclame une pièce | Action requise |
| 5 | Stripe réclame **et** vérifie en même temps | **Action requise** |
| 6 | Une soumission refusée par Stripe | Action requise |
| 7 | Stripe vérifie, rien n'est réclamé | Vérification en cours |
| 8 | Encaissements actifs, versements coupés | **Pas** actif |
| 9 | Tout ouvert | Actif |
| 10 | Un motif de désactivation vide | Actif (une chaîne vide n'est pas un motif) |
| 11 | N'importe lequel des cinq états | La publication reste possible |

## Ce que ce lot ne change pas

- **Aucun écran** : c'est la fondation serveur. Les trois plateformes viennent au lot suivant.
- **Aucune règle d'argent** : le séquestre, le délai de deux jours et les versements sont
  inchangés.
- **Le compte Stripe existant** : rien n'est recréé ni revérifié.
# D169 — L'onglet « Suivi », et une porte en moins (lot 4/4) — 04/12/2026

## Le besoin

L'onglet qui rassemble les colis d'un Expéditeur et les trajets d'un Voyageur s'appelait
« Activité ». Exact, et vague : il dit qu'il s'y passe des choses, pas ce qu'on vient y faire.
Son premier bloc s'appelait « Ce qui t'attend », son second « Tes listes », et il portait une
carte « Publier un trajet » — alors que « Publier » est **un onglet de la barre**.

Et pour un membre qui n'est pas Voyageur, deux des trois entrées étaient **invisibles** : il
voyait un onglet censé servir les deux faces, avec une seule.

## Les règles

- **RG-MOB-166 — L'onglet s'appelle « Suivi »**, parce qu'il sert les deux faces et que le mot
  dit le geste qu'on vient y faire.
- **RG-MOB-167 — Le premier bloc s'appelle « À faire »** : il liste des gestes (confirmer,
  remettre, noter, payer), pas des dates. « À venir » promettrait un calendrier.
- **RG-MOB-168 — Le second bloc s'appelle « Activité »** et contient les trois entrées, dans
  l'ordre : Mes trajets, Demandes reçues, Mes envois.
- **RG-MOB-169 — Les trois entrées sont visibles pour tout le monde.** Un membre qui n'est pas
  Voyageur les ouvre et lit un écran qui dit qu'il est vide. Masquer rendrait l'app différente
  selon le rôle — ce qui ne s'explique pas au support — et retirerait la seule surface où le
  passage à Voyageur se propose.
- **RG-MOB-170 — « Publier un trajet » ne figure plus dans cet onglet.** La publication a son
  propre onglet dans la barre : deux chemins vers la même destination font douter de leur
  différence.
- **RG-TRA-01 — Le dictionnaire anglais ne contient pas de français.** Un oubli de traduction
  ne se voit ni du contrôle des clés, ni du compilateur, ni d'un passage de recette en
  français : il est désormais vérifié.

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Ouvrir l'app | L'onglet s'appelle « Suivi » (« Tracking » en anglais) |
| 2 | Ouvrir l'onglet | Deux blocs : « À faire », puis « Activité » |
| 3 | Rien à traiter | « Rien à faire. Tout est à jour. » |
| 4 | Un compte **sans** rôle Voyageur | Les trois entrées sont **visibles** |
| 5 | Ouvrir « Mes trajets » sans être Voyageur | Un écran qui **dit** qu'il est vide |
| 6 | Chercher « Publier un trajet » dans l'onglet | **Absent** — il est dans la barre |
| 7 | Passer l'app en anglais | Aucune phrase française, sur les deux fronts |

## Ce que ce lot ne change pas

- **Aucune règle serveur, aucune route, aucun écran supprimé** : la publication, les trajets,
  les demandes et les envois sont aux mêmes adresses.
- **Le site** n'a ni onglet « Activité » à renommer ni carte « Publier un trajet » à retirer —
  vérifié. Deux écarts web/mobile restent **nommés** : le site n'a pas de « À faire », et son
  groupe « Activité » n'a que deux entrées sur trois.
- **L'état vide n'a pas encore de bouton « devenir Voyageur »** : le parcours n'existe pas en
  natif, et un bouton qui mène à rien est pire qu'une phrase.

---

# D168 — Les versements atteignables sur les trois fronts (lot 1b/4) — 04/12/2026

## Le besoin

Un Voyageur ne peut être payé que si Yamba possède un compte de versement vérifié à son nom.
Le serveur sait depuis le lot 1a dire lequel des cinq états décrit ce compte. **Aucun des
trois fronts ne le montrait**, et la page de configuration était introuvable sur le site
comme inexistante sur le téléphone : le Voyageur qui attendait son argent n'avait aucun
moyen de savoir ce qui bloquait, ni quoi faire.

## Les règles

| # | Règle |
|---|---|
| **RG-VERS-01** | « Versements » est une destination **permanente** des trois fronts. Elle ne dépend ni du rôle, ni de l'existence d'un compte de versement, ni d'un historique de versements. L'état « compte à créer » est un état légitime de la page. |
| **RG-VERS-02** | La page affiche **un** des cinq états servis par le serveur, avec son titre, sa phrase et **au plus un** geste. Le front ne recompose jamais le verdict à partir des signaux du prestataire. |
| **RG-VERS-03** | Les trois états qui pressent offrent **trois gestes distincts** : créer (rien n'existe), terminer (commencé puis quitté), fournir l'information manquante (le prestataire réclame une pièce précise). Un libellé unique ferait relire tout le formulaire à qui il ne manque qu'une pièce. |
| **RG-VERS-04** | Les deux états où il n'y a rien à faire — vérification en cours, compte actif — n'offrent **aucun** geste de configuration. Un compte actif offre en revanche l'accès à son tableau de bord. |
| **RG-VERS-05** | Un état que le front **ne connaît pas** n'offre aucun geste, et sa phrase le dit. Il n'est jamais présenté comme « à configurer » : un compte refusé ne doit pas renvoyer son titulaire dans un formulaire d'inscription. |
| **RG-VERS-06** | Un **échec de lecture** n'est pas un état du compte : la page ne peint rien, ne propose rien, et offre de réessayer. Elle n'affiche jamais le premier des cinq faute de réponse. |
| **RG-VERS-07** | Les exigences du prestataire se disent par leur **nombre**, jamais par leur nom : ce sont des identifiants techniques. Une même exigence listée deux fois ne compte qu'une. |
| **RG-VERS-08** | Un compte peut réclamer une action **sans aucune exigence listée**. La page dit alors sa phrase générique, jamais « 0 information à fournir ». |
| **RG-VERS-09** | Le formulaire de vérification s'ouvre dans un **navigateur système** (jamais une vue web embarquée : le prestataire l'interdit), et la page relit l'état du compte **au retour, quelle qu'en soit l'issue** — y compris si le membre a fermé le navigateur lui-même. Le retour ne signifie jamais que c'est réussi. |
| **RG-VERS-10** | L'accès au tableau de bord du compte de versement est un **geste sensible** : il passe par la fenêtre de ré-authentification, parce que les coordonnées bancaires y sont accessibles. |
| **RG-VERS-11** | La page dit **à quoi servent ces données**, l'obligation légale derrière la vérification d'identité, et ce que Yamba ne voit jamais (les coordonnées bancaires vivent chez le prestataire). |
| **RG-VERS-12** | Un compte de versement non configuré **ne bloque pas** la publication d'un trajet ni l'acceptation d'une demande. Il bloque seulement l'envoi de l'argent, et la page le dit. |

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Ouvrir « Versements » sans compte de versement | « Compte de versement à créer », un seul bouton : créer. La phrase précise qu'on peut publier et accepter dès maintenant. |
| 2 | Quitter le formulaire à mi-chemin, revenir sur la page | « Configuration à terminer », bouton « Terminer la configuration ». Les réponses précédentes sont annoncées comme gardées. |
| 3 | Un compte à qui le prestataire réclame deux pièces | « Une information manque » + « 2 informations à fournir ». Aucun nom technique à l'écran. |
| 4 | Un compte à qui le prestataire réclame une action sans rien lister | La phrase générique seule, aucun compteur. |
| 5 | Un compte en cours de vérification | « Vérification en cours », **aucun bouton de configuration**, et la phrase dit qu'il n'y a rien à faire. |
| 6 | Un compte actif | « Prêt à recevoir tes versements », et un accès au tableau de bord. |
| 7 | Demander le tableau de bord après expiration de la fenêtre sensible | Un code est demandé ; après saisie, le tableau de bord s'ouvre. Aucun code technique n'apparaît. |
| 8 | Couper le réseau puis ouvrir la page | « État indisponible » + « Réessayer ». **Jamais** « Compte de versement à créer ». |
| 9 | Le serveur sert un état inconnu de l'application | Phrase générique, **aucun** bouton. |
| 10 | Sur le téléphone, ouvrir le formulaire puis fermer le navigateur sans rien faire | L'écran relit l'état et l'affiche à jour. |
| 11 | Sur le téléphone, terminer le formulaire | Retour dans l'application, état relu, nouvel état affiché. |
| 12 | Revenir d'un lien de configuration expiré | Un nouveau lien est fabriqué et ouvert **sans aucun clic**. Si c'est impossible, un message et un chemin vers la page. |
| 13 | Le site, fenêtre réduite sous 1024 px | « Versements » est atteignable depuis l'onglet « Finances ». |
| 14 | Un Expéditeur qui n'est pas Voyageur ouvre la page | Elle s'affiche, à l'état « compte à créer ». Elle n'est jamais masquée. |
# D170 — Une session a une seule sortie (P0 sécurité) — 04/12/2026

## Le besoin

Un téléphone et un navigateur sont partagés. Deux personnes peuvent utiliser le même
appareil, et une même personne peut avoir deux comptes. **Quand la session change, rien de
l'ancienne ne doit rester visible** — ni à l'écran, ni dans un stockage, ni dans un cache.

Le constat qui a ouvert ce chantier : un membre déconnecté pour inactivité, reconnecté avec un
autre compte, voyait encore les données du premier.

## Les règles

| # | Règle |
|---|---|
| **RG-SESS-01** | Toute fin de session — **geste du membre, inactivité, session expirée, jeton révoqué, refus d'authentification** — vide les mêmes choses. Il n'existe qu'une sortie, et elle est la même pour les quatre cas. |
| **RG-SESS-02** | Le nettoyage a lieu **aussi avant toute connexion**. Un compte peut remplacer un autre sans déconnexion visible ; le nettoyage appartient au changement d'identité, pas au geste de déconnexion. |
| **RG-SESS-03** | Ce qui est **conservé** sur l'appareil est une liste fermée et écrite : l'apparence (thème) et la langue, parce qu'elles décrivent l'appareil et non la personne ; plus, dans un navigateur, le consentement d'audience, parce qu'un refus oublié ferait reposer la question. **Tout le reste part.** |
| **RG-SESS-04** | Un nettoyage qui échoue sur une partie **continue sur les autres** et signale ce qui a échoué. Un nettoyage interrompu à moitié est la fuite qu'il devait empêcher. |
| **RG-SESS-05** | Une donnée **en cours de saisie** part avec la session : une réservation à demi remplie porte un colis et des adresses, un trajet à demi écrit porte un itinéraire. Reprise par un autre compte, ce ne serait pas une donnée perdue mais une donnée recopiée chez quelqu'un d'autre. |
| **RG-SESS-06** | L'adresse e-mail et les jetons d'un parcours en cours (inscription, réinitialisation, code de connexion) partent avec la session, même si le parcours n'est pas terminé. |
| **RG-SESS-07** | Le verrou d'application est **désarmé** : il protège une session, et le laisser armé poserait un geste biométrique devant un compte qui n'existe plus. « On a déjà proposé le verrou » est vrai de la personne, pas de l'appareil : le compte suivant reçoit la proposition. |
| **RG-SESS-08** | Le serveur n'identifie le membre **que** par son jeton de session, jamais par un identifiant transmis ou stocké par le client. Aucune réponse propre à un membre n'est mise en cache de façon partagée. |
| **RG-SESS-09** | Une donnée affichée par erreur ne doit jamais pouvoir être **modifiée** : toute action sur une ressource vérifie son appartenance, côté serveur, à partir du jeton. |

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Compte A → déconnexion manuelle → compte B | Aucune donnée de A : ni dernière recherche, ni favoris, ni brouillon, ni adresse e-mail pré-remplie. |
| 2 | Compte A → **déconnexion pour inactivité** → compte B | Identique au cas 1. *C'est le cas rapporté, et celui qui fuyait.* |
| 3 | Compte A → session expirée côté serveur → compte B | Identique. Sur le site, la fenêtre « ta session a expiré » s'ouvre sur une page vidée, pas sur les données de A. |
| 4 | Compte A → jeton révoqué depuis un autre appareil → compte B | Identique. |
| 5 | Compte A → connexion **directe** avec B sans déconnexion | Identique : le nettoyage a lieu avant l'entrée. |
| 6 | Vérifier l'apparence et la langue après un changement de compte | **Inchangées** : elles décrivent l'appareil. |
| 7 | Refuser la mesure d'audience, puis changer de compte (site) | Le refus est **conservé** : la question n'est pas reposée. |
| 8 | Commencer une réservation avec A, changer de compte, revenir | Le brouillon a disparu. Les adresses de A ne sont nulle part. |
| 9 | Armer le verrou avec A, changer de compte | Le verrou est désarmé, et la proposition revient pour B. |
| 10 | Avec B, tenter une action sur une ressource de A dont l'identifiant traînerait | Refus du serveur (403/404), jamais une modification. |
| 11 | Navigation privée, ou stockage bloqué, puis déconnexion | Le nettoyage aboutit et ne plante pas. |
| 12 | Ajouter une nouvelle mémoire locale sans la déclarer | **La CI rougit** : une mémoire non déclarée est un défaut, pas un oubli. |

---

# D171 — Le retrait d'un favori se voit (P1) — 04/12/2026

## Le besoin

Retirer quelque chose d'une liste doit **se voir au moment du geste**, et pouvoir se défaire
sans frais. Le membre a rapporté l'inverse : *« il ne disparaît pas immédiatement, je dois
changer d'onglet puis revenir »*.

L'application affichait bien un retour immédiat — la carte restait, atténuée, avec une barre
« Annuler ». Mais une carte encore présente ne dit pas qu'il s'est passé quelque chose.

## Les règles

| # | Règle |
|---|---|
| **RG-FAV-01** | Retirer un favori fait **disparaître** l'élément de la liste au moment du geste, sans rechargement et sans attendre le serveur. |
| **RG-FAV-02** | Le retrait s'annonce par un **bandeau éphémère** portant la phrase et une action « Annuler ». Il se referme seul après huit secondes. |
| **RG-FAV-03** | **L'annulation est gratuite** : elle ne coûte aucun aller-retour, parce que le retrait n'est qu'un écart local tant que la fenêtre est ouverte. |
| **RG-FAV-04** | L'annulation emprunte **le même chemin** que le retrait : elle est donc optimiste, et elle se défait aussi si le serveur refuse. |
| **RG-FAV-05** | Retirer son **dernier** favori affiche l'état vide avec sa phrase, **et le bandeau d'annulation reste** : ce geste ne doit pas ôter du même coup le moyen de se corriger. |
| **RG-FAV-06** | Un élément retiré ne réapparaît **nulle part** — ni dans la liste courante, ni dans les sections repliées (« trajets passés »). |
| **RG-FAV-07** | **Seule l'action du bandeau est tapable.** Un geste manqué ne doit jamais congédier le bandeau, ce qui rendrait le retrait définitif par maladresse. La cible fait au moins 44 pt. |
| **RG-FAV-08** | Le bandeau est **annoncé au lecteur d'écran** : le membre non voyant apprend le retrait et l'existence de l'annulation sans que le focus lui soit volé. |
| **RG-FAV-09** | Avec « Réduire les animations », l'élément **disparaît quand même** : le mouvement est retiré, jamais l'information. |
| **RG-FAV-10** | Le bandeau ne recouvre **jamais** la navigation. |
| **RG-FAV-11** | Seul le **retrait** s'annonce, pas l'ajout : ajouter se voit déjà (le cœur se remplit, la ligne apparaît), et c'est le retrait qu'on peut faire par erreur sans s'en apercevoir. |
| **RG-FAV-12** | Les deux plateformes disent **la même phrase** pendant **la même durée**. |

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Toucher le cœur d'un favori dans la liste | L'élément **disparaît** aussitôt ; un bandeau « Retiré des favoris · Annuler » apparaît. |
| 2 | Toucher « Annuler » | L'élément **revient à sa place**, sans chargement visible. |
| 3 | Ne rien faire pendant huit secondes | Le bandeau se referme ; l'élément ne revient pas. |
| 4 | Retirer un deuxième favori pendant que le bandeau est ouvert | La fenêtre repart **entière** ; le bandeau parle du dernier retrait. |
| 5 | Retirer le **dernier** favori | L'état vide s'affiche avec sa phrase, **et** le bandeau reste accessible. |
| 6 | Annuler depuis l'état vide | L'élément revient, la liste n'est plus vide. |
| 7 | Retirer un favori dont le trajet est **passé** | Il disparaît aussi de la section « trajets passés ». |
| 8 | Retirer un favori depuis la **fiche du trajet**, puis ouvrir la liste | Il n'y est plus. |
| 9 | Activer « Réduire les animations », retirer un favori | L'élément disparaît **sans glissement** ; le bandeau apparaît sans animation. |
| 10 | Avec VoiceOver ou TalkBack, retirer un favori | Le retrait **et** l'existence de l'annulation sont annoncés ; le focus n'est pas volé. |
| 11 | Viser « Annuler » et manquer la cible | **Rien ne se passe** : le bandeau ne se ferme pas. |
| 12 | Retirer un favori hors réseau | Le serveur refuse, l'élément **revient**, un message le dit. |
| 13 | Comparer la phrase et la durée entre le téléphone et le site | Identiques. |

---

# D172 — Un nom s'écrit comme son porteur l'écrit — 04/12/2026

## Le besoin

Un prénom ou un nom saisi « enrique » s'affichait tel quel partout : dans les messages, sur les
cartes de trajet, dans les réservations, les notifications, les e-mails et les reçus. Le membre
qui tape vite n'a pas fait un choix typographique.

Mais l'inverse est tout aussi vrai : « McDonald », « DiCaprio », « van der Sar » et
« O'Brien » sont des noms réels, et les « corriger » serait une faute.

## Les règles

| # | Règle |
|---|---|
| **RG-NOM-01** | Un prénom ou un nom reçoit une **majuscule initiale** sur chaque composant qui commence par une minuscule. Un composant s'ouvre après un espace, un trait d'union ou une apostrophe — droite comme courbe. |
| **RG-NOM-02** | **Rien n'est jamais mis en minuscule.** « McDonald », « DiCaprio », « LeBlanc », « JEAN-PIERRE » traversent sans une modification. |
| **RG-NOM-03** | Aucun caractère n'est **retiré, réordonné ou tronqué**. Seuls les espaces multiples et les blancs de bord sont réduits. |
| **RG-NOM-04** | Une **particule** (« de », « du », « van », « von »…) saisie en minuscule le reste, **où qu'elle soit** — y compris en tête, parce qu'un nom de famille s'affiche après un prénom. Une particule saisie en capitale n'est **jamais** rabaissée. |
| **RG-NOM-05** | La mise en forme a lieu **à l'écriture** : à l'inscription, à la modification du profil, et à la saisie du destinataire d'un colis. Tout ce qui lit un nom ensuite reçoit une valeur déjà juste — y compris les e-mails, les reçus et les notifications. |
| **RG-NOM-06** | Le **nom public abrégé** (prénom + initiale) prend l'initiale du premier composant **qui n'est pas une particule** : « Marie de la Fontaine » donne « Marie F. », jamais « Marie d. ». |
| **RG-NOM-07** | Le nom de famille **n'est pas affiché en capitales**. Le tout-capitales est la convention des formulaires administratifs. |
| **RG-NOM-08** | Un prénom ou un nom absent rend une **chaîne vide**, jamais `null` ni un symbole décoratif. Le repli visuel, s'il en faut un, est le choix de l'écran. |
| **RG-NOM-09** | La mise en forme est **idempotente** : l'appliquer deux fois ne change rien. |
| **RG-NOM-10** | Le nom du **destinataire d'un colis** suit les mêmes règles : il est lu par le Voyageur à la remise et part dans les e-mails de suivi. C'est un instantané figé à la création. |

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | S'inscrire avec « enrique » / « goio » | Le compte porte « Enrique » / « Goio » — visible dès le premier e-mail. |
| 2 | S'inscrire avec « jean-pierre » | « Jean-Pierre », **deux** majuscules. |
| 3 | S'inscrire avec « o'neil » (apostrophe droite **ou** courbe) | « O'Neil » dans les deux cas. |
| 4 | S'inscrire avec « McDonald » | **« McDonald »**, inchangé. |
| 5 | S'inscrire avec « van der sar » comme nom | « van der Sar » — la particule garde sa minuscule. |
| 6 | S'inscrire avec « De Niro » | **« De Niro »**, inchangé : une particule en capitale n'est jamais rabaissée. |
| 7 | S'inscrire avec « élodie » | « Élodie », accent compris. |
| 8 | Modifier son profil avec « marie   claire » (espaces multiples) | « Marie Claire ». |
| 9 | Afficher un membre nommé « Marie de la Fontaine » sur une carte | « Marie F. ». |
| 10 | Afficher un nom complet | « Enrique Goio », **jamais** « Enrique GOIO ». |
| 11 | Réserver pour un destinataire nommé « paul durand » | L'e-mail de suivi et l'étiquette portent « Paul Durand ». |
| 12 | Rejouer la migration des noms existants | Aucun changement la seconde fois. |
| 13 | Revenir en arrière après la migration | Tous les noms retrouvent leur valeur d'origine, à l'identique. |

---

# D173 — L'heure d'un message, et le bloc Rendez-vous replié — 04/12/2026

## Le besoin

Dans un fil où l'on répond en quelques minutes, « 14:32 » oblige le membre à faire la
soustraction lui-même ; sur un fil de plusieurs jours, cela ne dit même pas de quel jour il
s'agit.

Et le bloc « Rendez-vous » occupait le haut du fil en permanence, y compris quand il n'y avait
aucun rendez-vous et rien à décider — les messages commençaient donc bas dans l'écran.

## Les règles

| # | Règle |
|---|---|
| **RG-MSG-01** | L'heure d'un message s'écrit en **relatif** : « à l'instant », « il y a N min », « il y a N h », « hier à HH:MM », puis la date. |
| **RG-MSG-02** | La bascule entre les heures et « hier » se fait au **changement de jour**, pas au bout de 24 h. Un message de 23h50 lu à 00h30 dit « il y a 40 min » ; un message d'hier 14h00 lu ce matin dit « hier à 14:00 ». |
| **RG-MSG-03** | L'affichage **se met à jour seul**, sans recharger, et sans que le membre ait à faire quoi que ce soit. |
| **RG-MSG-04** | L'heure **exacte** reste consultable : appui long sur mobile, survol sur le web. Elle n'est jamais affichée en permanence à côté du relatif. |
| **RG-MSG-05** | Un message dont l'horodatage est **illisible ou futur** affiche « à l'instant ». Jamais un écart négatif, jamais « NaN ». |
| **RG-MSG-06** | Les formulations suivent la **langue de l'application**. |
| **RG-MSG-07** | Le bloc « Rendez-vous » est un **accordéon replié par défaut**, pour que les messages commencent en haut de l'écran. |
| **RG-MSG-08** | Il est **déplié et signalé** quand une action est attendue du membre — une proposition de l'autre partie à accepter — et seulement dans ce cas. |
| **RG-MSG-09** | Son titre porte un **résumé** quand un rendez-vous existe : « Rendez-vous · confirmé · 12 déc., 14:00 ». |
| **RG-MSG-10** | Un rendez-vous **annulé** ne se résume pas : son titre ne doit pas afficher une date qui n'aura pas lieu. |
| **RG-MSG-11** | Le **signal survit au repli** : le membre peut replier l'accordéon, et la marque indiquant qu'on l'attend reste visible. |
| **RG-MSG-12** | Replier l'accordéon ne **perd jamais** une saisie en cours dans le formulaire de proposition. |
| **RG-MSG-13** | L'état **déplié / replié** est annoncé aux lecteurs d'écran, et l'accordéon s'ouvre au clavier. |
| **RG-MSG-14** | La cible du geste d'ouverture fait au moins **44 pt** : c'est l'en-tête entier, pas le seul chevron. |

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Envoyer un message, le regarder | « à l'instant ». |
| 2 | Attendre une minute sans rien toucher | Passe à « il y a 1 min » **seul**, sans rechargement. |
| 3 | Ouvrir un fil contenant un message d'il y a deux heures (même jour) | « il y a 2 h ». |
| 4 | Un message de la **veille** à 14h00, consulté ce matin | « hier à 14:00 », et non « il y a 20 h ». |
| 5 | Un message de **23h50**, consulté à **00h30** | « il y a 40 min », et non « hier ». |
| 6 | Un message de la semaine dernière | La date. |
| 7 | Appui long (mobile) / survol (web) sur un message | L'heure **exacte** avec sa date. |
| 8 | Avancer l'horloge de l'appareil d'une minute | Aucun message ne dit « il y a -1 min ». |
| 9 | Basculer l'application en anglais | Toutes les formulations suivent. |
| 10 | Ouvrir un fil **sans** rendez-vous | Le bloc est **replié**, les messages commencent en haut. |
| 11 | Ouvrir un fil dont le rendez-vous est **confirmé** | Replié, et le titre dit « Rendez-vous · confirmé · 12 déc., 14:00 ». |
| 12 | Ouvrir un fil où **l'autre partie** a proposé un créneau | **Déplié**, avec une marque d'attention. |
| 13 | Ouvrir un fil où **j'ai** proposé un créneau | Replié : j'attends l'autre, rien ne m'est demandé. |
| 14 | Replier l'accordéon alors qu'on m'attend | La marque d'attention **reste** sur le titre. |
| 15 | Commencer à remplir une proposition, replier, déplier | La saisie est **toujours là**. |
| 16 | Avec VoiceOver / TalkBack, atteindre l'accordéon | L'état « développé » ou « replié » est annoncé. |
| 17 | Au clavier (web), atteindre le bloc et appuyer sur Entrée | Il s'ouvre. |
| 18 | Avec « Réduire les animations » | L'accordéon s'ouvre **sans** animation, et rien n'est caché pour autant. |

---

# D174 — La page Voyageurs agit enfin — 04/12/2026

## Le besoin

La liste des Voyageurs suivis informait sans rien permettre : on ne pouvait ni ouvrir le profil
d'un Voyageur, ni cesser de le suivre. Elle se comportait donc autrement que la liste des
trajets favoris, pour le même geste.

## Les règles

| # | Règle |
|---|---|
| **RG-SUIV-01** | Toucher un Voyageur ouvre sa **page publique** — l'écran natif sur mobile, la page `/u/{identifiant}` sur le web. |
| **RG-SUIV-02** | Un **appui long** (mobile) ou un **bouton** (web) permet de ne plus suivre. Les deux gestes sont annoncés aux lecteurs d'écran. |
| **RG-SUIV-03** | Le retrait est **instantané** : la carte quitte la liste au geste, sans attendre le serveur. |
| **RG-SUIV-04** | Un **toast** « Tu ne suis plus ce Voyageur · Annuler » permet de se corriger pendant huit secondes — la même durée que pour les favoris. |
| **RG-SUIV-05** | **Aucune confirmation** n'est demandée : le geste est annulable, et demander deux fois une chose réversible est une friction sans objet. |
| **RG-SUIV-06** | Tant que la fenêtre d'annulation est ouverte, **le serveur n'est pas appelé**. Annuler ne coûte donc aucune écriture. |
| **RG-SUIV-07** | Si le serveur refuse le retrait, la carte **revient** et le membre continue de suivre. |
| **RG-SUIV-08** | Se délier du **dernier** Voyageur suivi affiche l'état vide **et garde** le moyen d'annuler. |
| **RG-SUIV-09** | L'annulation rend l'état **d'avant**, y compris le réglage « me prévenir de son prochain trajet » — elle ne le réinitialise pas. |
| **RG-SUIV-10** | La liste a les mêmes états que celle des trajets favoris : chargement, vide, erreur. |

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Toucher un Voyageur suivi | Sa page publique s'ouvre. |
| 2 | Appui long (mobile) | Un menu natif propose « Ne plus suivre », en rouge. |
| 3 | Choisir « Ne plus suivre » | La carte **disparaît** aussitôt ; un toast « Tu ne suis plus ce Voyageur · Annuler » apparaît. |
| 4 | Toucher « Annuler » | La carte **revient**, et le réglage de notification est celui d'avant. |
| 5 | Ne rien faire pendant huit secondes | Le toast se referme ; en rouvrant la page, le Voyageur n'est plus suivi. |
| 6 | Se délier du **dernier** Voyageur | L'état vide s'affiche **et** le toast reste accessible. |
| 7 | Se délier hors réseau | La carte **revient** d'elle-même. |
| 8 | Sur le web, cliquer « Ne plus suivre » | **Un seul clic** suffit : plus de confirmation. |
| 9 | Avec VoiceOver / TalkBack, atteindre une carte | Les deux gestes (toucher, appui long) sont annoncés. |
| 10 | Comparer le libellé du toast entre le téléphone et le site | Identique. |

---

# D175 — Les Souhaits se retirent, et le retrait TIENT — 04/12/2026

## Le besoin

Retirer quelque chose d'une liste doit se voir au moment du geste, et pouvoir se défaire sans
frais. Le retour de recette visait les trois segments de l'écran Favoris ; les Trajets (D171) et
les Voyageurs (D174) avaient été traités, les **Souhaits** attendaient le serveur avant de faire
disparaître la carte, puis rechargeaient tout l'écran.

L'audit a montré que le mécanisme à réutiliser **perdait des écritures** — un retrait qu'on croit
fait et qui n'a jamais eu lieu est plus grave qu'un retrait lent.

## Les règles

| # | Règle |
|---|---|
| **RG-RET-01** | Un retrait **local d'abord** fait disparaître l'élément au geste, sans appeler le serveur. L'écriture part à la **fermeture de la fenêtre** d'annulation (8 s). |
| **RG-RET-02** | **Chaque retrait porte sa propre échéance.** Deux retraits pendant la même fenêtre sont confirmés tous les deux, chacun à son heure. |
| **RG-RET-03** | **Quitter l'écran confirme** ce qui attend ; cela ne l'annule jamais. Le membre a demandé un retrait, pas une intention de retrait. |
| **RG-RET-04** | « Annuler » ne défait que le **dernier** retrait encore ouvert. Un retrait déjà confirmé n'est plus annulable, et le bandeau ne le propose plus. |
| **RG-RET-05** | Un **refus du serveur fait revenir** l'élément. Un succès efface le masque local, pour qu'un élément re-créé ou re-suivi redevienne visible. |
| **RG-RET-06** | Le rafraîchissement qui suit une confirmation est **silencieux** : la liste est relue, l'écran ne repasse pas par son indicateur de chargement. |
| **RG-RET-07** | **L'annulation rétablit l'état**, et son coût suit celui du retrait : gratuite quand rien n'a été détruit (Souhaits, Voyageurs), une écriture quand le retrait a déjà écrit (Trajets). *Amende RG-FAV-03, qui faisait de la gratuité la règle.* |
| **RG-RET-08** | Le retrait d'un Souhait **ne demande plus de confirmation** : rien n'est détruit pendant la fenêtre, et demander deux fois une chose réversible est une friction sans objet. |
| **RG-RET-09** | Sur le site, la fenêtre est vidée à la **fermeture de l'onglet** comme au départ de la page. Si le vidage échoue, l'alerte **survit** — le membre la retire à nouveau. |
| **RG-RET-10** | L'app **tuée** pendant la fenêtre perd le retrait. Limite assumée et nommée : un `DELETE` différé n'a pas de domicile hors du processus. |

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Retirer un souhait | La carte **disparaît** aussitôt, un bandeau « Souhait retiré · Annuler » apparaît. Aucune confirmation. |
| 2 | Toucher « Annuler » | La carte **revient**, et aucun appel réseau n'a eu lieu. |
| 3 | Ne rien faire 8 s | La carte ne revient pas, le `DELETE` est parti, **aucun indicateur de chargement** n'apparaît. |
| 4 | Retirer A puis B dans la même fenêtre | **Les deux** sont supprimés au serveur, chacun 8 s après SON geste. |
| 5 | Retirer A, puis changer de segment avant 8 s | A est supprimé **tout de suite**, pas abandonné. |
| 6 | Retirer A puis B, annuler | Seul **B** revient ; A part à son échéance. |
| 7 | Retirer hors réseau | L'élément **revient** à l'échéance. |
| 8 | Ne plus suivre un Voyageur, puis le suivre à nouveau | Il **réapparaît** dans la liste (le masque local a été levé). |
| 9 | Retirer un favori **Trajet**, annuler, changer d'onglet, revenir | Le trajet est **toujours là** : l'annulation l'a rétabli en base. |
| 10 | Site : retirer une alerte et fermer l'onglet avant 8 s | L'alerte est supprimée (envoi `keepalive`). |
| 11 | Site : retirer une alerte, annuler | La ligne revient **à sa place** dans la liste, pas en fin. |
| 12 | Retirer le **dernier** souhait | L'état vide s'affiche, **et** le bandeau reste accessible. |

---

# D176 — Un nom se met en forme à l'écriture ET à la lecture — 04/12/2026

## Le besoin

*« La convention première lettre du prénom et du nom en majuscule n'est toujours pas corrigée
dans Messages. »*

D172 avait placé la règle à l'écriture, ce qui ne dit rien des comptes existants : 21 comptes
vivants sur 252 portaient encore un nom tel qu'il avait été saisi, et la migration de rattrapage
n'avait jamais été jouée.

## Les règles

| # | Règle |
|---|---|
| **RG-NOM-11** | Un nom est mis en forme **à l'écriture** (comptes à venir, et tout ce qui ne traverse aucun écran : e-mails, reçus, notifications) **et à la lecture** (l'affichage ne dépend d'aucune migration). |
| **RG-NOM-12** | Les deux couches sont autorisées **parce que la règle est idempotente** : l'appliquer deux fois donne le même résultat qu'une fois. |
| **RG-NOM-13** | La mise en forme a lieu **au point d'entrée** de chaque front — un par front — et jamais dans les composants d'affichage. |
| **RG-NOM-14** | La migration des noms existants **écarte les comptes effacés** : « Membre supprimé » est un libellé produit par l'effacement RGPD, pas un nom. |
| **RG-NOM-15** | Périmètre actuel de la couche de lecture : **la messagerie**. Les autres surfaces (cartes de trajet, profils publics, écrans de deal) restent couvertes par l'écriture et la migration. |

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Ouvrir Messages avec un interlocuteur enregistré « enrique » | « Enrique » à l'écran, sans migration. |
| 2 | Interlocuteur « jean-pierre » | « Jean-Pierre », **deux** majuscules. |
| 3 | Interlocuteur « McDonald », « DiCaprio », « O'Brien » | Inchangés. |
| 4 | Interlocuteur « van der sar » | « van der Sar » — la particule en tête garde sa minuscule. |
| 5 | Révéler le numéro de l'interlocuteur | Le nom du bandeau est mis en forme aussi. |
| 6 | Jouer la migration deux fois | Aucun changement la seconde fois. |
| 7 | Après migration, ouvrir un compte effacé | « Membre supprimé » **intact**, minuscule comprise. |


---

# D177 — Un concept porte un mot — 04/12/2026

## Le besoin

Un membre ne cherche pas une fonctionnalité, il cherche **un mot**. Le même objet portait trois
noms selon l'écran et la langue, et la page des versements était signalée « introuvable » alors
qu'elle vit derrière un bloc intitulé « Argent ».

## Les règles

| # | Règle |
|---|---|
| **RG-MOT-01** | Un concept porte **un seul libellé**, identique sur les trois fronts et cohérent dans chaque langue. |
| **RG-MOT-02** | Le libellé retenu est celui que **le produit emploie déjà** avec le membre (interface, notifications, e-mails). Il se compte, il ne se choisit pas. |
| **RG-MOT-03** | Le concept « route enregistrée qui prévient » s'appelle **« Alertes »** (« Alerts »), et son écran **« Mes alertes trajet »**. « Souhaits » et « route » disparaissent des écrans. |
| **RG-MOT-04** | Le groupe d'argent s'appelle **« Finances »** sur les trois fronts, et la rangée qui mène à une page porte **le titre de cette page**, jamais une recopie. |
| **RG-MOT-05** | Le hub de réglages prend le nom de l'app système **dans chaque langue** : « Réglages » en français, « Settings » en anglais. Le bloc des préférences garde « Préférences ». |
| **RG-MOT-06** | Les **identifiants** de code et les **routes** ne suivent pas les renommages de libellés (précédent A144). |

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Ouvrir Favoris sur le téléphone, en français | Le deuxième segment dit **« Alertes »**. |
| 2 | Le même écran en anglais | « Alerts » — identique à avant, c'était déjà juste. |
| 3 | Ouvrir `/fr/dashboard/saved-routes` | Titre **« Mes alertes trajet »**, entrée de navigation « Alertes ». |
| 4 | Toucher l'avatar sur le téléphone | La page s'appelle **« Réglages »** en français, « Settings » en anglais. |
| 5 | Chercher où configurer ses versements | Le bloc s'appelle **« Finances »**, la rangée « Versements ». |
| 6 | Chercher « souhait » dans les quatre dictionnaires | Aucune occurrence pour ce concept. |
| 7 | Suivre un lien profond `/parametres` | Il fonctionne toujours : la route n'a pas été renommée. |


---

# D178 (lot 2a) — Pays et ville au profil — 04/12/2026

## Le besoin

Un membre doit pouvoir dire **où il est**, et l'autre partie d'un deal doit pouvoir le situer. La
page Profil portait déjà l'interrupteur « afficher ma ville » — mais aucun champ pour la saisir,
et la ville affichée venait de l'adresse d'une boutique de Voyageur : **12 membres sur 227**
pouvaient en avoir une.

## Les règles

| # | Règle |
|---|---|
| **RG-LIEU-01** | Le lieu déclaré d'un membre est **un pays et une ville**, jamais une adresse postale : ni rue, ni code postal, ni coordonnées. |
| **RG-LIEU-02** | Il appartient au **membre**, pas à sa page Voyageur. Une seule source le porte, et le profil public ne lit que celle-là. |
| **RG-LIEU-03** | Le lieu s'enregistre **en bloc** : un pays et une ville ensemble. Une ville sans pays et un pays sans ville sont refusés. |
| **RG-LIEU-04** | **Vider le pays efface le lieu entier.** C'est le seul geste d'effacement. |
| **RG-LIEU-05** | La ville proposée est **restreinte au pays choisi**, et ne propose **jamais un aéroport** — un aéroport n'est pas un lieu de vie. |
| **RG-LIEU-06** | Le code pays ISO est la **source** ; le nom du pays et celui de la ville sont des textes d'affichage, retraduits pour le lecteur à partir du code. |
| **RG-LIEU-07** | La ville n'est visible sur le profil public **que si le membre l'autorise** (`showCity`), qui gouverne enfin quelque chose. |
| **RG-LIEU-08** | L'écran **dit** à quoi sert le lieu et ce qui est public, à côté du champ. |
| **RG-LIEU-09** | Un filtre mal formé (code à trois lettres, genre inconnu) est **refusé**, jamais ignoré : un filtre ignoré se lit comme « aucune ville ne correspond ». |
| **RG-LIEU-10** | Les champs libres restent libres : prénom, nom, photo, date de naissance, pays, ville. **Aucun champ KYC n'existe** — le nom vérifié est détenu par Stripe. |

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Ouvrir Profil sur le site | Deux champs **Pays** puis **Ville**, avec l'aide qui dit ce qui est public. |
| 2 | Taper une ville sans avoir choisi de pays | Le champ **dit** « Choisis d'abord ton pays ». |
| 3 | Choisir « Congo-Brazzaville » puis taper « Pointe » | Seules des villes **du Congo** sont proposées, aucun aéroport. |
| 4 | Changer de pays après avoir choisi une ville | La ville est **vidée**. |
| 5 | Enregistrer | Le pays et la ville sont conservés, avec un message de confirmation. |
| 6 | Vider le champ pays et enregistrer | Le lieu entier disparaît du profil. |
| 7 | Enregistrer son prénom sans toucher au lieu | Le lieu est **inchangé** (rien n'est effacé). |
| 8 | Couper « afficher ma ville », ouvrir son profil public | Ni ville, ni pays. |
| 9 | Un Voyageur qui avait une adresse de boutique | Sa ville est **toujours là** après la migration. |
| 10 | Appeler le relais avec `countryCode=FRA` | **400**, pas une liste mondiale. |
| 11 | Chercher un trajet | Villes **et** aéroports, aucun pays imposé : rien n'a changé. |

---

# D178 (lot 2b) — L'écran Profil du téléphone — 04/12/2026

## Le besoin

Un membre doit pouvoir **modifier son profil depuis son téléphone**. L'app ne savait que lire des
profils publics : l'en-tête des Réglages menait à sa propre fiche publique, et seulement si l'on
avait un profil public.

## Les règles

| # | Règle |
|---|---|
| **RG-PRO-01** | L'en-tête des Réglages ouvre **le Profil**, toujours — jamais la fiche publique, et sans condition. |
| **RG-PRO-02** | Le Profil permet de modifier **prénom, nom, photo, pays et ville**, et d'ouvrir sa fiche publique pour voir ce que les autres voient. |
| **RG-PRO-03** | L'enregistrement est **explicite** et confirmé. Rien n'est envoyé si rien n'a changé. |
| **RG-PRO-04** | Le libellé d'un champ reste **visible** pendant la frappe, et sert de nom accessible. |
| **RG-PRO-05** | Le pays et la ville se choisissent sur un **écran dédié** ; la ville ne s'ouvre qu'une fois le pays choisi, et l'écran **le dit**. |
| **RG-PRO-06** | Un choix de lieu n'est **jamais perdu** par un rechargement au retour de l'écran de choix. |
| **RG-PRO-07** | La photo accepte JPEG, PNG et WebP jusqu'à **2 Mo** — le même plafond que le site, annoncé avant l'envoi. |
| **RG-PRO-08** | **Retirer sa photo demande confirmation** : le fichier est détruit, aucune annulation ne le défait. |
| **RG-PRO-09** | Le téléphone vérifié et l'e-mail **ne sont pas** sur cet écran : ils ont leurs propres parcours de vérification. |
| **RG-PRO-10** | Un message d'erreur ne se distingue **jamais par sa seule couleur**, et il est annoncé au lecteur d'écran. |

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Toucher l'avatar dans les Réglages | La page **Réglages** s'ouvre ; toucher sa carte d'en-tête ouvre **Profil**. |
| 2 | Un membre **sans** profil public | La carte est tapable quand même, et mène au Profil. |
| 3 | Modifier son prénom, enregistrer | « Profil enregistré. » et la valeur tient au rechargement. |
| 4 | Enregistrer sans rien changer | « Rien à enregistrer. », aucun appel réseau. |
| 5 | Toucher « Ville » sans pays | Rien ne s'ouvre, et la rangée dit « Choisis d'abord ton pays ». |
| 6 | Choisir un pays, puis une ville | Seules les villes **de ce pays** sont proposées, aucun aéroport. |
| 7 | Revenir du choix de ville | La ville choisie est **là** — elle n'a pas été écrasée par un rechargement. |
| 8 | Changer de pays après avoir choisi une ville | La ville est **vidée**. |
| 9 | Enregistrer un pays sans ville | « Choisis un pays ET une ville, ou vide les deux. » |
| 10 | Ajouter une photo de plus de 2 Mo | Un refus **qui dit la taille**, avant tout envoi long. |
| 11 | Retirer sa photo | Une **confirmation** native, puis « Photo retirée. ». |
| 12 | Refuser l'accès aux photos | Un message qui dit où l'autoriser, pas un écran muet. |
| 13 | Toucher « Voir ce que les autres voient » | La fiche publique s'ouvre. |

---

# D179 (lot 3a) — « Mon bilan » — 04/12/2026

## Le besoin

Un membre doit pouvoir répondre, depuis son téléphone, à deux questions d'argent : **« combien
vais-je recevoir ? »** s'il transporte, **« combien ai-je payé, et où en est mon remboursement ? »**
s'il expédie. L'app savait montrer l'état d'un compte de versement, pas ce que ce compte allait
recevoir.

## Les règles

| # | Règle |
|---|---|
| **RG-BIL-01** | Le bilan montre les **deux rôles** sur un seul écran, par segments : « Comme Voyageur » et « Comme Expéditeur ». |
| **RG-BIL-02** | Tous les totaux viennent du **serveur**. Le téléphone n'additionne jamais. |
| **RG-BIL-03** | Le total qui **répond à la question** du rôle est le premier et le seul mis en avant. |
| **RG-BIL-04** | Un total à **zéro s'affiche** : « rien ne m'attend » est une réponse. |
| **RG-BIL-05** | Un montant **pas encore arrêté ne s'affiche pas** — ni zéro, ni tiret. |
| **RG-BIL-06** | Chaque ligne porte son **état en mots** (jamais un identifiant technique) et mène au deal concerné. |
| **RG-BIL-07** | Un membre qui n'a **jamais rien transporté** reçoit une invitation à configurer ses versements plutôt que cinq zéros. |
| **RG-BIL-08** | L'écran **relit au retour** : un versement change d'état pendant qu'on regarde ailleurs. |
| **RG-BIL-09** | Le bilan est **avant** les versements dans Réglages → Finances. |

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Réglages → Finances | « Mon bilan » **avant** « Versements ». |
| 2 | Ouvrir « Mon bilan » | Deux segments, « Comme Voyageur » ouvert. |
| 3 | Un Voyageur avec une livraison à venir | « À venir » en premier, avec son montant. |
| 4 | Un total à zéro | Il **s'affiche**, à zéro. |
| 5 | Un versement dont le montant n'est pas arrêté | **Aucun montant** à droite de la ligne, pas « 0,00 € ». |
| 6 | Basculer sur « Comme Expéditeur » | « Bloqué jusqu'à la livraison », « Dépensé », « Remboursé ». |
| 7 | Toucher une ligne | Le deal concerné s'ouvre. |
| 8 | Un compte qui n'a jamais transporté | Une invitation à configurer ses versements. |
| 9 | Quitter l'écran et y revenir | Les montants sont **relus**. |
| 10 | Changer la langue de l'app | Les montants et les états suivent la langue. |

---

# D179 (lot 3b) — « Aide » et les documents légaux — 04/12/2026

## Le besoin

Un membre doit pouvoir **nous écrire** et **relire ce qu'il a accepté**, depuis son téléphone,
sans quitter l'application.

## Les règles

| # | Règle |
|---|---|
| **RG-AID-01** | « Aide » ne porte que des rangées qui **mènent quelque part**. Une entrée sans destination n'est pas créée. |
| **RG-AID-02** | « Nous écrire » **ouvre la messagerie** du téléphone, pré-remplie — elle n'affiche pas une adresse. |
| **RG-AID-03** | Les CGU et la politique de confidentialité sont lisibles **en entier, en natif** : ni vue web, ni renvoi au site. |
| **RG-AID-04** | Chaque document affiche **sa version**, celle-là même que l'inscription fait accepter. |
| **RG-AID-05** | Le document s'affiche dans la **langue du lecteur**, avec repli sur le français — jamais une page vide. |
| **RG-AID-06** | Les textes ont **une seule source** pour les deux fronts, et une seule adresse de support. |
| **RG-AID-07** | Un lien dans un document **s'ouvre**. |
| **RG-AID-08** | Une construction non prise en charge par le rendu natif est **signalée** (et la CI refuse qu'un document en contienne). |

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Réglages → Aide | Trois rangées : « Nous écrire », CGU, Confidentialité. |
| 2 | Toucher « Nous écrire » | La messagerie s'ouvre, destinataire et objet pré-remplis. |
| 3 | Toucher « Conditions générales » | Le texte complet, avec sa version en tête. |
| 4 | Faire défiler | Titres, listes, gras et le tableau de conservation rendus lisiblement. |
| 5 | Toucher le lien CNIL dans la confidentialité | Le navigateur s'ouvre sur l'adresse. |
| 6 | Passer l'app en anglais | Les documents s'affichent en anglais. |
| 7 | Comparer avec `/fr/legal/terms` du site | **Le même texte**, à la même version. |
| 8 | Chercher « FAQ » ou un guide | Absent des deux fronts : il n'y a pas de contenu. |

---

# D180 (lot 4a) — Les demandes reçues, sur les deux fronts — 04/12/2026

## Le besoin

Un Voyageur doit voir **en un endroit** ce que les Expéditeurs lui demandent, sur tous ses trajets.
Sur le site, ces demandes n'étaient visibles que trajet par trajet.

## Les règles

| # | Règle |
|---|---|
| **RG-DEM-01** | Les demandes reçues se lisent sur **un seul écran**, tous trajets confondus, sur les deux fronts. |
| **RG-DEM-02** | Elles sont groupées en **trois sections** : à répondre, en cours, passées — et une section vide ne s'affiche pas. |
| **RG-DEM-03** | « À répondre » = **ce que le serveur autorise encore** (`accept`), jamais un statut déduit. |
| **RG-DEM-04** | « À répondre » est triée par **échéance croissante** ; une demande sans échéance passe en dernier. |
| **RG-DEM-05** | Une demande dont le statut est **inconnu du client** reste visible, en « en cours ». |
| **RG-DEM-06** | L'urgence a **trois crans** (bientôt, aujourd'hui, calme), et rien au-delà de l'échéance. |
| **RG-DEM-07** | L'urgence se dit **en mots**, pas seulement par une couleur. |
| **RG-DEM-08** | La liste **n'agit pas** : accepter et refuser se font sur la page de la demande. |
| **RG-DEM-09** | Les deux fronts **classent et ordonnent de la même façon**, par une règle partagée. |

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Tableau de bord → Activité | Trois portes : Mes trajets, **Demandes reçues**, Mes envois. |
| 2 | Ouvrir « Demandes reçues » avec deux demandes en attente | Les deux sous « À répondre », **la plus urgente en premier**. |
| 3 | Une demande déjà acceptée | Sous « En cours », sans pastille d'urgence. |
| 4 | Une demande expirée ou refusée | Sous « Passées ». |
| 5 | Aucune demande | Un état vide qui dit quoi faire. |
| 6 | Une demande qui expire dans moins de 3 h | Pastille **« Bientôt »**, avec le mot. |
| 7 | Toucher une ligne | La page de la demande s'ouvre, avec ses actions. |
| 8 | Comparer avec l'onglet Suivi du téléphone | **Mêmes sections, même ordre.** |

---

# D181 (PR 1/3) — Les accusés de lecture : la fondation — 04/12/2026

## Le besoin

Quand un membre écrit à l'autre pour coordonner une remise — *« finalement, sortie B du terminal
2 »* — il doit savoir si le message est **parvenu** et s'il a été **lu**, avant de se déplacer.
Aujourd'hui il n'a aucun signal : il attend, ou il réécrit.

Cette PR ne montre encore rien à l'écran : elle rend le fait **servable**. Les indicateurs
arrivent avec les deux PR de front.

## Les règles

| # | Règle |
|---|---|
| **RG-ACC-01** | Un accusé se range **par participant et par conversation** : jusqu'où l'autre a reçu, jusqu'où il a lu. Jamais un accusé par message. |
| **RG-ACC-02** | Marquer un message lu marque **tous les précédents** — conséquence de la forme du marqueur, pas une règle à tenir. |
| **RG-ACC-03** | Un marqueur **n'avance jamais à reculons** : deux appareils du même membre ne peuvent pas rendre non lu ce qui l'était. |
| **RG-ACC-04** | L'horodatage retenu est celui du **serveur**, jamais celui du client. |
| **RG-ACC-05** | Un fil est marqué lu **seulement s'il est réellement affiché**, application au premier plan. |
| **RG-ACC-06** | Les accusés sont envoyés **par lots**, et un lot rejoué n'a aucun effet. |
| **RG-ACC-07** | Un fil dont l'appelant n'est pas participant est **écarté** du lot, en silence, sans le faire échouer. |
| **RG-ACC-08** | Un message a **cinq états** : en cours d'envoi, envoyé, distribué, lu, échec. |
| **RG-ACC-09** | **« Lu » l'emporte sur « distribué »** : un indicateur ne recule jamais. |
| **RG-ACC-10** | En cas de doute — instant illisible, marqueur absent, fil muet — l'état affiché est **« envoyé »**, jamais mieux. |
| **RG-ACC-11** | Les accusés **cessent d'être montrés à l'autre** quand le fil passe en lecture seule (deal terminé) ou pendant un litige. |
| **RG-ACC-12** | Ils continuent d'être **enregistrés** dans ces cas : la lecture efface la pastille de son auteur et arrête les relances. |
| **RG-ACC-13** | **Pas d'option de désactivation.** Cette messagerie coordonne une remise physique ; la réciprocité priverait le membre de l'information sur la personne qui transporte son colis. |
| **RG-ACC-14** | « Distribué » signifie **« l'application de l'autre a vu le message »**. Application fermée = pas de « distribué ». Aucune notification push n'existe, et on n'invente pas une remise. |
| **RG-ACC-15** | Les deux fronts **déduisent l'état de la même façon**, par une règle partagée. |

## Ce que la PR corrige au passage

| # | Règle |
|---|---|
| **RG-ACC-16** | Le compteur de messages non lus servi sur un fil est **compté**, jamais une constante — sans quoi le site ne marque jamais un fil comme lu, la pastille ne se vide pas et les relances e-mail partent pour des messages déjà lus. |

## Tests d'acceptation

Serveur seul (les gestes d'écran viennent avec les PR 2 et 3).

| | Geste | Attendu |
|---|---|---|
| 1 | `GET /messages/conversations` en tant qu'Expéditeur | Les deux marqueurs servis sont ceux **du Voyageur**. |
| 2 | Le même en tant que Voyageur, sur le même fil | Les marqueurs servis sont ceux **de l'Expéditeur** (valeurs différentes). |
| 3 | Un fil jamais ouvert | Les deux marqueurs à `null` — pas une date, pas « zéro ». |
| 4 | `POST /conversations/receipts` avec `{ read: [fil] }` | Le marqueur de l'appelant avance à l'instant du serveur. |
| 5 | **Rejouer le même lot** | Aucune écriture, `read: 0`, et aucune erreur. |
| 6 | Un lot avec un fil d'un autre membre | Ce fil dans `ignored`, les autres écrits, pas de 403. |
| 7 | Un lot de 40 fils | **Quatre écritures en base**, pas quarante. |
| 8 | Un deal passé en litige | Les deux marqueurs servis tombent à `null`, le compteur de non-lus reste servi. |
| 9 | Un accusé posé sur ce fil en litige | **Écrit quand même** : la pastille de son auteur se vide. |
| 10 | Ouvrir un fil contenant 3 messages de l'autre, depuis le site | `unreadCount` vaut **3** et non `0` ; le fil est ensuite marqué lu. |
| 11 | Attendre le cron de relance après avoir lu depuis le site | **Aucun e-mail** de relance pour ces messages. |

---

# D182 — Modifier ses informations depuis le téléphone — 04/12/2026

## Le besoin

Un membre doit pouvoir changer **les mêmes informations** depuis son téléphone et
depuis le site. Le téléphone n'en éditait que cinq sur neuf, et deux réglages de
visibilité n'avaient aucune porte du tout — alors que l'écran renvoyait le membre
« aux Réglages » pour les y trouver.

## Les règles

| # | Règle |
|---|---|
| **RG-PRO-01** | Le téléphone édite **tout** ce que le site édite : photo, prénom, nom, date de naissance, pays, ville, et — pour un Voyageur — nom affiché et présentation. |
| **RG-PRO-02** | Deux réglages de visibilité sont accessibles depuis le Profil : **« Profil public »** et **« Afficher ma ville »**. |
| **RG-PRO-03** | Les **saisies** s'enregistrent au bouton ; les **interrupteurs** s'appliquent au toucher. |
| **RG-PRO-04** | Un interrupteur dont l'écriture échoue **revient** à l'état du serveur. Il n'affiche jamais un état que le serveur n'a pas. |
| **RG-PRO-05** | La date de naissance **n'est jamais affichée** aux autres membres. |
| **RG-PRO-06** | Le sélecteur de date **ne propose aucune date** que le serveur refuserait : pas de futur, pas moins de 16 ans, pas plus de 120 ans. |
| **RG-PRO-07** | La date de naissance peut être **retirée**, par un geste nommé, visible seulement quand une date existe. |
| **RG-PRO-08** | Modifier un champ ne touche **aucun autre** : un prénom corrigé n'efface pas la date de naissance. |
| **RG-PRO-09** | Le nom affiché et la présentation **n'apparaissent que pour un Voyageur** : sans page Voyageur, le serveur les refuse, donc l'écran ne les propose pas. |
| **RG-PRO-10** | La présentation est plafonnée à **300 caractères**, et le compteur est visible **avant** la coupe. |
| **RG-PRO-11** | « Afficher ma ville » sans ville déclarée **n'est pas un interrupteur** : la rangée dit « Ajoute d'abord ta ville ». |
| **RG-PRO-12** | Le contrôle de date est celui du système sur chaque plateforme, et les deux appliquent **les mêmes bornes**. |

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Avatar → Réglages → Profil | Quatre blocs de plus qu'avant : date de naissance, page Voyageur (si Voyageur), visibilité, profil public. |
| 2 | Toucher « Date de naissance » | **iOS** : le calendrier d'iOS en infobulle. **Android** : le dialogue Material 3. |
| 3 | Tenter de choisir une date d'il y a 10 ans | **Impossible** : le contrôle ne la propose pas. |
| 4 | Choisir une date, puis « Enregistrer » | « Profil enregistré. », et la date persiste après un aller-retour. |
| 5 | Toucher « Retirer ma date de naissance », puis « Enregistrer » | La date disparaît ; le reste du profil est intact. |
| 6 | Changer son prénom et enregistrer | La date de naissance **reste**. |
| 7 | Basculer « Profil public » | Appliqué **immédiatement**, sans toucher « Enregistrer ». |
| 8 | Basculer en mode avion | L'interrupteur **revient** à son état, et un message le dit. |
| 9 | Compte **sans** page Voyageur | Le bloc « Ta page Voyageur » est **absent**. |
| 10 | Compte Voyageur : écrire 320 caractères de présentation | La saisie s'arrête à 300, et le compteur l'annonçait. |
| 11 | Profil **sans ville** | « Afficher ma ville » dit « Ajoute d'abord ta ville », sans interrupteur. |
| 12 | Déclarer une ville, revenir | L'interrupteur apparaît. |
| 13 | Comparer avec la section Profil du site | **Les mêmes champs, les mêmes bornes.** |
| 14 | Passer l'app en anglais | Les quatre blocs et la date s'affichent en anglais. |

---

# D183 — Un effet de succès en fin de création, sur le site — 04/12/2026

## Le besoin

Publier un trajet est le geste qui demande le plus de travail au Voyageur. Quand
il aboutit, l'écran doit le **fêter** et pas seulement le constater. Le téléphone
le faisait depuis trois semaines ; le site posait une coche immobile.

## Les règles

| # | Règle |
|---|---|
| **RG-SUC-01** | La fin de publication **célèbre** : la marque arrive, elle n'est pas posée. |
| **RG-SUC-02** | La marque **ne dépasse pas** son échelle finale — pas de rebond au moment où le membre la lit. |
| **RG-SUC-03** | L'auréole part **après** la marque, jamais avec elle. |
| **RG-SUC-04** | Les **mêmes durées et les mêmes échelles** sur le téléphone et sur le site. |
| **RG-SUC-05** | Quand le membre a demandé de **réduire les animations**, la marque reste visible, immobile. |
| **RG-SUC-06** | L'auréole, qui ne porte aucune information, **disparaît** dans ce cas. |
| **RG-SUC-07** | L'arrivée de la marque est **annoncée** à un lecteur d'écran. |
| **RG-SUC-08** | L'auréole n'intercepte **aucun clic** : elle dépasse du rond, les boutons restent atteignables. |
| **RG-SUC-09** | Les deux portes de sortie de l'écran (publier le retour, voir mes trajets) sont **inchangées**. |

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Publier un trajet depuis le site | La coche **arrive** (320 ms) et une onde s'ouvre derrière elle (120 ms plus tard). |
| 2 | Comparer avec le téléphone | **Le même rythme**, à la milliseconde. |
| 3 | Activer « Réduire les animations » (OS), republier | La coche est **là, immobile** ; **aucune onde**. |
| 4 | Lecteur d'écran actif | L'arrivée est annoncée une fois, poliment. |
| 5 | Cliquer « Publier le retour » juste après l'animation | Le clic **passe** (l'onde ne l'intercepte pas). |
| 6 | Cliquer « Voir mes trajets » | Inchangé. |
| 7 | Mode sombre | La coche et l'onde restent lisibles. |

---

# D184 — Les couleurs du site portent leur nom (lot 1/3) — 04/12/2026

## Le besoin

Une règle du projet dit *aucune couleur en dur*. Mesuré le 04/12, le site la
violait **894 fois dans 175 fichiers**, sans aucun jeton de couleur déclaré. Une
charte qu'on ne peut pas changer en un endroit n'est pas une charte.

Ce lot n'a **aucun effet visible** : il est la première des trois étapes qui
rendent la charte modifiable.

## Les règles

| # | Règle |
|---|---|
| **RG-COU-01** | Une couleur qui appartient à la palette de l'outil s'écrit par **son nom**, jamais par sa valeur hexadécimale. |
| **RG-COU-02** | Aucun **nom déprécié** n'est employé dans du code neuf. |
| **RG-COU-03** | Un changement de nom de couleur **ne change aucune couleur affichée** : les deux feuilles produisent le même ensemble de teintes. |
| **RG-COU-04** | La table des équivalences est **lue dans l'outil**, jamais recopiée. |
| **RG-COU-05** | Un garde refuse toute rechute, et son message **dit quoi écrire à la place**. |
| **RG-COU-06** | Un garde n'interdit jamais ce qui **n'a pas encore de remède** : la couleur de marque attend son jeton (lot 2). |
| **RG-COU-07** | La dette restante est **comptée**, de sorte que son remboursement fasse rougir la borne. |

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Ouvrir n'importe quel écran du site avant / après | **Aucune différence visible.** |
| 2 | Comparer les deux feuilles CSS produites | **114 teintes de part et d'autre**, aucune disparue, aucune apparue. |
| 3 | Réécrire une couleur de la palette en hexadécimal | La CI rougit, et le message donne le nom à employer. |
| 4 | Écrire `text-blueGray-400` | Refusé : c'est un nom déprécié. |
| 5 | Écrire `bg-[#FF9900]` | **Accepté pour l'instant** — il n'a pas encore de jeton (lot 2). |
| 6 | Vérifier les survols et les états actifs des boutons teal | Inchangés, opacités comprises. |

---

# D185 — La couleur de marque a un domicile (lot 2/3) — 04/12/2026

## Le besoin

La couleur de Yamba était écrite **en dur environ sept cents fois**, dont
**vingt-sept déclarations locales** la nommant chacune pour soi. La changer
demandait de modifier cent trente fichiers. Ce n'est pas une charte, c'est une
habitude.

## Les règles

| # | Règle |
|---|---|
| **RG-COU-08** | La couleur de marque et ses variantes vivent **dans un seul fichier**, et tout le reste l'importe. |
| **RG-COU-09** | Les variantes se nomment par leur **rôle** (au repos, au survol, à l'appui, sur fond sombre…), jamais par un numéro de nuancier. |
| **RG-COU-10** | Par défaut, une couleur s'applique par une **classe** et non par un style en ligne : la classe suit le mode sombre, les variantes et l'opacité. |
| **RG-COU-11** | Les seuls endroits autorisés à lire la valeur sont ceux où une classe est **impossible** : un attribut SVG, un dégradé composé, une propriété sans utilitaire. |
| **RG-COU-12** | Toute exception porte sa **raison écrite**, et une exception qui n'a plus d'objet **fait rougir la CI**. |
| **RG-COU-13** | Changer la charte se fait en **un endroit**, et la feuille produite le reflète partout. |

## Tests d'acceptation

| | Geste | Attendu |
|---|---|---|
| 1 | Ouvrir n'importe quel écran avant / après | aucune différence visible, **sauf** les deux fonds clairs consolidés (1 à 2 points sur 255, invisibles à l'œil) |
| 2 | Changer `MANGO.repos` dans le domicile, reconstruire | **toute l'application** change de couleur |
| 3 | Survols et appuis des boutons mangue | inchangés |
| 4 | Anneaux de focus translucides (`focus:ring-mango/20`) | inchangés — l'opacité fonctionne toujours |
| 5 | Mode sombre : textes et bordures mangue | inchangés |
| 6 | Écrire `bg-[#FF9900]` dans un composant | la CI rougit, et nomme le fichier |
| 7 | Retirer une exception devenue inutile | la CI rougit : il faut aussi retirer sa ligne |
| 8 | Provoquer une erreur racine (page `global-error`) | s'affiche correctement **sans feuille de styles** — c'est pourquoi elle garde ses littéraux |
