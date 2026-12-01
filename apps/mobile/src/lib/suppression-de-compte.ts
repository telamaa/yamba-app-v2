/**
 * suppression-de-compte.ts — les règles de l'effacement, hors de l'écran.
 * ========================================================================
 * **Pourquoi ce lot existe** : la règle **5.1.1(v)** de l'App Store impose qu'une app
 * qui crée des comptes permette de les supprimer **depuis l'app**. Le serveur sait le
 * faire depuis D63 (`GET /auth/me/erasure/blockers`, `POST /auth/me/erasure`) et le site
 * s'en sert ; **le téléphone n'avait aucun chemin vers lui** — une dette de câblage, pas
 * de conception.
 *
 * Ce fichier est PUR (zéro import) : le harnais le charge, l'écran non (frontière A223).
 * Les constantes sont RECOPIÉES du contrat Zod — `tsconfig.json` (Metro) ne déclare pas
 * `@packages/api-contracts`, donc un écran ne PEUT pas importer le contrat. Une fiche
 * confronte chaque copie à l'original, lu avec `readFileSync` : c'est le motif établi
 * depuis A223, et il vaut mieux qu'une confiance.
 */

/** Le mot que le membre doit écrire. Recopié de `ERASURE_CONFIRMATION_WORD`. */
export const MOT_DE_CONFIRMATION = 'SUPPRIMER';

/**
 * Les motifs de refus. Liste FERMÉE côté serveur — « le front les traduit, le serveur
 * ne rédige pas » (contrat, mot pour mot). Un motif inconnu ne doit donc jamais
 * s'afficher tel quel : ce serait livrer un identifiant technique au membre, le défaut
 * de D83.
 */
export const BLOQUEURS = [
  'ACTIVE_DEAL',
  'PENDING_REQUEST',
  'PAYOUT_PENDING',
  'RETENTION_HELD',
  'PUBLISHED_TRIP',
  'ADMIN_ACCOUNT',
] as const;
export type Bloqueur = (typeof BLOQUEURS)[number];

/** Les étapes, dans l'ordre. L'écran ne décide pas de l'ordre, il le suit. */
export const ETAPES = ['verification', 'bloque', 'confirmation', 'code', 'effacement', 'fait'] as const;
export type Etape = (typeof ETAPES)[number];

/**
 * La saisie est-elle acceptée ?
 *
 * **La casse est ignorée, et c'est un choix.** Le serveur exige le littéral
 * « SUPPRIMER » ; un clavier de téléphone capitalise de façon imprévisible, et le rôle
 * de ce mot est de prouver une INTENTION délibérée, pas une orthographe. On accepte donc
 * « supprimer » et l'on envoie la forme canonique — *le contrôle de forme appartient au
 * serveur, l'intention appartient au membre*. Les espaces de tête et de queue sont
 * rognés pour la même raison (le défaut de D88 sur les initiales : un espace invisible
 * ne doit jamais décider à la place de l'utilisateur).
 */
export function confirmationValide(saisie: string): boolean {
  return saisie.trim().toUpperCase() === MOT_DE_CONFIRMATION;
}

/** Ce que l'on envoie réellement au serveur : le littéral qu'il attend, ou rien. */
export function confirmationCanonique(saisie: string): string | null {
  return confirmationValide(saisie) ? MOT_DE_CONFIRMATION : null;
}

/** Un compte sans aucun motif de refus peut être effacé. */
export function peutEffacer(bloqueurs: readonly string[]): boolean {
  return bloqueurs.length === 0;
}

/**
 * Les motifs RECONNUS d'une réponse serveur.
 *
 * Un motif hors liste est écarté et compté à part : il ne s'affiche pas, mais son
 * existence n'est pas niée — *un refus dont on ne sait rien reste un refus*, et l'écran
 * doit pouvoir dire « ton compte n'est pas effaçable » sans inventer la raison.
 */
export function trierLesBloqueurs(recus: readonly string[]): {
  connus: Bloqueur[];
  inconnus: number;
} {
  const connus: Bloqueur[] = [];
  let inconnus = 0;
  for (const recu of recus) {
    if ((BLOQUEURS as readonly string[]).includes(recu)) connus.push(recu as Bloqueur);
    else inconnus += 1;
  }
  return { connus, inconnus };
}

/** L'étape qui suit, une fois les motifs connus. */
export function etapeApresVerification(bloqueurs: readonly string[]): Etape {
  return peutEffacer(bloqueurs) ? 'confirmation' : 'bloque';
}
