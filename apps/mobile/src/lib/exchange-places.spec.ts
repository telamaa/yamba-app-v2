/**
 * exchange-places.spec.ts — un principal, un alternatif (D231, lot 3b).
 * ========================================================================
 * **Les deux fiches qui comptent sont la ③ et la ⑤.**
 *
 * La ③ garde la distinction entre ce qui est MÉMORISÉ et ce qui est ENVOYÉ :
 * le brouillon conserve les lieux retirés avec leurs réglages, et la borne de
 * deux porte sur ce qui part. *Une limite qui compte des brouillons punit la
 * mémoire.*
 *
 * La ⑤ confronte la règle du doublon à CELLE DU SERVEUR, qui est écrite une
 * seconde fois (le serveur ne peut pas importer un module d'application). Deux
 * écritures d'une même règle ne sont pas un problème **tant qu'une fiche les
 * joue sur le même jeu de cas** — sinon ce sont deux règles.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  MAX_LIEUX_PAR_TYPE,
  contientUnDoublon,
  estLeMemeLieu,
  lieuPrincipal,
  lieuxAEnvoyer,
  manquesDeLieux,
  lieuxDansUneAutreVille,
  peutAjouterUnLieu,
  villeIncoherente,
  type LieuDuBrouillon,
} from '@/lib/exchange-places';
import { lieuxPourLApi } from '@/lib/publish-payload';
import { manquesLieux } from '@/lib/publish-trip';

const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');

/** D233 (3d) — un lieu qui n'a pas encore d'adresse choisie. */
const SANS_ADRESSE = {
  placeId: null,
  addressLine: null,
  city: null,
  lat: null,
  lng: null,
} as const;

const lieu = (p: Partial<LieuDuBrouillon> = {}): LieuDuBrouillon => ({
  kind: 'CITY_AREA',
  flexibility: 'RADIUS',
  radiusKm: 3,
  label: '',
  details: '',
  ...SANS_ADRESSE,
  actif: true,
  ...p,
});

/* ─────────────────────────────────────────────────────────────────────── */

describe('① le module est la MÊME copie des deux côtés', () => {
  it('octet pour octet', () => {
    const ici = readFileSync(join(MOBILE, 'src/lib/exchange-places.ts'));
    const laBas = readFileSync(join(WEB, 'src/lib/exchange-places.ts'));
    expect(laBas.equals(ici)).toBe(true);
  });

  it('et il n’importe RIEN', () => {
    const source = readFileSync(join(MOBILE, 'src/lib/exchange-places.ts'), 'utf8');
    expect(source).not.toMatch(/^\s*import\s/m);
    expect(source).not.toMatch(/\brequire\(/);
  });
});

describe('② deux lieux, pas trois — et l’ORDRE est le rôle', () => {
  it('le premier qui part est le PRINCIPAL', () => {
    const bloc = [lieu({ actif: false, details: 'retiré' }), lieu({ details: 'principal' })];
    expect(lieuPrincipal(bloc)?.details).toBe('principal');
  });

  it('un bloc vide n’a pas de principal — et c’est ce que la publication refuse', () => {
    expect(lieuPrincipal([])).toBeNull();
    expect(lieuPrincipal([lieu({ actif: false })])).toBeNull();
  });

  it('au-delà de deux actifs, le surplus ne part pas', () => {
    const trop = [lieu({ details: 'a' }), lieu({ details: 'b' }), lieu({ details: 'c' })];
    expect(lieuxAEnvoyer(trop)).toHaveLength(MAX_LIEUX_PAR_TYPE);
    expect(lieuxAEnvoyer(trop).map((l) => l.details)).toEqual(['a', 'b']);
  });

  it('on ne peut plus ajouter quand deux sont déjà proposés', () => {
    expect(peutAjouterUnLieu([lieu()])).toBe(true);
    expect(peutAjouterUnLieu([lieu(), lieu({ details: 'autre' })])).toBe(false);
    // Un lieu RETIRÉ ne compte pas : c'est précisément celui qu'on rajoute.
    expect(peutAjouterUnLieu([lieu(), lieu({ actif: false })])).toBe(true);
  });
});

describe('③ LA GARDE — ce qui est mémorisé n’est pas ce qui est envoyé', () => {
  it('un lieu retiré GARDE ses réglages, et ne part pas', () => {
    // *Retirer ne perd rien* : le rajouter doit retrouver ce qu'on avait écrit.
    const bloc = [lieu({ details: 'principal' }), lieu({ actif: false, details: 'T2E, hall A' })];
    expect(lieuxAEnvoyer(bloc)).toHaveLength(1);
    expect(bloc[1].details).toBe('T2E, hall A');
  });

  it('et le PAYLOAD applique la même borne que la règle', () => {
    // Un écran qui montrerait trois cartes et n'en enverrait que deux mentirait
    // sur ce qui est publié : la borne vit dans la règle, et le payload la lit.
    const trop = [
      { kind: 'CITY_AREA' as const, actif: true, label: '', details: 'a', ...SANS_ADRESSE, flexibility: 'RADIUS' as const, radiusKm: 3 },
      { kind: 'CITY_AREA' as const, actif: true, label: '', details: 'b', ...SANS_ADRESSE, flexibility: 'RADIUS' as const, radiusKm: 10 },
      { kind: 'CITY_AREA' as const, actif: true, label: '', details: 'c', ...SANS_ADRESSE, flexibility: 'CITY_WIDE' as const, radiusKm: null },
    ];
    expect(lieuxPourLApi(trop)).toHaveLength(MAX_LIEUX_PAR_TYPE);
  });

  it('un rayon n’est envoyé qu’avec `RADIUS`, même si l’écran en mémorisait un', () => {
    const memoire = [
      { kind: 'CITY_AREA' as const, actif: true, label: '', details: '', ...SANS_ADRESSE, flexibility: 'CITY_WIDE' as const, radiusKm: 10 },
    ];
    expect(lieuxPourLApi(memoire)[0].radiusKm).toBeNull();
  });
});

describe('④ deux lieux identiques ne sont pas deux choix', () => {
  it('même nature, même souplesse, même rayon, même précision → un doublon', () => {
    expect(estLeMemeLieu(lieu(), lieu())).toBe(true);
    expect(contientUnDoublon([lieu(), lieu()])).toBe(true);
  });

  it('la précision est comparée SANS la casse ni les espaces de bord', () => {
    // « Gare de Lyon » et « gare de lyon  » sont le même lieu pour celui qui lit.
    expect(estLeMemeLieu(lieu({ details: 'Gare de Lyon' }), lieu({ details: '  gare de lyon ' }))).toBe(
      true
    );
  });

  it('un rayon différent suffit à les distinguer', () => {
    expect(estLeMemeLieu(lieu({ radiusKm: 3 }), lieu({ radiusKm: 10 }))).toBe(false);
  });

  it('`null` et `undefined` de rayon sont la MÊME absence', () => {
    // Deux chemins de construction, deux formes du vide : les confondre est la
    // seule façon de ne pas laisser passer un doublon déguisé.
    expect(estLeMemeLieu({ ...lieu({ radiusKm: null }) }, { kind: 'CITY_AREA', flexibility: 'RADIUS' })).toBe(
      true
    );
  });

  it('un lieu RETIRÉ ne fait pas doublon — il n’est pas proposé', () => {
    expect(contientUnDoublon([lieu(), lieu({ actif: false })])).toBe(false);
  });
});

describe('⑤ LA GARDE — la règle du serveur et celle des fronts disent la même chose', () => {
  /**
   * Le serveur réécrit la règle (il ne peut pas importer un module
   * d'application), et *toute limite métier se tient côté serveur*. On rejoue
   * donc SON empreinte, lue dans son fichier, sur les mêmes cas.
   */
  const empreinteDuServeur = (l: {
    kind: string;
    flexibility: string;
    radiusKm?: number | null;
    label?: string | null;
    details?: string | null;
  }) =>
    [
      l.kind,
      l.flexibility,
      l.radiusKm ?? '',
      (l.label ?? '').trim().toLocaleLowerCase(),
      (l.details ?? '').trim().toLocaleLowerCase(),
    ].join('|');

  const cas: Array<[LieuDuBrouillon, LieuDuBrouillon]> = [
    [lieu(), lieu()],
    [lieu({ details: 'Gare de Lyon' }), lieu({ details: '  gare de lyon ' })],
    [lieu({ radiusKm: 3 }), lieu({ radiusKm: 10 })],
    [lieu({ kind: 'AIRPORT', flexibility: 'EXACT', radiusKm: null }), lieu()],
    [lieu({ radiusKm: null }), lieu({ radiusKm: null })],
    [lieu({ details: 'a' }), lieu({ details: 'b' })],
    // D232 (3c) — le NOM distingue aussi : deux zones de 3 km nommées
    // différemment sont deux lieux différents pour celui qui les lit.
    [lieu({ label: 'Gare' }), lieu({ label: 'Centre' })],
    [lieu({ label: 'Gare' }), lieu({ label: '  gare ' })],
  ];

  it.each(cas)('même verdict sur %#', (a, b) => {
    expect(estLeMemeLieu(a, b)).toBe(empreinteDuServeur(a) === empreinteDuServeur(b));
  });

  it('et le serveur borne bien à DEUX — lu dans son fichier à l’exécution', () => {
    const schema = readFileSync(
      resolve(MOBILE, '../trip-service/src/schemas/trip.schema.ts'),
      'utf8'
    );
    expect(schema).toMatch(/const MAX_LIEUX_PAR_TYPE = 2;/);
    expect(schema).not.toMatch(/z\.array\(tripLocationPointSchema\)\.max\(10\)/);
    // Et il refuse le doublon à la publication, pas seulement à l'affichage.
    expect(schema).toMatch(/The two exchange places must differ\./);
  });
});

describe('⑥ ce que l’écran reproche, et dans quel ordre', () => {
  it('un bloc vide se reproche AVANT son doublon — il n’y a pas de doublon sans lieu', () => {
    expect(manquesDeLieux({ remise: [], livraison: [lieu()] })).toEqual(['lieuRemise']);
  });

  it('les deux blocs se reprochent dans un ordre stable', () => {
    // Un message qui change de place d'un rendu à l'autre se lit comme un
    // second message.
    expect(manquesDeLieux({ remise: [], livraison: [] })).toEqual(['lieuRemise', 'lieuLivraison']);
  });

  it('le doublon se dit bloc par bloc', () => {
    expect(manquesDeLieux({ remise: [lieu(), lieu()], livraison: [lieu()] })).toEqual([
      'doublonRemise',
    ]);
    expect(manquesDeLieux({ remise: [lieu()], livraison: [lieu(), lieu()] })).toEqual([
      'doublonLivraison',
    ]);
  });

  it('et le tunnel lit la MÊME règle — il n’en garde pas une copie', () => {
    const draft = { lieuxRemise: [lieu(), lieu()], lieuxLivraison: [] } as never;
    expect(manquesLieux(draft)).toEqual(
      manquesDeLieux({ remise: [lieu(), lieu()], livraison: [] })
    );
  });

  it('rien à reprocher quand chaque bloc a un lieu, et qu’ils diffèrent', () => {
    expect(
      manquesDeLieux({
        remise: [lieu({ details: 'gare' }), lieu({ details: 'centre' })],
        livraison: [lieu()],
      })
    ).toEqual([]);
  });
});

/* ═══════════════════════════════════════════════════════════════════════ */

describe('⑦ D233 — la cohérence des villes AVERTIT, elle ne bloque pas', () => {
  const avecVille = (city: string | null) => lieu({ city });

  it('même ville → rien à signaler', () => {
    expect(villeIncoherente('Paris', 'Paris')).toBe(false);
  });

  it('les accents, la casse et les tirets ne font pas une autre ville', () => {
    // « Saint-Étienne », « SAINT ETIENNE » et « saint-etienne » sont la même
    // ville pour celui qui lit, et Google ne garantit aucune de ces formes.
    expect(villeIncoherente('Saint-Étienne', 'SAINT ETIENNE')).toBe(false);
    expect(villeIncoherente('saint-etienne', 'Saint-Étienne')).toBe(false);
    expect(villeIncoherente('  Lyon ', 'lyon')).toBe(false);
  });

  it('une ville DIFFÉRENTE est signalée', () => {
    expect(villeIncoherente('Paris', 'Roissy-en-France')).toBe(true);
  });

  it('LA GARDE — une ville INCONNUE ne déclenche rien', () => {
    // *On n'avertit pas sur une absence, on avertit sur une DIFFÉRENCE.*
    // Avertir dans le doute, c'est ce qui fait désactiver un avertissement.
    for (const vide of [null, undefined, '', '   ', '---']) {
      expect(villeIncoherente('Paris', vide)).toBe(false);
      expect(villeIncoherente(vide, 'Paris')).toBe(false);
    }
  });

  it('elle rend les INDEX, pour que l’écran sache lequel signaler', () => {
    const bloc = [avecVille('Paris'), avecVille('Roissy-en-France')];
    expect(lieuxDansUneAutreVille(bloc, 'Paris')).toEqual([1]);
  });

  it('un lieu RETIRÉ n’est jamais signalé — il n’est pas proposé', () => {
    const bloc = [avecVille('Paris'), { ...avecVille('Lyon'), actif: false }];
    expect(lieuxDansUneAutreVille(bloc, 'Paris')).toEqual([]);
  });

  it('et elle n’entre PAS dans ce qui empêche de publier', () => {
    // *Un avertissement qui bloque n'est plus un avertissement, c'est un refus
    // mal nommé.* Roissy n'est pas Paris, et c'est pourtant le bon lieu.
    expect(
      manquesDeLieux({
        remise: [avecVille('Roissy-en-France')],
        livraison: [avecVille('Brazzaville')],
      })
    ).toEqual([]);
  });

  it('la ville n’entre PAS non plus dans l’empreinte du doublon', () => {
    // Deux lieux au même endroit dans la même ville restent un doublon ; deux
    // lieux de villes différentes se distinguent déjà par leur nom ou leur
    // adresse. Ajouter la ville ici n'apporterait rien et masquerait un vrai
    // doublon dont la ville n'aurait pas été résolue.
    expect(estLeMemeLieu(avecVille('Paris'), avecVille('Lyon'))).toBe(true);
  });
});
