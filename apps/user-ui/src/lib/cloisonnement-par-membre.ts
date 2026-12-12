/**
 * cloisonnement-par-membre.ts — **R00.5 : chaque donnée locale sous son propriétaire**
 * =====================================================================================
 * **CE QUE D170 A FAIT, ET CE QU'IL RESTAIT.** D170 a donné à la session une
 * sortie unique : à la déconnexion **et avant toute connexion**, le cache de
 * requêtes est vidé et une liste de clés est effacée. Cela ferme la fuite entre
 * comptes — *tant que la clé figure dans la liste.*
 *
 * Or trois familles de clés du site sont **construites dynamiquement** :
 *
 * | famille | forme |
 * |---|---|
 * | paiement en attente | `yamba.booking.pendingPayment:<tripId>` |
 * | brouillon de réservation | la clé est un paramètre du hook |
 * | état de formulaire | `yamba:form:<clé>` |
 *
 * Aucune ne pouvait figurer dans une liste fixe, **et aucune n'y figure**. Elles
 * survivaient donc à la déconnexion : sur le même onglet, B pouvait lire le
 * paiement en attente ou le brouillon de A pour le même trajet. Le module de
 * nettoyage l'avait d'ailleurs prédit sur lui-même — *« une liste de dix-huit
 * clés est une liste où la dix-neuvième ne serait pas »*.
 *
 * ── LE REMÈDE EST UN ESPACE DE NOMS, PAS UNE LISTE ──────────────────────────
 * Toute donnée locale **appartenant à un membre** vit sous `u:<id>:`. Trois
 * conséquences, et c'est tout l'intérêt :
 *   ① **B ne peut pas LIRE A**, même si la clé de A survit : il ne la cherche
 *      jamais, puisqu'il ne lit que son propre espace ;
 *   ② l'effacement devient un **balayage de préfixe** et non une liste — la
 *      dix-neuvième clé est couverte le jour où elle est écrite ;
 *   ③ **A retrouve ses brouillons** en revenant, ce qu'un effacement total
 *      interdisait (arbitrage de l'utilisateur, 09/12/2026).
 *
 * ── LE PIÈGE QUE LE CLOISONNEMENT NAÏF AURAIT CRÉÉ ──────────────────────────
 * **On peut commencer une réservation en VISITEUR puis se connecter au milieu
 * du tunnel.** Ranger les données du visiteur sous `u:anonyme:` et s'arrêter là
 * jetterait son brouillon au moment précis où il s'engage. D'où `clesAMigrer` :
 * à la connexion, l'espace anonyme **déménage** dans celui du membre.
 *
 * *Un cloisonnement qui perd ce qu'il range n'est pas un rangement.*
 *
 * ── CE QUI RESTE HORS DE TOUT ESPACE, ET C'EST UNE LISTE FERMÉE ─────────────
 * Le thème, la langue et le consentement d'audience sont des propriétés de
 * l'**appareil**, pas du compte (arbitrage D147, et `analytics.ts` donne six
 * mois au refus comme à l'accord). Les ranger par membre les ferait oublier à
 * chaque déconnexion — un changement que personne n'a demandé.
 *
 * Module **pur, zéro import** : il décide des noms, il ne touche à aucun
 * stockage. Ce sont les hooks qui lisent et écrivent, parce qu'eux seuls
 * connaissent le membre — *et une fonction qui répond à une question n'écrit
 * jamais* (CQS, le défaut de D83).
 */

/** Le préfixe de tout espace de membre. Court, parce qu'il préfixe chaque clé. */
export const PREFIXE_DE_MEMBRE = 'u:';

/**
 * L'espace du visiteur. Un nom **réservé** : un identifiant Mongo fait vingt-
 * quatre caractères hexadécimaux, donc aucun membre ne peut s'appeler ainsi.
 */
export const ESPACE_ANONYME = 'anonyme';

/**
 * Ce qui ne se cloisonne PAS — propriétés de l'appareil, pas du compte.
 *
 * Cette liste est **lue par une fiche** qui vérifie qu'aucune de ces clés ne
 * reçoit de préfixe : *une liste de ce qui reste, écrite à côté de ce qui se
 * range, est ce qui rend la décision relisible dans six mois* (la forme de
 * `CLES_CONSERVEES`, D170).
 */
export const CLES_DAPPAREIL = ['theme', 'lang', 'yamba_consent'] as const;

/** Cette clé est-elle une propriété de l'appareil, donc hors de tout espace ? */
export function estUneCleDAppareil(cle: string): boolean {
  return (CLES_DAPPAREIL as readonly string[]).includes(cle);
}

/**
 * La clé de `cle` dans l'espace de `idMembre`.
 *
 * `null` ou vide ⇒ l'espace anonyme, **jamais** la clé nue : une clé nue serait
 * lisible par tous les comptes, ce qui est exactement le défaut corrigé.
 *
 * Une clé d'appareil traverse **inchangée** : elle n'appartient à personne.
 */
export function cleCloisonnee(idMembre: string | null | undefined, cle: string): string {
  if (estUneCleDAppareil(cle)) return cle;
  const espace = idMembre !== null && idMembre !== undefined && idMembre.trim().length > 0 ? idMembre.trim() : ESPACE_ANONYME;
  return `${PREFIXE_DE_MEMBRE}${espace}:${cle}`;
}

/**
 * **LA FAMILLE DES ÉTATS DE FORMULAIRE, et sa clé construite UNE fois (R34, D290).**
 *
 * Le préfixe vivait dans `usePersistedFormState.ts`, et la clé s'y construisait
 * **deux fois** : une dans le hook (cloisonnée) et une dans l'écrivain
 * (`seedPersistedFormState`, NUE). Les deux expressions se ressemblaient assez
 * pour qu'on ne les compare jamais, et la seconde a perdu le préremplissage de
 * la recherche pendant des mois.
 *
 * *Deux expressions qui doivent produire la même chaîne et qui vivent à deux
 * endroits finissent par ne plus la produire* — c'est le constat de D110 sur une
 * classe recopiée 51 fois, à l'échelle de deux lignes.
 *
 * Elle est ICI et non dans le hook parce que c'est **le module du
 * cloisonnement** qui a autorité sur la forme d'une clé — et parce qu'ici elle
 * est **pure**, donc une fiche peut l'INTERROGER au lieu de lire le code qui
 * l'emploie. *Un invariant qu'on vérifie en relisant du code n'est gardé que
 * jusqu'à la prochaine réécriture.*
 */
export const PREFIXE_DE_FORMULAIRE = 'yamba:form:';

export function cleDeFormulaire(idMembre: string | null | undefined, cle: string): string {
  return cleCloisonnee(idMembre, `${PREFIXE_DE_FORMULAIRE}${cle}`);
}

/** Cette clé appartient-elle à un espace de membre (le sien ou celui d'un autre) ? */
export function estCloisonnee(cle: string): boolean {
  return cle.startsWith(PREFIXE_DE_MEMBRE) && cle.slice(PREFIXE_DE_MEMBRE.length).includes(':');
}

/** L'espace d'une clé cloisonnée, ou `null` si elle ne l'est pas. */
export function espaceDe(cle: string): string | null {
  if (!estCloisonnee(cle)) return null;
  const reste = cle.slice(PREFIXE_DE_MEMBRE.length);
  const coupe = reste.indexOf(':');
  const espace = reste.slice(0, coupe);
  return espace.length > 0 ? espace : null;
}

/**
 * **CE QU'IL FAUT EFFACER À LA DÉCONNEXION** : tout espace de membre, et
 * l'espace anonyme avec — un visiteur qui se déconnecte ne laisse rien non
 * plus. Les clés d'appareil ne sont jamais rendues.
 *
 * Un **balayage de préfixe**, et c'est le cœur du remède : la clé écrite demain
 * est couverte sans que personne ait à l'inscrire nulle part.
 */
export function clesAOublierAuDepart(toutesLesCles: readonly string[]): string[] {
  return toutesLesCles.filter((cle) => estCloisonnee(cle));
}

/**
 * **CE QU'IL FAUT EFFACER À L'ARRIVÉE D'UN MEMBRE** : les espaces des AUTRES
 * membres. Un filet, pas une redondance : si une déconnexion a été interrompue
 * (onglet fermé, stockage momentanément refusé), les clés de A sont encore là
 * quand B arrive — et B ne doit pas hériter d'un reste.
 *
 * L'espace anonyme est **épargné** ici : il est candidat à la migration.
 */
export function clesDesAutresMembres(toutesLesCles: readonly string[], idMembre: string): string[] {
  const sien = idMembre.trim();
  return toutesLesCles.filter((cle) => {
    const espace = espaceDe(cle);
    return espace !== null && espace !== sien && espace !== ESPACE_ANONYME;
  });
}

/**
 * **LA MIGRATION DU VISITEUR QUI SE CONNECTE.** Rend les couples
 * `{ depuis, vers }` à déménager : l'espace anonyme devient celui du membre.
 *
 * Une clé déjà présente dans l'espace du membre **gagne** — c'est la sienne, et
 * elle est plus récente que ce qu'il a fait avant de se nommer. *Une migration
 * qui écrase ce qu'elle trouve n'est pas une migration, c'est une perte.*
 */
export function clesAMigrer(
  toutesLesCles: readonly string[],
  idMembre: string
): { depuis: string; vers: string }[] {
  const sien = idMembre.trim();
  if (sien.length === 0 || sien === ESPACE_ANONYME) return [];
  const existantes = new Set(toutesLesCles);
  const couples: { depuis: string; vers: string }[] = [];
  for (const cle of toutesLesCles) {
    if (espaceDe(cle) !== ESPACE_ANONYME) continue;
    const suffixe = cle.slice(PREFIXE_DE_MEMBRE.length + ESPACE_ANONYME.length + 1);
    const vers = `${PREFIXE_DE_MEMBRE}${sien}:${suffixe}`;
    if (existantes.has(vers)) continue;
    couples.push({ depuis: cle, vers });
  }
  return couples;
}
