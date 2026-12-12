/**
 * regles-de-l-accueil.ts — ce que la page d'accueil n'a pas le droit de faire (R33, D289)
 * ========================================================================================
 * **Zéro import** : frontière A224, donc éprouvable par le harnais du site.
 *
 * Les six défauts mesurés sur l'accueil du 18/09 ont une chose en commun : ils
 * étaient tenus par la **vigilance de chaque composant**, et aucun n'était écrit
 * nulle part. *Une hiérarchie qui dépend de la vigilance de chaque composant ne
 * tient pas un mois* — c'est la leçon de D110 (le gabarit de largeur recopié 51
 * fois) transposée au texte et aux seuils.
 *
 * Ce module ne rend rien : il DÉCIDE. Les composants le consultent.
 */

/* ══ ① LA HIÉRARCHIE DES TITRES ═══════════════════════════════════════════ */

/**
 * **MESURÉ, et c'est le défaut R33.2** : sur l'accueil du 18/09, le `h1` fait
 * 24 px au téléphone et 36 px sur bureau, tandis que le titre du dernier bloc
 * monte à 30 px et **48 px** — soit **+33 %**. Deux autres titres de section
 * égalent exactement le `h1`.
 *
 * *Une page où quatre titres pèsent autant que la promesse n'a pas de promesse.*
 *
 * L'échelle est donc UNIQUE et strictement décroissante, et une fiche vérifie
 * qu'aucune classe du dossier ne la contourne.
 */
export const ECHELLE_DE_TITRES = {
  /** La promesse. Le plus gros texte de la page, sans exception. */
  promesse: { mobile: 30, bureau: 48 },
  /** Un titre de section. Toujours sous la promesse. */
  section: { mobile: 22, bureau: 30 },
  /** Un titre de carte. */
  carte: { mobile: 16, bureau: 17 },
} as const;

export type NiveauDeTitre = keyof typeof ECHELLE_DE_TITRES;

/** La FORME d'une échelle, détachée des valeurs : voir `echelleDecroissante`. */
export type EchelleDeTitres = Record<NiveauDeTitre, { mobile: number; bureau: number }>;

/**
 * **La promesse est-elle bien le plus gros texte, aux deux largeurs ?**
 *
 * Rendue plutôt qu'affirmée : *un invariant qu'on ne peut pas interroger n'est
 * pas un invariant.*
 *
 * **ET LE TYPE DU PARAMÈTRE EST UNE CORRECTION, trouvée par `tsc` et non par
 * Jest.** Mon premier jet écrivait `echelle = ECHELLE_DE_TITRES` : avec `as
 * const`, le paramètre prenait le type des VALEURS (`mobile: 30`), donc la
 * fiche ne pouvait pas lui passer l'échelle de l'ancienne page pour vérifier
 * qu'elle est refusée. Jest était vert, `TypeScript (fiches de test)` rouge —
 * *une fonction qu'on dit interrogeable et dont le type refuse les questions
 * n'est interrogeable que sur le papier.*
 */
export function echelleDecroissante(echelle: EchelleDeTitres = ECHELLE_DE_TITRES): boolean {
  const ordre: NiveauDeTitre[] = ['promesse', 'section', 'carte'];
  return ordre.every((niveau, i) => {
    if (i === 0) return true;
    const precedent = echelle[ordre[i - 1]];
    const courant = echelle[niveau];
    return courant.mobile < precedent.mobile && courant.bureau < precedent.bureau;
  });
}

/* ══ ② LE PLANCHER DE LISIBILITÉ ══════════════════════════════════════════ */

/**
 * **TRENTE-NEUF nœuds de texte à 11 px ou moins sur l'accueil du 18/09**, dont
 * des sur-titres à **10 px capitales avec 0,2 em d'interlettrage** (R33.5).
 *
 * *Un sur-titre illisible n'introduit rien : il décore.* Le plancher vaut pour
 * tout texte que l'on doit LIRE ; il ne prétend pas régir une pastille d'icône
 * ou un indice numéroté, qui ne portent pas de phrase.
 *
 * **R33.8 / D298 — LE PLANCHER A DÉMÉNAGÉ, et il est RÉ-EXPORTÉ ici.** Il
 * gardait `components/accueil-v2/` et rien d'autre, alors que le site portait
 * **513 littéraux sous 12 px dans 170 fichiers**, dont un à **8 px**. Son
 * domicile est désormais `lib/texte/plancher-de-lisibilite.ts` — un module nommé
 * d'après la RÈGLE, pas d'après l'écran qui l'a découverte. *Une source de
 * vérité que l'on n'importe pas est un commentaire* (D110).
 *
 * Le ré-export sert les appelants existants : *un déménagement qui casse ses
 * appelants est un déménagement qu'on repousse* (D238).
 */
export { PLANCHER_DE_TEXTE_PX, tailleInterdite } from "@/lib/texte/plancher-de-lisibilite";

/* ══ ③ NE JAMAIS PUBLIER SA PROPRE RARETÉ ═════════════════════════════════ */

/**
 * **LE DÉFAUT LE PLUS GRAVE, ET SA RÈGLE EXISTAIT DÉJÀ (R33.1).**
 *
 * L'accueil du 18/09 affiche le nombre de trajets par corridor. Mesuré sur la
 * pile locale : **8 trajets publiés, 8 corridors distincts** — la page affiche
 * donc **six fois « 1 trajet »**, c'est-à-dire qu'elle annonce au visiteur
 * qu'il n'y a rien.
 *
 * `lib/trip-signals.ts` édicte pourtant, pour cette classe exacte de défaut :
 * *« Publier un compteur à 1, c'est publier l'impopularité d'une offre »*
 * (D100 4A). **La règle était écrite, domiciliée, éprouvée — et pas appliquée à
 * la page la plus vue du site.** *Une source de vérité que l'on n'importe pas
 * est un commentaire* (D110).
 *
 * Deux décisions en découlent :
 *   ① **on ne montre JAMAIS un compte par corridor** — ni 1, ni 3 : le visiteur
 *      n'a rien à faire de ce nombre, il veut savoir si SA destination existe ;
 *   ② **sous un plancher de destinations, la section disparaît** au lieu
 *      d'exposer une vitrine vide. *Un corridor qu'on ne peut pas remplir ne se
 *      montre pas, il se demande* — l'écran propose alors la saisie, qui est
 *      l'action utile.
 */
export const MINIMUM_DE_CORRIDORS = 3;

/** Combien de corridors au maximum : au-delà, c'est une liste, plus une vitrine. */
export const MAXIMUM_DE_CORRIDORS = 6;

export type Corridor = { depart: string; arrivee: string };

/**
 * **Que montre-t-on de l'offre réelle ?** `null` = rien, et l'écran demande la
 * destination au lieu de la suggérer.
 *
 * Les doublons sont écrasés AVANT de compter : deux trajets Paris → Douala font
 * une destination, pas deux. *Compter les trajets au lieu des destinations est
 * précisément ce qui produisait « 1 trajet » six fois.*
 */
export function corridorsAMontrer(
  trajets: readonly Corridor[],
  minimum: number = MINIMUM_DE_CORRIDORS,
  maximum: number = MAXIMUM_DE_CORRIDORS
): Corridor[] | null {
  const vus = new Map<string, Corridor>();
  for (const t of trajets) {
    const depart = t.depart?.trim();
    const arrivee = t.arrivee?.trim();
    if (!depart || !arrivee) continue;
    const cle = `${depart.toLocaleLowerCase()}→${arrivee.toLocaleLowerCase()}`;
    if (!vus.has(cle)) vus.set(cle, { depart, arrivee });
  }
  const distincts = [...vus.values()];
  if (distincts.length < minimum) return null;
  return distincts.slice(0, maximum);
}

/**
 * **TROIS ÉTATS, PARCE QUE LE VIDE VEUT DIRE DEUX CHOSES — et c'est un défaut
 * que j'ai commis avant de l'écrire.**
 *
 * Mon premier jet n'avait que `corridorsAMontrer`, qui rend `null` sur une liste
 * vide. Mesuré dans le HTML servi : le serveur rendait donc
 * **« Dis-nous où tu envoies » + « Créer une alerte »** à chaque première
 * visite, avant que la requête du navigateur n'ait répondu, puis la page
 * basculait sur les pastilles. *Un éclair d'état vide dit au visiteur qu'il n'y
 * a rien, puis se contredit.*
 *
 * C'est exactement le piège de **D106** : *« quand tu persistes un état, demande
 * ce que son VIDE veut dire »* — ici il voulait dire **« pas encore chargé »**
 * ET **« rien à montrer »**, c'est-à-dire le trou null-contre-absent que ce
 * dépôt a déjà payé six fois côté Prisma, transposé à un rendu.
 *
 * `attente` ne se confond donc plus avec `vide`, et l'écran ne propose l'alerte
 * qu'une fois la réponse connue.
 */
/**
 * **LE TYPE PORTE LA PREUVE, et c'est une seconde correction du même endroit.**
 *
 * Mon premier jet rendait une simple chaîne, et l'écran devait alors écrire
 * `etat === 'vide' || corridors === null` pour satisfaire le compilateur — une
 * **double condition** dont la seconde moitié ne peut jamais être vraie quand la
 * première est fausse. *Une condition que le compilateur exige mais que le
 * raisonnement a déjà écartée est un pansement : elle apprend au lecteur à se
 * méfier d'un invariant qui tient.*
 *
 * L'union discriminée transporte donc les corridors avec l'état : dans la
 * branche `liste`, ils ne peuvent pas être nuls, et personne n'a à le
 * re-vérifier.
 */
export type EtatDesDestinations =
  | { etat: 'attente' }
  | { etat: 'vide' }
  | { etat: 'liste'; corridors: Corridor[] };

export function etatDesDestinations(
  repondu: boolean,
  corridors: Corridor[] | null
): EtatDesDestinations {
  if (!repondu) return { etat: 'attente' };
  return corridors === null ? { etat: 'vide' } : { etat: 'liste', corridors };
}

/* ══ ④ RÉPONDRE À « COMBIEN ? » SANS MENTIR ═══════════════════════════════ */

/**
 * **Le poids de référence de l'ancrage de prix.**
 *
 * Il est NOMMÉ à l'écran, et c'est la leçon de D99 bis : la carte de résultat
 * disait « pour 2 kg, tout compris », ce qui **se lit comme un seuil** (« il me
 * faut 2 kg ? je peux en envoyer moins ? »). Un prix sans son poids est un
 * piège ; un prix avec son poids est une information.
 */
export const POIDS_DE_REFERENCE_KG = 2;

/**
 * **Le prix affiché vient de l'offre RÉELLE et du SERVEUR, ou il n'est pas
 * affiché.**
 *
 * Les montants reçus sont les `totalForWeight` que le serveur calcule quand on
 * lui passe `estimateKg` — tout compris, plancher de facturation (D81) et
 * commission (D16) appliqués. **On ne les recalcule pas côté client** : *seul le
 * serveur connaît les paramètres de la plateforme* (D99 3C), et D130 a payé la
 * version inverse (« trois vérités écrites, jamais confrontées » sur une seule
 * devise).
 *
 * On prend le plus bas : « à partir de » est la seule forme honnête d'un ancrage
 * sur une place de marché, parce que c'est la seule qu'un visiteur peut
 * **vérifier en cliquant**.
 *
 * `null` quand il n'y a pas d'offre — *mieux vaut ne pas répondre à « combien »
 * que d'y répondre par un nombre écrit à la main.*
 */
export function prixDAppel(montants: readonly (number | null | undefined)[]): number | null {
  const valides = montants.filter(
    (p): p is number => typeof p === 'number' && Number.isFinite(p) && p > 0
  );
  return valides.length === 0 ? null : Math.min(...valides);
}

/* ══ ⑤ CE QUE LE PREMIER ÉCRAN DOIT CONTENIR, ET RIEN DE PLUS ═════════════ */

/**
 * **Le pli fait UNE chose : chercher.**
 *
 * L'accueil du 18/09 empile au-dessus du pli une promesse, une illustration
 * décorative de 260 px, un lien Voyageur, la barre de recherche **et** trois
 * mentions de confiance. *Un premier écran qui propose cinq choses n'en propose
 * aucune.*
 *
 * La liste est fermée, et une fiche la confronte au composant : ajouter un bloc
 * au-dessus du pli demande de modifier cette constante, donc de le décider.
 */
export const AU_DESSUS_DU_PLI = ['promesse', 'recherche', 'preuve'] as const;
export type BlocDuPli = (typeof AU_DESSUS_DU_PLI)[number];

/**
 * **UNE seule preuve au-dessus du pli, et c'est celle qui lève le frein du
 * geste en cours.**
 *
 * Les quatre mécanismes (séquestre, code, vérification, médiation) existent
 * vraiment — *ce bloc ne promet rien qu'on ne tienne*, et c'est pourquoi on le
 * garde. Mais les énoncer deux fois (R33.4) était le défaut de D135 : *la page
 * montre, puis se ré-explique.* Au-dessus du pli, la question du visiteur qui
 * va taper une destination n'est pas « qui êtes-vous », c'est **« et si ça se
 * passe mal, mon argent ? »**.
 */
export const PREUVE_DU_PLI = 'escrow' as const;

/** Les mécanismes de confiance, dits UNE fois chacun, dans leur bloc. */
export const MECANISMES_DE_CONFIANCE = ['escrow', 'code', 'verified', 'support'] as const;
export type MecanismeDeConfiance = (typeof MECANISMES_DE_CONFIANCE)[number];

/**
 * **La preuve du pli n'est pas répétée dans le bloc ? Faux — et c'est voulu.**
 *
 * Elle l'est, parce que le bloc est la carte d'identité du produit et qu'un
 * lecteur arrivé par le milieu de la page doit la trouver entière. La règle
 * n'est pas « jamais deux fois sur la page », elle est **« jamais deux fois
 * dans le même regard »** : la ligne du pli et le bloc sont séparés par trois
 * écrans de défilement. *Une redite se mesure en distance, pas en occurrences.*
 */
export const DISTANCE_MINIMALE_ENTRE_REDITES_ECRANS = 2;
