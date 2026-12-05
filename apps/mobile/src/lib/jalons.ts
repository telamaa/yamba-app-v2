/**
 * jalons.ts — le transport se raconte en trois crans (D116, A39).
 * =================================================================
 * Zéro import.
 *
 * ── UN RÉCIT, PAS UN FORMULAIRE ─────────────────────────────────────────
 * Le serveur n'accepte les trois jalons que DANS L'ORDRE, et refuse celui
 * qui saute son tour (`TRACKING_STEP_NOT_ALLOWED`). Une liste de trois cases
 * à cocher librement inviterait donc un refus que rien n'explique : l'app
 * n'offre que le SUIVANT.
 *
 * ── ILS SONT FACULTATIFS, ET CELA SE VOIT ───────────────────────────────
 * Ne rien cocher n'empêche pas de remettre le colis. Les jalons servent
 * l'Expéditeur, qui regarde son suivi pendant que son colis vole ; ils ne
 * sont pas une condition du métier. L'écran ne doit donc jamais les
 * présenter comme une étape à franchir.
 *
 * Les trois codes sont RECOPIÉS de `TRACKING_SEQUENCE`
 * (`booking-state-machine.ts`) : le mobile ne peut pas importer le contrat
 * (A223). Une fiche confronte cette copie au contrat Zod réel.
 */

/** Les trois crans, DANS L'ORDRE imposé par le serveur (A39). */
export const JALONS = ['AT_AIRPORT', 'FLIGHT_DEPARTED', 'FLIGHT_ARRIVED'] as const;

export type Jalon = (typeof JALONS)[number];

/**
 * Les jalons déjà confirmés, lus des `trackingEvents` du serveur.
 *
 * On FILTRE sur les trois codes connus plutôt que de faire confiance à la
 * liste : un cran inconnu (ajouté côté serveur avant que l'app ne le
 * connaisse) ne doit pas décaler la séquence — il ferait proposer le mauvais
 * geste suivant.
 */
export function jalonsConfirmes(evenements: unknown): Jalon[] {
  if (!Array.isArray(evenements)) return [];
  const vus: Jalon[] = [];
  for (const brut of evenements) {
    const step =
      typeof brut === 'object' && brut !== null
        ? (brut as Record<string, unknown>).step
        : undefined;
    if (typeof step !== 'string') continue;
    const jalon = JALONS.find((j) => j === step);
    // Un doublon ne compte pas deux fois : le serveur refuse un cran déjà
    // confirmé, mais l'app lit une liste d'événements, pas un ensemble.
    if (jalon !== undefined && !vus.includes(jalon)) vus.push(jalon);
  }
  // L'ordre du RÉCIT, pas celui de la liste reçue : deux événements écrits
  // dans la même seconde peuvent revenir inversés.
  return JALONS.filter((j) => vus.includes(j));
}

/**
 * LE SEUL geste proposé : le cran suivant, ou `null` quand tout est dit.
 *
 * C'est la règle du serveur, recopiée : `expected = SEQUENCE[confirmés.length]`.
 */
export function jalonSuivant(confirmes: readonly Jalon[]): Jalon | null {
  return JALONS[confirmes.length] ?? null;
}

/**
 * **D223 — LE « 2 SUR 3 » A MAINTENANT UN LECTEUR, ET C'EST POURQUOI IL ENTRE.**
 *
 * Ce fichier portait ici, en commentaire, le refus d'une telle fonction : *« un
 * compteur à côté de trois lignes visibles compte ce qu'on voit déjà »*. C'était
 * juste tant que l'écran de remise affichait les trois crans.
 *
 * **La circonstance a changé** (D219) : les crans se posent sur la page de la
 * réservation, et l'écran de remise n'en garde qu'une LIGNE DE RÉSUMÉ. Le
 * compteur ne double donc plus rien — il remplace.
 *
 * *Un refus écrit vaut tant que vaut sa raison ; on le lève en nommant ce qui a
 * changé, jamais en silence.*
 */
export function resumeDuVoyage(
  poses: number,
  total: number
): { faits: number; enTout: number; tousPoses: boolean; aucunPose: boolean } {
  const faits = Math.max(0, Math.min(poses, total));
  return {
    faits,
    enTout: total,
    // `tousPoses` plutôt que de laisser l'écran comparer deux entiers : la
    // question « le voyage est-il entièrement raconté ? » se pose une fois.
    tousPoses: total > 0 && faits >= total,
    aucunPose: faits === 0,
  };
}

/**
 * Le serveur accepterait-il ce cran maintenant ? L'app ne propose que
 * `jalonSuivant`, mais cette question garde la porte : un écran qui aurait
 * gardé un ancien état en mémoire ne doit pas envoyer un cran périmé.
 */
export function jalonEnvoyable(confirmes: readonly Jalon[], jalon: Jalon): boolean {
  return jalonSuivant(confirmes) === jalon;
}
