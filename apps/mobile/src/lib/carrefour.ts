/**
 * carrefour.ts — ce qui attend le membre, les deux faces confondues (D114).
 * ==========================================================================
 * L'onglet Activité listait des PORTES. Une porte dit où aller ; elle ne dit
 * pas ce qu'il faut faire, ni dans quel ordre. Quelqu'un qui a un colis à
 * confirmer, une demande qui expire dans deux heures et un Voyageur à noter
 * devait ouvrir trois écrans pour l'apprendre.
 *
 * Ce module fusionne les deux rôles en UNE liste ordonnée. Il ne connaît ni
 * le réseau ni l'écran : on lui donne les projections déjà faites.
 *
 * ── CE QU'ON NE MET PAS DEDANS, ET POURQUOI ─────────────────────────────
 * UNIQUEMENT ce que le membre peut FAIRE AUJOURD'HUI dans l'app. D114 avait
 * laissé dehors `pickup` et `deliver` : le serveur les autorisait, leurs
 * écrans n'existaient pas, et les annoncer aurait recréé le défaut que les
 * trois lots précédents venaient de corriger — une porte vers rien.
 *
 * **D115 fait naître l'écran de la PRISE EN CHARGE et D116 celui de la
 * REMISE : toutes deux entrent ici**, exactement comme la fiche de D114
 * l'avait prévu. La fiche a donc changé de camp deux fois en deux lots —
 * c'est la seule forme de rappel qui survive à l'oubli.
 *
 * ── L'ORDRE EST NOMMÉ, PAS NUMÉROTÉ — ET IL A DÉMÉNAGÉ (D195) ────────────
 * Ce fichier dénonçait, depuis D114, l'échelle à trous du site
 * (`{ RESPOND: 0, PICKUP: 1, DELIVER: 1, RATE: 3 }`, où le rang 1 portait
 * QUATRE choses et le rang 2 n'existait pas). Le constat était juste et
 * personne n'était allé voir : *un commentaire qui dénonce un défaut n'est pas
 * une garde, c'est un témoin.*
 *
 * L'ordre vit désormais dans `@packages/carrefour/ordre`, lu par les DEUX
 * fronts. Ce module le ré-exporte pour que ses onze appelants ne changent pas
 * d'une ligne — *un déménagement qui casse ses appelants se discute ; un
 * déménagement invisible se fait* (D180 1A).
 */
import {
  ORDRE as ORDRE_PARTAGE,
  classerLesChoses,
  type TypeDeChose,
} from '@packages/carrefour/ordre';

import type { DemandeDeLaListe } from '@/lib/mes-demandes';
import { peut, sectionDeLaDemande } from '@/lib/mes-demandes';
import type { EnvoiDeLaListe } from '@/lib/mes-envois';
import { actionMiseEnAvant } from '@/lib/mes-envois';

/** Ce qu'il y a à faire — le type vit dans le paquet partagé. */
export type { TypeDeChose };

/**
 * Ce que le téléphone ne produit PAS — et qui ne doit donc pas figurer dans son
 * ordre.
 *
 * « transmettre le code » existe sur le site, pas ici : l'ajouter ferait
 * apparaître une ligne de plus sur l'écran d'un membre, ce qui est un arbitrage
 * de produit. *Le carrefour ne nomme que ce qu'on peut FAIRE aujourd'hui dans
 * cette app* — D114 avait laissé `pickup` et `deliver` dehors pour cette raison
 * exacte, jusqu'à ce que leurs écrans naissent.
 */
const PAS_ENCORE_SUR_LE_TELEPHONE: readonly TypeDeChose[] = ['transmettre'];

/**
 * L'ordre et ses raisons vivent dans `@packages/carrefour/ordre`. Celui-ci en
 * est DÉRIVÉ, jamais recopié : les rangs restent ceux du paquet, et seuls les
 * types que ce front n'offre pas en sortent. Le jour où l'un d'eux arrive, il
 * suffit de le retirer de la liste ci-dessus — et il reprend son rang nommé.
 */
export const ORDRE: readonly TypeDeChose[] = ORDRE_PARTAGE.filter(
  (type) => !PAS_ENCORE_SUR_LE_TELEPHONE.includes(type)
);

export type ChoseQuiAttend =
  | { type: 'repondre'; id: string; echeance: string | null; demande: DemandeDeLaListe }
  | { type: 'prendre'; id: string; echeance: string | null; demande: DemandeDeLaListe }
  | { type: 'remettre'; id: string; echeance: string | null; demande: DemandeDeLaListe }
  | { type: 'confirmer'; id: string; echeance: string | null; envoi: EnvoiDeLaListe }
  | { type: 'noter'; id: string; echeance: string | null; envoi: EnvoiDeLaListe };

/**
 * Tout ce qui attend, dans l'ordre : par TYPE d'abord, par échéance ensuite.
 *
 * Une chose sans échéance passe après celles qui en ont, à type égal — mais
 * jamais après un type moins pressant : un colis à confirmer sans date reste
 * devant une note à donner, parce que l'argent de quelqu'un dort.
 */
export function choseQuiAttendent(
  envois: EnvoiDeLaListe[],
  demandes: DemandeDeLaListe[]
): ChoseQuiAttend[] {
  const choses: ChoseQuiAttend[] = [];

  for (const demande of demandes) {
    if (sectionDeLaDemande(demande) === 'aRepondre') {
      choses.push({ type: 'repondre', id: demande.id, echeance: demande.expireLe, demande });
      continue;
    }
    // Le DROIT vient du serveur (`allowedActions`), jamais d'un statut : la
    // machine à états connaît la fenêtre de prise en charge, pas l'app.
    //
    // ÉCHÉANCE À `null`, et c'est voulu : le rendez-vous a une heure, mais
    // l'app ne reçoit du trajet qu'une date LOCALE (`dateDepart`), pas un
    // instant. Afficher « dans 3 h » à partir d'une date sans heure serait
    // inventer un compte à rebours — un écran sans mensonge préfère se taire
    // (D100).
    if (peut(demande, 'pickup')) {
      choses.push({ type: 'prendre', id: demande.id, echeance: null, demande });
    }
    // La REMISE (D116). Même échéance absente, et pour la même raison : le
    // rendez-vous d'arrivée n'arrive pas dans l'app sous forme d'instant.
    if (peut(demande, 'deliver')) {
      choses.push({ type: 'remettre', id: demande.id, echeance: null, demande });
    }
  }

  for (const envoi of envois) {
    const action = actionMiseEnAvant(envoi);
    if (action === 'confirmer') {
      choses.push({ type: 'confirmer', id: envoi.id, echeance: null, envoi });
    } else if (action === 'noter') {
      choses.push({ type: 'noter', id: envoi.id, echeance: envoi.noterAvant, envoi });
    }
  }

  return classerLesChoses(choses);
}

/**
 * Combien de choses attendent. Zéro est une bonne nouvelle, pas un vide :
 * c'est l'écran qui le dira, ce module se contente de compter.
 */
export function compteDesChoses(choses: ChoseQuiAttend[]): number {
  return choses.length;
}

/**
 * Les N premières, et combien restent derrière.
 *
 * Un carrefour n'est pas une liste de travail : il montre le haut de la pile
 * et dit où est le reste. Dérouler vingt lignes ici transformerait l'écran
 * d'orientation en quatrième liste, et il y en a déjà trois.
 */
export const TETE_DE_PILE = 4;

export function teteDePile(
  choses: ChoseQuiAttend[],
  combien: number = TETE_DE_PILE
): { visibles: ChoseQuiAttend[]; reste: number } {
  return {
    visibles: choses.slice(0, combien),
    reste: Math.max(0, choses.length - combien),
  };
}
