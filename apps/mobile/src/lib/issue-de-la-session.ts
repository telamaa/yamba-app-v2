/**
 * issue-de-la-session.ts — **R18 : « je n'ai pas pu demander » n'est pas « il n'y a personne »**
 * ==============================================================================================
 * **LE RETOUR, MOT POUR MOT** (iPhone physique, 09/12/2026) : *« quand je
 * recharge l'appli il me propose de me connecter, ce que je ne fais pas, mais
 * pourtant je reste connecté à la précédente session. »*
 *
 * Les deux faits coexistaient, et c'est ce qui nommait la cause : l'app
 * concluait « anonyme » **alors que les jetons étaient toujours là**.
 *
 * ── LES DEUX ENDROITS QUI CONFONDAIENT ──────────────────────────────────────
 * ① `session-context.tsx` restaurait ainsi :
 *
 *      const sessionUser = hasSession ? await me().catch(() => null) : null;
 *      setStatus(sessionUser !== null ? 'authenticated' : 'anonymous');
 *
 *    `.catch(() => null)` avale **toute** panne — réseau pas encore prêt après
 *    un rechargement, 500, délai dépassé — et conclut « anonyme ». D'où l'écran
 *    de connexion. Les jetons, eux, restaient valides : d'où « je reste
 *    connecté ».
 *
 * ② `client.ts` faisait pire. Le `catch` réseau de `doRefresh` portait ce
 *    commentaire : *« Panne réseau : on n'invalide PAS la session »* — et
 *    rendait `false`, sur quoi `refreshSession` appelait `clearTokens()`. **Le
 *    commentaire disait l'intention, le code faisait le contraire** : une coupure
 *    réseau DÉTRUISAIT une session valide.
 *
 *    > *Une intention n'est pas une garde* (D246, mot pour mot).
 *
 * ── LA RÈGLE, ET C'EST CELLE DU RELAIS DE LIEUX ─────────────────────────────
 * Le dépôt a déjà tranché cette question deux fois, sur l'autocomplétion :
 * *« indisponible » n'est PAS « aucun résultat », et la distinction est le
 * sujet* (D246, D247). Une session se décide pareil :
 *
 *   | ce qu'on sait | issue | pourquoi |
 *   |---|---|---|
 *   | aucun jeton | **anonyme** | certitude : personne ne s'est connecté |
 *   | le serveur a répondu « non » (401, 403) | **anonyme** | une réponse, pas un silence |
 *   | le serveur n'a pas répondu (réseau, 5xx, délai) | **indéterminée** | on n'a pas pu demander |
 *
 * Et une issue **indéterminée** ne route nulle part : *un état par défaut qui
 * ressemble à une réponse est un mensonge au premier rendu.*
 *
 * Module **pur, zéro import** : il décide, il n'appelle rien. Les fiches
 * l'exercent sans réseau ni trousseau.
 */

/** Ce qu'une tentative de restauration permet de conclure. */
export const ISSUES = ['authentifiee', 'anonyme', 'indeterminee'] as const;
export type IssueDeLaSession = (typeof ISSUES)[number];

/**
 * Les codes HTTP par lesquels le serveur dit **« non »** — une réponse, donc
 * une certitude. Tout le reste est un silence.
 *
 * 403 y figure : un compte suspendu reçoit 401 (`isAuthenticated`), mais une
 * route peut refuser un jeton valide — dans les deux cas le serveur a parlé.
 */
export const REFUS_DU_SERVEUR = [401, 403] as const;

/** Un refus explicite du serveur, par opposition à un silence. */
export function estUnRefusDuServeur(echec: unknown): boolean {
  if (typeof echec !== 'object' || echec === null) return false;
  const statut = (echec as { status?: unknown }).status;
  return typeof statut === 'number' && (REFUS_DU_SERVEUR as readonly number[]).includes(statut);
}

/**
 * **CE QUE L'ON PEUT CONCLURE, et rien de plus.**
 *
 * `echec` est l'erreur levée par la vérification (`me()`, ou le
 * rafraîchissement), ou `null` si elle a réussi.
 */
export function issueDeLaSession(entree: {
  readonly aUnJeton: boolean;
  readonly echec: unknown | null;
}): IssueDeLaSession {
  // Aucun jeton : la seule certitude d'absence qui existe.
  if (!entree.aUnJeton) return 'anonyme';
  // Vérification réussie.
  if (entree.echec === null) return 'authentifiee';
  // Le serveur a répondu « non ».
  if (estUnRefusDuServeur(entree.echec)) return 'anonyme';
  // Le serveur n'a pas répondu : on ne sait pas.
  return 'indeterminee';
}

/**
 * **FAUT-IL JETER LES JETONS ?** Seulement sur un refus du serveur.
 *
 * C'est la correction du défaut ② : une coupure réseau détruisait une session
 * valide. *On ne jette pas une clé parce qu'on n'a pas pu essayer la porte.*
 */
export function faudraOublierLesJetons(echec: unknown | null): boolean {
  return echec !== null && estUnRefusDuServeur(echec);
}

/**
 * Les délais entre deux tentatives, en millisecondes.
 *
 * Trois essais, et le premier est **immédiat après 300 ms** : le cas visé est
 * un réseau qui n'est pas encore prêt au rechargement de l'app, pas une panne
 * durable. Au-delà, marteler ne sert à rien — c'est ce que le disjoncteur de
 * `client.ts` protège déjà.
 *
 * *Un repli qui attend trois secondes au démarrage coûte plus cher que le
 * défaut qu'il corrige* : R18.6 exige qu'une session réellement expirée mène à
 * l'écran de connexion **sans attente perceptible**, et un refus du serveur est
 * immédiat — il ne passe jamais par ces délais.
 */
export const DELAIS_DE_REPRISE_MS = [300, 900] as const;

/** Reste-t-il une tentative après celle-ci ? */
export function peutReessayer(tentative: number): boolean {
  return tentative < DELAIS_DE_REPRISE_MS.length;
}

/** Le délai avant la tentative suivante, ou `null` s'il n'y en a plus. */
export function delaiAvantLaReprise(tentative: number): number | null {
  return DELAIS_DE_REPRISE_MS[tentative] ?? null;
}

/* ── R18.7 / D336 — LA REPRISE, APRÈS QUE LA RESTAURATION A RENONCÉ ───────── */

/**
 * **LE DÉLAI DE LA SEULE TENTATIVE TARDIVE.**
 *
 * Les deux reprises de `DELAIS_DE_REPRISE_MS` couvrent un réseau qui n'est pas
 * encore prêt (1,2 s en tout). Au-delà, la restauration renonce — à raison :
 * bloquer sur un écran d'amorce ferait d'une coupure un blocage total.
 *
 * Mais le membre qui **n'arrière-plane jamais** resterait alors devant une page
 * de connexion dont l'app n'a pas besoin, jusqu'au prochain démarrage à froid.
 * D'où **une** tentative de plus, cinq secondes après — assez tard pour qu'un
 * réseau revenu le soit vraiment, assez tôt pour qu'on n'ait pas encore tapé
 * « Se connecter ». *Marteler ne sert à rien ; attendre indéfiniment non plus.*
 */
export const DELAI_DE_LA_REPRISE_TARDIVE_MS = 5_000;

/**
 * **FAUT-IL REPRENDRE LA SESSION ?**
 *
 * La garde tient en deux faits, et **aucun des deux n'est un drapeau ajouté pour
 * l'occasion** :
 *
 * · le statut dit **`anonymous`** — il n'y a rien à reprendre si on est déjà
 *   connecté, et rien à conclure si la restauration est encore en cours ;
 * · **un jeton de rafraîchissement subsiste**. C'est le signal établi par
 *   `bootstrapSession` : `refreshSession` ne jette les jetons que sur un **refus
 *   du serveur** (401, 403) ; sur un silence il les garde. Donc *« il reste un
 *   jeton »* veut dire *« le serveur n'a jamais dit non »*.
 *
 * **R18.6 tient donc par construction** : une session réellement expirée n'a plus
 * de jeton, donc n'est jamais retentée, donc mène à l'écran de connexion sans
 * attente perceptible. *On lit l'effet plutôt que d'ajouter un canal.*
 */
export function faudraitReprendreLaSession(entree: {
  readonly statut: string;
  readonly aUnJetonDeRafraichissement: boolean;
}): boolean {
  return entree.statut === 'anonymous' && entree.aUnJetonDeRafraichissement;
}
