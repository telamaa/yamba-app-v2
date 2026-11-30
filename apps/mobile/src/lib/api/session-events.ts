/**
 * session-events.ts — quand une session meurt, quelqu'un doit l'apprendre (D142 1B).
 * ====================================================================================
 * `refreshSession` jetait déjà les jetons quand le rafraîchissement échouait.
 * **Personne n'était prévenu** : `SessionProvider` calcule son `status` une
 * seule fois, au montage, donc l'app continuait de se croire connectée jusqu'au
 * prochain démarrage — proposant des gestes qui échoueraient tous.
 *
 * Ce module est le plus petit canal possible : le client HTTP ÉMET, le contexte
 * de session ÉCOUTE. Pas de dépendance à React, pas d'import — le client ne
 * doit rien savoir de l'interface, et le contexte rien du transport.
 */

type Ecouteur = () => void;

const ecouteurs = new Set<Ecouteur>();

/** Rend la fonction de désabonnement : un écouteur qui survit à son composant fuit. */
export function auxSessionsPerdues(ecouteur: Ecouteur): () => void {
  ecouteurs.add(ecouteur);
  return () => {
    ecouteurs.delete(ecouteur);
  };
}

/**
 * Émis UNE SEULE FOIS par mort de session, là où les jetons sont jetés.
 * L'erreur d'un écouteur n'empêche pas les autres d'être prévenus : une
 * notification qui s'interrompt à mi-chemin laisse l'app dans deux états.
 */
export function laSessionEstPerdue(): void {
  for (const ecouteur of [...ecouteurs]) {
    try {
      ecouteur();
    } catch {
      // Un écouteur qui jette est son problème, pas celui des suivants.
    }
  }
}
