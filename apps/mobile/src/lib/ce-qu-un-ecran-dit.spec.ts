/**
 * ce-qu-un-ecran-dit.spec.ts — un mot, une langue, une icône (D205)
 * ===================================================================
 * Trois écrans disaient quelque chose de faux, vus sur les captures du 05/12.
 * Les trois sont du même ordre : **l'écran affirme, et l'affirmation est
 * fausse** — ce qui fait douter de tout le reste de la page.
 *
 * ① **UN NOMBRE, UN NOM.** Le serveur sert `completedDealsCount` ; le
 *    téléphone l'appelait `coursesTerminees`, l'affichait « Courses terminées »
 *    en français et « Completed trips » en anglais — pendant que la même page,
 *    cinq lignes plus bas, disait « Deals terminés ».
 * ② **UNE DATE DANS LA LANGUE DE L'APP**, pas de l'appareil : le `DatePicker`
 *    natif rendait « 5 Dec 2010 » sous une interface française.
 * ③ **UNE ICÔNE QUI VEUT DIRE QUELQUE CHOSE** : six totaux du bilan sur huit
 *    portaient une **étoile**, choisie par rien sinon le fait de n'être pas la
 *    principale.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { TOTAUX_DE_L_EXPEDITEUR, TOTAUX_DU_VOYAGEUR } from '@/lib/bilan';
import { CATALOGUE_DICONES } from '@/lib/icones';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const RACINE = resolve(__dirname, '../../../..');
const lire = (chemin: string): string => readFileSync(join(RACINE, chemin), 'utf8');

const dico = (langue: 'fr' | 'en', espace: string): Record<string, any> =>
  JSON.parse(lire(`apps/mobile/messages/${langue}/${espace}.json`));

/* ─────────────────────── ① un nombre, un seul nom ───────────────────────── */

describe('① le nombre de Deals terminés n’a qu’un nom', () => {
  it('le serveur est l’arbitre, et il dit « Deals »', () => {
    /**
     * *Quand deux noms s'affrontent, celui qui a raison est celui qui est
     * servi.* Le contrôleur public écrit `completedDealsCount` — lu, pas
     * supposé.
     */
    const controleur = sansCommentaires(lire('apps/auth-service/src/controller/user-public.controller.ts'));
    expect(controleur).toContain('completedDealsCount');
  });

  it('le type du téléphone porte ce mot-là', () => {
    const source = sansCommentaires(lire('apps/mobile/src/lib/reputation.ts'));
    expect(source).toContain('dealsTermines: number;');
    expect(source).not.toMatch(/\bcoursesTerminees\b/);
  });

  it('aucun fichier du mobile ne parle plus de « courses »', () => {
    /**
     * **Un mot faux dans un type se propage plus vite qu'un mot faux dans une
     * traduction** : celui-ci avait déjà atteint l'écran. Le balayage couvre
     * donc le code ET les dictionnaires.
     */
    const { readdirSync, statSync } = require('node:fs') as typeof import('node:fs');
    const fichiers: string[] = [];
    const pile = [join(RACINE, 'apps/mobile/src'), join(RACINE, 'apps/mobile/messages')];
    while (pile.length > 0) {
      const dossier = pile.pop() as string;
      for (const entree of readdirSync(dossier)) {
        const complet = join(dossier, entree);
        if (statSync(complet).isDirectory()) pile.push(complet);
        else if (/\.(tsx?|json)$/.test(complet) && !complet.includes('.spec.')) {
          fichiers.push(complet);
        }
      }
    }
    expect(fichiers.length).toBeGreaterThan(150);

    const fautifs = fichiers
      .filter((f) => /\bcourses?Terminees?\b|Courses terminées/i.test(sansCommentaires(readFileSync(f, 'utf8'))))
      .map((f) => f.slice(RACINE.length + 1));
    expect(fautifs).toEqual([]);
  });

  it.each(['fr', 'en'] as const)(
    '%s : le fait et les critères de la même page disent le même mot',
    (langue) => {
      /**
       * **C'est l'écart qui se voyait.** « Courses terminées » cohabitait avec
       * « Moins de 3 **Deals** terminés » à cinq lignes d'écart. Et les deux
       * langues ne comptaient même pas la même chose : « courses » (du VTC) et
       * « trips » (des trajets) pour un nombre de **Deals**.
       */
      const d = dico(langue, 'publicProfile');
      const fait = d.facts.completed as string;
      const critere = d.reputation.carrier.NEW.criteria as string;
      const mot = langue === 'fr' ? 'Deal' : 'deal';
      expect(fait.toLowerCase()).toContain(mot.toLowerCase());
      expect(critere.toLowerCase()).toContain(mot.toLowerCase());
      // …et plus aucune trace des deux mots d'un autre métier.
      expect(fait.toLowerCase()).not.toContain('course');
      expect(fait.toLowerCase()).not.toContain('trip');
    }
  );
});

/* ───────────────── ② la date parle la langue de l'app ───────────────────── */

describe('② « 5 Dec 2010 » ne s’affiche plus sous une interface française', () => {
  it('le contrôle iOS reçoit la langue par l’environnement SwiftUI', () => {
    const ios = sansCommentaires(lire('apps/mobile/src/components/reglages/selecteur-de-date.tsx'));
    expect(ios).toContain("environment({ key: 'locale', value: langue })");
    expect(ios).toContain("from '@expo/ui/swift-ui/modifiers'");
  });

  it('le paquet installé expose bien cette clé — lu, pas supposé', () => {
    /**
     * *On ne suppose pas une API, on la lit* (D202). Le jour où `@expo/ui`
     * changera la forme de ce modificateur, c'est ici que ça rougira — et non
     * sur le téléphone d'un membre.
     */
    const types = lire('node_modules/@expo/ui/build/swift-ui/modifiers/environment.d.ts');
    expect(types).toContain("key: 'locale'");
    expect(types).toContain('export declare function environment');
  });

  it('la langue passe par la SIGNATURE — donc aucun appelant ne peut l’oublier', () => {
    // D105 : ce qui compte passe par la signature. `langue` est REQUIS, et le
    // compilateur l'a réclamé aux trois points d'appel.
    const ios = sansCommentaires(lire('apps/mobile/src/components/reglages/selecteur-de-date.tsx'));
    expect(ios).toMatch(/\n\s*langue: string;/);
    expect(ios).not.toMatch(/\n\s*langue\?: string;/);
  });

  it('les trois appelants la passent', () => {
    const appelants = [
      'apps/mobile/src/app/profil/index.tsx',
      'apps/mobile/src/app/alerte/nouvelle.tsx',
    ];
    let total = 0;
    for (const chemin of appelants) {
      const source = sansCommentaires(lire(chemin));
      const selecteurs = (source.match(/<SelecteurDeDate/g) ?? []).length;
      const langues = (source.match(/langue=\{locale\}/g) ?? []).length;
      expect(langues).toBe(selecteurs);
      total += selecteurs;
    }
    expect(total).toBe(3);
  });

  it('la limite Android est NOMMÉE dans le jumeau, pas tue', () => {
    /**
     * `@expo/ui` n'expose aucun moyen de forcer la langue du `DatePickerDialog`
     * de Jetpack Compose. Ce qui est LU dans la rangée est déjà juste
     * (`formatDayMonthYear(valeur, locale)`) ; seul l'intérieur de la boîte
     * suivra l'appareil. *Une limite nommée vaut mieux qu'un silence qui
     * ressemble à un oubli.*
     */
    const android = lire('apps/mobile/src/components/reglages/selecteur-de-date.android.tsx');
    expect(android).toContain('Dette nommée');
    expect(android).toContain('CompositionLocalProvider');
    expect(sansCommentaires(android)).toContain('formatDayMonthYear(valeur, locale)');
  });
});

/* ──────────────── ③ une icône dit ce qu'elle accompagne ─────────────────── */

describe('③ aucun total du bilan ne porte une étoile', () => {
  const TOUS = [...TOTAUX_DU_VOYAGEUR, ...TOTAUX_DE_L_EXPEDITEUR];

  it('le balayage voit bien les huit totaux', () => {
    expect(TOUS).toHaveLength(8);
  });

  it.each(TOUS.map((t) => [t.cle, t.icone]))('« %s » porte « %s », pas une étoile', (_cle, icone) => {
    /**
     * Six sur huit recevaient `'etoile'` — choisie par rien, sinon par le fait
     * de n'être pas la principale. *Une icône est nommée par ce qu'elle VEUT
     * DIRE* (D143) ; une étoile dit « favori ».
     */
    expect(icone).not.toBe('etoile');
  });

  it.each(TOUS.map((t) => [t.cle, t.icone]))('« %s » : « %s » existe au catalogue', (_cle, icone) => {
    // Un nom d'icône inventé retomberait sur un repli silencieux.
    expect(Object.keys(CATALOGUE_DICONES)).toContain(icone);
  });

  it('deux totaux qui disent la même chose portent la même icône', () => {
    /**
     * « Bloqué » côté Voyageur et « Bloqué jusqu'à la livraison » côté
     * Expéditeur sont le MÊME argent, vu des deux côtés. *Un seul concept, un
     * seul signe* — c'est D190 appliqué aux icônes.
     */
    const voyageur = TOTAUX_DU_VOYAGEUR.find((t) => t.cle === 'voyageur.bloque');
    const expediteur = TOTAUX_DE_L_EXPEDITEUR.find((t) => t.cle === 'expediteur.bloque');
    expect(voyageur?.icone).toBe(expediteur?.icone);
  });

  it('l’écran LIT l’icône du module, il ne la décide plus', () => {
    // *Une icône décidée dans l'écran est une icône que la fiche ne peut pas
    // lire* — le module est pur, le harnais d'A223 le charge.
    const ecran = sansCommentaires(lire('apps/mobile/src/app/bilan.tsx'));
    expect(ecran).toContain('icone={total.icone}');
    expect(ecran).not.toContain("'etoile'");
  });

  it('le module reste PUR — le harnais doit pouvoir l’éprouver', () => {
    const module = sansCommentaires(lire('apps/mobile/src/lib/bilan.ts'));
    const imports = module.match(/^import [^\n]*$/gm) ?? [];
    // Un seul import toléré : le TYPE du catalogue d'icônes, lui-même pur.
    for (const ligne of imports) expect(ligne).toContain("'@/lib/icones'");
  });
});
