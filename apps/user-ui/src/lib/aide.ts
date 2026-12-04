/**
 * aide.ts — l'adresse du support, côté site (D179 lot 3b)
 * ========================================================
 * **Une seule adresse pour les deux fronts.** Le téléphone porte la même valeur
 * dans `apps/mobile/src/lib/aide.ts`, et une fiche compare les deux : *deux
 * adresses de support valent moins qu'une.*
 *
 * Elle n'est pas lue d'une variable d'environnement, et c'est délibéré :
 * `SUPPORT_EMAIL` est une variable SERVEUR (notification-service, e-mails de
 * litige). L'exposer au client demanderait une `NEXT_PUBLIC_*`, donc une valeur
 * embarquée dans le bundle — *ce qui est embarqué dans un bundle est public de
 * toute façon*, et une adresse de support est publique par nature.
 */
export const ADRESSE_DU_SUPPORT = "support@yamba.app";
