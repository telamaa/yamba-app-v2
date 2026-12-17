/**
 * rib-du-webhook.rules.ts — ce qu'un événement de compte externe dit du RIB (R62 lot 4, D341 § 1F).
 * ==================================================================================================
 * **Pure, zéro import** : éprouvable avec des objets nus, comme `rib-de-stripe.rules.ts` côté
 * auth-service et `webhook-deja-vu` ici même.
 *
 * ── POURQUOI CE LOT PASSE AVANT LE LOT 3, CONTRE MON PROPRE AUDIT ───────────
 * Le lot 3 promet un e-mail *« ton RIB a été modifié »*. **Yamba ne peut pas savoir qu'il a été
 * modifié sans ces événements** : depuis R62 lot 2, le changement se fait **chez Stripe**, dans le
 * composant intégré, **sans passer par aucune route de Yamba**. *Un découpage se vérifie en
 * demandant ce que chaque lot SAIT au moment où il s'exécute.*
 *
 * Jusqu'ici, `bankAccountLast4` n'était rafraîchi qu'**en passant** : quand quelqu'un appelait
 * `stripe.accounts.retrieve` (R58.1, puis D326). *Une donnée rafraîchie en passant est une donnée
 * qui a l'âge de la dernière visite.*
 *
 * ── LES CINQ REFUS, ET CHACUN A SON MOTIF ───────────────────────────────────
 *   ① **une CARTE n'est pas un RIB** — `external_accounts` mélange `bank_account` et `card`, et la
 *      lecture du RIB refuse déjà les cartes (R58.1 ①). *Afficher le last4 d'une carte sous « Ton
 *      compte bancaire » serait un mensonge poli* ;
 *   ② **un last4 illisible n'est pas un last4** — Stripe peut rendre `null`, et un champ renommé
 *      rendrait n'importe quoi ;
 *   ③ **un compte SUPPRIMÉ qui n'était pas celui qu'on montrait ne change rien à ce qu'on
 *      montre** — sans ce refus, supprimer un vieux compte effacerait le RIB affiché ;
 *   ④ **un compte qui se déclare NON par défaut ne remplace pas celui qu'on montre** — un Voyageur
 *      peut en tenir plusieurs, et l'écran montre celui que Stripe DÉSIGNE (`ribDeStripe`, même
 *      règle). *On ne devine pas lequel est le bon ; on prend celui que Stripe désigne* ;
 *   ⑤ **un type d'événement étranger ne décide de rien.**
 *
 * ── ⚠️ ET LA DISTINCTION QUI PORTE LA SÉCURITÉ DU LOT ───────────────────────
 * **Le tampon et la valeur ne suivent pas la même règle**, et les confondre serait un défaut de
 * sécurité :
 *
 *   · `bankAccountChangedAt` est **le signal de protection des versements** (D341 § 1G). Il se pose
 *     dès qu'un compte **bancaire** de ce Voyageur bouge, **même si l'écran n'a rien à changer** —
 *     *une protection qui doute doit se déclencher, pas se taire* ;
 *   · `bankAccountLast4` est **ce que l'écran montre**. Il ne bouge que si l'événement concerne
 *     **le compte montré** ou s'il se **désigne** comme celui-là.
 *
 * D'où une union discriminée à quatre branches, et non un `string | null | undefined` dont les
 * trois valeurs voudraient dire trois choses — *c'est exactement le piège du `null` contre
 * l'ABSENT, payé six fois par ce dépôt.*
 */

/** Les trois types d'événement que ce lot écoute, nommés plutôt que devinés. */
export const EVENEMENTS_DE_COMPTE_EXTERNE = [
  "account.external_account.created",
  "account.external_account.updated",
  "account.external_account.deleted",
] as const;
export type EvenementDeCompteExterne = (typeof EVENEMENTS_DE_COMPTE_EXTERNE)[number];

export function estUnEvenementDeCompteExterne(type: string): type is EvenementDeCompteExterne {
  return (EVENEMENTS_DE_COMPTE_EXTERNE as readonly string[]).includes(type);
}

/**
 * Ce que porte l'événement, **en types LARGES** plutôt que ceux du SDK.
 *
 * Même motif que `rib-de-stripe.rules.ts` et D326 : *un type qui promet plus que le réseau ne tient
 * pas la promesse, il la cache.* `object` est une chaîne ouverte côté API, et la règle doit
 * survivre à une valeur que le SDK ne connaît pas encore.
 */
export type CompteExterneDuWebhook = {
  /** `"bank_account"`, `"card"`, ou autre chose un jour. */
  espece?: string | null;
  last4?: string | null;
  /** `default_for_currency` : Stripe DÉSIGNE ce compte comme celui des versements. */
  defaut?: boolean | null;
};

/** Pourquoi la règle a décidé ce qu'elle a décidé — journalisé, jamais servi au client. */
export type MotifDuRib =
  | "pas-un-evenement-de-rib"
  | "pas-un-compte-bancaire"
  | "last4-illisible"
  | "supprime-mais-pas-celui-affiche"
  | "pas-le-compte-designe"
  | "supprime-et-c-etait-celui-affiche"
  | "compte-designe"
  | "premier-compte-connu";

/**
 * L'effet, en **quatre branches** :
 *
 *   · `ignorer` — ni tampon, ni valeur ;
 *   · `noter-le-changement` — **le tampon seul** : un compte bancaire a bougé, l'écran n'a rien à
 *     changer, mais la protection des versements doit le savoir ;
 *   · `enregistrer` — tampon **et** nouvelle valeur ;
 *   · `oublier` — tampon **et** valeur remise à `null`, parce qu'on ne sait plus quoi montrer.
 */
export type EffetSurLeRib =
  | { quoi: "ignorer"; pourquoi: MotifDuRib }
  | { quoi: "noter-le-changement"; pourquoi: MotifDuRib }
  | { quoi: "enregistrer"; last4: string; pourquoi: MotifDuRib }
  | { quoi: "oublier"; pourquoi: MotifDuRib };

/** Quatre chiffres, et rien d'autre — la même définition que `rib-de-stripe.rules.ts`. */
function last4Valide(valeur: unknown): string | null {
  return typeof valeur === "string" && /^\d{4}$/.test(valeur.trim()) ? valeur.trim() : null;
}

export function effetSurLeRib(
  type: string,
  compte: CompteExterneDuWebhook | null | undefined,
  last4Enregistre: string | null | undefined,
): EffetSurLeRib {
  if (!estUnEvenementDeCompteExterne(type)) {
    return { quoi: "ignorer", pourquoi: "pas-un-evenement-de-rib" };
  }
  // ① *Une carte n'est pas un RIB* (R58.1 ①). Et un `object` absent n'est pas une preuve que c'en
  //    est un : on exige la valeur, on ne la suppose pas.
  if (compte?.espece !== "bank_account") {
    return { quoi: "ignorer", pourquoi: "pas-un-compte-bancaire" };
  }

  const observe = last4Valide(compte.last4);
  const enregistre = last4Valide(last4Enregistre);

  if (type === "account.external_account.deleted") {
    // ③ Supprimer un compte qu'on ne montrait pas ne change pas ce qu'on montre — mais **un
    //    compte bancaire a bougé**, donc le tampon se pose quand même.
    if (observe === null || enregistre === null || observe !== enregistre) {
      return { quoi: "noter-le-changement", pourquoi: "supprime-mais-pas-celui-affiche" };
    }
    // *« Je ne sais plus » n'est pas « rien » — mais ici c'est bien « rien à montrer ».* Stripe
    // enverra `created`/`updated` pour le remplaçant, et `account.updated` avec ses drapeaux.
    return { quoi: "oublier", pourquoi: "supprime-et-c-etait-celui-affiche" };
  }

  // ② Un last4 qu'on ne sait pas lire ne remplace rien — *« je ne sais plus » n'est pas « ça a
  //    changé »*, le piège du `null` payé six fois (R58.1).
  if (observe === null) {
    return { quoi: "noter-le-changement", pourquoi: "last4-illisible" };
  }

  // ④ Stripe désigne-t-il ce compte ? S'il dit explicitement NON et qu'on en montre un AUTRE, on
  //    garde celui qu'on montre : *on prend celui que Stripe désigne, et à défaut le premier de la
  //    bonne espèce* (`ribDeStripe`, la même règle vue de l'autre côté).
  if (compte.defaut === false && enregistre !== null && enregistre !== observe) {
    return { quoi: "noter-le-changement", pourquoi: "pas-le-compte-designe" };
  }

  return {
    quoi: "enregistrer",
    last4: observe,
    pourquoi: enregistre === null ? "premier-compte-connu" : "compte-designe",
  };
}

/**
 * **R62 LOT 3 — FAUT-IL PRÉVENIR LE VOYAGEUR ?** (D341 § 1F)
 *
 * ── LE REFUS QUI COMPTE : UNE PREMIÈRE SAISIE N'EST PAS UN CHANGEMENT ───────
 * `premier-compte-connu` veut dire que Yamba ne connaissait **aucun** RIB avant : c'est une
 * **saisie**, pas un remplacement. Écrire *« ton RIB a été modifié »* à quelqu'un qui vient de
 * renseigner le sien pour la première fois serait **une fausse alerte de sécurité** — et *une
 * fausse alerte de sécurité apprend à ignorer les vraies.*
 *
 * C'est exactement le refus que `ribAChange` porte déjà de l'autre côté (R58.1) : *« passer de
 * « rien » à un premier RIB n'est pas un changement »*. **La même règle, au même endroit du
 * raisonnement, des deux côtés du produit.**
 *
 * ── ET LE RESTE ALERTE, MÊME QUAND L'ÉCRAN NE CHANGE PAS ────────────────────
 * Un second compte ajouté, un compte supprimé, un last4 qu'on ne sait pas lire : **quelqu'un a
 * touché aux coordonnées bancaires d'un compte qui en avait déjà**. L'objet de l'e-mail n'est pas
 * « ton affichage a changé », c'est *« quelqu'un a touché à ton argent — est-ce toi ? »*.
 *
 * > *Une protection qui doute doit se déclencher, pas se taire.*
 */
export function fautIlAlerterLeVoyageur(effet: EffetSurLeRib): boolean {
  if (effet.quoi === "ignorer") return false;
  return effet.pourquoi !== "premier-compte-connu";
}
