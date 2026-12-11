/**
 * profil-voyageur.ts — les règles du profil Voyageur (R21.1, D274)
 * ================================================================================
 * **CE FICHIER EXISTE EN DEUX COPIES, OCTET POUR OCTET IDENTIQUES**, une par
 * front, et une fiche les compare. C'est le motif de `pricing-example.ts`,
 * `search-facets.ts` et `parcel-weight.ts` : une règle que les deux fronts
 * appliquent, dans un module PUR, parce qu'un `import` à travers une frontière
 * de projet est une dépendance de construction (D93).
 *
 * ── POURQUOI CES RÈGLES VIVENT ICI ET PAS DANS L'ÉCRAN ──────────────────────
 * Elles vivaient **en ligne dans l'assistant du site**, 548 lignes, et le
 * téléphone n'avait pas d'écran du tout. La première chose qu'un second front
 * fait d'une règle écrite dans un composant, c'est la recopier — et deux copies
 * dérivent. *Une source de vérité que l'on n'importe pas est un commentaire*
 * (D110).
 *
 * ── CE QUE LE SERVEUR GARDE, ET CE QU'IL NE GARDE PAS ───────────────────────
 * **Dette NOMMÉE, non corrigée dans ce lot.** `POST /carrier/onboarding/profile`
 * n'exige que `name` non vide et `bio ≤ 500`. Les quatre règles ci-dessous sont
 * **purement côté client** :
 *
 *   • nom      — au moins 2 caractères
 *   • bio      — au moins 20, au plus 500
 *   • adresse  — choisie dans la liste, et porteuse d'une VILLE
 *   • téléphone — forme E.164 (`+`, puis au moins 8 caractères)
 *
 * Le serveur accepterait donc une bio de cinq caractères envoyée par un client
 * qui ne les applique pas. *Un défaut écrit sur les deux côtés d'un contrat
 * dérive* (D100) — ici il n'est écrit que d'un côté, et c'est pire. Durcir le
 * serveur est un changement de **règle métier** : il est signalé à
 * l'utilisateur et traité dans son propre lot, jamais glissé dans celui-ci.
 *
 * Module **pur** : zéro import, donc éprouvable par les deux harnais.
 */

/** Les bornes, nommées une fois. Un littéral dans un écran est une règle perdue. */
export const NOM_LONGUEUR_MINIMALE = 2;
export const BIO_LONGUEUR_MINIMALE = 20;
export const BIO_LONGUEUR_MAXIMALE = 500;
/** `+` compris : « +33612 » fait 6 caractères et n'est pas un numéro. */
export const TELEPHONE_LONGUEUR_MINIMALE = 8;

/** Les trois étapes que le SERVEUR connaît (`enum OnboardingStep` de Prisma). */
export const ETAPES_DE_L_ONBOARDING = ["PROFILE", "STRIPE", "COMPLETE"] as const;
export type EtapeDeLOnboarding = (typeof ETAPES_DE_L_ONBOARDING)[number];

/** Ce qu'une adresse choisie doit porter pour être acceptable. */
export type AdresseChoisie = {
  formattedAddress?: string | null;
  placeId?: string | null;
  lat?: number | null;
  lng?: number | null;
  streetLine1?: string | null;
  city?: string | null;
  region?: string | null;
  postalCode?: string | null;
  country?: string | null;
  countryCode?: string | null;
};

/** Le brouillon que l'écran tient, avant tout envoi. */
export type BrouillonDeProfil = {
  nom: string;
  bio: string;
  adresse: AdresseChoisie | null;
  telephone: string;
};

/**
 * Les champs en faute, par leur NOM — jamais un message.
 *
 * On rend des CODES et pas des phrases : le message appartient au dictionnaire
 * de chaque front, et ce module ne doit pas savoir dans quelle langue on lit.
 * *Une règle qui porte son libellé force sa traduction à vivre avec elle.*
 */
export type FauteDeProfil =
  | "nomManquant"
  | "nomTropCourt"
  | "bioManquante"
  | "bioTropCourte"
  | "bioTropLongue"
  | "adresseManquante"
  | "adresseSansVille"
  | "telephoneManquant"
  | "telephoneInvalide";

/** Le champ auquel chaque faute se rattache, pour poser le message au bon endroit. */
export const CHAMP_DE_LA_FAUTE: Readonly<Record<FauteDeProfil, "nom" | "bio" | "adresse" | "telephone">> = {
  nomManquant: "nom",
  nomTropCourt: "nom",
  bioManquante: "bio",
  bioTropCourte: "bio",
  bioTropLongue: "bio",
  adresseManquante: "adresse",
  adresseSansVille: "adresse",
  telephoneManquant: "telephone",
  telephoneInvalide: "telephone",
};

/**
 * Les fautes d'un brouillon, dans l'ordre des champs à l'écran.
 *
 * **L'ordre est la décision** : l'écran fait défiler vers la PREMIÈRE faute, et
 * « première » doit vouloir dire « la plus haute », pas « la première trouvée
 * par le code ». Le site faisait déjà défiler vers `[data-field-error]` ; il le
 * faisait dans l'ordre du DOM, qui coïncidait par hasard.
 */
export function fautesDuProfil(brouillon: BrouillonDeProfil): FauteDeProfil[] {
  const fautes: FauteDeProfil[] = [];

  const nom = brouillon.nom.trim();
  if (nom.length === 0) fautes.push("nomManquant");
  else if (nom.length < NOM_LONGUEUR_MINIMALE) fautes.push("nomTropCourt");

  const bio = brouillon.bio.trim();
  if (bio.length === 0) fautes.push("bioManquante");
  else if (bio.length < BIO_LONGUEUR_MINIMALE) fautes.push("bioTropCourte");
  else if (bio.length > BIO_LONGUEUR_MAXIMALE) fautes.push("bioTropLongue");

  // Une adresse TAPÉE sans être choisie n'a pas de ville : c'est le cas que
  // R16.3 a nommé sur les deux fronts, et il se distingue d'une adresse absente.
  if (brouillon.adresse === null) fautes.push("adresseManquante");
  else if (!estUneVille(brouillon.adresse.city)) fautes.push("adresseSansVille");

  const telephone = brouillon.telephone.trim();
  if (telephone.length === 0) fautes.push("telephoneManquant");
  else if (!estUnTelephoneE164(telephone)) fautes.push("telephoneInvalide");

  return fautes;
}

/** Le brouillon est-il envoyable ? Une question, donc elle n'écrit rien (CQS). */
export function profilEnvoyable(brouillon: BrouillonDeProfil): boolean {
  return fautesDuProfil(brouillon).length === 0;
}

/** Une ville est une chaîne non vide une fois dépouillée de ses espaces. */
export function estUneVille(ville: string | null | undefined): boolean {
  return typeof ville === "string" && ville.trim().length > 0;
}

/**
 * La forme E.164, telle que le serveur la contrôle (et lui ne contrôle QUE la
 * forme) : un `+`, puis des chiffres.
 *
 * On refuse les espaces et les séparateurs plutôt que de les retirer en
 * silence : *une fonction qui répond à une question n'écrit jamais* (CQS, D88).
 * La normalisation appartient au champ de saisie, pas à la règle.
 */
export function estUnTelephoneE164(telephone: string): boolean {
  if (!telephone.startsWith("+")) return false;
  if (telephone.length < TELEPHONE_LONGUEUR_MINIMALE) return false;
  return /^\+[0-9]+$/.test(telephone);
}

/**
 * L'étape où le parcours doit REPRENDRE, lue sur le serveur.
 *
 * Le site gardait l'étape dans un `useState` amorcé par `onboardingStep`. Ici
 * c'est la seule source : un membre qui commence sur son téléphone et finit sur
 * le site doit retrouver son avancement, et un état d'écran ne traverse pas les
 * appareils.
 *
 * `stripePret` est le second mot du verdict : `COMPLETE` sans Stripe actif n'est
 * pas terminé — c'est exactement ce que le site vérifie avant d'afficher sa
 * coche.
 */
export function etapeDeReprise(
  etapeServie: string | null | undefined,
  stripePret: boolean
): EtapeDeLOnboarding {
  const etape = (ETAPES_DE_L_ONBOARDING as readonly string[]).includes(String(etapeServie))
    ? (etapeServie as EtapeDeLOnboarding)
    : "PROFILE";
  if (etape === "COMPLETE" && !stripePret) return "STRIPE";
  return etape;
}

/** Le parcours est-il terminé ? `COMPLETE` ET Stripe actif, les deux. */
export function onboardingTermine(
  etapeServie: string | null | undefined,
  stripePret: boolean
): boolean {
  return etapeServie === "COMPLETE" && stripePret;
}

/**
 * Ce qu'il faut savoir d'un membre pour dire s'il peut publier.
 *
 * `carrierPage` **absente** est l'information « ce membre n'est pas Voyageur » —
 * et c'est pourquoi le type l'accepte absente plutôt que de demander un booléen
 * calculé ailleurs. *Un champ dont l'absence porte un sens ne se remplace pas
 * par un drapeau* (le piège Prisma du dépôt, transposé à une projection d'API).
 */
export type CompteDuLecteur = {
  carrierPage?: { onboardingStep?: string | null; stripeChargesEnabled?: boolean | null } | null;
} | null | undefined;

/** Où en est ce membre dans son parcours Voyageur. */
export type GesteDuParcours = "commencer" | "reprendre" | "termine";

/**
 * Où en est ce membre, en UNE fonction pour les deux fronts.
 *
 * Trois cas, et le deuxième est celui qu'on oublie :
 *   • **aucune page Voyageur** → `commencer` ;
 *   • **une page commencée et non finie** → `reprendre`, parce qu'un parcours
 *     entamé qui propose « commencer » fait croire qu'on a tout perdu ;
 *   • **terminée** → `termine`.
 *
 * Le verdict est celui du SERVEUR (`onboardingStep` + Stripe actif), jamais un
 * rôle recomposé côté client : *quand le serveur sait trancher, le front ne
 * recompose pas le verdict.*
 *
 * ── D275 — ELLE S'APPELAIT `gesteDuSeuilDePublication`, ET C'ÉTAIT FAUX ─────
 * Elle servait à bloquer la publication pour un non-Voyageur. **La règle est
 * l'inverse** : on publie librement, et le parcours devient obligatoire à
 * l'acceptation du premier deal — gate D31, côté serveur, qui existait déjà.
 *
 * Le nom décrivait donc un usage erroné, et un nom faux coûte à chaque
 * relecture. Les appelants légitimes sont les Paramètres (proposer le parcours)
 * et, demain, tout écran qui veut dire où en est un membre. **Jamais un seuil de
 * publication.** Et le troisième cas s'appelle `termine` et plus `publier` :
 * *un nom de valeur ne doit pas nommer l'action d'un seul appelant.*
 */
export function gesteDuParcoursVoyageur(compte: CompteDuLecteur): GesteDuParcours {
  const page = compte?.carrierPage;
  if (page === null || page === undefined) return "commencer";
  if (onboardingTermine(page.onboardingStep, page.stripeChargesEnabled === true)) return "termine";
  return "reprendre";
}

/* ══ Le corps envoyé au serveur ═══════════════════════════════════════════ */

/** Le corps de `POST /carrier/onboarding/profile`, tel que le serveur le lit. */
export type CorpsDuProfil = {
  name: string;
  bio: string;
  address: AdresseChoisie;
  phoneE164: string;
};

/**
 * Le corps à envoyer, construit depuis le brouillon.
 *
 * **POURQUOI ICI ET PAS DANS L'ÉCRAN.** Les deux fronts composaient ce corps à
 * la main, champ par champ, avec dix `?? undefined` chacun — soit vingt
 * occasions d'oublier un champ d'un seul côté. Et un écran qui nomme
 * `streetLine1` et `postalCode` se fait prendre pour un formulaire d'adresse
 * par le recensement de R16.1, à juste titre : *un écran ne devrait pas
 * connaître la forme du corps qu'il envoie.*
 *
 * Les champs **vides sont omis** plutôt qu'envoyés à `null` : le serveur traite
 * l'absence comme « ne change pas » et un `null` comme « efface ». Envoyer
 * `null` pour une région inconnue effacerait celle qu'on avait.
 */
export function corpsDuProfil(brouillon: BrouillonDeProfil): CorpsDuProfil {
  const a = brouillon.adresse ?? {};
  const address: AdresseChoisie = {};
  for (const cle of [
    "formattedAddress",
    "placeId",
    "streetLine1",
    "city",
    "region",
    "postalCode",
    "country",
    "countryCode",
  ] as const) {
    const valeur = a[cle];
    if (typeof valeur === "string" && valeur.trim().length > 0) address[cle] = valeur.trim();
  }
  if (typeof a.lat === "number") address.lat = a.lat;
  if (typeof a.lng === "number") address.lng = a.lng;

  return {
    name: brouillon.nom.trim(),
    bio: brouillon.bio.trim(),
    address,
    phoneE164: brouillon.telephone.trim(),
  };
}
