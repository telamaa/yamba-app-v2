/**
 * configuration-du-build.spec.ts — un build sans sa configuration ne part pas (D194)
 * ===================================================================================
 * **CE QUE CES FICHES EMPÊCHENT N'EST PAS UNE PANNE, C'EST UN SILENCE.**
 *
 * `base-url.ts` a trois niveaux : `EXPO_PUBLIC_API_BASE_URL`, puis l'hôte qui
 * sert Metro, puis `http://localhost:8080/api`. Dans un build AUTONOME il n'y a
 * pas de Metro : l'app retombe sur `localhost`, c'est-à-dire sur le téléphone
 * lui-même, et **tous** les appels échouent en erreur réseau générique. On
 * cherche alors du côté du serveur, pendant des heures, pour une ligne absente
 * d'un fichier.
 *
 * Et la variable en cause était lue par le code et documentée **nulle part** —
 * ni dans `.env`, ni dans `.env.example`. *Une variable qu'aucun fichier
 * d'exemple ne nomme n'est pas une variable optionnelle, c'est une variable
 * oubliée.*
 *
 * Cinq gardes :
 *
 * ① **LA RÈGLE** : ce qui manque est nommé, les valeurs ne sortent jamais.
 * ② **LE RECENSEMENT EST COMPLET** : tout `EXPO_PUBLIC_*` lu par le code y
 *    figure, et tout ce qui y figure est documenté dans `.env.example`.
 * ③ **LE SCRIPT LIT LA SOURCE**, il ne la recopie pas — sinon il ne protège
 *    que lui-même.
 * ④ **`eas.json` NE LAISSE RIEN SE DÉDUIRE** : chaque profil dit son
 *    environnement, et `production` dit qu'il va au magasin.
 * ⑤ **LE REPLI SILENCIEUX EST TOUJOURS LÀ, ET C'EST VOULU** — en
 *    développement il est juste. C'est le build qui doit refuser, pas l'app.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  NOMS_DES_VARIABLES,
  VARIABLES_DU_BUILD,
  buildAutonome,
  manquantes,
  variablesRequises,
} from '@/lib/configuration-du-build';

const MOBILE = resolve(__dirname, '../..');
const RACINE = resolve(MOBILE, '../..');
const lire = (racine: string, chemin: string): string => readFileSync(join(racine, chemin), 'utf8');

/* ───────────────────────────── ① la règle ───────────────────────────── */

describe('① ce qui manque est nommé', () => {
  it('rend les variables requises absentes, dans l’ordre du recensement', () => {
    const presentes = new Set(['EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY']);
    expect(manquantes((n) => presentes.has(n))).toEqual(['EXPO_PUBLIC_API_BASE_URL']);
  });

  it('ne rend rien quand tout est là', () => {
    expect(manquantes(() => true)).toEqual([]);
  });

  it('rend TOUT quand rien n’est là — un build nu doit être refusé en bloc', () => {
    expect(manquantes(() => false)).toEqual(variablesRequises());
  });

  it('un client de développement n’exige rien : son JavaScript vient du Metro local', () => {
    expect(buildAutonome({ developmentClient: true })).toBe(false);
    expect(buildAutonome({})).toBe(true);
    expect(buildAutonome({ developmentClient: false })).toBe(true);
    // Un profil inconnu n'est pas un build autonome : on ne refuse pas ce qu'on
    // ne sait pas lire. *Un refus inventé coûte autant qu'un trou.*
    expect(buildAutonome(undefined)).toBe(false);
  });

  it('le module est PUR — le harnais `node` et le script de build le lisent tous deux', () => {
    const source = lire(MOBILE, 'src/lib/configuration-du-build.ts');
    expect(source).not.toMatch(/^import /m);
    expect(source).not.toMatch(/\brequire\(/);
  });
});

/* ────────────────────── ② le recensement est complet ────────────────── */

describe('② aucune variable ne vit hors du recensement', () => {
  /** Tous les `EXPO_PUBLIC_*` que le code du téléphone lit vraiment. */
  function luesParLeCode(): string[] {
    const { readdirSync, statSync } = require('node:fs') as typeof import('node:fs');
    const trouvees = new Set<string>();
    const pile = [join(MOBILE, 'src')];
    while (pile.length > 0) {
      const dossier = pile.pop() as string;
      for (const entree of readdirSync(dossier)) {
        const complet = join(dossier, entree);
        if (statSync(complet).isDirectory()) pile.push(complet);
        else if (/\.tsx?$/.test(complet) && !complet.includes('.spec.')) {
          for (const m of readFileSync(complet, 'utf8').matchAll(
            /process\.env\.(EXPO_PUBLIC_[A-Z0-9_]+)/g
          )) {
            trouvees.add(m[1]);
          }
        }
      }
    }
    return [...trouvees].sort();
  }

  it('le balayage trouve bien des variables — sinon il est vert pour rien', () => {
    expect(luesParLeCode().length).toBeGreaterThanOrEqual(6);
  });

  it('tout ce que le code lit est recensé', () => {
    const inconnues = luesParLeCode().filter((n) => !NOMS_DES_VARIABLES.includes(n));
    expect(inconnues).toEqual([]);
  });

  it('tout ce qui est recensé est lu quelque part — pas de variable fantôme', () => {
    const lues = new Set(luesParLeCode());
    expect(NOMS_DES_VARIABLES.filter((n) => !lues.has(n))).toEqual([]);
  });

  it('tout ce qui est recensé est documenté dans `.env.example`', () => {
    /**
     * C'est la garde qui a trouvé le défaut : `EXPO_PUBLIC_API_BASE_URL` était
     * lue par `base-url.ts` et nommée dans aucun fichier d'exemple.
     */
    const exemple = lire(RACINE, '.env.example');
    const absentes = NOMS_DES_VARIABLES.filter(
      (n) => !new RegExp(`^${n}=`, 'm').test(exemple)
    );
    expect(absentes).toEqual([]);
  });

  it('chaque variable dit à quoi elle sert, et assez pour être remplie', () => {
    // Un rôle d'une poignée de mots est une omission déguisée : celui qui
    // remplit la variable doit comprendre ce qu'il casse en la laissant vide.
    for (const v of VARIABLES_DU_BUILD) {
      expect(v.role.trim().length).toBeGreaterThan(60);
    }
  });

  it("l'adresse de l'API est REQUISE, et ce n'est pas négociable", () => {
    expect(variablesRequises()).toContain('EXPO_PUBLIC_API_BASE_URL');
  });
});

/* ───────────────────── ③ le script lit la source ────────────────────── */

describe('③ le garde-fou lit le recensement, il ne le recopie pas', () => {
  const script = lire(MOBILE, 'scripts/verifier-la-configuration.mjs');

  it('il lit `configuration-du-build.ts` et `eas.json`', () => {
    expect(script).toMatch(/configuration-du-build\.ts/);
    expect(script).toMatch(/eas\.json/);
  });

  it('il ne recopie aucun nom de variable ni aucun profil', () => {
    /**
     * *Une liste qui vit dans le script qui la vérifie ne protège que ce
     * script.* Un nom recopié dériverait à la première variable ajoutée.
     */
    for (const nom of NOMS_DES_VARIABLES) {
      expect(script).not.toContain(nom);
    }
    for (const profil of ['development-simulator', 'preview', 'production']) {
      expect(script).not.toMatch(new RegExp(`['"\`]${profil}['"\`]`));
    }
  });

  it('il refuse de passer sur un recensement lu à vide', () => {
    // Un recensement illisible ferait passer n'importe quel build : c'est le
    // défaut « un balayage qui ne balaie rien est vert pour la pire des raisons »
    // transposé à un script de build.
    expect(script).toMatch(/entrees\.length === 0/);
    expect(script).toMatch(/throw new Error/);
  });

  it('il n’affiche jamais une VALEUR, seulement des noms', () => {
    // Un journal de build se lit à plusieurs.
    expect(script).not.toMatch(/console\.(log|error)\([^)]*process\.env\[/);
    expect(script).not.toMatch(/\$\{valeur\}/);
  });

  it('il est branché sur le point d’accroche d’EAS', () => {
    const paquet = JSON.parse(lire(MOBILE, 'package.json')) as {
      scripts: Record<string, string>;
    };
    expect(paquet.scripts['eas-build-pre-install']).toMatch(/verifier-la-configuration\.mjs/);
  });
});

/* ──────────────────── ④ eas.json ne déduit plus rien ────────────────── */

describe('④ chaque profil dit son environnement', () => {
  const eas = JSON.parse(lire(MOBILE, 'eas.json')) as {
    build: Record<string, { environment?: string; distribution?: string; developmentClient?: boolean }>;
  };

  it('aucun profil ne laisse EAS deviner', () => {
    /**
     * EAS déduit l'environnement à défaut : `production` SEULEMENT si
     * `distribution: "store"`, `development` si `developmentClient`, `preview`
     * sinon. Le profil `production` ne déclarait pas `distribution` : il aurait
     * été compilé avec les variables de **preview**, en silence. *Un défaut
     * écrit des deux côtés d'un contrat dérive* (D100).
     */
    const profils = Object.entries(eas.build);
    expect(profils.length).toBeGreaterThanOrEqual(4);
    const sansEnvironnement = profils.filter(([, p]) => !p.environment).map(([n]) => n);
    expect(sansEnvironnement).toEqual([]);
  });

  it('`production` va au magasin, et le DIT', () => {
    expect(eas.build.production.distribution).toBe('store');
    expect(eas.build.production.environment).toBe('production');
  });

  it('les clients de développement pointent sur l’environnement de développement', () => {
    for (const profil of Object.values(eas.build)) {
      if (profil.developmentClient === true) expect(profil.environment).toBe('development');
      expect(['development', 'preview', 'production']).toContain(profil.environment);
    }
  });
});

/* ─────────────── ⑤ le repli de l'app reste, et c'est voulu ──────────── */

describe('⑤ l’app ne casse pas, c’est le build qui refuse', () => {
  it('`base-url.ts` garde ses trois niveaux', () => {
    /**
     * On ne fait PAS échouer l'app au démarrage : ce serait punir le membre
     * d'une faute d'exploitation, et D144 a tranché l'inverse — un fournisseur
     * non configuré se déclare indisponible, il ne casse pas l'écran. En
     * développement, la déduction par l'hôte de Metro est la bonne réponse.
     */
    const source = lire(MOBILE, 'src/lib/api/base-url.ts');
    expect(source).toMatch(/EXPO_PUBLIC_API_BASE_URL/);
    expect(source).toMatch(/hostUri/);
    expect(source).toMatch(/localhost:8080/);
  });
});
