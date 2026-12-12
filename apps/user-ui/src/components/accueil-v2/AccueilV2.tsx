"use client";

import { useRouter } from "@/i18n/navigation";
import TripSearchBar from "@/components/search/TripSearchBar";
import Promesse, { AncrageDePrix } from "@/components/accueil-v2/Promesse";
import Destinations from "@/components/accueil-v2/Destinations";
import Parcours from "@/components/accueil-v2/Parcours";
import Confiance from "@/components/accueil-v2/Confiance";
import Porte from "@/components/accueil-v2/Porte";

/**
 * AccueilV2.tsx — la proposition, à CÔTÉ de l'ancienne (R33, D289)
 * =================================================================
 * **Elle vit à sa propre route et ne touche pas une ligne de l'ancienne.**
 * Demandé explicitement, et c'est aussi la seule façon d'arbitrer une refonte :
 * les deux répondent en même temps, à la même largeur, avec les mêmes données.
 * *On ne choisit pas entre une page et le souvenir d'une page.*
 *
 * ── CINQ BLOCS, CONTRE SIX ──────────────────────────────────────────────────
 * ① la promesse (le plus gros texte de la page) · ② la recherche, collante ·
 * ③ une preuve + un prix · ④ les destinations servies · ⑤ le parcours ·
 * ⑥ la confiance · ⑦ les deux portes.
 *
 * La ligne de trois mentions sous la barre **disparaît** : ses trois mécanismes
 * étaient dits une seconde fois, avec les mêmes icônes, trois écrans plus bas
 * (R33.4). *La page montre, puis se ré-explique* (D135).
 *
 * ── CE QUI EST GARDÉ DE L'ANCIENNE, PARCE QUE C'ÉTAIT JUSTE ─────────────────
 * **La barre de recherche collante en pleine taille.** Elle est un enfant DIRECT
 * du flux de page, pas un enfant du hero : `position: sticky` ne colle que dans
 * les bornes de son parent. `disableCompact` garde ses dimensions au défilement.
 * Sur une place de marché, *l'action ne doit jamais remonter* — et c'est le
 * meilleur choix de la page d'origine.
 *
 * ── CE QUI N'EST PAS CHANGÉ ICI, ET C'EST ÉCRIT ─────────────────────────────
 * L'en-tête, le pied de page et la barre de recherche sont **partagés** avec
 * tout le site : les toucher pour une proposition d'accueil serait modifier
 * trente pages pour en juger une. *Une proposition qui déborde de son périmètre
 * ne se compare plus à ce qu'elle remplace.*
 */
export default function AccueilV2() {
  const router = useRouter();

  return (
    <>
      <Promesse />
      <TripSearchBar
        mode="auto"
        stickyOnScroll={true}
        disableCompact={true}
        wrapperClassName="-mt-2"
        onSearchAction={() => router.push("/search")}
      />
      <AncrageDePrix />
      <Destinations />
      <Parcours />
      <Confiance />
      <Porte />
    </>
  );
}
