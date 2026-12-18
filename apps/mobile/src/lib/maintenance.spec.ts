/**
 * maintenance.spec.ts — la maintenance se réagit, elle ne se sonde pas (R32.5, D293)
 * ===================================================================================
 * Trois natures :
 *
 *   ① la **règle** — reconnaître le refus, lire le texte dans la bonne langue,
 *     compter les minutes ;
 *   ② la **mémoire** — un seul endroit sait, et il ne se réveille pas pour rien ;
 *   ③ les **branchements** — le client signale et lève, le bandeau est monté
 *     une fois, et **personne ne sonde**.
 *
 * Le troisième est le plus utile : il garde la DÉCISION (réagir plutôt que
 * sonder), que rien d'autre ne tient.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  CODE_DE_MAINTENANCE,
  LANGUES_DU_MESSAGE,
  METHODES_QUI_LEVENT,
  STATUT_DE_MAINTENANCE,
  cEstUneEcriture,
  cEstUneMaintenance,
  etatDepuisLeRefus,
  messageDeMaintenance,
  minutesAvantReessai,
  secondesAvantReessai,
} from './maintenance';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const SRC = resolve(__dirname, '..');
const lire = (p: string) => readFileSync(resolve(SRC, p), 'utf8');

/** Le refus TEL QUE la passerelle le sert — relevé dans `libs/maintenance.ts`. */
const REFUS = {
  code: 'MAINTENANCE',
  message: 'Maintenance en cours, la plateforme est en lecture seule.',
  messages: { fr: 'Maintenance en cours.', en: 'Maintenance in progress.' },
  retryAfterSeconds: 300,
  details: { code: 'MAINTENANCE' },
};

/* ══ ① LA RÈGLE ═══════════════════════════════════════════════════════════ */

describe('cEstUneMaintenance — le statut ET le code', () => {
  it('reconnaît le refus de la passerelle', () => {
    expect(cEstUneMaintenance({ status: 503, code: 'MAINTENANCE' })).toBe(true);
    expect(STATUT_DE_MAINTENANCE).toBe(503);
    expect(CODE_DE_MAINTENANCE).toBe('MAINTENANCE');
  });

  /**
   * **UN 503 SANS CODE EST UNE PANNE.** *La dire « maintenance » serait
   * promettre un retour que personne n'a annoncé* — et un code sans 503 ne
   * vient pas de cette passerelle.
   */
  it.each([
    ['un 503 nu (une panne)', { status: 503, code: null }],
    ['un 503 avec un autre code', { status: 503, code: 'UPSTREAM_DOWN' }],
    ['le code sans le statut', { status: 409, code: 'MAINTENANCE' }],
    ['un 502', { status: 502, code: 'MAINTENANCE' }],
    ['rien', undefined],
    ['null', null],
    ['une chaîne', 'MAINTENANCE'],
  ])('refuse %s', (_quoi, erreur) => {
    expect(cEstUneMaintenance(erreur)).toBe(false);
  });
});

describe('messageDeMaintenance — le texte de l’administrateur, pas le nôtre', () => {
  it('rend la langue demandée', () => {
    expect(messageDeMaintenance(REFUS, 'fr')).toBe('Maintenance en cours.');
    expect(messageDeMaintenance(REFUS, 'en')).toBe('Maintenance in progress.');
  });

  /**
   * **UN TEXTE DANS LA MAUVAISE LANGUE VAUT MIEUX QU'UN ÉCRAN MUET SUR UNE
   * PANNE** — le même arbitrage que les e-mails, qui retombent sur la langue de
   * la requête plutôt que de ne rien envoyer.
   */
  it('retombe sur l’autre langue quand la sienne est vide', () => {
    const corps = { messages: { fr: '', en: 'Read-only right now.' } };
    expect(messageDeMaintenance(corps, 'fr')).toBe('Read-only right now.');
  });

  it('retombe sur le `message` de premier niveau quand les deux sont vides', () => {
    const corps = { message: 'Plateforme en lecture seule.', messages: { fr: '', en: '  ' } };
    expect(messageDeMaintenance(corps, 'fr')).toBe('Plateforme en lecture seule.');
  });

  /**
   * **`null` VEUT DIRE « PARLE AVEC TES MOTS ».** Le snapshot par défaut du
   * serveur porte `{ fr: '', en: '' }` : *un écran qui dépend d'un texte qu'on
   * peut laisser vide doit savoir parler seul.*
   */
  it.each([
    ['tout vide', { message: '', messages: { fr: '', en: '' } }],
    ['aucun message', {}],
    ['des messages qui ne sont pas un objet', { messages: 'nope' }],
    ['rien', undefined],
    ['null', null],
  ])('rend null sur %s — l’écran parlera seul', (_quoi, corps) => {
    expect(messageDeMaintenance(corps, 'fr')).toBeNull();
  });

  it('une langue inconnue lit l’anglais, pas rien', () => {
    expect(messageDeMaintenance(REFUS, 'es')).toBe('Maintenance in progress.');
    expect(LANGUES_DU_MESSAGE).toEqual(['fr', 'en']);
  });

  it('ne recopie aucune phrase : le module ne porte AUCUN texte', () => {
    const source = sansCommentaires(lire('lib/maintenance.ts'));
    /**
     * **`[^'\n]` ET NON `[^']` — mon premier jet traversait les retours à la
     * ligne** et avalait des blocs de code entiers entre deux apostrophes
     * éloignées : il voyait 68 « phrases » là où le module n'en porte aucune.
     * *Une classe de caractères qui ignore les retours à la ligne ne délimite
     * rien* — quatrième détecteur menteur de la semaine, et le même remède :
     * borner.
     */
    const chaines = [...source.matchAll(/'([^'\n]{4,})'/g)].map((m) => m[1]);
    expect(chaines.filter((c) => c.includes(' '))).toEqual([]);
    // Et le balayage prouve qu'il a vu quelque chose.
    expect(chaines.length).toBeGreaterThan(0);
  });
});

describe('le délai — servi par le serveur, jamais recopié', () => {
  it('lit les secondes et les minutes', () => {
    expect(secondesAvantReessai(REFUS)).toBe(300);
    expect(minutesAvantReessai(REFUS)).toBe(5);
  });

  /**
   * **ARRONDI VERS LE HAUT**, même décision que `delaiAvant` (D279, D287) : *un
   * délai annoncé trop court transforme une information en promesse non tenue*
   * — ici il ferait revenir le membre sur un refus identique.
   */
  it('arrondit vers le HAUT', () => {
    expect(minutesAvantReessai({ retryAfterSeconds: 61 })).toBe(2);
    expect(minutesAvantReessai({ retryAfterSeconds: 1 })).toBe(1);
  });

  it.each([
    ['rien', undefined],
    ['null', null],
    ['zéro', { retryAfterSeconds: 0 }],
    ['un négatif', { retryAfterSeconds: -10 }],
    ['du texte', { retryAfterSeconds: '300' }],
    ['un NaN', { retryAfterSeconds: Number.NaN }],
  ])('ne promet aucune heure sur %s', (_quoi, corps) => {
    expect(secondesAvantReessai(corps)).toBeNull();
    expect(minutesAvantReessai(corps)).toBeNull();
  });

  /**
   * **AUCUNE DURÉE PAR DÉFAUT N'EST ÉCRITE ICI.** *Une durée recopiée côté
   * client devient une seconde vérité, et la mauvaise* (D279, D290) — le
   * serveur sert `retryAfterSeconds`, et lui seul.
   */
  it('ne contient aucune durée en dur', () => {
    const source = sansCommentaires(lire('lib/maintenance.ts'));
    expect(source).not.toMatch(/\b(300|600|RETRY_AFTER|DELAI_PAR_DEFAUT)\b/);
  });
});

describe('etatDepuisLeRefus — ce que l’écran affiche', () => {
  it('assemble le texte et les minutes', () => {
    expect(etatDepuisLeRefus(REFUS, 'fr')).toEqual({
      message: 'Maintenance en cours.',
      minutes: 5,
    });
  });

  it('un refus sans rien donne deux `null`, et l’écran s’en arrange', () => {
    expect(etatDepuisLeRefus({}, 'fr')).toEqual({ message: null, minutes: null });
  });
});

describe('cEstUneEcriture — ce qui prouve la levée', () => {
  it.each(METHODES_QUI_LEVENT)('%s est une écriture', (methode) => {
    expect(cEstUneEcriture(methode)).toBe(true);
    expect(cEstUneEcriture(methode.toLowerCase())).toBe(true);
  });

  /**
   * **LES LECTURES NE PROUVENT RIEN.** Elles passaient déjà pendant la
   * maintenance : *un signal qui vaut dans les deux états n'est pas un signal*
   * — le défaut compté trois fois dans ce dépôt.
   */
  it.each([['GET', 'GET'], ['HEAD', 'HEAD'], ['rien', undefined], ['null', null]])(
    '%s ne lève pas la maintenance',
    (_quoi, methode) => {
      expect(cEstUneEcriture(methode)).toBe(false);
    }
  );

  it('les quatre méthodes sont celles que la passerelle bloque', () => {
    // Relevé dans `packages/libs/maintenance/index.ts`
    // (`MAINTENANCE_WRITE_METHODS`) : les deux listes doivent coïncider, sinon
    // le client lèverait sur une méthode que le serveur n'a jamais bloquée.
    const partage = readFileSync(
      resolve(SRC, '../../../packages/libs/maintenance/index.ts'),
      'utf8'
    );
    const debut = partage.indexOf('MAINTENANCE_WRITE_METHODS');
    expect(debut).toBeGreaterThanOrEqual(0); // la tranche prouve sa borne (D98)
    const ligne = partage.slice(debut, partage.indexOf(';', debut));
    for (const methode of METHODES_QUI_LEVENT) expect(ligne).toContain(`"${methode}"`);
    expect([...ligne.matchAll(/"[A-Z]+"/g)]).toHaveLength(METHODES_QUI_LEVENT.length);
  });
});

/* ══ ② LA MÉMOIRE ═════════════════════════════════════════════════════════ */

describe('la mémoire : un seul endroit sait', () => {
  const STORE = sansCommentaires(lire('lib/maintenance-store.ts'));

  /**
   * **ELLE NE SE RÉVEILLE PAS POUR RIEN.** Deux refus identiques ne doivent pas
   * prévenir les abonnés : *une écriture qui repose la même valeur réveille tout
   * l'arbre pour rien* (le défaut payé par D286 sur les mesures de pastilles).
   */
  it('deux refus identiques ne préviennent pas deux fois', () => {
    expect(STORE).toContain('etat.message === nouveau.message && etat.minutes === nouveau.minutes');
  });

  /**
   * **ET UNE LEVÉE SANS MAINTENANCE NE PRÉVIENT PERSONNE.** C'est le cas
   * ORDINAIRE : chaque écriture qui réussit appelle `leverLaMaintenance`, et il
   * n'y a presque jamais de maintenance en cours. *Un signal émis à chaque
   * succès n'est pas un signal, c'est un bruit de fond* — et il réveillerait
   * l'arbre à chaque publication, chaque message, chaque réservation.
   *
   * Deux assertions SÉPARÉES de la précédente, et non deux `expect` dans une
   * seule fiche : *une fiche qui garde deux choses ne dit pas laquelle est
   * tombée* — mesuré sur ce lot même, où le contre-essai de la levée rougissait
   * une fiche portant le nom du refus.
   */
  it('une levée sans maintenance en cours ne prévient personne', () => {
    const debut = STORE.indexOf('export function leverLaMaintenance');
    expect(debut).toBeGreaterThanOrEqual(0);
    const corps = STORE.slice(debut, STORE.indexOf('\n}', debut));
    expect(corps).toContain('if (etat === null) return;');
  });

  it('elle expose le contrat de `useSyncExternalStore`', () => {
    for (const nom of ['getMaintenance', 'subscribeMaintenance', 'useMaintenance']) {
      expect(STORE).toContain(`export function ${nom}`);
    }
  });
});

/* ══ ③ LES BRANCHEMENTS, ET LA DÉCISION QU'ILS GARDENT ════════════════════ */

describe('le client réagit, et PERSONNE ne sonde', () => {
  const CLIENT = sansCommentaires(lire('lib/api/client.ts'));

  it('un refus de maintenance est signalé, avec la langue du lecteur', () => {
    expect(CLIENT).toContain('cEstUneMaintenance(erreur)');
    expect(CLIENT).toContain('signalerUneMaintenance(etatDepuisLeRefus(erreur.corps, currentLocale()))');
  });

  it('une ÉCRITURE réussie lève, et rien d’autre', () => {
    expect(CLIENT).toContain("cEstUneEcriture(options.method)) leverLaMaintenance()");
  });

  /**
   * **LE CORPS DU REFUS EST GARDÉ, et c'est là le vrai D102 de ce lot.**
   * `toApiError` projetait et jetait `messages` et `retryAfterSeconds`, qui
   * vivent au premier niveau. *Une projection jette ce qu'elle ne déclare pas.*
   */
  it('`toApiError` garde le corps du refus', () => {
    const debut = CLIENT.indexOf('async function toApiError');
    expect(debut).toBeGreaterThanOrEqual(0);
    const corps = CLIENT.slice(debut, CLIENT.indexOf('\n}', debut));
    expect(corps).toContain('corps = body as Record<string, unknown>');
    expect(corps).toContain('details, corps)');
  });

  /**
   * **LA DÉCISION DU LOT : AUCUN SONDAGE.** Le site relit `/maintenance` toutes
   * les 60 s ; le transposer ici serait de la batterie dépensée pour une
   * information qu'on reçoit déjà. Cette fiche garde la décision, que rien
   * d'autre ne tient.
   */
  it('aucun fichier du mobile n’appelle `/maintenance` ni ne pose d’intervalle pour elle', () => {
    const fautifs: string[] = [];
    (function descendre(dossier: string) {
      for (const entree of readdirSync(dossier, { withFileTypes: true })) {
        const chemin = join(dossier, entree.name);
        if (entree.isDirectory()) {
          descendre(chemin);
          continue;
        }
        if (!/\.tsx?$/.test(entree.name) || /\.spec\./.test(entree.name)) continue;
        const source = sansCommentaires(readFileSync(chemin, 'utf8'));
        if (/['"`]\/maintenance/.test(source)) fautifs.push(`${chemin}: appelle /maintenance`);
        if (/setInterval/.test(source) && /maintenance/i.test(source)) {
          fautifs.push(`${chemin}: sonde la maintenance`);
        }
      }
    })(SRC);
    expect(fautifs).toEqual([]);
  });
});

describe('le bandeau : un seul endroit le dit', () => {
  const BANDEAU = sansCommentaires(lire('components/bandeau-de-maintenance.tsx'));

  it('il est monté UNE fois, à la racine', () => {
    const racine = sansCommentaires(lire('app/_layout.tsx'));
    expect([...racine.matchAll(/<BandeauDeMaintenance \/>/g)]).toHaveLength(1);
    // Et nulle part ailleurs : *une condition globale se dit à un seul endroit.*
    const ailleurs: string[] = [];
    (function descendre(dossier: string) {
      for (const entree of readdirSync(dossier, { withFileTypes: true })) {
        const chemin = join(dossier, entree.name);
        if (entree.isDirectory()) {
          descendre(chemin);
          continue;
        }
        if (!/\.tsx$/.test(entree.name) || /\.spec\./.test(entree.name)) continue;
        // SEUL le layout racine est excusé — un `_layout.tsx` niché qui
        // monterait un second bandeau est exactement le défaut visé.
        if (chemin === resolve(SRC, 'app/_layout.tsx')) continue;
        if (chemin.endsWith('bandeau-de-maintenance.tsx')) continue;
        if (sansCommentaires(readFileSync(chemin, 'utf8')).includes('BandeauDeMaintenance')) ailleurs.push(chemin);
      }
    })(SRC);
    expect(ailleurs).toEqual([]);
  });

  /**
   * **IL NE SE FERME PAS À LA MAIN.** *Un bandeau qu'on peut fermer sur un état
   * qui dure est un bandeau qu'on ferme puis qu'on oublie* — et le membre
   * retrouverait un refus sans explication au geste suivant.
   */
  it('aucune croix, aucun geste de fermeture', () => {
    expect(BANDEAU).not.toMatch(/Pressable|onPress|fermer|dismiss/i);
  });

  /**
   * **CE N'EST PAS UN ÉCRAN DE PANNE** : les lectures passent, donc le bandeau
   * ne couvre rien.
   *
   * **On vise le style DU BANDEAU, pas le fichier** : mon premier jet
   * interdisait `flex: 1` partout et rougissait sur la colonne de texte
   * interne, qui en a légitimement besoin. *Une assertion qui cherche dans un
   * fichier trouve le voisin.*
   */
  it('ne couvre pas l’écran et n’arrête rien', () => {
    const debut = BANDEAU.indexOf('  bandeau: {');
    expect(debut).toBeGreaterThanOrEqual(0); // la tranche prouve sa borne (D98)
    const style = BANDEAU.slice(debut, BANDEAU.indexOf('\n  },', debut));
    expect(style).not.toMatch(/absoluteFill|position: 'absolute'|flex: 1|height:/);
  });

  it('il s’annonce au lecteur d’écran', () => {
    expect(BANDEAU).toContain('accessibilityLiveRegion="polite"');
    expect(BANDEAU).toContain('accessibilityRole="alert"');
  });

  it('il préfère le texte du serveur, et parle seul quand il est vide', () => {
    expect(BANDEAU).toContain("etat.message ?? t('parDefaut')");
  });

  it.each(['fr', 'en'] as const)('%s : ses trois textes existent', (langue) => {
    const d = JSON.parse(lire(`../messages/${langue}/maintenance.json`)) as Record<string, string>;
    for (const cle of ['titre', 'parDefaut', 'reessai']) {
      expect(typeof d[cle]).toBe('string');
      expect(d[cle].trim().length).toBeGreaterThan(0);
    }
    // Le pluriel détache le `#` du texte — le défaut de D280 (« 50min »).
    expect(d.reessai).toContain('plural');
    expect(d.reessai).not.toMatch(/#[A-Za-z]/);
  });

  /**
   * **LE TEXTE DE REPLI DIT CE QUI MARCHE ENCORE**, parce que les lectures
   * passent : *on n'arrête pas une app qui marche à moitié, on dit ce qui ne
   * marche pas.*
   */
  it.each(['fr', 'en'] as const)('%s : le repli dit que la consultation marche', (langue) => {
    const d = JSON.parse(lire(`../messages/${langue}/maintenance.json`)) as Record<string, string>;
    expect(d.parDefaut.length).toBeGreaterThan(40);
    expect(d.parDefaut).toMatch(langue === 'fr' ? /consulter/i : /browse/i);
  });
});
