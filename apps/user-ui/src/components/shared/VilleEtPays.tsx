/**
 * VilleEtPays.tsx — « Paris, France », partout pareil (D127)
 * ==========================================================
 * Le seul composant autorisé à écrire un couple ville + pays. Il consomme les mesures de
 * `lib/ville-et-pays.ts` (12 px, gris, virgule) et la localisation de `lib/country-name.ts`
 * (le pays dans la langue du LECTEUR, à partir du code ISO — le texte stocké sur le trajet est
 * figé dans la langue de son créateur).
 *
 * Il ne porte **ni taille ni couleur pour la VILLE** : c'est l'appelant qui décide du rang du
 * lieu dans sa page (15 px semi-gras sur une carte de recherche, 14 px sur une ligne de liste).
 * Le composant ne garantit qu'une chose, et c'est tout l'objet de D127 : **le pays est plus
 * petit et plus clair que la ville qui le précède, et il est traduit.**
 *
 * Pays absent ou code inconnu → la ville seule, sans virgule orpheline.
 */
import { countryName } from "@/lib/country-name";
import { CLASSE_DU_PAYS, SEPARATEUR_VILLE_PAYS } from "@/lib/ville-et-pays";

export type VilleEtPaysProps = {
  /** La ville, telle que servie. */
  ville: string | null | undefined;
  /** Le code ISO 3166-1 alpha-2 — la source de vérité. */
  codePays?: string | null;
  /** Le texte pays stocké sur le trajet, utilisé en dernier recours seulement. */
  paysStocke?: string | null;
  /** La locale du lecteur. */
  locale: string;
  /** Ce qu'on affiche quand la ville elle-même manque. */
  secours?: string;
};

export default function VilleEtPays({
  ville,
  codePays,
  paysStocke,
  locale,
  secours = "—",
}: VilleEtPaysProps) {
  const pays = countryName(codePays, locale, paysStocke);
  if (!ville) return <>{secours}</>;
  return (
    <>
      {ville}
      {pays && <span className={CLASSE_DU_PAYS}>{SEPARATEUR_VILLE_PAYS}{pays}</span>}
    </>
  );
}
