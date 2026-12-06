/**
 * moment-de-reussite.ts — RÉ-EXPORT (D183)
 * =========================================
 * **LES MESURES NE VIVENT PLUS ICI.** Elles ont descendu dans
 * `@packages/reussite/mesures` quand B2 est arrivé sur le site : *deux fronts
 * qui célèbrent à des rythmes différents sont deux produits.*
 *
 * Ce fichier reste pour une seule raison : **ses appelants n'ont pas à le
 * savoir.** `app-splash.tsx`, `publish-trip/done.tsx`, `bandeau-dannulation.tsx`
 * et `marque-de-reussite.tsx` importent toujours `@/lib/moment-de-reussite`, et
 * les 2 869 fiches du téléphone sont restées vertes — c'est la preuve que le
 * comportement n'a pas bougé.
 *
 * *Un déménagement qui casse ses appelants se discute ; un déménagement
 * invisible se fait* (D180 1A).
 *
 * Pour modifier une durée, une échelle ou une règle de décision : **c'est dans
 * le paquet**, pas ici.
 */
export {
  // D229 — la séquence du trajet qui prend la route, mesurée dans le paquet
  // partagé : *deux fronts qui célèbrent à des rythmes différents sont deux
  // produits* (D183).
  DUREE_DES_VILLES_MS,
  DUREE_DE_LA_LIGNE_MS,
  SEQUENCE_MIN_MS,
  SEQUENCE_MAX_MS,
  dureeTotaleDeLaSequenceMs,
  etatFinalApresInterruption,
  traceDeLaLigne,
  DUREE_DE_LA_MARQUE_MS,
  DUREE_DE_LAUREOLE_MS,
  ECHELLE_DE_DEPART,
  ECHELLE_FINALE,
  RETARD_DE_LAUREOLE_MS,
  devraitAnimer,
  devraitVibrer,
  echelleSansAnimation,
} from '@packages/reussite/mesures';
