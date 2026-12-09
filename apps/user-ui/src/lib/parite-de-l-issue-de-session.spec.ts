/**
 * parite-de-l-issue-de-session.spec.ts — **R18.4** : les deux fronts disent la même chose
 * ========================================================================================
 * La règle « un silence n'est pas une réponse » vit en **deux copies**, une par
 * front, parce qu'*un `import` à travers une frontière de projet est une
 * dépendance de construction* (D93). Le dépôt duplique déjà ainsi
 * `parcel-weight.ts`, `search-facets.ts`, `pricing-example.ts` et
 * `adresse-saisie.ts` — **toujours avec une fiche qui compare**.
 *
 * ── CE QUE CETTE FICHE COMPARE, ET CE QU'ELLE NE COMPARE PAS ────────────────
 * Elle **ne** compare pas les fichiers à l'octet : ils diffèrent légitimement —
 * le site doit reconnaître la forme d'erreur d'axios (`error.response.status`),
 * le téléphone la forme plate, et leurs fonctions ne portent pas les mêmes noms
 * parce qu'elles ne décident pas de la même conséquence.
 *
 * Elle compare **les valeurs qui doivent coïncider** et **les décisions sur une
 * même entrée**. *Comparer des sorties n'attrape que les cas qu'on a pensé à
 * écrire* (A224 lot 3) — alors on balaie une table de cas, y compris ceux que
 * personne n'écrirait à la main.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  REFUS_DU_SERVEUR as REFUS_DU_SITE,
  estUnRefusDuServeur as refusVuParLeSite,
} from './issue-de-la-session';

const MOBILE = resolve(__dirname, '../../..', 'mobile');

describe('R18.4 — la liste des refus est la MÊME sur les deux fronts', () => {
  it('le téléphone déclare exactement les mêmes codes', () => {
    /**
     * Lu au `readFileSync` et non par un `import` : le module du téléphone est
     * dans un autre projet Nx, et l'importer ferait dépendre `test` du `build`
     * de l'autre (D93, mesuré à 53 s).
     */
    const source = readFileSync(join(MOBILE, 'src/lib/issue-de-la-session.ts'), 'utf8');
    const debut = source.indexOf('export const REFUS_DU_SERVEUR');
    expect(debut).toBeGreaterThanOrEqual(0); // la tranche prouve ses bornes (D98)
    const fin = source.indexOf(';', debut);
    expect(fin).toBeGreaterThan(debut);
    const codes = [...source.slice(debut, fin).matchAll(/\d+/g)].map((m) => Number(m[0]));
    expect(codes.length).toBeGreaterThan(0);
    expect(codes.sort()).toEqual([...REFUS_DU_SITE].sort());
  });
});

describe('R18.4 — sur une même entrée, les deux fronts décident pareil', () => {
  /**
   * La table des cas est **partagée**, et elle contient ce qu'on n'écrirait pas
   * spontanément : un `status` en chaîne, un objet vide, une primitive, un 0.
   */
  const CAS: readonly { nom: string; statut: number | string | null }[] = [
    { nom: 'refus 401', statut: 401 },
    { nom: 'refus 403', statut: 403 },
    { nom: 'silence 500', statut: 500 },
    { nom: 'silence 502', statut: 502 },
    { nom: 'silence 503', statut: 503 },
    { nom: 'silence 429', statut: 429 },
    { nom: 'silence 0 (requête abandonnée)', statut: 0 },
    { nom: 'autre refus apparent 400', statut: 400 },
    { nom: 'statut en chaîne', statut: '401' },
    { nom: 'aucun statut', statut: null },
  ];

  /**
   * La décision du téléphone, rejouée ici d'après sa SOURCE : on lit sa liste de
   * refus plutôt que de la recopier, de sorte qu'un changement de son côté
   * fasse rougir cette fiche.
   */
  const refusVuParLeTelephone = (() => {
    const source = readFileSync(join(MOBILE, 'src/lib/issue-de-la-session.ts'), 'utf8');
    const debut = source.indexOf('export const REFUS_DU_SERVEUR');
    const codes = [...source.slice(debut, source.indexOf(';', debut)).matchAll(/\d+/g)].map((m) => Number(m[0]));
    return (statut: number | string | null) => typeof statut === 'number' && codes.includes(statut);
  })();

  it.each(CAS)('$nom : même verdict des deux côtés', ({ statut }) => {
    const erreurDuSite =
      statut === null ? new Error('sans statut') : Object.assign(new Error('x'), { response: { status: statut } });
    expect(refusVuParLeSite(erreurDuSite)).toBe(refusVuParLeTelephone(statut));
  });

  it('et la table des cas couvre les deux familles, sinon elle ne compare rien', () => {
    // Une table qui ne contiendrait que des refus, ou que des silences, serait
    // verte en ne distinguant rien.
    const refus = CAS.filter((c) => refusVuParLeTelephone(c.statut));
    expect(refus.length).toBeGreaterThanOrEqual(2);
    expect(CAS.length - refus.length).toBeGreaterThanOrEqual(5);
  });
});
