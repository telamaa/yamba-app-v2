/**
 * declaration-a-comparer.ts — CE QU'ON DEMANDE DE COMPARER DOIT ÊTRE MONTRÉ (D241).
 * ====================================================================================
 * **Ce qui a été lu le 06/12.** L'écran de prise en charge (D115) demande au
 * Voyageur de cocher cinq points, dont le premier est
 * **`CONTENT_MATCHES` — « le contenu correspond à la déclaration »**… sur un
 * écran qui **n'affiche pas la déclaration**. Ni la description, ni la valeur
 * déclarée, ni les photos de l'Expéditeur, ni le lieu de remise convenu.
 *
 * *On ne demande pas de comparer ce qu'on ne montre pas : on demande de
 * signer.*
 *
 * ── ET LE SITE, LUI, LE MONTRE ──────────────────────────────────────────────
 * `PickupDeclaredCard.tsx` sert la catégorie, le poids, la valeur déclarée, la
 * description **et les photos**, avec une phrase d'invite à comparer — et sur
 * grand écran la carte reste **collée au défilement**, visible pendant toute la
 * vérification. Donc la divergence n'est pas « le site en fait moins » : c'est
 * **le téléphone, l'écran où le geste se fait réellement**, debout dans un hall
 * de gare, colis ouvert entre les mains, qui en fait moins.
 *
 * ── LA CAUSE EST CELLE DE D102, POUR LA SEPTIÈME FOIS ───────────────────────
 * Le serveur SERT tout cela à la vue Voyageur (`toParcelSnapshot` :
 * `description`, `declaredValueCents`, `photoUrls` ; `pickupPlace` révélé dès
 * `ACCEPTED` par D232). La projection du téléphone (`mes-demandes.ts`) n'en
 * gardait que la famille et le poids : **le reste traversait le réseau et
 * mourait au `JSON.parse`.** Le type de ce fichier-là portait déjà la phrase,
 * écrite pour `peutNoter` — « un champ qui traverse le réseau et meurt, ici
 * dans le type du client ».
 *
 * ── LA RÈGLE QUE CE MODULE REND VÉRIFIABLE ──────────────────────────────────
 * **Chaque point d'inspection a une PREUVE affichée.** `PREUVE_DE_CHAQUE_POINT`
 * dit laquelle, et une fiche balaie : un sixième point ajouté demain sans sa
 * preuve ne compile pas. *Ce qu'un contrôle requis peut attraper, il doit
 * l'attraper* (D126).
 *
 * Zéro import : la frontière A223 veut que la règle s'éprouve sans écran.
 */

/* ── Ce que porte une déclaration ────────────────────────────────────────── */

/**
 * Les champs de la déclaration, **dans l'ordre d'affichage**.
 *
 * L'ordre est celui du site (catégorie, poids, valeur, puis la description,
 * puis les photos) — *deux fronts qui montrent les mêmes champs dans deux
 * ordres différents est exactement le défaut de D99 bis.* Le lieu vient en
 * dernier parce qu'il répond à une autre question (« suis-je au bon endroit ? »)
 * et non à « est-ce le bon colis ? ».
 */
export const CHAMPS_DE_LA_DECLARATION = [
  'categorie',
  'poids',
  'valeur',
  'description',
  'photos',
  'lieu',
] as const;
export type ChampDeLaDeclaration = (typeof CHAMPS_DE_LA_DECLARATION)[number];

/** Ce que l'écran a sous la main pour composer la référence de comparaison. */
export type DeclarationDuColis = {
  /** La clé i18n de la famille, ou `null` quand on ne sait rien (D112). */
  colis: string | null;
  poidsKg: number | null;
  valeurDeclareeCents: number | null;
  description: string | null;
  photos: readonly string[];
  /** Le NOM du lieu de remise convenu (« Gare de Lyon »), ou `null`. */
  lieuDeRemise: string | null;
};

/** Une ligne de la référence : le champ, et ce qu'il porte. */
export type LigneDeLaDeclaration =
  | { champ: 'categorie'; cle: string }
  | { champ: 'poids'; kg: number }
  | { champ: 'valeur'; cents: number }
  | { champ: 'description'; texte: string }
  | { champ: 'photos'; urls: readonly string[] }
  | { champ: 'lieu'; nom: string };

/**
 * LA RÉFÉRENCE DE COMPARAISON, dans l'ordre, **les champs absents retirés**.
 *
 * Retirés et non rendus vides : *une étiquette suivie d'un tiret n'informe
 * personne et occupe la place de ce qui informe* — et sur cet écran la place
 * est comptée, il tient dans une main, debout.
 *
 * Deux refus délibérés :
 *   · un poids ou une valeur **non finis** (NaN d'une sérialisation, Infinity)
 *     ne s'affichent pas — un « NaN kg » au moment de peser un colis est pire
 *     qu'un silence ;
 *   · une valeur déclarée **à zéro** s'affiche, elle. Zéro est une déclaration,
 *     pas une absence : l'Expéditeur a dit « ça ne vaut rien », et c'est une
 *     information pour qui engage sa responsabilité.
 */
export function declarationAComparer(
  declaration: DeclarationDuColis
): LigneDeLaDeclaration[] {
  const lignes: LigneDeLaDeclaration[] = [];
  const cle = (declaration.colis ?? '').trim();
  if (cle.length > 0) lignes.push({ champ: 'categorie', cle });

  const kg = declaration.poidsKg;
  if (typeof kg === 'number' && Number.isFinite(kg) && kg > 0) {
    lignes.push({ champ: 'poids', kg });
  }

  const cents = declaration.valeurDeclareeCents;
  if (typeof cents === 'number' && Number.isFinite(cents) && cents >= 0) {
    lignes.push({ champ: 'valeur', cents });
  }

  const description = (declaration.description ?? '').trim();
  if (description.length > 0) lignes.push({ champ: 'description', texte: description });

  const urls = declaration.photos.filter((url) => url.trim().length > 0);
  if (urls.length > 0) lignes.push({ champ: 'photos', urls });

  const lieu = (declaration.lieuDeRemise ?? '').trim();
  if (lieu.length > 0) lignes.push({ champ: 'lieu', nom: lieu });

  return lignes;
}

/** La déclaration porte-t-elle quelque chose à montrer ? */
export function laDeclarationEstVide(declaration: DeclarationDuColis): boolean {
  return declarationAComparer(declaration).length === 0;
}

/* ── La règle : chaque point a sa preuve ─────────────────────────────────── */

/** Les cinq points d'inspection, recopiés de `prise-en-charge.ts` (A223). */
export const POINTS_A_PROUVER = [
  'CONTENT_MATCHES',
  'WEIGHT_OK',
  'NO_FORBIDDEN',
  'PACKAGING_OK',
  'ITEMS_IDENTIFIED',
] as const;
export type PointAProuver = (typeof POINTS_A_PROUVER)[number];

/**
 * CE QUI REND CHAQUE POINT VÉRIFIABLE.
 *
 * Le `Record` est **exhaustif par le typage** : ajouter un sixième point
 * d'inspection sans dire ce qui le prouve **ne compile pas**. C'est la forme de
 * D105 (le composant sans prop de taille) appliquée à une checklist — *une
 * charte ne se défait pas par malveillance, elle se défait par un oubli que
 * rien n'empêche.*
 *
 * Les correspondances, et chacune se lit :
 *   · `CONTENT_MATCHES`  ← la DESCRIPTION : c'est le texte qu'on compare ;
 *   · `WEIGHT_OK`        ← le POIDS déclaré, sans quoi « conforme » n'a pas de
 *                          référence ;
 *   · `NO_FORBIDDEN`     ← la CATÉGORIE : c'est elle qui dit si la famille est
 *                          acceptée sur ce trajet (D14) ;
 *   · `PACKAGING_OK`     ← les PHOTOS : l'emballage se regarde, il ne se
 *                          raconte pas ;
 *   · `ITEMS_IDENTIFIED` ← les PHOTOS aussi : identifier les objets, c'est les
 *                          retrouver un par un sur les clichés.
 *
 * La valeur déclarée et le lieu ne prouvent aucun point : ils servent
 * respectivement la responsabilité et le rendez-vous. Ils sont affichés pour
 * cela, pas pour une case.
 */
export const PREUVE_DE_CHAQUE_POINT: Readonly<Record<PointAProuver, ChampDeLaDeclaration>> = {
  CONTENT_MATCHES: 'description',
  WEIGHT_OK: 'poids',
  NO_FORBIDDEN: 'categorie',
  PACKAGING_OK: 'photos',
  ITEMS_IDENTIFIED: 'photos',
};

/**
 * Les points qu'on demande de cocher **sans en montrer la preuve**.
 *
 * Rendu en LISTE et non en booléen, pour la raison de `manquesDeLaPriseEnCharge`
 * (D115) : l'écran doit pouvoir dire ce qui manque. Ici, il s'en sert pour
 * **nuancer son invite** plutôt que pour bloquer — *un colis qu'on refuse de
 * prendre faute d'une photo de déclaration, c'est un Expéditeur puni pour une
 * donnée manquante côté serveur.*
 */
export function pointsSansPreuve(declaration: DeclarationDuColis): PointAProuver[] {
  const montres = new Set(declarationAComparer(declaration).map((ligne) => ligne.champ));
  return POINTS_A_PROUVER.filter((point) => !montres.has(PREUVE_DE_CHAQUE_POINT[point]));
}
