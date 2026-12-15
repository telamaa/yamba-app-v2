/**
 * page-de-parametres.spec.ts — ce que D149 doit tenir sans qu'on le regarde
 * =========================================================================
 * La frontière d'A223 tient : rien n'est RENDU ici. Les règles que cette fiche
 * garde sont de trois natures, et aucune ne se voit sur une capture —
 * précisément pourquoi elles ont besoin d'une fiche.
 *
 *   ① des MESURES dérivées (`gabarit-de-reglages.ts`, pur) ;
 *   ② des FORMES de code lues dans les sources (la parité des deux jumeaux,
 *      le retour en arrière d'une bascule qui échoue) ;
 *   ③ des CLÉS i18n, dont les CALCULÉES — l'angle mort que ni `tsc` (un gabarit
 *      se type toujours) ni le contrôle i18n de la CI (il compare FR et EN entre
 *      EUX) ne couvre. C'est le défaut de D83, et il coûte 58 fiches là-bas.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

import {
  COTE_DE_LA_PHOTO,
  RETRAIT_DE_SEPARATEUR,
  COTE_DE_LICONE,
  rangeeValide,
} from './gabarit-de-reglages';

const RACINE = resolve(__dirname, '..');
const APP = join(RACINE, 'app');
const REGLAGES = join(RACINE, 'components', 'reglages');

const lire = (chemin: string) => readFileSync(chemin, 'utf8');
const sansCommentaires = (source: string) =>
  source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^[ \t]*\/\/.*$/gm, '');

const PAGE = lire(join(APP, 'parametres.tsx'));
const PAGE_NUE = sansCommentaires(PAGE);
const GENERIQUE = lire(join(REGLAGES, 'selecteur-de-reglage.tsx'));
const ANDROID = lire(join(REGLAGES, 'selecteur-de-reglage.android.tsx'));
const CARTE = lire(join(REGLAGES, 'carte-de-compte.tsx'));

function ecrans(dossier: string = APP): string[] {
  return readdirSync(dossier).flatMap((entree) => {
    const chemin = join(dossier, entree);
    if (statSync(chemin).isDirectory()) return ecrans(chemin);
    return chemin.endsWith('.tsx') ? [relative(APP, chemin)] : [];
  });
}

/* ── ① LE COMPTE A UNE SEULE PAGE (D149, C3) ─────────────────────────────── */

describe('le compte a une seule page', () => {
  const routes = ecrans();

  it('`parametres.tsx` existe, et le balayage ne rend pas une liste vide', () => {
    expect(routes).toContain('parametres.tsx');
    expect(routes.length).toBeGreaterThanOrEqual(40);
  });

  it('ni `profile.tsx` ni `settings.tsx` ne subsistent', () => {
    // Deux pages pour un compte, c'est deux endroits où chercher un réglage.
    expect(routes).not.toContain('profile.tsx');
    expect(routes).not.toContain('settings.tsx');
  });

  it('plus AUCUN écran ne pousse vers ces deux routes mortes', () => {
    // Une route supprimée dont un bouton garde le chemin donne un écran blanc,
    // et `tsc` ne le voit pas : `router.push` prend une chaîne.
    const fichiers = [
      ...ecrans().map((r) => join(APP, r)),
      ...readdirSync(join(RACINE, 'components'))
        .filter((f) => f.endsWith('.tsx'))
        .map((f) => join(RACINE, 'components', f)),
    ];
    const coupables = fichiers.filter((f) => {
      const source = sansCommentaires(lire(f));
      return /['"`]\/(profile|settings)['"`]/.test(source);
    });
    expect(coupables.map((f) => relative(RACINE, f))).toEqual([]);
  });
});

/* ── ② LES MESURES SE DÉRIVENT, ELLES NE SE RECOPIENT PAS ────────────────── */

describe('les mesures du gabarit restent dérivées', () => {
  it('le retrait du séparateur suit la taille de l’icône', () => {
    // Si quelqu'un agrandit l'icône, le séparateur doit suivre SANS qu'on y
    // pense : un nombre dérivé ne dérive pas de celui dont il dépend.
    expect(RETRAIT_DE_SEPARATEUR).toBeGreaterThan(COTE_DE_LICONE);
  });

  it('la pastille de la carte de compte est RONDE par dérivation', () => {
    // `borderRadius: COTE_DE_LA_PHOTO / 2` — et non un 30 écrit à la main, qui
    // deviendrait un rectangle arrondi le jour où la photo change de taille.
    expect(CARTE).toContain('COTE_DE_LA_PHOTO / 2');
    expect(CARTE).not.toMatch(/borderRadius:\s*\d+\s*,[^]*?pastille/);
    expect(COTE_DE_LA_PHOTO % 2).toBe(0);
  });
});

/* ── ③ LES DEUX JUMEAUX DU SÉLECTEUR NE DOIVENT PAS DÉRIVER ──────────────── */

describe('le sélecteur a deux rendus et UNE signature', () => {
  it('le jumeau Android importe le type du générique, il ne le recopie pas', () => {
    // La leçon de D110 : deux copies d'un contrat divergent au premier ajout.
    // Ici le type n'existe qu'une fois, et Android l'IMPORTE.
    expect(ANDROID).toContain("from './selecteur-de-reglage'");
    expect(ANDROID).not.toMatch(/export type ProprietesDeSelecteur\s*<.*>\s*=\s*\{/);
    expect(GENERIQUE).toContain('export type ProprietesDeSelecteur');
  });

  it('les deux acceptent les mêmes propriétés, `prete` comprise', () => {
    for (const source of [GENERIQUE, ANDROID]) {
      for (const prop of ['icone', 'libelle', 'choix', 'valeur', 'onChangeAction', 'prete']) {
        expect(sansCommentaires(source)).toContain(prop);
      }
    }
  });

  it('les deux se taisent quand le choix n’est pas connu', () => {
    // Afficher « Automatique » pendant qu'on ignore le choix du membre
    // désignerait une valeur au hasard (D147).
    for (const source of [GENERIQUE, ANDROID]) {
      expect(sansCommentaires(source)).toContain('if (!prete)');
    }
  });

  it('Android n’utilise PAS le `Picker` universel, et sa raison est ÉCRITE', () => {
    // Son ancre est un `TextField` Material 3 : un champ de saisie coincé à
    // droite d'une rangée annonce qu'on peut y écrire (famille de D100).
    expect(sansCommentaires(ANDROID)).not.toContain('Picker');
    expect(ANDROID).toContain('TextField');
    expect(ANDROID).toContain('AlertDialog');
    // Une exception sans raison écrite est une omission déguisée.
    expect(ANDROID.indexOf('ExposedDropdownMenuBox')).toBeGreaterThan(-1);
  });

  it('le générique, lui, passe par le `Picker` — donc par les trois rendus', () => {
    expect(sansCommentaires(GENERIQUE)).toContain('Picker');
    expect(sansCommentaires(GENERIQUE)).toContain('appearance="menu"');
  });
});

/* ── ④ UNE BASCULE QUI ÉCHOUE REVIENT EN ARRIÈRE ─────────────────────────── */

describe('les deux bascules ne mentent pas sur l’état du serveur', () => {
  it('la page écrit vraiment les deux préférences', () => {
    // Elles étaient déclarées dans `privacy.api.ts` depuis D147 et AUCUN écran
    // ne les envoyait : deux préférences que le téléphone savait écrire.
    expect(PAGE_NUE).toContain('messagingReminderEmails');
    expect(PAGE_NUE).toContain('analyticsOptIn');
    expect(PAGE_NUE).toContain('updateMyPreferences');
  });

  it('chaque écriture a son retour en arrière', () => {
    // Contrairement au thème (échec sans conséquence visible), ces deux-ci
    // décident d'un e-mail qui part et d'une mesure qui est prise.
    const retours = PAGE_NUE.match(/\.catch\(\(\) => \{\s*set[A-Za-zÀ-ÿ]+\(!valeur\);/g) ?? [];
    expect(retours).toHaveLength(2);
  });

  it('aucune rangée ne porte une valeur ET un contrôle', () => {
    // Le garde `rangeeValide` lève à l'exécution ; cette fiche le dit AVANT
    // l'écran.
    //
    // **LA FICHE EXIGEAIT `controle=` SUR CHAQUE RANGÉE, et c'était une
    // propriété de la page du jour, pas du gabarit.** D154 ajoute une rangée qui
    // porte légitimement une VALEUR (« Réglages du téléphone », quand aucune
    // biométrie n'est enregistrée) et aucun contrôle. Ce qu'il faut tenir, c'est
    // « jamais les DEUX », jamais « toujours un contrôle » — *une fiche doit
    // épingler ce qui survit à un changement d'écran* (D98).
    const rangees = PAGE_NUE.split('<RangeeDeReglage').slice(1);
    // Un balayage qui ne balaye rien est vert pour la pire raison.
    expect(rangees.length).toBeGreaterThanOrEqual(4);
    for (const rangee of rangees) {
      // **ON DÉCOUPE AUX PROPRIÉTÉS DE LA RANGÉE, PAS À SON BLOC.** Le premier
      // jet s'arrêtait au premier `/>` et attrapait le `valeur={rappels}` de
      // l'`<InterrupteurDeReglage>` IMBRIQUÉ : la fiche rougissait en visant
      // l'orthographe `valeur=` au lieu de l'usage. Les propres attributs d'une
      // rangée s'arrêtent là où commence le premier élément imbriqué.
      const siennes = rangee.slice(0, rangee.indexOf('<'));
      expect(siennes).toContain('libelle=');
      const porteUneValeur = siennes.includes('valeur=');
      const porteUnControle = siennes.includes('controle=');
      expect(porteUneValeur && porteUnControle).toBe(false);
      /**
       * **LA SECONDE MOITIÉ DU MÊME DÉFAUT, trouvée un lot plus tard.** Cette
       * ligne exigeait « une valeur OU un contrôle », donc interdisait le
       * troisième cas — *rien à droite* — que le gabarit a toujours permis :
       * son en-tête dit « une valeur, un contrôle, ou rien », son garde rend
       * `n <= 1`, son rendu pose un chevron dès qu'il y a un geste et son
       * libellé accessible traite `valeur === undefined` explicitement.
       *
       * Le commentaire ci-dessus avait déjà énoncé la bonne règle (« ce qu'il
       * faut tenir, c'est *jamais les DEUX* ») et la ligne suivante affirmait
       * aussitôt le contraire. D168 lot 1b ajoute une rangée de NAVIGATION
       * (« Versements ») : son chevron est l'affordance, et une valeur y
       * afficherait un état que cette page ne lit pas (D100). *Une fiche qui
       * contredit le contrat qu'elle garde fait échouer l'usage correct* — et
       * c'est la troisième fois que celle-ci est resserrée sur la page du jour
       * plutôt que sur le gabarit.
       */
      expect(rangeeValide({ valeur: porteUneValeur ? 'x' : undefined, controle: porteUnControle })).toBe(
        true
      );
    }
  });

  it('la rangée qui renvoie aux réglages du téléphone porte une valeur, pas un interrupteur', () => {
    // D154 — quand le capteur existe mais que rien n'y est enregistré, ça se
    // répare dans les réglages du TÉLÉPHONE : un interrupteur promettrait un
    // geste que Yamba ne peut pas accomplir (D100).
    //
    // **`.slice(1)` N'EST PAS DÉCORATIF** : sans lui, le premier morceau du
    // découpage est le PRÉAMBULE du fichier (imports, `basculerLeVerrou`), qui
    // contient lui aussi `openSettings` — et la fiche inspectait les imports en
    // croyant lire une rangée. Même famille que le `slice` sans décalage de D98.
    const rangee = PAGE_NUE.split('<RangeeDeReglage')
      .slice(1)
      .map((r) => r.slice(0, r.indexOf('<')))
      .find((siennes) => siennes.includes('openSettings'));
    expect(rangee).toBeDefined();
    const siennes = rangee as string;
    expect(siennes).toContain('valeur=');
    expect(siennes).toContain('onPressAction=');
    expect(siennes).not.toContain('controle=');
  });

  it('la carte de compte mène au PROFIL, et sans condition (D178 lot 2b)', () => {
    /**
     * **CETTE FICHE A CHANGÉ DE CAMP, et son ancienne exigence était juste.**
     * Elle demandait `slug !== null ? () => router.push(...)` : la carte ne
     * devait pas être tapable si elle ne menait nulle part — *une porte sans
     * destination n'est pas une porte* (A205).
     *
     * Ce qui a changé n'est pas la règle, c'est la DESTINATION : la carte menait
     * au profil PUBLIC (`/user/{slug}`), qui n'existe pas pour un membre sans
     * slug. Elle mène maintenant à l'écran Profil, qui existe toujours — donc
     * la condition n'a plus d'objet, et son absence n'est plus un défaut.
     *
     * *Une porte conditionnelle devient inconditionnelle quand sa destination
     * cesse de l'être.*
     */
    expect(PAGE_NUE).toContain("router.push('/profil')");
    expect(PAGE_NUE).not.toContain('router.push(`/user/${slug}`)');
    // Et le profil PUBLIC reste atteignable — depuis le Profil, à sa place :
    // on regarde ce que les autres voient APRÈS avoir modifié.
    expect(sansCommentaires(lire(join(APP, 'profil', 'index.tsx')))).toContain(
      'router.push(`/user/${profil.publicSlug}`)'
    );
  });

});

/* ── ④ bis LA PROMESSE DITE AU LECTEUR D'ÉCRAN (R31, D288) ───────────────── */

describe('ce que la carte de compte PROMET, et où elle mène', () => {
  /**
   * **CETTE FICHE A ÉTÉ ÉCRITE TROIS LIGNES AU-DESSUS DU DÉFAUT, ET NE L'A PAS
   * VU (R31, D288).**
   *
   * D178 lot 2b a changé la destination de la carte et a écrit la fiche
   * ci-dessus pour la garder. Dans le MÊME appel, trois lignes plus haut, le nom
   * accessible annonçait toujours *« voir mon profil public »* — la destination
   * d'AVANT. Il a vécu ainsi jusqu'au 11/12, et aucune recette ne pouvait le
   * lever : `carte-de-compte.tsx` ne se sert de cette chaîne que pour
   * `accessibilityLabel`, donc **le défaut était invisible à l'œil et audible au
   * lecteur d'écran.**
   *
   * *Une fiche écrite pour garder un changement garde ce qu'on a changé, jamais
   * ce qu'on a oublié de changer.*
   *
   * ── CE QU'ELLE ÉPINGLE, ET POURQUOI PAS LA CHAÎNE ──────────────────────────
   * Elle n'épingle **ni** « Profil » **ni** une clé en dur : elle confronte une
   * RELATION. Le titre passé à la carte doit être celui que l'écran de
   * destination affiche en titre — lu dans cet écran, pas recopié ici. *Une
   * fiche qui épingle une chaîne meurt à la prochaine traduction ; une fiche qui
   * épingle une relation survit.*
   */
  it('le nom accessible de la carte annonce LE TITRE de l’écran qu’elle ouvre', () => {
    // ① Ce que la page passe à la carte, et où elle l'envoie — dans le MÊME appel.
    const appel = PAGE_NUE.slice(PAGE_NUE.indexOf('<CarteDeCompte'));
    expect(appel.indexOf('<CarteDeCompte')).toBe(0); // la tranche prouve sa borne (D98)
    const bloc = appel.slice(0, appel.indexOf('/>'));
    expect(bloc).toContain("router.push('/profil')");

    const promesse = /titreDeLaDestination=\{(\w+)\('([\w.]+)'\)\}/.exec(bloc);
    expect(promesse).not.toBeNull();
    const [, lecteur, cleDuTitre] = promesse as RegExpExecArray;

    // ② Le lecteur vient bien de l'espace de noms de la DESTINATION.
    const espace = new RegExp(`const ${lecteur} = useTranslations\\('(\\w+)'\\)`).exec(PAGE_NUE);
    expect(espace).not.toBeNull();
    expect((espace as RegExpExecArray)[1]).toBe('profil');

    // ③ Et cette clé est bien CELLE que l'écran de destination affiche en titre.
    const destination = sansCommentaires(lire(join(APP, 'profil', 'index.tsx')));
    expect(destination).toContain("useTranslations('profil')");
    const titreDeLEcran = /titre=\{t\('([\w.]+)'\)\}/.exec(destination);
    expect(titreDeLEcran).not.toBeNull();
    expect(cleDuTitre).toBe((titreDeLEcran as RegExpExecArray)[1]);

    /**
     * **④ ET LE NOM ACCESSIBLE DOIT PORTER CE TITRE — trou trouvé par un
     * contre-essai.**
     *
     * Effacer la destination du nom (`accessibilityLabel={nomComplet}`) ne
     * faisait rougir AUCUNE fiche : je gardais la justesse de la promesse sans
     * garder son existence. Or c'est le travail même de ce composant, écrit dans
     * son en-tête : *un chevron se VOIT mais ne s'entend pas.*
     *
     * *Une fiche qui vérifie qu'une information est juste ne vérifie pas qu'elle
     * est là.*
     */
    expect(sansCommentaires(CARTE)).toContain(
      'accessibilityLabel={`${nomComplet} — ${titreDeLaDestination}`}'
    );
  });

  /**
   * **ET LA PROMESSE D'AVANT NE DOIT PLUS EXISTER NULLE PART.** Pas seulement
   * « ne plus être utilisée » : *une clé que plus personne ne lit est une
   * invitation à la relire de travers* — le site en portait 146 dans ce cas.
   */
  it('« voir mon profil public » n’existe plus, ni comme clé ni comme prop', () => {
    for (const langue of ['fr', 'en'] as const) {
      const tabs = JSON.parse(
        lire(resolve(__dirname, `../../messages/${langue}/tabs.json`))
      ) as { parametres: Record<string, unknown> };
      expect(Object.keys(tabs.parametres)).not.toContain('carteAction');
    }
    // La prop permissive non plus : *un nom qui n'exige rien se remplit de
    // n'importe quoi* (la forme de D105, le `BackButton` sans prop `size`).
    expect(sansCommentaires(CARTE)).not.toMatch(/\baction\b/);
    expect(sansCommentaires(CARTE)).toContain('titreDeLaDestination');
  });

  /**
   * **LE RESTE DU MÊME OUBLI, dans la prose du même fichier.** L'en-tête de
   * `carte-de-compte.tsx` décrivait encore la condition supprimée par D178
   * lot 2b (« sans slug, la carte se rend en `View` »), alors que la fiche
   * ci-dessus écrit que *« une porte conditionnelle devient inconditionnelle
   * quand sa destination cesse de l'être »*. **Deux restes, un seul oubli** :
   * *un lot qui change une destination relit tout ce qui la nomme, le code comme
   * la prose.*
   */
  it('l’en-tête de la carte ne décrit plus une condition qui n’existe plus', () => {
    const entete = CARTE.slice(0, CARTE.indexOf('*/'));
    expect(entete.length).toBeGreaterThan(200); // la tranche prouve sa borne
    expect(entete).not.toMatch(/Sans slug, la carte se rend/);
    // Et la carte ne lit aucun slug : la condition n'a plus d'objet.
    expect(sansCommentaires(CARTE)).not.toContain('publicSlug');
  });
});

/* ── ⑤ LES CLÉS i18n, Y COMPRIS LES CALCULÉES (le défaut de D83) ─────────── */

describe('toutes les clés lues par la page existent dans les DEUX langues', () => {
  const dictionnaire = (langue: 'fr' | 'en') =>
    JSON.parse(lire(resolve(__dirname, `../../messages/${langue}/tabs.json`))) as Record<
      string,
      unknown
    >;

  const valeur = (langue: 'fr' | 'en', chemin: string): unknown =>
    chemin.split('.').reduce<unknown>((noeud, part) => {
      if (noeud === undefined || noeud === null || typeof noeud !== 'object') return undefined;
      return (noeud as Record<string, unknown>)[part];
    }, dictionnaire(langue));

  /** Les clés LITTÉRALES de la page, relevées dans la source. */
  const litterales = [...PAGE_NUE.matchAll(/\bt\('([^']+)'\)/g)].map((m) => m[1]);

  it('le relevé trouve bien des clés — sinon il est vert pour rien', () => {
    expect(litterales.length).toBeGreaterThanOrEqual(8);
  });

  it.each(['fr', 'en'] as const)('%s : chaque clé littérale a une phrase', (langue) => {
    const absentes = litterales.filter((cle) => typeof valeur(langue, cle) !== 'string');
    expect(absentes).toEqual([]);
  });

  it.each(['fr', 'en'] as const)('%s : les TROIS thèmes calculés existent', (langue) => {
    // `t(`reglages.themes.${choix}`)` — une clé que `tsc` ne voit pas et que le
    // miroir FR/EN de la CI ne voit pas non plus : il compare les deux langues
    // entre ELLES, pas la page à son dictionnaire. Une clé absente ferait lire
    // « reglages.themes.dark » au membre (D83).
    for (const choix of ['system', 'light', 'dark']) {
      expect(typeof valeur(langue, `reglages.themes.${choix}`)).toBe('string');
    }
  });

  it.each(['fr', 'en'] as const)('%s : les clés mortes des deux pages sont parties', (langue) => {
    // `profile.savedRoutes` et `profile.following` étaient les DEUX portes en
    // double de C3 ; `reglages.titre` et `reglages.retour` appartenaient à la
    // page absorbée. Une clé orpheline est un libellé qu'on croit servir.
    for (const morte of [
      'profile.savedRoutes',
      'profile.following',
      'profile.alertsTitle',
      'reglages.titre',
      'reglages.retour',
      'reglages.entree',
      'reglages.apparenceAide',
      'reglages.langueAide',
    ]) {
      expect(valeur(langue, morte)).toBeUndefined();
    }
  });

  it('les noms de langues ne viennent PAS du dictionnaire', () => {
    // Traduit, « English » deviendrait « Anglais » sur un téléphone français —
    // invisible pour qui le cherche justement pour en sortir.
    expect(PAGE_NUE).toContain('langue.nom');
    expect(PAGE_NUE).not.toMatch(/t\('parametres\.langues/);
  });
});

/* ── ⑤ UNE VALEUR DE RANGÉE EST COURTE (D154, mesuré à l'écran) ──────────── */

describe('la colonne de droite d’une rangée reste courte', () => {
  /**
   * **MESURÉ, PAS SUPPOSÉ.** Sur l'émulateur Pixel 6 (360 dp de large, thème
   * sombre), la valeur « Réglages du téléphone » (21 caractères) a tronqué le
   * libellé « Verrouiller Yamba » en « Verrouiller Ya… ». Le gabarit prétendait
   * l'inverse ; son commentaire est corrigé, et cette fiche tient la règle
   * RÉELLE : *une valeur est un mot ou deux, une phrase va dans le pied du bloc.*
   *
   * Le plafond est volontairement généreux (16) : il n'est pas là pour arbitrer
   * le style, il est là pour attraper la prochaine phrase posée à droite d'un
   * libellé — le cas qui tronque.
   */
  const PLAFOND = 16;

  const dictionnaire = (locale: 'fr' | 'en'): Record<string, any> =>
    JSON.parse(lire(join(RACINE, '..', 'messages', locale, 'tabs.json')));

  it.each(['fr', 'en'] as const)('%s : la valeur de la rangée du verrou tient en %i caractères', (locale) => {
    const valeur = dictionnaire(locale).verrou?.ouvrirLesReglages as string;
    expect(typeof valeur).toBe('string');
    expect(valeur.length).toBeLessThanOrEqual(PLAFOND);
  });

  it.each(['fr', 'en'] as const)('%s : les libellés de thème et de langue aussi', (locale) => {
    const d = dictionnaire(locale);
    for (const valeur of Object.values(d.reglages?.themes ?? {}) as string[]) {
      expect(valeur.length).toBeLessThanOrEqual(PLAFOND);
    }
  });

  /* ── D204 — LA GARDE BALAIE, elle ne récite plus trois clés ───────────── */

  /**
   * **TROIS CLÉS NOMMÉES NE SONT PAS UN RECENSEMENT.**
   *
   * Les trois attentes ci-dessus tiennent la règle sur la rangée du verrou,
   * les thèmes et les langues. Elles ne regardent **aucun `valeur=` réel** —
   * et c'est ainsi que `aide.tsx` a pu poser `support@yamba.app`
   * (**17 caractères**) à droite d'un libellé, qui s'est fait tronquer en
   * « Contacter le sup… » sur la capture du 05/12.
   *
   * *Un recensement qui vérifie une LISTE au lieu d'un USAGE laisse passer le
   * cas suivant* (A224 lot 5). Celui-ci part des appels.
   */
  function rangeesAvecValeur(): { fichier: string; expression: string }[] {
    const trouves: { fichier: string; expression: string }[] = [];
    const pile = [join(RACINE, 'app'), join(RACINE, 'components')];
    while (pile.length > 0) {
      const dossier = pile.pop() as string;
      for (const entree of readdirSync(dossier)) {
        const complet = join(dossier, entree);
        if (statSync(complet).isDirectory()) pile.push(complet);
        else if (entree.endsWith('.tsx')) {
          const source = lire(complet);
          for (const m of source.matchAll(/<RangeeDeReglage[\s\S]{0,700}?\/>/g)) {
            const v = /valeur=\{([^\n}]+(?:\}[^\n]*)?)\}/.exec(m[0]);
            if (v) trouves.push({ fichier: relative(RACINE, complet), expression: v[1].trim() });
          }
        }
      }
    }
    return trouves;
  }

  it('le balayage trouve bien des rangées à valeur', () => {
    // Un balayage qui ne balaie rien est vert pour la pire des raisons.
    expect(rangeesAvecValeur().length).toBeGreaterThanOrEqual(12);
  });

  it('aucune rangée ne sert une valeur dont on sait qu’elle est LONGUE', () => {
    /**
     * On ne peut pas évaluer une expression TypeScript depuis une fiche. Ce
     * qu'on peut faire, et qui suffit : **refuser les sources de texte dont on
     * SAIT qu'elles dépassent** — une adresse e-mail, un nom composé, une
     * ville suivie de son pays.
     *
     * La liste est volontairement courte : elle n'arbitre pas le style, elle
     * attrape la prochaine phrase posée à droite d'un libellé — le cas qui
     * tronque.
     */
    const SOURCES_LONGUES = [
      'ADRESSE_DU_SUPPORT',
      'nomComplet',
      'emailNormalized',
      "', ' +",
      '}, ${',
    ];
    const fautifs = rangeesAvecValeur().filter((r) =>
      SOURCES_LONGUES.some((motif) => r.expression.includes(motif))
    );
    expect(fautifs.map((f) => `${f.fichier} :: ${f.expression}`)).toEqual([]);
  });

  it('les valeurs qui viennent d’un DICTIONNAIRE tiennent dans le plafond', () => {
    /**
     * Quand l'expression est un `t('espace.cle')`, on sait la résoudre — et
     * on la résout, dans les DEUX langues. C'est la moitié des rangées, et
     * c'est celle qui se mesure vraiment.
     */
    const trop: string[] = [];
    for (const { fichier, expression } of rangeesAvecValeur()) {
      const m = /^t\('([^']+)'\)$/.exec(expression);
      if (!m) continue;
      const [espace, ...reste] = m[1].split('.');
      for (const locale of ['fr', 'en'] as const) {
        let noeud: unknown;
        try {
          noeud = JSON.parse(lire(join(RACINE, '..', 'messages', locale, `${espace}.json`)));
        } catch {
          continue; // l'espace de noms n'est pas celui du fichier : on passe
        }
        for (const part of reste) {
          noeud = typeof noeud === 'object' && noeud !== null
            ? (noeud as Record<string, unknown>)[part]
            : undefined;
        }
        if (typeof noeud === 'string' && noeud.length > PLAFOND) {
          trop.push(`${locale} ${fichier} :: ${m[1]} = « ${noeud} » (${noeud.length})`);
        }
      }
    }
    expect(trop).toEqual([]);
  });

  it('les trois libellés du verrou tiennent eux aussi — ce sont des LIBELLÉS', () => {
    /**
     * **Le troisième cas de la capture, et il n'est ni une valeur ni un
     * gabarit.** « Déverrouiller avec l'empreinte » faisait **30 caractères**
     * en face d'un interrupteur de largeur fixe : un LIBELLÉ trop long.
     *
     * Le plafond d'un libellé est plus généreux que celui d'une valeur — il a
     * toute la largeur moins l'icône et le contrôle — mais il existe. *Un
     * libellé de rangée ne répète pas ce que son groupe a déjà dit* : le bloc
     * s'appelle « Sécurité » et son pied explique le verrou.
     */
    const PLAFOND_LIBELLE = 26;
    for (const locale of ['fr', 'en'] as const) {
      const rangee = dictionnaire(locale).verrou?.rangee as Record<string, string>;
      for (const [genre, mot] of Object.entries(rangee)) {
        expect(`${locale}.${genre} = « ${mot} » (${mot.length})`).toBe(
          `${locale}.${genre} = « ${mot} » (${Math.min(mot.length, PLAFOND_LIBELLE)})`
        );
      }
    }
  });

  it('le gabarit ne prétend plus que le libellé ne cède pas — c’était faux', () => {
    const gabarit = lire(join(REGLAGES, 'rangee-de-reglage.tsx'));
    expect(gabarit).not.toContain('Le libellé prend la place et NE cède pas');
    // …et la raison mesurée est ÉCRITE, pas seulement l'ancienne phrase retirée.
    expect(gabarit).toContain('flexBasis:0%');
  });
});

/* ── ⑨ R43.5 / D331 — LE NOM NE CRIE PLUS ────────────────────────────────── */

/**
 * *« Dans Réglage, le nom et prénom sont trop grands, baisse la police. »*
 *
 * Ces fiches tiennent **trois nombres et une relation**, pas une apparence : la
 * taille, son interligne, le plancher du dépôt, et le fait que le nom reste plus
 * lourd que l'adresse. *Un effet d'interface se regarde ; ce qu'une fiche garde,
 * c'est ce qui survit à un changement d'avis* (D98).
 */
describe('⑨ le nom du compte se mesure contre la carte qu’il cite', () => {
  const style = (nom: string): { taille: number; interligne: number } | null => {
    const m = new RegExp(`\\b${nom}:\\s*\\{([^{}]*)\\}`).exec(CARTE);
    if (m === null) return null;
    const taille = /fontSize:\s*(\d+)/.exec(m[1]);
    const interligne = /lineHeight:\s*(\d+)/.exec(m[1]);
    if (taille === null || interligne === null) return null;
    return { taille: Number(taille[1]), interligne: Number(interligne[1]) };
  };

  it('le nom porte une taille NOMMÉE, pas le cran de 20 pt', () => {
    const nom = style('nom');
    // Un `null` ici voudrait dire que la fiche n'a rien lu : elle serait verte
    // pour la pire des raisons.
    expect(nom).not.toBeNull();
    expect(nom?.taille).toBe(17);
  });

  /**
   * Le plancher du dépôt : `lineHeight ≥ 1,35 × fontSize` (D95 — en dessous,
   * Plus Jakarta Sans rogne accents et jambages). `typography.spec.ts` ④ le
   * balaye déjà sur tout `src/` ; cette fiche-ci le redit **sur ce style précis**
   * parce que c'est la ligne que le prochain réglage de taille touchera.
   */
  it('et l’interligne suit la taille, jamais l’inverse', () => {
    const nom = style('nom');
    expect((nom?.interligne ?? 0) / (nom?.taille ?? 1)).toBeGreaterThanOrEqual(1.35);
  });

  /**
   * **LA HIÉRARCHIE TIENT PAR DEUX SIGNAUX, pas par la couleur.** À 13 pt le nom
   * aurait la taille de l'adresse, et *une hiérarchie qui ne tient que par la
   * couleur n'est pas une hiérarchie* (D91 5A, D99 5C).
   */
  it('le nom reste plus grand que l’adresse', () => {
    const nue = sansCommentaires(CARTE);
    expect(nue).toMatch(/type="small"[^>]*themeColor="textSecondary"/);
    expect(style('nom')?.taille).toBeGreaterThan(13);
  });

  /**
   * **LE FILET DE D204 RESTE.** Baisser la police réduit la fréquence du repli,
   * elle ne le rend pas inutile : *répondre à une demande en retirant un filet
   * serait répondre par une régression.*
   */
  it('le nom peut toujours tenir sur deux lignes, l’adresse sur une', () => {
    const nue = sansCommentaires(CARTE);
    expect(nue).toContain('numberOfLines={2}');
    expect(nue).toContain('numberOfLines={1}');
  });

  /**
   * **ET LA CORRECTION RESTE LOCALE.** `subtitle` sert 62 fois dans 37 fichiers :
   * le baisser aurait changé trente-six écrans que personne n'a demandé de
   * changer. La fiche lit l'échelle elle-même — *on confronte une relation, pas
   * une chaîne.*
   */
  it('l’échelle partagée n’a pas bougé', () => {
    const echelle = lire(join(RACINE, 'components/themed-text.tsx'));
    expect(/subtitle:\s*\{[^{}]*fontSize:\s*20/.test(echelle)).toBe(true);
    // Pas de sixième cran ajouté pour une seule carte.
    expect(/type\?:[^;]*'subtitle'[^;]*;/.test(echelle)).toBe(true);
  });
});
