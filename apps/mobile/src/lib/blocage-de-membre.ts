/**
 * blocage-de-membre.ts — « NE PLUS FAIRE AFFAIRE », À L'ÉCRAN (D245).
 * =====================================================================
 * **Fichier DUPLIQUÉ À L'OCTET entre les deux fronts** — dixième paire du
 * dépôt, après `pricing-example`, `search-facets`, `parcel-weight`,
 * `price-gauge`, `bag-products`, `exchange-radius`, `exchange-places`,
 * `sections-de-trajets` et `adresse-saisie`. Une fiche compare les deux copies
 * À L'OCTET, et **une fiche de comportement par front** l'accompagne : *une
 * comparaison d'octets garde l'ÉGALITÉ de deux fichiers, jamais le
 * comportement d'une règle* (A224). Zéro import, pour que les harnais `node`
 * des deux côtés puissent l'éprouver (A223 / A224).
 *
 * D244 (lot 1) a posé le socle serveur : le modèle, les trois routes, la garde
 * au point de création unique, le filtre de recherche. Il a laissé une phrase
 * dans sa propre documentation — *« le serveur refuse donc avant que
 * l'interface n'explique, le temps d'un lot »*. Ce module est ce lot.
 *
 * Il ne dessine rien. Il répond à quatre questions :
 *   ① que l'interface a-t-elle le DROIT de savoir ;
 *   ② quand propose-t-on le geste, et lequel ;
 *   ③ que faut-il DIRE au moment où on le pose ;
 *   ④ qu'est-ce qui disparaît de l'écran, et qu'est-ce qui reste.
 *
 * ── ① CE QUE L'INTERFACE A LE DROIT DE SAVOIR ───────────────────────────────
 * **Trois états, et un quatrième qui n'existe pas.**
 *
 * `RelationDeBlocage` ne porte **aucun** membre pour « cette personne m'a
 * bloqué ». Ce n'est pas un oubli, c'est la règle BLO-02 rendue STRUCTURELLE :
 * le serveur sert à un membre la liste qu'il a POSÉE, jamais celle qu'il
 * subit, et le refus de réservation est NEUTRE (`BLOCKED`, jamais
 * `YOU_ARE_BLOCKED`). *Dire à quelqu'un qu'il a été bloqué transforme une mise
 * à distance en motif de représailles* — doctrine SIG-04, « la cible n'apprend
 * jamais qui l'a signalée ».
 *
 * Donc l'asymétrie est VOULUE et elle est la moitié difficile de ce lot :
 *   · **j'ai bloqué quelqu'un** → l'interface l'explique, et offre de défaire ;
 *   · **quelqu'un m'a bloqué** → l'interface ne dit rien, parce qu'elle ne le
 *     sait pas, et le serveur refuse à la fin sans nommer de cause.
 *
 * *Une règle écrite dans un commentaire se contourne ; une règle qu'aucun type
 * ne permet d'écrire ne se contourne pas* — forme de D105 (le `BackButton`
 * sans prop `size`) et de D241 1B (le `Record` exhaustif des preuves).
 *
 * ── ② LE GESTE : UN SEUL, RÉVERSIBLE, JAMAIS UN BOUTON ──────────────────────
 * Bloquer n'est pas une destination : c'est un recours. Il vit donc avec le
 * signalement, **en retrait**, et jamais au poids d'une action principale —
 * *une invitation permanente n'est plus une invitation, c'est un deuxième
 * bouton* (D240 1A).
 *
 * Et il n'est **jamais** proposé à un visiteur non connecté ni sur son propre
 * profil : le serveur refuse les deux (`OWN_TARGET`), et *un contrôle qui
 * affiche une valeur qu'il n'applique pas est pire qu'un contrôle vide*
 * (D99 3C).
 *
 * ── ③ CE QU'IL FAUT DIRE EN LE POSANT — LA RÈGLE DU LOT ─────────────────────
 * **Une mise à distance qui ne dit pas ce qu'elle NE FAIT PAS laisse croire
 * qu'elle annule la livraison en cours.**
 *
 * BLO-01 est la règle la plus contre-intuitive du chantier : un blocage ne
 * touche jamais un deal vivant — ni sa conversation, ni son rendez-vous, ni le
 * code de livraison, ni l'escrow, ni l'avis qui suivra. C'est délibéré (sinon
 * le blocage deviendrait une porte de sortie du paiement), mais personne ne le
 * devine. L'écran doit donc énoncer les DEUX moitiés, et c'est pourquoi elles
 * sont deux listes FERMÉES et DISJOINTES ci-dessous : une fiche vérifie que
 * leur intersection est vide, de sorte qu'une conséquence ne peut pas être
 * annoncée comme faite et comme épargnée dans le même écran.
 *
 * ── ④ CE QUI DISPARAÎT, ET CE QUI RESTE (BLO-07) ────────────────────────────
 * La page publique d'un membre bloqué **reste lisible** ; c'est le **geste de
 * réservation** qui disparaît. La masquer mentirait sur son existence (la règle
 * 403/404 du dépôt) et casserait un lien partagé sans raison dicible.
 *
 * Et le geste disparaît **avec son motif affiché** : proposer un bouton dont la
 * réservation répondra 409 est exactement le défaut D99 3C, et le retirer sans
 * rien dire laisserait chercher.
 */

/* ──────────────────────────────── ① ─────────────────────────────────────── */

/**
 * La liste FERMÉE de ce que l'interface sait dire d'une relation (BLO-02).
 *
 * `'bloque-par-moi'` est le SEUL état de blocage exprimable. Ajouter ici un
 * `'m-a-bloque'` demanderait une donnée que le serveur ne sert à personne : la
 * règle est tenue par le type, pas par la vigilance.
 */
export type RelationDeBlocage = 'inconnue' | 'soi-meme' | 'bloque-par-moi';

/** Ce que le front reçoit du profil public, réduit à ce qui décide ici. */
export type VueDeLaRelation = {
  /** `true` sur son propre profil — le serveur le calcule (`isOwnProfile`). */
  estSonProfil: boolean;
  /**
   * `blockedByMe` du DTO public : `null` pour un visiteur non connecté, parce
   * qu'il n'y a pas de « moi » à comparer — jumeau exact de `isFollowedByMe`.
   */
  bloqueParMoi: boolean | null;
};

/**
 * La relation, dans l'ordre où elle se décide.
 *
 * Son propre profil l'emporte sur tout : un membre ne peut pas se bloquer, et
 * un `bloqueParMoi` vrai sur son propre profil serait une donnée fausse qu'il
 * ne faut pas laisser décider d'un écran.
 */
export function relationDeBlocage(vue: VueDeLaRelation): RelationDeBlocage {
  if (vue.estSonProfil) return 'soi-meme';
  return vue.bloqueParMoi === true ? 'bloque-par-moi' : 'inconnue';
}

/* ──────────────────────────────── ② ─────────────────────────────────────── */

/** Les deux gestes possibles, et l'absence de geste. */
export type GesteDeBlocage = 'bloquer' | 'debloquer' | null;

/**
 * Quel geste proposer — et `null` veut dire « aucun », pas « bloquer ».
 *
 * Un visiteur non connecté n'en reçoit aucun : le serveur exige une session
 * (`isAuthenticated`), et offrir le geste pour ouvrir une porte de connexion
 * ferait d'une mise à distance un appât d'inscription.
 */
export function gesteDeBlocage(input: { connecte: boolean; relation: RelationDeBlocage }): GesteDeBlocage {
  if (!input.connecte) return null;
  if (input.relation === 'soi-meme') return null;
  return input.relation === 'bloque-par-moi' ? 'debloquer' : 'bloquer';
}

/**
 * Le geste de signalement suit la MÊME condition d'ouverture (SIG-01 : le
 * serveur refuse sa propre cible et exige un auteur identifié), et c'est
 * volontairement la même fonction : *deux conditions recopiées divergent*
 * (D237). Mais ce sont bien **deux gestes distincts** — un signalement est une
 * voix dans une file de modération, un blocage est un état privé (BLO-05).
 */
export function signalementProposable(input: { connecte: boolean; relation: RelationDeBlocage }): boolean {
  return input.connecte && input.relation !== 'soi-meme';
}

/* ──────────────────────────────── ③ ─────────────────────────────────────── */

/**
 * CE QUE LE BLOCAGE FAIT — liste fermée, affichée au moment de le poser.
 *
 * `rechercheRetiree` vaut dans les DEUX sens côté serveur (BLO-06) ; on ne
 * l'énonce que du côté lisible, « tu ne verras plus ses trajets », parce que
 * l'autre moitié n'est pas une information qu'on a le droit de donner.
 */
export const CE_QUE_LE_BLOCAGE_FAIT = [
  'nouvelleAffaireRefusee',
  'rechercheRetiree',
] as const;

/**
 * CE QUE LE BLOCAGE NE FAIT PAS — liste fermée, affichée AVEC la précédente.
 *
 * C'est BLO-01 énoncé à la première personne. Sans cette moitié, le membre
 * croit annuler sa livraison ; avec elle seule, il ne sait pas ce qu'il gagne.
 */
export const CE_QUE_LE_BLOCAGE_NE_FAIT_PAS = [
  'livraisonEnCoursPoursuivie',
  'conversationEtRendezVousGardes',
  'avisEncorePossible',
  'personneNEstAvertie',
] as const;

export type ConsequenceFaite = (typeof CE_QUE_LE_BLOCAGE_FAIT)[number];
export type ConsequenceEpargnee = (typeof CE_QUE_LE_BLOCAGE_NE_FAIT_PAS)[number];
export type Consequence = ConsequenceFaite | ConsequenceEpargnee;

/**
 * La clé i18n d'une conséquence, RELATIVE à l'espace de noms `blocage` — qui
 * porte le même nom et la même forme sur les deux fronts, sans quoi ce
 * fichier ne pourrait pas être dupliqué à l'octet. *Une clé calculée dans un
 * module partagé impose son espace de noms aux deux côtés : c'est une
 * contrainte, et il faut l'écrire.*
 *
 * Elle est CALCULÉE, donc épinglée dans les quatre dictionnaires par une
 * fiche : ni `tsc` (un gabarit se type toujours) ni le
 * contrôle i18n de la CI (il compare FR et EN **entre eux**) ne voit une clé
 * absente des deux, et l'Expéditeur lirait le CHEMIN de la clé (défaut D83).
 */
export function cleDeLaConsequence(consequence: Consequence): string {
  return `consequences.${consequence}`;
}

/**
 * Les deux moitiés, dans l'ordre d'affichage : ce que ça fait, puis ce que ça
 * épargne. L'ordre n'est pas cosmétique — on répond d'abord à « qu'est-ce que
 * j'obtiens », ensuite à « qu'est-ce que je risque de casser ».
 */
export function consequencesDuBlocage(): { faites: readonly ConsequenceFaite[]; epargnees: readonly ConsequenceEpargnee[] } {
  return { faites: CE_QUE_LE_BLOCAGE_FAIT, epargnees: CE_QUE_LE_BLOCAGE_NE_FAIT_PAS };
}

/**
 * Déblocage : aucune conséquence à énoncer, et c'est une décision.
 *
 * *Une confirmation devant un geste réversible et sans effet de bord apprend à
 * confirmer sans lire.* Débloquer rend simplement possible ce qui l'était
 * avant ; rien ne se recrée, rien ne se notifie (BLO-04).
 */
export const DEBLOCAGE_DEMANDE_CONFIRMATION = false;

/**
 * Blocage : une confirmation, parce que ce qu'elle porte n'est pas « es-tu
 * sûr ? » mais les six lignes ci-dessus. *Une confirmation qui n'apprend rien
 * est un péage ; une confirmation qui énonce une règle invisible est le seul
 * endroit où cette règle sera lue.*
 */
export const BLOCAGE_DEMANDE_CONFIRMATION = true;

/* ──────────────────────────────── ④ ─────────────────────────────────────── */

/** BLO-07 — la page reste lisible, quelle que soit la relation. */
export function pageDuMembreLisible(_relation: RelationDeBlocage): boolean {
  return true;
}

/**
 * BLO-07 — le geste de réservation disparaît quand J'AI bloqué.
 *
 * Il ne disparaît pas quand on m'a bloqué : l'interface ne le sait pas, et le
 * serveur refusera à la fin, neutrement. C'est une conséquence assumée de
 * BLO-02 : *on accepte un refus tardif plutôt qu'une divulgation.*
 *
 * ── ET IL REFUSE « SOI-MÊME » DEPUIS R56.4 ──────────────────────────────────
 * **Aucun comportement ne change** : ses deux appelants lui passent
 * `estSonProfil: false` EN DUR (mesuré — la page publique d'un trajet n'est
 * jamais servie à son propre Voyageur). La valeur sur « soi-même » était donc
 * **inatteignable**, et c'est précisément pourquoi elle a dérivé sans que rien
 * ne le dise.
 *
 * Elle est alignée parce que sa jumelle `discussionProposable`, elle, est
 * ATTEIGNABLE sur « soi-même » — la page publique d'un membre est bel et bien
 * servie à ce membre — et parce qu'une fiche verrouille les deux gestes
 * ensemble, avec sa raison : *un produit où l'on ne peut plus réserver mais où
 * l'on peut encore écrire a une porte dérobée.* **Desserrer le verrou pour faire
 * passer une correction aurait été le pire des deux remèdes** ; on aligne donc
 * la doctrine, qui est la même pour les deux : *un geste qui ne peut pas aboutir
 * ne s'affiche pas* (D148 1C), et le serveur refuse déjà `OWN_TRIP` comme
 * `SELF_TARGET`.
 */
export function reservationProposable(relation: RelationDeBlocage): boolean {
  return relation !== 'bloque-par-moi' && relation !== 'soi-meme';
}

/**
 * BLO-07, **étendu à la discussion** (R56.3) — *le même raisonnement, parce que
 * c'est le même geste.*
 *
 * Avant D338 il n'y avait rien à retirer : ouvrir un fil demandait un deal, et
 * le blocage refusait déjà le deal. **Le fil direct crée un second geste vers
 * quelqu'un**, donc un second endroit où le retrait doit se faire.
 *
 * Il disparaît quand J'AI bloqué ; il reste quand on m'a bloqué — l'interface
 * ne le sait pas, et le serveur refusera à la fin, **neutrement**. *On accepte
 * un refus tardif plutôt qu'une divulgation* (BLO-02), et c'est mot pour mot le
 * commentaire de `reservationProposable` au-dessus : deux gestes, une doctrine.
 *
 * ── ⚠️ ET IL REFUSE « SOI-MÊME » DEPUIS R56.4, CE QUI N'ÉTAIT PAS LE CAS ────
 * Écrit en R56.3, il rendait **vrai** sur son propre profil. Le site n'en
 * réchappait que par une condition STRUCTURELLE écrite ailleurs : dans
 * `FollowSidebar.tsx`, le bouton vit dans la branche `else` d'un
 * `user.isOwnProfile ? … : …`. **Rien dans ce module ne le disait**, et le
 * téléphone, écrit en lisant le nom de la fonction, affichait « Discuter avec
 * <moi> » sur mon propre profil.
 *
 * *Un garde dont la correction dépend d'une condition écrite dans un autre
 * fichier n'est pas un garde, c'est une coïncidence.* La condition entre donc
 * ici, où elle se joue — et elle rejoint ses deux voisines, `gesteDeBlocage` et
 * `signalementProposable`, qui écartent « soi-même » depuis le premier jour :
 * *on lit les lignes voisines ENSEMBLE, et toute différence est soit une
 * décision, soit un bug* (A224 lot 4).
 *
 * ── POURQUOI `reservationProposable` N'EST PAS CHANGÉE, ET CE N'EST PAS UN OUBLI
 * Mesuré : ses **deux** appelants lui passent `estSonProfil: false` EN DUR — la
 * page publique d'un trajet n'est jamais servie à son propre Voyageur (le
 * serveur sert un autre parcours). Son silence sur « soi-même » est donc
 * **inatteignable**, là où celui-ci était atteignable : la page publique d'un
 * membre, elle, est bel et bien servie à ce membre (`cestMoi` / `isOwnProfile`).
 * *Une asymétrie mesurée et nommée est une décision ; la même, tue, est un piège.*
 */
export function discussionProposable(relation: RelationDeBlocage): boolean {
  return relation !== 'bloque-par-moi' && relation !== 'soi-meme';
}

/**
 * Et quand il disparaît, il est REMPLACÉ par son motif, jamais simplement
 * absent : *un geste retiré sans un mot se cherche* — c'est la leçon
 * « porte sans sortie » (D104) appliquée à un bouton.
 */
export const CLE_DU_MOTIF_DE_RESERVATION_RETIREE = 'reservationRetiree';

/* ───────────────────────────── la liste ─────────────────────────────────── */

/**
 * L'ordre de la liste des membres bloqués : le plus RÉCENT d'abord.
 *
 * On vient y défaire ce qu'on vient de faire — *une liste d'où l'on retire
 * présente en tête ce qu'on y a mis en dernier.* Le tri est fait ici, sur la
 * valeur AFFICHÉE (D235), et non demandé au serveur : les volumes sont ceux
 * d'un carnet personnel, et une liste de cette taille n'a pas de pagination à
 * justifier.
 *
 * La date arrive par un ACCESSEUR, et c'est le premier essai qui l'a exigé :
 * le téléphone traduit ses DTO en français (`bloqueLe`), le site garde les noms
 * du contrat (`createdAt`). *Un module dupliqué à l'octet entre deux fronts ne
 * peut pas imposer le nom d'un champ à des données que chacun nomme à sa
 * façon* — il demande donc la valeur, pas le chemin pour l'atteindre.
 */
export function ordonnerLesBlocages<T>(items: readonly T[], dateDe: (item: T) => string): T[] {
  return [...items].sort((a, b) => dateDe(b).localeCompare(dateDe(a)));
}

/**
 * La liste vide n'est pas un échec, et son texte ne doit pas s'en excuser :
 * *n'avoir bloqué personne est l'état normal*, pas un réglage à finir.
 */
export const CLE_DE_LA_LISTE_VIDE = 'liste.vide';
