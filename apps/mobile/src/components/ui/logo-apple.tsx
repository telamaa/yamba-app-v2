/**
 * logo-apple.tsx — rendu GÉNÉRIQUE : rien.
 * =========================================
 * Le bouton « Sign in with Apple » ne paraît que sur iOS (voir
 * `lib/connexions-sociales.ts`), donc ce jumeau ne dessine rien. Il existe parce que
 * `modules-ios-seuls.spec.ts` l'exige : un fichier `.ios.tsx` n'est permis qu'avec un
 * voisin générique ou Android.
 */
export function LogoApple(_: { taille: number; couleur: string }) {
  return null;
}
