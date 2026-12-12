/**
 * mes-trajets.ts — la liste des trajets du Voyageur, côté règles.
 * ================================================================
 * D111 quinquies. **Aucun import d'infrastructure** : le harnais doit pouvoir
 * jouer ces règles (frontière A223), et il n'y a rien ici qui ait besoin d'un
 * écran.
 *
 * La seule dépendance est `sections-de-trajets.ts` — lui-même pur et sans
 * import, **dupliqué à l'octet avec le site** (D238). Le fichier disait « zéro
 * import » alors qu'il RÉ-EXPORTAIT déjà ce module depuis D238 : *une
 * ré-exportation est une dépendance, et un en-tête qui l'oublie finit par
 * interdire ce que le fichier fait déjà.*
 *
 * LE CLIENT NE DÉCIDE JAMAIS CE QU'IL PEUT FAIRE. Le serveur rend
 * `allowedActions` avec chaque trajet (`getMyTrips`), calculé par sa machine
 * à états — qui connaît, elle, les réservations en cours. Ce fichier ne fait
 * que LIRE cette liste : réimplémenter « on peut annuler un trajet publié »
 * côté app, c'est promettre un bouton que le serveur refusera (D72 : un
 * trajet avec une réservation vivante ne s'annule pas).
 *
 * La projection est DÉFENSIVE pour la même raison que `publish-reverse.ts` :
 * la base contient des trajets écrits par le site, par d'anciennes versions
 * de l'app et par des seeds.
 */

import { sectionDuTrajet } from '@/lib/sections-de-trajets';

export type StatutTrajet =
  | 'DRAFT'
  | 'PUBLISHED'
  | 'PAUSED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'ARCHIVED';

const STATUTS: readonly StatutTrajet[] = [
  'DRAFT',
  'PUBLISHED',
  'PAUSED',
  'COMPLETED',
  'CANCELLED',
  'ARCHIVED',
];

/** Les actions que la machine à états du serveur sait nommer. */
export type ActionTrajet =
  | 'publish'
  | 'pause'
  | 'resume'
  | 'unpublish'
  | 'restore'
  | 'cancel'
  | 'delete'
  | 'archive'
  | 'edit'
  | 'view'
  | 'viewPublic'
  | 'duplicate';

/**
 * L'état du billet, SYNTHÈSE calculée par le serveur à partir de tous les
 * billets du trajet (`ticket-status.rules.ts`) : un billet vérifié gagne sur
 * un rejet, un billet en attente aussi. L'app ne la recalcule pas.
 */
export const ETATS_DU_BILLET = ['NOT_SUBMITTED', 'PENDING', 'VERIFIED', 'REJECTED'] as const;
export type EtatDuBillet = (typeof ETATS_DU_BILLET)[number];

/** D129 — les quatre motifs de refus, dans l'ordre du contrat. */
export const MOTIFS_DE_REFUS = ['ILLEGIBLE', 'DATES_MISMATCH', 'NAME_MISMATCH', 'SUSPICIOUS'] as const;
export type MotifDeRefus = (typeof MOTIFS_DE_REFUS)[number];

export type TrajetDeLaListe = {
  id: string;
  statut: StatutTrajet;
  depart: string;
  arrivee: string;
  /** D133 — le pays, servi par `GET /trips/my` depuis D127 (code ISO). */
  paysDepart: string | null;
  paysArrivee: string | null;
  /** `yyyy-mm-dd`, ou `null` — un brouillon peut n'avoir aucune date. */
  dateDepart: string | null;
  heureDepart: string;
  prixParKiloCents: number | null;
  capaciteKg: number | null;
  /**
   * D129 — l'état du billet, et le motif QUAND il est refusé.
   *
   * Les deux sont servis par `GET /trips/my` : l'app ne déduit ni l'un ni
   * l'autre. Le motif vaut `null` aussi bien quand il n'y a pas de refus que
   * quand le refus est trop ancien pour en porter un (billets d'avant C-PR4) :
   * c'est `billet === 'REJECTED'` qui décide d'afficher le bloc, et le motif
   * qui décide seulement de LA PHRASE.
   */
  billet: EtatDuBillet;
  motifDuRefus: MotifDeRefus | null;
  /** Ce que le SERVEUR autorise. Lu, jamais déduit. */
  actions: ActionTrajet[];
};

/* ── Projection défensive ─────────────────────────────────────────────── */

function texte(valeur: unknown): string {
  return typeof valeur === 'string' ? valeur : '';
}

function nombreOuNull(valeur: unknown): number | null {
  return typeof valeur === 'number' && Number.isFinite(valeur) ? valeur : null;
}

/**
 * Un trajet de l'API, ou `null` s'il n'a même pas d'identifiant ou de
 * statut connu — une ligne qu'on ne sait pas nommer ne s'affiche pas.
 */
export function trajetDeLApi(brut: unknown): TrajetDeLaListe | null {
  if (typeof brut !== 'object' || brut === null) return null;
  const trajet = brut as Record<string, unknown>;

  const id = texte(trajet.id);
  const statut = texte(trajet.status) as StatutTrajet;
  if (id.length === 0 || !STATUTS.includes(statut)) return null;

  const actions = Array.isArray(trajet.allowedActions)
    ? (trajet.allowedActions.filter((a) => typeof a === 'string') as ActionTrajet[])
    : [];

  const billetBrut = texte(trajet.ticketVerificationStatus);
  const motifBrut = texte(trajet.ticketRejectionReason);

  return {
    id,
    statut,
    billet: (ETATS_DU_BILLET as readonly string[]).includes(billetBrut)
      ? (billetBrut as EtatDuBillet)
      : 'NOT_SUBMITTED',
    motifDuRefus: (MOTIFS_DE_REFUS as readonly string[]).includes(motifBrut)
      ? (motifBrut as MotifDeRefus)
      : null,
    depart: texte(trajet.originCity),
    arrivee: texte(trajet.destinationCity),
    paysDepart: texte(trajet.originCountryCode) || null,
    paysArrivee: texte(trajet.destinationCountryCode) || null,
    dateDepart: texte(trajet.departureDateLocal) || null,
    heureDepart: texte(trajet.departureTimeLocal),
    prixParKiloCents: nombreOuNull(trajet.pricePerKgCents),
    capaciteKg: nombreOuNull(trajet.capacityKg),
    actions,
  };
}

/** Le serveur autorise-t-il cette action sur ce trajet ? */
export function peut(trajet: TrajetDeLaListe, action: ActionTrajet): boolean {
  return trajet.actions.includes(action);
}

/* ── Les trois sections ───────────────────────────────────────────────── */

/**
 * D238 — LA RÈGLE DE CLASSEMENT A DÉMÉNAGÉ, et elle est PARTAGÉE.
 *
 * Elle vivait ici, en trois lignes, et ne regardait que le STATUT : un trajet
 * `PUBLISHED` dont le départ était passé restait donc « En ligne » — en TÊTE de
 * la section, puisqu'elle est triée par date croissante. Le site, lui, le
 * rangeait dans « Historique ». Deux fronts, deux réponses, et c'est le
 * téléphone qui avait tort.
 *
 * La règle vit maintenant dans `sections-de-trajets.ts`, **dupliqué à l'octet
 * entre les deux fronts** avec une fiche qui compare les deux copies : c'est le
 * patron de `pricing-example`, `search-facets`, `parcel-weight`,
 * `price-gauge`, `bag-products`, `exchange-radius` et `exchange-places`.
 *
 * Ce qui est ré-exporté ici l'est pour les appelants existants (l'écran
 * `trips/mine.tsx` et ses fiches) : *un déménagement qui casse ses appelants
 * est un déménagement qu'on repousse.*
 */
export {
  SECTIONS_DE_TRAJETS as SECTIONS,
  compteEnCours,
  departEstPasse,
  grouperLesTrajets,
  sectionDuTrajet,
  type SectionDeTrajet,
} from '@/lib/sections-de-trajets';

/* ── R25.3 / D282 — l'offre de GESTION, en action seconde ─────────────── */

/**
 * **« Gérer » apparaît-il sur cette ligne ?**
 *
 * Demande de recette du 11/12 : *« ajouter le bouton gérer aussi sur les
 * trajets actifs »*. Deux décisions, et aucune ne touche `actionMiseEnAvant` —
 * qui garde sa règle écrite (*« UNE action par carte, et c'est délibéré »*) :
 *
 * **① « Gérer » est une action SECONDE**, à côté de « Voir » : la carte garde en
 * avant ce qui fait AVANCER le trajet (mettre en pause, remettre en ligne), et
 * modifier n'avance pas, il corrige.
 *
 * **② JAMAIS sur un brouillon.** Pour un DRAFT, « Continuer » **est** le geste
 * de modification : il relit le même brouillon et ouvre le même tunnel.
 * *Deux boutons qui font la même chose sous deux noms font douter des deux.*
 *
 * Et le droit vient du SERVEUR (`edit` ∈ `allowedActions`), jamais du statut :
 * un trajet PUBLISHED **réservé** n'est pas modifiable (« trajet réservé =
 * intouchable »), et l'offrir ferait tomber le refus après dix écrans
 * re-remplis.
 */
export function offreDeGestion(trajet: TrajetDeLaListe): boolean {
  if (trajet.statut === 'DRAFT') return false;
  return peut(trajet, 'edit');
}

/* ── R32.4 / D294 — l'offre de REPUBLICATION ──────────────────────────── */

/**
 * **« Republier » apparaît-il sur cette ligne ?**
 *
 * ── LE DROIT VIENT DU SERVEUR, ET IL ÉTAIT DÉJÀ LÀ ──────────────────────────
 * `duplicate` est légal depuis **tous** les statuts (`TRANSITIONS.duplicate`,
 * `from: ALL_STATUSES`, aucune garde) et servi dans `allowedActions`. Il était
 * même **déjà déclaré** dans `ActionTrajet` ci-dessus — et c'était sa **seule
 * occurrence dans toute l'app** : *le droit avait été porté, jamais le geste.*
 *
 * ── POURQUOI PAS PARTOUT, ALORS ─────────────────────────────────────────────
 * Une carte `PUBLISHED` porte déjà **quatre** boutons (Pause, Gérer, Voir,
 * Annuler). Un cinquième ferait de la liste un tableau de bord, et le lot
 * précédent a payé assez cher la rangée d'actions pour qu'on ne l'alourdisse
 * pas sans raison.
 *
 * La condition est donc la **section**, c'est-à-dire la règle que les deux
 * fronts partagent à l'octet (D238) : *republier est le geste d'un trajet qui
 * appartient au PASSÉ ; un trajet à venir n'a pas besoin d'être republié, il a
 * besoin d'être géré.*
 *
 * ── CE N'EST PAS UNE LIMITE RECOPIÉE ────────────────────────────────────────
 * Le serveur n'en pose **aucune** ici : republier, c'est créer un trajet, ce
 * que tout Voyageur peut faire. Cacher le bouton ailleurs est une décision de
 * **présentation**, de la même famille que `offreDeGestion`, qui cache
 * « Gérer » sur un brouillon alors que `edit` est autorisé — *le front ne
 * décide d'aucune limite, mais il choisit ce qu'il montre.*
 *
 * Les brouillons sont exclus **sans clause** : un `DRAFT` va dans
 * « À finaliser », jamais dans « Passés ». *Une condition qu'une règle existante
 * couvre déjà ne se réécrit pas.*
 */
export function offreDeRepublication(trajet: TrajetDeLaListe, maintenant: Date): boolean {
  if (!peut(trajet, 'duplicate')) return false;
  return sectionDuTrajet(trajet, maintenant) === 'passes';
}

/* ── L'action mise en avant ───────────────────────────────────────────── */

/**
 * UNE action par carte, et c'est délibéré : une liste n'est pas un tableau
 * de bord. Celle qu'on met en avant est celle qui fait AVANCER le trajet —
 * finir un brouillon, remettre en ligne une pause. Les autres (annuler,
 * supprimer) vivent en second, et les plus rares pas du tout : elles
 * appartiennent à la fiche du trajet, pas à sa ligne de liste.
 */
export type ActionMiseEnAvant = 'continuer' | 'pause' | 'remettre' | 'restaurer' | null;

export function actionMiseEnAvant(trajet: TrajetDeLaListe): ActionMiseEnAvant {
  if (trajet.statut === 'DRAFT') return peut(trajet, 'edit') ? 'continuer' : null;
  if (trajet.statut === 'PUBLISHED') return peut(trajet, 'pause') ? 'pause' : null;
  if (trajet.statut === 'PAUSED') return peut(trajet, 'resume') ? 'remettre' : null;
  if (trajet.statut === 'CANCELLED') return peut(trajet, 'restore') ? 'restaurer' : null;
  return null;
}

