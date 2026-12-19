/**
 * rib-tokenise.ts — L'IBAN VA DIRECTEMENT CHEZ STRIPE, JAMAIS CHEZ YAMBA (R77.9).
 * =================================================================================
 * **Demandé trois fois par l'utilisateur, après deux refus argumentés.** Sa
 * décision est prise ; ce module l'exécute **par la voie la plus sûre qui
 * existe** pour un champ dessiné par nous.
 *
 * ── CE QUI SE PASSE, ET CE QUI NE SE PASSE PAS ─────────────────────────────
 *
 *   l'écran ──IBAN──▶ SDK natif de Stripe ──▶ api.stripe.com
 *                              │
 *                              └──jeton `btok_…`──▶ l'écran ──▶ serveur Yamba
 *
 * **Le serveur de Yamba ne reçoit qu'un jeton à usage unique.** L'IBAN n'y
 * arrive jamais, n'y est jamais journalisé, n'y est jamais stocké. C'est la
 * même garantie que pour les numéros de carte (`card.tsx`, D83).
 *
 * ⚠️ **ET CE QUI RESTE VRAI, écrit plutôt que tu.** Entre la frappe et la
 * tokenisation, l'IBAN vit dans l'état de l'application. Stripe publie une vue
 * NATIVE pour les cartes (`CardForm`) — *le numéro n'entre alors jamais dans
 * notre JavaScript* — mais **aucune pour l'IBAN** : vérifié dans les composants
 * du SDK installé (`CardField`, `CardForm`, `AuBECSDebitForm`, et rien d'autre).
 * C'est la raison du refus que j'avais formulé en D373 ; l'arbitrage l'a levé,
 * et il reste tracé.
 *
 * ── TROIS PRÉCAUTIONS QUI DÉCOULENT DE CE FAIT ─────────────────────────────
 * ① l'IBAN n'est **jamais journalisé**, même en développement — aucune trace
 *    ne traverse ce fichier ;
 * ② l'appelant **efface son état** dès le jeton obtenu (`onEnregistre` le fait) ;
 * ③ le module **ne stocke rien** : pas de cache, pas de mémoire de processus.
 *
 * ── POURQUOI UN `require` ET PAS UN `import` ───────────────────────────────
 * Même raison que `stripe-sheet.ts` : `@stripe/stripe-react-native` est un
 * module NATIF qui **lève dès son évaluation** dans Expo Go. Un import statique
 * ferait tomber l'écran entier ; ici, l'absence du module se DIT.
 */

import { stripePublishableKey } from './stripe-sheet';

type JetonBancaire = { id: string };
type ModuleStripe = {
  initStripe: (p: { publishableKey: string }) => Promise<unknown>;
  createToken: (p: Record<string, unknown>) => Promise<{ token?: JetonBancaire; error?: { message?: string } }>;
};

let cache: ModuleStripe | null = null;
let sonde = false;

function charger(): ModuleStripe | null {
  if (cache) return cache;
  if (sonde) return null;
  sonde = true;
  try {
    cache = require('@stripe/stripe-react-native') as ModuleStripe;
    return cache;
  } catch {
    return null;
  }
}

/**
 * La saisie du RIB est-elle possible sur CET appareil ?
 *
 * Un `false` n'est pas une panne : c'est Expo Go sans module natif, ou une clé
 * publiable absente. *Un geste qui ne peut pas aboutir ne s'affiche pas* (A209)
 * — l'écran propose alors le parcours du prestataire.
 */
export function laSaisieDuRibEstPossible(): boolean {
  return stripePublishableKey() !== null && charger() !== null;
}

export type RibSaisi = {
  titulaire: string;
  /** Sans espaces ni tirets — l'appelant normalise avant d'appeler. */
  iban: string;
  /** Le pays à deux lettres, déduit de l'IBAN. */
  pays: string;
};

export type Tokenisation =
  | { ok: true; jeton: string }
  | { ok: false; cle: 'indisponible' | 'refus' };

/**
 * Échange un IBAN contre un jeton, **auprès de Stripe directement**.
 *
 * ⛔ Le message d'erreur de Stripe n'est **jamais** rendu tel quel : il est en
 * anglais, technique, et parfois bavard sur la donnée saisie. *Un refus métier
 * porte un code, et c'est le front qui le dit dans la langue du membre* (A146,
 * D83).
 */
export async function tokeniserLeRib(saisi: RibSaisi, devise: string): Promise<Tokenisation> {
  const stripe = charger();
  const cle = stripePublishableKey();
  if (stripe === null || cle === null) return { ok: false, cle: 'indisponible' };

  try {
    await stripe.initStripe({ publishableKey: cle });
    const { token, error } = await stripe.createToken({
      type: 'BankAccount',
      accountNumber: saisi.iban,
      country: saisi.pays,
      currency: devise.toLowerCase(),
      accountHolderName: saisi.titulaire,
      accountHolderType: 'Individual',
    });
    if (error !== undefined || token === undefined) return { ok: false, cle: 'refus' };
    return { ok: true, jeton: token.id };
  } catch {
    return { ok: false, cle: 'refus' };
  }
}
