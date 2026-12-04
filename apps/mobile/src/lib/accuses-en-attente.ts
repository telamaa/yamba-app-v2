/**
 * accuses-en-attente.ts — ce qui a déjà été signalé, et rien de plus (D188)
 * ==========================================================================
 * **CE QUE CE MODULE ÉVITE.** Le serveur accepte un lot d'accusés **rejouable**
 * — l'écriture n'avance que (A195), donc renvoyer le même lot est un no-op. On
 * pourrait donc poster à chaque battement sans rien mémoriser. *Inoffensif côté
 * serveur, et vingt requêtes inutiles par minute côté téléphone.*
 *
 * Il retient donc, par fil, l'instant du dernier message déjà signalé — et ne
 * poste que la différence.
 *
 * ── LA RÈGLE N'EST PAS ICI ──────────────────────────────────────────────────
 * *Quelles* conversations signaler vit dans `@packages/accuses-de-lecture/etats`
 * (`lotsASignaler`), que le site lira aussi. Ce fichier ne porte que la mémoire
 * et le geste réseau — *une projection peut différer d'un front à l'autre, un
 * classement non* (D180).
 *
 * ── IL DÉCLARE SON OUBLI, ET CE N'EST PAS UNE FORMALITÉ ─────────────────────
 * Sans l'inscription au registre, le compte suivant hériterait des accusés du
 * précédent : il croirait avoir déjà signalé des fils qu'il n'a jamais vus, et
 * n'enverrait donc jamais leur remise. C'est le P0 de D170 rejoué sur une
 * septième mémoire de processus — *le meilleur garde contre une liste incomplète
 * est l'absence de liste*, et une fiche du dépôt recense `src/lib` pour l'exiger.
 *
 * ── CE MODULE NE PARLE PAS À REACT ──────────────────────────────────────────
 * Aucun état, aucun abonnement : l'écran appelle `signalerLaRemise` sur son
 * battement et ne réaffiche rien. Un accusé que J'ENVOIE ne change pas mon
 * écran — il change celui de l'autre.
 */
import {
  apresUnLotAccepte,
  lotsASignaler,
  type FilASignaler,
} from '@packages/accuses-de-lecture/etats';

import { enregistrerUnOubli } from '@/lib/nettoyage-de-session';

/** Par fil : l'instant du dernier message dont la remise a été signalée. */
let dejaSignale = new Map<string, string>();

/**
 * Un envoi en cours, pour ne pas en lancer deux.
 *
 * **Deux battements peuvent se chevaucher** : la liste se rafraîchit au focus
 * ET toutes les vingt secondes, et une requête lente laisse le temps à la
 * suivante de partir. Sans ce verrou, les deux calculeraient le même lot depuis
 * la même mémoire et le posteraient deux fois.
 */
let envoiEnCours = false;

/**
 * Signale la remise des fils qui l'attendent. **Rend le nombre de fils
 * signalés** — zéro quand il n'y a rien à faire, ce qui est le cas courant.
 *
 * `poster` est injecté : ce module reste chargeable par le harnais `node`
 * (A223), qui ne sait pas résoudre `expo-constants` derrière `client.ts`.
 *
 * **Un échec ne met pas à jour la mémoire**, donc le lot repart au battement
 * suivant. Et il ne se dit pas à l'écran : *le pire qu'il arrive est que l'autre
 * voie « envoyé » vingt secondes de trop, et interrompre une lecture pour ça
 * serait pire que le défaut* (la même décision que `marquerLu`, D117).
 */
export async function signalerLaRemise(
  fils: readonly FilASignaler[],
  poster: (lot: { delivered: string[] }) => Promise<unknown>
): Promise<number> {
  if (envoiEnCours) return 0;
  const lot = lotsASignaler(fils, dejaSignale);
  if (lot.delivered.length === 0) return 0;

  envoiEnCours = true;
  try {
    await poster({ delivered: [...lot.delivered] });
    // On n'adopte la mémoire QU'APRÈS l'acceptation du serveur.
    dejaSignale = apresUnLotAccepte(fils, lot.delivered, dejaSignale);
    return lot.delivered.length;
  } catch {
    // Volontairement muet : voir l'en-tête. Le lot repartira.
    return 0;
  } finally {
    envoiEnCours = false;
  }
}

/** Pour les fiches : ce que la mémoire retient, sans la muter. */
export function remisesDejaSignalees(): ReadonlyMap<string, string> {
  return new Map(dejaSignale);
}

/**
 * L'oubli, déclaré au registre (D170).
 *
 * **Il remet aussi le verrou à plat** : une sortie de session pendant un envoi
 * laisserait `envoiEnCours` à vrai, et le compte suivant ne signalerait plus
 * jamais rien. *Un verrou qui ne se relâche qu'au succès doit se relâcher aussi
 * à la sortie.*
 */
export function oublierLesAccuses(): void {
  dejaSignale = new Map();
  envoiEnCours = false;
}

enregistrerUnOubli('accuses-en-attente', oublierLesAccuses);
