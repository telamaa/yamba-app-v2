/**
 * login-code-policy.ts — le barème de renvoi d'un code de connexion (pur, sans I/O)
 * ==================================================================================
 * D158 1D. Le moteur OTP partagé (`auth.helper.ts`) n'a qu'un palier PLAT : soixante
 * secondes entre deux demandes, six par heure, puis un verrou d'une heure. Il convient à
 * l'inscription et au mot de passe oublié, où l'on demande un code une fois.
 *
 * **Une porte d'entrée, elle, se tient différemment.** Quelqu'un qui n'a pas reçu son
 * e-mail redemande, et vite ; quelqu'un qui martèle la route fait payer à Yamba un e-mail
 * par appel. D'où un barème CROISSANT — 60 s, puis 2 min, puis 5 min — plafonné à cinq
 * codes par heure et par adresse.
 *
 * TROIS PROPRIÉTÉS QUI SONT DES RÈGLES, PAS DES DÉTAILS :
 *
 * ① **Rien ici n'est définitif** (D158 1E). Le plafond se purge seul : la fenêtre vit une
 *    heure et personne ne peut l'allonger. *Un verrou qu'un inconnu peut poser sur le
 *    compte d'un autre est une arme, pas une protection* — et cette route accepte une
 *    adresse qui n'est pas celle de l'appelant.
 *
 * ② **Le compteur d'ÉCHECS de saisie n'est pas ici, et il ne se remet jamais à zéro par
 *    un renvoi** (D45, `otp-policy.ts`). Les deux barèmes comptent deux choses
 *    différentes : celui-ci compte des e-mails envoyés, l'autre des codes mal saisis. Les
 *    confondre donnerait à un attaquant cinq essais de plus pour un e-mail de plus.
 *
 * ③ **Un état incohérent REFUSE.** Si le compteur dit « trois envois » et que la date du
 *    dernier est introuvable, on applique le délai plein au lieu d'autoriser : le coût
 *    d'un refus est une attente de cinq minutes au pire, le coût d'une autorisation est
 *    un barème contournable en effaçant une clé. *Toute comparaison avec NaN est fausse,
 *    donc la dernière branche d'une cascade n'est pas un cas : c'est un fourre-tout* —
 *    les valeurs non finies sont donc écartées AVANT de comparer, jamais après.
 */

/** Délai minimal avant le PROCHAIN code, selon le nombre de codes déjà envoyés. */
export const LOGIN_CODE_RESEND_DELAYS_SECONDS = [60, 120, 300] as const;
/** Plafond par adresse et par heure (D158 1D). */
export const LOGIN_CODE_MAX_PER_WINDOW = 5;
/** Durée de la fenêtre du plafond, en secondes. */
export const LOGIN_CODE_WINDOW_SECONDS = 3600;
/**
 * D158 1F — plafond de DEMANDES par IP et par heure, toutes adresses confondues.
 *
 * Il ne remplace pas le plafond par adresse (cinq codes), il ferme l'autre trou : cinq
 * codes par adresse × mille adresses = mille e-mails envoyés depuis une seule machine.
 * Vingt est volontairement large — un foyer, un bureau ou un réseau mobile partagent une
 * IP, et le but n'est pas d'empêcher quatre personnes de se connecter mais d'arrêter une
 * boucle. *On ferme le trou qui existe avant d'ajouter une dépendance contre celui qu'on
 * imagine* : ni captcha, ni service tiers.
 */
export const LOGIN_CODE_IP_MAX_PER_WINDOW = 20;

export type EtatDesEnvois = {
  /** Nombre de codes DÉJÀ envoyés dans la fenêtre courante (0 si aucun). */
  envois: number;
  /** Date du dernier envoi, en ms epoch. `null` = aucun envoi connu. */
  dernierEnvoiMs: number | null;
  /** Date d'ouverture de la fenêtre courante, en ms epoch. `null` = pas de fenêtre ouverte. */
  fenetreOuverteAMs: number | null;
};

export type VerdictDeRenvoi =
  | {
      autorise: true;
      /** Délai qui s'appliquera APRÈS cet envoi — ce que l'écran décompte. */
      prochainDelaiSecondes: number;
      /** Codes encore disponibles dans la fenêtre, CET envoi déduit. */
      envoisRestants: number;
    }
  | {
      autorise: false;
      /** `COOLDOWN` = trop tôt ; `QUOTA` = cinq codes déjà envoyés dans l'heure. */
      raison: "COOLDOWN" | "QUOTA";
      /** Secondes à attendre, toujours ≥ 1 (jamais 0 : « attends zéro seconde » n'est pas un refus). */
      attendreSecondes: number;
    };

/** Un entier fini et positif, ou la valeur de repli. Écarte NaN, Infinity et le négatif. */
const entierSain = (v: unknown, repli: number): number =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : repli;

/** Une date en ms, ou `null` — toute valeur non finie devient `null` (« on ne sait pas »). */
const dateSaine = (v: number | null | undefined): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;

/**
 * Délai exigé avant le code numéro `envois + 1`.
 * Au-delà du barème écrit, le dernier palier se répète : il ne CROÎT pas sans fin, parce
 * qu'un délai qui double indéfiniment finit par être un blocage définitif déguisé (1E).
 */
export function delaiApres(envois: number): number {
  const n = entierSain(envois, 0);
  if (n <= 0) return LOGIN_CODE_RESEND_DELAYS_SECONDS[0];
  const dernier = LOGIN_CODE_RESEND_DELAYS_SECONDS.length - 1;
  return LOGIN_CODE_RESEND_DELAYS_SECONDS[Math.min(n - 1, dernier)];
}

/**
 * Peut-on envoyer un code MAINTENANT ?
 *
 * L'ordre des contrôles est délibéré : **le plafond d'abord**. Un compte au plafond doit
 * lire « reviens dans tant de minutes », pas « attends encore 5 minutes » puis découvrir
 * le plafond ensuite — deux refus successifs pour une seule cause.
 */
export function verdictDeRenvoi(etat: EtatDesEnvois, maintenantMs: number): VerdictDeRenvoi {
  const now = dateSaine(maintenantMs);
  // Sans horloge lisible, on ne décide pas : refus de la durée du premier palier.
  if (now === null) return { autorise: false, raison: "COOLDOWN", attendreSecondes: LOGIN_CODE_RESEND_DELAYS_SECONDS[0] };

  const envois = entierSain(etat.envois, 0);
  const dernier = dateSaine(etat.dernierEnvoiMs);
  const ouverture = dateSaine(etat.fenetreOuverteAMs);

  if (envois >= LOGIN_CODE_MAX_PER_WINDOW) {
    // Reste de la fenêtre. Sans date d'ouverture lisible, la fenêtre entière : c'est le
    // pire cas, borné à une heure, et il se purge seul.
    const finMs = (ouverture ?? now) + LOGIN_CODE_WINDOW_SECONDS * 1000;
    const reste = Math.ceil((finMs - now) / 1000);
    return { autorise: false, raison: "QUOTA", attendreSecondes: Math.min(LOGIN_CODE_WINDOW_SECONDS, Math.max(1, reste)) };
  }

  if (envois > 0) {
    const exige = delaiApres(envois);
    // Date du dernier envoi introuvable alors que le compteur en annonce : état
    // incohérent → délai plein (propriété ③ de l'en-tête).
    if (dernier === null) return { autorise: false, raison: "COOLDOWN", attendreSecondes: exige };
    // Horloge qui recule (now < dernier) : l'écoulé est ramené à zéro, jamais négatif —
    // sinon une date future AUTORISERAIT l'envoi.
    const ecouleSecondes = Math.max(0, Math.floor((now - dernier) / 1000));
    if (ecouleSecondes < exige) {
      return { autorise: false, raison: "COOLDOWN", attendreSecondes: Math.max(1, exige - ecouleSecondes) };
    }
  }

  return {
    autorise: true,
    prochainDelaiSecondes: delaiApres(envois + 1),
    envoisRestants: Math.max(0, LOGIN_CODE_MAX_PER_WINDOW - envois - 1),
  };
}
