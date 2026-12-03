#!/usr/bin/env node
/**
 * ⭐ Une branche SANS PR se signale (dette nommée le 03/12/2026).
 *
 * ── CE QU'IL CORRIGE, ET POURQUOI AUCUN CONTRÔLE EXISTANT NE POUVAIT LE VOIR ─────────────
 * `feat/web-booking-colis` a vécu **47 jours** sur le dépôt sans jamais être ouverte en PR.
 * Pendant ce temps : aucun des 21 contrôles ne l'a vue (ils se déclenchent sur une PR),
 * `dev` a réécrit les fichiers qu'elle touchait, et l'un de ses correctifs est devenu une
 * RÉGRESSION — elle supprimait une clé i18n redevenue vivante. Repartie en PR, elle aurait
 * été relue en une heure ; abandonnée dans le silence, elle a coûté une instruction
 * complète (D164).
 *
 * **Un correctif qu'on n'ouvre pas en PR ne dort pas, il pourrit** : son contenu cesse
 * d'être vrai sans que rien ne le dise.
 *
 * Et le défaut est STRUCTUREL : *un contrôle déclenché par une PR ne peut pas signaler
 * l'absence de PR.* D'où la forme de ce script — une passe PÉRIODIQUE, plus un rappel au
 * moment où quelqu'un repousse la branche (voir `.github/workflows/hygiene-branches.yml`).
 *
 * ── LES RÈGLES ──────────────────────────────────────────────────────────────────────────
 * 1. Toute branche distante autre que `dev` et `main` doit avoir **au moins une PR**, quel
 *    que soit son état (ouverte, fusionnée, fermée). Une PR fermée est une décision ; une
 *    branche sans PR est un oubli.
 * 2. **Délai de grâce de 24 h** : on pousse d'abord, on ouvre la PR ensuite. Signaler dans
 *    la minute transformerait le garde-fou en bruit, et *un garde-fou bruyant finit
 *    désactivé* — c'est la leçon du faux positif de D110.
 * 3. Les exceptions sont **nommées avec leur raison** (20 caractères minimum), comme le
 *    recensement d'A224 lot 5 : *une exception sans raison est une omission déguisée.*
 * 4. **Une exception qui désigne une branche disparue fait ROUGIR.** Sinon elle survit à
 *    son objet et devient un mensonge silencieux.
 * 5. **La passe se garde elle-même** : zéro branche vue = le listing est cassé, pas le
 *    dépôt propre. *Un balayage qui ne balaie rien est vert pour la pire raison.*
 *
 * Usage :
 *   node scripts/branches-sans-pr.mjs              # la passe (exige `gh` authentifié)
 *   node scripts/branches-sans-pr.mjs --autotest   # éprouve la DÉCISION sur des cas fixes
 *
 * ── LA LIMITE, DITE ICI PLUTÔT QUE DÉCOUVERTE PLUS TARD ─────────────────────────────────
 * Ce script n'est **pas** un des 21 contrôles requis : il ne peut pas l'être, puisqu'il
 * répond à une question qu'une PR ne pose pas. `--autotest` est donc le seul harnais de sa
 * règle — `scripts/` n'est couvert par aucun projet Nx. C'est une frontière assumée, de la
 * même famille que celle d'A223.
 */

import { execFileSync } from "node:child_process";

/* ══ Les exceptions, avec leur raison ═════════════════════════════════════════ */
/** Branche → pourquoi elle peut rester sans PR. 20 caractères minimum (règle 3). */
const EXCEPTIONS = {
  // (vide au 03/12/2026 : le dépôt ne porte que dev et main.)
};

/** Délai avant de considérer qu'une branche poussée aurait dû avoir sa PR (règle 2). */
const DELAI_DE_GRACE_HEURES = 24;

/** Les deux branches de référence : elles ne passent jamais par une PR. */
const BRANCHES_DE_REFERENCE = new Set(["dev", "main"]);

/* ══ LA DÉCISION — pure, et c'est elle que `--autotest` éprouve ══════════════ */

/**
 * Faut-il signaler cette branche ?
 *
 * @param {{nom: string, dernierCommitMs: number}} branche
 * @param {Set<string>} branchesAvecPr   noms de branche portant au moins une PR
 * @param {Record<string, string>} exceptions
 * @param {number} maintenantMs
 * @returns {{signaler: boolean, motif: string}}
 */
export function verdict(branche, branchesAvecPr, exceptions, maintenantMs) {
  if (BRANCHES_DE_REFERENCE.has(branche.nom)) return { signaler: false, motif: "branche de référence" };
  if (branchesAvecPr.has(branche.nom)) return { signaler: false, motif: "une PR existe" };
  if (Object.hasOwn(exceptions, branche.nom)) return { signaler: false, motif: "exception nommée" };
  const heures = (maintenantMs - branche.dernierCommitMs) / 3_600_000;
  // NaN (date illisible) tombe ici : on signale. Une branche dont on ne sait rien est
  // exactement celle qu'il faut regarder — le défaut est de PARLER, pas de se taire.
  if (heures < DELAI_DE_GRACE_HEURES) return { signaler: false, motif: "délai de grâce" };
  return { signaler: true, motif: `aucune PR, ${Math.floor(heures / 24)} jour(s) sans être soumise` };
}

/** Les exceptions qui ne désignent plus rien (règle 4). */
export function exceptionsOrphelines(exceptions, nomsExistants) {
  return Object.keys(exceptions).filter((nom) => !nomsExistants.includes(nom));
}

/** Les exceptions dont la raison est trop courte pour en être une (règle 3). */
export function exceptionsSansRaison(exceptions) {
  return Object.entries(exceptions)
    .filter(([, raison]) => typeof raison !== "string" || raison.trim().length < 20)
    .map(([nom]) => nom);
}

/* ══ L'AUTOTEST — le seul harnais que `scripts/` puisse avoir ════════════════ */

function autotest() {
  const echecs = [];
  const verifie = (nom, condition) => { if (!condition) echecs.push(nom); };
  const MAINTENANT = Date.UTC(2026, 11, 3, 12, 0, 0);
  const ilYA = (heures) => MAINTENANT - heures * 3_600_000;
  const avecPr = new Set(["feat/avec-pr"]);

  verifie("dev n'est jamais signalée",
    verdict({ nom: "dev", dernierCommitMs: ilYA(9999) }, new Set(), {}, MAINTENANT).signaler === false);
  verifie("main non plus",
    verdict({ nom: "main", dernierCommitMs: ilYA(9999) }, new Set(), {}, MAINTENANT).signaler === false);
  verifie("une branche avec PR se tait",
    verdict({ nom: "feat/avec-pr", dernierCommitMs: ilYA(9999) }, avecPr, {}, MAINTENANT).signaler === false);
  verifie("une branche poussée il y a 2 h est dans le délai de grâce",
    verdict({ nom: "feat/toute-neuve", dernierCommitMs: ilYA(2) }, new Set(), {}, MAINTENANT).signaler === false);
  verifie("la même, 25 h plus tard, est signalée",
    verdict({ nom: "feat/toute-neuve", dernierCommitMs: ilYA(25) }, new Set(), {}, MAINTENANT).signaler === true);
  verifie("le bord du délai (24 h pile) signale",
    verdict({ nom: "feat/pile", dernierCommitMs: ilYA(24) }, new Set(), {}, MAINTENANT).signaler === true);
  verifie("une exception nommée se tait",
    verdict({ nom: "feat/gardee", dernierCommitMs: ilYA(9999) }, new Set(), { "feat/gardee": "x".repeat(25) }, MAINTENANT).signaler === false);
  verifie("une date illisible SIGNALE plutôt que de se taire",
    verdict({ nom: "feat/sans-date", dernierCommitMs: Number.NaN }, new Set(), {}, MAINTENANT).signaler === true);
  verifie("le motif compte les jours",
    verdict({ nom: "feat/vieille", dernierCommitMs: ilYA(47 * 24) }, new Set(), {}, MAINTENANT).motif.includes("47 jour"));
  verifie("une exception orpheline est trouvée",
    exceptionsOrphelines({ "feat/disparue": "x".repeat(25) }, ["dev"]).length === 1);
  verifie("une exception encore valide ne l'est pas",
    exceptionsOrphelines({ "feat/la": "x".repeat(25) }, ["feat/la"]).length === 0);
  verifie("une raison trop courte est refusée",
    exceptionsSansRaison({ "feat/x": "parce que" }).length === 1);
  verifie("une raison suffisante passe",
    exceptionsSansRaison({ "feat/x": "x".repeat(20) }).length === 0);
  verifie("les exceptions DÉCLARÉES de ce fichier ont toutes une raison",
    exceptionsSansRaison(EXCEPTIONS).length === 0);

  if (echecs.length > 0) {
    console.error(`✗ autotest — ${echecs.length} cas faux :`);
    for (const e of echecs) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log("✓ autotest — 14 cas, la décision tient (délai de grâce, exceptions, orphelines, date illisible)");
}

/* ══ LA PASSE ════════════════════════════════════════════════════════════════ */

const gh = (args) => execFileSync("gh", args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });

function passe() {
  let branches;
  let prs;
  try {
    branches = JSON.parse(gh(["api", "repos/{owner}/{repo}/branches", "--paginate"]));
    prs = JSON.parse(gh(["pr", "list", "--state", "all", "--limit", "1000", "--json", "headRefName"]));
  } catch (e) {
    console.error("✗ branches sans PR — `gh` est indisponible ou non authentifié :", e.message.split("\n")[0]);
    process.exit(1);
  }

  // Règle 5 : une passe qui ne voit rien n'a rien prouvé.
  if (branches.length === 0) {
    console.error("✗ branches sans PR — zéro branche listée : c'est le listing qui est cassé, pas le dépôt qui est propre");
    process.exit(1);
  }

  const avecPr = new Set(prs.map((p) => p.headRefName));
  const noms = branches.map((b) => b.name);
  const erreurs = [];

  for (const nom of exceptionsOrphelines(EXCEPTIONS, noms)) {
    erreurs.push(`exception orpheline : « ${nom} » n'existe plus — une exception qui survit à son objet est un mensonge silencieux (règle 4)`);
  }
  for (const nom of exceptionsSansRaison(EXCEPTIONS)) {
    erreurs.push(`exception sans raison suffisante : « ${nom} » — 20 caractères minimum (règle 3)`);
  }

  const maintenant = Date.now();
  const signalees = [];
  for (const b of branches) {
    if (BRANCHES_DE_REFERENCE.has(b.name) || avecPr.has(b.name) || Object.hasOwn(EXCEPTIONS, b.name)) continue;
    // La date n'est demandée que pour les candidates : une par appel, et il y en a peu.
    let dernierCommitMs = Number.NaN;
    try {
      const commit = JSON.parse(gh(["api", `repos/{owner}/{repo}/commits/${b.commit.sha}`]));
      dernierCommitMs = Date.parse(commit.commit?.committer?.date ?? commit.commit?.author?.date ?? "");
    } catch { /* date illisible : `verdict` signale, c'est voulu */ }
    const v = verdict({ nom: b.name, dernierCommitMs }, avecPr, EXCEPTIONS, maintenant);
    if (v.signaler) signalees.push({ nom: b.name, motif: v.motif, sha: b.commit.sha.slice(0, 8) });
  }

  if (signalees.length > 0) {
    console.error(`✗ branches sans PR — ${signalees.length} branche(s) jamais soumise(s) à un contrôle :\n`);
    for (const s of signalees) console.error(`  - ${s.nom}  (${s.sha})  ${s.motif}`);
    console.error(`
  Une branche sans PR est invisible aux 21 contrôles, et son contenu cesse d'être vrai
  sans que rien ne le dise (D164). Trois issues, toutes meilleures que le silence :
    · ouvrir la PR                       gh pr create --base dev --head <branche>
    · la supprimer si elle est périmée   git push origin --delete <branche>
    · la garder en la NOMMANT            EXCEPTIONS dans ${import.meta.url.split("/").pop()}`);
    if (erreurs.length > 0) for (const e of erreurs) console.error(`  - ${e}`);
    process.exit(1);
  }

  if (erreurs.length > 0) {
    console.error(`✗ branches sans PR — ${erreurs.length} problème(s) dans les exceptions :\n`);
    for (const e of erreurs) console.error(`  - ${e}`);
    process.exit(1);
  }

  const surveillees = noms.filter((n) => !BRANCHES_DE_REFERENCE.has(n));
  console.log(
    `✓ branches sans PR — ${branches.length} branche(s) listée(s), ${surveillees.length} surveillée(s), ` +
    `${Object.keys(EXCEPTIONS).length} exception(s) : toutes ont une PR (ou leur raison).`
  );
}

if (process.argv.includes("--autotest")) autotest();
else passe();
