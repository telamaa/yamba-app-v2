/**
 * accuses-natifs.spec.ts — les accusés sur le téléphone (D188)
 * =============================================================
 * **CE QUE CES FICHES GARDENT, par ordre d'importance.**
 *
 * ① **LA CONSTITUTION DU LOT** — quels fils signaler, et surtout lesquels NE PAS
 *    signaler. Trois refus, chacun pour sa raison, et c'est là que le lot peut
 *    se tromper en silence : signaler trop ferait vingt requêtes par minute,
 *    signaler trop peu laisserait l'autre sur « envoyé » pour toujours.
 * ② **LA MÉMOIRE ET SON OUBLI** — sans l'inscription au registre, le compte
 *    suivant hériterait des accusés du précédent (P0 de D170, septième mémoire).
 * ③ **L'ÉCHEC NE CORROMPT PAS LA MÉMOIRE** : un lot perdu repart ; il ne
 *    disparaît pas.
 * ④ **L'INDICATEUR** : sur ma bulle seulement, et le MOT jamais seulement la
 *    teinte.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  apresUnLotAccepte,
  etatDeRemise,
  lotsASignaler,
  type FilASignaler,
} from '@packages/accuses-de-lecture/etats';

import {
  oublierLesAccuses,
  remisesDejaSignalees,
  signalerLaRemise,
} from '@/lib/accuses-en-attente';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const MOBILE = resolve(__dirname, '../..');
const lire = (c: string): string => readFileSync(join(MOBILE, c), 'utf8');

const FIL = '64b00000000000000000f001';
const AUTRE_FIL = '64b00000000000000000f002';

const fil = (extra: Partial<FilASignaler> = {}): FilASignaler => ({
  id: FIL,
  dernierMessage: { creeA: '2026-12-04T12:00:00.000Z', deMoi: false },
  vivant: true,
  ...extra,
});

beforeEach(() => oublierLesAccuses());

describe('① la constitution du lot : trois refus, chacun pour sa raison', () => {
  it('un fil dont l’autre a écrit en dernier est à signaler', () => {
    expect(lotsASignaler([fil()], new Map()).delivered).toEqual([FIL]);
  });

  it('MON propre message ne se « remet » pas à moi-même', () => {
    expect(
      lotsASignaler([fil({ dernierMessage: { creeA: '2026-12-04T12:00:00.000Z', deMoi: true } })], new Map())
        .delivered
    ).toEqual([]);
  });

  it('un fil JAMAIS matérialisé n’a pas d’identifiant à poster (D124)', () => {
    /**
     * Un fil existe dès que le deal atteint l'un des six statuts ; sa ligne en
     * base n'est écrite qu'à la première ouverture. Poster `null` serait un 400.
     */
    expect(lotsASignaler([fil({ id: null })], new Map()).delivered).toEqual([]);
  });

  it('un fil CLOS ou en litige n’est pas signalé — le serveur s’y tait', () => {
    /**
     * `accusesServis` ne sert plus les marqueurs sur un fil en lecture seule
     * (D181). Les écrire ne montrerait rien à personne — *un geste qui ne
     * produit aucun effet visible est un geste à ne pas faire.*
     */
    expect(lotsASignaler([fil({ vivant: false })], new Map()).delivered).toEqual([]);
  });

  it('un fil SANS message n’est pas signalé', () => {
    expect(lotsASignaler([fil({ dernierMessage: null })], new Map()).delivered).toEqual([]);
  });

  it('un instant ILLISIBLE est écarté, pas signalé au hasard', () => {
    // Toute comparaison avec NaN est fausse (défaut `formatExpiresIn`, A224).
    expect(
      lotsASignaler([fil({ dernierMessage: { creeA: 'bientôt', deMoi: false } })], new Map()).delivered
    ).toEqual([]);
  });

  it('un fil DÉJÀ signalé au même instant ne repart pas — la comparaison est STRICTE', () => {
    /**
     * C'est ce qui rend l'appel idempotent : rappelé sans que rien n'ait bougé,
     * il rend un lot vide. Sans cela, vingt requêtes inutiles par minute.
     */
    const deja = new Map([[FIL, '2026-12-04T12:00:00.000Z']]);
    expect(lotsASignaler([fil()], deja).delivered).toEqual([]);
  });

  it('mais un message PLUS RÉCENT le fait repartir', () => {
    const deja = new Map([[FIL, '2026-12-04T11:00:00.000Z']]);
    expect(lotsASignaler([fil()], deja).delivered).toEqual([FIL]);
  });

  it('« lu » n’est JAMAIS constitué depuis la liste — et c’est une décision', () => {
    /**
     * La règle métier du brief dit « lu seulement si réellement affiché,
     * application au premier plan », et elle est tenue par le fil OUVERT
     * (`useFocusEffect` + `AppState`, D117 7A). Le déduire d'une liste
     * reviendrait à dire « lu » pour un fil que personne n'a ouvert.
     */
    expect(lotsASignaler([fil()], new Map()).read).toEqual([]);
  });

  it('plusieurs fils en un seul lot — c’est tout l’objet du groupage', () => {
    const lot = lotsASignaler([fil(), fil({ id: AUTRE_FIL })], new Map());
    expect(lot.delivered).toEqual([FIL, AUTRE_FIL]);
  });
});

describe('② la mémoire : elle n’avance qu’au succès, et elle s’oublie', () => {
  it('un lot ACCEPTÉ avance la mémoire', async () => {
    const poste: unknown[] = [];
    const n = await signalerLaRemise([fil()], async (lot) => {
      poste.push(lot);
      return {};
    });
    expect(n).toBe(1);
    expect(poste).toEqual([{ delivered: [FIL] }]);
    expect(remisesDejaSignalees().get(FIL)).toBe('2026-12-04T12:00:00.000Z');
  });

  it('et le MÊME appel ensuite ne poste plus rien', async () => {
    const appels: unknown[] = [];
    const poster = async (lot: unknown) => {
      appels.push(lot);
      return {};
    };
    await signalerLaRemise([fil()], poster as never);
    await signalerLaRemise([fil()], poster as never);
    expect(appels).toHaveLength(1);
  });

  it('un lot VIDE ne poste rien du tout', async () => {
    let appele = false;
    const n = await signalerLaRemise([fil({ vivant: false })], async () => {
      appele = true;
      return {};
    });
    expect(n).toBe(0);
    expect(appele).toBe(false);
  });

  it('l’oubli vide la mémoire — sinon le compte suivant hérite', () => {
    /**
     * **Le défaut que cette ligne prévient serait SILENCIEUX** : le compte
     * suivant croirait avoir déjà signalé des fils qu'il n'a jamais vus, et
     * n'enverrait donc jamais leur remise. C'est le P0 de D170 rejoué sur une
     * septième mémoire de processus.
     */
    oublierLesAccuses();
    expect([...remisesDejaSignalees().keys()]).toEqual([]);
  });

  it('et l’oubli est DÉCLARÉ au registre, pas seulement exporté', () => {
    const source = sansCommentaires(lire('src/lib/accuses-en-attente.ts'));
    expect(source).toContain("enregistrerUnOubli('accuses-en-attente', oublierLesAccuses)");
  });
});

describe('③ un échec ne corrompt pas la mémoire, et ne crie pas', () => {
  it('un lot refusé n’avance PAS la mémoire : il repartira', async () => {
    const n = await signalerLaRemise([fil()], async () => {
      throw new Error('réseau');
    });
    expect(n).toBe(0);
    expect(remisesDejaSignalees().has(FIL)).toBe(false);
  });

  it('et l’appel suivant le reprend', async () => {
    await signalerLaRemise([fil()], async () => {
      throw new Error('réseau');
    });
    const appels: unknown[] = [];
    await signalerLaRemise([fil()], async (lot) => {
      appels.push(lot);
      return {};
    });
    expect(appels).toEqual([{ delivered: [FIL] }]);
  });

  it('deux battements qui se CHEVAUCHENT ne postent qu’une fois', async () => {
    /**
     * La liste se rafraîchit au focus ET toutes les vingt secondes : une requête
     * lente laisse le temps à la suivante de partir. Sans verrou, les deux
     * calculeraient le même lot depuis la même mémoire.
     */
    let rendreLaMain!: () => void;
    const attente = new Promise<void>((resolve) => {
      rendreLaMain = resolve;
    });
    const appels: unknown[] = [];
    const premier = signalerLaRemise([fil()], async (lot) => {
      appels.push(lot);
      await attente;
      return {};
    });
    const second = await signalerLaRemise([fil()], async (lot) => {
      appels.push(lot);
      return {};
    });
    expect(second).toBe(0);
    rendreLaMain();
    expect(await premier).toBe(1);
    expect(appels).toHaveLength(1);
  });

  it('une sortie de session RELÂCHE le verrou — sinon plus rien ne part jamais', async () => {
    /**
     * *Un verrou qui ne se relâche qu'au succès doit se relâcher aussi à la
     * sortie* : sinon une déconnexion pendant un envoi le laisse armé, et le
     * compte suivant ne signale plus rien.
     */
    const source = sansCommentaires(lire('src/lib/accuses-en-attente.ts'));
    const oubli = source.slice(source.indexOf('export function oublierLesAccuses'));
    expect(oubli).toContain('envoiEnCours = false');
  });

  it('`apresUnLotAccepte` ne MUTE pas la table reçue', () => {
    // L'appelant décide quand l'adopter — et il ne l'adopte qu'au succès.
    const entree = new Map<string, string>();
    apresUnLotAccepte([fil()], [FIL], entree);
    expect([...entree.keys()]).toEqual([]);
  });
});

describe('④ l’indicateur : sur MA bulle, et le mot jamais seulement la teinte', () => {
  const ecran = (): string => sansCommentaires(lire('src/app/conversation/[id].tsx'));

  it('rien sur la bulle de l’autre', () => {
    expect(etatDeRemise({ creeA: '2026-12-04T12:00:00.000Z', deMoi: false }, { luJusquA: null, distribueJusquA: null })).toBeNull();
    expect(ecran()).toContain('etatDeRemise({ creeA: message.creeA, deMoi: mienne }, marqueurs)');
  });

  it('le libellé accessible porte le MOT de l’état', () => {
    /**
     * *Un indicateur qui ne se lit qu'à sa couleur est déjà un défaut
     * d'accessibilité* — et le thème du mobile n'a aucune couleur sémantique à
     * dépenser (D178 2b).
     */
    const s = ecran();
    expect(s).toContain('t(`accuses.etat.${etat}`)');
  });

  it('la teinte de « Lu » vient du design system, jamais d’un littéral', () => {
    const s = ecran();
    const indicateur = s.slice(s.indexOf('function IndicateurDeRemise'), s.indexOf('function EcranCourt'));
    expect(indicateur.length).toBeGreaterThan(200);
    expect(indicateur).toContain('Brand.teal');
    expect(indicateur).toContain('Brand.encreSurMangue');
    expect(indicateur).not.toMatch(/#[0-9a-fA-F]{6}/);
  });

  it('l’union est TOTALE : les cinq états ont une branche', () => {
    /**
     * `en-cours` et `echec` ne peuvent pas survenir sur cet écran (aucune bulle
     * optimiste), mais le repli existe : *une branche manquante rendrait
     * `undefined`, et React n'en dirait rien.*
     */
    const s = ecran();
    const indicateur = s.slice(s.indexOf('function IndicateurDeRemise'), s.indexOf('function EcranCourt'));
    for (const etat of ['envoye', 'distribue', 'lu', 'echec']) {
      expect(indicateur).toContain(etat);
    }
    expect(indicateur).toContain('horloge');
  });

  it('l’icône est nommée par son SENS, et `deux-coches` est une entrée NEUVE', () => {
    /**
     * `coche-double` existait et désignait un **sceau de vérification** :
     * « vérifié » n'est pas « reçu ». *Réemployer une icône parce que son nom
     * ressemble est l'erreur que ce catalogue existe pour empêcher.*
     */
    const catalogue = lire('src/lib/icones.ts');
    expect(catalogue).toContain("'deux-coches'");
    expect(catalogue).toMatch(/'deux-coches':\s*\{[^}]*ionicon: 'checkmark-done'/);
    // Et les deux entrées restent DISTINCTES.
    expect(catalogue).toMatch(/'coche-double':\s*\{[^}]*checkmark\.seal/);
  });

  it('le détail passe par le geste qui existe DÉJÀ — un geste, trois faits', () => {
    /**
     * D173 avait ouvert l'appui long pour l'heure exacte. Les deux lignes de
     * l'accusé s'y ajoutent plutôt que d'inventer un second geste.
     */
    /**
     * **D206 — ON RÉSOUT LE NOM DU GESTE, ON NE LE RECOPIE PLUS.** Cette ligne
     * épinglait `montrerLHeureExacte` ; D206 a renommé le geste en
     * `ouvrirLeMenuDeLaBulle` parce que le signalement l'a rejoint, et la fiche
     * a rougi sur un renommage qui ne change AUCUNE propriété. *On vise un
     * USAGE, jamais une orthographe* — la leçon est dans `instant-relatif`,
     * deux fichiers d'ici, juste au-dessus de la ligne qui la violait aussi.
     */
    const s = ecran();
    const nomDuGeste = /onLongPress=\{(\w+)\}/.exec(s)?.[1];
    expect(nomDuGeste).toBeDefined();
    const debut = s.indexOf(`const ${nomDuGeste}`);
    const alerte = s.slice(debut, s.indexOf('return (', debut));
    expect(alerte.length).toBeGreaterThan(120);
    expect(alerte).toContain("t('accuses.distribueA'");
    expect(alerte).toContain("t('accuses.luA'");
    expect(alerte).toContain("t('heure.exacte'");
    // Un SEUL Alert : pas de second geste.
    expect([...s.matchAll(/Alert\.alert\(/g)].length).toBeLessThanOrEqual(3);
  });
});

describe('⑤ la remise part du battement qui existe, sans requête de plus', () => {
  const liste = (): string => sansCommentaires(lire('src/app/(tabs)/messages.tsx'));

  it('l’écran de liste appelle `signalerLaRemise`', () => {
    expect(liste()).toContain('signalerLaRemise(');
  });

  it('et il n’ajoute AUCUN minuteur — il se greffe sur le sondage existant', () => {
    /**
     * *Ajouter un sondage pour savoir ce qu'un sondage existant dit déjà serait
     * une facture de batterie pour rien* (D117 7A, qui refuse déjà de sonder en
     * arrière-plan).
     */
    const s = liste();
    expect([...s.matchAll(/setInterval\(/g)]).toHaveLength(1);
  });

  it('l’auteur du dernier message est comparé à MON rôle, pas deviné', () => {
    const s = liste();
    expect(s).toContain('fil.dernierMessage.roleAuteur === fil.monRole');
  });

  it('et la vivacité du fil vient du DROIT servi, pas d’un statut recopié', () => {
    // `peutEcrire` est calculé par le serveur (`conversationAccess`) : le
    // recopier ici donnerait deux vérités (motif D112, D180).
    expect(liste()).toContain('vivant: fil.acces.peutEcrire');
  });
});

describe('⑥ les libellés existent dans les DEUX langues', () => {
  const dico = (langue: string) =>
    JSON.parse(lire(`messages/${langue}/messaging.json`)) as Record<string, Record<string, unknown>>;

  it('les deux lignes du détail et les cinq états', () => {
    for (const langue of ['fr', 'en']) {
      const a = dico(langue).accuses as { distribueA: string; luA: string; etat: Record<string, string> };
      expect(a.distribueA).toContain('{heure}');
      expect(a.luA).toContain('{heure}');
      for (const etat of ['en-cours', 'envoye', 'distribue', 'lu', 'echec']) {
        /**
         * **MON PREMIER SEUIL ÉTAIT UN CHIFFRE INVENTÉ.** Il exigeait plus de
         * deux caractères et a rougi sur « Lu » — deux lettres, et le bon mot.
         * *Une borne qu'on n'a pas de raison de poser finit par refuser la bonne
         * réponse.* Ce qui compte ici est qu'un libellé EXISTE et ne soit pas
         * vide ; sa longueur n'est pas une propriété du produit.
         */
        expect(typeof a.etat[etat]).toBe('string');
        expect(a.etat[etat].trim()).not.toBe('');
      }
    }
  });

  it('les clés CALCULÉES existent — l’angle mort que D83 a nommé', () => {
    /**
     * `t(`accuses.etat.${etat}`)` est une clé construite : ni `tsc`, ni le
     * contrôle i18n de la CI (il compare FR et EN entre EUX), ni le harnais
     * (aucun rendu) ne verrait son absence. Le membre lirait le CHEMIN de la
     * clé.
     */
    for (const langue of ['fr', 'en']) {
      const etats = (dico(langue).accuses as { etat: Record<string, string> }).etat;
      expect(Object.keys(etats).sort()).toEqual(
        ['distribue', 'echec', 'en-cours', 'envoye', 'lu'].sort()
      );
    }
  });
});
