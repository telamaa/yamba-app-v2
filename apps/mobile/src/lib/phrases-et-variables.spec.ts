/**
 * phrases-et-variables.spec.ts — une phrase qui déclare une variable la reçoit (D137 4B).
 * =========================================================================================
 * VU À L'ÉCRAN le 29/11, sur le simulateur, au moment de regarder le lot H :
 *
 *     « Donne-le à {recipientFirstName}, jamais à {carrierFirstName} : … »
 *
 * en toutes lettres, accolades comprises, sous un code de livraison. La phrase
 * de D137 4A avait gagné des variables ; son appel, lui, n'en passait aucune —
 * l'ancienne version n'en avait pas.
 *
 * AUCUN CONTRÔLE EXISTANT NE POUVAIT LE VOIR. `tsc` ne type pas les valeurs
 * d'un gabarit ; le contrôle i18n de la CI compare FR et EN entre eux (les deux
 * étaient corrects) ; les fiches lisent le dictionnaire ou l'écran, jamais leur
 * RENCONTRE. C'est le jumeau de l'angle mort de D83 2A : là, une clé calculée
 * qui n'existe pas ; ici, une variable déclarée que personne ne passe.
 *
 * Le balayage lie chaque `t` à son namespace (`const X = useTranslations('…')`),
 * résout la clé dans le dictionnaire français, et exige que CHAQUE variable
 * déclarée apparaisse dans les arguments de l'appel — lus par comptage de
 * parenthèses, jamais par une fenêtre de N caractères : un premier jet à 300
 * caractères accusait un appel parfaitement correct dont le dernier argument
 * tombait au-delà. Onzième critère trop large du mois ; celui-là a été corrigé
 * avant d'être écrit.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const MOBILE = resolve(__dirname, '../..');
const SRC = join(MOBILE, 'src');

const fichiers = (dossier: string): string[] =>
  readdirSync(dossier, { withFileTypes: true }).flatMap((e) => {
    const chemin = join(dossier, e.name);
    if (e.isDirectory()) return fichiers(chemin);
    return e.name.endsWith('.tsx') ? [chemin] : [];
  });

const dictionnaire = (langue: 'fr' | 'en'): Record<string, unknown> => {
  const dossier = join(MOBILE, 'messages', langue);
  const out: Record<string, unknown> = {};
  for (const f of readdirSync(dossier)) out[f.replace('.json', '')] = JSON.parse(readFileSync(join(dossier, f), 'utf8'));
  return out;
};

const valeur = (dico: Record<string, unknown>, racine: string, cle: string): unknown =>
  cle.split('.').reduce<unknown>((a, p) => (a && typeof a === 'object' ? (a as Record<string, unknown>)[p] : undefined), dico[racine]);

/** Les noms déclarés par la phrase — `{nom}` et `{nom, plural, …}`. */
const variablesDe = (phrase: string): string[] => [...new Set([...phrase.matchAll(/\{(\w+)[,}]/g)].map((m) => m[1]))];

/**
 * Les arguments de l'appel, lus en COMPTANT les parenthèses depuis le `t(`.
 * Une fenêtre de taille fixe se trompe dans les deux sens : trop courte elle
 * accuse un appel correct, trop longue elle absout en ramassant la ligne
 * suivante.
 */
function argumentsDeLAppel(code: string, debut: number): string {
  let profondeur = 0;
  for (let i = debut; i < code.length; i += 1) {
    const c = code[i];
    if (c === '(') profondeur += 1;
    else if (c === ')') {
      profondeur -= 1;
      if (profondeur === 0) return code.slice(debut, i);
    }
  }
  return code.slice(debut, debut + 1000); // appel non refermé : on ne ment pas, on ne plante pas
}

type Manque = { fichier: string; cle: string; variables: string[] };

function balayer(): { manques: Manque[]; appelsVerifies: number; fichiersVus: number } {
  const fr = dictionnaire('fr');
  const manques = new Map<string, Manque>();
  let appelsVerifies = 0;
  let fichiersVus = 0;

  for (const chemin of fichiers(SRC)) {
    const code = readFileSync(chemin, 'utf8');
    const liaisons = [...code.matchAll(/const\s+(\w+)\s*=\s*useTranslations\('([\w.]+)'\)/g)].map((m) => [m[1], m[2]] as const);
    if (liaisons.length === 0) continue;
    fichiersVus += 1;

    for (const [nom, namespace] of liaisons) {
      const racine = namespace.split('.')[0];
      const prefixe = namespace.split('.').slice(1).join('.');
      const appels = new RegExp(`\\b${nom}\\((['"])([\\w.]+)\\1`, 'g');
      for (const appel of code.matchAll(appels)) {
        const cle = (prefixe ? `${prefixe}.` : '') + appel[2];
        const phrase = valeur(fr, racine, cle);
        // Une clé absente du dictionnaire est l'affaire d'une AUTRE fiche
        // (D83 2A) : celle-ci ne parle que des variables.
        if (typeof phrase !== 'string') continue;
        const attendues = variablesDe(phrase);
        if (attendues.length === 0) continue;
        appelsVerifies += 1;
        const args = argumentsDeLAppel(code, appel.index! + nom.length);
        const absentes = attendues.filter((v) => !new RegExp(`\\b${v}\\b`).test(args));
        if (absentes.length > 0) {
          const relatif = chemin.replace(`${MOBILE}/`, '');
          manques.set(`${relatif}::${cle}`, { fichier: relatif, cle, variables: absentes });
        }
      }
    }
  }
  return { manques: [...manques.values()], appelsVerifies, fichiersVus };
}

describe('D137 4B — une phrase qui déclare une variable la reçoit', () => {
  const resultat = balayer();

  it('aucun écran ne rend une accolade à l’utilisateur', () => {
    expect(resultat.manques).toEqual([]);
  });

  it('et le balayage balaie vraiment', () => {
    // Un balayage qui ne balaie rien est vert pour la pire des raisons
    // (A224 lot 5, D131, D136). Les deux nombres sont des PLANCHERS : ils
    // montent avec l'app, ils ne doivent pas tomber en silence.
    expect(resultat.fichiersVus).toBeGreaterThanOrEqual(60);
    expect(resultat.appelsVerifies).toBeGreaterThanOrEqual(600);
  });

  it('la lecture des arguments compte les parenthèses, elle ne devine pas', () => {
    const code = "t('x', {\n  a: f(1),\n  b: g(2),\n})";
    expect(argumentsDeLAppel(code, 1)).toContain('b: g(2)');
    expect(argumentsDeLAppel(code, 1)).not.toContain('}\n'); // on s'arrête au bon endroit
  });

  it('la phrase du code de livraison est le cas qui a donné la fiche', () => {
    // Non-régression nommée : c'est celle-là qui s'est affichée en clair.
    const ecran = readFileSync(join(SRC, 'app/shipment/[id]/index.tsx'), 'utf8');
    expect(ecran).toContain("t('code.hint', { recipientFirstName, carrierFirstName })");
  });
});
