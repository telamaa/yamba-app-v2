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
   * ⛔ **CETTE GARDE A EU RAISON DEUX FOIS DE SUITE, ET POUR DEUX RAISONS
   * OPPOSÉES — C'EST LA PARTIE INTÉRESSANTE.**
   *
   * ① R77.30 lui a fait voir un pointillé qui n'invite à rien : le trait qui
   * relie les étapes d'un virement. Son détecteur cherche **l'orthographe**
   * `borderStyle: 'dashed'`, là où D258 protège une **invite** — un cadre
   * pointillé autour d'une cible. J'ai donc nommé une exception, avec sa
   * raison, et une seconde fiche pour la faire rougir si son objet disparaît.
   *
   * ② **Et son objet a disparu le lendemain.** R77.31 a découvert que
   * `borderStyle: 'dashed'` **ne dessine rien** sur un seul côté sous React
   * Native : les pointillés sont désormais DESSINÉS, et plus un seul fichier
   * ne porte cette valeur. L'exception est tombée — *une exception qui
   * survit à son objet est un mensonge qui dure*, et c'est la fiche de
   * contrôle qui l'a dit, pas moi.
   *
   * > **Une exception bien écrite coûte deux fiches et se retire toute seule.**
   */
  /**
   * ⛔ **ET ELLE EST REVENUE UN JOUR PLUS TARD, POUR UN AUTRE OBJET.**
   *
   * R78.1 pose une zone d'appel « Choisir un fichier PDF » : un **cadre
   * pointillé complet** autour d'une cible tactile — exactement la forme que
   * D258 protège. Cette fois le détecteur a raison sur la FORME **et** sur le
   * fond : c'est bien une invite.
   *
   * > *Ce n'est pas la même invite, et c'est pour cela qu'elle est nommée.*
   * > `TuileDAjoutDePhoto` est carrée, dimensionnée pour une grille de
   * > vignettes et liée au choix d'une SOURCE d'image (appareil / galerie).
   * > Une zone d'import de document est pleine largeur, sans grille et sans
   * > source à choisir : réutiliser la tuile demanderait de lui enlever tout
   * > ce qui la définit.
   *
   * ⚠️ Et le pointillé fonctionne ICI parce que les **quatre** côtés portent
   * une bordure (R77.31) : sur un seul côté, React Native rend un trait plein.
   */
  const POINTILLES_LEGITIMES: ReadonlyArray<{ fichier: string; raison: string }> = [
    {
      fichier: 'src/components/versements/formulaire-de-rib.tsx',
      raison:
        "La zone d'appel « Choisir un fichier PDF » (R78.1) : un cadre pointillé pleine largeur autour d'une cible. C'est bien une invite, mais pas CELLE de D258 — la tuile de photo est carrée, vit dans une grille de vignettes et fait choisir une SOURCE d'image ; l'import d'un document n'a ni grille ni source. La réutiliser demanderait de lui retirer tout ce qui la définit.",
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
    // nomme un fichier disparu est un mensonge qui dure — et c'est elle qui a
    // retiré la précédente toute seule, vingt-quatre heures après sa pose.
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
