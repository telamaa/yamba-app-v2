/**
 * compte-a-rebours.ts — le temps qu'il reste au Voyageur pour répondre (R41.8).
 * =============================================================================
 * **Pur, zéro import.** Dupliqué à l'octet près entre le site et l'application
 * native — **huitième fichier du dépôt sous ce régime**.
 *
 * ── LA RÈGLE QUI TIENT TOUT LE LOT ─────────────────────────────────────────
 * **Le temps restant se calcule depuis `expiresAt`, SERVI par le serveur, et
 * depuis l'horloge au moment où on regarde. Jamais depuis un minuteur local.**
 *
 * Un minuteur qui décrémente une valeur initiale se trompe de toutes les façons
 * possibles : il dérive (un `setInterval` n'est pas une horloge), il **s'arrête
 * en arrière-plan** sur mobile, et il repart faux au réveil. *Un compte à
 * rebours qui a dormi ment avec aplomb* — il affiche « 3 h » quand il en reste
 * une, et personne ne le soupçonne.
 *
 * D'où la forme : une **fonction pure du couple (échéance, maintenant)**. Le
 * rendu peut la rappeler toutes les secondes, au retour d'arrière-plan, ou une
 * seule fois — elle rend toujours la vérité de l'instant où on l'appelle.
 *
 *
 * ── ⚠️ IL EXISTE UNE SECONDE RÈGLE DE DÉCOMPTE, ET C'EST VOULU ─────────────
 * `apps/mobile/src/lib/shipment-view.ts` porte `remainingUntil` /
 * `remainingLabel` (D112), utilisées par **trois écrans natifs**. Elles comptent
 * en **JOURS** (le versement est à J+4) et rendent `null` à l'échéance, ce qui
 * convient à une liste.
 *
 * Celle-ci sert **une fenêtre unique** : elle distingue « échu » de « inconnu »
 * — pour ne jamais afficher « expiré » sur une donnée manquante — et rend un
 * **avancement** pour une barre.
 *
 * **Les fusionner demanderait de réécrire trois écrans natifs sans rien changer
 * à l'affichage** : *une unification qui touche trois écrans pour un bénéfice
 * invisible est un risque sans contrepartie.* Dette **nommée, non payée**, et
 * gardée par `apps/mobile/src/lib/compte-a-rebours-recouvrement.spec.ts`, qui
 * vérifie notamment que **les deux arrondissent pareil**.
 * ── CE QUE CE MODULE NE DÉCIDE PAS ─────────────────────────────────────────
 * Il ne dit pas ce qui se passe à l'expiration : la demande expire **côté
 * serveur** (SYSTEM, machine à états), avec remboursement intégral et kilos
 * libérés. *Le front ne décide jamais d'une expiration ; il la montre venir.*
 */

/** Ce qu'il reste, décomposé pour l'affichage. */
export type TempsRestant = {
  /** `true` quand l'échéance est passée, ou qu'elle tombe à l'instant. */
  expire: boolean;
  /** Heures pleines restantes. Jamais négatif. */
  heures: number;
  /** Minutes restantes au-delà des heures pleines. Jamais négatif. */
  minutes: number;
  /** Secondes totales restantes — pour qui veut un autre découpage. */
  secondes: number;
  /**
   * Avancement de la fenêtre, de 0 (elle vient de s'ouvrir) à 1 (échue), pour
   * une barre de progression. `null` quand on ignore le DÉBUT : *une barre sans
   * origine est une barre qui invente son échelle.*
   */
  avancement: number | null;
};

/** Rien à afficher : ni compte à rebours, ni « expiré ». */
const INCONNU: TempsRestant = { expire: false, heures: 0, minutes: 0, secondes: 0, avancement: null };

const instant = (v: string | Date | null | undefined): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const d = v instanceof Date ? v : new Date(v);
  const t = d.getTime();
  return Number.isNaN(t) ? null : t;
};

/**
 * **LE TEMPS RESTANT, À L'INSTANT OÙ ON DEMANDE.**
 *
 * `debut` est facultatif : sans lui, on rend le temps restant sans
 * `avancement`. *Une donnée manquante ne doit pas faire disparaître celles qui
 * sont là* — un compte à rebours reste utile sans barre de progression.
 */
export function tempsRestant(
  echeance: string | Date | null | undefined,
  maintenant: Date = new Date(),
  debut?: string | Date | null
): TempsRestant {
  const fin = instant(echeance);
  const now = instant(maintenant);
  if (fin === null || now === null) return INCONNU;

  const restantMs = fin - now;
  if (restantMs <= 0) {
    // Échu : l'avancement vaut 1 dès lors qu'on connaît une fenêtre, sinon rien.
    const ouverture = instant(debut ?? null);
    return {
      expire: true,
      heures: 0,
      minutes: 0,
      secondes: 0,
      avancement: ouverture !== null && fin > ouverture ? 1 : null,
    };
  }

  /**
   * **On ARRONDIT VERS LE BAS, et c'est une décision.** À 23 h 59 min 40 s,
   * arrondir au supérieur afficherait « 24 h » — soit *plus* de temps qu'il
   * n'en reste, au moment précis où l'exactitude compte. *Un délai annoncé plus
   * long que le délai réel est une promesse non tenue.*
   */
  const secondes = Math.floor(restantMs / 1000);
  const heures = Math.floor(secondes / 3600);
  const minutes = Math.floor((secondes % 3600) / 60);

  const ouverture = instant(debut ?? null);
  let avancement: number | null = null;
  if (ouverture !== null && fin > ouverture) {
    const fenetre = fin - ouverture;
    const ecoule = now - ouverture;
    // Borné : une horloge en avance ou en retard ne doit pas rendre une barre
    // hors de son cadre.
    avancement = Math.min(1, Math.max(0, ecoule / fenetre));
  }

  return { expire: false, heures, minutes, secondes, avancement };
}

/**
 * **FAUT-IL ALERTER ?** Le dernier quart d'une fenêtre de réponse est le moment
 * où « il reste du temps » devient « il n'en reste plus beaucoup ».
 *
 * Le seuil est en HEURES et non en pourcentage : une fenêtre de 24 h et une de
 * 2 h n'appellent pas la même urgence, et un pourcentage les confondrait.
 */
export const HEURES_AVANT_ALERTE = 6;

export function presseDeRepondre(reste: TempsRestant): boolean {
  if (reste.expire) return false; // expiré n'est pas « pressé » : c'est fini.
  if (reste.secondes <= 0) return false;
  return reste.heures < HEURES_AVANT_ALERTE;
}
