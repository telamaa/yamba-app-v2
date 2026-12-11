import AccueilV2 from "@/components/accueil-v2/AccueilV2";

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
