/**
 * publish-reverse.ts — relire un brouillon SERVEUR dans le tunnel.
 * =================================================================
 * D111 quater. Le brouillon de publication vivait en mémoire de processus :
 * l'app tuée, le trajet était perdu. Pour un Voyageur qui commence sa saisie
 * à l'aéroport et embarque, c'est le pire moment pour tout reperdre.
 *
 * Le serveur sait enregistrer un trajet `DRAFT` depuis toujours (c'est le
 * bouton « Brouillon » du site) : ce fichier fait le chemin INVERSE de
 * `publish-payload.ts` — du trajet rendu par `GET /trips/my` au brouillon
 * que les six écrans savent remplir.
 *
 * ZÉRO IMPORT RÉSEAU, et une lecture DÉFENSIVE de bout en bout : la réponse
 * vient d'une base où des trajets ont été écrits par le site, par des
 * versions antérieures de l'app, et par des seeds. Tout champ peut manquer,
 * tout type peut surprendre — un brouillon à demi relu vaut mieux qu'un
 * écran blanc.
 */
import {
  FAMILLES,
  SOUS_TYPES,
  SURCHARGE_PAR_DEFAUT,
  famillesParDefaut,
  lieuxParDefaut,
  type ConditionFamille,
  type LieuBrouillon,
  type LocationFlexibility,
  type LocationKind,
  type ParcelFamily,
  type PublishDraft,
  type SousType,
  type TransportMode,
} from '@/lib/publish-trip';

/**
 * Un trajet tel que l'API le rend : rien n'est garanti.
 *
 * **R32.4 (D294) — et les trois PORTES prennent `unknown`, pas ce type.** Il
 * dit « rien n'est garanti » tout en garantissant un objet non nul, ce qui
 * rendait la garde d'entrée *inatteignable depuis une fiche* — et la donnée
 * arrive d'un `response.json() as T`, qui ne garantit rien du tout. Le type
 * reste la DOCUMENTATION de la forme attendue ; les entrées, elles, acceptent
 * ce que le réseau peut rendre. *Un type qui promet plus que sa source rend la
 * garde impossible à éprouver.*
 */
export type TrajetRelu = Record<string, unknown>;

/* ── Lectures défensives ──────────────────────────────────────────────── */

function texte(valeur: unknown): string {
  return typeof valeur === 'string' ? valeur : '';
}

function texteOuNull(valeur: unknown): string | null {
  return typeof valeur === 'string' && valeur.trim().length > 0 ? valeur : null;
}

function nombreOuNull(valeur: unknown): number | null {
  return typeof valeur === 'number' && Number.isFinite(valeur) ? valeur : null;
}

/** Des cents en euros — la division ne doit pas rouvrir des 9.500000000001. */
function eurosDepuisCents(valeur: unknown): number | null {
  const cents = nombreOuNull(valeur);
  if (cents === null || cents <= 0) return null;
  return Math.round(cents) / 100;
}

function liste(valeur: unknown): unknown[] {
  return Array.isArray(valeur) ? valeur : [];
}

function objet(valeur: unknown): Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null ? (valeur as Record<string, unknown>) : {};
}

/* ── Pièces ───────────────────────────────────────────────────────────── */

function modeRelu(valeur: unknown): TransportMode | null {
  return valeur === 'PLANE' || valeur === 'TRAIN' || valeur === 'CAR' ? valeur : null;
}

/**
 * Le sous-type vit dans TROIS champs côté serveur ; on lit celui du mode, et
 * on vérifie qu'il appartient bien à ce mode. Un `flightType` traîné sur un
 * trajet en voiture (brouillon modifié, ancienne version) est ignoré plutôt
 * que recopié.
 */
function sousTypeRelu(trajet: TrajetRelu, mode: TransportMode | null): SousType | null {
  if (mode === null) return null;
  const brut =
    mode === 'PLANE'
      ? trajet.flightType
      : mode === 'TRAIN'
        ? trajet.trainTripType
        : trajet.carTripFlexibility;
  const valeur = texte(brut) as SousType;
  return SOUS_TYPES[mode].includes(valeur) ? valeur : null;
}

/** Les villes traversées, telles qu'on les a saisies : séparées par une virgule. */
function escalesRelues(trajet: TrajetRelu, mode: TransportMode | null): string {
  const champ = mode === 'TRAIN' ? trajet.trainStopCities : trajet.flightLayoverCities;
  return liste(champ)
    .filter((ville): ville is string => typeof ville === 'string' && ville.trim().length > 0)
    .join(', ');
}

function villeRelue(trajet: TrajetRelu, prefixe: 'origin' | 'destination') {
  const ville = texte(trajet[`${prefixe}City`]);
  if (ville.trim().length === 0) return null;
  const pays = texte(trajet[`${prefixe}Country`]);
  const libelle = texteOuNull(trajet[`${prefixe}Label`]);
  return {
    ville,
    pays,
    libelle: libelle ?? (pays.length > 0 ? `${ville}, ${pays}` : ville),
    placeId: texte(trajet[`${prefixe}PlaceId`]),
    countryCode: texteOuNull(trajet[`${prefixe}CountryCode`]),
    lat: nombreOuNull(trajet[`${prefixe}Lat`]),
    lng: nombreOuNull(trajet[`${prefixe}Lng`]),
  };
}

/**
 * Les familles : le serveur ne garde que les ÉCARTS (une liste vide veut dire
 * « tout accepté »). On repart donc de huit familles acceptées et on applique
 * ce qui diverge — l'exact inverse de `famillesPourLApi`.
 */
function famillesRelues(valeur: unknown): Record<ParcelFamily, ConditionFamille> {
  const familles = famillesParDefaut();
  for (const brute of liste(valeur)) {
    const condition = objet(brute);
    const cle = texte(condition.familyKey) as ParcelFamily;
    if (!FAMILLES.includes(cle)) continue;
    const mode = texte(condition.mode);
    if (mode === 'REFUSE') {
      familles[cle] = { mode: 'REFUSE', surchargePct: SURCHARGE_PAR_DEFAUT };
    } else if (mode === 'SURCHARGE') {
      familles[cle] = {
        mode: 'SURCHARGE',
        surchargePct: nombreOuNull(condition.surchargePct) ?? SURCHARGE_PAR_DEFAUT,
      };
    }
  }
  return familles;
}

/**
 * Les lieux : le serveur ne garde que les lieux ACTIFS, l'écran a besoin des
 * cartes ÉTEINTES aussi (c'est ce qui permet d'en rallumer une d'un geste).
 *
 * On repart donc des cartes par défaut du mode, on allume celles que le
 * serveur connaît et on leur rend leurs précisions ; une carte inconnue du
 * jeu par défaut (un aéroport sur un trajet en voiture, saisi depuis le
 * site) est AJOUTÉE plutôt qu'ignorée — perdre un lieu que le Voyageur a
 * saisi serait pire qu'afficher une carte inattendue.
 */
export function lieuxRelus(valeur: unknown, mode: TransportMode | null): LieuBrouillon[] {
  const cartes = mode === null ? [] : lieuxParDefaut(mode).map((lieu) => ({ ...lieu, actif: false }));

  for (const brut of liste(valeur)) {
    const lieu = objet(brut);
    const kind = texte(lieu.kind) as LocationKind;
    if (kind !== 'AIRPORT' && kind !== 'TRAIN_STATION' && kind !== 'CITY_AREA') continue;

    const flexibilite = texte(lieu.flexibility) as LocationFlexibility;
    const rempli: LieuBrouillon = {
      kind,
      actif: true,
      // D232 (3c) — le nom suit le lieu quand on INVERSE le trajet : un lieu de
      // remise à Paris devient un lieu de livraison à Paris, même terminal.
      label: texte(lieu.label),
      details: texte(lieu.details),
      // D233 (3d) — l'adresse suit le lieu quand on INVERSE le trajet : même
      // gare, même terminal, autre sens. Ce qui manque reste `null` : *ce que
      // le client ne sait pas, il ne l'invente pas.*
      placeId: texte(lieu.placeId) || null,
      addressLine: texte(lieu.addressLine) || null,
      city: texte(lieu.city) || null,
      lat: nombreOuNull(lieu.lat),
      lng: nombreOuNull(lieu.lng),
      flexibility:
        flexibilite === 'EXACT' || flexibilite === 'RADIUS' || flexibilite === 'CITY_WIDE'
          ? flexibilite
          : 'EXACT',
      radiusKm: nombreOuNull(lieu.radiusKm),
    };

    const existante = cartes.findIndex((carte) => carte.kind === kind);
    if (existante === -1) cartes.push(rempli);
    else cartes[existante] = rempli;
  }

  return cartes;
}

/* ── Le brouillon complet ─────────────────────────────────────────────── */

/**
 * Un trajet `DRAFT` relu en brouillon de tunnel.
 *
 * CE QUI NE REVIENT PAS : le billet (`billet`). Ses documents sont déjà
 * attachés au trajet côté serveur — les re-téléverser en créerait des
 * doublons. La RÉFÉRENCE, elle, revient : c'est un texte du trajet.
 */
export function brouillonDepuisLeTrajet(brut: unknown): PublishDraft {
  /**
   * **LA LECTURE DÉFENSIVE COMMENCE À LA PORTE** (trouvé en écrivant la fiche
   * de R32.4, D294). L'en-tête de ce fichier promet une lecture défensive « de
   * bout en bout », et chaque CHAMP l'était — mais pas le trajet lui-même :
   * `brouillonDepuisLeTrajet(null)` jetait sur `trajet.transportMode`.
   *
   * Aucun appelant ne pouvait le faire aujourd'hui (le type l'interdit, et les
   * trois écrans gardent déjà leur valeur), donc ce n'était pas un défaut vu.
   * Mais la donnée vient d'un `response.json() as T` : *une promesse de lecture
   * défensive qui s'arrête au premier champ n'en est pas une.*
   */
  const trajet = objet(brut);
  const mode = modeRelu(trajet.transportMode);

  return {
    tripId: texteOuNull(trajet.id),
    // R25.5 / D283 — d'où l'on vient, pour savoir quoi annoncer à l'arrivée.
    statutDOrigine: texteOuNull(trajet.status),

    mode,
    sousType: sousTypeRelu(trajet, mode),
    escales: escalesRelues(trajet, mode),

    depart: villeRelue(trajet, 'origin'),
    arrivee: villeRelue(trajet, 'destination'),

    // Les dates LOCALES du serveur sont des chaînes « yyyy-mm-dd » : on les
    // relit telles quelles. Absentes, elles restent nulles plutôt que d'être
    // déduites de `departureAt`, qui est un instant UTC — en déduire un jour
    // local décalerait d'une journée près de minuit, et publier un trajet à
    // la mauvaise date est pire que redemander la date.
    dateDepart: texteOuNull(trajet.departureDateLocal),
    heureDepart: texte(trajet.departureTimeLocal),
    dateArrivee: texteOuNull(trajet.arrivalDateLocal),
    heureArrivee: texte(trajet.arrivalTimeLocal),

    reference: texte(trajet.travelReference),
    billet: null,

    prixParKiloEur: eurosDepuisCents(trajet.pricePerKgCents),
    capaciteKg: nombreOuNull(trajet.capacityKg),
    forfaitSouteEur: eurosDepuisCents(trajet.checkedBag23PriceCents),
    forfaitCabineEur: eurosDepuisCents(trajet.cabinBag12PriceCents),
    familles: famillesRelues(trajet.familyConditions),

    lieuxRemise: lieuxRelus(trajet.pickupLocations, mode),
    lieuxLivraison: lieuxRelus(trajet.deliveryLocations, mode),

    remiseEnMainPropre: trajet.handDeliveryOnly === true,
    reservationInstantanee: trajet.instantBooking === true,
    notes: texte(trajet.notes),
  };
}

/** Ce qu'on montre d'un brouillon sur l'écran de seuil, sans rien inventer. */
export function resumeDuBrouillon(trajet: TrajetRelu): { depart: string; arrivee: string } | null {
  const depart = texte(trajet.originCity).trim();
  const arrivee = texte(trajet.destinationCity).trim();
  if (depart.length === 0 || arrivee.length === 0) return null;
  return { depart, arrivee };
}

/* ══ R25.2 / D282 — reprendre un trajet dans le tunnel ═══════════════════ */

/**
 * **LA ROUTE DU TUNNEL N'A QU'UN DOMICILE.**
 *
 * Trois écrans mènent au tunnel de publication avec un brouillon relu : le
 * seuil (`(tabs)/publish.tsx`), la liste (`trips/mine.tsx`) et désormais la
 * fiche du trajet. Ce qui se recopierait n'est pas du code — deux lignes — mais
 * une **décision** : *quelle route pousser après avoir posé le brouillon.* Une
 * quatrième copie choisirait peut-être `/publish-trip/review`, et deux portes
 * mèneraient au même tunnel par deux marches différentes.
 */
export const ROUTE_DU_TUNNEL = '/publish-trip';

/**
 * **Reprendre un trajet : ce qu'il faut poser, et où aller.**
 *
 * ── POURQUOI ELLE REND AU LIEU D'AGIR ───────────────────────────────────────
 * La première rédaction de D282 annonçait un `reprendreLeTrajet(trajet)` qui
 * aurait posé le brouillon et poussé la route. **Impossible ici** : ce module
 * est PUR (frontière A223, il a sa fiche), et agir demanderait le magasin de
 * brouillon et `expo-router` — deux choses que le harnais ne sait pas charger.
 * *Une extraction qui fait franchir une frontière à son module d'accueil n'est
 * pas une extraction, c'est un déménagement.*
 *
 * Elle prend donc la forme employée partout ailleurs dans ce dépôt —
 * `gesteDuParcoursVoyageur` (D275), `gesteDuBouton` (D279), `suiteDeLExport`
 * (D279) : **une fonction pure qui DÉCIDE, un écran qui AGIT.**
 */
export function repriseDuTrajet(trajet: unknown): {
  brouillon: PublishDraft;
  route: typeof ROUTE_DU_TUNNEL;
} {
  return { brouillon: brouillonDepuisLeTrajet(trajet), route: ROUTE_DU_TUNNEL };
}

/* ══ R32.4 / D294 — REPUBLIER, et non dupliquer ══════════════════════════ */

/**
 * **Ce que la republication VIDE, et rien d'autre.**
 *
 * Déclaré ici plutôt qu'écrit dans la fonction pour que la fiche puisse le
 * LIRE : *une liste qu'on ne peut pas interroger est un commentaire* (D110).
 *
 * ── POURQUOI CHACUN ─────────────────────────────────────────────────────────
 * · **`tripId`** — LE PIÈGE DU LOT. Le tunnel choisit son verbe sur ce seul
 *   champ : `draft.tripId === null` → `POST /trips`, sinon `PUT /trips/:id`.
 *   Le garder **écraserait le trajet qu'on voulait copier**, dates vidées.
 * · **`statutDOrigine`** — `finDuParcours` le lit pour choisir entre « Trajet
 *   publié » et « Trajet mis à jour ». Le garder annoncerait une mise à jour à
 *   qui vient de publier un trajet neuf.
 * · **les quatre champs de dates** — un trajet neuf a les siennes. C'est la
 *   demande, mot pour mot : *« avec les dates vidées »*.
 * · **`reference`** — un numéro de vol appartient à UN vol. Et la vérification
 *   du billet (D129) compare la pièce au trajet : traîner l'ancienne référence
 *   ferait refuser le billet suivant pour `DATES_MISMATCH`.
 *
 * `billet` ne figure pas dans cette liste parce qu'il est **déjà** `null` dans
 * `brouillonDepuisLeTrajet` — ses documents sont attachés au trajet côté
 * serveur, et les re-téléverser en créerait des doublons.
 *
 * *Deux de ces champs, oubliés, ne produisent AUCUNE erreur : seulement un
 * mensonge et une perte.* C'est pourquoi ils sont nommés et non déduits.
 */
export const CHAMPS_VIDES_A_LA_REPUBLICATION = [
  'tripId',
  'statutDOrigine',
  'dateDepart',
  'heureDepart',
  'dateArrivee',
  'heureArrivee',
  'reference',
] as const;

/**
 * **Republier ce trajet : le même tunnel, le même lecteur, un trajet NEUF.**
 *
 * ── CE QU'ON NE FAIT PAS, ET POURQUOI ───────────────────────────────────────
 * Le site « duplique » : il relit le trajet et POSTe un brouillon en recopiant
 * **22 champs sur les 52** que le contrat accepte — il perd le prix au kilo, la
 * capacité, les deux forfaits de bagage, les familles, les lieux de remise et
 * de livraison. Or `publish: true` **exige** au moins un lieu de chaque côté :
 * le doublon ne peut donc même pas être publié sans refaire ce travail.
 *
 * *Copier le widget de l'autre front est la mauvaise façon d'obtenir la parité*
 * (D101) — ici, le copier aurait été une **régression** : le téléphone a déjà
 * `brouillonDepuisLeTrajet`, qui lit **38 champs** et reconstruit tout, lieux
 * éteints compris.
 *
 * ── LA MÊME FORME QUE SA VOISINE ────────────────────────────────────────────
 * Elle **rend** au lieu d'agir, comme `repriseDuTrajet` : ce module est pur
 * (frontière A223) et agir demanderait le magasin de brouillon et
 * `expo-router`. **Une fonction pure qui DÉCIDE, un écran qui AGIT.**
 *
 * Et elle rend la **même route** : *une quatrième porte choisirait peut-être
 * `/publish-trip/review`, et deux portes mèneraient au même tunnel par deux
 * marches différentes* (D282 1G).
 */
export function republicationDuTrajet(trajet: unknown): {
  brouillon: PublishDraft;
  route: typeof ROUTE_DU_TUNNEL;
} {
  return {
    brouillon: {
      ...brouillonDepuisLeTrajet(trajet),
      // L'ordre suit `CHAMPS_VIDES_A_LA_REPUBLICATION`, et la fiche le vérifie.
      tripId: null,
      statutDOrigine: null,
      dateDepart: null,
      heureDepart: '',
      dateArrivee: null,
      heureArrivee: '',
      reference: '',
    },
    route: ROUTE_DU_TUNNEL,
  };
}

/* ══ R25.5 / D283 — publication ou mise à jour ? ═════════════════════════ */

/** Les statuts dans lesquels un trajet est **déjà en ligne**, donc modifié. */
export const STATUTS_EN_LIGNE = ['PUBLISHED', 'PAUSED'] as const;

/**
 * **Ce que l'écran de fin doit annoncer.**
 *
 * `publie` — c'est une première mise en ligne : un trajet neuf, ou un brouillon
 * (local ou enregistré côté serveur) qu'on vient de publier.
 * `misAJour` — le trajet était DÉJÀ en ligne quand on est entré dans le tunnel.
 *
 * ── LE PIÈGE, NOMMÉ ─────────────────────────────────────────────────────────
 * **On ne regarde PAS `tripId`.** Un brouillon enregistré côté serveur (D111
 * quater) en porte un, et le publier est bien une publication : ce test aurait
 * annoncé « mis à jour » à quelqu'un qui publie pour la première fois. Ce qui
 * distingue les deux cas est le **statut d'avant**, et lui seul.
 */
export type FinDuParcours = 'publie' | 'misAJour';

export function finDuParcours(statutDOrigine: string | null | undefined): FinDuParcours {
  return typeof statutDOrigine === 'string' &&
    (STATUTS_EN_LIGNE as readonly string[]).includes(statutDOrigine)
    ? 'misAJour'
    : 'publie';
}

/* ══ R25.3 / D282 — le trajet est-il modifiable ? ════════════════════════ */

/**
 * **`edit` est la clé que la machine à états du serveur expose au front** —
 * la table de correspondance de `trip-state-machine.ts` le dit : `edit` ↔
 * `PUT /trips/:id`.
 */
export const ACTION_DE_MODIFICATION = 'edit';

/**
 * **Puis-je modifier ce trajet ?** On LIT `allowedActions`, on ne déduit rien
 * du statut.
 *
 * La règle serveur, mot pour mot : *« DRAFT : toujours éditable. PUBLISHED /
 * PAUSED : éditable UNIQUEMENT sans réservation active (pattern BlaBlaCar
 * strict : trajet réservé = intouchable) »*. Un front qui regarderait le seul
 * statut offrirait donc « Gérer » sur un trajet réservé, et le refus
 * (`TRIP_NOT_EDITABLE`) tomberait **après dix écrans re-remplis** — *un bouton
 * qui mène à un refus connu d'avance n'est pas un bouton, c'est un piège.*
 *
 * `false` quand on ne sait pas (champ absent, liste illisible) : *« rien » et
 * « on ne sait pas » ne sont pas le même « rien »* (D156), et dans le doute on
 * ne promet pas.
 */
export function jePeuxModifier(trajet: TrajetRelu | null | undefined): boolean {
  if (trajet === null || trajet === undefined) return false;
  const actions = trajet.allowedActions;
  if (!Array.isArray(actions)) return false;
  return actions.includes(ACTION_DE_MODIFICATION);
}
