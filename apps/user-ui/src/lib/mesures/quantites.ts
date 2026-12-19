/**
 * quantites.ts — LES QUANTITÉS QUE L'ON MONTRE (R72 ⑦, second lot).
 * =================================================================
 * **Même maladie que `heures-et-dates.ts`, autre famille.** Le site déclarait
 * dans ses composants **vingt-quatre** formateurs de quantité sous **six**
 * noms, et le comptage par CORPS — jamais par nom — a séparé le vrai du faux :
 *
 * | nom | copies | corps | verdict |
 * |---|---|---|---|
 * | `formatNumber` | 8 | **1** | de vraies copies, rien à arbitrer |
 * | `formatAmount` | 4 | **1** | idem |
 * | `formatDuration` | 2 | **1** | idem — mais **son contenu est fautif**, voir plus bas |
 * | `formatWeight` | 6 | **4** | ⛔ **deux défauts** |
 * | `formatSize` | 2 | **2** | ⛔ un garde présent d'un côté, absent de l'autre |
 *
 * ── ⛔ DÉFAUT ① : UN POIDS ÉCRIT EN FRANÇAIS, QUELLE QUE SOIT LA LANGUE ─────
 * `BookingParcelChecklist.tsx` écrivait `new Intl.NumberFormat("fr-FR", …)`.
 * Un lecteur anglophone y voyait « **2,5** » — virgule française — dans un
 * écran par ailleurs entièrement anglais. C'est **D108 mot pour mot**, toujours
 * vivant : *un nombre montré à quelqu'un s'écrit dans SA langue.*
 *
 * ── ⛔ DÉFAUT ② : DEUX `formatWeight` QUI NE RENDENT PAS LA MÊME CHOSE ──────
 * Trois copies rendent **le nombre seul** (« 2,5 ») ; deux rendent le nombre
 * **avec son unité** (« 2,5 kg », par `style: "unit"`). **Même nom, deux
 * sorties** — un copier-coller entre les deux ajoute ou retire le « kg », et
 * rien ne le dit. D'où deux noms ici, qui disent ce qu'ils rendent :
 * `poidsMontre` et `poidsAvecUnite`.
 *
 * > *Deux fonctions qui rendent deux choses ne sont pas des copies, même avec
 * > le même nom* — et la leçon vaut dans l'autre sens : leur donner le même nom
 * > fabrique la confusion qu'on viendra corriger plus tard.
 *
 * ── ⚠️ CE QUE CE MODULE NE RÈGLE PAS, ET QUI EST NOMMÉ ──────────────────────
 * `formatDuration` écrivait « 2 h 05 » **dans les deux langues** : le « h » est
 * un **mot**, pas une mise en forme, et un anglophone ne lit pas « 2 h 05 ».
 * La règle ne peut donc pas porter son libellé (D274) : `dureeEnHeuresEtMinutes`
 * rend **les deux nombres**, et l'écran les met en phrase avec son dictionnaire.
 * *Une règle qui porte son libellé force sa traduction à vivre avec elle.*
 */
import { intlTagFor } from "@/lib/number-format";

/**
 * Un nombre quelconque : entier sans décimale, fractionnaire avec une ou deux.
 *
 * `minimumFractionDigits: v % 1 === 0 ? 0 : 1` est l'arbitrage des huit copies,
 * et il est juste : « 3 » et non « 3,0 » pour un compte, « 2,5 » et non « 2,50 »
 * pour une mesure. *Un zéro décimal de trop se lit comme une précision qu'on
 * n'a pas.*
 */
export function nombreMontre(valeur: number, locale: string): string {
  return new Intl.NumberFormat(intlTagFor(locale), {
    minimumFractionDigits: valeur % 1 === 0 ? 0 : 1,
    maximumFractionDigits: 2,
  }).format(valeur);
}

/**
 * Un montant en EUROS (pas en centimes), sans symbole monétaire.
 *
 * ⚠️ **Elle ne met pas d'unité, et c'est délibéré** : ses quatre appelants
 * posent le « € » eux-mêmes, dans un gabarit de dictionnaire. Pour un montant
 * **avec** sa devise, le domicile est `lib/pricing-example.ts`
 * (`formatMoneyFromCents`), qui part des **centimes** — *la monnaie se compte
 * en entiers* (règle non négociable du dépôt).
 *
 * Deux décimales dès qu'il y a des centimes, zéro sur un compte rond.
 */
export function montantMontre(valeur: number, locale: string): string {
  return new Intl.NumberFormat(intlTagFor(locale), {
    minimumFractionDigits: valeur % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(valeur);
}

/** Un poids, **sans** unité : « 2,5 » / « 2.5 ». L'écran pose le « kg ». */
export function poidsMontre(kg: number, locale: string): string {
  return nombreMontre(kg, locale);
}

/**
 * Un poids **avec** son unité, par `Intl` : « 2,5 kg » / « 2.5 kg ».
 *
 * `style: "unit"` laisse la plateforme placer l'unité et son espace — *on ne
 * réécrit pas ce qu'ICU sait déjà.* Une décimale au plus, parce que ses
 * appelants listent des colis, pas des pesées.
 */
export function poidsAvecUnite(kg: number, locale: string): string {
  return new Intl.NumberFormat(intlTagFor(locale), {
    style: "unit",
    unit: "kilogram",
    maximumFractionDigits: 1,
  }).format(kg);
}

/**
 * Une durée en heures et minutes, **rendue en nombres**.
 *
 * ⛔ **Les deux copies écrivaient « 2 h 05 » dans les deux langues.** Le « h »
 * est un mot : un anglophone lit « 2 hr 05 » ou « 2h 05 », jamais le « h »
 * détaché du français. La fonction rend donc les **deux nombres** et laisse
 * l'écran les mettre en phrase — *une règle qui porte son libellé force sa
 * traduction à vivre avec elle* (D274).
 *
 * `minutes` est **toujours sur deux chiffres** quand elle est servie, et
 * `null` quand il n'y en a pas : *une heure pleine ne s'écrit pas « 2 h 00 »
 * dans une carte de résultat, elle s'écrit « 2 h ».*
 */
export function dureeEnHeuresEtMinutes(
  minutesTotal: number
): { heures: number; minutes: string | null } {
  const heures = Math.floor(minutesTotal / 60);
  const reste = minutesTotal % 60;
  return { heures, minutes: reste === 0 ? null : reste.toString().padStart(2, "0") };
}

/**
 * La taille d'un fichier : « 512 B », « 1,5 KB », « 2,3 MB ».
 *
 * ⛔ **Le garde existait d'un côté et pas de l'autre** : `DocumentUpload.tsx`
 * rendait `"null B"` sur une taille absente là où `TripDocumentsManager.tsx`
 * rendait `""`. *Deux lignes voisines, même jour, l'une gardée et l'autre non :
 * toute différence est une décision ou un bug* (A224 lot 4) — ici un bug.
 *
 * ⚠️ **Les unités restent en anglais, délibérément et c'est nommé** : « KB » et
 * « MB » sont les mêmes dans les deux langues du produit, et les traduire
 * demanderait un gabarit de dictionnaire pour un gain nul. *Une exception se
 * note ; elle ne se devine pas.*
 */
export function tailleDeFichier(octets: number | null | undefined): string {
  if (!octets || !Number.isFinite(octets) || octets < 0) return "";
  if (octets < 1024) return `${octets} B`;
  if (octets < 1024 * 1024) return `${(octets / 1024).toFixed(1)} KB`;
  return `${(octets / (1024 * 1024)).toFixed(1)} MB`;
}
