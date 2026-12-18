/**
 * un-seul-bouton-principal.spec.ts — l'action principale n'a qu'une forme (D203)
 * ================================================================================
 * **UNE CHARTE NE SE LIT PAS, ELLE SE COMPTE.**
 *
 * Avant ce lot, mesuré : **39 occurrences** de `backgroundColor: Brand.mango`
 * dans **30 fichiers** (26 en feuille de style, 13 en ligne), dont **16 vrais
 * boutons d'action principale** dans 14 fichiers — en **quatre hauteurs**
 * (48 ×8, 52 ×5, 44 ×2, 56 ×1), **trois rayons** (12 ×12, 16 ×3, 14 ×1) et
 * **trois pressés** (`opacity 0.85`, `opacity 0.6`, une mangue assombrie
 * écrite en dur).
 *
 * Et surtout **cinq encres** pour une seule : `#1A1A1A` (×9), `#0B0B0C` (×3),
 * `#0B1120` (le `onMango` d'`invite-kit`), **`#FFFFFF`** (×1) et le jeton
 * `Brand.encreSurMangue` — créé par D178 lot 2b *précisément pour cela*, et
 * utilisé **une fois sur quatorze**.
 *
 * **Le blanc donnait 2,14 : 1 sur `#FF9900`**, là où WCAG AA demande 4,5 pour
 * un texte normal. Il était sur le bouton de la confirmation de réservation —
 * le dernier écran du tunnel de paiement.
 *
 * ① **UN SEUL DOMICILE**, et le littéral interdit ailleurs.
 * ② **LE COMPOSANT N'EXPOSE NI GÉOMÉTRIE NI COULEUR** (D105 : la prop de trop).
 * ③ **UNE SEULE ENCRE**, et elle est celle du jeton.
 * ④ **LES SURFACES QUI NE SONT PAS DES BOUTONS** sont nommées, avec leur raison.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const RACINE = resolve(__dirname, '../../../..');
const SRC = resolve(__dirname, '..');
const lire = (chemin: string): string => readFileSync(join(RACINE, chemin), 'utf8');

const COMPOSANT = 'apps/mobile/src/components/ui/bouton-principal.tsx';

/** Tous les `.tsx` de l'app, hors fiches. */
function sources(): string[] {
  const { readdirSync, statSync } = require('node:fs') as typeof import('node:fs');
  const trouves: string[] = [];
  const pile = [SRC];
  while (pile.length > 0) {
    const dossier = pile.pop() as string;
    for (const entree of readdirSync(dossier)) {
      const complet = join(dossier, entree);
      if (statSync(complet).isDirectory()) pile.push(complet);
      else if (entree.endsWith('.tsx') && !entree.includes('.spec.')) trouves.push(complet);
    }
  }
  return trouves;
}

/* ─────────────────────── ① un seul domicile ─────────────────────────────── */

describe('① la mangue d’un BOUTON n’est posée qu’à un endroit', () => {
  /**
   * Les surfaces mangue qui ne sont **pas** des boutons, nommées avec leur
   * raison. *Une exception sans raison est une omission déguisée* (A224 lot 5)
   * — et *aligner de force une grammaire différente est le faux positif que
   * D110 interdit.*
   */
  const SURFACES = [
    {
      style: 'filtersDot',
      pourquoi:
        "Une pastille de 8 px qui signale des filtres actifs sur l'accueil. Ce n'est pas un geste : c'est un état, et il n'a ni cible ni libellé.",
    },
    {
      style: 'sweepBar',
      pourquoi:
        "La barre de 2 px du balayage de chargement. Une animation, pas une action — lui donner 48 pt de haut n'aurait aucun sens.",
    },
    {
      style: 'dotActive',
      pourquoi:
        "L'indicateur du carrousel d'accueil : il dit où l'on est dans trois écrans, il ne se touche pas.",
    },
    {
      style: 'gaugeFill',
      pourquoi:
        "Le remplissage de 3 px de la jauge d'étapes, dans les deux tunnels. Une progression se montre, elle ne s'appuie pas.",
    },
    {
      style: 'superRing',
      pourquoi:
        "L'anneau qui distingue un super Voyageur sur sa carte de résultat. Une décoration d'avatar, pas un bouton.",
    },
    {
      style: 'doneIcon',
      pourquoi:
        "Le médaillon rond de 56 px qui confirme un signalement envoyé. Il porte une icône, aucun libellé, et ne se touche pas — c'est une marque de réussite.",
    },
    {
      style: 'bandeau',
      pourquoi:
        "Le bandeau de maintenance (R32.5, D293) : un AVIS de la plateforme, posé une seule fois à la racine. Il n'a ni cible ni libellé d'action, et il ne se touche pas — il ne se ferme même pas à la main, parce qu'un bandeau qu'on ferme sur un état qui dure est un bandeau qu'on oublie. Le mangue y est le signal d'alerte de la charte, pas celui d'un geste.",
    },
    {
      style: 'wishActionPleine',
      pourquoi:
        "Le geste « Prolonger » d'une alerte (D198) vit dans une RANGÉE d'actions compactes, à côté de « E-mail » et « Supprimer ». Lui donner la géométrie d'un bouton de page casserait la rangée — grammaire différente, nommée et non alignée de force (D110).",
    },
  ] as const;

  it('chaque exception porte une raison qui tient', () => {
    for (const e of SURFACES) expect(e.pourquoi.length).toBeGreaterThan(60);
  });

  it('aucun BOUTON mangue ne vit hors du composant', () => {
    const nommees = new Set(SURFACES.map((e) => e.style));
    const fautifs: string[] = [];
    for (const chemin of sources()) {
      if (chemin.endsWith('bouton-principal.tsx')) continue;
      const source = sansCommentaires(readFileSync(chemin, 'utf8'));
      for (const m of source.matchAll(/\n  ([a-zA-Zà-ÿ0-9_]+)\s*:\s*\{([^{}]*)\}/g)) {
        if (!/backgroundColor:\s*Brand\.mango\b/.test(m[2])) continue;
        if (nommees.has(m[1] as (typeof SURFACES)[number]['style'])) continue;
        fautifs.push(`${chemin.slice(SRC.length + 1)} :: ${m[1]}`);
      }
    }
    expect(fautifs).toEqual([]);
  });

  it('le balayage balaie vraiment', () => {
    // Un balayage qui ne balaie rien est vert pour la pire des raisons.
    expect(sources().length).toBeGreaterThan(80);
  });
});

/* ────────────── ② ni géométrie ni couleur dans la signature ─────────────── */

describe('② ce que le composant n’expose PAS', () => {
  const source = sansCommentaires(lire(COMPOSANT));

  it.each(['height', 'minHeight', 'borderRadius', 'color', 'backgroundColor', 'taille', 'size'])(
    'aucune prop « %s »',
    (prop) => {
      /**
       * *Une charte ne se défait pas par malveillance, elle se défait par une
       * prop de trop* (D105) — et c'est exactement par là que les quatre
       * hauteurs sont arrivées.
       */
      const signature = source.slice(
        source.indexOf('export type ProprietesDuBoutonPrincipal'),
        source.indexOf('export function BoutonPrincipal')
      );
      expect(signature.length).toBeGreaterThan(100);
      expect(signature).not.toMatch(new RegExp(`\\b${prop}\\??:`));
    }
  );

  it('la géométrie est celle de la MAJORITÉ mesurée, pas une invention', () => {
    // 48 était la hauteur de 8 boutons sur 16, et dépasse les 44 pt d'Apple.
    expect(source).toContain('minHeight: 48');
    expect(source).toContain('borderRadius: 12');
  });

  it('un seul pressé, et c’est une opacité', () => {
    // Il y en avait trois, dont une mangue assombrie (`#F08700`) qu'aucun
    // jeton ne nommait. Une opacité marche sur les deux thèmes.
    expect(source).toContain('enfonce: { opacity: 0.6 }');
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });

  it('« en cours » n’est PAS une désactivation visuelle', () => {
    // C'est le même bouton qui travaille : il garde sa place et sa hauteur,
    // sinon la page saute sous le pouce au moment où l'on vient d'appuyer.
    expect(source).toContain('accessibilityState={{ busy: enCours, disabled: desactive }}');
    expect(source).toContain('<ActivityIndicator');
  });
});

/* ───────────────────────── ③ une seule encre ────────────────────────────── */

describe('③ l’encre sur la mangue vient du jeton, et de lui seul', () => {
  it('le composant lit `Brand.encreSurMangue`', () => {
    const source = sansCommentaires(lire(COMPOSANT));
    expect(source).toContain('color: Brand.encreSurMangue');
    expect(source).toContain('Brand.encreSurMangue');
  });

  it('le jeton existe toujours, et il est bien celui de D178', () => {
    const theme = lire('apps/mobile/src/constants/theme.ts');
    expect(theme).toMatch(/encreSurMangue:\s*'#1A1A1A'/);
  });

  it('le BLANC sur la mangue a disparu — il donnait 2,14 : 1', () => {
    /**
     * `#FFFFFF` sur `#FF9900` : **2,14 : 1**, là où WCAG AA demande 4,5 pour
     * un texte normal et 3,0 pour un grand. Le jeton donne **8,13 : 1**.
     * C'était sur la confirmation de réservation, dernier écran du tunnel.
     */
    const ecran = sansCommentaires(lire('apps/mobile/src/app/booking/confirmation.tsx'));
    expect(ecran).not.toContain("color: '#FFFFFF'");
    expect(ecran).toContain('BoutonPrincipal');
  });

  it('la cinquième encre locale n’est plus posée sur un bouton', () => {
    // `onMango: '#0B1120'` vivait dans `invite-kit` et servait trois écrans.
    for (const chemin of [
      'apps/mobile/src/components/identity-gate.tsx',
      'apps/mobile/src/components/verrou/ecran-de-verrou.tsx',
      'apps/mobile/src/components/invite-kit.tsx',
    ]) {
      const source = sansCommentaires(lire(chemin));
      const surUnBouton = /color:\s*c\.onMango/.test(source);
      expect(surUnBouton).toBe(false);
    }
  });
});

/* ─────────────── ④ les appelants, et ce qu'ils ne redéclarent plus ──────── */

describe('④ les points d’appel consomment le composant', () => {
  it('au moins quatorze fichiers l’importent', () => {
    const importeurs = sources().filter((f) =>
      readFileSync(f, 'utf8').includes("from '@/components/ui/bouton-principal'")
    );
    expect(importeurs.length).toBeGreaterThanOrEqual(14);
  });

  it('aucun appelant ne lui repasse une géométrie par le style', () => {
    /**
     * `style` existe — la LARGEUR appartient à la mise en page — mais une
     * hauteur ou un rayon passés par là rouvriraient la porte que ce lot
     * vient de fermer.
     */
    const fautifs: string[] = [];
    for (const chemin of sources()) {
      const source = sansCommentaires(readFileSync(chemin, 'utf8'));
      if (!source.includes('BoutonPrincipal')) continue;
      for (const m of source.matchAll(/<BoutonPrincipal[\s\S]{0,400}?\/>/g)) {
        if (/height|borderRadius|backgroundColor/.test(m[0])) {
          fautifs.push(chemin.slice(SRC.length + 1));
        }
      }
    }
    expect(fautifs).toEqual([]);
  });
});
