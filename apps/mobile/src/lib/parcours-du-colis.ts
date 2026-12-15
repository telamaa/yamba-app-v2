/**
 * parcours-du-colis.ts — OÙ EST LE COLIS, en cinq étapes (R43.4 / D329)
 * ======================================================================
 * **Demandé mot pour mot par l'utilisateur** le 15/12/2026, après avoir vu
 * l'écran de remise sur un iPhone réel : *« le suivi d'un voyage devrait être
 * Réservation – Dépôt – Voyage – Arrivée – Livré, dans le genre »*.
 *
 * ── CE QUE CETTE FRISE REMPLACE, ET POURQUOI ────────────────────────────────
 * L'écran montrait les **trois crans de transport** (`AT_AIRPORT`,
 * `FLIGHT_DEPARTED`, `FLIGHT_ARRIVED`) et affichait « **3 crans sur 3** » —
 * au-dessus de la saisie du code qui, seule, remet le colis. *Une frise qui se
 * lit « terminé » au-dessus d'une tâche à faire est pire qu'une frise absente.*
 *
 * ── LES TROIS RÈGLES QUI LA TIENNENT (D329) ─────────────────────────────────
 * **① « Voyage » s'allume sur le STATUT, jamais sur les crans.** Les crans sont
 * **facultatifs** (`jalons.ts` : « ne rien cocher n'empêche pas de remettre le
 * colis ») : les prendre pour source ferait un colis « en voyage » dans aucune
 * frise alors qu'il voyage. *Une étape obligatoire ne se déduit jamais d'un
 * signal facultatif.*
 *
 * **② Elle s'arrête à « Livré ».** Pour le Voyageur, la vraie fin est l'argent —
 * mais *une frise qui raconte à la fois le colis et le paiement a deux sujets et
 * n'en dit plus aucun correctement.* La sixième étape (« Versé ») est **nommée,
 * non décidée**.
 *
 * **③ Elle répond « où est le colis ? », pas « qu'ai-je à faire ? ».**
 * « Réservation » est le geste de l'Expéditeur : c'est cohérent **parce que**
 * l'action du Voyageur reste dans la barre du bas. Conséquence voulue : **une
 * seule frise, deux lecteurs.**
 *
 * ── CE QUI N'A PAS CHANGÉ AU CONTRAT ────────────────────────────────────────
 * Rien. Les cinq étapes se **déduisent** du statut du deal, que les deux vues
 * portent déjà, et les trois crans restent ce qu'ils sont. Aucune énumération
 * serveur n'est touchée.
 *
 * Module **pur, zéro import**, dupliqué octet pour octet entre les deux fronts
 * (un `import` par-dessus une frontière de projet est une dépendance de build,
 * D93). Il décide de ce qui s'affiche ; il ne rend rien et ne porte aucun texte.
 */

/** Les cinq étapes, dans l'ordre du colis. */
export const ETAPES_DU_COLIS = ['RESERVATION', 'DEPOT', 'VOYAGE', 'ARRIVEE', 'LIVRE'] as const;
export type EtapeDuColis = (typeof ETAPES_DU_COLIS)[number];

/**
 * L'état d'une étape — trois valeurs, **recopiées de `parcours-de-la-remise.ts`**
 * plutôt que réinventées : deux vocabulaires pour le même sens feraient peindre
 * la même chose de deux façons (D110).
 */
export const ETATS_D_ETAPE = ['fait', 'courant', 'a-venir'] as const;
export type EtatDEtape = (typeof ETATS_D_ETAPE)[number];

export type EtapeAffichee = {
  readonly etape: EtapeDuColis;
  readonly etat: EtatDEtape;
  /** La clé i18n du libellé — jamais le libellé (aucun texte dans ce module). */
  readonly cleDeLibelle: string;
};

/** Le cran d'arrivée, recopié de `jalons.ts` — seul cran que la frise consulte. */
const CRAN_ARRIVEE = 'FLIGHT_ARRIVED';

/**
 * Les statuts où le colis **n'a jamais voyagé** : la demande est morte avant le
 * dépôt. *Un parcours qui n'a pas eu lieu ne se dessine pas* — on rend une liste
 * vide, et l'écran ne monte rien, plutôt que cinq étapes grises qui raconteraient
 * une histoire qui n'a pas eu lieu.
 */
const SANS_PARCOURS: readonly string[] = ['DECLINED', 'EXPIRED', 'CANCELLED'];

/** Après ces statuts, le colis a été remis à son destinataire. */
const APRES_LIVRAISON: readonly string[] = ['DELIVERED', 'COMPLETED'];

/**
 * **Un litige GÈLE la frise.** Les étapes déjà franchies le restent, et plus
 * rien n'est « courant » : pendant l'examen, personne n'attend un geste de
 * l'autre. Et la frise **ne conclut pas** à la livraison — `DISPUTED` se prend
 * aussi bien depuis `PICKED_UP` (« jamais livré ») que depuis `DELIVERED`, et
 * *le statut seul ne dit pas lequel*. Elle en dit donc moins, plutôt que faux.
 */
const GELE: readonly string[] = ['DISPUTED'];

export function parcoursDuColis(entree: {
  statut: string;
  cransConfirmes?: readonly string[];
}): EtapeAffichee[] {
  const statut = typeof entree.statut === 'string' ? entree.statut : '';
  if (SANS_PARCOURS.includes(statut)) return [];

  const crans = Array.isArray(entree.cransConfirmes) ? entree.cransConfirmes : [];
  const livre = APRES_LIVRAISON.includes(statut);
  const arrive = livre || crans.includes(CRAN_ARRIVEE);

  const franchies: Record<EtapeDuColis, boolean> = {
    RESERVATION: statut !== 'PENDING' && statut !== '',
    DEPOT: statut === 'PICKED_UP' || livre || GELE.includes(statut),
    // Le voyage est FINI quand on est arrivé — pas avant, et pas « parce qu'un
    // cran a été coché ».
    VOYAGE: arrive,
    // *Livrer implique être arrivé* : sans cette déduction, un Voyageur qui ne
    // coche aucun cran verrait sa frise sauter de « Voyage » à « Livré ».
    ARRIVEE: arrive,
    LIVRE: livre,
  };

  const gele = GELE.includes(statut);
  let courantPose = gele; // gelé : aucune étape n'est courante
  return ETAPES_DU_COLIS.map((etape) => {
    const fait = franchies[etape];
    let etat: EtatDEtape;
    if (fait) {
      etat = 'fait';
    } else if (!courantPose) {
      etat = 'courant';
      courantPose = true;
    } else {
      etat = 'a-venir';
    }
    return { etape, etat, cleDeLibelle: `parcoursDuColis.etapes.${etape}` };
  });
}

/** Combien d'étapes sont franchies — pour le résumé « n sur 5 ». */
export function etapesFranchies(parcours: readonly EtapeAffichee[]): number {
  return parcours.filter((e) => e.etat === 'fait').length;
}
