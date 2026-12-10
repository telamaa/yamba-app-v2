/**
 * parcours-de-la-remise.ts — **l'état d'avancement, en lecture seule (D258)**
 * ===========================================================================
 * **CE QUE L'UTILISATEUR A DEMANDÉ, mot pour mot** (10/12/2026) : *« je pense
 * qu'il y avait l'état d'avancement mais il n'apparaît peut-être plus car déjà
 * renseigné. Il doit toujours apparaître mais en lecture seule dans ce cas. »*
 *
 * ── CE QUI AVAIT ÉTÉ RETIRÉ, ET POURQUOI ON LE REMET AUTREMENT ──────────────
 * D219 avait déplacé les trois crans sur la page du deal : ils se posent
 * PENDANT le vol, la remise se fait à l'arrivée, et les réunir obligeait cet
 * écran à proposer trois gestes déjà passés au moment d'agir. D242 a ensuite
 * retiré jusqu'au RÉSUMÉ — 72 pt pour une ligne non actionnable, sur un écran
 * qui débordait.
 *
 * Les deux raisons étaient justes, et aucune ne dit qu'il faut **cacher** le
 * parcours : elles disent qu'il ne faut pas l'**actionner** ici, et qu'il ne
 * doit pas coûter cher. D'où ce module :
 *
 *   · **on MONTRE** les trois crans, toujours, même tous faits, même aucun ;
 *   · **on n'AGIT pas** — le geste reste sur la page du deal (D219) ;
 *   · **ça tient en une rangée**, pas en trois lignes de texte.
 *
 * > *Montrer n'est pas offrir : un écran qui agit à deux endroits sur la même
 * > donnée finit par en avoir deux vérités.*
 *
 * ── ET LES CRANS RESTENT FACULTATIFS ────────────────────────────────────────
 * Ne rien cocher n'empêche pas de remettre le colis (`jalons.ts`). Le parcours
 * ne doit donc **jamais** se présenter comme une condition : aucun de ses états
 * ne bloque quoi que ce soit, et c'est pourquoi un parcours vide reste affiché
 * plutôt que remplacé par un avertissement.
 *
 * Module **pur, zéro import** : il décide de ce qui s'affiche, il ne rend rien.
 */

/** Les trois crans, dans l'ordre du serveur — recopiés de `jalons.ts`. */
export const CRANS = ['AT_AIRPORT', 'FLIGHT_DEPARTED', 'FLIGHT_ARRIVED'] as const;
export type Cran = (typeof CRANS)[number];

/** L'état d'un cran, vu de cet écran — trois valeurs, pas deux. */
export const ETATS_DE_CRAN = ['fait', 'courant', 'a-venir'] as const;
export type EtatDeCran = (typeof ETATS_DE_CRAN)[number];

export type CranAffiche = {
  readonly cran: Cran;
  readonly etat: EtatDeCran;
  /** La clé i18n du libellé — jamais le libellé lui-même (aucun texte ici). */
  readonly cleDeLibelle: string;
};

/**
 * Ce que la rangée affiche, d'après les crans confirmés par le serveur.
 *
 * **« Courant » est le PREMIER cran non fait**, et il n'y en a qu'un : c'est
 * celui que le Voyageur pourrait poser depuis la page du deal. Quand les trois
 * sont faits, **aucun n'est courant** — le parcours est terminé, et rien ne
 * clignote pour dire le contraire.
 *
 * L'ordre du serveur est strict (`TRACKING_STEP_NOT_ALLOWED`) : un cran fait
 * alors que le précédent ne l'est pas ne doit **pas** décaler l'affichage. On
 * lit donc la séquence depuis le début et on s'arrête au premier trou — *un
 * affichage qui réordonne ce que le serveur refuse de réordonner ment sur ce
 * qui est possible.*
 */
export function parcoursAffiche(cransConfirmes: readonly string[]): CranAffiche[] {
  const confirmes = new Set(cransConfirmes);
  let courantPose = false;
  return CRANS.map((cran) => {
    const fait = confirmes.has(cran) && !courantPose;
    if (!fait && !courantPose) {
      courantPose = true;
      return { cran, etat: 'courant' as const, cleDeLibelle: `parcours.steps.${cran}` };
    }
    return {
      cran,
      etat: (fait ? 'fait' : 'a-venir') as EtatDeCran,
      cleDeLibelle: `parcours.steps.${cran}`,
    };
  });
}

/** Les trois crans sont-ils posés ? */
export function parcoursTermine(cransConfirmes: readonly string[]): boolean {
  return parcoursAffiche(cransConfirmes).every((c) => c.etat === 'fait');
}

/**
 * ── IL N'Y A PAS DE LIEN « METTRE À JOUR LE SUIVI », ET C'EST DÉLIBÉRÉ ──────
 *
 * Le premier jet de ce module en portait un, offert tant qu'un cran restait à
 * poser. **D242 avait déjà examiné et REFUSÉ cette idée**, et sa raison n'a
 * pas bougé : *« ce serait ajouter une sortie au milieu d'une tâche
 * irréversible — on ne met pas une porte dans un couloir qu'on demande de
 * terminer. »*
 *
 * Et le mot de la demande est **« en lecture seule »**. Un lien n'est pas une
 * lecture.
 *
 * > *Une décision antérieure qu'on recroise se relit avant de se refaire :
 * > celle-ci portait sa raison, et sa raison tient encore.*
 *
 * La fonction a donc été retirée plutôt que laissée sans appelant — *une
 * fonctionnalité qui survit à sa raison est une dette qui a l'air d'un
 * acquis* (D223).
 */

/**
 * Le nombre de crans posés, pour le résumé court de la rangée (« 2 sur 3 »).
 * Compté sur l'AFFICHAGE et non sur l'entrée : un cran hors séquence ne compte
 * pas, exactement comme il ne s'affiche pas « fait ».
 */
export function cransPoses(cransConfirmes: readonly string[]): number {
  return parcoursAffiche(cransConfirmes).filter((c) => c.etat === 'fait').length;
}
