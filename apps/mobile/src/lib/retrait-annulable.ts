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
 * D148 1A avait pourtant une bonne raison, et elle est conservée : *le retrait
 * n'est qu'un ÉCART tant que la fenêtre est ouverte, et il doit pouvoir se
 * défaire.* Ce qui change est la FORME : la carte s'en va, et l'annulation
 * migre dans un bandeau éphémère.
 *
 * **CE QUE LA PREMIÈRE VERSION DE CE TEXTE AJOUTAIT, ET QUI ÉTAIT FAUX (D175).**
 * Elle disait « annuler ne coûte aucun aller-retour », et en faisait une
 * propriété du mécanisme. Ce n'en est pas une : c'est une conséquence du CHEMIN
 * du retrait.
 *
 * - **Souhaits et Voyageurs** : rien n'est détruit pendant la fenêtre, le
 *   serveur n'est appelé qu'à sa fermeture — l'annulation est alors gratuite,
 *   parce qu'il n'y a rien à défaire.
 * - **Trajets** : le cœur de la carte écrit AU GESTE (`removeTripFavorite`),
 *   depuis cinq écrans différents. L'annulation doit donc **rétablir** par le
 *   même chemin (`addTripFavorite`), et elle coûte une écriture. Elle le faisait
 *   déjà ainsi côté site ; le téléphone, lui, se contentait d'oublier son écart
 *   local — *la carte revenait à l'écran et le favori restait supprimé en base*.
 *
 * La règle est donc : **l'annulation rétablit l'état**, et son coût suit celui
 * du retrait. La gratuité n'était pas la règle ; la croire telle a produit une
 * annulation qui ne rétablissait rien.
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
 * **CE QUE LE LOT DES TRAJETS NE COUVRAIT PAS, ET CE QUI EN EST ADVENU (D175).**
 * Le texte qui vivait ici différait les Souhaits et les Voyageurs, avec deux
 * raisons. Elles sont relues, parce que *un commentaire qui promet une suite
 * doit être relu quand la suite arrive* (D174) :
 *
 * ① **Voyageurs** : l'action « ne plus suivre » n'existait pas. D174 l'a créée,
 *    et elle est née avec ce mécanisme. Promesse tenue.
 * ② **Souhaits** : la suppression d'une alerte est un `DELETE` serveur, et une
 *    annulation demandait « une suppression DOUCE ou une recréation ». **La
 *    raison était juste et la conclusion fausse** : D174 a inventé la troisième
 *    voie — *ne rien détruire pendant la fenêtre*. Il n'y a alors rien à
 *    compenser, et aucun champ à ajouter au schéma.
 *
 * Ce texte invoquait aussi un « lot Alertes trajets » qui reconstruirait la
 * page. **Mesuré le 04/12/2026 : cette chaîne n'existait nulle part ailleurs
 * dans le dépôt** — ni au registre, ni à la feuille de route, ni au suivi.
 * *Un lot invoqué pour différer un travail doit exister ailleurs que dans la
 * phrase qui le diffère*, sans quoi il diffère pour toujours.
 */

/**
 * Une attente : ce que le membre a retiré, et l'instant où il l'a fait.
 *
 * **POURQUOI UNE FILE, ET NON UN SEUL RETRAIT (D175).** Le premier mécanisme ne
 * gardait qu'une annonce et un minuteur dont la clé était cette annonce :
 * retirer un deuxième élément pendant la fenêtre du premier nettoyait le
 * minuteur du premier, **et son écriture ne partait jamais**. L'élément restait
 * masqué à l'écran et intact en base — le plus mauvais des deux mondes.
 *
 * *Deux gestes du même type ne partagent pas une échéance :* chacun porte la
 * sienne, d'où `posteA` ici plutôt qu'un `annonceA` unique dans l'écran.
 */
export type RetraitEnAttente = {
  readonly cle: string;
  readonly posteA: number;
};

/**
 * La clé du dernier retrait, celle dont parle le bandeau. `null` si la file est
 * vide — et c'est aussi ce qui referme le bandeau, sans qu'aucun code ne le lui
 * dise.
 */
export function cleDuDernier(attentes: readonly RetraitEnAttente[]): string | null {
  return attentes.length === 0 ? null : attentes[attentes.length - 1].cle;
}

/**
 * Les retraits dont la fenêtre est fermée : ceux qu'il faut confirmer au
 * serveur. Pure, donc éprouvable sans horloge ni minuteur.
 *
 * Réutilise `retraitDefinitif` au lieu de recomparer la durée : *une mesure
 * recopiée est une mesure qui divergera*.
 */
export function echus(
  attentes: readonly RetraitEnAttente[],
  maintenant: number
): readonly string[] {
  return attentes.filter((a) => retraitDefinitif(a.posteA, maintenant)).map((a) => a.cle);
}

/**
 * Combien de temps reste-t-il avant que ce retrait devienne définitif ?
 *
 * **Le résultat est borné à zéro, et c'est le cœur de la fonction** : une
 * attente déjà échue (téléphone réveillé après une mise en veille, horloge
 * ajustée, date de départ dans le futur) rendrait un nombre NÉGATIF, et
 * `setTimeout` d'un délai négatif se déclenche au tour suivant — ce qui est le
 * comportement voulu, mais par accident. On l'écrit plutôt qu'on l'hérite.
 */
export function delaiRestantMs(attente: RetraitEnAttente, maintenant: number): number {
  const reste = attente.posteA + FENETRE_DANNULATION_MS - maintenant;
  return reste > 0 ? Math.min(reste, FENETRE_DANNULATION_MS) : 0;
}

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
