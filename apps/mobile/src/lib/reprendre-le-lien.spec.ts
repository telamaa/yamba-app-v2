/**
 * reprendre-le-lien.spec.ts — un lien partagé se reprend (D138).
 * ================================================================
 * Ce que ces fiches tiennent :
 *   ① couper n'est proposé que s'il y a quelque chose à couper — une porte qui
 *     ne mène nulle part est le défaut de D134 ;
 *   ② la phrase n'affirme que le VRAI : le serveur sait qu'un lien a été CRÉÉ,
 *     jamais que le membre l'a envoyé (la feuille de partage se referme) ;
 *   ③ la confirmation est l'alerte native destructive (D131 4A) ;
 *   ④ l'app ne recrée RIEN elle-même : repartager après une coupure rend un
 *     jeton neuf parce que le SERVEUR le décide (D138 0B) ;
 *   ⑤ les deux fronts disent la même chose, dans les deux langues.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const MOBILE = resolve(__dirname, '../..');
const DEPOT = resolve(MOBILE, '../..');
const lire = (chemin: string) => readFileSync(join(MOBILE, chemin), 'utf8');
const lireAuDepot = (chemin: string) => readFileSync(join(DEPOT, chemin), 'utf8');

const dico = (langue: 'fr' | 'en') =>
  (JSON.parse(lire(`messages/${langue}/shipment.json`)) as Record<string, Record<string, Record<string, string>>>).trackingLink;
const dicoSite = (langue: 'fr' | 'en') =>
  (JSON.parse(lireAuDepot(`apps/user-ui/messages/${langue}/bookingTracker.json`)) as Record<string, any>).trackingLink;

const ECRAN = () => lire('src/app/shipment/[id]/index.tsx');
const API = () => lire('src/lib/api/tracking-link.api.ts');

describe('D138 ① — couper n’est proposé que s’il y a un lien', () => {
  it('le bloc est gardé par le fait SERVI', () => {
    expect(ECRAN()).toContain('shipment.trackingLinkIssuedAt ?');
  });

  it('le DTO le déclare, et il peut être nul', () => {
    expect(lire('src/lib/api/shipment.api.ts')).toContain('trackingLinkIssuedAt?: string | null');
  });

  it('aucune déduction : l’app ne regarde pas le statut pour décider', () => {
    const ecran = ECRAN();
    expect(ecran).not.toMatch(/trackingLinkIssuedAt\s*=\s*(phase|shipment\.status)/);
  });
});

describe('D138 ② — la phrase n’affirme que le vrai', () => {
  it.each(['fr', 'en'] as const)('%s : « un lien est ACTIF », jamais « tu l’as envoyé »', (langue) => {
    const phrase = dico(langue).active as unknown as string;
    expect(phrase).toMatch(/\{date\}/);
    // Le serveur ne sait pas si la feuille de partage a été validée.
    expect(phrase).not.toMatch(/envoyé|partagé|sent|shared/i);
  });

  it('la date se lit dans la langue du lecteur (D108)', () => {
    expect(ECRAN()).toContain('formatLongDate(shipment.trackingLinkIssuedAt, locale)');
  });
});

describe('D138 ③ — la confirmation est l’alerte native destructive', () => {
  const geste = () => {
    const code = ECRAN();
    const debut = code.indexOf('const couperLeLien');
    const fin = code.indexOf('const shareCode');
    expect(debut).toBeGreaterThan(0);
    expect(fin).toBeGreaterThan(debut); // une tranche vide passerait tous les not.toContain (D98)
    return code.slice(debut, fin);
  };

  it('Alert.alert, destructive, avec sa sortie', () => {
    const bloc = geste();
    expect(bloc).toContain('Alert.alert');
    expect(bloc).toContain("style: 'destructive'");
    expect(bloc).toContain("style: 'cancel'");
  });

  it('et l’app RELIT après avoir coupé : elle n’efface pas de son côté', () => {
    // Le fait est servi : on ne le simule pas localement, on redemande.
    expect(geste()).toContain('await load()');
  });

  it('l’échec se dit', () => {
    expect(geste()).toContain('setTrackingError(true)');
  });
});

describe('D138 ④ — c’est le serveur qui refait le jeton, pas l’app', () => {
  it('couper est un DELETE sur le même endpoint', () => {
    const api = API();
    expect(api).toContain("method: 'DELETE'");
    expect(api).toContain('/deals/${dealId}/tracking-link');
  });

  it('l’app ne fabrique aucun jeton ni aucune URL', () => {
    const api = API();
    expect(api).not.toMatch(/randomBytes|Math\.random|base64url/);
    expect(api).not.toMatch(/https?:\/\/[^\s'"`]*yamba\.(com|app)/);
  });

  it('et la réponse idempotente est lue telle quelle', () => {
    // `revoked: false` (rien à couper) n'est PAS une erreur.
    expect(API()).toContain('reponse.revoked === true');
  });

  it('la règle serveur est bien celle qui refait le jeton', () => {
    const service = lireAuDepot('apps/deal-service/src/services/tracking-link.service.ts');
    expect(service).toContain('} else if (link.revokedAt) {');
    expect(service).toContain('data: { token: newToken(), revokedAt: null, createdAt: new Date() }');
  });
});

describe('D138 ⑤ — les deux fronts disent la même chose', () => {
  it.each(['fr', 'en'] as const)('%s : la phrase d’état et le geste sont partagés', (langue) => {
    expect(dico(langue).active).toBe(dicoSite(langue).active);
    expect(dico(langue).cut).toBe(dicoSite(langue).cut);
  });

  it('les deux langues ne sont pas la même chaîne', () => {
    const fr = dico('fr');
    const en = dico('en');
    for (const cle of ['active', 'cut', 'cutTitle', 'cutBody', 'cutDone']) {
      expect(en[cle]).not.toBe(fr[cle]);
    }
  });

  it('le corps de l’alerte dit ce que le membre RÉCUPÈRE, pas seulement ce qu’il perd', () => {
    // Couper n'est pas définitif : il pourra repartager. Le dire évite le
    // renoncement par peur, et c'est vrai depuis D138 0B.
    expect(dico('fr').cutBody).toMatch(/nouveau/i);
    expect(dico('en').cutBody).toMatch(/new/i);
  });
});
