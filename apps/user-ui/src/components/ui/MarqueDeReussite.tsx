"use client";

/**
 * MarqueDeReussite.tsx — le moment, pas l'état (D183, jumeau de D152)
 * ====================================================================
 * `TripPublishedPanel` posait une coche teal dans un rond teal, sans une ligne
 * d'animation : **c'est un état, posé là.** Le téléphone en a fait un moment il
 * y a trois semaines (D152, `marque-de-reussite.tsx`) et le site ne l'avait
 * jamais reçu — B2, nommé quatre fois.
 *
 * ── CE COMPOSANT NE DÉCIDE RIEN ─────────────────────────────────────────────
 * Ni les durées, ni les échelles, ni s'il faut animer. Les mesures vivent dans
 * `@packages/reussite/mesures`, que le téléphone lit aussi ; le mouvement vit
 * dans `global.css` (`.yamba-marque`, `.yamba-aureole`), motif de `yambaDot`
 * (D98) — *ce dépôt ne déclare aucune keyframe dans Tailwind.* Ici il n'y a que
 * le branchement, forme de D110.
 *
 * ── TROIS DÉCISIONS QUI NE SE LISENT PAS ────────────────────────────────────
 *
 * **① C'EST LE CSS QUI DÉCIDE D'ANIMER, PAS JAVASCRIPT.**
 * `prefers-reduced-motion` est connu du navigateur **synchronement** ; le
 * téléphone, lui, lit un réglage asynchrone, d'où son troisième état
 * (`devraitAnimer(null) === false`, « dans le doute on n'anime pas »). Dans un
 * navigateur ce doute n'existe pas, donc le passer par JavaScript serait ajouter
 * un rendu et une classe conditionnelle pour rien — et surtout, l'animation
 * partirait AVANT que React sache quoi penser. *La règle est partagée ; qui
 * l'applique dépend de la plateforme.*
 *
 * **② `transform` ET `opacity`, RIEN D'AUTRE.** Ce sont les deux seules
 * propriétés que le compositeur du navigateur sait animer sans repasser par la
 * mise en page — exactement la raison pour laquelle le téléphone anime en
 * `scale` plutôt qu'en `width` (`useNativeDriver`). Une animation qui déclenche
 * un reflow saute sur une page qui vient de faire une requête.
 *
 * **③ L'ANNONCE EST `aria-live`, ET ELLE REMPLACE L'HAPTIQUE.** Sur le
 * téléphone, la vibration est le SEUL accusé de réception quand le mouvement est
 * réduit. `navigator.vibrate` n'existe pas sur Safari iOS et n'est pas une
 * convention du navigateur — *on ne porte pas un canal qui n'existe qu'à
 * moitié.* Le rôle est donc tenu par le texte, annoncé poliment.
 */
import { CheckCircle2 } from "lucide-react";

export function MarqueDeReussite({ annonce }: { annonce: string }) {
  return (
    <div className="relative mx-auto mb-4 flex h-14 w-14 items-center justify-center">
      {/**
       * L'auréole est purement décorative : `aria-hidden`, et elle DISPARAÎT
       * quand le mouvement est réduit (elle ne porte aucune information).
       * `pointer-events-none` parce qu'elle dépasse du rond : sans cela elle
       * intercepterait un clic destiné au bouton du dessous.
       */}
      <span
        aria-hidden
        className="yamba-aureole pointer-events-none absolute inset-0 rounded-full bg-teal-400/40 dark:bg-teal-500/30"
      />
      <span className="yamba-marque relative flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 dark:bg-teal-900/30">
        <CheckCircle2 className="h-7 w-7 text-teal-600 dark:text-teal-400" aria-hidden />
      </span>
      {/**
       * Le texte est VISUELLEMENT caché mais lu : le titre juste en dessous dit
       * déjà « Trajet publié », et l'annoncer deux fois ferait entendre deux
       * fois la même chose. Ce qui compte est que l'arrivée de la marque soit
       * ANNONCÉE, pas qu'elle soit décrite.
       */}
      <span className="sr-only" aria-live="polite">
        {annonce}
      </span>
    </div>
  );
}
