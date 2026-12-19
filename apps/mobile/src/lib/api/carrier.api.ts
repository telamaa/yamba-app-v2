/**
 * carrier.api.ts — le compte de versement du Voyageur, côté réseau (D168 lot 1b)
 * ==============================================================================
 * Deux routes d'`auth-service`, derrière le gateway. Elles ne PROJETTENT rien :
 * `lib/etat-de-versement.ts` lit le statut, et c'est lui que le harnais éprouve.
 *
 * **Le `statut` est le champ qui compte, et il est arrivé au lot 1a.** Avant
 * lui, la seule vérité servie était `detailsSubmitted` + `chargesEnabled`, soit
 * deux booléens pour cinq situations réelles : un compte en cours de
 * vérification et un compte à qui Stripe réclame une pièce d'identité étaient
 * indistinguables. Les champs historiques restent servis et sont volontairement
 * déclarés ici — un client ancien continue de fonctionner — mais aucun écran du
 * lot 1b ne les lit : *quand le serveur sait trancher, le front ne recompose
 * pas le verdict.*
 */
import { apiFetch } from '@/lib/api/client';

// Le corps vient du module de règles, et n'est pas redéclaré ici : une
// couche réseau qui redéclare la forme de son corps est une seconde source
// de vérité qui dérive au premier champ ajouté.
import type { CorpsDuProfil } from '@/lib/profil-voyageur';

/**
 * Ce que `GET /carrier/onboarding/stripe/status` répond.
 *
 * `exigences` ne sert PAS à nommer ce qui manque à l'écran : ce sont des
 * identifiants techniques de Stripe (`individual.verification.document`…) que le
 * membre ne doit pas lire (D83) et que Stripe peut renommer sans nous prévenir.
 * Seul leur NOMBRE est affiché, par `nombreDExigences`.
 */
export type EtatDeVersementServi = {
  statut: string;
  /**
   * R41.14 ③ / D326 — le calendrier de versement du compte connecté, SERVI.
   * `unknown` à dessein : la forme est validée par `lireLeCalendrier`, qui rend
   * `null` sur tout ce qu'il ne reconnaît pas. *Typer ce qui vient du réseau
   * comme si on en était sûr, c'est cacher la question, pas y répondre.*
   */
  calendrier?: unknown;
  /**
   * R43.1 / D333 — le compte bancaire du Voyageur, SERVI. `unknown` pour la même
   * raison que le calendrier : la forme est validée par `lireLeCompteBancaire`,
   * qui rend `null` sur tout ce qu'il ne reconnaît pas — y compris sur l'absence
   * du champ, qu'un serveur plus ancien produit.
   */
  banque?: unknown;
  exigences?: {
    dusMaintenant?: string[];
    dusEnRetard?: string[];
    enVerification?: string[];
    erreurs?: string[];
  };
  motifDeDesactivation?: string | null;
  /** Historiques, servis pour les clients antérieurs au lot 1a. Non lus ici. */
  detailsSubmitted?: boolean;
  chargesEnabled?: boolean;
  payoutsEnabled?: boolean;
};

export function lireLEtatDeVersement(): Promise<EtatDeVersementServi> {
  return apiFetch<EtatDeVersementServi>('/carrier/onboarding/stripe/status');
}

/**
 * Fabrique un Account Link et rend son URL. **À usage unique et de durée très
 * courte** (quelques minutes) : la doc Stripe est explicite, « chaque URL
 * temporaire de lien de compte ne peut être utilisée qu'une seule fois, car elle
 * donne accès aux informations personnelles du titulaire du compte ». On ne la
 * met donc jamais en cache, et on en refabrique une à chaque geste.
 *
 * Même doc, et c'est la raison du `plateforme: 'app'` : *« N'envoyez pas d'URL
 * de lien de compte par e-mail, SMS ou autre moyen en dehors de l'application de
 * votre plateforme. »* Elle est ouverte ici, dans un navigateur système, par le
 * membre déjà authentifié.
 */
export function ouvrirLaConfigurationDeVersement(): Promise<{ url?: string }> {
  return apiFetch<{ url?: string }>('/carrier/onboarding/stripe', {
    method: 'POST',
    body: { plateforme: 'app' },
  });
}

/**
 * Le lien vers le tableau de bord Stripe Express, pour un compte déjà ACTIF.
 *
 * **Geste sensible : il passe par la fenêtre sudo (D65 1A)** — l'IBAN vit chez
 * Stripe, et ce lien y donne accès. Un refus `403 SUDO_REQUIRED` n'est donc pas
 * une erreur à afficher : c'est une demande de re-vérification, et l'écran AGIT
 * dessus au lieu de la traduire.
 */
export function ouvrirLeTableauDeBordDeVersement(): Promise<{ url?: string }> {
  return apiFetch<{ url?: string }>('/carrier/stripe/dashboard-link', {
    method: 'POST',
    body: {},
  });
}

/**
 * `POST /carrier/bank-account` — **le RIB se change dans Yamba** (R77.9).
 *
 * ⛔ **Le corps ne porte QU'UN JETON.** L'IBAN a été envoyé à Stripe par son
 * SDK, depuis l'appareil ; il n'entre pas ici, et le serveur **refuse** un
 * corps qui en porterait (`BANK_DETAILS_NOT_ACCEPTED`). *Une porte qui tolère
 * ce qu'elle ne veut pas finit par le recevoir.*
 *
 * Le geste exige la **fenêtre sudo** : un 403 `SUDO_REQUIRED` remonte à
 * l'appelant, qui ouvre la porte — comme pour le tableau de bord.
 */
export function enregistrerLeCompteBancaire(jeton: string): Promise<{ last4?: string | null }> {
  return apiFetch<{ last4?: string | null }>('/carrier/bank-account', {
    method: 'POST',
    body: { token: jeton },
  });
}

/* ══ D274 — les DEUX appels que ce fichier n'avait pas ════════════════════ */

/**
 * `POST /carrier/onboarding/profile` — l'étape 1, et **le mobile ne pouvait pas
 * l'émettre**.
 *
 * Ce fichier portait les trois appels Stripe et ni celui-ci ni `/complete` :
 * l'étape 1 du parcours « Devenir Voyageur » était littéralement inatteignable
 * depuis le téléphone. *La parité ne se mesure pas écran par écran, elle se
 * mesure par le CONTRAT que chaque front peut exercer* (D101).
 *
 * Le corps est celui que le serveur lit (`saveCarrierProfile`), champ pour
 * champ. Les règles de forme vivent dans `lib/profil-voyageur.ts`, pas ici :
 * une couche réseau qui valide est une règle de plus à trouver.
 */
export function enregistrerLeProfilVoyageur(profil: CorpsDuProfil): Promise<unknown> {
  return apiFetch<unknown>('/carrier/onboarding/profile', { method: 'POST', body: profil });
}

/**
 * `POST /carrier/onboarding/complete` — la fin du parcours.
 *
 * C'est le serveur qui décide qu'un parcours est terminé, pas l'écran : le
 * client le DEMANDE et relit ensuite `/auth/me`. *Quand le serveur sait
 * trancher, le front ne recompose pas le verdict* — la règle écrite en tête de
 * ce fichier, appliquée à l'étape finale.
 */
export function terminerLeParcoursVoyageur(): Promise<unknown> {
  return apiFetch<unknown>('/carrier/onboarding/complete', { method: 'POST', body: {} });
}
