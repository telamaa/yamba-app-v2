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
  jePeuxModifier,
  repriseDuTrajet,
} from './publish-reverse';

const RACINE = join(__dirname, '../../../..');
const lire = (p: string) => readFileSync(join(RACINE, p), 'utf-8');
/** *On vise un usage, jamais une orthographe* — payé dix fois ce mois-ci. */
const nu = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/^[ \t]*\/\/.*$/gm, ' ');

const FICHE = 'apps/mobile/src/app/trip/[id].tsx';
const LISTE = 'apps/mobile/src/app/trips/mine.tsx';
const SEUIL = 'apps/mobile/src/app/(tabs)/publish.tsx';
const REVERSE = 'apps/mobile/src/lib/publish-reverse.ts';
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
    const review = nu(lire('apps/mobile/src/app/publish-trip/review.tsx'));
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
      const s = nu(lire(chemin));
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
      [...nu(readFileSync(f, 'utf8')).matchAll(/'\/publish-trip'/g)].map(() => f.slice(RACINE.length + 1))
    );
    expect(litteraux).toHaveLength(9);
    // La constante en est un : les HUIT autres sont la dette.
    expect(litteraux.filter((f) => f.endsWith('publish-reverse.ts'))).toHaveLength(1);
  });

  it('le SEUIL consomme la même fonction (il avait son propre appel)', () => {
    const s = nu(lire(SEUIL));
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
    const s = nu(lire(REVERSE));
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
    const s = nu(lire(LISTE));
    const debut = s.indexOf('offreDeGestion(trajet)');
    expect(debut).toBeGreaterThan(-1);
    const bloc = s.slice(debut, s.indexOf('</Bouton>', debut) > -1 ? s.indexOf('</Bouton>', debut) : debut + 300);
    expect(bloc).toContain("t('actions.gerer')");
    expect(bloc).not.toContain('principal');
  });
});

/* ══ ⑤ LA FICHE NE PROMET RIEN QU'ELLE NE PUISSE TENIR ══════════════════ */

describe('la fiche du trajet', () => {
  const fiche = () => nu(lire(FICHE));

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
    const api = nu(lire('apps/mobile/src/lib/api/publish.api.ts'));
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
