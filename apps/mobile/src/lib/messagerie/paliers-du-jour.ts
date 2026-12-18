/**
 * paliers-du-jour.ts — le séparateur de journée d'un fil, en quatre paliers (R74).
 * ================================================================================
 * **Pur, zéro import** : frontière A223 / A224. **Dupliqué OCTET POUR OCTET**
 * avec `apps/mobile/src/lib/messagerie/paliers-du-jour.ts`, et une fiche compare
 * les deux fichiers caractère pour caractère — même doctrine qu'`instant-relatif.ts`
 * juste à côté, et pour la même raison : *un `import` au travers d'une frontière
 * de projet est une dépendance de BUILD* (D93), et faire construire le site pour
 * jouer les fiches du téléphone a coûté 53,6 s mesurées.
 *
 * ── CE QUE CE MODULE DÉCIDE, ET CE QU'IL NE FORMATE PAS ─────────────────────
 * Il rend un **palier**, jamais une phrase : la mise en forme dépend de la
 * locale, et ce module doit rester pur. *Une règle qui porte son libellé force
 * sa traduction à vivre avec elle* (D274) — même forme que `grouperParJour`, qui
 * reçoit déjà son étiquette par un accesseur.
 *
 * ── LES QUATRE PALIERS, ET POURQUOI QUATRE ──────────────────────────────────
 * | palier | quand | ce que le front rend |
 * |---|---|---|
 * | `aujourdhui` | le jour même | « Aujourd'hui » |
 * | `hier` | la veille | « Hier » |
 * | `jour-de-la-semaine` | dans la semaine EN COURS | « Lundi » |
 * | `jour-et-date` | avant, dans l'année civile en cours | « Lundi 8 décembre » |
 * | `jour-date-et-annee` | hors de l'année civile en cours | « Lundi 8 décembre 2025 » |
 *
 * **Le cinquième palier n'était pas demandé, et il n'est pas un zèle.** « jour +
 * date » sans année fait lire « lundi 8 décembre » pour un message de l'an
 * dernier : *une date sans année sur un fil ancien n'est pas incomplète, elle est
 * FAUSSE.* Le fil direct n'a pas de fenêtre de fermeture — il vivra plus d'un an.
 *
 * ── ⚠️ LA FRONTIÈRE DE SEMAINE EST ÉCRITE, PAS DEVINÉE ──────────────────────
 * « La semaine en cours » commence au **LUNDI**, à minuit, heure locale du
 * lecteur. *Une frontière de semaine non écrite se décide trois fois
 * différemment* — et les deux locales du produit (fr, en-GB côté UE) commencent
 * bien la semaine le lundi.
 *
 * ── ET LA COMPARAISON SE FAIT PAR JOUR CIVIL, JAMAIS PAR ÉCART DE MILLISECONDES
 * `maintenant - 86 400 000` répond « hier » pour un message d'il y a 23 h… qui
 * peut très bien être d'aujourd'hui, et rate celui d'il y a 25 h qui est bien
 * d'hier. On compare donc des **quantièmes locaux**, ce que `toDateString()` du
 * moteur fait déjà sans dépendance ni fuseau à deviner.
 */

export type PalierDuJour =
  | "aujourdhui"
  | "hier"
  | "jour-de-la-semaine"
  | "jour-et-date"
  | "jour-date-et-annee";

/** Minuit local du jour de `date`, pour comparer des JOURS et non des instants. */
function minuitLocal(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/**
 * Le LUNDI de la semaine de `date`, à minuit local.
 *
 * `getDay()` rend 0 pour dimanche : le dimanche appartient à la semaine qui a
 * commencé six jours plus tôt, pas à celle qui commence le lendemain.
 */
function lundiDeLaSemaine(date: Date): number {
  const jourDeLaSemaine = date.getDay();
  const reculJours = jourDeLaSemaine === 0 ? 6 : jourDeLaSemaine - 1;
  return minuitLocal(date) - reculJours * 86_400_000;
}

/**
 * Le palier d'affichage d'une date, ou `null` si elle est illisible.
 *
 * ⚠️ `null` n'est pas « aujourd'hui par défaut » : un message mal daté ne doit
 * pas se faire passer pour récent. L'appelant décide quoi en faire — et
 * `grouperParJour` le rattache au groupe en cours plutôt que de le faire
 * disparaître.
 *
 * @param iso la date du message, telle que le serveur la sert
 * @param maintenantMs l'instant de lecture — injecté, pour qu'une fiche n'attende pas minuit
 */
export function palierDuJour(iso: unknown, maintenantMs: number): PalierDuJour | null {
  if (typeof iso !== "string" || iso === "") return null;
  const quand = new Date(iso);
  if (!Number.isFinite(quand.getTime())) return null;
  if (!Number.isFinite(maintenantMs)) return null;

  const maintenant = new Date(maintenantMs);
  const jour = minuitLocal(quand);
  const aujourdhui = minuitLocal(maintenant);

  if (jour === aujourdhui) return "aujourdhui";
  if (jour === aujourdhui - 86_400_000) return "hier";
  // Strictement AVANT hier et à partir du lundi : les jours nommés de la semaine.
  if (jour >= lundiDeLaSemaine(maintenant) && jour < aujourdhui) return "jour-de-la-semaine";
  if (quand.getFullYear() === maintenant.getFullYear()) return "jour-et-date";
  return "jour-date-et-annee";
}

/**
 * Les options de `toLocaleDateString` d'un palier **daté**.
 *
 * Elles vivent ici, et non dans les composants, parce que c'est la seule part de
 * la mise en forme qui ne dépend PAS de la langue : quels champs montrer est une
 * décision de produit, comment les écrire est l'affaire de la locale. *Deux
 * fronts qui choisissent leurs champs séparément finissent par ne pas montrer la
 * même date.*
 */
export const CHAMPS_DU_PALIER: Readonly<Record<PalierDuJour, Intl.DateTimeFormatOptions>> = {
  aujourdhui: {},
  hier: {},
  "jour-de-la-semaine": { weekday: "long" },
  "jour-et-date": { weekday: "long", day: "numeric", month: "long" },
  "jour-date-et-annee": { weekday: "long", day: "numeric", month: "long", year: "numeric" },
};
