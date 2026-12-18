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
 *   ② **Le code part de l'écran 1 et VALIDE au geste.** « Continuer » et sa fenêtre de
 *      confirmation ont disparu : ils menaient au même écran que le bouton nommé deux
 *      lignes plus bas. La vérification d'adresse, elle, a déménagé à l'écran de saisie du
 *      code — *on vérifie pendant l'attente au lieu d'avant l'envoi.*
 *   ③ **Le champ porte un LABEL**, le même que l'inscription, et le trousseau iOS
 *      reconnaît l'identifiant.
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
import { sansCommentaires } from '@packages/source/sans-commentaires';

const lire = (chemin: string) => readFileSync(resolve(__dirname, chemin), 'utf8');
const ecranUn = lire('../app/(auth)/login.tsx');
const ecranCode = lire('../app/(auth)/login-code.tsx');
/** La source SANS ses commentaires : ils citent tous « code » et « mot de passe ». */

describe('① le défaut reste le mot de passe, et il est NOMMÉ (D161 0B)', () => {
  it('la porte principale est le mot de passe, et elle mène là', () => {
    const corps = /const ouvrirLeMotDePasse = \(\) => \{[\s\S]*?\n  \};/.exec(sansCommentaires(ecranUn))?.[0] ?? '';
    expect(corps).toContain("router.push('/login-password')");
    expect(corps).not.toContain("router.push('/login-code')");
  });

  it('elle est le bouton PLEIN, et le code son alternative', () => {
    /**
     * La hiérarchie n'est pas un goût : D161 0B a chiffré trois secondes pour un mot de
     * passe rempli par le gestionnaire contre une trentaine pour un code e-mail. Le plein
     * (`AuthCta`) porte donc le mot de passe, le contour (`MethodButton`) porte le code.
     */
    const c = sansCommentaires(ecranUn);
    expect(c).toMatch(/<AuthCta label=\{t\('login\.methodPassword'\)\}/);
    expect(c).toMatch(/<MethodButton[\s\S]{0,200}t\('loginCode\.entry'\)/);
  });

  it('« Continuer » et sa fenêtre de confirmation n’existent plus', () => {
    /**
     * **Ce que ces fiches gardaient, et pourquoi elles ont changé de camp.** Elles
     * épinglaient un bouton « Continuer » qui ouvrait une confirmation puis menait au mot
     * de passe — la MÊME destination que le bouton nommé deux lignes plus bas, lui sans
     * confirmation. *Un parcours qui propose deux fois la même porte fait douter de la
     * différence entre les deux.*
     *
     * La confirmation avait pourtant une raison réelle, et elle n'est pas perdue : elle a
     * déménagé à l'écran de SAISIE du code, qui affiche l'adresse avec sa sortie. *On
     * vérifie pendant l'attente au lieu d'avant l'envoi* — même protection, un geste de
     * moins. Le garde ci-dessous tient ce déménagement, pas seulement la suppression.
     */
    const c = sansCommentaires(ecranUn);
    for (const disparu of ['setConfirming', 'confirming', 'proceedWithEmail', 'openPasswordMethod', "t('login.continue')"]) {
      expect(c).not.toContain(disparu);
    }
    // Le garde-fou a un NOUVEAU domicile : l'adresse est à l'écran du code.
    expect(sansCommentaires(ecranCode)).toMatch(/email/);
  });
});

describe('② le code part de l’écran 1, et il VALIDE au geste', () => {
  it('il demande le code et va à la saisie, sans détour', () => {
    const corps = /const demanderUnCode = async \(\) => \{[\s\S]*?\n  \};/.exec(sansCommentaires(ecranUn))?.[0] ?? '';
    expect(corps).toContain('requestLoginCode(normalized)');
    expect(corps).toContain("router.push('/login-code')");
    expect(corps).toContain('adresseUtilisable()');
  });

  it('une adresse vide ou invalide ne navigue pas : elle PARLE et rend le focus', () => {
    /**
     * Les deux portes étaient GRISÉES tant que l'adresse n'était pas valide — ce qui
     * respectait la doctrine « un bouton qui ne peut mener qu'à une erreur est un bouton
     * qui ment » (D100), mais laissait chercher POURQUOI. *Un bouton éteint ne dit pas
     * pourquoi ; un message dit.* Elles sont donc actives et valident au geste.
     */
    const corps = /const adresseUtilisable = \(\): boolean => \{[\s\S]*?\n  \};/.exec(sansCommentaires(ecranUn))?.[0] ?? '';
    expect(corps).toContain('setErreurEmail');
    expect(corps).toContain('emailRef.current?.focus()');
    expect(corps).toContain('return false');
    // Et les deux portes l'appellent AVANT de naviguer.
    const c = sansCommentaires(ecranUn);
    expect(c).not.toMatch(/disabled=\{!emailValid\}/);
    expect(c).toContain('{erreurEmail !== null ? <AuthError');
  });

  it('le mot de passe vient AVANT le code, et les deux avant le social', () => {
    const c = sansCommentaires(ecranUn);
    const posMdp = c.indexOf("t('login.methodPassword')");
    const posCode = c.indexOf("t('loginCode.entry')");
    const posSocial = c.indexOf('fournisseursDe(PLATEFORME)');
    expect(posMdp).toBeGreaterThan(0);
    expect(posCode).toBeGreaterThan(posMdp);
    expect(posSocial).toBeGreaterThan(posCode);
    // Et le séparateur « ou » tombe ENTRE les portes e-mail et le social : c'est lui qui
    // dit l'exclusivité. *Le coller au champ ferait croire que l'adresse sert au social.*
    const posOu = c.indexOf("<AuthDivider label={t('common.or')} />");
    expect(posOu).toBeGreaterThan(posCode);
    expect(posOu).toBeLessThan(posSocial);
  });
});

describe('③ le champ e-mail porte un LABEL, comme l’inscription', () => {
  it('même composant, même clé, même texte que l’écran d’inscription', () => {
    /**
     * L'écran se contentait d'un placeholder. *Un placeholder disparaît au premier
     * caractère : ce n'est pas un label, c'est un indice.* La clé existait déjà et
     * l'inscription l'affichait — seul le rendu manquait ici.
     */
    const c = sansCommentaires(ecranUn);
    expect(c).toContain("<FieldLabel>{t('login.emailLabel')}</FieldLabel>");
    const inscription = sansCommentaires(lire('../app/(auth)/register.tsx'));
    expect(inscription).toContain("<FieldLabel>{t('login.emailLabel')}</FieldLabel>");
  });

  it('et le trousseau iOS reconnaît l’identifiant', () => {
    /**
     * **Cette fiche a été fausse pendant un lot, et elle était verte.** Le lot 1 avait
     * posé `textContentType="emailAddress"` : juste en apparence (c'est bien une adresse),
     * inopérant en fond. *`emailAddress` annonce « une adresse à saisir » ; `username`
     * annonce « l'IDENTIFIANT d'un compte »* — et seul le second fait APPARIER l'adresse
     * au mot de passe par le trousseau, donc fait marcher le remplissage automatique et
     * la proposition d'enregistrement.
     *
     * La leçon vaut au-delà d'ici : *un attribut posé n'est pas un attribut juste*, et une
     * fiche qui vérifie la présence sans vérifier la VALEUR passe à côté.
     */
    const s = sansCommentaires(ecranUn);
    expect(s).toContain('textContentType="username"');
    expect(s).toContain('autoComplete="username"');
    expect(s).not.toContain('textContentType="emailAddress"');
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
    const corps = /const onVerify = async \(otp: string\) => \{[\s\S]*?\n  \};/.exec(sansCommentaires(ecranCode))?.[0] ?? '';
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
    const nu = sansCommentaires(source);
    expect(nu).not.toMatch(/^import /m);
    expect(nu).not.toMatch(/expo-secure-store|SecureStore|LocalAuthentication/);
  });
});
