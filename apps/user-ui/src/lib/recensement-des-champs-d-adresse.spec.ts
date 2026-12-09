/**
 * recensement-des-champs-d-adresse.spec.ts — **R16.1** (site + téléphone)
 * ========================================================================
 * **CE QUE R16.1 DEMANDE, ET POURQUOI UNE LISTE EN PROSE NE SUFFIT PAS.** Le
 * point demande *« l'inventaire de tous les champs d'adresse »*. Une liste
 * écrite dans un document est juste le jour où on l'écrit : le douzième champ
 * ajouté la semaine suivante n'y figure pas, et **rien ne le dit**.
 *
 * Ce fichier est donc un **recensement** et non un inventaire : chaque point de
 * saisie d'un lieu est soit **couvert** — il monte le composant partagé de son
 * front, donc il hérite de l'autocomplétion ET de la porte de saisie manuelle
 * (D250) — soit **NOMMÉ ici avec sa raison**. Même forme que le recensement des
 * modules purs (A224 lot 5) et celui des colonnes de page (D110) : *une liste
 * de ce que personne ne surveille, pas un seuil de couverture.*
 *
 * **Le périmètre exclut les formulaires de TIERS**, comme R16.1 le demande : le
 * `CardField` de Stripe (natif, `postalCodeEnabled={false}`) et la redirection
 * d'onboarding Stripe ne sont pas nos écrans et ne peuvent pas porter notre
 * porte.
 *
 * **CE QUE CE RECENSEMENT A TROUVÉ À SON PREMIER PASSAGE** (09/12/2026) :
 * `AdresseDuLieu.tsx` est une **seconde autocomplétion** du site, qui appelle le
 * relais directement et **n'offre donc pas la saisie manuelle**. Elle est née
 * « premier appelant du relais côté site » (D233), **avant** que D247 ne fasse
 * passer `CityAutocomplete` par le même relais — et son commentaire affirme
 * encore que *« `CityAutocomplete` charge la bibliothèque Google »*, ce qui est
 * devenu faux. *Un repli dont la raison est le transport disparaît avec le
 * transport ; s'il survit, il devient un mensonge* (D247, mot pour mot).
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const SITE = resolve(__dirname, '../..');
const MOBILE = resolve(SITE, '..', 'mobile');

/**
 * **CE QUI TRAHIT UN POINT DE SAISIE — et le premier jet visait trop large.**
 *
 * Deux familles, et la distinction est le cœur du recensement :
 *   · un **appel au relais** trahit une saisie où qu'il soit, `.ts` comme `.tsx` ;
 *   · un **nom de champ** ne trahit une saisie que dans un fichier qui REND
 *     (`.tsx`). Un fichier de types ou un mapper qui nomme `streetLine1` ne
 *     capture rien du tout.
 *
 * Le premier passage a signalé quatre fichiers de cette seconde espèce
 * (`deal.types.ts`, `create-trip.types.ts`, `create-trip.reverse-mapper.ts`,
 * `useUser.ts`). Les inscrire en exceptions aurait dilué la table ; c'est le
 * SENS du détecteur qui était faux. *Un faux positif dans un balayage coûte
 * autant qu'un trou, parce qu'on finit par le désactiver* (D110).
 */
const MARQUES_DE_TRANSPORT = ['suggererDesLieux', 'suggestCities', 'detailDuLieu'] as const;
const MARQUES_DE_CHAMP = ['streetLine1', 'postalCode'] as const;

/** Les composants partagés qui portent l'autocomplétion ET la porte manuelle. */
const COMPOSANTS_PARTAGES = {
  site: ['<CityAutocomplete', '<SaisieManuelleDuLieu'],
  mobile: ['<CityPicker', '<SaisieManuelleAdresse'],
} as const;

/**
 * **LES EXCEPTIONS — chacune nomme un fichier et porte sa raison.**
 *
 * Une raison est **une propriété du fichier**, jamais un coût (« y toucher est
 * risqué » est une dette déguisée en exception, reconnue comme telle par D109).
 *
 * **La table ne contient QUE des exceptions utiles.** Quatre entrées du premier
 * jet n'étaient jamais signalées par le détecteur (les deux composants
 * partagés, qui sont COUVERTS par construction, et le module de règles pures,
 * qui ne rend rien) : elles ont été retirées. *Une exception inerte dilue la
 * table et finit par faire lire les autres en diagonale.* `LocationCard.tsx`
 * reste, bien qu'il ne soit pas signalé directement : il monte `AdresseDuLieu`,
 * donc il porte la même dette, et il doit tomber avec elle.
 */
const EXCEPTIONS: readonly { fichier: string; raison: string }[] = [
  {
    fichier: 'src/components/search/SaisieManuelleDuLieu.tsx',
    raison: 'le formulaire de saisie manuelle lui-même, destination de la porte',
  },
  {
    fichier: 'src/lib/places-relay.ts',
    raison: 'le transport vers le relais serveur, aucun champ ni écran',
  },
  {
    fichier: 'src/components/trips/create/AdresseDuLieu.tsx',
    raison:
      "DETTE R16.2 — seconde autocomplétion du site, née avant D247 ; elle appelle le relais directement et n'offre PAS la saisie manuelle",
  },
  {
    fichier: 'src/components/trips/create/LocationCard.tsx',
    raison: 'monte AdresseDuLieu, donc hérite de la même dette R16.2 ; se refermera avec elle',
  },
];

const EXCEPTIONS_MOBILE: readonly { fichier: string; raison: string }[] = [
  {
    fichier: 'src/components/saisie-manuelle-adresse.tsx',
    raison: 'le formulaire de saisie manuelle lui-même, destination de la porte',
  },
  { fichier: 'src/lib/api/places.api.ts', raison: 'le transport vers le relais serveur, aucun champ ni écran' },
  {
    fichier: 'src/app/booking/payment/card.tsx',
    raison:
      'formulaire de TIERS : le CardField natif de Stripe, avec postalCodeEnabled à false — hors périmètre R16.1',
  },
];

function fichiers(dossier: string, extensions: readonly string[]): string[] {
  return readdirSync(dossier).flatMap((entree) => {
    const complet = join(dossier, entree);
    if (statSync(complet).isDirectory()) return fichiers(complet, extensions);
    return extensions.some((e) => complet.endsWith(e)) && !complet.includes('.spec.') ? [complet] : [];
  });
}

/** Les commentaires sont dépouillés : cinq d'entre eux citent les marques cherchées. */
function sansCommentaires(source: string): string {
  let sortie = '';
  let i = 0;
  let chaine: string | null = null;
  while (i < source.length) {
    const c = source[i];
    const suivant = source[i + 1];
    if (chaine !== null) {
      sortie += c;
      if (c === '\\') {
        sortie += suivant ?? '';
        i += 2;
        continue;
      }
      if (c === chaine) chaine = null;
      i += 1;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      chaine = c;
      sortie += c;
      i += 1;
      continue;
    }
    if (c === '/' && suivant === '/') {
      while (i < source.length && source[i] !== '\n') i += 1;
      continue;
    }
    if (c === '/' && suivant === '*') {
      i += 2;
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }
    sortie += c;
    i += 1;
  }
  return sortie;
}

function recenser(racine: string, partages: readonly string[]) {
  const tous = fichiers(join(racine, 'src'), ['.ts', '.tsx']);
  const points: { fichier: string; couvert: boolean }[] = [];
  for (const complet of tous) {
    const nu = sansCommentaires(readFileSync(complet, 'utf8'));
    const rend = complet.endsWith('.tsx');
    const trahi =
      MARQUES_DE_TRANSPORT.some((m) => nu.includes(m)) ||
      (rend && MARQUES_DE_CHAMP.some((m) => nu.includes(m)));
    if (!trahi) continue;
    points.push({
      fichier: relative(racine, complet),
      couvert: partages.some((p) => nu.includes(p)),
    });
  }
  return { points, fichiersLus: tous.length };
}

describe('R16.1 — recensement des champs d’adresse du SITE', () => {
  const { points, fichiersLus } = recenser(SITE, COMPOSANTS_PARTAGES.site);
  const nommes = EXCEPTIONS.map((e) => e.fichier);

  it('le recensement a vraiment lu le site', () => {
    expect(fichiersLus).toBeGreaterThanOrEqual(200);
    // Et il a trouvé des points : un recensement qui ne recense rien est vert
    // pour la pire des raisons (A224 lot 5).
    expect(points.length).toBeGreaterThanOrEqual(5);
  });

  it('chaque point de saisie est COUVERT par le composant partagé, ou NOMMÉ', () => {
    const orphelins = points.filter((p) => !p.couvert && !nommes.includes(p.fichier));
    expect(orphelins.map((p) => p.fichier).join('\n') || 'aucun').toBe('aucun');
  });

  it('et aucune exception ne nomme un fichier disparu', () => {
    // Sans quoi elle survit à son objet et devient un mensonge archivé.
    for (const { fichier } of EXCEPTIONS) {
      expect(() => statSync(join(SITE, fichier))).not.toThrow();
    }
  });

  it('chaque exception porte une raison, et une raison est une PROPRIÉTÉ', () => {
    for (const { fichier, raison } of EXCEPTIONS) {
      expect(raison.length).toBeGreaterThan(20);
      // Une raison qui est un COÛT est une dette déguisée en exception (D109).
      expect(raison.toLowerCase()).not.toMatch(/risqu|trop long|plus tard|co[ûu]teux/);
      expect(fichier.startsWith('src/')).toBe(true);
    }
  });
});

describe('R16.1 — recensement des champs d’adresse du TÉLÉPHONE', () => {
  /**
   * Le téléphone est lu depuis la fiche du site, au `readFileSync` et jamais par
   * un `import` : *un `import` à travers une frontière de projet est une
   * dépendance de construction* (D93). Le recensement doit voir les DEUX fronts,
   * sinon il certifie la moitié d'une règle qui porte sur les deux.
   */
  const { points, fichiersLus } = recenser(MOBILE, COMPOSANTS_PARTAGES.mobile);
  const nommes = EXCEPTIONS_MOBILE.map((e) => e.fichier);

  it('le téléphone est bien là où cette fiche le cherche', () => {
    expect(() => statSync(join(MOBILE, 'src'))).not.toThrow();
    expect(fichiersLus).toBeGreaterThanOrEqual(150);
    expect(points.length).toBeGreaterThanOrEqual(4);
  });

  it('chaque point de saisie est COUVERT par le composant partagé, ou NOMMÉ', () => {
    const orphelins = points.filter((p) => !p.couvert && !nommes.includes(p.fichier));
    expect(orphelins.map((p) => p.fichier).join('\n') || 'aucun').toBe('aucun');
  });

  it('et aucune exception ne nomme un fichier disparu', () => {
    for (const { fichier } of EXCEPTIONS_MOBILE) {
      expect(() => statSync(join(MOBILE, fichier))).not.toThrow();
    }
  });
});

describe('R16.1 — la dette R16.2 est NOMMÉE, donc elle ne peut pas se perdre', () => {
  it('les deux fichiers de la seconde autocomplétion sont dans la table', () => {
    // Le jour où R16.2 les fera passer par le composant partagé, ces deux
    // exceptions devront être RETIRÉES — et la fiche rougira si on les oublie,
    // puisqu'une exception inutile reste une exception à justifier.
    const dette = EXCEPTIONS.filter((e) => e.raison.includes('R16.2'));
    expect(dette.map((e) => e.fichier).sort()).toEqual([
      'src/components/trips/create/AdresseDuLieu.tsx',
      'src/components/trips/create/LocationCard.tsx',
    ]);
  });
});
