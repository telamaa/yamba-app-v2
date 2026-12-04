/**
 * etat-de-versement.ts — ce que l'ÉCRAN fait des cinq états (D168 lot 1b)
 * =======================================================================
 * Le lot 1a a donné au serveur un verdict unique : `statut-de-versement.rules.ts`
 * lit les signaux de Stripe (`details_submitted`, `charges_enabled`,
 * `payouts_enabled`, `requirements.*`) et rend UN des cinq états. Ce fichier-ci
 * ne décide rien : il dit, pour chaque état, **le ton de la carte et le geste
 * offert**. *Le serveur décide, le front reflète* — la règle du dépôt, et la
 * raison pour laquelle aucun seuil Stripe n'apparaît ici.
 *
 * ── POURQUOI CE FICHIER EXISTE EN DEUX COPIES IDENTIQUES ────────────────────
 * Quatrième fichier pur dupliqué octet pour octet entre les deux fronts, après
 * `pricing-example.ts` (D99), `search-facets.ts` (D100) et `parcel-weight.ts`
 * (D101), et pour la même raison : le téléphone ne doit pas tirer du code du
 * site dans son bundle (un `import` entre projets est une dépendance de BUILD,
 * D93), et les deux écrans doivent dire la même chose. Une fiche compare les
 * deux copies octet pour octet ; une autre confronte l'union recopiée ci-dessous
 * à la règle serveur lue au `readFileSync`.
 *
 * ── L'ÉTAT INCONNU N'EST PAS UN CAS D'ÉCOLE ─────────────────────────────────
 * Un sixième état (`REFUSE`) est NOMMÉ dans les dettes du chantier : le jour où
 * le serveur le servira, les applications déjà installées ne le connaîtront pas.
 * Un front qui retombe alors sur « configure ton compte » enverrait le membre
 * dans un parcours d'inscription pour un compte REFUSÉ. On ne retombe donc ni
 * sur le premier état ni sur le dernier, mais sur **aucun geste** : le ton
 * neutre, une phrase générique, et rien à toucher. *Quand on ne sait pas, on ne
 * propose pas — c'est la leçon de D83 (un code inconnu ne s'affiche jamais tel
 * quel) appliquée à un GESTE plutôt qu'à une phrase.*
 */

/**
 * Les cinq états, RECOPIÉS de `apps/auth-service/src/utils/statut-de-versement.rules.ts`.
 * Recopiés et non importés : ce module doit rester sans aucun import pour que le
 * harnais `testEnvironment: node` du mobile le charge (A223), et pour que Metro
 * ne tire pas de code serveur dans le bundle. Une fiche confronte cette liste au
 * fichier serveur lu sur le disque — c'est elle qui interdit la dérive.
 */
export const STATUTS_DE_VERSEMENT = [
  'NON_CONFIGURE',
  'INCOMPLET',
  'ACTION_REQUISE',
  'VERIFICATION_EN_COURS',
  'ACTIF',
] as const;

export type StatutDeVersement = (typeof STATUTS_DE_VERSEMENT)[number];

/**
 * Le ton de la carte. Ce ne sont PAS des couleurs : chaque front traduit le ton
 * dans sa propre peinture (`habillageDuTon` sur le téléphone, les jetons
 * Tailwind sur le site). *Une règle partagée qui nommerait `#FF9900` imposerait
 * la palette d'un front à l'autre.*
 *
 * **Ces cinq noms ne sont pas nouveaux : ce sont ceux de `ton-du-statut.ts`**
 * (D133), qui donne déjà un ton aux neuf statuts d'envoi et aux six statuts de
 * trajet, des deux côtés. Le premier jet de ce fichier en avait inventé un
 * cinquième jeu (« patience », « succes ») pour dire exactement la même chose —
 * *une source de vérité que l'on n'importe pas est un commentaire* (D110), et
 * un deuxième vocabulaire de tons aurait fait peindre le même sens de deux
 * façons. Le ton est donc RECOPIÉ d'elle, pas réinventé ; une fiche confronte
 * les deux listes.
 *
 * `alerte`, le cinquième, n'est volontairement utilisé par aucun des cinq états :
 * il reste libre pour le `REFUSE` nommé dans les dettes du chantier. *Aucun des
 * cinq états actuels n'est un échec* — un compte non configuré est un compte
 * qui n'a pas commencé, pas un compte rejeté.
 */
export const TONS_DE_VERSEMENT = ['neutre', 'encours', 'attention', 'fait', 'alerte'] as const;
export type TonDeVersement = (typeof TONS_DE_VERSEMENT)[number];

/**
 * Le geste offert. `aucun` n'est pas un trou : c'est le cas où il n'y a
 * RIEN à faire (vérification en cours, compte actif) ou rien à PROPOSER
 * (état inconnu). Une carte sans bouton est une réponse ; un bouton qui ne
 * mène nulle part n'en est pas une (A205).
 */
export const GESTES_DE_VERSEMENT = ['configurer', 'reprendre', 'corriger', 'aucun'] as const;
export type GesteDeVersement = (typeof GESTES_DE_VERSEMENT)[number];

export type ApparenceDeVersement = {
  ton: TonDeVersement;
  geste: GesteDeVersement;
};

/**
 * **`INCOMPLET` et `ACTION_REQUISE` portent le même ton et deux gestes
 * différents, et c'est l'arbitrage central de ce fichier.** Les deux pressent
 * également ; mais `INCOMPLET` veut dire *tu n'as jamais fini* (on REPREND là
 * où c'était) et `ACTION_REQUISE` veut dire *Stripe réclame quelque chose de
 * précis* (on CORRIGE, et l'écran peut nommer les exigences que le serveur
 * renvoie). Un libellé unique pour les deux ferait relire tout le formulaire à
 * quelqu'un à qui il ne manque qu'une pièce d'identité.
 */
const APPARENCES: Record<StatutDeVersement, ApparenceDeVersement> = {
  NON_CONFIGURE: { ton: 'neutre', geste: 'configurer' },
  INCOMPLET: { ton: 'attention', geste: 'reprendre' },
  ACTION_REQUISE: { ton: 'attention', geste: 'corriger' },
  // `encours` est le ton de « le produit travaille », et c'est bien le cas :
  // la vérification se fait sans le membre, et il n'a rien à toucher.
  VERIFICATION_EN_COURS: { ton: 'encours', geste: 'aucun' },
  ACTIF: { ton: 'fait', geste: 'aucun' },
};

/** L'apparence d'un état inconnu : voir l'en-tête. Neutre, et sans geste. */
export const APPARENCE_INCONNUE: ApparenceDeVersement = { ton: 'neutre', geste: 'aucun' };

export function estUnStatutDeVersement(valeur: unknown): valeur is StatutDeVersement {
  return (
    typeof valeur === 'string' && (STATUTS_DE_VERSEMENT as readonly string[]).includes(valeur)
  );
}

export function apparenceDeVersement(statut: unknown): ApparenceDeVersement {
  return estUnStatutDeVersement(statut) ? APPARENCES[statut] : APPARENCE_INCONNUE;
}

/**
 * La clé i18n de l'état. **Elle est CALCULÉE**, donc invisible à `tsc` comme au
 * contrôle i18n de la CI (qui compare FR et EN entre eux, jamais aux usages) :
 * c'est l'angle mort que D83 a payé en faisant lire le CHEMIN d'une clé à
 * l'Expéditeur. Une fiche épingle les dix clés dans les QUATRE dictionnaires.
 *
 * Un état inconnu reçoit `inconnu`, qui est une clé RÉELLE et non un repli vide.
 */
export function cleDeLEtat(statut: unknown): string {
  return estUnStatutDeVersement(statut) ? statut : 'inconnu';
}

/**
 * Les exigences que Stripe réclame, mises en forme pour l'écran. Le serveur
 * renvoie des identifiants techniques (`individual.verification.document`,
 * `external_account`…) : ils ne s'affichent JAMAIS tels quels — ce serait le
 * défaut de D83 une fois de plus, et pour des chaînes que Stripe peut changer
 * sans nous prévenir. On en garde seulement le NOMBRE, qui, lui, se dit.
 *
 * *Un compte peut être `ACTION_REQUISE` avec zéro exigence listée* (c'est le cas
 * `disabled_reason` sans `currently_due`), d'où le `0` possible et la phrase
 * générique qui va avec côté écran.
 */
export function nombreDExigences(exigences: {
  dusMaintenant?: readonly string[];
  dusEnRetard?: readonly string[];
  erreurs?: readonly string[];
}): number {
  const toutes = new Set<string>();
  for (const liste of [exigences.dusEnRetard, exigences.dusMaintenant, exigences.erreurs]) {
    for (const item of liste ?? []) {
      const propre = item.trim();
      if (propre.length > 0) toutes.add(propre);
    }
  }
  return toutes.size;
}
