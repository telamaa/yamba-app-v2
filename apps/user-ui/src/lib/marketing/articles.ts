/**
 * articles.ts — les articles du blog, et pourquoi ils sont intemporels (R55.1 ⑤, D346)
 * =====================================================================================
 * ⚠️ **LE BLOG PORTE UN RISQUE QUE LES DEUX AUTRES PAGES N'ONT PAS.** *Un blog
 * annonce un RYTHME ; une page annonce un CONTENU.* Trois articles datés
 * d'aujourd'hui seront, dans six mois, **trois articles vieux de six mois** sur
 * une page qui dit « Blog » — et *un blog qu'on ne nourrit pas ne dit pas « nous
 * écrivons », il dit « nous avons arrêté ».*
 *
 * D'où la contrainte que ce module s'impose : **chaque article doit rester vrai
 * sans mise à jour.** Pas d'actualité, pas d'annonce, pas de chiffre d'activité.
 * Trois sujets qui ne périment pas : emballer, ce qui est interdit, et où va
 * l'argent.
 *
 * **La décision du rythme appartient au propriétaire.** S'il n'en veut pas, la
 * page devient « Guides » en changeant un libellé — la route `/blog` continue de
 * servir le lien qui existe déjà dans le pied de page.
 *
 * ── PURETÉ ──────────────────────────────────────────────────────────────────
 * Zéro import : le harnais d'A224 doit pouvoir l'éprouver. Le TEXTE vit dans les
 * dictionnaires (`marketing.blog.articles.<id>`), pas ici — *un contenu éditorial
 * se traduit ; une liste d'identifiants se code.*
 */

/**
 * Les articles, **du plus utile au plus curieux**.
 *
 * `minutes` est une estimation de lecture, pas une mesure : elle sert à décider
 * d'ouvrir, et une minute de plus ou de moins ne change rien à cette décision.
 */
export const ARTICLES_DU_BLOG = [
  { id: "emballer", minutes: 4 },
  { id: "interdits", minutes: 5 },
  { id: "argent", minutes: 3 },
] as const;

export type ArticleDuBlog = (typeof ARTICLES_DU_BLOG)[number]["id"];

/**
 * La clé i18n d'un champ d'article — **littérale par construction**.
 *
 * Une clé calculée (`articles.${id}.title`) se type toujours et manque au
 * dictionnaire en silence : c'est le défaut que D83 a mesuré sur 58 fiches.
 * Celle-ci est calculée elle aussi, mais une fiche vérifie que **les trois
 * articles × quatre champs** existent dans les DEUX langues.
 */
export function cleDArticle(id: ArticleDuBlog, champ: "title" | "lede" | "body" | "takeaway"): string {
  return `articles.${id}.${champ}`;
}
