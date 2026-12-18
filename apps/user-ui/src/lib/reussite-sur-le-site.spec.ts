/**
 * reussite-sur-le-site.spec.ts — B2 arrive sur le site, aux mêmes mesures (D183)
 * ==============================================================================
 * **CE QUE CES FICHES GARDENT.** B2 (« un effet de succès en fin de création »)
 * a été livré sur le téléphone par D152, repris par D162, nommé dans le bilan du
 * 04/12 — et **jamais porté sur le site**. Quatre mentions : *une dette nommée
 * quatre fois n'est plus une dette, c'est un refus implicite.*
 *
 * Trois choses sont donc épinglées :
 *
 * ① **les nombres sont les MÊMES des deux côtés** — le CSS du site est confronté
 *    au module partagé, jamais à une valeur recopiée dans la fiche. C'est la
 *    forme de D98, dont les fiches comparent les nombres d'un front à l'autre ;
 * ② **le téléphone ré-exporte** et n'a pas gardé de copie ;
 * ③ **« réduit » ne veut pas dire « absent »** — et le web applique la règle par
 *    le CSS, pas par JavaScript.
 *
 * S'y ajoute un comptage : **la dette des 426 `#FF9900`**. Ce lot n'en ajoute
 * aucun, et la fiche le prouve plutôt que de le promettre.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  DUREE_DE_LA_MARQUE_MS,
  DUREE_DE_LAUREOLE_MS,
  ECHELLE_DE_DEPART,
  ECHELLE_FINALE,
  RETARD_DE_LAUREOLE_MS,
  devraitAnimer,
  devraitVibrer,
  echelleSansAnimation,
} from '@packages/reussite/mesures';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const SITE = resolve(__dirname, '../..');
const MOBILE = resolve(SITE, '../mobile');
const RACINE = resolve(SITE, '../..');
const lire = (racine: string, c: string): string => readFileSync(join(racine, c), 'utf8');

/**
 * **LE DÉCOUPAGE SE FAIT SUR LE CSS BRUT, ET LES BORNES SONT DES BANNIÈRES DE
 * COMMENTAIRE.** Le premier jet de cette fiche a produit **sept rouges** pour une
 * seule cause : il découpait le CSS *dépouillé* en visant « HOME PAGE », qui est
 * à l'intérieur d'un commentaire — donc absent après dépouillage. Et il cherchait
 * `prefers-reduced-motion` sans position de départ, ce qui trouvait **celui de
 * `.yamba-dot`, situé plus haut**, et rendait un `slice` à l'envers, c'est-à-dire
 * vide.
 *
 * *Un `slice` qui ne trouve rien rend une chaîne vide, laquelle passe tous les
 * `not.toContain`* — le défaut de D98, et la raison pour laquelle chaque
 * découpage ci-dessous **prouve qu'il a découpé** avant de chercher.
 *
 * On isole donc d'abord le bloc de CE lot, par ses bannières (stables, et c'est
 * leur rôle), puis on dépouille À L'INTÉRIEUR : les commentaires y citent les
 * nombres pour les expliquer, et une fiche qui les lirait serait verte pour la
 * pire des raisons.
 */
const BANNIERE = '── La marque de réussite (D183)';
const SUIVANTE = 'HOME PAGE — Animations';

const blocBrut = (): string => {
  const brut = lire(SITE, 'src/app/global.css');
  const debut = brut.indexOf(BANNIERE);
  const fin = brut.indexOf(SUIVANTE, debut);
  expect(debut).toBeGreaterThan(-1);
  expect(fin).toBeGreaterThan(debut);
  return brut.slice(debut, fin);
};

/** Le bloc de ce lot, sans ses commentaires. */
const cssNu = (): string => sansCommentaires(blocBrut());

/** Une règle nommée à l'intérieur du bloc, découpage prouvé. */
const regle = (depuis: string, jusqua: string): string => {
  const c = cssNu();
  const debut = c.indexOf(depuis);
  const fin = c.indexOf(jusqua, debut);
  expect(debut).toBeGreaterThan(-1);
  expect(fin).toBeGreaterThan(debut);
  const morceau = c.slice(debut, fin);
  expect(morceau.length).toBeGreaterThan(40);
  return morceau;
};

describe('① les mesures du CSS sont celles du module partagé', () => {
  it('la durée de la marque', () => {
    /**
     * **La fiche lit le module, elle ne recopie pas le nombre.** Écrire `320`
     * ici ferait une quatrième copie — et le jour où la durée change, la fiche
     * rougirait en ayant raison sur le mauvais fichier.
     */
    expect(cssNu()).toContain(`animation: yambaMarque ${DUREE_DE_LA_MARQUE_MS}ms`);
  });

  it('la durée ET le retard de l’auréole, dans l’ordre des raccourcis CSS', () => {
    // `animation: <nom> <durée> <retard>` — l'ordre compte : inversés, le
    // navigateur lit le retard comme la durée, et l'auréole durerait 120 ms.
    expect(cssNu()).toContain(
      `animation: yambaAureole ${DUREE_DE_LAUREOLE_MS}ms ${RETARD_DE_LAUREOLE_MS}ms`
    );
  });

  it('les deux échelles de la marque', () => {
    const c = cssNu();
    expect(c).toContain(`scale(${ECHELLE_DE_DEPART})`);
    expect(c).toContain(`scale(${ECHELLE_FINALE})`);
  });

  it('la marque ne DÉPASSE pas son échelle finale', () => {
    /**
     * *Un rebond au-delà de 1 ferait sursauter la coche au moment précis où le
     * membre la lit* — la raison est écrite dans le module, et c'est ce qui
     * distingue `cubic-bezier` d'un `spring`. La fiche vérifie l'absence de
     * `scale` supérieur à 1 dans la marque, pas la courbe : la courbe est un
     * goût, le dépassement est une décision.
     */
    const marque = regle('@keyframes yambaMarque', '.yamba-aureole');
    for (const echelle of [...marque.matchAll(/scale\(([\d.]+)\)/g)].map((m) => Number(m[1]))) {
      expect(echelle).toBeLessThanOrEqual(ECHELLE_FINALE);
    }
  });

  it('et l’auréole, elle, DÉPASSE — c’est sa raison d’être', () => {
    // Elle s'ouvre en s'effaçant : une onde, pas une coche. Si elle restait
    // bornée à 1 on ne la verrait pas sortir du rond.
    const aureole = regle('@keyframes yambaAureole', 'prefers-reduced-motion');
    const echelles = [...aureole.matchAll(/scale\(([\d.]+)\)/g)].map((m) => Number(m[1]));
    expect(Math.max(...echelles)).toBeGreaterThan(ECHELLE_FINALE);
  });
});

describe('② le téléphone RÉ-EXPORTE, il ne garde pas de copie', () => {
  it('son module ne définit plus rien', () => {
    /**
     * *Un déménagement qui casse ses appelants se discute ; un déménagement
     * invisible se fait* (D180 1A). Les quatre appelants du téléphone n'ont pas
     * changé d'une ligne, et la preuve est que ses 2 869 fiches sont restées
     * vertes.
     */
    const s = sansCommentaires(lire(MOBILE, 'src/lib/moment-de-reussite.ts'));
    expect(s).toContain("from '@packages/reussite/mesures'");
    expect(s).not.toMatch(/export const DUREE_DE_LA_MARQUE_MS\s*=/);
    expect(s).not.toMatch(/export function devraitAnimer/);
  });

  it('il ré-exporte les HUIT noms — aucun oublié en route', () => {
    /**
     * Un ré-export partiel casserait un appelant à la compilation, donc `tsc` le
     * dirait. Mais il le dirait sur le MOBILE, dans une PR du SITE : la fiche
     * le dit ici, où on la lit.
     */
    const s = lire(MOBILE, 'src/lib/moment-de-reussite.ts');
    for (const nom of [
      'DUREE_DE_LA_MARQUE_MS',
      'DUREE_DE_LAUREOLE_MS',
      'ECHELLE_DE_DEPART',
      'ECHELLE_FINALE',
      'RETARD_DE_LAUREOLE_MS',
      'devraitAnimer',
      'devraitVibrer',
      'echelleSansAnimation',
    ]) {
      expect(s).toContain(nom);
    }
  });

  it('et le paquet est PUR : aucun import', () => {
    // Les deux harnais `node` doivent le charger (A223 / A224), et le
    // `tsconfig` de Metro n'a pas à tirer de dépendance.
    expect(lire(RACINE, 'packages/libs/reussite/mesures.ts')).not.toMatch(/^import /m);
  });

  it('les deux règles de décision gardent leur comportement, mot pour mot', () => {
    /**
     * Le déménagement doit être invisible : ces deux règles portent chacune une
     * décision qu'un refactor « cohérent » casserait. *Une vibration n'est pas
     * un mouvement.*
     */
    expect(devraitAnimer(false)).toBe(true);
    expect(devraitAnimer(true)).toBe(false);
    // `null` = « on ne sait pas encore » : dans le doute, on n'anime pas.
    expect(devraitAnimer(null)).toBe(false);
    // La vibration survit au mouvement réduit — c'est même là qu'elle compte le
    // plus, puisqu'elle devient le seul accusé de réception.
    expect(devraitVibrer(true)).toBe(true);
    expect(devraitVibrer(false)).toBe(true);
    expect(devraitVibrer(null)).toBe(false);
    expect(echelleSansAnimation()).toBe(ECHELLE_FINALE);
  });
});

describe('③ « réduit » ne veut pas dire « absent », et c’est le CSS qui décide', () => {
  /** Du `@media` du lot jusqu'à la fin du bloc du lot. */
  const bloc = (): string => {
    const c = cssNu();
    const debut = c.indexOf('@media (prefers-reduced-motion: reduce)');
    expect(debut).toBeGreaterThan(-1);
    const morceau = c.slice(debut);
    expect(morceau.length).toBeGreaterThan(60);
    return morceau;
  };

  it('le bloc existe, et le découpage est VALIDE', () => {
    /**
     * *Une fiche qui découpe doit prouver qu'elle a découpé.* Et celle-ci a une
     * seconde raison d'exister : le bloc est cherché **dans le bloc de ce lot**,
     * pas dans tout `global.css` — sinon elle trouverait le
     * `prefers-reduced-motion` de `.yamba-dot`, situé plus haut, et validerait
     * les règles d'un autre composant. C'est le rouge n° 2 du premier jet.
     */
    const b = bloc();
    expect(b).toContain('prefers-reduced-motion: reduce');
    expect(b).toContain('.yamba-marque');
    expect(b).toContain('.yamba-aureole');
  });

  it('la marque CESSE de bouger et RESTE visible', () => {
    /**
     * *Le réglage demande de ne rien faire bouger, pas de retirer ce qui
     * informe.* Même décision que `.yamba-dot` dix lignes plus haut dans le même
     * fichier. `animation: none` sur une keyframe en `both` laisse l'élément à
     * son état naturel — opaque et à l'échelle 1 — donc la coche est LÀ, finie.
     */
    const b = bloc();
    expect(b).toMatch(/\.yamba-marque\s*\{\s*animation:\s*none;/);
    expect(b).not.toMatch(/\.yamba-marque\s*\{[^}]*display:\s*none/);
  });

  it('l’auréole, elle, DISPARAÎT — elle ne porte aucune information', () => {
    expect(bloc()).toMatch(/\.yamba-aureole\s*\{\s*display:\s*none;/);
  });

  it('le composant n’appelle PAS `devraitAnimer` depuis JavaScript', () => {
    /**
     * **La divergence structurelle du lot, et elle est légitime.** Sur le
     * téléphone, le réglage se lit de façon ASYNCHRONE, d'où le troisième état
     * `null`. Dans un navigateur, `prefers-reduced-motion` est connu du CSS
     * SYNCHRONEMENT : le passer par JavaScript ajouterait un rendu et une classe
     * conditionnelle pour rien — et surtout, l'animation partirait avant que
     * React sache quoi penser.
     *
     * *La règle est partagée ; qui l'applique dépend de la plateforme.*
     */
    const s = sansCommentaires(lire(SITE, 'src/components/ui/MarqueDeReussite.tsx'));
    expect(s).not.toContain('devraitAnimer');
    expect(s).not.toContain('matchMedia');
    expect(s).not.toContain('useState');
    expect(s).not.toContain('useEffect');
  });

  it('l’auréole est décorative : `aria-hidden` et sans interception de clic', () => {
    /**
     * **DÉPOUILLÉ AVANT DE DÉCOUPER** — rouge n° 3 du premier jet de cette
     * fiche. L'en-tête du composant NOMME `.yamba-aureole` pour l'expliquer,
     * donc le premier `indexOf` tombait dans le commentaire et le découpage
     * livrait de la prose.
     */
    const s = sansCommentaires(lire(SITE, 'src/components/ui/MarqueDeReussite.tsx'));
    const debut = s.indexOf('yamba-aureole');
    const fin = s.indexOf('yamba-marque', debut);
    expect(debut).toBeGreaterThan(-1);
    expect(fin).toBeGreaterThan(debut);
    const span = s.slice(Math.max(0, debut - 240), fin);
    expect(span.length).toBeGreaterThan(60);
    expect(span).toContain('aria-hidden');
    // Elle DÉPASSE du rond : sans cela elle intercepterait un clic destiné au
    // bouton du dessous.
    expect(span).toContain('pointer-events-none');
  });

  it('l’arrivée est ANNONCÉE — c’est ce qui remplace l’haptique du téléphone', () => {
    /**
     * Sur le téléphone, la vibration est le SEUL accusé de réception quand le
     * mouvement est réduit. `navigator.vibrate` n'existe pas sur Safari iOS et
     * n'est pas une convention du navigateur : *on ne porte pas un canal qui
     * n'existe qu'à moitié.*
     */
    const s = lire(SITE, 'src/components/ui/MarqueDeReussite.tsx');
    expect(s).toContain('aria-live="polite"');
    expect(s).toContain('sr-only');
    expect(sansCommentaires(s)).not.toContain('navigator.vibrate');
  });

  it('et le site ne propose AUCUN réglage « Vibrations » — il ne vibre pas (D217)', () => {
    /**
     * Le téléphone a reçu un interrupteur global des vibrations (D217), propre
     * à l'appareil. Le site n'en a pas, et ce n'est pas un oubli : il ne vibre
     * nulle part, par la décision que garde la fiche ci-dessus.
     *
     * **Un interrupteur qui ne commande rien est pire qu'absent** : il promet
     * un effet que la page ne peut pas produire. *Un réglage sans effet est un
     * mensonge d'interface.*
     *
     * La fiche est écrite dans les DEUX sens : le jour où le site vibrera
     * vraiment, c'est elle qui rappellera qu'il lui faut aussi la ligne.
     */
    const reglages = sansCommentaires(lire(SITE, 'src/components/dashboard/sections/SettingsSection.tsx'));
    const vibre = /navigator\.vibrate/.test(reglages);
    const propose = /[Vv]ibrat/.test(reglages);
    expect(`vibre: ${vibre} · propose: ${propose}`).toBe(`vibre: ${vibre} · propose: ${vibre}`);
  });
});

describe('④ le panneau de publication emploie la marque, et n’a plus sa coche statique', () => {
  const panneau = (): string =>
    sansCommentaires(lire(SITE, 'src/components/trips/create/TripPublishedPanel.tsx'));

  it('il monte `MarqueDeReussite`', () => {
    expect(panneau()).toContain('<MarqueDeReussite');
  });

  it('et il ne dessine plus la coche lui-même', () => {
    /**
     * *Un littéral qui vit dans un composant ne protège que ce composant*
     * (D110) : si la coche restait ici, le prochain écran de réussite en ferait
     * une deuxième version.
     */
    const p = panneau();
    expect(p).not.toContain('CheckCircle2');
    expect(p).not.toContain('bg-teal-50');
  });

  it('les trois boutons de sortie sont INTACTS — on ne touche pas aux portes', () => {
    // D111 avait remplacé une redirection automatique par deux portes
    // explicites. Un lot d'animation n'a aucune raison de les toucher.
    const p = panneau();
    expect(p).toContain('onPublishReturnAction');
    expect(p).toContain('onSeeTripsAction');
    expect(p).toContain('canPublishReturn');
  });
});

describe('⑤ la dette des couleurs en dur est COMPTÉE, et ce lot n’y ajoute rien', () => {
  const fichiersDuSite = (): string[] => {
    const out: string[] = [];
    const parcourir = (dossier: string): void => {
      for (const e of require('node:fs').readdirSync(join(SITE, dossier), { withFileTypes: true })) {
        const chemin = `${dossier}/${e.name}`;
        if (e.isDirectory()) parcourir(chemin);
        else if (/\.tsx?$/.test(e.name)) out.push(chemin);
      }
    };
    parcourir('src');
    return out;
  };

  it('le balayage voit bien le site — sans quoi « zéro » ne veut rien dire', () => {
    // *Une fiche qui compte doit prouver qu'elle a compté* (A224 lot 5).
    expect(fichiersDuSite().length).toBeGreaterThan(200);
  });

  it('les DEUX fichiers neufs de ce lot ne portent aucune couleur en dur', () => {
    /**
     * **La dette, mesurée le 04/12 : `#FF9900` est écrit en dur 426 fois dans le
     * site, et il n'existe AUCUN jeton.** La règle du dépôt — *aucune couleur en
     * dur* — est donc violée quatre cent vingt-six fois sur le front qui sert de
     * référence.
     *
     * Ce lot n'en ajoute **aucune** : la marque est teal, par classes Tailwind.
     * Il n'en retire aucune non plus — *corriger 426 littéraux dans une PR de
     * fonctionnalité est exactement ce que D110 a refusé de faire à la main.*
     * C'est un lot à soi, de la forme de D110 : un domicile unique, et une fiche
     * qui interdit le littéral ailleurs.
     *
     * Cette fiche garde la frontière : les fichiers que ce lot crée restent
     * propres, quoi que fasse le reste.
     */
    /**
     * **DÉPOUILLÉ, et c'est le rouge n° 4 du premier jet** : cette fiche CITE le
     * littéral qu'elle interdit, pour expliquer la dette. Elle se refusait donc
     * elle-même.
     *
     * Troisième occurrence du même piège dans ce seul lot, et le dépôt l'a déjà
     * payé : *la fiche de D110 dépouille les commentaires avant de chercher,
     * cinq d'entre eux citant `max-w-7xl` pour l'expliquer.* **On vise un
     * USAGE, jamais une orthographe** — et un commentaire n'est pas un usage.
     */
    for (const fichier of [
      'src/components/ui/MarqueDeReussite.tsx',
      'src/lib/reussite-sur-le-site.spec.ts',
    ]) {
      expect(sansCommentaires(lire(SITE, fichier))).not.toMatch(/#[0-9a-fA-F]{6}/);
    }
  });

  it('et le CSS ajouté non plus', () => {
    const ajout = blocBrut();
    expect(ajout.length).toBeGreaterThan(300);
    expect(ajout).not.toMatch(/#[0-9a-fA-F]{6}/);
  });
});

describe('⑥ l’alias du paquet est déclaré dans les SEPT endroits', () => {
  /**
   * D172 4A — le piège TS6307 : un alias de `tsconfig` ne suffit pas au site, le
   * fichier doit aussi figurer dans son `include`. Et le harnais a ses deux
   * copies à lui. *Trois copies de la même table de résolution sont trois
   * occasions de diverger* — repayé au lot 3b, su d'avance depuis.
   */
  const ALIAS = '@packages/reussite/mesures';
  const CIBLE = 'packages/libs/reussite/mesures.ts';

  it('les quatre `tsconfig` le déclarent', () => {
    for (const [app, fichier] of [
      [MOBILE, 'tsconfig.json'],
      [MOBILE, 'tsconfig.spec.json'],
      [SITE, 'tsconfig.json'],
      [SITE, 'tsconfig.spec.json'],
    ] as const) {
      expect(lire(app, fichier)).toContain(ALIAS);
    }
  });

  it('les deux `jest.config` le mappent', () => {
    for (const app of [MOBILE, SITE]) {
      expect(lire(app, 'jest.config.ts')).toContain(ALIAS);
    }
  });

  it('et le site l’a aussi dans son `include` — sans quoi TS6307', () => {
    const tsconfig = lire(SITE, 'tsconfig.json');
    const include = tsconfig.slice(tsconfig.indexOf('"include"'));
    expect(include).toContain(CIBLE);
  });
});

/* ═══════════════════════════════════════════════════════════════════════ */

describe('⑦ D229 — le trait du trajet, et ses durées qui ne sont PAS dans le CSS', () => {
  const css = (): string => lire(SITE, 'src/app/global.css');
  const panneau = (): string =>
    lire(SITE, 'src/components/trips/create/TripPublishedPanel.tsx');

  it('le trait se trace depuis la GAUCHE, jamais depuis son centre', () => {
    // Sans `transform-origin: left`, le trait grandirait vers les DEUX villes à
    // la fois — ce qui ne raconte aucun voyage. C'est le pendant exact du
    // double `translateX` du téléphone, qui n'a pas d'origine de transformation.
    const bloc = sansCommentaires(css());
    const debut = bloc.indexOf('.yamba-trace {');
    expect(debut).toBeGreaterThan(-1);
    const regle = bloc.slice(debut, bloc.indexOf('}', debut));
    expect(regle).toContain('transform-origin: left');
  });

  it('il anime `transform`, jamais une LARGEUR', () => {
    const bloc = sansCommentaires(css());
    const debut = bloc.indexOf('@keyframes yambaTrace');
    expect(debut).toBeGreaterThan(-1);
    const image = bloc.slice(debut, bloc.indexOf('}\n}', debut));
    expect(image).toContain('scaleX');
    expect(image).not.toMatch(/\bwidth\s*:/);
  });

  it('AUCUNE durée n’est écrite dans la feuille de style', () => {
    /**
     * *Un nombre recopié dans une feuille de style est un nombre que personne
     * ne vient plus mettre à jour* — et c'est ainsi que deux fronts cessent de
     * célébrer au même rythme. Les durées descendent du paquet partagé par
     * deux variables personnalisées.
     */
    const bloc = sansCommentaires(css());
    const debut = bloc.indexOf('.yamba-trace {');
    const regle = bloc.slice(debut, bloc.indexOf('}', debut));
    expect(regle).toContain('var(--yamba-trace-duree)');
    expect(regle).toContain('var(--yamba-trace-retard)');
    expect(regle).not.toMatch(/\b\d+ms\b/);
  });

  it('et le composant les pose depuis `@packages/reussite/mesures`', () => {
    const source = panneau();
    expect(source).toMatch(/DUREE_DE_LA_LIGNE_MS/);
    expect(source).toMatch(/DUREE_DES_VILLES_MS/);
    expect(source).toMatch(/from "@packages\/reussite\/mesures"/);
  });

  it('mouvement réduit : le trait est TRACÉ, pas effacé', () => {
    // Même arbitrage que la marque : *le réglage demande de ne rien faire
    // bouger, pas de retirer ce qui informe.* Une ligne qui relie deux villes
    // porte une information ; l'auréole, elle, disparaît.
    const bloc = sansCommentaires(css());
    const debut = bloc.lastIndexOf('@media (prefers-reduced-motion: reduce)');
    expect(debut).toBeGreaterThan(-1);
    const morceau = bloc.slice(debut);
    expect(morceau).toContain('.yamba-trace');
    expect(morceau).toContain('scaleX(1)');
    expect(morceau).not.toContain('.yamba-trace { display: none');
  });

  it('le trait est DÉCORATIF : il n’est pas lu deux fois', () => {
    // Les deux villes sont déjà dites par le titre et le récapitulatif.
    const source = panneau();
    const debut = source.indexOf('yamba-trace');
    expect(debut).toBeGreaterThan(-1);
    // L'`aria-hidden` est sur le conteneur, AVANT le trait : on remonte.
    expect(source.slice(0, debut)).toMatch(/aria-hidden/);
  });

  it('et la célébration de MAISON est toujours là — elle n’est pas remplacée', () => {
    expect(panneau()).toMatch(/<MarqueDeReussite/);
  });
});
