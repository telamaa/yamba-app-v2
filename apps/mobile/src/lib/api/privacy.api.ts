/**
 * privacy.api.ts — les droits sur les données, côté réseau (C-PR8b, D63 · D65).
 * =============================================================================
 * Quatre routes d'`auth-service`, derrière le gateway. Elles ne PROJETTENT rien :
 * `lib/suppression-de-compte.ts` lit les corps, et c'est lui que le harnais éprouve.
 *
 * **LA FENÊTRE SUDO (D65), ET UN PIÈGE DE DOCUMENTATION.** L'en-tête du contrôleur
 * serveur annonce encore `POST /auth/me/erasure { code, confirmation }` — c'est PÉRIMÉ.
 * Le schéma Zod fait foi et dit `{ confirmation }` seul, avec ce commentaire : « D65 :
 * les gestes sensibles passent par la fenêtre sudo (`POST /auth/me/sudo/verify`), plus
 * de code dans le corps. » *Entre un commentaire et un schéma, c'est le schéma qui
 * s'exécute* — la précédence du dépôt (code + tests > registre > synthèses) lue à
 * l'échelle d'un fichier.
 *
 * L'effacement se fait donc en DEUX temps : ouvrir la fenêtre (code reçu par e-mail,
 * `/sudo/verify`), puis effacer. Un refus `403 SUDO_REQUIRED` signifie que la fenêtre
 * s'est refermée — quinze minutes — et non que le geste était illégitime.
 */
import { apiFetch } from '@/lib/api/client';

/** Ce que le serveur répond quand on demande si l'effacement est possible. */
export type VerificationDEffacement = {
  blockers: string[];
  counts: Record<string, number>;
};

/** Pourquoi ce compte ne peut pas (encore) être effacé. Aucun effet de bord. */
export function verifierLEffacement(): Promise<VerificationDEffacement> {
  return apiFetch<VerificationDEffacement>('/auth/me/erasure/blockers');
}

/** Ouvre la demande : le serveur envoie un code à l'adresse du compte. */
export function demanderLeCodeSudo(): Promise<unknown> {
  return apiFetch<unknown>('/auth/me/sudo/request', { method: 'POST', body: {} });
}

/** Ferme la demande : le code reçu ouvre la fenêtre de quinze minutes. */
export function verifierLeCodeSudo(code: string): Promise<unknown> {
  return apiFetch<unknown>('/auth/me/sudo/verify', { method: 'POST', body: { code } });
}

/**
 * L'effacement lui-même. **Irréversible** : le serveur anonymise champ par champ dans
 * UNE transaction et garde les deals, litiges, avis et messages (D63).
 *
 * Le mot de confirmation est le littéral attendu par le contrat ; c'est
 * `confirmationCanonique()` qui le produit, jamais la saisie brute.
 */
export function effacerMonCompte(confirmation: string): Promise<unknown> {
  return apiFetch<unknown>('/auth/me/erasure', { method: 'POST', body: { confirmation } });
}

/**
 * D147 — les préférences du membre. `PATCH /auth/me/preferences` portait déjà
 * `messagingReminderEmails` et `analyticsOptIn` ; le thème s'y ajoute, parce
 * qu'une préférence de plus n'est pas une route de plus.
 *
 * **Appel au mieux, et c'est une décision, pas une négligence.** Côté serveur
 * le thème n'est qu'un AMORÇAGE pour un appareil neuf (D147 1A : l'appareil
 * gagne en cas de conflit). Son échec ne change donc rien à ce que le membre
 * voit, et ne doit pas faire échouer un geste d'interface — contrairement à
 * `messagingReminderEmails` sur le site, dont la bascule revient en arrière
 * quand l'écriture rate, parce que LUI décide d'un envoi réel.
 */
export type PreferencesAEnvoyer = {
  themePreference?: 'system' | 'light' | 'dark';
  messagingReminderEmails?: boolean;
  analyticsOptIn?: boolean;
};

export function updateMyPreferences(prefs: PreferencesAEnvoyer): Promise<unknown> {
  return apiFetch<unknown>('/auth/me/preferences', { method: 'PATCH', body: prefs });
}

/**
 * D44 · D147 — la langue du COMPTE. Route distincte de `/preferences` et c'est
 * historique (D44 l'a créée pour la langue des e-mails) : on ne la fusionne pas
 * ici, parce que le SITE l'appelle déjà telle quelle et qu'une généralisation
 * qui casse un front existant est une régression déguisée en refactorisation.
 *
 * Contrairement au thème, cet appel n'est PAS au mieux : la langue du compte
 * décide des e-mails et des notifications, donc son échec change quelque chose
 * de réel. L'appelant doit le savoir.
 */
export function updateMyLocale(locale: 'fr' | 'en'): Promise<unknown> {
  return apiFetch<unknown>('/auth/me/locale', { method: 'PATCH', body: { locale } });
}

/* ══ R24.1 / D276 — changer son mot de passe ══════════════════════════════ */

/** Ce que `POST /auth/me/password` répond. */
export type MotDePasseChange = {
  ok: boolean;
  /** Le nombre de sessions révoquées — les AUTRES, pas celle-ci. */
  revokedSessions: number;
  /** `false` pour un compte créé par connexion tierce : on POSE un mot de passe. */
  hadPassword: boolean;
};

/**
 * `POST /auth/me/password` — **et il ne demande PAS l'ancien mot de passe**.
 *
 * La fenêtre sudo (D65) a déjà revérifié l'identité par code ; redemander
 * l'ancien secret serait une seconde preuve de la même chose. Un refus
 * `403 SUDO_REQUIRED` n'est donc pas une erreur à afficher : c'est une demande
 * de revérification, et l'écran AGIT dessus (voir `lib/porte-sudo.ts`).
 *
 * Le serveur **révoque toutes les autres sessions** et rend leur compte : *un
 * changement de secret qui laisse vivre les autres sessions n'a rien changé.*
 * Celle de l'appareil courant survit — sans quoi le membre se déconnecterait en
 * sécurisant son compte.
 */
export function changerMonMotDePasse(nouveauMotDePasse: string): Promise<MotDePasseChange> {
  return apiFetch<MotDePasseChange>('/auth/me/password', {
    method: 'POST',
    body: { newPassword: nouveauMotDePasse },
  });
}
