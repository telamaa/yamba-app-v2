/**
 * calendrier-de-versement.ts — ce que l'ÉCRAN fait du segment du milieu (R41.14 ③ / D326)
 * ========================================================================================
 * Le serveur lit `settings.payouts.schedule` du compte connecté et rend quatre
 * rythmes (`statut-de-versement.rules.ts` a son jumeau,
 * `calendrier-de-versement.rules.ts`). Ce fichier-ci ne décide rien : il dit
 * **quelle phrase** l'écran prononce, et **si elle avertit**. *Le serveur décide,
 * le front reflète.*
 *
 * ── POURQUOI CE FICHIER EXISTE EN DEUX COPIES IDENTIQUES ────────────────────
 * Cinquième fichier pur dupliqué octet pour octet entre les deux fronts, après
 * `pricing-example.ts` (D99), `search-facets.ts` (D100), `parcel-weight.ts`
 * (D101) et `etat-de-versement.ts` (D168), et pour la même raison : un `import`
 * entre projets est une dépendance de **build** (D93), et les deux écrans
 * doivent dire la même chose. Une fiche compare les deux copies octet pour
 * octet ; une autre confronte les listes recopiées ci-dessous au contrat lu au
 * `readFileSync`.
 *
 * ── CE QUE CE MODULE REFUSE DE FAIRE ───────────────────────────────────────
 * Il ne rend **jamais** de date d'arrivée. Stripe dit quand un virement **part**,
 * jamais quand la banque **crédite** : *on n'additionne pas un délai connu et un
 * délai deviné pour annoncer une date* (D326 1E). Et un calendrier illisible rend
 * `null` — l'écran ne dit alors **rien**, plutôt que de supposer le rythme le
 * plus fréquent. *Dire moins, jamais faux.*
 */

/**
 * Les quatre rythmes, RECOPIÉS de
 * `packages/libs/api-contracts/src/auth/compte-de-paiement.ts`. Recopiés et non
 * importés : ce module doit rester **sans aucun import** pour que le harnais
 * `testEnvironment: node` du mobile le charge (A223) et pour que Metro ne tire
 * pas le contrat — donc zod — dans le bundle. Une fiche confronte cette liste au
 * contrat lu sur le disque.
 */
export const RYTHMES_DE_VERSEMENT = ['QUOTIDIEN', 'HEBDOMADAIRE', 'MENSUEL', 'MANUEL'] as const;
export type RythmeDeVersement = (typeof RYTHMES_DE_VERSEMENT)[number];

/** Les sept ancrages hebdomadaires, tels que le contrat les nomme. */
export const JOURS_DANCRAGE = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;
export type JourDAncrage = (typeof JOURS_DANCRAGE)[number];

/**
 * Ce que l'écran a besoin de savoir, et rien de plus.
 *
 * `cle` et `cleDuJour` sont des clés i18n **calculées** : invisibles à `tsc`
 * comme au contrôle i18n de la CI (qui compare FR et EN entre eux, jamais aux
 * usages). C'est l'angle mort que D83 a payé en faisant lire le CHEMIN d'une clé
 * à un Expéditeur — une fiche vérifie donc leur existence dans les **quatre**
 * dictionnaires.
 */
export type LectureDuCalendrier = {
  /** `calendrier.quotidien` | `.hebdomadaire` | `.mensuel` | `.manuel` */
  cle: string;
  /**
   * `HEBDOMADAIRE` seulement : la clé du nom du jour, à traduire **avant** d'être
   * injectée dans `cle`. Le module ne rend aucun mot : un nom de jour écrit ici
   * serait un dictionnaire de plus, en français seulement.
   */
  cleDuJour: string | null;
  /** `MENSUEL` seulement : le quantième, rendu par `selectordinal`. */
  quantieme: number | null;
  /**
   * Les jours de battement de Stripe, à afficher en seconde ligne. `null` quand
   * il n'y en a pas à dire — y compris **zéro**, qui ne retient rien et dont la
   * phrase (« avec 0 jour de battement ») inquiéterait pour rien.
   */
  battement: number | null;
  /**
   * `MANUEL` seulement. **Ce n'est pas un rythme, c'est un arrêt** : l'argent
   * reste sur le solde Stripe tant que le Voyageur ne déclenche pas un virement.
   * L'écran le peint comme un avertissement, pas comme une information — *un état
   * qui bloque de l'argent ne se range pas à côté de ceux qui le datent.*
   */
  avertissement: boolean;
};

const CLES: Record<RythmeDeVersement, string> = {
  QUOTIDIEN: 'calendrier.quotidien',
  HEBDOMADAIRE: 'calendrier.hebdomadaire',
  MENSUEL: 'calendrier.mensuel',
  MANUEL: 'calendrier.manuel',
};

export function estUnRythmeDeVersement(valeur: unknown): valeur is RythmeDeVersement {
  return typeof valeur === 'string' && (RYTHMES_DE_VERSEMENT as readonly string[]).includes(valeur);
}

export function estUnJourDAncrage(valeur: unknown): valeur is JourDAncrage {
  return typeof valeur === 'string' && (JOURS_DANCRAGE as readonly string[]).includes(valeur);
}

/**
 * **Le calendrier servi devient une phrase, ou rien.**
 *
 * Trois refus, et chacun vaut mieux qu'une approximation :
 *   · un rythme que ce front ne connaît pas → `null` (le serveur en ajoutera un
 *     jour, et les applications déjà installées ne le connaîtront pas — même
 *     prudence que l'état inconnu d'`etat-de-versement.ts`) ;
 *   · un `HEBDOMADAIRE` sans jour lisible → `null`, parce que **la phrase de ce
 *     rythme EST son jour** ;
 *   · un `MENSUEL` sans quantième → `null`, pour la même raison.
 */
export function lireLeCalendrier(servi: unknown): LectureDuCalendrier | null {
  if (servi === null || typeof servi !== 'object') return null;
  const brut = servi as Record<string, unknown>;

  if (!estUnRythmeDeVersement(brut.rythme)) return null;
  const rythme = brut.rythme;

  const battementBrut = brut.joursDeBattement;
  const battement =
    typeof battementBrut === 'number' && Number.isInteger(battementBrut) && battementBrut > 0
      ? battementBrut
      : null;

  if (rythme === 'MANUEL') {
    return { cle: CLES.MANUEL, cleDuJour: null, quantieme: null, battement: null, avertissement: true };
  }

  if (rythme === 'HEBDOMADAIRE') {
    if (!estUnJourDAncrage(brut.jourDAncrage)) return null;
    return {
      cle: CLES.HEBDOMADAIRE,
      cleDuJour: `calendrier.jours.${brut.jourDAncrage}`,
      quantieme: null,
      battement,
      avertissement: false,
    };
  }

  if (rythme === 'MENSUEL') {
    const q = brut.quantiemeDAncrage;
    if (typeof q !== 'number' || !Number.isInteger(q) || q < 1 || q > 31) return null;
    return { cle: CLES.MENSUEL, cleDuJour: null, quantieme: q, battement, avertissement: false };
  }

  return { cle: CLES.QUOTIDIEN, cleDuJour: null, quantieme: null, battement, avertissement: false };
}
