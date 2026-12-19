/**
 * mois-du-calendrier.ts — LA GRILLE D'UN MOIS, ET CE QU'ON Y POSE (R77).
 * =======================================================================
 * **Pur, zéro import.** Le calendrier de la refonte est navigable et montre,
 * jour par jour, les virements **reçus** et **prévus**.
 *
 * ── TOUT EST EN UTC, ET C'EST ÉCRIT ────────────────────────────────────────
 * Les dates du contrat sont ISO/UTC. Bâtir la grille sur l'heure locale ferait
 * basculer de case un virement du 1ᵉʳ à 00h30 selon le fuseau du lecteur — donc
 * **deux appareils du même membre ne montreraient pas le même calendrier**.
 * *Une frontière de jour non écrite se décide trois fois différemment.*
 *
 * ── LA SEMAINE COMMENCE LE LUNDI ───────────────────────────────────────────
 * Comme `paliers-du-jour` du site l'a déjà tranché pour les deux locales du
 * produit : *une frontière de semaine non écrite se décide trois fois
 * différemment*, et celle-ci est déjà écrite ailleurs dans le dépôt.
 *
 * ── ⚠️ CE QUE LE CALENDRIER NE FAIT PAS ────────────────────────────────────
 * Il **ne devine aucune date d'arrivée en banque**. Il pose les dates que le
 * contrat sert, chacune avec son SENS (mise à disposition prévue, envoi
 * exécuté), et le rythme vient de `calendrier` (lu de Stripe, D326). *Les dates
 * estimées ne sont pas garanties et ne sont jamais inventées* (spécification).
 */

import type { LigneDeVersement } from './lignes-de-versement';

export type Jour = {
  /** `2026-12-21` — la clé, en UTC. */
  cle: string;
  /** Le quantième affiché (1 à 31). */
  quantieme: number;
  /** `false` pour les cases de remplissage des semaines de bord. */
  dansLeMois: boolean;
  /** Les lignes posées sur ce jour, du plus récent au plus ancien. */
  lignes: LigneDeVersement[];
};

export type MoisDuCalendrier = {
  /** `2026-12`. */
  cle: string;
  annee: number;
  /** 1 à 12 — **jamais** l'index 0-11 de `Date`, qui est la source d'un défaut par an. */
  mois: number;
  /** Six semaines de sept jours au plus : une grille de hauteur STABLE. */
  semaines: Jour[][];
};

const DEUX = (n: number) => String(n).padStart(2, '0');

/** `2026-12-21` depuis une date ISO, en UTC. `null` si illisible. */
export function jourDe(dateIso: string | null | undefined): string | null {
  if (typeof dateIso !== 'string' || dateIso.length === 0) return null;
  const d = new Date(dateIso);
  if (!Number.isFinite(d.getTime())) return null;
  return `${d.getUTCFullYear()}-${DEUX(d.getUTCMonth() + 1)}-${DEUX(d.getUTCDate())}`;
}

/** Le mois d'une clé de jour, ou du jour même. */
export function moisDuJour(cleDuJour: string): string {
  return cleDuJour.slice(0, 7);
}

/** Le mois courant, en UTC, au format `2026-12`. */
export function moisCourant(maintenant: Date = new Date()): string {
  return `${maintenant.getUTCFullYear()}-${DEUX(maintenant.getUTCMonth() + 1)}`;
}

/** Le mois voisin — `+1` ou `-1`. Gère le passage d'année. */
export function moisVoisin(cle: string, pas: 1 | -1): string {
  const [a, m] = cle.split('-').map(Number);
  if (!Number.isFinite(a) || !Number.isFinite(m)) return cle;
  const total = a * 12 + (m - 1) + pas;
  return `${Math.floor(total / 12)}-${DEUX((total % 12) + 1)}`;
}

/**
 * Le lundi `0` … dimanche `6` d'une date UTC.
 *
 * `getUTCDay()` rend dimanche = 0 : le décalage est écrit ici **une fois**,
 * plutôt que recopié dans la boucle de grille.
 */
function indexLundiEnTete(d: Date): number {
  return (d.getUTCDay() + 6) % 7;
}

/**
 * Bâtit la grille d'un mois et y pose les lignes.
 *
 * La grille fait **toujours six semaines** : une hauteur qui change d'un mois à
 * l'autre fait sauter le contenu sous le calendrier à chaque navigation.
 */
export function construireLeMois(
  cle: string,
  lignes: readonly LigneDeVersement[]
): MoisDuCalendrier {
  const [annee, mois] = cle.split('-').map(Number);
  const premier = new Date(Date.UTC(annee, mois - 1, 1));
  const debut = new Date(premier);
  debut.setUTCDate(1 - indexLundiEnTete(premier));

  const parJour = new Map<string, LigneDeVersement[]>();
  for (const ligne of lignes) {
    const j = jourDe(ligne.date);
    if (j === null) continue;
    parJour.set(j, [...(parJour.get(j) ?? []), ligne]);
  }

  const semaines: Jour[][] = [];
  const curseur = new Date(debut);
  for (let s = 0; s < 6; s += 1) {
    const semaine: Jour[] = [];
    for (let j = 0; j < 7; j += 1) {
      const cleDuJour = `${curseur.getUTCFullYear()}-${DEUX(curseur.getUTCMonth() + 1)}-${DEUX(curseur.getUTCDate())}`;
      semaine.push({
        cle: cleDuJour,
        quantieme: curseur.getUTCDate(),
        dansLeMois: curseur.getUTCMonth() === mois - 1 && curseur.getUTCFullYear() === annee,
        lignes: parJour.get(cleDuJour) ?? [],
      });
      curseur.setUTCDate(curseur.getUTCDate() + 1);
    }
    semaines.push(semaine);
  }

  return { cle, annee, mois, semaines };
}

/** Les mois qui portent au moins une ligne, du plus récent au plus ancien. */
export function moisPorteurs(lignes: readonly LigneDeVersement[]): string[] {
  const vus = new Set<string>();
  for (const l of lignes) {
    const j = jourDe(l.date);
    if (j !== null) vus.add(moisDuJour(j));
  }
  return [...vus].sort().reverse();
}
