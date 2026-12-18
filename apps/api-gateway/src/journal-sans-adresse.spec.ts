/**
 * journal-sans-adresse.spec.ts — aucune adresse dans les logs (R16.4, D263)
 * ================================================================================
 * **CE QUI A ÉTÉ MESURÉ, ET QUI TENAIT EN DEUX LIGNES DE CODE.**
 *
 * `main.ts` monte `morgan("dev")`, dont le format est `:method :url :status …`.
 * Le jeton `:url` rend `req.originalUrl || req.url` — **query string comprise**
 * (lu dans `node_modules/morgan/index.js`, jamais supposé). L'autocomplétion de
 * lieux étant un **GET** dont le texte tapé est un paramètre d'URL, chaque
 * `GET /api/places/autocomplete?input=12+rue+de+la+Paix` était écrit tel quel.
 *
 * Et un **second chemin** menait au même secret, vers un TIERS :
 * `captureServerError` envoyait `extra.path = req.originalUrl` à Sentry.
 *
 * ── CE QUE CETTE FICHE GARDE, ET POURQUOI LE RECENSEMENT EST LA PIÈCE CLÉ ────
 * Une liste de paramètres sensibles écrite aujourd'hui est fausse au prochain
 * paramètre ajouté, **en silence**. Le dernier bloc confronte donc **chaque
 * clé** des schémas de query du contrat à deux ensembles : rédigée, ou
 * exceptée **avec une raison**. Un paramètre neuf non classé rougit.
 *
 * C'est le motif d'A224 lot 5 et de D252 : *la couverture répond « combien de
 * code tourne » ; un recensement répond « qu'est-ce que personne ne regarde »,
 * et c'est la seconde question qui coûte cher.*
 *
 * Le contrat est lu au `readFileSync`, **jamais importé** (D93) : un `import`
 * à travers une frontière de projet est une dépendance de construction.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  MARQUE_DE_REDACTION,
  PARAMETRES_SENSIBLES,
  redigerLUrl,
} from '../../../packages/libs/journal/url-sans-adresse';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const RACINE = resolve(__dirname, '../../..');
const lire = (chemin: string): string => readFileSync(resolve(RACINE, chemin), 'utf8');

/* ══ ① La règle elle-même ════════════════════════════════════════════════ */

describe('redigerLUrl — la valeur part, le nom reste', () => {
  it('rédige l’adresse tapée dans l’autocomplétion', () => {
    const rendu = redigerLUrl('/api/places/autocomplete?input=12+rue+de+la+Paix&language=fr');
    expect(rendu).not.toContain('rue');
    expect(rendu).not.toContain('Paix');
    expect(rendu).toContain(`input=${MARQUE_DE_REDACTION}`);
  });

  it('garde le NOM du paramètre : un journal doit rester diagnosticable', () => {
    // *Rédiger n'est pas effacer.* Sans le nom, on ne sait plus quelle requête
    // a échoué — un défaut de confidentialité remplacé par un défaut de
    // diagnostic n'est pas un progrès.
    expect(redigerLUrl('/api/places/autocomplete?input=secret')).toContain('input=');
  });

  it('rédige aussi le placeId : il ne dit pas la rue, mais il la retrouve', () => {
    const rendu = redigerLUrl('/api/places/details?placeId=ChIJd8BlQ2BZwokRAFUEcm_qrcA');
    expect(rendu).not.toContain('ChIJ');
    expect(rendu).toContain(`placeId=${MARQUE_DE_REDACTION}`);
  });

  it('laisse intacts le chemin et les paramètres qui ne désignent aucun lieu', () => {
    const url = '/api/places/autocomplete?language=fr&countryCode=FR&sessionToken=abc-123';
    expect(redigerLUrl(url)).toBe(url);
  });

  it('ne touche à RIEN quand il n’y a pas de query', () => {
    expect(redigerLUrl('/api/trips/search')).toBe('/api/trips/search');
  });

  it('ne réécrit pas l’encodage des valeurs gardées', () => {
    // `URLSearchParams` normaliserait `+` en `%20` et inversement : le journal
    // cesserait de montrer ce qui est VRAIMENT passé sur le fil.
    const url = '/api/trips/search?from=Paris%20Nord&to=Abidjan+Plateau';
    expect(redigerLUrl(url)).toBe(url);
  });

  it('une entrée vide ou absurde ne propage rien', () => {
    expect(redigerLUrl('')).toBe('');
    expect(redigerLUrl(undefined as unknown as string)).toBe('');
    // Un couple sans `=` est laissé tel quel : il ne porte pas de valeur.
    expect(redigerLUrl('/x?drapeau')).toBe('/x?drapeau');
  });

  it('rédige TOUTES les occurrences, pas seulement la première', () => {
    const rendu = redigerLUrl('/x?input=a&language=fr&input=b');
    expect(rendu).not.toMatch(/input=(a|b)/);
    expect(rendu.match(new RegExp(`input=\\${MARQUE_DE_REDACTION[0]}`, 'g'))).toHaveLength(2);
  });
});

/* ══ ② Les DEUX consommateurs l’emploient vraiment ═══════════════════════ */

describe('les deux chemins de sortie sont fermés', () => {
  it('le gateway REMPLACE le jeton `url` AVANT de monter morgan', () => {
    // L'ordre compte : un jeton redéfini après le montage ne s'applique pas au
    // format déjà compilé. *On vise un usage, jamais une orthographe* — donc on
    // compare deux POSITIONS, pas la présence d'un mot.
    const source = sansCommentaires(lire('apps/api-gateway/src/main.ts'));
    const jeton = source.indexOf('morgan.token("url"');
    const montage = source.indexOf('app.use(morgan(');
    expect(jeton).toBeGreaterThan(0);
    expect(montage).toBeGreaterThan(jeton);
    expect(source.slice(jeton, montage)).toContain('redigerLUrl');
  });

  it('Sentry ne reçoit JAMAIS un chemin brut', () => {
    const source = sansCommentaires(lire('packages/error-handler/sentry.ts'));
    expect(source).toContain('redigerLUrl');
    // Le défaut d'origine, mot pour mot : `path: req?.originalUrl ?? req?.url`.
    expect(source).not.toMatch(/path:\s*req\?\.originalUrl/);
  });

  it('aucun des deux ne garde une seconde route vers l’URL brute', () => {
    // Un `console.log(req.originalUrl)` ajouté plus tard rouvrirait la porte
    // que ce lot ferme, sans qu'aucune des fiches ci-dessus ne bronche.
    for (const fichier of ['apps/api-gateway/src/main.ts', 'packages/error-handler/sentry.ts']) {
      const source = sansCommentaires(lire(fichier));
      expect(source).not.toMatch(/console\.\w+\([^)]*originalUrl/);
    }
  });
});

/* ══ ③ LE RECENSEMENT — ce qui empêche la règle de pourrir ═══════════════ */

/**
 * Les paramètres de query du contrat qui ne désignent AUCUN lieu, avec leur
 * raison. **La raison est obligatoire** : une exception sans raison est une
 * omission déguisée (A224 lot 5).
 */
const EXCEPTIONS: Record<string, string> = {
  language:
    'Une langue d’affichage. Elle ne désigne ni ne restreint un lieu, et figure déjà dans l’en-tête x-locale.',
  sessionToken:
    'Un jeton opaque fabriqué par le client pour grouper la facturation Google. Il ne porte aucune donnée du membre.',
  countryCode:
    'Un pays sur deux lettres (ISO 3166-1). Trop large pour identifier qui que ce soit, et nécessaire au diagnostic d’un filtre.',
  genre:
    'Le type de lieu demandé (ville, adresse). Une catégorie, jamais une position : elle ne désigne aucun lieu précis.',
};

describe('recensement — tout paramètre de query du contrat est classé', () => {
  const CONTRAT = 'packages/libs/api-contracts/src/places/places.schema.ts';

  /** Les clés déclarées par les schémas de query, lues dans le fichier. */
  function clesDeQuery(): string[] {
    const source = sansCommentaires(lire(CONTRAT));
    const cles = new Set<string>();
    for (const nomSchema of ['PlaceAutocompleteQuerySchema', 'PlaceDetailsQuerySchema']) {
      const debut = source.indexOf(`export const ${nomSchema}`);
      expect(debut).toBeGreaterThan(0);
      const fin = source.indexOf('.strict()', debut);
      expect(fin).toBeGreaterThan(debut);
      for (const trouve of source.slice(debut, fin).matchAll(/^\s{4}(\w+):/gm)) {
        cles.add(trouve[1]);
      }
    }
    return [...cles];
  }

  it('le recensement a bien recensé quelque chose', () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    expect(clesDeQuery().length).toBeGreaterThanOrEqual(5);
  });

  it('chaque paramètre est soit RÉDIGÉ, soit excepté AVEC sa raison', () => {
    const nonClasses = clesDeQuery().filter(
      (cle) => !PARAMETRES_SENSIBLES.includes(cle) && EXCEPTIONS[cle] === undefined
    );
    expect(nonClasses).toEqual([]);
  });

  it('une raison d’exception est une PHRASE, pas un mot', () => {
    for (const [cle, raison] of Object.entries(EXCEPTIONS)) {
      expect(`${cle}: ${raison}`.length).toBeGreaterThan(20);
      expect(raison.length).toBeGreaterThan(20);
    }
  });

  it('une exception qui ne désigne plus rien rougit', () => {
    // Sinon elle survit à son objet et devient un mensonge silencieux —
    // exactement ce qu'A224 lot 5 a trouvé dans son propre recensement.
    const cles = clesDeQuery();
    const orphelines = Object.keys(EXCEPTIONS).filter((cle) => !cles.includes(cle));
    expect(orphelines).toEqual([]);
  });

  it('aucun paramètre n’est à la fois rédigé ET excepté', () => {
    const doubles = PARAMETRES_SENSIBLES.filter((cle) => EXCEPTIONS[cle] !== undefined);
    expect(doubles).toEqual([]);
  });
});

/* ══ ④ LE RECENSEMENT ÉLARGI — R16.4 bis, 18/12/2026 ═════════════════════ */

/**
 * ⛔ **LE RECENSEMENT DU § ③ EST BORNÉ À PLACES, ET C'ÉTAIT SON SUJET.**
 *
 * D263 corrigeait le relais Places, donc son recensement lit
 * `places.schema.ts` — deux schémas, cinq clés. **C'est juste, et c'est
 * insuffisant** : `morgan` journalise l'URL de **toutes** les routes qui
 * traversent le gateway, pas seulement celles de Places.
 *
 * Confronté aux **cinq contrats OpenAPI** le 18/12/2026 : ils déclarent
 * **50 paramètres de requête**, et leurs propres descriptions en dénonçaient
 * **trois** qui partaient en clair :
 *
 *   · ⛔ `q` sur `GET /admin/users` — description du contrat, mot pour mot :
 *     **« Name, email, phone »**. *On expurgeait l'adresse tapée par le MEMBRE
 *     et on journalisait la recherche de son e-mail par un OPÉRATEUR.*
 *   · ⛔ `ip` sur `GET /admin/audit` — **« Adresse IP exacte »** ;
 *   · ⛔ `reason` sur les deux exports — le motif ≥ 20 caractères d'un export de
 *     données personnelles, **texte libre qui nomme souvent la personne**.
 *
 * *Une garde juste sur son périmètre reste muette hors de lui — et un périmètre
 * ne se devine pas, il se compare à ce que le produit expose.*
 */

/**
 * Les noms qui ÉVOQUENT une donnée sensible. On vise le nom, pas l'endpoint :
 * *une liste par point d'entrée serait une seconde vérité à tenir à jour*, et
 * elle échouerait **ouverte** sur une route ajoutée demain.
 */
const MOTIFS_SENSIBLES_BRUTS =
  /email|phone|\btel\b|token|secret|password|\bkey\b|input|place|address|adresse|query|search|\bq\b|\bname\b|\bnom\b|reason|motif|\bip\b|cookie|auth/i;

/**
 * ⛔ **LA CASSE CHAMEAU DOIT ÊTRE DÉCOUPÉE AVANT DE TESTER, ET C'EST LE
 * CONTRE-ESSAI CI-DESSOUS QUI L'A APPRIS — immédiatement.**
 *
 * `\bkey\b` **ne reconnaît pas** `apiKey`, et `\bname\b` **ne reconnaît pas**
 * `fullName` : entre `i` et `K` il n'y a aucune frontière de mot, les deux
 * étant des caractères de mot. Or **la casse chameau est la convention de ce
 * dépôt** (`userId`, `placeId`, `phoneE164`, `sessionToken`…).
 *
 * Le motif échouait donc **OUVERT** sur exactement les noms qu'il existe pour
 * attraper. On découpe `aB` en `a B` avant de tester.
 */
const MOTIFS_SENSIBLES = {
  test: (nom: string): boolean =>
    MOTIFS_SENSIBLES_BRUTS.test(nom.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase()),
};

/**
 * Ce que le motif attrape mais qui n'est PAS sensible, avec sa raison.
 * ⚠️ Deux seulement : *un détecteur qui réclame trente-cinq exceptions ne vise
 * pas la bonne chose* (R67).
 */
const NON_SENSIBLES: Record<string, string> = {
  sessionToken:
    'Examiné et laissé dehors : D263 l’a déjà classé (jeton opaque de facturation Google, aucune donnée du membre), et les VALEURS qu’il groupe sont déjà expurgées. On ne renverse pas une décision écrite avec un argument plus faible.',
  key: 'Le NOM d’un réglage de plateforme (`GET /admin/settings/history?key=pricing.commissionPct`), pris dans un catalogue public. Jamais une clé d’API — et le mot est gardé dans le motif pour que le jour où il en désigne une, la garde rougisse.',
};

describe('recensement ÉLARGI — les paramètres de query des CINQ contrats', () => {
  const SERVICES = ['trip-service', 'deal-service', 'notification-service', 'message-service', 'auth-service'];

  /** Tous les paramètres `in: query` déclarés par les cinq contrats. */
  function parametresDesContrats(): string[] {
    const noms = new Set<string>();
    for (const service of SERVICES) {
      const doc = JSON.parse(lire(`apps/${service}/openapi.json`)) as {
        paths?: Record<string, Record<string, { parameters?: { name: string; in: string }[] }>>;
      };
      for (const operations of Object.values(doc.paths ?? {})) {
        for (const op of Object.values(operations)) {
          for (const p of op?.parameters ?? []) {
            if (p.in === 'query') noms.add(p.name);
          }
        }
      }
    }
    return [...noms].sort();
  }

  it('le balayage a bien lu les cinq contrats', () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.*
    const noms = parametresDesContrats();
    expect(noms.length).toBeGreaterThanOrEqual(40);
    expect(noms).toContain('q');
    expect(noms).toContain('cursor');
  });

  it('⛔ tout paramètre au nom SENSIBLE est rédigé, ou excepté avec sa raison', () => {
    const nonClasses = parametresDesContrats().filter(
      (nom) =>
        MOTIFS_SENSIBLES.test(nom) &&
        !PARAMETRES_SENSIBLES.includes(nom) &&
        NON_SENSIBLES[nom] === undefined
    );
    expect(nonClasses).toEqual([]);
  });

  it('le motif ATTRAPE vraiment — contre-essai sur des noms qui n’existent pas encore', () => {
    // Un motif qui ne reconnaît rien laisserait passer le paramètre de demain.
    for (const futur of ['email', 'userEmail', 'phoneE164', 'resetToken', 'apiKey', 'searchText', 'fullName']) {
      expect(MOTIFS_SENSIBLES.test(futur)).toBe(true);
    }
  });

  it('et il ne sur-attrape pas — les filtres ordinaires restent lisibles', () => {
    // *Un faux positif coûte autant qu'un trou, parce qu'on finit par le désactiver.*
    for (const anodin of ['limit', 'cursor', 'sort', 'status', 'dateFrom', 'granularity', 'role', 'userId']) {
      expect(MOTIFS_SENSIBLES.test(anodin)).toBe(false);
    }
  });

  it('une raison de non-sensibilité est une PHRASE, pas un mot', () => {
    for (const [nom, raison] of Object.entries(NON_SENSIBLES)) {
      expect(`${nom}`.length).toBeGreaterThan(1);
      expect(raison.length).toBeGreaterThan(40);
    }
  });

  it('⛔ une exception qui ne désigne plus aucun paramètre ROUGIT', () => {
    // *Une exception qui survit à son objet devient un mensonge archivé.*
    const noms = parametresDesContrats();
    expect(Object.keys(NON_SENSIBLES).filter((n) => !noms.includes(n))).toEqual([]);
  });

  it('aucun paramètre n’est à la fois rédigé ET déclaré non sensible', () => {
    expect(PARAMETRES_SENSIBLES.filter((n) => NON_SENSIBLES[n] !== undefined)).toEqual([]);
  });

  it('les trois ajouts de R16.4 bis sont bien expurgés, et nommés', () => {
    for (const nom of ['q', 'ip', 'reason']) {
      expect(PARAMETRES_SENSIBLES).toContain(nom);
      expect(redigerLUrl(`/admin/users?${nom}=marven@example.com`)).not.toContain('marven@example.com');
    }
  });
});
