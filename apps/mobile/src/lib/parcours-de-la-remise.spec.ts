/**
 * parcours-de-la-remise.spec.ts — **D258**
 * =========================================
 * Les fiches épinglent trois propriétés, et la troisième est celle qui coûte
 * cher quand on l'oublie : **l'ordre du serveur est strict**, donc un cran posé
 * hors séquence ne doit pas décaler l'affichage.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  CRANS,
  cransPoses,
  parcoursAffiche,
  parcoursTermine,
} from './parcours-de-la-remise';

const SRC = resolve(__dirname, '..');
const lire = (chemin: string) => readFileSync(resolve(SRC, chemin), 'utf8');

const etats = (confirmes: readonly string[]) => parcoursAffiche(confirmes).map((c) => c.etat);

describe('D258 ① le parcours s’affiche TOUJOURS, dans tous ses états', () => {
  it('aucun cran posé : les trois sont là, le premier est courant', () => {
    // Le parcours vide reste AFFICHÉ : les crans sont facultatifs, donc rien ne
    // justifie de le remplacer par un avertissement.
    expect(etats([])).toEqual(['courant', 'a-venir', 'a-venir']);
    expect(parcoursAffiche([])).toHaveLength(CRANS.length);
  });

  it('un cran posé : le suivant devient courant', () => {
    expect(etats(['AT_AIRPORT'])).toEqual(['fait', 'courant', 'a-venir']);
  });

  it('deux crans posés', () => {
    expect(etats(['AT_AIRPORT', 'FLIGHT_DEPARTED'])).toEqual(['fait', 'fait', 'courant']);
  });

  it('les trois posés : AUCUN n’est courant', () => {
    // C'est la demande, mot pour mot : « il doit toujours apparaître mais en
    // lecture seule dans ce cas ». Rien ne doit clignoter sur un parcours fini.
    expect(etats([...CRANS])).toEqual(['fait', 'fait', 'fait']);
    expect(parcoursTermine([...CRANS])).toBe(true);
  });
});

describe('D258 ② un cran hors séquence ne décale PAS l’affichage', () => {
  it('le dernier posé sans les précédents ne compte pas comme fait', () => {
    // Le serveur refuse un cran qui saute son tour (`TRACKING_STEP_NOT_ALLOWED`).
    // Afficher « fait » ici ferait croire à un état que le serveur nie.
    expect(etats(['FLIGHT_ARRIVED'])).toEqual(['courant', 'a-venir', 'a-venir']);
    expect(cransPoses(['FLIGHT_ARRIVED'])).toBe(0);
  });

  it('un trou au milieu arrête le compte', () => {
    expect(etats(['AT_AIRPORT', 'FLIGHT_ARRIVED'])).toEqual(['fait', 'courant', 'a-venir']);
    expect(cransPoses(['AT_AIRPORT', 'FLIGHT_ARRIVED'])).toBe(1);
  });

  it('un code inconnu est ignoré sans rien décaler', () => {
    expect(etats(['UN_CRAN_QUI_NEXISTE_PAS', 'AT_AIRPORT'])).toEqual([
      'fait',
      'courant',
      'a-venir',
    ]);
  });

  it('et les doublons ne comptent pas double', () => {
    expect(cransPoses(['AT_AIRPORT', 'AT_AIRPORT'])).toBe(1);
  });
});

describe('D258 ③ le ruban est en LECTURE SEULE — aucune porte n’en sort', () => {
  /**
   * **CECI EST UNE CONTRE-FICHE, et elle garde une décision qu’on a failli
   * refaire.** Le premier jet offrait un lien « mettre le suivi à jour » tant
   * qu’un cran restait à poser. **D242 avait déjà examiné et refusé l’idée** —
   * *« on ne met pas une porte dans un couloir qu’on demande de terminer »* —
   * et le mot de la demande est « en lecture seule ».
   *
   * Sans fiche, rien n’empêcherait de la rajouter dans six mois avec la même
   * bonne intention. *Ce qui empêche la répétition est la structure, pas la
   * mémoire* (D105).
   */
  it('le module n’expose aucune fonction qui déciderait d’un lien', () => {
    const module = lire('lib/parcours-de-la-remise.ts');
    const exportes = [...module.matchAll(/export function (\w+)/g)].map((m) => m[1]);
    expect(exportes).toEqual(['parcoursAffiche', 'parcoursTermine', 'cransPoses']);
    expect(exportes).not.toContain('offrirLeLienDeSuivi');
  });

  it('et le ruban ne porte ni geste ni navigation', () => {
    // On vise un USAGE, jamais une orthographe : ce sont les trois façons de
    // rendre quelque chose tapable dans ce dépôt.
    const ruban = lire('components/ui/ruban-du-parcours.tsx');
    const sansCommentaires = ruban.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    for (const geste of ['Pressable', 'TouchableOpacity', 'onPress', 'router.', 'Link']) {
      expect(sansCommentaires).not.toContain(geste);
    }
  });
});

describe('D258 ④ les libellés sont des CLÉS, jamais du texte', () => {
  it('chaque cran porte une clé i18n dérivée de son code', () => {
    // Un module pur ne contient aucun texte : il ne sait pas dans quelle langue
    // il sera lu (la règle i18n du dépôt).
    for (const affiche of parcoursAffiche([])) {
      expect(affiche.cleDeLibelle).toBe(`parcours.steps.${affiche.cran}`);
      expect(affiche.cleDeLibelle).not.toMatch(/[àâéèêëîïôùûç]/i);
    }
  });
});
