/**
 * demandes-partagees.spec.ts — le classement des demandes, partagé (D180 4a)
 * ===========================================================================
 * **CE QUE CES FICHES GARDENT.** D169 avait nommé un écart et ne l'avait pas
 * fait : le groupe « Activité » du site n'avait que **deux portes sur trois** —
 * pas de « Demandes reçues ». Les porter demandait de décider ce qui se partage.
 *
 * Réponse : *une projection peut différer d'un front à l'autre, un CLASSEMENT
 * non.* Le site garde son adaptateur, le téléphone garde ses 76 champs, et les
 * cinq règles de classement vivent dans `@packages/demandes/sections` — lues par
 * les deux.
 *
 * Trois choses sont donc épinglées : le **comportement** des règles, le fait que
 * **les deux fronts les lisent** (et n'en gardent pas de copie), et que la porte
 * du site existe **au bon rang**.
 */
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  AUJOURDHUI_MS,
  BIENTOT_MS,
  SECTIONS,
  compteARepondre,
  grouperLesDemandes,
  sectionDeLaDemande,
  urgenceDeLaDemande,
} from '@packages/demandes/sections';
import { sansCommentaires } from '@packages/source/sans-commentaires';

const MOBILE = resolve(__dirname, '../..');
const SITE = resolve(MOBILE, '../user-ui');
const lire = (racine: string, c: string): string => readFileSync(join(racine, c), 'utf8');

const demande = (
  statut: string,
  actions: string[],
  expireLe: string | null = null
): { statut: string; actions: string[]; expireLe: string | null } => ({ statut, actions, expireLe });

describe('① la section se DÉDUIT du droit, jamais d’une table de statuts', () => {
  it('« à répondre » = le serveur autorise `accept`', () => {
    /**
     * Comme D112 déduit « à traiter » de `confirmEarly`. *Une table de statuts
     * dirait la même chose aujourd'hui et mentirait le jour où la machine à
     * états change.*
     */
    expect(sectionDeLaDemande(demande('PENDING', ['accept', 'decline']))).toBe('aRepondre');
    // Même statut, DROIT retiré (fenêtre fermée) : ce n'est plus à répondre.
    expect(sectionDeLaDemande(demande('PENDING', []))).toBe('enCours');
  });

  it('les quatre statuts terminaux tombent dans « passées »', () => {
    for (const statut of ['COMPLETED', 'DECLINED', 'EXPIRED', 'CANCELLED']) {
      expect(sectionDeLaDemande(demande(statut, []))).toBe('passees');
    }
  });

  it('un statut INCONNU du client tombe dans « en cours », pas dans le vide', () => {
    /**
     * Le serveur peut ajouter un statut ; un client qui le classerait nulle part
     * ferait DISPARAÎTRE la demande de l'écran. « En cours » est le repli qui
     * garde la ligne visible — *une demande invisible est pire qu'une demande
     * mal rangée.*
     */
    expect(sectionDeLaDemande(demande('UNE_NOUVEAUTE_DU_SERVEUR', []))).toBe('enCours');
  });

  it('un droit `accept` l’emporte sur un statut terminal', () => {
    // Incohérence théorique, mais le DROIT vient du serveur : on le suit.
    expect(sectionDeLaDemande(demande('COMPLETED', ['accept']))).toBe('aRepondre');
  });
});

describe('② l’ordre : « à répondre » par échéance, les autres par le serveur', () => {
  it('celle qui tombe en premier se répond en premier', () => {
    const tard = demande('PENDING', ['accept'], '2026-12-05T18:00:00.000Z');
    const tot = demande('PENDING', ['accept'], '2026-12-05T09:00:00.000Z');
    const [groupe] = grouperLesDemandes([tard, tot]);
    expect(groupe.section).toBe('aRepondre');
    expect(groupe.demandes).toEqual([tot, tard]);
  });

  it('une demande SANS échéance passe en dernier, pas au hasard', () => {
    const sans = demande('PENDING', ['accept'], null);
    const avec = demande('PENDING', ['accept'], '2026-12-05T09:00:00.000Z');
    expect(grouperLesDemandes([sans, avec])[0].demandes).toEqual([avec, sans]);
  });

  it('une échéance ILLISIBLE est traitée comme absente', () => {
    // `new Date('pas une date')` rend `NaN` : toute comparaison serait fausse,
    // et la demande s'intercalerait au hasard (défaut `formatExpiresIn`, A224).
    const casse = demande('PENDING', ['accept'], 'bientôt');
    const avec = demande('PENDING', ['accept'], '2026-12-05T09:00:00.000Z');
    expect(grouperLesDemandes([casse, avec])[0].demandes).toEqual([avec, casse]);
  });

  it('les sections VIDES sont retirées, et l’ordre des trois est tenu', () => {
    const groupes = grouperLesDemandes([
      demande('COMPLETED', []),
      demande('PENDING', ['accept']),
    ]);
    expect(groupes.map((g) => g.section)).toEqual(['aRepondre', 'passees']);
    expect(SECTIONS).toEqual(['aRepondre', 'enCours', 'passees']);
  });

  it('le tri ne MUTE pas le tableau reçu', () => {
    /**
     * Sur le site, l'appelant est un **cache** TanStack Query : trier sur place
     * modifierait la valeur que trois écrans partagent. Le défaut ne se verrait
     * pas ici, mais là-bas.
     */
    const tard = demande('PENDING', ['accept'], '2026-12-05T18:00:00.000Z');
    const tot = demande('PENDING', ['accept'], '2026-12-05T09:00:00.000Z');
    const entree = [tard, tot];
    grouperLesDemandes(entree);
    expect(entree).toEqual([tard, tot]);
  });
});

describe('③ l’urgence : trois crans, et `null` quand il n’y a pas d’horloge', () => {
  const maintenant = Date.parse('2026-12-04T12:00:00.000Z');
  const dans = (ms: number) => new Date(maintenant + ms).toISOString();

  it('moins de 3 h : « bientôt » ; moins de 12 h : « aujourd’hui » ; au-delà : « calme »', () => {
    expect(urgenceDeLaDemande(demande('PENDING', ['accept'], dans(BIENTOT_MS - 1)), maintenant)).toBe('bientot');
    expect(urgenceDeLaDemande(demande('PENDING', ['accept'], dans(AUJOURDHUI_MS - 1)), maintenant)).toBe('aujourdhui');
    expect(urgenceDeLaDemande(demande('PENDING', ['accept'], dans(AUJOURDHUI_MS + 1)), maintenant)).toBe('calme');
  });

  it('les BORNES sont inclusives, et elles sont écrites une fois', () => {
    expect(urgenceDeLaDemande(demande('P', [], dans(BIENTOT_MS)), maintenant)).toBe('bientot');
    expect(urgenceDeLaDemande(demande('P', [], dans(AUJOURDHUI_MS)), maintenant)).toBe('aujourdhui');
  });

  it('sans échéance : `null` — une demande acceptée n’est pas « calme », elle est hors sujet', () => {
    expect(urgenceDeLaDemande(demande('ACCEPTED', [], null), maintenant)).toBeNull();
  });

  it('déjà ÉCHUE : `null` aussi — le serveur l’aura expirée', () => {
    expect(urgenceDeLaDemande(demande('PENDING', ['accept'], dans(-1)), maintenant)).toBeNull();
    expect(urgenceDeLaDemande(demande('PENDING', ['accept'], dans(0)), maintenant)).toBeNull();
  });

  it('le compte en tête ne compte QUE ce qui attend une réponse', () => {
    expect(
      compteARepondre([
        demande('PENDING', ['accept']),
        demande('ACCEPTED', []),
        demande('COMPLETED', []),
        demande('PENDING', ['accept']),
      ])
    ).toBe(2);
  });
});

describe('④ les DEUX fronts lisent le module partagé, et n’en gardent pas de copie', () => {
  it('le téléphone RÉ-EXPORTE, il ne redéfinit pas', () => {
    /**
     * *Un déménagement qui casse ses appelants se discute, un déménagement
     * invisible se fait* : les onze appelants de `mes-demandes.ts` n'ont pas
     * changé d'une ligne, et la preuve est que ses 2 806 fiches sont restées
     * vertes.
     */
    const s = sansCommentaires(lire(MOBILE, 'src/lib/mes-demandes.ts'));
    expect(s).toContain("from '@packages/demandes/sections'");
    // Plus aucune définition locale de ces règles.
    expect(s).not.toMatch(/function sectionDeLaDemande/);
    expect(s).not.toMatch(/function grouperLesDemandes/);
    expect(s).not.toMatch(/function urgenceDeLaDemande/);
  });

  it('le site importe le même module, et n’a pas recopié les bornes', () => {
    const s = sansCommentaires(lire(SITE, 'src/components/dashboard/sections/MyDeals.tsx'));
    expect(s).toContain('@packages/demandes/sections');
    // Les deux seuils ne sont pas réécrits côté site.
    expect(s).not.toContain('3 * 3_600_000');
    expect(s).not.toContain('12 * 3_600_000');
  });

  it('et le module partagé est PUR : aucun import', () => {
    // Les deux harnais `node` doivent pouvoir le charger, et le `tsconfig` de
    // Metro n'a pas à tirer de dépendance (A223).
    const s = lire(resolve(MOBILE, '../..'), 'packages/libs/demandes/sections.ts');
    expect(s).not.toMatch(/^import /m);
  });
});

describe('⑤ la troisième porte du site existe, au bon rang', () => {
  const config = (): string =>
    sansCommentaires(lire(SITE, 'src/app/[locale]/dashboard/dashboard.config.ts'));

  it('« deals » est une section déclarée et rendue', () => {
    expect(config()).toContain('"deals"');
    expect(sansCommentaires(lire(SITE, 'src/components/dashboard/DashboardSectionRenderer.tsx'))).toContain(
      'case "deals":'
    );
  });

  it('elle est ENTRE « trajets » et « envois » — l’ordre du téléphone', () => {
    /**
     * D134 1A avait aligné le mobile sur le site ; cette fois c'est le site qui
     * s'aligne. *Le membre qui passe d'un écran à l'autre ne doit pas
     * réapprendre où regarder.*
     */
    const s = config();
    const groupe = s.slice(s.indexOf('labelKey: "activity"'), s.indexOf('labelKey: "communication"'));
    const trips = groupe.indexOf('key: "trips"');
    const deals = groupe.indexOf('key: "deals"');
    const shipments = groupe.indexOf('key: "shipments"');
    expect(trips).toBeGreaterThan(-1);
    expect(deals).toBeGreaterThan(trips);
    expect(shipments).toBeGreaterThan(deals);
  });

  it('son libellé existe dans les DEUX langues', () => {
    for (const langue of ['fr', 'en']) {
      const d = JSON.parse(lire(SITE, `messages/${langue}/dashboard.json`));
      expect(typeof d.sections.deals).toBe('string');
      expect(d.sections.deals.length).toBeGreaterThan(3);
    }
  });

  it('la section n’AGIT pas : accepter et refuser restent sur la page du deal', () => {
    /**
     * *Une liste qui agit duplique les règles de la page qui agit* — et un refus
     * mal câblé sur une liste engage le Voyageur sans qu'il ait lu le colis.
     */
    const s = sansCommentaires(lire(SITE, 'src/components/dashboard/sections/MyDeals.tsx'));
    expect(s).not.toContain('useMutation');
    expect(s).not.toContain('accept');
    expect(s).toContain('/carrier/deals/');
  });

  it('et elle n’ajoute AUCUNE requête : la lecture était déjà partagée', () => {
    const s = sansCommentaires(lire(SITE, 'src/components/dashboard/sections/MyDeals.tsx'));
    expect(s).toContain('useMyDeals()');
    expect(s).not.toContain('apiClient');
  });
});
