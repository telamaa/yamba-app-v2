/**
 * outbox-retention.spec.ts — les PREMIÈRES fiches sur la requête qui supprime (R67).
 * ==================================================================================
 * `outbox-purge.spec.ts`, son voisin, fige la règle **pure**
 * (`isOutboxEventPurgeable`). Celle-ci éprouve la **requête** — et la distinction
 * est tout l'intérêt du lot : *une règle pure éprouvée ne dit rien de la requête
 * qui la trahit*, et c'est exactement comment **ANO-CRON-05** (anomalie
 * BLOQUANTE, recette n° 4) est passée en recette.
 *
 * Mesuré avant ce lot : `purgePublishedOutbox` vivait en **deux copies** et
 * n'était éprouvée par **personne**.
 *
 * ── CE QU'ELLES GARDENT ─────────────────────────────────────────────────────
 *   ① le `not: null` — *un événement PARQUÉ n'est jamais supprimé* ;
 *   ② la borne vient du **réglage**, jamais d'un nombre en dur (D62) ;
 *   ③ une chaîne et une liste d'un élément produisent **la même requête** ;
 *   ④ **une seule** requête par passe, jamais une boucle ;
 *   ⑤ la requête n'a **qu'un domicile** — aucun `deleteMany` sur `outboxEvent`
 *      ailleurs dans le dépôt.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

import { cutoffFor } from "@packages/libs/retention";
import { sansCommentaires } from "@packages/source/sans-commentaires";
import { purgePublishedOutbox, type DepotDEvenements } from "@packages/outbox/retention";

const MAINTENANT = new Date("2026-12-18T03:55:00.000Z");
const DEPOT = resolve(__dirname, "../../../..");

/** Les réglages, réduits à la seule clé que la purge lit. */
const reglages = (jours: number) =>
  ({ get: async () => ({ "retention.outboxPublishedDays": jours }) }) as never;

/** Un dépôt qui n'oublie rien : il enregistre ce qu'on lui a demandé. */
function faireUnDepot(count = 3) {
  const appels: Parameters<DepotDEvenements["deleteMany"]>[0][] = [];
  const depot: DepotDEvenements = {
    async deleteMany(args) {
      appels.push(args);
      return { count };
    },
  };
  return { depot, appels };
}

/* ══ ① LE CORRECTIF ANO-CRON-05, ET C'EST LA FICHE QUI COMPTE ══════════════ */

describe("① un événement PARQUÉ n'est jamais supprimé", () => {
  it("la requête exige `publishedAt` NON NUL, explicitement", async () => {
    // Sur MongoDB, `null` précède les dates dans l'ordre des types BSON : un
    // `lt` nu attrape donc TOUS les événements jamais publiés, à n'importe quel
    // âge — y compris la piste d'audit. Le défaut ne casse rien, ne lève rien,
    // et n'apparaît qu'au jour où l'on cherche une preuve.
    const { depot, appels } = faireUnDepot();
    await purgePublishedOutbox("booking", MAINTENANT, reglages(90), depot);
    expect(appels[0].where.AND).toContainEqual({ publishedAt: { not: null } });
  });

  it("…et l'ancienneté EN PLUS, jamais à la place", async () => {
    const { depot, appels } = faireUnDepot();
    await purgePublishedOutbox("booking", MAINTENANT, reglages(90), depot);
    expect(appels[0].where.AND).toContainEqual({ publishedAt: { lt: cutoffFor(MAINTENANT, 90) } });
    // Les deux conditions, et DANS un `AND` : un `where` qui les mettrait côte
    // à côte sur la même clé n'en garderait qu'une.
    expect(appels[0].where.AND).toHaveLength(2);
  });
});

/* ══ ② LA BORNE VIENT DU RÉGLAGE ═══════════════════════════════════════════ */

describe("② la durée de conservation est un RÉGLAGE, pas un nombre", () => {
  it("90 jours et 7 jours ne purgent pas la même chose", async () => {
    // *Un réglage qu'aucun consommateur ne lit n'est pas un réglage, c'est une
    // promesse* (D158 1G) : la preuve est que deux valeurs donnent deux bornes.
    const a = faireUnDepot();
    await purgePublishedOutbox("booking", MAINTENANT, reglages(90), a.depot);
    const b = faireUnDepot();
    await purgePublishedOutbox("booking", MAINTENANT, reglages(7), b.depot);

    const borne = (x: typeof a) =>
      (x.appels[0].where.AND.find((c) => "lt" in c.publishedAt) as { publishedAt: { lt: Date } })
        .publishedAt.lt;
    expect(borne(a)).toEqual(cutoffFor(MAINTENANT, 90));
    expect(borne(b)).toEqual(cutoffFor(MAINTENANT, 7));
    expect(borne(a)).not.toEqual(borne(b));
  });

  it("l'instant de référence est injecté — une fiche n'attend pas 3 h 55", async () => {
    const autreJour = new Date("2027-02-01T00:00:00.000Z");
    const { depot, appels } = faireUnDepot();
    await purgePublishedOutbox("booking", autreJour, reglages(30), depot);
    expect(appels[0].where.AND).toContainEqual({ publishedAt: { lt: cutoffFor(autreJour, 30) } });
  });
});

/* ══ ③ UNE CHAÎNE ET UNE LISTE : UN SEUL CHEMIN ════════════════════════════ */

describe("③ un agrégat ou plusieurs, la même requête", () => {
  it("« booking » et [« booking »] produisent exactement le même `where`", async () => {
    // *Deux chemins pour une même question finissent par diverger* — c'est la
    // dette que ce lot solde, et la fiche interdit qu'elle revienne par le
    // dedans du module.
    const a = faireUnDepot();
    await purgePublishedOutbox("booking", MAINTENANT, reglages(90), a.depot);
    const b = faireUnDepot();
    await purgePublishedOutbox(["booking"], MAINTENANT, reglages(90), b.depot);
    expect(a.appels[0]).toEqual(b.appels[0]);
  });

  it("plusieurs agrégats passent dans UN `in`, pas en plusieurs requêtes", async () => {
    const { depot, appels } = faireUnDepot();
    await purgePublishedOutbox(["conversation", "direct_thread"], MAINTENANT, reglages(90), depot);
    expect(appels).toHaveLength(1);
    expect(appels[0].where.aggregateType).toEqual({ in: ["conversation", "direct_thread"] });
  });

  it("la liste reçue n'est jamais mutée — elle est recopiée", async () => {
    // Le message-service lui passe `MESSAGING_AGGREGATE_TYPES`, une constante
    // partagée : la muter contaminerait tout le service.
    const types = Object.freeze(["conversation", "direct_thread"]);
    const { depot } = faireUnDepot();
    await expect(
      purgePublishedOutbox(types, MAINTENANT, reglages(90), depot)
    ).resolves.toBe(3);
  });
});

/* ══ ④ UNE SEULE PASSE, ET ELLE REND SON COMPTE ════════════════════════════ */

describe("④ la passe", () => {
  it("une seule requête, et le compte remonte tel quel", async () => {
    const { depot, appels } = faireUnDepot(42);
    await expect(purgePublishedOutbox("booking", MAINTENANT, reglages(90), depot)).resolves.toBe(42);
    expect(appels).toHaveLength(1);
  });

  it("zéro supprimé n'est pas une erreur", async () => {
    const { depot } = faireUnDepot(0);
    await expect(purgePublishedOutbox("booking", MAINTENANT, reglages(90), depot)).resolves.toBe(0);
  });
});

/* ══ ⑤ LA REQUÊTE N'A QU'UN DOMICILE ═══════════════════════════════════════ */

/** Tous les `.ts` de `apps/*​/src` et de `packages/`, hors fiches. */
function sources(): string[] {
  const trouves: string[] = [];
  const descendre = (dossier: string): void => {
    for (const nom of readdirSync(dossier)) {
      if (["node_modules", "dist", "out-tsc", ".next"].includes(nom)) continue;
      const chemin = join(dossier, nom);
      if (statSync(chemin).isDirectory()) descendre(chemin);
      else if (/\.ts$/.test(nom) && !/\.spec\.ts$/.test(nom)) trouves.push(chemin);
    }
  };
  for (const app of readdirSync(join(DEPOT, "apps"))) {
    const src = join(DEPOT, "apps", app, "src");
    try {
      if (statSync(src).isDirectory()) descendre(src);
    } catch {
      /* un projet sans `src` */
    }
  }
  descendre(join(DEPOT, "packages"));
  return trouves;
}

/**
 * Les ARGUMENTS de chaque `deleteMany(…)`, parenthèses équilibrées.
 *
 * ⚠️ Deux jets ont échoué avant celui-ci, et pour la même raison : ils
 * cherchaient les deux mots **dans le même FICHIER** au lieu du même APPEL.
 * `privacy.service.ts` et trois seeds portent `deleteMany` et `publishedAt` à
 * des endroits sans rapport — quatre faux positifs. *On vise un usage, jamais
 * un voisinage.*
 */
function appelsDeDeleteMany(source: string): string[] {
  const appels: string[] = [];
  for (const m of source.matchAll(/deleteMany\s*\(/g)) {
    let i = (m.index as number) + m[0].length;
    let profondeur = 1;
    const debut = i;
    while (i < source.length && profondeur > 0) {
      if (source[i] === "(") profondeur += 1;
      else if (source[i] === ")") profondeur -= 1;
      i += 1;
    }
    if (profondeur === 0) appels.push(source.slice(debut, i - 1));
  }
  return appels;
}

describe("⑤ aucune deuxième copie de la requête", () => {
  const tous = sources();

  it("le balayage a bien balayé", () => {
    // *Un balayage qui ne balaie rien est vert pour la pire raison.*
    expect(tous.length).toBeGreaterThan(300);
  });

  it("un seul fichier supprime en filtrant sur `publishedAt`", () => {
    /**
     * ⚠️ **La garde vise le DÉFAUT, pas la collection**, et le premier jet
     * visait la collection — `outboxEvent.deleteMany`. Deux choses l'ont
     * renvoyé à l'atelier :
     *
     *   · il ne trouvait **pas** le module partagé, dont le dépôt est INJECTÉ
     *     (`depot.deleteMany`, le nom de la table n'apparaît pas) ;
     *   · il trouvait **deux seeds de recette** qui suppriment par
     *     `correlationId` — un wipe idempotent et une sonde de transaction,
     *     deux gestes qui n'ont rien à voir avec la rétention.
     *
     * *Un faux positif coûte autant qu'un trou, parce qu'on finit par le
     * désactiver* — et ici il aurait fallu **deux exceptions** pour un
     * détecteur qui ratait sa cible. ANO-CRON-05 ne porte pas sur la table :
     * elle porte sur la SÉMANTIQUE de `publishedAt`. On vise donc cela, et il
     * n'y a plus aucune exception à déclarer.
     */
    const coupables = tous.filter((chemin) =>
      appelsDeDeleteMany(sansCommentaires(readFileSync(chemin, "utf-8"))).some((appel) =>
        appel.includes("publishedAt")
      )
    );
    expect(coupables.map((c) => c.replace(DEPOT + "/", ""))).toEqual([
      "packages/libs/outbox/retention.ts",
    ]);
  });

  it("…et le détecteur sait ROUGIR, sinon il est indiscernable d'un absent", () => {
    // Contre-essai sur des charges fabriquées : la copie qu'on redoute, et les
    // quatre voisinages qui ont produit des faux positifs pendant l'écriture.
    const copie = `await prisma.outboxEvent.deleteMany({
      where: { AND: [{ publishedAt: { lt: borne } }] },
    });`;
    expect(appelsDeDeleteMany(copie).some((a) => a.includes("publishedAt"))).toBe(true);

    const voisinage = `const x = { publishedAt: null };
      await prisma.autreChose.deleteMany({ where: { correlationId: MARQUEUR } });`;
    expect(appelsDeDeleteMany(voisinage).some((a) => a.includes("publishedAt"))).toBe(false);
  });

  it("et les deux services DÉCLARENT leur cron sans décider ce qu'il supprime", () => {
    // A178 lit ces fichiers textuellement : le battement et l'horaire doivent y
    // rester. Ce qui ne doit plus y être, c'est la requête.
    for (const service of ["deal-service", "message-service"]) {
      const chemin = join(DEPOT, "apps", service, "src/cron/outbox-retention.cron.ts");
      const nu = sansCommentaires(readFileSync(chemin, "utf-8"));
      expect([service, nu.includes('name: "outbox-retention"')]).toEqual([service, true]);
      expect([service, /OUTBOX_RETENTION_CRON_SCHEDULE = "/.test(nu)]).toEqual([service, true]);
      expect([service, nu.includes("@packages/outbox/retention")]).toEqual([service, true]);
      expect([service, nu.includes("deleteMany")]).toEqual([service, false]);
    }
  });

  it("…et leurs deux déclarations sont IDENTIQUES sous l'en-tête", () => {
    // Duplication assumée et GARDÉE, comme `pricing-example.ts` (D99) : ce qui
    // reste dupliqué est comparé, sinon ce n'est pas de la duplication assumée,
    // c'est de la duplication oubliée.
    const corps = (service: string) => {
      const texte = readFileSync(
        join(DEPOT, "apps", service, "src/cron/outbox-retention.cron.ts"),
        "utf-8"
      );
      const i = texte.indexOf("import cron");
      expect(i).toBeGreaterThan(0); // sans la garde, la tranche serait vide (D98)
      return texte.slice(i);
    };
    expect(corps("deal-service")).toBe(corps("message-service"));
  });
});
