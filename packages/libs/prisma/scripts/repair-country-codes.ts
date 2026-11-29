/**
 * repair-country-codes.ts — remplir le code pays des trajets (D140 1C).
 * =======================================================================
 * `Trip` stockait le pays DEUX FOIS, nom et code, tous deux optionnels.
 * Mesuré le 29/11 sur 45 trajets vivants : 12 avaient les deux, 17 le nom
 * seul, 13 le code seul, 3 aucun — et chaque front lisait une colonne
 * différente, donc chacun était aveugle sur un sous-ensemble différent.
 *
 * Ce script utilise **la même règle que le chemin d'écriture**
 * (`apps/trip-service/src/lib/country-code.ts`). Deux implémentations
 * divergeraient, et c'est exactement la dette que D110 a payée cinquante et
 * une fois — un `updateMany` écrit à la main dans un coin en serait une.
 *
 *   npx tsx --env-file=.env packages/libs/prisma/scripts/repair-country-codes.ts
 *   npx tsx --env-file=.env packages/libs/prisma/scripts/repair-country-codes.ts --apply
 *
 * SANS `--apply`, il ne touche à rien : il compte et il nomme ce qu'il ne sait
 * pas résoudre. Une réparation qui s'exécute par défaut est une réparation
 * qu'on lance par accident.
 */
import prisma from "../index";
import { codePaysDepuisLeNom } from "../../country/src/index";

type Cote = "origin" | "destination";
const COTES: readonly Cote[] = ["origin", "destination"];

async function main() {
  const appliquer = process.argv.includes("--apply");

  const trajets = await prisma.trip.findMany({
    select: {
      id: true,
      originCity: true,
      originCountry: true,
      originCountryCode: true,
      destinationCity: true,
      destinationCountry: true,
      destinationCountryCode: true,
    },
  });

  let dejaComplets = 0;
  let reparables = 0;
  let repares = 0;
  const irresolus: { id: string; cote: Cote; nom: string | null; ville: string | null }[] = [];

  for (const trajet of trajets) {
    const patch: Record<string, string> = {};
    let manquant = false;

    for (const cote of COTES) {
      const code = trajet[`${cote}CountryCode` as const];
      if (code) continue;
      manquant = true;
      const deduit = codePaysDepuisLeNom(trajet[`${cote}Country` as const]);
      if (deduit) patch[`${cote}CountryCode`] = deduit;
      else irresolus.push({ id: trajet.id, cote, nom: trajet[`${cote}Country` as const], ville: trajet[`${cote}City` as const] });
    }

    if (!manquant) {
      dejaComplets += 1;
      continue;
    }
    if (Object.keys(patch).length === 0) continue;
    reparables += 1;
    if (appliquer) {
      await prisma.trip.update({ where: { id: trajet.id }, data: patch });
      repares += 1;
    }
  }

  console.log(`trajets examinés      : ${trajets.length}`);
  console.log(`déjà complets         : ${dejaComplets}`);
  console.log(`réparables            : ${reparables}${appliquer ? ` (réparés : ${repares})` : " — relancer avec --apply"}`);
  console.log(`côtés IRRÉSOLUS       : ${irresolus.length}`);
  for (const ligne of irresolus.slice(0, 20)) {
    // On NOMME ce qu'on ne sait pas résoudre : soit le nom manque (il faudra
    // le demander au Voyageur), soit il mérite un alias dans
    // `ALIAS_DE_PAYS` — ce qui est une DÉCISION, pas une règle mécanisable.
    console.log(`  ${ligne.id} ${ligne.cote} ville=${JSON.stringify(ligne.ville)} nom=${JSON.stringify(ligne.nom)}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
