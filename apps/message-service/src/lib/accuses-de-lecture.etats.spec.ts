/**
 * accuses-de-lecture.etats.spec.ts — les cinq états, et leur ORDRE (D181)
 * ========================================================================
 * **POURQUOI CETTE FICHE VIT DANS LE SERVICE ET NON DANS UN FRONT.** La règle est
 * partagée par les deux fronts (`@packages/accuses-de-lecture/etats`), mais aucun
 * ne la consomme encore : les deux lots d'écran viennent après celui-ci. Le poser
 * ici n'est pas un pis-aller — c'est le serveur qui **définit la sémantique des
 * deux marqueurs**, et cette fiche prouve que les trois états déduits se
 * déduisent EXACTEMENT des deux champs du contrat, sans rien d'autre.
 *
 * *Un module partagé dont aucune fiche ne prouve la sémantique est deux copies
 * en sursis* — la leçon de D110, appliquée avant que les copies existent.
 *
 * Les fiches d'affichage (icône, couleur, libellé accessible) viendront avec
 * leur écran : on n'épingle pas un rendu depuis un service.
 */
import {
  ETATS_DEDUITS,
  PRECISION_AFFICHEE,
  etatDeRemise,
  type EtatDeRemise,
  type MarqueursDeLaContrepartie,
} from '@packages/libs/accuses-de-lecture/etats';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const ECRIT_A = '2026-12-04T14:30:00.000Z';
const RECU_A = '2026-12-04T14:32:00.000Z';
const LU_A = '2026-12-04T14:35:00.000Z';

const rien: MarqueursDeLaContrepartie = { luJusquA: null, distribueJusquA: null };
const mien = (extra: Record<string, unknown> = {}) => ({ creeA: ECRIT_A, deMoi: true, ...extra });

describe('① la bulle de l’AUTRE ne porte aucun accusé', () => {
  it('un message reçu rend `null`, pas « envoyé »', () => {
    /**
     * *Un accusé sur la bulle de l'autre ne veut rien dire* : il dirait « j'ai
     * lu », ce que l'autre sait déjà, et ce que personne ne demande.
     */
    expect(etatDeRemise({ creeA: ECRIT_A, deMoi: false }, { luJusquA: LU_A, distribueJusquA: RECU_A })).toBeNull();
  });

  it('même avec un envoi local en cours — un message reçu ne s’envoie pas', () => {
    expect(etatDeRemise({ creeA: ECRIT_A, deMoi: false, envoi: 'en-cours' }, rien)).toBeNull();
  });
});

describe('② les deux états LOCAUX passent avant tout', () => {
  it('un envoi échoué est `echec`, quels que soient les marqueurs', () => {
    /**
     * Le client est le seul à savoir que son `POST` a échoué. Et un message qui
     * n'est jamais parti n'a pas d'instant de création qui veuille dire quelque
     * chose — *tester les marqueurs d'abord ferait afficher « Lu » sur un
     * message que personne n'a reçu.*
     */
    expect(etatDeRemise(mien({ envoi: 'echec' }), { luJusquA: LU_A, distribueJusquA: RECU_A })).toBe('echec');
  });

  it('un envoi en cours est `en-cours`', () => {
    expect(etatDeRemise(mien({ envoi: 'en-cours' }), { luJusquA: LU_A, distribueJusquA: RECU_A })).toBe('en-cours');
  });

  it('`null` et `undefined` sur `envoi` veulent dire « le serveur a répondu »', () => {
    expect(etatDeRemise(mien({ envoi: null }), rien)).toBe('envoye');
    expect(etatDeRemise(mien(), rien)).toBe('envoye');
  });
});

describe('③ les trois états déduits, et leurs BORNES', () => {
  it('ni reçu ni lu : `envoye`', () => {
    expect(etatDeRemise(mien(), rien)).toBe('envoye');
  });

  it('reçu mais pas lu : `distribue`', () => {
    expect(etatDeRemise(mien(), { luJusquA: null, distribueJusquA: RECU_A })).toBe('distribue');
  });

  it('lu : `lu`', () => {
    expect(etatDeRemise(mien(), { luJusquA: LU_A, distribueJusquA: RECU_A })).toBe('lu');
  });

  it('la comparaison est INCLUSIVE : écrit à la milliseconde où l’autre a lu', () => {
    expect(etatDeRemise(mien({ creeA: LU_A }), { luJusquA: LU_A, distribueJusquA: null })).toBe('lu');
    expect(etatDeRemise(mien({ creeA: RECU_A }), { luJusquA: null, distribueJusquA: RECU_A })).toBe('distribue');
  });

  it('une milliseconde APRÈS le marqueur : rien n’est prétendu', () => {
    const juste_apres = new Date(Date.parse(LU_A) + 1).toISOString();
    expect(etatDeRemise(mien({ creeA: juste_apres }), { luJusquA: LU_A, distribueJusquA: null })).toBe('envoye');
  });

  it('un message ANCIEN reste lu quand le marqueur avance : rien à recalculer par message', () => {
    /**
     * C'est l'économie du marqueur : *marquer un message lu marque tous les
     * précédents* n'est pas une règle à tenir, c'est une conséquence de la forme.
     */
    const vieux = '2026-12-01T09:00:00.000Z';
    expect(etatDeRemise(mien({ creeA: vieux }), { luJusquA: LU_A, distribueJusquA: null })).toBe('lu');
  });
});

describe('④ l’ORDRE des tests est une décision : `lu` l’emporte sur `distribue`', () => {
  it('une paire INCOHÉRENTE ne fait jamais reculer l’indicateur', () => {
    /**
     * Les deux marqueurs avancent par lots INDÉPENDANTS et rien ne garantit leur
     * ordre d'arrivée : le lot « lu » peut atterrir avant le lot « distribué ».
     * Tester `distribue` en premier afficherait alors « Distribué » sur un
     * message déjà lu — *un indicateur qui régresse fait douter de tous les
     * autres.*
     */
    const luSansRemise: MarqueursDeLaContrepartie = { luJusquA: LU_A, distribueJusquA: null };
    expect(etatDeRemise(mien(), luSansRemise)).toBe('lu');
  });

  it('un marqueur de remise EN RETARD sur la lecture ne dégrade pas l’état', () => {
    const enRetard: MarqueursDeLaContrepartie = { luJusquA: LU_A, distribueJusquA: '2026-12-04T14:20:00.000Z' };
    expect(etatDeRemise(mien(), enRetard)).toBe('lu');
  });
});

describe('⑤ les replis : on ne prétend JAMAIS mieux que « envoyé »', () => {
  it('un instant de création ILLISIBLE donne `envoye`', () => {
    /**
     * Toute comparaison avec `NaN` est fausse, donc sans ce repli le message
     * tomberait dans la dernière branche sans qu'aucune condition l'ait choisi —
     * le défaut `formatExpiresIn` d'A224 lot 3, et *la dernière branche d'une
     * cascade n'est pas un cas, c'est un fourre-tout.*
     */
    expect(etatDeRemise(mien({ creeA: 'bientôt' }), { luJusquA: LU_A, distribueJusquA: RECU_A })).toBe('envoye');
  });

  it('un MARQUEUR illisible est traité comme absent, pas comme zéro', () => {
    expect(etatDeRemise(mien(), { luJusquA: 'hier', distribueJusquA: 'tantôt' })).toBe('envoye');
  });

  it('un fil MUET — clos ou en litige, marqueurs tus par le serveur — donne `envoye`', () => {
    /**
     * `accusesServis` sert `null` sur un fil clos. Le module n'a aucun cas
     * particulier à écrire pour cela : *une règle qui n'a pas besoin de connaître
     * la raison d'un `null` est une règle qui ne se trompera pas sur la prochaine
     * raison.*
     */
    expect(etatDeRemise(mien(), rien)).toBe('envoye');
  });

  it('aucune entrée ne produit un état HORS de l’union — balayage', () => {
    const connus: readonly EtatDeRemise[] = ['en-cours', 'envoye', 'distribue', 'lu', 'echec'];
    const instants = [ECRIT_A, RECU_A, LU_A, 'bientôt', '', '1970-01-01T00:00:00.000Z'];
    const envois = [undefined, null, 'en-cours', 'echec'] as const;
    for (const creeA of instants)
      for (const lu of [...instants, null])
        for (const livre of [...instants, null])
          for (const envoi of envois)
            for (const deMoi of [true, false]) {
              const etat = etatDeRemise({ creeA, deMoi, envoi }, { luJusquA: lu, distribueJusquA: livre });
              if (etat !== null) expect(connus).toContain(etat);
            }
  });
});

describe('⑥ la précision : pleine à la comparaison, minute à l’affichage', () => {
  it('le module dit lequel des deux, et l’écrit', () => {
    expect(PRECISION_AFFICHEE).toBe('minute');
  });

  it('TRONQUER à la minute avant de comparer produirait un FAUX « Lu » — la raison, jouée', () => {
    /**
     * **Cette fiche est le contrefactuel de la mesure de confidentialité que
     * j'avais proposée et retirée.** L'autre lit à 14:32:10, j'écris à 14:32:40
     * — donc APRÈS qu'il ait lu. Au seuil de la minute, les deux valent 14:32 et
     * le message s'afficherait « Lu ». Une fenêtre de cinquante-neuf secondes de
     * faux « Lu », dans un outil dont tout l'intérêt est qu'on puisse s'y fier.
     *
     * À pleine précision, la réponse est « envoyé », et elle est juste.
     */
    const luAvant = '2026-12-04T14:32:10.000Z';
    const ecritApres = '2026-12-04T14:32:40.000Z';
    expect(etatDeRemise(mien({ creeA: ecritApres }), { luJusquA: luAvant, distribueJusquA: null })).toBe('envoye');

    const tronque = (iso: string) => iso.slice(0, 16);
    expect(tronque(ecritApres)).toBe(tronque(luAvant)); // la même minute : d'où le défaut
  });

  it('et la source n’est PAS tronquée dans le module — une fiche garde la décision', () => {
    const module = readFileSync(resolve(__dirname, '../../../..', 'packages/libs/accuses-de-lecture/etats.ts'), 'utf8');
    const nu = sansCommentaires(module);
    // Personne ne doit « corriger » cela dans six mois en arrondissant la source.
    expect(nu).not.toMatch(/slice\(0,\s*16\)/);
    expect(nu).not.toMatch(/setSeconds|setMilliseconds|60_000|60000/);
  });
});

describe('⑦ le module est PUR, et les trois états déduits sont bien trois', () => {
  const RACINE = resolve(__dirname, '../../../..');
  const source = (): string => readFileSync(join(RACINE, 'packages/libs/accuses-de-lecture/etats.ts'), 'utf8');

  it('aucun import : les quatre harnais doivent pouvoir le charger', () => {
    /**
     * Celui du `message-service`, les deux des fronts (`node`, A223/A224) et le
     * `tsconfig` de Metro. *Quand un harnais ne peut pas charger ton code, il te
     * dit où est la frontière : on déplace le code, pas la frontière* (D102).
     */
    expect(source()).not.toMatch(/^import /m);
    expect(source()).not.toMatch(/\brequire\(/);
  });

  it('il n’est pas dans `packages/libs/messaging`, qui porte kafkajs', () => {
    /**
     * Et il ne s'appelle pas « messagerie » : *deux paquets dont les noms se
     * confondent* sont le défaut que D177 vient de corriger.
     */
    expect(() => readFileSync(join(RACINE, 'packages/libs/accuses-de-lecture/etats.ts'))).not.toThrow();
    expect(() => readFileSync(join(RACINE, 'packages/libs/messagerie/etats.ts'))).toThrow();
  });

  it('`ETATS_DEDUITS` ne contient QUE ce que le serveur peut expliquer', () => {
    // Les deux autres sont locaux : un serveur ne sait pas qu'un `POST` a échoué.
    expect([...ETATS_DEDUITS]).toEqual(['envoye', 'distribue', 'lu']);
    expect([...ETATS_DEDUITS]).not.toContain('en-cours');
    expect([...ETATS_DEDUITS]).not.toContain('echec');
  });

  it('et chacun des trois est ATTEIGNABLE depuis les deux seuls champs du contrat', () => {
    /**
     * La preuve que rien d'autre n'est nécessaire : deux marqueurs suffisent à
     * produire les trois états. *Un champ de plus au contrat se justifie par un
     * état qu'on ne sait pas atteindre sans lui* — il n'y en a aucun.
     */
    const atteints = new Set([
      etatDeRemise(mien(), rien),
      etatDeRemise(mien(), { luJusquA: null, distribueJusquA: RECU_A }),
      etatDeRemise(mien(), { luJusquA: LU_A, distribueJusquA: RECU_A }),
    ]);
    expect([...atteints].sort()).toEqual([...ETATS_DEDUITS].sort());
  });
});
