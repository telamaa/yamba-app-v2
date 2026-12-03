/**
 * integration-code-connexion.spec.ts — la PLACE du code, et la proposition du verrou (D161)
 * ============================================================================================
 * Ce que ces fiches gardent n'est pas un comportement : c'est une **décision de place**. Et
 * une décision de place se défait en trois semaines si rien ne la tient — quelqu'un
 * « améliorera » le parcours en faisant du code le chemin par défaut, en toute bonne foi,
 * parce que c'est le plus récent.
 *
 *   ① **Le défaut reste le mot de passe** — trois secondes avec un gestionnaire, contre une
 *      trentaine pour un code. *Le défaut d'un parcours doit être le chemin le plus COURT
 *      pour le plus grand nombre, pas le plus récent qu'on vient d'écrire.*
 *   ② **Le code est la première alternative**, et il passe par la MÊME confirmation
 *      d'adresse — celle qui avait été écrite pour lui (« une faute de frappe = un code qui
 *      ne viendrait jamais, en silence »).
 *   ③ **L'instruction du 28/09 a été RÉÉCRITE** dans l'en-tête de l'écran. Une instruction
 *      qu'on décide de ne pas appliquer est un piège pour le prochain lecteur.
 *   ④ **La proposition du verrou se fait une fois**, et son défaut est NON.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  CLE_PROPOSITION_DU_VERROU,
  DEJA_DEMANDE,
  cleDEchecDArmement,
  doitProposerLeVerrou,
  estDejaDemande,
  suiteDUnEchecDArmement,
} from './proposition-du-verrou';

const lire = (chemin: string) => readFileSync(resolve(__dirname, chemin), 'utf8');
const ecranUn = lire('../app/(auth)/login.tsx');
const ecranCode = lire('../app/(auth)/login-code.tsx');
/** La source SANS ses commentaires : ils citent tous « code » et « mot de passe ». */
const code = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

describe('① le défaut reste le mot de passe (D161 0B)', () => {
  it('« Continuer » confirmé mène à l’étape mot de passe, pas au code', () => {
    const corps = /const proceedWithEmail = \(\) => \{[\s\S]*?\n  \};/.exec(code(ecranUn))?.[0] ?? '';
    expect(corps).toContain("router.push('/login-password')");
    expect(corps).not.toContain("router.push('/login-code')");
  });

  it('le bouton principal ouvre la confirmation avec l’intention « mot de passe »', () => {
    expect(code(ecranUn)).toMatch(/label=\{t\('login\.continue'\)\}[\s\S]{0,120}setConfirming\('password'\)/);
  });
});

describe('② le code est la première alternative, derrière la même confirmation', () => {
  it('il ouvre la confirmation, il ne part pas directement', () => {
    // Sans la confirmation, une faute de frappe envoie un code qui ne viendra jamais —
    // en silence, puisque le serveur répond la même chose dans les deux cas.
    expect(code(ecranUn)).toContain("setConfirming('code')");
    const corps = /const demanderUnCode = async \(\) => \{[\s\S]*?\n  \};/.exec(code(ecranUn))?.[0] ?? '';
    expect(corps).toContain('requestLoginCode(normalized)');
    expect(corps).toContain("router.push('/login-code')");
  });

  it('il vient AVANT le mot de passe dans la liste des méthodes', () => {
    const c = code(ecranUn);
    const posCode = c.indexOf("t('loginCode.entry')");
    const posMdp = c.indexOf("t('login.methodPassword')");
    expect(posCode).toBeGreaterThan(0);
    expect(posMdp).toBeGreaterThan(0);
    expect(posCode).toBeLessThan(posMdp);
  });

  it('et il est SANS GESTE tant que l’adresse n’est pas valide', () => {
    // Un bouton qui ne peut mener qu'à un message d'erreur est un bouton qui ment (D100).
    expect(code(ecranUn)).toMatch(/onPressAction=\{emailValid && !codePending \? \(\) => setConfirming\('code'\) : undefined\}/);
  });

  it('la fenêtre de confirmation sert les DEUX destinations', () => {
    expect(code(ecranUn)).toMatch(/confirming === 'code' \? \(\) => void demanderUnCode\(\) : proceedWithEmail/);
  });
});

describe('③ l’instruction du 28/09 a été réécrite, pas laissée à promettre', () => {
  it('l’en-tête dit que la bascule N’A PAS LIEU, et pourquoi', () => {
    // **Première version de cette fiche : `not.toContain('bascule vers le parcours
    // code')` — ROUGE.** L'en-tête CITE l'ancienne instruction pour expliquer qu'on ne
    // l'applique pas, et c'est précisément ce qu'on veut qu'il fasse. *Une assertion
    // NÉGATIVE sur de la prose ne distingue pas une promesse de sa citation* — dixième
    // fois ce mois-ci qu'une fiche vise une orthographe au lieu d'un usage.
    //
    // On vise donc le SENS, et positivement : la raison doit être écrite, avec sa mesure.
    // Le COMPORTEMENT, lui, est gardé par les fiches ① — c'est là qu'il appartient.
    // …et la prose est NORMALISÉE avant d'être cherchée : un commentaire est habillé
    // d'étoiles et coupé en lignes, donc « la bascule n'a pas lieu » y vit sur deux
    // lignes. *Un motif sur de la prose doit ignorer l'habillage, sinon il mesure la
    // largeur des lignes.* (Deuxième piège de la même fiche.)
    const prose = ecranUn.replace(/\n\s*\*\s?/g, ' ');
    expect(prose).toContain('D161');
    expect(prose).toMatch(/la bascule n'a pas lieu/i);
    expect(prose).toMatch(/trois secondes/);
    expect(prose).toMatch(/première alternative/i);
  });

  it('le corps du fichier, lui, ne pousse jamais vers le code depuis « Continuer »', () => {
    // La garde qui compte vraiment : la PROSE peut citer ce qu'elle veut, le CODE non.
    const c = code(ecranUn);
    expect(c).not.toMatch(/proceedWithEmail[\s\S]{0,200}login-code/);
  });
});

describe('④ la proposition du verrou : une fois, et le défaut est NON', () => {
  const apte = { aptitude: 'prete', actif: false, dejaDemande: false };

  it('appareil apte, verrou absent, jamais demandé → on propose', () => {
    expect(doitProposerLeVerrou(apte)).toBe(true);
  });

  it.each([
    ['appareil sans biométrie', { ...apte, aptitude: 'sansBiometrie' }],
    ['appareil incompatible', { ...apte, aptitude: 'incompatible' }],
    ['aptitude inconnue', { ...apte, aptitude: 'wat' }],
    ['verrou déjà posé', { ...apte, actif: true }],
    ['déjà demandé', { ...apte, dejaDemande: true }],
  ])('%s → on ne propose pas', (_cas, etat) => {
    expect(doitProposerLeVerrou(etat)).toBe(false);
  });

  it('le garde de lecture n’accepte QUE la valeur écrite', () => {
    expect(estDejaDemande(DEJA_DEMANDE)).toBe(true);
    for (const v of ['non', '', null, undefined, 1, {}]) expect(estDejaDemande(v)).toBe(false);
  });

  it('la marque est écrite en POSANT la question, pas en lisant la réponse', () => {
    // « Demandé une fois » est un FAIT : un geste biométrique annulé reste une question
    // posée. Écrire la marque sur la réponse ferait reposer la question à chaque refus.
    const corps = /const onVerify = async \(otp: string\) => \{[\s\S]*?\n  \};/.exec(code(ecranCode))?.[0] ?? '';
    expect(corps).toContain('ecrireLeReglage(CLE_PROPOSITION_DU_VERROU, DEJA_DEMANDE)');
    expect(corps).toContain('setProposerLeVerrou(true)');
    // …et la marque précède l'affichage, pas l'inverse.
    expect(corps.indexOf('ecrireLeReglage')).toBeLessThan(corps.indexOf('setProposerLeVerrou(true)'));
  });

  it('les deux gestes referment la parenthèse : aucun cul-de-sac', () => {
    const bloc = /if \(proposerLeVerrou\) \{[\s\S]*?\n  \}/.exec(ecranCode)?.[0] ?? '';
    expect(bloc).toContain('fermerLaParentheseAuth');
    expect((bloc.match(/fermerLaParentheseAuth/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });

  it('la clé de l’appareil dit ce qu’elle retient, et rien d’autre', () => {
    expect(CLE_PROPOSITION_DU_VERROU).toBe('verrou_biometrique_propose');
    // Aucun secret, aucune adresse : un fait de l'appareil.
    expect(CLE_PROPOSITION_DU_VERROU).not.toMatch(/@|token|secret|code/);
  });
});

describe('⑤ un armement qui ÉCHOUE ne se tait pas (défaut trouvé sur un iPhone réel)', () => {
  it('les deux seules suites utiles : réessayer, ou renoncer', () => {
    // L'appareil ne PEUT pas poser le verrou : retenter ne changerait rien, et proposer
    // de réessayer serait mentir une seconde fois.
    expect(suiteDUnEchecDArmement('indisponible')).toBe('abandonner');
    expect(suiteDUnEchecDArmement('sansSentinelle')).toBe('abandonner'); // le cas d'Expo Go
    // Le geste n'a pas abouti : retenter a un sens.
    for (const issue of ['annule', 'echoue', 'bloque']) {
      expect(suiteDUnEchecDArmement(issue)).toBe('reessayer');
    }
  });

  it('une issue INCONNUE laisse la main au membre', () => {
    // Liste fermée du côté « on ne peut rien y faire » : une version future du paquet qui
    // inventerait un mot ne doit pas fermer la porte sur un terme qu'on n'a pas su lire.
    for (const inconnu of ['wat', '', 'nouveau_motif']) {
      expect(suiteDUnEchecDArmement(inconnu)).toBe('reessayer');
    }
  });

  it('la clé du message est calculée à partir de la suite, pas de l’issue brute', () => {
    expect(cleDEchecDArmement('sansSentinelle')).toBe('loginCode.verrou.echecs.abandonner');
    expect(cleDEchecDArmement('annule')).toBe('loginCode.verrou.echecs.reessayer');
    // Jamais l'identifiant technique dans la clé : ce serait le défaut D83 déplacé.
    expect(cleDEchecDArmement('sansSentinelle')).not.toContain('sansSentinelle');
  });

  it('l’écran LIT l’issue et RESTE : il ne referme plus en silence', () => {
    // La première version refermait dans un `.finally()` sans regarder ce qu'`armer()`
    // avait rendu — le membre repartait en croyant le verrou posé.
    const bloc = /if \(proposerLeVerrou\) \{[\s\S]*?\n  \}/.exec(ecranCode)?.[0] ?? '';
    expect(bloc).toContain('if (issue === null)');
    expect(bloc).toContain('setEchec(issue)');
    // Le `.finally()` ne referme plus rien : il ne fait que rendre le bouton.
    expect(bloc).toMatch(/\.finally\(\(\) => setArmement\(false\)\)/);
  });

  it('et quand retenter ne sert à rien, le bouton d’action DISPARAÎT', () => {
    const bloc = /if \(proposerLeVerrou\) \{[\s\S]*?\n  \}/.exec(ecranCode)?.[0] ?? '';
    expect(bloc).toContain("suiteDUnEchecDArmement(echec) === 'reessayer'");
    // …mais la sortie, elle, reste TOUJOURS là : aucun cul-de-sac, quel que soit l'échec.
    expect(bloc).toContain("t('loginCode.verrou.plusTard')");
  });

  it('les deux messages existent dans les DEUX langues', () => {
    for (const locale of ['fr', 'en']) {
      const dico = JSON.parse(readFileSync(resolve(__dirname, `../../messages/${locale}/auth.json`), 'utf8'));
      for (const suite of ['reessayer', 'abandonner']) {
        const phrase = dico.loginCode?.verrou?.echecs?.[suite];
        expect({ locale, suite, type: typeof phrase }).toEqual({ locale, suite, type: 'string' });
        expect(String(phrase)).not.toMatch(/[A-Z_]{6,}/); // aucun identifiant technique
      }
      expect(typeof dico.loginCode?.verrou?.reessayer).toBe('string');
    }
  });
});

describe('la décision reste PURE : elle ne touche ni trousseau ni capteur', () => {
  it('`proposition-du-verrou.ts` n’importe rien', () => {
    const source = lire('./proposition-du-verrou.ts');
    const sansCommentaires = code(source);
    expect(sansCommentaires).not.toMatch(/^import /m);
    expect(sansCommentaires).not.toMatch(/expo-secure-store|SecureStore|LocalAuthentication/);
  });
});
