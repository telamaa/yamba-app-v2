/**
 * url-sans-adresse.ts — une adresse ne sort jamais dans un journal (R16.4, D263)
 * ================================================================================
 * **LE DÉFAUT, MESURÉ LE 10/12/2026 : l'adresse tapée par un membre partait en
 * clair dans le journal du gateway, à chaque frappe.**
 *
 * `apps/api-gateway/src/main.ts` monte `morgan("dev")`. Lu dans le paquet
 * installé plutôt que supposé : le format `dev` est `:method :url :status …`,
 * et le jeton `:url` rend `req.originalUrl || req.url` — **query string
 * comprise** (`node_modules/morgan/index.js:252`).
 *
 * Or l'autocomplétion de lieux est un **GET** dont le texte tapé est un
 * paramètre d'URL (`PlaceAutocompleteQuerySchema` : `input`, 2 à 100
 * caractères). Chaque `GET /api/places/autocomplete?input=12+rue+de+la+Paix`
 * était donc écrit tel quel.
 *
 * **Et il y a un second chemin, vers un TIERS** : `captureServerError` envoie
 * `extra: { path: req.originalUrl }` à Sentry. Sur une 5xx du relais Places,
 * l'adresse partait chez un service externe — une fuite qui survit à la
 * rotation des journaux.
 *
 * ── CE QUE CE MODULE FAIT, ET CE QU'IL NE FAIT PAS ──────────────────────────
 * **On rédige la VALEUR, jamais le PARAMÈTRE.** `?input=…` reste lisible :
 * sans le nom, un journal ne dit plus quelle requête a échoué, et on
 * remplacerait un défaut de confidentialité par un défaut de diagnostic. Le
 * chemin, le verbe, le statut et le temps de réponse sont intacts.
 *
 * *Rédiger n'est pas effacer.*
 *
 * ── POURQUOI ICI ────────────────────────────────────────────────────────────
 * Module **pur, zéro import**, donc lisible par les harnais
 * `testEnvironment: node`. Il a **deux** consommateurs — le jeton morgan du
 * gateway et `captureServerError` — et c'est précisément pour cela qu'il ne vit
 * ni dans l'un ni dans l'autre : *une règle écrite dans le composant qui s'en
 * sert ne protège qu'une page* (D93).
 *
 * Aucun alias webpack à ajouter : le gateway et les cinq services portent déjà
 * l'alias générique `@packages`.
 */

/**
 * Les paramètres de requête dont la VALEUR peut désigner un lieu saisi ou
 * choisi par un membre.
 *
 * **Cette liste ne se maintient pas à la main : une fiche la confronte aux
 * schémas de query du contrat**, et un paramètre neuf non classé rougit. Une
 * liste écrite aujourd'hui serait fausse au prochain ajout, **en silence** —
 * c'est le défaut que D252 et A224 lot 5 ont appris à remplacer par un
 * recensement.
 */
export const PARAMETRES_SENSIBLES: readonly string[] = [
  /** Le texte que la personne tape dans un champ d'adresse. Le plus grave. */
  'input',
  /** Désigne un lieu précis chez Google : ce n'est pas une rue, mais ça la retrouve. */
  'placeId',
];

/** Ce qui remplace une valeur rédigée. Court, et reconnaissable dans un journal. */
export const MARQUE_DE_REDACTION = '[rédigé]';

/**
 * Rend l'URL privée de ce qui désigne un lieu.
 *
 * Tolérante par construction : une URL illisible est rendue **telle quelle
 * amputée de sa query**, jamais propagée entière. *En cas de doute sur une
 * donnée privée, on en dit moins, pas plus.*
 *
 * @param url chemin + query, tel que `req.originalUrl` le donne
 */
export function redigerLUrl(url: string): string {
  if (typeof url !== 'string' || url.length === 0) return '';

  const separateur = url.indexOf('?');
  if (separateur === -1) return url;

  const chemin = url.slice(0, separateur);
  const query = url.slice(separateur + 1);

  // Pas de `URL` ni de `URLSearchParams` : le premier exige une base, le second
  // RÉÉCRIT l'encodage de tout ce qu'il touche — un journal cesserait alors de
  // montrer ce qui est vraiment passé sur le fil. On ne touche qu'aux valeurs
  // visées, et on laisse le reste à l'octet près.
  const redigee = query
    .split('&')
    .map((couple) => {
      const egal = couple.indexOf('=');
      if (egal === -1) return couple;
      const nom = couple.slice(0, egal);
      return PARAMETRES_SENSIBLES.includes(nom) ? `${nom}=${MARQUE_DE_REDACTION}` : couple;
    })
    .join('&');

  return `${chemin}?${redigee}`;
}
