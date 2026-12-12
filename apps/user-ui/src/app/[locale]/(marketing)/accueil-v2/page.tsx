import type { Metadata } from "next";

import AccueilV2 from "@/components/accueil-v2/AccueilV2";

/**
 * **R33.9 / D296 — CETTE PAGE N'EST PAS UNE PORTE D'ENTRÉE, ET ELLE LE DIT.**
 *
 * Tant que les deux accueils coexistent (arbitrage daté du 12/12/2026), cette
 * route est un **artefact de comparaison** : elle existe pour être regardée à
 * côté de `/`, pas pour être trouvée.
 *
 * Mesuré avant de poser cette ligne : le HTML servi ne portait **aucune**
 * directive `robots`. Rien n'est déployé aujourd'hui, donc le risque était nul
 * — mais *une page qui ne doit pas être trouvée se déclare le jour où on
 * l'écrit, pas le jour où on déploie* : une mise en ligne ne demande pas la
 * permission à la liste des dettes.
 *
 * `follow: false` accompagne `index: false` délibérément : tout ce que cette
 * page lie est **déjà atteignable depuis `/`**, donc elle n'a pas à être un
 * chemin d'exploration. *Deux portes vers le même produit divisent ce que le
 * visiteur trouve.*
 *
 * **Le jour où l'arbitrage tombe, cette ligne part avec la page** — ou, si
 * c'est cette page qui gagne, elle part parce que `/` doit être indexable. Une
 * fiche tient les deux sens (`accueils-indexables.spec.ts`).
 */
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * R33 (D289) — la proposition d'accueil, à CÔTÉ de `/` et non à sa place.
 *
 * Demandé : *« n'écrase pas l'ancienne, place-la dans une autre branche »*. Elle
 * est donc à la fois sur une autre BRANCHE et sur une autre ROUTE : les deux
 * pages répondent en même temps sur la pile locale, à la même largeur et avec
 * les mêmes données. *On ne choisit pas entre une page et le souvenir d'une
 * page.*
 *
 * Le jour où l'une est adoptée, l'autre part dans le même lot — *deux accueils
 * qui vivent côte à côte un mois divergent le premier jour.*
 */
export default function Page() {
  return <AccueilV2 />;
}
