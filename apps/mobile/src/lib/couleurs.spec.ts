/**
 * couleurs.spec.ts — le contraste se calcule, et les teintes se recensent (D208)
 * ==============================================================================
 * **CE QUE CETTE FICHE REMPLACE : trois commentaires.** D203 écrivait
 * « `#FFFFFF` sur `#FF9900` donne 2,14 : 1 », D178 2b et D109 citaient d'autres
 * rapports. Aucun de ces nombres ne rougissait. Mesuré le 05/12 :
 *
 * ```
 * shipment-kit : blanc sur mangue        → 2,14 : 1   (AA demande 4,5)
 * #DC2626 sur fond sombre (×17)          → 4,35 : 1
 * #DC2626 sur fond d'élément CLAIR       → 4,25 : 1
 * #B91C1C sur fond sombre (×3)           → 3,25 : 1
 * ```
 *
 * D203 avait corrigé **un composant** ; le défaut vivait dans **un rôle**. Et
 * le rouge avait été choisi pour du texte sur blanc pur, puis jamais rejoué
 * ailleurs — *une couleur choisie pour un thème et jamais revérifiée dans
 * l'autre.*
 *
 * ── CE QUE LA FICHE TIENT ───────────────────────────────────────────────────
 * ① la formule WCAG elle-même, sur des vecteurs connus ;
 * ② les jetons de marque, ÉPROUVÉS sur les quatre fonds réels ;
 * ③ les constantes recopiées, confrontées à `constants/theme.ts` ;
 * ④ le recensement : toute teinte écrite en dur est NOMMÉE, avec sa raison.
 *
 * ④ est le garde-fou qui compte. Le thème du mobile n'a presque aucune couleur
 * sémantique (D178 2b l'assume), donc chaque écran en invente : la liste ne
 * peut plus grandir en silence, et **la palette reste à arbitrer** — c'est un
 * choix de marque, pas un défaut, et ce n'est pas au code de le trancher.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { sansCommentaires } from '@packages/source/sans-commentaires';

import {
  ENCRE_SUR_MANGUE,
  FONDS,
  MANGUE,
  REFUS,
  SEUIL_AA_GRAND,
  SEUIL_AA_TEXTE,
  contraste,
  lisible,
  luminanceRelative,
} from './couleurs';

const RACINE = resolve(__dirname, '..');
const lire = (chemin: string) => readFileSync(chemin, 'utf8');
const THEME = lire(join(RACINE, 'constants', 'theme.ts'));

describe('① la formule WCAG, sur des vecteurs connus', () => {
  it('le noir et le blanc donnent 21 : 1, le maximum', () => {
    expect(contraste('#000000', '#ffffff')).toBeCloseTo(21, 2);
  });

  it('une couleur contre elle-même donne 1 : 1', () => {
    expect(contraste('#FF9900', '#FF9900')).toBeCloseTo(1, 10);
  });

  it('le rapport est symétrique — l’ordre des arguments ne décide de rien', () => {
    expect(contraste('#B91C1C', '#ffffff')).toBeCloseTo(contraste('#ffffff', '#B91C1C'), 10);
  });

  it('la luminance du blanc vaut 1 et celle du noir 0', () => {
    expect(luminanceRelative('#ffffff')).toBeCloseTo(1, 6);
    expect(luminanceRelative('#000000')).toBeCloseTo(0, 6);
  });

  it('REFUSE une notation qu’elle ne sait pas lire, au lieu de rendre NaN', () => {
    // Toute comparaison avec NaN est FAUSSE : un seuil le laisserait passer en
    // silence, et la fiche serait verte pour la pire raison (A224 lot 3).
    expect(() => luminanceRelative('rgba(220,38,38,0.14)')).toThrow();
    expect(() => luminanceRelative('#FFF')).toThrow();
    expect(() => luminanceRelative('mangue')).toThrow();
  });
});

describe('② les jetons de marque, éprouvés sur les fonds réels', () => {
  it('l’encre de la mangue est lisible SUR la mangue', () => {
    expect(contraste(ENCRE_SUR_MANGUE, MANGUE)).toBeGreaterThanOrEqual(SEUIL_AA_TEXTE);
  });

  it('et le blanc ne l’est PAS — c’est le défaut que D208 a corrigé', () => {
    // Le jour où quelqu'un repeindra un bouton en blanc sur mangue, cette
    // ligne dira pourquoi c'est non, avec le nombre.
    expect(contraste('#FFFFFF', MANGUE)).toBeLessThan(SEUIL_AA_TEXTE);
    expect(contraste('#FFFFFF', MANGUE)).toBeCloseTo(2.14, 2);
  });

  it.each([
    ['clair', REFUS.clair, FONDS.clair],
    ['sombre', REFUS.sombre, FONDS.sombre],
  ] as const)('le rouge de refus est lisible en thème %s, page ET élément', (_t, encre, fonds) => {
    expect(lisible(encre, fonds.page)).toBe(true);
    expect(lisible(encre, fonds.element)).toBe(true);
  });

  it('les deux anciens rouges échouaient — la non-régression porte le défaut', () => {
    expect(contraste('#DC2626', FONDS.sombre.page)).toBeLessThan(SEUIL_AA_TEXTE);
    expect(contraste('#DC2626', FONDS.clair.element)).toBeLessThan(SEUIL_AA_TEXTE);
    expect(contraste('#B91C1C', FONDS.sombre.page)).toBeLessThan(SEUIL_AA_TEXTE);
  });

  it('le seuil d’un composant d’interface est plus bas que celui d’un texte', () => {
    // §1.4.11 contre §1.4.3 : une icône porteuse de sens se contente de 3.
    expect(SEUIL_AA_GRAND).toBeLessThan(SEUIL_AA_TEXTE);
  });
});

describe('③ les constantes recopiées ne divergent pas de leur original', () => {
  const valeur = (cle: string): string => {
    const m = new RegExp(`${cle}:\\s*'(#[0-9A-Fa-f]{6})'`).exec(THEME);
    expect(m).not.toBeNull();
    return m![1];
  };

  it.each([
    ['mango', MANGUE],
    ['encreSurMangue', ENCRE_SUR_MANGUE],
  ])('%s', (cle, copie) => {
    expect(valeur(cle).toUpperCase()).toBe(copie.toUpperCase());
  });

  it('le refus des DEUX palettes est celui du module pur', () => {
    const refus = [...THEME.matchAll(/refus:\s*'(#[0-9A-Fa-f]{6})'/g)].map((m) => m[1]);
    expect(refus).toHaveLength(2);
    expect(refus[0]).toBe(REFUS.clair);
    expect(refus[1]).toBe(REFUS.sombre);
  });

  it('et il vient du ton « alerte », pas d’un choix de ce lot', () => {
    const ton = lire(join(RACINE, 'lib', 'ton-du-statut.ts'));
    const alerte = /alerte:\s*\{[\s\S]*?\},\s*\n\s*\},/.exec(ton);
    expect(alerte).not.toBeNull();
    expect(alerte![0]).toContain(REFUS.clair);
    expect(alerte![0]).toContain(REFUS.sombre);
  });
});

/**
 * Les teintes écrites en dur hors de `constants/theme.ts`, et pourquoi.
 * La raison est obligatoire et doit dépasser vingt caractères.
 */
const EXCEPTIONS: ReadonlyArray<{ fichier: string; raison: string }> = [
  {
    fichier: 'app/(tabs)/index.tsx',
    raison:
      "Deux VOILES et une charnière, aucun n'étant une couleur de marque : `rgba(2,6,23,0.55)` assombrit l'image d'en-tête pour que le texte blanc y reste lisible (une opacité sur une PHOTO, dont on ne connaît pas les couleurs), et `rgba(148,163,184,0.3)` sépare deux sections sur un fond photographique, où un filet de thème disparaîtrait. Le mangue, lui, est passé par `avecOpacite(MANGUE, …)` en R77.19.",
  },
  {
    fichier: 'app/search/edit.tsx',
    raison:
      "Le même voile d'assombrissement que l'accueil (`rgba(2,6,23, VEIL_OPACITY)`), dont l'opacité est une CONSTANTE nommée du module : une opacité posée sur une photo, pas une teinte de palette. Le mangue de la sélection est passé par `avecOpacite` en R77.19.",
  },
  {
    fichier: 'app/alerte/ville.tsx',
    raison:
      "Un voile noir à 35 % derrière la feuille modale, pour que le contenu de l'écran s'efface sans disparaître. Le noir d'un scrim n'est pas une couleur de thème : il est le MÊME dans les deux apparences, et c'est ce qui le rend lisible des deux côtés.",
  },
  {
    fichier: 'app/deal/[id]/pickup.tsx',
    raison:
      "Le même voile de scrim que l'alerte de ville, à 45 % : la remise affiche une photo en grand, et un voile plus dense garde le bouton de fermeture lisible par-dessus. *Une opacité se règle sur le fond qu'elle couvre.*",
  },
  {
    fichier: 'components/versements/carte-de-synthese.tsx',
    raison:
      "Un VOILE blanc à 35 % sur l'aplat mangue : la bulle du ⓘ. Ce n'est pas une couleur mais une OPACITÉ posée sur un fond connu — une teinte de thème y serait illisible d'un côté ou de l'autre, puisque la barre reste mangue en clair comme en sombre, exactement comme `Brand.encreSurMangue`. Elle ne porte aucune information seule : le texte est écrit dessus.",
  },
  {
    fichier: 'components/trip-result-card.tsx',
    raison:
      'Palette `Accents` avec ses DEUX apparences (clair et sombre), déjà arbitrée : elle fait ce que D208 demande, dans son fichier.',
  },
  {
    fichier: 'components/bandeau-de-maintenance.tsx',
    raison:
      'Une encre sombre FIXE (#1A1206) sur un fond mangue identique dans les deux thèmes : une couleur de thème y serait illisible dans l’un des deux. Même raison que les encres posées sur les aplats mangue de la charte, et c’est le fond qui impose l’encre, pas l’inverse (R32.5, D293).',
  },
  {
    fichier: 'lib/charte-de-couleurs.ts',
    raison:
      'LE domicile de la famille du mangue (D213), jumeau de celui du site : c’est lui qui porte les valeurs, pas qui les recopie.',
  },
  {
    fichier: 'lib/ton-du-statut.ts',
    raison:
      'La source du ton « alerte » : c’est elle qui a tranché le rouge par thème, et le thème la recopie.',
  },
  {
    fichier: 'components/auth/password-strength-meter.tsx',
    raison:
      'Une jauge, pas du texte : §1.4.11 demande 3 : 1, pas 4,5. Teintes à rapatrier le jour où le thème aura un vert.',
  },
  {
    fichier: 'app/trip/[id].tsx',
    raison: 'Même famille mangue dérivée, sur le bandeau de la fiche trajet.',
  },
  {
    fichier: 'components/invite-kit.tsx',
    raison: 'Bandeau d’invitation illustré : ses teintes viennent de la maquette, à rapatrier avec elle.',
  },
  {
    fichier: 'app/shipment/[id]/index.tsx',
    raison: 'Gris neutre d’un ton « fait » et fonds teintés en rgba — hors du jeu des jetons sRGB.',
  },
  {
    fichier: 'app/(tabs)/favorites.tsx',
    raison: 'Deux gris slate importés de la maquette du site, en attente de jetons de gris neutres.',
  },
  {
    fichier: 'app/booking/content.tsx',
    raison: 'Croix blanche sur le voile sombre d’une vignette photo : l’encre d’un scrim ne suit pas le thème.',
  },
  {
    fichier: 'app/booking/payment/card.tsx',
    raison: 'Indicateur d’attente blanc ou noir selon l’apparence : il imite `theme.text` là où le thème n’est pas lisible.',
  },
  {
    fichier: 'components/vignettes-de-photos.tsx',
    raison:
      "Une VISIONNEUSE, pas une surface du thème : les deux systèmes affichent une photo en plein écran sur noir dans les deux thèmes (Photos d'iOS, Google Photos), parce qu'un fond clair change la perception des couleurs — précisément ce qu'on demande au Voyageur de juger. Le blanc est celui de la croix et du rang, posés SUR ce noir.",
  },
  {
    fichier: 'components/photo-shelf.tsx',
    raison: 'Même voile sombre sur vignette, même encre blanche : c’est le motif partagé des photos.',
  },
  {
    fichier: 'components/shipment/shipment-kit.tsx',
    raison: 'Coche blanche sur une case TEAL : 5,47 : 1, au-dessus du seuil — le défaut était le bouton mangue, corrigé.',
  },
  {
    fichier: 'components/auth/auth-kit.tsx',
    raison: 'Encre de titre de la maquette d’authentification, qui a son propre jeu de teintes (voir `auth-theme.ts`).',
  },
  {
    fichier: 'components/auth/auth-theme.ts',
    raison: 'Le jeu de teintes PROPRE aux écrans d’authentification, hors du thème : lot à part, nommé ici.',
  },
  {
    fichier: 'components/reglages/interrupteur-de-reglage.android.tsx',
    raison: 'Pouce d’interrupteur Material : valeur imposée par le composant natif, pas par la charte.',
  },
];

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((entree) => {
    const complet = join(dossier, entree);
    if (statSync(complet).isDirectory()) return fichiers(complet);
    return /\.tsx?$/.test(complet) && !complet.includes('.spec.') ? [complet] : [];
  });
}

describe('④ le recensement des teintes écrites en dur', () => {
  const porteurs = [join(RACINE, 'app'), join(RACINE, 'components'), join(RACINE, 'lib')]
    .flatMap(fichiers)
    .map((complet) => ({ fichier: relative(RACINE, complet), source: lire(complet) }))
    .filter(({ fichier, source }) => {
      if (fichier === 'lib/couleurs.ts' || fichier === 'constants/theme.ts') return false;
      /**
       * ⛔ **IL NE VOYAIT QUE LES `#RRGGBB`, ET R77.19 A MESURÉ CE QUE ÇA
       * CACHAIT : LA MARQUE, ÉCRITE EN DÉCIMAL, DANS SEPT FICHIERS.**
       *
       * `rgba(255,153,0,0.15)` est le mangue. `rgba(15,118,110,0.12)` est le
       * teal. `rgba(255,184,77,0.6)` est le mangue éclairci du site. Aucun des
       * trois ne portait de dièse, donc **aucun n'était un porteur**, donc
       * aucun n'avait de raison à écrire — pour des couleurs de marque
       * recopiées à la main.
       *
       * > *Une couleur recopiée sous une autre notation échappe à tous les
       * > balayages qui cherchent la première.* Et **un faux négatif est pire
       * > qu'un trou, parce qu'il rassure** (A224 lot 5).
       *
       * Les sept sont passées par `avecOpacite(JETON, α)` — la fonction
       * existait déjà, écrite en son temps « pour tuer une littérale », et
       * **personne ne l'importait** : *une source de vérité qu'on n'importe
       * pas est un commentaire* (D110).
       */
      return /#[0-9A-Fa-f]{6}\b|\brgba?\(/.test(sansCommentaires(source));
    });

  it('a bien trouvé des porteurs — un balayage qui ne balaie rien est vert pour la pire raison', () => {
    expect(porteurs.length).toBeGreaterThanOrEqual(5);
  });

  it.each(porteurs.map(({ fichier }) => fichier))(
    '%s : figure dans les exceptions, avec sa raison',
    (fichier) => {
      const exception = EXCEPTIONS.find((e) => e.fichier === fichier);
      expect(exception).toBeDefined();
      expect(exception!.raison.length).toBeGreaterThan(20);
    }
  );

  it('aucune exception ne survit à son objet', () => {
    const connus = new Set(porteurs.map(({ fichier }) => fichier));
    for (const { fichier } of EXCEPTIONS) expect(connus.has(fichier)).toBe(true);
  });

  it('plus personne ne recopie une valeur que le thème porte déjà', () => {
    const JETONS = [MANGUE, ENCRE_SUR_MANGUE, REFUS.clair, REFUS.sombre, '#CC7A00', '#0F766E'];
    for (const { fichier, source } of porteurs) {
      const nu = sansCommentaires(source).toUpperCase();
      // Les SOURCES ont le droit de porter les valeurs : c'est leur fonction.
      // *Une règle qui interdit à une source d'être une source n'est pas une
      // règle, c'est une contradiction* — et elle pousserait à la désactiver.
      const SOURCES = new Set(['lib/ton-du-statut.ts', 'lib/charte-de-couleurs.ts']);
      for (const jeton of JETONS) {
        if (SOURCES.has(fichier)) continue;
        expect(`${fichier} → ${nu.includes(jeton.toUpperCase()) ? jeton : ''}`).toBe(`${fichier} → `);
      }
    }
  });
});
