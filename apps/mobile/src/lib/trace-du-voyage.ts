/**
 * trace-du-voyage.ts — LE RAIL DES TROIS CRANS, ET SON MOMENT FORT (D220)
 * =========================================================================
 * **Zéro import** : frontière A223. Ni durée, ni fraction, ni « faut-il
 * jouer ? » ne vivent dans l'écran — c'est la forme que D162 a donnée à la
 * volée de pastilles, et on la reprend plutôt que de l'inventer.
 *
 * ── CE QUE LE RAIL MONTRE ───────────────────────────────────────────────────
 * Les trois crans étaient trois rangées sans lien. Un parcours se LIT comme un
 * trajet : une ligne les relie, remplie jusqu'au dernier cran posé. Le vide
 * qui reste n'est pas un échec — les jalons sont facultatifs (`lib/jalons.ts`).
 *
 * ── LE MOMENT FORT, ET CE QU'IL N'EST PAS ───────────────────────────────────
 * Un point lumineux remonte le rail jusqu'au cran courant, puis s'y fond.
 * C'est l'idée du Snake demandée en recette, **sans son défaut** : la phrase
 * de valeur ne BOUGE pas. *On ne lit pas un texte en mouvement*, et VoiceOver
 * ne le suit pas ; elle apparaît une fois le point posé.
 *
 * ── ET L'ENTRÉE EST MUETTE ──────────────────────────────────────────────────
 * Le point traverse des crans **déjà posés**. Y accrocher une vibration ferait
 * vibrer l'application à chaque ouverture de la page, sans qu'on ait rien
 * fait. *Une vibration qui ne répond à aucun geste est du bruit*, et un signal
 * toujours présent n'est pas un signal (D100). L'haptique part au moment où un
 * cran est **réellement** posé — c'est l'écran qui le déclenche, pas ce module.
 */

/**
 * 1 200 ms. La demande disait « 2 à 3 secondes maximum » : on reste nettement
 * en dessous, parce que l'animation précède une LECTURE et qu'un membre qui
 * attend la fin d'un effet pour lire a déjà perdu.
 */
export const DUREE_DU_TRACE_MS = 1200;

/**
 * La hauteur d'un cran, **fixe**, et c'est ce qui rend le rail calculable sans
 * aucune mesure d'écran : le rail va du centre du premier au centre du
 * dernier, soit `(n - 1) × HAUTEUR_DE_CRAN`.
 *
 * 44 pt est la cible minimale d'Apple, et laisse deux lignes de libellé à 13 pt
 * — « Je suis à l'aéroport avec le colis » tient sur un écran étroit. *Une
 * géométrie fixe se calcule ; une géométrie mesurée se débogue.*
 */
export const HAUTEUR_DE_CRAN = 44;

/** La longueur du rail, du centre du premier cran au centre du dernier. */
export function longueurDuRail(total: number): number {
  return Math.max(0, total - 1) * HAUTEUR_DE_CRAN;
}

/** Le temps que le point met à se fondre dans la pastille, une fois arrivé. */
export const DUREE_DE_LA_FONTE_MS = 240;

/**
 * La part du rail qui est REMPLIE, entre 0 et 1.
 *
 * Avec trois crans, le rail va du premier au troisième : il compte donc
 * `total - 1` intervalles, et non `total`. Compter des crans là où il faut
 * compter des intervalles remplit le rail d'un tiers de trop — l'erreur se
 * voit à l'œil et se corrige ici, une fois.
 */
export function fractionRemplie(poses: number, total: number): number {
  if (total <= 1) return poses > 0 ? 1 : 0;
  const bornes = Math.max(0, Math.min(poses, total));
  return Math.max(0, bornes - 1) / (total - 1);
}

/**
 * Joue-t-on le point lumineux ?
 *
 * Trois conditions, et chacune vient de la demande :
 *   · **une seule fois par affichage** (`dejaJoue`) ;
 *   · jamais quand « Réduire les animations » est actif — l'état final est
 *     alors posé d'emblée, *le réglage demande de ne rien faire bouger, pas de
 *     retirer ce qui informe* (D152) ;
 *   · et rien à tracer quand aucun cran n'est posé : un point qui ne parcourt
 *     aucune distance est du mouvement pur.
 *
 * `animationsReduites === null` signifie « le réglage n'a pas encore répondu »,
 * et on ne joue pas : une animation lancée puis contredite est pire que son
 * absence (D162 0B, lu dans l'autre sens).
 */
export function devraitTracer({
  poses,
  animationsReduites,
  dejaJoue,
}: {
  poses: number;
  animationsReduites: boolean | null;
  dejaJoue: boolean;
}): boolean {
  if (dejaJoue) return false;
  if (animationsReduites !== false) return false;
  return poses > 0;
}

/**
 * La phrase de valeur s'affiche-t-elle déjà ? Elle attend que le point soit
 * posé — sinon elle se lirait pendant que quelque chose bouge à côté d'elle.
 *
 * Quand on ne trace pas (mouvement réduit, aucun cran, second affichage), elle
 * est là **tout de suite** : *le réglage retire le mouvement, pas le sens.*
 */
export function phraseVisible({
  trace,
  traceFinie,
}: {
  trace: boolean;
  traceFinie: boolean;
}): boolean {
  return !trace || traceFinie;
}
