/**
 * etat-du-versement.ts — OÙ EST L'ARGENT, de bout en bout (R41.13 ③).
 * ===================================================================
 * **Pur, zéro import d'infrastructure.**
 *
 * ── LE DÉFAUT QUE CE MODULE CORRIGE ────────────────────────────────────────
 * `payoutStatus` vaut `PENDING · SENT · FAILED · FROZEN · REVERSED`, et **`SENT`
 * veut dire « le transfert est parti », pas « l'argent est à la banque »** :
 *
 * ```
 * carte → [capture] → solde YAMBA → [transfer] → solde VOYAGEUR → [payout] → banque
 *                      4 jours       payoutStatus = SENT          SENT S'ARRÊTE ICI
 * ```
 *
 * La question de l'utilisateur — *« savoir où se trouve l'argent : bloqué chez
 * Yamba, en cours de versement, versé »* — porte sur **trois endroits**, et un
 * seul statut y répondait.
 *
 * ── LA SUBTILITÉ QUI COMMANDE LE MODÈLE, ET ELLE EST MESURÉE ───────────────
 * **Le virement bancaire n'est pas par réservation.** Stripe **agrège** : un
 * seul virement vers la banque couvre plusieurs transferts. Poser un statut
 * bancaire sur le `Booking` serait donc **faux** — on écrirait N fois le même
 * fait, et deux copies du même fait divergent.
 *
 * > *Le transfert appartient à la réservation. Le virement bancaire appartient
 * > au Voyageur.*
 *
 * D'où **deux axes** et **un libellé dérivé** :
 *   · **axe A**, par réservation : `payoutStatus` — où en est CE transfert ;
 *   · **axe B**, par Voyageur : son compte peut-il être viré, et quand l'a-t-il
 *     été — porté par `CarrierPage` ;
 *   · le **libellé** est calculé des deux, et c'est LUI qu'on affiche. Jamais
 *     les deux statuts bruts : *deux statuts côte à côte font deviner leur
 *     composition au lecteur.*
 *
 * ── LE PIÈGE QUI COÛTERAIT DEUX FOIS ───────────────────────────────────────
 * Quand la banque rejette, **l'argent n'est pas perdu : il revient sur le solde
 * Stripe du Voyageur**. `payoutStatus` ne doit donc **surtout pas** passer à
 * `FAILED` — le transfert, lui, a réussi. *Confondre les deux ferait croire à
 * Yamba qu'elle doit re-transférer, et elle paierait deux fois.* Le rejet vit
 * sur l'axe B, et ce module le garde séparé par construction.
 *
 * ── POURQUOI UN LIBELLÉ EN CLÉ, ET PAS UNE PHRASE ──────────────────────────
 * La fonction rend une **clé i18n** et les données dont la phrase a besoin.
 * Doctrine du dépôt : *une règle ne rend que des CODES* (D44) — c'est ce qui la
 * rend testable sans dictionnaire, et traduisible sans la toucher.
 */

/**
 * **L'ÉTAPE BANCAIRE, PAR VOYAGEUR — R41.13 ③ (affichage).**
 *
 * Les clés ci-dessous sont celles de l'axe B **seul**, c'est-à-dire la question
 * *« mon compte peut-il être viré, et l'a-t-il été ? »* — posée une fois pour le
 * Voyageur, jamais par réservation : **Stripe agrège** les virements vers la
 * banque, et l'écrire par réservation serait écrire N fois le même fait.
 *
 * C'est le sous-ensemble de `CLES_DE_VERSEMENT` qui ne dépend pas de l'axe A :
 * *un vocabulaire partagé évite deux façons de dire la même chose.*
 */
export const CLES_DE_LA_BANQUE = [
  "bankArrived",
  // `bankOnItsWay` n'est PAS ici, et une fiche l'a imposé : « en route » suppose
  // de savoir qu'un transfert est parti, donc l'axe A. L'axe B seul ne peut pas
  // le dire — *une clé qu'aucune combinaison ne produit est une traduction
  // morte*, et celle-ci a été attrapée avant même d'exister au dictionnaire.
  "bankVerification",
  "bankRejected",
  "bankNoAccount",
  "bankRequirements",
  "bankRestricted",
  "bankUnknown",
] as const;

export type CleDeLaBanque = (typeof CLES_DE_LA_BANQUE)[number];

/** Axe A — l'état du TRANSFERT, par réservation. */
export type EtatDuTransfert = "PENDING" | "SENT" | "FAILED" | "FROZEN" | "REVERSED" | null;

/** Axe B — ce qui empêche le virement bancaire, par Voyageur. */
export type BlocageBancaire =
  | "AWAITING_BANK_ACCOUNT"
  | "BANK_VERIFICATION"
  | "BANK_REJECTED"
  | "REQUIREMENTS_DUE"
  | "ACCOUNT_RESTRICTED"
  | null;

/** L'issue du dernier virement bancaire connu, par Voyageur. */
export type DernierVirementBancaire = "PAID" | "FAILED" | null;

export type SignauxDeVersement = {
  /** Axe A. */
  transfert: EtatDuTransfert;
  /** Axe B — `null` = rien ne bloque. */
  blocage: BlocageBancaire;
  /** Axe B — ce que Stripe a dit du dernier virement vers la banque. */
  dernierVirement?: DernierVirementBancaire;
  /** Fin de la fenêtre de vérification, quand elle est connue (ISO ou Date). */
  echeance?: string | Date | null;
};

/**
 * Les clés de libellé, **fermées**. Un ensemble fermé est ce qui permet à une
 * fiche d'exiger que les deux fronts les traduisent TOUTES — l'angle mort de
 * D83 (une clé calculée que ni `tsc` ni le contrôle i18n ne voient).
 */
export const CLES_DE_VERSEMENT = [
  "awaitingHandover",
  "scheduled",
  "onItsWay",
  "arrived",
  "blockedBankVerification",
  "blockedBankRejected",
  "blockedNoBankAccount",
  "blockedRequirements",
  "blockedAccountRestricted",
  "frozenDispute",
  "reversedAdmin",
  "unknown",
] as const;

export type CleDeVersement = (typeof CLES_DE_VERSEMENT)[number];

export type LibelleDeVersement = {
  cle: CleDeVersement;
  /** `true` quand l'argent a quitté Yamba — l'attente n'est plus de son fait. */
  partiDeChezYamba: boolean;
  /** `true` quand quelque chose attend un geste du Voyageur. */
  demandeUnGeste: boolean;
  /** Reprise de l'échéance, seulement quand le libellé l'utilise. */
  echeance: string | null;
};

const iso = (v: string | Date | null | undefined): string | null => {
  if (!v) return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v.toISOString();
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
};

/**
 * **L'ÉTAPE BANCAIRE, DÉRIVÉE DE L'AXE B SEUL.**
 *
 * Elle répond à la question que `payoutStatus` ne sait pas poser : *l'argent
 * transféré est-il ARRIVÉ ?* Jusqu'à R41.13 ③, Yamba ne pouvait l'apprendre —
 * elle n'écoutait que `payout.failed`.
 *
 * L'ordre suit ce qui demande un geste : un **blocage** d'abord (il y a quelque
 * chose à faire ou à attendre), puis l'issue du dernier virement. *Un état qui
 * appelle une action prime sur un état qui informe.*
 *
 * `bankUnknown` est le cas franc : **aucun virement n'est encore connu**, et il
 * ne faut surtout pas le lire comme « rien n'arrive » — c'est le défaut que ce
 * dépôt paie depuis Prisma (*« rien » et « on ne sait pas » ne sont pas le même
 * « rien »*, D277 ②).
 */
export function libelleDeLaBanque(
  blocage: BlocageBancaire,
  dernierVirement?: DernierVirementBancaire
): CleDeLaBanque {
  switch (blocage) {
    case "BANK_VERIFICATION":
      return "bankVerification";
    case "BANK_REJECTED":
      return "bankRejected";
    case "AWAITING_BANK_ACCOUNT":
      return "bankNoAccount";
    case "REQUIREMENTS_DUE":
      return "bankRequirements";
    case "ACCOUNT_RESTRICTED":
      return "bankRestricted";
    default:
      break;
  }
  if (dernierVirement === "PAID") return "bankArrived";
  if (dernierVirement === "FAILED") return "bankRejected";
  return "bankUnknown";
}

/**
 * **LE LIBELLÉ, DÉRIVÉ DES DEUX AXES.**
 *
 * L'ordre des cas porte la hiérarchie des explications, comme l'ordre des refus
 * de `computeIndemnityCeiling` (D318) : d'abord ce qui FIGE le dossier (litige,
 * renversement), ensuite ce qui BLOQUE une fois l'argent parti, enfin le cours
 * normal. *Un litige en cours prime sur un compte bancaire incomplet : le
 * second n'a aucune importance tant que le premier n'est pas tranché.*
 */
export function libelleDuVersement(signaux: SignauxDeVersement): LibelleDeVersement {
  const echeance = iso(signaux.echeance);
  const base = { partiDeChezYamba: false, demandeUnGeste: false, echeance: null as string | null };

  // ① Ce qui fige le dossier, et qui n'a rien à voir avec la banque.
  if (signaux.transfert === "FROZEN") return { ...base, cle: "frozenDispute" };
  if (signaux.transfert === "REVERSED") return { ...base, cle: "reversedAdmin" };

  // ② L'argent n'a pas encore quitté Yamba.
  if (signaux.transfert === "PENDING" || signaux.transfert === null) {
    return echeance
      ? { ...base, cle: "scheduled", echeance }
      : { ...base, cle: "awaitingHandover" };
  }

  // ③ `FAILED` est l'échec du TRANSFERT, pas du virement bancaire : l'argent est
  //    encore chez Yamba, et c'est le compte du Voyageur qui n'est pas prêt.
  if (signaux.transfert === "FAILED") {
    switch (signaux.blocage) {
      case "AWAITING_BANK_ACCOUNT":
        return { ...base, cle: "blockedNoBankAccount", demandeUnGeste: true };
      case "REQUIREMENTS_DUE":
        return { ...base, cle: "blockedRequirements", demandeUnGeste: true };
      case "ACCOUNT_RESTRICTED":
        return { ...base, cle: "blockedAccountRestricted", demandeUnGeste: true };
      default:
        return { ...base, cle: "blockedNoBankAccount", demandeUnGeste: true };
    }
  }

  // ④ `SENT` : le transfert a réussi. À partir d'ici, l'argent a QUITTÉ Yamba —
  //    et c'est l'axe B qui dit ce qu'il devient.
  const parti = { ...base, partiDeChezYamba: true };
  switch (signaux.blocage) {
    case "BANK_VERIFICATION":
      return { ...parti, cle: "blockedBankVerification" };
    case "BANK_REJECTED":
      return { ...parti, cle: "blockedBankRejected", demandeUnGeste: true };
    case "AWAITING_BANK_ACCOUNT":
      return { ...parti, cle: "blockedNoBankAccount", demandeUnGeste: true };
    case "REQUIREMENTS_DUE":
      return { ...parti, cle: "blockedRequirements", demandeUnGeste: true };
    case "ACCOUNT_RESTRICTED":
      return { ...parti, cle: "blockedAccountRestricted", demandeUnGeste: true };
    default:
      break;
  }
  // Rien ne bloque : reste à savoir si la banque a confirmé.
  if (signaux.dernierVirement === "PAID") return { ...parti, cle: "arrived" };
  if (signaux.dernierVirement === "FAILED") {
    return { ...parti, cle: "blockedBankRejected", demandeUnGeste: true };
  }
  return { ...parti, cle: "onItsWay" };
}

/* ── R43.1 / D333 — L'ÉTAPE BANCAIRE, UNE SEULE FOIS ──────────────────────── */

/**
 * Les faits bancaires tels que la base les porte, sur la page du Voyageur.
 *
 * **Tout est optionnel et tout peut être illisible** : ces champs sont écrits par
 * des webhooks, et un document créé avant leur existence ne les porte pas du tout
 * (le piège `null` / ABSENT que ce dépôt a payé six fois côté Prisma).
 */
export type FaitsBancaires = {
  payoutsBlockedReason?: string | null;
  bankAccountLast4?: string | null;
  bankAccountChangedAt?: string | Date | null;
  lastBankPayoutAt?: string | Date | null;
  lastBankPayoutStatus?: string | null;
} | null | undefined;

/** La forme servie au front : une CLÉ à traduire, jamais une phrase recomposée. */
export type EtapeBancaire = {
  state: CleDeLaBanque;
  last4: string | null;
  lastPayoutAt: string | null;
  accountChangedAt: string | null;
};

const BLOCAGES: readonly string[] = [
  "AWAITING_BANK_ACCOUNT",
  "BANK_VERIFICATION",
  "BANK_REJECTED",
  "REQUIREMENTS_DUE",
  "ACCOUNT_RESTRICTED",
];

/**
 * **LA PROJECTION DE L'ÉTAPE BANCAIRE, ET ELLE N'A QU'UN DOMICILE.**
 *
 * R43.1 : l'écran « Compte de versement » disait *« ton compte est vérifié »* sans
 * jamais dire **de quel compte il parle** — *un écran qui ne nomme pas le compte
 * répond à côté de son propre titre*. Deux services doivent donc servir ces quatre
 * faits, et la veille de ce lot un seul le faisait, avec son propre calcul.
 *
 * *Une source de vérité qu'on n'importe pas est un commentaire* (D110) : la
 * projection vit ici, les deux services l'appellent.
 *
 * **Et elle ne CROIT pas la base.** La version précédente transtypait en aveugle
 * (`as Parameters<typeof libelleDeLaBanque>[0]`) : un `payoutsBlockedReason`
 * inconnu — renommé, ou écrit par un service plus ancien — serait entré dans le
 * `switch` et serait ressorti par son `default`, c'est-à-dire **en se faisant
 * passer pour « aucun blocage »**. Ici, ce qui n'est pas dans la liste FERMÉE vaut
 * `null`, et `null` veut dire « rien ne bloque » parce que c'est le seul sens
 * qu'on puisse lui donner sans inventer.
 */
export function etapeBancaire(faits: FaitsBancaires): EtapeBancaire | null {
  if (faits === null || faits === undefined) return null;
  const brut = faits.payoutsBlockedReason ?? null;
  const blocage = (brut !== null && BLOCAGES.includes(brut) ? brut : null) as BlocageBancaire;
  const dernier = faits.lastBankPayoutStatus;
  const virement: DernierVirementBancaire =
    dernier === "PAID" || dernier === "FAILED" ? dernier : null;
  return {
    state: libelleDeLaBanque(blocage, virement),
    last4: faits.bankAccountLast4 ?? null,
    lastPayoutAt: iso(faits.lastBankPayoutAt),
    accountChangedAt: iso(faits.bankAccountChangedAt),
  };
}
