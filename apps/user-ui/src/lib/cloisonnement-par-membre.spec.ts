/**
 * cloisonnement-par-membre.spec.ts — **R00.5**
 * =============================================
 * Les fiches épinglent des **propriétés**, jamais la forme d'un préfixe : si
 * `u:` devenait `m:`, la règle ne changerait pas et ces fiches ne devraient pas
 * rougir pour autant. Elles passent donc toutes par `cleCloisonnee`.
 */
import {
  CLES_DAPPAREIL,
  ESPACE_ANONYME,
  cleCloisonnee,
  clesAMigrer,
  clesAOublierAuDepart,
  clesDesAutresMembres,
  espaceDe,
  estCloisonnee,
  estUneCleDAppareil,
} from './cloisonnement-par-membre';

const A = '69e2847355ce6c6ed0c24eea';
const B = '6a5c1d3b8faeca66b436c0eb';

describe('R00.5 ① une donnée de membre ne se lit que depuis son espace', () => {
  it('deux membres ne partagent JAMAIS une clé', () => {
    expect(cleCloisonnee(A, 'booking.draft:t1')).not.toBe(cleCloisonnee(B, 'booking.draft:t1'));
  });

  it('et la clé NUE n’est jamais rendue — ce serait le défaut d’origine', () => {
    // Une clé nue est lisible par tous les comptes : c'est exactement ce que le
    // cloisonnement supprime. Aucun repli ne doit y ramener.
    for (const id of [A, B, null, undefined, '', '   ']) {
      expect(cleCloisonnee(id, 'booking.draft:t1')).not.toBe('booking.draft:t1');
    }
  });

  it('un visiteur écrit dans l’espace anonyme, pas dans celui de personne', () => {
    expect(espaceDe(cleCloisonnee(null, 'x'))).toBe(ESPACE_ANONYME);
    expect(espaceDe(cleCloisonnee('  ', 'x'))).toBe(ESPACE_ANONYME);
  });

  it('un identifiant entouré d’espaces désigne le MÊME espace', () => {
    // Sans quoi un appelant distrait créerait un second espace au même membre,
    // et le membre perdrait ses données sans que rien ne le signale.
    expect(cleCloisonnee(` ${A} `, 'x')).toBe(cleCloisonnee(A, 'x'));
  });
});

describe('R00.5 ② ce qui appartient à l’APPAREIL ne se cloisonne pas', () => {
  it.each([...CLES_DAPPAREIL])('%s traverse inchangée', (cle) => {
    expect(cleCloisonnee(A, cle)).toBe(cle);
    expect(estUneCleDAppareil(cle)).toBe(true);
  });

  it('et une clé d’appareil n’est JAMAIS rendue par un effacement', () => {
    // Les ranger par membre les ferait oublier à chaque déconnexion — un
    // changement que personne n'a demandé (arbitrage D147).
    const toutes = [...CLES_DAPPAREIL, cleCloisonnee(A, 'booking.draft:t1')];
    expect(clesAOublierAuDepart(toutes)).toEqual([cleCloisonnee(A, 'booking.draft:t1')]);
    expect(clesDesAutresMembres(toutes, B)).toEqual([cleCloisonnee(A, 'booking.draft:t1')]);
  });
});

describe('R00.5 ③ l’effacement est un BALAYAGE DE PRÉFIXE, pas une liste', () => {
  it('une clé écrite demain est couverte sans être inscrite nulle part', () => {
    // C'est tout le remède : le module de nettoyage de D170 reposait sur une
    // liste fixe, et trois familles de clés DYNAMIQUES n'y figuraient pas.
    const demain = cleCloisonnee(A, 'une.famille.qui.nexiste.pas.encore:42');
    expect(clesAOublierAuDepart([demain])).toEqual([demain]);
  });

  it('le départ efface AUSSI l’espace anonyme', () => {
    // Un visiteur qui se déconnecte ne laisse rien non plus.
    const anonyme = cleCloisonnee(null, 'booking.draft:t1');
    expect(clesAOublierAuDepart([anonyme])).toEqual([anonyme]);
  });

  it('une clé non cloisonnée et inconnue n’est pas effacée à l’aveugle', () => {
    // Le balayage ne s'autorise que son propre préfixe : effacer ce qu'on ne
    // reconnaît pas serait s'arroger le stockage d'un autre code.
    expect(clesAOublierAuDepart(['un.truc.a-quelquun-dautre'])).toEqual([]);
  });

  it('et `estCloisonnee` refuse un préfixe sans espace', () => {
    expect(estCloisonnee('u:')).toBe(false);
    expect(estCloisonnee('u:sansdeuxpoints')).toBe(false);
    expect(estCloisonnee(cleCloisonnee(A, 'x'))).toBe(true);
  });
});

describe('R00.5 ④ l’arrivée d’un membre purge les AUTRES espaces', () => {
  it('les clés de A partent quand B arrive', () => {
    const toutes = [cleCloisonnee(A, 'draft:t1'), cleCloisonnee(B, 'draft:t1')];
    expect(clesDesAutresMembres(toutes, B)).toEqual([cleCloisonnee(A, 'draft:t1')]);
  });

  it('mais PAS les siennes, et pas l’espace anonyme', () => {
    // L'anonyme est candidat à la migration : le purger ici jetterait le
    // brouillon du visiteur au moment précis où il se connecte.
    const toutes = [cleCloisonnee(B, 'draft:t1'), cleCloisonnee(null, 'draft:t2')];
    expect(clesDesAutresMembres(toutes, B)).toEqual([]);
  });
});

describe('R00.5 ⑤ le visiteur qui se connecte ne perd pas son brouillon', () => {
  it('l’espace anonyme déménage dans celui du membre', () => {
    const anonyme = cleCloisonnee(null, 'booking.draft:t1');
    expect(clesAMigrer([anonyme], B)).toEqual([{ depuis: anonyme, vers: cleCloisonnee(B, 'booking.draft:t1') }]);
  });

  it('une clé DÉJÀ présente chez le membre n’est pas écrasée', () => {
    // La sienne gagne : elle est plus récente que ce qu'il a fait avant de se
    // nommer. *Une migration qui écrase ce qu'elle trouve est une perte.*
    const anonyme = cleCloisonnee(null, 'booking.draft:t1');
    const sienne = cleCloisonnee(B, 'booking.draft:t1');
    expect(clesAMigrer([anonyme, sienne], B)).toEqual([]);
  });

  it('les espaces des autres membres ne migrent jamais', () => {
    expect(clesAMigrer([cleCloisonnee(A, 'draft:t1')], B)).toEqual([]);
  });

  it('et un membre sans identifiant ne déclenche aucune migration', () => {
    const anonyme = cleCloisonnee(null, 'draft:t1');
    expect(clesAMigrer([anonyme], '')).toEqual([]);
    expect(clesAMigrer([anonyme], '   ')).toEqual([]);
    expect(clesAMigrer([anonyme], ESPACE_ANONYME)).toEqual([]);
  });

  it('la migration préserve un suffixe contenant des deux-points', () => {
    // `yamba.booking.pendingPayment:<tripId>` en contient un : découper sur le
    // PREMIER deux-points après l'espace est la seule découpe correcte.
    const anonyme = cleCloisonnee(null, 'booking.pendingPayment:abc:def');
    expect(clesAMigrer([anonyme], B)).toEqual([
      { depuis: anonyme, vers: cleCloisonnee(B, 'booking.pendingPayment:abc:def') },
    ]);
  });
});
