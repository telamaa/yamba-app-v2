/**
 * rib-de-stripe.rules.ts — les quatre derniers chiffres du RIB, lus chez Stripe (R58.1).
 * =======================================================================================
 * **Pure, zéro import** : éprouvable avec des objets nus.
 *
 * ── LE DÉFAUT QU'ELLE CORRIGE ───────────────────────────────────────────────
 * `CarrierPage.bankAccountLast4` était **déclaré au schéma, lu à trois endroits,
 * servi à deux écrans — et écrit NULLE PART**. Le Voyageur ne pouvait donc pas
 * voir son RIB : *il n'existait pas en base.*
 *
 * Et R43.1 portait 🔵 « livré » : le lot avait ajouté un **lecteur** pour une
 * donnée que personne n'écrit. *Projeter depuis une page qu'on lit déjà ne sert
 * à rien si la page ne porte pas la donnée.*
 *
 * ── LA DONNÉE ÉTAIT DANS LA RÉPONSE EN MAIN ─────────────────────────────────
 * `carrier.controller.ts` appelle **déjà** `stripe.accounts.retrieve(...)` et
 * n'en lisait que trois booléens. L'objet porte `external_accounts`, où vivent
 * les quatre derniers chiffres. **Zéro appel Stripe de plus** — même patron que
 * D326, qui a tiré le calendrier de versement de cette même réponse.
 *
 * ── TROIS REFUS, ET ILS SONT LE CŒUR DE LA RÈGLE ────────────────────────────
 * ① **Une CARTE n'est pas un RIB.** `external_accounts` mélange `bank_account`
 *    et `card` ; afficher le last4 d'une carte sous le titre « Ton compte
 *    bancaire » serait un mensonge poli ;
 * ② **un last4 qui n'est pas quatre chiffres n'est pas un last4** — Stripe peut
 *    rendre `null`, et un champ renommé rendrait n'importe quoi ;
 * ③ **sans compte par défaut nommé, on prend le premier compte bancaire** — mais
 *    jamais « un compte au hasard parmi plusieurs types ». *On ne devine pas
 *    lequel est le bon ; on prend celui que Stripe désigne, et à défaut le
 *    premier de la bonne ESPÈCE.*
 *
 * ── POURQUOI DES TYPES LARGES PLUTÔT QUE CEUX DU SDK ────────────────────────
 * Comme D326 : *un type qui promet plus que le réseau ne tient pas la promesse,
 * il la cache.* `object` est une chaîne ouverte côté API, et la règle doit
 * survivre à une valeur que le SDK ne connaît pas encore.
 */

/** Ce que Stripe rend sous `account.external_accounts`, en types LARGES. */
export type ComptesExternesStripe = {
  data?: ReadonlyArray<{
    object?: string | null;
    last4?: string | null;
    default_for_currency?: boolean | null;
  } | null> | null;
};

/** Quatre chiffres, et rien d'autre. */
function last4Valide(valeur: unknown): string | null {
  return typeof valeur === "string" && /^\d{4}$/.test(valeur.trim()) ? valeur.trim() : null;
}

/**
 * Les quatre derniers chiffres du **compte bancaire** du Voyageur, ou `null`.
 *
 * `null` veut dire « aucun compte bancaire lisible », et c'est un état que
 * l'écran sait nommer — *une absence de compte n'est pas un compte en panne*,
 * les deux ne se disent pas pareil (R43.1 / D333).
 */
export function ribDeStripe(comptes: ComptesExternesStripe | null | undefined): string | null {
  const data = comptes?.data;
  if (!Array.isArray(data)) return null;

  const bancaires = data.filter(
    (c): c is NonNullable<(typeof data)[number]> =>
      c !== null && typeof c === "object" && c.object === "bank_account",
  );
  if (bancaires.length === 0) return null;

  // Celui que Stripe DÉSIGNE d'abord ; à défaut, le premier de la bonne espèce.
  const designe = bancaires.find((c) => c.default_for_currency === true);
  return last4Valide((designe ?? bancaires[0]).last4);
}

/**
 * Le RIB a-t-il CHANGÉ depuis ce que nous avions enregistré ?
 *
 * Stripe ne dit pas « quand le RIB a changé ». Mais **un last4 observé différent
 * du last4 enregistré EST un changement** — c'est le sens littéral du champ
 * (« Stripe suspend les virements le temps de vérifier »). *La dérivation est
 * exacte, elle n'invente rien.*
 *
 * ⚠️ **Et elle refuse les deux faux changements** : passer de « rien » à un
 * premier RIB n'est pas un changement (c'est une première saisie), et perdre la
 * lecture du last4 n'en est pas un non plus (*« je ne sais plus » n'est pas
 * « ça a changé »* — le piège du `null` payé six fois par ce dépôt).
 */
export function ribAChange(enregistre: string | null | undefined, observe: string | null): boolean {
  if (observe === null) return false;
  const avant = last4Valide(enregistre);
  if (avant === null) return false;
  return avant !== observe;
}
