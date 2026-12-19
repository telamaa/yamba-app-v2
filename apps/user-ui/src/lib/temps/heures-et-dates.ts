/**
 * heures-et-dates.ts — L'HEURE ET LE JOUR QUE L'ON MONTRE (R72 ⑦).
 * ================================================================
 * **Né d'un comptage, et le comptage a trouvé un défaut visible.**
 *
 * Le site déclarait, dans ses composants, **vingt-deux** fonctions de mise en
 * forme du temps portant **trois noms** — et ces trois noms recouvraient
 * **onze corps différents** :
 *
 *     formatShortDate   9 copies   4 corps
 *     formatTime        9 copies   3 corps
 *     formatHour        5 copies   4 corps
 *
 * ⛔ **ET DEUX DE CES CORPS JETTENT LES MINUTES.** `formatHour` existait en
 * deux versions qui rendent `${h}h00` en lisant une vraie date :
 *
 *     // TrackingTimeline.tsx — le MÊME fichier déclare les deux
 *     function formatTime(date, locale) { … `${h}h${m}` }   ← garde les minutes
 *     function formatHour(date, locale) { … `${h}h00` }     ← les jette
 *
 * Le Voyageur saisit son heure de départ dans un `<input type="time">` **sans
 * pas**, donc au quart d'heure près s'il le veut. Un vol à **14h35** s'affiche
 * « 14h35 » sur sa bannière de suivi et « **14h00** » sur sa frise, pour le
 * même `departureDate`, sur deux écrans du même parcours.
 *
 * > *Un contrôle qui affiche une valeur qu'il n'applique pas est pire qu'un
 * > contrôle absent* (D100) — ici l'écran affirme une heure que personne n'a
 * > saisie, et c'est l'heure à laquelle quelqu'un doit être quelque part.
 *
 * ── POURQUOI UN MODULE, ET PAS VINGT-DEUX CORRECTIONS ───────────────────────
 * Corriger les deux fautifs laisserait **vingt** copies vivantes et la
 * prochaine divergence arriverait sans bruit — c'est l'histoire des **quatre**
 * `getInitials` du dépôt (D88, A224 lots 3 et 4), où la bonne version existait
 * déjà trois lignes plus loin à chaque fois.
 *
 * *Après avoir corrigé une ligne, on compte ses jumelles* (D97) — et ici le
 * comptage dit que la correction n'est pas une ligne, c'est un domicile.
 *
 * ── LA FRONTIÈRE DE CE MODULE ───────────────────────────────────────────────
 * Il met en forme **un instant**. Il ne décide pas quel instant montrer, ne
 * convertit aucun fuseau (`lib/trip-local-dates.ts` le fait, avec le fuseau
 * servi par le trajet) et ne connaît aucun texte — les mots viennent des
 * dictionnaires.
 *
 * ⚠️ **Il ne remplace PAS `formatShortDate` de `public-trip.helpers.ts`**, qui
 * porte le même nom et rend **autre chose** : « 15 décembre 2026 », mois en
 * toutes lettres et année. *Deux fonctions qui rendent deux choses ne sont pas
 * des copies, même avec le même nom* — et ce homonyme est lui-même la trace
 * d'un nom mal choisi : on nomme ici par ce qui est RENDU.
 */
import { intlTagFor } from "@/lib/number-format";

/**
 * L'instant, quelle que soit la forme reçue — et `null` s'il n'en est pas un.
 *
 * ⛔ **LE GARDE QUE TROIS COPIES SUR QUATRE N'AVAIENT PAS.** `new Date(iso)`
 * sur une chaîne fautive rend `Invalid Date`, dont `getDate()` vaut `NaN`, et
 * l'écran affiche « **NaN déc.** ». Ce dépôt a payé cette famille **trois fois
 * en une journée** (`formatExpiresIn`, `formatMemberSince`, `formatRelativeDate`,
 * A224 lots 3 et 4), et à chaque fois la version correcte existait à côté.
 *
 * *Toute comparaison avec `NaN` est fausse*, donc aucune condition ne l'arrête :
 * il faut le refuser à l'entrée.
 */
function instantOuRien(valeur: Date | string | number | null | undefined): Date | null {
  if (valeur === null || valeur === undefined) return null;
  const d = valeur instanceof Date ? valeur : new Date(valeur);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * L'heure du jour : « 14h35 » en français, « 14:35 » sinon.
 *
 * **Vingt-quatre heures des deux côtés, délibérément** (R72 ⑥) : Yamba est un
 * produit logistique sur des corridors Europe ↔ Afrique, où « 23:45 » se lit
 * sans décodage. Le séparateur, lui, change — *un anglophone ne lit pas
 * « 14h35 »*.
 *
 * Les minutes sont **toujours sur deux chiffres** (« 9h05 », jamais « 9h5 ») et
 * l'heure ne l'est **jamais** (« 9h05 », pas « 09h05 ») : c'est ce que faisaient
 * les copies non fautives, et ce lot corrige un défaut — il ne redessine pas.
 */
export function heureDuJour(
  instant: Date | string | number | null | undefined,
  locale: string
): string {
  const d = instantOuRien(instant);
  if (d === null) return "";
  const heures = d.getHours();
  const minutes = d.getMinutes().toString().padStart(2, "0");
  return locale === "fr" ? `${heures}h${minutes}` : `${heures}:${minutes}`;
}

/**
 * Le jour et le mois abrégé, sans année : « 15 déc. » en français, « Dec 15 »
 * sinon.
 *
 * L'**ordre** suit la langue — *jour-d'abord est une convention, pas une
 * préférence* — et le mois vient d'`Intl`, donc des données de la plateforme :
 * aucune table de douze mots à tenir à jour, et les langues futures sont
 * servies sans toucher à ce fichier.
 *
 * ⚠️ **`intlTagFor`, jamais la locale brute** : `new Intl.DateTimeFormat("fr")`
 * marche par chance, `("en")` aussi, et la troisième langue du produit ne sera
 * peut-être pas une étiquette BCP 47 valide à elle seule. Le domicile de cette
 * traduction est `number-format.ts` (D108).
 */
export function jourEtMois(
  instant: Date | string | number | null | undefined,
  locale: string
): string {
  const d = instantOuRien(instant);
  if (d === null) return "";
  const jour = d.getDate();
  const mois = new Intl.DateTimeFormat(intlTagFor(locale), { month: "short" }).format(d);
  return locale === "fr" ? `${jour} ${mois}` : `${mois} ${jour}`;
}

/**
 * Le jour de la semaine, le jour et le mois : « lun. 15 déc. » / « Mon, Dec 15 ».
 *
 * ⚠️ **Celle-ci laisse `Intl` décider de l'ORDRE**, contrairement à
 * `jourEtMois` : avec un jour de semaine en tête, l'ordre n'est plus une
 * convention de date mais une convention de phrase, et les données de la
 * plateforme la connaissent mieux qu'une règle écrite ici.
 *
 * *On ne réécrit pas ce qu'ICU sait déjà ; on ne lui laisse que ce qu'il sait.*
 */
export function jourSemaineEtJour(
  instant: Date | string | number | null | undefined,
  locale: string
): string {
  const d = instantOuRien(instant);
  if (d === null) return "";
  return new Intl.DateTimeFormat(intlTagFor(locale), {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(d);
}

/**
 * Le jour, le mois et l'heure : « 15 déc. à 14h35 » / « Dec 15 at 14:35 ».
 *
 * ⚠️ **Le mot de liaison est un TEXTE, et il n'a rien à faire ici.** Cette
 * fonction rend les deux morceaux assemblés par le gabarit du dictionnaire
 * (`{date}`, `{time}`), que l'appelant possède. Elle existe pour que personne
 * n'ait à décider une deuxième fois **dans quel ordre** ils vont.
 */
export function jourMoisEtHeure(
  instant: Date | string | number | null | undefined,
  locale: string
): { date: string; heure: string } {
  return { date: jourEtMois(instant, locale), heure: heureDuJour(instant, locale) };
}
