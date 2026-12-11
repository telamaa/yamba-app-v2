/**
 * mes-appareils.ts — les règles de la page « appareils connectés » (R24.2, D277)
 * ================================================================================
 * **LA PAGE QU'ON OUVRE QUAND ON CRAINT QU'UN AUTRE AIT SA SESSION.** Quatre
 * routes la servent depuis D78, et le téléphone n'en appelait aucune : *une
 * fonction de sécurité absente de l'appareil qu'on a dans la main est absente au
 * moment où on en a besoin.*
 *
 * ── CE QUE CE MODULE DÉCIDE, ET CE QU'IL NE DÉCIDE PAS ──────────────────────
 * Il décide **ce que chaque geste signifie** et **ce qu'il faut faire après**.
 * Il ne trie rien : *le serveur TRIE DÉJÀ* (session courante d'abord, puis
 * activité décroissante) — et *quand le serveur sait trancher, le front ne
 * recompose pas le verdict.*
 *
 * Il ne traduit rien non plus : il rend des **codes**, et chaque front met ses
 * mots. *Une règle qui porte son libellé force sa traduction à vivre avec elle.*
 *
 * Module **pur** : aucun import.
 */

/** Ce que le serveur sert pour chaque session (`MemberSessionItem`). */
export type AppareilServi = {
  jti: string;
  createdAt: string;
  lastActivityAt: string;
  rememberMe: boolean;
  /** Navigateur + système, déduits de l'agent, ou « Appareil inconnu ». */
  device: string;
  ip: string | null;
  /** Vrai pour la session de CET appareil. */
  current: boolean;
};

/** Les trois gestes de la page. */
export const GESTES = ['celui-ci', 'les-autres', 'partout'] as const;
export type Geste = (typeof GESTES)[number];

/**
 * Ce qu'il advient de la session COURANTE après un geste.
 *
 * C'est la seule question qui distingue les trois, et celle qu'on oublie :
 *
 *   • `celui-ci` sur une AUTRE session  → la courante survit ;
 *   • `celui-ci` sur la session courante → elle tombe ;
 *   • `les-autres`                       → la courante survit, par définition ;
 *   • `partout`                          → **elle tombe**.
 *
 * *Un geste qui révoque celui qui l'a demandé doit finir par le dire à l'appareil
 * qui l'a demandé* — sinon l'app reste sur un état qui n'existe plus.
 */
export function laCouranteTombe(geste: Geste, cibleEstCourante = false): boolean {
  if (geste === 'partout') return true;
  if (geste === 'celui-ci') return cibleEstCourante;
  return false;
}

/**
 * Un geste demande-t-il une confirmation ?
 *
 * **Tous sauf aucun**, et pour deux raisons différentes : révoquer une session
 * est irréversible (il faudra se reconnecter sur cet appareil-là), et un pouce
 * qui vise une rangée à 48 pt ne doit pas déconnecter par accident — le motif de
 * D175, déjà appliqué au retrait d'une clé d'accès.
 *
 * *Un geste réversible s'annule, un geste irréversible se confirme.*
 */
export function demandeConfirmation(geste: Geste): boolean {
  return GESTES.includes(geste);
}

/**
 * L'identifiant de session est-il de la forme que le serveur accepte ?
 *
 * `revokeMySession` exige `/^[a-f0-9]{32}$/` et rend `INVALID_ID` sinon. On
 * épargne l'aller-retour : *un garde-fou client qui évite une question dont on
 * connaît la réponse n'usurpe pas le rôle du serveur.*
 */
export function identifiantValide(jti: string): boolean {
  return /^[a-f0-9]{32}$/.test(jti);
}

/**
 * Y a-t-il d'autres appareils que celui-ci ?
 *
 * Sert à cacher « déconnecter tous les autres » quand il n'y en a pas : *un
 * bouton qui ne peut rien faire est une promesse* (D178 0A). Et il se calcule
 * sur la liste SERVIE, jamais sur un compteur à part.
 */
export function ilYADAutresAppareils(appareils: readonly AppareilServi[]): boolean {
  return appareils.some((a) => !a.current);
}

/**
 * Le nombre d'autres appareils — pour le dire, pas pour décider.
 */
export function nombreDAutresAppareils(appareils: readonly AppareilServi[]): number {
  return appareils.filter((a) => !a.current).length;
}
