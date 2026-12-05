/**
 * parcours-de-remise.ts — L'ORDRE DE LA REMISE, ET IL EST PUR (D219)
 * ====================================================================
 * **Zéro import** : frontière A223, le harnais (`testEnvironment: node`) le
 * charge. C'est la quatrième fois que ce dépôt sort une règle d'un écran parce
 * que *l'écran décidait seul ce que le module pouvait dire* — il manquait une
 * icône à D205, un groupe à D210, une ancre à D211, et ici l'ORDRE.
 *
 * ── TROIS ÉTAPES, ET LA PREMIÈRE EST DÉJÀ FINIE ─────────────────────────────
 * Le suivi PRÉCÈDE la remise : les trois crans se posent pendant le vol
 * (`lib/jalons.ts`), la remise se fait à l'arrivée. Quand cet écran s'ouvre, le
 * voyage appartient au passé — il se **résume**, il ne se refait pas. Le geste
 * vit sur la page du deal, là où le Voyageur passe pendant son trajet.
 *
 * ── L'ORDRE : VOYAGE → PHOTO → CODE ─────────────────────────────────────────
 * **Le code vient en DERNIER parce qu'il est irréversible** : il confirme la
 * remise, arme la fenêtre de vérification de l'Expéditeur, puis la libération
 * des fonds. *Une photo prise après documente une remise déjà close.* Et sur le
 * terrain, le Voyageur est face au destinataire : il photographie, puis demande
 * le code. C'est aussi l'ordre du site (`DealDeliverMobile.tsx`), qui est la
 * référence fonctionnelle du dépôt.
 *
 * ── CE PARCOURS NE VERROUILLE RIEN, ET C'EST UNE DÉCISION ───────────────────
 * **La photo est FACULTATIVE** — `remise.ts` l'écrit : *« le code prouve la
 * remise, la photo prouve l'état »* (A76). Verrouiller le code derrière elle
 * changerait une règle métier. Et le dépôt refuse les boutons désactivés
 * (A209 : *« pas de bouton désactivé : il dit ce qui le retient »*).
 *
 * Une étape à venir est donc **REPLIÉE**, jamais interdite : son en-tête
 * l'ouvre. `etapeCourante` dit seulement où l'attention va **par défaut**.
 *
 * *Un parcours guidé propose un ordre, il n'invente pas une obligation.*
 */

/** Les trois étapes, DANS L'ORDRE où elles se vivent. */
export const ETAPES_DE_REMISE = ['voyage', 'photo', 'code'] as const;

export type EtapeDeRemise = (typeof ETAPES_DE_REMISE)[number];

/**
 * `faite` se replie sur une ligne de résumé, `courante` est ouverte, `aVenir`
 * est repliée et **ouvrable** — ce n'est pas un refus, c'est un pli.
 */
export type EtatDEtape = 'faite' | 'courante' | 'aVenir';

export type EtatDuParcours = {
  /** Les trois crans du voyage déjà confirmés. */
  jalonsFaits: number;
  /** Les crans que le voyage compte en tout. */
  jalonsEnTout: number;
  /** Au moins une photo est posée (en vol, en ligne ou en échec). */
  aUnePhoto: boolean;
  /** Le Voyageur a explicitement dit « continuer sans photo ». */
  photoPassee: boolean;
  /** Le nombre de chiffres saisis. */
  chiffresSaisis: number;
  /** La longueur attendue du code. */
  chiffresAttendus: number;
};

/**
 * L'étape **faite** : le voyage l'est toujours, puisqu'il appartient au passé
 * au moment où cet écran s'ouvre — même s'il n'a aucun cran posé, car les
 * jalons sont facultatifs et ne conditionnent rien (`lib/jalons.ts`).
 *
 * *Une étape facultative qu'on marque « non faite » devient une étape ratée.*
 */
export function etapeEstFaite(etape: EtapeDeRemise, etat: EtatDuParcours): boolean {
  if (etape === 'voyage') return true;
  if (etape === 'photo') return etat.aUnePhoto || etat.photoPassee;
  return etat.chiffresSaisis >= etat.chiffresAttendus;
}

/**
 * Où l'attention va par défaut : la **première** étape qui n'est pas faite, et
 * le code quand tout l'est — c'est lui qui porte le geste final, et il reste
 * ouvert tant que la remise n'est pas envoyée.
 */
export function etapeCourante(etat: EtatDuParcours): EtapeDeRemise {
  return ETAPES_DE_REMISE.find((etape) => !etapeEstFaite(etape, etat)) ?? 'code';
}

/**
 * L'état de chaque étape, dans l'ordre. Une seule est `courante` — c'est ce qui
 * fait tenir l'écran sans défiler : *une seule action principale à la fois.*
 */
export function etatDesEtapes(etat: EtatDuParcours): Record<EtapeDeRemise, EtatDEtape> {
  const courante = etapeCourante(etat);
  const rangCourante = ETAPES_DE_REMISE.indexOf(courante);
  const sortie = {} as Record<EtapeDeRemise, EtatDEtape>;
  for (const [rang, etape] of ETAPES_DE_REMISE.entries()) {
    sortie[etape] = etape === courante ? 'courante' : rang < rangCourante ? 'faite' : 'aVenir';
  }
  return sortie;
}

/**
 * De quoi nommer le résumé du voyage, sans choisir les mots : l'écran a son
 * dictionnaire, ce module a les nombres.
 *
 * `tousPoses` plutôt que de laisser l'écran comparer deux entiers : la question
 * « le voyage est-il entièrement raconté ? » se pose une fois, ici.
 */
export function resumeDuVoyage(etat: EtatDuParcours): {
  faits: number;
  enTout: number;
  tousPoses: boolean;
  aucunPose: boolean;
} {
  const faits = Math.max(0, Math.min(etat.jalonsFaits, etat.jalonsEnTout));
  return {
    faits,
    enTout: etat.jalonsEnTout,
    tousPoses: etat.jalonsEnTout > 0 && faits >= etat.jalonsEnTout,
    aucunPose: faits === 0,
  };
}
