/**
 * login-code.store.ts — l'état du barème de renvoi, en Redis (D158 1D/1H)
 * ========================================================================
 * La DÉCISION est pure (`utils/login-code-policy.ts`). Ici il n'y a que la mémoire :
 * combien de codes sont partis vers cette adresse dans l'heure, et quand le dernier.
 *
 * **POURQUOI REDIS ET PAS MONGO** (D158 1H) : ces compteurs ont une durée de vie, et une
 * durée de vie est exactement ce que Redis sait faire tout seul. En base, il faudrait un
 * cron de purge ; ce cron devrait figurer au `CRON_CATALOGUE` (A178) et s'afficherait sur
 * la page d'état admin — *un mécanisme inutile qu'on surveille coûte plus cher que
 * l'absence de mécanisme.*
 *
 * **LA FENÊTRE EST FIXE, PAS GLISSANTE, ET C'EST VOULU.** Le TTL est posé au PREMIER
 * envoi et n'est jamais rafraîchi par les suivants : l'heure part du premier code et
 * s'achève toute seule. Une fenêtre glissante (TTL remis à chaque envoi) laisserait un
 * tiers prolonger indéfiniment le plafond du compte d'un autre en demandant un code juste
 * avant l'expiration — *un verrou qu'un inconnu peut poser sur le compte d'un autre est
 * une arme, pas une protection* (D158 1E).
 *
 * **CE QUI N'EST PAS DANS CES CLÉS** : aucun code, aucune empreinte. Seuls un compteur et
 * une date. La clé, elle, porte l'adresse normalisée — comme les cinq familles de clés OTP
 * qui existaient déjà (`otp:<scope>:<adresse>`).
 */
import { LOGIN_CODE_WINDOW_SECONDS, type EtatDesEnvois } from "../utils/login-code-policy";

/** Le strict minimum d'ioredis dont ce magasin a besoin. Une `Map` suffit en fiche. */
export type MagasinDesEnvois = {
  get(key: string): Promise<string | null>;
  ttl(key: string): Promise<number>;
  incr(key: string): Promise<number>;
  expire(key: string, seconds: number): Promise<unknown>;
  set(key: string, value: string, mode: "EX", seconds: number): Promise<unknown>;
  /** Pose la clé SEULEMENT si elle n'existe pas (`NX`) : rend `"OK"` la première fois, `null` ensuite. */
  set(key: string, value: string, mode: "EX", seconds: number, nx: "NX"): Promise<string | null>;
  del(...keys: string[]): Promise<unknown>;
};

export const clesDesEnvois = {
  /** Compteur de codes envoyés dans la fenêtre. Son TTL EST la fenêtre restante. */
  compte: (emailKey: string) => `login_code_sends:${emailKey}`,
  /** Date du dernier envoi, en ms epoch. */
  dernier: (emailKey: string) => `login_code_last:${emailKey}`,
  /** Marque « le blocage de cette fenêtre a déjà été journalisé ». */
  blocageJournalise: (emailKey: string) => `login_code_blocked_logged:${emailKey}`,
};

/** Un entier lu en Redis, ou 0. Une valeur illisible ne vaut jamais « beaucoup ». */
const nombre = (v: string | null): number => {
  const n = Number.parseInt(v ?? "", 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

/**
 * Lit l'état sans rien écrire (CQS — *une fonction qui répond à une question n'écrit
 * jamais*, règle sortie de D83 et payée une fois : une lecture qui normalisait en
 * répondant provoquait un défaut de rendu sur le mobile).
 *
 * `fenetreOuverteAMs` est DÉDUITE du TTL du compteur plutôt que stockée : une clé de
 * moins, et surtout aucun risque que les deux divergent. Un TTL négatif (`-1` sans
 * expiration, `-2` clé absente) signifie « pas de fenêtre » → `null`, que la règle pure
 * traite comme le pire cas.
 */
export async function lireLEtatDesEnvois(redis: MagasinDesEnvois, emailKey: string, maintenantMs: number): Promise<EtatDesEnvois> {
  const [brut, ttl, dernier] = await Promise.all([
    redis.get(clesDesEnvois.compte(emailKey)),
    redis.ttl(clesDesEnvois.compte(emailKey)),
    redis.get(clesDesEnvois.dernier(emailKey)),
  ]);
  const envois = nombre(brut);
  const ecouleMs = ttl > 0 ? (LOGIN_CODE_WINDOW_SECONDS - Math.min(LOGIN_CODE_WINDOW_SECONDS, ttl)) * 1000 : null;
  const dernierMs = dernier === null ? null : nombre(dernier) || null;
  return {
    envois,
    dernierEnvoiMs: dernierMs,
    fenetreOuverteAMs: ecouleMs === null ? null : maintenantMs - ecouleMs,
  };
}

/**
 * Enregistre un envoi. Appelé **après** que l'e-mail est parti : si l'envoi échoue, le
 * compteur n'avance pas — sinon une panne SMTP consommerait le quota de quelqu'un qui n'a
 * rien reçu (même ordre que `sendOtpScoped`, qui envoie avant d'écrire).
 */
export async function enregistrerUnEnvoi(redis: MagasinDesEnvois, emailKey: string, maintenantMs: number): Promise<number> {
  const compte = await redis.incr(clesDesEnvois.compte(emailKey));
  // `INCR` conserve le TTL existant mais crée la clé SANS expiration : la fenêtre se pose
  // donc au premier envoi, et seulement là.
  if (compte === 1) await redis.expire(clesDesEnvois.compte(emailKey), LOGIN_CODE_WINDOW_SECONDS);
  await redis.set(clesDesEnvois.dernier(emailKey), String(maintenantMs), "EX", LOGIN_CODE_WINDOW_SECONDS);
  return compte;
}

/**
 * Oublie l'état après une connexion réussie : la session est ouverte, le quota n'a plus
 * d'objet. Sans cela, se connecter deux fois dans l'heure depuis deux appareils
 * rapprocherait du plafond quelqu'un qui n'a rien fait de suspect.
 *
 * **Ce n'est PAS le compteur d'échecs** (`otp_attempts:*`, D45) : celui-là ne se remet à
 * zéro ni par un renvoi ni par autre chose que sa propre expiration, et `verifyOtpScoped`
 * s'en charge sur un succès.
 */
export async function oublierLesEnvois(redis: MagasinDesEnvois, emailKey: string): Promise<void> {
  await redis.del(clesDesEnvois.compte(emailKey), clesDesEnvois.dernier(emailKey));
}

/**
 * « Est-ce le PREMIER blocage de cette fenêtre ? » — et la question marque la réponse,
 * atomiquement (`SET … NX`), comme le fait déjà l'alerte quotidienne des seuils OPS (D59).
 *
 * **Pourquoi ce garde-fou existe** : un refus de quota se produit à chaque appel, et un
 * appelant qui boucle en produirait des centaines. Le journal du membre deviendrait
 * illisible — *une trace répétée trois cents fois ne dit pas trois cents fois plus de
 * choses, elle cache les autres lignes.* On en garde une par fenêtre.
 *
 * Cette fonction ÉCRIT : elle ne prétend donc pas répondre à une question sans le dire
 * (CQS). Son nom pose la question, sa documentation annonce l'écriture.
 */
export async function premierBlocageDeLaFenetre(redis: MagasinDesEnvois, emailKey: string, ttlSecondes: number): Promise<boolean> {
  const ttl = Number.isFinite(ttlSecondes) && ttlSecondes > 0 ? Math.ceil(ttlSecondes) : LOGIN_CODE_WINDOW_SECONDS;
  const pose = await redis.set(clesDesEnvois.blocageJournalise(emailKey), "1", "EX", ttl, "NX");
  return pose === "OK";
}
