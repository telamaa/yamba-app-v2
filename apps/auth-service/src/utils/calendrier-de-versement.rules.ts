import {
  JOURS_DANCRAGE,
  type CalendrierDeVersement,
  type JourDAncrage,
} from "@packages/api-contracts";

/**
 * calendrier-de-versement.rules.ts — le SEGMENT DU MILIEU, enfin lu (R41.14 ③ / D326)
 * ====================================================================================
 * **Le circuit de l'argent a trois segments, et le produit n'en annonçait que
 * deux.**
 *
 *   ① la fenêtre de vérification — fixée par **Yamba**
 *      (`dispute.verificationWindowDays`, servie depuis D323, dite juste depuis D325) ;
 *   ② le **calendrier de versement du compte Stripe** — fixé par **Stripe et le
 *      Voyageur** (`settings.payouts.schedule`) : **zéro occurrence dans tout le
 *      dépôt avant ce fichier** ;
 *   ③ le crédit de la banque — « sous 2 à 7 jours », une estimation maison.
 *
 * `TRANSFER_PAYOUT` appelle `stripe.transfers.create` : l'argent arrive dans le
 * **solde Stripe** du compte connecté, **pas sur son compte bancaire**. Les
 * écrans disaient « partis vers ton compte le {date} · 2 à 7 jours pour
 * arriver » — *ils sautaient le segment ② en entier.* Si le calendrier est
 * hebdomadaire, « 2 à 7 jours » peut être faux ; **s'il est MANUEL, l'argent ne
 * part jamais tout seul.**
 *
 * ── LA DONNÉE ÉTAIT À UN CHAMP, ET LE CODE LA JETAIT ───────────────────────
 * `GET /carrier/onboarding/stripe/status` appelle **déjà** `accounts.retrieve`
 * et lit six champs de la réponse. Le calendrier est dans la **même** réponse :
 * le servir ne coûte **aucun appel de plus**. *Un produit qui interroge un tiers
 * et jette la moitié de sa réponse ne manque pas d'information : il manque de
 * lecture.*
 *
 * ── POURQUOI UNE RÈGLE PURE, ET PAS UNE PROJECTION DANS LE CONTRÔLEUR ──────
 * Même raison que `statut-de-versement.rules.ts` juste à côté : *le serveur
 * décide, l'écran reflète.* Aucun nom de champ Stripe ne doit traverser le
 * contrat — Stripe peut renommer `weekly_anchor` sans nous prévenir, et les deux
 * fronts recopieraient alors la même dérive. Le contrat porte quatre rythmes
 * français ; ce fichier est le seul endroit du dépôt qui connaisse leur
 * orthographe anglaise.
 *
 * ── ET L'ABSENCE EST UN RÉSULTAT, PAS UN REPLI ─────────────────────────────
 * Un calendrier illisible rend `null`, et l'écran ne dit **rien**. C'est le
 * troisième cas de D325 (1C) appliqué à un bloc entier : *dire moins, jamais
 * faux.* Inventer « tous les jours » parce que c'est le cas le plus fréquent
 * serait exactement le défaut que D323 puis D325 ont corrigé.
 */

/**
 * Ce que Stripe rend sous `account.settings.payouts.schedule`, en types LARGES.
 *
 * Volontairement pas le type du SDK : cette règle doit rester éprouvable avec
 * des objets nus, et doit survivre à une valeur que le SDK ne connaît pas encore
 * (`interval` est une chaîne ouverte côté API). *Un type qui promet plus que le
 * réseau ne tient pas la promesse, il la cache.*
 */
export type CalendrierStripe = {
  interval?: string | null;
  delay_days?: number | null;
  weekly_anchor?: string | null;
  monthly_anchor?: number | null;
};

/** Un entier positif ou nul, sinon `null`. Stripe peut rendre `null`. */
function joursValides(valeur: unknown): number | null {
  return typeof valeur === "number" && Number.isInteger(valeur) && valeur >= 0 ? valeur : null;
}

function jourDAncrageValide(valeur: unknown): JourDAncrage | null {
  if (typeof valeur !== "string") return null;
  const bas = valeur.trim().toLowerCase();
  return (JOURS_DANCRAGE as readonly string[]).includes(bas) ? (bas as JourDAncrage) : null;
}

/** Le quantième d'un mois : 1 à 31. Stripe ramène le 29-31 au dernier jour. */
function quantiemeValide(valeur: unknown): number | null {
  return typeof valeur === "number" && Number.isInteger(valeur) && valeur >= 1 && valeur <= 31
    ? valeur
    : null;
}

/**
 * **Le cœur de la règle, et ses deux refus.**
 *
 * ① Un `interval` inconnu (ou absent) rend `null` — on ne devine pas.
 * ② Un `weekly`/`monthly` **sans ancrage lisible** rend `null` aussi : la phrase
 *    de ces deux rythmes EST l'ancrage (« chaque lundi », « le 5 de chaque
 *    mois »). *Annoncer un rythme dont on ne peut pas nommer le jour, c'est
 *    annoncer qu'on ne sait pas, avec l'air de savoir.* Stripe fournit toujours
 *    l'ancrage pour ces deux rythmes : cette branche est une ceinture, pas un
 *    cas attendu.
 */
export function calendrierDeVersement(
  schedule: CalendrierStripe | null | undefined
): CalendrierDeVersement | null {
  if (!schedule || typeof schedule !== "object") return null;

  const battement = joursValides(schedule.delay_days);

  switch (typeof schedule.interval === "string" ? schedule.interval.trim().toLowerCase() : null) {
    case "daily":
      return {
        rythme: "QUOTIDIEN",
        joursDeBattement: battement,
        jourDAncrage: null,
        quantiemeDAncrage: null,
      };

    case "weekly": {
      const jour = jourDAncrageValide(schedule.weekly_anchor);
      if (jour === null) return null;
      return {
        rythme: "HEBDOMADAIRE",
        joursDeBattement: battement,
        jourDAncrage: jour,
        quantiemeDAncrage: null,
      };
    }

    case "monthly": {
      const quantieme = quantiemeValide(schedule.monthly_anchor);
      if (quantieme === null) return null;
      return {
        rythme: "MENSUEL",
        joursDeBattement: battement,
        jourDAncrage: null,
        quantiemeDAncrage: quantieme,
      };
    }

    /**
     * **`manual` n'est pas un rythme, c'est un arrêt.** Les trois autres disent
     * QUAND l'argent part ; celui-ci dit qu'il **ne part pas** tant que le
     * titulaire ne déclenche pas un virement depuis son tableau de bord. Le
     * battement n'a aucun sens ici et n'est donc jamais rendu.
     */
    case "manual":
      return {
        rythme: "MANUEL",
        joursDeBattement: null,
        jourDAncrage: null,
        quantiemeDAncrage: null,
      };

    default:
      return null;
  }
}
