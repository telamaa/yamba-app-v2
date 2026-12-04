/**
 * backfill-nom-mis-en-forme.ts — mettre en forme les noms déjà stockés (D172)
 * ============================================================================
 * D172 met les noms en forme **à l'écriture**. Les comptes créés avant restent
 * donc tels qu'ils ont été saisis — « enrique », « jean-pierre » — et aucun
 * affichage ne les corrigera, puisque la correction a été placée à la frontière
 * et non dans les 487 sites de lecture.
 *
 * Ce script les rattrape.
 *
 * ── IL EST RÉVERSIBLE, ET C'EST UNE EXIGENCE, PAS UN CONFORT ────────────────
 * Avant d'écrire, il enregistre **la valeur d'origine de chaque document
 * modifié** dans un fichier JSON horodaté. `--revert <fichier>` remet
 * exactement ces valeurs. *Une migration sans retour arrière est un pari sur le
 * fait qu'on ne s'est pas trompé* — et ce script touche la donnée la plus
 * personnelle du produit.
 *
 * Le fichier de sauvegarde porte des noms de personnes : il est écrit dans
 * `.backfills/` (ignoré par git) et ne doit jamais être commité.
 *
 * ── CE QU'IL NE PEUT PAS ABÎMER ─────────────────────────────────────────────
 * `nomMisEnForme` ne met **jamais** rien en minuscule, ne retire aucun
 * caractère et est **idempotente** (une fiche l'épingle). Rejouer le script est
 * donc sans effet, et le pire qu'il puisse faire est d'ajouter une capitale là
 * où le membre en voulait une. *C'est précisément ce qui rend ce rattrapage
 * acceptable sur des noms de personnes.*
 *
 * ── USAGE ───────────────────────────────────────────────────────────────────
 *   npx tsx --env-file=.env packages/libs/prisma/scripts/backfill-nom-mis-en-forme.ts --dry-run
 *   npx tsx --env-file=.env packages/libs/prisma/scripts/backfill-nom-mis-en-forme.ts
 *   npx tsx --env-file=.env packages/libs/prisma/scripts/backfill-nom-mis-en-forme.ts --revert .backfills/noms-2026-12-04T...json
 *
 * **`--dry-run` est le mode par défaut recommandé pour la première passe** : il
 * compte et montre dix exemples sans rien écrire.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import prisma from "../index";
import { nomMisEnForme } from "../../noms/src/index";

type Sauvegarde = {
  genereLe: string;
  /** Les valeurs D'ORIGINE, pour le retour arrière. */
  utilisateurs: Array<{ id: string; firstName: string; lastName: string }>;
};

const DOSSIER = join(process.cwd(), ".backfills");

async function compterEtMettreEnForme(ecrire: boolean): Promise<void> {
  const tous = await prisma.user.findMany({
    select: { id: true, firstName: true, lastName: true, isDeleted: true },
  });

  /**
   * **LES COMPTES EFFACÉS SONT ÉCARTÉS, et c'est un défaut trouvé au premier
   * passage à blanc.** L'effacement RGPD (D63) écrit « Membre supprimé » dans
   * `firstName` : *ce n'est pas un nom, c'est un libellé technique*, et la mise
   * en forme en faisait « Membre Supprimé » — qui se lit comme un nom de
   * personne. **Mesuré le 04/12/2026 : 25 des 46 comptes que ce script voulait
   * toucher étaient des comptes effacés**, soit plus de la moitié.
   *
   * *Une migration qui met en forme des noms doit d'abord se demander ce qui
   * est un nom.* Et une valeur produite par l'effacement n'a qu'un auteur
   * légitime : `privacy.service.ts`.
   *
   * **Le filtre est en JAVASCRIPT et non dans le `where`**, et c'est le piège
   * Mongo nommé par `CLAUDE.md` : `isDeleted` est un champ REQUIS à défaut, donc
   * un document où il est ABSENT n'est matché par aucun filtre — `false` et
   * `not: true` le manqueraient tous les deux. `!== true` traite absent, `null`
   * et `false` de la même façon : *pas effacé.* C'est exactement ce que fait
   * déjà `trip-notifications.service.ts` pour la même raison.
   */
  const vivants = tous.filter((u) => u.isDeleted !== true);
  const effaces = tous.length - vivants.length;

  const aChanger = vivants.filter(
    (u) => nomMisEnForme(u.firstName) !== u.firstName || nomMisEnForme(u.lastName) !== u.lastName
  );

  console.log(
    `${tous.length} comptes lus · ${effaces} effacés (écartés) · ${aChanger.length} à mettre en forme`
  );
  for (const u of aChanger.slice(0, 10)) {
    console.log(
      `  « ${u.firstName} ${u.lastName} » → « ${nomMisEnForme(u.firstName)} ${nomMisEnForme(u.lastName)} »`
    );
  }
  if (aChanger.length > 10) console.log(`  … et ${aChanger.length - 10} autres`);

  if (!ecrire) {
    console.log("\n--dry-run : rien n'a été écrit.");
    return;
  }
  if (aChanger.length === 0) {
    console.log("\nRien à faire.");
    return;
  }

  // **La sauvegarde est écrite AVANT la première écriture.** Un retour arrière
  // dont le fichier n'existe pas encore n'est pas un retour arrière.
  mkdirSync(DOSSIER, { recursive: true });
  const horodatage = new Date().toISOString().replace(/[:.]/g, "-");
  const fichier = join(DOSSIER, `noms-${horodatage}.json`);
  const sauvegarde: Sauvegarde = {
    genereLe: new Date().toISOString(),
    utilisateurs: aChanger.map((u) => ({
      id: u.id,
      firstName: u.firstName,
      lastName: u.lastName,
    })),
  };
  writeFileSync(fichier, JSON.stringify(sauvegarde, null, 2), "utf8");
  console.log(`\nSauvegarde écrite : ${fichier}`);

  let faits = 0;
  for (const u of aChanger) {
    // `updateMany` et non `update` : un compte effacé entre la lecture et
    // l'écriture ne doit pas faire échouer la passe (A195, le motif du dépôt).
    const ecrit = await prisma.user.updateMany({
      where: { id: u.id },
      data: { firstName: nomMisEnForme(u.firstName), lastName: nomMisEnForme(u.lastName) },
    });
    faits += ecrit.count;
  }
  console.log(`${faits} comptes mis en forme.`);
  console.log(`Retour arrière : --revert ${fichier}`);
}

async function revenirEnArriere(fichier: string): Promise<void> {
  const sauvegarde = JSON.parse(readFileSync(fichier, "utf8")) as Sauvegarde;
  console.log(
    `Sauvegarde du ${sauvegarde.genereLe} · ${sauvegarde.utilisateurs.length} comptes à remettre`
  );
  let faits = 0;
  for (const u of sauvegarde.utilisateurs) {
    const ecrit = await prisma.user.updateMany({
      where: { id: u.id },
      data: { firstName: u.firstName, lastName: u.lastName },
    });
    faits += ecrit.count;
  }
  console.log(`${faits} comptes remis à leur valeur d'origine.`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const revert = args.indexOf("--revert");
  if (revert !== -1) {
    const fichier = args[revert + 1];
    if (!fichier) {
      console.error("--revert attend le chemin du fichier de sauvegarde.");
      process.exit(1);
    }
    await revenirEnArriere(fichier);
    return;
  }
  await compterEtMettreEnForme(!args.includes("--dry-run"));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => void prisma.$disconnect());
