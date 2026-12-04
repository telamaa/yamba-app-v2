/**
 * retraits-en-attente.spec.ts — la fenêtre d'annulation, ÉPROUVÉE (D175)
 * =======================================================================
 * **CE QUI CHANGE PAR RAPPORT AUX DEUX LOTS PRÉCÉDENTS, et c'est l'intérêt du
 * déménagement.** D171 et D174 ont gardé leur mécanisme par des fiches qui
 * LISAIENT le code de l'écran (`toContain('setRetires(')`,
 * `toContain('FENETRE_DANNULATION_MS')`). Ces fiches étaient vertes pendant que
 * deux écritures sur trois se perdaient : *une fiche qui lit du texte vérifie
 * qu'on a écrit ce qu'on voulait écrire, jamais que cela fonctionne.*
 *
 * La règle vivant désormais hors de React, elle s'ÉPROUVE : on programme de
 * vrais retraits, on avance une horloge, et on compte les appels. C'est la
 * doctrine A223 prise au mot — *le jour où un écran portera une règle qu'on
 * veut tester, c'est la règle qu'il faudra sortir.*
 *
 * Les trois défauts que ces fiches tiennent, et qu'aucune lecture de code
 * n'aurait trouvés :
 * ① deux retraits dans la même fenêtre, et le premier n'était jamais écrit ;
 * ② quitter l'écran annulait une écriture demandée ;
 * ③ le masque local survivait au succès, rendant invisible un Voyageur
 *    dé-suivi puis suivi à nouveau.
 */
import {
  BORNE_MATERIAL_MAX_MS,
  BORNE_MATERIAL_MIN_MS,
  FENETRE_DANNULATION_MS,
  cleDuDernier,
  delaiRestantMs,
  echus,
  type RetraitEnAttente,
} from '@/lib/retrait-annulable';
import { modulesInscrits } from '@/lib/nettoyage-de-session';
import {
  annulerLeDernierRetrait,
  confirmerLesRetraits,
  estRetire,
  idEnAttente,
  oublierTousLesRetraits,
  programmerUnRetrait,
  versionDesRetraits,
  subscribeRetraits,
} from '@/lib/retraits-en-attente';

/** Un rappel qui note ses appels — et qui peut refuser. */
function rappel(options: { refuse?: boolean } = {}) {
  const appels: number[] = [];
  const fn = async () => {
    appels.push(Date.now());
    if (options.refuse === true) throw new Error('le serveur refuse');
  };
  return { appels, fn };
}

beforeEach(() => {
  jest.useFakeTimers();
  oublierTousLesRetraits();
});

afterEach(() => {
  oublierTousLesRetraits();
  jest.useRealTimers();
});

describe('① le geste masque, et n’écrit RIEN', () => {
  it('l’élément est retiré de l’écran immédiatement', () => {
    const { appels, fn } = rappel();
    programmerUnRetrait('souhait', 'a1', fn);
    expect(estRetire('souhait', 'a1')).toBe(true);
    expect(appels).toHaveLength(0);
  });

  it('rien ne part avant la toute dernière milliseconde de la fenêtre', async () => {
    const { appels, fn } = rappel();
    programmerUnRetrait('souhait', 'a1', fn);
    await jest.advanceTimersByTimeAsync(FENETRE_DANNULATION_MS - 1);
    expect(appels).toHaveLength(0);
    await jest.advanceTimersByTimeAsync(1);
    expect(appels).toHaveLength(1);
  });

  it('la durée employée est celle de la RÈGLE, et elle tient dans les bornes de Material', () => {
    // La fenêtre ne se redécide pas ici : on vérifie qu'elle vient du module
    // pur, celui qui porte sa justification.
    expect(FENETRE_DANNULATION_MS).toBeGreaterThanOrEqual(BORNE_MATERIAL_MIN_MS);
    expect(FENETRE_DANNULATION_MS).toBeLessThanOrEqual(BORNE_MATERIAL_MAX_MS);
  });
});

describe('② DEUX retraits dans la même fenêtre — le défaut qui perdait le premier', () => {
  it('les deux écritures partent, chacune à sa propre échéance', async () => {
    const un = rappel();
    const deux = rappel();
    programmerUnRetrait('souhait', 'a1', un.fn);
    await jest.advanceTimersByTimeAsync(3_000);
    programmerUnRetrait('souhait', 'a2', deux.fn);

    // À 8 s après le PREMIER geste : le premier est parti, le second attend.
    await jest.advanceTimersByTimeAsync(FENETRE_DANNULATION_MS - 3_000);
    expect(un.appels).toHaveLength(1);
    expect(deux.appels).toHaveLength(0);

    // Puis la fenêtre du second se referme à son tour.
    await jest.advanceTimersByTimeAsync(3_000);
    expect(deux.appels).toHaveLength(1);
  });

  it('le bandeau parle du DERNIER retrait, et le premier reste masqué', async () => {
    const un = rappel();
    const deux = rappel();
    programmerUnRetrait('souhait', 'a1', un.fn);
    programmerUnRetrait('souhait', 'a2', deux.fn);
    expect(idEnAttente('souhait')).toBe('a2');
    expect(estRetire('souhait', 'a1')).toBe(true);
    await jest.advanceTimersByTimeAsync(FENETRE_DANNULATION_MS);
  });

  it('annuler ne défait QUE le dernier', async () => {
    const un = rappel();
    const deux = rappel();
    programmerUnRetrait('souhait', 'a1', un.fn);
    programmerUnRetrait('souhait', 'a2', deux.fn);

    annulerLeDernierRetrait('souhait');
    expect(estRetire('souhait', 'a2')).toBe(false);
    expect(estRetire('souhait', 'a1')).toBe(true);
    // Le bandeau se reporte sur le retrait encore ouvert : il en reste un.
    expect(idEnAttente('souhait')).toBe('a1');

    await jest.advanceTimersByTimeAsync(FENETRE_DANNULATION_MS);
    expect(deux.appels).toHaveLength(0);
    expect(un.appels).toHaveLength(1);
  });
});

describe('③ l’annulation est gratuite, et définitive une fois la fenêtre fermée', () => {
  it('annuler n’appelle aucun serveur, ni avant ni après l’échéance', async () => {
    const { appels, fn } = rappel();
    programmerUnRetrait('voyageur', 'thomas', fn);
    annulerLeDernierRetrait('voyageur');
    await jest.advanceTimersByTimeAsync(FENETRE_DANNULATION_MS * 3);
    expect(appels).toHaveLength(0);
    expect(estRetire('voyageur', 'thomas')).toBe(false);
  });

  it('un retrait déjà confirmé n’est PLUS annulable, et le bandeau ne le propose plus', async () => {
    const { appels, fn } = rappel();
    programmerUnRetrait('voyageur', 'thomas', fn);
    await jest.advanceTimersByTimeAsync(FENETRE_DANNULATION_MS);
    expect(appels).toHaveLength(1);
    expect(idEnAttente('voyageur')).toBeNull();

    // Et une annulation tardive ne ressuscite rien : elle ne trouve plus rien.
    annulerLeDernierRetrait('voyageur');
    expect(appels).toHaveLength(1);
  });

  it('un double appui n’ouvre pas deux fenêtres pour un seul geste', async () => {
    const { appels, fn } = rappel();
    programmerUnRetrait('souhait', 'a1', fn);
    programmerUnRetrait('souhait', 'a1', fn);
    await jest.advanceTimersByTimeAsync(FENETRE_DANNULATION_MS);
    expect(appels).toHaveLength(1);
  });
});

describe('④ quitter l’écran CONFIRME — le défaut qui perdait l’écriture', () => {
  it('le vidage écrit tout ce qui attend, sans attendre les échéances', async () => {
    const un = rappel();
    const deux = rappel();
    programmerUnRetrait('souhait', 'a1', un.fn);
    programmerUnRetrait('souhait', 'a2', deux.fn);

    confirmerLesRetraits('souhait');
    await Promise.resolve();
    expect(un.appels).toHaveLength(1);
    expect(deux.appels).toHaveLength(1);
  });

  it('et il ne réveille aucune minuterie ensuite', async () => {
    const { appels, fn } = rappel();
    programmerUnRetrait('souhait', 'a1', fn);
    confirmerLesRetraits('souhait');
    await jest.advanceTimersByTimeAsync(FENETRE_DANNULATION_MS * 2);
    // Un seul appel : le minuteur a été DÉSARMÉ, pas seulement oublié.
    expect(appels).toHaveLength(1);
  });

  it('un vidage ne touche pas l’autre domaine', async () => {
    const souhait = rappel();
    const voyageur = rappel();
    programmerUnRetrait('souhait', 'a1', souhait.fn);
    programmerUnRetrait('voyageur', 'thomas', voyageur.fn);

    confirmerLesRetraits('souhait');
    await Promise.resolve();
    expect(souhait.appels).toHaveLength(1);
    expect(voyageur.appels).toHaveLength(0);
    expect(idEnAttente('voyageur')).toBe('thomas');

    await jest.advanceTimersByTimeAsync(FENETRE_DANNULATION_MS);
  });
});

describe('⑤ après l’écriture, le masque s’efface — le défaut qui rendait invisible', () => {
  it('un succès libère la clé : un Voyageur dé-suivi puis suivi à nouveau réapparaît', async () => {
    const { fn } = rappel();
    programmerUnRetrait('voyageur', 'thomas', fn);
    await jest.advanceTimersByTimeAsync(FENETRE_DANNULATION_MS);
    // Sans cela, la liste cacherait « thomas » jusqu'au redémarrage de l'app —
    // y compris après l'avoir suivi de nouveau depuis son profil.
    expect(estRetire('voyageur', 'thomas')).toBe(false);
  });

  it('un refus du serveur fait REVENIR l’élément', async () => {
    const { appels, fn } = rappel({ refuse: true });
    programmerUnRetrait('souhait', 'a1', fn);
    await jest.advanceTimersByTimeAsync(FENETRE_DANNULATION_MS);
    expect(appels).toHaveLength(1);
    expect(estRetire('souhait', 'a1')).toBe(false);
  });

  it('le masque tient PENDANT l’aller-retour, et pas une milliseconde de moins', async () => {
    /**
     * C'est la raison d'être de la mémoire de processus : la liste à l'écran est
     * encore l'ancienne quand l'écriture part. Effacer la clé trop tôt ferait
     * réapparaître la carte le temps de l'appel.
     */
    /**
     * **`let … !:` et non `| null = null`, et c'est la CI qui l'a dit.** Avec
     * l'initialisation à `null`, TypeScript analyse le flux de contrôle sans
     * savoir que l'exécuteur de la promesse a déjà tourné : il réduit le type à
     * `never` et refuse l'appel (`TS2349`). Jest, lui, passait — *le harnais
     * éprouve le comportement, pas le typage*, et c'est toute la raison d'être
     * du contrôle « TypeScript (fiches de test) ».
     */
    let rendreLaMain!: () => void;
    const enVol = new Promise<void>((resolve) => {
      rendreLaMain = resolve;
    });
    programmerUnRetrait('souhait', 'a1', async () => {
      await enVol;
    });

    await jest.advanceTimersByTimeAsync(FENETRE_DANNULATION_MS);
    // L'écriture est partie, le bandeau n'est plus proposé…
    expect(idEnAttente('souhait')).toBeNull();
    // … mais l'élément reste masqué.
    expect(estRetire('souhait', 'a1')).toBe(true);

    rendreLaMain();
    await enVol;
    await Promise.resolve();
    expect(estRetire('souhait', 'a1')).toBe(false);
  });
});

describe('⑥ les abonnés, et la sortie de session', () => {
  it('chaque écriture prévient les abonnés et fait avancer la version', () => {
    const vues: number[] = [];
    const desabonner = subscribeRetraits(() => vues.push(versionDesRetraits()));
    const depart = versionDesRetraits();

    programmerUnRetrait('souhait', 'a1', rappel().fn);
    annulerLeDernierRetrait('souhait');

    expect(vues).toHaveLength(2);
    expect(versionDesRetraits()).toBeGreaterThan(depart);
    desabonner();

    // Désabonné : plus rien ne lui est dit.
    programmerUnRetrait('souhait', 'a2', rappel().fn);
    expect(vues).toHaveLength(2);
    oublierTousLesRetraits();
  });

  it('une écriture SANS changement ne réveille personne', () => {
    programmerUnRetrait('souhait', 'a1', rappel().fn);
    const avant = versionDesRetraits();
    // Même clé : la fenêtre ne se rouvre pas, donc rien n'a changé.
    programmerUnRetrait('souhait', 'a1', rappel().fn);
    expect(versionDesRetraits()).toBe(avant);
  });

  it('la déconnexion OUBLIE sans écrire, et le module est inscrit au registre', async () => {
    /**
     * *Oublier et non confirmer* : `signOut` révoque le jeton AVANT d'appeler le
     * registre de nettoyage, donc une confirmation répondrait 401. Le sens de
     * l'échec est le bon — l'alerte survit, le membre la retire à nouveau.
     */
    expect(modulesInscrits()).toContain('retraits-en-attente');

    const { appels, fn } = rappel();
    programmerUnRetrait('souhait', 'a1', fn);
    oublierTousLesRetraits();
    await jest.advanceTimersByTimeAsync(FENETRE_DANNULATION_MS * 2);
    expect(appels).toHaveLength(0);
    expect(estRetire('souhait', 'a1')).toBe(false);
  });
});

describe('⑦ les décisions pures, éprouvées sans horloge', () => {
  const att = (cle: string, posteA: number): RetraitEnAttente => ({ cle, posteA });

  it('`cleDuDernier` rend le dernier, et `null` sur une file vide', () => {
    expect(cleDuDernier([])).toBeNull();
    expect(cleDuDernier([att('a', 0), att('b', 1)])).toBe('b');
  });

  it('`echus` ne rend que ceux dont la fenêtre est FERMÉE, bornes comprises', () => {
    const maintenant = 10_000;
    const liste = [
      att('juste-echu', maintenant - FENETRE_DANNULATION_MS),
      att('encore-ouvert', maintenant - FENETRE_DANNULATION_MS + 1),
      att('tout-neuf', maintenant),
    ];
    expect(echus(liste, maintenant)).toEqual(['juste-echu']);
  });

  it('`delaiRestantMs` ne rend JAMAIS un nombre négatif', () => {
    const maintenant = 10_000;
    expect(delaiRestantMs(att('a', maintenant), maintenant)).toBe(FENETRE_DANNULATION_MS);
    expect(delaiRestantMs(att('a', maintenant - 3_000), maintenant)).toBe(
      FENETRE_DANNULATION_MS - 3_000
    );
    // Déjà échu (veille prolongée, horloge ajustée) : zéro, donc « tout de
    // suite », et non un délai négatif qu'on hériterait de `setTimeout`.
    expect(delaiRestantMs(att('a', maintenant - FENETRE_DANNULATION_MS * 2), maintenant)).toBe(0);
  });

  it('et il est BORNÉ par la fenêtre, même pour un geste daté du futur', () => {
    /**
     * Une horloge qui recule (synchronisation réseau, fuseau changé en vol)
     * donnerait un `posteA` dans le futur et une attente plus longue que la
     * fenêtre annoncée. *Une borne qu'on n'écrit pas est une borne qu'on
     * découvre en production.*
     */
    const maintenant = 10_000;
    expect(delaiRestantMs(att('a', maintenant + 60_000), maintenant)).toBe(
      FENETRE_DANNULATION_MS
    );
  });
});
