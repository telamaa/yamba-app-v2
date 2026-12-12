/**
 * trip-local-dates.spec.ts — la date locale d'un trajet (D111 quinquies).
 * ========================================================================
 * Le défaut, trouvé en confrontant « Mes trajets » à la VRAIE base de
 * recette : `departureDateLocal` est optionnel, et le serveur ne le calcule
 * jamais (`data.departureDateLocal ?? null`) — seul un formulaire de
 * création l'écrit. Trois trajets sur cinq ne l'avaient pas, dont deux
 * PUBLIÉS et trouvables en recherche ; l'écran annonçait « Date à choisir »
 * sur des trajets qui ont une date de départ.
 *
 * Le dépôt avait déjà la correction — `ANO-WEB-41`, côté site, dont
 * l'en-tête nommait même « futur client mobile » comme cause. C'est la
 * leçon d'A224 lot 4 : quand on corrige une classe de défaut, la première
 * question n'est pas « comment » mais « où est-ce déjà corrigé ».
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  localDateTime,
  withLocalDates,
  withLocalDatesInList,
  type TripDatesLike,
} from '@/lib/trip-local-dates';

const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');

describe('① la conversion est EXACTE, parce qu’elle a le fuseau', () => {
  it('rend le jour et l’heure du LIEU, pas ceux de l’appareil', () => {
    // 07:18 UTC un 23 novembre, c'est 08:18 à Paris (CET, UTC+1 en hiver).
    expect(localDateTime('2026-11-23T07:18:42.842Z', 'Europe/Paris')).toEqual({
      date: '2026-11-23',
      time: '08:18',
    });
    // Le même instant, à Brazzaville (WAT, UTC+1 toute l'année).
    expect(localDateTime('2026-11-23T07:18:42.842Z', 'Africa/Brazzaville')).toEqual({
      date: '2026-11-23',
      time: '08:18',
    });
    // Et à Dubaï (UTC+4) : même instant, autre heure.
    expect(localDateTime('2026-11-23T07:18:42.842Z', 'Asia/Dubai')).toEqual({
      date: '2026-11-23',
      time: '11:18',
    });
  });

  it('change de JOUR quand le fuseau le commande — c’est tout l’enjeu', () => {
    // 23:30 UTC le 24, c'est déjà le 25 à Dubaï. Déduire le jour SANS le
    // fuseau se tromperait d'une journée ici, et c'est exactement pourquoi
    // D111 quater 2C refuse la déduction pour PUBLIER. Avec le fuseau, la
    // conversion n'est plus une devinette.
    expect(localDateTime('2026-11-24T23:30:00.000Z', 'Asia/Dubai')).toEqual({
      date: '2026-11-25',
      time: '03:30',
    });
    expect(localDateTime('2026-11-24T23:30:00.000Z', 'Europe/Paris')).toEqual({
      date: '2026-11-25',
      time: '00:30',
    });
  });

  it('écrit l’heure sur 24 h, jamais « 11:18 PM »', () => {
    // `hourCycle: 'h23'` : ces chaînes sont du STOCKAGE, relu par des écrans
    // qui les formatent ensuite dans la langue du lecteur (D108).
    expect(localDateTime('2026-11-23T22:05:00.000Z', 'Europe/Paris')?.time).toBe('23:05');
    expect(localDateTime('2026-11-23T00:05:00.000Z', 'Europe/Paris')?.time).toBe('01:05');
  });

  it('accepte un objet Date aussi bien qu’une chaîne', () => {
    const attendu = { date: '2026-11-23', time: '08:18' };
    expect(localDateTime(new Date('2026-11-23T07:18:42.842Z'), 'Europe/Paris')).toEqual(attendu);
  });
});

describe('② elle se tait plutôt que d’inventer', () => {
  it('sans instant, rien', () => {
    expect(localDateTime(null, 'Europe/Paris')).toBeNull();
    expect(localDateTime(undefined, 'Europe/Paris')).toBeNull();
    expect(localDateTime('', 'Europe/Paris')).toBeNull();
  });

  it('un instant illisible rend `null`, il ne rend pas « NaN »', () => {
    // La famille de défauts d'A224 lots 3 et 4 : toute comparaison avec NaN
    // est fausse, donc une cascade de `if` laisse passer la valeur jusqu'au
    // dernier `return` sans qu'aucune condition l'ait choisie.
    expect(localDateTime('pas une date', 'Europe/Paris')).toBeNull();
    expect(localDateTime(new Date('nawak'), 'Europe/Paris')).toBeNull();
  });

  it('un fuseau inconnu du moteur ne fait pas tomber l’écran', () => {
    // Repli sur le fuseau de l'appareil : une date approchée d'une heure
    // vaut mieux que « 1 janv. 1970 », qui est le défaut que ce fichier
    // existe pour tuer. On épingle la FORME, pas la valeur — elle dépend du
    // fuseau de la machine qui joue la fiche.
    const sortie = localDateTime('2026-11-23T07:18:42.842Z', 'Mars/Olympus_Mons');
    expect(sortie).not.toBeNull();
    expect(sortie?.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(sortie?.time).toMatch(/^\d{2}:\d{2}$/);
  });
});

describe('③ ce que le Voyageur a SAISI garde la priorité', () => {
  const trajet = {
    departureDateLocal: '2026-11-25',
    departureTimeLocal: '21:00',
    departureAt: '2026-11-25T20:00:00.000Z',
    originTimezone: 'Europe/Paris',
  };

  it('les chaînes existantes ne sont jamais réécrites', () => {
    expect(withLocalDates(trajet)).toEqual(trajet);
  });

  it('les chaînes absentes sont comblées', () => {
    const comble = withLocalDates({
      departureAt: '2026-11-18T07:18:42.842Z',
      originTimezone: 'Europe/Paris',
      arrivalAt: '2026-11-18T14:00:00.000Z',
      destinationTimezone: 'Africa/Brazzaville',
    });
    expect(comble.departureDateLocal).toBe('2026-11-18');
    expect(comble.departureTimeLocal).toBe('08:18');
    expect(comble.arrivalDateLocal).toBe('2026-11-18');
    expect(comble.arrivalTimeLocal).toBe('15:00');
  });

  it('une chaîne VIDE compte comme absente', () => {
    // `""` est ce que sert une base où le champ a été écrit puis effacé.
    const comble = withLocalDates({
      departureDateLocal: '',
      departureAt: '2026-11-18T07:18:42.842Z',
      originTimezone: 'Europe/Paris',
    });
    expect(comble.departureDateLocal).toBe('2026-11-18');
  });

  it('sans aucun instant, le trajet ressort TEL QUEL', () => {
    const nu = { departureDateLocal: null, originCity: 'Paris' };
    expect(withLocalDates(nu)).toBe(nu);
  });

  it('un trajet sans fuseau est quand même daté — repli sur l’appareil', () => {
    // C'est le cas des trajets écrits par l'app : ils portent les chaînes
    // locales mais pas le fuseau. La RÉCIPROQUE des trajets du seed, qui
    // portent le fuseau et pas les chaînes. Les deux populations se
    // couvrent l'une l'autre.
    const comble = withLocalDates({ departureAt: '2026-11-18T12:00:00.000Z' });
    expect(comble.departureDateLocal).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('④ la liste entière, dans les deux formes que sert l’API', () => {
  type Enveloppe = { trips: TripDatesLike[]; count: number };
  const brut: TripDatesLike = {
    departureAt: '2026-11-18T07:18:42.842Z',
    originTimezone: 'Europe/Paris',
  };

  it('un tableau nu', () => {
    const sortie = withLocalDatesInList([brut]) as TripDatesLike[];
    expect(sortie[0].departureDateLocal).toBe('2026-11-18');
  });

  it('une enveloppe `{ trips }` — la forme réelle de `GET /trips/my`', () => {
    // Variable et non littéral : un littéral déclenche le contrôle des
    // propriétés en trop sur `count`, qui ne regarde pas la fonction.
    const enveloppe: Enveloppe = { trips: [brut], count: 1 };
    const sortie = withLocalDatesInList(enveloppe) as Enveloppe;
    expect(sortie.trips[0].departureDateLocal).toBe('2026-11-18');
    expect(sortie.count).toBe(1); // le reste de l'enveloppe survit
  });

  it('rien du tout ne casse rien', () => {
    expect(withLocalDatesInList(null)).toBeNull();
    expect(withLocalDatesInList(undefined)).toBeUndefined();
    expect(withLocalDatesInList({})).toEqual({});
  });
});

describe('⑤ où la normalisation est branchée, et où elle ne l’est PAS', () => {
  // Ces deux fiches lisent la SOURCE : `my-trips.api.ts` tire `client.ts` →
  // `base-url.ts` → `expo-constants`, que ce harnais (`testEnvironment:
  // node`) ne sait pas charger. C'est la frontière A223, payée pour la
  // troisième fois (D102, D105) — on lit le fichier, on ne l'importe pas.
  it('la LISTE normalise au bord de la lecture', () => {
    const source = readFileSync(join(MOBILE, 'src/lib/api/my-trips.api.ts'), 'utf8');
    expect(source).toContain("from '@/lib/trip-local-dates'");
    expect(source).toMatch(/withLocalDates\(trajet\)/);
  });

  it('la REPRISE d’un brouillon ne normalise pas — et c’est D111 quater 2C', () => {
    // Publier à la mauvaise date est pire que redemander la date : le
    // mapper inverse ne doit RIEN déduire. Afficher une ligne de liste et
    // préremplir un formulaire de publication ne se paient pas pareil.
    const source = readFileSync(join(MOBILE, 'src/lib/api/publish.api.ts'), 'utf8');
    expect(source).not.toContain('trip-local-dates');
    expect(readFileSync(join(MOBILE, 'src/lib/publish-reverse.ts'), 'utf8')).not.toContain(
      'trip-local-dates'
    );
  });
});

/* ══ R35 / D295 — LE RECENSEMENT DES APPELANTS ════════════════════════════ */

/**
 * **CE QUI MANQUAIT N'ÉTAIT PAS LA RÈGLE, C'ÉTAIT SON RECENSEMENT.**
 *
 * Les deux fiches du bloc ⑤ visent **deux fichiers nommés**. Elles sont justes
 * et elles ne disent rien du **troisième** appelant de `/trips/my`
 * (`activite-context.tsx`), ni du quatrième que quelqu'un ajoutera.
 *
 * C'est le défaut de **R34**, replayé : *un balayage par FICHIER laisse passer
 * un appelant conforme à côté d'un non-conforme.* Et le remède est celui
 * d'A224 lot 5 : **chaque appelant normalise, ou figure ici avec sa raison.**
 *
 * Une liste de modules oubliés ne répond pas « combien de code tourne » mais
 * **« qui personne ne regarde »** — et c'est la seconde question qui coûte.
 */
const APPELANTS_QUI_NE_NORMALISENT_PAS: ReadonlyArray<{ fichier: string; raison: string }> = [
  {
    fichier: 'lib/api/publish.api.ts',
    raison:
      'mesBrouillons() nourrit le TUNNEL de publication, et D111 quater 2C refuse délibérément ' +
      'de déduire un jour local pour PUBLIER : publier un trajet à la mauvaise date est pire que ' +
      'redemander la date. Afficher une ligne de liste et préremplir un formulaire ne se paient ' +
      'pas pareil.',
  },
  {
    fichier: 'lib/activite-context.tsx',
    raison:
      "il ne lit que `status` pour compter les brouillons et les pauses d'une pastille, et " +
      "AUCUNE date : normaliser y serait une conversion de fuseau payée pour rien. Si un jour ce " +
      'contexte affiche une date, il doit passer par `withLocalDates`.',
  },
];

describe('⑤ bis — TOUT appelant de `/trips/my` est recensé (R35, D295)', () => {
  /** Tous les fichiers de `src/` qui appellent l'endpoint, fiches exclues. */
  function appelants(): string[] {
    const trouves: string[] = [];
    (function descendre(dossier: string) {
      for (const entree of readdirSync(dossier, { withFileTypes: true })) {
        const chemin = join(dossier, entree.name);
        if (entree.isDirectory()) {
          descendre(chemin);
          continue;
        }
        if (!/\.tsx?$/.test(entree.name) || /\.spec\./.test(entree.name)) continue;
        const source = readFileSync(chemin, 'utf8')
          .replace(/\/\*[\s\S]*?\*\//g, ' ')
          .replace(/^[ \t]*\/\/.*$/gm, ' ');
        // L'APPEL, pas la mention : un commentaire qui cite la route n'est pas
        // un appelant. *On vise un usage, jamais une orthographe.*
        if (/apiFetch[^;]{0,200}['"`]\/trips\/my/.test(source)) {
          trouves.push(chemin.slice(resolve(MOBILE, 'src').length + 1));
        }
      }
    })(resolve(MOBILE, 'src'));
    return trouves.sort();
  }

  it('le balayage a VU quelque chose', () => {
    // *Toute fiche qui compte doit prouver qu'elle a compté* (A224 lot 5) :
    // un balayage qui ne trouve plus personne serait vert pour la pire raison.
    expect(appelants().length).toBeGreaterThanOrEqual(3);
  });

  it('chacun normalise, ou porte sa raison', () => {
    const exceptions = new Map(APPELANTS_QUI_NE_NORMALISENT_PAS.map((e) => [e.fichier, e.raison]));
    const oublies: string[] = [];
    for (const fichier of appelants()) {
      const source = readFileSync(join(MOBILE, 'src', fichier), 'utf8');
      if (source.includes('trip-local-dates')) continue;
      if (exceptions.has(fichier)) continue;
      oublies.push(fichier);
    }
    expect(oublies).toEqual([]);
  });

  /**
   * **UNE EXCEPTION SANS RAISON EST UNE OMISSION DÉGUISÉE** (A224 lot 5), et
   * une exception qui nomme un fichier disparu **survit à son objet** : elle
   * devient un mensonge silencieux.
   */
  it('aucune exception n’est vide, et aucune ne nomme un fichier disparu', () => {
    for (const { fichier, raison } of APPELANTS_QUI_NE_NORMALISENT_PAS) {
      expect(raison.length).toBeGreaterThan(20);
      expect(appelants()).toContain(fichier);
      // Et l'exception doit rester VRAIE : le fichier ne normalise pas.
      expect(readFileSync(join(MOBILE, 'src', fichier), 'utf8')).not.toContain(
        'trip-local-dates'
      );
    }
  });

  /**
   * **ET L'OMISSION DU SEED EST NOMMÉE DANS LE SEED.** Remplir
   * `departureDateLocal` dans `seed-deals.ts` serait le geste évident et il
   * serait mauvais : c'est la **seule donnée de développement qui éprouve ce
   * module**. *Une omission délibérée qui ne se nomme pas sera lue comme un
   * oubli* — elle l'a été, dans quatre documents de gouvernance.
   */
  it('le seed dit son omission, et sa raison', () => {
    const seed = readFileSync(
      resolve(MOBILE, '../../packages/libs/prisma/scripts/seed-deals.ts'),
      'utf8'
    );
    expect(seed).toContain('departureDateLocal');
    expect(seed).toContain('ANO-WEB-41');
    // Et il ne l'écrit PAS : c'est tout l'objet de l'omission.
    expect(seed).not.toMatch(/^\s*departureDateLocal:/m);
  });
});

describe('⑥ les deux copies du domaine sont la MÊME', () => {
  it('octet pour octet', () => {
    const ici = readFileSync(join(MOBILE, 'src/lib/trip-local-dates.ts'), 'utf8');
    const la = readFileSync(join(WEB, 'src/lib/trip-local-dates.ts'), 'utf8');
    expect(la).toBe(ici);
  });

  it('le site branche la sienne à la lecture, dans ses hooks', () => {
    const hook = readFileSync(join(WEB, 'src/hooks/useTrip.ts'), 'utf8');
    expect(hook).toContain('withLocalDates');
    expect(hook).toContain('withLocalDatesInList');
  });
});
