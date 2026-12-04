/**
 * configuration-du-build.ts — ce qu'un build autonome doit emporter (D194)
 * =========================================================================
 * **LE DÉFAUT QUE CE RECENSEMENT EMPÊCHE NE TOMBE PAS EN PANNE FRANCHE.**
 *
 * `base-url.ts` a trois niveaux : `EXPO_PUBLIC_API_BASE_URL`, puis l'hôte qui
 * sert Metro, puis `http://localhost:8080/api`. Dans un build AUTONOME il n'y a
 * pas de Metro : `hostUri` est absent, et l'app retombe sur `localhost` —
 * c'est-à-dire **sur le téléphone lui-même**. Toutes les requêtes échouent, en
 * erreur réseau générique, et l'on cherche du côté du serveur pendant des
 * heures. *Un repli raisonnable en développement devient un mensonge en
 * production.*
 *
 * Ce module est la SOURCE : le script de garde (`scripts/verifier-la-configuration.mjs`)
 * le lit, la fiche le joue, `.env.example` le reflète. *Une liste qui vit dans
 * le script qui la vérifie ne protège que ce script.*
 *
 * Il est PUR (zéro import) — frontière A223, pour que le harnais `node` le
 * charge et que le script Node le lise sans transpilation lourde.
 */

/** Ce que l'absence d'une variable coûte. */
export type Exigence =
  /** Un build autonome parti sans elle est cassé pour le membre. */
  | 'requise'
  /** La fonctionnalité se déclare indisponible, le reste de l'app marche (D144). */
  | 'optionnelle';

export type VariableDuBuild = {
  readonly nom: string;
  readonly exigence: Exigence;
  /** Ce qu'elle sert, en une phrase — c'est ce que lira celui qui la remplit. */
  readonly role: string;
};

/**
 * Les variables `EXPO_PUBLIC_*` que le code du téléphone lit.
 *
 * **« requise » ne veut pas dire « importante », mais « sans elle le membre
 * constate une panne qu'il ne peut pas s'expliquer ».** Une connexion Google
 * absente se dit (le bouton se déclare indisponible, D144) ; une API injoignable
 * ne se dit pas.
 */
export const VARIABLES_DU_BUILD: readonly VariableDuBuild[] = [
  {
    nom: 'EXPO_PUBLIC_API_BASE_URL',
    exigence: 'requise',
    role:
      "L'adresse du gateway. Sans elle, un build autonome retombe sur localhost — " +
      'donc sur le téléphone — et AUCUN appel n’aboutit, en erreur réseau muette.',
  },
  {
    nom: 'EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY',
    exigence: 'requise',
    role:
      'La clé publiable Stripe. Sans elle la feuille de paiement ne s’ouvre pas, ' +
      'et le tunnel de réservation s’arrête à son dernier pas.',
  },
  {
    nom: 'EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID',
    exigence: 'optionnelle',
    role: 'Connexion Google sur iOS. Absente, le bouton se déclare indisponible (D144).',
  },
  {
    nom: 'EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID',
    exigence: 'optionnelle',
    role:
      'Connexion Google sur Android. Même garde que son jumeau iOS : sans elle le ' +
      'bouton se déclare indisponible au lieu de planter l’écran de connexion.',
  },
  {
    nom: 'EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID',
    exigence: 'optionnelle',
    role:
      "Connexion Google quand l'app tourne en web. Les builds natifs ne s'en servent " +
      "pas : chacun emploie l'identifiant de SA plateforme, et l'`aud` du jeton en dépend.",
  },
  {
    nom: 'EXPO_PUBLIC_FACEBOOK_APP_ID',
    exigence: 'optionnelle',
    role: 'Connexion Facebook. Absente, le bouton se déclare indisponible (D144).',
  },
  {
    nom: 'EXPO_PUBLIC_APPLE_MERCHANT_ID',
    exigence: 'optionnelle',
    role:
      "L'identifiant marchand Apple Pay. Vide, le bloc Apple Pay n’est pas envoyé " +
      'à la feuille de paiement — un moyen de moins, pas une panne.',
  },
  {
    nom: 'EXPO_PUBLIC_GOOGLE_PAY_TEST_ENV',
    exigence: 'optionnelle',
    role:
      "L'environnement de la feuille Google Pay : « true » = cartes de démonstration. " +
      'Vide, le comportement suit le mode de compilation.',
  },
] as const;

/** Les noms, pour un balayage. */
export const NOMS_DES_VARIABLES: readonly string[] = VARIABLES_DU_BUILD.map((v) => v.nom);

/**
 * Celles sans lesquelles un build autonome ne doit pas partir.
 */
export function variablesRequises(): readonly string[] {
  return VARIABLES_DU_BUILD.filter((v) => v.exigence === 'requise').map((v) => v.nom);
}

/**
 * Un build est-il AUTONOME, c'est-à-dire embarque-t-il son JavaScript ?
 *
 * Un client de développement prend le sien du Metro local : ses variables
 * viennent de la machine du développeur, pas d'EAS. Lui réclamer une
 * configuration serait un refus inventé.
 *
 * @param profil la configuration du profil, lue dans `eas.json` — jamais
 *   recopiée : une liste de profils écrite dans le script dériverait au premier
 *   profil ajouté.
 */
export function buildAutonome(profil: { developmentClient?: boolean } | undefined): boolean {
  return profil !== undefined && profil.developmentClient !== true;
}

/**
 * Ce qui manque, dans l'ordre du recensement.
 *
 * On rend les NOMS, jamais les valeurs : ce module peut être appelé depuis un
 * journal de build, et un journal de build se lit à plusieurs.
 */
export function manquantes(
  present: (nom: string) => boolean,
  requises: readonly string[] = variablesRequises()
): readonly string[] {
  return requises.filter((nom) => !present(nom));
}
