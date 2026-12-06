/**
 * sections-de-trajets.ts — OÙ RANGER UN TRAJET, ET DANS QUEL ORDRE (D238).
 * ===========================================================================
 * **Fichier DUPLIQUÉ À L'OCTET entre les deux fronts**, comme `pricing-example`,
 * `search-facets`, `parcel-weight`, `price-gauge`, `bag-products`,
 * `exchange-radius` et `exchange-places` avant lui : une fiche compare les deux
 * copies, et aucune ne peut dériver d'un caractère. Zéro import, pour que le
 * harnais `node` des deux côtés puisse l'éprouver (frontières A223 / A224).
 *
 * ── CE QUI A ÉTÉ LU, ET QUI MOTIVE CE MODULE ────────────────────────────────
 * Les deux fronts rangeaient les mêmes trajets dans des sections DIFFÉRENTES,
 * et le téléphone avait tort deux fois :
 *
 *   | statut                        | téléphone      | site           |
 *   |-------------------------------|----------------|----------------|
 *   | PUBLISHED, départ À VENIR     | « En ligne »   | « À venir »    |
 *   | PUBLISHED, départ PASSÉ       | **« En ligne »** | « Historique » |
 *   | PAUSED                        | **« En ligne »** | « À finaliser »|
 *
 * Les deux cases en gras sont des affirmations fausses, et la première est la
 * pire : la section « En ligne » du téléphone étant triée par date CROISSANTE,
 * **les trajets déjà partis étaient tout en haut de l'écran**. Le Voyageur
 * ouvrait sa liste sur ce qu'il ne peut plus vendre.
 *
 * *Un trajet parti n'est pas en ligne : la recherche l'exclut déjà
 * (`departureAt >= now`), donc l'écran du Voyageur affirmait une visibilité que
 * le serveur refusait.*
 *
 * **ET LA FENÊTRE N'EST PAS DE 24 HEURES.** On pourrait croire le défaut borné
 * par le cron de complétion (`complete-trips.cron.ts`, 03:15, 24 h après
 * l'arrivée) : il **saute tout trajet portant une réservation vivante**. Un
 * trajet parti avec un deal en cours reste donc `PUBLISHED` **sans limite de
 * temps** — et restait « En ligne », en tête, aussi longtemps.
 *
 * ── POURQUOI `PAUSED` REJOINT « À FINALISER » ───────────────────────────────
 * Un trajet en pause est **invisible des Expéditeurs** : le dire « en ligne »
 * est le même mensonge que pour le trajet parti. Et la question à laquelle la
 * première section répond est *« qu'est-ce qu'il me reste à faire pour que ce
 * trajet existe ? »* — un brouillon et une pause y répondent pareil : **un
 * geste**. C'est le classement du site, et il est juste.
 *
 * ── LE NOM DES SECTIONS : DIVERGENCE NOMMÉE, NON CORRIGÉE ICI ───────────────
 * Le téléphone dit « À finaliser / En ligne / Passés », le site « À finaliser /
 * À venir / Historique ». Les deux triplets sont défendables ; celui du
 * téléphone est plus cohérent (trois ÉTATS, là où le site mêle un état et un
 * temps), et c'est la recommandation. Mais renommer une section est un
 * changement VISIBLE, et *un effet d'interface ne se raisonne pas, il se
 * REGARDE* (D98) : il attend un écran, pas une PR de tri.
 */

/** Les trois sections, dans l'ordre d'affichage. */
export const SECTIONS_DE_TRAJETS = ['aFinaliser', 'enLigne', 'passes'] as const;
export type SectionDeTrajet = (typeof SECTIONS_DE_TRAJETS)[number];

/** Ce que le classement a besoin de savoir d'un trajet. Rien de plus. */
export type TrajetAClasser = {
  /** Le statut servi par l'API, lu tel quel — jamais déduit. */
  statut: string;
  /** `yyyy-mm-dd` dans le fuseau du DÉPART, ou `null` (un brouillon peut n'en avoir aucune). */
  dateDepart: string | null;
  /** `hh:mm`, ou vide. Elle ne décide PAS du passé (voir `departEstPasse`) mais départage. */
  heureDepart?: string | null;
};

/**
 * LE DÉPART EST-IL PASSÉ ?
 *
 * **On juge le JOUR, pas la minute**, et c'est délibéré : un trajet parti ce
 * matin doit rester « en ligne » jusqu'à la fin de sa journée. Basculer à
 * l'heure exacte le ferait disparaître pendant que le Voyageur est encore à
 * l'aéroport, au moment précis où il a besoin de la fiche.
 *
 * **Une date absente n'est PAS passée.** Un brouillon sans date n'a rien à
 * faire dans l'historique : il attend une saisie. *Dans le doute, l'option qui
 * reste juste si la réponse est l'inverse.*
 */
export function departEstPasse(dateDepart: string | null, maintenant: Date): boolean {
  if (!dateDepart) return false;
  const finDuJour = new Date(`${dateDepart}T23:59:59`);
  if (Number.isNaN(finDuJour.getTime())) return false; // date illisible : on ne décide pas
  return finDuJour.getTime() < maintenant.getTime();
}

/**
 * La section d'un trajet — statut ET date, jamais le statut seul.
 *
 * C'est tout le défaut de D238 : `PUBLISHED` ne dit pas « visible », il dit
 * « publié ». La visibilité, le serveur la calcule avec la date.
 */
export function sectionDuTrajet(trajet: TrajetAClasser, maintenant: Date): SectionDeTrajet {
  if (trajet.statut === 'DRAFT' || trajet.statut === 'PAUSED') return 'aFinaliser';
  if (trajet.statut === 'PUBLISHED' && !departEstPasse(trajet.dateDepart, maintenant)) {
    return 'enLigne';
  }
  return 'passes';
}

/**
 * La clé de tri d'un trajet : sa date ET son heure.
 *
 * **Le site comparait `departureDateLocal` au `localeCompare`, sans l'heure.**
 * Deux conséquences : deux trajets du même jour sortaient dans l'ordre du
 * serveur (c'est-à-dire par date de CRÉATION), et surtout une date absente —
 * la chaîne vide — remontait **PREMIÈRE** dans « À venir », donc un trajet sans
 * date s'affichait avant le prochain départ.
 *
 * *Une clé de tri qui vaut la chaîne vide ne trie pas : elle met en tête.*
 *
 * `null` est rendu ici pour que l'appelant décide où le placer, au lieu de le
 * laisser gagner par accident.
 */
export function cleDeTri(trajet: TrajetAClasser): string | null {
  if (!trajet.dateDepart) return null;
  const heure = (trajet.heureDepart ?? '').trim();
  // `hh:mm` complété à `00:00` : sans quoi « 2026-12-09 » se comparerait à
  // « 2026-12-09T08:00 » comme un préfixe, donc toujours avant.
  return `${trajet.dateDepart}T${/^\d{2}:\d{2}/.test(heure) ? heure.slice(0, 5) : '00:00'}`;
}

/**
 * Les trajets groupés, dans l'ordre des sections, les vides retirées.
 *
 * Tri INTERNE, et il diffère par section parce que la question diffère :
 *   · « en ligne »   → date CROISSANTE : le prochain départ d'abord, c'est lui
 *                      qui demande une décision ;
 *   · « passés »     → date DÉCROISSANTE : le plus récent d'abord, on relit ce
 *                      qu'on vient de faire ;
 *   · « à finaliser » → l'ordre du SERVEUR est conservé (le plus récemment créé
 *                      d'abord) : un brouillon n'a souvent pas de date, et la
 *                      trier par une valeur absente reviendrait à ne pas trier.
 *
 * **Une date absente passe TOUJOURS en dernier**, dans les deux sens. C'est le
 * défaut du site, pris par l'autre bout : en croissant, la chaîne vide gagnait.
 */
export function grouperLesTrajets<T extends TrajetAClasser>(
  trajets: readonly T[],
  maintenant: Date
): { section: SectionDeTrajet; trajets: T[] }[] {
  return SECTIONS_DE_TRAJETS.map((section) => {
    const dedans = trajets.filter((trajet) => sectionDuTrajet(trajet, maintenant) === section);
    if (section !== 'aFinaliser') {
      const sens = section === 'enLigne' ? 1 : -1;
      dedans.sort((a, b) => {
        const ka = cleDeTri(a);
        const kb = cleDeTri(b);
        // Sans date : en dernier, quel que soit le sens.
        if (ka === null) return kb === null ? 0 : 1;
        if (kb === null) return -1;
        return ka < kb ? -sens : ka > kb ? sens : 0;
      });
    }
    return { section, trajets: dedans };
  }).filter((groupe) => groupe.trajets.length > 0);
}

/**
 * Le compte affiché en tête d'écran : ce que le Voyageur a EN COURS.
 *
 * Un trajet parti n'en fait plus partie — c'était l'autre conséquence du
 * défaut : le compteur promettait des trajets en cours que la recherche
 * n'affichait plus à personne.
 */
export function compteEnCours(trajets: readonly TrajetAClasser[], maintenant: Date): number {
  return trajets.filter((trajet) => sectionDuTrajet(trajet, maintenant) !== 'passes').length;
}
