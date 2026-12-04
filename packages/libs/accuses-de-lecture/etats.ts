/**
 * etats.ts — les cinq états d'un message, déduits de DEUX marqueurs (D181)
 * ========================================================================
 * **CE QUI EST PARTAGÉ ICI, ET POURQUOI CE N'EST PAS UN CHAMP SERVI.** Le
 * serveur sert, sur la conversation, deux instants : jusqu'où la contrepartie a
 * **reçu** et jusqu'où elle a **lu**. L'état d'un message se DÉDUIT de son
 * instant de création comparé à ces deux marqueurs.
 *
 * Conséquence : **aucun état par message ne traverse le réseau, et aucun ne vit
 * dans un client.** Cinquante bulles ne portent pas cinquante accusés, elles
 * portent une comparaison. C'est l'argument du marqueur contre l'accusé par
 * message, et il se paie à tous les étages : une écriture au lieu de N, un
 * champ au lieu d'une table, et *« marquer un message lu marque tous les
 * précédents »* devient STRUCTUREL au lieu d'être une règle à tenir.
 *
 * ── CE QUI N'A PAS LE DROIT DE DIVERGER ─────────────────────────────────────
 * Un classement, comme dans `@packages/demandes/sections` (D180) : *une
 * projection peut différer d'un front à l'autre, un CLASSEMENT non.* Un membre
 * qui regarde son téléphone puis son navigateur doit voir le même état sur le
 * même message. Les deux fronts lisent donc ce module.
 *
 * ── CE MODULE EST PUR ET SANS IMPORT ────────────────────────────────────────
 * Les deux harnais de front (`node` : A223 pour le mobile, A224 pour le site),
 * celui du `message-service` et le `tsconfig` de Metro doivent pouvoir le
 * charger sans tirer une dépendance. Il n'est donc PAS dans
 * `packages/libs/messaging`, qui porte kafkajs — et il ne s'appelle pas
 * « messagerie », parce que deux paquets dont les noms se confondent sont le
 * défaut que D177 vient de corriger.
 *
 * ── LA CONSTITUTION DU LOT EST ARRIVÉE AVEC SON PREMIER APPELANT (D188) ─────
 * L'en-tête de ce fichier promettait : *« La constitution du LOT d'accusés à
 * envoyer naîtra avec son premier appelant, au lot natif. On ne partage pas une
 * règle avant d'avoir deux appelants. »* C'est fait — `lotsASignaler`, en bas.
 */

/**
 * Les cinq états, dans l'ordre où le membre les rencontre.
 *
 * `en-cours` et `echec` sont des faits LOCAUX — le client est le seul à savoir
 * si son `POST` est parti. Les trois autres se déduisent des marqueurs servis.
 */
export type EtatDeRemise = 'en-cours' | 'envoye' | 'distribue' | 'lu' | 'echec';

/** L'état local de l'envoi, connu du seul client qui a tenté le `POST`. */
export type EtatDEnvoiLocal = 'en-cours' | 'echec';

/**
 * Les deux marqueurs de la contrepartie, tels que le serveur les sert sur la
 * conversation. `null` = elle n'a jamais rien reçu / rien lu dans ce fil.
 *
 * **Ils ne sont pas servis quand le fil est en lecture seule** (deal terminé) :
 * un accusé est un outil de coordination, pas un traceur de présence. Le fil
 * devient alors muet, et ce module rend `null` sans cas particulier.
 */
export type MarqueursDeLaContrepartie = {
  readonly luJusquA: string | null;
  readonly distribueJusquA: string | null;
};

/** Ce que ce module demande d'un message : trois faits, et rien de plus. */
export type MessageARemettre = {
  /** L'instant de création, ISO, tel que le serveur l'a écrit. */
  readonly creeA: string;
  /** Vrai sur MA bulle. Un accusé sur la bulle de l'autre ne veut rien dire. */
  readonly deMoi: boolean;
  /** `undefined` dès que le serveur a accusé réception du message. */
  readonly envoi?: EtatDEnvoiLocal | null;
};

/** L'instant en millisecondes, ou `null` s'il est absent ou illisible. */
function instant(iso: string | null | undefined): number | null {
  if (iso === null || iso === undefined) return null;
  const t = new Date(iso).getTime();
  // Toute comparaison avec NaN est fausse, donc un instant illisible
  // s'intercalerait au hasard — défaut `formatExpiresIn` (A224 lot 3).
  return Number.isNaN(t) ? null : t;
}

/**
 * L'état d'un message. `null` sur la bulle de l'AUTRE : il n'y a rien à dire.
 *
 * **L'ORDRE DES TESTS EST UNE DÉCISION, pas une commodité d'écriture.**
 *
 * ① L'échec et l'envoi en cours passent d'abord : ce sont les seuls faits que
 *    le client connaît mieux que le serveur. Un message dont le `POST` a
 *    échoué n'a pas d'instant de création qui veuille dire quelque chose.
 *
 * ② **`lu` l'emporte sur `distribue`.** Les deux marqueurs avancent par lots
 *    indépendants : si le lot « lu » arrive avant le lot « distribué », la
 *    paire est momentanément incohérente. Tester `distribue` en premier ferait
 *    alors RECULER l'indicateur de « lu » à « distribué » — *un indicateur qui
 *    régresse fait douter de tous les autres.*
 *
 * ③ Le repli est `envoye`, jamais mieux. Un instant illisible, un marqueur
 *    absent, un fil muet : on n'affirme pas une remise qu'on ne peut pas
 *    prouver. *Mieux vaut taire une lecture que prétendre une remise.*
 *
 * La comparaison est **inclusive** (`<=`) : un message écrit à la milliseconde
 * où l'autre a lu est lu.
 */
export function etatDeRemise(
  message: MessageARemettre,
  marqueurs: MarqueursDeLaContrepartie
): EtatDeRemise | null {
  if (!message.deMoi) return null;
  if (message.envoi === 'echec') return 'echec';
  if (message.envoi === 'en-cours') return 'en-cours';

  const creeA = instant(message.creeA);
  if (creeA === null) return 'envoye';

  const lu = instant(marqueurs.luJusquA);
  if (lu !== null && creeA <= lu) return 'lu';

  const distribue = instant(marqueurs.distribueJusquA);
  if (distribue !== null && creeA <= distribue) return 'distribue';

  return 'envoye';
}

/**
 * **LA PRÉCISION SERVIE EST CELLE DE L'INSTANT ; LA PRÉCISION AFFICHÉE EST LA
 * MINUTE.** Et ce n'est pas la même question.
 *
 * Tronquer le marqueur à la minute *avant* de comparer paraissait être la
 * mesure de confidentialité évidente. Elle est fausse : un message écrit à
 * 14:32:40 alors que l'autre a lu à 14:32:10 — donc **avant** que le message
 * existe — tombe sur `14:32 <= 14:32` et s'affiche « Lu ». Une fenêtre de
 * cinquante-neuf secondes de FAUX « Lu », dans un outil dont tout l'intérêt est
 * qu'on puisse s'y fier.
 *
 * Et elle n'achète rien : ce que l'expéditeur apprend, c'est ce qu'il LIT, et
 * les deux fronts écrivent l'heure en `hh:mm` partout depuis D173. La seconde
 * n'est jamais montrée. *Une mesure de confidentialité qui coûte une vérité
 * sans cacher un fait n'est pas une mesure, c'est un rituel.*
 *
 * Cette constante existe pour que la règle ait un domicile et une fiche, et
 * pour que personne ne la « corrige » dans six mois en tronquant la source.
 */
export const PRECISION_AFFICHEE = 'minute' as const;

/**
 * Les trois états qui se déduisent des marqueurs — ceux qu'un serveur peut
 * expliquer. Les deux autres sont locaux.
 */
export const ETATS_DEDUITS = ['envoye', 'distribue', 'lu'] as const satisfies readonly EtatDeRemise[];

/* ══ LA CONSTITUTION DU LOT À ENVOYER (D188) ══════════════════════════════ */

/**
 * Ce qu'un front sait d'un fil quand il décide s'il y a un accusé à poster.
 *
 * **Trois champs, et ils viennent tous de la liste déjà sondée** : aucun appel
 * supplémentaire n'est nécessaire pour savoir si l'autre partie a écrit depuis
 * mon dernier signalement.
 */
export type FilASignaler = {
  /** `null` tant que le fil n'a jamais été matérialisé (D124) : rien à signaler. */
  readonly id: string | null;
  /** Le dernier message du fil, ou `null` s'il n'y en a aucun. */
  readonly dernierMessage: { readonly creeA: string; readonly deMoi: boolean } | null;
  /** Vrai quand le fil est ouvert à l'écriture : hors de là, le serveur se tait. */
  readonly vivant: boolean;
};

/** Ce qu'un lot contient. Les deux listes sont indépendantes. */
export type LotDAccuses = {
  readonly delivered: readonly string[];
  readonly read: readonly string[];
};

/**
 * Les fils dont la REMISE est à signaler, et rien d'autre.
 *
 * **Un fil est à signaler quand le dernier message vient de l'AUTRE et qu'il
 * est plus récent que ce que j'ai déjà signalé.** Trois refus, chacun pour sa
 * raison :
 *
 *   ① **mon propre message** ne se « remet » pas à moi-même ;
 *   ② **un fil jamais matérialisé** n'a pas d'identifiant à poster (D124) ;
 *   ③ **un fil clos ou en litige** : le serveur ne sert plus les marqueurs
 *      (`accusesServis`), donc les écrire ne montrerait rien à personne — et
 *      *un geste qui ne produit aucun effet visible est un geste à ne pas faire.*
 *
 * `dejaSignale` est l'instant du dernier message déjà signalé, PAR FIL. Un fil
 * absent de la table n'a jamais été signalé.
 *
 * **La comparaison est STRICTE** (`>`), et c'est ce qui rend l'appel idempotent :
 * rappelée sans que rien n'ait bougé, la fonction rend un lot vide.
 */
export function lotsASignaler(
  fils: readonly FilASignaler[],
  dejaSignale: ReadonlyMap<string, string>
): LotDAccuses {
  const delivered: string[] = [];
  for (const fil of fils) {
    if (fil.id === null || !fil.vivant) continue;
    const dernier = fil.dernierMessage;
    if (dernier === null || dernier.deMoi) continue;
    const quand = instant(dernier.creeA);
    if (quand === null) continue;
    const vu = instant(dejaSignale.get(fil.id) ?? null);
    if (vu !== null && quand <= vu) continue;
    delivered.push(fil.id);
  }
  /**
   * **« Lu » n'est PAS constitué ici, et c'est une décision.** Il part du fil
   * OUVERT, au moment où le membre le regarde — c'est la règle métier du brief
   * (« lu seulement si réellement affiché, application au premier plan »), et
   * elle est déjà tenue par `useFocusEffect` + `AppState`. Le déduire d'une
   * liste reviendrait à dire « lu » pour un fil que personne n'a ouvert.
   */
  return { delivered, read: [] };
}

/**
 * La table mise à jour après un lot ACCEPTÉ par le serveur.
 *
 * Elle est rendue plutôt que mutée : l'appelant décide quand l'adopter — et
 * **il ne l'adopte qu'en cas de succès**, de sorte qu'un lot échoué repart au
 * battement suivant. *Un accusé perdu est un détail ; une file qui grossit
 * sans fin est une fuite.*
 */
export function apresUnLotAccepte(
  fils: readonly FilASignaler[],
  signales: readonly string[],
  dejaSignale: ReadonlyMap<string, string>
): Map<string, string> {
  const suivante = new Map(dejaSignale);
  for (const id of signales) {
    const fil = fils.find((f) => f.id === id);
    if (fil?.dernierMessage) suivante.set(id, fil.dernierMessage.creeA);
  }
  return suivante;
}
