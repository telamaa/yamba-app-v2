/**
 * barre-mobile-du-site.ts — les couleurs de la barre basse du site (D249).
 * ==========================================================================
 * **LA RÈGLE SORT DU COMPOSANT POUR POUVOIR ÊTRE MESURÉE.** `DashboardMobileNav`
 * portait ses couleurs en classes et en style en ligne ; aucune fiche ne pouvait
 * les lire, et le balayage de D249 y a trouvé un défaut vieux de longtemps :
 * **l'icône INACTIVE rendait 2,56:1 en thème clair**, sous le seuil de 3:1.
 *
 * Le défaut est instructif parce qu'il n'est pas une faute de goût : la PAIRE
 * était juste, les deux CÔTÉS étaient permutés — `text-slate-400
 * dark:text-slate-500`, c'est-à-dire le gris le plus clair sur le fond le plus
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
  /** L'onglet où l'on se trouve. `mango-deep` vaut `ENCRE_ACTIVE.clair`. */
  actif: 'text-mango-deep dark:text-mango',
  /** Les autres. Le gris FONCÉ en clair, le gris CLAIR en sombre. */
  repos: 'text-slate-500 dark:text-slate-400',
} as const;
