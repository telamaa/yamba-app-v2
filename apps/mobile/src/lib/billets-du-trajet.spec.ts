/**
 * billets-du-trajet.spec.ts — retirer une pièce qu'on a déposée (R32.3, D292)
 * ============================================================================
 * Deux natures, et la seconde garde ce qui n'est pas encore écrit :
 *
 *   ① la **règle** — lire les billets, savoir si le badge tombe, classer un refus ;
 *   ② l'**écran et l'appel** — le geste est au bon endroit, il ne replique pas
 *     une garantie du serveur, et il relit au lieu de déduire.
 *
 * Les fiches qui lisent du code **dépouillent les commentaires d'abord** : ce
 * lot en est farci (« imagekit », « idempotente », « badge ») pour raconter ce
 * qu'il NE fait pas.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import {
  CODES_DU_SERVEUR,
  ETATS_DU_DOCUMENT,
  TYPE_DU_BILLET,
  billetsDuTrajet,
  cleDuRefus,
  leBadgeTombe,
  offreDeRetrait,
} from './billets-du-trajet';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const SRC = resolve(__dirname, '..');
const lire = (p: string) => readFileSync(resolve(SRC, p), 'utf8');

const doc = (o: Record<string, unknown>) => ({ type: TYPE_DU_BILLET, ...o });

/* ══ ① LA RÈGLE ═══════════════════════════════════════════════════════════ */

describe('billetsDuTrajet — lire ce qui arrivait déjà', () => {
  it('ne garde que les billets, pas les autres pièces', () => {
    const trajet = {
      documents: [
        doc({ id: 'a', status: 'VERIFIED', url: 'u1' }),
        { type: 'IDENTITY', id: 'b', status: 'VERIFIED', url: 'u2' },
        doc({ id: 'c', status: 'PENDING', url: 'u3' }),
      ],
    };
    expect(billetsDuTrajet(trajet).map((b) => b.id)).toEqual(['a', 'c']);
  });

  /**
   * **UN DOCUMENT SANS IDENTIFIANT EST IGNORÉ**, et ce n'est pas de la
   * prudence gratuite : sans `id`, aucun retrait n'est possible. *Une rangée
   * qui ne mène à rien est pire qu'une rangée absente* — c'est la règle de
   * D156 (« un bouton qui mène à un refus connu d'avance est un piège »).
   */
  it('ignore un billet sans identifiant : on ne pourrait pas le retirer', () => {
    const trajet = { documents: [doc({ status: 'PENDING', url: 'u' }), doc({ id: '  ', url: 'u' })] };
    expect(billetsDuTrajet(trajet)).toEqual([]);
  });

  it('garde un état inconnu comme `null` au lieu de le deviner', () => {
    const trajet = { documents: [doc({ id: 'a', status: 'SOMETHING_NEW', url: 'u' })] };
    expect(billetsDuTrajet(trajet)).toEqual([{ id: 'a', etat: null, url: 'u' }]);
  });

  it('accepte la vue PARTIELLE de la liste, qui ne sert que quatre champs', () => {
    // `GET /trips/my` fait un `select` {id, type, status, url} ; la vue détail
    // sert tout. *Un lecteur qui exige la forme complète casse sur celle qui ne
    // la donne pas.*
    const trajet = { documents: [{ id: 'a', type: TYPE_DU_BILLET, status: 'VERIFIED', url: 'u' }] };
    expect(billetsDuTrajet(trajet)).toHaveLength(1);
  });

  it.each([
    ['rien', undefined],
    ['null', null],
    ['une chaîne', 'documents'],
    ['un trajet sans documents', {}],
    ['des documents qui ne sont pas un tableau', { documents: {} }],
    ['un tableau de n’importe quoi', { documents: [null, 3, 'x'] }],
  ])('ne lève pas et rend une liste vide sur %s', (_quoi, entree) => {
    expect(billetsDuTrajet(entree)).toEqual([]);
  });

  it('les trois états du contrat, et pas un de plus', () => {
    expect(ETATS_DU_DOCUMENT).toEqual(['PENDING', 'VERIFIED', 'REJECTED']);
  });
});

describe('leBadgeTombe — annoncer ce que le SERVEUR va faire', () => {
  /**
   * **LA QUESTION N'EST PAS « CE BILLET EST-IL VÉRIFIÉ ? »** mais « en restera-
   * t-il un vérifié après ? » — parce que le serveur recalcule la SYNTHÈSE
   * (`syncTripTicketStatus`), pas l'état du document retiré.
   *
   * *Annoncer une conséquence que le serveur n'appliquera pas est pire que de
   * ne rien annoncer : la fois suivante, plus personne ne lit
   * l'avertissement.*
   */
  const b = (id: string, etat: 'PENDING' | 'VERIFIED' | 'REJECTED') => ({ id, etat, url: null });

  it('tombe quand on retire le SEUL billet vérifié', () => {
    expect(leBadgeTombe([b('a', 'VERIFIED')], 'a')).toBe(true);
  });

  it('ne tombe PAS s’il en reste un autre vérifié', () => {
    expect(leBadgeTombe([b('a', 'VERIFIED'), b('b', 'VERIFIED')], 'a')).toBe(false);
  });

  it('ne tombe pas quand on retire un billet en attente ou refusé', () => {
    const billets = [b('a', 'VERIFIED'), b('b', 'PENDING'), b('c', 'REJECTED')];
    expect(leBadgeTombe(billets, 'b')).toBe(false);
    expect(leBadgeTombe(billets, 'c')).toBe(false);
  });

  it('ne tombe pas quand il n’y avait aucun badge à perdre', () => {
    expect(leBadgeTombe([b('a', 'PENDING'), b('b', 'REJECTED')], 'a')).toBe(false);
  });

  it('un état inconnu ne compte pas comme vérifié', () => {
    expect(leBadgeTombe([{ id: 'a', etat: null, url: null }], 'a')).toBe(false);
  });
});

describe('offreDeRetrait — et ce qu’elle NE décide pas', () => {
  it('offre dès qu’il y a un billet', () => {
    expect(offreDeRetrait([{ id: 'a', etat: 'PENDING', url: null }])).toBe(true);
    expect(offreDeRetrait([])).toBe(false);
  });

  /**
   * **AUCUNE CONDITION D'ÉTAT DU TRAJET N'EST RECOPIÉE ICI.** La machine à
   * états du serveur n'en impose aucune pour cette route, et *le front reflète
   * ce que l'API autorise, il ne décide jamais* (règle non négociable).
   */
  it('ne regarde NI le statut du trajet, NI l’état du billet', () => {
    const source = sansCommentaires(lire('lib/billets-du-trajet.ts'));
    expect(source).not.toMatch(/PUBLISHED|PAUSED|DRAFT|CANCELLED/);
    const debut = source.indexOf('export function offreDeRetrait');
    const corps = source.slice(debut, source.indexOf('\n}', debut));
    expect(corps).not.toContain('etat');
  });
});

describe('cleDuRefus — et le cas que le serveur traite en SUCCÈS', () => {
  it.each(CODES_DU_SERVEUR)('%s a sa phrase', (code) => {
    expect(cleDuRefus(code)).toBe(`erreurs.${code}`);
  });

  it.each([['rien', undefined], ['null', null], ['un inconnu', 'BOOM'], ['un nombre', 500]])(
    'retombe sur la phrase générique pour %s',
    (_quoi, code) => {
      expect(cleDuRefus(code)).toBeNull();
    }
  );

  /**
   * **PAS DE PHRASE POUR « DÉJÀ SUPPRIMÉ », et c'est le point.** Le serveur
   * répond **200** dans ce cas (dette D-3) : *prévoir une phrase pour un cas
   * que le serveur traite comme un succès apprendrait au lecteur à s'en
   * méfier.*
   */
  it('ne prévoit aucune phrase pour un « déjà supprimé »', () => {
    expect(CODES_DU_SERVEUR).not.toContain('ALREADY_REMOVED');
    const source = sansCommentaires(lire('lib/billets-du-trajet.ts'));
    expect(source).not.toMatch(/ALREADY|DEJA_SUPPRIME/);
  });
});

/* ══ ② L'APPEL ET L'ÉCRAN ═════════════════════════════════════════════════ */

describe('l’appel ne fait QUE ce que le serveur attend', () => {
  const API = sansCommentaires(lire('lib/api/publish.api.ts'));

  it('une seule requête : le serveur supprime lui-même le fichier ImageKit', () => {
    const debut = API.indexOf('export async function retirerLeBillet');
    expect(debut).toBeGreaterThanOrEqual(0); // la tranche prouve sa borne (D98)
    const corps = API.slice(debut, API.indexOf('\n}', debut));
    expect(corps).toContain("method: 'DELETE'");
    expect([...corps.matchAll(/apiFetch/g)]).toHaveLength(1);
    // Et surtout PAS la route de l'autre cas, celle du site.
    expect(corps).not.toContain('imagekit');
  });

  /**
   * **AUCUNE GARDE CONTRE LE DOUBLE APPEL.** La route est idempotente (dette
   * D-3). *Un garde client qui réplique une garantie serveur est une seconde
   * vérité qui finira par diverger.*
   */
  it('ne garde pas contre un second clic : la route est idempotente', () => {
    const debut = API.indexOf('export async function retirerLeBillet');
    const corps = API.slice(debut, API.indexOf('\n}', debut));
    expect(corps).not.toMatch(/if \(|enVol|dejaRetire/);
  });
});

describe('l’écran met le geste là où il porte', () => {
  const ECRAN = sansCommentaires(lire('app/trips/mine.tsx'));

  it('le bloc vit dans la carte, PAS dans la rangée du cycle de vie', () => {
    const bloc = ECRAN.indexOf('offreDeRetrait(billets)');
    expect(bloc).toBeGreaterThanOrEqual(0);
    const actions = ECRAN.indexOf('<View style={styles.actions}>');
    expect(actions).toBeGreaterThan(bloc);
  });

  /**
   * **`actionMiseEnAvant` GARDE SA RÈGLE** — une action par carte (D282 1H) :
   * le retrait n'y entre pas, comme le redépôt de D129 n'y était pas entré.
   */
  it('n’ajoute aucune action à la rangée du cycle de vie', () => {
    const regle = sansCommentaires(lire('lib/mes-trajets.ts'));
    const debut = regle.indexOf('export function actionMiseEnAvant');
    const corps = regle.slice(debut, regle.indexOf('\n}', debut));
    expect(corps).not.toMatch(/retirer|billet/i);
  });

  /**
   * **LA CONFIRMATION NOMME LA CONSÉQUENCE, et elle en a DEUX versions.** *Une
   * sortie qui détruit se paie une fois, en silence, et sans deuxième chance*
   * (D283 1F) — donc on dit la perte du badge quand elle arrive, et seulement
   * quand elle arrive.
   */
  it('la confirmation choisit sa phrase selon la perte du badge', () => {
    expect(ECRAN).toContain('leBadgeTombe(billets, billet.id)');
    expect(ECRAN).toContain("perteDuBadge ? t('ticket.removeBadgeWarning') : t('ticket.removeBody')");
  });

  /**
   * **ON RELIT, ON NE DÉDUIT PAS.** La synthèse du billet et le badge sont
   * calculés par le serveur : *un écran qui déduit ce que le serveur recalcule
   * invente une seconde vérité.*
   */
  it('relit la liste après un retrait au lieu de retirer la rangée', () => {
    const debut = ECRAN.indexOf('await retirerLeBillet(');
    expect(debut).toBeGreaterThanOrEqual(0);
    const suite = ECRAN.slice(debut, debut + 200);
    expect(suite).toContain('await recharger()');
    expect(suite).not.toMatch(/filter\(|setBruts\(/);
  });

  it.each(['fr', 'en'] as const)('%s : les textes du retrait existent', (langue) => {
    const d = JSON.parse(lire(`../messages/${langue}/myTrips.json`)) as {
      ticket: Record<string, unknown>;
      erreurs: Record<string, string>;
    };
    for (const cle of [
      'removeSection',
      'removeItem',
      'stateUnknown',
      'removeConfirm',
      'removeAccessible',
      'removeTitle',
      'removeBody',
      'removeBadgeWarning',
      'removeCancel',
      'removeError',
    ]) {
      expect(typeof d.ticket[cle]).toBe('string');
      expect(String(d.ticket[cle]).trim().length).toBeGreaterThan(0);
    }
    // Les trois états, et les trois refus — ce sont des clés CALCULÉES
    // (`ticket.state.${etat}`, `erreurs.${code}`), l'angle mort de D83.
    for (const etat of ETATS_DU_DOCUMENT) {
      expect(typeof (d.ticket.state as Record<string, string>)[etat]).toBe('string');
    }
    for (const code of CODES_DU_SERVEUR) {
      expect(typeof d.erreurs[code]).toBe('string');
    }
  });

  /**
   * **L'AVERTISSEMENT DIT CE QUE ÇA COÛTE, pas « es-tu sûr ».** On vise le
   * SENS (le badge et le classement sont nommés), pas une tournure.
   */
  it.each(['fr', 'en'] as const)('%s : l’avertissement nomme le badge', (langue) => {
    const d = JSON.parse(lire(`../messages/${langue}/myTrips.json`)) as {
      ticket: Record<string, string>;
    };
    expect(d.ticket.removeBadgeWarning.length).toBeGreaterThan(60);
    expect(d.ticket.removeBadgeWarning).toMatch(/badge/i);
  });
});
