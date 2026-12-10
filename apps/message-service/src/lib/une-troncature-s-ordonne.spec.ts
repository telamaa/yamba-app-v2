/**
 * une-troncature-s-ordonne.spec.ts — le recensement des `take` (D260)
 * =====================================================================
 * **LA QUESTION QUE CE BALAYAGE POSE, et que rien d'autre ne posait.**
 *
 * Pas « combien de code est couvert » — *« quelle troncature personne ne
 * regarde ? »*. C'est la deuxième question qui a coûté ce lot : quatre lots
 * de « tri » (D235 → D238) avaient corrigé ce qu'on leur montrait, et le
 * retour disait toujours « bug de tri ». La réponse n'était pas dans ce qui
 * avait été corrigé, elle était dans ce que personne n'avait ouvert.
 *
 * ── CE QU'UN `take` SANS `orderBy` FAIT VRAIMENT ────────────────────────────
 * Prisma rend alors les documents dans l'ordre **naturel** de Mongo : non
 * garanti, non stable, et sans rapport avec ce que l'écran veut montrer. Les
 * conséquences diffèrent selon que l'ensemble **se vide** ou non :
 *
 *   · un lot qui CONVERGE (la ligne traitée quitte le `where`) draine son
 *     arriéré dans le désordre — gênant, pas grave ;
 *   · un lot qui NE CONVERGE PAS sert toujours la même tête, et **sa queue
 *     n'est jamais atteinte**. *Une file qu'on sert toujours par le même bout
 *     n'est pas une file.*
 *
 * Le balayage ne sait pas distinguer les deux — c'est au lecteur de le faire.
 * Il exige donc une DÉCISION pour chaque troncature : un ordre, ou une
 * exception nommée avec sa raison.
 *
 * ── POURQUOI UNE EXCEPTION DOIT PORTER UNE PROPRIÉTÉ ────────────────────────
 * Et jamais un coût (D109) : « ajouter un index coûterait cher » n'est pas une
 * raison, c'est un report. « Cet ensemble ne dépasse jamais trois lignes par
 * construction » en est une — elle reste vraie quand le planning change.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const DEPOT = resolve(__dirname, '..', '..', '..', '..');
const SERVICES = [
  'auth-service',
  'trip-service',
  'deal-service',
  'notification-service',
  'message-service',
] as const;

/**
 * LES TRONCATURES ADMISES, chacune avec une raison qui est une PROPRIÉTÉ.
 *
 * Vide à la naissance de cette fiche, et c'est volontaire : les trois cas
 * trouvés par le balayage ont tous été **corrigés**, aucun n'a été excusé.
 * *Une liste d'exceptions qui naît pleine est une dette qui naît acquise.*
 */
const EXCEPTIONS: Record<string, string> = {};

/**
 * **LE DÉPOUILLEMENT DES COMMENTAIRES, et il s'est payé ici même.**
 *
 * Le premier jet de ce balayage lisait la source brute. Les commentaires que
 * D260 vient d'écrire CITENT `take: 200` pour expliquer pourquoi il n'y est
 * plus — et le détecteur les a pris pour du code. *On vise un usage, jamais
 * une orthographe*, et c'est la sixième fois dans ce dépôt que le piège est
 * **dans le détecteur lui-même**.
 *
 * Les longueurs sont PRÉSERVÉES (espaces et sauts de ligne) : un dépouillement
 * qui raccourcit décale tous les numéros de ligne qu'on rapporte ensuite.
 */
function sansCommentaires(source: string): string {
  const blanchir = (bloc: string) => bloc.replace(/[^\n]/g, ' ');
  return source
    .replace(/\/\*[\s\S]*?\*\//g, blanchir)
    .replace(/(^|[^:])\/\/[^\n]*/g, (m, avant: string) => avant + blanchir(m.slice(avant.length)));
}

/** Tous les `.ts` de production des cinq services. */
function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((entree) => {
    const chemin = join(dossier, entree);
    if (statSync(chemin).isDirectory()) return fichiers(chemin);
    if (!chemin.endsWith('.ts')) return [];
    if (chemin.endsWith('.spec.ts') || chemin.endsWith('.d.ts')) return [];
    return [chemin];
  });
}

type Lecture = { fichier: string; ligne: number; tronque: boolean; ordonne: boolean };

/**
 * Chaque `findMany` / `findFirst` et ce qu'il contient.
 *
 * On lit l'appel **en comptant ses accolades** plutôt qu'avec une expression
 * régulière gourmande : un objet imbriqué (`where: { OR: [...] }`) ferme des
 * accolades que n'importe quel `.*?` prendrait pour la fin de l'appel. *Un
 * balayage qui s'arrête à la première accolade mesure le début des appels.*
 */
function lectures(): Lecture[] {
  const sortie: Lecture[] = [];
  for (const service of SERVICES) {
    const racine = join(DEPOT, 'apps', service, 'src');
    for (const fichier of fichiers(racine)) {
      const source = sansCommentaires(readFileSync(fichier, 'utf8'));
      for (const m of source.matchAll(/\.(findMany|findFirst)\(\s*\{/g)) {
        let i = m[0].length + m.index! - 1;
        const debut = i;
        let profondeur = 0;
        while (i < source.length) {
          if (source[i] === '{') profondeur += 1;
          else if (source[i] === '}') {
            profondeur -= 1;
            if (profondeur === 0) break;
          }
          i += 1;
        }
        const appel = source.slice(debut, i + 1);
        sortie.push({
          fichier: relative(DEPOT, fichier),
          ligne: source.slice(0, m.index!).split('\n').length,
          tronque: /\btake\s*:/.test(appel),
          /**
           * **`orderBy` S'ÉCRIT AUSSI EN ABRÉGÉ**, et le premier jet de cette
           * fiche l'ignorait : `trip-search.controller.ts` passe `orderBy,`
           * (la variable porte le nom de la clé) et était accusé à tort.
           *
           * *Un faux positif dans un balayage coûte autant qu'un trou, parce
           * qu'on finit par le désactiver* (D110).
           */
          ordonne: /\borderBy\s*[,:}]/.test(appel),
        });
      }
    }
  }
  return sortie;
}

const TOUTES = lectures();

describe('D260 ① le balayage a vraiment balayé', () => {
  it('il lit les cinq services, et il en trouve beaucoup', () => {
    // Un balayage qui ne balaie rien est vert pour la pire des raisons (D104).
    // Mesuré le 10/12/2026 : 196 appels. Le plancher laisse respirer le dépôt
    // sans laisser passer un balayage qui se serait cassé.
    expect(TOUTES.length).toBeGreaterThan(150);
    for (const service of SERVICES) {
      expect(TOUTES.some((l) => l.fichier.includes(service))).toBe(true);
    }
  });

  it('il distingue bien les appels tronqués des autres', () => {
    // Si ce compte tombait à zéro, le balayage aurait cessé de voir les `take`
    // et dirait « aucun défaut » en ne regardant rien.
    expect(TOUTES.filter((l) => l.tronque).length).toBeGreaterThan(10);
  });
});

describe('D260 ② TOUTE TRONCATURE PORTE UN ORDRE, ou elle est nommée', () => {
  it('aucune lecture ne tronque sans ordonner', () => {
    /**
     * **LA FICHE DU LOT.** Trois cas existaient sur 196 lectures, et aucune
     * relecture n'aurait produit ce chiffre : la liste des conversations, le
     * rappel d'onboarding, la rédaction des destinataires.
     *
     * Si cette liste n'est pas vide : soit on ajoute l'`orderBy` que l'usage
     * réclame, soit on ajoute une ligne à `EXCEPTIONS` avec sa raison. Les
     * deux sont des décisions ; l'oubli silencieux n'en est pas une.
     */
    const aveugles = TOUTES.filter((l) => l.tronque && !l.ordonne)
      .map((l) => `${l.fichier}:${l.ligne}`)
      .filter((cle) => !(cle.split(':')[0] in EXCEPTIONS));
    expect(aveugles).toEqual([]);
  });

  it('chaque exception porte une RAISON, et c’est une propriété', () => {
    // `Object.values` et non `Object.entries` : le nom ne sert pas ici, et
    // une liaison déstructurée inutilisée est une erreur TS6133 — que seul
    // `TypeScript (fiches de test)` voit, parce que les neuf autres
    // typechecks EXCLUENT les `.spec.ts`.
    for (const raison of Object.values(EXCEPTIONS)) {
      expect(raison.length).toBeGreaterThan(30);
      // *Une raison qui est un COÛT est une dette déguisée en exception* (D109).
      for (const mot of ['coût', 'cher', 'plus tard', 'pour l’instant', 'TODO']) {
        expect(raison.toLowerCase()).not.toContain(mot.toLowerCase());
      }
    }
  });

  it('et une exception qui ne désigne plus rien est un reste', () => {
    // *Une exception qui survit à son objet devient un mensonge* (A224 lot 5).
    const presents = new Set(TOUTES.map((l) => l.fichier));
    for (const nom of Object.keys(EXCEPTIONS)) expect(presents.has(nom)).toBe(true);
  });
});

describe('D260 ③ les trois sites corrigés portent la clé que leur USAGE réclame', () => {
  const lire = (chemin: string) => readFileSync(join(DEPOT, chemin), 'utf8');

  it('la liste des conversations trie sur le repli de son propre tri', () => {
    /**
     * `activiteDuFil` retombe sur `acceptedAt ?? createdAt` : la troncature
     * garde donc les cent deals les plus récemment engagés, et ne peut pas
     * contredire le tri appliqué juste après. *Une troncature qui n'emploie
     * pas la clé du tri qui la suit choisit les lignes que le tri va rejeter.*
     */
    const source = lire('apps/message-service/src/services/conversation.service.ts');
    const i = source.indexOf('status: { in: [...CONVERSATION_OPEN_STATUSES] }');
    expect(i).toBeGreaterThan(0);
    const appel = source.slice(i, i + 1600);
    expect(appel).toContain("orderBy: [{ acceptedAt: 'desc' }, { createdAt: 'desc' }]");
    expect(appel).toContain('take: 100');
    // Et le repli du tri emploie bien les deux mêmes champs.
    const repli = source.slice(source.indexOf('function activiteDuFil'), source.indexOf('function activiteDuFil') + 400);
    expect(repli).toContain('acceptedAt');
    expect(repli).toContain('createdAt');
  });

  it('les deux files d’attente se servent par le PLUS ANCIEN', () => {
    for (const chemin of [
      'apps/auth-service/src/cron/onboarding-reminder.cron.ts',
      'apps/deal-service/src/services/recipient-redaction.service.ts',
    ]) {
      // Source DÉPOUILLÉE : le premier `take:` du fichier est, sans cela, celui
      // que le commentaire de D260 cite pour expliquer le défaut corrigé.
      const source = sansCommentaires(lire(chemin));
      const i = source.indexOf('take:');
      expect(i).toBeGreaterThan(0);
      expect(source.slice(Math.max(0, i - 400), i)).toContain('orderBy: { createdAt: "asc" }');
    }
  });

  it('**ET LE BUDGET PARTAGÉ A DISPARU** — plus un seul `take` sur les messages de tous les fils', () => {
    /**
     * C'était le cœur du défaut : un `take: 200` commun à toutes les
     * conversations. *Un budget partagé est le défaut lui-même, pas sa
     * taille* — le monter à mille l'aurait seulement éloigné.
     */
    const source = sansCommentaires(
      readFileSync(join(DEPOT, 'apps/message-service/src/services/conversation.service.ts'), 'utf8')
    );
    /**
     * On vise l'USAGE : une lecture de MESSAGES portant sur plusieurs fils à
     * la fois. `conversationId: { in: convIds }` reste légitime pour les
     * rendez-vous, qui ne tronquent pas — le premier jet de cette fiche
     * l'interdisait et accusait une requête saine.
     */
    const lectureDeMessages = /prisma\.message\.findMany\(\{[^}]*in: convIds/.test(source);
    expect(lectureDeMessages).toBe(false);
    expect(source).not.toContain('take: 200');
    // Et le remplacement est bien là : un dernier message PAR fil.
    expect(source).toContain('prisma.message.findFirst({');
  });
});
