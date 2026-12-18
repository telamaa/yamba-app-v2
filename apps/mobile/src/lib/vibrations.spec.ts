import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  CLE_DES_VIBRATIONS,
  MOTIFS_DE_VIBRATION,
  VIBRATIONS_PAR_DEFAUT,
  depuisLeReglage,
  doitVibrer,
  estUnReglageDeVibration,
  versLeReglage,
  type MotifDeVibration,
} from './vibrations';
import { sansCommentaires } from '@packages/source/sans-commentaires';

/**
 * vibrations.spec.ts — UN RÉGLAGE QUI N'A AUCUN CHEMIN DE CONTOURNEMENT (D217)
 * ============================================================================
 * Le recensement qui a ouvert ce lot a trouvé **deux** appelants d'`expo-haptics`
 * dans tout le dépôt. Deux, c'est peu — et c'est exactement pourquoi un
 * interrupteur global est tenable ici : *un réglage global n'existe que s'il
 * n'existe aucun chemin qui le contourne.*
 *
 * Cette fiche garde donc deux choses de nature différente :
 *   ① la **règle** (le repli, le catalogue, la table de traduction) ;
 *   ② le **balayage** de `src/`, qui refuse tout nouvel importateur.
 *
 * Le second est le plus important, parce qu'il couvre **ce qui n'est pas encore
 * écrit** — c'est la forme de `d2-ecrivains-outbox.spec.ts` côté serveur.
 */

const SRC = resolve(__dirname, '..');

function nu(source: string): string {
  return sansCommentaires(source);
}

function lire(relatif: string): string {
  return readFileSync(resolve(SRC, relatif), 'utf8');
}

/** Tous les fichiers de `src/`, fiches exclues. */
function sources(): string[] {
  const trouves: string[] = [];
  (function descendre(dossier: string) {
    for (const entree of readdirSync(dossier)) {
      const chemin = join(dossier, entree);
      if (statSync(chemin).isDirectory()) {
        descendre(chemin);
        continue;
      }
      if (/\.tsx?$/.test(entree) && !entree.includes('.spec.')) trouves.push(chemin);
    }
  })(SRC);
  return trouves;
}

describe('le catalogue des motifs', () => {
  it('ne contient que des motifs qui ont un appelant — une entrée sans consommateur est une promesse', () => {
    /**
     * D62, règle du dépôt, transposée du catalogue de paramètres à celui des
     * motifs. `warning`, `error` et `celebration` sont NOMMÉS dans le module
     * avec l'écran qui les amènera ; ils entreront avec lui.
     *
     * La fiche compte les appelants plutôt que de figer la liste : le jour où
     * le lot 3 ajoute `error`, elle reste verte **s'il est appelé**, et rouge
     * s'il ne l'est pas. *On vise l'usage, jamais l'orthographe.*
     */
    const code = sources()
      .filter((f) => !f.endsWith('lib/vibrations.ts'))
      .map((f) => nu(readFileSync(f, 'utf8')))
      .join('\n');

    const orphelins = MOTIFS_DE_VIBRATION.filter(
      (motif) => !new RegExp(`vibrer\\(\\s*'${motif}'`).test(code)
    );
    expect(orphelins).toEqual([]);
  });

  it('chaque motif a sa traduction sur LES DEUX systèmes', () => {
    /**
     * La leçon d'`icones.ts` (D143) : *une table à moitié remplie produit un
     * repli silencieux, et rien ne le signale.* Un motif absent de la table
     * Android rendrait `ANDROID[motif]` à `undefined`, que
     * `performAndroidHapticsAsync` recevrait sans broncher.
     */
    const service = nu(lire('lib/haptique.ts'));
    for (const motif of MOTIFS_DE_VIBRATION) {
      expect(service).toMatch(new RegExp(`${motif}:\\s*Haptics\\.AndroidHaptics\\.`));
      expect(service).toMatch(new RegExp(`${motif}:\\s*\\(\\)\\s*=>\\s*Haptics\\.`));
    }
  });

  it('les deux motifs gardent EXACTEMENT les appels qu’ils avaient avant le lot', () => {
    // Ce lot déplace, il n'accorde rien de nouveau : la preuve se compte.
    const service = nu(lire('lib/haptique.ts'));
    expect(service).toContain('AndroidHaptics.Clock_Tick');
    expect(service).toContain('ImpactFeedbackStyle.Light');
    expect(service).toContain('AndroidHaptics.Confirm');
    expect(service).toContain('NotificationFeedbackType.Success');
  });
});

describe('la décision', () => {
  it('« pas encore lu » vaut le DÉFAUT, jamais le silence', () => {
    /**
     * D162 0B, payé sur un iPhone réel : *une valeur « on ne sait pas » qui
     * court-circuite l'affichage ne protège pas l'utilisateur, elle lui retire
     * l'information.* Une lecture de trousseau qui échoue ne doit pas éteindre
     * pour toujours un réglage que personne n'a éteint.
     */
    expect(doitVibrer(null)).toBe(VIBRATIONS_PAR_DEFAUT);
    expect(depuisLeReglage(null)).toBe(VIBRATIONS_PAR_DEFAUT);
    expect(VIBRATIONS_PAR_DEFAUT).toBe(true);
  });

  it('un choix explicite l’emporte sur le défaut, dans les deux sens', () => {
    expect(doitVibrer(false)).toBe(false);
    expect(doitVibrer(true)).toBe(true);
    expect(depuisLeReglage('off')).toBe(false);
    expect(depuisLeReglage('on')).toBe(true);
  });

  it('l’aller-retour par le trousseau rend ce qu’il a reçu', () => {
    for (const valeur of [true, false]) {
      expect(depuisLeReglage(versLeReglage(valeur))).toBe(valeur);
    }
  });

  it('une valeur écrite par une autre version de l’app ne traverse pas', () => {
    // Le garde est obligatoire : sans lui, n'importe quelle chaîne mémorisée
    // serait typée `ReglageDeVibration` et lue comme « éteint ».
    for (const intrus of ['true', 'false', '1', '', 'ON', null, undefined, 0]) {
      expect(estUnReglageDeVibration(intrus)).toBe(false);
    }
    expect(estUnReglageDeVibration('on')).toBe(true);
    expect(estUnReglageDeVibration('off')).toBe(true);
  });

  it('la clé est préfixée par le produit — un trousseau est partagé', () => {
    expect(CLE_DES_VIBRATIONS.startsWith('yamba.')).toBe(true);
  });
});

describe('le balayage — aucun chemin ne contourne le réglage', () => {
  it('`expo-haptics` n’a qu’UN seul importateur dans tout `src/`, et c’est le service', () => {
    /**
     * **LA FICHE QUI COMPTE DOIT PROUVER QU'ELLE A COMPTÉ.** Deux fiches
     * antérieures gardaient cette discipline en épinglant *le fichier du jour*
     * — `marque-de-reussite.tsx` contient `expo-haptics`,
     * `bandeau-dannulation.tsx` contient `Clock_Tick`. Elles sont devenues
     * fausses le jour où le code a progressé.
     *
     * Celle-ci épingle la règle : **un importateur, et c'est le service.**
     * Elle couvre les fichiers qui n'existent pas encore.
     */
    const importateurs = sources()
      .filter((f) => /from\s+'expo-haptics'/.test(nu(readFileSync(f, 'utf8'))))
      .map((f) => f.slice(SRC.length + 1));

    expect(importateurs).toEqual(['lib/haptique.ts']);
  });

  it('le balayage balaie vraiment quelque chose', () => {
    // *Une fiche qui compte et ne trouve rien est verte pour la pire raison.*
    expect(sources().length).toBeGreaterThan(200);
  });

  it('aucun écran ne vibre sans passer par le service', () => {
    // Les API de vibration de React Native sont l'autre chemin possible.
    const interdits = sources()
      .filter((f) => /\bVibration\./.test(nu(readFileSync(f, 'utf8'))))
      .map((f) => f.slice(SRC.length + 1));
    expect(interdits).toEqual([]);
  });

  it('le module de règle reste PUR — le harnais doit pouvoir le charger', () => {
    // Frontière A223 : `vibrations.ts` n'importe rien, sinon le harnais
    // (`testEnvironment: node`) ne pourrait plus le lire.
    expect(nu(lire('lib/vibrations.ts'))).not.toMatch(/^\s*import\s/m);
  });
});

describe('la rangée de réglage', () => {
  it('existe dans les DEUX dictionnaires et vit dans « Préférences »', () => {
    const ecran = nu(lire('app/parametres.tsx'));
    expect(ecran).toContain("t('reglages.vibrationsChamp')");
    expect(ecran).toContain("icone=\"vibration\"");

    for (const langue of ['fr', 'en']) {
      const dictionnaire = JSON.parse(
        readFileSync(resolve(SRC, `../messages/${langue}/tabs.json`), 'utf8')
      );
      expect(typeof dictionnaire.reglages.vibrationsChamp).toBe('string');
      expect(dictionnaire.reglages.vibrationsChamp.length).toBeGreaterThan(0);
    }
  });

  it('elle n’affiche jamais un interrupteur éteint tant que le trousseau n’a pas répondu', () => {
    // `null` est « on ne sait pas » : la rangée montre le défaut, pas « non ».
    const ecran = nu(lire('app/parametres.tsx'));
    expect(ecran).toContain('vibrations ?? VIBRATIONS_PAR_DEFAUT');
  });

  it('une bascule qui n’a pas été mémorisée revient en arrière', () => {
    // *Une bascule n'affiche que ce qui est ENREGISTRÉ* — la leçon du site.
    const ecran = nu(lire('app/parametres.tsx'));
    expect(ecran).toMatch(/if\s*\(!tenu\)\s*setVibrations\(!valeur\)/);
  });

  it('le réglage ne part pas au serveur : il est propre à CET appareil', () => {
    /**
     * Une vibration est une sensation physique liée au téléphone. La rangée
     * passe donc par le trousseau, comme le thème et le verrou — jamais par
     * `updateMyPreferences`.
     */
    const service = nu(lire('lib/haptique.ts'));
    expect(service).toContain('ecrireLeReglage');
    expect(service).not.toContain('api');
  });
});

/** Le type sert la fiche : un motif inconnu ne compile pas. */
const _exhaustif: readonly MotifDeVibration[] = MOTIFS_DE_VIBRATION;
void _exhaustif;
