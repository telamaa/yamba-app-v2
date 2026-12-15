import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * un-seul-mot-pour-la-remise.spec.ts — R44.1
 * ==========================================
 * Le français du site disait **« pickup » seize fois** et **« remise » à côté**,
 * parfois dans le même fichier. *Une incohérence de charte ne se lit pas, elle se
 * compte* (D105) — et le téléphone, lui, disait « remise » partout : *la bonne
 * formulation existait sur l'autre front*, sixième fois ce mois-ci.
 *
 * ── CE QUE CETTE FICHE VISE, ET CE QU'ELLE NE VISE PAS ──────────────────────
 * Elle vise un **usage**, pas une orthographe (onzième faux positif évité ce
 * mois-ci) :
 *   · elle lit les **valeurs** de l'arbre JSON, jamais les lignes du fichier —
 *     sans quoi une **clé** nommée `pickup` suffirait à la faire rougir ;
 *   · elle **retire les variables** (`{pickupLocation}`) avant de chercher — c'est
 *     exactement ce qui avait fait compter « 18 » au lieu de 16 ;
 *   · elle ne touche **pas à l'anglais**, où « pickup » est le mot juste.
 */

const SITE = resolve(__dirname, '../..');
const MOBILE = resolve(SITE, '../mobile');

/** Les valeurs d'un dictionnaire, avec le chemin de leur clé. */
function valeurs(noeud: unknown, prefixe = ''): [string, string][] {
  if (typeof noeud === 'string') return [[prefixe, noeud]];
  if (noeud === null || typeof noeud !== 'object') return [];
  return Object.entries(noeud as Record<string, unknown>).flatMap(([cle, v]) =>
    valeurs(v, prefixe ? `${prefixe}.${cle}` : cle),
  );
}

/** Le texte TEL QUE LU, variables retirées — une variable n'est pas de la prose. */
const prose = (texte: string): string => texte.replace(/\{[^}]*\}/g, ' ');

function dictionnaires(racine: string, locale: string): [string, [string, string][]][] {
  const dossier = join(racine, 'messages', locale);
  return readdirSync(dossier)
    .filter((f) => f.endsWith('.json'))
    .map((f) => [f, valeurs(JSON.parse(readFileSync(join(dossier, f), 'utf8')))]);
}

const MOT_ANGLAIS = /pickup/i;

describe('① plus un seul « pickup » dans le français des DEUX fronts', () => {
  it.each([
    ['le site', SITE],
    ['le téléphone', MOBILE],
  ])('%s', (_nom, racine) => {
    const fautifs = dictionnaires(racine, 'fr').flatMap(([fichier, entrees]) =>
      entrees
        .filter(([, texte]) => MOT_ANGLAIS.test(prose(texte)))
        .map(([cle]) => `${fichier} → ${cle}`),
    );
    expect(fautifs).toEqual([]);
  });

  /**
   * **LE BALAYAGE SE GARDE LUI-MÊME.** Une fiche qui compte doit prouver qu'elle a
   * compté : un dossier mal résolu rendrait zéro fautif et serait verte pour la
   * pire des raisons.
   */
  it('elle lit bien des dictionnaires, et beaucoup', () => {
    // Les planchers sont MESURÉS (34 côté site, 29 côté téléphone le 15/12) puis
    // abaissés : une fiche calée sur le compte exact rougirait au prochain
    // domaine ajouté, et on la désactiverait. *Un plancher prouve qu'on a lu ;
    // un compte exact ne prouve que la date.*
    expect(dictionnaires(SITE, 'fr').length).toBeGreaterThanOrEqual(25);
    expect(dictionnaires(MOBILE, 'fr').length).toBeGreaterThanOrEqual(25);
    const total = dictionnaires(SITE, 'fr').reduce((n, [, e]) => n + e.length, 0);
    expect(total).toBeGreaterThan(1000);
  });
});

describe('② ce que la fiche ne doit PAS attraper', () => {
  /** Les CLÉS gardent leur nom : *une clé technique n'est pas une phrase* (D329 ①). */
  it('les clés nommées « pickup » existent toujours, et c’est voulu', () => {
    const cles = dictionnaires(SITE, 'fr').flatMap(([, e]) => e.map(([c]) => c));
    expect(cles.some((c) => /pickup/i.test(c))).toBe(true);
  });

  /** L'anglais garde le mot anglais. */
  it('l’anglais dit toujours « pickup »', () => {
    const anglais = dictionnaires(SITE, 'en').flatMap(([, e]) =>
      e.filter(([, t]) => MOT_ANGLAIS.test(prose(t))),
    );
    expect(anglais.length).toBeGreaterThan(20);
  });

  /**
   * **LE CONTRE-ESSAI, et c'est lui qui a corrigé mon compte.** Une variable
   * `{pickupLocation}` n'est pas de la prose : sans ce retrait, la fiche
   * rougirait sur deux phrases parfaitement françaises.
   */
  it('une variable n’est pas de la prose', () => {
    expect(MOT_ANGLAIS.test('Fixez le rendez-vous. {shipperFirstName} propose {pickupLocation}.')).toBe(true);
    expect(MOT_ANGLAIS.test(prose('Fixez le rendez-vous. {shipperFirstName} propose {pickupLocation}.'))).toBe(false);
    // Et elle sait rougir sur la formulation d'hier.
    expect(MOT_ANGLAIS.test(prose('Pickup du colis'))).toBe(true);
  });
});

describe('③ le harnais navigateur a suivi', () => {
  /**
   * **IL N'EST PAS UN CONTRÔLE DE CI** : une dérive y reste invisible jusqu'à la
   * prochaine passe manuelle — mesuré le 28/11, dix-sept jours sur le titre
   * d'inscription. Donc on le vérifie d'ici.
   */
  it('il n’épingle plus « Pickup du colis »', () => {
    const chapitre = readFileSync(
      resolve(SITE, '../e2e/src/chapitres/web-dea.spec.ts'),
      'utf8',
    );
    expect(chapitre).not.toContain('Pickup du colis');
    expect(chapitre).toContain('Remise du colis');
  });
});
