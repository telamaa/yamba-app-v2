import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  ACTES_DU_COLIS,
  ACTEURS,
  ETATS_D_ACTE,
  acteCourant,
  actesFaits,
  parcoursDuColis,
  type ActeAffiche,
} from '@/lib/parcours-du-colis';

/**
 * parcours-du-colis.spec.ts — R43.4 / D329
 * =========================================
 * Le journal répond à *« qui doit le faire ou qui l'a fait »*. Ce que ces fiches
 * gardent, c'est **ce qu'il refuse de deviner** — un journal qui invente un acte
 * est pire qu'un journal absent, parce qu'on le croit.
 */

const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');
const lire = (racine: string, chemin: string) => readFileSync(join(racine, chemin), 'utf8');

const etat = (p: readonly ActeAffiche[], acte: string) => p.find((a) => a.acte === acte)?.etat;

describe('① le journal a huit actes, chacun avec son acteur', () => {
  it('les huit actes sont dans l’ordre du colis', () => {
    expect([...ACTES_DU_COLIS]).toEqual([
      'DEMANDE', 'REPONSE', 'PAIEMENT', 'REMISE', 'VOYAGE', 'LIVRAISON', 'VERIFICATION', 'VERSEMENT',
    ]);
  });

  it('chaque acte porte un acteur connu et un état connu', () => {
    for (const a of parcoursDuColis({ statut: 'PICKED_UP' })) {
      expect(ACTEURS).toContain(a.acteur);
      expect(ETATS_D_ACTE).toContain(a.etat);
    }
  });

  /**
   * *« Qui doit le faire OU qui l'a fait »* — un seul libellé pour les deux
   * ferait lire « le Voyageur remet le colis » sur un colis déjà remis.
   */
  it('l’acteur se DÉCLINE selon l’état', () => {
    const p = parcoursDuColis({ statut: 'ACCEPTED', accepteLe: '2026-12-01T10:00:00.000Z' });
    const fait = p.find((a) => a.etat === 'fait')!;
    const courant = acteCourant(p)!;
    expect(fait.cleDActeur).toMatch(/\.fait$/);
    expect(courant.cleDActeur).toMatch(/\.aFaire$/);
  });

  it('le module ne porte AUCUN texte — rien que des clés', () => {
    const src = lire(MOBILE, 'src/lib/parcours-du-colis.ts')
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/^[ \t]*\/\/.*$/gm, ' ');
    for (const mot of ['Voyageur ', 'Expéditeur', 'remis', 'livré']) {
      expect(src).not.toContain(`'${mot}`);
    }
    expect(src).toContain('`actes.${acte}`');
    expect(src).toContain('`acteurs.${acteur}');
  });
});

describe('② ce que le journal refuse de deviner', () => {
  it.each([['DECLINED'], ['EXPIRED'], ['CANCELLED']])(
    'un colis qui n’est jamais parti (%s) ne dessine RIEN',
    (statut) => {
      // *Un parcours qui n'a pas eu lieu ne se dessine pas* — mieux vaut une
      // liste vide que huit lignes grises.
      expect(parcoursDuColis({ statut })).toEqual([]);
    }
  );

  /**
   * **LA RÈGLE ②, et c'est la plus facile à casser.** Les crans sont
   * FACULTATIFS : un Voyageur qui n'en coche aucun voyage quand même.
   */
  it('le voyage ne dépend PAS des crans', () => {
    const sansCran = parcoursDuColis({ statut: 'PICKED_UP' });
    expect(etat(sansCran, 'REMISE')).toBe('fait');
    // Pas encore arrivé : le voyage est l'acte courant, pas un acte sauté.
    expect(etat(sansCran, 'VOYAGE')).toBe('courant');

    const livreSansAucunCran = parcoursDuColis({
      statut: 'DELIVERED',
      livreLe: '2026-12-05T10:00:00.000Z',
    });
    // *Livrer implique être arrivé* — sinon le journal sauterait le voyage.
    expect(etat(livreSansAucunCran, 'VOYAGE')).toBe('fait');
    expect(etat(livreSansAucunCran, 'LIVRAISON')).toBe('fait');
  });

  it('un cran d’arrivée suffit à clore le voyage, sans livraison', () => {
    const p = parcoursDuColis({ statut: 'PICKED_UP', cransConfirmes: ['FLIGHT_ARRIVED'] });
    expect(etat(p, 'VOYAGE')).toBe('fait');
    expect(etat(p, 'LIVRAISON')).toBe('courant');
  });

  /**
   * **LA RÈGLE ①** : un acte dont l'instant n'est pas servi ne devient pas
   * « fait » par optimisme. Le versement n'a aucune déduction : il est fait
   * quand on a sa date, jamais parce que le deal est terminé.
   */
  it('le versement attend SA date, même sur un deal terminé', () => {
    const p = parcoursDuColis({ statut: 'COMPLETED', livreLe: '2026-12-05T10:00:00.000Z' });
    expect(etat(p, 'VERIFICATION')).toBe('fait');
    expect(etat(p, 'VERSEMENT')).toBe('courant');

    const verse = parcoursDuColis({
      statut: 'COMPLETED',
      livreLe: '2026-12-05T10:00:00.000Z',
      verseLe: '2026-12-09T10:00:00.000Z',
    });
    expect(etat(verse, 'VERSEMENT')).toBe('fait');
  });

  it('un instant vide ou non textuel ne vaut pas un instant', () => {
    const p = parcoursDuColis({ statut: 'ACCEPTED', accepteLe: '' });
    expect(etat(p, 'REPONSE')).toBe('courant');
    expect(p.find((a) => a.acte === 'REPONSE')?.instant).toBeNull();
  });

  /** Un acte non fait ne porte jamais d'instant : il n'a pas eu lieu. */
  it('seuls les actes FAITS portent un instant', () => {
    for (const a of parcoursDuColis({ statut: 'PICKED_UP', remisLe: '2026-12-03T10:00:00.000Z' })) {
      if (a.etat !== 'fait') expect(a.instant).toBeNull();
    }
  });
});

describe('③ un litige gèle le journal', () => {
  /**
   * Pendant l'examen, personne n'attend un geste de l'autre : **aucun acte
   * courant**. Et le journal ne conclut pas à la livraison — `DISPUTED` se prend
   * depuis `PICKED_UP` comme depuis `DELIVERED`, et *le statut seul ne dit pas
   * lequel*.
   */
  it('rien n’est courant, et la livraison n’est pas supposée', () => {
    const p = parcoursDuColis({ statut: 'DISPUTED', remisLe: '2026-12-03T10:00:00.000Z' });
    expect(acteCourant(p)).toBeNull();
    expect(etat(p, 'REMISE')).toBe('fait');
    expect(etat(p, 'LIVRAISON')).toBe('a-venir');
  });

  it('mais un litige APRÈS livraison garde la livraison faite', () => {
    const p = parcoursDuColis({ statut: 'DISPUTED', livreLe: '2026-12-05T10:00:00.000Z' });
    expect(etat(p, 'LIVRAISON')).toBe('fait');
  });
});

describe('④ un seul acte courant, et le compte est juste', () => {
  it('il n’y a jamais plus d’un acte courant', () => {
    for (const statut of ['PENDING', 'ACCEPTED', 'PICKED_UP', 'DELIVERED', 'COMPLETED']) {
      const p = parcoursDuColis({ statut });
      expect(p.filter((a) => a.etat === 'courant')).toHaveLength(p.length === 0 ? 0 : 1);
    }
  });

  it('le compte des actes faits suit l’avancement', () => {
    expect(actesFaits(parcoursDuColis({ statut: 'PENDING' }))).toBe(1); // la demande
    expect(actesFaits(parcoursDuColis({ statut: 'PICKED_UP' }))).toBeGreaterThanOrEqual(4);
    const tout = parcoursDuColis({
      statut: 'COMPLETED',
      livreLe: '2026-12-05T10:00:00.000Z',
      verseLe: '2026-12-09T10:00:00.000Z',
    });
    expect(actesFaits(tout)).toBe(ACTES_DU_COLIS.length);
    expect(acteCourant(tout)).toBeNull();
  });

  /** Aucun acte ne recule : un journal qui se défait n'est plus un journal. */
  it('l’avancement ne recule jamais quand le deal avance', () => {
    const suite = ['PENDING', 'ACCEPTED', 'PICKED_UP', 'DELIVERED', 'COMPLETED'];
    let precedent = -1;
    for (const statut of suite) {
      const n = actesFaits(parcoursDuColis({ statut, livreLe: statut === 'PENDING' ? null : undefined }));
      expect(n).toBeGreaterThanOrEqual(precedent);
      precedent = n;
    }
  });
});

describe('⑤ les deux fronts partagent le MÊME module', () => {
  it('octet pour octet', () => {
    expect(lire(MOBILE, 'src/lib/parcours-du-colis.ts')).toBe(lire(WEB, 'src/lib/parcours-du-colis.ts'));
  });

  it('et il reste SANS AUCUN import', () => {
    const src = lire(MOBILE, 'src/lib/parcours-du-colis.ts').replace(/\/\*[\s\S]*?\*\//g, ' ');
    expect(src).not.toMatch(/^\s*import\s/m);
  });
});

/* ══ ⑥ L'ÉCRAN, SES MOTS, ET LA PORTE QU'IL N'A PAS ════════════ */

describe('⑥ la page du journal', () => {
  const ECRAN = 'src/app/deal/[id]/suivi.tsx';
  const sansCommentaires = (code: string) =>
    code.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\{\/\*[\s\S]*?\*\/\}/g, ' ').replace(/^[ \t]*\/\/.*$/gm, ' ');

  it('elle lit la règle partagée, et ne la refait pas', () => {
    const src = sansCommentaires(lire(MOBILE, ECRAN));
    expect(src).toContain('parcoursDuColis(');
    // Aucun statut, aucun acte, aucun acteur en dur dans l'écran.
    expect(src).not.toMatch(/'PICKED_UP'|'DELIVERED'|'EXPEDITEUR'|'VOYAGEUR'/);
  });

  /**
   * **ELLE MONTRE, ELLE N'OFFRE PAS** (D219) : poser un cran reste sur la page
   * du deal. *Un écran qui agit à deux endroits sur la même donnée finit par en
   * avoir deux vérités.*
   */
  it('elle ne porte AUCUN geste sur le parcours', () => {
    const src = sansCommentaires(lire(MOBILE, ECRAN));
    for (const geste of ['marquerLeJalon', 'jalonSuivant', 'Action ']) {
      expect(src).not.toContain(geste);
    }
  });

  /**
   * **LA CONTRE-FICHE DE D258 TIENT TOUJOURS, et elle m'a arrêté.** J'allais
   * poser un lien vers ce journal sur l'écran de REMISE — *on ne met pas une
   * porte dans un couloir qu'on demande de terminer* (D242). La porte est sur la
   * page du deal, qui est le carrefour.
   */
  it('aucune porte vers le journal depuis l’écran de remise', () => {
    const remise = sansCommentaires(lire(MOBILE, 'src/app/deal/[id]/deliver.tsx'));
    expect(remise).not.toContain('suivi');
  });

  it('la porte est sur la page du deal', () => {
    const deal = sansCommentaires(lire(MOBILE, 'src/app/deal/[id]/index.tsx'));
    expect(deal).toContain("pathname: '/deal/[id]/suivi'");
  });
});

describe('⑦ les clés CALCULÉES existent dans les DEUX dictionnaires', () => {
  const dicos = [
    ['fr', join(MOBILE, 'messages/fr/parcours.json')],
    ['en', join(MOBILE, 'messages/en/parcours.json')],
  ] as const;

  type Dico = {
    actes: Record<string, string>;
    acteurs: Record<string, { fait?: string; aFaire?: string }>;
    etats: Record<string, string>;
  };

  it.each(dicos)('%s nomme les huit actes', (_l, chemin) => {
    const d = JSON.parse(readFileSync(chemin, 'utf8')) as Dico;
    for (const acte of ACTES_DU_COLIS) {
      expect((d.actes[acte] ?? '').length).toBeGreaterThan(3);
    }
    // Pas une clé de plus : un acte retiré du module laisserait sa phrase orpheline.
    expect(Object.keys(d.actes).sort()).toEqual([...ACTES_DU_COLIS].sort());
  });

  /** *« Qui doit le faire OU qui l'a fait »* : les deux formes, pour les quatre acteurs. */
  it.each(dicos)('%s décline les quatre acteurs dans les DEUX sens', (_l, chemin) => {
    const d = JSON.parse(readFileSync(chemin, 'utf8')) as Dico;
    for (const acteur of ACTEURS) {
      expect((d.acteurs[acteur]?.fait ?? '').length).toBeGreaterThan(3);
      expect((d.acteurs[acteur]?.aFaire ?? '').length).toBeGreaterThan(3);
      // Les deux formes DIFFÈRENT : un seul libellé ferait lire « le Voyageur
      // remet le colis » sur un colis déjà remis.
      expect(d.acteurs[acteur]?.fait).not.toBe(d.acteurs[acteur]?.aFaire);
    }
  });

  it.each(dicos)('%s nomme les trois états', (_l, chemin) => {
    const d = JSON.parse(readFileSync(chemin, 'utf8')) as Dico;
    expect(Object.keys(d.etats).sort()).toEqual([...ETATS_D_ACTE].sort());
  });

  /** Toute clé que le module peut RENDRE doit exister : c'est l'angle mort de D83. */
  it.each(dicos)('%s porte toutes les clés calculées du module', (_l, chemin) => {
    const d = JSON.parse(readFileSync(chemin, 'utf8')) as Record<string, unknown>;
    const lu = (cle: string) =>
      cle.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], d);
    for (const a of parcoursDuColis({ statut: 'PICKED_UP' })) {
      expect(typeof lu(a.cleDeLibelle)).toBe('string');
      expect(typeof lu(a.cleDActeur)).toBe('string');
    }
    for (const a of parcoursDuColis({ statut: 'COMPLETED', livreLe: 'x', verseLe: 'y' })) {
      expect(typeof lu(a.cleDActeur)).toBe('string');
    }
  });
});

/**
 * ⑧ R43.4 ① — LES MOTS DU VOYAGE NE NOMMENT AUCUN MODE DE TRANSPORT.
 *
 * `TransportMode` vaut `PLANE | TRAIN | CAR` — l'arbitrage de l'utilisateur le
 * 15/12 : *« garder “voyage”, car il n'y a pas que les voyages en vol : il y a
 * aussi voiture et train »*. Les trois crans de `TrackingStep` portent pourtant
 * un nom aéronautique (`AT_AIRPORT`, `FLIGHT_*`) : **c'est une clé technique, et
 * une clé n'est pas une phrase.** Un Voyageur en train lisait « L'avion a
 * décollé » sur trois surfaces sur quatre.
 *
 * Cette fiche vise un USAGE, jamais une orthographe : elle n'extrait QUE les
 * trois valeurs servies à l'écran et y cherche un mode de transport. Le reste du
 * fichier — titres, aides, clés — ne la concerne pas, parce qu'un balayage avec
 * un faux positif finit désactivé (D110).
 */
describe('⑧ aucune des quatre surfaces ne nomme un mode de transport', () => {
  /**
   * Les surfaces, avec le CHEMIN exact que leur écran interroge.
   *
   * **R47.1 — ELLES SONT TROIS, et c'était quatre.** `deliver.json` portait un
   * `parcours.steps` pour le ruban de l'écran de remise ; le ruban est parti le
   * 15/12 à la demande de l'utilisateur, et le bloc avec lui. **Cette fiche a
   * rougi en le constatant**, parce qu'elle traite un bloc absent comme un ÉCHEC
   * et non comme un succès — *c'est précisément ce pour quoi elle a été écrite.*
   */
  const SURFACES = [
    [MOBILE, 'messages/fr/myDeals.json', 'detail.jalons.steps'],
    [MOBILE, 'messages/en/myDeals.json', 'detail.jalons.steps'],
    [MOBILE, 'messages/fr/shipment.json', 'journey'],
    [MOBILE, 'messages/en/shipment.json', 'journey'],
    [WEB, 'messages/fr/shipments.json', 'trackingSteps'],
    [WEB, 'messages/en/shipments.json', 'trackingSteps'],
  ] as const;

  /** Les trois crans, par leur clé de contrat. */
  const CRANS = ['AT_AIRPORT', 'FLIGHT_DEPARTED', 'FLIGHT_ARRIVED'] as const;

  /**
   * Un mode de transport, dans les deux langues. La liste est FERMÉE : on
   * nomme ce qu'on refuse, on ne devine pas.
   */
  const MODES =
    /avion|aéronef|\bvols?\b|décoll|atterri|aéroport|train|\bgares?\b|voiture|\bplanes?\b|flights?|take[- ]?off|taken off|land(ed|ing)|airport|stations?|\bcars?\b/i;

  const valeurs = (racine: string, chemin: string, bloc: string): string[] => {
    const dico = JSON.parse(lire(racine, chemin)) as Record<string, unknown>;
    const noeud = bloc
      .split('.')
      .reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], dico) as
      | Record<string, string>
      | undefined;
    // Un bloc absent est un ÉCHEC, pas un succès : une fiche qui ne trouve
    // rien à lire serait verte pour la pire des raisons.
    expect(noeud).toBeTruthy();
    return CRANS.map((cran) => {
      expect(typeof noeud?.[cran]).toBe('string');
      return noeud?.[cran] ?? '';
    });
  };

  it.each(SURFACES)('%s · %s · %s', (racine, chemin, bloc) => {
    const fautifs = valeurs(racine, chemin, bloc).filter((v) => MODES.test(v));
    expect(fautifs).toEqual([]);
  });

  /** Le balayage se garde lui-même : six fichiers, ou il ne balaye plus rien. */
  it('balaye les deux fronts dans les deux langues', () => {
    expect(SURFACES.length).toBe(6);
    expect(new Set(SURFACES.map(([r]) => r)).size).toBe(2);
  });

  /**
   * Et la fiche prouve qu'elle SAIT rougir : sans ce contre-essai, une
   * expression régulière cassée rendrait les huit surfaces vertes.
   */
  it('reconnaît la formulation d’hier', () => {
    for (const hier of ["L'avion a décollé", 'The plane has landed', 'arrivé à l’aéroport']) {
      expect(MODES.test(hier)).toBe(true);
    }
  });
});
