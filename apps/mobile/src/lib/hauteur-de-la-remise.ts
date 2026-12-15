/**
 * hauteur-de-la-remise.ts — « ÇA TIENT SANS DÉFILER » DEVIENT UN NOMBRE (D242).
 * ================================================================================
 * **L'exigence est ancienne, la mesure est neuve.** Depuis D219, l'écran de
 * remise doit tenir sans défiler ; D223 a retiré l'accordéon qui prétendait
 * l'obtenir, et a eu raison. Mais personne n'avait jamais **calculé** si le
 * résultat tenait. Ce module le calcule.
 *
 *   | état de l'écran, tel que D223 l'a laissé | hauteur | plafond 627 |
 *   |------------------------------------------|---------|-------------|
 *   | libre                                    | **642** | déborde de 15 |
 *   | verrouillé par le serveur (A38)          | **684** | déborde de 57 |
 *
 * Et l'exigence n'était donc **pas tenue** — ce qui est exactement la plainte :
 * *« la page ne me convient pas, même après la dernière refonte »*.
 *
 * ── ⚠️ CE MODULE NE RÉINTRODUIT AUCUN ACCORDÉON, ET VOICI POURQUOI ──────────
 * La tentation, devant ces nombres, est de replier. **C'est ce que D219 a fait
 * et ce que D223 a retiré le lendemain**, sur objection de recette :
 *
 *   « le collapse laisse le bouton orphelin en bas, et valider une action à
 *     l'extérieur d'un collapse n'est pas pratique »
 *
 * Trois raisons, et la première suffit :
 *   · **un acte irréversible ne valide pas ce qu'on ne voit pas** — « Valider
 *     la remise » arme la fenêtre de vérification puis la libération des fonds ;
 *   · le jumeau (`pickup.tsx`) n'a **jamais** eu d'accordéon : replier ici
 *     serait une divergence d'avec le jumeau (D105) ;
 *   · *la divulgation progressive sert ce qu'on explore, jamais ce qu'on doit
 *     terminer.*
 *
 * **Donc on ne CACHE pas de la hauteur : on en RETIRE.** Et le calcul dit
 * lequel, sans hésitation possible.
 *
 * ── CE QUI PART, ET CE N'EST PAS QU'UNE QUESTION DE PLACE ───────────────────
 * Le **résumé du voyage** (« Le voyage — 2 crans sur 3 »), 72 pt, la seule
 * section **non actionnable** de l'écran. Les trois crans se posent pendant le
 * trajet, sur la page de la réservation (D219 1B) : cette ligne signale donc un
 * manque **qu'on ne peut pas réparer ici**.
 *
 * *Une ligne qui rapporte un problème qu'on ne peut pas corriger sur cet écran
 * est pire qu'une ligne absente* — c'est le cul-de-sac poli d'A209, en version
 * informative.
 *
 * **Alternative examinée et refusée** : la rendre actionnable (un lien vers la
 * page de la réservation). Ce serait ajouter une sortie au milieu d'une tâche
 * irréversible — *on ne met pas une porte dans un couloir qu'on demande de
 * terminer.*
 *
 * ── CE QUE CE BUDGET EST, ET CE QU'IL N'EST PAS ─────────────────────────────
 * Il additionne les blocs NOMMÉS de la charte. Il **ignore** les écarts du
 * conteneur, les retours à la ligne d'un texte long et le clavier. C'est une
 * **borne INFÉRIEURE**, et les deux conclusions n'ont pas la même force :
 *
 *   · « ça déborde » est **sûr** — la vraie hauteur est supérieure ;
 *   · « ça tient » est **probable**, et la marge mesure la confiance.
 *
 * *Un modèle qui sous-estime se lit dans un seul sens, et il faut dire lequel.*
 *
 * Zéro import : une hauteur s'additionne sans rien rendre (frontière A223).
 */

/**
 * LES NOMBRES DE LA CHARTE, recopiés **avec leur source**.
 *
 * Ils vivent dans `constants/theme.ts`, `shipment-kit.tsx`, `code-input.tsx` et
 * `photo-shelf.tsx`, qu'un module pur ne peut pas importer (ils tirent
 * `react-native`). Une fiche confronte **chaque nombre à son fichier** : *une
 * constante recopiée sans garde est une constante qui va dériver.*
 */
export const HAUTEURS = {
  /** `shipment-kit` : `paddingVertical: Spacing.three`, donc deux fois 16. */
  rembourrageDeSection: 32,
  /** `shipment-kit` : `sectionTitle` a `lineHeight: 22`. */
  titreDeSection: 22,
  /** `shipment-kit` : `gap: Spacing.two` entre les enfants d'une section. */
  ecartInterne: 8,
  /** Une ligne de `type="small"` : interligne 18. */
  ligneDeTexte: 18,
  /** `code-input.tsx` : `height: 60`. */
  casesDuCode: 60,
  /** `photo-shelf.tsx` : une vignette de 84. */
  etagereDePhotos: 84,
  /** Une `Action` : la cible de 44 pt et son rembourrage. */
  action: 48,
  /** L'en-tête de l'écran poussé : retour et titre. */
  entete: 56,
  /** La barre d'envoi, en bas. */
  barre: 72,
  /**
   * **D258 — la rangée du parcours**, en lecture seule : trois crans et leur
   * libellé court, sur une seule ligne. Elle n'a pas de titre de section : un
   * titre coûterait 54 pt (titre + rembourrage) pour annoncer ce que la rangée
   * montre déjà.
   */
  rangeeDuParcours: 44,
  /**
   * **D258 — un RECOURS, pas une action.** « Appeler le destinataire » passe
   * d'un bouton plein (48) à un lien de texte : il n'est pas le chemin, il est
   * la sortie quand le chemin se bloque.
   */
  lien: 24,
} as const;

/**
 * LA HAUTEUR UTILE DU PLUS PETIT ÉCRAN QUE L'APP DOIT TENIR.
 *
 * iPhone SE (3ᵉ génération) : **667 pt**, moins la barre d'état (**20**) et la
 * marge basse du système (**20**).
 *
 * **On ne budgète PAS sur l'appareil du cadrage** (un iPhone 17 Pro) : *un
 * budget calé sur le plus grand écran ne dit rien du plus petit* — leçon de
 * D107, où un plancher fixe était faux sur la moitié de la flotte. Tenir ici,
 * c'est tenir partout.
 */
export const HAUTEUR_UTILE_DU_PLUS_PETIT_ECRAN = 667 - 20 - 20;

/** Une section : son titre, son rembourrage, et ce qu'elle contient. */
function section(corps: number): number {
  return HAUTEURS.titreDeSection + HAUTEURS.rembourrageDeSection + corps;
}

/** Ce que l'écran affiche, selon l'état servi par le serveur. */
export type FormeDeLaRemise = {
  /** D242 — le résumé du voyage est-il encore là ? `false` depuis ce lot. */
  resumeDuVoyage: boolean;
  /**
   * **D258 — une photo est-elle déjà posée ?** L'étagère ne se rend QUE s'il y
   * en a une (`photos.length > 0`, vérifié dans `photo-shelf.tsx`) — et le
   * modèle comptait ses 84 pt **toujours**. Avec la sous-estimation des boutons
   * qui passent à la ligne, cela faisait **deux erreurs de sens opposé**.
   *
   * > **Deux erreurs qui se compensent sont pires qu'une seule : le total
   * > paraît plausible, donc personne ne le vérifie.**
   *
   * Depuis D258, l'explication et l'étagère sont **mutuellement exclusives** —
   * un indice disparaît une fois qu'on a agi.
   */
  photoPosee: boolean;
  /** Le compte à rebours et son explication, quand le serveur verrouille (A38). */
  verrouille: boolean;
  /** L'issue « appeler le destinataire », quand le serveur a servi un numéro. */
  appelPossible: boolean;
  /** Le compteur d'essais, qui ne parle que s'il a baissé (D211). */
  essaisMontres: boolean;
};

/** La hauteur du contenu défilant, en points. */
export function hauteurDuContenu(forme: FormeDeLaRemise): number {
  let total = 0;
  if (forme.resumeDuVoyage) total += section(HAUTEURS.ligneDeTexte);

  /**
   * **D258 — le parcours, toujours affiché, sans titre de section.** Demandé
   * par l'utilisateur : *« il doit toujours apparaître mais en lecture seule »*.
   *
   * **Il ne coûte PAS de lien**, et c'est une décision relue plutôt que refaite :
   * D242 avait déjà refusé de rendre cette ligne actionnable (*« on ne met pas
   * une porte dans un couloir qu'on demande de terminer »*), et « en lecture
   * seule » est le mot de la demande. Une contre-fiche le tient
   * (`parcours-de-la-remise.spec.ts` ③).
   */
  /**
   * **R47.1 — LE RUBAN EST PARTI, ET AVEC LUI 52 pt.** D258 l'avait posé à la
   * demande de l'utilisateur ; le 15/12 il a demandé l'inverse, *« on a validé de
   * sortir le suivi de cette page »*. Le budget cesse donc de le compter — et
   * c'est la seule façon de garder un budget VRAI : *un modèle qui compte un bloc
   * absent surestime, donc il ment dans le sens rassurant.*
   */

  /**
   * **R48.1 / D337 — LA PHOTO : UNE RANGÉE, TOUJOURS, ET PLUS DE BOUTON SOUS ELLE.**
   *
   * L'invite était un bouton pleine largeur (48 pt) posé SOUS la grille ; c'est
   * désormais la **tuile pointillée**, qui vit **DANS** la grille — la forme que
   * l'utilisateur a désignée, et la même sur les cinq écrans qui ajoutent une
   * photo.
   *
   * Le budget s'en trouve **plus simple ET plus vrai** : la rangée existe dans
   * les deux cas (des vignettes, ou la seule tuile), et elle mesure 84 dans les
   * deux. Le modèle cesse donc de brancher sur `photoPosee` pour ce bloc.
   *
   * ⚠️ **Et il cesse aussi de prétendre que l'explication disparaît** : le
   * commentaire d'hier disait l'explication et l'étagère « mutuellement
   * exclusives », mais `deliver.tsx` rend la phrase **sans condition**. *Un
   * modèle qui décrit une exclusion que le code n'applique pas sous-estime.*
   */
  total += section(HAUTEURS.ligneDeTexte + HAUTEURS.ecartInterne + HAUTEURS.etagereDePhotos);

  // Le code : son explication, les six cases, puis ce qui dépend de l'état.
  let code = HAUTEURS.ligneDeTexte + HAUTEURS.ecartInterne + HAUTEURS.casesDuCode;
  if (forme.essaisMontres) code += HAUTEURS.ligneDeTexte + HAUTEURS.ecartInterne;
  /**
   * **D258 — l'encart de verrouillage tient en UNE ligne.** Il en portait deux,
   * et c'est l'état qui débordait : mesuré à **668 pt** contre un plafond de
   * 627, alors que le modèle de D242 annonçait 612. *Le pire état d'un écran
   * est celui qu'on voit le moins — ici après trois codes refusés, c'est-à-dire
   * au moment où la personne est déjà en difficulté.*
   *
   * Une ligne suffit : « Trop d'essais. Réessaie dans 14:32. » Expliquer plus
   * long au pire moment n'aide personne.
   */
  if (forme.verrouille) code += HAUTEURS.ligneDeTexte + HAUTEURS.rembourrageDeSection;
  // D258 — « Appeler » est un recours : un lien, pas un bouton plein.
  if (forme.appelPossible) code += HAUTEURS.lien + HAUTEURS.ecartInterne;
  total += section(code);

  return total;
}

/** La hauteur TOTALE : l'en-tête, le contenu, la barre d'envoi. */
export function hauteurDeLEcran(forme: FormeDeLaRemise): number {
  return HAUTEURS.entete + hauteurDuContenu(forme) + HAUTEURS.barre;
}

/**
 * **R43.4 ③ / D334 — LA HAUTEUR DE L'ÉTAT COURANT, SANS LE CHAMP D'HIER.**
 *
 * `resumeDuVoyage` est un champ **historique** : D242 l'a retiré de l'écran, et
 * trois fiches interdisent désormais le mot dans `deliver.tsx`. Un écran qui
 * voudrait connaître sa propre hauteur n'a donc pas à le nommer — il passe l'état
 * tel que le produit l'a, et c'est exactement le type que `ETATS_A_TENIR` emploie.
 *
 * *Un champ qu'on garde pour mesurer l'avant ne doit pas obliger l'après à le
 * citer.*
 */
export function hauteurDeLEtatCourant(etat: Omit<FormeDeLaRemise, 'resumeDuVoyage'>): number {
  return hauteurDeLEcran({ ...etat, resumeDuVoyage: false });
}

/** Tient-il sans défiler sur le plus petit écran supporté ? */
export function tientSansDefiler(forme: FormeDeLaRemise): boolean {
  return hauteurDeLEcran(forme) <= HAUTEUR_UTILE_DU_PLUS_PETIT_ECRAN;
}

/**
 * LES ÉTATS QUI DOIVENT TENIR, et c'est la liste qui compte.
 *
 * Un écran ne tient pas « en général » : il tient dans **chacun** de ses états.
 * Celui qui déborde est presque toujours le plus rare — ici l'écran verrouillé,
 * qui porte un encart de deux lignes **en plus** du reste, et qu'on ne voit
 * qu'après trois codes refusés.
 *
 * *Un état rare qui déborde se découvre au pire moment : celui où l'utilisateur
 * est déjà en difficulté.*
 */
export const ETATS_A_TENIR: readonly Omit<FormeDeLaRemise, 'resumeDuVoyage'>[] = [
  { verrouille: false, appelPossible: false, essaisMontres: false, photoPosee: false },
  { verrouille: false, appelPossible: true, essaisMontres: false, photoPosee: true },
  { verrouille: false, appelPossible: true, essaisMontres: true, photoPosee: true },
  /**
   * **L'ÉTAT LE PLUS LOURD, et il DÉBORDAIT avant D258** : mesuré à 668 pt
   * contre un plafond de 627, pendant que le modèle annonçait 612.
   *
   * `essaisMontres: false` est volontaire : verrouillé, le compteur d'essais
   * laisse sa place à l'encart. *Un état impossible dans la liste des états à
   * tenir coûte des points qu'on retire à un état réel.*
   */
  { verrouille: true, appelPossible: true, essaisMontres: false, photoPosee: true },
];
