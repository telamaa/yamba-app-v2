/**
 * etiquette-du-jour.ts — le palier mis en phrase, UNE SEULE FOIS pour le site (R74).
 * ==================================================================================
 * ── POURQUOI CE FICHIER EXISTE ──────────────────────────────────────────────
 * L'étiquette de journée était **recopiée** dans les deux vues du fil :
 * `dayLabel` (fil de deal) et `etiquetteDuJour` (fil direct), même corps à deux
 * endroits — et le second portait le commentaire *« la même étiquette de jour que
 * le fil de deal — une seule forme dans le produit »*, **ce qui était faux depuis
 * l'écriture de la ligne**.
 *
 * *On avait factorisé le REGROUPEMENT (`groupes-par-jour.ts`, R56.3) et laissé
 * l'ÉTIQUETTE derrière* — et c'est elle qui portait la divergence avec le
 * téléphone : le site n'a **jamais** dit « Aujourd'hui », le téléphone si.
 *
 * ── CE QU'IL FAIT, ET CE QU'IL NE DÉCIDE PAS ────────────────────────────────
 * Il met en phrase. **La décision est ailleurs** : `paliers-du-jour.ts`, pur et
 * dupliqué octet pour octet avec le téléphone. *Une règle qui porte son libellé
 * force sa traduction à vivre avec elle* (D274) — ici c'est l'inverse qui est
 * gardé : le libellé ne porte aucune règle.
 */
import { CHAMPS_DU_PALIER, palierDuJour } from "@/lib/messagerie/paliers-du-jour";
import { intlTagFor } from "@/lib/number-format";

/**
 * L'étiquette d'une journée de fil, dans la langue du lecteur.
 *
 * Rend `""` pour une date illisible — et c'est volontaire : `grouperParJour`
 * rattache alors le message au groupe en cours plutôt que d'ouvrir un groupe
 * fantôme, et un séparateur vide ne s'affiche pas. *Un message mal daté reste
 * dans le fil, il ne se fait pas passer pour récent.*
 */
export function etiquetteDuJour(
  iso: string,
  maintenantMs: number,
  locale: string,
  t: (cle: string) => string
): string {
  const palier = palierDuJour(iso, maintenantMs);
  if (palier === null) return "";
  if (palier === "aujourdhui") return t("thread.today");
  if (palier === "hier") return t("thread.yesterday");
  return new Date(iso).toLocaleDateString(locale, CHAMPS_DU_PALIER[palier]);
}

/**
 * L'heure d'envoi d'un message — `18:09`.
 *
 * ⚠️ **R74 renverse D173** : elle était réservée au survol, elle est désormais
 * PERMANENTE sous la bulle. La décision vient de l'écran, pas du raisonnement —
 * *un effet d'interface ne se raisonne pas, il se REGARDE* (D98). Et tous les
 * messagers de référence (WhatsApp, iMessage, Signal, Telegram) datent chaque
 * bulle : dans un fil, **on lit une chronologie, pas une fraîcheur**.
 *
 * Le relatif (« il y a 5 min ») survit là où il répond vraiment à la question
 * posée : **la liste des conversations**, où l'on compare des fils entre eux.
 *
 * ⛔ **ET SON PROPRE COMMENTAIRE LA DÉMENTAIT** (R72 ⑦) : il annonce « 18:09 »,
 * et l'appel recevait la locale BRUTE — donc `"en"`, donc « 06:09 PM » pour tout
 * anglophone, contre la décision de R72 ⑥. *Un commentaire qui dit le résultat
 * attendu ne le produit pas* : l'étiquette passe par `intlTagFor`, qui rend
 * `en-GB`.
 */
export function heureDuMessage(iso: string, locale: string): string {
  const quand = new Date(iso);
  if (!Number.isFinite(quand.getTime())) return "";
  return quand.toLocaleTimeString(intlTagFor(locale), { hour: "2-digit", minute: "2-digit" });
}

/**
 * La date COMPLÈTE, pour l'infobulle — ce que le séparateur ne dit pas.
 *
 * Quand le groupe affiche « Aujourd'hui », la date exacte n'est nulle part : le
 * survol la porte, avec son année. *Un geste, trois faits* (D206) — l'heure n'y
 * est plus répétée, elle est sous la bulle.
 */
export function dateComplete(iso: string, locale: string): string {
  const quand = new Date(iso);
  if (!Number.isFinite(quand.getTime())) return "";
  return quand.toLocaleDateString(locale, CHAMPS_DU_PALIER["jour-date-et-annee"]);
}
