/**
 * retrait-qui-se-voit.spec.ts — retirer se voit, et s'annule (P1)
 * ===============================================================
 * Retour de recette : *« Quand je touche le cœur pour retirer un trajet des
 * favoris, il ne disparaît pas immédiatement. Je dois changer d'onglet puis
 * revenir pour voir le changement. »*
 *
 * **L'application ne faisait pas une panne : elle faisait ce que D148 1A avait
 * décidé** — la carte reste en place, atténuée, avec une barre « Retiré —
 * Annuler » sous elle. Le retour était instantané, et il n'a pas été lu comme
 * tel.
 *
 * **Et cet arbitrage visuel n'était gardé par AUCUNE fiche** (mesuré :
 * `Retirable`, `styles.retire` et `retireBarre` n'apparaissaient dans aucun
 * `.spec.ts`). Ce n'est pas un trou : `favoris-state.spec.ts` garde la RÈGLE —
 * le retrait se voit sans recharger, l'annulation est gratuite — et c'est elle
 * qui survit au changement d'avis. *Une fiche épingle ce qui survit à un
 * changement d'avis, pas l'effet du jour* (D98). C'est pourquoi aucune fiche
 * n'a eu à changer de camp ici.
 *
 * Ces fiches gardent donc la nouvelle FORME, plus les trois choses qu'elle
 * pourrait casser en silence : l'état vide, l'annulation du dernier favori, et
 * le réglage « Réduire les animations ».
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  BORNE_MATERIAL_MAX_MS,
  BORNE_MATERIAL_MIN_MS,
  DUREE_DE_SORTIE_MS,
  FENETRE_DANNULATION_MS,
  bandeauEncoreVisible,
  gesteDeRetrait,
  retraitDefinitif,
} from '@/lib/retrait-annulable';

const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');

const lire = (racine: string, chemin: string): string =>
  readFileSync(join(racine, chemin), 'utf8');

/** Toute recherche d'ABSENCE passe par ici — leçon payée sept fois. */
const sansCommentaires = (code: string): string =>
  code.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/.*$/gm, ' ');

describe('① la fenêtre d’annulation, et l’écart assumé avec Material', () => {
  it('elle tient dans les bornes TECHNIQUES de Material', () => {
    /**
     * Vérifié dans la doc le 04/12/2026 : `Snackbar` d'Android borne le délai à
     * 4 000–10 000 ms (ou `-1` pour le désactiver). Sortir de ces bornes serait
     * un délai qu'Android refuserait de servir si le composant natif était
     * utilisé un jour.
     */
    expect(FENETRE_DANNULATION_MS).toBeGreaterThanOrEqual(BORNE_MATERIAL_MIN_MS);
    expect(FENETRE_DANNULATION_MS).toBeLessThanOrEqual(BORNE_MATERIAL_MAX_MS);
  });

  it('elle est au HAUT de la fourchette, et c’est l’arbitrage', () => {
    /**
     * **Material dit qu'une snackbar PORTEUSE D'UNE ACTION doit rester jusqu'à
     * ce que l'utilisateur agisse** — le créneau 4-10 s vaut pour celles SANS
     * action. On la fait expirer quand même, parce que *l'annulation n'est pas
     * le seul chemin de retour* (remettre en favori se fait depuis le trajet).
     * Se placer au haut de la fourchette honore l'esprit de la règle qu'on ne
     * suit pas à la lettre.
     *
     * Un premier jet disait 5 s en citant Material de travers : *une guideline
     * citée de mémoire est une guideline inventée.* Cette fiche empêche le
     * retour au bas de la fourchette sans décision.
     */
    const milieu = (BORNE_MATERIAL_MIN_MS + BORNE_MATERIAL_MAX_MS) / 2;
    expect(FENETRE_DANNULATION_MS).toBeGreaterThan(milieu);
  });

  it('la sortie de la carte est COURTE devant la fenêtre d’annulation', () => {
    // Une sortie longue retiendrait l'attention sur ce qui part, alors que le
    // membre regarde déjà ce qui reste. Et une sortie plus longue que la
    // fenêtre ferait disparaître le bandeau avant la carte.
    expect(DUREE_DE_SORTIE_MS).toBeLessThan(FENETRE_DANNULATION_MS / 10);
  });

  it('le module est PUR : aucun import', () => {
    expect(sansCommentaires(lire(MOBILE, 'src/lib/retrait-annulable.ts'))).not.toMatch(
      /^\s*import /m
    );
  });
});

describe('② « Réduire les animations » retire le MOUVEMENT, jamais l’information', () => {
  it('le réglage actif supprime le glissement, et sa durée', () => {
    expect(gesteDeRetrait(true)).toEqual({ anime: false, dureeMs: 0 });
  });

  it('le réglage inactif anime, pendant la durée déclarée', () => {
    expect(gesteDeRetrait(false)).toEqual({ anime: true, dureeMs: DUREE_DE_SORTIE_MS });
  });

  it('« on ne sait pas encore » n’anime PAS', () => {
    /**
     * La lecture du réglage est asynchrone (D152) : animer pendant une image un
     * écran dont le membre a demandé le calme est pire que de ne pas animer.
     * *Dans le doute, l'option qui reste juste si la réponse est l'inverse.*
     */
    expect(gesteDeRetrait(null)).toEqual({ anime: false, dureeMs: 0 });
  });

  it('mais la carte disparaît dans les TROIS cas', () => {
    /**
     * **La fiche qui dit ce que le réglage ne veut PAS dire.** « Réduire les
     * animations » n'est pas « ne rien montrer » : un membre qui a demandé le
     * calme doit voir son favori partir comme les autres, simplement sans
     * glissement. Rien dans la décision ne permet de garder la carte.
     */
    for (const reglage of [true, false, null]) {
      expect(gesteDeRetrait(reglage)).toHaveProperty('anime');
      expect(Object.keys(gesteDeRetrait(reglage))).toEqual(['anime', 'dureeMs']);
    }
  });
});

describe('③ les deux prédicats de temps, et le piège de leur négation', () => {
  const T0 = 1_000_000;

  it('le bandeau est visible dès l’ouverture', () => {
    expect(bandeauEncoreVisible(T0, T0)).toBe(true);
  });

  it('il est parti PILE à la fin de la fenêtre, pas une ms après', () => {
    expect(bandeauEncoreVisible(T0, T0 + FENETRE_DANNULATION_MS - 1)).toBe(true);
    expect(bandeauEncoreVisible(T0, T0 + FENETRE_DANNULATION_MS)).toBe(false);
  });

  it('une horloge qui RECULE ne le fait pas réapparaître', () => {
    // Un `Date.now()` qui recule (changement d'heure, horloge corrigée par le
    // réseau) ne doit pas rouvrir une fenêtre fermée ni en ouvrir une d'avance.
    expect(bandeauEncoreVisible(T0, T0 - 1)).toBe(false);
  });

  it('`retraitDefinitif` n’est PAS la négation de `bandeauEncoreVisible`', () => {
    /**
     * **Le piège est dans la négation, et c'est pour cela qu'il y a deux
     * fonctions.** Avant l'ouverture (`maintenant < ouvertA`), le bandeau n'est
     * pas visible — et le retrait n'est pas définitif pour autant : son horloge
     * n'a pas commencé. Un `!bandeauEncoreVisible(...)` rendrait `true` et
     * figerait un retrait qui pouvait encore s'annuler.
     */
    const avant = T0 - 1;
    expect(bandeauEncoreVisible(T0, avant)).toBe(false);
    expect(retraitDefinitif(T0, avant)).toBe(false);
    // Et après la fenêtre, les deux s'accordent.
    const apres = T0 + FENETRE_DANNULATION_MS;
    expect(bandeauEncoreVisible(T0, apres)).toBe(false);
    expect(retraitDefinitif(T0, apres)).toBe(true);
  });
});

describe('④ l’écran : la carte S’EN VA, et le bandeau lui survit', () => {
  const ecran = () => sansCommentaires(lire(MOBILE, 'src/app/(tabs)/favorites.tsx'));

  it('le composant `Retirable` a DISPARU, il n’a pas été vidé', () => {
    /**
     * Il n'existait que pour rendre la carte atténuée avec sa barre sous elle.
     * *Supprimer un composant plutôt que de le vider est ce qui empêche
     * quelqu'un de le réutiliser dans six mois.*
     */
    const code = ecran();
    expect(code).not.toContain('Retirable');
    expect(code).not.toContain('retireBarre');
  });

  it('la liste est filtrée sur `estFavori`, et AVANT la date', () => {
    /**
     * L'ordre compte : un trajet retiré ne doit réapparaître ni dans la liste
     * active, ni sous « trajets passés ». Le défaut d'origine était que la
     * liste n'était filtrée QUE par la date — `estFavori` était importé et ne
     * servait qu'à l'atténuation.
     */
    const code = ecran();
    const bloc = code.slice(code.indexOf('const restants'), code.indexOf('if (restants.length'));
    expect(bloc.length).toBeGreaterThan(80);
    expect(bloc).toContain('estFavori(trip.id, trip.isFavorite)');
    expect(bloc.indexOf('const restants')).toBeLessThan(bloc.indexOf('const active'));
  });

  it('l’état vide se juge sur ce qui RESTE, pas sur ce que le serveur a servi', () => {
    // `trips.length === 0` aurait gardé la liste « non vide » après le retrait
    // du dernier favori : écran blanc, sans phrase. *Un écran vide sans phrase
    // se lit comme un chargement qui n'a jamais fini.*
    const code = ecran();
    expect(code).toContain('if (restants.length === 0)');
    expect(code).not.toContain('if (trips.length === 0)');
  });

  it('le bandeau est rendu dans les DEUX sorties, dont l’état vide', () => {
    /**
     * **La fiche qui compte.** Retirer son DERNIER favori fait basculer l'écran
     * en état vide : si le bandeau n'y était pas, ce geste ôterait du même coup
     * le moyen de l'annuler. Deux rendus, donc deux occurrences.
     */
    /**
     * **ON COMPTE DANS LE SEGMENT, PAS DANS LE FICHIER.** Le premier jet
     * comptait sur tout `favorites.tsx` et attendait 2 ; le lot « Voyageurs »
     * (D174) a ajouté ses deux bandeaux et la fiche est passée à 4. *Un
     * comptage global mesure le fichier, pas la règle* — et il rougit au
     * prochain segment qui applique correctement la même règle.
     */
    const code = ecran();
    const segment = code.slice(
      code.indexOf('function TripsSegment'),
      code.indexOf('function WishesSegment')
    );
    expect(segment.length).toBeGreaterThan(500);
    expect(segment.match(/<BandeauDannulation/g)?.length).toBe(2);
  });

  it('l’annulation RÉTABLIT le favori au serveur (D175 — cette fiche a changé de camp)', () => {
    /**
     * **CETTE FICHE GARANTISSAIT UN DÉFAUT, et c'est pour cela qu'elle est
     * conservée en mémoire plutôt que supprimée.** Elle exigeait que
     * l'annulation n'appelle AUCUN réseau, en citant « la bonne raison de
     * D148 1A : le retrait n'est qu'un écart local, donc annuler est gratuit ».
     *
     * La prémisse était fausse. Le retrait d'un favori **écrit au geste** : le
     * cœur de `trip-result-card.tsx` appelle `removeTripFavorite` avant que le
     * bandeau n'apparaisse. L'annulation, elle, n'oubliait que l'écart LOCAL —
     * la carte revenait à l'écran et le favori restait supprimé en base, ce que
     * le passage suivant sur l'onglet révélait en le faisant disparaître.
     *
     * *Une fiche ne vérifie pas qu'une règle est juste, elle vérifie qu'elle est
     * appliquée.* Celle-ci appliquait fidèlement une règle fausse — défaut nommé
     * par D172 6A, deuxième fois en deux jours.
     *
     * **La gratuité n'était pas la règle** : c'est une conséquence du CHEMIN du
     * retrait. Elle vaut pour les Souhaits et les Voyageurs (rien n'est détruit
     * pendant la fenêtre) et pas pour les Trajets (l'écriture est déjà partie).
     * La règle commune est : *l'annulation rétablit l'état.*
     */
    const code = ecran();
    const segment = code.slice(
      code.indexOf('function TripsSegment'),
      code.indexOf('function WishesSegment')
    );
    expect(segment.length).toBeGreaterThan(500);
    // Le rétablissement passe par le chemin du retrait, celui du site.
    expect(segment).toContain('addTripFavorite(tripId)');
    // La carte revient AVANT l'aller-retour : le membre ne regarde pas le réseau.
    expect(segment).toMatch(/oublierLEcart\(tripId\);[\s\S]{0,120}try \{/);
    // Un refus repose l'écart : la carte repart plutôt que de mentir.
    expect(segment).toContain('poserLEcart(tripId, false)');
    // Et les deux bandeaux (liste + état vide) passent par la même annulation.
    expect(segment.match(/annulerLeRetrait\(annonce\)/g)?.length).toBe(2);
  });

  it('la fenêtre se referme seule, avec la durée de la RÈGLE', () => {
    // Pas de `8000` en dur dans l'écran : la durée vit dans le module pur, avec
    // sa justification et sa fiche.
    const code = ecran();
    expect(code).toContain('FENETRE_DANNULATION_MS');
    expect(code).not.toMatch(/setTimeout\([^,]+,\s*\d{4}\)/);
  });

  it('et l’écran ne touche PAS à `favoris-state.ts`', () => {
    /**
     * Le retrait est DÉRIVÉ de la liste et de l'écart, pas notifié par le
     * magasin. Deux raisons : aucun changement à un module qu'un autre lot
     * modifie au même moment, et un retrait déclenché depuis n'importe où (la
     * fiche du trajet, une page de résultats) est vu ici de la même façon.
     */
    const magasin = lire(MOBILE, 'src/lib/favoris-state.ts');
    expect(magasin).not.toContain('dernierRetrait');
    expect(magasin).not.toContain('BandeauDannulation');
  });
});

describe('⑤ le bandeau : accessible, et redessiné avec sa raison', () => {
  const composant = () => lire(MOBILE, 'src/components/ui/bandeau-dannulation.tsx');

  it('il porte la raison d’être un contrôle REDESSINÉ (D143)', () => {
    // Android a la `Snackbar`, iOS n'a rien : aucun contrôle natif commun. D143
    // autorise le redessin à condition qu'il porte sa raison.
    const code = composant();
    expect(code).toMatch(/Snackbar/);
    expect(code).toMatch(/D143/);
  });

  it('il annonce aux DEUX lecteurs d’écran, par les DEUX mécanismes', () => {
    /**
     * Un bandeau qui apparaît sans que le focus s'y déplace est invisible à
     * VoiceOver comme à TalkBack. Android sert `accessibilityLiveRegion`, iOS
     * ne le lit pas et demande `announceForAccessibility` — **aucun des deux ne
     * couvre l'autre plateforme**, donc les deux sont là.
     */
    const code = composant();
    expect(code).toContain('accessibilityLiveRegion="polite"');
    expect(code).toContain('announceForAccessibility');
  });

  it('il n’annonce qu’à l’APPARITION, pas à chaque rendu', () => {
    // Sans garde, chaque rendu reparlerait par-dessus la lecture en cours.
    expect(composant()).toContain('dejaAnnonce');
  });

  it('seule l’action est tapable, et elle fait 44 pt', () => {
    /**
     * Le bandeau entier n'est pas pressable : un pouce qui vise « Annuler » et
     * manque ne doit pas le congédier — ce qui rendrait le retrait définitif par
     * maladresse. Et 44 pt est la cible minimale d'Apple, appliquée même sur un
     * texte court (D105, D101).
     */
    const code = sansCommentaires(composant());
    const action = code.slice(code.indexOf('action: {'));
    expect(action).toContain('minHeight: 44');
    expect(action).toContain('minWidth: 44');
    // Un seul `Pressable` dans tout le composant : l'action, et rien d'autre.
    expect(code.match(/<Pressable/g)?.length).toBe(1);
  });

  it('il ne recouvre pas la barre d’onglets', () => {
    // `ReserveBasse` est la hauteur que le dépôt réserve déjà sous ses listes.
    // Un bandeau qui masque la navigation échange un problème contre un autre.
    expect(sansCommentaires(composant())).toContain('bottom: ReserveBasse');
  });

  it('il demande `selection`, et jamais `success`', () => {
    /**
     * Retirer un favori n'est pas un accomplissement :
     * `marque-de-reussite.tsx` garde `success` pour une fin de parcours. Ici un
     * simple accusé de geste.
     *
     * **D217 — CETTE FICHE ÉPINGLAIT LES DEUX APPELS DE PLATEFORME** (`Light`,
     * `Clock_Tick`) dans ce composant, c'est-à-dire l'endroit où ils vivaient
     * ce jour-là. Elle a rougi quand ils ont déménagé dans `@/lib/haptique` —
     * **sur un progrès**. Ce qui survit au déménagement, et qui est la vraie
     * règle, c'est l'INTENTION : le bandeau demande un accusé de geste, pas
     * une réussite. *Un motif est nommé par ce qu'il VEUT DIRE, jamais par la
     * force qu'il doit avoir* (D143, transposé de l'icône à la vibration).
     *
     * Que `selection` vaille bien `Clock_Tick` sur Android et `Light` sur iOS
     * est gardé par `vibrations.spec.ts`, là où la table vit désormais.
     */
    const code = composant();
    expect(code).toMatch(/vibrer\('selection'\)/);
    expect(code).not.toContain("vibrer('success')");
    // On vise l'IMPORT, jamais le mot : il vit aussi dans le commentaire
    // qui explique le déménagement. *On vise un usage, jamais une orthographe.*
    expect(code).not.toMatch(/^\s*import .*from 'expo-haptics'/m);
  });

  it('il réutilise les décisions du dépôt plutôt que d’en inventer', () => {
    // D110 — `devraitVibrer` et `useAnimationsReduites` existent et décident
    // déjà : *une source de vérité que l'on n'importe pas est un commentaire.*
    const code = composant();
    expect(code).toContain("from '@/lib/moment-de-reussite'");
    expect(code).toContain("from '@/hooks/use-animations-reduites'");
    expect(code).not.toContain('isReduceMotionEnabled');
  });

  it('aucune couleur en dur hors l’encre de la marque', () => {
    // Le fond vient du thème ; seul le mangue est littéral, et il est le même
    // dans les deux thèmes par construction.
    const code = sansCommentaires(composant());
    const couleurs = code.match(/#[0-9A-Fa-f]{3,8}/g) ?? [];
    expect(couleurs).toEqual([]);
    expect(code).toContain('Brand.mango');
    expect(code).toContain('theme.backgroundSelected');
  });
});

describe('⑥ le SITE était déjà juste, et cette fiche le dit', () => {
  /**
   * **Le constat le plus utile de l'audit.** `useFavoriteMutations` est
   * entièrement optimiste depuis D46/A59 : patch de la fiche publique, des
   * pages de recherche infinies et de la liste des favoris, retour arrière sur
   * erreur, invalidation à la fin. C'est la référence fonctionnelle que la règle
   * transversale demande de suivre — le mobile s'aligne sur lui, pas l'inverse.
   *
   * Ces fiches existent pour qu'une « simplification » future ne lui retire pas
   * ce qu'il a déjà.
   */
  const hook = () => sansCommentaires(lire(WEB, 'src/hooks/useFavoriteMutations.ts'));

  it('le retrait sort la ligne de la liste IMMÉDIATEMENT', () => {
    const code = hook();
    const bloc = code.slice(code.indexOf('if (!next)'), code.indexOf('return { previousTrip'));
    expect(bloc.length).toBeGreaterThan(80);
    expect(bloc).toContain('old.trips.filter');
  });

  it('et le compteur suit, sans jamais passer sous zéro', () => {
    // `Math.max(0, …)` : un compteur négatif s'afficherait tel quel.
    expect(hook()).toContain('Math.max(0, old.totalCount - 1)');
  });

  it('une erreur REMET tout comme avant — les trois caches', () => {
    const code = hook();
    const bloc = code.slice(code.indexOf('onError:'), code.indexOf('onSettled:'));
    expect(bloc.length).toBeGreaterThan(80);
    expect(bloc).toContain('context.previousTrip');
    expect(bloc).toContain('context.previousSearch');
    expect(bloc).toContain('context.previousFavorites');
  });

  it('les requêtes en vol sont ANNULÉES avant le patch optimiste', () => {
    /**
     * Sans `cancelQueries`, une réponse en vol écraserait le patch optimiste
     * une seconde après le clic : le cœur se rallumerait tout seul. L'ordre est
     * la moitié de la règle.
     */
    const code = hook();
    expect(code.indexOf('cancelQueries')).toBeLessThan(code.indexOf('setQueryData'));
  });
});

describe('⑦ les deux fronts annulent la MÊME chose, pendant la MÊME durée', () => {
  it('la règle est dupliquée octet pour octet', () => {
    /**
     * Cinquième fichier pur dupliqué, après `pricing-example.ts` (D99),
     * `search-facets.ts` (D100), `parcel-weight.ts` (D101) et
     * `etat-de-versement.ts` (D168 lot 1b). La raison est toujours la même : le
     * téléphone ne doit pas tirer du code du site dans son bundle (un `import`
     * entre projets est une dépendance de BUILD, D93), et les deux écrans
     * doivent dire la même chose.
     */
    expect(lire(WEB, 'src/lib/retrait-annulable.ts')).toBe(
      lire(MOBILE, 'src/lib/retrait-annulable.ts')
    );
  });

  it('le site passe la durée de la RÈGLE à son toast, pas un littéral', () => {
    const bouton = sansCommentaires(lire(WEB, 'src/components/favorites/FavoriteButton.tsx'));
    expect(bouton).toContain('duration: FENETRE_DANNULATION_MS');
    expect(bouton).not.toMatch(/duration:\s*\d+/);
  });

  it('le toast du site porte une ACTION d’annulation', () => {
    const bouton = sansCommentaires(lire(WEB, 'src/components/favorites/FavoriteButton.tsx'));
    const bloc = bouton.slice(
      bouton.indexOf('const annoncerLeRetrait'),
      bouton.indexOf('const onClick')
    );
    expect(bloc.length).toBeGreaterThan(80);
    expect(bloc).toContain('action:');
    expect(bloc).toContain("t('undo')".replace(/'/g, '"'));
  });

  it('l’annulation du site emprunte la MÊME mutation que le retrait', () => {
    /**
     * Elle est donc optimiste, elle revient en arrière si le serveur refuse, et
     * elle remet la ligne dans les trois caches. *Une annulation qui n’emprunte
     * pas le chemin normal est un second chemin à maintenir.*
     */
    const bouton = sansCommentaires(lire(WEB, 'src/components/favorites/FavoriteButton.tsx'));
    const bloc = bouton.slice(
      bouton.indexOf('const annoncerLeRetrait'),
      bouton.indexOf('const onClick')
    );
    expect(bloc).toContain('toggle.mutate({ tripId, next: true }');
  });

  it('et il n’annonce QUE sur succès, jamais avant la réponse', () => {
    /**
     * Annoncer dans le corps du clic promettrait un retrait que le serveur peut
     * refuser (son propre trajet, trajet non favorisable) : le toast resterait
     * à l’écran à côté du message d’erreur.
     */
    const bouton = sansCommentaires(lire(WEB, 'src/components/favorites/FavoriteButton.tsx'));
    const clic = bouton.slice(bouton.indexOf('const onClick'));
    expect(clic).toContain('onSuccess:');
    expect(clic.indexOf('onSuccess:')).toBeLessThan(clic.indexOf('annoncerLeRetrait()'));
  });

  it('et SEUL le retrait s’annonce — pas l’ajout', () => {
    /**
     * Ajouter un favori se voit : le cœur se remplit, la ligne apparaît.
     * Retirer fait DISPARAÎTRE ce qu’on regardait, et c’est le seul des deux
     * gestes qu’on puisse faire par erreur sans s’en apercevoir. *Un accusé de
     * réception pour chaque geste est un accusé de réception pour aucun.*
     */
    const bouton = sansCommentaires(lire(WEB, 'src/components/favorites/FavoriteButton.tsx'));
    expect(bouton).toContain('if (retrait) annoncerLeRetrait()');
  });

  it('les libellés disent la même chose des deux côtés', () => {
    const mob = JSON.parse(lire(MOBILE, 'messages/fr/favorites.json')) as {
      trips: { removed: string; undo: string };
    };
    const web = JSON.parse(lire(WEB, 'messages/fr/favorites.json')) as {
      button: { removed: string; undo: string };
    };
    expect(web.button.removed).toBe(mob.trips.removed);
    expect(web.button.undo).toBe(mob.trips.undo);
  });
});
