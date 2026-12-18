/**
 * gerer-mon-trajet.spec.ts — « Gérer » un trajet, et le modifier vraiment (R25, D282)
 * ====================================================================================
 * Frontière A223 : aucun rendu, aucun module natif. Six choses tenues ici :
 *
 *   ① **aucun doublon de trajet** — le brouillon relu porte l'id, donc l'envoi
 *      est un `PUT` et pas un `POST`. C'est le seul défaut de ce lot qui
 *      coûterait des données ;
 *   ② la **route du tunnel** n'a qu'un domicile, et les trois appelants l'y
 *      prennent ;
 *   ③ le **droit de modifier** est LU (`allowedActions`), jamais déduit du
 *      statut — parce qu'un trajet RÉSERVÉ est intouchable côté serveur ;
 *   ④ « Gérer » est une action **seconde** dans la liste, et **jamais** sur un
 *      brouillon ;
 *   ⑤ l'écran ne promet rien qu'il ne puisse tenir, et **dit pourquoi** sinon ;
 *   ⑥ modifier un trajet en pause **ne le remet pas en ligne**.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { trajetDeLApi, offreDeGestion, type TrajetDeLaListe } from './mes-trajets';
import {
  ACTION_DE_MODIFICATION,
  ROUTE_DU_TUNNEL,
  STATUTS_EN_LIGNE,
  finDuParcours,
  jePeuxModifier,
  repriseDuTrajet,
} from './publish-reverse';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const RACINE = join(__dirname, '../../../..');
const lire = (p: string) => readFileSync(join(RACINE, p), 'utf-8');
/** *On vise un usage, jamais une orthographe* — payé dix fois ce mois-ci. */

const FICHE = 'apps/mobile/src/app/trip/[id].tsx';
const LISTE = 'apps/mobile/src/app/trips/mine.tsx';
const SEUIL = 'apps/mobile/src/app/(tabs)/publish.tsx';
const REVERSE = 'apps/mobile/src/lib/publish-reverse.ts';
const CADRE = 'apps/mobile/src/components/publish/publish-step-frame.tsx';
const MACHINE = 'apps/trip-service/src/services/trip-state-machine.ts';
const CONTROLEUR = 'apps/trip-service/src/controllers/trip.controller.ts';

/** Un trajet servi par `toOwnerTrip`, réduit au nécessaire. */
const servi = (extra: Record<string, unknown> = {}) => ({
  id: 'trajet-1',
  status: 'PUBLISHED',
  originCity: 'Paris',
  destinationCity: 'Brazzaville',
  allowedActions: ['view', 'edit', 'pause'],
  ...extra,
});

/* ══ ① AUCUN DOUBLON — le défaut qui coûterait des données ═══════════════ */

describe('reprendre un trajet ne peut pas en créer un second', () => {
  it('le brouillon relu PORTE l’identifiant du trajet', () => {
    // **C'est le seul défaut de ce lot qui coûterait des données.**
    // `review.tsx` choisit `publierLeTrajet` (POST) quand `draft.tripId` est
    // `null`, et la mise à jour (PUT) sinon. Un mapper qui perdrait l'id
    // transformerait « modifier mon trajet » en « en publier un deuxième », et
    // le Voyageur se retrouverait avec deux annonces du même voyage.
    expect(repriseDuTrajet(servi()).brouillon.tripId).toBe('trajet-1');
  });

  it('…et `review.tsx` branche bien l’envoi sur cet identifiant', () => {
    const review = sansCommentaires(lire('apps/mobile/src/app/publish-trip/review.tsx'));
    expect(review).toContain('draft.tripId === null');
    const bloc = review.slice(review.indexOf('draft.tripId === null'));
    // Le POST est la branche du `null`, la mise à jour l'autre : on épingle
    // l'ORDRE, parce qu'inversé il publierait un doublon sans rien casser.
    expect(bloc.indexOf('publierLeTrajet')).toBeLessThan(bloc.indexOf('publierLeBrouillon'));
  });

  it('un trajet sans identifiant ne prétend pas en avoir un', () => {
    // *« rien » et « on ne sait pas » ne sont pas le même « rien »* (D156) :
    // mieux vaut un `null` qui fera un POST franc qu'un id inventé.
    expect(repriseDuTrajet({ status: 'PUBLISHED' }).brouillon.tripId).toBeNull();
    expect(repriseDuTrajet({ id: 42 }).brouillon.tripId).toBeNull();
  });
});

/* ══ ② LA ROUTE DU TUNNEL N'A QU'UN DOMICILE ════════════════════════════ */

describe('les trois appelants prennent la même porte', () => {
  it('la route est une constante, pas un littéral recopié', () => {
    expect(ROUTE_DU_TUNNEL).toBe('/publish-trip');
    expect(repriseDuTrajet(servi()).route).toBe(ROUTE_DU_TUNNEL);
  });

  it('la fiche et la liste poussent `reprise.route`, pas une chaîne', () => {
    // *Une quatrième copie choisirait peut-être `/publish-trip/review`, et deux
    // portes mèneraient au même tunnel par deux marches différentes* (D282 1G).
    for (const chemin of [FICHE, LISTE]) {
      const s = sansCommentaires(lire(chemin));
      expect(s).toContain('repriseDuTrajet(');
      expect(s).toContain('router.push(reprise.route)');
    }
  });

  it('LA ROUTE EXISTE EN NEUF LITTÉRAUX DANS L’APP — dette COMPTÉE, non payée', () => {
    /**
     * **MA PROPRE ASSERTION A TROUVÉ CE QUE MA DÉCISION SOUS-COMPTAIT.** Le
     * premier jet de cette fiche interdisait `router.push('/publish-trip')`
     * dans la liste — et a rougi sur le CTA de l'état vide, qui ouvre le
     * tunnel VIERGE (un geste légitime, sans brouillon à relire).
     *
     * **ET LE DEUXIÈME JET A DIT « HUIT » QUAND IL Y EN A NEUF** : j'avais
     * écrit « le seuil ×3 » en le relisant, il en porte **quatre**. *Un total
     * écrit avant d'être compté est faux une fois sur deux* — troisième fois
     * dans cette session, et la troisième fois que c'est une fiche qui le dit
     * et pas moi. **On compte la liste, on ne lit pas le total.**
     *
     *   · 6 OUVERTURES (`router.push`) : le seuil **×4**, « mes deals »,
     *     « mes trajets » (état vide) ;
     *   · 2 RETOURS DANS le tunnel (`router.dismissTo`) depuis `review` et
     *     `places` — même chemin, autre sens ;
     *   · 1 la constante de ce lot.
     *
     * **On ne convertit pas les sept autres ici**, et c'est un choix : une
     * conversion partielle serait le pire des trois états — elle installerait
     * DEUX conventions au lieu d'une. Et deux des sept sont dans les écrans du
     * tunnel lui-même, qu'on ne rouvre pas pour un motif de rangement (la
     * prudence de `lib/photos.ts` sur le tunnel de réservation).
     *
     * *Une dette comptée se rembourse ; une dette promise s'oublie.* Cette
     * fiche rougira au NEUVIÈME littéral, et le jour de la convergence.
     */
    const { readdirSync, statSync } = require('node:fs') as typeof import('node:fs');
    const fichiers: string[] = [];
    const pile = [join(RACINE, 'apps/mobile/src')];
    while (pile.length > 0) {
      const dossier = pile.pop() as string;
      for (const entree of readdirSync(dossier)) {
        const complet = join(dossier, entree);
        if (statSync(complet).isDirectory()) pile.push(complet);
        else if (/\.tsx?$/.test(complet) && !/\.spec\.tsx?$/.test(complet)) fichiers.push(complet);
      }
    }
    const litteraux = fichiers.flatMap((f) =>
      [...sansCommentaires(readFileSync(f, 'utf8')).matchAll(/'\/publish-trip'/g)].map(() => f.slice(RACINE.length + 1))
    );
    expect(litteraux).toHaveLength(9);
    // La constante en est un : les HUIT autres sont la dette.
    expect(litteraux.filter((f) => f.endsWith('publish-reverse.ts'))).toHaveLength(1);
  });

  it('le SEUIL consomme la même fonction (il avait son propre appel)', () => {
    const s = sansCommentaires(lire(SEUIL));
    expect(s).toContain('repriseDuTrajet(');
    expect(s).not.toContain('brouillonDepuisLeTrajet(');
  });

  it('la fonction DÉCIDE, elle n’agit pas — la frontière A223 tient', () => {
    // **La première rédaction de D282 annonçait une fonction qui POSERAIT le
    // brouillon et POUSSERAIT la route.** Impossible : ce module est pur, et
    // agir demanderait le magasin et `expo-router`. *Une extraction qui fait
    // franchir une frontière à son module d'accueil n'est pas une extraction,
    // c'est un déménagement.* La forme retenue est celle du dépôt :
    // `gesteDuParcoursVoyageur` (D275), `gesteDuBouton` (D279).
    const s = sansCommentaires(lire(REVERSE));
    expect(s).not.toContain('expo-router');
    expect(s).not.toContain('remplacerLeBrouillon');
    expect(s).not.toContain('router.');
  });
});

/* ══ ③ LE DROIT VIENT DU SERVEUR ════════════════════════════════════════ */

describe('jePeuxModifier — on LIT `allowedActions`, on ne déduit rien', () => {
  it('oui quand le serveur le dit', () => {
    expect(jePeuxModifier(servi())).toBe(true);
    expect(ACTION_DE_MODIFICATION).toBe('edit');
  });

  it('NON sur un trajet réservé — le statut ne suffit pas', () => {
    // Un PUBLISHED réservé n'a PAS `edit` dans ses actions. Un front qui
    // regarderait le seul statut offrirait « Gérer », et le refus
    // (`TRIP_NOT_EDITABLE`) tomberait **après dix écrans re-remplis**.
    expect(jePeuxModifier(servi({ allowedActions: ['view', 'cancel'] }))).toBe(false);
  });

  it('NON quand on ne sait pas', () => {
    // *Dans le doute, on ne promet pas.*
    expect(jePeuxModifier(null)).toBe(false);
    expect(jePeuxModifier(undefined)).toBe(false);
    expect(jePeuxModifier({})).toBe(false);
    expect(jePeuxModifier({ allowedActions: 'edit' })).toBe(false);
    expect(jePeuxModifier({ allowedActions: null })).toBe(false);
  });

  it('la règle serveur est bien celle que je reflète, et elle est LUE', () => {
    // *Le front reflète ce que l'API autorise, il ne décide jamais* — règle non
    // négociable du dépôt. On confronte donc la machine à états, plutôt que de
    // faire de cette fiche le dernier endroit où la règle est écrite.
    const machine = lire(MACHINE);
    const bloc = machine.slice(machine.indexOf('  edit: {'), machine.indexOf('  publish: {'));
    expect(bloc).toContain('from: ["DRAFT", "PUBLISHED", "PAUSED"]');
    expect(bloc).toContain('ctx.hasActiveBookings');
    expect(machine).toMatch(/trajet réservé = intouchable/);
    // Et le contrôleur refuse bien avec ce code.
    expect(lire(CONTROLEUR)).toContain('code: "TRIP_NOT_EDITABLE"');
  });
});

/* ══ ④ « GÉRER » DANS LA LISTE : SECOND, ET JAMAIS SUR UN BROUILLON ═════ */

describe('offreDeGestion — une action seconde, pas une seconde action mise en avant', () => {
  const deLaListe = (extra: Record<string, unknown> = {}): TrajetDeLaListe =>
    trajetDeLApi(servi(extra)) as TrajetDeLaListe;

  it('oui sur un trajet actif que le serveur autorise', () => {
    expect(offreDeGestion(deLaListe())).toBe(true);
    expect(offreDeGestion(deLaListe({ status: 'PAUSED', allowedActions: ['edit', 'resume'] }))).toBe(true);
  });

  it('JAMAIS sur un brouillon — « Continuer » est déjà ce geste', () => {
    // *Deux boutons qui font la même chose sous deux noms font douter des deux.*
    expect(offreDeGestion(deLaListe({ status: 'DRAFT', allowedActions: ['edit', 'publish'] }))).toBe(false);
  });

  it('non sur un trajet réservé, ni sur un trajet terminé', () => {
    expect(offreDeGestion(deLaListe({ allowedActions: ['view', 'cancel'] }))).toBe(false);
    expect(offreDeGestion(deLaListe({ status: 'COMPLETED', allowedActions: ['view'] }))).toBe(false);
  });

  it('`actionMiseEnAvant` n’a PAS changé : une seule action en avant par carte', () => {
    // Sa règle écrite est explicite — *« UNE action par carte, et c'est
    // délibéré : une liste n'est pas un tableau de bord »*. « Gérer » entre
    // dans la grammaire EXISTANTE des actions secondes, à côté de « Voir ».
    const regles = lire('apps/mobile/src/lib/mes-trajets.ts');
    const corps = /export function actionMiseEnAvant[\s\S]*?\n}/.exec(regles) as RegExpExecArray;
    expect(corps[0]).not.toContain('gerer');
    expect(corps[0]).not.toContain('offreDeGestion');
    expect(regles).toMatch(/UNE action par carte/);
  });

  it('et dans l’écran, le bouton est SECOND : il n’est pas `principal`', () => {
    const s = sansCommentaires(lire(LISTE));
    const debut = s.indexOf('offreDeGestion(trajet)');
    expect(debut).toBeGreaterThan(-1);
    const bloc = s.slice(debut, s.indexOf('</Bouton>', debut) > -1 ? s.indexOf('</Bouton>', debut) : debut + 300);
    expect(bloc).toContain("t('actions.gerer')");
    expect(bloc).not.toContain('principal');
  });
});

/* ══ ⑤ LA FICHE NE PROMET RIEN QU'ELLE NE PUISSE TENIR ══════════════════ */

describe('la fiche du trajet', () => {
  const fiche = () => sansCommentaires(lire(FICHE));

  it('le bouton ne mène plus à la LISTE d’où l’on vient', () => {
    // *Un bouton posé sur une fiche qui renvoie à la liste d'où l'on vient fait
    // reculer d'un écran pour avancer d'un geste.*
    expect(fiche()).not.toContain("router.push('/trips/mine')");
  });

  it('la vue PROPRIÉTAIRE n’est lue QUE si c’est mon trajet', () => {
    // Un appel de plus sur chaque fiche consultée par n'importe qui serait une
    // requête payée par tout le monde pour un bouton que presque personne ne
    // voit.
    const s = fiche();
    const debut = s.indexOf('useEffect(() => {\n    if (!monTrajet) return;');
    expect(debut).toBeGreaterThan(-1);
    const bloc = s.slice(debut, s.indexOf('}, [monTrajet, trip.id]);', debut));
    expect(bloc).toContain('getMonTrajet(trip.id)');
  });

  it('le bouton n’apparaît QUE si le serveur autorise la modification', () => {
    const s = fiche();
    expect(s).toContain('jePeuxModifier(monTrajetServeur)');
    const debut = s.indexOf('{jePeuxLeModifier ? (');
    expect(debut).toBeGreaterThan(-1);
    const bloc = s.slice(debut, s.indexOf(') : null}', debut));
    expect(bloc).toContain("t('owner.manage')");
    expect(bloc).toContain('onPressAction={gerer}');
  });

  it('et quand il est réservé, l’écran DIT POURQUOI', () => {
    // *Un geste retiré sans un mot se cherche* (D104). Et tant qu'on ne sait
    // pas, on ne dit rien : ni bouton, ni phrase.
    const s = fiche();
    const debut = s.indexOf('{jePeuxLeModifier ? (');
    const bloc = s.slice(debut, s.indexOf(') : null}', debut));
    expect(bloc).toContain('monTrajetServeur !== null');
    expect(bloc).toContain("t('owner.reserved')");
  });

  it('un échec de cet appel n’abîme pas la fiche', () => {
    // *Un écran qui tombe parce qu'une option n'a pas pu charger punit le
    // lecteur pour un bouton qu'il n'avait pas demandé.*
    const s = fiche();
    const debut = s.indexOf('getMonTrajet(trip.id)');
    expect(s.slice(debut, debut + 260)).toContain('catch');
  });

  it('l’effet ne pose pas d’état après le démontage', () => {
    // La fiche est une page qu'on quitte vite (retour arrière) : une réponse
    // tardive qui pose un état sur un écran démonté est un avertissement React
    // aujourd'hui, une fuite demain.
    const s = fiche();
    const debut = s.indexOf('if (!monTrajet) return;');
    const bloc = s.slice(debut, s.indexOf('}, [monTrajet, trip.id]);', debut));
    expect(bloc).toContain('let vivant = true');
    expect(bloc).toContain('if (vivant) setMonTrajetServeur');
    expect(bloc).toContain('vivant = false');
  });
});

/* ══ ⑥ MODIFIER NE RE-PUBLIE PAS ════════════════════════════════════════ */

describe('modifier un trajet en pause ne le remet pas en ligne', () => {
  it('le serveur ne publie QUE depuis un brouillon', () => {
    // *Un enregistrement qui dé-pause en silence serait un défaut grave.* On le
    // vérifie plutôt que de l'espérer : le drapeau `publish` du `PUT` n'agit
    // que si le trajet est encore un DRAFT.
    const ctrl = lire(CONTROLEUR);
    expect(ctrl).toContain('if (publish === true && trip.status === "DRAFT") {');
  });

  it('et l’app envoie bien ce drapeau par la route de mise à jour', () => {
    const api = sansCommentaires(lire('apps/mobile/src/lib/api/publish.api.ts'));
    const bloc = api.slice(api.indexOf('export async function publierLeBrouillon'));
    expect(bloc).toContain("method: 'PUT'");
    expect(bloc).toContain('publish: true');
  });
});

/* ══ Les mots ════════════════════════════════════════════════════════════ */

describe('les mots, dans les deux langues', () => {
  it.each(['fr', 'en'] as const)('%s : le bouton ne répète plus son contexte', (locale) => {
    // Le bloc dit « C'est ton trajet » en titre : *un libellé qui répète son
    // contexte vole la place de ce qu'il pourrait dire.*
    const d = JSON.parse(lire(`apps/mobile/messages/${locale}/tripDetail.json`)).owner;
    expect(String(d.manage)).toBe(locale === 'fr' ? 'Gérer' : 'Manage');
    expect(String(d.manage).toLowerCase()).not.toContain(locale === 'fr' ? 'trajet' : 'trip');
    expect(typeof d.title).toBe('string');
  });

  it.each(['fr', 'en'] as const)('%s : la phrase du trajet réservé NOMME la cause et la sortie', (locale) => {
    // *Un refus qui ne dit pas quoi faire est un mur.* Elle doit nommer la
    // réservation (la cause) et l'annulation (le seul geste utile).
    const phrase = String(JSON.parse(lire(`apps/mobile/messages/${locale}/tripDetail.json`)).owner.reserved);
    const [cause, sortie] = locale === 'fr' ? ['réservation', 'annule'] : ['booking', 'cancel'];
    expect(phrase.toLowerCase()).toContain(cause);
    expect(phrase.toLowerCase()).toContain(sortie);
    expect(phrase).not.toMatch(/TRIP_[A-Z_]+/);
  });

  it.each(['fr', 'en'] as const)('%s : l’action seconde de la liste a son libellé', (locale) => {
    const d = JSON.parse(lire(`apps/mobile/messages/${locale}/myTrips.json`)).actions;
    expect(typeof d.gerer).toBe('string');
    // Et elle ne se confond pas avec « Continuer », qui est l'autre geste.
    expect(String(d.gerer)).not.toBe(String(d.continuer));
  });
});

/* ══ R25.4 → R25.6 / D283 — les trois retours de recette ═════════════════ */

describe('la rangée du propriétaire n’écrase plus rien', () => {
  const fiche = () => sansCommentaires(lire(FICHE));

  it('LE BLOC DE TEXTE EST PARTI — et il était la CAUSE du texte vertical', () => {
    /**
     * **Vu à l'écran le 11/12 : « texte vertical ».** La rangée est un `row`
     * dont les DEUX enfants portaient `flexShrink: 1` **sans `minWidth: 0`** :
     * le bloc « C'est ton trajet / Les Expéditeurs voient cette page telle
     * quelle » gardait sa largeur de contenu, et le second enfant était écrasé —
     * une phrase rendue **un caractère par ligne**.
     *
     * C'est le piège que `CLAUDE.md` nomme sur les grilles du site (« déclarer
     * `min-w-0` sur les cellules »), transposé à une barre native. *La
     * correction qui enlève la cause vaut mieux que celle qui ajoute une
     * contrainte* : la rangée n'a plus qu'un enfant.
     */
    const s = fiche();
    const debut = s.indexOf('demande.litige') > -1 ? 0 : 0;
    expect(debut).toBe(0);
    expect(s).not.toContain("t('owner.title')");
    expect(s).not.toContain("t('owner.subtitle')");
  });

  it('…et la branche « bloqué » garde SON bloc de texte, intacte', () => {
    // *Un lot qui nettoie au-delà de son objet casse ce que personne ne lui
    // avait demandé de toucher.* Cette branche a un bouton COURT à droite
    // (« Débloquer »), pas une phrase : elle n'a jamais eu le défaut.
    const s = fiche();
    expect(s).toContain("tBlocage('etatBloque')");
    expect(s).toContain('styles.bottomOwnerTexte');
  });

  it('UNE PHRASE NE PORTE PLUS UN STYLE DE BOUTON', () => {
    // *Un style emprunté à un autre rôle marche jusqu'au premier contenu qui
    // ne lui ressemble pas.* `bottomLarge` est fait pour un geste qui prend la
    // place qui RESTE dans une barre en `space-between`.
    const s = fiche();
    const debut = s.indexOf("t('owner.reserved')");
    expect(debut).toBeGreaterThan(-1);
    const bloc = s.slice(Math.max(0, debut - 420), debut);
    expect(bloc).toContain('styles.bottomPhrase');
    expect(bloc).not.toContain('styles.bottomLarge');
  });

  it('LE GESTE NE PORTE AUCUNE LARGEUR — D203, citée dans ce fichier même', () => {
    /**
     * **VU À L'ÉCRAN : le bouton mangeait toute la barre.** Mon premier jet lui
     * donnait `flex: 1` « puisqu'il est seul dans la rangée » — alors que D203
     * est écrite dix lignes plus bas dans ce même fichier : *« la LARGEUR
     * appartient à la mise en page, pas au bouton »*.
     *
     * Sans style, il prend la largeur de son libellé et le
     * `justifyContent: 'flex-end'` de la rangée le pose à DROITE : c'est la
     * forme exacte du « Continuer » du tunnel, où le CTA n'a aucun style non
     * plus et où c'est le bloc de GAUCHE qui porte le `flex: 1`.
     *
     * *Quand deux écrans doivent se ressembler, on copie leur STRUCTURE, pas
     * leurs dimensions.*
     */
    const s = fiche();
    const debut = s.indexOf("t('owner.manage')");
    expect(debut).toBeGreaterThan(-1);
    const ligne = s.slice(s.lastIndexOf('<BoutonPrincipal', debut), s.indexOf('/>', debut) + 2);
    expect(ligne).not.toContain('style=');
    // Le style fautif n'existe plus du tout.
    expect(lire(FICHE)).not.toContain('bottomSeul');
    // La PHRASE, elle, occupe bien la largeur : ce n'est pas un geste.
    expect(lire(FICHE)).toContain('bottomPhrase: { flex: 1 }');
    // Et la rangée pose son enfant à DROITE — **lu dans SON bloc**, pas dans le
    // fichier entier. *Une assertion qui cherche large trouve le voisin* : le
    // premier jet faisait `/bottomOwner:[\s\S]*?flex-end/`, et le contre-essai
    // qui changeait l'alignement de CETTE rangée restait vert, parce que le
    // motif allait chercher le `flex-end` d'un autre style plus bas. Troisième
    // fois dans cette session qu'une recherche trop large trouve le voisin.
    const feuille = lire(FICHE);
    const blocRangee = feuille.slice(
      feuille.indexOf('  bottomOwner: {'),
      feuille.indexOf('  },', feuille.indexOf('  bottomOwner: {'))
    );
    expect(blocRangee).toContain("justifyContent: 'flex-end'");
  });

  it('…et le tunnel a EXACTEMENT la même structure, vérifiée chez lui', () => {
    // La ressemblance n'est pas affirmée, elle est LUE : le CTA du cadre de
    // publication n'a pas de style, et c'est son voisin de gauche qui s'étire.
    const cadre = lire('apps/mobile/src/components/publish/publish-step-frame.tsx');
    const bloc = cadre.slice(cadre.indexOf('<BoutonPrincipal'), cadre.indexOf('</View>', cadre.indexOf('<BoutonPrincipal')));
    expect(bloc).toContain('libelle={ctaLabel}');
    expect(bloc).not.toContain('style=');
    expect(cadre).toContain('value: {\n    flex: 1,\n  }');
  });
});

describe('finDuParcours — « en ligne » ou « mis à jour »', () => {
  it('un trajet DÉJÀ en ligne donne « mis à jour »', () => {
    expect(finDuParcours('PUBLISHED')).toBe('misAJour');
    expect(finDuParcours('PAUSED')).toBe('misAJour');
    expect([...STATUTS_EN_LIGNE]).toEqual(['PUBLISHED', 'PAUSED']);
  });

  it('TOUT LE RESTE donne « publié » — y compris un brouillon SERVEUR', () => {
    /**
     * **LE PIÈGE DE CE RETOUR, ET IL EST NOMMÉ.** Il était tentant de tester
     * `draft.tripId !== null` : un brouillon enregistré côté serveur (D111
     * quater) en porte un, et le publier est bien une **publication**. Ce test
     * aurait annoncé « trajet mis à jour » à quelqu'un qui publie pour la
     * première fois.
     */
    expect(finDuParcours('DRAFT')).toBe('publie');
    expect(finDuParcours(null)).toBe('publie');
    expect(finDuParcours(undefined)).toBe('publie');
    expect(finDuParcours('CANCELLED')).toBe('publie');
  });

  it('le brouillon RELU porte le statut d’origine', () => {
    expect(repriseDuTrajet(servi()).brouillon.statutDOrigine).toBe('PUBLISHED');
    expect(repriseDuTrajet(servi({ status: 'DRAFT' })).brouillon.statutDOrigine).toBe('DRAFT');
    expect(repriseDuTrajet({ id: 'x' }).brouillon.statutDOrigine).toBeNull();
  });

  it('un brouillon VIERGE ne vient de nulle part', () => {
    // Sans quoi un trajet neuf annoncerait « mis à jour ».
    const vide = sansCommentaires(lire('apps/mobile/src/lib/publish-draft.ts'));
    expect(vide).toContain('statutDOrigine: null');
  });

  it('`review` LIT le statut AVANT d’effacer le brouillon', () => {
    // *Un ordre d'instructions est une règle quand l'une efface ce que l'autre
    // lit* : `clearPublishDraft()` remet le brouillon à vide, donc
    // `statutDOrigine` à `null`.
    const s = sansCommentaires(lire('apps/mobile/src/app/publish-trip/review.tsx'));
    const ouEstLaLecture = s.indexOf('const statutDOrigine = draft.statutDOrigine');
    const ouEstLEffacement = s.indexOf('clearPublishDraft()');
    expect(ouEstLaLecture).toBeGreaterThan(-1);
    expect(ouEstLEffacement).toBeGreaterThan(-1);
    expect(ouEstLaLecture).toBeLessThan(ouEstLEffacement);
    expect(s).toContain('fin: finDuParcours(statutDOrigine)');
  });

  it('l’écran de fin choisit son titre, et son repli est le cas le plus fréquent', () => {
    const s = sansCommentaires(lire('apps/mobile/src/app/publish-trip/done.tsx'));
    expect(s).toContain("fin === 'misAJour'");
    expect(s).toContain("t(misAJour ? 'done.titleUpdated' : 'done.title')");
    // La marque de réussite porte le MÊME nom accessible que le titre : *un
    // lecteur d'écran qui annonce « en ligne » sur une mise à jour dit faux.*
    expect(s.match(/misAJour \? 'done\.titleUpdated' : 'done\.title'/g)?.length).toBe(2);
  });

  it.each(['fr', 'en'] as const)('%s : les deux titres existent et DIFFÈRENT', (locale) => {
    const d = JSON.parse(lire(`apps/mobile/messages/${locale}/publish.json`)).done;
    expect(typeof d.titleUpdated).toBe('string');
    expect(String(d.titleUpdated)).not.toBe(String(d.title));
    const [attendu] = locale === 'fr' ? ['mis à jour'] : ['updated'];
    expect(String(d.titleUpdated).toLowerCase()).toContain(attendu);
  });
});

describe('la sortie du tunnel — R25.6', () => {
  const cadre = () => sansCommentaires(lire(CADRE));

  it('elle est dans le CADRE PARTAGÉ, donc sur les six écrans d’un coup', () => {
    // *Une sortie ajoutée écran par écran en oublie un.*
    const s = cadre();
    expect(s).toContain("accessibilityLabel={t('quitter.nomAccessible')}");
    expect(s).toContain('onPress={quitter}');
    // Et le cadre est bien partagé par six écrans du tunnel.
    const { readdirSync } = require('node:fs') as typeof import('node:fs');
    const ecrans = readdirSync(join(RACINE, 'apps/mobile/src/app/publish-trip')).filter((f) =>
      /\.tsx$/.test(f) && !f.startsWith('_')
    );
    const avecCadre = ecrans.filter((f) =>
      lire(`apps/mobile/src/app/publish-trip/${f}`).includes('PublishStepFrame')
    );
    expect(avecCadre.length).toBeGreaterThanOrEqual(6);
  });

  it('L’INTENTION ÉTAIT ÉCRITE DEPUIS LE PREMIER JOUR', () => {
    // *Une intention n'est pas une garde* (D246) : l'en-tête de la pile
    // annonçait « on termine ou ON QUITTE » et le bouton n'existait pas. C'est
    // D104 rejoué — la règle écrite, correcte, et jamais implémentée.
    //
    // **ET CETTE ASSERTION A ROUGI SUR LA PHRASE QU'ELLE CITE** : elle est
    // coupée sur deux lignes par le commentaire (« on termine\n * ou on
    // quitte »). *On vise une phrase, pas sa mise en page* — on replie donc les
    // blancs avant de chercher, comme la fiche de D110 dépouillait les
    // commentaires avant de compter.
    const layout = lire('apps/mobile/src/app/publish-trip/_layout.tsx')
      .replace(/\n\s*\*\s?/g, ' ')
      .replace(/\s+/g, ' ');
    expect(layout).toMatch(/on termine ou on quitte/i);
  });

  it('elle CONFIRME, et la fermeture est DANS la confirmation', () => {
    /**
     * **UN CONTRE-ESSAI A MONTRÉ QUE CETTE FICHE ÉTAIT TROP FAIBLE.** Le
     * premier jet vérifiait que `Alert.alert(` est ÉCRIT dans le fichier. J'ai
     * injecté `if (false) Alert.alert(…)` — la confirmation devenait
     * inatteignable, le bouton ne faisait plus rien, et **la fiche est restée
     * verte**. *Vérifier qu'un appel est écrit ne dit pas qu'il commande quoi
     * que ce soit.*
     *
     * Ce qui est éprouvé ici est donc la STRUCTURE : la confirmation vient en
     * premier dans le corps du geste, et la fermeture n'existe qu'APRÈS un
     * `onPress:` — c'est-à-dire dans un bouton de l'alerte.
     *
     * ── LA LIMITE, NOMMÉE PLUTÔT QUE TUE ────────────────────────────────────
     * Une fiche qui LIT un fichier ne peut pas prouver qu'un chemin est
     * ATTEIGNABLE : il faudrait exécuter le composant, donc rendre du
     * react-native, ce que ce harnais ne fait pas à dessein (frontière A223).
     * *Une limite écrite se contourne quand il faut ; une limite tue se
     * découvre en recette.*
     */
    const s = cadre();
    const debut = s.indexOf('const quitter = useCallback(');
    expect(debut).toBeGreaterThan(-1);
    const corps = s.slice(debut, s.indexOf('}, [draft.statutDOrigine, t]);', debut));

    const ouEstLAlerte = corps.indexOf('Alert.alert(');
    // **Le geste a changé de nature en recette** : c'était `dismissAll()`, c'est
    // maintenant un `replace` vers une destination connue. La fiche suit le
    // GESTE, pas son ancien nom — *une fiche qui épingle une implémentation
    // rougit à la première correction, et on apprend à la désarmer.*
    const ouEstLeGeste = corps.indexOf('router.replace');
    const ouEstLeBouton = corps.indexOf('onPress:');
    expect(ouEstLAlerte).toBeGreaterThan(-1);
    expect(ouEstLeBouton).toBeGreaterThan(-1);
    // La confirmation ouvre le geste…
    expect(ouEstLAlerte).toBeLessThan(ouEstLeGeste);
    // …et la fermeture n'est atteignable que par un bouton de l'alerte.
    expect(ouEstLeBouton).toBeLessThan(ouEstLeGeste);
    // Les deux issues existent, et « rester » est celle qu'on annule.
    expect(corps).toContain("t('quitter.titre')");
    expect(corps).toContain("style: 'cancel'");
    expect(corps).toContain("style: 'destructive'");
  });

  it('elle NE DÉTRUIT RIEN — ni le brouillon local, ni la copie serveur', () => {
    // *Une sortie qui détruit se paie une fois, en silence, et sans deuxième
    // chance.* Le seuil sait déjà proposer « Reprendre / Recommencer ».
    const s = cadre();
    expect(s).not.toContain('clearPublishDraft');
    expect(s).not.toContain('supprimerLeBrouillon');
    expect(s).not.toContain('remplacerLeBrouillon');
  });

  it('ELLE SORT PAR UNE SEULE NAVIGATION — pas une fermeture suivie d’un retour', () => {
    /**
     * **CORRIGÉ EN RECETTE, SUR L'APPAREIL.** Mon premier jet faisait
     * `router.dismissAll()` puis `revenir()`. Les logs de Metro, surveillés
     * pendant la recette, ont rendu :
     *
     *   `The action 'GO_BACK' was not handled by any navigator`
     *
     * *Deux gestes de navigation dans la même frappe ne se lisent pas l'un
     * l'autre* : `canGoBack()` est lu sur un état que `dismissAll()` vient de
     * changer, et il répond sur l'état d'avant. Et `dismissAll()` seule n'est
     * pas la sortie — la doc dit *« Returns to the first screen of the closest
     * stack »*, donc elle ramène à l'étape 1.
     *
     * *Une sortie qui ne peut pas échouer vaut mieux qu'une sortie élégante.*
     */
    const s = cadre();
    expect(s).not.toContain('router.dismissAll()');
    expect(s).not.toContain('revenir()');
    expect(s).not.toContain('router.back()');
    // Une seule navigation, et c'est un `replace` : *un repli ne laisse pas
    // d'entrée fantôme derrière lui* (D193).
    const debut = s.indexOf('onPress:');
    const corps = s.slice(debut, s.indexOf('},', s.indexOf('router.replace', debut)));
    expect(corps.match(/router\.replace/g)?.length).toBe(2);
    expect(corps).not.toContain('router.push');
  });

  it('…et la destination se DÉDUIT de ce qu’on a déjà', () => {
    // Plutôt que de se faire passer en paramètre par six écrans : on modifiait
    // un trajet → sa fiche ; on en créait un → l'onglet Publier.
    const s = cadre();
    expect(s).toContain("router.replace({ pathname: '/trip/[id]', params: { id: draft.tripId } })");
    expect(s).toContain("router.replace('/(tabs)/publish')");
    // La fiche n'est visée QUE si l'on modifiait, et qu'on a l'identifiant.
    expect(s).toContain('if (misAJour && draft.tripId !== null)');
  });

  it('la phrase dépend d’où l’on vient, par la MÊME règle que le message de fin', () => {
    // *Une distinction qui sert deux écrans mérite un domicile, pas deux tests.*
    const s = cadre();
    expect(s).toContain("finDuParcours(draft.statutDOrigine) === 'misAJour'");
    expect(s).toContain("t(misAJour ? 'quitter.corpsModification' : 'quitter.corpsCreation')");
  });

  it('la cible fait 44 pt, comme tout geste du dépôt (D105)', () => {
    expect(lire(CADRE)).toContain('sortie: { minWidth: 44, minHeight: 44');
  });

  it.each(['fr', 'en'] as const)('%s : les six textes de la sortie existent', (locale) => {
    const d = JSON.parse(lire(`apps/mobile/messages/${locale}/publish.json`)).quitter;
    for (const cle of ['titre', 'corpsCreation', 'corpsModification', 'rester', 'confirmer', 'nomAccessible']) {
      expect(typeof d[cle]).toBe('string');
      expect(String(d[cle]).trim().length).toBeGreaterThan(0);
    }
    // Les deux corps DISENT ce qui se passe, et ils ne disent pas la même chose.
    expect(String(d.corpsCreation)).not.toBe(String(d.corpsModification));
    const [publie, garde] = locale === 'fr' ? ['publié', 'reste'] : ['published', 'stays'];
    expect(String(d.corpsCreation).toLowerCase()).toContain(publie);
    expect(String(d.corpsModification).toLowerCase()).toContain(garde);
  });
});
