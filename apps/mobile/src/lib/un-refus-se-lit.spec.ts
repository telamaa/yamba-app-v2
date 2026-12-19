/**
 * un-refus-se-lit.spec.ts — la fenêtre sudo dit ce qui s'est passé (D200)
 * ========================================================================
 * **« JE SAISIS LE CODE MAIS RIEN NE SE PASSE. »**
 *
 * Deux défauts se superposaient sur cet écran, et le signalement les
 * confondait — à raison, puisqu'ils donnent le même écran muet.
 *
 * ① **Le serveur refusait avant de regarder le code** : `currentMemberJti` ne
 *    lisait la session que dans un cookie que le téléphone n'envoie pas
 *    (A201 : Bearer). Corrigé côté serveur, gardé par
 *    `apps/auth-service/src/utils/la-session-par-deux-canaux.spec.ts`.
 *
 * ② **L'écran avalait tous les refus** dans un `catch` muet et affichait une
 *    seule phrase — « Impossible d'ouvrir le formulaire » — pour un code faux,
 *    un code expiré, une saisie bloquée et une session introuvable. Son titre
 *    annonçait la DESTINATION (« Voir mon compte et mes virements ») au lieu
 *    de la demande, son bouton disait « Actualiser » au lieu de « Valider »,
 *    et un code expiré n'avait aucun moyen d'être remplacé.
 *
 * *Un formulaire qui ne nomme ni ce qu'il attend ni ce qu'il fera du geste se
 * lit comme un écran qui ne répond pas.*
 *
 * Et les bonnes phrases existaient **à côté**, dans `auth.otp.errors`, servies
 * aux cinq parcours d'auth depuis D97 : *une source de vérité que l'on
 * n'importe pas est un commentaire* (D110).
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  CLES_ATTENDUES,
  CODE_QUI_OUVRE,
  LONGUEUR_DU_CODE,
  codeEnvoyable,
  ouvreLaFenetre,
  suiteDuGeste,
  CLE_GENERIQUE,
  CLE_RESEAU,
  CLE_SESSION_PERDUE,
  cleDuRefus,
  estSansIssue,
  proposerUnNouveauCode,
  REFUS_DENVOI,
  REFUS_DE_SAISIE,
  SESSION_PERDUE,
} from '@/lib/fenetre-sudo';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const RACINE = resolve(__dirname, '../../../..');
const lire = (chemin: string): string => readFileSync(join(RACINE, chemin), 'utf8');

const ECRAN = 'apps/mobile/src/app/versements.tsx';

/** Une valeur au bout d'un chemin pointé, ou `undefined`. */
const au = (objet: unknown, chemin: string): unknown =>
  chemin.split('.').reduce<unknown>((n, c) => (typeof n === 'object' && n !== null ? (n as Record<string, unknown>)[c] : undefined), objet);

const dico = (langue: 'fr' | 'en', espace: string): unknown =>
  JSON.parse(lire(`apps/mobile/messages/${langue}/${espace}.json`));

/* ───────────────── ① chaque refus a sa phrase, et une seule ──────────────── */

describe('① un refus désigne une clé, jamais un code brut', () => {
  it.each(REFUS_DE_SAISIE)('« %s » se dit avec les mots de l’auth', (code) => {
    expect(cleDuRefus(code)).toBe(`otp.errors.${code}`);
  });

  it.each(REFUS_DENVOI)('« %s » aussi — l’envoi refuse pour ses propres raisons', (code) => {
    expect(cleDuRefus(code)).toBe(`otp.errors.${code}`);
  });

  it('la session introuvable ne se range PAS sous les erreurs de code', () => {
    /**
     * Elle ne dit rien du code, et l'y mettre ferait chercher une faute de
     * frappe là où il faut se reconnecter. *Un message rangé au mauvais
     * endroit envoie corriger ce qui n'est pas en cause.*
     */
    expect(cleDuRefus(SESSION_PERDUE)).toBe(CLE_SESSION_PERDUE);
    expect(estSansIssue(SESSION_PERDUE)).toBe(true);
    expect(estSansIssue('OTP_INCORRECT')).toBe(false);
  });

  it('un code INCONNU retombe sur le générique, jamais sur lui-même', () => {
    // D83 : `SUDO_REQUIRED` sous les yeux d'un Voyageur est un identifiant
    // technique, pas une phrase.
    for (const inconnu of ['SUDO_REQUIRED', 'KABOOM', '', null, undefined]) {
      expect(cleDuRefus(inconnu)).toBe(CLE_GENERIQUE);
    }
  });

  it('rien n’est parti du tout : c’est le réseau, pas un refus', () => {
    // *Dire « code incorrect » à quelqu'un qui n'a pas de réseau lui fait
    // retaper un code juste.*
    expect(cleDuRefus(null, true)).toBe(CLE_RESEAU);
    expect(cleDuRefus('OTP_INCORRECT', true)).toBe(CLE_RESEAU);
  });

  it('seuls les refus SANS RETOUR proposent un nouveau code', () => {
    /**
     * Un code expiré ou annulé ne redeviendra jamais bon : laisser le membre
     * le retaper est une impasse déguisée en formulaire (D158). Un code
     * simplement faux, lui, se retape.
     */
    expect(proposerUnNouveauCode('OTP_EXPIRED')).toBe(true);
    expect(proposerUnNouveauCode('OTP_INVALIDATED')).toBe(true);
    expect(proposerUnNouveauCode('OTP_INCORRECT')).toBe(false);
    expect(proposerUnNouveauCode('OTP_LOCKED')).toBe(false);
    expect(proposerUnNouveauCode(null)).toBe(false);
  });
});

/* ──────────── ② les clés CALCULÉES existent dans les DEUX langues ─────────── */

describe('② aucune clé calculée ne manque à un dictionnaire', () => {
  it.each(['fr', 'en'] as const)('les douze clés sont servies en %s', (langue) => {
    /**
     * **L'angle mort de D83** : `t(\`otp.errors.${code}\`)` se type toujours,
     * le miroir FR/EN de la CI compare les deux langues ENTRE ELLES (vert si
     * la clé manque des deux), et ce harnais ne rend aucun composant. Une clé
     * absente fait lire au membre le CHEMIN de la clé.
     */
    const auth = dico(langue, 'auth');
    expect(CLES_ATTENDUES.length).toBeGreaterThanOrEqual(9);
    for (const cle of CLES_ATTENDUES) {
      const mot = au(auth, cle);
      expect(typeof mot).toBe('string');
      expect((mot as string).length).toBeGreaterThan(0);
    }
  });

  it.each(['fr', 'en'] as const)('les mots de la fenêtre sudo existent en %s', (langue) => {
    /**
     * **Ils vivent dans `auth`, et c'est une correction de ce lot.** Posés
     * d'abord dans `versements.json`, ils y rougissaient une fiche de D179 :
     * ce fichier est IDENTIQUE octet pour octet entre les deux fronts, par
     * contrat. Et ils n'y avaient de toute façon pas leur place — *une
     * fenêtre sudo ne parle pas de versements, elle parle d'identité* : les
     * trois écrans qui la demandent liront les mêmes mots.
     */
    const auth = dico(langue, 'auth');
    for (const cle of ['sudo.titre', 'sudo.aide', 'sudo.renvoyer', 'sudo.renvoye']) {
      expect(typeof au(auth, cle)).toBe('string');
    }
    // Et ils ne sont plus là où ils ne devaient pas être.
    expect(au(dico(langue, 'versements'), 'sudo')).toBeUndefined();
  });

  it('la liste des refus de saisie est celle du serveur', () => {
    /**
     * `OtpErrorCode` (auth-service) est l'union qui fait foi. Lue, jamais
     * recopiée de mémoire : *une constante recopiée sans fiche est une
     * constante qui divergera.*
     */
    const source = lire('apps/auth-service/src/utils/auth.helper.ts');
    const bloc = source.slice(source.indexOf('export type OtpErrorCode'));
    const union = bloc.slice(0, bloc.indexOf(';'));
    for (const code of REFUS_DE_SAISIE) expect(union).toContain(`"${code}"`);
  });
});

/* ─────────── ③ l'écran lit ses refus et nomme ses gestes ─────────────────── */

describe('③ l’écran ne dit plus une seule phrase pour tout', () => {
  const code = sansCommentaires(lire(ECRAN));

  it('le `catch` muet a disparu', () => {
    // La phrase unique est l'ancien comportement : elle ne doit plus répondre
    // d'un refus de code. Elle reste légitime pour l'OUVERTURE du formulaire.
    const bloc = code.slice(code.indexOf('const confirmerLeCode'), code.indexOf('const redemanderUnCode'));
    expect(bloc).toContain('cleDuRefus(');
    expect(bloc).not.toContain("t('ouverture.echec')");
  });

  it('la règle vient du module PUR, pas d’un `switch` dans l’écran', () => {
    expect(code).toContain("from '@/lib/fenetre-sudo'");
    expect(code).not.toContain("case 'OTP_");
  });

  it('les mots du code viennent de l’auth, ils ne sont pas réécrits ici', () => {
    expect(code).toContain("useTranslations('auth')");
    expect(code).toContain("ta('otp.verify')");
    expect(code).toContain("ta('otp.enterCode')");
  });

  it('le bouton porte le GESTE, plus la destination', () => {
    /**
     * Il disait « Actualiser » — et le titre du bloc annonçait « Voir mon
     * compte et mes virements », la destination. *Un formulaire qui nomme sa
     * destination à la place de son geste laisse croire qu'il n'a rien fait.*
     *
     * ⚠️ **R78.2 a dédoublé la porte, et la fiche s'ancrait sur un `if`.**
     * Elle découpait à partir de `'{codeAttendu ? ('`, devenu
     * `'{codeAttendu && jetonEnAttente === null ? ('` quand le geste du RIB a
     * reçu sa propre confirmation. *Une garde ancrée sur une CONDITION rougit
     * dès qu'on ajoute un cas ; ce qu'il faut viser, c'est le mot affiché.*
     */
    const bloc = code.slice(code.indexOf('{codeAttendu'));
    expect(bloc).toContain("ta('sudo.titre')");
    expect(bloc).not.toContain("t('actualiser')");
    expect(bloc).not.toContain("t('gestes.tableauDeBord')");
  });

  /**
   * ⛔ **ET LA CONFIRMATION DU RIB NOMME CE QU'ELLE CONFIRME.**
   *
   * « Confirme que c'est bien toi » dit qu'on vérifie une identité ;
   * « Confirmer la modification » dit **ce qu'on est en train de faire**. Le
   * reste des mots — l'explication, « Renvoyer un code », les refus — vient
   * d'`auth`, où les cinq parcours les prennent (D97) : *une seconde copie
   * divergerait au premier changement.*
   */
  it('⛔ la confirmation du RIB a son propre titre, et emprunte le reste', () => {
    const carte = lire('apps/mobile/src/components/versements/confirmation-du-rib.tsx');
    expect(code).toContain("titre: t('rib.confirmerTitre')");
    expect(code).toContain("aide: ta('sudo.aide')");
    expect(code).toContain("valider: ta('otp.verify')");
    // Le composant ne réécrit aucun mot : il les reçoit.
    expect(carte).not.toContain('useTranslations');
  });

  it('le bloc DIT qu’un code est parti par e-mail', () => {
    // Rien ne l'annonçait : le membre voyait six cases apparaître sans savoir
    // d'où viendrait le code.
    expect(code).toContain("ta('sudo.aide')");
  });

  it('un code expiré offre la sortie, et elle appelle le serveur', () => {
    expect(code).toContain('proposerUnNouveauCode(refus)');
    const bloc = code.slice(code.indexOf('const redemanderUnCode'));
    expect(bloc).toContain('demanderLeCodeSudo()');
    expect(bloc).toContain("ta('sudo.renvoye')");
  });

  it('une session perdue referme la saisie au lieu de la laisser ouverte', () => {
    expect(code).toContain('estSansIssue(refusDuServeur)');
    expect(code).toContain('setCodeAttendu(false)');
  });
});

/* ──────────── ④ le module reste PUR — trois écrans doivent le charger ───── */

describe('④ la règle est éprouvable', () => {
  it('zéro import dans le module', () => {
    // Le harnais `node` d'A223 ne peut pas charger un module qui tire
    // `react-native` : *quand un test ne peut pas charger ton code, il te dit
    // où est la frontière — on déplace le code, pas la frontière* (D102).
    expect(sansCommentaires(lire('apps/mobile/src/lib/fenetre-sudo.ts'))).not.toMatch(/^\s*import\s/m);
  });

  /* ══ R24.1 / D276 — l'OUVERTURE de la fenêtre ═════════════════════════ */

  it('seul `SUDO_REQUIRED` ouvre la fenêtre, et la casse compte', () => {
    expect(CODE_QUI_OUVRE).toBe('SUDO_REQUIRED');
    expect(ouvreLaFenetre('SUDO_REQUIRED')).toBe(true);
    for (const autre of ['UNAUTHENTICATED', 'NO_SESSION', 'sudo_required', 'Sudo_Required', '', null, undefined]) {
      expect(ouvreLaFenetre(autre)).toBe(false);
    }
    // On ne devine pas un code : on le lit là où le serveur le lève.
    expect(lire('apps/auth-service/src/utils/sudo.ts')).toContain('SUDO_REQUIRED');
  });

  it('la suite d’un geste met le cas « aucun refus » en PREMIER', () => {
    // *Le dernier cas d'une cascade n'est pas un cas, c'est un fourre-tout*
    // (A224 lot 3) : « pas d'erreur » est le cas qu'un `switch` oublie.
    expect(suiteDuGeste(null)).toEqual({ suite: 'fait' });
    expect(suiteDuGeste(undefined)).toEqual({ suite: 'fait' });
    expect(suiteDuGeste('SUDO_REQUIRED')).toEqual({ suite: 'ouvrirLaFenetre' });
    expect(suiteDuGeste('PASSWORD_TOO_SHORT')).toEqual({ suite: 'refus', code: 'PASSWORD_TOO_SHORT' });
    const suites = new Set([null, 'SUDO_REQUIRED', 'AUTRE'].map((c) => suiteDuGeste(c).suite));
    expect([...suites].sort()).toEqual(['fait', 'ouvrirLaFenetre', 'refus']);
  });

  it('un code incomplet ne part pas, pour épargner le quota', () => {
    expect(codeEnvoyable('428913')).toBe(true);
    for (const mauvais of ['', '4', '42891', '4289133', 'abcdef', '42891a', '4 2 8 9 1 3', ' 428913 ', '428-913']) {
      expect(codeEnvoyable(mauvais)).toBe(false);
    }
  });

  it('la longueur du code vient du COMPOSANT, pas d’un littéral parallèle', () => {
    // `CodeInput` dessine `CODE_LENGTH` cases. Un module pur ne peut pas
    // l'importer (il tirerait `react-native` dans le harnais) : on compare les
    // deux fichiers. *Deux longueurs pour un même code, c'est un champ qui
    // accepte six chiffres et une règle qui en attend cinq.*
    const m = /export const CODE_LENGTH = (\d+);/.exec(lire('apps/mobile/src/components/code-input.tsx'));
    expect(m).not.toBeNull();
    expect(Number((m as RegExpExecArray)[1])).toBe(LONGUEUR_DU_CODE);
  });

  it('les SIX écrans qui demandent une fenêtre sudo sont connus', () => {
    /**
     * *Un défaut signalé sur un écran se compte sur tous ceux qui partagent
     * son mécanisme* (D105). Le signalement ne portait que sur Versements ;
     * le défaut serveur bloquait les trois.
     */
    const { readdirSync, statSync } = require('node:fs') as typeof import('node:fs');
    const fichiers: string[] = [];
    const pile = [join(RACINE, 'apps/mobile/src/app')];
    while (pile.length > 0) {
      const dossier = pile.pop() as string;
      for (const entree of readdirSync(dossier)) {
        const complet = join(dossier, entree);
        if (statSync(complet).isDirectory()) pile.push(complet);
        else if (/\.tsx$/.test(complet)) fichiers.push(complet);
      }
    }
    const demandeurs = fichiers
      .filter((f) => sansCommentaires(readFileSync(f, 'utf8')).includes('verifierLeCodeSudo('))
      .map((f) => f.slice(RACINE.length + 1))
      .sort();
    // R24.1 / D276 — le quatrième : changer son mot de passe. R24.5 / D279 — le
    // cinquième : emporter ses données. *Un défaut signalé sur un écran se
    // compte sur tous ceux qui partagent son mécanisme* (D105), et cette liste
    // est ce qui les compte.
    //
    // **CE BALAYAGE A FAIT SON TRAVAIL SUR D279, ET PAS COMME PRÉVU.** Sa dette
    // écrite disait qu'il « rougirait le jour de la convergence » ; il a rougi
    // sur la CINQUIÈME COPIE, ce qui est mieux : il a dit qu'on aggravait la
    // dette au moment où on l'aggravait. En allant voir, le cinquième écran
    // portait en plus un `suiteDuRefus` local, **troisième nom pour la règle que
    // D276 venait de fusionner depuis deux fichiers** — remplacé par une
    // composition de `suiteDuGeste`. *Une dette nommée qui ne compte rien n'est
    // qu'un regret écrit ; celle-ci compte, donc elle arrête quelque chose.*
    //
    // **R24.7 / D281 — LE SIXIÈME, et le balayage a parlé pour la DEUXIÈME fois
    // de suite.** Sur D279 il avait trouvé un `suiteDuRefus` local, troisième
    // nom pour une règle déjà fusionnée. Cette fois il n'a trouvé qu'un écran de
    // plus : `changer-mon-adresse.ts` **importe** `ouvreLaFenetre` et
    // **réexporte** `cleDuRefus` au lieu de les recopier. *Une dette qui compte
    // ne dit pas seulement qu'on l'aggrave : elle dit aussi quand on a arrêté
    // de l'aggraver.*
    expect(demandeurs).toEqual([
      'apps/mobile/src/app/mes-donnees.tsx',
      'apps/mobile/src/app/securite/adresse-email.tsx',
      'apps/mobile/src/app/securite/index.tsx',
      'apps/mobile/src/app/securite/mot-de-passe.tsx',
      'apps/mobile/src/app/suppression-de-compte.tsx',
      ECRAN,
    ].sort());
  });
});
