/**
 * TuileDAjoutDePhoto.tsx — UNE seule façon d'ajouter une photo, sur le site (R48.2).
 * ===================================================================================
 * Le jumeau web de `apps/mobile/src/components/ui/tuile-dajout-de-photo.tsx`
 * (R48.1 / D337). Il naît d'une question que R48.1 avait laissée ÉCRITE dans sa
 * propre colonne Web — *« le site a-t-il lui aussi deux formes d'ajout ? »* — et
 * dont la réponse mesurée est **non, il en a cinq copies de la même**.
 *
 * ── LE CONSTAT SE COMPTE, IL NE SE LIT PAS (D105) ──────────────────────────
 * Cinq surfaces du site ajoutent une photo de colis, toutes avec une tuile
 * pointillée écrite **en local**, et elles divergeaient sur **six** points :
 *
 *   · l'icône  — **un `Plus`** (le tunnel) contre **quatre `Camera`** ;
 *   · le rayon — `rounded-lg` ×2, `rounded-xl` ×3 ;
 *   · la taille — `aspect-square` ×4, `h-16 w-16` ×1 ;
 *   · le survol — mangue, ambre, rouge, et une bordure mangue sur fond ambre ;
 *   · le libellé — présent ×4, **absent ×1** ;
 *   · le composant partagé — **aucun**.
 *
 * **Un contre quatre, et l'un est le tunnel** : le même rapport, le même écran
 * et la même issue qu'au téléphone — *c'est celui que l'utilisateur désigne qui
 * gagne*, et il désigne le tunnel depuis sa capture du 15/12.
 *
 * ── CE QUE CE COMPOSANT NE CHANGE PAS ──────────────────────────────────────
 * **D258 tient sur le fond** : l'invite dit l'**intention**, pas la source. Elle
 * ouvre le sélecteur de fichiers du système, comme avant, et rien de la suite du
 * geste n'est touché. *Ce qui change est la forme de l'invite.*
 *
 * ── POURQUOI LE SURVOL DEVIENT MANGUE PARTOUT, ET C'EST UN ARBITRAGE ───────
 * Chaque écran teintait le survol de SON accent — ambre pour la remise, rouge
 * pour le signalement. Défendable un écran à la fois ; mis bout à bout, **le même
 * contrôle avait l'air de quatre contrôles**. C'est le choix que D335 vient de
 * trancher pour la barre d'onglets, dans le même sens : *la constance d'un
 * élément qu'on retrouve partout l'emporte sur l'expressivité locale.*
 *
 * ── LE RAYON EST 12 px PARCE QUE LA TUILE NATIVE VAUT 12 ───────────────────
 * `borderRadius: 12` dans la feuille native, et `rounded-xl` vaut `0.75rem`,
 * soit **12 px** — pas `rounded-lg`, qui en vaut 8. *Deux fronts ne se mettent
 * d'accord que sur des nombres, jamais sur des adjectifs.*
 */
"use client";

import { Plus } from "lucide-react";

/**
 * Les deux régimes de taille, **nommés** — jamais un nombre libre.
 *
 * D105 l'a payé sur le chevron de retour : *« un `BackButton` qui expose un
 * `size` laisse la charte se défaire par une prop de trop »*. Mais le natif
 * expose bien un côté, **avec sa raison** (le tunnel dessine ses vignettes à 72,
 * l'étagère à 84). Les deux régimes ci-dessous sont cette raison, bornée à deux
 * valeurs au lieu d'un entier :
 *
 *   · `grille`   — la tuile remplit sa cellule et reste carrée. Quatre surfaces ;
 *   · `vignette` — 64 px figés, à côté de vignettes de 64 px (« Ma version »,
 *                  dont la rangée est un `flex-wrap` et non une grille).
 */
const TAILLES = {
  grille: "aspect-square w-full",
  vignette: "h-16 w-16 flex-shrink-0",
} as const;

export type TailleDeTuile = keyof typeof TAILLES;

export function TuileDAjoutDePhoto({
  onClickAction,
  libelle,
  afficherLeLibelle = true,
  taille = "grille",
  compact = false,
}: {
  /** Next 16 exige le suffixe `Action` sur toute prop fonction (TS71007). */
  onClickAction: () => void;
  /**
   * **Requis par la signature** (D98 2A, D105 2A), et c'est le cœur du lot : la
   * tuile de « Ma version » ne portait **ni texte, ni `aria-label`**, avec son
   * glyphe en `aria-hidden` — un lecteur d'écran annonçait « bouton ». Un nom
   * qu'on recommande dans un commentaire s'oublie ; un nom qu'on exige dans une
   * signature ne peut pas s'oublier.
   */
  libelle: string;
  /**
   * `false` masque le texte **sans** retirer le nom : il passe en `aria-label`.
   * Réservé aux tuiles de 64 px, où aucun mot ne tient.
   */
  afficherLeLibelle?: boolean;
  taille?: TailleDeTuile;
  /** Les blocs de deal se rendent en version resserrée dans la colonne latérale. */
  compact?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClickAction}
      aria-label={afficherLeLibelle ? undefined : libelle}
      className={`flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-500 transition-colors hover:border-mango hover:bg-mango-tint-strong hover:text-mango-on-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mango/40 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-400 dark:hover:bg-mango/[0.12] ${TAILLES[taille]}`}
    >
      <Plus size={compact ? 16 : 20} aria-hidden="true" />
      {afficherLeLibelle ? <span>{libelle}</span> : null}
    </button>
  );
}
