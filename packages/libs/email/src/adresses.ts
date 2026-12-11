/**
 * adresses.ts — les adresses d'un e-mail : où il MÈNE, et à qui on RÉPOND (R19.10/11, D272)
 * ================================================================================
 * **DEUX DÉFAUTS MESURÉS LE 10/12/2026, ET ILS SE RESSEMBLENT.**
 *
 * ① **Onze fabrications d'URL d'e-mail** écrivent
 *    `process.env.X || "http://localhost:3000"`, **sans aucune garde de
 *    production**. Une variable oubliée au déploiement ne casse rien et ne
 *    journalise rien : elle envoie des liens morts à des membres.
 *
 *    Pire, **la même adresse porte trois noms** — `FRONTEND_URL`,
 *    `USER_APP_URL`, `NEXT_PUBLIC_APP_URL` — selon le fichier. Un déploiement
 *    qui en pose deux sur trois produit des e-mails **partiellement** justes,
 *    et c'est le pire cas : un échantillon paraît bon.
 *
 * ② **Deux e-mails disent « réponds à cet e-mail »** alors qu'`OutgoingEmail`
 *    n'avait **aucun champ `replyTo`**, qu'aucun fournisseur n'en envoyait, et
 *    que l'expéditeur par défaut est `no-reply@yamba.app`. La phrase s'adresse
 *    à quelqu'un qui conteste une décision **sur son argent**.
 *
 * *Un e-mail qui demande une action que le transport ne permet pas ment
 * poliment.*
 *
 * ── LE REMÈDE SUIT LE PRÉCÉDENT A220 ───────────────────────────────────────
 * Comme le fournisseur de paiement `fake` est **refusé en production même
 * demandé explicitement**, ce module **jette** en production plutôt que de
 * servir un lien mort. Hors production, le repli reste — c'est là qu'il est
 * juste.
 *
 * *Un repli qui marche en développement et ment en production est pire qu'une
 * absence de repli*, parce qu'il ne se remarque qu'au bout de la chaîne : chez
 * le membre.
 *
 * Module **pur de toute dépendance** : il ne lit que `process.env`.
 */

/** Les trois noms que le dépôt emploie pour l'adresse du site, par préférence. */
export const NOMS_DE_L_ADRESSE_DU_SITE = [
  "USER_APP_URL",
  "FRONTEND_URL",
  "NEXT_PUBLIC_APP_URL",
] as const;

/** Et les deux du back-office. */
export const NOMS_DE_L_ADRESSE_DU_BACK_OFFICE = ["ADMIN_UI_URL"] as const;

const REPLI_SITE = "http://localhost:3000";
const REPLI_BACK_OFFICE = "http://localhost:3001";

const enProduction = (): boolean => process.env.NODE_ENV === "production";

/** Sans slash final : `${base}/fr/x` ne doit jamais donner `//fr/x`. */
const sansSlashFinal = (url: string): string => url.replace(/\/+$/, "");

function resoudre(noms: readonly string[], repli: string, quoi: string): string {
  for (const nom of noms) {
    const valeur = process.env[nom]?.trim();
    if (valeur) {
      if (enProduction() && /\blocalhost\b|\b127\.0\.0\.1\b/.test(valeur)) {
        throw new Error(
          `${nom} pointe sur « ${valeur} » en production : un e-mail contenant ce lien serait mort à l'arrivée.`
        );
      }
      return sansSlashFinal(valeur);
    }
  }
  if (enProduction()) {
    throw new Error(
      `Aucune adresse ${quoi} n'est configurée (${noms.join(", ")}) : les e-mails contiendraient « ${repli} ».`
    );
  }
  return repli;
}

/**
 * L'adresse publique du site, pour un lien d'e-mail.
 *
 * **Trois noms sont acceptés** parce que trois existent déjà dans le dépôt :
 * les unifier d'un coup casserait un déploiement qui n'en pose qu'un. Ils sont
 * lus **par ordre de préférence**, et une fiche garde la liste — *on absorbe
 * une divergence à un seul endroit plutôt que de la propager*.
 */
export function adresseDuSite(): string {
  return resoudre(NOMS_DE_L_ADRESSE_DU_SITE, REPLI_SITE, "du site");
}

/** L'adresse du back-office, même régime. */
export function adresseDuBackOffice(): string {
  return resoudre(NOMS_DE_L_ADRESSE_DU_BACK_OFFICE, REPLI_BACK_OFFICE, "du back-office");
}

/**
 * L'adresse à laquelle un membre peut **répondre**.
 *
 * `EMAIL_REPLY_TO` d'abord, puis `SUPPORT_EMAIL`. **Jamais l'expéditeur** :
 * celui-ci vaut `no-reply@…` par défaut, et renvoyer vers lui reproduirait
 * exactement le cul-de-sac qu'on corrige.
 *
 * Rend `undefined` quand rien n'est posé — le client affichera alors son
 * comportement normal (répondre à l'expéditeur), ce qui n'est pas pire
 * qu'avant. *On n'invente pas une boîte aux lettres.*
 */
export function adresseDeReponse(): string | undefined {
  const valeur = (process.env.EMAIL_REPLY_TO ?? process.env.SUPPORT_EMAIL)?.trim();
  if (!valeur) return undefined;
  if (/^no-?reply@/i.test(valeur)) return undefined;
  return valeur;
}
