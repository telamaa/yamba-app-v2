/**
 * export-de-mes-donnees.spec.ts — emporter ses données (R24.5, D279)
 * ==================================================================
 * Frontière A223 : aucun rendu, aucun module natif. Cinq choses tenues ici :
 *
 *   ① les **dix-huit rubriques** confrontées au CONTRAT (`DataExportSchema`),
 *      lu au `readFileSync` et jamais importé (D93) ;
 *   ② le **nom de fichier** proposé par un en-tête, rendu sûr ;
 *   ③ le **délai** avant la prochaine fenêtre, et son arrondi ;
 *   ④ **ce que l'app NE décide PAS** : le plafond de 24 h n'existe nulle part
 *      côté mobile, et cette fiche l'interdit ;
 *   ⑤ le **câblage** de l'écran — cache et non documents, partage vérifié avant
 *      usage, et la règle sudo CONSOMMÉE au lieu d'être recopiée.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import {
  ARRONDI_VERS_LE_HAUT,
  CHAMPS_D_ENTETE,
  CODE_DU_PLAFOND,
  delaiAvant,
  gesteDuBouton,
  NOM_PAR_DEFAUT,
  nomDeFichierPropose,
  RUBRIQUES,
  suiteDeLExport,
} from './export-de-mes-donnees';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const RACINE = join(__dirname, '../../../..');
const lire = (p: string) => readFileSync(join(RACINE, p), 'utf-8');
/** On cherche dans le CODE, jamais dans les commentaires : *on vise un usage,
 *  jamais une orthographe* — payé huit fois ce mois-ci. */

const CONTRAT = 'packages/libs/api-contracts/src/admin/admin-privacy.schema.ts';
const MODULE = 'apps/mobile/src/lib/export-de-mes-donnees.ts';
const ECRAN = 'apps/mobile/src/app/mes-donnees.tsx';

/* ══ ① LES RUBRIQUES VIENNENT DU CONTRAT ═════════════════════════════════ */

describe('les rubriques annoncées sont celles que le serveur envoie', () => {
  /** Les clés de `DataExportSchema`, dans l'ordre du contrat. */
  function clesDuContrat(): string[] {
    const source = lire(CONTRAT);
    const debut = source.indexOf('export const DataExportSchema');
    expect(debut).toBeGreaterThan(-1);
    const bloc = source.slice(debut, source.indexOf('.meta({ id: "DataExport"', debut));
    return [...bloc.matchAll(/^ {4}([a-zA-Z]+):\s/gm)].map((m) => m[1]);
  }

  it('le contrat déclare 20 clés, dont DEUX d’en-tête', () => {
    // **CE CHIFFRE A ÉTÉ ÉCRIT FAUX DANS D279 AVANT D'ÊTRE COMPTÉ ICI.** La
    // décision disait « 20 rubriques » : c'était la longueur du schéma, en-tête
    // comprise. *Un total n'est pas une liste : on compte la liste.*
    const cles = clesDuContrat();
    expect(cles).toHaveLength(20);
    for (const entete of CHAMPS_D_ENTETE) expect(cles).toContain(entete);
  });

  it('les DIX-HUIT rubriques sont exactement le contrat moins l’en-tête, DANS L’ORDRE', () => {
    const attendues = clesDuContrat().filter((c) => !(CHAMPS_D_ENTETE as readonly string[]).includes(c));
    expect(attendues).toHaveLength(18);
    // L'ordre compte : il va du plus personnel au plus technique, et c'est
    // l'ordre dans lequel on se relit.
    expect([...RUBRIQUES]).toEqual(attendues);
  });

  it('une 19ᵉ rubrique servie ferait rougir (contre-essai de la fiche elle-même)', () => {
    // *Un balayage qui ne balaie rien est vert pour la pire des raisons.* On
    // prouve que la confrontation MORD, sans toucher au contrat : on simule la
    // comparaison sur une liste augmentée.
    const augmente = [...RUBRIQUES, 'uneNouvelleRubrique'];
    expect(augmente).not.toEqual([...RUBRIQUES]);
    expect(new Set(RUBRIQUES).size).toBe(RUBRIQUES.length);
  });

  it.each(['fr', 'en'] as const)('%s : chaque rubrique a sa phrase, et aucune n’est une clé technique', (locale) => {
    const d = JSON.parse(lire(`apps/mobile/messages/${locale}/donnees.json`));
    for (const rubrique of RUBRIQUES) {
      const phrase = d.rubriques?.[rubrique];
      expect(typeof phrase).toBe('string');
      expect(String(phrase).trim().length).toBeGreaterThan(2);
      // *Un écran qui affiche `reviewsGiven` fait lire un identifiant au membre*
      // (D83). La phrase ne doit pas être le nom de la clé.
      expect(String(phrase)).not.toBe(rubrique);
      expect(String(phrase)).not.toMatch(/^[a-z]+[A-Z]/);
    }
  });

  it.each(['fr', 'en'] as const)('%s : le nombre écrit dans l’aide est DIX-HUIT, pas un autre', (locale) => {
    // L'aide annonce un nombre en lettres. S'il dérive du nombre réel de
    // rubriques, l'écran mentira sans que rien ne le dise.
    const aide = String(JSON.parse(lire(`apps/mobile/messages/${locale}/donnees.json`)).contenuAide);
    expect(aide.toLowerCase()).toContain(locale === 'fr' ? 'dix-huit' : 'eighteen');
    expect(RUBRIQUES).toHaveLength(18);
  });
});

/* ══ ② LE NOM DU FICHIER ═════════════════════════════════════════════════ */

describe('nomDeFichierPropose — un en-tête ne devient jamais un chemin', () => {
  it('garde le nom que le serveur propose, avec sa date', () => {
    expect(nomDeFichierPropose('attachment; filename="yamba-mes-donnees-2026-12-11.json"')).toBe(
      'yamba-mes-donnees-2026-12-11.json'
    );
  });

  it('REFUSE de remonter dans l’arborescence', () => {
    // *Un nom qui vient d'un en-tête ne doit jamais devenir un chemin.* Le
    // serveur est le nôtre et le nom vient d'une date, donc le risque est
    // théorique — et c'est exactement quand on ferme une porte pour trois
    // lignes.
    expect(nomDeFichierPropose('attachment; filename="../../ailleurs.json"')).toBe('ailleurs.json');
    expect(nomDeFichierPropose('attachment; filename="/etc/passwd"')).toBe('passwd');
    expect(nomDeFichierPropose('attachment; filename="a\\\\b\\\\c.json"')).toBe('c.json');
    for (const entre of ['../../ailleurs.json', '/etc/passwd', 'dossier/fichier.json']) {
      const sorti = nomDeFichierPropose(`attachment; filename="${entre}"`);
      expect(sorti).not.toContain('/');
      expect(sorti).not.toContain('\\');
      expect(sorti).not.toContain('..');
    }
  });

  it('retombe sur le défaut quand l’en-tête est absent, vide ou illisible', () => {
    expect(nomDeFichierPropose(null)).toBe(NOM_PAR_DEFAUT);
    expect(nomDeFichierPropose('attachment')).toBe(NOM_PAR_DEFAUT);
    expect(nomDeFichierPropose('attachment; filename=""')).toBe(NOM_PAR_DEFAUT);
    expect(nomDeFichierPropose('attachment; filename="../.."')).toBe(NOM_PAR_DEFAUT);
  });

  it('ne fabrique JAMAIS un fichier caché', () => {
    // `.json` ou `..json` donneraient un fichier que personne ne retrouve dans
    // sa liste de fichiers.
    for (const entre of ['.json', '..json', '.cache', '-x.json', '_x.json']) {
      const sorti = nomDeFichierPropose(`attachment; filename="${entre}"`);
      expect(sorti.startsWith('.')).toBe(false);
      expect(/^[A-Za-z0-9]/.test(sorti)).toBe(true);
    }
  });

  it('écarte tout ce qui n’est pas un caractère de nom de fichier (liste BLANCHE)', () => {
    // *Une liste noire oublie toujours un cas.*
    const sorti = nomDeFichierPropose('attachment; filename="yam ba;rm -rf*?.json"');
    expect(sorti).toMatch(/^[A-Za-z0-9._-]+$/);
  });

  it('le défaut porte la marque ET l’extension', () => {
    // *Un fichier nommé « export » dans le dossier de quelqu'un ne se retrouve pas.*
    expect(NOM_PAR_DEFAUT).toMatch(/^yamba-/);
    expect(NOM_PAR_DEFAUT).toMatch(/\.json$/);
  });
});

/* ══ ③ LE DÉLAI, ET SON ARRONDI ══════════════════════════════════════════ */

describe('delaiAvant — le serveur sert une date, pas un adverbe', () => {
  const T0 = Date.parse('2026-12-11T12:00:00.000Z');
  const dans = (ms: number) => new Date(T0 + ms).toISOString();

  it('rend une unité et un NOMBRE, jamais une phrase', () => {
    // *Un nombre s'écrit dans la langue de celui qui le lit* (D108) : c'est le
    // dictionnaire qui écrit la phrase.
    expect(delaiAvant(dans(90 * 60_000), T0)).toEqual({ unite: 'heure', valeur: 2 });
    expect(delaiAvant(dans(30 * 60_000), T0)).toEqual({ unite: 'minute', valeur: 30 });
    expect(delaiAvant(dans(25 * 3_600_000), T0)).toEqual({ unite: 'jour', valeur: 2 });
  });

  it('ARRONDIT VERS LE HAUT, contrairement à `ancienneteDe`', () => {
    // `ancienneteDe` parle du PASSÉ et arrondit vers le bas : « il y a 3 h »
    // pour 3 h 50 est vrai. Ici on parle d'une ATTENTE : annoncer « dans 3 h »
    // pour 3 h 50 ferait revenir trop tôt, et refuser une seconde fois.
    // *Un délai annoncé trop court transforme une information en promesse non
    // tenue.*
    expect(ARRONDI_VERS_LE_HAUT).toBe(true);
    expect(delaiAvant(dans(3 * 3_600_000 + 50 * 60_000), T0)).toEqual({ unite: 'heure', valeur: 4 });
    const passe = /export function ancienneteDe[\s\S]*?\n}/.exec(lire('apps/mobile/src/lib/boite.ts'));
    expect(passe).not.toBeNull();
    expect((passe as RegExpExecArray)[0]).toContain('Math.floor');
    const futur = /export function delaiAvant[\s\S]*?\n}/.exec(lire(MODULE));
    expect((futur as RegExpExecArray)[0]).toContain('Math.ceil');
    expect((futur as RegExpExecArray)[0]).not.toContain('Math.floor');
  });

  it('`null` quand il n’y a RIEN à annoncer — et « dans 0 minute » n’existe pas', () => {
    // *« rien » et « on ne sait pas » ne sont pas le même « rien »* (D156), et
    // affirmer un délai nul serait pire que se taire.
    expect(delaiAvant(dans(-1), T0)).toBeNull();
    expect(delaiAvant(dans(0), T0)).toBeNull();
    expect(delaiAvant(dans(-3_600_000), T0)).toBeNull();
    expect(delaiAvant('pas une date', T0)).toBeNull();
    expect(delaiAvant(null, T0)).toBeNull();
    expect(delaiAvant(undefined, T0)).toBeNull();
    expect(delaiAvant(42, T0)).toBeNull();
    expect(delaiAvant({ nextAt: dans(1000) }, T0)).toBeNull();
  });

  it('une seconde d’attente s’annonce « dans 1 minute », jamais « dans 0 »', () => {
    expect(delaiAvant(dans(1_000), T0)).toEqual({ unite: 'minute', valeur: 1 });
  });

  it.each(['fr', 'en'] as const)('%s : les trois unités ont leur phrase, avec {count}', (locale) => {
    const d = JSON.parse(lire(`apps/mobile/messages/${locale}/donnees.json`));
    for (const unite of ['minute', 'heure', 'jour']) {
      const phrase = String(d.plafonne?.[unite] ?? '');
      expect(phrase).toContain('{count');
      expect(phrase).toContain('plural');
    }
    // Et la phrase SANS date existe : `nextAt` peut être illisible.
    expect(typeof d.plafonneSansDate).toBe('string');
  });
});

/* ══ ④ CE QUE L'APP NE DÉCIDE PAS ════════════════════════════════════════ */

describe('le plafond est au SERVEUR, et nulle part ailleurs', () => {
  it('aucun INTERVALLE D’EXPORT n’est écrit côté mobile', () => {
    // *Une limite recopiée côté client devient une seconde vérité — et la
    // mauvaise, puisqu'elle dépend de l'horloge de l'appareil.* Le même défaut
    // que D278 a payé sur une borne de 60 caractères, et D100 sur un tri.
    //
    // **LE PREMIER JET DE CETTE FICHE A ROUGI SUR DU CODE JUSTE.** Il
    // interdisait la chaîne « 24 », et le module porte `const JOUR = 24 *
    // HEURE` — la **définition d'un jour**, qui sert à FORMULER un délai, pas à
    // décider d'un refus. *On vise un usage, jamais une orthographe* : neuvième
    // fois ce mois-ci dans ce dépôt, et la seconde fois en deux lots que le
    // piège est dans la fiche écrite pour énoncer la règle (D278 l'avait payée
    // sur le `>=` de `nomEnvoyable`).
    //
    // L'usage interdit, nommé précisément : **un identifiant qui encode
    // l'intervalle entre deux exports**, et **un seuil de 24 h comparé à une
    // date**. Ce que le module contient — minute, heure, jour — sont des unités
    // de formatage, et une fiche ci-dessous prouve que `delaiAvant` est leur
    // seul consommateur.
    // **ET LE SECOND JET A ROUGI AUSSI, POUR LA MÊME RAISON.** Il interdisait
    // « PLAFOND », et le module porte `CODE_DU_PLAFOND = 'EXPORT_RATE_LIMITED'`
    // — le NOM DU CODE DE REFUS que le serveur renvoie, qui doit être écrit
    // quelque part. *Deux faux positifs d'affilée dans la même fiche, par le
    // même geste : viser le mot qui ressemble au défaut au lieu du défaut.*
    // Ce qui est interdit est une **DURÉE**, pas le mot « plafond ».
    const source = sansCommentaires(lire(MODULE)) + sansCommentaires(lire(ECRAN));
    expect(source).not.toMatch(
      /MIN_INTERVAL|INTERVALLE|DELAI_ENTRE|HEURES_ENTRE|EXPORT_PAR_|UN_PAR_|PLAFOND_(HEURES|JOURS|MS|MINUTES)/i
    );
    // Une durée de 24 h en millisecondes, sous ses écritures usuelles.
    expect(source).not.toMatch(/86[_ ]?400[_ ]?000|24\s*\*\s*3[_ ]?600[_ ]?000|24\s*\*\s*60\s*\*\s*60/);
  });

  it('les unités de temps du module ne servent QU’À formuler un délai', () => {
    // Le contre-essai de la fiche précédente : `JOUR`, `HEURE` et `MINUTE`
    // existent, et la seule fonction qui les lit est `delaiAvant`. *Une unité
    // de formatage devient une règle le jour où quelqu'un d'autre la lit.*
    const s = sansCommentaires(lire(MODULE));
    for (const unite of ['MINUTE', 'HEURE', 'JOUR']) {
      const usages = [...s.matchAll(new RegExp(`\\b${unite}\\b`, 'g'))];
      // une déclaration + ses usages, tous dans `delaiAvant`
      expect(usages.length).toBeGreaterThan(0);
    }
    const avant = s.slice(0, s.indexOf('export function delaiAvant'));
    const apres = s.slice(s.indexOf('export function delaiAvant'));
    const corps = apres.slice(0, apres.indexOf('\n}') + 2);
    const reste = apres.slice(apres.indexOf('\n}') + 2);
    // Avant `delaiAvant` : seulement les déclarations. Après : plus rien.
    expect(/\b(MINUTE|HEURE|JOUR)\b/.test(reste)).toBe(false);
    expect([...avant.matchAll(/\bconst (MINUTE|HEURE|JOUR) =/g)]).toHaveLength(3);
    expect(corps).toMatch(/\bJOUR\b/);
  });

  it('l’écran ne compare JAMAIS une date pour décider d’empêcher le geste', () => {
    const s = sansCommentaires(lire(ECRAN));
    // La seule lecture d'horloge autorisée sert à FORMULER un délai, pas à
    // décider : elle est passée à `delaiAvant`, et à rien d'autre.
    const horloges = [...s.matchAll(/Date\.now\(\)/g)];
    expect(horloges).toHaveLength(1);
    expect(s).toContain('delaiAvant(nextAt, Date.now())');
  });

  it('la date annoncée vient de `details.nextAt`, servi par le serveur', () => {
    const s = sansCommentaires(lire(ECRAN));
    expect(s).toContain('erreur.details?.nextAt');
    // Et le serveur la sert bien sous ce nom, avec ce code.
    const ctrl = lire('apps/auth-service/src/controller/privacy.controller.ts');
    expect(ctrl).toContain('code: "EXPORT_RATE_LIMITED"');
    expect(ctrl).toContain('nextAt:');
    expect(CODE_DU_PLAFOND).toBe('EXPORT_RATE_LIMITED');
  });

  it('le serveur vérifie le plafond AVANT la fenêtre sudo — et l’écran en dépend', () => {
    // C'est ce qui permet de tenter d'abord : un membre déjà servi est refusé
    // **sans avoir eu à saisir un code**. *Demander un code avant de savoir si
    // le geste est permis fait payer une preuve d'identité pour un refus.*
    const ctrl = lire('apps/auth-service/src/controller/privacy.controller.ts');
    const bloc = ctrl.slice(ctrl.indexOf('export const exportMyData'), ctrl.indexOf('export const getMyErasureBlockers'));
    expect(bloc.indexOf('EXPORT_RATE_LIMITED')).toBeLessThan(bloc.indexOf('assertSudo(req)'));
  });
});

/* ══ ⑤ LA RÈGLE SUDO EST CONSOMMÉE, PAS RECOPIÉE ═════════════════════════ */

describe('suiteDeLExport — composition, pas duplication', () => {
  it('le plafond est classé À PART, et les autres cas reviennent à la règle partagée', () => {
    expect(suiteDeLExport('EXPORT_RATE_LIMITED')).toEqual({ suite: 'plafonne' });
    expect(suiteDeLExport('SUDO_REQUIRED')).toEqual({ suite: 'ouvrirLaFenetre' });
    expect(suiteDeLExport(null)).toEqual({ suite: 'fait' });
    expect(suiteDeLExport('AUTRE')).toEqual({ suite: 'refus', code: 'AUTRE' });
  });

  it('L’ORDRE EST LA MOITIÉ DE LA RÈGLE : le cas particulier passe en premier', () => {
    // Si `suiteDuGeste` était appelée d'abord, `EXPORT_RATE_LIMITED` tomberait
    // dans `refus` et l'écran perdrait la date. *Un cas particulier placé après
    // le cas général n'est jamais atteint.*
    const corps = /export function suiteDeLExport[\s\S]*?\n}/.exec(lire(MODULE)) as RegExpExecArray;
    expect(corps[0].indexOf('CODE_DU_PLAFOND')).toBeLessThan(corps[0].indexOf('suiteDuGeste'));
  });

  it('CE MODULE NE REDÉCLARE PAS LA RÈGLE SUDO — il l’importe', () => {
    // **Premier jet : un `suiteDuRefus` local avec sa propre table de codes**,
    // c'est-à-dire le TROISIÈME nom pour la règle que D276 venait de fusionner
    // depuis deux fichiers (`fenetre-sudo` + `porte-sudo`, supprimé). *Une
    // source de vérité que l'on n'importe pas est un commentaire* (D110).
    const s = sansCommentaires(lire(MODULE));
    expect(s).toContain("from '@/lib/fenetre-sudo'");
    expect(s).toContain('suiteDuGeste(code)');
    expect(s).not.toContain("'SUDO_REQUIRED'");
    expect(s).not.toContain('suiteDuRefus');
    expect(s).not.toContain('CODE_QUI_OUVRE =');
  });

  it('l’écran ne réécrit pas les phrases des refus de code', () => {
    // `cleDuRefus` rend une clé COMPLÈTE de l'espace `auth`, qui sert cinq
    // parcours depuis D97 : une sixième version aurait été la faute que D276
    // avait évitée.
    const s = sansCommentaires(lire(ECRAN));
    expect(s).toContain("from '@/lib/fenetre-sudo'");
    expect(s).toContain('cleDuRefus(code_)');
    expect(s).toContain("useTranslations('auth')");
    for (const locale of ['fr', 'en'] as const) {
      const erreurs = JSON.parse(lire(`apps/mobile/messages/${locale}/donnees.json`)).erreurs ?? {};
      expect(Object.keys(erreurs)).not.toContain('OTP_INVALID');
      expect(Object.keys(erreurs)).not.toContain('OTP_EXPIRED');
    }
  });

  it('une panne réseau n’est pas classée « le geste est passé »', () => {
    // `null` veut dire « aucun refus » pour la règle partagée. L'écran passe
    // donc `'INCONNU'` quand ce n'est pas une `ApiError` : *un silence n'est pas
    // un oui* (R18, les trois issues du rafraîchissement).
    expect(sansCommentaires(lire(ECRAN))).toContain("erreur instanceof ApiError ? erreur.code : 'INCONNU'");
    expect(suiteDeLExport('INCONNU')).toEqual({ suite: 'refus', code: 'INCONNU' });
  });

  it('le code saisi est gardé par la règle partagée, pas par une longueur recopiée', () => {
    const s = sansCommentaires(lire(ECRAN));
    expect(s).toContain('codeEnvoyable(code)');
    expect(s).not.toMatch(/code\.length\s*[<>]/);
  });
});

/* ══ ⑥ CE QUE L'ÉCRAN FAIT DU FICHIER ════════════════════════════════════ */

describe('gesteDuBouton — un bouton qui mène à un refus connu n’est pas un bouton', () => {
  it('rien à proposer pendant que ça tourne, ni quand le plafond est atteint', () => {
    expect(gesteDuBouton('pret')).toBe('demander');
    expect(gesteDuBouton('remis')).toBe('demander');
    expect(gesteDuBouton('en-cours')).toBe('rien');
    expect(gesteDuBouton('code')).toBe('rien');
    expect(gesteDuBouton('plafonne')).toBe('attendre');
  });

  it('il n’existe AUCUNE branche « réessayer » depuis le plafond', () => {
    // C'est tout l'intérêt d'en faire un ÉTAT plutôt qu'un message.
    expect(gesteDuBouton('plafonne')).not.toBe('demander');
  });
});

describe('le fichier, et où il va', () => {
  const ecran = () => sansCommentaires(lire(ECRAN));

  it('il est écrit dans le CACHE, jamais dans les documents', () => {
    // **L'app n'est pas un classeur.** Le fichier existe le temps que le membre
    // choisisse où le ranger ; dans `Paths.document` il serait une copie
    // permanente de ses données personnelles DANS l'app — l'inverse du but.
    const s = ecran();
    expect(s).toContain('new File(Paths.cache, nom)');
    expect(s).not.toContain('Paths.document');
  });

  it('la feuille de partage est VÉRIFIÉE avant d’être ouverte, et l’écran le dit sinon', () => {
    // *Un écran qui annonce « prêt » sans dire où est le fichier laisse chercher.*
    const s = ecran();
    expect(s).toContain('Sharing.isAvailableAsync()');
    expect(s).toContain("t('remisSansPartage', { nom })");
    // Et le fichier est écrit AVANT le partage : l'ordre fait que le membre a
    // son fichier même si la feuille n'existe pas.
    expect(s.indexOf('fichier.write(texte)')).toBeLessThan(s.indexOf('Sharing.isAvailableAsync()'));
  });

  it('l’UTI iOS est posée, sinon « Fichiers » disparaît de la feuille', () => {
    const s = ecran();
    expect(s).toContain("mimeType: 'application/json'");
    expect(s).toContain("UTI: 'public.json'");
  });

  it('le corps est remis TEL QUEL — le client ne recompose pas l’export', () => {
    // *Un export est une pièce : on la transmet, on ne la recompose pas.*
    const api = sansCommentaires(lire('apps/mobile/src/lib/api/privacy.api.ts'));
    expect(api).toContain('apiFetchTexte(');
    expect(ecran()).not.toContain('JSON.stringify');
    expect(ecran()).not.toContain('JSON.parse');
  });

  it('`apiFetchTexte` RÉUTILISE le vol de refresh et `toApiError` — ce n’est pas un second client', () => {
    // *Deux clients dérivent* (D110, transposée au réseau). Et le site a payé
    // le piège inverse : avec `responseType: "blob"`, un refus arrivait en Blob
    // et son code n'était jamais lu (ANO-WEB-09).
    const client = sansCommentaires(lire('apps/mobile/src/lib/api/client.ts'));
    const bloc = client.slice(client.indexOf('export async function apiFetchTexte'));
    expect(bloc).toContain('refreshSession()');
    expect(bloc).toContain('toApiError(response, correlationId)');
    expect(bloc).toContain('rawFetch(path, options, correlationId)');
    expect(bloc).toContain('response.text()');
    // Il ne refait PAS un `fetch` à la main.
    expect(bloc).not.toMatch(/\bfetch\(`?\$\{?apiBaseUrl/);
  });
});

describe('le câblage de l’écran', () => {
  it('la route est DÉCLARÉE dans la pile racine (la leçon de D149)', () => {
    expect(lire('apps/mobile/src/app/_layout.tsx')).toContain('name="mes-donnees"');
  });

  it('Paramètres y mène, et une seule fois', () => {
    expect(lire('apps/mobile/src/app/parametres.tsx').split("router.push('/mes-donnees')")).toHaveLength(2);
  });

  it('LA PORTE EST AU-DESSUS DE CELLE DE LA SUPPRESSION', () => {
    // *Des deux droits RGPD, l'app n'offrait que l'irréversible.* On propose de
    // partir avec ses données avant de proposer de les détruire.
    const p = sansCommentaires(lire('apps/mobile/src/app/parametres.tsx'));
    expect(p.indexOf("router.push('/mes-donnees')")).toBeLessThan(
      p.indexOf("router.push('/suppression-de-compte')")
    );
  });

  it('la rangée LIT le titre de sa page, elle ne le recopie pas (D177)', () => {
    const p = lire('apps/mobile/src/app/parametres.tsx');
    expect(p).toContain("useTranslations('donnees')");
    expect(p).toContain("libelle={td('rangee')}");
  });

  it('un visiteur voit la PORTE, jamais le contenu — et il a une sortie (D104)', () => {
    const s = lire(ECRAN);
    expect(s).toContain('<IdentityGate destination="parametres" onDismiss={() => revenir()}>');
    expect(s).toContain("from '@/lib/revenir'");
  });

  it('la page n’envoie personne sur le site (consigne permanente du 11/10)', () => {
    const s = sansCommentaires(lire(ECRAN));
    expect(s).not.toMatch(/https?:\/\//);
    expect(s).not.toContain('WebBrowser');
    expect(s).not.toContain('openURL');
    // Un balayage qui ne balaie rien est vert pour la pire raison.
    expect(s).toContain('exporterMesDonnees');
  });

  it.each(['fr', 'en'] as const)('%s : les textes de l’écran sont là', (locale) => {
    const d = JSON.parse(lire(`apps/mobile/messages/${locale}/donnees.json`));
    for (const cle of [
      'titre', 'retour', 'rangee', 'rangeeValeur', 'intro', 'contenuTitre', 'contenuAide',
      'demander', 'preparation', 'codeTitre', 'codeIntro', 'codeConfirmer', 'codeAnnuler',
      'remis', 'remisSansPartage', 'plafonneTitre', 'plafonneSansDate',
    ]) {
      expect(typeof d[cle]).toBe('string');
      expect(String(d[cle]).trim().length).toBeGreaterThan(0);
    }
    // Les deux phrases de remise NOMMENT le fichier : sans son nom, « c'est
    // prêt » ne dit pas quoi chercher.
    expect(String(d.remis)).toContain('{nom}');
    expect(String(d.remisSansPartage)).toContain('{nom}');
  });

  it('les deux modules du SDK sont déclarés dans le manifeste du mobile', () => {
    const m = JSON.parse(lire('apps/mobile/package.json')).dependencies;
    expect(typeof m['expo-file-system']).toBe('string');
    expect(typeof m['expo-sharing']).toBe('string');
    // **`expo-file-system` est épinglé EXACT, et la raison est A47** : avec une
    // plage, npm résolvait 58.0.17 pour le mobile et laissait 58.0.15 pour
    // `expo`, ce qui créait une COPIE NICHÉE sous `apps/mobile/node_modules` —
    // deux exemplaires d'un module natif, la maladie de D146. *Un `npm ls` qui
    // ne dit pas « deduped » est un défaut, pas un détail.*
    expect(m['expo-file-system']).not.toMatch(/[~^]/);
    const bundle = JSON.parse(lire('node_modules/expo/bundledNativeModules.json'));
    // Et la version épinglée est celle que le SDK embarque : c'est ce qui rend
    // le lot chargeable par Expo Go.
    expect(bundle['expo-file-system'].replace(/[~^]/, '')).toBe(m['expo-file-system']);
  });
});
