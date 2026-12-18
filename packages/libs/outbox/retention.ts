/**
 * retention.ts — la purge des événements d'outbox PUBLIÉS, en un seul endroit (R67).
 * ==================================================================================
 * **Deux services purgent leur boîte d'envoi, et la requête qui supprime n'a plus
 * qu'un domicile.** Avant ce module, `apps/deal-service/src/cron/` et
 * `apps/message-service/src/cron/` portaient le même fichier — identique à
 * l'octet jusqu'au 16/12/2026, divergent le lendemain : D340 a élargi la seule
 * copie dont il avait besoin (une LISTE d'agrégats) en nommant la divergence
 * qu'il créait, ce qui est la bonne pratique et explique pourquoi la dette
 * était trouvable.
 *
 * ── ⛔ POURQUOI C'EST CETTE REQUÊTE, ET PAS LA LONGUEUR, QUI COMPTAIT ────────
 * Elle porte le correctif **ANO-CRON-05**, une anomalie BLOQUANTE de la recette
 * n° 4. Sur MongoDB, `null` précède les dates dans l'ordre des types BSON :
 * `null < n'importe quelle date` est **vrai**. Un `publishedAt: { lt: <date> }`
 * nu attrape donc **tous les événements jamais publiés**, à n'importe quel âge —
 * ceux qu'un relais arrêté n'avait pas eu le temps de publier, et les
 * événements **PARQUÉS que la piste d'audit doit conserver indéfiniment**.
 *
 * *Si quelqu'un « simplifie » une des deux copies, la piste d'audit se vide en
 * silence.* Un défaut qui ne casse rien, ne lève rien, et n'apparaît qu'au jour
 * où l'on cherche une preuve.
 *
 * ── CE QUI EST ICI, ET CE QUI RESTE DANS CHAQUE SERVICE ──────────────────────
 * Ici : **quoi supprimer, et comment**. Dans le service : **quand, et sous quel
 * nom de battement** — `cron.schedule`, `withHeartbeat`, le journal.
 *
 * Ce découpage n'est pas une commodité, c'est **A178** : sa garde lit le fichier
 * de service TEXTUELLEMENT, y cherche `withHeartbeat(… name: "…")` et
 * `SCHEDULE = "…"`, et confronte les deux au `CRON_CATALOGUE`. Déplacer le
 * démarrage rendrait `<cron sans battement>` et ferait tomber la garde. Et ce
 * n'est pas un accident de son écriture : *un cron doit montrer son battement
 * dans le fichier qui le déclare*, sinon la page d'état admin ment.
 *
 * Le littéral d'horaire reste donc dans chaque service : **une duplication
 * GARDÉE**, dont le catalogue est le juge, et qui n'est pas du même ordre
 * qu'une requête que personne ne compare. *On ne grossit pas le harnais pour
 * une règle : on vise la règle* (D280).
 *
 * ── LA SIGNATURE ÉLARGIE L'EMPORTE, SANS RIEN CASSER ─────────────────────────
 * `aggregateType` accepte une chaîne **ou** une liste. Un appelant qui passait
 * `"booking"` ne change pas d'un caractère — *un élargissement, pas une
 * réécriture*. Et **un seul chemin de requête** pour les deux cas, parce qu'un
 * `in` sur une liste d'un élément vaut l'égalité : *deux chemins pour une même
 * question finissent par diverger*, ce que ce module existe pour empêcher.
 *
 * ── LE DÉPÔT EST INJECTÉ (gabarit D158 1G) ──────────────────────────────────
 * Mesuré avant ce lot : `purgePublishedOutbox` n'était éprouvée par **personne**.
 * `outbox-purge.spec.ts` fige la règle PURE (`isOutboxEventPurgeable`), jamais
 * le `deleteMany` qui l'applique — et *une règle pure éprouvée ne dit rien de la
 * requête qui la trahit*. C'est exactement comment ANO-CRON-05 est passée en
 * recette.
 *
 * Les arguments par défaut pointent le vrai Prisma et les vrais réglages : les
 * appelants n'en savent rien, et une fiche peut tout remplacer.
 */
import prisma from "@packages/libs/prisma";
import { cutoffFor } from "@packages/libs/retention";
import type { SettingsReader } from "@packages/libs/settings";
import { platformSettings } from "@packages/libs/settings/default";

/**
 * Le strict minimum de Prisma dont la purge a besoin. Un objet littéral suffit
 * en fiche — gabarit `DepotAPurger` de D158 1G, `auth-service`.
 */
export type DepotDEvenements = {
  deleteMany(args: {
    where: {
      aggregateType: { in: string[] };
      AND: Array<{ publishedAt: { not: null } } | { publishedAt: { lt: Date } }>;
    };
  }): Promise<{ count: number }>;
};

/**
 * Supprime les événements d'outbox **publiés ET assez anciens** des agrégats
 * donnés. Un événement parqué (`publishedAt` absent) n'est JAMAIS supprimé.
 *
 * @param aggregateType un agrégat (`"booking"`) ou plusieurs (`["conversation", "direct_thread"]`)
 * @param now l'instant de référence — injecté pour que les fiches n'attendent pas minuit
 * @param settings le lecteur de réglages (`retention.outboxPublishedDays`, D62)
 * @param depot la collection à purger
 */
export async function purgePublishedOutbox(
  aggregateType: string | readonly string[],
  now: Date = new Date(),
  settings: SettingsReader = platformSettings(),
  depot: DepotDEvenements = prisma.outboxEvent as unknown as DepotDEvenements
): Promise<number> {
  const days = (await settings.get())["retention.outboxPublishedDays"];
  const cibles = typeof aggregateType === "string" ? [aggregateType] : [...aggregateType];
  const r = await depot.deleteMany({
    where: {
      aggregateType: { in: cibles },
      // ⛔ ANO-CRON-05 — le `not: null` EXPLICITE est le correctif, et il rétablit
      // ce que dit la règle pure `isOutboxEventPurgeable` : « publié ET ancien ».
      // Sans lui, `lt` attrape les `null` et vide la piste d'audit.
      AND: [{ publishedAt: { not: null } }, { publishedAt: { lt: cutoffFor(now, days) } }],
    },
  });
  return r.count;
}
