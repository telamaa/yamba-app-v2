/**
 * mot-de-passe-natif.spec.ts — changer son mot de passe en natif (R24.1, D276)
 * ================================================================================
 * **LE TÉLÉPHONE SAVAIT RÉINITIALISER UN MOT DE PASSE, PAS LE CHANGER.** L'app
 * menait le parcours « oublié » en entier et n'appelait jamais
 * `POST /auth/me/password`. *Le chemin de secours servait de chemin normal.*
 *
 * Cette fiche garde quatre choses, et aucune n'est l'apparence de l'écran :
 *   ① la liste des refus du serveur est RECOPIÉE fidèlement — et comparée ;
 *   ② les clés CALCULÉES existent dans les DEUX dictionnaires (angle mort D83) ;
 *   ③ aucune règle n'est réécrite : ni robustesse, ni fenêtre sudo, ni longueur ;
 *   ④ la conséquence du geste est annoncée AVANT, pas découverte après.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const RACINE = resolve(__dirname, '../../../..');
const lire = (c: string): string => readFileSync(join(RACINE, c), 'utf-8');

const ECRAN = 'apps/mobile/src/app/securite/mot-de-passe.tsx';
const source = () => sansCommentaires(lire(ECRAN));

/** Les codes du serveur, LUS et non recopiés de mémoire. */
function codesDuServeur(): string[] {
  const src = lire('apps/auth-service/src/utils/password-rules.ts');
  const bloc = src.slice(src.indexOf('export type PasswordRuleCode'), src.indexOf(';', src.indexOf('export type PasswordRuleCode')));
  const codes = [...bloc.matchAll(/"(PASSWORD_[A-Z_]+)"/g)].map((m) => m[1]);
  // Un balayage qui ne balaie rien est vert pour la pire des raisons.
  expect(codes.length).toBeGreaterThanOrEqual(8);
  return codes.sort();
}

describe('la liste des refus vient du serveur, et une fiche la compare', () => {
  it('l’écran porte EXACTEMENT les codes de `password-rules.ts`', () => {
    /**
     * Le module de règles du serveur ne s'importe pas depuis le téléphone (une
     * frontière de projet est une dépendance de construction, D93), donc la
     * liste est recopiée. *Une liste recopiée sans garde dérive* — c'est le
     * défaut que le dépôt a payé quatre fois (getInitials ×4, D88).
     */
    const src = source();
    const debut = src.indexOf('const REFUS_DU_MOT_DE_PASSE');
    expect(debut).toBeGreaterThan(-1);
    const bloc = src.slice(debut, src.indexOf('];', debut));
    const dansLEcran = [...bloc.matchAll(/'(PASSWORD_[A-Z_]+)'/g)].map((m) => m[1]).sort();
    expect(dansLEcran).toEqual(codesDuServeur());
  });
});

describe('les clés CALCULÉES existent dans les DEUX dictionnaires', () => {
  /**
   * `t(`motDePasse.refus.${code}`)` est un gabarit : **`tsc` ne le vérifie pas**
   * (un gabarit se type toujours) et le contrôle i18n de la CI compare FR et EN
   * **entre eux** sans savoir laquelle est appelée. C'est l'angle mort nommé par
   * D83, où une clé absente faisait lire le CHEMIN de la clé au membre.
   */
  const dico = (langue: 'fr' | 'en'): Record<string, unknown> =>
    JSON.parse(lire(`apps/mobile/messages/${langue}/tabs.json`)) as Record<string, unknown>;

  const lit = (d: Record<string, unknown>, chemin: string): unknown =>
    chemin.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], d);

  it('chaque code du serveur a sa phrase, en français ET en anglais', () => {
    for (const langue of ['fr', 'en'] as const) {
      const d = dico(langue);
      for (const code of codesDuServeur()) {
        const phrase = lit(d, `motDePasse.refus.${code}`);
        expect(typeof phrase).toBe('string');
        expect(String(phrase).length).toBeGreaterThan(8);
      }
    }
  });

  it('et les clés fixes de l’écran aussi', () => {
    const fixes = [
      'motDePasse.titre', 'motDePasse.rangee', 'motDePasse.rangeeValeur', 'motDePasse.aide',
      'motDePasse.avertissementSessions', 'motDePasse.champ', 'motDePasse.enregistrer',
      'motDePasse.codeTitre', 'motDePasse.codeAide', 'motDePasse.codeChamp', 'motDePasse.confirmer',
      'motDePasse.fait', 'motDePasse.revenir', 'motDePasse.erreurGenerique',
      'motDePasse.sessionsRevoquees',
    ];
    for (const langue of ['fr', 'en'] as const) {
      for (const cle of fixes) expect(typeof lit(dico(langue), cle)).toBe('string');
    }
  });

  it('le compte des sessions est un PLURIEL, et il traite le zéro', () => {
    // Zéro est une information : le membre n'avait aucun autre appareil. Un
    // « 0 autres appareils ont été déconnectés » serait une phrase de robot.
    for (const langue of ['fr', 'en'] as const) {
      const p = String(lit(dico(langue), 'motDePasse.sessionsRevoquees'));
      expect(p).toContain('plural');
      expect(p).toContain('=0');
      expect(p).toContain('one');
      expect(p).toContain('other');
    }
  });
});

describe('aucune règle n’est réécrite dans cet écran', () => {
  it('la robustesse vient de `password-rules`, pas d’un contrôle local', () => {
    const src = source();
    expect(src).toContain("from '@/lib/password-rules'");
    expect(src).toContain('isPasswordValid(');
    // Aucun seuil en dur : *un littéral dans un écran est une règle perdue.*
    expect(src).not.toMatch(/\.length\s*[<>]=?\s*\d/);
  });

  it('la fenêtre sudo vient de `fenetre-sudo`, et il n’y a pas de second module', () => {
    const src = source();
    expect(src).toContain("from '@/lib/fenetre-sudo'");
    expect(src).toContain('suiteDuGeste(');
    expect(src).toContain('codeEnvoyable(');
    // J'avais écrit un `porte-sudo.ts` voisin : deux modules « fenêtre » et
    // « porte » sur le même mécanisme, c'est un piège de nom qui durera plus
    // longtemps que les deux fichiers.
    expect(() => lire('apps/mobile/src/lib/porte-sudo.ts')).toThrow();
  });

  it('l’indicateur de robustesse est le composant partagé', () => {
    expect(source()).toContain("from '@/components/auth/password-strength-meter'");
  });

  it('le champ du code est `CodeInput`, comme les trois autres écrans sudo', () => {
    const src = source();
    expect(src).toContain("from '@/components/code-input'");
    expect(src).toContain('<CodeInput');
  });

  it('les refus du CODE réutilisent `otp.errors`, ils ne sont pas réécrits', () => {
    // Les phrases servent les cinq parcours d'auth depuis D97 : les réécrire ici
    // en ferait une sixième copie.
    const src = source();
    expect(src).toContain('cleDuRefus(');
    const dico = JSON.parse(lire('apps/mobile/messages/fr/tabs.json')) as {
      motDePasse: { refus: Record<string, string> };
    };
    for (const otp of ['OTP_INVALID', 'OTP_EXPIRED', 'OTP_INCORRECT', 'OTP_LOCKED']) {
      expect(dico.motDePasse.refus[otp]).toBeUndefined();
    }
  });
});

describe('ce que l’écran DOIT dire', () => {
  it('la révocation des autres sessions est annoncée AVANT le geste', () => {
    /**
     * Le serveur révoque toutes les autres sessions : *un changement de secret
     * qui laisse vivre les autres sessions n'a rien changé.* C'est une
     * conséquence, pas une surprise — on l'annonce avant, et on dit COMBIEN
     * après. Et la phrase doit dire que CET appareil reste connecté, sinon on
     * croit se déconnecter en sécurisant son compte.
     */
    expect(source()).toContain("t('motDePasse.avertissementSessions')");
    expect(source()).toContain("t('motDePasse.sessionsRevoquees'");
    const fr = JSON.parse(lire('apps/mobile/messages/fr/tabs.json')) as {
      motDePasse: { avertissementSessions: string };
    };
    expect(fr.motDePasse.avertissementSessions).toMatch(/celui-ci reste connecté/i);
  });

  it('il n’envoie JAMAIS personne sur le site (consigne permanente du 11/10)', () => {
    const src = source();
    expect(src).not.toMatch(/yamba\.app|openBrowser|WebBrowser|Linking\.openURL/);
  });

  it('un `SUDO_REQUIRED` ouvre la fenêtre et ne s’affiche pas (D83)', () => {
    const src = source();
    expect(src).toContain("suite.suite === 'ouvrirLaFenetre'");
    expect(src).toContain('demanderLeCodeSudo()');
    // Le code technique ne doit apparaître dans AUCUN libellé.
    expect(src).not.toMatch(/t\([^)]*SUDO_REQUIRED/);
  });

  it('le retour passe par le module du geste, avec son repli', () => {
    const src = source();
    expect(src).toContain("revenir('/securite')");
    expect(src).not.toMatch(/router\.back\(\)/);
  });
});

describe('la porte existe, et elle mène quelque part', () => {
  it('la page Sécurité pousse vers l’écran', () => {
    // *Un écran sans porte n'existe pas* (D104).
    const securite = sansCommentaires(lire('apps/mobile/src/app/securite/index.tsx'));
    expect(securite).toContain("router.push('/securite/mot-de-passe')");
    expect(securite).toContain("t('motDePasse.rangee')");
  });

  it('et l’appel réseau existe, avec le bon corps', () => {
    const api = sansCommentaires(lire('apps/mobile/src/lib/api/privacy.api.ts'));
    expect(api).toContain("'/auth/me/password'");
    expect(api).toContain('newPassword');
    // Le serveur ne demande PAS l'ancien mot de passe : sudo a déjà revérifié
    // l'identité. En envoyer un serait une seconde preuve de la même chose.
    expect(api).not.toMatch(/currentPassword|oldPassword|ancienMotDePasse/);
  });

  it('le corps est celui du contrat, lu et non supposé', () => {
    const contrat = lire('packages/libs/api-contracts/src/admin/member-sessions.schema.ts');
    expect(contrat).toContain('ChangePasswordRequestSchema');
    expect(contrat).toMatch(/newPassword/);
  });
});
