/**
 * number-format.ts — les nombres que l'on MONTRE (D108).
 * ======================================================
 * Ce fichier est DUPLIQUÉ OCTET POUR OCTET entre `apps/mobile/src/lib/` et
 * `apps/user-ui/src/lib/`, et une fiche compare les deux copies. C'est le
 * quatrième du motif, après `pricing-example.ts` (D99), `search-facets.ts`
 * (D100) et `parcel-weight.ts` (D101) : le téléphone ne doit pas tirer un
 * paquet partagé dans un écran d'atterrissage, et le site n'a pas à dépendre
 * du mobile. Le prix de la duplication est payé par la fiche qui l'interdit
 * de diverger ; le prix d'une règle ABSENTE, lui, se paie à l'écran.
 *
 * Le défaut qui l'a fait naître, vu au simulateur le 21/11/2026 :
 *
 *     29,62 €
 *     estimation pour 2.3 kg      ← une virgule, un point, le même bloc
 *
 * Et son frère sur les notes : « 4.8 » sur le téléphone, « 4,8 » sur le site,
 * pour le même Voyageur — parce que vingt endroits mettaient en forme à la
 * main, de trois façons différentes.
 *
 * LA RÈGLE : un nombre montré à quelqu'un s'écrit dans SA langue, et ce qui
 * décide de la langue est soit ce fichier, soit le dictionnaire — jamais un
 * `toFixed`, jamais un `.replace('.', ',')`. Une mise en forme faite à la
 * main ne « dépanne » pas : elle SORT le nombre du seul endroit qui connaît
 * la langue, et la suite n'est plus rattrapable (une chaîne « 4,8 » rendue à
 * un gabarit `{rating, number}` ne vaut plus rien).
 */

/**
 * Une note, toujours avec UNE décimale : « 4,8 » en français, « 4.8 » sinon.
 *
 * Pourquoi une décimale TOUJOURS, même sur un compte rond : « 5 » et « 5,0 »
 * ne disent pas la même chose sous une étoile — le premier se lit comme un
 * compte, le second comme une moyenne. C'est aussi ce que faisait `toFixed(1)`,
 * et c'est la seule chose qu'il faisait bien.
 */
export function formatRating(rating: number, localeTag: string): string {
  return new Intl.NumberFormat(localeTag, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(rating);
}

/**
 * Arrondir SANS mettre en forme — l'arrondi est un fait, la langue n'est pas
 * son affaire.
 *
 * Le CO₂ sort du calcul avec toutes ses décimales et deux lignes du dépôt
 * l'arrondissaient avec `toFixed(1)`, qui rend une CHAÎNE à point. L'une
 * rattrapait le point à la main, l'autre non. En rendant un NOMBRE, on laisse
 * le dictionnaire faire son travail (`{kg, number}`) : une seule règle décide,
 * et elle décide au bon endroit.
 */
export function roundToTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * La langue d'affichage → l'étiquette BCP 47 attendue par `Intl`.
 *
 * `'fr'` fonctionne seul, mais les deux fronts écrivaient déjà
 * `locale === 'fr' ? 'fr-FR' : 'en-US'` à la main en six endroits : le
 * ternaire vit ici une fois, au lieu d'être recopié une septième.
 *
 * ── ⚖️ R72 ⑥ — L'ANGLAIS DU PRODUIT EST BRITANNIQUE, ET C'EST UN ARBITRAGE ──
 * `en-US` n'avait jamais été décidé : c'était la valeur d'un ternaire recopié,
 * devenue la norme par répétition (**51 copies côté site**, mesurées par R72 ⑤).
 * Mis en question, il ne tient pas :
 *
 *   · Yamba est une société **française** sur des corridors **Europe ↔ Afrique** ;
 *     ses lecteurs anglophones sont européens, britanniques et africains.
 *   · Pour un produit **logistique**, « 23:45 » est sans ambiguïté là où
 *     « 11:45 PM » demande un décodage — et l'heure d'une remise est une donnée
 *     d'exploitation, pas un ornement.
 *   · Le jour-d'abord (« 18 Dec 2026 ») **suit le français**, donc les deux
 *     langues du même produit restent alignées mentalement.
 *   · Le dépôt portait **déjà** cet avis, écrit ailleurs : *« les deux locales du
 *     produit (fr, **en-GB** côté UE) »* (`paliers-du-jour.ts`).
 *
 * ⛔ **Ce changement est VISIBLE** : « Dec 18, 2026, 11:45 PM » devient
 * « 18 Dec 2026, 23:45 », partout en anglais, sur les deux fronts. Il tient en
 * **une ligne par front** — et c'est précisément ce que R72 ⑤ a rendu possible
 * en supprimant les 51 copies. *Une décision qu'on ne peut pas défaire en une
 * ligne n'est pas une décision, c'est un engagement.*
 */
export function intlTagFor(locale: string): string {
  return locale === 'fr' ? 'fr-FR' : 'en-GB';
}
