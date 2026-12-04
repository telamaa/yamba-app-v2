/**
 * format-user.ts — les deux formateurs du site, qui DÉLÈGUENT désormais (D172)
 * =============================================================================
 * **CE FICHIER PORTAIT LE DÉFAUT, et il le portait deux fois.**
 *
 * ```ts
 * // AVANT
 * firstName.charAt(0).toUpperCase() + firstName.slice(1).toLowerCase()
 * ```
 *
 * ① Ce `toLowerCase()` **détruit des noms réels** — « McDonald » → « Mcdonald »,
 *    « DiCaprio » → « Dicaprio », « van der Sar » → « Van der sar » — et il ne
 *    réparait même pas le cas visé : « jean-pierre » devenait « Jean-pierre ».
 * ② `getUserInitials` prenait `charAt(0)` sur la valeur BRUTE : « goio » rendait
 *    « g ». C'est le défaut de D88, et **la cinquième copie** trouvée dans ce
 *    dépôt après les quatre qu'A224 lot 4 avait comptées.
 *
 * Les deux fonctions restent, avec leur signature, parce que des appelants les
 * utilisent — mais elles ne décident plus rien : la règle vit dans
 * `@packages/noms`, partagée avec les services, et le téléphone en garde une
 * copie octet pour octet. *Une source de vérité que l'on n'importe pas est un
 * commentaire* (D110).
 */
import { nomCompletMisEnForme, nomMisEnForme } from "@packages/noms";

/**
 * Les initiales, depuis les noms MIS EN FORME.
 *
 * « Enrique » + « Goio » → « EG » · « enrique » + « goio » → « EG » aussi, là
 * où l'ancienne version rendait « EG » par chance (elle capitalisait l'initiale)
 * mais `formatDisplayName`, lui, rendait « Jean-pierre ».
 *
 * Le repli « U » est conservé : il est affiché dans une pastille, où une chaîne
 * vide laisserait un cercle muet.
 */
export function getUserInitials(firstName?: string | null, lastName?: string | null): string {
  const first = nomMisEnForme(firstName).charAt(0);
  const last = nomMisEnForme(lastName).charAt(0);
  return `${first}${last}` || "U";
}

/**
 * Le nom complet. **Il ne met plus le nom de famille en CAPITALES.**
 *
 * L'ancienne version rendait « Enrique GOIO » (`lastName.toUpperCase()`). Le
 * tout-capitales est la convention des formulaires administratifs, pas celle
 * d'un produit qui tutoie ses membres — et ce n'était pas la demande.
 *
 * Le repli « — » est conservé ICI et non dans la règle partagée : un tiret
 * cadratin a du sens dans un tableau du tableau de bord, et aucun dans un
 * e-mail ou un reçu. *Un repli décoratif placé dans un formateur partagé se
 * retrouve là où l'appelant aurait voulu ne rien écrire du tout.*
 */
export function formatDisplayName(firstName?: string | null, lastName?: string | null): string {
  return nomCompletMisEnForme(firstName, lastName) || "—";
}
