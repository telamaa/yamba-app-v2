/**
 * instant-relatif.ts — « il y a 5 min », « hier à 14:32 » (D173)
 * ==============================================================
 * Les deux fronts affichaient l'heure ABSOLUE d'un message
 * (`toLocaleTimeString`). Dans un fil où l'on répond en quelques minutes, « 14:32 »
 * oblige à faire la soustraction soi-même ; et sur un fil de plusieurs jours, il
 * ne dit même pas de quel jour il s'agit.
 *
 * ── CE MODULE REND UNE DÉCISION, PAS UNE PHRASE ─────────────────────────────
 * Il ne formate rien : il rend la FORME à employer, et l'instant quand il faut
 * une date. Deux raisons, et la seconde est une règle du dépôt :
 *
 * ① *Un nombre s'écrit dans la langue de celui qui le lit* (D108), et cette
 *    règle n'a qu'un domicile PAR FRONT. Formater ici imposerait une locale aux
 *    deux.
 * ② Le module reste PUR et sans aucun import, donc éprouvable par le harnais
 *    `testEnvironment: node` (A223) sans `Intl` ni horloge.
 *
 * ── LES SEUILS SONT CEUX DE `ancienneteDe`, PAS DE NOUVEAUX ─────────────────
 * `boite.ts` porte déjà `MINUTE`/`HEURE`/`JOUR` et sert les notifications et les
 * clés d'accès. **Inventer d'autres seuils ferait écrire deux âges différents
 * pour un même écart** — le défaut de D110 que ce dépôt vient de payer sur les
 * tons. Une fiche confronte les deux modules sur leur plage commune.
 *
 * Ce qui est NOUVEAU ici, et que `ancienneteDe` ne sait pas faire : « à
 * l'instant », la conscience du CALENDRIER (« hier »), et le repli sur une date.
 *
 * ── POURQUOI LE CALENDRIER ET NON 24 HEURES ─────────────────────────────────
 * Un message de 23h50 lu à 00h30 a quarante minutes : c'est « il y a 40 min »,
 * pas « hier ». Et un message d'hier 14h00 lu ce matin a vingt heures : « il y a
 * 20 h » serait exact et illisible — on attend « hier à 14:00 ».
 *
 * **La bascule se fait donc au changement de JOUR, pas au bout de 24 h.** C'est
 * ce que les humains attendent, et c'est la seule raison pour laquelle ce module
 * a besoin d'un fuseau : celui du lecteur, que `Date` lui donne.
 */

/** Les seuils, repris de `boite.ts`. Une fiche vérifie qu'ils n'ont pas dérivé. */
export const MINUTE_MS = 60_000;
export const HEURE_MS = 60 * MINUTE_MS;

/**
 * **La cadence de rafraîchissement.** « il y a N min » devient faux au bout
 * d'une minute ; un rafraîchissement toutes les trente secondes le garde donc à
 * moins de trente secondes de la vérité, pour un réveil deux fois par minute.
 *
 * *Une seconde serait soixante fois plus de rendus pour une exactitude que
 * personne ne mesure* — et sur un fil de cinquante bulles, soixante fois plus de
 * travail à chaque seconde.
 */
export const CADENCE_DE_RAFRAICHISSEMENT_MS = 30_000;

/**
 * La forme à employer. **`instantMs` n'est présent que là où le front doit
 * formater une heure ou une date** : le porter partout inviterait à l'utiliser
 * dans les cas relatifs, et à réintroduire une heure absolue là où on vient de
 * la retirer.
 */
export type InstantRelatif =
  | { forme: 'a-l-instant' }
  | { forme: 'minutes'; valeur: number }
  | { forme: 'heures'; valeur: number }
  | { forme: 'hier'; instantMs: number }
  | { forme: 'date'; instantMs: number };

/** Le jour calendaire local d'un instant, comme nombre comparable. */
function jourLocal(ms: number): number {
  const d = new Date(ms);
  // `getFullYear`/`getMonth`/`getDate` sont LOCAUX : c'est le fuseau du lecteur,
  // et c'est exactement celui qu'il faut. Un calcul en UTC ferait basculer
  // « hier » au mauvais moment pour tout le monde sauf Londres en hiver.
  return d.getFullYear() * 10_000 + (d.getMonth() + 1) * 100 + d.getDate();
}

/**
 * Comment écrire le moment d'un message.
 *
 * **Un instant illisible ou FUTUR rend « à l'instant »**, et ce n'est pas de la
 * complaisance : l'horloge de l'appareil peut être en avance sur le serveur de
 * quelques secondes, et « il y a -3 min » serait la seule chose impossible à
 * lire. *Dans le doute, la forme qui reste vraie si l'écart est nul.*
 */
export function instantRelatif(iso: string, maintenantMs: number): InstantRelatif {
  const instant = new Date(iso).getTime();
  if (Number.isNaN(instant)) return { forme: 'a-l-instant' };

  const ecart = maintenantMs - instant;
  if (ecart < MINUTE_MS) return { forme: 'a-l-instant' };

  const jourDuMessage = jourLocal(instant);
  const jourCourant = jourLocal(maintenantMs);

  // Moins d'une heure : toujours en minutes, même à cheval sur minuit.
  if (ecart < HEURE_MS) return { forme: 'minutes', valeur: Math.floor(ecart / MINUTE_MS) };

  // Le MÊME jour calendaire : en heures.
  if (jourDuMessage === jourCourant) {
    return { forme: 'heures', valeur: Math.floor(ecart / HEURE_MS) };
  }

  // La veille : « hier à HH:MM ». On compare les JOURS, pas les écarts — c'est
  // ce qui fait que 23h50 lu à 00h30 reste « il y a 40 min » (traité plus haut)
  // et que 14h00 d'hier n'est pas « il y a 20 h ».
  if (jourDuMessage === jourLocal(maintenantMs - 24 * HEURE_MS)) {
    return { forme: 'hier', instantMs: instant };
  }

  return { forme: 'date', instantMs: instant };
}

/**
 * La clé i18n d'une forme. **Calculée**, donc invisible à `tsc` comme au
 * contrôle i18n de la CI — l'angle mort de D83. Une fiche épingle les cinq clés
 * dans les quatre dictionnaires.
 */
export function cleDeLaForme(forme: InstantRelatif['forme']): string {
  return `heure.${forme}`;
}

/**
 * Faut-il encore rafraîchir cet instant ? **Non quand il ne bougera plus.**
 *
 * « hier à 14:32 » et une date ne changent pas d'une minute à l'autre : les
 * laisser dans la boucle de rafraîchissement ferait re-rendre un fil entier de
 * messages anciens toutes les trente secondes pour rien. *Un rafraîchissement
 * qui ne change jamais rien est une dépense, pas une précaution.*
 *
 * Nuance : « hier » DEVIENDRA une date au prochain minuit. Le rendre immuable
 * serait faux à la journée près — mais un fil ouvert depuis minuit est un cas où
 * le prochain message rafraîchira tout. *On choisit l'économie, et on écrit
 * pourquoi.*
 */
export function doitSeRafraichir(forme: InstantRelatif['forme']): boolean {
  return forme === 'a-l-instant' || forme === 'minutes' || forme === 'heures';
}
