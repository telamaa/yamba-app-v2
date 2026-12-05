/**
 * une-ville-qui-se-choisit.spec.ts — la phrase et la sortie vont ensemble (D209)
 * ==============================================================================
 * **LE SIGNALEMENT : « pas de proposition de villes avec autocomplétion ».**
 * Reproduit en une requête, pas deviné :
 *
 * ```
 * GET /api/places/autocomplete?input=Pari  →  {"code":"PLACES_UNAVAILABLE"}
 * ```
 *
 * La cause est une **clé absente** (`GOOGLE_MAPS_SERVER_API_KEY`), et le dépôt
 * ne peut pas la corriger — une clé ne lui appartient pas. Ce que ce lot
 * corrige, c'est ce qui RESTE un défaut le jour où la clé sera là : **ce que
 * l'écran raconte pendant la panne.**
 *
 * ── LE DÉFAUT EST DANS LA COMPOSITION, PAS DANS UN FICHIER ──────────────────
 * `city.unavailable` disait : « tape la ville, la recherche fonctionne quand
 * même ». `alerte/ville.tsx` porte `accepteLaSaisieLibre={false}`, posé par
 * **D197** pour une raison juste (*une ville tapée à la main n'a ni `placeId`
 * ni code pays*). Chacun des deux a raison seul ; ensemble, l'écran **demande
 * au membre de faire ce qu'il refuse**, sans aucun autre geste. C'est la forme
 * de **D104** — le retour correct derrière la porte d'identité.
 *
 * ── ET LA CAUSE STRUCTURELLE ────────────────────────────────────────────────
 * La phrase était choisie par l'**appelant**, qui ne sait pas si la sortie
 * existe ; `CityPicker`, qui le sait, ne décidait rien. *Une phrase qui décrit
 * une sortie est choisie par ce qui sait si la sortie existe.*
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const RACINE = resolve(__dirname, '..');
const MESSAGES = resolve(__dirname, '..', '..', 'messages');
const lire = (chemin: string) => readFileSync(chemin, 'utf8');
const sansCommentaires = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');

const PICKER = lire(join(RACINE, 'components', 'city-picker.tsx'));
const PICKER_NU = sansCommentaires(PICKER);

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((entree) => {
    const complet = join(dossier, entree);
    if (statSync(complet).isDirectory()) return fichiers(complet);
    return complet.endsWith('.tsx') ? [complet] : [];
  });
}

/** Les écrans qui montent un `CityPicker`, quels qu'ils soient. */
const APPELANTS = fichiers(join(RACINE, 'app'))
  .map((complet) => ({ fichier: relative(RACINE, complet), source: lire(complet) }))
  .filter(({ source }) => source.includes('<CityPicker'));

describe('① le composant choisit sa phrase, parce qu’il est le seul à savoir', () => {
  it('le contrat porte les DEUX phrases et le geste', () => {
    for (const cle of ['unavailable:', 'unavailableStrict:', 'retry:']) {
      expect(PICKER_NU).toContain(cle);
    }
  });

  it('et la phrase rendue dépend de `accepteLaSaisieLibre`', () => {
    // Le défaut : une chaîne UNIQUE, juste sur un écran et fausse sur l'autre.
    expect(PICKER_NU).toMatch(
      /accepteLaSaisieLibre\s*\?\s*textes\.unavailable\s*:\s*textes\.unavailableStrict/s
    );
  });

  it('la phrase stricte ne promet AUCUNE sortie', () => {
    // Elle est lue dans les deux dictionnaires : une promesse ne doit pas
    // réapparaître par une traduction.
    for (const langue of ['fr', 'en']) {
      for (const espace of ['search', 'publish']) {
        const dictionnaire = JSON.parse(lire(join(MESSAGES, langue, `${espace}.json`))) as {
          city: Record<string, string>;
        };
        const stricte = dictionnaire.city['unavailableStrict'];
        expect(typeof stricte).toBe('string');
        for (const promesse of ['tape', 'type', 'quand même', 'still works']) {
          expect(stricte.toLowerCase()).not.toContain(promesse.toLowerCase());
        }
      }
    }
  });

  it('…alors que la phrase permissive, elle, la promet toujours', () => {
    const fr = JSON.parse(lire(join(MESSAGES, 'fr', 'search.json'))) as {
      city: Record<string, string>;
    };
    expect(fr.city['unavailable'].toLowerCase()).toContain('tape');
  });
});

describe('② un état d’échec porte un geste', () => {
  it('le réessai n’existe QUE quand le service est indisponible', () => {
    // Un bouton « Réessayer » sur « aucune ville trouvée » inviterait à rejouer
    // une recherche qui a parfaitement fonctionné.
    expect(PICKER_NU).toMatch(/\{!available \?\s*\(\s*<Pressable/s);
  });

  it('et il REJOUE la frappe courante, il ne vide pas le champ', () => {
    const bloc = PICKER_NU.slice(PICKER_NU.indexOf('{!available ?'));
    expect(bloc.slice(0, 400)).toContain('onChange(query)');
  });
});

describe('③ tout écran qui monte un sélecteur passe les trois phrases', () => {
  it('le balayage a trouvé des appelants', () => {
    // Le compilateur en avait désigné deux que l'inventaire manuel avait
    // manqués : la signature est le premier recensement (D105).
    expect(APPELANTS.length).toBeGreaterThanOrEqual(4);
  });

  it.each(APPELANTS.map(({ fichier }) => fichier))('%s', (fichier) => {
    const { source } = APPELANTS.find((a) => a.fichier === fichier)!;
    for (const cle of ['unavailable:', 'unavailableStrict:', 'retry:']) {
      expect(source).toContain(cle);
    }
  });

  it('et la clé i18n qu’il lit existe dans SON espace de noms, en deux langues', () => {
    for (const { fichier, source } of APPELANTS) {
      // L'espace de noms vient du `useTranslations('…')` du fichier.
      const espaces = [...source.matchAll(/useTranslations\('(\w+)'\)/g)].map((m) => m[1]);
      expect(espaces.length).toBeGreaterThan(0);
      const porteur = espaces.find((espace) => {
        try {
          const d = JSON.parse(lire(join(MESSAGES, 'fr', `${espace}.json`))) as {
            city?: Record<string, string>;
          };
          return d.city?.['unavailableStrict'] !== undefined;
        } catch {
          return false;
        }
      });
      expect(`${fichier} → ${porteur ?? 'AUCUN espace ne porte city.unavailableStrict'}`).toBe(
        `${fichier} → ${porteur}`
      );
      for (const langue of ['fr', 'en']) {
        const d = JSON.parse(lire(join(MESSAGES, langue, `${porteur}.json`))) as {
          city: Record<string, string>;
        };
        expect(d.city['unavailableStrict']).toBeTruthy();
        expect(d.city['retry']).toBeTruthy();
      }
    }
  });
});

describe('④ la raison de D197 est intacte — on n’a pas rouvert la porte', () => {
  it('l’écran d’alerte refuse toujours la saisie libre', () => {
    const ville = sansCommentaires(lire(join(RACINE, 'app', 'alerte', 'ville.tsx')));
    expect(ville).toContain('accepteLaSaisieLibre={false}');
  });

  it('et la sortie « utiliser ce que j’ai tapé » reste conditionnée', () => {
    expect(PICKER_NU).toContain('{accepteLaSaisieLibre ? (');
  });
});
