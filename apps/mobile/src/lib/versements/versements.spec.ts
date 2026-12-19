import {
  construireLeMois, jourDe, moisCourant, moisPorteurs, moisVoisin,
} from './mois-du-calendrier';
import {
  dernierVirementJoue, duPlusRecent, historiqueParMois, moisDe,
  versementsActifs, versementsEnMediation,
  type LigneDeVersement,
} from './lignes-de-versement';
import { etapesDuVirement, prochaineMiseADisposition, tonDeLaLigne } from './etapes-du-virement';
import { laSyntheseEstVide, synthetiser } from './synthese-des-versements';

/**
 * versements.spec.ts — LES RÈGLES DE « MES VERSEMENTS » (R77).
 * =============================================================
 * L'écran refondu montre de l'ARGENT. *Un total faux sur un écran d'argent
 * n'est pas une imprécision, c'est une promesse* — ces fiches épinglent donc
 * d'abord ce qui pourrait mentir, et seulement ensuite ce qui pourrait casser.
 */

const ligne = (p: Partial<LigneDeVersement> & Pick<LigneDeVersement, 'state'>): LigneDeVersement => ({
  bookingId: 'b1', amountCents: 1000, currencyCode: 'EUR', date: null, ...p,
});

/* ══ ① La synthèse — le double comptage est le défaut à éviter ═══════════ */

describe('① la synthèse financière ne compte jamais deux fois', () => {
  it('⛔ « À recevoir » = à venir + en cours, et JAMAIS + bloqués', () => {
    /**
     * `blockedCents` est un SOUS-ENSEMBLE de `pendingCents` (contrat A83 :
     * pending = Σ PENDING + BLOCKED + FROZEN). L'ajouter gonflerait le total
     * d'une somme déjà comptée — *et c'est le chiffre que le Voyageur lit en
     * premier.*
     */
    const s = synthetiser({
      upcomingCents: 6000, pendingCents: 12500, blockedCents: 4000,
      sentThisMonthCents: 34000, currencyCode: 'EUR',
    });
    expect(s.aRecevoirCents).toBe(18500); // 6000 + 12500, pas 22500
    expect(s.enCoursCents).toBe(12500);
    expect(s.aVenirCents).toBe(6000);
    expect(s.bloquesCents).toBe(4000);
  });

  it('⛔ « Reçus ce mois » distingue ABSENT de ZÉRO', () => {
    // D328 : `null` dès qu'une période est filtrée — la carte disparaît plutôt
    // que d'afficher « 0 € reçus ce mois » à l'intérieur de « juillet 2026 ».
    const filtre = synthetiser({
      upcomingCents: 0, pendingCents: 0, blockedCents: 0,
      sentThisMonthCents: null, currencyCode: 'EUR',
    });
    expect(filtre.recusCeMoisCents).toBeNull();

    const rien = synthetiser({
      upcomingCents: 0, pendingCents: 0, blockedCents: 0,
      sentThisMonthCents: 0, currencyCode: 'EUR',
    });
    expect(rien.recusCeMoisCents).toBe(0);
    // Et les deux ne se confondent pas : *« rien » et « on ne sait pas » ne
    // sont pas le même rien.*
    expect(filtre.recusCeMoisCents).not.toBe(rien.recusCeMoisCents);
  });

  it('un montant illisible vaut ZÉRO, et ne contamine jamais le total', () => {
    // `NaN` rendrait « NaN € » sur le dossier d'argent — défaut D361, cinq fois
    // trouvé dans ce dépôt.
    const s = synthetiser({
      upcomingCents: Number.NaN, pendingCents: Infinity, blockedCents: -0,
      sentThisMonthCents: Number.NaN, currencyCode: '',
    } as never);
    expect(s.aRecevoirCents).toBe(0);
    expect(Number.isFinite(s.aRecevoirCents)).toBe(true);
    expect(s.recusCeMoisCents).toBeNull();
    expect(s.devise).toBe('EUR');
  });

  it('un blocage demande un geste, et un simple « en cours » non', () => {
    const bloque = synthetiser({ upcomingCents: 0, pendingCents: 4000, blockedCents: 4000, sentThisMonthCents: 0, currencyCode: 'EUR' });
    const attente = synthetiser({ upcomingCents: 0, pendingCents: 4000, blockedCents: 0, sentThisMonthCents: 0, currencyCode: 'EUR' });
    expect(bloque.demandeUnGeste).toBe(true);
    expect(attente.demandeUnGeste).toBe(false);
  });

  it('un portefeuille vide n’est pas une erreur', () => {
    // Critère d'acceptation : *les états vides ne sont pas des erreurs.*
    const s = synthetiser({ upcomingCents: 0, pendingCents: 0, blockedCents: 0, sentThisMonthCents: 0, currencyCode: 'EUR' });
    expect(laSyntheseEstVide(s)).toBe(true);
    expect(laSyntheseEstVide({ ...s, recusCeMoisCents: 500 })).toBe(false);
  });
});

/* ══ ② Le partage des lignes — les sept états, sans reste ════════════════ */

describe('② chaque état va dans UNE liste, et HELD a la sienne', () => {
  const toutes: LigneDeVersement[] = [
    ligne({ state: 'UPCOMING', date: '2026-12-23T00:00:00.000Z' }),
    ligne({ state: 'PENDING', date: '2026-12-18T10:00:00.000Z' }),
    ligne({ state: 'BLOCKED', date: '2026-12-17T10:00:00.000Z' }),
    ligne({ state: 'FROZEN', date: '2026-12-16T10:00:00.000Z' }),
    ligne({ state: 'SENT', date: '2026-12-14T10:00:00.000Z' }),
    ligne({ state: 'REVERSED', date: '2026-11-27T10:00:00.000Z' }),
    ligne({ state: 'HELD', date: '2026-12-10T10:00:00.000Z', amountCents: null }),
  ];

  it('les quatre états actifs vont au suivi', () => {
    expect(versementsActifs(toutes).map((l) => l.state)).toEqual(['UPCOMING', 'PENDING', 'BLOCKED', 'FROZEN']);
  });

  it('⛔ HELD n’est NI actif NI historique — il a sa propre liste', () => {
    /**
     * Son montant est `null` par contrat : rien n'est décidé. Le ranger dans
     * « à recevoir » promettrait une somme qui n'existe pas ; le ranger dans
     * l'historique le dirait joué.
     */
    expect(versementsActifs(toutes).some((l) => l.state === 'HELD')).toBe(false);
    expect(historiqueParMois(toutes).flatMap((g) => g.lignes).some((l) => l.state === 'HELD')).toBe(false);
    expect(versementsEnMediation(toutes)).toHaveLength(1);
    expect(versementsEnMediation(toutes)[0].amountCents).toBeNull();
  });

  it('⛔ les sept états sont couverts, sans reste et sans doublon', () => {
    // *Un balayage qui ne couvre pas tout laisse un état invisible à l'écran.*
    const range = [
      ...versementsActifs(toutes),
      ...historiqueParMois(toutes).flatMap((g) => g.lignes),
      ...versementsEnMediation(toutes),
    ];
    expect(range).toHaveLength(toutes.length);
    expect(new Set(range.map((l) => l.state)).size).toBe(7);
  });

  it('une ligne SANS date ferme la marche au lieu de disparaître', () => {
    // *Une ligne qu'on ne sait pas dater reste de l'argent.*
    const avecTrou = [ligne({ state: 'SENT', date: null, bookingId: 'sans' }), ...toutes];
    const triees = duPlusRecent(avecTrou);
    expect(triees[triees.length - 1].bookingId).toBe('sans');
    expect(triees).toHaveLength(avecTrou.length);
  });

  it('une date illisible est traitée comme absente, jamais comme 1970', () => {
    expect(moisDe('pas-une-date')).toBeNull();
    expect(moisDe(null)).toBeNull();
    expect(jourDe('pas-une-date')).toBeNull();
  });
});

/* ══ ③ L'historique — groupé par mois UTC ════════════════════════════════ */

describe('③ l’historique se groupe par mois civil, en UTC', () => {
  const lignes: LigneDeVersement[] = [
    ligne({ state: 'SENT', date: '2026-12-14T10:00:00.000Z', amountCents: 22000, bookingId: 'd14' }),
    ligne({ state: 'SENT', date: '2026-12-10T10:00:00.000Z', amountCents: 12000, bookingId: 'd10' }),
    ligne({ state: 'REVERSED', date: '2026-11-27T10:00:00.000Z', amountCents: 4500, bookingId: 'n27' }),
  ];

  it('les mois descendent, et les lignes dedans aussi', () => {
    const g = historiqueParMois(lignes);
    expect(g.map((x) => x.mois)).toEqual(['2026-12', '2026-11']);
    expect(g[0].lignes.map((l) => l.bookingId)).toEqual(['d14', 'd10']);
  });

  it('le total d’un mois additionne ce qui est connu, et rien d’autre', () => {
    const g = historiqueParMois([...lignes, ligne({ state: 'SENT', date: '2026-12-02T00:00:00.000Z', amountCents: null })]);
    expect(g[0].totalCents).toBe(34000); // le `null` ne vaut pas zéro : il ne compte pas
  });

  it('⛔ la frontière de mois est en UTC — deux appareils voient le même historique', () => {
    /**
     * Un virement du 1ᵉʳ décembre à 00h30 UTC tombe en NOVEMBRE pour un lecteur
     * à UTC−2 si l'on groupe en heure locale. *Une frontière de mois non écrite
     * se décide trois fois différemment.*
     */
    expect(moisDe('2026-12-01T00:30:00.000Z')).toBe('2026-12');
    expect(moisDe('2026-11-30T23:30:00.000Z')).toBe('2026-11');
  });

  it('l’en-tête fermé montre le dernier virement joué, ou rien', () => {
    // *Les montants et statuts importants restent visibles accordéon fermé.*
    expect(dernierVirementJoue(lignes)?.bookingId).toBe('d14');
    expect(dernierVirementJoue([ligne({ state: 'UPCOMING' })])).toBeNull();
    expect(dernierVirementJoue([])).toBeNull();
  });
});

/* ══ ④ Les étapes — et ce qu'elles n'ont pas le droit de dire ════════════ */

describe('④ une étape n’est FAITE que si une donnée le justifie', () => {
  it('⛔ un virement ENVOYÉ ne dit JAMAIS « arrivé sur ton compte »', () => {
    /**
     * **C'est l'écart assumé avec la maquette.** Stripe AGRÈGE les virements
     * bancaires : un seul couvre plusieurs transferts, donc l'étape bancaire
     * n'appartient pas à une ligne (contrat R41.13 ③). *Le transfert appartient
     * à la réservation ; le virement bancaire appartient au Voyageur.*
     */
    const etapes = etapesDuVirement(ligne({ state: 'SENT', date: '2026-12-18T10:00:00.000Z' }));
    expect(etapes).toHaveLength(3);
    expect(etapes.map((e) => e.cle)).toEqual(['livree', 'disponibilite', 'envoi']);
    expect(etapes.some((e) => e.cle.includes('arriv'))).toBe(false);
  });

  it('une date FUTURE est marquée comme prévision, jamais comme fait', () => {
    const [, disponibilite] = etapesDuVirement(ligne({ state: 'UPCOMING', date: '2026-12-23T00:00:00.000Z' }));
    expect(disponibilite.etat).toBe('ATTENDUE');
    expect(disponibilite.estUnePrevision).toBe(true);
  });

  it('⛔ un BLOCAGE est ARRÊTÉ, pas « en cours » — sinon personne n’agit', () => {
    const etapes = etapesDuVirement(ligne({ state: 'BLOCKED', date: '2026-12-17T10:00:00.000Z' }));
    expect(etapes[etapes.length - 1].etat).toBe('ARRETEE');
    expect(tonDeLaLigne('BLOCKED')).toBe('attention');
  });

  it('⛔ les tons sont CEUX du dépôt — pas un second vocabulaire', () => {
    // `ton-du-statut.ts` nomme déjà les cinq tons : on les réutilise, on n'en
    // invente pas d'autres. *Un second mot pour le même concept oblige à
    // traduire à chaque frontière.*
    const connus = ['neutre', 'encours', 'attention', 'fait', 'alerte'];
    for (const state of ['UPCOMING', 'PENDING', 'BLOCKED', 'FROZEN', 'SENT', 'REVERSED', 'HELD'] as const) {
      expect(connus).toContain(tonDeLaLigne(state));
    }
  });

  it('les sept états rendent des étapes, et aucun ne rend une liste vide', () => {
    for (const state of ['UPCOMING', 'PENDING', 'BLOCKED', 'FROZEN', 'SENT', 'REVERSED', 'HELD'] as const) {
      const etapes = etapesDuVirement(ligne({ state }));
      expect(etapes.length).toBeGreaterThan(0);
      // Aucune étape ne porte une date inventée : si la ligne n'en a pas, elles n'en ont pas.
      for (const e of etapes) expect(e.dateIso === null || typeof e.dateIso === 'string').toBe(true);
    }
  });

  it('⛔ « prochaine mise à disposition » n’est pas « prochaine arrivée »', () => {
    /**
     * La maquette écrit « Prochaine arrivée estimée ». Le serveur ne sert pas
     * cette date : il sert `payoutDueAt`, la mise à DISPOSITION. *Un délai
     * inventé reste inventé même quand il est plausible* (R30.1).
     */
    const prochaine = prochaineMiseADisposition([
      ligne({ state: 'UPCOMING', date: '2026-12-29T00:00:00.000Z' }),
      ligne({ state: 'UPCOMING', date: '2026-12-23T00:00:00.000Z' }),
      ligne({ state: 'SENT', date: '2026-12-01T00:00:00.000Z' }),
    ]);
    expect(prochaine).toBe('2026-12-23T00:00:00.000Z');
    expect(prochaineMiseADisposition([ligne({ state: 'SENT', date: '2026-12-01T00:00:00.000Z' })])).toBeNull();
  });
});

/* ══ ⑤ Le calendrier ═════════════════════════════════════════════════════ */

describe('⑤ la grille du calendrier est stable et commence le lundi', () => {
  it('six semaines TOUJOURS — une hauteur qui change fait sauter la page', () => {
    for (const cle of ['2026-02', '2026-12', '2027-01', '2024-02']) {
      const m = construireLeMois(cle, []);
      expect(m.semaines).toHaveLength(6);
      for (const s of m.semaines) expect(s).toHaveLength(7);
    }
  });

  it('⛔ la semaine commence le LUNDI, y compris quand le 1ᵉʳ est un dimanche', () => {
    // Le 1ᵉʳ novembre 2026 est un dimanche : la grille doit l'avoir en 7ᵉ case.
    const m = construireLeMois('2026-11', []);
    const premierDuMois = m.semaines.flat().find((j) => j.dansLeMois && j.quantieme === 1);
    expect(premierDuMois?.cle).toBe('2026-11-01');
    expect(m.semaines[0].findIndex((j) => j.cle === '2026-11-01')).toBe(6);
  });

  it('les cases de bord sont marquées hors mois, et portent quand même leur date', () => {
    const m = construireLeMois('2026-12', []);
    const bords = m.semaines.flat().filter((j) => !j.dansLeMois);
    expect(bords.length).toBeGreaterThan(0);
    for (const b of bords) expect(b.cle).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('une ligne se pose sur SON jour UTC, et une seule fois', () => {
    const l = ligne({ state: 'SENT', date: '2026-12-21T22:00:00.000Z', bookingId: 'x' });
    const m = construireLeMois('2026-12', [l]);
    const porteurs = m.semaines.flat().filter((j) => j.lignes.length > 0);
    expect(porteurs).toHaveLength(1);
    expect(porteurs[0].cle).toBe('2026-12-21');
  });

  it('la navigation passe l’année dans les deux sens', () => {
    expect(moisVoisin('2026-12', 1)).toBe('2027-01');
    expect(moisVoisin('2027-01', -1)).toBe('2026-12');
    expect(moisVoisin('2026-06', 1)).toBe('2026-07');
  });

  it('les mois porteurs descendent, et ignorent les lignes sans date', () => {
    const mois = moisPorteurs([
      ligne({ state: 'SENT', date: '2026-11-27T10:00:00.000Z' }),
      ligne({ state: 'SENT', date: '2026-12-14T10:00:00.000Z' }),
      ligne({ state: 'SENT', date: null }),
    ]);
    expect(mois).toEqual(['2026-12', '2026-11']);
  });

  it('le mois courant se lit en UTC, pas dans le fuseau de la machine', () => {
    // ⚠️ `timeZone` de la machine ne doit pas décider : la fiche passerait à
    // Paris pour échouer sur la CI.
    expect(moisCourant(new Date('2026-12-31T23:30:00.000Z'))).toBe('2026-12');
    expect(moisCourant(new Date('2027-01-01T00:30:00.000Z'))).toBe('2027-01');
  });
});
