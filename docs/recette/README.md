# Cahiers de recette

**Sept** cahiers de bout en bout. Chacun est autonome : prérequis, conventions, scénarios détaillés, tableau de consignation, critères de sortie.

Les quatre premiers datent de **septembre 2026** et ont été écrits avant l'ouverture du chantier mobile ; le cinquième, de **décembre 2026**, est le premier à couvrir une fonctionnalité sur les **trois** surfaces à la fois.

Le septième, du **16/12/2026**, couvre les e-mails. Le sixième, du **09/12/2026**, est le premier à être écrit **pendant** une recette plutôt qu'avant : sept de ses scénarios étaient déjà joués à sa rédaction, et l'un d'eux avait trouvé une anomalie. *Un cahier écrit après le premier regard sait où regarder.*

| # | Cahier | Public | Scénarios | Fichier |
|---|---|---|---|---|
| 1 | Web — site membre | testeur produit | ~330 | `RECETTE-01-WEB.md` |
| 2 | Admin — back-office | opérateur, testeur | 126 | `RECETTE-02-ADMIN.md` |
| 3 | API — sans navigateur | développeur, intégrateur | 146 | `RECETTE-03-API.md` |
| 4 | Tâches planifiées, relais, consommateurs | développeur, exploitation | 90 | `RECETTE-04-CRONS.md` |
| 5 | **Accusés de lecture** — deux comptes, deux appareils | testeur produit | 40 | `RECETTE-05-ACCUSES-DE-LECTURE.md` |
| 6 | **Adresses tapées à la main** — les deux fronts | testeur produit | 43 | `RECETTE-06-ADRESSES-A-LA-MAIN.md` |
| 7 | **Les e-mails** — boîte de test, trois clients, deux langues | testeur produit | 47 | `RECETTE-07-EMAILS.md` |

> ⛔ **DEUX TROUS, MESURÉS LE 19/12/2026 AVANT D'OUVRIR UNE RECETTE GLOBALE.**
>
> **① La première phrase disait « Six » au-dessus d'un tableau qui en liste sept.** *Deux chiffres
> contradictoires dans un même paragraphe coûtent plus qu'un chiffre absent : ils font douter des
> deux* (D225). Corrigé.
>
> **② Aucun cahier ne couvre l'application mobile.** Les quatre premiers datent de **septembre
> 2026**, soit **avant l'ouverture du chantier mobile** ; les trois suivants couvrent une
> fonctionnalité chacun. Le téléphone est la surface qui a le plus bougé depuis — **4 930 fiches,
> de R41 à R78** — et il n'a **pas de cahier**. C'est le cahier **n° 8**, à écrire.

## Ordre conseillé

1. **API** en premier : il prouve que les gardes existent côté serveur. Un défaut trouvé ici évite de le chercher plus tard dans une interface.
2. **Web** ensuite, le plus long : c'est le produit tel que le membre le vit.
3. **Admin**, qui suppose des données créées par les deux précédents (un litige, un signalement, un versement).
4. **Crons** : plusieurs tâches n'ont d'objet que sur des deals déjà avancés.
5. **Accusés de lecture** (04/12/2026) : il suppose un deal **accepté**, donc un fil ouvert — jouable dès que le Web a créé ce deal. **Il exige deux comptes ET deux appareils**, ce qui en fait le seul cahier qu'on ne peut pas jouer seul devant un écran : un accusé est par nature une information qu'un membre produit et qu'un autre lit.
6. **Adresses tapées à la main** (09/12/2026) : jouable **en premier** si on veut, il ne dépend d'aucune donnée créée ailleurs — un champ de ville suffit. Sa particularité est son § 2.3 : six de ses scénarios exigent que la recherche de lieux soit **indisponible**, ce qui s'obtient en relançant `trip-service` sans sa clé Google. *« Indisponible » n'est pas « aucun résultat », et un scénario joué dans le mauvais régime ne prouve rien.*

## Prérequis communs

```sh
docker compose up -d && ./scripts/redpanda-bootstrap.sh
npx tsx --env-file=.env packages/libs/prisma/scripts/seed-deals.ts
npx tsx --env-file=.env packages/libs/prisma/scripts/grant-admin.ts <email> --role SUPER_ADMIN
npm run dev            # les SIX services seuls (nx run-many serve) — pas les fronts
npx nx dev user-ui     # site membre (port 3000)
npx nx dev admin-ui    # back-office (port 3001)
bash scripts/smoke-services.sh
```

Les configurations qui manquent rendent certains scénarios non jouables : ils sont marqués ⏭ dans chaque cahier, avec leur motif. Voir `docs/livrables/05-YAMBA-CONFIGURATION.md`.

## Consignation

Chaque cahier porte son tableau. Une anomalie se consigne avec son identifiant de scénario, sa gravité et sa reproduction. Les corrections partent en PR groupées par domaine, jamais scénario par scénario.

## Les non-promesses se lisent AVANT de jouer

Le cahier n° 5 porte un chapitre `ACC-NON` : quatre comportements **conformes** qui
ressemblent à des défauts (pas de « distribué » application fermée, pas
d'instantanéité, pas d'accusé par message, pas de « vu à la seconde »). Les lire
avant de commencer évite autant de temps que de trouver un vrai défaut — et c'est
une forme à reprendre dans les prochains cahiers.

## Le `.md` fait foi

Les `.md` sont tenus à jour au fil des corrections ; les `.pdf` datent du 06/09/2026 et ne sont **pas** régénérés à
chaque passe. En cas de divergence, le `.md` fait foi — et, au-dessus de lui, le code et ses tests (précédence du dépôt).

## Régénérer les PDF

```sh
python3 scripts/build-doc-pdf.py docs/recette/RECETTE-01-WEB.md
```
