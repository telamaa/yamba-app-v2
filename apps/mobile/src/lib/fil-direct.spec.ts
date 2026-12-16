import {
  avertirDesCoordonnees,
  estDeMoi,
  filDirectDeLApi,
  filDirectDuResume,
  filsDirectsDeLApi,
  type MessageDirect,
} from '@/lib/fil-direct';
import { groupesParJour, libelleDeLInstant, libelleDuJour } from '@/lib/fil';

/**
 * fil-direct.spec.ts — les règles du fil DIRECT sur le téléphone (R56.4, D338).
 * =============================================================================
 * Ce que ces fiches tiennent, et surtout ce qu'elles REFUSENT :
 *   ① la projection JETTE ce qui est inexploitable, et n'INVENTE jamais un
 *      droit — `canWrite` absent ferme la saisie, il ne l'ouvre pas ;
 *   ② « ma bulle » se déduit de l'interlocuteur, et le doute se tranche du
 *      côté de l'autre ;
 *   ③ l'avertissement de coordonnées ne va QU'À L'AUTEUR ;
 *   ④ les deux règles sorties de l'écran en R56.4 (`libelleDuJour`,
 *      `libelleDeLInstant`) font bien ce que la bulle faisait, et sont
 *      jouables — c'est-à-dire qu'elles ne lisent plus l'horloge elles-mêmes.
 */

const message = (p: Partial<MessageDirect> = {}): MessageDirect => ({
  id: 'm1',
  auteurId: 'autre',
  corps: 'bonjour',
  coordonneesDetectees: false,
  creeA: '2026-12-16T10:00:00.000Z',
  ...p,
});

describe('① la projection d’un résumé', () => {
  it('lit ce que le serveur sert, nom mis en forme à la LECTURE (D176)', () => {
    const fil = filDirectDuResume({
      id: 'f1',
      counterpart: { id: 'u2', firstName: 'enrique marven', avatarUrl: null },
      lastMessage: { body: 'salut', authorId: 'u2', createdAt: '2026-12-16T09:00:00.000Z' },
      unreadCount: 3,
      counterpartLastReadAt: null,
      canWrite: true,
      createdAt: '2026-12-15T08:00:00.000Z',
    });
    expect(fil).not.toBeNull();
    expect(fil?.interlocuteur).toEqual({ id: 'u2', prenom: 'Enrique Marven', avatarUrl: null });
    expect(fil?.nonLus).toBe(3);
    expect(fil?.peutEcrire).toBe(true);
  });

  /**
   * ⚠️ **L'IDENTIFIANT DE L'INTERLOCUTEUR EST LA RAISON D'ÊTRE DE CETTE
   * PROJECTION.** C'est lui qui dit quelle bulle est la mienne, et lui que le
   * bouton « Discuter avec X » apparie. La projection des conversations de DEAL
   * le jetait depuis F-PR1 — D102, et c'est R56.4 qui l'a trouvé.
   */
  it('porte l’identifiant de l’interlocuteur, pas seulement son prénom', () => {
    const fil = filDirectDuResume({ id: 'f1', counterpart: { id: 'u2', firstName: 'A' } });
    expect(fil?.interlocuteur.id).toBe('u2');
  });

  it.each([
    ['un id absent', {}],
    ['un id vide', { id: '' }],
    ['un id fait d’espaces', { id: '   ' }],
    ['ce qui n’est pas un objet', 'f1'],
  ])('rend null sur %s — sans id, un fil n’est pas une adresse', (_cas, brut) => {
    expect(filDirectDuResume(brut)).toBeNull();
  });

  /**
   * ⚠️ *Un droit se prouve, il ne se présume pas.* Un serveur plus ancien qui ne
   * servirait pas `canWrite`, ou un champ abîmé, doit FERMER la saisie — jamais
   * l'ouvrir. L'inverse offrirait un geste que le serveur refuse ensuite, et
   * ferait perdre un message écrit.
   */
  it.each([
    ['absent', {}],
    ['nul', { canWrite: null }],
    ['une chaîne « true »', { canWrite: 'true' }],
    ['faux', { canWrite: false }],
  ])('`canWrite` %s ferme la saisie', (_cas, extra) => {
    expect(filDirectDuResume({ id: 'f1', ...(extra as object) })?.peutEcrire).toBe(false);
  });

  it('un dernier message sans date n’en est pas un', () => {
    // Sans `createdAt`, la rangée ne pourrait ni se classer ni s'horodater :
    // mieux vaut « aucun message » que « un message hors du temps ».
    const fil = filDirectDuResume({ id: 'f1', lastMessage: { body: 'x', authorId: 'u2' } });
    expect(fil?.dernierMessage).toBeNull();
  });

  it('un compteur abîmé ne devient jamais NaN dans une pastille', () => {
    expect(filDirectDuResume({ id: 'f1', unreadCount: 'trois' })?.nonLus).toBe(0);
    expect(filDirectDuResume({ id: 'f1', unreadCount: -4 })?.nonLus).toBe(0);
    expect(filDirectDuResume({ id: 'f1', unreadCount: 2.7 })?.nonLus).toBe(2);
  });
});

describe('① bis la LISTE, et le fil complet', () => {
  it('écarte les entrées illisibles au lieu de faire tomber l’écran', () => {
    const items = filsDirectsDeLApi({
      items: [null, { id: '' }, { id: 'f1', counterpart: { id: 'u2', firstName: 'A' } }],
    });
    expect(items.map((f) => f.id)).toEqual(['f1']);
  });

  it.each([
    ['une réponse absente', null],
    ['une réponse sans items', {}],
    ['des items qui ne sont pas une liste', { items: { id: 'f1' } }],
  ])('rend une liste vide sur %s', (_cas, brut) => {
    expect(filsDirectsDeLApi(brut)).toEqual([]);
  });

  it('le fil complet garde l’ordre du serveur et son curseur', () => {
    const complet = filDirectDeLApi({
      thread: { id: 'f1', counterpart: { id: 'u2', firstName: 'A' }, canWrite: true },
      messages: [
        { id: 'm1', authorId: 'u2', body: 'un', createdAt: '2026-12-16T10:00:00.000Z' },
        { id: 'm2', authorId: 'moi', body: 'deux', createdAt: '2026-12-16T10:01:00.000Z' },
      ],
      nextCursor: 'c1',
    });
    expect(complet?.messages.map((m) => m.id)).toEqual(['m1', 'm2']);
    expect(complet?.curseur).toBe('c1');
  });

  it('un message sans id est écarté — il ne peut pas être une clé de liste', () => {
    const complet = filDirectDeLApi({
      thread: { id: 'f1', counterpart: { id: 'u2', firstName: 'A' } },
      messages: [{ authorId: 'u2', body: 'sans id' }, { id: 'm2', body: 'ok' }],
    });
    expect(complet?.messages.map((m) => m.id)).toEqual(['m2']);
  });

  it('un fil complet sans `thread` exploitable rend null, pas un écran vide', () => {
    expect(filDirectDeLApi({ messages: [] })).toBeNull();
    expect(filDirectDeLApi(null)).toBeNull();
  });
});

describe('② « ma bulle » se déduit de l’INTERLOCUTEUR', () => {
  it('ce qui n’est pas de lui est de moi', () => {
    expect(estDeMoi(message({ auteurId: 'moi' }), 'u2')).toBe(true);
    expect(estDeMoi(message({ auteurId: 'u2' }), 'u2')).toBe(false);
  });

  /**
   * ⚠️ **LE DOUTE SE TRANCHE DU CÔTÉ DE L'AUTRE.** Sans identifiant
   * d'interlocuteur — un serveur plus ancien, un compte effacé — toutes les
   * bulles basculeraient du MIEN. *Attribuer à tort un message à son lecteur est
   * le pire des deux sens* : il croirait avoir écrit ce qu'il a reçu.
   */
  it('un interlocuteur sans identifiant ne rend AUCUNE bulle mienne', () => {
    expect(estDeMoi(message({ auteurId: 'moi' }), '')).toBe(false);
    expect(estDeMoi(message({ auteurId: 'u2' }), '')).toBe(false);
  });
});

describe('③ l’avertissement de coordonnées ne va QU’À L’AUTEUR (D117 4A)', () => {
  it('on avertit l’auteur sur sa propre bulle', () => {
    expect(avertirDesCoordonnees(message({ auteurId: 'moi', coordonneesDetectees: true }), 'u2')).toBe(true);
  });

  /**
   * Une mention sur la bulle de l'autre le désignerait du doigt sur la foi d'une
   * expression régulière qui ne distingue pas un numéro de vol d'un téléphone.
   */
  it('on n’avertit JAMAIS sur la bulle de l’autre, même drapeau levé', () => {
    expect(avertirDesCoordonnees(message({ auteurId: 'u2', coordonneesDetectees: true }), 'u2')).toBe(false);
  });

  it('et pas d’avertissement sans drapeau', () => {
    expect(avertirDesCoordonnees(message({ auteurId: 'moi' }), 'u2')).toBe(false);
  });
});

/* ════════════════════════════════════════════════════════════════════════
 * ④ LES DEUX RÈGLES SORTIES DE L'ÉCRAN EN R56.4
 * ════════════════════════════════════════════════════════════════════════
 * Elles vivaient dans `app/conversation/[id].tsx` — l'une en fonction locale,
 * l'autre en sept lignes de ternaires dans la bulle. La vue du fil direct
 * allait les recopier. *On sort une règle AVANT de la dupliquer, pas après* :
 * le site a appris l'inverse le jour même de R56.3, en affichant `23:23` sans
 * sa date dans une vue écrite à côté de celle qui avait déjà corrigé le défaut.
 *
 * Et les voici jouables, ce qu'elles n'étaient pas : *une fonction qui lit
 * l'horloge elle-même est verte ou rouge selon l'heure à laquelle la CI tourne.*
 */
describe('④ `libelleDuJour` — aujourd’hui, hier, puis la date', () => {
  const MIDI = Date.parse('2026-12-16T12:00:00.000Z');
  const t = (cle: string) => cle;
  const jourDe = (iso: string) => {
    const d = new Date(iso);
    return `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`;
  };

  it('le jour courant se dit « aujourd’hui », pas par sa date', () => {
    expect(libelleDuJour(jourDe('2026-12-16T09:00:00.000Z'), 'fr-FR', t, MIDI)).toBe('thread.today');
  });

  it('la veille se dit « hier »', () => {
    expect(libelleDuJour(jourDe('2026-12-15T09:00:00.000Z'), 'fr-FR', t, MIDI)).toBe('thread.yesterday');
  });

  it('au-delà, une vraie date — dans la langue du lecteur (D108)', () => {
    const fr = libelleDuJour('2026-11-03', 'fr-FR', t, MIDI);
    const en = libelleDuJour('2026-11-03', 'en-US', t, MIDI);
    expect(fr).not.toBe('thread.today');
    expect(fr).not.toBe(en);
  });

  /** Un groupe sans jour lisible n'est pas intitulé — il n'invente pas une date. */
  it('un jour vide ne rend AUCUNE étiquette', () => {
    expect(libelleDuJour('', 'fr-FR', t, MIDI)).toBe('');
  });

  /**
   * ⚠️ **LE CAS QUI EXIGEAIT L'INJECTION DE L'HORLOGE.** Avec `new Date()` à
   * l'intérieur, cette fiche aurait été verte un jour et rouge le lendemain.
   */
  it('le même jour civil n’est « aujourd’hui » que relativement à l’instant donné', () => {
    const jour = jourDe('2026-12-16T09:00:00.000Z');
    const deuxJoursPlusTard = MIDI + 2 * 86_400_000;
    expect(libelleDuJour(jour, 'fr-FR', t, MIDI)).toBe('thread.today');
    expect(libelleDuJour(jour, 'fr-FR', t, deuxJoursPlusTard)).not.toBe('thread.today');
  });
});

describe('④ bis `libelleDeLInstant` — la décision mise en phrase', () => {
  const t = (cle: string, valeurs?: Record<string, string | number>) =>
    valeurs === undefined ? cle : `${cle}:${JSON.stringify(valeurs)}`;
  const MAINTENANT = Date.parse('2026-12-16T12:00:00.000Z');

  it('les cinq formes mènent à cinq phrases, et aucune ne retombe par défaut', () => {
    const vues = new Set(
      [
        '2026-12-16T11:59:50.000Z', // à l'instant
        '2026-12-16T11:40:00.000Z', // minutes
        '2026-12-16T08:00:00.000Z', // heures
        '2026-12-15T22:00:00.000Z', // hier
        '2026-11-01T10:00:00.000Z', // date
      ].map((iso) => libelleDeLInstant(iso, MAINTENANT, 'fr-FR', t).split(':')[0]),
    );
    expect([...vues].sort()).toEqual([
      'heure.a-l-instant',
      'heure.date',
      'heure.heures',
      'heure.hier',
      'heure.minutes',
    ]);
  });

  it('« hier » porte l’heure, la date porte le jour — jamais l’inverse', () => {
    expect(libelleDeLInstant('2026-12-15T22:00:00.000Z', MAINTENANT, 'fr-FR', t)).toContain('heure');
    expect(libelleDeLInstant('2026-11-01T10:00:00.000Z', MAINTENANT, 'fr-FR', t)).toContain('date');
  });

  /** Un instant illisible n'affiche pas « Invalid Date » : il retombe sur « à l'instant » (D173). */
  it('un instant illisible ne montre jamais « Invalid Date »', () => {
    expect(libelleDeLInstant('n’importe quoi', MAINTENANT, 'fr-FR', t)).toBe('heure.a-l-instant');
  });
});

describe('④ ter `groupesParJour` est GÉNÉRIQUE, et le fil direct la traverse', () => {
  /**
   * Elle ne lit que `creeA`. C'est pour cela qu'elle a pu s'élargir au lieu
   * d'être recopiée : *le module du site (`groupes-par-jour.ts`) dit la MÊME
   * règle, et le téléphone avait déjà la sienne.* Dupliquer à l'octet, comme
   * pour les trois autres modules du lot, aurait donné au téléphone une SECONDE
   * règle de groupement — le défaut « compte les copies » commis en appliquant
   * la règle qui l'interdit.
   */
  /**
   * ⚠️ **LES INSTANTS SONT CONSTRUITS EN HEURE LOCALE, ET LE PREMIER JET NE
   * L'ÉTAIT PAS.** Il écrivait `2026-12-15T23:00:00.000Z`, qui est le **16 à
   * 00 h 00 à Paris** : la fiche est passée du vert au rouge selon le fuseau de
   * la machine, sur un code parfaitement juste.
   *
   * Et le code a raison d'être local — son commentaire le dit depuis D173 :
   * *un message de 23 h 30 à Paris appartient à la journée que le LECTEUR a
   * vécue, pas à celle de Greenwich.* Une fiche qui éprouve une règle locale
   * construit donc ses instants en local. *Une fiche dont le verdict dépend du
   * fuseau de la machine n'éprouve pas le code, elle éprouve l'agenda.*
   */
  const localISO = (annee: number, mois: number, jour: number, heure: number) =>
    new Date(annee, mois - 1, jour, heure).toISOString();

  it('groupe des messages DIRECTS, qui n’ont ni genre ni rôle', () => {
    const groupes = groupesParJour([
      message({ id: 'a', creeA: localISO(2026, 12, 15, 10) }),
      message({ id: 'b', creeA: localISO(2026, 12, 15, 23) }),
      message({ id: 'c', creeA: localISO(2026, 12, 16, 1) }),
    ]);
    expect(groupes.map((g) => g.messages.map((m) => m.id))).toEqual([['a', 'b'], ['c']]);
  });

  it('et elle ne RÉORDONNE rien — une liste mal ordonnée se lit telle quelle', () => {
    // *Un regroupement par clef CACHERAIT le désordre en le recollant.*
    const groupes = groupesParJour([
      message({ id: 'a', creeA: localISO(2026, 12, 15, 10) }),
      message({ id: 'b', creeA: localISO(2026, 12, 16, 10) }),
      message({ id: 'c', creeA: localISO(2026, 12, 15, 11) }),
    ]);
    expect(groupes).toHaveLength(3);
  });
});
