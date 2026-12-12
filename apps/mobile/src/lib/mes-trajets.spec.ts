/**
 * mes-trajets.spec.ts — la liste du Voyageur (D111 quinquies).
 * =============================================================
 * Ce que ces fiches tiennent, et surtout ce qu'elles REFUSENT :
 *   ① l'app ne décide jamais ce qu'elle peut faire — elle lit
 *     `allowedActions`, calculé par la machine à états du serveur, qui
 *     connaît les réservations en cours (D72) ;
 *   ② la projection ne fait pas confiance à la base (site, anciennes
 *     versions de l'app, seeds) ;
 *   ③ une section vide ne s'affiche pas, et un tri ne met jamais une ligne
 *     sans date au milieu des autres — ni EN TÊTE ;
 *   ④ D238 — la section se décide sur le statut ET la date : un trajet publié
 *     dont le départ est passé n'est plus « en ligne », et une pause non plus.
 *     La règle est partagée à l'octet avec le site (⑤).
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  SECTIONS,
  actionMiseEnAvant,
  compteEnCours,
  grouperLesTrajets,
  peut,
  departEstPasse,
  sectionDuTrajet,
  trajetDeLApi,
  type TrajetDeLaListe,
} from '@/lib/mes-trajets';

const MOBILE = resolve(__dirname, '../..');
const WEB = resolve(MOBILE, '../user-ui');

function brut(extra: Record<string, unknown> = {}) {
  return {
    id: 'trajet-1',
    status: 'PUBLISHED',
    originCity: 'Paris',
    destinationCity: 'Berlin',
    // D238 — une date LARGEMENT future, et c'est délibéré : depuis que la
    // section dépend du départ, un jeu d'essai daté d'hier ferait tomber ce
    // trajet dans « Passés » **et la fiche changerait de sens sans qu'un commit
    // n'y soit pour rien**. L'ancienne valeur (2026-11-28) était déjà passée.
    // *Une fiche qui dépend de la date du jour est une fiche à retard.*
    departureDateLocal: '2027-06-15',
    departureTimeLocal: '10:00',
    pricePerKgCents: 1000,
    capacityKg: 12,
    allowedActions: ['view', 'viewPublic', 'pause', 'cancel', 'edit'],
    ...extra,
  };
}

function projete(extra: Record<string, unknown> = {}): TrajetDeLaListe {
  const trajet = trajetDeLApi(brut(extra));
  expect(trajet).not.toBeNull();
  return trajet as TrajetDeLaListe;
}

describe('① la projection ne fait pas confiance à la base', () => {
  it('lit ce qu’elle reconnaît', () => {
    expect(projete()).toEqual({
      id: 'trajet-1',
      statut: 'PUBLISHED',
      depart: 'Paris',
      arrivee: 'Berlin',
      paysDepart: null,
      paysArrivee: null,
      dateDepart: '2027-06-15',
      heureDepart: '10:00',
      prixParKiloCents: 1000,
      capaciteKg: 12,
      billet: 'NOT_SUBMITTED',
      motifDuRefus: null,
      actions: ['view', 'viewPublic', 'pause', 'cancel', 'edit'],
    });
  });

  /* ── D129 — l'état du billet et son motif sont LUS, jamais déduits ── */

  it('lit l’état du billet et son motif, tels que le serveur les sert', () => {
    const trajet = projete({ ticketVerificationStatus: 'REJECTED', ticketRejectionReason: 'NAME_MISMATCH' });
    expect(trajet.billet).toBe('REJECTED');
    expect(trajet.motifDuRefus).toBe('NAME_MISMATCH');
  });

  it('un état ou un motif inconnu ne devient JAMAIS un affichage', () => {
    // Le serveur ne sert que les quatre codes du contrat ; une valeur
    // inattendue (version antérieure, seed, panne) ne doit pas se retrouver
    // telle quelle à l'écran — D83, un identifiant technique ne se montre pas.
    expect(projete({ ticketVerificationStatus: 'EN_COURS' }).billet).toBe('NOT_SUBMITTED');
    expect(projete({ ticketRejectionReason: 'MOTIF_INVENTE' }).motifDuRefus).toBeNull();
    expect(projete({ ticketRejectionReason: 'illegible' }).motifDuRefus).toBeNull();
    expect(projete({ ticketVerificationStatus: 42, ticketRejectionReason: {} }).billet).toBe('NOT_SUBMITTED');
  });

  it('un refus SANS motif reste un refus', () => {
    // Billets refusés avant C-PR4 : le bloc s'affiche (l'état décide), et
    // c'est la PHRASE qui change (le motif décide).
    const trajet = projete({ ticketVerificationStatus: 'REJECTED' });
    expect(trajet.billet).toBe('REJECTED');
    expect(trajet.motifDuRefus).toBeNull();
  });

  it('jette une ligne sans identifiant ou sans statut connu', () => {
    // Une ligne qu'on ne sait pas nommer ne s'affiche pas : mieux vaut une
    // liste plus courte qu'une carte vide sur laquelle rien ne marche.
    expect(trajetDeLApi({ status: 'PUBLISHED' })).toBeNull();
    expect(trajetDeLApi({ id: 'x', status: 'EN_VOL' })).toBeNull();
    expect(trajetDeLApi(null)).toBeNull();
    expect(trajetDeLApi('un trajet')).toBeNull();
  });

  it('un trajet sans ville, sans date et sans prix reste LISIBLE', () => {
    // C'est exactement un brouillon à peine commencé.
    const trajet = projete({
      status: 'DRAFT',
      originCity: undefined,
      destinationCity: undefined,
      departureDateLocal: undefined,
      pricePerKgCents: undefined,
      capacityKg: undefined,
    });
    expect(trajet.depart).toBe('');
    expect(trajet.dateDepart).toBeNull();
    expect(trajet.prixParKiloCents).toBeNull();
  });

  it('sans `allowedActions`, AUCUNE action n’est proposée', () => {
    // Le défaut sûr : ne rien promettre. Supposer « c'est sûrement
    // modifiable » afficherait un bouton que le serveur refuserait.
    const trajet = projete({ allowedActions: undefined });
    expect(trajet.actions).toEqual([]);
    expect(actionMiseEnAvant(trajet)).toBeNull();
  });
});

describe('② l’app LIT les actions, elle ne les déduit pas', () => {
  it('« annuler » n’apparaît que si le serveur l’autorise', () => {
    // D72 : un trajet qui porte une réservation vivante ne s'annule pas, et
    // seul le serveur connaît les réservations.
    expect(peut(projete(), 'cancel')).toBe(true);
    expect(peut(projete({ allowedActions: ['view'] }), 'cancel')).toBe(false);
  });

  it('un brouillon met en avant « continuer », et seulement s’il est modifiable', () => {
    expect(actionMiseEnAvant(projete({ status: 'DRAFT', allowedActions: ['edit', 'delete'] }))).toBe(
      'continuer'
    );
    expect(actionMiseEnAvant(projete({ status: 'DRAFT', allowedActions: ['view'] }))).toBeNull();
  });

  it('un trajet en ligne met en avant la PAUSE, un trajet en pause le retour en ligne', () => {
    expect(actionMiseEnAvant(projete({ status: 'PUBLISHED' }))).toBe('pause');
    expect(
      actionMiseEnAvant(projete({ status: 'PAUSED', allowedActions: ['resume', 'cancel'] }))
    ).toBe('remettre');
  });

  it('un trajet annulé propose la restauration — qui le rend BROUILLON', () => {
    expect(
      actionMiseEnAvant(projete({ status: 'CANCELLED', allowedActions: ['restore'] }))
    ).toBe('restaurer');
  });

  it('un trajet terminé ou archivé ne met rien en avant', () => {
    expect(actionMiseEnAvant(projete({ status: 'COMPLETED', allowedActions: ['view'] }))).toBeNull();
    expect(actionMiseEnAvant(projete({ status: 'ARCHIVED', allowedActions: ['view'] }))).toBeNull();
  });
});

describe('③ trois sections — LE STATUT NE SUFFIT PAS (D238)', () => {
  /**
   * D238 — l'horloge est INJECTÉE, et les dates du jeu d'essai sont relatives à
   * elle. L'ancienne version de ces fiches portait des dates en dur
   * (« 2026-11-26 ») : elles sont devenues le PASSÉ pendant la vie du dépôt,
   * c'est-à-dire qu'elles auraient rougi un jour, sans qu'un commit n'y soit
   * pour rien. *Une fiche qui dépend de la date du jour est une fiche à retard.*
   */
  const MAINTENANT = new Date('2026-12-06T12:00:00Z');
  const DEMAIN = '2026-12-07';
  const PLUS_TARD = '2026-12-20';
  const HIER = '2026-12-05';

  it('chaque statut tombe dans une section, et il n’y en a que trois', () => {
    const avecDate = (status: string, date?: string) =>
      sectionDuTrajet({ statut: status, dateDepart: date ?? null }, MAINTENANT);
    expect(avecDate('DRAFT')).toBe('aFinaliser');
    expect(avecDate('PUBLISHED', DEMAIN)).toBe('enLigne');
    expect(avecDate('COMPLETED')).toBe('passes');
    expect(avecDate('CANCELLED')).toBe('passes');
    expect(avecDate('ARCHIVED')).toBe('passes');
    expect(SECTIONS).toHaveLength(3);
  });

  it('UN TRAJET PUBLIÉ DONT LE DÉPART EST PASSÉ N’EST PLUS « EN LIGNE »', () => {
    // Le défaut : il y restait, et comme la section est triée par date
    // CROISSANTE, les trajets déjà partis étaient tout en haut de l'écran.
    // Et la fenêtre n'était pas de 24 h : le cron de complétion saute tout
    // trajet portant une réservation vivante.
    expect(sectionDuTrajet({ statut: 'PUBLISHED', dateDepart: HIER }, MAINTENANT)).toBe('passes');
    expect(sectionDuTrajet({ statut: 'PUBLISHED', dateDepart: DEMAIN }, MAINTENANT)).toBe('enLigne');
  });

  it('UN TRAJET EN PAUSE EST « À FINALISER », pas « en ligne » — il est invisible', () => {
    // Le dire « en ligne » est le même mensonge que pour le trajet parti : la
    // recherche ne le sert à personne. C'est le classement du site.
    expect(sectionDuTrajet({ statut: 'PAUSED', dateDepart: DEMAIN }, MAINTENANT)).toBe('aFinaliser');
  });

  it('le JOUR du départ, le trajet est encore en ligne — on juge le jour, pas la minute', () => {
    // Basculer à l'heure exacte le ferait disparaître pendant que le Voyageur
    // est à l'aéroport, au moment où il a besoin de sa fiche.
    const leJourMeme = '2026-12-06';
    expect(sectionDuTrajet({ statut: 'PUBLISHED', dateDepart: leJourMeme }, MAINTENANT)).toBe('enLigne');
    const minuitPasse = new Date('2026-12-07T00:00:01Z');
    expect(sectionDuTrajet({ statut: 'PUBLISHED', dateDepart: leJourMeme }, minuitPasse)).toBe('passes');
  });

  it('une date ABSENTE ou illisible n’est pas un départ passé', () => {
    // Un brouillon sans date n'a rien à faire dans l'historique : il attend une
    // saisie. *Dans le doute, l'option qui reste juste si la réponse est
    // l'inverse.*
    expect(departEstPasse(null, MAINTENANT)).toBe(false);
    expect(departEstPasse('pas-une-date', MAINTENANT)).toBe(false);
    expect(sectionDuTrajet({ statut: 'PUBLISHED', dateDepart: null }, MAINTENANT)).toBe('enLigne');
  });

  it('une section sans trajet DISPARAÎT', () => {
    const groupes = grouperLesTrajets([projete({ status: 'DRAFT' })], MAINTENANT);
    expect(groupes).toHaveLength(1);
    expect(groupes[0].section).toBe('aFinaliser');
  });

  it('les sections gardent leur ordre : à finaliser, en ligne, passés', () => {
    const groupes = grouperLesTrajets(
      [
        projete({ id: 'a', status: 'COMPLETED' }),
        projete({ id: 'b', status: 'PUBLISHED', departureDateLocal: DEMAIN }),
        projete({ id: 'c', status: 'DRAFT' }),
      ],
      MAINTENANT
    );
    expect(groupes.map((g) => g.section)).toEqual(['aFinaliser', 'enLigne', 'passes']);
  });

  it('« en ligne » est trié par date de départ CROISSANTE — le prochain voyage d’abord', () => {
    const groupes = grouperLesTrajets(
      [
        projete({ id: 'tard', departureDateLocal: PLUS_TARD }),
        projete({ id: 'tot', departureDateLocal: DEMAIN }),
      ],
      MAINTENANT
    );
    expect(groupes[0].trajets.map((t) => t.id)).toEqual(['tot', 'tard']);
  });

  it('« passés » est trié par date DÉCROISSANTE — le plus récent d’abord', () => {
    const groupes = grouperLesTrajets(
      [
        projete({ id: 'vieux', status: 'PUBLISHED', departureDateLocal: '2026-11-01' }),
        projete({ id: 'recent', status: 'PUBLISHED', departureDateLocal: HIER }),
      ],
      MAINTENANT
    );
    expect(groupes[0].section).toBe('passes');
    expect(groupes[0].trajets.map((t) => t.id)).toEqual(['recent', 'vieux']);
  });

  it('À MÊME JOUR, L’HEURE DÉPARTAGE — le site l’ignorait', () => {
    const groupes = grouperLesTrajets(
      [
        projete({ id: 'soir', departureDateLocal: DEMAIN, departureTimeLocal: '20:30' }),
        projete({ id: 'matin', departureDateLocal: DEMAIN, departureTimeLocal: '06:15' }),
      ],
      MAINTENANT
    );
    expect(groupes[0].trajets.map((t) => t.id)).toEqual(['matin', 'soir']);
  });

  it('un trajet SANS date passe en dernier, jamais au milieu — NI EN TÊTE', () => {
    // Le défaut du site : la clé de tri valait la chaîne VIDE, qui remonte
    // première en ordre croissant. *Une clé de tri qui vaut la chaîne vide ne
    // trie pas : elle met en tête.*
    const groupes = grouperLesTrajets(
      [
        projete({ id: 'sans', departureDateLocal: undefined }),
        projete({ id: 'avec', departureDateLocal: DEMAIN }),
      ],
      MAINTENANT
    );
    expect(groupes[0].trajets.map((t) => t.id)).toEqual(['avec', 'sans']);
  });

  it('les brouillons gardent l’ordre du serveur — le plus récent d’abord', () => {
    const groupes = grouperLesTrajets(
      [
        projete({ id: 'recent', status: 'DRAFT', departureDateLocal: '2027-01-01' }),
        projete({ id: 'vieux', status: 'DRAFT', departureDateLocal: DEMAIN }),
      ],
      MAINTENANT
    );
    expect(groupes[0].trajets.map((t) => t.id)).toEqual(['recent', 'vieux']);
  });

  it('aucun trajet : aucun groupe (l’écran montre son état vide)', () => {
    expect(grouperLesTrajets([], MAINTENANT)).toEqual([]);
  });

  it('elle ne MODIFIE pas la liste reçue', () => {
    const entree = [
      projete({ id: 'tard', departureDateLocal: PLUS_TARD }),
      projete({ id: 'tot', departureDateLocal: DEMAIN }),
    ];
    grouperLesTrajets(entree, MAINTENANT);
    expect(entree.map((t) => t.id)).toEqual(['tard', 'tot']);
  });
});

describe('④ le compte annoncé en tête', () => {
  const MAINTENANT = new Date('2026-12-06T12:00:00Z');

  it('compte ce qui est EN COURS, pas ce qui est passé', () => {
    const trajets = [
      projete({ id: 'a', status: 'DRAFT' }),
      projete({ id: 'b', status: 'PUBLISHED', departureDateLocal: '2026-12-20' }),
      projete({ id: 'c', status: 'PAUSED' }),
      projete({ id: 'd', status: 'COMPLETED' }),
      projete({ id: 'e', status: 'CANCELLED' }),
    ];
    expect(compteEnCours(trajets, MAINTENANT)).toBe(3);
  });

  it('UN TRAJET PARTI NE COMPTE PLUS — c’était l’autre moitié du défaut', () => {
    // Le compteur promettait des trajets « en cours » que la recherche
    // n'affichait plus à personne.
    const trajets = [projete({ status: 'PUBLISHED', departureDateLocal: '2026-12-05' })];
    expect(compteEnCours(trajets, MAINTENANT)).toBe(0);
  });

  it('zéro quand tout est passé — et c’est un vrai zéro, pas une absence', () => {
    expect(compteEnCours([projete({ status: 'ARCHIVED' })], MAINTENANT)).toBe(0);
  });
});

describe('⑤ D238 — la règle de classement est la MÊME des deux côtés', () => {
  it('octet pour octet', () => {
    /**
     * Huitième paire dupliquée à dessein (après `pricing-example`,
     * `search-facets`, `parcel-weight`, `price-gauge`, `bag-products`,
     * `exchange-radius` et `exchange-places`). Le site ne peut pas importer un
     * module du téléphone — et l'inverse non plus : *un `import` à travers une
     * frontière de projet est une dépendance de BUILD* (D93), et il ferait
     * construire user-ui avant de jouer ces fiches.
     *
     * Ce que cette fiche garde : l'ÉGALITÉ. Ce qu'elle ne garde PAS : le
     * comportement — c'est l'affaire des fiches ③ et ④ ci-dessus, et de leur
     * jumelle `apps/user-ui/src/lib/sections-de-trajets.spec.ts`.
     */
    const ici = readFileSync(join(MOBILE, 'src/lib/sections-de-trajets.ts'), 'utf8');
    const la = readFileSync(join(WEB, 'src/lib/sections-de-trajets.ts'), 'utf8');
    expect(la).toBe(ici);
  });

  it('ET LES DEUX FRONTS LA CONSOMMENT — un module partagé que personne n’importe est un commentaire', () => {
    // D110, mot pour mot. Le site portait sa propre version en vingt lignes ;
    // la remplacer sans brancher l'écran n'aurait rien corrigé.
    const ecranMobile = readFileSync(join(MOBILE, 'src/app/trips/mine.tsx'), 'utf8');
    const ecranWeb = readFileSync(
      join(WEB, 'src/components/trips/list/MyTripsList.tsx'),
      'utf8'
    );
    // R32.4 (D294) — **on vise un USAGE, jamais une orthographe.** La fiche
    // épinglait `grouperLesTrajets(trajets, new Date())` au caractère ; nommer
    // l'instant l'a rougie alors que la consommation n'avait pas bougé. Elle
    // demande donc l'appel, puis ce qui compte vraiment : **un seul instant
    // pour tout l'écran**, pour que deux règles appliquées au même trajet ne
    // le jugent pas à deux moments (A199).
    expect(ecranMobile).toMatch(/grouperLesTrajets\(trajets, [A-Za-z]\w*\)/);
    expect([...ecranMobile.matchAll(/new Date\(\)/g)]).toHaveLength(1);
    expect(ecranWeb).toContain('from "@/lib/sections-de-trajets"');
    expect(ecranWeb).toMatch(/grouperLesTrajets\(/);
    // Et plus aucun classement écrit à la main dans l'écran du site.
    expect(ecranWeb).not.toMatch(/map\.(finalize|upcoming|history)\.push/);
    expect(ecranWeb).not.toMatch(/localeCompare\(a\.departureDateLocal/);
  });

  it('le site n’a plus DEUX définitions de « le départ est passé »', () => {
    // Trois composants du site l'appellent : une règle à trois appelants et
    // deux implémentations finit par en avoir deux comportements.
    const config = readFileSync(
      join(WEB, 'src/components/trips/list/my-trips.config.ts'),
      'utf8'
    );
    expect(config).toMatch(/return departEstPasse\(dateStr, new Date\(\)\)/);
    expect(config).not.toMatch(/new Date\(dateStr \+ "T23:59:59"\)/);
  });
});
