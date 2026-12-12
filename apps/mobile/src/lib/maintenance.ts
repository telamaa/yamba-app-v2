/**
 * maintenance.ts — la maintenance se RÉAGIT, elle ne se sonde pas (R32.5, D293)
 * ==============================================================================
 * **Zéro import** : frontière A223.
 *
 * ── POURQUOI PAS LE SONDAGE DU SITE ────────────────────────────────────────
 * Le site relit `GET /maintenance` toutes les 60 s (15 s quand une maintenance
 * est annoncée) pour sa bannière. Transposer ce sondage sur un téléphone serait
 * un défaut : de la batterie dépensée dans une app qui passe l'essentiel de son
 * temps en arrière-plan.
 *
 * Or la passerelle **refuse déjà** toute écriture avec **503 `MAINTENANCE`**, et
 * ce refus parvient au client (A146). Le mobile le recevait **à chaque
 * tentative** sans le lire nulle part.
 *
 * *Copier le widget de l'autre front est la mauvaise façon d'obtenir la parité*
 * (D101) : on prend la même INFORMATION par le canal que la plateforme offre
 * déjà.
 *
 * ── CE QUE LE REFUS PORTE, MESURÉ ──────────────────────────────────────────
 * ```json
 * 503  Retry-After: 300
 * { "code": "MAINTENANCE", "message": "<fr>", "messages": { "fr": "…", "en": "…" },
 *   "retryAfterSeconds": 300, "details": { "code": "MAINTENANCE" } }
 * ```
 *
 * Deux conséquences :
 *   · le **texte est écrit par un administrateur, dans les deux langues** — *un
 *     texte servi par le serveur se lit, il ne se remplace pas* ;
 *   · il peut être **VIDE** (`DEFAULT_MAINTENANCE_SNAPSHOT` porte `{fr:'',en:''}`),
 *     donc l'écran doit savoir parler seul.
 *
 * ── CE QUI N'EST PAS BLOQUÉ, ET CHANGE LA FORME DE L'ÉCRAN ──────────────────
 * Seules les écritures tombent (`POST`/`PUT`/`PATCH`/`DELETE`), et `/api/auth`,
 * `/api/admin`, `/api/maintenance` sont exemptés. Le membre peut donc naviguer,
 * chercher, relire ses trajets. **Un écran de panne plein cadre serait faux** :
 * *on n'arrête pas une app qui marche à moitié, on dit ce qui ne marche pas.*
 */

/** Le code que la passerelle sert, et le seul qu'on reconnaisse. */
export const CODE_DE_MAINTENANCE = 'MAINTENANCE';

/** Le statut HTTP d'une plateforme en lecture seule. */
export const STATUT_DE_MAINTENANCE = 503;

/**
 * **Ce refus est-il une maintenance ?**
 *
 * On exige **les deux** : le statut ET le code. *Un 503 sans code est une panne
 * — la dire « maintenance » serait promettre un retour que personne n'a
 * annoncé*, et un code sans 503 ne vient pas de cette passerelle.
 */
export function cEstUneMaintenance(erreur: unknown): boolean {
  if (erreur === null || typeof erreur !== 'object') return false;
  const e = erreur as { status?: unknown; code?: unknown };
  return e.status === STATUT_DE_MAINTENANCE && e.code === CODE_DE_MAINTENANCE;
}

/* ══ CE QUE L'ÉCRAN DOIT DIRE ═════════════════════════════════════════════ */

/** Les langues que le serveur sert dans un refus de maintenance. */
export const LANGUES_DU_MESSAGE = ['fr', 'en'] as const;
export type LangueDuMessage = (typeof LANGUES_DU_MESSAGE)[number];

function texteOuNull(valeur: unknown): string | null {
  return typeof valeur === 'string' && valeur.trim().length > 0 ? valeur.trim() : null;
}

/**
 * **Le message de l'administrateur, dans la langue du lecteur — ou `null`.**
 *
 * `null` veut dire « parle avec tes mots » : l'écran a son propre texte de
 * repli. *Un écran qui dépend d'un texte qu'on peut laisser vide doit savoir
 * parler seul.*
 *
 * L'ordre de lecture est délibéré : la langue demandée, puis **l'autre**, puis
 * le `message` de premier niveau (que le serveur remplit avec le français).
 * *Un texte dans la mauvaise langue vaut mieux qu'un écran muet sur une panne*
 * — c'est le même arbitrage que les e-mails, qui retombent sur la langue de la
 * requête plutôt que de ne rien envoyer.
 */
export function messageDeMaintenance(corps: unknown, langue: string): string | null {
  if (corps === null || typeof corps !== 'object') return null;
  const c = corps as { messages?: unknown; message?: unknown };
  const voulue = (LANGUES_DU_MESSAGE as readonly string[]).includes(langue) ? langue : 'en';
  const messages =
    c.messages !== null && typeof c.messages === 'object'
      ? (c.messages as Record<string, unknown>)
      : {};

  const dansLaLangue = texteOuNull(messages[voulue]);
  if (dansLaLangue !== null) return dansLaLangue;

  for (const autre of LANGUES_DU_MESSAGE) {
    const texte = texteOuNull(messages[autre]);
    if (texte !== null) return texte;
  }
  return texteOuNull(c.message);
}

/**
 * **Dans combien de temps réessayer ?** `null` si le serveur ne le dit pas.
 *
 * On ne RECOPIE aucune valeur par défaut : la passerelle sert
 * `retryAfterSeconds`, et *une durée recopiée côté client devient une seconde
 * vérité, et la mauvaise* (D279, D290). Sans elle, l'écran dit « réessaie plus
 * tard » sans chiffre.
 */
export function secondesAvantReessai(corps: unknown): number | null {
  if (corps === null || typeof corps !== 'object') return null;
  const brut = (corps as { retryAfterSeconds?: unknown }).retryAfterSeconds;
  if (typeof brut !== 'number' || !Number.isFinite(brut) || brut <= 0) return null;
  return Math.ceil(brut);
}

/**
 * **Le délai en minutes, arrondi vers le HAUT.**
 *
 * Même décision que `delaiAvant` (D279, D287) : *un délai annoncé trop court
 * transforme une information en promesse non tenue* — et ici il ferait revenir
 * le membre sur un refus identique.
 */
export function minutesAvantReessai(corps: unknown): number | null {
  const secondes = secondesAvantReessai(corps);
  return secondes === null ? null : Math.ceil(secondes / 60);
}

/* ══ L'ÉTAT, ET COMMENT IL S'ÉTEINT ═══════════════════════════════════════ */

export type EtatDeMaintenance = {
  /** Le texte de l'administrateur, ou `null` : l'écran parle alors seul. */
  message: string | null;
  /** Les minutes annoncées, ou `null` : l'écran ne promet alors aucune heure. */
  minutes: number | null;
};

/**
 * **Ce que l'écran doit afficher, à partir du refus.**
 *
 * Une fonction et non un assemblage dans le composant : *une règle écrite dans
 * le composant qui s'en sert ne protège qu'un écran* (D93, D110).
 */
export function etatDepuisLeRefus(corps: unknown, langue: string): EtatDeMaintenance {
  return {
    message: messageDeMaintenance(corps, langue),
    minutes: minutesAvantReessai(corps),
  };
}

/**
 * **LA LEVÉE S'OBSERVE, ELLE NE SE SONDE PAS NON PLUS.**
 *
 * Une écriture qui **réussit** prouve que la maintenance est finie : c'est le
 * même canal, dans l'autre sens, et **aucune requête ajoutée**.
 *
 * *Le signal de fin d'un état est souvent le succès de ce qu'il empêchait.*
 *
 * Les lectures ne comptent pas : elles passaient déjà pendant la maintenance,
 * donc leur succès ne prouve rien — *un signal qui vaut dans les deux états
 * n'est pas un signal* (le défaut compté trois fois dans ce dépôt).
 */
export const METHODES_QUI_LEVENT = ['POST', 'PUT', 'PATCH', 'DELETE'] as const;

export function cEstUneEcriture(methode: unknown): boolean {
  return (
    typeof methode === 'string' &&
    (METHODES_QUI_LEVENT as readonly string[]).includes(methode.toUpperCase())
  );
}
