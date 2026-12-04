/**
 * retrait-annulable.ts — retirer se voit, et s'annule (P1)
 * ========================================================
 * **CE QUE LE RETOUR DE RECETTE DIT, ET IL NE DÉCRIT PAS UNE PANNE.** *« Quand
 * je touche le cœur pour retirer un trajet des favoris, il ne disparaît pas
 * immédiatement. Je dois changer d'onglet puis revenir pour voir le
 * changement. »*
 *
 * L'application faisait exactement ce que **D148 1A** avait décidé : la carte
 * RESTE en place, atténuée, avec une barre « Retiré — Annuler » sous elle. Le
 * retour était donc instantané, et le membre ne l'a pas lu comme tel : *une
 * carte encore présente dit « rien ne s'est passé », quelle que soit son
 * opacité.* C'est un arbitrage d'interface rejeté dès qu'il a été vu — la
 * leçon de D98, mot pour mot : **un effet d'interface ne se raisonne pas, il
 * se REGARDE.**
 *
 * D148 1A avait pourtant une bonne raison, et elle est conservée : *l'annulation
 * doit être gratuite.* Le retrait n'est qu'un ÉCART local tant que la fenêtre
 * d'annulation est ouverte ; rien n'est rechargé, et annuler ne coûte aucun
 * aller-retour. Ce qui change est la FORME : la carte s'en va, et l'annulation
 * migre dans un bandeau éphémère.
 *
 * ── POURQUOI UNE DURÉE, ALORS QUE MATERIAL DIT DE NE PAS EN METTRE ─────────
 * **Vérifié dans la doc Material le 04/12/2026, et le résultat contredit
 * l'intuition.** Les guidelines distinguent deux cas : une Snackbar *sans*
 * action disparaît seule, « après un minimum de quatre secondes et un maximum
 * de dix », défaut à cinq ; une Snackbar **porteuse d'une action** *« doit
 * rester à l'écran jusqu'à ce que l'utilisateur agisse dessus ou la
 * congédie »*. Côté technique, `Snackbar` d'Android borne le délai à
 * 4 000–10 000 ms, ou `-1` pour le désactiver.
 *
 * Notre bandeau porte une action. **Material dirait donc de ne pas le faire
 * expirer**, et nous le faisons expirer quand même. La raison, et elle est
 * précise : *l'annulation n'est pas le seul chemin de retour.* Remettre un
 * trajet en favori se fait depuis le trajet lui-même, en un toucher — le
 * bandeau est un raccourci, pas la porte unique. La règle de Material protège
 * l'utilisateur qui RATERAIT son unique occasion d'agir ; ce risque n'existe
 * pas ici. En face, une fenêtre qui ne se ferme jamais laisse l'écart local
 * contredire le serveur indéfiniment, et le bandeau camper sur l'écran.
 *
 * On prend donc **8 secondes** : dans les bornes techniques de Material, au
 * HAUT de la fourchette plutôt qu'au bas, pour honorer l'esprit de la règle
 * qu'on ne suit pas à la lettre. Un premier jet disait 5 s « bas de la
 * fourchette » en citant Material de travers — *une guideline citée de mémoire
 * est une guideline inventée.*
 *
 * **iOS n'a aucun équivalent natif**, et c'est pourquoi ce bandeau est un
 * contrôle REDESSINÉ : D143 l'autorise à condition d'en porter la raison, la
 * voici. Le rendu, lui, reste propre à chaque plateforme.
 *
 * *La durée n'est pas un détail de confort* : c'est elle qui décide combien de
 * temps l'écart local peut contredire le serveur. Elle vit donc ici, avec une
 * fiche, et non comme un `setTimeout(…, 8000)` dans un composant.
 *
 * ── CE MODULE EST PUR ET SANS IMPORT ────────────────────────────────────────
 * A223 : le harnais `testEnvironment: node` doit pouvoir l'éprouver.
 */

/**
 * La fenêtre d'annulation, en millisecondes. Voir l'en-tête : Material borne
 * techniquement à 4 000–10 000 ms, et on se place au HAUT de la fourchette.
 */
export const FENETRE_DANNULATION_MS = 8_000;

/** Les bornes techniques de Material, pour que la fiche les tienne. */
export const BORNE_MATERIAL_MIN_MS = 4_000;
export const BORNE_MATERIAL_MAX_MS = 10_000;

/**
 * La durée de la disparition de la carte. **Volontairement courte** : une
 * sortie longue retient l'attention sur ce qui part, alors que le membre
 * regarde déjà ce qui reste. Même ordre de grandeur que
 * `DUREE_DE_LA_MARQUE_MS` (320 ms) — le produit n'a pas deux vitesses.
 */
export const DUREE_DE_SORTIE_MS = 220;

/**
 * **CE LOT NE COUVRE QUE LES TRAJETS, et ce n'est pas un rétrécissement en
 * silence.** Le retour de recette demandait d'appliquer la même correction aux
 * Souhaits et aux Voyageurs. Deux faits l'en empêchent aujourd'hui :
 *
 * ① **Souhaits** : la suppression d'une alerte est un `DELETE` serveur, précédé
 *    d'une confirmation native. Lui donner une annulation exige une suppression
 *    DOUCE côté serveur ou une recréation — et le lot « Alertes trajets »
 *    reconstruit cette page avec activation/désactivation, ce qui change la
 *    nature même du geste. Le faire ici, c'est le faire deux fois.
 * ② **Voyageurs** : l'action « ne plus suivre » **n'existe pas encore**. C'est
 *    le lot suivant qui la crée, et elle naîtra avec ce mécanisme.
 *
 * *Un mécanisme partagé posé une fois vaut mieux que trois applications d'un
 * mécanisme qui va changer.* Les deux lots suivants héritent de ce module sans
 * le modifier — et les libellés existent déjà (`trips.removed`, `trips.undo`),
 * donc aucune clé calculée n'est nécessaire.
 */

/**
 * Ce que l'écran doit faire d'un retrait, selon l'état du réglage
 * d'accessibilité. **Rendre une DÉCISION et non un booléen** : la question
 * « anime-t-on ? » et la question « vibre-t-on ? » ont la même source mais pas
 * la même réponse, et les mélanger dans un composant est ce que D152 a corrigé
 * une première fois.
 */
export type GesteDeRetrait = {
  /** La carte glisse-t-elle, ou disparaît-elle d'un coup ? */
  readonly anime: boolean;
  /** La durée effective de la sortie : zéro quand on n'anime pas. */
  readonly dureeMs: number;
};

/**
 * **`animationsReduites === null` (on ne sait pas encore) donne `anime: false`,
 * et c'est l'arbitrage de D152 repris tel quel** : la lecture du réglage est
 * asynchrone, et animer pendant une image un écran dont le membre a demandé le
 * calme est pire que de ne pas animer du tout. *Dans le doute, l'option qui
 * reste juste si la réponse est l'inverse.*
 *
 * **Mais la carte disparaît dans les DEUX cas.** « Réduire les animations » ne
 * veut pas dire « ne rien montrer » : le mouvement est retiré, jamais
 * l'information. Un membre qui a demandé le calme doit voir son favori partir
 * comme les autres — simplement sans glissement.
 */
export function gesteDeRetrait(animationsReduites: boolean | null): GesteDeRetrait {
  const anime = animationsReduites === false;
  return { anime, dureeMs: anime ? DUREE_DE_SORTIE_MS : 0 };
}

/**
 * Faut-il encore montrer le bandeau d'annulation ? Pure, pour que la fiche
 * éprouve les bornes sans horloge.
 *
 * **Les bornes sont INCLUSIVES à l'ouverture et EXCLUSIVES à la fermeture** :
 * à `depuis === FENETRE`, le bandeau est parti. Un `<=` ferait vivre la fenêtre
 * une milliseconde de plus que sa durée annoncée — sans conséquence visible, et
 * c'est précisément pour cela qu'on l'écrit une fois ici plutôt que de le
 * redécider à chaque appel.
 */
export function bandeauEncoreVisible(ouvertA: number, maintenant: number): boolean {
  const depuis = maintenant - ouvertA;
  return depuis >= 0 && depuis < FENETRE_DANNULATION_MS;
}

/**
 * Le retrait est-il DÉFINITIF ? C'est-à-dire : la fenêtre est-elle fermée, donc
 * l'écart local n'est-il plus annulable ?
 *
 * **Cette fonction existe pour que l'écran n'ait pas à inverser la précédente.**
 * Un `!bandeauEncoreVisible(...)` dirait vrai avant l'ouverture (`depuis < 0`),
 * ce qui est faux : un retrait dont l'horloge n'a pas commencé n'est pas
 * définitif. Deux questions voisines, deux réponses, et le piège est dans la
 * négation.
 */
export function retraitDefinitif(ouvertA: number, maintenant: number): boolean {
  return maintenant - ouvertA >= FENETRE_DANNULATION_MS;
}
