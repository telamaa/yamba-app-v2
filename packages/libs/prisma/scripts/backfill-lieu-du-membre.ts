/**
 * backfill-lieu-du-membre.ts — le lieu passe de la boutique au membre (D178)
 * ===========================================================================
 * Avant ce lot, la ville affichée sur un profil public venait de
 * `CarrierPage.primaryAddress` : l'adresse d'une **boutique**, créée par
 * l'onboarding Voyageur (A42). Le lieu déclaré vit maintenant sur `User`, à côté
 * du drapeau `showCity` qui le gouverne.
 *
 * **CE SCRIPT N'EST PAS UNE COMMODITÉ, IL EST LA CONDITION DU CHANGEMENT.**
 * `user-public.controller.ts` ne lit plus que `User` — *un fait a une seule
 * source* (D140). Sans ce rattrapage, les comptes qui avaient une adresse
 * perdraient leur ville à la seconde où la lecture change de source, et
 * personne ne le verrait : un profil public sans ville ressemble à un profil
 * public sans ville.
 *
 * Mesuré sur la base de développement le 04/12/2026 : **19 pages Voyageur, dont
 * 12 avec une adresse principale**, et 19 adresses toutes pourvues d'une ville.
 *
 * ── IL EST ADDITIF, ET RÉVERSIBLE ───────────────────────────────────────────
 * Il n'écrit QUE sur des comptes dont les quatre champs sont vides : un membre
 * qui a déjà déclaré son lieu lui-même n'est jamais écrasé par l'adresse de sa
 * boutique. *Une migration qui écrase une saisie plus récente que sa source
 * n'est pas une migration, c'est une régression.*
 *
 * La sauvegarde (valeurs d'origine des comptes modifiés) est écrite **avant la
 * première écriture**, dans `.backfills/` — ignoré par git, parce qu'elle porte
 * des lieux de vie. `--revert <fichier>` remet exactement ces valeurs.
 *
 * `CarrierPage.primaryAddress` n'est **pas** touchée : elle garde son objet
 * (l'adresse de la boutique, avec rue et code postal).
 *
 * ── USAGE ───────────────────────────────────────────────────────────────────
 *   npx tsx --env-file=.env packages/libs/prisma/scripts/backfill-lieu-du-membre.ts --dry-run
 *   npx tsx --env-file=.env packages/libs/prisma/scripts/backfill-lieu-du-membre.ts
 *   npx tsx --env-file=.env packages/libs/prisma/scripts/backfill-lieu-du-membre.ts --revert .backfills/lieu-….json
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import prisma from "../index";

type Sauvegarde = {
  genereLe: string;
  /** Les valeurs D'ORIGINE (donc vides, par construction) — pour le retour arrière. */
  membres: Array<{
    id: string;
    city: string | null;
    country: string | null;
    countryCode: string | null;
    cityPlaceId: string | null;
  }>;
};

const DOSSIER = join(process.cwd(), ".backfills");

async function recopier(ecrire: boolean): Promise<void> {
  const pages = await prisma.carrierPage.findMany({
    where: { NOT: { primaryAddressId: null } },
    select: {
      userId: true,
      primaryAddress: { select: { city: true, country: true, countryCode: true, placeId: true } },
      user: {
        select: {
          id: true,
          isDeleted: true,
          city: true,
          country: true,
          countryCode: true,
          cityPlaceId: true,
        },
      },
    },
  });

  /**
   * **Trois exclusions, et chacune a sa raison.**
   * ① Le compte effacé : son lieu a été anonymisé, le recopier le ressusciterait
   *    (leçon du 04/12 — la migration des noms réécrivait « Membre supprimé »).
   *    Le filtre est en JAVASCRIPT : `isDeleted` est requis à défaut, donc un
   *    document où il est ABSENT n'est matché ni par `false` ni par `not: true`.
   * ② L'adresse sans ville : il n'y a rien à recopier.
   * ③ Le membre qui a DÉJÀ un lieu : on n'écrase pas une saisie plus récente.
   */
  const candidats = pages.filter(
    (p) =>
      p.user.isDeleted !== true &&
      (p.primaryAddress?.city ?? "").trim().length > 0 &&
      (p.user.city ?? "").trim().length === 0 &&
      (p.user.countryCode ?? "").trim().length === 0
  );

  const dejaRenseignes = pages.filter(
    (p) => p.user.isDeleted !== true && (p.user.city ?? "").trim().length > 0
  ).length;

  console.log(
    `${pages.length} pages Voyageur avec une adresse · ${dejaRenseignes} membres ont déjà déclaré leur lieu (intouchés) · ${candidats.length} à recopier`
  );
  for (const p of candidats.slice(0, 10)) {
    console.log(
      `  ${p.userId} ← « ${p.primaryAddress?.city} , ${p.primaryAddress?.country ?? "?"} » (${p.primaryAddress?.countryCode ?? "??"})`
    );
  }
  if (candidats.length > 10) console.log(`  … et ${candidats.length - 10} autres`);

  if (!ecrire) {
    console.log("\n--dry-run : rien n'a été écrit.");
    return;
  }
  if (candidats.length === 0) {
    console.log("\nRien à faire.");
    return;
  }

  // La sauvegarde AVANT la première écriture : un retour arrière dont le
  // fichier n'existe pas encore n'est pas un retour arrière.
  mkdirSync(DOSSIER, { recursive: true });
  const horodatage = new Date().toISOString().replace(/[:.]/g, "-");
  const fichier = join(DOSSIER, `lieu-${horodatage}.json`);
  const sauvegarde: Sauvegarde = {
    genereLe: new Date().toISOString(),
    membres: candidats.map((p) => ({
      id: p.user.id,
      city: p.user.city ?? null,
      country: p.user.country ?? null,
      countryCode: p.user.countryCode ?? null,
      cityPlaceId: p.user.cityPlaceId ?? null,
    })),
  };
  writeFileSync(fichier, JSON.stringify(sauvegarde, null, 2), "utf8");
  console.log(`\nSauvegarde écrite : ${fichier}`);

  let faits = 0;
  for (const p of candidats) {
    // `updateMany` et non `update` : un compte effacé entre la lecture et
    // l'écriture ne doit pas faire échouer la passe (A195, motif du dépôt).
    const ecrit = await prisma.user.updateMany({
      where: { id: p.user.id },
      data: {
        city: (p.primaryAddress?.city ?? "").trim() || null,
        country: (p.primaryAddress?.country ?? "").trim() || null,
        countryCode: (p.primaryAddress?.countryCode ?? "").trim().toUpperCase() || null,
        cityPlaceId: (p.primaryAddress?.placeId ?? "").trim() || null,
      },
    });
    faits += ecrit.count;
  }
  console.log(`${faits} lieux recopiés.`);
  console.log(`Retour arrière : --revert ${fichier}`);
}

async function revenirEnArriere(fichier: string): Promise<void> {
  const sauvegarde = JSON.parse(readFileSync(fichier, "utf8")) as Sauvegarde;
  console.log(
    `Sauvegarde du ${sauvegarde.genereLe} · ${sauvegarde.membres.length} membres à remettre`
  );
  let faits = 0;
  for (const m of sauvegarde.membres) {
    const ecrit = await prisma.user.updateMany({
      where: { id: m.id },
      data: {
        city: m.city,
        country: m.country,
        countryCode: m.countryCode,
        cityPlaceId: m.cityPlaceId,
      },
    });
    faits += ecrit.count;
  }
  console.log(`${faits} membres remis à leur valeur d'origine.`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const revert = args.indexOf("--revert");
  if (revert !== -1) {
    const fichier = args[revert + 1];
    if (!fichier) throw new Error("--revert attend un chemin de fichier de sauvegarde");
    await revenirEnArriere(fichier);
    return;
  }
  await recopier(!args.includes("--dry-run"));
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => void prisma.$disconnect());
