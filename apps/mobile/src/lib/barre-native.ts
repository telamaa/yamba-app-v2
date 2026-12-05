/**
 * barre-native.ts — les cinq destinations, dites une seule fois (D143 1C).
 * =========================================================================
 * La barre redevient celle du système : `UITabBar` sur iOS, NavigationBar Material 3
 * sur Android, la barre latérale d'iPadOS quand l'écran est large. Ce fichier ne
 * DESSINE rien — il déclare ce que la barre doit savoir, et il est pur (zéro import),
 * donc chargeable par le harnais (A223).
 *
 * POURQUOI D88 EST LEVÉE. Ses trois motifs n'étaient pas faux, ils étaient DATÉS, et
 * D88 le disait elle-même : « l'escamotage au défilement existe (`minimizeBehavior`)
 * mais seulement à partir d'iOS 26 », « les icônes sans libellé sont Android
 * SEULEMENT ». Les deux API sont là (`expo-router@57`), et la barre d'iOS 26 flotte
 * d'elle-même. **Une décision adossée à une limite technique a une date de péremption :
 * quand la limite tombe, c'est à la décision qu'il faut revenir** — sinon le dépôt
 * garde une imitation dont le motif a disparu.
 *
 * CE QUE LE NATIF REND, ET QUE L'IMITATION NE RENDAIT PAS : les badges d'onglet du
 * système, le retour en haut au second appui, l'haptique idiomatique, le repli au
 * défilement, l'évitement du clavier, le Dynamic Type — et la barre latérale sur iPad,
 * gratuitement.
 */

import { MANGUE } from '@/lib/couleurs';

/**
 * La FORME d'une destination. Elle sert de contrat (`satisfies` plus bas) et non
 * d'annotation : annoter le tableau élargirait `'house'` en `string`, et les deux
 * bibliothèques de glyphes exigent leurs **unions littérales** (`SFSymbols7_0` côté
 * Apple, ~4 000 noms Material côté Google). `satisfies` vérifie la forme ET garde les
 * littéraux — c'est exactement ce qu'il faut ici, et c'est `tsc` qui attrapera un nom
 * de glyphe inventé, pas le simulateur.
 */
export type FormeDOnglet = {
  /** Le nom du fichier de route dans `app/(tabs)/`. */
  route: string;
  /** La clé i18n du libellé, dans `messages/<locale>/tabs.json`. */
  cleDeLibelle: string;
  /** Le SF Symbol, au repos et sélectionné (Apple distingue contour et plein). */
  sf: { default: string; selected: string };
  /**
   * Le Material Symbol, au repos et sélectionné.
   *
   * **Attention, deux vocabulaires cohabitent dans ce dépôt** : `expo-router` attend
   * les noms Material Symbols en TIRETS BAS (`favorite_border`), là où
   * `@expo/vector-icons` — servi par `lib/icones.ts` — les attend en TIRETS
   * (`favorite-border`). Les confondre ne casse rien à la compilation côté image : ça
   * rend une icône vide. Une fiche garde chacun des deux.
   */
  md: { default: string; selected: string };
  /**
   * Vrai pour « Publier » : **ce n'est pas une destination, c'est une ACTION** (A210).
   * La barre native ne connaît que des destinations — c'est le seul point où le natif
   * ne sait pas dire ce que le produit veut dire, et il est NOMMÉ plutôt que masqué.
   */
  estUneAction?: true;
  /** Le compteur affiché en pastille, s'il y en a un. */
  compteur?: 'activite' | 'messages';
};

export const ONGLETS_NATIFS = [
  {
    route: 'index',
    cleDeLibelle: 'home',
    sf: { default: 'house', selected: 'house.fill' },
    md: { default: 'home', selected: 'home' },
  },
  {
    route: 'favorites',
    cleDeLibelle: 'favorites',
    sf: { default: 'heart', selected: 'heart.fill' },
    md: { default: 'favorite_border', selected: 'favorite' },
  },
  {
    route: 'publish',
    cleDeLibelle: 'publish',
    sf: { default: 'plus.circle', selected: 'plus.circle.fill' },
    md: { default: 'add_circle', selected: 'add_circle' },
    estUneAction: true,
  },
  {
    route: 'activity',
    cleDeLibelle: 'activity',
    sf: { default: 'shippingbox', selected: 'shippingbox.fill' },
    md: { default: 'inventory_2', selected: 'inventory_2' },
    compteur: 'activite',
  },
  {
    route: 'messages',
    cleDeLibelle: 'messages',
    sf: { default: 'bubble.left.and.bubble.right', selected: 'bubble.left.and.bubble.right.fill' },
    md: { default: 'forum', selected: 'forum' },
    compteur: 'messages',
  },
] as const satisfies readonly FormeDOnglet[];

/** Une destination, telle qu'elle est réellement déclarée (littéraux conservés). */
export type OngletNatif = (typeof ONGLETS_NATIFS)[number];

/**
 * La pastille d'un compteur.
 *
 * Zéro ne s'affiche PAS : *un signal toujours présent n'est pas un signal* — la leçon
 * que ce dépôt a payée trois fois (D100, D101, et la pastille mangue de la recherche).
 * Au-delà de 99, on dit « 99+ » : un nombre à quatre chiffres déforme la pastille et
 * n'apprend rien de plus à personne.
 */
export const PASTILLE_MAXIMALE = 99;

export function libelleDePastille(compte: number): string | undefined {
  if (!Number.isFinite(compte) || compte <= 0) return undefined;
  const entier = Math.floor(compte);
  return entier > PASTILLE_MAXIMALE ? `${PASTILLE_MAXIMALE}+` : String(entier);
}

/**
 * Le comportement de repli de la barre sur iOS.
 *
 * `onScrollDown` est l'API d'**iOS 26** : la barre se réduit quand on descend et
 * revient quand on remonte — c'est ce que D88 réclamait et ne pouvait pas avoir.
 * Sur un iOS antérieur, le système ignore la valeur et garde sa barre ancrée : la
 * forme suit l'OS du membre, et **on ne promet rien que l'appareil ne tienne**.
 */
export const REPLI_IOS = 'onScrollDown' as const;

/** Les cinq routes, dans l'ordre — sans quoi expo-router suivrait l'alphabet. */
export function routesDesOnglets(): string[] {
  return ONGLETS_NATIFS.map((o) => o.route);
}

/**
 * CE QUE LA BARRE EMPRUNTE À LA MARQUE, ET CE QU'ELLE LAISSE AU SYSTÈME.
 *
 * Vu à l'écran le 01/12/2026 sur l'émulateur Android, **deux défauts que le typecheck
 * et les 1 825 fiches laissaient passer** :
 *
 * ① **la pastille active était une tache mangue SANS ICÔNE.** `indicatorColor` était
 *    posé sans `selectedIconColor` : l'icône sélectionnée gardait sa couleur de repos
 *    et disparaissait sur le mangue. C'est **D109 ① rejoué en natif** — « l'indicateur
 *    ne se voyait pas », mesuré à 3 % d'écart de luminance à l'époque. *Un jeton de
 *    marque ne vaut pas sur deux supports*, et poser une couleur de fond sans poser
 *    celle de ce qui se pose DESSUS est un demi-réglage.
 * ② **Android ne nommait que l'onglet actif.** C'est le défaut exact de D88 2A, que
 *    D109 1A avait corrigé : *le mot était montré là où il ne sert à rien — sur
 *    l'onglet où l'on se trouve, que l'écran annonce déjà — pendant que les quatre
 *    destinations possibles restaient anonymes.* Material 3 recommande l'étiquette
 *    permanente dès qu'une icône est ambiguë, et deux des cinq le sont ici (le colis,
 *    le « + »). `labelVisibilityMode: 'labeled'` rétablit la règle **dans la barre du
 *    système**, sans la redessiner.
 *
 * **Ce lot ne garde donc pas « la charte contre le natif » : il réinstalle une règle
 * de la charte DANS le natif.** C'est toute la différence entre imiter et paramétrer.
 */
/**
 * **D147 — TROIS DE CES QUATRE COULEURS NE SUIVENT PAS LE THÈME, ET C'EST UNE
 * DÉCISION, PAS UN OUBLI.** Le premier réflexe est de tout doubler en
 * clair/sombre. Mesuré, un seul des quatre en a besoin :
 *
 *  · `indicateur` et `ondulation` sont **la marque**. Le mangue tient sur un
 *    fond clair comme sur un fond sombre ; le faire varier donnerait deux
 *    mangues, c'est-à-dire aucune.
 *  · `icôneActive` est posée **SUR la pastille mangue**, jamais sur le fond de
 *    la barre. Elle suit donc la MARQUE et non le thème — contraste mesuré
 *    **8,82:1** sur `#FF9900`. La passer en blanc en sombre mettrait du blanc
 *    sur du mangue, soit 2,1:1 : le réflexe aurait cassé l'accessibilité en
 *    croyant la servir.
 *  · **DEUX couleurs reposent sur le fond de la barre, que le système thème** —
 *    et ce commentaire disait « la SEULE » jusqu'au 01/12. L'autre est le
 *    LIBELLÉ de l'onglet sélectionné, qui avait reçu `icôneActive`, l'encre de
 *    la pastille : **1,15:1 en sombre**, mesuré à l'écran, contre 9,68:1 pour
 *    les quatre libellés inactifs. La barre nommait donc quatre destinations et
 *    laissait un trou à la place de la cinquième (D109 bis). *Une affirmation
 *    fausse laissée en place fait rater le troisième cas* — d'où la correction
 *    de cette ligne, et non son complément.
 *    `icôneAuRepos`, elle, Et elle portait un vrai défaut : `#60646C` donne **5,94:1**
 *    sur `#FFFFFF` mais **2,87:1** sur `#1C1C1E` — sous le seuil de 3:1 exigé
 *    même d'un élément non textuel. `#9BA1A8` rend **6,53:1**.
 *
 * *Une couleur posée sur une surface de marque suit la marque ; une couleur
 * posée sur le fond suit le thème.* C'est la question à se poser avant de
 * doubler quoi que ce soit, et elle se tranche en MESURANT le contraste, pas en
 * regardant la couleur.
 */
export const COULEURS_DE_BARRE = {
  /** La pastille Material 3 derrière l'icône active. Marque : invariante. */
  indicateur: MANGUE,
  /** L'icône POSÉE sur la pastille : encre, 8,82:1 sur le mangue. Invariante. */
  icôneActive: '#111111',
  /** L'ondulation Material au toucher. Marque : invariante. */
  ondulation: 'rgba(255,153,0,0.20)',
} as const;

/**
 * Les quatre icônes au repos — la seule couleur de la barre qui dépende du
 * thème, parce qu'elle est la seule posée sur son FOND.
 *
 * Exposée par une fonction et non par un objet à deux clés : *un appelant ne
 * peut pas oublier de choisir sa branche s'il n'a pas accès aux deux* — la forme
 * du `BackButton` de D105, qui n'expose aucune prop `size`.
 */
export function icôneAuRepos(sombre: boolean): string {
  return sombre ? '#9BA1A8' : '#60646C';
}

/**
 * Le LIBELLÉ de l'onglet sélectionné (D109 bis).
 * ----------------------------------------------
 * Il repose sur le FOND de la barre, pas sur la pastille — donc il suit le
 * thème, comme `icôneAuRepos` juste au-dessus. Mêmes mesures, même méthode :
 *
 *   · `#111111` sur `#FFFFFF` → **16,22:1** (mesuré à l'écran en clair) ;
 *   · `#FFFFFF` sur `#1C1C1E` → **16,8:1** ;
 *   · et l'ancienne valeur, `#111111` sur un fond de barre sombre → **1,15:1**,
 *     c'est-à-dire rien.
 *
 * **PAS DE MANGUE ICI, ET C'EST MESURÉ.** Le réflexe serait d'accorder le
 * libellé à la pastille : `#FF9900` rend ~7,5:1 sur fond sombre mais **~2,1:1
 * sur fond clair**. *Une seule couleur ne peut pas servir deux fonds opposés* —
 * le même piège que D109 avait écarté pour l'icône posée sur la pastille.
 *
 * Aucune valeur par défaut, comme sa jumelle : *un appelant ne peut pas oublier
 * de choisir sa branche s'il n'a pas accès aux deux.*
 */
export function libelleActif(sombre: boolean): string {
  return sombre ? '#FFFFFF' : '#111111';
}

/** Les cinq destinations sont nommées en permanence (D109 1A, tenue en natif). */
export const LIBELLES_PERMANENTS = 'labeled' as const;

/**
 * CE QU'UN CONTENU DÉFILANT RÉSERVE SOUS LUI — VU À L'ÉCRAN LE 01/12/2026.
 *
 * Le lot 2 avait retiré l'ancienne réserve (`BottomTabInset`, ~102 pt) en se fiant aux
 * marges automatiques de la barre native. **La capture a montré l'inverse** : la
 * dernière carte passait sous les libellés, et la barre restait TRANSPARENTE au lieu de
 * prendre son matériau. **Les deux symptômes n'en font qu'un** — la barre ne « voit »
 * pas cette liste, imbriquée sous un `BlurTargetView` et un `Animated.View` plutôt
 * qu'offerte comme le défilement principal de l'écran. *Quand deux symptômes
 * apparaissent ensemble, chercher la cause unique avant de corriger deux fois.*
 *
 * On réserve donc à nouveau — mais avec les hauteurs **du système**, pas celles d'une
 * barre que l'on dessinait : 49 pt pour `UITabBar` (HIG), 80 dp pour la NavigationBar
 * Material 3. Ce ne sont pas des planchers inventés (ce que la fiche de D107 interdit),
 * ce sont les mesures publiées des deux plateformes.
 *
 * **Dette NOMMÉE, non corrigée** : offrir la liste d'accueil comme défilement principal
 * pour que la barre l'inseste et se teinte elle-même. Cela demande de défaire
 * l'empilement `BlurTargetView` de l'en-tête collant — un lot à part.
 */
export const HAUTEUR_DE_BARRE_SYSTEME = { ios: 49, android: 80 } as const;

/** Le pire bas de zone sûre du parc : 34 pt sous un iPhone à encoche, 24 sur Android. */
export const PIRE_INSET_BAS = { ios: 34, android: 24 } as const;

/** Ce qu'un contenu défilant réserve pour que sa dernière carte se dégage de la barre. */
export function reserveBasse(plateforme: 'ios' | 'android'): number {
  return HAUTEUR_DE_BARRE_SYSTEME[plateforme] + PIRE_INSET_BAS[plateforme];
}

/**
 * OÙ VIT L'ACTION « PUBLIER » — ET POURQUOI CE N'EST PAS LE MÊME ENDROIT (D143 lot 2 bis).
 *
 * **iOS** : un onglet de la `UITabBar`. Apple n'a pas de bouton flottant au catalogue ;
 * son motif pour une action principale dans une app à onglets est… un onglet (Photos,
 * Rappels, Raccourcis font tous ainsi).
 *
 * **Android** : un bouton d'action flottant. La `NavigationBar` Material 3 ne porte que
 * des destinations, et sa teinte n'appartient qu'à l'onglet ACTIF — « Publier » n'y
 * était donc chaud qu'une fois sur cinq, alors que c'est l'action principale du
 * produit. Material 3 nomme ce cas et lui donne un composant : le FAB.
 *
 * **C'est la définition même d'un design adaptatif** : la même intention produit, deux
 * grammaires. *Copier le motif d'une plateforme sur l'autre, c'est ce que D101 appelait
 * « copier le WIDGET pour obtenir la parité » — on copie la forme et on perd le sens.*
 */
export const ACTION_EN_ONGLET = { ios: true, android: false } as const;

/** La marge Material 3 d'un bouton flottant à ses bords. */
export const MARGE_DU_FAB = 16;

/** Vrai quand « Publier » occupe une place dans la barre de cette plateforme. */
export function actionDansLaBarre(plateforme: 'ios' | 'android'): boolean {
  return ACTION_EN_ONGLET[plateforme];
}
