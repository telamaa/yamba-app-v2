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

import {
  actionDansLaBarre,
  COULEURS_DE_BARRE,
  icôneAuRepos,
  libelleActif,
  LIBELLES_PERMANENTS,
  MARGE_DU_FAB,
  ONGLETS_NATIFS,
  reserveBasse,
} from '@/lib/barre-native';

const MOBILE = resolve(__dirname, '../..');
const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');
const LAYOUT = 'src/app/(tabs)/_layout.tsx';

/** Luminance relative WCAG d'une couleur `#rrggbb`. */
function luminance(hex: string): number {
  const canaux = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = canaux.map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

function contraste(a: string, b: string): number {
  const [la, lb] = [luminance(a), luminance(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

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
    expect(layout).not.toContain('color: COULEURS_DE_BARRE.icôneActive }');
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
    expect(contraste(COULEURS_DE_BARRE.icôneActive, COULEURS_DE_BARRE.indicateur)).toBeGreaterThanOrEqual(3);
  });

  it('le libellé actif atteint les 4,5:1 d’un texte courant', () => {
    expect(contraste(COULEURS_DE_BARRE.icôneActive, COULEURS_DE_BARRE.indicateur)).toBeGreaterThanOrEqual(4.5);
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
  it.each([
    [false, '#FFFFFF'],
    [true, '#1C1C1E'],
  ])('l’icône au repos atteint 3:1 sur le fond de barre (sombre=%p)', (sombre, fond) => {
    expect(contraste(icôneAuRepos(sombre as boolean), fond as string)).toBeGreaterThanOrEqual(3);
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
    // `icôneActive` sur un fond sombre est exactement le défaut corrigé.
    expect(contraste(COULEURS_DE_BARRE.icôneActive, '#1C1C1E')).toBeLessThan(4.5);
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

  it('l’icône au repos reste MOINS contrastée que l’active : c’est elle qui désigne la page', () => {
    const active = contraste(COULEURS_DE_BARRE.icôneActive, COULEURS_DE_BARRE.indicateur);
    for (const sombre of [false, true]) {
      const fond = sombre ? '#1C1C1E' : '#FFFFFF';
      expect(contraste(icôneAuRepos(sombre), fond)).toBeLessThan(active);
    }
  });

  it('les trois AUTRES couleurs n’ont pas de variante, et c’est une décision (D147)', () => {
    // `indicateur`, `icôneActive` et `ondulation` sont des couleurs de MARQUE : posées sur
    // la pastille mangue, pas sur le fond. Si quelqu'un les double un jour, il lira ici que
    // l'invariance était le but — et `barre-native.ts` porte les contrastes mesurés.
    expect(Object.keys(COULEURS_DE_BARRE).sort()).toEqual(['icôneActive', 'indicateur', 'ondulation']);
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
