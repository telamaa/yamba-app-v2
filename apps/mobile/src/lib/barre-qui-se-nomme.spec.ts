/**
 * barre-qui-se-nomme.spec.ts — la barre nomme ses destinations (D109),
 * désormais dans la barre du SYSTÈME (D143 lot 2).
 * ====================================================================
 * Née d'une autopsie demandée par l'utilisateur : « il y a le texte que sur l'icône
 * active » et « le bouton + n'est pas pro ».
 *
 * **CE QUE LE PASSAGE AU NATIF EMPORTE, ET CE QU'IL NE PEUT PAS EMPORTER.** Les douze
 * fiches de géométrie (hauteur-somme, fente de l'indicateur, taille du squircle,
 * contraste de la marque dessinée) n'ont plus d'objet : la barre est celle d'iOS et
 * d'Android, et *quand on rend un travail au système, on lui rend aussi ses mesures.*
 *
 * **Les RÈGLES, elles, survivent toutes — et c'est le test du lot.** Si une seule
 * devenait intenable en natif, c'est le passage au natif qu'il faudrait rediscuter,
 * pas la règle. Elles sont quatre :
 *
 *   ① les cinq destinations sont nommées, en permanence, dans les deux langues ;
 *   ② la sélection ne repose JAMAIS sur la seule couleur ;
 *   ③ la barre emprunte à la marque sa TEINTE, jamais sa typographie ;
 *   ④ ce que la marque pose sur la barre atteint le contraste que la norme exige.
 *
 * Chacune tient, et aucune n'a eu besoin d'un pixel dessiné.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { contraste } from '@/lib/couleurs';

import {
  actionDansLaBarre,
  COULEURS_DE_BARRE,
  icôneActive,
  icôneAuRepos,
  libelleActif,
  LIBELLES_PERMANENTS,
  MARGE_DU_FAB,
  ONGLETS_NATIFS,
  reserveBasse,
  fondDeLaBarre,
} from '@/lib/barre-native';

const MOBILE = resolve(__dirname, '../..');
const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');
const LAYOUT = 'src/app/(tabs)/_layout.tsx';

/**
 * **D249 — CETTE FICHE RECOPIAIT LA FORMULE WCAG.** Elle portait ses propres
 * `luminance` et `contraste`, alors que `lib/couleurs.ts` existe exactement
 * pour ça depuis D208 (« le contraste se CALCULE, il ne se cite pas »). Deux
 * implémentations de la même formule, c'est une qui dérivera — et celle d'ici
 * n'avait aucune garde sur la notation (`rgba(…)` aurait rendu `NaN`, et
 * *toute comparaison avec `NaN` est fausse*, donc le seuil serait passé en
 * silence).
 *
 * *Une source de vérité que l'on n'importe pas est un commentaire* (D110).
 */

describe('① les cinq destinations se nomment', () => {
  it('le libellé n’est PAS conditionné à la sélection', () => {
    // D88 2A ne montrait le mot que sur l'onglet ACTIF, c'est-à-dire là où il ne
    // sert à rien : l'écran l'annonce déjà, pendant que les quatre destinations
    // POSSIBLES restaient anonymes. `UITabBar` nomme toujours ; sur Android c'est
    // `labelVisibilityMode` qui le tient.
    expect(LIBELLES_PERMANENTS).toBe('labeled');
    expect(lire(LAYOUT)).toContain('labelVisibilityMode={LIBELLES_PERMANENTS}');
  });

  it('les cinq routes ont un mot, dans les DEUX langues', () => {
    const fr = JSON.parse(lire('messages/fr/tabs.json')) as { bar: Record<string, string> };
    const en = JSON.parse(lire('messages/en/tabs.json')) as { bar: Record<string, string> };
    expect(ONGLETS_NATIFS).toHaveLength(5);
    for (const { cleDeLibelle } of ONGLETS_NATIFS) {
      expect(fr.bar[cleDeLibelle]?.trim().length).toBeGreaterThan(0);
      expect(en.bar[cleDeLibelle]?.trim().length).toBeGreaterThan(0);
    }
  });

  it('le mot vient du dictionnaire, jamais du code', () => {
    const layout = lire(LAYOUT);
    expect(layout).toContain('t(`bar.${onglet.cleDeLibelle}`)');
    // Aucune chaîne visible en dur : ce serait la porte d'entrée d'un libellé
    // anglais dans une interface française (défaut D101 3B).
    for (const mot of ['Accueil', 'Favoris', 'Publier', 'Activité', 'Messages', 'Home', 'Saved']) {
      expect(layout).not.toContain(`>${mot}<`);
    }
  });
});

describe('② la sélection ne repose jamais sur la seule couleur', () => {
  /**
   * WCAG 1.4.1 : *la couleur n'est jamais le SEUL vecteur d'une information.* Un
   * membre daltonien, un écran en plein soleil, un mode à contraste réduit — trois
   * façons de perdre une teinte, aucune de perdre une FORME.
   */
  it.each(ONGLETS_NATIFS.map((o) => [o.route, o] as const))(
    '« %s » change de GLYPHE à la sélection sur iOS, pas seulement de teinte',
    (_route, onglet) => {
      expect(onglet.sf.selected).not.toBe(onglet.sf.default);
    },
  );

  it('Android s’en remet à la pastille Material 3 — exception NOMMÉE, avec sa raison', () => {
    /**
     * Material 3 ne publie pas de paire contour/plein pour tous ses symboles, et son
     * motif de sélection n'est pas le remplissage du glyphe mais **l'indicateur en
     * pilule derrière lui** — un changement de FORME, donc la règle ① tient par un
     * autre moyen. L'exception est écrite ici plutôt que supposée : *une exception
     * sans raison est une omission déguisée* (A224 lot 5).
     */
    const memeGlyphe = ONGLETS_NATIFS.filter((o) => o.md.selected === o.md.default);
    expect(memeGlyphe.length).toBeGreaterThan(0);
    expect(lire(LAYOUT)).toContain('indicatorColor={COULEURS_DE_BARRE.indicateur}');
  });
});

describe('③ la barre emprunte sa teinte, jamais sa typographie', () => {
  it('aucune taille de police n’est imposée à la barre du système', () => {
    // Le Dynamic Type d'iOS et l'échelle Material 3 gouvernent ce texte. Lui
    // imposer un `fontSize`, c'est reprendre au système ce qu'on vient de lui
    // rendre — et casser l'accessibilité de celui qui agrandit ses polices.
    const layout = lire(LAYOUT);
    expect(layout).not.toMatch(/fontSize/);
    expect(layout).not.toMatch(/fontFamily/);
    // `labelStyle` ne porte QUE la couleur de l'état sélectionné — et depuis
    // **D109 bis** cette couleur suit le THÈME : elle repose sur le fond de la
    // barre, pas sur la pastille. La fiche a rougi au changement, et c'était
    // son travail : elle épinglait la ligne exacte, donc elle a vu la seule
    // modification qu'on pouvait vouloir lui cacher.
    expect(layout).toContain('labelStyle={{ selected: { color: libelleActif(sombre) } }}');
    // D249 — la constante a changé de nom (`encreSurPastille`) PARCE QUE son
    // ancien nom invitait à l'employer hors de la pastille. Les deux noms sont
    // donc refusés ici : *une garde qui ne vise que l'orthographe d'hier laisse
    // passer celle de demain.*
    expect(layout).not.toContain('color: COULEURS_DE_BARRE.icôneActive }');
    expect(layout).not.toContain('color: COULEURS_DE_BARRE.encreSurPastille }');
  });

  it('`typography.spec.ts` n’exempte PLUS la barre', () => {
    /**
     * L'exception existait, et sa raison écrite n'était pas une propriété du texte
     * mais un COÛT : « toucher à la fente rouvre D88 ». *Une exception qui parle du
     * coût du changement est une dette qui a trouvé où se cacher.* Elle a été
     * SUPPRIMÉE par D109, et le fichier qu'elle visait n'existe même plus.
     */
    expect(lire('src/lib/typography.spec.ts')).not.toContain("'components/tab-bar.tsx'");
  });

  it('la barre garde son matériau — la lisibilité ne dépend pas d’une détection', () => {
    /**
     * **VU À L'ÉCRAN le 01/12.** iOS garde l'apparence « bord de défilement »
     * (transparente) tant qu'il ne RECONNAÎT pas le défilement de l'écran. La liste
     * d'accueil étant imbriquée sous un `BlurTargetView`, il ne la voyait pas : les
     * cinq libellés s'affichaient par-dessus une carte de trajet, illisibles.
     *
     * *Une barre dont l'apparence dépend d'une vue qu'elle ne voit pas se rabat sur le
     * pire des deux cas.* Même cause que la réserve basse absente — **deux symptômes,
     * une cause**, et c'est pour cela qu'ils sont corrigés ensemble.
     */
    expect(lire(LAYOUT)).toContain('disableTransparentOnScrollEdge');
  });

  it('la barre dessinée a bien disparu, elle n’est pas seulement débranchée', () => {
    // Un composant orphelin revient toujours : quelqu'un le réimporte « parce
    // qu'il existe ». Le balayage vérifie l'absence du FICHIER.
    for (const mort of [
      'src/components/tab-bar.tsx',
      'src/lib/tab-bar-geometry.ts',
      'src/lib/tab-bar-visibility.tsx',
    ]) {
      let existe = true;
      try {
        lire(mort);
      } catch {
        existe = false;
      }
      expect(existe).toBe(false);
    }
  });
});

describe('④ ce que la marque pose sur la barre est lisible', () => {
  it('l’icône sélectionnée atteint les 3:1 de WCAG 1.4.11 sur la pastille', () => {
    // 1.4.11 vise les objets GRAPHIQUES : un glyphe qui porte le sens de
    // « vous êtes ici » en fait partie. C'est le défaut vu à l'écran le
    // 01/12 — la pastille mangue sans icône dedans, faute d'avoir posé la
    // couleur de ce qui se pose DESSUS.
    expect(contraste(COULEURS_DE_BARRE.encreSurPastille, COULEURS_DE_BARRE.indicateur)).toBeGreaterThanOrEqual(3);
  });

  it('et elle dépasse même les 4,5:1 — la pastille peut porter un texte', () => {
    /**
     * **CE `it` S'APPELAIT « le libellé actif atteint les 4,5:1 » et mesurait
     * l'encre de la PASTILLE** — exactement la même paire que la ligne
     * au-dessus. Il était donc vert pour une raison sans rapport avec son nom,
     * et le libellé actif n'a été mesuré pour de vrai qu'à partir de D109 bis,
     * contre le FOND de la barre.
     *
     * *Un nom de fiche qui ne décrit pas sa mesure est pire qu'un nom absent :
     * il fait croire que la chose est gardée.* Le nom dit désormais ce que la
     * ligne fait.
     */
    expect(contraste(COULEURS_DE_BARRE.encreSurPastille, COULEURS_DE_BARRE.indicateur)).toBeGreaterThanOrEqual(4.5);
  });

  /**
   * **D147 — CETTE FICHE A CHANGÉ DE NATURE, ET ELLE EST MEILLEURE.** Elle comparait
   * l'icône au repos à l'icône ACTIVE (≥ 1,5:1) : « les deux se distinguent ». Mais ces
   * deux couleurs ne se touchent jamais — l'active est posée sur la pastille mangue, celle
   * au repos sur le fond de la barre. *Un contraste se mesure contre ce qui est DERRIÈRE,
   * pas contre un voisin.* L'ancienne mesure était donc verte pour une raison sans objet,
   * et elle a laissé passer un vrai défaut : `#60646C` sur un fond sombre donne **2,87:1**,
   * sous le seuil de 3:1 de WCAG 1.4.11, pendant que la fiche affirmait la lisibilité de
   * la barre. *Une fiche qui mesure la mauvaise paire rassure sans rien tenir.*
   */
  /**
   * **R45.1 / D335 — LE FOND EST LU, PLUS RECOPIÉ.** Il valait `#FFFFFF` /
   * `#1C1C1E`, les gris de chrome d'iOS, exacts tant que la barre était
   * translucide. Son fond est désormais **fixé** : on mesure contre celui-là.
   */
  it.each([false, true])('l’icône au repos atteint 3:1 sur le fond de barre (sombre=%p)', (sombre) => {
    expect(contraste(icôneAuRepos(sombre), fondDeLaBarre(sombre))).toBeGreaterThanOrEqual(3);
  });

  /**
   * **D109 bis — LE SECOND HABITANT DU FOND DE LA BARRE.** Le commentaire de
   * `barre-native.ts` affirmait que l'icône au repos était « la SEULE à reposer
   * sur le fond ». Le LIBELLÉ de l'onglet sélectionné y repose aussi, et il
   * portait `icôneActive` — l'encre prévue pour la pastille mangue :
   * **1,15:1 en sombre**, mesuré à l'écran. La barre nommait quatre
   * destinations et laissait un trou à la place de la cinquième.
   *
   * **Le seuil est 4,5:1, pas 3:1** : un libellé est du TEXTE, donc WCAG 1.4.3
   * s'applique — pas la règle 1.4.11 des éléments non textuels qui gouverne
   * l'icône juste au-dessus. *Deux couleurs voisines peuvent relever de deux
   * normes différentes, et c'est ce que le mot « libellé » change.*
   */
  it.each([
    [false, '#FFFFFF'],
    [true, '#1C1C1E'],
  ])('le libellé de l’onglet actif atteint 4,5:1 sur le fond (sombre=%p)', (sombre, fond) => {
    expect(contraste(libelleActif(sombre as boolean), fond as string)).toBeGreaterThanOrEqual(4.5);
  });

  it('l’ancienne encre du libellé actif est bien REFUSÉE par cette mesure', () => {
    // Contre-épreuve : sans elle, la fiche pourrait passer pour une formalité.
    // L'encre de la pastille sur un fond sombre est exactement le défaut corrigé.
    expect(contraste(COULEURS_DE_BARRE.encreSurPastille, '#1C1C1E')).toBeLessThan(4.5);
  });

  it('le libellé actif est PLUS lisible que l’icône au repos — la hiérarchie tient', () => {
    // Sinon la destination où l'on se trouve se lirait moins bien que celles
    // où l'on ne se trouve pas.
    for (const [sombre, fond] of [[false, '#FFFFFF'], [true, '#1C1C1E']] as const) {
      expect(contraste(libelleActif(sombre), fond)).toBeGreaterThan(
        contraste(icôneAuRepos(sombre), fond)
      );
    }
  });

  it('et le MANGUE est écarté pour ce libellé, parce qu’il ne sert pas les deux fonds', () => {
    // Le réflexe serait d'accorder le libellé à la pastille. Mesuré : il passe
    // sur fond sombre et ÉCHOUE sur fond clair — *une seule couleur ne peut pas
    // servir deux fonds opposés* (le piège que D109 avait écarté pour l'icône).
    expect(contraste(COULEURS_DE_BARRE.indicateur, '#1C1C1E')).toBeGreaterThanOrEqual(4.5);
    expect(contraste(COULEURS_DE_BARRE.indicateur, '#FFFFFF')).toBeLessThan(4.5);
  });

  it('les deux variantes au repos restent PROCHES en contraste — même lisibilité des deux côtés', () => {
    // Sans cette borne, on « corrigerait » le sombre en poussant à 12:1, et l'icône au
    // repos deviendrait plus lisible que l'active : la hiérarchie s'inverserait.
    const clair = contraste(icôneAuRepos(false), '#FFFFFF');
    const sombre = contraste(icôneAuRepos(true), '#1C1C1E');
    expect(Math.abs(clair - sombre)).toBeLessThan(2);
  });

  it('sur ANDROID, l’active est plus lisible que le repos — la pastille le permet', () => {
    for (const sombre of [false, true]) {
      const fond = sombre ? '#1C1C1E' : '#FFFFFF';
      expect(contraste(icôneAuRepos(sombre), fond)).toBeLessThan(
        contraste(icôneActive('android', sombre), COULEURS_DE_BARRE.indicateur)
      );
    }
  });

  it('sur iOS, la sélection se porte par la TEINTE et par le GLYPHE, pas par le contraste', () => {
    /**
     * **CETTE FICHE A CHANGÉ DE NATURE, ET C'EST UNE MESURE QUI L'A EXIGÉ.**
     * Elle demandait que l'icône active soit TOUJOURS plus contrastée que celle
     * au repos. Sur iOS en thème clair, c'est **faux et voulu** : le mangue
     * assombri rend 3,31:1 quand le gris de repos rend 5,94:1.
     *
     * Vouloir inverser ce rapport mènerait à une encre presque noire pour
     * l'onglet actif — c'est-à-dire à perdre la marque, et à ne plus distinguer
     * l'actif que par un demi-ton. **Apple ne procède pas ainsi** : dans une
     * `UITabBar`, la sélection est portée par la TEINTE (hue) et par la
     * variante PLEINE du glyphe, pas par un écart de luminance.
     *
     * *Une règle de hiérarchie écrite en contraste suppose que la couleur n'a
     * qu'une dimension.* La fiche garde donc ce qui est vrai des deux côtés :
     * les deux états atteignent leur seuil, ils ne sont pas la même couleur, et
     * le glyphe CHANGE entre les deux.
     */
    for (const sombre of [false, true]) {
      const fond = sombre ? '#1C1C1E' : '#FFFFFF';
      // ① chacun tient son seuil sur le fond de la barre ;
      expect(contraste(icôneActive('ios', sombre), fond)).toBeGreaterThanOrEqual(3);
      expect(contraste(icôneAuRepos(sombre), fond)).toBeGreaterThanOrEqual(3);
      // ② et les deux états ne sont pas la même couleur.
      //
      // **PAS DE SEUIL DE CONTRASTE ENTRE LES DEUX, ET C'EST MESURÉ.** Mon
      // premier jet exigeait 1,3:1 entre l'actif et le repos : en thème sombre,
      // le mangue et le gris rendent **1,22:1** — ils diffèrent par la TEINTE,
      // pas par la clarté, et un rapport de luminance ne sait pas voir ça.
      //
      // WCAG n'exige d'ailleurs rien de tel : chaque état doit contraster avec
      // son FOND (1.4.11, ci-dessus), et la couleur ne doit pas être le SEUL
      // signal (1.4.1) — ce dont répond la variante pleine du glyphe, vérifiée
      // juste en dessous. *Un seuil inventé pour faire passer une intuition
      // mesure autre chose que ce qu'il prétend.*
      expect(icôneActive('ios', sombre)).not.toBe(icôneAuRepos(sombre));
    }
  });

  it('et le GLYPHE change entre repos et sélection — la convention iOS', () => {
    // Un daltonien ne lit pas la teinte : la variante pleine est le second
    // signal, et c'est celui qu'Apple tient pour obligatoire.
    for (const onglet of ONGLETS_NATIFS) {
      expect(onglet.sf.selected).not.toBe(onglet.sf.default);
      expect(onglet.sf.selected).toBe(`${onglet.sf.default}.fill`);
    }
  });

  it('les trois AUTRES couleurs n’ont pas de variante, et c’est une décision (D147)', () => {
    // `indicateur`, `encreSurPastille` et `ondulation` sont des couleurs de MARQUE :
    // posées sur la pastille mangue, pas sur le fond. Si quelqu'un les double un jour,
    // il lira ici que l'invariance était le but — et `barre-native.ts` porte les
    // contrastes mesurés.
    //
    // **D249 — `icôneActive` a QUITTÉ cet objet.** Elle y figurait comme une couleur
    // invariante, et c'est précisément ce qui a produit le défaut : posée telle quelle
    // sur iOS, où il n'y a pas de pastille, elle donnait 1,11:1 en thème sombre. Elle
    // est devenue une FONCTION de la plateforme et du thème — donc impossible à lire
    // sans choisir les deux.
    expect(Object.keys(COULEURS_DE_BARRE).sort()).toEqual([
      'encreSurPastille',
      'indicateur',
      'ondulation',
    ]);
  });
});

describe('⑤ l’action principale vit là où sa plateforme la met', () => {
  /**
   * **LE MÊME BESOIN, DEUX GRAMMAIRES.** Publier est l'action principale du produit
   * (A210 : *le goulot d'une place de marché est l'OFFRE*). Apple loge une action
   * principale dans un ONGLET — Photos, Rappels et Raccourcis font tous ainsi, et il
   * n'y a pas de bouton flottant au catalogue d'UIKit. Material 3 a un composant dédié,
   * le FAB, et sa `NavigationBar` ne porte que des destinations : « Publier » n'y était
   * chaud qu'une fois sur cinq, à la sélection.
   *
   * *Copier le motif d'une plateforme sur l'autre, c'est ce que D101 appelait « copier
   * le WIDGET pour obtenir la parité » : on copie la forme et on perd le sens.*
   */
  it('iOS la garde dans la barre, Android la sort', () => {
    expect(actionDansLaBarre('ios')).toBe(true);
    expect(actionDansLaBarre('android')).toBe(false);
  });

  it('le déclencheur quitte la barre là où la plateforme ne le porte pas', () => {
    expect(lire(LAYOUT)).toContain("hidden={'estUneAction' in onglet && !actionDansLaBarre(PLATEFORME)}");
  });

  it('exactement UN onglet est une action — sinon « principale » ne veut plus rien dire', () => {
    expect(ONGLETS_NATIFS.filter((o) => 'estUneAction' in o)).toHaveLength(1);
  });

  it('le choix est STRUCTUREL : deux jumeaux de fichier, pas un test de plateforme recopié', () => {
    const generique = lire('src/components/ui/bouton-action-flottant.tsx');
    const android = lire('src/components/ui/bouton-action-flottant.android.tsx');
    expect(generique).toContain('return null;');
    expect(generique).not.toContain('@expo/ui');
    expect(android).toContain("from '@expo/ui/jetpack-compose'");
    // Le vrai composant Compose, pas une imitation dessinée.
    expect(android).toContain('<FloatingActionButton');
    expect(android).not.toMatch(/borderRadius|shadowOpacity|elevation:/);
  });

  it('son glyphe est VECTORIEL — l’objection de D109 contre l’image matricielle tient encore', () => {
    // « ni teinte, ni état pressé, ni Dynamic Type » : un vector drawable répond aux
    // trois, et c'est la forme qu'attend `Icon` de jetpack-compose.
    expect(lire('src/components/ui/bouton-action-flottant.android.tsx')).toContain("assets/icons/plus.xml");
    const vecteur = lire('assets/icons/plus.xml');
    expect(vecteur).toContain('<vector');
    expect(vecteur).toContain('android:pathData');
  });

  it('il flotte AU-DESSUS de la barre, à la marge de Material 3', () => {
    expect(MARGE_DU_FAB).toBe(16);
    const android = lire('src/components/ui/bouton-action-flottant.android.tsx');
    expect(android).toContain("bottom: reserveBasse('android') + MARGE_DU_FAB");
    // La même mesure que les contenus défilants : les deux bougent ensemble.
    expect(reserveBasse('android')).toBeGreaterThan(MARGE_DU_FAB);
  });

  it('il porte un nom accessible, exigé par la signature', () => {
    const generique = lire('src/components/ui/bouton-action-flottant.tsx');
    expect(generique).toContain('nomAccessible: string');
    expect(lire(LAYOUT)).toContain("nomAccessible={t('bar.publish')}");
  });
});
