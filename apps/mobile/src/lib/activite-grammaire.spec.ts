/**
 * activite-grammaire.spec.ts — le carrefour parle la langue du système (D163)
 * =============================================================================
 * **D150 1G avait fait passer les trois LISTES** (envois, trajets, demandes) des cartes
 * dessinées à la main aux blocs arrondis à séparateurs en retrait — la brique `BlocDeReglages`
 * de D149, « le détail qui décide si une liste ressemble au système ». **L'écran qui les
 * ouvre avait été oublié** : on traversait deux grammaires en un geste.
 *
 * *Une règle qui vaut pour « les listes » et qu'on n'applique qu'aux fichiers nommés
 * `mine.tsx` n'est pas une règle, c'est une coïncidence de nommage.*
 *
 * Ces fiches gardent la FORME — et surtout **ce que le lot ne devait pas changer** : les
 * destinations, l'ordre (D134 1A), les compteurs à partir de un (D134 1B), la disparition
 * de la section d'attente. *Un lot de forme qui déplace une destination est un lot de
 * fond qui ne le dit pas.*
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const ECRAN = resolve(__dirname, '../app/(tabs)/activity.tsx');
const source = readFileSync(ECRAN, 'utf8');
/** La source SANS ses commentaires : ils citent `borderRadius` et les destinations. */
const code = sansCommentaires(source);

describe('la forme : les briques du système, plus rien de dessiné à la main', () => {
  it('le dépouillement a eu lieu (sinon la fiche est verte pour la pire raison)', () => {
    expect(code).toContain('export default function ActivityScreen');
    expect(code).not.toContain('coïncidence de nommage'); // une phrase d'en-tête
  });

  it('l’écran utilise les briques D149, comme les trois listes qu’il ouvre', () => {
    expect(code).toContain('BlocDeReglages');
    expect(code).toContain('RangeeDeReglage');
  });

  it('et il ne dessine plus ses rangées : aucun rayon à la main hors de la carte « Publier »', () => {
    // `borderRadius: 12` / `22` étaient les marqueurs exacts que D150 1G nomme.
    const rayons = [...code.matchAll(/borderRadius:\s*(\d+)/g)].map((m) => Number(m[1]));
    // La carte « Publier » garde les siens : ce n'est pas une rangée de liste (D163 1C).
    expect(rayons.every((r) => r >= 12)).toBe(true);
    expect(code).not.toMatch(/styles\.(attente|lien|counters)\b/);
  });

  it('TROIS blocs, et chacun répond à une question différente', () => {
    /**
     * Une urgence et une porte ne vont pas ensemble — c'était le constat
     * d'origine, et il tient. **D199 en ajoute un troisième**, et pour la même
     * raison : l'écran répond désormais à trois questions, dans cet ordre —
     * *qu'est-ce qui m'attend*, *où sont mes affaires*, *où en est mon argent*.
     *
     * Le troisième arrive en DERNIER, et ce n'est pas un détail de mise en
     * page : c'est la question qu'on pose une fois les deux premières réglées.
     */
    expect((code.match(/<BlocDeReglages/g) ?? []).length).toBe(3);
    expect(code).toContain("titre={t('activity.waitingTitle')}");
    expect(code).toContain("titre={t('activity.doorsTitle')}");
    expect(code).toContain("titre={t('activity.financesTitle')}");
    expect(code.indexOf("activity.waitingTitle")).toBeLessThan(
      code.indexOf("activity.doorsTitle")
    );
    expect(code.indexOf("activity.doorsTitle")).toBeLessThan(
      code.indexOf("activity.financesTitle")
    );
  });

  it('l’invitation à publier a DISPARU de cet écran (D169)', () => {
    /**
     * **Cette fiche gardait la carte « Publier un trajet », et elle avait raison de le
     * faire** : D163 1C l'avait distinguée des portes parce que *ce qui appelle une
     * action se distingue de ce qui se parcourt*. Elle garde désormais son absence.
     *
     * La raison n'est pas un changement d'avis sur la forme : c'est que
     * **« Publier » est un ONGLET de la barre** (`ONGLETS_NATIFS`, `estUneAction: true`)
     * depuis D109. La carte était donc un second chemin vers la même destination, sur
     * l'écran d'à côté — *un parcours qui propose deux fois la même porte fait douter
     * de la différence entre les deux* (D167).
     *
     * L'en-tête de l'écran le disait encore « PORTE UNIQUE de Publier depuis qu'il a
     * quitté la barre » : une phrase vraie quand elle a été écrite, fausse depuis que
     * la barre l'a reprise. *Un commentaire qui décrit un état du produit se périme
     * avec lui.*
     */
    expect(code).not.toContain('publishCard');
    expect(code).not.toContain("router.push('/publish-trip')");
    // Et la porte EXISTE toujours, ailleurs : c'est ce qui rend la suppression sûre.
    const barre = readFileSync(resolve(__dirname, 'barre-native.ts'), 'utf8');
    expect(barre).toMatch(/route: 'publish'[\s\S]{0,200}estUneAction: true/);
  });
});

describe('ce que le lot ne devait PAS changer', () => {
  it('les cinq destinations des attentes sont intactes', () => {
    for (const route of [
      "pathname: '/deal/[id]'",
      "pathname: '/deal/[id]/pickup'",
      "pathname: '/deal/[id]/deliver'",
      "pathname: '/shipment/[id]/rate'",
      "pathname: '/shipment/[id]'",
    ]) {
      expect(code).toContain(route);
    }
  });

  it('l’ORDRE des portes reste celui du web : trajets, demandes, envois (D134 1A)', () => {
    const posTrajets = code.indexOf("t('activity.myTrips')");
    const posDemandes = code.indexOf("t('activity.myDeals')");
    const posEnvois = code.indexOf("t('activity.myShipments')");
    expect(posTrajets).toBeGreaterThan(0);
    expect(posTrajets).toBeLessThan(posDemandes);
    expect(posDemandes).toBeLessThan(posEnvois);
  });

  it('un compteur n’apparaît qu’à partir de UN (D134 1B)', () => {
    // *Un signal toujours présent n'est pas un signal* — quatrième fois dans ce dépôt.
    for (const badge of ['draftTrips', 'pendingDeals', 'shipmentsToHandle']) {
      expect(code).toMatch(new RegExp(`badges\\.${badge} > 0`));
    }
    // …et l'absence se dit `undefined`, pas « 0 » : la brique n'affiche alors rien.
    expect((code.match(/: undefined,?\n/g) ?? []).length).toBeGreaterThanOrEqual(3);
  });

  it('la porte des envois reste ouverte à TOUT LE MONDE (D112)', () => {
    // `isCarrier &&` masquait jadis les seuls compteurs de l'écran : un compte sans rôle
    // Voyageur ne voyait rien sur l'onglet censé servir les deux faces.
    const bloc = /libelle=\{t\('activity\.myShipments'\)\}[\s\S]{0,400}?\/>/.exec(code)?.[0] ?? '';
    expect(bloc).not.toContain('isCarrier');
    expect(bloc).toContain("router.push('/shipments/mine')");
  });

  it('la section d’attente DISPARAÎT quand rien n’attend', () => {
    expect(code).toContain('attendent.length > 0 ?');
    expect(code).toContain("t('activity.nothingWaiting')");
  });
});

describe('les icônes se nomment par ce qu’elles VEULENT DIRE (D143)', () => {
  it('la table est au-dessus du composant, en un seul endroit', () => {
    expect(code).toContain('const ICONE_DE_LATTENTE');
    for (const nom of ['message', 'colis', 'echanger', 'etoile']) {
      expect(code).toContain(`'${nom}'`);
    }
  });

  it('un type d’attente inconnu retombe sur une coche, jamais sur une case vide', () => {
    // Un sixième type ajouté à `carrefour.ts` et oublié ici ne doit pas trouer la rangée.
    expect(code).toMatch(/ICONE_DE_LATTENTE\[chose\.type\] \?\? 'coche-cercle-contour'/);
  });

  it('aucun glyphe d’Apple, de Google ou d’Ionicons dans les rangées', () => {
    // La carte « Publier » garde son `Ionicons` (lot à part) ; les rangées, non.
    const rangees = [...code.matchAll(/<RangeeDeReglage[\s\S]{0,400}?\/>/g)].map((m) => m[0]);
    expect(rangees.length).toBeGreaterThanOrEqual(3);
    for (const r of rangees) expect(r).not.toMatch(/Ionicons|sf:|material:/);
  });
});

/* ── D169 — LE VOCABULAIRE ET LES TROIS PORTES ────────────────────────────── */

describe('l’onglet dit ce qu’on vient y faire', () => {
  const dico = (locale: string) =>
    JSON.parse(readFileSync(resolve(__dirname, '../../messages', locale, 'tabs.json'), 'utf8')) as {
      bar: Record<string, string>;
      activity: Record<string, string>;
      publish: Record<string, string>;
    };

  it('« Activité » devient « Suivi » : l’onglet sert les DEUX faces', () => {
    /**
     * Trois noms ont été pesés. **« Mes envois »** n'en nomme qu'une face — c'est le
     * défaut que A210 avait corrigé en abandonnant « Trajets ». **« Activité »** est
     * exact et vague : il dit qu'il s'y passe des choses, pas ce qu'on vient y faire.
     * **« Suivi »** dit le geste, et il marche pour un colis comme pour un trajet.
     */
    expect(dico('fr').bar.activity).toBe('Suivi');
    expect(dico('fr').activity.title).toBe('Suivi');
    expect(dico('en').bar.activity).toBe('Tracking');
  });

  it('« Ce qui t’attend » devient « À faire » : c’est une liste d’ACTIONS', () => {
    /**
     * Le contenu est une liste de gestes (confirmer, remettre, noter, payer), pas de
     * dates. *« À venir » promet un calendrier* — et un membre qui lit « à venir »
     * cherche des échéances là où on lui donne du travail.
     */
    expect(dico('fr').activity.waitingTitle).toBe('À faire');
    expect(dico('en').activity.waitingTitle).toBe('To do');
    // Et le vide se dit dans le même vocabulaire : rien À FAIRE, pas rien qui attend.
    expect(dico('fr').activity.nothingWaiting).toContain('Rien à faire');
  });

  it('le second bloc s’appelle « Activité », et plus « Tes listes »', () => {
    // *Un bloc qui s'appelle « Tes listes » décrit sa FORME ; « Activité » décrit son
    // contenu.* Et c'est le mot que la demande produit nommait.
    expect(dico('fr').activity.doorsTitle).toBe('Activité');
    expect(code).toContain("titre={t('activity.doorsTitle')}");
  });

  it('les trois clés de la carte supprimée ont quitté les DEUX dictionnaires', () => {
    for (const locale of ['fr', 'en']) {
      const a = dico(locale).activity;
      for (const morte of ['publishTitle', 'publishBody', 'publishCta']) {
        expect(Object.keys(a)).not.toContain(morte);
      }
    }
  });
});

describe('les trois portes sont ouvertes à TOUT LE MONDE', () => {
  it('aucune n’est conditionnée au rôle Voyageur', () => {
    /**
     * `isCarrier &&` masquait « Mes trajets » et « Demandes reçues ». Défendable tant
     * qu'on croyait qu'elles ne menaient nulle part — elles mènent à `/trips/mine` et
     * `/deals/mine`, **qui existent et qui DISENT qu'ils sont vides**.
     *
     * *Une rangée absente rend l'app différente selon le rôle*, ce que le support ne
     * peut pas expliquer (« je ne vois pas Mes trajets » n'a pas de réponse), et elle
     * retire au passage la seule surface où le passage à Voyageur se propose.
     */
    expect(code).not.toContain('isCarrier');
    for (const porte of ['activity.myTrips', 'activity.myDeals', 'activity.myShipments']) {
      expect(code).toContain(`t('${porte}')`);
    }
  });

  it('et elles mènent à des écrans qui savent être vides', () => {
    // Ce qui rend la suppression de la condition SÛRE : la destination existe et parle.
    for (const [ecran, cle] of [
      ['../app/trips/mine.tsx', 'emptyTitle'],
      ['../app/deals/mine.tsx', 'emptyTitle'],
    ] as const) {
      expect(readFileSync(resolve(__dirname, ecran), 'utf8')).toContain(cle);
    }
  });
});
