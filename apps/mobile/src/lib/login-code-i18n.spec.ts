/**
 * login-code-i18n.spec.ts — les clés de l'écran existent dans les DEUX langues (D158, PR 3)
 * ============================================================================================
 * L'écran de connexion par code demande deux sortes de clés :
 *
 *     t('loginCode.title')                       // écrites en clair
 *     t(`loginCode.errors.${err.code}`)          // CALCULÉES, via `cleDeRefus`
 *
 * Les secondes sont l'angle mort que ce dépôt a déjà payé une fois (D83, écran de
 * paiement) : `tsc` voit un `string` — un gabarit se type toujours ; le contrôle i18n de la
 * CI compare FR et EN **entre eux**, donc deux dictionnaires qui ont oublié la même clé
 * sont un miroir parfait ; et le harnais ne rend aucun composant (frontière A223), donc
 * personne n'appelle jamais `t()` avec ces clés.
 *
 * Une clé absente ne casse rien : `use-intl` affiche **le chemin de la clé**. Le membre lit
 * alors « loginCode.errors.ACCOUNT_SUSPENDED » là où on lui devait une phrase — sur la
 * porte d'entrée du produit.
 *
 * La fiche part donc des fonctions PURES (la vérité du code) et va chercher chaque clé dans
 * les fichiers RÉELS. **Elle n'a aucune liste à tenir à jour** : ajouter un code à
 * `CODES_DE_REFUS_TRADUITS` amène sa clé ici tout seul.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { CODES_DE_REFUS_TRADUITS, cleDeRefus } from './login-code-refus';

const LOCALES = ['fr', 'en'] as const;

const dictionnaire = (locale: string): unknown =>
  JSON.parse(readFileSync(resolve(__dirname, `../../messages/${locale}/auth.json`), 'utf8')) as unknown;

/** La valeur sous `a.b.c`, ou `undefined` — traversée par le POINT, comme `use-intl`. */
function valeur(racine: unknown, cle: string): unknown {
  let courant: unknown = racine;
  for (const segment of cle.split('.')) {
    if (typeof courant !== 'object' || courant === null) return undefined;
    courant = (courant as Record<string, unknown>)[segment];
  }
  return courant;
}

/** Toutes les clés que l'écran et son point d'entrée peuvent demander. */
function clesAttendues(): string[] {
  const cles = [
    'loginCode.title',
    'loginCode.entry',
    'loginCode.sending',
    'loginCode.restart',
    'loginCode.errors.generic',
  ];
  // Les refus ne sont PAS récités : on les fait produire par la fonction, pour les codes
  // qu'elle sait vraiment traduire.
  for (const code of CODES_DE_REFUS_TRADUITS) {
    const cle = cleDeRefus(code);
    if (cle !== null) cles.push(cle);
  }
  return cles;
}

describe('les clés de l’écran de connexion par code', () => {
  it('la liste attendue n’est pas vide, et elle contient les refus calculés', () => {
    // Un balayage qui ne balaye rien est vert pour la pire raison.
    const cles = clesAttendues();
    // Sept : titre, entrée, envoi en cours, reprise, et les trois refus. Le nombre est
    // écrit pour qu'une clé perdue dans un remaniement se voie — pas pour être joli.
    expect(cles.length).toBeGreaterThanOrEqual(7);
    expect(cles).toContain('loginCode.errors.ACCOUNT_SUSPENDED');
    expect(cles).toContain('loginCode.errors.TOO_MANY_REQUESTS_FROM_IP');
  });

  it.each(LOCALES)('%s : chaque clé existe et porte une vraie phrase', (locale) => {
    const dico = dictionnaire(locale);
    for (const cle of clesAttendues()) {
      const v = valeur(dico, cle);
      // La clé est NOMMÉE dans l'attendu : un échec doit dire LAQUELLE manque, sinon il
      // faut relire la boucle pour le savoir. (`expect` de Jest ne prend pas de message —
      // c'est `vitest` qui le permet, et les confondre coûte un aller-retour.)
      expect({ cle, type: typeof v }).toEqual({ cle, type: 'string' });
      expect({ cle, vide: String(v).length <= 3 }).toEqual({ cle, vide: false });
      // Une clé dont la valeur serait son propre chemin serait un faux vert.
      expect(String(v)).not.toContain('loginCode.');
    }
  });

  it('les deux dictionnaires portent exactement les mêmes clés sous `loginCode`', () => {
    const aplatir = (o: unknown, prefixe = ''): string[] =>
      typeof o === 'object' && o !== null
        ? Object.entries(o as Record<string, unknown>).flatMap(([k, v]) =>
            typeof v === 'object' && v !== null ? aplatir(v, `${prefixe}${k}.`) : [`${prefixe}${k}`]
          )
        : [];
    const [fr, en] = LOCALES.map((l) => aplatir(valeur(dictionnaire(l), 'loginCode')).sort());
    expect(fr).toEqual(en);
    expect(fr.length).toBeGreaterThanOrEqual(7);
  });

  it('aucun refus ne cite un identifiant technique sous les yeux du membre (D83)', () => {
    for (const locale of LOCALES) {
      const dico = dictionnaire(locale);
      for (const code of CODES_DE_REFUS_TRADUITS) {
        const phrase = String(valeur(dico, `loginCode.errors.${code}`));
        expect(phrase).not.toContain(code);
        expect(phrase).not.toMatch(/[A-Z_]{6,}/); // pas de CONSTANTE_EN_MAJUSCULES
      }
    }
  });
});
