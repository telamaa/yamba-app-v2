/**
 * garantie.rules.ts — GAR-06 : le plafond d'indemnisation (R41.10)
 * =================================================================
 * **Pur, zéro import d'infrastructure.** Les paramètres arrivent en argument ;
 * le service lit `await settings.get()` et les passe.
 *
 * ── LA RÈGLE, CITÉE DANS SA SOURCE ET NON DE MÉMOIRE ────────────────────────
 * `context/YAMBA-REGLES-METIER-V2.md`, § 7 GAR (D22 révisée) :
 *
 * > « **GAR-06 — Indemnisation plafonnée au minimum entre** : la valeur
 * > déclarée, le plafond du niveau souscrit, et la valeur justifiée en
 * > médiation (ou selon le processus de sinistre du partenaire sous régime
 * > assurance). **Versée uniquement à l'issue d'un litige tranché en faveur de
 * > l'Expéditeur.** »
 *
 * Et l'exclusion qui l'accompagne, § 7 également :
 *
 * > « **GAR-05 — Exclusions affichées avant souscription.** Les exclusions de
 * > couverture — dont, dans tous les cas, la **saisie douanière d'un colis non
 * > conforme** (renvoi CNF) — sont présentées à l'Expéditeur avant le choix du
 * > niveau de protection. »
 *
 * ── POURQUOI CE FICHIER EXISTE, ET CE QU'IL NE FAIT PAS ─────────────────────
 * Avant lui, **GAR-06 n'existait nulle part dans le code**. Mesuré :
 * `protectionExtendedCapCents` (500 €) avait exactement **deux consommateurs,
 * tous deux d'AFFICHAGE** — `StepParcel.tsx` et `mobile/booking/protection.tsx`,
 * qui formatent le nombre dans l'argumentaire de vente. Aucun service ne le
 * lisait.
 *
 * **Et le trou est plus profond qu'un plafond non appliqué** :
 * `computeResolutionMoney` borne TOUTE décision de litige par
 * `totalShipperCents`, c'est-à-dire par ce que l'Expéditeur a payé pour le
 * TRANSPORT. Un colis **déclaré à 400 €** dont le transport a coûté **32 €**
 * rend **32 €** au mieux. *Un litige rembourse un PRIX ; il n'indemnise pas une
 * VALEUR, et les deux sont des flux différents.*
 *
 * **CE MODULE NE VERSE RIEN.** Il calcule un **plafond** et dit **ce qui l'a
 * déterminé**. Le versement lui-même est une décision ouverte du propriétaire
 * du produit, pour une raison structurelle vérifiée dans l'interface
 * `PaymentProvider` : ses deux sorties d'argent sont `refund` — **plafonné par
 * la charge d'origine** — et `transfer`, dont le contrat dit « compte Connect
 * du **Voyageur** ». **Un Expéditeur n'ouvre jamais de compte Connect.** Une
 * indemnité supérieure à la charge est donc impossible à émettre aujourd'hui,
 * et aucune ligne de code ne la rend possible.
 *
 * **IL N'INVENTE AUCUN MONTANT NON PLUS.** Le niveau `BASIC` n'a **aucun
 * plafond configuré** (le catalogue ne porte que celui de la Garantie étendue ;
 * la table §13 écrit `PROTECTION_BASIC_CAP` « à fixer »), et `BASIC` est le
 * **défaut** de toute réservation. Ce module rend alors **0 avec un motif
 * nommé**, jamais une valeur devinée : *un plafond qui figure aux CGU est un
 * engagement, pas un réglage.*
 */

/** Les deux niveaux de GAR-03. Le nom est celui du contrat, pas un synonyme. */
export type GuaranteeTier = "BASIC" | "EXTENDED_500";

/** Les trois issues d'une médiation (D54 3A), telles que la machine les nomme. */
export type DisputeOutcome = "REJECTED" | "PARTIAL_REFUND" | "FULL_REFUND";

export type IndemnityInput = {
  /**
   * L'issue du litige. `null` = pas encore tranché : on calcule le plafond que
   * le médiateur ne pourra pas dépasser, ce qui est précisément ce dont il a
   * besoin AVANT de décider.
   */
  outcome: DisputeOutcome | null;
  tier: GuaranteeTier;
  /** PRC-08 — figée au snapshot de la réservation, jamais recalculée. */
  declaredValueCents: number;
  /**
   * Le plafond du niveau souscrit. **`null` n'est pas 0** : c'est « aucun
   * plafond n'est configuré pour ce niveau », et les deux ne se traitent pas
   * pareil (*« rien » et « on ne sait pas » ne sont pas le même « rien »*,
   * D277 ②).
   */
  capCents: number | null;
  /**
   * « La valeur justifiée en médiation » — ce que le médiateur a établi sur
   * pièces. `null` tant qu'il n'a rien établi.
   */
  justifiedValueCents?: number | null;
  /** GAR-05 — saisie douanière d'un colis non conforme (renvoi CNF). */
  customsSeizureOfNonCompliantParcel?: boolean;
};

export type IndemnityCeiling = {
  /** Le plafond opposable, en CENTS entiers. Jamais négatif. */
  ceilingCents: number;
  /**
   * **Lequel des trois a gagné.** Un booléen « plafonné » ne permet pas de
   * l'expliquer à un médiateur — c'est la leçon de `billableReason` (D81), où
   * « minimum appliqué » ne disait pas lequel des trois minimums décidait.
   */
  determinedBy: "DECLARED_VALUE" | "TIER_CAP" | "JUSTIFIED_VALUE" | null;
  /**
   * Pourquoi rien n'est dû, quand `ceilingCents` vaut 0 **sans** que le minimum
   * vaille 0. Distinct de `determinedBy` à dessein : « 0 parce que rien n'est
   * configuré » et « 0 parce que la valeur déclarée est 0 » sont deux faits
   * différents, et les confondre ferait passer un trou de configuration pour
   * une décision.
   */
  blockedBy:
    | "OUTCOME_NOT_IN_SHIPPER_FAVOUR"
    | "NO_CAP_CONFIGURED"
    | "EXCLUDED_CUSTOMS_SEIZURE"
    | null;
  /**
   * Ce que le médiateur peut accorder une fois la valeur justifiée établie.
   * `null` tant qu'elle ne l'est pas — *une fonction qui ne sait pas le dit, au
   * lieu de rendre un zéro qui se lira comme « rien n'est dû ».*
   */
  payableCents: number | null;
};

const VIDE: IndemnityCeiling = { ceilingCents: 0, determinedBy: null, blockedBy: null, payableCents: null };

/** Une issue tranchée EN FAVEUR DE L'EXPÉDITEUR — GAR-06, dernière phrase. */
export function isInShipperFavour(outcome: DisputeOutcome | null): boolean {
  return outcome === "PARTIAL_REFUND" || outcome === "FULL_REFUND";
}

/**
 * **LE MINIMUM DE GAR-06.**
 *
 * L'ordre des refus porte la hiérarchie des explications, comme l'ordre des
 * comparaisons de D81 : d'abord ce qui ferme le dossier (l'exclusion, puis
 * l'issue), ensuite ce qui manque (la configuration), enfin le calcul.
 */
export function computeIndemnityCeiling(input: IndemnityInput): IndemnityCeiling {
  // ① GAR-05 — une exclusion ferme le dossier avant tout calcul. Elle passe
  //    AVANT l'issue : un colis saisi en douane n'est pas couvert, que le
  //    litige soit tranché pour l'Expéditeur ou non.
  if (input.customsSeizureOfNonCompliantParcel === true) {
    return { ...VIDE, blockedBy: "EXCLUDED_CUSTOMS_SEIZURE" };
  }

  // ② « Versée uniquement à l'issue d'un litige tranché en faveur de
  //    l'Expéditeur. » Un litige REJETÉ ne doit rien. Un litige NON TRANCHÉ,
  //    lui, n'est pas un refus : on continue, parce que le plafond est
  //    justement ce qu'il faut connaître avant de trancher.
  if (input.outcome !== null && !isInShipperFavour(input.outcome)) {
    return { ...VIDE, blockedBy: "OUTCOME_NOT_IN_SHIPPER_FAVOUR" };
  }

  // ③ Le plafond du niveau souscrit. ABSENT ≠ ZÉRO : on ne devine pas un
  //    engagement qui figure aux CGU.
  if (input.capCents === null || !Number.isFinite(input.capCents)) {
    return { ...VIDE, blockedBy: "NO_CAP_CONFIGURED" };
  }

  // **UN NaN TRAVERSE `Math.trunc` PUIS `Math.max`** — `Math.max(0, NaN)` vaut
  // NaN, pas 0, et le NaN se propageait jusqu'au plafond rendu. C'est la
  // famille du défaut trouvé par A224 lot 3 (`formatExpiresIn` rendait
  // « NaN mois » parce que *toute comparaison avec NaN est fausse*), ici dans
  // un calcul d'argent. On normalise donc en une seule porte, et une fiche
  // balaie les entrées aberrantes.
  const centimes = (v: unknown): number =>
    typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.trunc(v)) : 0;

  const declared = centimes(input.declaredValueCents);
  const cap = centimes(input.capCents);
  const justifie =
    typeof input.justifiedValueCents === "number" && Number.isFinite(input.justifiedValueCents)
      ? centimes(input.justifiedValueCents)
      : null;

  // ④ Le plafond opposable au médiateur : la valeur déclarée et le plafond du
  //    niveau. La valeur justifiée ne le borne PAS — elle borne ce qu'il
  //    accorde, et un médiateur a besoin des deux chiffres séparément.
  const ceilingCents = Math.min(declared, cap);
  const determinedBy: IndemnityCeiling["determinedBy"] = declared <= cap ? "DECLARED_VALUE" : "TIER_CAP";

  if (justifie === null) return { ceilingCents, determinedBy, blockedBy: null, payableCents: null };

  // ⑤ Une fois la valeur justifiée établie, le minimum des TROIS.
  const payableCents = Math.min(ceilingCents, justifie);
  return {
    ceilingCents,
    determinedBy: justifie < ceilingCents ? "JUSTIFIED_VALUE" : determinedBy,
    blockedBy: null,
    payableCents,
  };
}

/**
 * **LE PLAFOND DU NIVEAU SOUSCRIT, ET POURQUOI IL PEUT ÊTRE ABSENT.**
 *
 * `EXTENDED_500` a le sien au catalogue (`protection.extendedCapCents`).
 * **`BASIC` n'en a aucun** — ni au catalogue, ni dans `PRICING_PARAMS` — et
 * c'est le niveau par DÉFAUT de toute réservation
 * (`deal-request.service.ts` : `protection: input.protection ?? "BASIC"`).
 *
 * Cette fonction rend donc `null` pour `BASIC`, et `null` **n'est pas 0** : il
 * remonte jusqu'au médiateur sous la forme `NO_CAP_CONFIGURED`, c'est-à-dire
 * « personne n'a encore dit ce que ce niveau couvre ». *Un trou de
 * configuration qui se présente comme une décision est un trou qu'on ne
 * comblera jamais.*
 */
export function tierCapCents(
  tier: GuaranteeTier,
  params: { protectionExtendedCapCents: number; protectionBasicCapCents?: number | null }
): number | null {
  if (tier === "EXTENDED_500") return params.protectionExtendedCapCents;
  const basic = params.protectionBasicCapCents;
  return typeof basic === "number" && Number.isFinite(basic) ? basic : null;
}
