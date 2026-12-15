/**
 * fil-direct.rules.ts — le fil DIRECT, sans deal : ses règles PURES (D338, R56.2)
 * ===============================================================================
 * Zéro import de Prisma, zéro accès réseau : un instantané + une horloge → un
 * verdict. C'est la frontière A223/A224 de ce dépôt — *une règle qu'on veut
 * éprouver sort du service*, et ici elle en sort pour une raison supplémentaire :
 * **les trois verrous d'abus de D338 1E sont la règle du lot**, et une règle
 * d'abus qu'on ne peut pas jouer sans base de données n'est jouée par personne.
 *
 * ── CE QUE CE MODULE DÉCIDE ─────────────────────────────────────────────────
 *  · l'ORDRE de la paire, d'où découle l'unicité (§ `paireTriee`) ;
 *  · de quel CÔTÉ du fil se trouve celui qui lit (§ `cotePourLeLecteur`) ;
 *  · si un membre a le droit d'OUVRIR un fil (§ `verdictDOuverture`) ;
 *  · la fenêtre sur laquelle le plafond se compte (§ `debutDeLaFenetre`).
 *
 * ── CE QU'IL NE DÉCIDE PAS ──────────────────────────────────────────────────
 * Il ne lit aucun blocage et ne compte aucun fil : on les lui DONNE. Le service
 * sait interroger la base, ce module sait trancher — et c'est ce partage qui
 * rend les fiches possibles sans Mongo (forme de `@packages/libs/blocage`).
 */

/**
 * D338 1E ③ — le plafond de PREMIERS fils, **par défaut seulement**.
 *
 * La valeur qui s'applique vient du paramètre de plateforme
 * `messaging.directThreadsPerDay` (D62) : *une règle pure garde sa constante en
 * ARGUMENT PAR DÉFAUT, le service lit le paramètre* — règle de recâblage du
 * dépôt. Le chiffre n'est donc jamais en dur dans une décision.
 *
 * Dix : un membre qui écrit à dix inconnus en vingt-quatre heures a déjà un
 * usage inhabituel, et *celui qui en ouvre trente en une heure ne discute pas,
 * il démarche* (D338 1E). Le plafond ne compte QUE les ouvertures — répondre
 * dans un fil existant n'est jamais plafonné, parce que le harcèlement par
 * multiplication de fils est déjà fermé par l'unicité de la paire.
 */
export const DIRECT_THREADS_PER_DAY = 10;

/**
 * La fenêtre du plafond : **24 h GLISSANTES, et ce n'est pas un détail.**
 *
 * Un plafond « par jour calendaire » se joue à minuit : vingt fils en dix
 * minutes, dix de chaque côté de 00 h 00, sans qu'aucun compteur ne dépasse.
 * *Un plafond dont on connaît l'heure de remise à zéro est un rendez-vous.*
 */
export const DIRECT_THREAD_WINDOW_HOURS = 24;

/** Les deux côtés d'une paire, ORDONNÉS — jamais deux rôles. */
export type PaireTriee = { participantAId: string; participantBId: string };

/**
 * LA PAIRE EST TRIÉE AVANT TOUTE ÉCRITURE, ET C'EST CE QUI REND L'UNICITÉ VRAIE.
 *
 * `@@unique([participantAId, participantBId])` ne protège de rien si l'ordre
 * dépend de qui a cliqué le premier : (A,B) et (B,A) sont alors deux documents
 * parfaitement valides, et deux fils pour les mêmes personnes. *Une unicité par
 * paire qui dépend de l'ordre d'arrivée n'est pas une unicité* (D338 1C).
 *
 * Le tri est LEXICOGRAPHIQUE sur les deux ObjectId. C'est suffisant et c'est
 * total : ce sont deux chaînes hexadécimales de même longueur, donc il n'existe
 * ni égalité partielle ni dépendance à la locale — `localeCompare` serait ici
 * un risque (son ordre dépend de l'environnement), `<` ne l'est pas.
 *
 * ⚠️ `A` et `B` ne disent **ni rôle, ni antériorité, ni initiative**. Qui a
 * ouvert le fil est dit par `openedById`, et par rien d'autre (D185 : deux
 * significations sous un même nom, jamais).
 */
export function paireTriee(un: string, deux: string): PaireTriee {
  return un < deux
    ? { participantAId: un, participantBId: deux }
    : { participantAId: deux, participantBId: un };
}

/**
 * De quel côté du fil se tient celui qui lit — `null` s'il n'y est pas.
 *
 * Sert les marqueurs de lecture (`participantALastReadAt` / `…B…`) et l'accès.
 * `null` doit rester distinct de « A » : un tiers n'a aucun côté, et le service
 * doit pouvoir répondre 403 plutôt que d'écrire dans la colonne de quelqu'un
 * d'autre.
 */
export function cotePourLeLecteur(
  fil: Pick<PaireTriee, "participantAId" | "participantBId">,
  userId: string,
): "A" | "B" | null {
  if (userId && userId === fil.participantAId) return "A";
  if (userId && userId === fil.participantBId) return "B";
  return null;
}

/** L'autre membre du fil, vu par celui qui lit. */
export function contrepartieDuFil(fil: PaireTriee, userId: string): string | null {
  const cote = cotePourLeLecteur(fil, userId);
  if (cote === null) return null;
  return cote === "A" ? fil.participantBId : fil.participantAId;
}

/**
 * Le début de la fenêtre glissante du plafond.
 *
 * Une durée invalide (zéro, négative, NaN) **retombe sur la fenêtre de
 * référence** plutôt que de produire une date absurde : une fenêtre de zéro
 * heure ne compterait aucun fil et **désactiverait le verrou en silence**.
 * *Un garde-fou qui se désarme sur une valeur abîmée est pire qu'absent.*
 */
export function debutDeLaFenetre(maintenant: Date, heures: number = DIRECT_THREAD_WINDOW_HOURS): Date {
  const fenetre = Number.isFinite(heures) && heures > 0 ? heures : DIRECT_THREAD_WINDOW_HOURS;
  return new Date(maintenant.getTime() - fenetre * 3_600_000);
}

/**
 * Ce qu'on refuse à l'ouverture d'un fil, et **chaque code est servi au client**
 * (A146 : un refus métier porte un `details.code` qui ARRIVE au client).
 *
 * ⚠️ `BLOCKED` est **NEUTRE, et c'est une règle de sécurité, pas de style** :
 * jamais `YOU_ARE_BLOCKED`, jamais « cette personne vous a bloqué ». *Dire à
 * quelqu'un qu'il est bloqué transforme une mise à distance en motif de
 * représailles* (SIG-04 / BLO-02) — et le refus doit être le MÊME des deux
 * côtés, sans quoi la différence elle-même devient l'information.
 */
export type RefusDOuverture =
  | "INVALID_TARGET"
  | "SELF_TARGET"
  | "TARGET_NOT_FOUND"
  | "BLOCKED"
  | "DAILY_LIMIT_REACHED"
  | "NOT_A_PARTY";
export type VerdictDOuverture = { ouvert: true } | { ouvert: false; code: RefusDOuverture };

export type EtatDOuverture = {
  /** Celui qui demande. */
  readonly moi: string;
  /** Celui à qui il veut écrire. */
  readonly cible: string;
  /** La cible existe-t-elle encore et est-elle joignable (ni effacée, ni suspendue) ? */
  readonly cibleJoignable: boolean;
  /** Un blocage existe-t-il, **dans un sens ou dans l'autre** ? (BLO-02) */
  readonly bloque: boolean;
  /** Le fil existe-t-il DÉJÀ ? Un fil retrouvé n'est pas une ouverture. */
  readonly filExistant: boolean;
  /** Combien de PREMIERS fils j'ai ouverts dans la fenêtre. */
  readonly ouvertsDansLaFenetre: number;
  /** Le plafond en vigueur (paramètre de plateforme D62). */
  readonly plafond?: number;
};

/**
 * LES TROIS VERROUS DE D338 1E, DANS L'ORDRE OÙ ILS COMPTENT.
 *
 * ── L'ORDRE EST LA PARTIE QUI SE RÉFLÉCHIT ──────────────────────────────────
 * ① **Soi-même** d'abord : c'est une erreur de client, pas un abus, et la
 *    traiter ici évite une lecture de base inutile.
 * ② **Le fil existant** ensuite, et c'est le point subtil : *retrouver un fil
 *    n'est pas en ouvrir un*. Si le plafond mordait sur un fil déjà ouvert,
 *    deux membres qui discutent depuis des semaines se verraient refuser l'accès
 *    à leur propre conversation parce que l'un a écrit à dix inconnus ce
 *    matin-là. **Un plafond d'ouverture qui ferme des fils ouverts est un
 *    plafond de lecture**, et personne ne l'a décidé.
 *    ⚠️ Le blocage, LUI, continue de valoir sur un fil existant : il vaut pour
 *    la SUITE (BLO-01), et l'écriture est refusée par `peutEcrire`.
 * ③ **Le blocage**, bidirectionnel et neutre, avant même de regarder la cible :
 *    répondre `TARGET_NOT_FOUND` à un bloqué lui apprendrait que la différence
 *    de réponse existe.
 * ④ **La cible joignable** : un compte effacé ou suspendu ne reçoit rien.
 * ⑤ **Le plafond** en dernier, parce que c'est le seul refus qui n'est pas
 *    définitif — il se lève tout seul.
 */
export function verdictDOuverture(etat: EtatDOuverture): VerdictDOuverture {
  // Un identifiant vide n'est pas « soi-même » : réemployer SELF_TARGET ici
  // logerait deux significations sous un même code — ce que ce module interdit
  // deux paragraphes plus haut pour `A` et `B` (D185).
  if (!etat.moi || !etat.cible) return { ouvert: false, code: "INVALID_TARGET" };
  if (etat.moi === etat.cible) return { ouvert: false, code: "SELF_TARGET" };
  if (etat.bloque) return { ouvert: false, code: "BLOCKED" };
  if (etat.filExistant) return { ouvert: true };
  if (!etat.cibleJoignable) return { ouvert: false, code: "TARGET_NOT_FOUND" };
  const plafond = Number.isFinite(etat.plafond) && (etat.plafond as number) >= 0 ? (etat.plafond as number) : DIRECT_THREADS_PER_DAY;
  if (etat.ouvertsDansLaFenetre >= plafond) return { ouvert: false, code: "DAILY_LIMIT_REACHED" };
  return { ouvert: true };
}

/**
 * Écrire dans un fil direct : **la seule condition est d'y être, et de ne pas
 * être bloqué.**
 *
 * C'est la demande d'origine de R56, mot pour mot — *« la seule condition c'est
 * d'être connecté »* — bornée par le verrou ① de D338 1E. Il n'y a ici ni
 * fenêtre d'écriture, ni lecture seule, ni litige : **ce sont des états du
 * DEAL**, et c'est exactement ce que D338 a séparé (1A). *Un fil sans deal n'a
 * ni remise à coordonner, ni médiation à protéger.*
 */
export function peutEcrire(etat: { readonly estParticipant: boolean; readonly bloque: boolean }): VerdictDOuverture {
  if (!etat.estParticipant) return { ouvert: false, code: "NOT_A_PARTY" };
  if (etat.bloque) return { ouvert: false, code: "BLOCKED" };
  return { ouvert: true };
}
