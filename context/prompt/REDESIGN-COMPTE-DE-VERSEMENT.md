# Prompt pour ChatGPT — refondre l'écran « Compte de versement » (Yamba)

> **Comment s'en servir.** Copie tout ce qui suit la ligne « ─── DÉBUT DU PROMPT ─── »
> dans ChatGPT, et joins la capture
> `context/captures/18-12/Screenshot 2026-12-18 at 19.03.00.png`.
>
> **Avant cela, trois choses mesurées dans le code, à connaître** — elles changent ce
> qu'il faut demander :
>
> 1. ⛔ **Yamba ne voit jamais l'IBAN, et ce n'est pas un détail d'implémentation.**
>    « Visualiser le RIB », « modifier le RIB » et « contrôler le format du RIB » **ne
>    sont pas des gestes de Yamba** et ne doivent pas le devenir. Le serveur ne sert que
>    **quatre chiffres** (`last4`) ; la saisie, la modification et le contrôle de format
>    de l'IBAN se font **chez Stripe**, derrière un lien. Le brief demande donc de
>    dessiner **l'accès** à ce geste, jamais un champ IBAN. L'écran le dit déjà à
>    l'utilisateur : *« Yamba ne voit jamais ton IBAN. »*
> 2. **Il y a DEUX axes d'état, pas un** — l'état du *compte Stripe* (6 valeurs) et
>    l'état du *virement bancaire* (7 valeurs). C'est la vraie difficulté de l'écran, et
>    la capture montre qu'elle n'est pas résolue visuellement.
> 3. **Un défaut est visible sur la capture** : la ligne « **Aucun…** » est une phrase de
>    44 caractères tronquée dans une fente d'étiquette. Il est décrit dans le prompt.

---

─── DÉBUT DU PROMPT ───

Tu es designer produit, spécialisé dans les interfaces financières mobiles. Je te confie
la refonte d'un écran d'une application de livraison collaborative. Je te donne une
capture de l'écran actuel et tout le contexte fonctionnel. **Ne code pas** : je veux une
proposition de design argumentée.

## 1. Le produit et la personne devant l'écran

**Yamba** met en relation des **Expéditeurs** (qui envoient un colis) et des **Voyageurs**
(qui transportent le colis pendant un trajet qu'ils faisaient déjà).

L'écran à refondre s'appelle **« Compte de versement »**. Il s'adresse **au Voyageur**,
c'est-à-dire à quelqu'un qui **attend d'être payé**. Il arrive sur cet écran avec une
seule question en tête, et souvent de l'inquiétude :

> **« Où est mon argent, et qu'est-ce que je dois faire pour le recevoir ? »**

L'argent circule ainsi, et aucune étape n'est instantanée :

```
carte de l'Expéditeur
   └─▶ [capture]   argent retenu par Yamba jusqu'à la livraison
        └─▶ [transfert]  vers le solde Stripe du Voyageur
             └─▶ [virement]  du solde Stripe vers SA banque
```

**Le prestataire de paiement est Stripe.** Yamba ne détient aucune coordonnée bancaire :
c'est une obligation légale (vérification d'identité et de compte bancaire) et un choix
de sécurité.

## 2. Ce que l'écran fait exactement

1. Il **dit l'état du compte de versement** du Voyageur (peut-il être payé ? sinon,
   pourquoi, et que doit-il faire ?).
2. Il **dit à quel rythme Stripe envoie l'argent** sur la banque (quotidien, hebdomadaire,
   mensuel, ou manuel), avec le **délai de battement** avant qu'un montant reçu devienne
   virable.
3. Il **nomme le compte bancaire** de destination — **uniquement par ses quatre derniers
   chiffres** — et dit l'état du dernier virement.
4. Il **ouvre un geste** : soit créer / terminer / corriger le dossier chez Stripe, soit
   ouvrir le tableau de bord Stripe pour voir ses virements **et y changer son RIB**.
5. Il **explique pourquoi tout cela existe** (texte de réassurance en bas d'écran).

## 3. Les états — c'est le cœur du problème de design

### Axe A — l'état du compte de versement (6 valeurs, mutuellement exclusives)

Un seul est vrai à la fois. Chacun a un **ton** et appelle **un geste différent** :

| état | titre affiché | ce que ça veut dire | geste proposé | ton |
|---|---|---|---|---|
| `NON_CONFIGURE` | **Compte de versement à créer** | Le Voyageur peut déjà publier des trajets et accepter des demandes, **mais l'argent de ses livraisons reste chez Yamba : il ne peut pas lui être envoyé.** | « Créer mon compte de versement » | **appel à l'action** |
| `INCOMPLET` | **Configuration à terminer** | Il a commencé le formulaire Stripe puis l'a quitté. **Ses réponses sont gardées.** | « Terminer la configuration » | **appel à l'action** |
| `ACTION_REQUISE` | **Une information manque** | Stripe réclame un élément de plus. **Tant qu'il manque, les versements sont en attente.** Un compteur dit combien : « 2 informations à fournir ». | « Fournir l'information manquante » | **alerte / urgent** |
| `VERIFICATION_EN_COURS` | **Vérification en cours** | Tout est envoyé. Quelques minutes, parfois jusqu'à deux jours ouvrés. **« Tu n'as rien à faire. »** | aucun — seulement le tableau de bord | **attente, rassurant** |
| `ACTIF` | **Prêt à recevoir tes versements** | Compte vérifié. L'argent part dès la fin de la période de vérification de l'Expéditeur — tout de suite s'il confirme avant. | tableau de bord Stripe | **succès** |
| `inconnu` | **État indisponible** | ⚠️ **Ce n'est pas un état du compte, c'est un échec de LECTURE.** « Nous n'arrivons pas à lire l'état de ton compte. » | « Réessayer » | **neutre / erreur technique** |

> ⛔ **Contrainte absolue : `inconnu` ne doit JAMAIS ressembler à `NON_CONFIGURE`.**
> Présenter un échec de lecture comme « compte à créer » enverrait dans un formulaire
> d'inscription quelqu'un dont le compte est peut-être **déjà actif**. Ces deux états
> doivent être visuellement impossibles à confondre.

### Axe B — l'état du virement bancaire (7 valeurs, indépendantes de l'axe A)

Ce second axe répond à une autre question : **« le dernier virement vers ma banque
est-il arrivé ? »** Il coexiste avec l'axe A — on peut avoir un compte `ACTIF` *et* un
virement refusé par la banque.

| état | phrase actuelle | nature |
|---|---|---|
| `bankArrived` | Dernier virement arrivé sur ton compte | ✅ succès |
| `bankVerification` | Ton nouveau compte est en vérification — les virements reprennent ensuite, sans rien faire | ⏳ attente, **rassurant** |
| `bankRejected` | Ta banque a refusé le dernier virement. **L'argent est revenu sur ton solde Yamba** : vérifie ton compte bancaire | ⚠️ **action requise** |
| `bankNoAccount` | Ajoute un compte bancaire pour recevoir tes versements | ⚠️ action requise |
| `bankRequirements` | Stripe attend un justificatif avant de reprendre les virements | ⚠️ action requise |
| `bankRestricted` | Ton compte est restreint — écris-nous, **l'argent n'est pas perdu** | 🛑 blocage, support |
| `bankUnknown` | Aucun virement bancaire pour l'instant | ⚪ **état neutre, pas une erreur** |

Trois données accompagnent cet axe : les **quatre derniers chiffres** du compte, la
**date du dernier virement connu**, et la **date d'un changement de RIB** (un changement
de RIB suspend les virements — la date explique l'attente).

### Le rythme des virements (bloc d'information)

- **quotidien** — « Stripe envoie l'argent sur ton compte bancaire tous les jours. »
- **hebdomadaire** — « … chaque {jour}. »
- **mensuel** — « … le {n}ᵉ de chaque mois. »
- **manuel** — ⚠️ **« Aucun virement automatique n'est programmé : l'argent reste sur ton
  compte Stripe jusqu'à ce que tu déclenches toi-même un virement. »** Ce cas doit se
  distinguer des trois autres : **ce n'est pas un rythme, c'est un arrêt.**
- et dans tous les cas : « **{n} jours de battement** avant qu'un montant reçu devienne
  virable. »

## 4. Les quatre demandes explicites, et ce qu'elles deviennent

| la demande | ce que le design doit produire |
|---|---|
| **Visualiser l'état de l'utilisateur** | Les **deux axes** lisibles d'un coup d'œil, sans les confondre, et **sans faire composer** leur combinaison par le lecteur. C'est le vrai travail de cette refonte. |
| **Visualiser le RIB** | ⛔ **Le RIB n'est pas visualisable, et ce n'est pas un manque.** Seuls **les quatre derniers chiffres** existent côté Yamba (« Compte se terminant par 2606 »). Ils servent à **reconnaître son compte**, pas à le lire. Dessine une identification bancaire crédible et sobre à partir de 4 chiffres seulement. |
| **Modifier le RIB** | ⛔ **Se fait chez Stripe**, via un lien vers le tableau de bord Stripe (« Voir mon compte et mes virements »). **Dessine l'accès, pas le formulaire** : le geste doit être évident, annoncé comme sortant vers le prestataire, et le retour dans l'application doit être prévu. ⚠️ **Ce lien est protégé par un code à 6 chiffres envoyé par e-mail** (fenêtre de sécurité de 15 min) : l'écran doit savoir afficher cette demande de code **sans donner l'impression d'une erreur**. |
| **Contrôle du format du RIB** | ⛔ **N'existe pas chez Yamba et ne doit pas y être ajouté** : saisir un IBAN dans Yamba créerait l'obligation légale que l'architecture évite précisément. Le contrôle de format est celui de Stripe. **Ce que le design doit traiter à la place**, ce sont les **conséquences** d'un RIB invalide ou refusé, qui, elles, arrivent bien dans l'écran : `bankRejected`, `bankVerification` après changement, `bankRequirements`. |

## 5. Ce qui ne va pas dans l'écran actuel (regarde la capture)

1. ⛔ **« Aucun… »** — un texte tronqué, en gros, qui ne veut rien dire. C'est la phrase
   *« Aucun virement bancaire pour l'instant »* (44 caractères) posée dans une **fente
   d'étiquette** prévue pour un ou deux mots, à gauche de « Compte se terminant par
   2606 ». **Une phrase dans une fente d'étiquette ne se tronque pas : elle disparaît.**
   C'est le défaut le plus grave de l'écran parce qu'il touche la seule ligne qui parle
   du compte bancaire.
2. **Trois pavés de texte empilés** (l'état, le rythme, la réassurance du bas) de poids
   visuel comparable : rien ne dit lequel répond à la question du Voyageur.
3. **Beaucoup de vide** entre le compte bancaire et le lien, puis un long paragraphe
   juridique en bas, sans titre ni hiérarchie.
4. **Le lien « Voir mon compte et mes virements »** — qui est le **seul geste disponible**
   dans cet état — est un simple texte turquoise, moins visible que deux blocs
   d'information passive.
5. **La roue dentée en haut à droite** n'est pas expliquée : sa cible n'est pas devinable.
6. **Aucun montant n'apparaît.** L'écran parle d'argent et n'en montre jamais. *(À
   challenger : faut-il montrer le solde en attente, ou cela relève-t-il de l'écran
   « Bilan » ? Donne ton avis argumenté.)*

## 6. Contraintes non négociables

- **Mobile natif** (iOS et Android), thème **sombre et clair**, palette existante :
  **mangue `#FF9900`** (action principale) et **teal `#0F766E`** (liens, accents ;
  éclairci en thème sombre car illisible sur fond noir).
- **Bilingue français / anglais** : les libellés doivent tenir dans les deux langues.
  L'anglais est souvent 15 % plus long. **Aucun texte ne doit être tronqué.**
- **Accessibilité** : jamais la couleur seule pour porter un état (un état se **nomme**),
  cibles tactiles ≥ 44 pt, contrastes AA, et l'écran doit rester lisible à **200 %** de
  taille de police.
- **Ne jamais inventer un délai, un montant ou une date** que le serveur ne fournit pas.
- **Ton du produit** : tutoiement, phrases courtes, aucun jargon bancaire non expliqué.
  L'inquiétude doit baisser en lisant l'écran.

## 7. Ce que je veux en retour

1. **Un diagnostic** de l'écran actuel : ce qui échoue, et **pourquoi**, hiérarchisé.
2. **Une proposition de structure** (ordre des blocs, hiérarchie, ce qui est au-dessus de
   la ligne de flottaison) — avec **l'argument** derrière chaque décision.
3. **Le traitement visuel des deux axes d'état** : c'est le point dur. Propose-moi
   **deux approches différentes** et dis laquelle tu recommandes, et pourquoi.
4. **Les six états de l'axe A dessinés** (ASCII, wireframe textuel ou description précise),
   en montrant **ce qui change** d'un état à l'autre.
5. **Le cas `bankRejected` traité en entier** — c'est le pire moment de l'écran : le
   Voyageur apprend que sa banque a refusé l'argent. Que lit-il, dans quel ordre, et que
   peut-il faire ?
6. **Les libellés réécrits si tu penses qu'ils doivent l'être**, en français **et** en
   anglais, avec la raison du changement.
7. **Ce que tu enlèverais.** Un écran qui répond à une question n'a pas besoin de tout
   dire.

**Commence par me dire, en une phrase, quelle est la question à laquelle cet écran doit
répondre en priorité** — puis construis le reste autour d'elle.

─── FIN DU PROMPT ───

---

## Pour mémoire — les sources lues pour écrire ce brief

| fait | où il est écrit |
|---|---|
| les 6 états de l'axe A et leurs textes | `apps/mobile/messages/fr/versements.json` → `etats.*` |
| les 7 états de l'axe B et leurs textes | `apps/mobile/messages/fr/banque.json` |
| la séparation des deux axes, et pourquoi | `packages/libs/api-contracts/src/booking/etat-du-versement.ts` |
| `last4` et jamais l'IBAN | `apps/mobile/src/lib/compte-bancaire-servi.ts` |
| le rythme des virements | `apps/mobile/messages/fr/versements.json` → `calendrier.*` |
| l'écran lui-même | `apps/mobile/src/app/versements.tsx` (550 lignes) |
| le code à 6 chiffres avant le tableau de bord | `apps/mobile/src/lib/fenetre-sudo.ts` + D65 |
| la palette | `apps/mobile/src/constants/theme.ts` |

⚠️ **Le jumeau web existe** : `apps/user-ui/src/components/dashboard/sections/VersementsSection.tsx`.
Toute refonte retenue devra être tranchée pour les **deux fronts** — le dépôt compare déjà
leurs règles par des fiches de parité, et deux écrans qui divergent sur le même sujet sont
un défaut connu de ce projet.
