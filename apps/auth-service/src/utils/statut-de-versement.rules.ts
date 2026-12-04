/**
 * statut-de-versement.rules.ts — les CINQ états d'un compte de versement (D168)
 * ==============================================================================
 * **Le serveur décide, l'écran reflète.** C'est une règle non négociable de ce dépôt
 * (« le front ne décide jamais »), et elle a une conséquence précise ici : les deux
 * fronts n'ont PAS à recomposer un état à partir de six champs Stripe. Ils reçoivent
 * un mot, et l'affichent.
 *
 * *Un état calculé des deux côtés d'un contrat dérive* — ce dépôt l'a payé six fois
 * (D100 : « un défaut écrit des DEUX côtés d'un contrat dérive »). Ici le calcul n'a
 * qu'un domicile, et c'est celui qui a les données.
 *
 * ── CE QUE STRIPE DIT, ET DANS QUEL ORDRE LE LIRE ───────────────────────────────
 * Vérifié dans la doc officielle (« Gérez les évolutions des exigences de
 * vérification », Accounts v1) plutôt que de mémoire :
 *
 *   · `details_submitted`        — le formulaire d'onboarding a été ENVOYÉ ;
 *   · `requirements.past_due`    — en retard : une capacité est probablement coupée ;
 *   · `requirements.currently_due` — à fournir MAINTENANT ;
 *   · `requirements.errors[]`    — une soumission a été REFUSÉE (code + motif) ;
 *   · `requirements.pending_verification` — Stripe TRAITE, il n'y a rien à faire ;
 *   · `requirements.disabled_reason` — pourquoi une capacité est désactivée ;
 *   · `charges_enabled` / `payouts_enabled` — ce que le compte peut faire.
 *
 * Et la phrase de la doc qui ferme la question : *« Lorsque les deux [currently_due et
 * pending_verification] sont vides, et que disabled_reason est nul, le compte est
 * conforme. »*
 *
 * ── L'ORDRE DE PRÉSÉANCE EST LA PARTIE QUI SE TROMPE ────────────────────────────
 * Trois des cinq états peuvent être vrais en même temps. Ce qui les sépare n'est pas
 * une condition, c'est une PRIORITÉ — et elle se justifie par ce que le membre doit
 * FAIRE, jamais par ce que Stripe raconte :
 *
 *   ① pas de compte            → rien à faire d'autre que commencer
 *   ② formulaire non envoyé    → le finir, même si Stripe réclame déjà des pièces
 *   ③ Stripe réclame           → la demande précède l'attente : *faire attendre
 *                                quelqu'un dont on attend un document est un
 *                                mensonge par omission*
 *   ④ Stripe traite            → attendre, et le dire
 *   ⑤ tout est ouvert          → actif
 *
 * ── CE QUE CETTE RÈGLE NE SAIT PAS ENCORE DIRE (dette nommée) ───────────────────
 * Un compte **refusé** par Stripe (`disabled_reason` en `rejected.*`, ou `listed`)
 * tombe ici dans `ACTION_REQUISE`. Ce n'est pas faux — il faut faire quelque chose —
 * mais ce quelque chose est « écrire au support », pas « compléter un document ».
 * `motifDeDesactivation` est donc RENDU au front pour qu'il puisse le dire, et un
 * sixième état `REFUSE` est nommé comme dette plutôt que deviné ici.
 */

/** Les cinq états, dans l'ordre où un compte les traverse. */
export const STATUTS_DE_VERSEMENT = [
  'NON_CONFIGURE',
  'INCOMPLET',
  'ACTION_REQUISE',
  'VERIFICATION_EN_COURS',
  'ACTIF',
] as const;

export type StatutDeVersement = (typeof STATUTS_DE_VERSEMENT)[number];

/**
 * Les signaux, nommés par ce qu'ils VEULENT DIRE et non par leur nom chez Stripe :
 * cette règle est pure et doit se lire sans la doc ouverte à côté.
 */
export type SignauxDeVersement = {
  /** Un compte Connect existe-t-il pour ce Voyageur ? */
  readonly compteExiste: boolean;
  /** `details_submitted` : le formulaire a été envoyé au moins une fois. */
  readonly detailsSoumis: boolean;
  /** `charges_enabled` */
  readonly encaissementsActifs: boolean;
  /** `payouts_enabled` */
  readonly versementsActifs: boolean;
  /** `requirements.currently_due` */
  readonly dusMaintenant: readonly string[];
  /** `requirements.past_due` */
  readonly dusEnRetard: readonly string[];
  /** `requirements.pending_verification` */
  readonly enVerification: readonly string[];
  /** `requirements.errors[].requirement` — une soumission refusée. */
  readonly erreurs: readonly string[];
  /** `requirements.disabled_reason`, tel quel. */
  readonly motifDeDesactivation: string | null;
};

/** Le motif que Stripe donne quand il TRAITE — ce n'est pas une action requise. */
const MOTIF_EN_VERIFICATION = 'requirements.pending_verification';

/**
 * Un motif VIDE n'est pas un motif.
 *
 * Stripe envoie `null` quand il n'y a rien à dire — mais une chaîne vide traverse
 * autant de couches qu'un `null` et ne vaut pas la même chose : *une valeur fausse qui
 * n'est pas `null` est la famille de défaut que ce dépôt paie depuis Prisma* (`field:
 * null` ne matche pas un champ ABSENT, payé six fois). Sans ce garde, `''` ferait
 * afficher « action requise » à un compte parfaitement actif.
 */
const motifReel = (motif: string | null): string | null => {
  const propre = (motif ?? '').trim();
  return propre.length === 0 ? null : propre;
};

/**
 * Le statut d'un compte de versement, et **rien d'autre** : cette fonction ne lit
 * pas, n'écrit pas, n'appelle pas Stripe. Elle tranche.
 */
export function statutDeVersement(s: SignauxDeVersement): StatutDeVersement {
  if (!s.compteExiste) return 'NON_CONFIGURE';

  // Le formulaire d'abord : réclamer une pièce à quelqu'un qui n'a pas fini de
  // remplir le formulaire qui la demande est une boucle.
  if (!s.detailsSoumis) return 'INCOMPLET';

  // La DEMANDE précède l'ATTENTE. *Faire attendre quelqu'un dont on attend un
  // document est un mensonge par omission* — et c'est le seul état où le membre a
  // quelque chose à faire, donc le seul qui doive gagner.
  const stripeReclame =
    s.dusEnRetard.length > 0 || s.dusMaintenant.length > 0 || s.erreurs.length > 0;
  if (stripeReclame) return 'ACTION_REQUISE';

  // Un compte désactivé pour une raison qui n'est PAS l'attente demande une action,
  // même si rien n'est listé comme dû (compte refusé, en revue, inscrit sur une
  // liste). Dette nommée dans l'en-tête : un refus mériterait son propre état.
  const motif = motifReel(s.motifDeDesactivation);
  if (motif !== null && motif !== MOTIF_EN_VERIFICATION) return 'ACTION_REQUISE';

  // Stripe traite : il n'y a rien à faire, et c'est une information.
  if (s.enVerification.length > 0 || motif === MOTIF_EN_VERIFICATION) {
    return 'VERIFICATION_EN_COURS';
  }

  // **Les DEUX capacités, et pas une.** Encaisser sans pouvoir être versé n'est pas
  // « actif » pour un Voyageur : son argent arriverait chez Yamba et resterait là.
  if (!s.encaissementsActifs || !s.versementsActifs) return 'VERIFICATION_EN_COURS';

  return 'ACTIF';
}

/** Le compte peut-il RECEVOIR de l'argent ? La seule question que le métier pose. */
export function peutRecevoirDesVersements(statut: StatutDeVersement): boolean {
  return statut === 'ACTIF';
}

/**
 * Le compte bloque-t-il un geste ? **Non, jamais** — et c'est une décision métier,
 * pas un oubli : les fonds vont en escrow et ne sont libérés que deux jours après la
 * livraison (D11/D38). Bloquer la publication retirerait l'offre du marché avant
 * qu'il y ait un euro en jeu. *Un rappel se place là où l'argent apparaît, pas là où
 * l'offre se crée.*
 *
 * Cette fonction existe pour que la réponse soit ÉCRITE et testée, plutôt que
 * supposée par chaque écran.
 */
export function bloqueLaPublication(): false {
  return false;
}
