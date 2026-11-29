/**
 * pays-une-seule-source.spec.ts — le pays vient du CODE, des deux côtés (D140).
 * ===============================================================================
 * Ce que ces fiches tiennent, en lisant les DEUX fronts (`readFileSync`,
 * jamais un import : D93) :
 *   ① le repli sur le nom stocké a disparu des deux fiches de trajet ;
 *   ② le serveur GARANTIT le code — la règle d'écriture existe et elle est
 *     appelée aux deux portes (création et mise à jour) ;
 *   ③ on ne publie pas un trajet dont on ne sait pas dire le pays ;
 *   ④ la réparation partage la règle d'écriture : une seule implémentation.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const MOBILE = resolve(__dirname, '../..');
const DEPOT = resolve(MOBILE, '../..');
const lire = (chemin: string) => readFileSync(join(DEPOT, chemin), 'utf8');

const FICHE_MOBILE = 'apps/mobile/src/app/trip/[id].tsx';
const FICHE_SITE = 'apps/user-ui/src/components/trips/detail/ItineraryCard.tsx';

describe('D140 ① — le repli sur le nom stocké a disparu des deux fronts', () => {
  it('le téléphone ne lit plus `lieu.country`', () => {
    // D139 1A l'avait posé en annonçant sa disparition avec la réparation des
    // données. Un repli que la donnée rend inatteignable est du code mort qui
    // ressemble à un filet.
    const code = lire(FICHE_MOBILE);
    expect(code).toContain('return countryName(lieu.countryCode, locale);');
    expect(code).not.toContain('?? lieu.country');
  });

  it('le site ne passe plus de 3ᵉ argument à `countryName`', () => {
    const code = lire(FICHE_SITE);
    expect(code).toContain('countryName(trip.origin.countryCode, locale)');
    expect(code).not.toContain('locale, trip.origin.country)');
  });

  it('et le bloc mort du site a été SUPPRIMÉ, pas décommenté', () => {
    // 65 lignes en commentaire qui lisaient le mauvais champ : du code mort
    // qui ressemble à une fonctionnalité en attente est une dette qui ne se
    // déclare pas.
    const code = lire(FICHE_SITE);
    expect(code).not.toContain('Timeline style BlaBlaCar');
    expect(code).not.toContain('{/*      {trip.origin.country}*/}');
  });
});

describe('D140 ② — le serveur garantit le code', () => {
  const schema = () => lire('apps/trip-service/src/schemas/trip.schema.ts');
  const controleur = () => lire('apps/trip-service/src/controllers/trip.controller.ts');

  it('la règle d’écriture existe, et elle est pure', () => {
    expect(schema()).toContain('export function completerLesCodesPays');
  });

  it('elle est appelée aux DEUX portes : création et mise à jour', () => {
    const code = controleur();
    // Création : `const data = …` ; mise à jour : `const { publish, ...data } = …`.
    // Une seule des deux laisserait une porte ouverte, et c'est précisément
    // par là que les 17 trajets sans code sont entrés.
    expect(code).toContain('const data = completerLesCodesPays(parsed.data)');
    expect(code).toContain('const { publish, ...data } = completerLesCodesPays(parsed.data)');
  });

  it('la règle vit dans un PAQUET, parce que deux appelants la partagent', () => {
    // La laisser dans `apps/trip-service/src/lib/` faisait traverser une
    // frontière de projet au script de réparation, et `tsc` l'a dit sans
    // ambiguïté (TS6307). **La frontière n'était pas un obstacle : elle
    // disait où le code devait vivre.**
    expect(lire('tsconfig.base.json')).toContain('"@packages/country"');
    expect(lire('apps/trip-service/webpack.config.js')).toContain('@packages/country');
  });

  it('un code présent n’est jamais écrasé par un nom', () => {
    expect(lire('packages/libs/country/src/index.ts')).toContain('if (code && /^[A-Z]{2}$/.test(code)) return code;');
  });
});

describe('D140 ③ — on ne publie pas un trajet dont on ne sait pas dire le pays', () => {
  it('la porte existe et porte son code de refus', () => {
    const code = lire('apps/trip-service/src/controllers/trip.controller.ts');
    expect(code).toContain('PUBLISH_COUNTRY_REQUIRED');
  });

  it('et elle ne bloque QUE l’ignorance réelle : la déduction tourne d’abord', () => {
    // Un membre qui a tapé « Brazzaville » sans passer par Places reste
    // publiable — le refus ne tombe que si ni le code ni un nom reconnaissable
    // n'existent.
    const code = lire('apps/trip-service/src/controllers/trip.controller.ts');
    expect(code).toContain('codePaysAEcrire({ code: trip.originCountryCode, nom: trip.originCountry })');
  });
});

describe('D140 ④ — réparation et écriture partagent la règle', () => {
  it('le script importe la même fonction, il ne la recopie pas', () => {
    const script = lire('packages/libs/prisma/scripts/repair-country-codes.ts');
    expect(script).toContain('country-code');
    expect(script).toContain('codePaysDepuisLeNom');
    // Aucune table de pays recopiée dans le script (D110).
    expect(script).not.toMatch(/"FR"|"CG"|"CI"/);
  });

  it('et il ne touche à rien sans `--apply`', () => {
    // Une réparation qui s'exécute par défaut est une réparation qu'on lance
    // par accident.
    const script = lire('packages/libs/prisma/scripts/repair-country-codes.ts');
    expect(script).toContain("process.argv.includes(\"--apply\")");
    expect(script).toContain('if (appliquer)');
  });

  it('il NOMME ce qu’il ne sait pas résoudre', () => {
    // Un nom inconnu mérite un alias — c'est une DÉCISION humaine, pas une
    // règle mécanisable. Le script la demande, il ne la prend pas.
    expect(lire('packages/libs/prisma/scripts/repair-country-codes.ts')).toContain('irresolus');
  });
});
