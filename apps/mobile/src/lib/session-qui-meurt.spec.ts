/**
 * session-qui-meurt.spec.ts — une session qui meurt se dit (D142).
 * ==================================================================
 * Ce que ces fiches tiennent :
 *   ① le diagnostic d'un échec a UN domicile, et un 401 n'est pas une panne ;
 *   ② un échec de session ne se réessaie pas — le bouton « Réessayer » ment ;
 *   ③ la perte de session est ANNONCÉE là où les jetons sont jetés, et le
 *     contexte l'écoute : le `status` cesse d'être une photo du démarrage ;
 *   ④ tout écran membre est derrière la porte d'identité — balayage, pas
 *     énumération (D104), et le balayage se garde lui-même.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { natureDeLEchec, seReessaye } from '@/lib/nature-de-l-echec';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const MOBILE = resolve(__dirname, '../..');
const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');

describe('D142 ① — un 401 n’est pas une panne de réseau', () => {
  it('la session se reconnaît, et elle seule', () => {
    expect(natureDeLEchec({ status: 401 })).toBe('session');
    expect(natureDeLEchec({ status: 500 })).toBe('panne');
    expect(natureDeLEchec({ status: 0 })).toBe('panne');
    expect(natureDeLEchec({})).toBe('panne');
  });

  it('403 et 404 restent indiscernables, à dessein', () => {
    // On ne révèle pas l'existence d'une ressource qui n'est pas à soi.
    expect(natureDeLEchec({ status: 403 })).toBe('absent');
    expect(natureDeLEchec({ status: 404 })).toBe('absent');
  });

  it('le mauvais rôle est un discours, pas un droit', () => {
    expect(natureDeLEchec({ role: true })).toBe('role');
    expect(natureDeLEchec({ role: true, status: 401 })).toBe('role');
  });

  it('la règle est PURE : le harnais doit pouvoir la charger (A223)', () => {
    expect(lire('src/lib/nature-de-l-echec.ts')).not.toMatch(/^import /m);
  });
});

describe('D142 ② — un échec de session ne se réessaie pas', () => {
  it('seule une panne mérite un bouton « Réessayer »', () => {
    expect(seReessaye('panne')).toBe(true);
    for (const nature of ['session', 'absent', 'role'] as const) {
      expect(seReessaye(nature)).toBe(false);
    }
  });

  it('et l’écran du suivi n’affiche plus une panne pour une session morte', () => {
    const ecran = lire('src/app/shipment/[id]/index.tsx');
    expect(ecran).toContain('natureDeLEchec(');
    expect(ecran).toContain("if (nature === 'session')");
  });
});

describe('D142 ③ — la perte de session est annoncée, et écoutée', () => {
  it('elle part de là où les jetons sont jetés', () => {
    const client = lire('src/lib/api/client.ts');
    const i = client.indexOf('await clearTokens();');
    expect(i).toBeGreaterThan(0);
    // L'émission suit IMMÉDIATEMENT le rejet des jetons : les séparer, c'est
    // rouvrir la fenêtre pendant laquelle l'app se croit connectée.
    expect(client.slice(i, i + 400)).toContain('laSessionEstPerdue();');
  });

  it('le contexte de session l’écoute, et se désabonne', () => {
    const contexte = lire('src/lib/session-context.tsx');
    expect(contexte).toContain('auxSessionsPerdues(');
    expect(contexte).toContain("setStatus('anonymous')");
    // Un écouteur qui survit à son composant fuit : `useEffect` rend la
    // fonction de désabonnement.
    expect(contexte).toContain('useEffect(\n    () =>\n      auxSessionsPerdues(');
  });

  it('on n’appelle PAS `signOut` : le serveur a déjà refusé', () => {
    // `signOut` parle au serveur. Ici on enregistre ce qui est vrai, on ne
    // redemande pas la permission de l'être.
    /**
     * **LE CODE EST DÉPOUILLÉ DE SES COMMENTAIRES AVANT LA RECHERCHE**, et c'est
     * une correction du P0. Cette fiche visait le MOT `signOut(` dans le texte
     * brut ; le jour où la branche a reçu un commentaire disant « on n'appelle
     * toujours PAS `signOut()` ici », elle a rougi — en trouvant le mot dans la
     * phrase qui explique son absence. *Septième fois dans ce dépôt* : on vise
     * l'USAGE, jamais l'orthographe.
     */
    const contexte = sansCommentaires(lire('src/lib/session-context.tsx'));
    const bloc = contexte.slice(
      // L'APPEL, pas l'import : le nom figure aux deux endroits.
      contexte.lastIndexOf('auxSessionsPerdues('),
      contexte.indexOf('const signIn')
    );
    expect(bloc.length).toBeGreaterThan(50); // une tranche vide passerait tout (D98)
    expect(bloc).not.toContain('signOut(');
  });

  it('l’émission ne s’arrête pas au premier écouteur qui jette', () => {
    const canal = lire('src/lib/api/session-events.ts');
    expect(canal).toContain('try {');
    expect(canal).toContain('catch {');
  });
});

describe('D142 ④ — tout écran membre est derrière la porte', () => {
  /** Ce qui trahit un écran qui exige une session. */
  const EXIGE_UNE_SESSION =
    /requireAuth: true|mesEnvois|getShipment\(|mesDemandes|listMy|getRatingContext|obtenirLeLienDeSuivi|couperLeLienDeSuivi/;

  /**
   * Les écrans PUBLICS, nommés avec leur raison : ils lisent des endpoints
   * sans session, et les mettre derrière la porte interdirait à un visiteur
   * de voir ce que le produit veut justement lui montrer.
   */
  const PUBLICS: ReadonlyArray<{ fichier: string; raison: string }> = [
    {
      fichier: 'app/trip/[id].tsx',
      raison:
        "Fiche publique d'un trajet : `GET /trips/:id/public` répond sans session, et c'est l'écran par lequel un visiteur découvre le produit avant d'avoir un compte.",
    },
    {
      fichier: 'app/user/[slug].tsx',
      raison:
        "Profil public d'un membre : `GET /users/:slug/public` répond sans session ; seul le bouton « Suivre » se retire quand on n'est pas connecté (D141).",
    },
  ];

  const ecrans = (dossier: string): string[] =>
    readdirSync(join(MOBILE, 'src', dossier), { withFileTypes: true }).flatMap((e) => {
      const relatif = `${dossier}/${e.name}`;
      if (e.isDirectory()) return ecrans(relatif);
      return e.name.endsWith('.tsx') ? [relatif] : [];
    });

  it('aucun écran qui exige une session n’échappe à la porte', () => {
    const exemptes = new Set(PUBLICS.map((p) => p.fichier));
    const sansPorte = ecrans('app').filter((fichier) => {
      const code = lire(`src/${fichier}`);
      return EXIGE_UNE_SESSION.test(code) && !code.includes('IdentityGate') && !exemptes.has(fichier);
    });
    expect(sansPorte).toEqual([]);
  });

  it('et le balayage balaie vraiment', () => {
    // Un balayage qui ne balaie rien est vert pour la pire des raisons.
    //
    // Le plancher porte sur l'ENSEMBLE des écrans membres — ceux que le
    // détecteur reconnaît à leurs appels, PLUS ceux qui sont déjà derrière la
    // porte. Compter les seuls premiers donnerait un plancher qui baisse
    // quand on corrige, ce qui est exactement le mauvais sens.
    // MESURÉ le 29/11 : 5 détectés par leurs appels, 11 derrière la porte.
    const membres = ecrans('app').filter((f) => {
      const code = lire(`src/${f}`);
      return EXIGE_UNE_SESSION.test(code) || code.includes('IdentityGate');
    });
    expect(membres.length).toBeGreaterThanOrEqual(11);
  });

  it('chaque écran public existe et porte sa raison', () => {
    for (const ecran of PUBLICS) {
      expect(() => lire(`src/${ecran.fichier}`)).not.toThrow();
      expect(ecran.raison.trim().length).toBeGreaterThan(20);
    }
  });

  it('un écran poussé derrière la porte passe toujours sa sortie (D104)', () => {
    for (const fichier of ['app/shipment/[id]/index.tsx', 'app/shipment/[id]/report.tsx']) {
      const code = lire(`src/${fichier}`);
      expect(code).toContain('<IdentityGate destination="activity" onDismiss=');
    }
  });
});
