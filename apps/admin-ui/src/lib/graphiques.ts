/**
 * graphiques.ts — LA GÉOMÉTRIE DES GRAPHIQUES DU PILOTAGE (R75.1).
 * ================================================================
 * Pur, **zéro import**. C'est délibéré, et c'est ce qui le rend éprouvable :
 * le harnais du back-office est `testEnvironment: node` et **ne rend aucun
 * composant** (frontière d'A223/A224, reconduite). Une règle qu'on veut
 * éprouver SORT de l'écran.
 *
 * ── POURQUOI PAS UNE BIBLIOTHÈQUE DE GRAPHIQUES ─────────────────────────────
 * R75 proposait d'en ajouter une. Mesuré avant d'écrire : `recharts`,
 * `chart.js`, `@visx` et `echarts` acceptent tous React 19 — **la
 * compatibilité ne tranchait pas**. Ce qui a tranché est le harnais : une
 * bibliothèque dessine dans un COMPOSANT, que ce harnais ne peut pas exécuter.
 * Elle aurait donc ajouté **du code non gardé exactement là où il en manque**,
 * sur la surface où l'on rembourse de l'argent. Et le `LineChart` écrit à la
 * main porte déjà ce qu'aucune bibliothèque ne donne par défaut : un
 * `aria-label` qui ÉNONCE tous les points.
 *
 * D'où l'inverse : on garde le SVG et on en sort **les mathématiques**, parce
 * que c'est la seule partie d'un graphique qui peut être FAUSSE. Un `<path>`
 * mal dessiné se voit ; une échelle fausse **se croit**.
 *
 * ── LA RÈGLE QUE CE MODULE FIXE ─────────────────────────────────────────────
 * Un graphique MENT de quatre façons, et les quatre sont ici :
 *   ① une échelle qui ne part pas de zéro exagère une variation ;
 *   ② un plafond à zéro divise par zéro et rend `NaN` — invisible en SVG ;
 *   ③ une série comparée à une autre sur DEUX échelles différentes invente une
 *      corrélation ;
 *   ④ un point unique ne dessine aucun segment, donc affiche un graphique VIDE
 *      alors que la donnée existe.
 */

/** Un point d'une courbe : son abscisse logique, ses deux libellés, sa valeur. */
export type PointDeCourbe = {
  /** La clé de période (`"2026-W51"`, `"2026-12"`) — sert au drill-down. */
  readonly x: string;
  /** Le libellé long (« 29 déc. → 4 janv. 2027 »). */
  readonly label: string;
  /** Le libellé court, pour l'axe serré. */
  readonly short: string;
  readonly y: number;
};

/**
 * Le cadre du dessin, en unités du `viewBox`. Les marges ne sont pas
 * décoratives : la gauche doit contenir les graduations, et elle s'élargit
 * quand l'unité est monétaire.
 */
export type Cadre = {
  readonly largeur: number;
  readonly hauteur: number;
  readonly margeGauche: number;
  readonly margeDroite: number;
  readonly margeHaut: number;
  readonly margeBas: number;
};

export function cadre(largeur: number, hauteur: number, avecUnite: boolean): Cadre {
  return {
    largeur,
    hauteur,
    margeGauche: avecUnite ? 64 : 40,
    margeDroite: 16,
    margeHaut: 16,
    margeBas: 26,
  };
}

/**
 * Le plafond de l'échelle.
 *
 * ⛔ **JAMAIS zéro, et la raison n'est pas cosmétique** : `y / 0` rend `NaN`,
 * `NaN` dans un attribut SVG fait **disparaître l'élément sans erreur**, et la
 * page s'affiche normalement avec un graphique vide. *Un défaut qui ne lève
 * rien est un défaut qu'on ne cherche pas.*
 *
 * ⚠️ Les valeurs négatives sont **ramenées à zéro** plutôt qu'ignorées : ce
 * tableau de bord ne compte que des grandeurs positives (inscriptions,
 * encaissements, remboursements en magnitude). Une négative serait une donnée
 * fausse, et la rendre VISIBLE au plancher vaut mieux que la dessiner hors du
 * cadre.
 */
export function plafondDeLEchelle(valeurs: readonly number[]): number {
  let plafond = 0;
  for (const v of valeurs) {
    if (!Number.isFinite(v)) continue;
    if (v > plafond) plafond = v;
  }
  return plafond > 0 ? plafond : 1;
}

/**
 * Le plafond COMMUN à plusieurs séries — le cœur de la comparaison.
 *
 * ⛔ *Deux séries dessinées chacune à son échelle inventent une corrélation* :
 * 3 litiges et 3 000 inscriptions atteignent le même sommet, et l'œil conclut
 * qu'ils varient ensemble. Une comparaison n'a de sens que sur UNE échelle.
 */
export function plafondCommun(series: readonly (readonly PointDeCourbe[])[]): number {
  const toutes: number[] = [];
  for (const serie of series) for (const p of serie) toutes.push(p.y);
  return plafondDeLEchelle(toutes);
}

/**
 * L'abscisse du i-ème point sur n.
 *
 * ⚠️ `n === 1` place le point à GAUCHE (il n'y a pas d'intervalle à diviser),
 * ce qui est juste mais trompeur : voir `courbeEstInvisible`.
 */
export function abscisse(i: number, n: number, c: Cadre): number {
  const utile = c.largeur - c.margeGauche - c.margeDroite;
  if (n <= 1) return c.margeGauche;
  return c.margeGauche + (i * utile) / (n - 1);
}

/** L'ordonnée d'une valeur. Un `y` au plafond touche la marge haute, pas le bord. */
export function ordonnee(y: number, plafond: number, c: Cadre): number {
  const utile = c.hauteur - c.margeHaut - c.margeBas;
  const borne = Number.isFinite(y) ? Math.max(0, Math.min(y, plafond)) : 0;
  return c.margeHaut + utile * (1 - borne / plafond);
}

/** Le `d` d'un `<path>`. Vide si la série est vide — un `d=""` ne dessine rien et ne jette rien. */
export function cheminDeLaCourbe(points: readonly PointDeCourbe[], plafond: number, c: Cadre): string {
  const n = points.length;
  return points
    .map((p, i) => `${i === 0 ? "M" : "L"}${abscisse(i, n, c).toFixed(1)},${ordonnee(p.y, plafond, c).toFixed(1)}`)
    .join(" ");
}

/**
 * ⛔ UNE COURBE D'UN SEUL POINT NE DESSINE AUCUN SEGMENT.
 *
 * `d="M64.0,120.0"` est un chemin valide **qui ne peint rien**. Avec un seul
 * point — le cas réel d'un premier mois d'activité, ou d'une granularité
 * mensuelle sur trente jours — l'écran montre un graphique VIDE alors que la
 * donnée existe. *Un écran qui affirme « rien » quand il a quelque chose est
 * pire qu'un écran en erreur.* L'appelant doit alors peindre un point.
 */
export function courbeEstInvisible(points: readonly PointDeCourbe[]): boolean {
  return points.length === 1;
}

/** Une barre par point : mieux qu'une courbe pour des comptages discrets par période. */
export type Barre = { readonly x: string; readonly gauche: number; readonly haut: number; readonly largeur: number; readonly hauteur: number };

export function barresDuGraphique(points: readonly PointDeCourbe[], plafond: number, c: Cadre, remplissage = 0.62): readonly Barre[] {
  const n = points.length;
  if (n === 0) return [];
  const utile = c.largeur - c.margeGauche - c.margeDroite;
  // Une barre par intervalle, même quand il n'y en a qu'un : on divise par n,
  // jamais par n−1, sans quoi une série d'un point donne une largeur infinie.
  const pas = utile / n;
  const largeur = Math.max(1, pas * remplissage);
  const bas = c.hauteur - c.margeBas;
  return points.map((p, i) => {
    const haut = ordonnee(p.y, plafond, c);
    return {
      x: p.x,
      gauche: c.margeGauche + pas * i + (pas - largeur) / 2,
      haut,
      largeur,
      // ⚠️ Une hauteur NÉGATIVE fait disparaître le `<rect>` en silence : une
      // valeur nulle doit rendre 0, jamais un résidu d'arrondi négatif.
      hauteur: Math.max(0, bas - haut),
    };
  });
}

/**
 * L'index du point le plus proche, à partir d'un ratio horizontal (0 → 1) pris
 * sur la largeur RENDUE. On raisonne en ratio plutôt qu'en pixels : le
 * `viewBox` et la largeur à l'écran diffèrent, et c'est ce qui rend la
 * fonction éprouvable hors navigateur.
 */
export function indexLePlusProche(ratio: number, n: number, c: Cadre): number {
  if (n <= 0) return -1;
  if (n === 1) return 0;
  const x = Math.min(1, Math.max(0, Number.isFinite(ratio) ? ratio : 0)) * c.largeur;
  let meilleur = 0;
  for (let i = 1; i < n; i++) {
    if (Math.abs(abscisse(i, n, c) - x) < Math.abs(abscisse(meilleur, n, c) - x)) meilleur = i;
  }
  return meilleur;
}

/**
 * Le pas d'affichage des étiquettes d'axe : on en montre au plus `maximum`.
 * *Des étiquettes qui se chevauchent sont des étiquettes illisibles, donc
 * absentes* — et le dernier point est toujours montré par l'appelant.
 */
export function pasDesEtiquettes(n: number, maximum: number): number {
  if (n <= 0 || maximum <= 0) return 1;
  return Math.max(1, Math.ceil(n / maximum));
}

/** Les valeurs des lignes de graduation, du bas vers le haut, plafond inclus. */
export function graduations(plafond: number, nombre: number): readonly number[] {
  if (nombre < 2) return [plafond];
  return Array.from({ length: nombre }, (_, i) => (plafond * i) / (nombre - 1));
}

/**
 * LA DESCRIPTION ACCESSIBLE — ce qu'aucune bibliothèque ne donne par défaut.
 *
 * Un graphique est une image : sans texte, il est **muet** pour un lecteur
 * d'écran, et l'opérateur qui pilote la plateforme n'a alors aucun accès à la
 * donnée. Le `LineChart` du dépôt énonçait déjà tous ses points ; la fonction
 * le rend **obligatoire** en étant le seul chemin vers ce libellé — même forme
 * que le `BackButton` sans prop `size` (D105) : *une charte ne se défait pas
 * par malveillance, elle se défait par une option de trop.*
 */
export function descriptionAccessible(
  titre: string,
  points: readonly PointDeCourbe[],
  formate: (y: number) => string
): string {
  if (points.length === 0) return `${titre} : aucune donnée sur la période`;
  return `${titre} : ${points.map((p) => `${p.label} ${formate(p.y)}`).join(", ")}`;
}

/** La même, pour plusieurs séries comparées. */
export function descriptionAccessibleComparee(
  titre: string,
  series: readonly { readonly nom: string; readonly points: readonly PointDeCourbe[] }[],
  formate: (y: number) => string
): string {
  if (series.length === 0) return `${titre} : aucune donnée sur la période`;
  return `${titre} — ${series.map((s) => descriptionAccessible(s.nom, s.points, formate)).join(" ; ")}`;
}

/**
 * Le libellé d'une période, en UTC.
 *
 * ⚠️ **L'UTC est délibéré et doit le rester** : les séries sont agrégées côté
 * serveur sur des bornes UTC. Les mettre en forme en heure locale décalerait
 * les libellés d'un jour pour la moitié de l'année, et un « 29 juin » sous une
 * barre qui compte du 30 est un **mensonge d'une seule journée** — le plus
 * difficile à repérer.
 */
export function libelleDePeriode(
  p: { readonly periodStart: string },
  granularite: "week" | "month",
  court = false
): string {
  const debut = new Date(p.periodStart);
  if (!Number.isFinite(debut.getTime())) return "";
  if (granularite === "month") {
    const m = debut.toLocaleDateString("fr-FR", { month: court ? "short" : "long", year: "numeric", timeZone: "UTC" });
    return m.charAt(0).toUpperCase() + m.slice(1);
  }
  const jour = (d: Date) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
  if (court) return jour(debut);
  const fin = new Date(debut.getTime() + 6 * 86_400_000);
  // Une semaine à cheval sur deux années porte les DEUX, sinon « 29 déc. →
  // 4 janv. 2027 » laisse croire que le 29 décembre est de 2027.
  const anneeDebut = debut.getUTCFullYear();
  const anneeFin = fin.getUTCFullYear();
  if (anneeDebut !== anneeFin) return `${jour(debut)} ${anneeDebut} → ${jour(fin)} ${anneeFin}`;
  return `${jour(debut)} → ${jour(fin)} ${anneeFin}`;
}
