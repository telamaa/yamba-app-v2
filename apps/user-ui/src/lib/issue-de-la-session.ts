/**
 * issue-de-la-session.ts — **R18.4 : le jumeau du site**
 * =======================================================
 * **MÊME RÈGLE QUE LE TÉLÉPHONE, MÊME DÉFAUT TROUVÉ.** R18 a montré que l'app
 * concluait « déconnecté » sur un silence du serveur. Le site le faisait aussi,
 * autrement : dans l'intercepteur d'`api-client.ts`, le `catch` du
 * rafraîchissement attrapait **n'importe quel** échec — panne réseau, 500,
 * requête abandonnée — et ouvrait la fenêtre « **ta session a expiré** ».
 *
 * Or les jetons du site vivent dans des **cookies** : ils survivaient à cette
 * fenêtre. Un membre parfaitement connecté lisait donc qu'il ne l'était plus —
 * le symptôme rapporté sur le téléphone, transposé au navigateur.
 *
 * ── LA RÈGLE, POUR LA TROISIÈME FOIS DANS CE DÉPÔT ──────────────────────────
 *   | ce qu'on sait | issue | pourquoi |
 *   |---|---|---|
 *   | le serveur répond 401 / 403 | **refus** | une réponse |
 *   | le serveur ne répond pas, ou répond 5xx | **silence** | on n'a pas pu demander |
 *
 * D246 et D247 l'ont posée pour le relais de lieux (*« indisponible » n'est pas
 * « aucun résultat »*), D256 pour la session du téléphone. *Une règle qu'on
 * réécrit trois fois est une règle qu'il faut nommer.*
 *
 * ── POURQUOI UNE COPIE, ET NON UN PAQUET PARTAGÉ ────────────────────────────
 * Le téléphone ne peut pas importer le code du site, et l'inverse non plus : ce
 * sont deux projets Nx, et *un `import` à travers une frontière de projet est
 * une dépendance de construction* (D93). Le dépôt duplique donc ses règles
 * pures entre fronts — `parcel-weight.ts`, `search-facets.ts`,
 * `pricing-example.ts`, `adresse-saisie.ts` — **avec une fiche qui compare les
 * deux**. Celle-ci compare les CORPS normalisés des deux implémentations, pas
 * leurs sorties : *une comparaison de sorties n'attrape que les cas qu'on a
 * pensé à écrire* (A224 lot 3).
 *
 * Module **pur, zéro import**.
 */

/** Les codes par lesquels le serveur dit « non » — une réponse, donc une certitude. */
export const REFUS_DU_SERVEUR = [401, 403] as const;

/**
 * Un refus explicite du serveur, par opposition à un silence.
 *
 * Accepte la forme d'erreur d'axios (`error.response.status`) **et** la forme
 * plate (`error.status`) : *une règle qui ne reconnaît qu'une bibliothèque
 * devient fausse le jour où l'on en change.*
 */
export function estUnRefusDuServeur(echec: unknown): boolean {
  if (typeof echec !== 'object' || echec === null) return false;
  const plat = (echec as { status?: unknown }).status;
  if (typeof plat === 'number') return (REFUS_DU_SERVEUR as readonly number[]).includes(plat);
  const reponse = (echec as { response?: { status?: unknown } }).response;
  const imbrique = reponse?.status;
  return typeof imbrique === 'number' && (REFUS_DU_SERVEUR as readonly number[]).includes(imbrique);
}

/**
 * **FAUT-IL DIRE AU MEMBRE QUE SA SESSION A EXPIRÉ ?**
 *
 * Seulement si le serveur l'a dit. Sur un silence, on se tait : le membre
 * refera son geste, et le rafraîchissement suivant tranchera. *On n'annonce pas
 * une expiration qu'on n'a pas constatée.*
 */
export function faudraAnnoncerLExpiration(echec: unknown): boolean {
  return estUnRefusDuServeur(echec);
}

/**
 * **FAUT-IL OUBLIER LA MARQUE DE SESSION ?** Même réponse, même raison : la
 * marque sert à savoir s'il y avait quelque chose à perdre. L'effacer sur un
 * silence ferait disparaître, au prochain vrai refus, l'information qui permet
 * de distinguer un membre déconnecté d'un visiteur qui n'a jamais eu de compte.
 */
export function faudraOublierLaMarque(echec: unknown): boolean {
  return estUnRefusDuServeur(echec);
}
