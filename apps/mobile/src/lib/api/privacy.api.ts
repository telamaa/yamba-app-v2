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
import { apiFetch, apiFetchTexte } from '@/lib/api/client';

import type { AppareilServi } from '@/lib/mes-appareils';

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

/* ══ R24.2 / D277 — mes appareils connectés ═══════════════════════════════ */

/**
 * `GET /auth/me/sessions` — la liste, **déjà triée par le serveur** (session
 * courante d'abord, puis activité décroissante). Le front ne retrie pas.
 *
 * **Aucune de ces quatre routes n'exige sudo**, contrairement au mot de passe
 * (D276), et c'est une décision serveur qu'on ne contredit pas : *fermer une
 * session n'ouvre rien ; c'est le geste de quelqu'un qui est déjà inquiet, et
 * lui demander un code par e-mail le ferait attendre pendant qu'un intrus est
 * connecté.*
 */
export function listerMesAppareils(): Promise<{ items: AppareilServi[] }> {
  return apiFetch<{ items: AppareilServi[] }>('/auth/me/sessions');
}

/** `DELETE /auth/me/sessions/:jti` — un appareil. `current` dit si c'était celui-ci. */
export function deconnecterUnAppareil(jti: string): Promise<{ ok: boolean; current: boolean }> {
  return apiFetch<{ ok: boolean; current: boolean }>(`/auth/me/sessions/${jti}`, { method: 'DELETE' });
}

/** `DELETE /auth/me/sessions` — tous les AUTRES. Celui-ci survit, par définition. */
export function deconnecterLesAutresAppareils(): Promise<{ ok: boolean; revoked: number }> {
  return apiFetch<{ ok: boolean; revoked: number }>('/auth/me/sessions', { method: 'DELETE' });
}

/**
 * `DELETE /auth/me/sessions/all` — **TOUS, celui-ci compris**.
 *
 * La route est montée AVANT `:jti` côté serveur, sinon « all » tomberait dans le
 * paramètre (D78). Et l'appelant doit enchaîner sur une déconnexion LOCALE : le
 * serveur vient de tuer la session qui a posé la question.
 */
export function deconnecterPartout(): Promise<{ ok: boolean; revoked: number }> {
  return apiFetch<{ ok: boolean; revoked: number }>('/auth/me/sessions/all', { method: 'DELETE' });
}

/* ══ R24.5 / D279 — emporter ses données ═════════════════════════════════ */

/**
 * `POST /auth/me/data-export` — **et il rend un FICHIER, pas un objet.**
 *
 * Le corps est remis **tel quel** (`apiFetchTexte`), avec le nom proposé par
 * l'en-tête `Content-Disposition`. L'analyser puis le réécrire ferait du client
 * une seconde autorité sur le format d'une pièce que le membre garde : *un
 * export se transmet, il ne se recompose pas* (D279 1C).
 *
 * ── DEUX REFUS, ET LEUR ORDRE EST UNE RÈGLE D'ÉCRAN ─────────────────────────
 * Le contrôleur compare `lastExportAt` **puis** appelle `requireSudo` :
 *
 *   · `EXPORT_RATE_LIMITED` (400, avec `nextAt` dans `details`) arrive **sans
 *     qu'aucun code n'ait été demandé** — un membre déjà servi n'a pas à payer
 *     une preuve d'identité pour s'entendre refuser ;
 *   · `SUDO_REQUIRED` (403) n'est pas un refus de légitimité : la fenêtre de
 *     quinze minutes s'est refermée (D65). L'appelant ouvre la porte et rejoue.
 *
 * **Aucune limite n'est recopiée ici** : le plafond de 24 h n'existe nulle part
 * côté mobile, et une fiche l'interdit. *Une limite recopiée côté client devient
 * une seconde vérité — et la mauvaise, puisqu'elle dépend de l'horloge de
 * l'appareil.*
 */
export function exporterMesDonnees(): Promise<{ texte: string; enTete: string | null }> {
  return apiFetchTexte('/auth/me/data-export', { method: 'POST', body: {} });
}

/* ══ R24.7 / D281 — changer l'adresse qui sert à se connecter ═════════════ */

/**
 * `POST /auth/me/email/request` — **sous la fenêtre sudo**, et le code part à la
 * NOUVELLE adresse.
 *
 * Trois refus propres à cette route, en plus de `SUDO_REQUIRED` :
 *   · `EMAIL_SAME` — c'est déjà l'adresse du compte ;
 *   · `EMAIL_ALREADY_USED` (409) — un autre compte l'utilise. **Le serveur le
 *     dit, et c'est assumé** : sans cela on enverrait un code à une adresse qui
 *     ne pourra jamais être confirmée ;
 *   · les refus d'ENVOI de code (`OTP_COOLDOWN`, `OTP_TOO_MANY`…), partagés avec
 *     les cinq autres parcours depuis D97.
 *
 * ── DEUX DURÉES SERVIES, ET ELLES NE DISENT PAS LA MÊME CHOSE ───────────────
 * `expiresInMinutes` décrit la fenêtre de **CHANGEMENT** (la clé Redis) ;
 * `expiresAt` décrit celle du **CODE**. L'écran lit la première et **n'écrit
 * aucune durée** : le commentaire du contrôleur serveur annonce « 30 min » là où
 * la constante vaut 10, et *un commentaire qui porte un nombre vieillit comme un
 * chiffre de gouvernance* (D281 1E).
 *
 * `pendingEmail` est **masqué** par le serveur (`maskEmail` : première lettre +
 * domaine). L'écran, lui, a la saisie en clair — c'est le membre qui vient de
 * l'écrire — et affiche celle-là : *masquer à quelqu'un ce qu'il vient de taper
 * ne protège rien et se lit comme un défaut.*
 */
export type DemandeDeChangementDAdresse = {
  ok: boolean;
  /** Masqué par le serveur. Gardé au type parce qu'il est SERVI (D102). */
  pendingEmail: string;
  /** La fenêtre de CHANGEMENT, en minutes. Jamais recalculée côté client. */
  expiresInMinutes: number;
  /** La fin de validité du CODE, en ISO. Une autre durée, un autre champ. */
  expiresAt: string;
};

export function demanderLeChangementDAdresse(
  nouvelleAdresse: string
): Promise<DemandeDeChangementDAdresse> {
  return apiFetch<DemandeDeChangementDAdresse>('/auth/me/email/request', {
    method: 'POST',
    body: { newEmail: nouvelleAdresse },
  });
}

/**
 * `POST /auth/me/email/confirm` — **AUCUNE fenêtre sudo**, et c'est voulu.
 *
 * `confirmEmailChange` n'appelle pas `requireSudo` : le code reçu à la nouvelle
 * adresse **est** la preuve, et en redemander une seconde ferait payer deux fois
 * la même chose.
 *
 * ── CE QUE LE SUCCÈS ENTRAÎNE, ET QUI DOIT ÊTRE DIT AVANT ───────────────────
 * ① l'identifiant de connexion change ; ② **tous les autres appareils sont
 * déconnectés** (`revokedSessions`, que le serveur COMPTE) ; ③ un avis part à
 * l'**ANCIENNE** adresse — le seul signal qu'un détournement de compte laisse à
 * son propriétaire.
 *
 * **`revokedSessions` est DÉCLARÉ ici, et le site l'avait perdu** :
 * `account.api.ts` type cette route comme rendant `{ email }` seul, donc le
 * nombre est jeté au typage et `Security.tsx` ne l'annonce jamais — alors que
 * `changePassword`, vingt lignes plus haut dans le même fichier, le déclare ET
 * l'affiche. *Un champ servi que le client ne déclare pas est jeté au
 * `JSON.parse`* (D102), et ici il emportait avec lui une conséquence de
 * sécurité.
 */
export type ChangementDAdresseConfirme = {
  ok: boolean;
  /** L'adresse telle que le serveur l'a ÉCRITE (normalisée, en minuscules). */
  email: string;
  /** Combien d'autres appareils ont été déconnectés. */
  revokedSessions: number;
};

export function confirmerLeChangementDAdresse(code: string): Promise<ChangementDAdresseConfirme> {
  return apiFetch<ChangementDAdresseConfirme>('/auth/me/email/confirm', {
    method: 'POST',
    body: { code },
  });
}
