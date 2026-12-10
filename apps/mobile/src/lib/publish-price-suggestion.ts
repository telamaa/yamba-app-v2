/**
 * publish-price-suggestion.ts — la fourchette du marché, sur le téléphone.
 * =========================================================================
 * D111 ter. Le site affiche depuis D15 une fourchette « basse / médiane /
 * haute » par corridor sous le curseur de prix ; le téléphone, lui, n'avait
 * RIEN — et c'est l'écran qui décide du revenu du Voyageur. Sans repère, un
 * tarif est posé trop bas (on laisse de l'argent) ou trop haut (on ne reçoit
 * aucune demande), et dans les deux cas personne ne le dit.
 *
 * CE QUI MANQUAIT N'ÉTAIT PAS LE CALCUL, C'ÉTAIT SA MATIÈRE : le corridor se
 * lit sur deux CODES PAYS et une distance, que le relais Places ne rendait
 * pas (il ne servait que deux chaînes). `GET /places/details` les rend
 * désormais, une fois par ville retenue — d'où ce fichier.
 *
 * Les NOMBRES sont ceux du site (`PRICE_SUGGESTION_V1` dans
 * `create-trip.config.ts`) et une fiche les y confronte, le fichier lu à
 * l'exécution. Pas une copie à l'octet près cette fois — le fichier du site
 * porte aussi sa validation et ses familles, il n'est pas duplicable — mais
 * la même exigence : deux fronts ne peuvent pas s'accorder sur des nombres
 * qu'aucun des deux ne nomme (D101).
 *
 * Zéro import hors du moteur de corridors, lui-même pur : le harnais doit
 * pouvoir jouer la règle.
 */
import { DEFAULT_BASE_PER_KG, corridorBasePerKg, haversineKm, type Zone } from '@/lib/pricing-corridors';

/** Les mêmes modificateurs que le site, D15 V1. */
export const SUGGESTION_V1 = {
  /** Base de repli quand le corridor est inconnu (code pays absent). */
  baseParDefaut: DEFAULT_BASE_PER_KG,
  basPct: 10,
  hautPct: 15,
  volDirectMod: 0.05,
  departSous3JoursMod: -0.05,
  departSous7JoursMod: -0.02,
} as const;

export type Fourchette = {
  bas: number;
  mediane: number;
  haut: number;
  /** Les zones du corridor retenu — pour dire D'OÙ vient le chiffre. */
  corridor: { depart: Zone; arrivee: Zone; domestique: boolean };
  /** Faux quand aucun code pays n'est connu : la base de repli a servi. */
  precis: boolean;
};

export type VillePourLePrix = {
  countryCode: string | null;
  lat: number | null;
  lng: number | null;
};

/** Le jour, sans l'heure — deux dates se comparent en JOURS, pas en instants. */
function jourSeul(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/**
 * La fourchette pour ce trajet.
 *
 * `maintenant` est REÇU et non lu : une règle qui appelle `new Date()` se
 * teste à la seconde près, donc ne se teste pas.
 *
 * Le sens du modificateur de délai est celui du site, et il surprend si on
 * ne le dit pas : côté OFFRE, un départ imminent laisse moins de temps pour
 * vendre ses kilos, donc la suggestion BAISSE. (La prime d'urgence existe,
 * mais côté demande.)
 */
export function fourchetteDuCorridor(
  depart: VillePourLePrix | null,
  arrivee: VillePourLePrix | null,
  options: { volDirect: boolean; dateDepart: string | null; maintenant: Date }
): Fourchette {
  const distanceKm = haversineKm(depart?.lat, depart?.lng, arrivee?.lat, arrivee?.lng);
  const corridor = corridorBasePerKg(depart?.countryCode, arrivee?.countryCode, distanceKm);

  let mediane = corridor.base;
  if (options.volDirect) mediane *= 1 + SUGGESTION_V1.volDirectMod;

  if (options.dateDepart !== null) {
    const jour = new Date(`${options.dateDepart}T12:00:00`);
    if (!Number.isNaN(jour.getTime())) {
      const jours = (jourSeul(jour) - jourSeul(options.maintenant)) / 86_400_000;
      const mod =
        jours <= 3
          ? SUGGESTION_V1.departSous3JoursMod
          : jours <= 7
            ? SUGGESTION_V1.departSous7JoursMod
            : 0;
      if (mod !== 0) mediane *= 1 + mod;
    }
  }

  const arrondi = (n: number) => Math.round(n * 100) / 100;
  return {
    bas: arrondi(mediane * (1 - SUGGESTION_V1.basPct / 100)),
    mediane: arrondi(mediane),
    haut: arrondi(mediane * (1 + SUGGESTION_V1.hautPct / 100)),
    corridor: {
      depart: corridor.fromZone,
      arrivee: corridor.toZone,
      domestique: corridor.domestic,
    },
    // **D264 — on TRANSMET la précision, on ne la recalcule pas.**
    // Elle se décidait ici, à partir du seul code pays, pendant que le facteur
    // de distance (±10 %) était sauté en silence faute de coordonnées — le
    // défaut de D100 commis dans le drapeau écrit pour l'éviter. Elle vit
    // désormais dans `corridorBasePerKg`, qui est le seul à connaître les
    // TROIS entrées du calcul.
    precis: corridor.precis,
  };
}

/**
 * D227 — LE VERDICT ET LA JAUGE ONT DÉMÉNAGÉ dans `@/lib/price-gauge`, qui est
 * DUPLIQUÉ À L'OCTET PRÈS avec le site et comparé par une fiche.
 *
 * Rien n'est ré-exporté ici, délibérément : un alias de compatibilité est un
 * second nom pour une seule règle, et le dépôt vient de payer l'inverse
 * (D224 — quatre fonctions exportées sans aucun appelant). Les trois appelants
 * ont été déplacés d'un import.
 *
 * Ce qui RESTE ici : `fourchetteDuCorridor`, qui a besoin du moteur de
 * corridors — donc d'un import, donc d'un chemin, donc de ce qui empêche un
 * fichier d'être duplicable entre deux fronts.
 */
