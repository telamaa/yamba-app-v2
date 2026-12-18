/**
 * republier-un-trajet.spec.ts — republier, et non dupliquer (R32.4, D294)
 * ========================================================================
 * Frontière A223 : aucun rendu, aucun module natif. Trois natures :
 *
 *   ① la **règle** — ce que la republication vide, et surtout **tout ce
 *      qu'elle garde** : c'est la valeur du geste, et c'est la fiche la plus
 *      utile du lot (le site, lui, perd 22 champs sur 52) ;
 *   ② l'**offre** — le droit vient du serveur, la section décide de l'endroit ;
 *   ③ les **branchements** — l'écran appelle les deux règles, avec UN instant.
 *
 * **La fiche qui compte est ① b)** : elle compare le brouillon republié au
 * brouillon relu champ par champ et exige que **seules** les sept clés
 * déclarées diffèrent. Vider le prix ou les lieux « au passage » la rougit —
 * ce qui est exactement le défaut qu'on reproche au site.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { offreDeRepublication, trajetDeLApi, type TrajetDeLaListe } from './mes-trajets';
import {
  CHAMPS_VIDES_A_LA_REPUBLICATION,
  ROUTE_DU_TUNNEL,
  brouillonDepuisLeTrajet,
  finDuParcours,
  republicationDuTrajet,
} from './publish-reverse';
import { sectionDuTrajet } from './sections-de-trajets';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const RACINE = join(__dirname, '../../../..');
const lire = (p: string) => readFileSync(join(RACINE, p), 'utf-8');
/** *On vise un usage, jamais une orthographe.* */

const LISTE = 'apps/mobile/src/app/trips/mine.tsx';
const REVERSE = 'apps/mobile/src/lib/publish-reverse.ts';
const REGLES = 'apps/mobile/src/lib/mes-trajets.ts';

/**
 * Un trajet **complet**, tel que `GET /trips/my` le sert — relevé sur l'API
 * VIVANTE le 12/12/2026 (74 champs servis ; on garde ceux que le lecteur lit).
 *
 * Il porte délibérément un prix, une capacité, les deux forfaits, une famille
 * en surcharge et **un lieu de chaque côté** : ce sont les champs que le
 * « dupliquer » du site laisse tomber, et qu'une republication doit garder.
 */
const TRAJET = {
  id: '6a5c1c8d1bd1efcc980fe7ce',
  status: 'COMPLETED',
  transportMode: 'PLANE',
  flightType: 'DIRECT',
  flightLayoverCities: ['Casablanca'],
  originCity: 'Paris',
  originCountry: 'France',
  originCountryCode: 'FR',
  originLabel: 'Paris, France',
  originPlaceId: 'place-cdg',
  originLat: 48.86,
  originLng: 2.35,
  destinationCity: 'Brazzaville',
  destinationCountry: 'Congo',
  destinationCountryCode: 'CG',
  destinationLabel: 'Brazzaville, Congo',
  destinationPlaceId: 'place-bzv',
  destinationLat: -4.26,
  destinationLng: 15.28,
  departureDateLocal: '2026-11-23',
  departureTimeLocal: '08:40',
  arrivalDateLocal: '2026-11-23',
  arrivalTimeLocal: '15:10',
  travelReference: 'AF879',
  pricePerKgCents: 1150,
  capacityKg: 23,
  checkedBag23PriceCents: 23000,
  cabinBag12PriceCents: null,
  familyConditions: [
    { familyKey: 'ELECTRONICS_DEVICES', mode: 'SURCHARGE', surchargePct: 25 },
    { familyKey: 'FOOD_DRY_SEALED', mode: 'REFUSE', surchargePct: null },
  ],
  pickupLocations: [
    { kind: 'AIRPORT', label: 'CDG', details: 'Terminal 2E', flexibility: 'EXACT', city: 'Paris' },
  ],
  deliveryLocations: [
    { kind: 'AIRPORT', label: 'BZV', details: "Hall d'arrivée", flexibility: 'EXACT' },
  ],
  handDeliveryOnly: true,
  instantBooking: true,
  notes: 'Je pars du T2E, dépôt la veille possible.',
  allowedActions: ['view', 'duplicate', 'archive'],
};

/* ══ ① LA RÈGLE ═══════════════════════════════════════════════════════════ */

describe('republicationDuTrajet — un trajet NEUF, et tout le reste gardé', () => {
  /**
   * **LE PIÈGE DU LOT, ET IL COÛTERAIT LE TRAJET D'ORIGINE.**
   *
   * Le tunnel choisit son verbe sur ce seul champ : `draft.tripId === null` →
   * `POST /trips`, sinon `PUT /trips/:id`. Republier en gardant le `tripId`
   * **écraserait le trajet qu'on voulait copier**, dates vidées.
   */
  it('ne porte AUCUN identifiant : l’envoi sera un POST', () => {
    expect(republicationDuTrajet(TRAJET).brouillon.tripId).toBeNull();
    // Et le lecteur ordinaire, lui, le porte : c'est bien la republication qui
    // l'enlève, pas le lecteur qui l'aurait oublié.
    expect(brouillonDepuisLeTrajet(TRAJET).tripId).toBe(TRAJET.id);
  });

  /**
   * **L'ÉCRAN DE FIN NE DOIT PAS MENTIR.** `finDuParcours` lit
   * `statutDOrigine` : le garder annoncerait « Trajet mis à jour » à qui vient
   * d'en publier un neuf.
   */
  it('n’emporte pas le statut d’origine : la fin dira « publié »', () => {
    const { brouillon } = republicationDuTrajet(TRAJET);
    expect(brouillon.statutDOrigine).toBeNull();
    expect(finDuParcours(brouillon.statutDOrigine)).toBe('publie');
    // Depuis un trajet EN LIGNE aussi — c'est le cas où la confusion coûterait.
    expect(
      finDuParcours(republicationDuTrajet({ ...TRAJET, status: 'PUBLISHED' }).brouillon.statutDOrigine)
    ).toBe('publie');
  });

  it('vide les quatre dates : un trajet neuf a les siennes', () => {
    const { brouillon } = republicationDuTrajet(TRAJET);
    expect(brouillon.dateDepart).toBeNull();
    expect(brouillon.heureDepart).toBe('');
    expect(brouillon.dateArrivee).toBeNull();
    expect(brouillon.heureArrivee).toBe('');
  });

  /**
   * **LA RÉFÉRENCE PART AUSSI, et ce n'est pas du zèle.** Un numéro de vol
   * appartient à UN vol, et la vérification du billet (D129) compare la pièce
   * au trajet : traîner l'ancienne référence ferait refuser le billet suivant
   * pour `DATES_MISMATCH`.
   */
  it('vide la référence du billet', () => {
    expect(brouillonDepuisLeTrajet(TRAJET).reference).toBe('AF879');
    expect(republicationDuTrajet(TRAJET).brouillon.reference).toBe('');
  });

  it('n’emporte aucun billet : ses documents sont attachés côté serveur', () => {
    expect(republicationDuTrajet(TRAJET).brouillon.billet).toBeNull();
  });

  /**
   * **LA FICHE QUI GARDE LA VALEUR DU GESTE.**
   *
   * On ne liste pas « ce qui doit revenir » (on en oublierait), on exige que
   * **seules** les sept clés déclarées diffèrent du brouillon relu. Vider le
   * prix, la capacité, les familles ou les lieux « au passage » rougit ici —
   * et c'est précisément le défaut qu'on reproche au « dupliquer » du site, qui
   * recopie 22 champs sur 52.
   */
  it('ne change RIEN d’autre que les sept champs déclarés', () => {
    const relu = brouillonDepuisLeTrajet(TRAJET) as Record<string, unknown>;
    const republie = republicationDuTrajet(TRAJET).brouillon as Record<string, unknown>;

    const differents = Object.keys(relu).filter(
      (cle) => JSON.stringify(relu[cle]) !== JSON.stringify(republie[cle])
    );
    expect(differents.sort()).toEqual([...CHAMPS_VIDES_A_LA_REPUBLICATION].sort());

    // Les clés sont les MÊMES des deux côtés : une republication ne doit ni
    // ajouter ni retirer de champ au brouillon que six écrans savent remplir.
    expect(Object.keys(republie).sort()).toEqual(Object.keys(relu).sort());
  });

  /**
   * Et les champs qui font la valeur du geste, nommés UN PAR UN : la fiche
   * ci-dessus est structurelle, celle-ci se lit en six mois sans rien dérouler.
   */
  it('garde le prix, la capacité, les forfaits, les familles et les lieux', () => {
    const { brouillon } = republicationDuTrajet(TRAJET);
    expect(brouillon.prixParKiloEur).toBe(11.5);
    expect(brouillon.capaciteKg).toBe(23);
    expect(brouillon.forfaitSouteEur).toBe(230);
    expect(brouillon.familles.ELECTRONICS_DEVICES).toEqual({ mode: 'SURCHARGE', surchargePct: 25 });
    expect(brouillon.familles.FOOD_DRY_SEALED.mode).toBe('REFUSE');
    expect(brouillon.lieuxRemise.some((lieu) => lieu.actif && lieu.details === 'Terminal 2E')).toBe(
      true
    );
    expect(brouillon.lieuxLivraison.some((lieu) => lieu.actif)).toBe(true);
    expect(brouillon.mode).toBe('PLANE');
    expect(brouillon.escales).toBe('Casablanca');
    expect(brouillon.depart?.ville).toBe('Paris');
    expect(brouillon.arrivee?.ville).toBe('Brazzaville');
    expect(brouillon.remiseEnMainPropre).toBe(true);
    expect(brouillon.reservationInstantanee).toBe(true);
    expect(brouillon.notes).toBe('Je pars du T2E, dépôt la veille possible.');
  });

  it('mène au tunnel, et le tunnel n’a qu’une porte', () => {
    expect(republicationDuTrajet(TRAJET).route).toBe(ROUTE_DU_TUNNEL);
    expect(ROUTE_DU_TUNNEL).toBe('/publish-trip');
  });

  /**
   * **LECTURE DÉFENSIVE DE BOUT EN BOUT** : la base contient des trajets écrits
   * par le site, par d'anciennes versions et par des seeds. *Un brouillon à
   * demi relu vaut mieux qu'un écran blanc.*
   */
  it.each([
    ['un objet vide', {}],
    ['null', null],
    ['une chaîne', 'trajet'],
    ['des types surprenants', { id: 42, status: [], pricePerKgCents: 'cher', pickupLocations: {} }],
  ])('ne jette pas sur %s', (_quoi, brut) => {
    const { brouillon } = republicationDuTrajet(brut);
    expect(brouillon.tripId).toBeNull();
    expect(brouillon.dateDepart).toBeNull();
    expect(brouillon.reference).toBe('');
  });

  /**
   * *Une liste qu'on ne peut pas interroger est un commentaire* (D110) : les
   * sept champs sont DÉCLARÉS, pas enfouis dans le corps de la fonction.
   */
  it('les sept champs vidés sont nommés, et ce sont les bons', () => {
    expect([...CHAMPS_VIDES_A_LA_REPUBLICATION]).toEqual([
      'tripId',
      'statutDOrigine',
      'dateDepart',
      'heureDepart',
      'dateArrivee',
      'heureArrivee',
      'reference',
    ]);
  });
});

/* ══ ② L'OFFRE ════════════════════════════════════════════════════════════ */

const PASSE = new Date('2026-12-12T10:00:00Z');

function ligne(brut: Record<string, unknown>): TrajetDeLaListe {
  const trajet = trajetDeLApi(brut);
  if (trajet === null) throw new Error('fixture illisible');
  return trajet;
}

describe('offreDeRepublication — le droit du serveur, la place du passé', () => {
  /**
   * **LE DROIT VIENT DU SERVEUR, ET IL ÉTAIT DÉJÀ PORTÉ.** `duplicate` est
   * légal depuis tous les statuts (`from: ALL_STATUSES`, aucune garde) et servi
   * dans `allowedActions` — il était même déjà déclaré dans `ActionTrajet`,
   * **seule occurrence dans toute l'app** : le droit était là, pas le geste.
   */
  it('refuse quand le serveur ne sert pas `duplicate`', () => {
    expect(
      offreDeRepublication(ligne({ ...TRAJET, allowedActions: ['view', 'archive'] }), PASSE)
    ).toBe(false);
    expect(offreDeRepublication(ligne({ ...TRAJET, allowedActions: [] }), PASSE)).toBe(false);
  });

  /**
   * **LA SECTION DÉCIDE DE L'ENDROIT**, et c'est la règle partagée à l'octet
   * avec le site (D238). *Republier est le geste d'un trajet qui appartient au
   * passé ; un trajet à venir n'a pas besoin d'être republié, il a besoin
   * d'être géré.*
   */
  it.each([
    ['COMPLETED', 'COMPLETED', '2026-11-23', true],
    ['ARCHIVED', 'ARCHIVED', '2026-11-23', true],
    ['CANCELLED', 'CANCELLED', '2026-11-23', true],
    ['PUBLISHED déjà PARTI', 'PUBLISHED', '2026-11-23', true],
    ['PUBLISHED à VENIR', 'PUBLISHED', '2026-12-24', false],
    ['PAUSED', 'PAUSED', '2026-11-23', false],
    ['DRAFT', 'DRAFT', '2026-11-23', false],
  ])('%s → %s', (_quoi, status, departureDateLocal, attendu) => {
    const trajet = ligne({ ...TRAJET, status, departureDateLocal });
    expect(offreDeRepublication(trajet, PASSE)).toBe(attendu);
    // Et elle dit la MÊME chose que la section : une seule règle, deux lecteurs.
    expect(sectionDuTrajet(trajet, PASSE) === 'passes').toBe(
      attendu || !trajet.actions.includes('duplicate')
    );
  });

  /**
   * **LES BROUILLONS SONT EXCLUS SANS CLAUSE**, et c'est délibéré : un `DRAFT`
   * va dans « À finaliser », jamais dans « Passés ». *Une condition qu'une règle
   * existante couvre déjà ne se réécrit pas* — et une clause de plus serait une
   * seconde vérité à maintenir.
   */
  it('n’écrit aucune condition de statut : elle lit la section', () => {
    const source = sansCommentaires(lire(REGLES));
    const debut = source.indexOf('export function offreDeRepublication');
    expect(debut).toBeGreaterThanOrEqual(0);
    const corps = source.slice(debut, source.indexOf('\n}', debut));
    expect(corps).toContain("sectionDuTrajet(trajet, maintenant) === 'passes'");
    expect(corps).toContain("peut(trajet, 'duplicate')");
    // Aucun statut recopié dans le corps : la section les connaît déjà.
    expect(corps).not.toMatch(/'(DRAFT|PUBLISHED|PAUSED|COMPLETED|CANCELLED|ARCHIVED)'/);
  });

  /**
   * **L'INSTANT EST PASSÉ, JAMAIS LU** — A199, le déterminisme : deux trajets
   * de la même page ne se jugent pas à deux moments différents, et deux règles
   * appliquées au même trajet non plus.
   */
  it('ne lit pas l’horloge elle-même', () => {
    const source = sansCommentaires(lire(REGLES));
    const debut = source.indexOf('export function offreDeRepublication');
    const corps = source.slice(debut, source.indexOf('\n}', debut));
    expect(corps).not.toContain('new Date(');
    expect(corps).not.toContain('Date.now(');
  });
});

/* ══ ③ LES BRANCHEMENTS ═══════════════════════════════════════════════════ */

describe('l’écran agit, la règle décide', () => {
  const ECRAN = sansCommentaires(lire(LISTE));

  it('la liste appelle les deux règles, avec l’instant de l’écran', () => {
    expect(ECRAN).toContain('offreDeRepublication(trajet, maintenant)');
    expect(ECRAN).toContain('republicationDuTrajet(trajet)');
    expect(ECRAN).toContain("from '@/lib/mes-trajets'");
  });

  /**
   * **UN SEUL INSTANT POUR TOUT L'ÉCRAN.** Sans quoi une carte peut être rangée
   * dans « Passés » par le groupement et se voir refuser l'offre qui
   * n'appartient qu'à cette section.
   */
  it('ne construit qu’UNE horloge', () => {
    expect([...ECRAN.matchAll(/new Date\(\)/g)]).toHaveLength(1);
    expect(ECRAN).toContain('const maintenant = new Date();');
  });

  /**
   * *Une fonction pure qui DÉCIDE, un écran qui AGIT* — et la route n'a qu'un
   * domicile (D282 1G) : l'écran ne doit pas écrire `/publish-trip` lui-même.
   */
  it('l’écran ne connaît pas la route du tunnel', () => {
    const debut = ECRAN.indexOf('const republier');
    expect(debut).toBeGreaterThanOrEqual(0);
    const corps = ECRAN.slice(debut, ECRAN.indexOf('}, []);', debut));
    expect(corps).toContain('reprise.route');
    expect(corps).not.toContain("'/publish-trip'");
  });

  it('le bouton n’est PAS l’action mise en avant de la carte', () => {
    // *UNE action par carte* (D282 1H) : la republication est seconde, à côté
    // de « Gérer » et « Voir », et ne touche pas `actionMiseEnAvant`.
    const debut = ECRAN.indexOf("offreDeRepublication(trajet, maintenant)");
    // *`slice(indexOf(x), …)` avec un `indexOf` à -1 rend une chaîne qui passe
    // tous les `not.toContain`* (D98) — l'ancre se prouve.
    expect(debut).toBeGreaterThanOrEqual(0);
    const bloc = ECRAN.slice(debut, debut + 200);
    expect(bloc).toContain("t('actions.republier')");
    expect(bloc).not.toContain('principal');
  });

  it.each(['fr', 'en'])('%s : le libellé existe', (langue) => {
    const dico = JSON.parse(lire(`apps/mobile/messages/${langue}/myTrips.json`));
    expect(typeof dico.actions.republier).toBe('string');
    expect(dico.actions.republier.length).toBeGreaterThan(3);
  });

  /**
   * **AUCUNE PHRASE DANS LES MODULES DE RÈGLE** : les deux fichiers décident,
   * ils ne parlent pas. *Un module qui recopie une phrase est un dictionnaire
   * clandestin.*
   */
  it.each([REVERSE, REGLES])('%s ne porte aucune phrase', (chemin) => {
    const source = sansCommentaires(lire(chemin));
    const chaines = [...source.matchAll(/'([^'\n]{4,})'/g)].map((m) => m[1]);
    expect(chaines.length).toBeGreaterThan(0);
    expect(chaines.filter((c) => c.includes(' '))).toEqual([]);
  });

  /**
   * **LE MODULE PARTAGÉ N'EST PAS TOUCHÉ.** `sections-de-trajets.ts` est
   * dupliqué à l'octet avec le site : y ajouter l'offre de republication
   * l'aurait fait diverger d'un caractère.
   */
  it('n’ajoute rien au module partagé avec le site', () => {
    const partage = lire('apps/mobile/src/lib/sections-de-trajets.ts');
    expect(partage).not.toContain('republi');
    expect(partage).toBe(lire('apps/user-ui/src/lib/sections-de-trajets.ts'));
  });
});
