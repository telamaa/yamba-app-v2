/**
 * login-code-refus.ts — ce que l'écran fait d'un refus de connexion par code (D158)
 * ===================================================================================
 * **Pur, zéro import** : aucune règle de cet écran ne vit dans l'écran, parce qu'une règle
 * écrite dans un composant ne s'éprouve pas (A223, et la leçon de D93 : *une règle écrite
 * DANS le composant qui s'en sert ne protège qu'une page*).
 *
 * ── TROIS FAMILLES DE REFUS, ET ELLES NE SE TRAITENT PAS PAREIL ────────────────────────
 *
 * ① **Ce que l'écran de saisie sait déjà dire** (`OtpVerifyView`, partagé par les cinq
 *    parcours) : code faux, code invalidé, code expiré, saisie verrouillée. Il affiche le
 *    nombre d'essais restants, le compte à rebours du verrou, et propose de redemander un
 *    code. **On ne réécrit rien de cela ici** — un deuxième message pour un refus déjà
 *    traité, c'est deux endroits où se tromper.
 *
 * ② **Ce qui termine le parcours** : le compte est suspendu. Le code était BON (la
 *    vérification a réussi, D158 1C) ; insister ne servira jamais à rien. L'écran sort donc
 *    de la salle d'attente et dit ce qui se passe. *Laisser quelqu'un retaper un code juste
 *    devant un compte suspendu est une impasse déguisée en formulaire.*
 *
 * ③ **Ce qui vient du réseau et non du compte** : le quota par IP (D158 1F). Ce n'est ni le
 *    code ni le compte qui est en cause, et le dire autrement ferait croire à une faute
 *    qu'on n'a pas commise.
 *
 * ── POURQUOI UNE LISTE FERMÉE ──────────────────────────────────────────────────────────
 * Un code inconnu ne doit JAMAIS être affiché tel quel : `TOO_MANY_REQUESTS_FROM_IP` sous
 * les yeux d'un Expéditeur est un identifiant technique, pas une phrase (défaut D83). Tout
 * ce qui n'est pas dans la liste retombe sur un message générique.
 */

/** Les refus que CET écran traduit lui-même. Tout le reste appartient à `OtpVerifyView`. */
export const CODES_DE_REFUS_TRADUITS = ['ACCOUNT_SUSPENDED', 'TOO_MANY_REQUESTS_FROM_IP'] as const;

export type CodeDeRefusTraduit = (typeof CODES_DE_REFUS_TRADUITS)[number];

/** Les refus que l'écran de saisie prend déjà en charge — on les laisse passer. */
export const CODES_DE_SAISIE = ['OTP_INCORRECT', 'OTP_INVALIDATED', 'OTP_EXPIRED', 'OTP_LOCKED'] as const;

const traduits = new Set<string>(CODES_DE_REFUS_TRADUITS);
const deSaisie = new Set<string>(CODES_DE_SAISIE);

/**
 * Ce refus met-il fin au parcours ?
 *
 * Seul le compte suspendu le fait : le code était bon, et aucun nouvel essai ne changera
 * quoi que ce soit. Le quota réseau, lui, se purge tout seul — on reste sur l'écran.
 */
export function estFatal(code: string | null | undefined): boolean {
  return code === 'ACCOUNT_SUSPENDED';
}

/** Ce refus est-il déjà dit par l'écran de saisie partagé ? */
export function estDejaDitParLaSaisie(code: string | null | undefined): boolean {
  return typeof code === 'string' && deSaisie.has(code);
}

/**
 * La clé i18n d'un refus, ou `null` quand l'écran n'a rien de mieux qu'un message
 * générique.
 *
 * **Clé CALCULÉE** : `tsc` ne la vérifie pas (un gabarit se type toujours) et le contrôle
 * i18n de la CI compare FR et EN entre eux sans savoir laquelle est appelée. C'est
 * exactement l'angle mort de D83 — d'où la fiche qui confronte cette liste aux DEUX
 * dictionnaires.
 */
export function cleDeRefus(code: string | null | undefined): string | null {
  return typeof code === 'string' && traduits.has(code) ? `loginCode.errors.${code}` : null;
}
