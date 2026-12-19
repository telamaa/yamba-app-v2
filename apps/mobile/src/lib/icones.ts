/**
 * icones.ts — un nom YAMBA, deux rendus natifs (D143 1B).
 * ========================================================
 * Le dépôt servait 44 noms d'Ionicons répartis dans 59 fichiers — c'est-à-dire le
 * vocabulaire d'une TROISIÈME bibliothèque, ni celle d'Apple ni celle de Google,
 * dessinée à la place des deux.
 *
 * LA RÈGLE : **un écran nomme ce qu'il veut DIRE, jamais le glyphe qu'il veut voir.**
 * `'retour'`, pas `chevron.left` (Apple) ni `arrow_back` (Google) ni `chevron-back`
 * (Ionicons). Le catalogue ci-dessous est le seul endroit du dépôt où les trois
 * vocabulaires se rencontrent, et une fiche prouve que la table est TOTALE : une
 * icône sans équivalent de l'autre côté est un DÉFAUT, pas un repli.
 *
 * POURQUOI CETTE INSISTANCE SUR LA TOTALITÉ. Le 09/11/2026, quatre écrans
 * d'authentification servaient des SF Symbols — module `['apple']` — avec un repli
 * textuel parfaitement typé. Android affichait donc le MOT « Afficher » à la place
 * de l'œil du mot de passe, et 🔑 devant « Continuer ». **Rien ne cassait : c'est
 * pire qu'une panne, parce que rien ne le signale.** Un repli silencieux est la
 * forme que prend une icône manquante quand personne ne compte.
 *
 * Ce fichier est PUR (zéro import) : le harnais d'A223 le charge, et c'est lui qui
 * compte à notre place.
 */

/** Ce qu'une icône VEUT DIRE, dans le vocabulaire de Yamba. */
export type NomDIcone =
  | 'ajouter'
  | 'aide'
  | 'alerte'
  | 'alerte-pleine'
  | 'apparence'
  | 'appareil-photo'
  | 'avion'
  | 'banque'
  | 'bloquer'
  | 'bouclier'
  | 'bouclier-plein'
  | 'cadenas'
  | 'cadenas-plein'
  | 'calendrier'
  | 'carte-bancaire'
  | 'chevron-arriere'
  | 'chevron-avant'
  | 'chevron-bas'
  | 'cle'
  | 'cloche'
  | 'cercle'
  | 'coche'
  | 'coche-cercle'
  | 'coche-cercle-contour'
  | 'coche-double'
  | 'document'
  | 'corbeille'
  | 'deux-coches'
  | 'arbitrage'
  | 'colis'
  | 'courriel'
  | 'crayon'
  | 'empreinte'
  | 'echanger'
  | 'eprouvette'
  | 'fermer'
  | 'feuille'
  | 'flamme'
  | 'fleche-avant'
  | 'horloge'
  | 'idee'
  | 'image'
  | 'info'
  | 'langue'
  | 'iris'
  | 'lieu'
  | 'message'
  | 'oeil'
  | 'etoile'
  | 'felicitations'
  | 'portefeuille'
  | 'personne'
  | 'rafraichir'
  | 'recherche'
  | 'reglages'
  | 'retirer'
  | 'signaler'
  | 'sortie'
  | 'telephone'
  | 'vibration'
  | 'visage';

/** Les trois vocabulaires, réunis ici et nulle part ailleurs. */
export type EntreeDIcone = {
  /** Le nom Apple (SF Symbols), servi par `expo-symbols` sur iOS. */
  readonly sf: string;
  /** Le nom Google (Material Symbols), servi par `@expo/vector-icons` sur Android. */
  readonly material: string;
  /** Le repli générique (web, outils) — jamais servi sur un téléphone. */
  readonly ionicon: string;
};

export const CATALOGUE_DICONES: Readonly<Record<NomDIcone, EntreeDIcone>> = {
  ajouter: { sf: 'plus', material: 'add', ionicon: 'add' },
  aide: { sf: 'questionmark.circle', material: 'help-outline', ionicon: 'help-circle-outline' },
  alerte: { sf: 'exclamationmark.circle', material: 'error-outline', ionicon: 'alert-circle-outline' },
  'alerte-pleine': { sf: 'exclamationmark.circle.fill', material: 'error', ionicon: 'alert-circle' },
  apparence: { sf: 'circle.lefthalf.filled', material: 'contrast', ionicon: 'contrast-outline' },
  /**
   * D258 — « photographier », distinct d'`image` (« une photo qui existe »).
   * Le bouton unique de l'étagère ouvre un CHOIX entre les deux : le nommer
   * `image` aurait désigné la moitié de ce qu'il propose.
   */
  'appareil-photo': { sf: 'camera', material: 'photo-camera', ionicon: 'camera-outline' },
  avion: { sf: 'airplane', material: 'flight', ionicon: 'airplane-outline' },
  banque: { sf: 'building.columns', material: 'account-balance', ionicon: 'business-outline' },
  bouclier: { sf: 'checkmark.shield', material: 'verified-user', ionicon: 'shield-checkmark-outline' },
  // D245 — « ne plus faire affaire » : un cercle barré, pas une croix (qui
  // ferme) ni un drapeau (qui signale). Les trois vocabulaires l'ont.
  bloquer: { sf: 'nosign', material: 'block', ionicon: 'ban-outline' },
  'bouclier-plein': { sf: 'checkmark.shield.fill', material: 'verified-user', ionicon: 'shield-checkmark' },
  cadenas: { sf: 'lock', material: 'lock-outline', ionicon: 'lock-closed-outline' },
  'cadenas-plein': { sf: 'lock.fill', material: 'lock', ionicon: 'lock-closed' },
  calendrier: { sf: 'calendar', material: 'calendar-today', ionicon: 'calendar-outline' },
  'carte-bancaire': { sf: 'creditcard', material: 'credit-card', ionicon: 'card-outline' },
  'chevron-arriere': { sf: 'chevron.left', material: 'chevron-left', ionicon: 'chevron-back' },
  'chevron-avant': { sf: 'chevron.right', material: 'chevron-right', ionicon: 'chevron-forward' },
  'chevron-bas': { sf: 'chevron.down', material: 'expand-more', ionicon: 'chevron-down' },
  cle: { sf: 'key.fill', material: 'vpn-key', ionicon: 'key' },
  cloche: { sf: 'bell', material: 'notifications-none', ionicon: 'notifications-outline' },
  /** Un cran du récit pas encore franchi — le pendant vide de `coche-cercle`. */
  cercle: { sf: 'circle', material: 'radio-button-unchecked', ionicon: 'ellipse-outline' },
  coche: { sf: 'checkmark', material: 'check', ionicon: 'checkmark' },
  'coche-cercle': { sf: 'checkmark.circle.fill', material: 'check-circle', ionicon: 'checkmark-circle' },
  'coche-cercle-contour': { sf: 'checkmark.circle', material: 'check-circle-outline', ionicon: 'checkmark-circle-outline' },
  'coche-double': { sf: 'checkmark.seal', material: 'task-alt', ionicon: 'checkmark-done-circle-outline' },
  document: { sf: 'doc.text', material: 'description', ionicon: 'document-text-outline' },
  corbeille: { sf: 'trash', material: 'delete-outline', ionicon: 'trash-outline' },
  /**
   * D188 — DEUX COCHES CÔTE À CÔTE, pour l'accusé de remise et de lecture.
   *
   * **`coche-double` existe déjà et ne convient PAS** : il désigne un *sceau de
   * vérification* (`checkmark.seal` / `task-alt`), employé pour une identité
   * vérifiée. Le réemployer parce que son nom ressemble serait exactement
   * l'erreur que ce catalogue existe pour empêcher — *une icône se nomme par ce
   * qu'elle VEUT DIRE*, et « vérifié » n'est pas « reçu ».
   */
  'deux-coches': { sf: 'checkmark.message', material: 'done-all', ionicon: 'checkmark-done' },
  // D151 — quatre noms ajoutés pour que le TYPE d'une notification se voie.
  // Les douze valeurs sont confrontées aux catalogues RÉELS avant d'être
  // écrites : `sf-symbols-typescript` pour Apple, les tables de glyphes
  // d'`@expo/vector-icons` pour Material et Ionicons (D143 1B — une icône sans
  // équivalent des deux côtés est un DÉFAUT, pas un repli).
  arbitrage: { sf: 'scalemass.fill', material: 'gavel', ionicon: 'scale-outline' },
  colis: { sf: 'shippingbox.fill', material: 'inventory-2', ionicon: 'cube-outline' },
  empreinte: { sf: 'touchid', material: 'fingerprint', ionicon: 'finger-print-outline' },
  courriel: { sf: 'envelope', material: 'mail-outline', ionicon: 'mail-outline' },
  // D250 — « saisir soi-même » : la porte de la saisie manuelle d'adresse.
  crayon: { sf: 'square.and.pencil', material: 'edit', ionicon: 'create-outline' },
  echanger: { sf: 'arrow.up.arrow.down', material: 'swap-vert', ionicon: 'swap-vertical' },
  eprouvette: { sf: 'testtube.2', material: 'science', ionicon: 'flask-outline' },
  fermer: { sf: 'xmark', material: 'close', ionicon: 'close' },
  feuille: { sf: 'leaf', material: 'eco', ionicon: 'leaf-outline' },
  flamme: { sf: 'flame', material: 'local-fire-department', ionicon: 'flame-outline' },
  'fleche-avant': { sf: 'arrow.right', material: 'arrow-forward', ionicon: 'arrow-forward' },
  horloge: { sf: 'clock', material: 'schedule', ionicon: 'time-outline' },
  idee: { sf: 'lightbulb', material: 'lightbulb', ionicon: 'bulb-outline' },
  image: { sf: 'photo', material: 'image', ionicon: 'image-outline' },
  info: { sf: 'info.circle', material: 'info-outline', ionicon: 'information-circle-outline' },
  iris: { sf: 'opticid', material: 'remove-red-eye', ionicon: 'eye-outline' },
  langue: { sf: 'globe', material: 'language', ionicon: 'language-outline' },
  lieu: { sf: 'mappin.and.ellipse', material: 'place', ionicon: 'location-outline' },
  message: { sf: 'bubble.left', material: 'chat-bubble-outline', ionicon: 'chatbubble-outline' },
  oeil: { sf: 'eye', material: 'visibility', ionicon: 'eye-outline' },
  etoile: { sf: 'star.fill', material: 'star', ionicon: 'star-outline' },
  felicitations: { sf: 'party.popper.fill', material: 'celebration', ionicon: 'sparkles-outline' },
  portefeuille: { sf: 'wallet.bifold', material: 'account-balance-wallet', ionicon: 'wallet-outline' },
  personne: { sf: 'person', material: 'person-outline', ionicon: 'person-outline' },
  rafraichir: { sf: 'arrow.clockwise', material: 'refresh', ionicon: 'refresh' },
  recherche: { sf: 'magnifyingglass', material: 'search', ionicon: 'search' },
  reglages: { sf: 'slider.horizontal.3', material: 'tune', ionicon: 'options-outline' },
  retirer: { sf: 'minus', material: 'remove', ionicon: 'remove' },
  signaler: { sf: 'flag', material: 'flag', ionicon: 'flag-outline' },
  sortie: { sf: 'rectangle.portrait.and.arrow.right', material: 'logout', ionicon: 'log-out-outline' },
  telephone: { sf: 'phone', material: 'call', ionicon: 'call-outline' },
  vibration: {
    sf: 'iphone.radiowaves.left.and.right',
    material: 'vibration',
    ionicon: 'phone-portrait-outline',
  },
  visage: { sf: 'faceid', material: 'face', ionicon: 'scan-outline' },
};

/** Tous les noms du catalogue — c'est ce que la fiche compte. */
export function nomsDIcones(): NomDIcone[] {
  return Object.keys(CATALOGUE_DICONES) as NomDIcone[];
}

/**
 * La TAILLE d'une icône, en points.
 *
 * Les deux systèmes visent la même cible tactile : 44 pt chez Apple (HIG), 48 dp
 * chez Google (Material). Le GLYPHE, lui, est plus petit que sa cible — c'est la
 * zone tactile qui porte le minimum, jamais le dessin. D105 avait compté NEUF
 * tailles de chevron dans ce dépôt ; il n'y en a plus que trois, et elles ont un nom.
 */
/**
 * ⛔ **QUATRE BARREAUX, ET LE QUATRIÈME EST NOMMÉ PAR SON RÔLE** (R77.15).
 *
 * D105 avait ramené **neuf** tailles de glyphe à trois, et une fiche tient le
 * compte : *une charte ne se défait pas par malveillance, elle se défait par
 * une prop de trop.* Ajouter un barreau est donc un geste à justifier, pas une
 * commodité — et la justification n'est pas « il m'en fallait un plus petit ».
 *
 * Les trois premiers mesurent un glyphe **autonome** : dans un bouton, dans une
 * rangée, dans une vignette. `dansLeTexte` mesure autre chose — un glyphe
 * **posé sur une ligne de texte**, qui doit tenir dans son interligne et non
 * l'écarter. C'est un RÔLE, et c'est pour cela qu'il porte un nom de rôle :
 * un cinquième barreau appelé « très petite » serait, lui, le retour de D105.
 *
 * Mesure : le texte `micro` est en 11/16 ; un glyphe de 16 px occupe la ligne
 * entière et épaissit la pastille qui l'entoure — *c'est le GLYPHE qui faisait
 * le plus gros de l'épaisseur*, ce que la recette a reproché mot pour mot
 * (« les statuts en plus petit, car trop grand actuellement »).
 */
export const TAILLES_DICONE = { dansLeTexte: 12, petite: 16, moyenne: 20, grande: 24 } as const;
export type TailleDIcone = keyof typeof TAILLES_DICONE;

/** La cible tactile minimale, le plus exigeant des deux systèmes gagnant. */
export const CIBLE_TACTILE_MINIMALE = 48;
