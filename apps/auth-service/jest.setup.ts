/**
 * jest.setup.ts — les secrets dont les fiches ont besoin, posés UNE fois
 * ======================================================================
 * **Pourquoi ce fichier existe : le même piège a été payé DEUX fois.**
 *
 * `resoudreLePoivre()` (D157 1C) **refuse de retomber sur une constante** et jette
 * quand ni `OTP_PEPPER` ni `ACCESS_TOKEN_SECRET` ne sont posés. C'est la bonne
 * conduite — un code à usage unique ne peut pas être empreint sans poivre.
 *
 * Mais **en local, Nx charge le `.env` racine ; en CI, il n'y a pas de `.env`.**
 * Toute fiche qui appelle le moteur RÉEL est donc verte au poste de travail et
 * rouge en intégration. C'est arrivé sur la PR #477 (quatre fiches de
 * `otp-formes-de-refus.spec.ts`, qui a posé son poivre elle-même et écrit la
 * leçon dans son en-tête), puis **à nouveau** sur la PR #493 (neuf fiches de
 * `otp-envoi-decide.spec.ts`), trois semaines plus tard, dans le même dossier.
 *
 * *Une leçon écrite n'est pas une leçon apprise : ce qui empêche la répétition
 * est la STRUCTURE, pas la mémoire* (D105). D'où ce fichier, chargé par
 * `setupFiles` avant chaque suite : aucune fiche n'a plus à y penser.
 *
 * **`??=` et non `=`** : si l'environnement pose une vraie valeur (poste de
 * développement, recette), elle gagne. On comble un vide, on ne masque rien.
 *
 * **Ce que ce fichier NE fait PAS** : il ne désarme aucune propriété. « Le
 * moteur refuse sans poivre » reste éprouvé par `otp-empreinte.spec.ts`, qui
 * appelle `resoudreLePoivre({ … })` avec un environnement **injecté** — donc
 * indifférent à `process.env`. *Un décor global qui ferait taire une fiche de
 * sécurité serait pire que le piège qu'il corrige.*
 */
process.env.OTP_PEPPER ??= "poivre-de-fiche-qui-ne-depend-d-aucun-env";
