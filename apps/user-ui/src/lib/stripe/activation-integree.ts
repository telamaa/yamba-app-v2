/**
 * activation-integree.ts — l'activation du compte Voyageur, DANS Yamba (R62 lot 5, D341).
 * =========================================================================================
 * **Pur, zéro import de composant** (frontière A223/A224). Il ne porte que ce qui est PROPRE à
 * l'activation ; l'apparence, la condition de montage et le renouvellement du secret vivent dans
 * `connect-integre.ts`, partagés avec le composant Virements du lot 2.
 */

/**
 * **L'usage demandé au serveur** — la liste fermée du lot 1 (`session-de-compte.rules.ts`).
 *
 * ⚠️ **Et cet usage n'exige PAS la fenêtre sudo**, contrairement à `rib` : c'est le parcours
 * d'inscription, et le compte ne porte encore **aucun argent**. *Un garde placé avant qu'il y ait
 * quelque chose à garder ne protège rien et coûte un abandon.* La décision est côté serveur
 * (`exigeLaFenetreSudo`), pas ici — *un client ne décide pas de ses propres gardes.*
 */
export const USAGE_DE_L_ACTIVATION = "activation" as const;

/** Le composant Connect monté par cet écran, sous le nom que Stripe lui donne. */
export const COMPOSANT_DE_L_ACTIVATION = "account_onboarding" as const;

/**
 * **L'INSCRIPTION PROGRESSIVE, ET C'EST ICI QU'ELLE VIT** (D341 § 1D).
 *
 * ── POURQUOI PAS CÔTÉ SERVEUR, LÀ OÙ ON L'AURAIT CHERCHÉE ───────────────────
 * `collectionOptions` est une propriété du **composant client**, pas de l'`AccountSession`. Le lot 1
 * l'avait écrit noir sur blanc dans sa règle (`OU_VIT_L_INSCRIPTION_PROGRESSIVE`) précisément pour
 * qu'on ne conclue pas ici à un oubli serveur — *une règle dit aussi où elle s'arrête, sinon la
 * frontière se redécouvre.*
 *
 * ── CE QUE LES DEUX VALEURS DISENT, ET POURQUOI C'EST LE BRIEF ──────────────
 * · `fields: "currently_due"` — on ne demande au Voyageur que ce qui est dû **maintenant**, et non
 *   tout ce qui le sera un jour (`eventually_due`). La doc distingue l'inscription *en amont* de
 *   l'inscription *progressive* ; **le brief demande la progressive**, et c'est un paramètre, pas un
 *   développement — *le réglage existait, il n'était pas choisi.*
 * · `futureRequirements: "omit"` — les exigences à venir ne s'affichent pas. *Demander aujourd'hui
 *   un justificatif qui ne sera utile que dans six mois est le plus court chemin vers un abandon.*
 *
 * ⚠️ **Ce que ce choix COÛTE, et il faut l'écrire** : le compte sera activé avec le minimum, donc
 * Stripe redemandera des pièces plus tard, par `account.updated` → `currently_due`. Le dépôt sait
 * déjà lire ces deux listes et les distingue depuis R41.15 / D322 — *on ne choisit pas la collecte
 * progressive sans vérifier qu'on sait écouter la suite.*
 */
export const COLLECTE_PROGRESSIVE = {
  fields: "currently_due",
  futureRequirements: "omit",
} as const;
