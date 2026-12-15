/**
 * parcours-du-colis.ts — LE SUIVI DE BOUT EN BOUT, ET QUI FAIT QUOI (R43.4 / D329)
 * =================================================================================
 * **Demandé mot pour mot** le 15/12/2026, après le premier passage sur un iPhone
 * réel : *« le suivi d'un voyage devrait être Réservation – Dépôt – Voyage –
 * Arrivée – Livré »*, puis *« montrer aussi tout le suivi de bout en bout,
 * toutes les actions, avec qui doit le faire ou qui l'a fait »*.
 *
 * ── CE QUE CE MODULE REMPLACE ───────────────────────────────────────────────
 * L'écran de remise affichait les trois crans de transport et annonçait
 * « **3 crans sur 3** » — au-dessus de la saisie du code qui, seule, remet le
 * colis. *Une frise qui se lit « terminé » au-dessus d'une tâche à faire est
 * pire qu'une frise absente.* Cet écran garde sa contrainte de hauteur (D242) et
 * ne reçoit qu'un lien ; le parcours vit sur sa propre page.
 *
 * ── CE N'EST PLUS UNE FRISE, C'EST UN JOURNAL ───────────────────────────────
 * Chaque acte porte **son acteur**. D329 (1F) disait « elle s'arrête à Livré » :
 * c'était vrai d'une frise compacte sur un écran d'action. Sur une page dédiée,
 * s'arrêter avant l'argent laisserait la question que le Voyageur se pose
 * vraiment. *Une décision de cadrage ne survit pas au changement de cadre.*
 *
 * ── LES TROIS RÈGLES QUI LE TIENNENT ────────────────────────────────────────
 * **① Un acte dont l'instant n'est PAS servi ne produit pas de ligne « faite ».**
 * Il reste à venir. *Ce qu'on ne sait pas, on ne l'affiche pas — et on ne le
 * devine pas non plus.*
 *
 * **② Le voyage s'allume sur le STATUT, jamais sur les crans.** Les crans sont
 * facultatifs (`jalons.ts` : « ne rien cocher n'empêche pas de remettre le
 * colis ») : les prendre pour source ferait un colis « en voyage » dans aucun
 * parcours alors qu'il voyage. *Une étape obligatoire ne se déduit jamais d'un
 * signal facultatif.*
 *
 * **③ Il MONTRE, il n'OFFRE pas.** Poser un cran reste sur la page du deal
 * (D219) : *un écran qui agit à deux endroits sur la même donnée finit par en
 * avoir deux vérités.*
 *
 * Module **pur, zéro import**, dupliqué octet pour octet entre les deux fronts
 * (D93). Il décide de ce qui s'affiche ; il ne rend rien et **ne porte aucun
 * texte** — rien que des clés.
 */

/** Les huit actes, dans l'ordre du colis. */
export const ACTES_DU_COLIS = [
  'DEMANDE',
  'REPONSE',
  'PAIEMENT',
  'REMISE',
  'VOYAGE',
  'LIVRAISON',
  'VERIFICATION',
  'VERSEMENT',
] as const;
export type ActeDuColis = (typeof ACTES_DU_COLIS)[number];

/**
 * **Qui fait l'acte.** `YAMBA` couvre ce que la plateforme exécute seule
 * (débit, transfert) : le nommer « système » dirait au membre qu'une machine
 * décide, alors que c'est Yamba qui répond de l'argent.
 */
export const ACTEURS = ['EXPEDITEUR', 'VOYAGEUR', 'DESTINATAIRE', 'YAMBA'] as const;
export type Acteur = (typeof ACTEURS)[number];

/**
 * L'état d'un acte — **recopié de `parcours-de-la-remise.ts`** plutôt que
 * réinventé : deux vocabulaires pour le même sens feraient peindre la même
 * chose de deux façons (D110).
 */
export const ETATS_D_ACTE = ['fait', 'courant', 'a-venir'] as const;
export type EtatDActe = (typeof ETATS_D_ACTE)[number];

export type ActeAffiche = {
  readonly acte: ActeDuColis;
  readonly acteur: Acteur;
  readonly etat: EtatDActe;
  /** La clé i18n du libellé de l'acte — jamais le libellé. */
  readonly cleDeLibelle: string;
  /** La clé i18n de l'acteur, DÉCLINÉE selon l'état : « a fait » / « doit faire ». */
  readonly cleDActeur: string;
  /** L'instant servi, quand il l'est — l'écran le met en forme, pas ce module. */
  readonly instant: string | null;
};

/** Qui porte chaque acte. */
const ACTEUR_DE: Record<ActeDuColis, Acteur> = {
  DEMANDE: 'EXPEDITEUR',
  REPONSE: 'VOYAGEUR',
  PAIEMENT: 'YAMBA',
  REMISE: 'VOYAGEUR',
  VOYAGE: 'VOYAGEUR',
  LIVRAISON: 'DESTINATAIRE',
  VERIFICATION: 'EXPEDITEUR',
  VERSEMENT: 'YAMBA',
};

/** Le cran d'arrivée, recopié de `jalons.ts`. */
const CRAN_ARRIVEE = 'FLIGHT_ARRIVED';

/**
 * Les statuts où le colis **n'a jamais voyagé** : la demande est morte avant la
 * remise. *Un parcours qui n'a pas eu lieu ne se dessine pas* — mieux vaut une
 * liste vide que huit lignes grises racontant une histoire qui n'a pas eu lieu.
 */
const SANS_PARCOURS: readonly string[] = ['DECLINED', 'EXPIRED', 'CANCELLED'];

/** Après ces statuts, le colis a été remis à son destinataire. */
const APRES_LIVRAISON: readonly string[] = ['DELIVERED', 'COMPLETED'];

/**
 * **Un litige GÈLE le journal.** Les actes faits le restent, et plus rien n'est
 * « courant » : pendant l'examen, personne n'attend un geste de l'autre. Et le
 * journal **ne conclut pas** à la livraison — `DISPUTED` se prend aussi bien
 * depuis `PICKED_UP` (« jamais livré ») que depuis `DELIVERED`, et *le statut
 * seul ne dit pas lequel*. On s'en remet donc aux instants servis.
 */
const GELE: readonly string[] = ['DISPUTED'];

export type JalonsServis = {
  readonly statut: string;
  readonly demandeLe?: string | null;
  readonly accepteLe?: string | null;
  readonly debiteLe?: string | null;
  readonly remisLe?: string | null;
  readonly livreLe?: string | null;
  readonly termineLe?: string | null;
  readonly verseLe?: string | null;
  readonly cransConfirmes?: readonly string[];
};

const instantOuNull = (v: unknown): string | null =>
  typeof v === 'string' && v.length > 0 ? v : null;

export function parcoursDuColis(jalons: JalonsServis): ActeAffiche[] {
  const statut = typeof jalons?.statut === 'string' ? jalons.statut : '';
  if (SANS_PARCOURS.includes(statut)) return [];

  const crans = Array.isArray(jalons.cransConfirmes) ? jalons.cransConfirmes : [];
  const livreLe = instantOuNull(jalons.livreLe);
  const livre = livreLe !== null || APRES_LIVRAISON.includes(statut);

  /**
   * L'instant de chaque acte. Le **voyage** n'en a pas qui lui soit propre : il
   * commence à la remise et finit à l'arrivée, et ses crans sont facultatifs.
   */
  const instants: Record<ActeDuColis, string | null> = {
    DEMANDE: instantOuNull(jalons.demandeLe),
    REPONSE: instantOuNull(jalons.accepteLe),
    PAIEMENT: instantOuNull(jalons.debiteLe),
    REMISE: instantOuNull(jalons.remisLe),
    VOYAGE: null,
    LIVRAISON: livreLe,
    VERIFICATION: instantOuNull(jalons.termineLe),
    VERSEMENT: instantOuNull(jalons.verseLe),
  };

  const remis = instants.REMISE !== null || statut === 'PICKED_UP' || livre;
  const arrive = livre || crans.includes(CRAN_ARRIVEE);

  const faits: Record<ActeDuColis, boolean> = {
    // La demande existe dès qu'il y a un deal à regarder.
    DEMANDE: true,
    REPONSE: instants.REPONSE !== null || remis || livre,
    // ① un instant non servi ne produit pas un acte « fait » : le paiement se
    // déduit de l'acceptation (la capture a lieu à l'acceptation, D39) seulement
    // si son propre instant manque ET que le colis est parti.
    PAIEMENT: instants.PAIEMENT !== null || remis,
    REMISE: remis,
    // ② le voyage s'allume sur le statut, pas sur les crans ; il est FINI quand
    // on est arrivé — *livrer implique être arrivé*, sinon un Voyageur qui ne
    // coche aucun cran verrait le journal sauter du voyage à la livraison.
    VOYAGE: arrive,
    LIVRAISON: livre,
    VERIFICATION: instants.VERIFICATION !== null || statut === 'COMPLETED',
    VERSEMENT: instants.VERSEMENT !== null,
  };

  const gele = GELE.includes(statut);
  let courantPose = gele;
  return ACTES_DU_COLIS.map((acte) => {
    const fait = faits[acte];
    let etat: EtatDActe;
    if (fait) {
      etat = 'fait';
    } else if (!courantPose) {
      etat = 'courant';
      courantPose = true;
    } else {
      etat = 'a-venir';
    }
    const acteur = ACTEUR_DE[acte];
    return {
      acte,
      acteur,
      etat,
      cleDeLibelle: `parcoursDuColis.actes.${acte}`,
      /**
       * **L'acteur se décline selon l'état**, et c'est la demande elle-même :
       * *« qui doit le faire OU qui l'a fait »*. Un seul libellé pour les deux
       * ferait lire « le Voyageur remet le colis » sur un colis déjà remis.
       */
      cleDActeur: `parcoursDuColis.acteurs.${acteur}.${etat === 'fait' ? 'fait' : 'aFaire'}`,
      instant: fait ? instants[acte] : null,
    };
  });
}

/** Combien d'actes sont faits — pour le résumé « n sur 8 ». */
export function actesFaits(parcours: readonly ActeAffiche[]): number {
  return parcours.filter((a) => a.etat === 'fait').length;
}

/** L'acte qu'on attend, s'il y en a un — ce que la page met en avant. */
export function acteCourant(parcours: readonly ActeAffiche[]): ActeAffiche | null {
  return parcours.find((a) => a.etat === 'courant') ?? null;
}
