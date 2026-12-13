/**
 * echelle-des-tailles.ts — l'échelle des tailles de texte du site (R40, D312)
 * ===========================================================================
 * **Pur, zéro import** : frontière A224. Troisième module de la famille, après
 * `plancher-de-lisibilite.ts` (assez grand) et `contraste-des-textes.ts` (assez
 * contrasté) — *un texte se lit s'il est assez grand, assez contrasté, et s'il
 * appartient à une échelle ; les trois règles ont la même forme.*
 *
 * ── CE QUE LA MESURE A TROUVÉ, LE 13/12/2026 ────────────────────────────────
 * **24 tailles distinctes écrites en dur, 1 323 occurrences**, et l'échelle de
 * Tailwind contournée presque partout. *On ne compte pas une dette par la valeur
 * qui choque, on la compte par ce qui n'a pas de nom.*
 *
 * **Et 513 de ces 1 323 étaient EXACTEMENT l'échelle de Tailwind**, écrite en
 * valeur arbitraire : `text-[12px]` ×302, `[14px]` ×163, `[16px]` ×21, `[18px]`
 * ×10, `[20px]` ×11, `[24px]` ×2, `[30px]` ×4. *Une valeur arbitraire qui vaut
 * exactement un jeton n'est pas un choix, c'est un jeton qu'on n'a pas employé.*
 *
 * ── ET L'ÉQUIVALENCE A ÉTÉ VÉRIFIÉE DANS LE RENDU ───────────────────────────
 * Elle dépend du `font-size` de la racine : la supposer, c'est parier sur une
 * valeur qu'on n'a pas lue. Mesuré dans Chrome — racine **16 px** — puis gelé
 * ici, et une fiche le recalcule depuis le thème de Tailwind.
 */

/** Les pas de l'échelle de Tailwind, en pixels, à racine 16 px. */
export const PAS_DE_TAILWIND: Readonly<Record<string, number>> = {
  xs: 12,
  sm: 14,
  base: 16,
  lg: 18,
  xl: 20,
  "2xl": 24,
  "3xl": 30,
  "4xl": 36,
  "5xl": 48,
};

/** Une taille en pixels tombe-t-elle exactement sur un pas de l'échelle ? */
export function pasDeLEchelle(px: number): string | null {
  for (const [nom, valeur] of Object.entries(PAS_DE_TAILWIND)) {
    if (valeur === px) return nom;
  }
  return null;
}

/**
 * **L'ÉCHELLE QUE LE SITE A INVENTÉE SANS LA NOMMER — dette de R40.**
 *
 * Les 15 valeurs restantes, avec leur compte au 13/12/2026. Elles n'ont **aucun**
 * équivalent dans l'échelle de Tailwind, donc les réduire **change l'apparence du
 * produit** : c'est un arbitrage de design, pas une correction, et il appartient
 * au propriétaire du produit.
 *
 * *Un lot qui mesure une dette et en rembourse la part sans risque vaut mieux
 * qu'un lot qui arbitre à la place de son propriétaire.*
 *
 * **Et le motif inscrit par D304 était faux pour 189 des 191 demi-unités** :
 * `12.5` ×140 et `13.5` ×49 ne sont pas des ajustements, c'est une **convention**.
 * Une valeur employée 140 fois a été choisie ; seule une valeur employée une fois
 * a été ajustée — et les deux singletons (`11.5`, `14.5`) ont donc été rangés.
 */
export const HORS_ECHELLE_AU_13_12: Readonly<Record<string, number>> = {
  "10": 39,
  "11": 34,
  "12.5": 140,
  "13": 401,
  "13.5": 49,
  "15": 86,
  "17": 16,
  "19": 12,
  "22": 19,
  "26": 5,
  "28": 2,
  "32": 2,
  "38": 1,
  "44": 1,
  "52": 1,
};

/** Le total de la dette, à sa date — *un chiffre porte sa date, ou il ment* (D225). */
export const TOTAL_HORS_ECHELLE_AU_13_12 = 808;

/**
 * **Les tailles écrites en dur d'un source.** Exportée pour que les fiches
 * comptent la même chose : *deux balayages d'une même règle finissent par compter
 * deux choses différentes.*
 */
export function taillesEnDur(source: string): string[] {
  const net = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  return [...net.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)].map((m) => m[1]);
}

/**
 * **LES PAS QUE LE SITE EMPLOIE HORS DE L'ÉCHELLE DE TAILWIND — nommés par leur
 * USAGE (R40.2, D313), puis RENOMMÉS par leur usage réel (R40.3, D314).**
 *
 * ── POURQUOI ON LES NOMME PLUTÔT QUE DE LES RÉDUIRE ─────────────────────────
 * `context/mockup-pricing-yamba.html` — **la référence de design que ce dépôt
 * suit** — emploie lui-même **treize** tailles, demi-unités comprises (`9.5`,
 * `10.5`, `11.5`, `12.5`, `13.5`…). Les demi-unités du site **viennent de là**.
 * *Avant de proposer de réduire une échelle, chercher si quelqu'un l'a dessinée.*
 *
 * ── ET D313 AVAIT NOMMÉ PAR LA TAILLE, CE QUE LA CHARTE INTERDIT ────────────
 * `codeMoyen`, `codeGrand`, `codeTresGrand`, `codeEnorme` : un **nuancier**, et
 * D185 écrit depuis des semaines que *« `mango600` aurait été un nuancier,
 * c'est-à-dire une invitation à inventer `mango650` »*. Le relevé d'usage a
 * dissous deux des trois anomalies qu'ils rendaient visibles :
 *
 * | ce que D313 a cru voir | ce que l'usage dit |
 * |---|---|
 * | « cinq pas pour UN rôle » | **deux rôles** (`codeRappel`, `codeAMontrer`) et **deux réemplois** (un n° de dossier, un montant) |
 * | « `aide` et `mention` se ressemblent » | `badge` = le texte DANS une pastille (34/34), `secondaire` = la ligne d'aide (3/140 en pastille) — *et `secondaire` a depuis rejoint `corps`, R40.4* |
 * | « `corps` et `corpsAppuye` à un demi-pixel » | **la seule vraie**, tranchée par le propriétaire du produit |
 *
 * *Un nom qui dit la taille rend un rôle indiscernable d'un autre : on ne peut
 * plus savoir, en lisant, si deux emplois de 32 px parlent de la même chose.*
 *
 * ── CE QU'UN SUFFIXE A LE DROIT DE DIRE ─────────────────────────────────────
 * Un contexte (`Compact`, `AuLarge`), jamais une grandeur. `codeAMontrerAuLarge`
 * dit *le même rôle, au-delà de `sm:`* ; `codeEnorme` ne disait rien.
 */
export const ROLES_DE_TAILLE = {
  /** Pastilles, indices, numéros d'étape. 41 emplois. Plancher des pastilles (D298). */
  puce: "10px",
  /** **Le texte À L'INTÉRIEUR d'une pastille** : compteurs, facettes, états. 34 emplois, **34 dans un contexte de pastille**. */
  badge: "11px",
  /**
   * **LE CORPS DU SITE** : boutons, liens, paragraphes, les titres de carte
   * (R40.3) **et la ligne secondaire (R40.4)**. **592 emplois.**
   *
   * *Ce qui distingue une ligne secondaire du corps n'est pas sa taille : c'est
   * sa graisse et sa couleur* — mesuré dans le DOM, 17 paires sur 18 l'étaient
   * déjà, et la 18e ne l'était par rien de visible (D315).
   */
  corps: "13px",
  /** Sous-titres, jalons d'un suivi, prix. 87 emplois. */
  intertitre: "15px",
  /** Titre d'un bloc — les `<h3>`. 16 emplois. */
  titreDeBloc: "17px",
  /** Titre d'un écran — les `<h2>`. 12 emplois. */
  titreDEcran: "19px",
  /** Grand titre d'un écran. 19 emplois. */
  grandTitre: "22px",
  /** Titre de page — les `<h1>`. 5 emplois. */
  titreDePage: "26px",
  /**
   * **LE CODE DE LIVRAISON QU'ON SE RAPPELLE** (D43) — `SenderCodeCard`, replié
   * dans un bloc qu'on déplie. On le relit, on ne le montre pas à distance.
   */
  codeRappelCompact: "28px",
  codeRappel: "32px",
  /**
   * **LE CODE DE LIVRAISON QU'ON MONTRE** (D43) — `BookingCodeCard`, l'objet de
   * l'écran : copier, partager, et un `aria-label` qui **épelle les chiffres**.
   * Lu à bout de bras par quelqu'un d'autre : d'où l'écart avec le rappel.
   */
  codeAMontrerCompact: "38px",
  codeAMontrer: "44px",
  codeAMontrerAuLarge: "52px",
  /** **Le numéro de dossier** d'un signalement, qu'on recopie au support — `ReportSuccess`. */
  reference: "28px",
  /** **Le montant mis en avant** : ce que le Voyageur gagne — `DealEarningsBreakdown`. */
  montantEnAvant: "32px",
} as const;

/**
 * Le pas nommé d'une valeur en pixels, s'il existe.
 *
 * **DEUX RÔLES PEUVENT PARTAGER UNE VALEUR** (28 px et 32 px en portent deux
 * chacun, D314) : cette fonction répond *« un nom existe »*, pas *« lequel »* —
 * et c'est tout ce que ses appelants lui demandent. *Une fonction dont la réponse
 * est ambiguë le dit, plutôt que de laisser croire le contraire.*
 */
export function roleDeLaTaille(px: string): string | null {
  for (const [nom, valeur] of Object.entries(ROLES_DE_TAILLE)) {
    if (valeur === `${px}px`) return nom;
  }
  return null;
}

/**
 * **TOUTES LES ÉCRITURES D'UNE TAILLE, ET LEUR VALEUR EN PIXELS** — le littéral
 * `text-[13px]`, le pas de Tailwind `text-sm`, le rôle nommé `text-corps`.
 *
 * **Un seul lecteur, et c'est tout l'objet de ce module.** *Deux copies d'un
 * critère finissent par classer deux choses différentes* (D301) : le plancher
 * (D298), le contraste (D306) et la fiche de D127 lisent TOUS d'ici.
 */
export const TAILLES_CONNUES: Readonly<Record<string, number>> = {
  ...PAS_DE_TAILWIND,
  ...Object.fromEntries(
    Object.entries(ROLES_DE_TAILLE).map(([nom, valeur]) => [nom, Number.parseFloat(valeur)])
  ),
};

/** Le motif qui attrape les trois écritures, préfixes responsives compris. */
export const MOTIF_DE_TAILLE = (): RegExp =>
  new RegExp(
    `text-(?:\\[(\\d+(?:\\.\\d+)?)px\\]|(${Object.keys(TAILLES_CONNUES).join("|")}))(?![\\w-])`,
    "g"
  );

/** La valeur en pixels d'une occurrence trouvée par `MOTIF_DE_TAILLE`. */
export function pixelsDe(m: RegExpMatchArray): number {
  return m[1] !== undefined ? Number(m[1]) : TAILLES_CONNUES[m[2]];
}

/**
 * **LA TAILLE D'UNE LISTE DE CLASSES, QUELLE QUE SOIT SON ÉCRITURE.**
 *
 * **Elle existe parce que l'adoption de l'échelle a cassé des fiches** : celle de
 * D127 comparait la taille du pays à celle de la ville en lisant `text-[Npx]`, et
 * `CLASSE_DU_PAYS` est devenu `text-xs` ; puis les six fiches du plancher ont
 * rougi quand les 809 littéraux sont devenus des rôles. *Une garde qui ne comprend
 * qu'une écriture punit celui qui adopte l'autre — et c'est la garde qui doit
 * apprendre, pas le code qui doit renoncer.*
 *
 * Le dernier gagne, comme en CSS à spécificité égale dans l'ordre d'écriture.
 */
export function tailleEnPx(classes: string): number | null {
  let trouvee: number | null = null;
  for (const m of classes.matchAll(MOTIF_DE_TAILLE())) trouvee = pixelsDe(m);
  return trouvee;
}
