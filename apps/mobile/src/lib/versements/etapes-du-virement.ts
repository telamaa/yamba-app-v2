/**
 * etapes-du-virement.ts — LA PROGRESSION, ET CE QU'ELLE N'A PAS LE DROIT DE DIRE (R77).
 * ======================================================================================
 * **Pur, zéro import.** L'accordéon d'un virement montre sa progression en
 * étapes. La maquette en propose quatre :
 *
 *     Paiement libéré → Fonds disponibles → Virement envoyé → Arrivée sur ton compte
 *
 * ── ⛔ ET LA QUATRIÈME NE PEUT PAS ÊTRE DITE PAR VIREMENT ──────────────────
 * Le contrat (`etat-du-versement.ts`, R41.13 ③) argumente longuement l'inverse,
 * et il a raison :
 *
 * > *Le transfert appartient à la réservation. Le virement bancaire appartient
 * > au Voyageur.*
 *
 * **Stripe AGRÈGE** : un seul virement vers la banque couvre plusieurs
 * transferts. Écrire « arrivé sur ton compte » sur une ligne de réservation,
 * c'est écrire **N fois le même fait** — et deux copies d'un même fait
 * divergent. Le contrat refuse donc d'attacher l'étape bancaire à une ligne,
 * **par construction**.
 *
 * ⚠️ **C'est l'écart assumé avec la maquette**, et il est volontaire : cette
 * règle rend les trois étapes que la donnée justifie, et l'écran affiche
 * l'étape bancaire **UNE fois**, au niveau du Voyageur, là où elle vit.
 * *Ne pas présenter « envoyé » comme « arrivé à la banque » si ce fait n'est pas
 * établi* — la spécification le demande aussi, à la ligne près.
 *
 * ── ET LE SENS DE `date` CHANGE AVEC L'ÉTAT ────────────────────────────────
 * Le contrat le dit : `UPCOMING → payoutDueAt` (une date **future**),
 * `SENT → payoutSentAt` (une date **passée**), sinon la dernière mise à jour.
 * *Une même colonne qui porte trois sens doit être lue avec son état, jamais
 * seule.*
 */

import type { EtatDeVersement, LigneDeVersement } from './lignes-de-versement';

/** Ce qu'une étape peut valoir. `ESTIMEE` n'est JAMAIS présenté comme fait. */
export type EtatDEtape = 'FAITE' | 'EN_COURS' | 'ATTENDUE' | 'ARRETEE';

export type Etape = {
  /** Clé i18n — *une règle ne rend que des CODES* (D44). */
  cle: string;
  etat: EtatDEtape;
  /** ISO, quand la donnée la porte. `null` = on ne dit pas de date, on n'en invente pas. */
  dateIso: string | null;
  /** `true` quand la date est une PRÉVISION servie, pas un fait observé. */
  estUnePrevision: boolean;
};

/**
 * Les étapes d'une ligne, **et seulement celles que la donnée justifie**.
 *
 * ⛔ Aucune étape n'est marquée `FAITE` sans un fait : *ne marquer comme terminé
 * que ce qui est justifié par une donnée réelle* (spécification §2).
 */
export function etapesDuVirement(ligne: LigneDeVersement): Etape[] {
  const d = ligne.date;

  switch (ligne.state) {
    case 'UPCOMING':
      // La livraison a eu lieu (c'est ce qui crée l'état), la fenêtre de
      // vérification court. `date` = la mise à disposition PRÉVUE.
      return [
        { cle: 'livree', etat: 'FAITE', dateIso: null, estUnePrevision: false },
        { cle: 'disponibilite', etat: 'ATTENDUE', dateIso: d, estUnePrevision: true },
      ];

    case 'PENDING':
      return [
        { cle: 'livree', etat: 'FAITE', dateIso: null, estUnePrevision: false },
        { cle: 'disponibilite', etat: 'FAITE', dateIso: null, estUnePrevision: false },
        { cle: 'envoi', etat: 'EN_COURS', dateIso: d, estUnePrevision: false },
      ];

    case 'BLOCKED':
      // Un geste du Voyageur manque : l'étape est ARRÊTÉE, pas « en cours ».
      // *Un blocage présenté comme une attente ne fait agir personne.*
      return [
        { cle: 'livree', etat: 'FAITE', dateIso: null, estUnePrevision: false },
        { cle: 'compteIncomplet', etat: 'ARRETEE', dateIso: d, estUnePrevision: false },
      ];

    case 'FROZEN':
      return [
        { cle: 'livree', etat: 'FAITE', dateIso: null, estUnePrevision: false },
        { cle: 'litige', etat: 'ARRETEE', dateIso: d, estUnePrevision: false },
      ];

    case 'SENT':
      // ⛔ TROIS étapes, pas quatre. L'arrivée en banque n'appartient pas à
      // cette ligne (voir l'en-tête) : l'écran la dit une fois, ailleurs.
      return [
        { cle: 'livree', etat: 'FAITE', dateIso: null, estUnePrevision: false },
        { cle: 'disponibilite', etat: 'FAITE', dateIso: null, estUnePrevision: false },
        { cle: 'envoi', etat: 'FAITE', dateIso: d, estUnePrevision: false },
      ];

    case 'REVERSED':
      return [
        { cle: 'envoi', etat: 'FAITE', dateIso: null, estUnePrevision: false },
        { cle: 'repris', etat: 'ARRETEE', dateIso: d, estUnePrevision: false },
      ];

    case 'HELD':
      // Rien n'est décidé : une seule étape, et aucun montant (contrat A83).
      return [{ cle: 'mediation', etat: 'EN_COURS', dateIso: d, estUnePrevision: false }];

    default:
      return [];
  }
}

/**
 * Le ton d'une ligne — pour la pastille, **jamais la couleur seule** (AA).
 *
 * ⛔ **Le vocabulaire est celui du dépôt, pas le mien.** Le premier jet rendait
 * `succes | attente | action | echec | neutre` : cinq mots pour les cinq tons
 * que `ton-du-statut.ts` nomme déjà `fait | encours | attention | alerte |
 * neutre`. *Un second vocabulaire pour le même concept oblige à traduire à
 * chaque frontière, et une traduction oubliée passe en silence* — le dépôt
 * garde d'ailleurs cette règle par une fiche (`un-seul-mot-par-concept`).
 */
export type TonDeLaLigne = 'neutre' | 'encours' | 'attention' | 'fait' | 'alerte';

export function tonDeLaLigne(etat: EtatDeVersement): TonDeLaLigne {
  switch (etat) {
    case 'SENT': return 'fait';
    case 'PENDING': return 'encours';
    case 'UPCOMING': return 'neutre';
    // Un geste du Voyageur manque : `attention`, jamais `encours`.
    case 'BLOCKED': return 'attention';
    case 'FROZEN': return 'attention';
    case 'REVERSED': return 'alerte';
    case 'HELD': return 'attention';
    default: return 'neutre';
  }
}

/**
 * La prochaine **mise à disposition** connue, parmi les virements à venir.
 *
 * ⛔ Ce n'est PAS « la prochaine arrivée sur ton compte » : la maquette l'écrit
 * ainsi, le serveur ne sert pas cette date, et *un délai inventé reste inventé
 * même quand il est plausible* (R30.1 — « demain » est parti de l'écran parce
 * que l'horloge locale se trompait d'un jour, du mauvais côté).
 */
export function prochaineMiseADisposition(lignes: readonly LigneDeVersement[]): string | null {
  const dates = lignes
    .filter((l) => l.state === 'UPCOMING' && l.date !== null)
    .map((l) => l.date as string)
    .filter((d) => Number.isFinite(Date.parse(d)))
    .sort();
  return dates[0] ?? null;
}
