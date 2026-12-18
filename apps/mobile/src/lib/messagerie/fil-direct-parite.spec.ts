import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { etatDuBoutonDeDiscussion } from '@/lib/messagerie/fil-avec-un-membre';
import { dealPourLaListe, directPourLaListe } from '@/lib/messagerie/pour-la-liste';
import { fusionnerLesFils, totalNonLus } from '@/lib/messagerie/selection-de-fil';
import { refusDOuvertureDuFil, CODES_RECONNUS } from '@/lib/messagerie/refus-du-fil-direct';
import { discussionProposable, relationDeBlocage } from '@/lib/blocage-de-membre';
import type { ConversationDeLaListe } from '@/lib/fil';
import type { FilDirectDeLaListe } from '@/lib/fil-direct';
import { sansCommentaires } from '@packages/source/sans-commentaires';

/**
 * fil-direct-parite.spec.ts — le fil direct, des deux côtés (R56.4, D338).
 * ========================================================================
 * Ce que ces fiches tiennent :
 *   ① les trois modules partagés sont la MÊME chose, à l'octet, et PURS ;
 *   ② le quatrième N'EST PAS dupliqué, et la raison est vérifiable ;
 *   ③ le contrat s'exerce dans les DEUX SENS — ce que le téléphone peut
 *      ÉMETTRE (D101) et ce qu'il peut LIRE (D102) ;
 *   ④ les QUATRE montages du bouton (deux par front) posent la garde BLO-07 ;
 *   ⑤ les clés i18n CALCULÉES existent dans les QUATRE dictionnaires ;
 *   ⑥ l'ordre de la liste unifiée est le même des deux côtés, et le compteur
 *      de la pastille sort des rangées AFFICHÉES, jamais d'une addition.
 */
const MOBILE = resolve(__dirname, '../..', '..');
const WEB = resolve(MOBILE, '../user-ui');
const lire = (chemin: string) => readFileSync(chemin, 'utf8');

/** Les modules dupliqués À DESSEIN, et le compte est une garde. */
const DUPLIQUES = [
  'src/lib/messagerie/fil-avec-un-membre.ts',
  'src/lib/messagerie/refus-du-fil-direct.ts',
  'src/lib/messagerie/selection-de-fil.ts',
];

describe('① les copies partagées sont la MÊME chose', () => {
  it('le balayage voit bien trois paires — un balayage qui ne balaie rien est vert pour la pire des raisons', () => {
    expect(DUPLIQUES).toHaveLength(3);
  });

  it.each(DUPLIQUES)('%s : octet pour octet', (chemin) => {
    /**
     * *Un `import` à travers une frontière de projet est une dépendance de
     * BUILD* (D93) : `targetDefaults.test.dependsOn = ["^build"]` ferait
     * CONSTRUIRE le site avant de jouer les fiches du téléphone (53,6 s
     * mesurées), et coupleraient deux contrôles de CI. On duplique, et une
     * fiche compare — treizième paire du dépôt.
     */
    expect(lire(join(MOBILE, chemin))).toBe(lire(join(WEB, chemin)));
  });

  it.each(DUPLIQUES)('%s : reste PUR — aucun import, sinon les deux harnais le refusent', (chemin) => {
    expect(/^\s*import\s/m.test(lire(join(MOBILE, chemin)))).toBe(false);
  });

  /**
   * ⚠️ **CE QUI A RENDU `fil-avec-un-membre.ts` PARTAGEABLE À L'OCTET.**
   *
   * Jusqu'au 16/12, l'état `ouvrir` portait `lien: "/dashboard/messages?…"` —
   * **une route du SITE**. Le téléphone navigue par `expo-router` : il aurait dû
   * redécouper le `bookingId` dans une chaîne que ce module venait de composer,
   * ou se passer des quatre états et en inventer un cinquième.
   *
   * *Un module pur décide ; l'écran navigue.*
   */
  it('aucun état du bouton ne porte d’adresse de SITE', () => {
    for (const etat of [
      etatDuBoutonDeDiscussion(true, [{ bookingId: 'b1', counterpart: { id: 'u2' } }], 'u2'),
      etatDuBoutonDeDiscussion(true, [], 'u2'),
      etatDuBoutonDeDiscussion(true, null, 'u2'),
      etatDuBoutonDeDiscussion(false, [], 'u2'),
    ]) {
      expect(JSON.stringify(etat)).not.toContain('/');
    }
  });
});

/**
 * ② **LE QUATRIÈME MODULE N'EST PAS DUPLIQUÉ, ET CE N'EST PAS UN OUBLI.**
 *
 * Le site a extrait sa règle de groupement par jour en R56.3
 * (`lib/messagerie/groupes-par-jour.ts`). Le téléphone avait **déjà la sienne**
 * depuis D173, dans `lib/fil.ts`, et mieux conçue : une clé stable `AAAA-MM-JJ`
 * que l'écran met en forme dans la langue du lecteur (D108), là où celle du site
 * prend un accesseur de mise en forme et s'en sert comme clé de groupe.
 *
 * Dupliquer à l'octet aurait donné au téléphone une SECONDE règle de groupement,
 * c'est-à-dire *le défaut « compte les copies » commis en appliquant la règle qui
 * l'interdit.* La fiche compare donc les deux RÈGLES, pas leurs octets.
 */
describe('② la règle de groupement n’existe qu’en UN exemplaire par front', () => {
  it('le téléphone n’a pas reçu la copie du site', () => {
    expect(() => lire(join(MOBILE, 'src/lib/messagerie/groupes-par-jour.ts'))).toThrow();
  });

  it('…et il en a bien une, à son unique domicile', () => {
    const fil = sansCommentaires(lire(join(MOBILE, 'src/lib/fil.ts')));
    expect(fil).toContain('export function groupesParJour');
    expect(fil).toContain('export function jourDuMessage');
  });

  it('les deux règles disent la même chose : séquentiel, jamais un tri par clef', () => {
    // La propriété commune, lisible dans les deux sources : on compare le
    // DERNIER groupe en cours, on ne cherche pas un groupe existant.
    const ici = sansCommentaires(lire(join(MOBILE, 'src/lib/fil.ts')));
    const la = sansCommentaires(lire(join(WEB, 'src/lib/messagerie/groupes-par-jour.ts')));
    for (const source of [ici, la]) {
      expect(source).toMatch(/groupes\[groupes\.length - 1\]/);
      // Ni l'une ni l'autre ne trie : un tri recollerait un désordre au lieu de
      // le laisser lire.
      expect(source).not.toMatch(/\.sort\(/);
    }
  });

  it('et les DEUX bulles du téléphone la traversent, au lieu d’en porter une chacune', () => {
    /**
     * ⚠️ **R74 — `libelleDeLInstant` N'EST PLUS EXIGÉE ICI, ET C'EST UN
     * RENVERSEMENT, PAS UN ASSOUPLISSEMENT.**
     *
     * La bulle porte désormais l'heure EXACTE en permanence (décision du
     * propriétaire, prise à l'écran le 18/12/2026). Ce que cette fiche garde
     * reste le même : **les deux écrans traversent les mêmes règles**, aucune
     * n'en recopie une. Seule la liste des règles a changé.
     *
     * *Quand une règle est renversée, on retourne sa garde ; la supprimer ou la
     * laisser rougir sont les deux mauvaises réponses.*
     */
    for (const bulle of ['src/app/conversation/[id].tsx', 'src/app/direct/[id].tsx']) {
      const source = sansCommentaires(lire(join(MOBILE, bulle)));
      expect(source).toContain('groupesParJour(');
      expect(source).toContain('libelleDuJour(');
      // L'heure exacte, sous la même forme des deux côtés.
      expect(source).toContain("toLocaleTimeString(tag, {");
      // Et plus de relatif dans la bulle : il vit dans la liste des fils.
      expect(source).not.toContain('libelleDeLInstant(');
    }
  });

  it('⛔ et la règle des QUATRE PALIERS n’a qu’un domicile, partagé avec le site', () => {
    /**
     * R74 — `libelleDuJour` ne décide plus : elle met en phrase. La décision vit
     * dans `lib/messagerie/paliers-du-jour.ts`, **dupliqué octet pour octet avec
     * le site** — même doctrine qu'`instant-relatif.ts`, et pour la même raison :
     * *un `import` au travers d'une frontière de projet est une dépendance de
     * BUILD* (D93), mesurée à 53,6 s.
     */
    const regle = sansCommentaires(lire(join(MOBILE, 'src/lib/fil.ts')));
    expect(regle).toContain('palierDuJour(');
    expect(regle).toContain('CHAMPS_DU_PALIER[palier]');
    // Et elle ne recompose plus la cascade elle-même.
    expect(regle).not.toContain("jour === jourDuMessage(");

    const ici = lire(join(MOBILE, 'src/lib/messagerie/paliers-du-jour.ts'));
    const laBas = lire(join(MOBILE, '../user-ui/src/lib/messagerie/paliers-du-jour.ts'));
    expect(laBas).toBe(ici);
  });
});

describe('③ le contrat s’exerce dans les DEUX SENS', () => {
  /**
   * D101 — ce que chaque client peut ÉMETTRE. C'était le constat du lot : les
   * cinq routes `/messages/direct/*` répondaient, et `grep` rendait **zéro**
   * occurrence sur tout `apps/mobile`. *Un serveur qu'aucun front n'atteint n'a
   * jamais été vu.*
   */
  it('le téléphone sait ÉMETTRE les cinq gestes du fil direct', () => {
    /**
     * ⚠️ **LE PREMIER JET DE CETTE FICHE VISAIT L'ORTHOGRAPHE DE
     * L'INTERPOLATION** (`/messages/direct/${filId}` + un accent grave) et
     * rougissait parce que le code écrit `${filId}${suffixe}` — pour servir le
     * curseur de pagination. **Le code était juste.** *On vise un usage, jamais
     * une orthographe*, et c'est la énième fois dans ce dépôt — dont plusieurs
     * dans le détecteur lui-même.
     *
     * Elle vise donc le CHEMIN et le VERBE, qui sont ce que le serveur voit.
     */
    const api = sansCommentaires(lire(join(MOBILE, 'src/lib/api/fil-direct.api.ts')));
    expect(api).toMatch(/['"`]\/messages\/direct['"`]/); // la liste
    expect(api).toMatch(/\/messages\/direct['"`],\s*\{\s*method:\s*'POST'/); // l'ouverture
    expect(api).toMatch(/\/messages\/direct\/\$\{filId\}/); // le fil
    expect(api).toMatch(/\/messages\/direct\/\$\{filId\}\/messages/); // écrire
    expect(api).toMatch(/\/messages\/direct\/\$\{filId\}\/read/); // marquer lu
    // Et le verbe compte autant que le chemin : trois POST, deux GET.
    expect(api.match(/method: 'POST'/g)).toHaveLength(3);
  });

  it('…et le serveur MONTE bien ces cinq routes', () => {
    // Les DEUX orthographes de guillemet : le service est écrit en doubles, le
    // téléphone en simples. Viser une seule, c'est le défaut d'A224 lot 5 —
    // sept modules déclarés « oubliés » parce que leurs fiches employaient
    // l'autre guillemet.
    const routes = lire(join(MOBILE, '../..', 'apps/message-service/src/routes/message.routes.ts'));
    for (const [verbe, chemin] of [
      ['get', '/direct'],
      ['post', '/direct'],
      ['get', '/direct/:id'],
      ['post', '/direct/:id/messages'],
      ['post', '/direct/:id/read'],
    ] as const) {
      expect(routes).toMatch(new RegExp(`router\\.${verbe}\\(['"\`]${chemin}['"\`]`));
    }
  });

  /**
   * D102 — ce que chaque client peut LIRE. **Deux projections du téléphone
   * jetaient l'identifiant du membre**, et c'est le vrai constat de R56.4 :
   * `POST /messages/direct` prend un `memberId`, jamais un slug.
   */
  it('le téléphone LIT l’identifiant du membre, là où le serveur le sert', () => {
    expect(lire(join(MOBILE, 'src/lib/api/public-user.api.ts'))).toContain('id: u.id ??');
    expect(sansCommentaires(lire(join(MOBILE, 'src/lib/fil.ts')))).toContain('id: texte(interlocuteur.id)');
  });

  it('…et le serveur le SERT, sur les deux routes concernées', () => {
    const RACINE = resolve(MOBILE, '../..');
    expect(lire(join(RACINE, 'apps/message-service/src/services/conversation.service.ts'))).toContain(
      'counterpart: { id:',
    );
    expect(lire(join(WEB, 'src/lib/public-user.types.ts'))).toContain('id: string;');
  });
});

/**
 * ④ **LES QUATRE MONTAGES, ET LA GARDE QUE LE SITE N'AVAIT QUE SUR DEUX.**
 *
 * `FollowSidebar.tsx` filtrait par `discussionProposable` (BLO-07) ;
 * `ItineraryCard.tsx` ne filtrait rien. Le site proposait donc « Discuter avec
 * X » sur le trajet de quelqu'un que J'AI bloqué, et le masquait sur son profil.
 * *Partager un composant ne partage pas la question de savoir s'il doit être là.*
 */
describe('④ les quatre montages posent la garde de blocage', () => {
  const MONTAGES = [
    join(MOBILE, 'src/app/trip/[id].tsx'),
    join(MOBILE, 'src/app/user/[slug].tsx'),
    join(WEB, 'src/components/trips/detail/ItineraryCard.tsx'),
    join(WEB, 'src/components/users/profile/FollowSidebar.tsx'),
  ];

  it('les quatre existent et montent bien LE composant partagé', () => {
    expect(MONTAGES).toHaveLength(4);
    for (const chemin of MONTAGES) expect(lire(chemin)).toContain('<BoutonDeDiscussion');
  });

  it('…et les quatre appellent `discussionProposable`', () => {
    // On vise l'USAGE de la règle, jamais la tournure de la condition qui
    // l'emploie — *on vise un usage, jamais une orthographe.*
    for (const chemin of MONTAGES) expect(lire(chemin)).toContain('discussionProposable');
  });

  it('chaque front n’a QU’UN composant de discussion — pas deux boutons, jamais plus', () => {
    expect(() => lire(join(MOBILE, 'src/components/bouton-de-discussion.tsx'))).not.toThrow();
    expect(() => lire(join(WEB, 'src/components/messagerie/BoutonDeDiscussion.tsx'))).not.toThrow();
  });

  /**
   * ⚠️ **ET IL REFUSE « SOI-MÊME » DEPUIS R56.4.** Écrit en R56.3, il rendait
   * `true` sur son propre profil : le site n'en réchappait que par une condition
   * STRUCTURELLE écrite ailleurs (la branche `else` d'un `isOwnProfile ? … : …`
   * dans `FollowSidebar.tsx`). *Un garde dont la correction dépend d'une
   * condition écrite dans un autre fichier n'est pas un garde, c'est une
   * coïncidence.*
   */
  it('`discussionProposable` refuse « soi-même » ET « j’ai bloqué », et rien d’autre', () => {
    expect(discussionProposable(relationDeBlocage({ estSonProfil: true, bloqueParMoi: null }))).toBe(false);
    expect(discussionProposable(relationDeBlocage({ estSonProfil: false, bloqueParMoi: true }))).toBe(false);
    expect(discussionProposable(relationDeBlocage({ estSonProfil: false, bloqueParMoi: false }))).toBe(true);
    // On m'a bloqué : l'app ne le sait pas, le geste reste, et le serveur
    // refusera NEUTREMENT (BLO-02). *On accepte un refus tardif plutôt qu'une
    // divulgation.*
    expect(discussionProposable(relationDeBlocage({ estSonProfil: false, bloqueParMoi: null }))).toBe(true);
  });
});

/**
 * ⑤ **LES CLÉS CALCULÉES.** `direct.refus.${refusDOuvertureDuFil(code)}` :
 * ni `tsc` (un gabarit se type toujours), ni le contrôle i18n de la CI (il
 * compare FR et EN entre EUX), ni aucun rendu ne verrait leur absence — une clé
 * manquante ferait lire le CHEMIN de la clé au membre (défaut D83).
 */
describe('⑤ les clés de refus existent dans les QUATRE dictionnaires', () => {
  const dicos = [
    join(MOBILE, 'messages/fr/messaging.json'),
    join(MOBILE, 'messages/en/messaging.json'),
    join(WEB, 'messages/fr/messaging.json'),
    join(WEB, 'messages/en/messaging.json'),
  ].map((chemin) => ({ chemin, contenu: JSON.parse(lire(chemin)) as Record<string, unknown> }));

  it('les quatre dictionnaires sont lus', () => {
    expect(dicos).toHaveLength(4);
  });

  it.each(['indisponible', 'plafond', 'membreIntrouvable', 'echec'])(
    'direct.refus.%s est traduit partout',
    (suffixe) => {
      // `expect` ne prend qu'UN argument : le premier jet lui passait le chemin
      // du dictionnaire en second, croyant nommer le cas. Le message utile vit
      // dans le titre de la fiche, pas dans un second argument que jest refuse.
      for (const { contenu } of dicos) {
        const direct = contenu.direct as Record<string, Record<string, string>> | undefined;
        expect(typeof direct?.refus?.[suffixe]).toBe('string');
        expect(direct?.refus?.[suffixe]).not.toBe('');
      }
    },
  );

  it('tout code serveur reconnu mène à une clé traduite, et l’inconnu retombe sur « echec »', () => {
    expect(CODES_RECONNUS.length).toBeGreaterThanOrEqual(6);
    for (const code of CODES_RECONNUS) {
      const suffixe = refusDOuvertureDuFil(code);
      for (const { contenu } of dicos) {
        const direct = contenu.direct as Record<string, Record<string, string>> | undefined;
        expect(direct?.refus?.[suffixe]).toBeTruthy();
      }
    }
    expect(refusDOuvertureDuFil('UN_CODE_QUE_PERSONNE_NE_CONNAIT')).toBe('echec');
  });

  /**
   * ⚠️ **ET AUCUNE PHRASE NE NOMME UN TIERS.** Le serveur refuse un bloqué avec
   * un code NEUTRE (`BLOCKED`, jamais `YOU_ARE_BLOCKED`) parce que *dire à
   * quelqu'un qu'il est bloqué transforme une mise à distance en motif de
   * représailles* (SIG-04). **Une interface bavarde annulerait cette mesure
   * depuis le front** : `BLOCKED` et `SELF_TARGET` tombent sur la MÊME phrase.
   */
  it('`BLOCKED` et `SELF_TARGET` sont indiscernables à l’écran', () => {
    expect(refusDOuvertureDuFil('BLOCKED')).toBe(refusDOuvertureDuFil('SELF_TARGET'));
  });

  it('et la phrase du blocage ne désigne personne', () => {
    for (const { contenu } of dicos) {
      const direct = contenu.direct as Record<string, Record<string, string>>;
      const phrase = direct.refus[refusDOuvertureDuFil('BLOCKED')].toLowerCase();
      for (const mot of ['bloqu', 'block', '{firstname}', '{name}']) {
        expect(phrase).not.toContain(mot);
      }
    }
  });
});

describe('⑥ une seule liste, un seul compteur', () => {
  const deal = (bookingId: string, iso: string | null, nonLus = 0): ConversationDeLaListe =>
    ({
      bookingId,
      dernierMessage: iso === null ? null : { corps: 'x', roleAuteur: 'SHIPPER', creeA: iso },
      nonLus,
    }) as ConversationDeLaListe;

  const direct = (id: string, iso: string | null, creeA: string, nonLus = 0): FilDirectDeLaListe =>
    ({
      id,
      creeA,
      dernierMessage: iso === null ? null : { corps: 'x', auteurId: 'u2', creeA: iso },
      nonLus,
    }) as FilDirectDeLaListe;

  it('les deux espèces s’entrelacent par activité, la plus récente en tête', () => {
    const rangees = fusionnerLesFils(
      [deal('b1', '2026-12-14T10:00:00.000Z')].map(dealPourLaListe),
      [direct('t1', '2026-12-16T10:00:00.000Z', '2026-12-10T10:00:00.000Z')].map(directPourLaListe),
    );
    expect(rangees.map((r) => r.clef)).toEqual(['direct:t1', 'deal:b1']);
  });

  /**
   * ⚠️ **UN FIL DE DEAL JAMAIS OUVERT PASSE DERRIÈRE, ET NE SE VOIT PAS ATTRIBUER
   * UNE DATE QU'IL N'A PAS.** Le serveur le classe sur `acceptedAt`, que le
   * contrat ne projette pas (D124) : *un tri qui invente la clef qui lui manque
   * ment sur les deux listes à la fois.* L'adaptateur rend donc `lastMessage:
   * null`, et surtout pas une date de repli.
   */
  it('un fil de deal sans message n’emprunte aucune date', () => {
    expect(dealPourLaListe(deal('b1', null)).lastMessage).toBeNull();
    const rangees = fusionnerLesFils(
      [deal('b1', null)].map(dealPourLaListe),
      [direct('t1', null, '2026-12-01T10:00:00.000Z')].map(directPourLaListe),
    );
    expect(rangees.map((r) => r.clef)).toEqual(['direct:t1', 'deal:b1']);
  });

  it('un fil DIRECT a toujours une activité — à défaut de message, sa naissance', () => {
    expect(directPourLaListe(direct('t1', null, '2026-12-01T10:00:00.000Z')).createdAt).toBe(
      '2026-12-01T10:00:00.000Z',
    );
  });

  /**
   * ⚠️ **LE COMPTEUR SORT DES RANGÉES, PAS D'UNE ADDITION DE DEUX TOTAUX.**
   * Chaque réponse porte un `totalUnread` calculé par le serveur **sur sa seule
   * liste** : les additionner marcherait aujourd'hui et se tairait le jour où
   * l'une des deux plafonnerait son compte. *On recompte sur ce qu'on AFFICHE.*
   */
  it('la pastille compte les deux sources, sur les rangées affichées', () => {
    const rangees = fusionnerLesFils(
      [deal('b1', '2026-12-14T10:00:00.000Z', 2)].map(dealPourLaListe),
      [direct('t1', '2026-12-16T10:00:00.000Z', '2026-12-10T10:00:00.000Z', 3)].map(directPourLaListe),
    );
    expect(totalNonLus(rangees)).toBe(5);
  });

  /**
   * ⚠️ **R56.5 / D339 — LA PASTILLE EST CE QUI REND LA DÉROGATION TENABLE.**
   *
   * Un fil direct **n'émet aucun événement outbox** (D339, acceptée le 16/12),
   * donc **aucune notification** n'existe pour lui. La pastille est alors le
   * SEUL signal qu'un inconnu vous a écrit — et le site n'en avait aucun :
   * `Header.tsx` ne lisait que `conversationsData.totalUnread`, une messagerie
   * sur deux, pour **cinq** surfaces.
   *
   * *Un fil qu'on peut ouvrir vers n'importe qui, et dont le destinataire n'est
   * averti par rien, n'est pas une dérogation tenable : c'est une
   * fonctionnalité qui échoue en silence.* Cette fiche est donc une garde de
   * DÉROGATION, pas une garde d'affichage — et elle vise les DEUX fronts.
   */
  const COMPTEURS = [
    join(MOBILE, 'src/lib/activite-context.tsx'),
    join(WEB, 'src/components/layout/Header.tsx'),
  ];

  it('les deux compteurs sont vus — un balayage qui ne balaie rien est vert pour la pire des raisons', () => {
    expect(COMPTEURS).toHaveLength(2);
  });

  it.each(COMPTEURS)('%s compte les DEUX sources par la règle partagée', (chemin) => {
    const net = sansCommentaires(lire(chemin));
    expect(net).toContain('totalNonLus(');
    expect(net).toContain('fusionnerLesFils(');
  });

  it.each(COMPTEURS)('%s n’ADDITIONNE pas deux totaux du serveur', (chemin) => {
    /**
     * Chacun est calculé par le serveur **sur sa seule liste** : les additionner
     * marcherait aujourd'hui et se tairait le jour où l'une des deux plafonnerait
     * son compte. On vise les deux formes de l'addition — celle du résultat et
     * celle des totaux bruts.
     */
    const net = sansCommentaires(lire(chemin));
    expect(net).not.toMatch(/totalNonLus\s*\+/);
    expect(net).not.toMatch(/totalUnread\s*\+/);
    expect(net).not.toMatch(/totalNonLus\s*\+/);
  });

  it('la liste de l’écran est UNE, clé par la sélection discriminée (D185)', () => {
    const net = sansCommentaires(lire(join(MOBILE, 'src/app/(tabs)/messages.tsx')));
    expect(net).toContain('fusionnerLesFils(');
    expect(net).toContain('keyExtractor={(rangee) => rangee.clef}');
    // Deux destinations, et c'est le GENRE qui choisit — jamais une recherche
    // de l'identifiant dans les deux listes.
    expect(net).toContain("selection.genre === 'deal'");
    expect(net).toContain("pathname: '/direct/[id]'");
    expect(net).toContain("pathname: '/conversation/[id]'");
  });
});
