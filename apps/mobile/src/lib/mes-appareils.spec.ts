/**
 * mes-appareils.spec.ts — mes appareils connectés (R24.2, D277)
 * ================================================================================
 * **LA PAGE QU'ON OUVRE QUAND ON CRAINT QU'UN AUTRE AIT SA SESSION** n'existait
 * pas sur le téléphone : quatre routes la servaient depuis D78 et aucun écran ne
 * les appelait.
 *
 * Cette fiche garde ce qui se tromperait en silence :
 *   ① le sort de la session COURANTE après chaque geste — le cas qu'on oublie ;
 *   ② le contrat, lu là où le serveur le définit ;
 *   ③ qu'aucune fenêtre sudo n'est inventée là où le serveur n'en veut pas ;
 *   ④ qu'un état vide n'est jamais affirmé après une lecture ratée.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { etatDeLaListe } from './etat-de-liste';
import {
  GESTES,
  demandeConfirmation,
  identifiantValide,
  ilYADAutresAppareils,
  laCouranteTombe,
  nombreDAutresAppareils,
  type AppareilServi,
} from './mes-appareils';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const RACINE = resolve(__dirname, '../../../..');
const lire = (c: string): string => readFileSync(join(RACINE, c), 'utf-8');

const ECRAN = 'apps/mobile/src/app/securite/appareils.tsx';

const appareil = (p: Partial<AppareilServi> = {}): AppareilServi => ({
  jti: 'a'.repeat(32),
  createdAt: '2026-12-01T10:00:00.000Z',
  lastActivityAt: '2026-12-11T10:00:00.000Z',
  rememberMe: false,
  device: 'Safari sur iPhone',
  ip: '203.0.113.7',
  current: false,
  ...p,
});

describe('le sort de la session COURANTE, et c’est la seule question qui distingue les gestes', () => {
  it('fermer une AUTRE session laisse la courante vivante', () => {
    expect(laCouranteTombe('celui-ci', false)).toBe(false);
  });

  it('fermer la session COURANTE la tue — et c’est le cas qu’on oublie', () => {
    // Le serveur l'accepte et rend `{ current: true }`. L'écran doit alors
    // enchaîner sur une déconnexion LOCALE : *un geste qui révoque celui qui l'a
    // demandé doit finir par le dire à l'appareil qui l'a demandé.*
    expect(laCouranteTombe('celui-ci', true)).toBe(true);
  });

  it('« les autres » épargne la courante, par définition', () => {
    expect(laCouranteTombe('les-autres')).toBe(false);
    expect(laCouranteTombe('les-autres', true)).toBe(false);
  });

  it('« partout » la tue, quelle que soit la cible', () => {
    expect(laCouranteTombe('partout')).toBe(true);
    expect(laCouranteTombe('partout', false)).toBe(true);
  });

  it('les trois gestes sont couverts, et il n’y en a pas de quatrième', () => {
    expect([...GESTES].sort()).toEqual(['celui-ci', 'les-autres', 'partout']);
    for (const g of GESTES) expect(demandeConfirmation(g)).toBe(true);
  });
});

describe('les règles de liste', () => {
  it('« y a-t-il d’autres appareils » se calcule sur la liste SERVIE', () => {
    // Jamais sur un compteur à part : deux sources pour un même fait divergent.
    expect(ilYADAutresAppareils([])).toBe(false);
    expect(ilYADAutresAppareils([appareil({ current: true })])).toBe(false);
    expect(ilYADAutresAppareils([appareil({ current: true }), appareil()])).toBe(true);
  });

  it('le compte exclut la session courante', () => {
    expect(nombreDAutresAppareils([])).toBe(0);
    expect(nombreDAutresAppareils([appareil({ current: true })])).toBe(0);
    expect(nombreDAutresAppareils([appareil({ current: true }), appareil(), appareil()])).toBe(2);
  });

  it('l’identifiant suit la forme que le serveur accepte', () => {
    // `revokeMySession` exige `/^[a-f0-9]{32}$/` et rend `INVALID_ID` sinon.
    expect(identifiantValide('a'.repeat(32))).toBe(true);
    expect(identifiantValide('0123456789abcdef0123456789abcdef')).toBe(true);
    const mauvais = [
      '',
      'a'.repeat(31),
      'a'.repeat(33),
      // Les MAJUSCULES sont refusées : le motif du serveur est en minuscules.
      'A'.repeat(32),
      'g'.repeat(32),
      `${'a'.repeat(16)}-${'a'.repeat(15)}`,
    ];
    for (const m of mauvais) expect(identifiantValide(m)).toBe(false);
    const serveur = lire('apps/auth-service/src/controller/account.controller.ts');
    expect(serveur).toContain('[a-f0-9]{32}');
  });
});

describe('les quatre états : « rien » n’est pas « on ne sait pas »', () => {
  it('une lecture ratée ne devient JAMAIS une liste vide', () => {
    expect(etatDeLaListe({ elements: null, echec: true })).toBe('erreur');
    expect(etatDeLaListe({ elements: [], echec: true })).toBe('erreur');
    expect(etatDeLaListe({ elements: [appareil()], echec: true })).toBe('erreur');
  });

  it('et l’écran affiche « on ne sait rien », pas « aucun appareil »', () => {
    const src = sansCommentaires(lire(ECRAN));
    const bloc = src.slice(src.indexOf("etat === 'erreur'"), src.indexOf("etat === 'erreur'") + 400);
    expect(bloc.length).toBeGreaterThan(100);
    expect(bloc).toContain("t('appareils.erreur')");
    expect(bloc).not.toContain("t('appareils.vide')");
  });

  it('la règle sort d’un module GÉNÉRIQUE, pas d’une copie', () => {
    // Elle vivait dans `clefs-dacces.ts` sous le nom `etatDeLaPage`, avec la
    // leçon des quatre états trouvée à l'écran le 02/12. *La recopier aurait
    // perdu la leçon avec elle.*
    const generique = lire('apps/mobile/src/lib/etat-de-liste.ts');
    expect(generique).toContain('QUATRE ÉTATS');
    expect(generique).toContain('02/12');
    expect([...sansCommentaires(generique).matchAll(/^\s*import\s/gm)]).toHaveLength(0);
    // Et l'écran des clés continue de marcher, par le même module.
    expect(sansCommentaires(lire('apps/mobile/src/lib/clefs-dacces.ts'))).toContain('etatDeLaListe(');
  });
});

describe('aucune fenêtre sudo n’est inventée', () => {
  it('le serveur n’en demande pas sur les trois révocations', () => {
    // *Un front qui durcit une règle que le serveur a délibérément assouplie
    // invente une règle.* On le VÉRIFIE au lieu de le supposer.
    const src = lire('apps/auth-service/src/controller/account.controller.ts');
    for (const nomFn of ['revokeMySession', 'revokeMyOtherSessions', 'revokeMyAllSessions']) {
      const debut = src.indexOf(`export const ${nomFn} =`);
      expect(debut).toBeGreaterThan(-1);
      const corps = src.slice(debut, src.indexOf('\n};', debut));
      expect(corps.length).toBeGreaterThan(100);
      expect(corps).not.toContain('requireSudo');
    }
  });

  it('et l’écran n’en met pas non plus', () => {
    const src = sansCommentaires(lire(ECRAN));
    expect(src).not.toContain('demanderLeCodeSudo');
    expect(src).not.toContain('CodeInput');
  });
});

describe('ce que l’écran DOIT faire', () => {
  it('il enchaîne sur une déconnexion locale quand la courante tombe', () => {
    const src = sansCommentaires(lire(ECRAN));
    expect(src).toContain('signOut()');
    // Et il le fait AVANT de recharger une liste qui n'existe plus.
    expect(src.indexOf('signOut()')).toBeLessThan(src.lastIndexOf('charger()'));
  });

  it('il ne retrie PAS : le serveur trie déjà', () => {
    const src = sansCommentaires(lire(ECRAN));
    expect(src).not.toMatch(/\.sort\(/);
  });

  it('chaque geste est CONFIRMÉ, et par le système (D143, D175)', () => {
    const src = sansCommentaires(lire(ECRAN));
    expect(src).toContain('Alert.alert(');
    expect(src).toContain("style: 'destructive'");
    expect(src).toContain("style: 'cancel'");
  });

  it('la session courante est NOMMÉE, et reste révocable', () => {
    // Le serveur l'accepte : on ne l'interdit pas — *le serveur reste seul
    // juge* — mais on la nomme et on confirme différemment.
    const src = sansCommentaires(lire(ECRAN));
    expect(src).toContain("t('appareils.celuiCi')");
    expect(src).toContain("t('appareils.confirmerCeluiCi')");
  });

  it('« déconnecter les autres » n’apparaît que s’il y en a', () => {
    // *Un bouton qui ne peut rien faire est une promesse* (D178 0A).
    const src = sansCommentaires(lire(ECRAN));
    expect(src).toContain('ilYADAutresAppareils(liste)');
  });

  it('aucun formateur de date n’est recopié', () => {
    const src = sansCommentaires(lire(ECRAN));
    expect(src).toContain('ancienneteDe(');
    expect(src).not.toMatch(/toLocaleDateString|Intl\.DateTimeFormat|new Intl/);
  });

  it('il n’envoie personne sur le site (consigne permanente du 11/10)', () => {
    expect(sansCommentaires(lire(ECRAN))).not.toMatch(/yamba\.app|openBrowser|WebBrowser|Linking\.openURL/);
  });
});

describe('le contrat, lu là où il est défini', () => {
  it('les quatre routes existent, et « all » est montée AVANT « :jti »', () => {
    // Sinon « all » tombe dans le paramètre (D78) — le serveur le dit en
    // commentaire, et l'ordre des lignes est ce qui le garantit.
    const routes = lire('apps/auth-service/src/routes/auth.router.ts');
    const iAll = routes.indexOf('/auth/me/sessions/all');
    const iJti = routes.indexOf('/auth/me/sessions/:jti');
    expect(iAll).toBeGreaterThan(-1);
    expect(iJti).toBeGreaterThan(-1);
    expect(iAll).toBeLessThan(iJti);
  });

  it('le mobile peut ÉMETTRE les quatre', () => {
    const api = sansCommentaires(lire('apps/mobile/src/lib/api/privacy.api.ts'));
    expect(api).toContain("'/auth/me/sessions'");
    expect(api).toContain('/auth/me/sessions/${jti}');
    expect(api).toContain("'/auth/me/sessions/all'");
    for (const fn of ['listerMesAppareils', 'deconnecterUnAppareil', 'deconnecterLesAutresAppareils', 'deconnecterPartout']) {
      expect(api).toContain(`export function ${fn}(`);
    }
  });

  it('et LIRE tous les champs servis — un champ non déclaré est jeté au JSON.parse', () => {
    const contrat = lire('packages/libs/api-contracts/src/admin/member-sessions.schema.ts');
    const debut = contrat.indexOf('MemberSessionItemSchema');
    expect(debut).toBeGreaterThan(-1);
    // La tranche finit à l'IDENTIFIANT du schéma, pas au premier `.meta(` :
    // `device` en porte un EN LIGNE, qui coupait la tranche à cinq champs sur
    // sept. *Une ancre doit être unique, sinon elle coupe au premier homonyme.*
    const bloc = contrat.slice(debut, contrat.indexOf('id: "MemberSessionItem"', debut));
    // *On vise un usage, jamais une orthographe* : le premier jet exigeait SIX
    // espaces d'indentation là où le fichier en a quatre, et le plancher
    // ci-dessous l'a attrapé. On cherche donc « un champ zod », pas une colonne.
    const champs = [...bloc.matchAll(/([a-zA-Z]+):\s*z\./g)].map((m) => m[1]);
    expect(champs.length).toBeGreaterThanOrEqual(7);
    const mien = lire('apps/mobile/src/lib/mes-appareils.ts');
    for (const c of champs) expect(mien).toContain(`${c}:`);
  });

  it('la porte existe depuis la page Sécurité', () => {
    const securite = sansCommentaires(lire('apps/mobile/src/app/securite/index.tsx'));
    expect(securite).toContain("router.push('/securite/appareils')");
    expect(securite).toContain("t('appareils.rangee')");
  });
});

describe('les libellés existent dans les DEUX dictionnaires', () => {
  const dico = (langue: 'fr' | 'en') =>
    JSON.parse(lire(`apps/mobile/messages/${langue}/tabs.json`)) as Record<string, Record<string, string>>;

  it('toutes les clés de l’écran, en français ET en anglais', () => {
    const utilisees = [...sansCommentaires(lire(ECRAN)).matchAll(/t\('appareils\.([a-zA-Z]+)'/g)].map((m) => m[1]);
    expect(utilisees.length).toBeGreaterThanOrEqual(12);
    for (const langue of ['fr', 'en'] as const) {
      for (const cle of new Set(utilisees)) {
        expect(typeof dico(langue).appareils[cle]).toBe('string');
      }
    }
  });

  it('les trois pluriels traitent le zéro ou l’unité', () => {
    for (const langue of ['fr', 'en'] as const) {
      const d = dico(langue).appareils;
      expect(d.fait).toContain('=0');
      expect(d.fait).toContain('one');
      expect(d.confirmerLesAutresCorps).toContain('one');
    }
  });
});
