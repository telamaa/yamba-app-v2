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
  /**
   * R16.4 bis — AJOUTÉS LE 18/12/2026, APRÈS CONFRONTATION AUX CINQ CONTRATS.
   *
   * D263 avait fermé les deux paramètres du défaut qu'il corrigeait, et **rien
   * n'avait vérifié les quarante-huit autres**. Les contrats OpenAPI déclarent
   * **50 paramètres de requête**, et leurs propres descriptions en dénoncent
   * quatre de plus :
   */
  /**
   * ⛔ `GET /admin/users` — la description du contrat dit, mot pour mot :
   * **« Name, email, phone »**. On expurgeait l'adresse tapée par le MEMBRE et
   * on journalisait **la recherche de son e-mail par un OPÉRATEUR** : la même
   * doctrine, fermée d'un côté et ouverte de l'autre.
   *
   * ⚠️ Conséquence assumée : `q` filtre aussi `GET /admin/trips` (« Ville ou
   * identifiant du trajet »), qui n'est pas sensible. On expurge **par NOM**, on
   * y perd donc une information de confort — *une liste par point d'entrée
   * serait une seconde vérité à tenir à jour.*
   */
  'q',
  /** ⛔ `GET /admin/audit` et son export : la description dit « Adresse IP exacte ». */
  'ip',
  /**
   * ⛔ Le motif d'un export de données personnelles (≥ 20 caractères, imposé par
   * D60 2A). C'est du **texte libre écrit par un administrateur**, qui nomme
   * souvent la personne concernée — et il voyage en paramètre d'URL.
   */
  'reason',
  /**
   * ⛔ **`sessionToken` A ÉTÉ EXAMINÉ ET DÉLIBÉRÉMENT LAISSÉ DEHORS.**
   *
   * Premier réflexe : l'expurger, parce qu'il est **le MÊME jeton** pour toute
   * une saisie et qu'il regroupe donc les frappes d'une même personne dans le
   * journal. **Mais D263 l'avait déjà classé**, avec une raison écrite — *« un
   * jeton opaque fabriqué par le client pour grouper la facturation Google ; il
   * ne porte aucune donnée du membre »* — et cette raison tient : les VALEURS
   * (`input`, `placeId`) sont déjà expurgées, donc le regroupement ne révèle
   * que « quelqu'un a tapé N caractères ». Le jeton sert en revanche à
   * diagnostiquer la facturation.
   *
   * *On ne renverse pas une décision écrite avec un argument plus faible que
   * celui qui est écrit.* L'exception reste dans `journal-sans-adresse.spec.ts`.
   */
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
