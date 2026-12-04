/**
 * sections.ts — comment se classe une demande reçue (D180, lot 4a)
 * =================================================================
 * **CE QUI EST PARTAGÉ ICI, ET CE QUI NE L'EST PAS.** Les deux fronts projettent
 * `GET /me/deals` à leur façon — le téléphone dans `mes-demandes.ts` (323 lignes,
 * D113), le site dans son propre adaptateur. Ces projections n'ont aucune raison
 * d'être identiques : elles servent deux rendus.
 *
 * Ce qui n'a PAS le droit de diverger, c'est le **classement** : dans quelle
 * section tombe une demande, dans quel ordre, et à partir de quand elle est
 * urgente. Un Voyageur qui regarde son téléphone puis son navigateur doit voir
 * les mêmes demandes aux mêmes endroits.
 *
 * *On partage la RÈGLE, pas la projection* — c'est la leçon de D100 et D101
 * (« la règle qu'on veut tester SORT de l'écran »), appliquée à deux fronts
 * plutôt qu'à un écran.
 *
 * ── UN TYPE STRUCTUREL, PAS LE TYPE D'UN FRONT ──────────────────────────────
 * `DemandeClassable` décrit les **trois** champs dont ces règles ont besoin.
 * Chaque front passe son propre objet : TypeScript accepte tout ce qui porte au
 * moins ces trois champs, et rien ne force le site à adopter les 76 champs du
 * modèle du téléphone.
 *
 * ── CE MODULE EST PUR ET SANS IMPORT ────────────────────────────────────────
 * Les deux harnais (`node` : A223 pour le mobile, A224 pour le site) doivent
 * pouvoir l'éprouver, et le `tsconfig` de Metro n'a pas à tirer de dépendance.
 */

/** Les trois champs qui suffisent à classer une demande. */
export type DemandeClassable = {
  /** Le statut servi par la machine à états (`PENDING`, `ACCEPTED`, …). */
  readonly statut: string;
  /** L'échéance de réponse, ISO — `null` quand il n'y en a pas. */
  readonly expireLe: string | null;
  /** `allowedActions`, calculées par le SERVEUR. Jamais déduites d'un statut. */
  readonly actions: readonly string[];
};

export type SectionDesDemandes = 'aRepondre' | 'enCours' | 'passees';

/**
 * **Un n-uplet, pas un tableau** (D150) : le segment d'ouverture exige au moins
 * une section, et `as const satisfies` le garantit AU TYPAGE tout en vérifiant
 * que chaque valeur appartient bien à l'union. *Un garde que le compilateur
 * tient ne se contourne pas par distraction.*
 */
export const SECTIONS = ['aRepondre', 'enCours', 'passees'] as const satisfies readonly SectionDesDemandes[];

const TERMINEES: readonly string[] = ['COMPLETED', 'DECLINED', 'EXPIRED', 'CANCELLED'];

/**
 * « À répondre » = ce que le serveur attend encore de moi, et rien d'autre.
 *
 * **Déduit de `accept`, jamais d'une table de statuts** — comme D112 déduit
 * « à traiter » de `confirmEarly`. Une table dirait la même chose aujourd'hui et
 * mentirait le jour où la machine à états change.
 */
export function sectionDeLaDemande(demande: DemandeClassable): SectionDesDemandes {
  if (demande.actions.includes('accept')) return 'aRepondre';
  return TERMINEES.includes(demande.statut) ? 'passees' : 'enCours';
}

/** L'échéance en millisecondes, ou `null` si elle est absente ou illisible. */
function echeance(demande: DemandeClassable): number | null {
  if (demande.expireLe === null) return null;
  const t = new Date(demande.expireLe).getTime();
  return Number.isNaN(t) ? null : t;
}

/**
 * Les demandes groupées, les sections vides retirées.
 *
 * « À répondre » est triée par **échéance croissante** : celle qui tombe en
 * premier se répond en premier. Une demande sans échéance lisible passe en
 * dernier plutôt que de s'intercaler au hasard. Les deux autres sections gardent
 * l'ordre du serveur (création décroissante) — *on n'y court pas après une
 * horloge.*
 *
 * **Le tri ne MUTE pas l'entrée** : `toSorted` n'étant pas disponible partout,
 * on copie avant de trier. Un tableau trié sur place est un tableau que
 * l'appelant retrouve changé — et sur le site, cet appelant est un cache.
 */
export function grouperLesDemandes<T extends DemandeClassable>(
  demandes: readonly T[]
): { section: SectionDesDemandes; demandes: T[] }[] {
  return SECTIONS.map((section) => {
    const dedans = demandes.filter((demande) => sectionDeLaDemande(demande) === section);
    if (section !== 'aRepondre') return { section, demandes: [...dedans] };
    const triees = [...dedans].sort((a, b) => {
      const ta = echeance(a);
      const tb = echeance(b);
      if (ta === null) return tb === null ? 0 : 1;
      if (tb === null) return -1;
      return ta - tb;
    });
    return { section, demandes: triees };
  }).filter((groupe) => groupe.demandes.length > 0);
}

/**
 * L'urgence d'une demande, pour la mettre en évidence SANS crier.
 *
 * Trois crans et pas davantage : au-delà, c'est un nuancier que personne ne
 * décode. `null` quand il n'y a pas d'horloge — *une demande déjà acceptée
 * n'est pas « calme », elle est hors sujet.*
 */
export type Urgence = 'bientot' | 'aujourdhui' | 'calme';

/** Moins de 3 h : « bientôt ». Moins de 12 h : « aujourd'hui ». */
export const BIENTOT_MS = 3 * 3_600_000;
export const AUJOURDHUI_MS = 12 * 3_600_000;

export function urgenceDeLaDemande(
  demande: DemandeClassable,
  maintenantMs: number
): Urgence | null {
  const t = echeance(demande);
  if (t === null) return null;
  const reste = t - maintenantMs;
  // Échue : plus d'urgence à signaler, le serveur l'aura expirée.
  if (reste <= 0) return null;
  if (reste <= BIENTOT_MS) return 'bientot';
  return reste <= AUJOURDHUI_MS ? 'aujourdhui' : 'calme';
}

/** Le compte annoncé en tête : ce que le Voyageur doit encore répondre. */
export function compteARepondre(demandes: readonly DemandeClassable[]): number {
  return demandes.filter((demande) => sectionDeLaDemande(demande) === 'aRepondre').length;
}
