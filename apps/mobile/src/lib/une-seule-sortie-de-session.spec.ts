/**
 * une-seule-sortie-de-session.spec.ts — qu'aucune donnée ne survive au compte (P0)
 * ================================================================================
 * Le défaut a été VU : compte A, déconnexion pour inactivité, connexion avec le
 * compte B, et les données de A toujours à l'écran — sa dernière recherche en
 * particulier.
 *
 * La cause n'était pas un nettoyage absent mais un nettoyage **présent sur une
 * seule des deux sorties**. Ces fiches gardent donc trois choses, et la
 * troisième est la seule qui empêche la récidive :
 *
 * ① le registre fait ce qu'il promet, y compris quand un oubli jette ;
 * ② les DEUX sorties et les DEUX entrées l'appellent ;
 * ③ **tout module à mémoire mutable est inscrit, ou NOMMÉ avec sa raison** —
 *    un module neuf qui oublie de s'inscrire fait rougir la CI.
 *
 * Sans ③, la correction serait juste aujourd'hui et fausse à la neuvième
 * mémoire. *Ce qui empêche la récidive est la structure, pas la mémoire de
 * celui qui corrige* (D105).
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { sansCommentaires } from '@packages/source/sans-commentaires';

import {
  enregistrerUnOubli,
  modulesInscrits,
  nettoyerLaSession,
} from '@/lib/nettoyage-de-session';

const MOBILE = resolve(__dirname, '../..');
const LIB = join(MOBILE, 'src/lib');

const lire = (chemin: string): string => readFileSync(join(MOBILE, chemin), 'utf8');

/** Le code sans ses commentaires : une recherche d'absence ne doit pas trouver
 *  le mot dans la phrase qui explique sa disparition (leçon payée six fois). */

describe('① le registre tient ses promesses', () => {
  it('un oubli inscrit est appelé', async () => {
    let appele = false;
    enregistrerUnOubli('fiche-temoin', () => {
      appele = true;
    });
    const { vides } = await nettoyerLaSession();
    expect(appele).toBe(true);
    expect(vides).toContain('fiche-temoin');
  });

  it('une double inscription ne provoque pas un double oubli', async () => {
    /**
     * Metro recharge les modules à chaud : une inscription dans un tableau
     * s'ajouterait deux fois. *Un nettoyage idempotent par chance n'est pas
     * idempotent* — d'où la `Map` clé par module.
     */
    let compte = 0;
    enregistrerUnOubli('fiche-double', () => {
      compte += 1;
    });
    enregistrerUnOubli('fiche-double', () => {
      compte += 1;
    });
    await nettoyerLaSession();
    expect(compte).toBe(1);
  });

  it('un oubli qui JETTE n’empêche pas les suivants, et il est RAPPORTÉ', async () => {
    /**
     * **La fiche qui compte.** Un `throw` au milieu laisserait la moitié des
     * mémoires pleines — exactement la fuite qu'on répare, et au pire moment
     * pour échouer à moitié en silence.
     */
    enregistrerUnOubli('fiche-qui-jette', () => {
      throw new Error('mémoire récalcitrante');
    });
    let suivantAppele = false;
    enregistrerUnOubli('fiche-apres-celle-qui-jette', () => {
      suivantAppele = true;
    });
    const { vides, echoues } = await nettoyerLaSession();
    expect(suivantAppele).toBe(true);
    expect(echoues).toContain('fiche-qui-jette');
    expect(vides).toContain('fiche-apres-celle-qui-jette');
    // Et l'échec ne se tait pas : un appelant peut le remonter.
    expect(echoues.length).toBeGreaterThan(0);
  });

  it('un oubli ASYNCHRONE est attendu', async () => {
    // Les persistances (trousseau) sont asynchrones : un oubli lancé et non
    // attendu rendrait la main avant d'avoir effacé quoi que ce soit.
    let fini = false;
    enregistrerUnOubli('fiche-async', async () => {
      await Promise.resolve();
      fini = true;
    });
    await nettoyerLaSession();
    expect(fini).toBe(true);
  });

  it('`nettoyerLaSession` ne jette JAMAIS', async () => {
    enregistrerUnOubli('fiche-qui-rejette', () => Promise.reject(new Error('non')));
    await expect(nettoyerLaSession()).resolves.toBeDefined();
  });

  it('le module est PUR : aucun import', () => {
    // A223 — le harnais `testEnvironment: node` doit pouvoir le charger, et le
    // registre ne doit tirer AUCUNE mémoire dans le bundle (c'est l'inverse qui
    // a lieu : les mémoires l'importent).
    expect(sansCommentaires(lire('src/lib/nettoyage-de-session.ts'))).not.toMatch(
      /^\s*import /m
    );
  });
});

describe('② les deux sorties ET les deux entrées nettoient', () => {
  const contexte = () => sansCommentaires(lire('src/lib/session-context.tsx'));

  it('la branche « session perdue » appelle le nettoyage — c’est ELLE qui fuyait', () => {
    /**
     * Elle ne vidait que `clearPublishMemory()` là où `signOut` en vidait six,
     * et c'est par elle que passe la déconnexion pour inactivité : le scénario
     * exact du rapport.
     */
    const code = contexte();
    // On vise l'APPEL, pas l'import : `auxSessionsPerdues` apparaît aux deux
    // endroits, et partir de l'import ferait porter la tranche sur les imports.
    const bloc = code.slice(
      code.lastIndexOf('auxSessionsPerdues('),
      code.indexOf('const adopterLesJetons')
    );
    expect(bloc.length).toBeGreaterThan(100);
    expect(bloc).toContain('nettoyerLaSession()');
    expect(bloc).toContain('desarmerLeVerrou()');
  });

  it('`signOut` appelle le nettoyage', () => {
    const code = contexte();
    /**
     * **Le repère de fin est `useMemo(`, et non `const value`.** Le premier jet
     * utilisait `const value`, qui apparaît DEUX fois dans ce fichier — une
     * fois dans le hook `useSession()`, une fois dans le provider. `indexOf`
     * trouvait la première, la tranche était négative, et la fiche rougissait
     * sur une chaîne vide. *Un repère choisi par sa forme échoue dès que la
     * forme se répète* — et une tranche vide passe tous les `not.toContain`.
     */
    const bloc = code.slice(code.indexOf('const signOut'), code.indexOf('useMemo('));
    expect(bloc.length).toBeGreaterThan(100);
    expect(bloc).toContain('nettoyerLaSession()');
  });

  it('`signIn` nettoie AVANT de se connecter', () => {
    /**
     * Un compte peut remplacer un autre sans déconnexion visible : session
     * morte en réserve, amorçage qui échoue, et la connexion suivante est celle
     * d'un autre membre. Dans ce chemin, aucune des deux sorties n'a tourné.
     * *Le nettoyage appartient au changement d'identité, pas au geste de
     * déconnexion.*
     */
    const code = contexte();
    const bloc = code.slice(code.indexOf('const signIn'), code.indexOf('const signOut'));
    expect(bloc.length).toBeGreaterThan(100);
    expect(bloc.indexOf('nettoyerLaSession()')).toBeGreaterThan(-1);
    // AVANT, pas après : l'ordre est la moitié de la règle.
    expect(bloc.indexOf('nettoyerLaSession()')).toBeLessThan(bloc.indexOf('await login('));
  });

  it('`adopterLesJetons` aussi — deux portes ouvrent la MÊME session', () => {
    const code = contexte();
    const bloc = code.slice(
      code.indexOf('const adopterLesJetons'),
      code.indexOf('const signIn')
    );
    expect(bloc.length).toBeGreaterThan(100);
    expect(bloc.indexOf('nettoyerLaSession()')).toBeLessThan(
      bloc.indexOf('storeSessionTokens(tokens)')
    );
  });

  it('ce fichier n’ÉNUMÈRE plus aucune mémoire', () => {
    /**
     * **C'est le cœur de la correction.** Il importait
     * `oublierTousLesFavoris`, `forgetLastSearch` et `clearPublishMemory`
     * nommément, et la liste était recopiée à deux endroits — donc incomplète à
     * l'un des deux. *Le meilleur garde contre une liste incomplète est
     * l'absence de liste.*
     */
    const code = contexte();
    for (const nomme of [
      'oublierTousLesFavoris',
      'forgetLastSearch',
      'clearPublishMemory',
      'clearBookingDraft',
      'clearSearchDraft',
      'clearPaymentChoice',
    ]) {
      expect(code).not.toContain(nomme);
    }
  });

  it('mais il FORCE le chargement des mémoires, sinon le registre serait vide', () => {
    /**
     * Une mémoire ne s'inscrit qu'à l'évaluation de son module. Sans ces
     * imports à effet de bord, la première déconnexion d'une session où l'écran
     * correspondant n'a jamais été ouvert ne verrait pas cette mémoire. *Une
     * mémoire qui ne s'inscrit qu'après avoir été utilisée laisse une fenêtre
     * où la sortie ne la voit pas.*
     */
    const code = contexte();
    for (const module of MODULES_ATTENDUS) {
      expect(code).toContain(`import '@/lib/${module}'`);
    }
  });

  it('les deux PERSISTANCES hors registre sont traitées dans les DEUX sorties', () => {
    const code = contexte();
    expect(code.match(/desarmerLeVerrou\(\)/g)?.length).toBeGreaterThanOrEqual(2);
    expect(code.match(/oublierLeReglage\(CLE_PROPOSITION_DU_VERROU\)/g)?.length).toBe(2);
  });

  it('le thème et la langue sont la liste FERMÉE de ce qui reste', () => {
    // D147 — ce sont des propriétés de l'APPAREIL, pas de la personne. Les
    // reprendre au visiteur suivant serait un changement qu'il n'a pas demandé.
    const magasins = ['theme-store.ts', 'langue-store.ts'];
    for (const m of magasins) {
      expect(lire(`src/lib/${m}`)).not.toContain('enregistrerUnOubli');
    }
  });
});

/** Les huit mémoires qui portent quelque chose de la personne. */
const MODULES_ATTENDUS = [
  'auth-flow-state',
  'booking-draft',
  'favoris-state',
  'last-search',
  'payment-choice',
  'publish-draft',
  'search-draft',
  'welcome-state',
] as const;

/**
 * Les modules à mémoire mutable qui ne s'inscrivent PAS, avec leur raison.
 * **Une raison est obligatoire et vérifiée** : une exception sans raison est
 * une omission déguisée (A224 lot 5). Et une exception qui nomme un fichier
 * disparu rougit — sinon elle survit à son objet et devient un mensonge.
 */
const EXCEPTIONS: Record<string, string> = {
  'nettoyage-de-session.ts':
    "C'est le registre lui-même : il tient la liste des oublis, il n'en est pas un.",
  'country-name.ts':
    "Un cache d'instances `Intl.DisplayNames`, construit à la demande et indexé par locale. Aucune donnée de compte : deux membres sur le même téléphone y liraient exactement la même chose.",
  'login-code-refus.ts':
    'Deux `Set` bâtis une fois pour toutes à partir de constantes du contrat. Rien ne les mute, et ils ne contiennent que des codes de refus publics.',
  'nom-affiche.ts':
    "Un `Set` de particules (« de », « van », « von »…) bâti une fois pour toutes à partir d'une constante du module. Rien ne le mute, et il ne contient aucune donnée de compte — c'est une table de consultation, pas une mémoire. Ajouté par D172.",
  'choisir-un-rib-pdf.ts':
    "Les références aux modules natifs de sélection et de lecture de fichiers, plus un drapeau de sondage. Ce sont des faits sur l'APPAREIL et sur le bundle, pas sur la personne — même raison que `rib-tokenise.ts`. ⛔ Et le module ne garde JAMAIS le document : il le lit en mémoire, le passe à l'extracteur pur, et rien n'en reste. Ajouté par R78.1.",
  'rib-tokenise.ts':
    "La référence au module natif de Stripe plus un drapeau de sondage. Ce sont des faits sur l'APPAREIL et sur le bundle, pas sur la personne — exactement la même raison que `stripe-sheet.ts`, et le module ne garde JAMAIS l'IBAN : il le passe au SDK et rend un jeton. Ajouté par R77.9.",
  'stripe-sheet.ts':
    "La référence au module natif plus deux drapeaux de chargement (`probed`, `initialised`). Ce sont des faits sur l'APPAREIL et sur le bundle, pas sur la personne ; les remettre à zéro referait sonder le module natif sans aucun gain.",
  'fenetre-sudo.ts':
    "Un `Set` de codes de refus, bâti une fois pour toutes à partir de constantes du module. Rien ne le mute, il ne contient aucune donnée de compte — c'est une table de consultation, comme celle de `login-code-refus.ts`. Ajouté par D200.",
  'haptique.ts':
    "Le dernier état connu du réglage « Vibrations » (`let actives`). C'est un fait sur "
    + "l'APPAREIL et non sur la personne — la préférence est délibérément propre au téléphone "
    + "(D217), donc deux membres qui s'y succèdent y lisent la même chose, comme pour le thème. "
    + "La vider à la déconnexion rallumerait les vibrations de quelqu'un qui les a éteintes, "
    + "jusqu'à la relecture du trousseau. Même raison que `stripe-sheet.ts`. Ajouté par D217.",
  'maintenance-store.ts':
    "L'état de maintenance de la PLATEFORME, signalé par un refus 503 et levé par "
    + "la première écriture qui réussit (R32.5, D293). Ce n'est pas un fait sur la "
    + "personne : deux membres qui se succèdent sur le même téléphone pendant une "
    + "maintenance doivent lire le même bandeau. Le vider à la déconnexion ferait "
    + "disparaître l'explication au moment précis où le suivant va se heurter au "
    + "même refus — et il reviendrait de lui-même à la tentative d'après, donc "
    + "l'effacement ne gagnerait rien et perdrait une information vraie.",
  'publish-sauvegarde.ts':
    "Une file de sérialisation (`let enVol: Promise<void>`) qui empêche deux « Continuer » rapprochés de créer deux brouillons. Elle ne porte aucune donnée — seulement l'enchaînement des appels — et la remettre à zéro pendant une sauvegarde en vol romprait la garantie qu'elle existe pour tenir.",
};

describe('③ aucune mémoire ne reste hors du nettoyage', () => {
  /**
   * **LA FICHE QUI EMPÊCHE LA RÉCIDIVE.** Elle ne mesure pas une couverture : elle
   * répond à « quelle mémoire personne ne vide ? », et c'est cette question-là
   * qui a coûté la fuite. Six mémoires n'étaient vidées par AUCUNE des deux
   * sorties avant ce lot.
   *
   * Le motif admet les génériques (`new Map<string, X>()`), et c'est une
   * correction du premier jet : sans eux, `country-name.ts` passait inaperçu.
   * *Un recensement avec des faux négatifs est pire qu'absent, parce qu'il
   * rassure* — la leçon du détecteur d'A224 lot 5, repayée.
   */
  const MEMOIRE_MUTABLE =
    /^let |^const [a-zA-Zà-ÿ_]+ *(:[^=]*)? *= *new (Map|Set) *(<[^>]*>)? *\(/m;

  const modulesAMemoire = (): string[] =>
    readdirSync(LIB)
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'))
      .filter((f) => MEMOIRE_MUTABLE.test(sansCommentaires(readFileSync(join(LIB, f), 'utf8'))));

  it('le balayage balaye vraiment', () => {
    // Un balayage qui ne balaye rien est vert pour la pire raison (D104).
    expect(modulesAMemoire().length).toBeGreaterThanOrEqual(13);
  });

  it('chaque module à mémoire est INSCRIT, ou NOMMÉ avec sa raison', () => {
    const oublies = modulesAMemoire()
      .filter((f) => !readFileSync(join(LIB, f), 'utf8').includes('enregistrerUnOubli('))
      .filter((f) => !(f in EXCEPTIONS));
    // Si cette liste n'est pas vide : soit le module s'inscrit, soit il entre
    // dans EXCEPTIONS avec sa raison. Les deux sont des décisions ; l'oubli
    // silencieux n'en est pas une.
    expect(oublies).toEqual([]);
  });

  it('les huit mémoires sont inscrites À L’EXÉCUTION, pas seulement dans le texte', async () => {
    /**
     * **La vérification qui vaut.** Les autres lisent le FICHIER ; celle-ci
     * charge réellement les huit modules et demande au registre ce qu'il
     * contient. Un `enregistrerUnOubli` présent dans le texte mais placé dans
     * une fonction jamais appelée passerait la lecture statique et échouerait
     * ici. *Lire le code n'est pas l'exécuter.*
     */
    await Promise.all([
      import('@/lib/auth-flow-state'),
      import('@/lib/booking-draft'),
      import('@/lib/favoris-state'),
      import('@/lib/last-search'),
      import('@/lib/payment-choice'),
      import('@/lib/publish-draft'),
      import('@/lib/search-draft'),
      import('@/lib/welcome-state'),
    ]);
    const inscrits = modulesInscrits();
    for (const attendu of MODULES_ATTENDUS) {
      expect(inscrits).toContain(attendu);
    }
  });

  it('les huit mémoires de la personne sont toutes inscrites (lecture du texte)', () => {
    const inscrits = modulesAMemoire().filter((f) =>
      readFileSync(join(LIB, f), 'utf8').includes('enregistrerUnOubli(')
    );
    for (const attendu of MODULES_ATTENDUS) {
      expect(inscrits).toContain(`${attendu}.ts`);
    }
  });

  it('une exception porte une RAISON, pas un haussement d’épaules', () => {
    for (const raison of Object.values(EXCEPTIONS)) {
      expect(raison.trim().length).toBeGreaterThan(40);
    }
  });

  it('et aucune exception ne nomme un fichier disparu', () => {
    // Une exception qui survit à son objet devient un mensonge silencieux.
    const presents = new Set(readdirSync(LIB));
    for (const nom of Object.keys(EXCEPTIONS)) {
      expect(presents.has(nom)).toBe(true);
    }
  });

  it('`auth-flow-state` vide bien l’adresse e-mail, et les six champs', () => {
    /**
     * Ce fichier n'avait **aucune** fonction d'oubli, et il porte `loginEmail` :
     * l'adresse du compte A survivait au compte B. Les six champs partent.
     */
    const code = sansCommentaires(lire('src/lib/auth-flow-state.ts'));
    const bloc = code.slice(code.indexOf('oublierLeParcoursDAuth'));
    for (const champ of [
      'pendingRegistration',
      'pendingReset',
      'pendingLoginCode',
      'loginPrefill',
      'loginEmail',
      'pendingBookingTripId',
    ]) {
      expect(bloc).toContain(`${champ} = null`);
    }
  });
});

describe('④ le site fait la même chose, et par une seule porte', () => {
  const WEB = resolve(MOBILE, '../user-ui');
  const lireWeb = (c: string): string => readFileSync(join(WEB, c), 'utf8');

  it('la déconnexion vide le cache ENTIER, pas une clé', () => {
    /**
     * `setQueryData(["user"], null)` ne vidait qu'une clé sur dix-huit, et
     * aucune des dix-huit n'est cloisonnée par utilisateur.
     */
    const code = sansCommentaires(
      lireWeb('src/components/layout/header/HeaderUserMenuContent.tsx')
    );
    expect(code).toContain('nettoyerLaSession(queryClient)');
    expect(code).not.toContain('setQueryData(["user"], null)');
  });

  it('la connexion nettoie AVANT d’entrer', () => {
    const code = sansCommentaires(lireWeb('src/components/auth/forms/LoginForm.tsx'));
    expect(code).toContain('nettoyerLaSession(queryClient)');
    expect(code.indexOf('nettoyerLaSession(queryClient)')).toBeLessThan(
      code.indexOf('invalidateQueries({ queryKey: ["user"] })')
    );
  });

  it('les deux fronts gardent les MÊMES choses, et c’est écrit des deux côtés', () => {
    // Thème et langue. Deux produits qui ne gardent pas la même chose d'une
    // session à l'autre sont deux produits différents.
    const regleWeb = lireWeb('src/lib/nettoyage-de-session.ts');
    expect(regleWeb).toMatch(/CLES_CONSERVEES/);
    expect(regleWeb).toMatch(/theme/);
    expect(regleWeb).toMatch(/lang/);
  });
});
