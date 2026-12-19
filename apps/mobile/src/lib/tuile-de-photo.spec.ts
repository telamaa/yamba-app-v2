import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { COTE_DE_LA_TUILE, PLANCHER_TACTILE, tuileAssezGrande } from './tuile-de-photo';
import { sansCommentaires } from '@packages/source/sans-commentaires';

/**
 * tuile-de-photo.spec.ts — R48.1 / D337
 * =====================================
 * *« L'ajout de la photo doit être identique […] comme toutes les pages d'ajout
 * d'une photo »*, capture à l'appui. **Le constat se comptait** : une tuile
 * pointillée dans le tunnel de réservation, quatre boutons pleine largeur
 * ailleurs — et la tuile n'existait qu'en **style local**.
 *
 * Ces fiches tiennent **l'unicité de la forme**, pas son dessin : *une fiche
 * épingle ce qui survit à un changement d'avis* (D98), et ce dessin a déjà
 * changé une fois.
 */

const MOBILE = resolve(__dirname, '../..');
const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');

const TUILE = 'src/components/ui/tuile-dajout-de-photo.tsx';
const ETAGERE = 'src/components/photo-shelf.tsx';
const TUNNEL = 'src/app/booking/content.tsx';

describe('① la tuile est visable, et son nombre est PUR', () => {
  it('elle dépasse le plancher tactile', () => {
    expect(tuileAssezGrande(COTE_DE_LA_TUILE)).toBe(true);
    expect(COTE_DE_LA_TUILE).toBeGreaterThanOrEqual(PLANCHER_TACTILE);
  });

  it.each([NaN, 0, -10, 43])('refuse un côté de %p', (cote) => {
    expect(tuileAssezGrande(cote)).toBe(false);
  });

  /**
   * **LE NOMBRE A DÛ DÉMÉNAGER, ET C'EST LA FICHE QUI L'A DIT.** Il vivait dans
   * le composant ; cette fiche n'a pas pu le charger — `react-native` n'est pas
   * transformé par le harnais (A223). *Quand une fiche ne peut pas charger ton
   * code, elle te dit où est la frontière : déplace le code, pas la frontière.*
   */
  it('le composant LIT le nombre, il ne le redéclare pas', () => {
    const src = sansCommentaires(lire(TUILE));
    expect(src).toContain("from '@/lib/tuile-de-photo'");
    expect(src).not.toMatch(/COTE_DE_LA_TUILE\s*=/);
  });
});

describe('② une seule forme d’invite, sur les cinq écrans', () => {
  /**
   * **LE BALAYAGE COMPTE, IL NE LIT PAS** (D105). Il énumère les écrans qui
   * ajoutent une photo et vérifie qu'aucun ne redessine l'invite dans son coin —
   * c'est exactement ce que `thumbAdd` faisait.
   */
  const ecrans = (dossier: string): string[] =>
    readdirSync(join(MOBILE, dossier), { withFileTypes: true }).flatMap((e) =>
      e.isDirectory()
        ? ecrans(`${dossier}/${e.name}`)
        : e.name.endsWith('.tsx')
          ? [`${dossier}/${e.name}`]
          : [],
    );

  /**
   * ⛔ **CETTE GARDE VISE UN POINTILLÉ, ET CE QU'ELLE PROTÈGE EST UNE INVITE.**
   *
   * D258 interdit qu'un écran **redessine la tuile d'ajout de photo** dans son
   * coin — un cadre pointillé qui dit « ajoute ici ». Le détecteur, lui, cherche
   * la chaîne `borderStyle: 'dashed'`, c'est-à-dire **une orthographe**.
   *
   * R77.30 a fait rougir la fiche avec un pointillé qui n'invite à rien : le
   * **trait vertical** qui relie les étapes d'un virement, mesuré sur la
   * maquette. *On vise un usage, jamais une orthographe* — mais élargir le
   * détecteur à « un cadre pointillé AUTOUR d'une zone tactile » demanderait de
   * lire la structure du JSX, ce qu'une fiche de texte ne sait pas faire
   * honnêtement.
   *
   * **Alors on nomme, avec la raison** : c'est la forme que ce dépôt donne à
   * une exception, et elle rougira le jour où le fichier disparaît.
   */
  const POINTILLES_LEGITIMES: ReadonlyArray<{ fichier: string; raison: string }> = [
    {
      fichier: 'src/components/versements/ligne-de-virement.tsx',
      raison:
        "Le TRAIT VERTICAL qui relie les étapes d'un virement, pointillé sur la maquette de la refonte (R77.30, mesuré au recadrage). Il ne borde aucune zone, n'invite à aucun geste et n'est pas tactile : c'est un lien entre deux puces. La tuile d'ajout de photo, elle, est un CADRE autour d'une cible — rien de commun que la valeur CSS.",
    },
  ];

  it('plus aucune bordure pointillée dessinée hors de la tuile', () => {
    const nommes = new Set(POINTILLES_LEGITIMES.map((e) => e.fichier));
    const fautifs = [...ecrans('src/app'), ...ecrans('src/components')]
      .filter((f) => f !== TUILE && !nommes.has(f))
      .filter((f) => sansCommentaires(lire(f)).includes("borderStyle: 'dashed'"));
    expect(fautifs).toEqual([]);
  });

  it('⛔ et aucune exception ne survit à son objet, ni ne se tait sur sa raison', () => {
    // *Une exception sans raison est une omission déguisée* ; une exception qui
    // nomme un fichier disparu est un mensonge qui dure.
    for (const { fichier, raison } of POINTILLES_LEGITIMES) {
      expect(raison.length).toBeGreaterThan(80);
      expect(sansCommentaires(lire(fichier))).toContain("borderStyle: 'dashed'");
    }
  });

  it('le balayage lit bien tout l’arbre', () => {
    expect([...ecrans('src/app'), ...ecrans('src/components')].length).toBeGreaterThan(60);
  });

  it('l’étagère monte la tuile DANS la grille, plus un bouton sous elle', () => {
    const src = sansCommentaires(lire(ETAGERE));
    expect(src).toContain('<TuileDAjoutDePhoto');
    // La rangée se rend dès qu'il reste une place : la tuile y vit.
    expect(src).toContain('photos.length > 0 || libres > 0');
    // Et le bouton pleine largeur a disparu, styles compris.
    expect(src).not.toContain('styles.bouton');
  });

  it('le tunnel de réservation l’emploie aussi, et n’a plus de style local', () => {
    const src = sansCommentaires(lire(TUNNEL));
    expect(src).toContain('<TuileDAjoutDePhoto');
    expect(src).not.toContain('thumbAdd');
  });

  /**
   * **CE QUE D258 GARDE** : l'invite dit l'INTENTION, la source se choisit
   * APRÈS, dans la feuille. *Ce qui a changé est la forme, pas le geste.*
   */
  it('aucune source n’est nommée au point d’invite', () => {
    const src = sansCommentaires(lire(ETAGERE));
    expect(src).toContain('<ChoixDeSourcePhoto');
    expect(src).not.toContain("onChoisirAction('camera')");
    expect(src).not.toContain("onChoisirAction('photothèque')");
  });

  /** Le contre-essai : la fiche sait reconnaître la forme d'hier. */
  it('reconnaîtrait un style local réintroduit', () => {
    const hier = "  thumbAdd: { borderWidth: 1, borderStyle: 'dashed' },";
    expect(hier).toContain("borderStyle: 'dashed'");
    expect(sansCommentaires(lire(TUNNEL))).not.toContain("borderStyle: 'dashed'");
  });
});
