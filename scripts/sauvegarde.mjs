#!/usr/bin/env node
/**
 * sauvegarde.mjs — LA SAUVEGARDE ET SA RESTAURATION (R73.4).
 * ==========================================================
 * Usage :
 *   node scripts/sauvegarde.mjs --verifier
 *   node scripts/sauvegarde.mjs --sauvegarder [--vers <dossier>]
 *   node scripts/sauvegarde.mjs --purger      [--jours 30]
 *   node scripts/sauvegarde.mjs --restaurer <archive> --base <nom> --je-confirme
 *
 * ── POURQUOI CE FICHIER EXISTE ──────────────────────────────────────────────
 * Mesuré le 18/12/2026 : **2 612 fichiers suivis par git**, et **aucune
 * occurrence** de `mongodump`, `mongorestore`, `point-in-time` ni `PITR` —
 * ni dans le code, ni dans la CI, ni dans un seul document. Un dépôt dont les
 * règles non négociables exigent des « migrations additives et réversibles »
 * n'avait **pas une ligne** sur la restauration de sa base.
 *
 * ⚠️ **ET CETTE MESURE NE DIT PAS « AUCUNE SAUVEGARDE N'EXISTE ».** Elle dit
 * que le DÉPÔT n'en parle pas. La base est sur Atlas (`mongodb+srv`), et Atlas
 * sauvegarde — ou non — **selon le palier du cluster**. Vérifié le 18/12/2026
 * sur la documentation officielle :
 *
 *   · **M0 (gratuit)** : sauvegarde **facturée** et en *private preview*
 *     (« might not be available for your cluster »), snapshot quotidien,
 *     **4 jours** de rétention. Et le cluster est **mis en pause après 30 jours
 *     d'inactivité**.
 *   · **Flex (M2/M5)** : snapshot quotidien, **8 jours**, **non désactivable**.
 *   · **Dédié (M10+)** : Cloud Backup par défaut ; la restauration **à
 *     l'instant près** n'existe QUE sur le dédié, en supplément.
 *
 * ⛔ **Le palier est une question pour le propriétaire** : elle se lit sur la
 * console Atlas, pas dans ce dépôt. *On ne conclut pas à une absence de
 * sauvegarde à partir d'une absence de code.* Ce script ne remplace donc pas
 * Atlas : il donne ce qu'aucun palier partagé ne donne — **une copie hors du
 * fournisseur** et, surtout, **une restauration qu'on a le droit de répéter**.
 *
 * ── CE QUE CE SCRIPT GARDE, ET QUI EST LA VRAIE VALEUR ──────────────────────
 * *Une sauvegarde qu'on n'a jamais restaurée n'est pas une sauvegarde, c'est
 * une intention.* Les trois refus ci-dessous valent plus que la copie :
 *   ① on ne restaure **jamais** sur la base d'origine ;
 *   ② on ne restaure **jamais** sans confirmation explicite ;
 *   ③ une archive n'est **jamais** écrite dans un dossier suivi par git.
 *
 * ⛔ **Le ③ n'est pas théorique, et le contrôle de CI ne l'attrape PAS.**
 * `Anti-fuite (fichiers sensibles)` est REQUIS, et son motif vise
 * `.env`, `secret`, `.pem`, `.key` — **une archive de la base entière passerait
 * sans un mot**. C'est pire qu'un secret : c'est TOUS les secrets, plus les
 * données personnelles de tous les membres.
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { resolve } from "node:path";

/* ════════════════════════════ LES RÈGLES, PURES ════════════════════════════
 * Exportées pour être éprouvées par `scripts/sauvegarde.test.mjs` SANS rien
 * exécuter : les gestes dangereux se vérifient par leur RÈGLE, jamais en les
 * jouant. Même forme que `@packages/outbox/retention` (R67, D158 1G) : la
 * décision est pure, l'effet est injecté.
 */

/** Le nom d'une archive : la base, l'instant en UTC, et rien d'ambigu. */
export function nomDeLArchive(base, date) {
  const horodatage = date.toISOString().replace(/[:.]/g, "-").replace(/-\d{3}Z$/, "Z");
  return `yamba-${base}-${horodatage}.archive.gz`;
}

/** La base nommée dans une URI MongoDB, ou `null` si elle n'en nomme aucune. */
export function baseDeLUri(uri) {
  if (typeof uri !== "string" || uri === "") return null;
  const apres = uri.split("://")[1];
  if (!apres) return null;
  const chemin = apres.split("/").slice(1).join("/");
  if (!chemin) return null;
  const nom = chemin.split("?")[0];
  return nom === "" ? null : nom;
}

/**
 * ⛔ LE REFUS QUI COMPTE : ON NE RESTAURE JAMAIS SUR LA BASE D'ORIGINE.
 *
 * Une restauration écrase. La lancer sur la base de production, c'est
 * remplacer les données VIVANTES par un instantané plus ancien — et perdre
 * tout ce qui s'est passé depuis, sans erreur et sans retour possible.
 *
 * *Le geste le plus destructeur du dépôt doit être le plus difficile à faire
 * par accident.* La cible doit donc être nommée explicitement ET différer de
 * la source, comparaison insensible à la casse (MongoDB distingue la casse des
 * bases, mais un opérateur pressé ne la distingue pas).
 */
export function restaurationEstPermise(uriSource, baseCible) {
  const source = baseDeLUri(uriSource);
  if (typeof baseCible !== "string" || baseCible.trim() === "") {
    return { permise: false, raison: "aucune base cible nommée : --base est obligatoire" };
  }
  if (source === null) {
    return { permise: false, raison: "l'URI de source ne nomme aucune base : refus par prudence" };
  }
  if (baseCible.trim().toLowerCase() === source.toLowerCase()) {
    return {
      permise: false,
      raison: `la cible « ${baseCible} » EST la base de source : une restauration écraserait les données vivantes`,
    };
  }
  return { permise: true, raison: "" };
}

/**
 * Les archives à purger : plus vieilles que la fenêtre de rétention.
 *
 * ⚠️ **La plus récente n'est JAMAIS purgée, même périmée.** Une rétention
 * appliquée bêtement sur un dépôt qu'on a cessé d'alimenter supprime la
 * dernière copie — *une règle de ménage ne doit pas pouvoir vider le placard.*
 */
export function archivesAPurger(archives, maintenant, joursDeRetention) {
  if (!Array.isArray(archives) || archives.length === 0) return [];
  if (!Number.isFinite(joursDeRetention) || joursDeRetention <= 0) return [];
  const triees = [...archives].sort((a, b) => b.modifieeLe - a.modifieeLe);
  const limite = maintenant - joursDeRetention * 86_400_000;
  return triees.slice(1).filter((a) => a.modifieeLe < limite).map((a) => a.nom);
}

/**
 * ⛔ UN DOSSIER DE SAUVEGARDE NE DOIT PAS ÊTRE SUIVI PAR GIT.
 *
 * Et le contrôle `Anti-fuite (fichiers sensibles)` **ne l'attraperait pas** :
 * son motif vise `.env`, `secret`, `.pem` et `.key`. Une archive de la base
 * entière est pourtant pire qu'un secret — c'est TOUS les secrets, plus les
 * données personnelles de tous les membres.
 */
export function dossierEstSur(chemin, racineDuDepot, lignesDuGitignore) {
  if (typeof chemin !== "string" || chemin.trim() === "") {
    return { sur: false, raison: "aucun dossier nommé" };
  }
  const absolu = resolve(chemin);
  const racine = resolve(racineDuDepot);
  if (!absolu.startsWith(racine + "/") && absolu !== racine) {
    return { sur: true, raison: "hors du dépôt" };
  }
  const relatif = absolu.slice(racine.length + 1);
  const premier = relatif.split("/")[0];
  const ignore = (lignesDuGitignore ?? [])
    .map((l) => l.trim())
    .filter((l) => l !== "" && !l.startsWith("#"))
    .some((l) => l.replace(/\/$/, "") === premier || l.replace(/\/$/, "") === relatif.replace(/\/$/, ""));
  return ignore
    ? { sur: true, raison: `dans le dépôt mais ignoré par git (« ${premier} »)` }
    : { sur: false, raison: `DANS le dépôt et NON ignoré : « ${relatif} » serait commité — et « Anti-fuite » ne vise que .env/.pem/.key` };
}

/* ═══════════════════════════════ LES EFFETS ════════════════════════════════ */

const OUTILS = ["mongodump", "mongorestore"];

/** Les outils absents du PATH. L'exécution est injectée pour rester éprouvable. */
export function outilsManquants(existe = (outil) => {
  try {
    execFileSync("command", ["-v", outil], { stdio: "ignore", shell: true });
    return true;
  } catch {
    return false;
  }
}) {
  return OUTILS.filter((o) => !existe(o));
}

function argument(nom, defaut = null) {
  const i = process.argv.indexOf(nom);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : defaut;
}

function main() {
  const racine = resolve(import.meta.dirname, "..");
  const uri = process.env.DATABASE_URL ?? "";
  const base = baseDeLUri(uri);
  const dossier = resolve(argument("--vers", resolve(racine, "sauvegardes")));

  if (process.argv.includes("--verifier")) {
    const manquants = outilsManquants();
    const gitignore = existsSync(resolve(racine, ".gitignore"))
      ? readFileSync(resolve(racine, ".gitignore"), "utf8").split("\n")
      : [];
    const emplacement = dossierEstSur(dossier, racine, gitignore);
    console.log(`DATABASE_URL          : ${uri === "" ? "⛔ ABSENT" : "présent"}`);
    console.log(`base nommée           : ${base ?? "⛔ aucune"}`);
    console.log(`outils MongoDB        : ${manquants.length === 0 ? "présents" : `⛔ absents — ${manquants.join(", ")}`}`);
    console.log(`dossier de sortie     : ${dossier}`);
    console.log(`                        ${emplacement.sur ? "✅" : "⛔"} ${emplacement.raison}`);
    if (manquants.length > 0) {
      console.log("");
      console.log("⛔ `mongodump` et `mongorestore` viennent de « MongoDB Database Tools »,");
      console.log("   qui ne sont PAS installés avec le serveur. Sans eux, ce script ne peut");
      console.log("   ni sauvegarder ni restaurer — et il le dit plutôt que d'échouer plus tard.");
    }
    console.log("");
    console.log("⚠️ Ce script ne dit RIEN de ce qu'Atlas sauvegarde déjà : cela dépend du");
    console.log("   PALIER du cluster, qui se lit sur la console Atlas. M0 n'a qu'une");
    console.log("   sauvegarde facturée en private preview (4 jours) ; Flex en a une");
    console.log("   non désactivable (8 jours) ; seul le dédié restaure à l'instant près.");
    process.exit(manquants.length === 0 && uri !== "" && emplacement.sur ? 0 : 1);
  }

  if (process.argv.includes("--sauvegarder")) {
    if (uri === "" || base === null) throw new Error("DATABASE_URL doit nommer une base");
    const manquants = outilsManquants();
    if (manquants.length > 0) throw new Error(`outils absents : ${manquants.join(", ")}`);
    const gitignore = readFileSync(resolve(racine, ".gitignore"), "utf8").split("\n");
    const emplacement = dossierEstSur(dossier, racine, gitignore);
    if (!emplacement.sur) throw new Error(`refus : ${emplacement.raison}`);
    mkdirSync(dossier, { recursive: true });
    const archive = resolve(dossier, nomDeLArchive(base, new Date()));
    execFileSync("mongodump", [`--uri=${uri}`, `--archive=${archive}`, "--gzip"], { stdio: "inherit" });
    console.log(`✅ archive écrite : ${archive}`);
    return;
  }

  if (process.argv.includes("--purger")) {
    const jours = Number(argument("--jours", "30"));
    if (!existsSync(dossier)) return console.log("rien à purger : le dossier n'existe pas");
    const archives = readdirSync(dossier)
      .filter((n) => n.endsWith(".archive.gz"))
      .map((n) => ({ nom: n, modifieeLe: statSync(resolve(dossier, n)).mtimeMs }));
    const aPurger = archivesAPurger(archives, Date.now(), jours);
    for (const n of aPurger) rmSync(resolve(dossier, n));
    console.log(`✅ ${aPurger.length} archive(s) purgée(s), ${archives.length - aPurger.length} conservée(s)`);
    return;
  }

  if (process.argv.includes("--restaurer")) {
    const i = process.argv.indexOf("--restaurer");
    const archive = process.argv[i + 1];
    const cible = argument("--base");
    const verdict = restaurationEstPermise(uri, cible ?? "");
    if (!verdict.permise) throw new Error(`⛔ restauration refusée : ${verdict.raison}`);
    if (!process.argv.includes("--je-confirme")) {
      throw new Error("⛔ restauration refusée : --je-confirme est obligatoire (ce geste ÉCRASE la base cible)");
    }
    if (!archive || !existsSync(archive)) throw new Error(`archive introuvable : ${archive}`);
    execFileSync(
      "mongorestore",
      [`--uri=${uri}`, `--archive=${archive}`, "--gzip", `--nsFrom=${baseDeLUri(uri)}.*`, `--nsTo=${cible}.*`, "--drop"],
      { stdio: "inherit" }
    );
    console.log(`✅ restauré dans « ${cible} » — la base de source n'a PAS été touchée`);
    return;
  }

  console.log("usage : --verifier | --sauvegarder | --purger [--jours N] | --restaurer <archive> --base <nom> --je-confirme");
  process.exit(1);
}

if (process.argv[1] && process.argv[1].endsWith("sauvegarde.mjs")) main();
