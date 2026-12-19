import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { CLES_DE_LA_BANQUE } from '@packages/api-contracts';
import { sansCommentaires } from '@packages/source/sans-commentaires';

import {
  ETATS_DU_COMPTE,
  ICONE_DU_COMPTE,
  lireLeCompteBancaire,
  TON_DU_COMPTE,
  type CompteBancaireLu,
} from '@/lib/compte-bancaire-servi';

/**
 * compte-bancaire-servi.spec.ts — R43.1 / D333
 * ============================================
 * *« Je devrais voir mon RIB. »* L'écran s'appelait « Compte de versement » et ne
 * nommait pas le compte — *il répondait à côté de son propre titre*.
 *
 * Ce que ces fiches gardent : **ce que la lecture refuse de croire**, et le fait
 * que les mots n'ont qu'un domicile.
 */

const MOBILE = resolve(__dirname, '../..');
const RACINE = resolve(MOBILE, '../..');
const lire = (racine: string, chemin: string) => readFileSync(join(racine, chemin), 'utf8');

const SERVI = {
  state: 'bankArrived',
  last4: '4242',
  lastPayoutAt: '2026-12-10T08:00:00.000Z',
  accountChangedAt: null,
};

describe('① la liste des états est celle du CONTRAT, pas une copie qui dérive', () => {
  /**
   * Le programme de Metro ne déclare pas `@packages/api-contracts` (zod hors du
   * bundle, A223) : la liste est donc **recopiée** dans le module. Cette fiche —
   * qui, elle, déclare le contrat — confronte les deux. *Une copie non confrontée
   * est une divergence qui attend son heure.*
   */
  it('les sept clés, dans le même ordre que le contrat', () => {
    expect([...ETATS_DU_COMPTE]).toEqual([...CLES_DE_LA_BANQUE]);
  });
});

describe('② ce que la lecture refuse de croire', () => {
  it('lit une réponse complète', () => {
    expect(lireLeCompteBancaire(SERVI)).toEqual<CompteBancaireLu>({
      etat: 'bankArrived',
      last4: '4242',
      dernierVirementLe: '2026-12-10T08:00:00.000Z',
      compteChangeLe: null,
    });
  });

  /**
   * **UN SERVEUR PLUS ANCIEN NE SERT PAS LE CHAMP.** L'application installée doit
   * s'en taire, pas afficher un bloc vide.
   */
  it.each([undefined, null, 'bankArrived', 42, [], {}])('%p ne produit aucun bloc', (valeur) => {
    expect(lireLeCompteBancaire(valeur)).toBeNull();
  });

  /**
   * **UN ÉTAT INCONNU NE SE REPLIE PAS SUR `bankUnknown`.** Celui-ci a un sens
   * précis — « aucun virement connu » — et le confondre avec « je n'ai pas
   * compris » est le piège que ce dépôt paie depuis Prisma : *« rien » et « on ne
   * sait pas » ne sont pas le même « rien ».*
   */
  it('un état hors liste rend null, jamais bankUnknown', () => {
    expect(lireLeCompteBancaire({ ...SERVI, state: 'bankTeleported' })).toBeNull();
    expect(lireLeCompteBancaire({ ...SERVI, state: '' })).toBeNull();
  });

  /** Les quatre chiffres sont des CHIFFRES, au plus quatre : le contrat le promet. */
  it.each(['42424', 'abcd', '', '  ', '12a4'])('last4 invalide (%p) est ignoré, pas affiché', (l4) => {
    expect(lireLeCompteBancaire({ ...SERVI, last4: l4 })?.last4).toBeNull();
  });

  it('un last4 court reste lisible — une banque peut en servir moins de quatre', () => {
    expect(lireLeCompteBancaire({ ...SERVI, last4: '42' })?.last4).toBe('42');
  });

  it('les deux dates sont servies telles quelles, ou absentes', () => {
    const lu = lireLeCompteBancaire({ ...SERVI, lastPayoutAt: 42, accountChangedAt: '   ' });
    expect(lu?.dernierVirementLe).toBeNull();
    expect(lu?.compteChangeLe).toBeNull();
  });
});

describe('③ l’écran nomme le compte, et il le nomme SANS condition d’état', () => {
  const ECRAN = 'src/app/versements.tsx';

  it('il lit la banque servie', () => {
    const src = sansCommentaires(lire(MOBILE, ECRAN));
    expect(src).toContain('lireLeCompteBancaire(etat?.banque)');
  });

  /**
   * **LE CALENDRIER EST CONDITIONNÉ À `actif`, LA BANQUE NE DOIT PAS L'ÊTRE.** Un
   * compte refusé ou en vérification est **justement** celui qu'il faut nommer :
   * c'est là que le Voyageur se demande de quel compte on parle.
   */
  it('la banque n’est pas cachée derrière « actif »', () => {
    const src = sansCommentaires(lire(MOBILE, ECRAN));
    expect(src).toContain('actif ? lireLeCalendrier');
    expect(src).not.toMatch(/actif \?\s*lireLeCompteBancaire/);
  });

  it('il traduit une clé, il ne recompose aucune phrase', () => {
    const src = sansCommentaires(lire(MOBILE, ECRAN));
    expect(src).toContain('tb(compte.etat)');
    // Aucun nom d'état en dur : la clé vient de la réponse.
    for (const etat of ETATS_DU_COMPTE) expect(src).not.toContain(`'${etat}'`);
  });
});

describe('④ les mots de la banque n’ont qu’un domicile', () => {
  const dicos = [
    ['fr', 'messages/fr/banque.json'],
    ['en', 'messages/en/banque.json'],
  ] as const;

  /**
   * ⚠️ **ÉTENDUE PAR R77.5 — DEUX CLÉS DE PLUS, ET LE DOMICILE DEVIENT VRAI.**
   *
   * `lastPayoutAt` et `changedAt` vivaient dans `finances.json#bank` côté site,
   * **pas ici** — alors que le serveur sert les deux dates depuis R41.13 ③.
   * Conséquence mesurée : *le téléphone ne pouvait pas afficher la date
   * d'arrivée en banque*, et le site ne la montrait que sur « Finances ».
   *
   * Les trois copies des phrases bancaires sont fondues dans ce fichier
   * (9 clés identiques mot pour mot, mesurées), et `finances.json#bank` a
   * disparu. *Une source de vérité qui a un double n'est pas une source de
   * vérité* (D110) — le titre de ce `describe` ne décrivait pas encore la
   * réalité qu'il affirmait.
   */
  const CLES_DE_DATE = ['lastPayoutAt', 'changedAt'] as const;

  it.each(dicos)('%s nomme les sept états, le titre, les quatre chiffres et les deux dates', (_l, chemin) => {
    const d = JSON.parse(lire(MOBILE, chemin)) as Record<string, string>;
    for (const etat of ETATS_DU_COMPTE) {
      expect(typeof d[etat]).toBe('string');
      expect(d[etat].length).toBeGreaterThan(10);
    }
    expect(typeof d.title).toBe('string');
    expect(d.last4).toContain('{last4}');
    // Une date se PORTE : un libellé sans son gabarit ne dit rien.
    for (const cle of CLES_DE_DATE) expect(d[cle]).toContain('{date}');
    // Pas une clé de plus : un état retiré du contrat laisserait sa phrase orpheline.
    expect(Object.keys(d).sort()).toEqual([...ETATS_DU_COMPTE, ...CLES_DE_DATE, 'last4', 'title'].sort());
  });

  /**
   * **LES DEUX ÉCRANS LISENT LE MÊME DOMAINE.** Les phrases vivaient dans
   * `bilan.json` ; l'écran des versements sert les mêmes, et *deux copies des
   * mêmes phrases divergent* (D110).
   */
  it.each([
    ['le Bilan', 'src/app/bilan.tsx'],
    ['les versements', 'src/app/versements.tsx'],
  ])('%s lit le domaine partagé', (_nom, chemin) => {
    expect(sansCommentaires(lire(MOBILE, chemin))).toContain("useTranslations('banque')");
  });

  it('et les phrases ne sont plus dans le domaine du Bilan', () => {
    const bilan = JSON.parse(lire(MOBILE, 'messages/fr/bilan.json')) as Record<string, unknown>;
    expect(bilan.banque).toBeUndefined();
  });
});

describe('⑤ le serveur sert le compte sur la page qui porte son nom', () => {
  const CONTROLEUR = 'apps/auth-service/src/controller/carrier.controller.ts';

  /**
   * **AUCUNE REQUÊTE DE PLUS, AUCUN APPEL STRIPE DE PLUS.** `carrierPage` est déjà
   * lu par cette route ; les quatre faits y étaient. *Un fait servi quelque part
   * n'est pas un fait servi ici* — ils l'étaient par `GET /me/wallet`, c'est-à-dire
   * par un autre service, pour un autre écran.
   */
  it('la route projette depuis la page DÉJÀ lue', () => {
    const src = sansCommentaires(lire(RACINE, CONTROLEUR));
    expect(src).toContain('banque: etapeBancaire(carrierPage)');
    // Une seule lecture de la page dans ce fichier pour cette route.
    expect(src).toContain('prisma.carrierPage.findUnique');
  });

  /**
   * **PAS DE COMPTE : LE CHAMP EST PRÉSENT ET NUL.** Le même `undefined` qui
   * voudrait dire « pas de compte » ici et « illisible » là est le piège D106.
   */
  it('sans compte Connect, la banque est nulle et non absente', () => {
    expect(sansCommentaires(lire(RACINE, CONTROLEUR))).toContain('banque: null');
  });

  /**
   * **LA PROJECTION N'A QU'UN DOMICILE.** deal-service l'avait, auth-service en
   * aurait fait une copie : elle vit dans le contrat, les deux l'appellent.
   */
  it('les deux services appellent la MÊME projection', () => {
    for (const chemin of [CONTROLEUR, 'apps/deal-service/src/services/wallet.service.ts']) {
      expect(sansCommentaires(lire(RACINE, chemin))).toContain('etapeBancaire');
    }
    // Et le calcul n'est plus recopié côté deal-service.
    expect(sansCommentaires(lire(RACINE, 'apps/deal-service/src/services/wallet.service.ts'))).not.toContain(
      'libelleDeLaBanque(',
    );
  });

  /**
   * **ET LA PROJECTION NE CROIT PLUS LA BASE.** La version précédente transtypait
   * en aveugle : un `payoutsBlockedReason` inconnu ressortait du `switch` **en se
   * faisant passer pour « aucun blocage »**.
   */
  it('un motif de blocage inconnu ne se fait pas passer pour « rien ne bloque »', () => {
    const contrat = sansCommentaires(
      lire(RACINE, 'packages/libs/api-contracts/src/booking/etat-du-versement.ts'),
    );
    expect(contrat).toContain('BLOCAGES.includes(brut)');
    expect(contrat).not.toContain('as Parameters<typeof libelleDeLaBanque>');
  });

  /**
   * ══ R77.8 — LE TON ET L'ICÔNE DE CHACUN DES SEPT ÉTATS ══════════════════
   *
   * **Ces deux tables remplacent un `=== 'bankArrived'` écrit dans l'écran**,
   * qu'une garde du dépôt a refusé à juste titre (A83 : *le front traduit une
   * clé, il ne recompose rien*). Une règle n'est pas un défaut d'écran pour
   * autant — elle a juste besoin d'un domicile (D110), et le voici.
   */
  describe('⛔ le ton et l’icône de l’état bancaire', () => {
    it('couvrent les SEPT états, ni plus ni moins', () => {
      // *On compare deux LISTES, jamais deux totaux* (D164) : un huitième état
      // ajouté au contrat doit rougir ici, pas s'afficher sans couleur.
      expect(Object.keys(TON_DU_COMPTE).sort()).toEqual([...ETATS_DU_COMPTE].sort());
      expect(Object.keys(ICONE_DU_COMPTE).sort()).toEqual([...ETATS_DU_COMPTE].sort());
    });

    /**
     * ⛔ **« Je ne sais pas » n'est pas « c'est grave ».** `bankUnknown` veut
     * dire « aucun virement connu » — l'état normal d'un compte tout neuf.
     * *Peindre en rouge ce qu'on ne sait pas, c'est inventer une mauvaise
     * nouvelle*, et ce dépôt paie cette confusion depuis Prisma.
     */
    it('un état qui n’alarme pas ne porte pas une couleur qui alarme', () => {
      expect(TON_DU_COMPTE.bankUnknown).toBe('neutre');
      expect(TON_DU_COMPTE.bankArrived).toBe('fait');
      expect(TON_DU_COMPTE.bankVerification).toBe('encours');
      // Les deux vrais refus, et eux seuls, portent le ton d'alerte.
      const alertes = ETATS_DU_COMPTE.filter((e) => TON_DU_COMPTE[e] === 'alerte');
      expect([...alertes].sort()).toEqual(['bankRejected', 'bankRestricted']);
    });

    /**
     * *Une couleur seule n'est pas une information* — critère AA de la
     * spécification, et la règle du dépôt depuis D109. Chaque état porte donc
     * une icône, et deux tons différents ne partagent jamais la même.
     */
    it('chaque état porte une icône, et l’icône suit le ton', () => {
      for (const etat of ETATS_DU_COMPTE) {
        expect(typeof ICONE_DU_COMPTE[etat]).toBe('string');
        expect(ICONE_DU_COMPTE[etat].length).toBeGreaterThan(0);
      }
      // Deux états de même ton se lisent pareil ; deux tons différents, non.
      expect(ICONE_DU_COMPTE.bankArrived).not.toBe(ICONE_DU_COMPTE.bankRejected);
      expect(ICONE_DU_COMPTE.bankVerification).not.toBe(ICONE_DU_COMPTE.bankArrived);
    });

    /**
     * **La carte les CONSOMME, et c'est ce qui les rend utiles.** *Une source
     * de vérité que l'on n'importe pas est un commentaire* (D110) — la fiche
     * précédente ne prouverait rien si l'écran recopiait ses propres couleurs.
     */
    it('et la carte bancaire les lit, au lieu de les recopier', () => {
      const carte = sansCommentaires(
        lire(RACINE, 'apps/mobile/src/components/versements/carte-du-compte-bancaire.tsx'),
      );
      expect(carte).toContain('TON_DU_COMPTE[etat]');
      expect(carte).toContain('ICONE_DU_COMPTE[etat]');
      // Aucun nom d'état en dur dans le composant : c'est ce qui avait rougi.
      for (const etat of ETATS_DU_COMPTE) expect(carte).not.toContain(`'${etat}'`);
    });
  });
});
