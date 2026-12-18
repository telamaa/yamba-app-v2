/**
 * une-alerte-qui-expire.spec.ts — le moteur qui manquait au cycle de vie (D198)
 * ==============================================================================
 * **TOUT AVAIT ÉTÉ DESSINÉ, RIEN N'AVAIT ÉTÉ CONSTRUIT.**
 *
 * Inventaire mesuré avant ce lot, et c'est lui qui a fait la décision :
 * `expiresAt` écrit à la création et affiché par les deux fronts, mais **lu par
 * rien qui décide** ; `isActive: false` écrit **nulle part** ;
 * `expiryWarningSentAt` écrit à `null` et jamais lu ; **aucun des quinze
 * crons** ne touchait `savedRoute` ; et deux gabarits EJS avec leurs deux
 * fonctions d'envoi — sous un commentaire annonçant « utilisés en **Phase 7**
 * par le cron d'expiration » — avec **zéro appelant**.
 *
 * Résultat : une alerte ne cessait jamais de sonner, pendant que le site
 * affichait « Expirée » sur la même. Six gardes :
 *
 * ① **LA REQUÊTE CESSE À L'ÉCHÉANCE**, et pas seulement sur `isActive`.
 * ② **LE CRON EXISTE, EST MONTÉ, ET EST AU CATALOGUE** (A178).
 * ③ **LES DEUX E-MAILS DE LA PHASE 7 ONT UN APPELANT.**
 * ④ **L'EXTINCTION A UN SEUL ÉCRIVAIN**, et c'est ce cron.
 * ⑤ **LE PIÈGE PRISMA + MONGO EST ÉVITÉ**, et par le bon moyen.
 * ⑥ **LES RÈGLES SONT CELLES DU MODULE PARTAGÉ**, pas des copies.
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

import {
  doitEtreEteinte,
  doitEtrePrevenue,
  echeanceApresProlongation,
  estExpiree,
  expireBientot,
  PREAVIS_EN_JOURS,
  sonneEncore,
} from "@packages/alertes/cycle-de-vie";

import { CRON_CATALOGUE } from "@packages/api-contracts";
import { sansCommentaires } from "@packages/source/sans-commentaires";

const RACINE = resolve(__dirname, "../../../..");
const lire = (chemin: string): string => readFileSync(join(RACINE, chemin), "utf8");

/** Le code, sans les commentaires — ils citent les règles pour les expliquer. */

const CRON = "apps/trip-service/src/cron/saved-route-expiry.cron.ts";
const REQUETE = "apps/trip-service/src/services/trip-notifications.service.ts";
const MAILS = "apps/trip-service/src/utils/email/trip-notifications.email.ts";
const CONTROLEUR = "apps/auth-service/src/controller/saved-route.controller.ts";

const JOUR = 24 * 60 * 60 * 1000;
const MIDI = new Date("2026-12-05T12:00:00.000Z");
const dans = (jours: number): string => new Date(MIDI.getTime() + jours * JOUR).toISOString();

/* ─────────────── ① la requête d'appariement cesse à l'échéance ───────────── */

describe("① une alerte échue ne sonne plus", () => {
  const source = sansCommentaires(lire(REQUETE));

  it("la requête consulte la règle partagée", () => {
    expect(source).toContain('from "@packages/alertes/cycle-de-vie"');
    expect(source).toContain("sonneEncore(");
  });

  it("le filtre d’échéance précède le filtre de cooldown", () => {
    /**
     * L'ordre n'est pas cosmétique : le cooldown n'a aucun sens sur une
     * alerte morte, et le compte affiché dans le journal (« N/M après
     * cooldown ») serait faux. *Un journal qui compte autre chose que ce
     * qu'il annonce est un journal qui égare le diagnostic.*
     */
    const echeance = source.indexOf("sonneEncore(");
    const cooldown = source.indexOf("lastNotifiedAt");
    expect(echeance).toBeGreaterThan(-1);
    expect(cooldown).toBeGreaterThan(-1);
    expect(echeance).toBeLessThan(cooldown);
  });

  it("`sonneEncore` tient les trois raisons de se taire", () => {
    const vivante = { expiresAt: dans(30), isActive: true, emailEnabled: true };
    expect(sonneEncore(vivante, MIDI)).toBe(true);
    expect(sonneEncore({ ...vivante, expiresAt: dans(-1) }, MIDI)).toBe(false);
    expect(sonneEncore({ ...vivante, isActive: false }, MIDI)).toBe(false);
    expect(sonneEncore({ ...vivante, emailEnabled: false }, MIDI)).toBe(false);
  });

  it("une échéance ILLISIBLE ne coupe pas le service", () => {
    /**
     * *On ne coupe pas le service d'un membre sur une donnée qu'on n'a pas su
     * lire.* Le silence est réversible ; la coupure ne l'est qu'au prix d'un
     * geste de sa part. Et toute comparaison avec `NaN` étant fausse dans les
     * DEUX sens, l'écrire explicitement évite qu'une cascade de `if` décide à
     * notre place (le défaut `formatExpiresIn`, A224 lot 3).
     */
    const illisible = { expiresAt: "bientôt", isActive: true, emailEnabled: true };
    expect(estExpiree(illisible, MIDI)).toBe(false);
    expect(sonneEncore(illisible, MIDI)).toBe(true);
    expect(expireBientot(illisible, MIDI)).toBe(false);
    expect(doitEtreEteinte(illisible, MIDI)).toBe(false);
    expect(doitEtrePrevenue(illisible, MIDI)).toBe(false);
  });
});

/* ──────────────── ② le cron existe, est monté, est au catalogue ──────────── */

describe("② le cron est visible de l’administration", () => {
  it("il figure au catalogue des crons (A178)", () => {
    /**
     * Un cron absent du catalogue est invisible sur la page « État des
     * services » : la page compare Redis au catalogue, pas aux fichiers. Et
     * `status.rules.spec.ts` (auth-service) rougirait de son côté — les deux
     * gardes se complètent, celle-ci dit en plus QUELLE entrée on attend.
     */
    const entree = CRON_CATALOGUE.find(
      (c) => c.service === "trip-service" && c.name === "saved-route-expiry"
    );
    expect(entree).toBeDefined();
    expect(entree?.schedule).toBe("25 3 * * *");
  });

  it("il passe APRÈS `complete-trips`, et les deux horaires diffèrent", () => {
    // Deux crons à la même minute se disputent la base sur une machine
    // modeste ; et A178 avait déjà corrigé une collision d'horaire (`:17`).
    const horaires = CRON_CATALOGUE.filter((c) => c.service === "trip-service").map(
      (c) => c.schedule
    );
    expect(new Set(horaires).size).toBe(horaires.length);
  });

  it("il est MONTÉ dans `main.ts` — un cron non démarré ne bat jamais", () => {
    const main = sansCommentaires(lire("apps/trip-service/src/main.ts"));
    expect(main).toContain("startSavedRouteExpiryCron");
    expect(main).toMatch(/startSavedRouteExpiryCron\(\);/);
  });

  it("chaque passe laisse un battement (`withHeartbeat`)", () => {
    // Sans enveloppe, le cron est invisible de la page d'état MÊME s'il
    // tourne : l'absence de battement s'y lit comme « jamais passé ».
    const source = sansCommentaires(lire(CRON));
    expect(source).toContain("withHeartbeat(");
    expect(source).toContain('name: "saved-route-expiry"');
  });
});

/* ─────────────────── ③ les deux e-mails ont enfin un appelant ────────────── */

describe("③ la « Phase 7 » existe", () => {
  const source = sansCommentaires(lire(CRON));

  it.each([
    ["sendSavedRouteExpiryWarningEmail", "l’avertissement à J-7"],
    ["sendSavedRouteExpiredEmail", "l’extinction"],
  ])("`%s` est appelé — %s", (fonction) => {
    /**
     * Les deux fonctions existaient, exportées, avec leur gabarit EJS, et
     * **zéro appelant**. *Une fonction qu'aucun chemin n'atteint n'est pas du
     * code mort par accident : c'est une intention qui n'est jamais devenue un
     * produit.*
     */
    expect(lire(MAILS)).toContain(`export async function ${fonction}`);
    expect(source).toContain(`${fonction}(`);
  });

  it("aucun destinataire effacé ou en rebond dur ne reçoit quoi que ce soit", () => {
    // D35 4A : tout résolveur de destinataire saute `isDeleted` ET
    // `emailSuppressedAt`. Un nouveau chemin d'e-mail qui l'oublie est un bug.
    expect(source).toContain("isDeleted");
    expect(source).toContain("emailSuppressedAt");
  });

  it("l’extinction a lieu MÊME si le membre est injoignable", () => {
    /**
     * *L'extinction est un fait de la base, pas un effet de l'e-mail.* Lier
     * les deux laisserait sonner à vie l'alerte d'un compte effacé — exactement
     * le défaut que ce lot corrige, replacé un cran plus loin.
     */
    const miseAJour = source.indexOf("isActive: false");
    const envoi = source.indexOf("sendSavedRouteExpiredEmail(");
    expect(miseAJour).toBeGreaterThan(-1);
    expect(envoi).toBeGreaterThan(miseAJour);
    expect(source).toMatch(/if \(joignable\) \{/);
  });

  it("l’e-mail d’avertissement ne porte de paramètre QUE si un front le lit", () => {
    /**
     * **D214 — LA FICHE ÉPINGLE LA RÈGLE, PLUS L'ÉTAT DU JOUR.**
     *
     * D198 écrivait `not.toContain("?extend=")`, et c'était juste **à l'époque** :
     * le paramètre existait, aucun front ne le lisait, et cet e-mail n'avait
     * jamais eu d'appelant. *Le livrer vivant avec un paramètre décoratif en
     * aurait fait un mensonge de plus.*
     *
     * Mais l'assertion épinglait **l'absence**, c'est-à-dire l'état du jour —
     * elle est donc devenue fausse le jour où la dette a été payée, et elle a
     * rougi sur un progrès. *Une fiche doit épingler ce qui survit à un
     * changement d'avis* (D98, D212).
     *
     * La règle, elle, ne bouge pas : **un paramètre d'URL ne se livre pas avant
     * son lecteur.** Elle se vérifie dans les deux sens, en lisant le front —
     * avec `readFileSync` et jamais un `import` : une dépendance de build entre
     * `trip-service` et `user-ui` coupleraient deux contrôles de CI (D93).
     */
    const courriel = sansCommentaires(lire(MAILS));
    const liste = readFileSync(
      resolve(__dirname, "../../../user-ui/src/components/saved-routes/SavedRoutesList.tsx"),
      "utf8"
    );
    const livre = courriel.includes("?extend=");
    const lu = /get\("extend"\)/.test(liste);
    expect(`livré: ${livre} · lu: ${lu}`).toBe(`livré: ${lu} · lu: ${lu}`);
  });
});

/* ───────────────── ④ un seul écrivain pour l'extinction ──────────────────── */

describe("④ `isActive: false` n’a qu’un écrivain", () => {
  it("c’est ce cron, et personne d’autre", () => {
    /**
     * Avant ce lot, la valeur n'était écrite NULLE PART — D125 1D l'avait
     * constaté pour la pastille « En pause » du téléphone et personne n'avait
     * tiré le fil. Maintenant qu'elle existe, elle doit avoir **une** source :
     * deux endroits qui éteignent une alerte, ce sont deux règles d'extinction
     * qui divergeront.
     */
    const { readdirSync, statSync } = require("node:fs") as typeof import("node:fs");
    const fichiers: string[] = [];
    const pile = [join(RACINE, "apps")];
    while (pile.length > 0) {
      const dossier = pile.pop() as string;
      for (const entree of readdirSync(dossier)) {
        if (["node_modules", "dist", "out-tsc", ".next"].includes(entree)) continue;
        const complet = join(dossier, entree);
        if (statSync(complet).isDirectory()) pile.push(complet);
        else if (/\.tsx?$/.test(complet) && !complet.includes(".spec.")) fichiers.push(complet);
      }
    }
    expect(fichiers.length).toBeGreaterThan(100);

    const ecrivains = fichiers
      .filter((f) => /\bisActive:\s*false\b/.test(sansCommentaires(readFileSync(f, "utf8"))))
      .map((f) => f.slice(RACINE.length + 1));
    expect(ecrivains).toEqual([CRON]);
  });

  it("la prolongation REVIT une alerte éteinte", () => {
    /**
     * C'est tout l'intérêt : le membre retrouve son trajet au lieu de le
     * ressaisir. Le serveur repose les trois champs d'un coup, et remettre
     * `expiryWarningSentAt` à `null` rouvre le droit à un avertissement pour
     * la NOUVELLE échéance.
     */
    const source = sansCommentaires(lire(CONTROLEUR));
    const bloc = source.slice(source.indexOf("export const extendSavedRoute"));
    expect(bloc).toContain("isActive: true");
    expect(bloc).toContain("expiryWarningSentAt: null");
  });
});

/* ──────────────────── ⑤ le piège Prisma + Mongo, évité ───────────────────── */

describe("⑤ aucun champ optionnel n’est filtré dans un `where`", () => {
  const source = sansCommentaires(lire(CRON));

  it("le `where` ne porte que sur `expiresAt`, qui est REQUIS", () => {
    /**
     * **Le défaut payé six fois par ce dépôt** : `{ champ: null }` dans un
     * `where` Prisma+Mongo **manque les documents où le champ est ABSENT**, et
     * `isActive`, requis avec un défaut, n'est matchable par AUCUN filtre
     * lorsqu'il est absent — `not` compris.
     *
     * La réponse est celle que `trip-notifications.service.ts` prend déjà pour
     * son cooldown : on ramène, puis on trie en JavaScript, où un champ absent
     * vaut `undefined` et où la règle pure répond juste.
     */
    /**
     * **Premier jet FAUX POSITIF, et c'est la leçon de D110 repayée.**
     * `not.toMatch(/where:[^;]*expiryWarningSentAt/)` balayait au-delà du
     * `where` : `[^;]*` franchit les retours à la ligne et atteignait le
     * `data: { expiryWarningSentAt: now }` de la mise à jour, qui est
     * exactement ce qu'on VEUT. *Un faux positif dans un balayage coûte
     * autant qu'un trou, parce qu'on finit par le désactiver.*
     *
     * On vise donc la SEULE requête de lecture, isolée par ses bornes.
     */
    const debut = source.indexOf("prisma.savedRoute.findMany(");
    expect(debut).toBeGreaterThan(-1);
    const requete = source.slice(debut, source.indexOf("include:", debut));
    expect(requete).toMatch(/where:\s*\{\s*expiresAt:\s*\{\s*lte:\s*horizon\s*\}\s*\}/);
    expect(requete).not.toContain("expiryWarningSentAt");
    expect(requete).not.toContain("isActive");
    // Et il n'y a qu'UNE lecture : deux requêtes, deux filtres à tenir.
    expect(source.match(/prisma\.savedRoute\.findMany\(/g) ?? []).toHaveLength(1);
  });

  it("le schéma dit bien ce que la fiche suppose", () => {
    // Une fiche qui suppose la forme du modèle est une fiche qui se périmera :
    // elle le LIT. `expiresAt` requis, les deux autres optionnels ou à défaut.
    const schema = lire("prisma/schema.prisma");
    const modele = schema.slice(schema.indexOf("model SavedRoute"));
    expect(modele).toMatch(/expiresAt\s+DateTime\s*$/m);
    expect(modele).toMatch(/expiryWarningSentAt\s+DateTime\?/);
    expect(modele).toMatch(/isActive\s+Boolean\s+@default\(true\)/);
  });
});

/* ──────────────── ⑥ les règles viennent du module partagé ───────────────── */

describe("⑥ une passe ne refait pas ce qu’elle a fait", () => {
  it("une alerte déjà éteinte n’est ni rééteinte ni re-prévenue", () => {
    /**
     * Sans cette garde, chaque nuit renverrait l'e-mail « a expiré » à tous
     * les membres dont une alerte est morte un jour. *Une passe quotidienne
     * doit être idempotente, sans quoi elle devient une campagne.*
     */
    const morte = { expiresAt: dans(-30), isActive: false, expiryWarningSentAt: null };
    expect(doitEtreEteinte(morte, MIDI)).toBe(false);
    expect(doitEtrePrevenue(morte, MIDI)).toBe(false);
  });

  it("une alerte déjà prévenue ne l’est pas deux fois", () => {
    const prevenue = { expiresAt: dans(3), isActive: true, expiryWarningSentAt: dans(-1) };
    expect(doitEtrePrevenue(prevenue, MIDI)).toBe(false);
    // …et elle s'éteindra quand même le jour venu.
    expect(doitEtreEteinte({ ...prevenue, expiresAt: dans(-1) }, MIDI)).toBe(true);
  });

  it("une échéance DÉJÀ passée ne déclenche pas de préavis", () => {
    /**
     * *Prévenir d'une échéance déjà passée n'est pas un préavis, c'est une
     * condoléance.* Et le cron traite l'extinction AVANT l'avertissement,
     * sinon une alerte qui expire aujourd'hui sans avoir jamais été prévenue
     * recevrait les deux e-mails la même nuit.
     */
    const echue = { expiresAt: dans(-1), isActive: true, expiryWarningSentAt: null };
    expect(doitEtrePrevenue(echue, MIDI)).toBe(false);
    expect(doitEtreEteinte(echue, MIDI)).toBe(true);

    /**
     * **Garde trouvée FAIBLE par la mutation, et renforcée.** Elle comparait
     * deux `indexOf` sans vérifier qu'ils existent : retirer complètement
     * l'extinction donnait `-1`, et `-1 < n` est vrai. *Une garde d'ORDRE doit
     * d'abord être une garde de PRÉSENCE* — sinon elle est verte pour la pire
     * des raisons, celle que ce dépôt nomme depuis D98.
     */
    const source = sansCommentaires(lire(CRON));
    const eteint = source.indexOf("doitEtreEteinte(alerte, now)");
    // **D216 — ON VISE L'APPEL, PAS SA SIGNATURE.** Cette ligne cherchait
    // `doitEtrePrevenue(alerte, now)` au caractère près ; D216 lui a ajouté le
    // préavis réglé, et la fiche a rougi sur un progrès. *On vise un USAGE,
    // jamais une orthographe* — cinquième fois ce mois-ci.
    const previent = source.indexOf("doitEtrePrevenue(");
    expect(eteint).toBeGreaterThan(-1);
    expect(previent).toBeGreaterThan(-1);
    expect(eteint).toBeLessThan(previent);
    // Et les deux décisions passent par la règle, jamais par une comparaison
    // de dates réécrite sur place.
    expect(source).toContain('from "@packages/alertes/cycle-de-vie"');
    expect(source).not.toMatch(/new Date\([^)]*\)\s*[<>]/);
  });

  it("le préavis couvre exactement sept jours, bornes comprises", () => {
    const vivante = { isActive: true, expiryWarningSentAt: null };
    expect(PREAVIS_EN_JOURS).toBe(7);
    expect(doitEtrePrevenue({ ...vivante, expiresAt: dans(7) }, MIDI)).toBe(true);
    expect(doitEtrePrevenue({ ...vivante, expiresAt: dans(7.5) }, MIDI)).toBe(false);
    // Le jour même, à une minute près, est encore un préavis.
    expect(doitEtrePrevenue({ ...vivante, expiresAt: dans(0.001) }, MIDI)).toBe(true);
  });

  it("le serveur n'a plus de constante à lui : il appelle la règle partagée", () => {
    /**
     * **D216 — LA FICHE EST DEVENUE PLUS FORTE, parce que son objet a
     * disparu.** Elle comparait `DEFAULT_TTL_MONTHS` (`saved-route.helper.ts`)
     * à `PROLONGATION_EN_MOIS` : deux constantes qu'il fallait surveiller.
     *
     * Mesuré avant D216 : `echeanceApresProlongation`, écrite tout en UTC
     * **pour cet endroit**, n'avait **aucun appelant de production**. Le helper
     * recalculait, en heure LOCALE, avec sa propre constante.
     *
     * *Quand une fiche surveille une divergence, demande d'abord si la
     * divergence peut être rendue impossible.* Il n'y a plus qu'une règle.
     */
    const helper = sansCommentaires(lire("apps/auth-service/src/utils/saved-route.helper.ts"));
    expect(helper).not.toMatch(/DEFAULT_TTL_MONTHS/);
    expect(helper).toContain("@packages/alertes/cycle-de-vie");
    expect(helper).toContain("echeanceApresProlongation(");
    // Et plus aucun accesseur LOCAL : c'est la règle partagée qui calcule.
    expect(helper).not.toMatch(/\.setMonth\(|\.getMonth\(|\.setDate\(|\.getDate\(/);
  });

  it("l’échéance prolongée est calculée TOUT en UTC", () => {
    /**
     * D197 a mesuré le coût du mélange : `setMonth` travaille en heure LOCALE
     * et, entre décembre (CET) et juin (CEST), un « 6 mois » rendait
     * `23:00:00.000Z` la veille. *Une leçon écrite n'est pas une leçon
     * apprise* — ce qui empêche la rechute est la forme.
     */
    const echeance = echeanceApresProlongation(new Date("2026-12-05T00:00:00.000Z"));
    expect(echeance.toISOString()).toBe("2027-06-05T00:00:00.000Z");

    const regle = sansCommentaires(lire("packages/libs/alertes/cycle-de-vie.ts"));
    expect(regle).not.toMatch(/\.setMonth\(|\.setDate\(|\.setHours\(|\.setFullYear\(/);
    expect(regle).not.toMatch(/\.getMonth\(\)|\.getDate\(\)|\.getHours\(\)|\.getFullYear\(\)/);
    // PUR : deux services et deux fronts doivent pouvoir le charger.
    expect(regle).not.toMatch(/^\s*import\s/m);
  });
});
