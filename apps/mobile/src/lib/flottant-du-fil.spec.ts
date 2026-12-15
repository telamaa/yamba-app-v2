import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  MARGE_DU_FLOTTANT,
  TAILLE_DU_FLOTTANT,
  ancrageBas,
  encocheLisible,
  reserveDuContenu,
} from '@/lib/flottant-du-fil';
import { CIBLE_TACTILE_MINIMALE } from '@/lib/icones';

/**
 * flottant-du-fil.spec.ts — R43.3 / D330
 * ======================================
 * *« Le bouton “Écrire à XXX” est trop bas et peu visible au premier coup.
 * Remplace-le par un bouton flottant en bas à droite, icône chat, qui reste
 * visible peu importe où je suis dans la page. »*
 *
 * Ce que ces fiches gardent : les trois nombres de l'ancrage, **la réserve sans
 * laquelle le flottant masque ce qu'il devait rendre visible**, et les règles que
 * la carte remplacée portait — un bouton qui mène à rien est pire qu'un bouton
 * absent.
 */

const MOBILE = resolve(__dirname, '../..');
const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');
const sansCommentaires = (code: string) =>
  code
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ')
    .replace(/^[ \t]*\/\/.*$/gm, ' ');

const COMPOSANT = 'src/components/ui/flottant-du-fil.tsx';
const ECRAN = 'src/app/deal/[id]/index.tsx';

describe('① l’encoche est lue, jamais crue', () => {
  it('une encoche mesurée vaut ce qu’elle vaut', () => {
    expect(encocheLisible(34)).toBe(34);
    expect(encocheLisible(0)).toBe(0);
  });

  /** D107, en bas de l'écran : une mesure peut arriver absente, nulle ou NaN. */
  it.each([undefined, null, NaN, -12, '34', {}])('%p ne produit pas un nombre faux', (valeur) => {
    expect(encocheLisible(valeur)).toBe(0);
  });

  /**
   * ⚠️ **ET PAS DE PLANCHER FIXE.** En HAUT, une encoche absente fait chevaucher
   * l'horloge, donc la redondance se justifie (D107). En BAS, zéro est la bonne
   * réponse sur un appareil sans barre d'accueil — *un plancher fixe est faux sur
   * la moitié de la flotte.*
   */
  it('ne plante aucun plancher de 34 pt dans le module', () => {
    expect(sansCommentaires(lire('src/lib/flottant-du-fil.ts'))).not.toMatch(/Math\.max\(/);
  });
});

describe('② les trois nombres de l’ancrage', () => {
  it('le bouton dépasse le plancher tactile du dépôt', () => {
    // 48 est le plus exigeant des deux systèmes (Material 48 dp > Apple 44 pt).
    expect(TAILLE_DU_FLOTTANT).toBeGreaterThanOrEqual(CIBLE_TACTILE_MINIMALE);
  });

  it('il flotte d’une marge au-dessus de l’encoche', () => {
    expect(ancrageBas(34)).toBe(34 + MARGE_DU_FLOTTANT);
    expect(ancrageBas(undefined)).toBe(MARGE_DU_FLOTTANT);
  });

  /**
   * **LA FICHE QUI COMPTE LE PLUS.** Sans réserve, le flottant recouvre la
   * dernière carte : *un bouton flottant qui cache du contenu déplace le défaut,
   * il ne le corrige pas* — et le défaut de départ était un bouton qu'on ne
   * voyait pas.
   */
  it('le contenu réserve le bouton ET ses deux marges', () => {
    expect(reserveDuContenu(34)).toBe(34 + MARGE_DU_FLOTTANT + TAILLE_DU_FLOTTANT + MARGE_DU_FLOTTANT);
    expect(reserveDuContenu(0)).toBeGreaterThan(TAILLE_DU_FLOTTANT);
    // La réserve couvre TOUJOURS le bouton, quelle que soit l'encoche.
    for (const inset of [0, 20, 34, 59]) {
      expect(reserveDuContenu(inset)).toBeGreaterThanOrEqual(ancrageBas(inset) + TAILLE_DU_FLOTTANT);
    }
  });

  /**
   * **`reserveBasse()` N'A RIEN À FAIRE ICI** : elle inclut la hauteur de la barre
   * d'onglets, et `deal/[id]` est un écran POUSSÉ. L'y appliquer ferait flotter le
   * bouton 80 à 96 pt trop haut. *Une justification de mise en page ne vaut que
   * pour le contexte qui l'a motivée* (D104).
   */
  it('n’emprunte pas la réserve des écrans À BARRE', () => {
    expect(sansCommentaires(lire('src/lib/flottant-du-fil.ts'))).not.toContain('reserveBasse');
    expect(sansCommentaires(lire(COMPOSANT))).not.toContain('reserveBasse');
  });
});

describe('③ le composant ne redessine que ce qui n’existe pas', () => {
  it('l’icône est nommée par ce qu’elle VEUT DIRE (D143)', () => {
    const src = sansCommentaires(lire(COMPOSANT));
    expect(src).toContain("nom=\"message\"");
    // Jamais un nom Apple, Google ou Ionicons au point d'appel.
    expect(src).not.toMatch(/chatbubble|bubble\.left|chat-bubble/);
  });

  it('il emprunte la géométrie et la pastille au dépôt, il ne les refait pas', () => {
    const src = sansCommentaires(lire(COMPOSANT));
    for (const emprunt of ['libelleDePastille', 'CIBLE_TACTILE_MINIMALE', 'TAILLE_DU_FLOTTANT']) {
      expect(src).toContain(emprunt);
    }
  });

  /**
   * **ZÉRO OMBRE DANS TOUT LE NATIF** (mesuré le 15/12), et D99 a aplati les
   * cartes exprès. *On ne fait pas entrer une primitive visuelle pour un seul
   * bouton* : ce qui détache le flottant est un halo de la couleur du fond.
   */
  it('n’introduit aucune ombre', () => {
    expect(sansCommentaires(lire(COMPOSANT))).not.toMatch(/shadow|elevation:/i);
  });

  it('le nom accessible est REQUIS par la signature (D105 2A)', () => {
    const src = lire(COMPOSANT);
    expect(src).toMatch(/nomAccessible:\s*string;/);
    // Pas d'option, pas de valeur par défaut : un glyphe seul n'a pas de nom.
    expect(src).not.toMatch(/nomAccessible\?:/);
  });
});

describe('④ l’écran garde les règles de la carte qu’il remplace', () => {
  const ecran = () => sansCommentaires(lire(ECRAN));

  it('le flottant n’existe QUE si une conversation existe (D117)', () => {
    const src = ecran();
    const porte = src.indexOf('<FlottantDuFil');
    expect(porte).toBeGreaterThan(0);
    // La condition est juste au-dessus du montage, pas ailleurs dans le fichier.
    expect(src.slice(Math.max(0, porte - 200), porte)).toContain('conversation !== undefined');
  });

  it('il ouvre le fil par son bookingId, seule adresse toujours servie (D124)', () => {
    expect(ecran()).toContain("pathname: '/conversation/[id]'");
  });

  /**
   * **IL EST SŒUR DU `ScrollView`, JAMAIS DEDANS.** À l'intérieur il défilerait
   * avec le contenu, c'est-à-dire exactement le défaut signalé.
   */
  it('il est posé APRÈS la fermeture du contenu défilant', () => {
    const src = ecran();
    const fin = src.indexOf('</ScrollView>');
    const flottant = src.indexOf('<FlottantDuFil');
    /**
     * ⚠️ **LES DEUX BORNES SE VÉRIFIENT AVANT D'ÊTRE COMPARÉES.** `indexOf` rend
     * **-1** pour un absent, et `-1 < n` est vrai : la fiche serait VERTE si le
     * `ScrollView` disparaissait. Mesuré — *le contre-essai de cette fiche est
     * passé au vert la première fois, pour cette raison exacte.* C'est la famille
     * de défaut que ce dépôt paie depuis D98 (`slice(indexOf…)` rendant une
     * chaîne vide, verte sur tout `not.toContain`).
     */
    expect(fin).toBeGreaterThan(0);
    expect(flottant).toBeGreaterThan(0);
    expect(fin).toBeLessThan(flottant);
  });

  it('le contenu défilant réserve sa place', () => {
    expect(ecran()).toContain('reserveDuContenu(insets.bottom)');
  });

  /**
   * **LA CARTE EST PARTIE, ET SON STYLE AUSSI.** Un style mort est une dette qui
   * ressemble à une décision (D100 : quatre branches de style inatteignables).
   */
  it('la sixième carte et ses styles ont disparu', () => {
    const src = lire(ECRAN);
    for (const mort of ['porteDuFil', 'pastilleNonLus', "from '@expo/vector-icons'"]) {
      expect(src).not.toContain(mort);
    }
  });
});

describe('⑤ les clés CALCULÉES du nom accessible', () => {
  const dicos = [
    ['fr', 'messages/fr/messaging.json'],
    ['en', 'messages/en/messaging.json'],
  ] as const;

  it.each(dicos)('%s nomme les deux formes de la porte', (_l, chemin) => {
    const d = JSON.parse(lire(chemin)) as { entry?: Record<string, string> };
    expect(typeof d.entry?.open).toBe('string');
    expect(typeof d.entry?.openWithUnread).toBe('string');
    // Le prénom ET le compte : un nom accessible qui tait les non-lus perd
    // l'information que la pastille porte à l'œil.
    expect(d.entry?.openWithUnread).toContain('{name}');
    expect(d.entry?.openWithUnread).toContain('{count, plural');
  });

  /**
   * **LE CONTRE-ESSAI.** Sans lui, une fiche qui cherche une clé absente des DEUX
   * dictionnaires serait verte — l'angle mort de D83, que ni `tsc` (un gabarit se
   * type toujours) ni le contrôle i18n (il compare FR et EN ENTRE EUX) ne voient.
   */
  it('sait rougir sur une clé qui n’existe pas', () => {
    const d = JSON.parse(lire('messages/fr/messaging.json')) as { entry?: Record<string, string> };
    expect(typeof d.entry?.openWithNothing).not.toBe('string');
  });
});
