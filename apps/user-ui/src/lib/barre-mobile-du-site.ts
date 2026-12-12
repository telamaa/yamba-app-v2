/**
 * barre-mobile-du-site.ts — les couleurs de la barre basse du site (D249).
 * ==========================================================================
 * **LA RÈGLE SORT DU COMPOSANT POUR POUVOIR ÊTRE MESURÉE.** `DashboardMobileNav`
 * portait ses couleurs en classes et en style en ligne ; aucune fiche ne pouvait
 * les lire, et le balayage de D249 y a trouvé un défaut vieux de longtemps :
 * **l'icône INACTIVE rendait 2,56:1 en thème clair**, sous le seuil de 3:1.
 *
 * Le défaut est instructif parce qu'il n'est pas une faute de goût : la PAIRE
 * était juste, les deux CÔTÉS étaient permutés — `text-slate-500
 * dark:text-slate-400`, c'est-à-dire le gris le plus clair sur le fond le plus
 * clair. Inversée, la même paire rend **4,76:1** et **7,87:1**.
 *
 * > **Deux valeurs justes posées du mauvais côté donnent un défaut qu'aucune
 * > relecture de palette ne voit : il faut mesurer contre le FOND.**
 *
 * Un seul import, et c'est le domicile du mangue (`charte-de-couleurs`, pur
 * lui aussi) : *on ne recopie pas une teinte que le dépôt a déjà nommée.* Le
 * recensement de D186 a rougi sur mon premier jet, qui écrivait `'#CC7A00'` à
 * la main — **une garde écrite pour un autre lot a attrapé celui-ci le jour
 * même**, et c'est ce qu'on achète en écrivant un recensement.
 */
import { MANGO } from './charte-de-couleurs';

/**
 * Les fonds de la barre, tels que le composant les déclare
 * (`bg-white dark:bg-slate-950`). Valeurs publiées de Tailwind.
 */
export const FOND_DE_BARRE = { clair: '#FFFFFF', sombre: '#020617' } as const;

/**
 * Les gris de Tailwind employés au repos. **Leur ordre est le sujet** : le gris
 * le plus FONCÉ va sur le fond CLAIR.
 */
export const GRIS_AU_REPOS = { clair: '#64748B', sombre: '#94A3B8' } as const;

/**
 * L'encre de l'onglet actif — la famille du mangue, par thème.
 *
 * Mêmes valeurs et même raison que la barre native du téléphone (D249) : le
 * mangue PUR rend 2,14:1 sur blanc, donc le thème clair prend la variante
 * assombrie. *Une seule couleur ne peut pas servir deux fonds opposés.*
 */
export const ENCRE_ACTIVE = { clair: MANGO.profond, sombre: MANGO.repos } as const;

/**
 * Les classes Tailwind correspondantes, écrites ICI et nulle part ailleurs.
 *
 * *Une source de vérité que l'on n'importe pas est un commentaire* (D110) : le
 * composant consomme ces chaînes, il ne les réécrit pas.
 */
export const CLASSES_BARRE = {
  /**
   * **L'ICÔNE de l'onglet où l'on se trouve.** `mango-deep` vaut
   * `ENCRE_ACTIVE.clair` : **3,31:1** sur blanc, au-dessus du seuil de **3:1**
   * d'un composant d'interface (WCAG 1.4.11).
   */
  actifIcone: 'text-mango-deep dark:text-mango',
  /**
   * **LE LIBELLÉ de l'onglet où l'on se trouve — et ce n'est pas le même seuil**
   * (R39.3, D308).
   *
   * D249 avait donné UNE couleur à l'onglet actif, icône et libellé confondus :
   * `mango-deep` à **3,31:1**, ce qui suffit à une icône (1.4.11 : 3:1) et **pas
   * à un texte** (1.4.3 : 4,5:1). Mesuré à l'écran : « Accueil » et « Suivi »
   * rendaient 3,31:1. *Un libellé et son icône ne sont pas soumis au même seuil,
   * donc ils ne portent pas forcément la même couleur.*
   *
   * **ET LE TÉLÉPHONE L'AVAIT DÉJÀ FAIT** : `LIBELLE_BARRE_ACTIF`
   * (`apps/mobile/src/lib/couleurs.ts`) vaut `MANGUE_SELECTION` **#804D00** à
   * **5,40:1**, avec le motif écrit — « c'est du TEXTE (seuil 4,5:1) ». Le site
   * emploie l'encre que SA charte possède déjà (`on-tint`, **7,09:1**) plutôt
   * qu'un onzième rôle : *deux fronts, deux teintes pour un même rôle* reste une
   * dette de parité NOMMÉE, pas un jeton de plus.
   */
  actifLibelle: 'text-mango-on-tint dark:text-mango-on-dark',
  /** Les autres. Le gris FONCÉ en clair, le gris CLAIR en sombre. */
  repos: 'text-slate-500 dark:text-slate-400',
} as const;
