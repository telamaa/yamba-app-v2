/**
 * etat-de-liste.ts — « rien » et « on ne sait pas » ne sont pas le même « rien » (R24.2, D277)
 * ================================================================================
 * **CETTE RÈGLE VIVAIT DANS `clefs-dacces.ts`, et j'allais la copier.** L'écran
 * des appareils connectés a exactement les mêmes quatre états que celui des clés
 * d'accès. Son nom de paramètre était `clefs` ; sa logique n'a jamais rien eu de
 * spécifique aux clés.
 *
 * *La recopier aurait perdu la leçon avec elle* — et la leçon ci-dessous a été
 * trouvée à l'écran, pas déduite. C'est la quatrième extraction de la journée
 * faite au moment précis où la copie allait avoir lieu.
 *
 * Module **pur** : aucun import.
 */

/**
 * **QUATRE ÉTATS, ET LE QUATRIÈME A ÉTÉ TROUVÉ À L'ÉCRAN.**
 *
 *   · `chargement` — on ne sait pas encore ;
 *   · `vide`       — la liste est vide : **un état normal**, pas une panne, et
 *                    il se dit avec une phrase, pas avec un vide ;
 *   · `liste`      — il y a des éléments ;
 *   · `erreur`     — **la lecture a échoué, donc on ne sait RIEN.**
 *
 * *Un écran vide sans phrase se lit comme un chargement qui n'a jamais fini.*
 *
 * ── POURQUOI LE QUATRIÈME EXISTE ────────────────────────────────────────────
 * Vu sur l'émulateur le 02/12, sur l'écran des clés d'accès : la page affichait
 * **deux phrases contradictoires** — « Les clés d'accès ne sont pas disponibles
 * pour l'instant. » suivi de « Aucune clé d'accès sur ce compte. » La seconde
 * était FAUSSE : on ne savait pas que le compte n'en avait aucune, on savait
 * qu'on n'avait pas pu demander. Le premier jet retombait sur une liste vide en
 * cas d'échec, et une liste vide se lisait comme une réponse.
 *
 * *Un état vide affirmé après une lecture ratée est un mensonge* — la famille de
 * D100, et le même défaut que D106 sur la valeur vide d'un état persisté :
 * **« rien » et « on ne sait pas » ne sont pas le même « rien ».**
 */
export type EtatDeLaListe = 'chargement' | 'vide' | 'liste' | 'erreur';

export function etatDeLaListe(entree: {
  elements: readonly unknown[] | null;
  echec: boolean;
}): EtatDeLaListe {
  // L'échec l'emporte : il décrit ce qu'on SAIT, et on ne sait rien.
  if (entree.echec) return 'erreur';
  if (entree.elements === null) return 'chargement';
  return entree.elements.length === 0 ? 'vide' : 'liste';
}
