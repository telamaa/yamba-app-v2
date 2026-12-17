/**
 * session-de-compte.rules.ts — ce qu'une session de compte Connect AUTORISE (R62, D341).
 * =======================================================================================
 * **Pure, zéro import** : éprouvable avec des objets nus, comme `rib-de-stripe.rules.ts`
 * et `calendrier-de-versement.rules.ts`.
 *
 * ── POURQUOI CE FICHIER EXISTE ──────────────────────────────────────────────
 * Un composant Connect intégré **ne reçoit jamais la clé secrète** : il reçoit le
 * `client_secret` d'une `AccountSession` créée par le serveur **pour un compte et pour une
 * liste de composants**. Ce secret est donc une **autorisation**, et une autorisation se
 * décide — elle ne se compose pas au fil de l'appel.
 *
 * > *Un secret de session est une autorisation : il se demande par USAGE, jamais « pour tout ».*
 *
 * D'où un **usage fermé** (`rib`, `activation`) plutôt qu'une liste de composants envoyée par
 * le client. Si le client choisissait les composants, le serveur signerait ce qu'on lui
 * demande : un front compromis, ou simplement un futur écran négligent, obtiendrait
 * `financial_account` ou `issuing_card` pour la page « mon RIB ».
 *
 * ── CE QUE LA MESURE A CORRIGÉ DANS L'AUDIT R62 ─────────────────────────────
 * L'audit annonçait qu'il fallait **« activer `external_account_collection` »**. Mesuré dans
 * les types du SDK installé (`node_modules/stripe/types/AccountSessions.d.ts`) :
 *
 *   « *Whether external account collection is enabled. […] **The default value for this
 *   feature is `true`**.* »
 *
 * **Le drapeau était déjà à `true` par défaut.** Ce qui manquait n'était pas le drapeau,
 * c'était **le composant**. *Un audit qui nomme un drapeau à lever là où il manque un écran
 * fait chercher au mauvais endroit* — et la correction est écrite ici plutôt que tue, parce
 * que le même raisonnement reviendra au lot suivant.
 *
 * On l'écrit quand même **explicitement**, avec les quatre autres : *un défaut écrit des deux
 * côtés d'un contrat dérive* (D100) — le jour où Stripe change une valeur par défaut, un
 * drapeau implicite change de sens en silence.
 *
 * ── ⛔ ET UNE SECONDE LIMITE DE « TOUT DANS YAMBA », MESURÉE ICI ─────────────
 * `disable_stripe_user_authentication` ne peut valoir `true` que *« for accounts where
 * `controller.requirement_collection` is `application` »* — c'est-à-dire les comptes dont la
 * plateforme est responsable de la collecte (Custom). Le dépôt crée `type: "express"`
 * (`carrier.controller.ts`), donc **ce drapeau est hors de portée** : en changeant son RIB
 * dans le composant intégré, le Voyageur **passera par une authentification Stripe**.
 *
 * Ce n'est ni un défaut ni un oubli : c'est la **même famille** que la limite déjà nommée par
 * D341 § 1E (le Contrat d'utilisation du service s'accepte au dernier écran). On l'écrit
 * `false` **explicitement** pour que personne ne le lise comme un choix de Yamba.
 */

/** Les usages pour lesquels Yamba sait ouvrir une session. **Liste fermée.** */
export const USAGES_DE_SESSION = ["rib", "activation"] as const;
export type UsageDeSession = (typeof USAGES_DE_SESSION)[number];

/**
 * ⚠️ **Un usage inconnu n'est pas « l'usage par défaut ».**
 *
 * Sans ce refus, une faute de frappe (`"ribs"`) ou un paramètre absent donnerait soit une
 * session vide, soit — pire — celle de l'usage écrit en premier. *Un aiguillage sans refus
 * est un aiguillage qui choisit pour vous.*
 */
export function estUnUsageDeSession(valeur: unknown): valeur is UsageDeSession {
  return typeof valeur === "string" && (USAGES_DE_SESSION as readonly string[]).includes(valeur);
}

/**
 * Les composants de la session, **en types larges** plutôt que ceux du SDK.
 *
 * Même motif que `rib-de-stripe.rules.ts` et D326 : *un type qui promet plus que le réseau ne
 * tient pas la promesse, il la cache.* La règle doit rester éprouvable sans charger le SDK,
 * et le contrôleur la passe telle quelle à `stripe.accountSessions.create`.
 */
export type ComposantsDeSession = Readonly<Record<string, { enabled: boolean; features: Readonly<Record<string, boolean>> }>>;

/**
 * ⚠️ **LA FENÊTRE SUDO N'EST PAS DEMANDÉE PAR TOUS LES USAGES, ET C'EST UNE DÉCISION.**
 *
 * · **`rib` : OUI.** La session autorise le **changement** du compte bancaire — le geste qui
 *   détourne l'argent d'un Voyageur vers un autre compte. `createStripeDashboardLink` exige
 *   déjà sudo pour exactement cette raison (« l'IBAN vit chez Stripe : geste sensible »,
 *   D65 1A / SES-03) : *une seconde porte vers le même geste demande la même clé, sinon la
 *   première n'était qu'un décor.*
 * · **`activation` : NON.** C'est le parcours d'inscription : exiger un code e-mail pour
 *   s'inscrire bloquerait l'inscription elle-même, et le compte ne porte encore **aucun
 *   argent**. *Un garde placé avant qu'il y ait quelque chose à garder ne protège rien et
 *   coûte un abandon.*
 */
export function exigeLaFenetreSudo(usage: UsageDeSession): boolean {
  return usage === "rib";
}

export function composantsDeLaSession(usage: UsageDeSession): ComposantsDeSession {
  if (usage === "rib") {
    return {
      payouts: {
        enabled: true,
        features: {
          /** **L'objet du lot** : le Voyageur ajoute et remplace son RIB sans quitter Yamba. */
          external_account_collection: true,

          /**
           * Le Voyageur voit et déclenche ses versements standards — c'est la page
           * « Versements » qu'il ouvrait jusqu'ici par un lien vers le Dashboard Stripe.
           */
          standard_payouts: true,

          /**
           * ⚠️ **Décision, et elle est révisable.** Le calendrier de versement est **lu en
           * direct** chez Stripe (D326, `calendrier-de-versement.rules.ts`) : le laisser
           * modifier ne fait donc mentir aucun écran. Et surtout, le Voyageur **peut déjà**
           * le changer par le lien Dashboard que ce même service lui sert
           * (`createStripeDashboardLink`). *Interdire dans un composant ce que le produit
           * sert déjà par une autre porte n'est pas une protection, c'est une incohérence.*
           */
          edit_payout_schedule: true,

          /**
           * ⛔ **Décision, et elle est révisable aussi — mais dans l'autre sens.** Un virement
           * instantané exige une **carte** comme destination, et la lecture du RIB de ce
           * dépôt **refuse délibérément les cartes** (R58.1 ① : *une CARTE n'est pas un
           * RIB* — afficher le last4 d'une carte sous « Ton compte bancaire » serait un
           * mensonge poli). L'activer laisserait le Voyageur ajouter une destination que le
           * produit **ne sait pas afficher**. *On n'ouvre pas une porte vers un objet que
           * l'écran d'en face ne sait pas nommer.*
           */
          instant_payouts: false,

          /** Hors de portée sur un compte Express — voir l'en-tête. Écrit, pas choisi. */
          disable_stripe_user_authentication: false,
        },
      },
    };
  }

  return {
    account_onboarding: {
      enabled: true,
      features: {
        /**
         * Le RIB fait partie des exigences de l'activation : le retirer ici obligerait à le
         * collecter ailleurs **pendant** l'inscription, c'est-à-dire à deux endroits.
         */
        external_account_collection: true,
        /** Hors de portée sur Express — voir l'en-tête. */
        disable_stripe_user_authentication: false,
      },
    },
  };
}

/**
 * ⚠️ **CE QUE CETTE RÈGLE NE PORTE PAS, ET IL FAUT L'ÉCRIRE ICI.**
 *
 * L'**inscription progressive** (`currently_due` plutôt que `eventually_due`) de D341 § 1D
 * **n'est pas un paramètre de la session** : `collectionOptions` est une propriété du
 * composant **côté client**. Le chercher ici au lot 5 ferait conclure à un oubli.
 *
 * *Une règle dit aussi où elle s'arrête, sinon la frontière se redécouvre.*
 */
export const OU_VIT_L_INSCRIPTION_PROGRESSIVE = "composant client (`collectionOptions`), pas la session";
