/**
 * changer-mon-adresse.ts — changer l'adresse qui sert à se connecter (R24.7, D281)
 * ================================================================================
 * **Zéro import, sauf la règle sudo partagée** (`fenetre-sudo.ts`, elle-même
 * pure) : frontière A223. Tout ce qui DÉCIDE quelque chose sur cet écran vit
 * ici, parce que `api/privacy.api.ts` tire `client.ts` → `base-url.ts` →
 * `expo-constants`, que le harnais (`testEnvironment: node`) ne sait pas
 * charger. *Quand une fiche ne peut pas charger ton code, elle te dit où est la
 * frontière : on déplace le code, pas la frontière* — payé par D102, D105, D278
 * et D279.
 *
 * ── CE QUE CE MODULE NE FAIT PAS, ET C'EST DÉLIBÉRÉ ─────────────────────────
 * **Il ne valide pas la FORME d'une adresse.** `booking-rules.ts` porte déjà un
 * contrôle de forme, avec sa doctrine écrite : « volontairement permissif : on
 * refuse ce qui ne PEUT pas être un e-mail, pas ce qui n'est pas dans une liste
 * de domaines. Le serveur tranche vraiment. » Et `lib/photos.ts` édicte la règle
 * du dépôt : **« on factorise au moment où l'on devient le quatrième, pas le
 * deuxième »**, en ajoutant qu'entrer dans le tunnel de réservation pour un
 * motif cosmétique est « un risque, pas une dette qu'on paie ».
 *
 * Donc **ni extraction, ni deuxième expression régulière de forme**. Le garde
 * d'ici se limite à deux choses :
 *
 *   · ce qui **ne peut pas** être une adresse — vide, sans `@`, avec un espace ;
 *   · ce qui serait **certainement** refusé — l'adresse courante (`EMAIL_SAME`).
 *
 * *Un garde-fou client qui épargne un aller-retour n'usurpe pas le rôle du
 * serveur ; un garde-fou qui invente une règle de forme, si.*
 */
import { cleDuRefus as cleDuRefusDeCode, ouvreLaFenetre } from '@/lib/fenetre-sudo';

/* ══ ① Ce qu'on peut envoyer ══════════════════════════════════════════════ */

/**
 * La borne du contrat : `z.string().trim().email().max(254)`. **254 est la
 * longueur maximale d'une adresse e-mail** (RFC 5321 : 256 octets pour un
 * chemin de retour, moins les chevrons), et une fiche la confronte au contrat.
 */
export const ADRESSE_LONGUEUR_MAXIMALE = 254;

/**
 * **Est-ce que ça PEUT être une adresse ?** — et pas « est-ce que c'en est une ».
 *
 * Volontairement plus permissif que le contrôle de `booking-rules.ts`, qui exige
 * en plus un point dans le domaine. La raison est le CONTEXTE : là-bas on saisit
 * l'adresse d'un tiers, qu'on peut avoir mal recopiée ; ici on saisit la sienne,
 * qu'on connaît, et le serveur valide pour de vrai. *Refuser plus que le serveur
 * n'accepte invente une règle, et personne ne saura laquelle des deux a raison*
 * (le défaut que D278 a payé sur une borne de 60 caractères).
 */
export function peutEtreUneAdresse(saisie: string): boolean {
  const propre = saisie.trim();
  if (propre.length === 0 || propre.length > ADRESSE_LONGUEUR_MAXIMALE) return false;
  if (/\s/.test(propre)) return false;
  const [local, domaine, ...reste] = propre.split('@');
  return reste.length === 0 && local.length > 0 && domaine !== undefined && domaine.length > 0;
}

/**
 * **La même adresse que celle du compte ?**
 *
 * Le serveur refuse `EMAIL_SAME`, et la comparaison se fait sur l'adresse
 * NORMALISÉE — `normalizeEmail` côté serveur vaut `trim().toLowerCase()`, donc
 * `Marven@Exemple.com` et `marven@exemple.com` sont la même adresse. L'éviter
 * ici épargne un aller-retour ET un code e-mail inutile, puisque le refus est
 * certain.
 *
 * **Ce n'est PAS une validation de forme** : c'est une comparaison, et le
 * serveur reste le seul juge de ce qui est une adresse.
 */
export function cEstDejaMonAdresse(saisie: string, courante: string | null | undefined): boolean {
  const normalisee = saisie.trim().toLowerCase();
  const actuelle = (courante ?? '').trim().toLowerCase();
  return actuelle.length > 0 && normalisee === actuelle;
}

/** Le bouton « m'envoyer le code » est-il actif ? */
export function demandeEnvoyable(saisie: string, courante: string | null | undefined): boolean {
  return peutEtreUneAdresse(saisie) && !cEstDejaMonAdresse(saisie, courante);
}

/* ══ ② Les deux temps, et leurs deux régimes ══════════════════════════════ */

/**
 * **TROIS ÉTAPES, et la deuxième n'est pas un détail d'affichage.**
 *
 *   · `saisie`  — on écrit la nouvelle adresse ;
 *   · `code`    — un code est parti **À LA NOUVELLE ADRESSE**, on l'attend ;
 *   · `change`  — c'est fait : l'identifiant de connexion a changé.
 *
 * `change` est un état et non un message, parce qu'il **change ce que l'écran
 * propose** : il n'y a plus rien à saisir, et réafficher le formulaire
 * inviterait à recommencer un geste qui vient d'aboutir.
 */
export type EtapeDuChangement = 'saisie' | 'code' | 'change';

/**
 * **La fenêtre sudo n'est demandée QUE sur la première route**, et c'est le
 * serveur qui le décide : `requestEmailChange` appelle `requireSudo`,
 * `confirmEmailChange` **non** — le code reçu à la nouvelle adresse est
 * lui-même la preuve, et en redemander une seconde ferait payer deux fois la
 * même chose.
 *
 * Troisième asymétrie de ce genre en trois lots (D278 sur le renommage d'une
 * clé, D279 sur l'export), et la règle qui en sort est stable : *le client
 * reflète le régime du serveur, route par route* — une fiche le LIT dans le
 * contrôleur plutôt que de le supposer.
 */
export function demandeLaFenetreSudo(etape: EtapeDuChangement): boolean {
  return etape === 'saisie';
}

/* ══ ③ Les refus, et aucun n'est réécrit deux fois ════════════════════════ */

/**
 * Les trois refus **propres à ce parcours**. Tous les autres sont des refus de
 * CODE, et leurs phrases existent depuis D97 dans l'espace `auth`
 * (`otp.errors.*`) : en réécrire une version ici en ferait une septième copie.
 */
export const REFUS_DU_CHANGEMENT = ['EMAIL_SAME', 'EMAIL_ALREADY_USED', 'EMAIL_CHANGE_EXPIRED'] as const;
export type RefusDuChangement = (typeof REFUS_DU_CHANGEMENT)[number];

export function estUnRefusDuChangement(code: unknown): code is RefusDuChangement {
  return typeof code === 'string' && (REFUS_DU_CHANGEMENT as readonly string[]).includes(code);
}

/**
 * **Que faire d'un refus ?** Quatre suites, et l'ordre compte.
 *
 *   · `ouvrirLaFenetre` — `SUDO_REQUIRED` : la fenêtre s'est refermée (D65).
 *     *Un code technique montré au membre est le défaut de D83* — on ouvre la
 *     porte, on ne l'affiche pas ;
 *   · `recommencer`     — `EMAIL_CHANGE_EXPIRED` : la demande a expiré côté
 *     serveur, donc **le code en main ne vaut plus rien**. Renvoyer à la saisie
 *     est le seul geste utile ; laisser retaper le code serait une impasse ;
 *   · `direLeRefus`     — il a sa phrase, dans cet espace de noms ;
 *   · `direLeRefusDeCode` — c'est un refus de CODE : sa phrase vit dans `auth`.
 */
export type SuiteDuRefus = 'ouvrirLaFenetre' | 'recommencer' | 'direLeRefus' | 'direLeRefusDeCode';

export function suiteDuRefus(code: unknown): SuiteDuRefus {
  // `SUDO_REQUIRED` en premier : c'est une porte, pas un refus.
  if (ouvreLaFenetre(typeof code === 'string' ? code : null)) return 'ouvrirLaFenetre';
  // Puis l'expiration, qui invalide le code en main — avant les autres refus de
  // ce parcours, sinon elle s'afficherait comme un message et l'écran resterait
  // sur un champ de code devenu inutile.
  if (code === 'EMAIL_CHANGE_EXPIRED') return 'recommencer';
  if (estUnRefusDuChangement(code)) return 'direLeRefus';
  return 'direLeRefusDeCode';
}

/** `erreurs.generic` quand le code est inconnu — jamais le code lui-même (D83). */
export const CLE_GENERIQUE = 'erreurs.generic';

/** La clé de ce parcours, pour les trois refus qui lui appartiennent. */
export function cleDuRefus(code: unknown): string {
  return estUnRefusDuChangement(code) ? `erreurs.${code}` : CLE_GENERIQUE;
}

/**
 * La clé d'un refus de CODE, dans l'espace `auth` — **réexportée telle quelle**
 * plutôt que recopiée. *Une source de vérité que l'on n'importe pas est un
 * commentaire* (D110).
 */
export { cleDuRefusDeCode };

/** Les clés que les deux dictionnaires de CE parcours doivent porter. */
export const CLES_DE_MESSAGE: readonly string[] = [
  ...REFUS_DU_CHANGEMENT.map((c) => `erreurs.${c}`),
  CLE_GENERIQUE,
];
